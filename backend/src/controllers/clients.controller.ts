// src/controllers/clients.controller.ts
// ============================================================
// ClientsController — Módulo 1: Directorio de Clientes (Incremento 1)
//
// Fuentes de datos:
//   READ  → Raspberry Pi: schema `puertas_blindadas_integrado`
//             tabla: cliente (RUT, Razón Social, Teléfono, Correo, estado)
//   WRITE → Neon.tech:    schema `pb_finanzas_rrhh`
//             tablas: cliente_financiero, nota_venta, pago_cliente,
//                     cupo_credito_cliente, ficha_clientefinanciero
//
// Reglas de Negocio (RF):
//   RF01 — Catálogo de clientes activos desde terreno.cliente
//   RF02 — Ficha Financiera: historial cronológico NV + pagos (solo lectura)
//   RF03 — Búsqueda por RUT exacto o Razón Social parcial
//   RF04 — Filtro morosos: clientes con NV cuyo estado_pago ≠ PAGADO/ANULADO
//   RF05 — Detalle individual con estado financiero calculado
// ============================================================

import { Request, Response } from 'express';
import { Prisma }            from '@prisma/client';
import { QueryResultRow }    from 'pg';
import prisma                from '../config/prisma';
import { queryRaspRows, queryRaspOne } from '../config/rasp-pool';

// ─── Tipos para filas de la Raspberry Pi ─────────────────────
interface ClienteRasp extends QueryResultRow {
  cliente_cliente_rut:        string;
  cliente_razon_social:       string | null;
  cliente_cliente_b2c_primer_nombre:   string | null;
  cliente_cliente_b2c_primer_apellido: string | null;
  cliente_telefono:           string | null;
  cliente_correo:             string | null;
}

// ─── Helper de serialización ─────────────────────────────────
const serialize = (data: unknown): unknown =>
  JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
      if (value !== null && typeof value === 'object' && typeof (value as any).toFixed === 'function') {
        return (value as any).toFixed(2);
      }
      return value;
    }),
  );

// ─── Helper: nombre completo del cliente ─────────────────────
function nombreCompleto(c: ClienteRasp): string {
  if (c.cliente_razon_social) return c.cliente_razon_social;
  const partes = [c.cliente_cliente_b2c_primer_nombre, c.cliente_cliente_b2c_primer_apellido].filter(Boolean);
  return partes.join(' ') || '(Sin nombre)';
}

// ════════════════════════════════════════════
// GET /api/v1/finance/clients
// RF01 / RF03 / RF04
// Query params:
//   ?page=1 &limit=20 &search=<RUT|Razón Social> &solo_deudores=true &estado=ACTIVO
// ════════════════════════════════════════════
export async function listClients(req: Request, res: Response): Promise<void> {
  try {
    const {
      page          = '1',
      limit         = '20',
      search,
      solo_deudores,
      estado        = 'ACTIVO',
    } = req.query;

    const pageNum  = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset   = (pageNum - 1) * limitNum;

    // ── Consulta base desde Raspberry Pi (terreno.cliente) ──
    let condiciones = `WHERE 1=1`;
    const params: unknown[] = [];
    let idx = 1;

    // RF01 — Filtro por estado omitido porque no existe la columna


    // RF03 — Búsqueda por RUT exacto O Razón Social parcial
    if (search && String(search).trim()) {
      const term = String(search).trim();
      condiciones += ` AND (
        UPPER(c.cliente_cliente_rut) = UPPER($${idx})
        OR c.cliente_razon_social    ILIKE $${idx + 1}
        OR c.cliente_cliente_b2c_primer_nombre ILIKE $${idx + 1}
      )`;
      params.push(term, `%${term}%`);
      idx += 2;
    }

    // Conteo total
    const countSql = `
      SELECT COUNT(*) AS total
      FROM   cliente c
      ${condiciones}
    `;
    const countResult = await queryRaspRows<{ total: string }>(countSql, params);
    const total = parseInt(countResult[0]?.total ?? '0', 10);

    // Datos paginados
    const dataSql = `
      SELECT
        c.cliente_cliente_rut,
        c.cliente_razon_social,
        c.cliente_cliente_b2c_primer_nombre,
        c.cliente_cliente_b2c_primer_apellido,
        c.cliente_telefono,
        c.cliente_correo
      FROM   cliente c
      ${condiciones}
      ORDER BY COALESCE(c.cliente_razon_social, c.cliente_cliente_b2c_primer_nombre) ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    params.push(limitNum, offset);

    const clientes = await queryRaspRows<ClienteRasp>(dataSql, params);

    // ── RF04 — Si solo_deudores=true: filtrar por deuda ────
    // Consultamos en Prisma (Neon) qué RUTs tienen NV pendientes
    let rutDeudores: Set<string> | null = null;
    if (solo_deudores === 'true') {
      const nvPendientes = await prisma.notaVenta.findMany({
        where: {
          estado_pago: { notIn: ['PAGADO', 'ANULADO'] },
        },
        select: { rut_cliente: true },
        distinct: ['rut_cliente'],
      });
      rutDeudores = new Set(nvPendientes.map((nv: any) => nv.rut_cliente));
    }

    // ── Enriquecer con deuda calculada desde Neon ──────────
    const rutsList = clientes.map((c: any) => c.cliente_cliente_rut).filter(Boolean);

    let deudaMap: Map<string, number> = new Map();
    if (rutsList.length > 0) {
      const nvAbiertas = await prisma.notaVenta.findMany({
        where: {
          rut_cliente: { in: rutsList },
          estado_pago: { notIn: ['PAGADO', 'ANULADO'] },
        },
        select: { rut_cliente: true, monto_total: true },
      });

      for (const nv of nvAbiertas) {
        const prev = deudaMap.get(nv.rut_cliente) ?? 0;
        deudaMap.set(nv.rut_cliente, prev + Number(nv.monto_total ?? 0));
      }
    }

    // ── Mapear respuesta ─────────────────────────────────────
    let resultado = clientes.map((c) => ({
      rut_cliente:        c.cliente_cliente_rut,
      nombre_display:     nombreCompleto(c),
      razon_social:       c.cliente_razon_social,
      nombres_cliente:    c.cliente_cliente_b2c_primer_nombre,
      telefono_principal: c.cliente_telefono,
      correo_principal:   c.cliente_correo,
      estado_cliente:     'ACTIVO',
      comuna:             null,
      region:             null,
      deuda_total:        deudaMap.get(c.cliente_cliente_rut) ?? 0,
      es_moroso:          (deudaMap.get(c.cliente_cliente_rut) ?? 0) > 0,
    }));

    // Aplicar filtro morosos post-fetch
    if (rutDeudores !== null) {
      resultado = resultado.filter((c) => rutDeudores!.has(c.rut_cliente));
    }

    res.status(200).json({
      success: true,
      data: serialize(resultado),
      meta: {
        page:       pageNum,
        limit:      limitNum,
        total:      solo_deudores === 'true' ? resultado.length : total,
        totalPages: Math.ceil((solo_deudores === 'true' ? resultado.length : total) / limitNum),
      },
    });
  } catch (error) {
    console.error('[ClientsController.listClients]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar clientes.' });
  }
}

// ════════════════════════════════════════════
// GET /api/v1/finance/clients/:rut
// RF05 — Detalle individual del cliente
// ════════════════════════════════════════════
export async function getClient(req: Request, res: Response): Promise<void> {
  try {
    const rut = String(req.params.rut).trim().toUpperCase();

    // Datos del cliente desde la Raspberry Pi
    const cliente = await queryRaspOne<ClienteRasp>(
      `SELECT
         cliente_cliente_rut, cliente_razon_social,
         cliente_cliente_b2c_primer_nombre, cliente_cliente_b2c_primer_apellido,
         cliente_telefono, cliente_correo
       FROM cliente
       WHERE UPPER(cliente_cliente_rut) = $1`,
      [rut]
    );

    if (!cliente) {
      res.status(404).json({
        success: false,
        code: 'CLIENT_NOT_FOUND',
        message: `Cliente con RUT ${rut} no encontrado en el directorio.`,
      });
      return;
    }

    // Estado financiero desde Neon.tech
    const [nvAbiertas, nvTotal, cupoActivo] = await Promise.all([
      prisma.notaVenta.count({
        where: { rut_cliente: rut, estado_pago: { notIn: ['PAGADO', 'ANULADO'] } },
      }),
      prisma.notaVenta.count({ where: { rut_cliente: rut } }),
      prisma.cupoCreditoCliente.findFirst({
        where: { rut_cliente: rut, estado: 'ACTIVO' },
        orderBy: { vigencia: 'desc' },
        select: { cupo_aprobado: true, monto_utilizado: true, score_confianza: true, vigencia: true },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: serialize({
        ...cliente,
        nombre_display:  nombreCompleto(cliente),
        estado_financiero: {
          notas_venta_abiertas: nvAbiertas,
          notas_venta_total:    nvTotal,
          es_moroso:            nvAbiertas > 0,
          cupo_credito:         cupoActivo ?? null,
        },
      }),
    });
  } catch (error) {
    console.error('[ClientsController.getClient]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}

// ════════════════════════════════════════════
// GET /api/v1/finance/clients/:rut/history
// RF02 — Ficha Financiera (Solo lectura)
//   - Historial cronológico de Notas de Venta
//   - Historial cronológico de Pagos
//   - Cupo de crédito activo
// ════════════════════════════════════════════
export async function getClientHistory(req: Request, res: Response): Promise<void> {
  try {
    const rut = String(req.params.rut).trim().toUpperCase();

    // Verificar que el cliente existe en la Raspberry Pi
    const cliente = await queryRaspOne<ClienteRasp>(
      `SELECT cliente_cliente_rut, cliente_razon_social, cliente_cliente_b2c_primer_nombre, cliente_cliente_b2c_primer_apellido
       FROM cliente WHERE UPPER(cliente_cliente_rut) = $1`,
      [rut]
    );

    if (!cliente) {
      res.status(404).json({
        success: false,
        code:    'CLIENT_NOT_FOUND',
        message: `Cliente con RUT ${rut} no encontrado.`,
      });
      return;
    }

    // Consultar historial en paralelo desde Neon.tech
    const [notas_venta, pagos, cupo_activo] = await Promise.all([
      // Últimas 50 Notas de Venta ordenadas cronológicamente descendente
      prisma.notaVenta.findMany({
        where:   { rut_cliente: rut },
        orderBy: { fecha_emision: 'desc' },
        take:    50,
        select: {
          id_nota_venta:       true,
          folio_factura:       true,
          folio_guia_despacho: true,
          fecha_emision:       true,
          estado_pago:         true,
          monto_neto:          true,
          monto_iva:           true,
          monto_total:         true,
          id_proyecto_externo: true,
          _count: { select: { items: true, pagos: true } },
        },
      }),

      // Últimos 50 Pagos ordenados cronológicamente descendente
      prisma.pagoCliente.findMany({
        where:   { rut_cliente: rut },
        orderBy: { fecha_pago: 'desc' },
        take:    50,
        select: {
          id_pago:     true,
          fecha_pago:  true,
          monto_pagado: true,
          medio_pago:  true,
          estado_pago: true,
          id_nota_venta: true,
        },
      }),

      // Cupo de crédito activo vigente
      prisma.cupoCreditoCliente.findFirst({
        where:   { rut_cliente: rut, estado: 'ACTIVO' },
        orderBy: { vigencia: 'desc' },
      }),
    ]);

    // Calcular resumen financiero
    const deuda_total = notas_venta
      .filter((nv: any) => !['PAGADO', 'ANULADO'].includes(nv.estado_pago))
      .reduce((sum: number, nv: any) => sum + Number(nv.monto_total ?? 0), 0);

    const total_facturado = notas_venta
      .filter((nv: any) => nv.estado_pago !== 'ANULADO')
      .reduce((sum: number, nv: any) => sum + Number(nv.monto_total ?? 0), 0);

    const total_pagado = pagos
      .filter((p: any) => p.estado_pago === 'CONFIRMADO' || p.estado_pago === 'REGISTRADO')
      .reduce((sum: number, p: any) => sum + Number(p.monto_pagado ?? 0), 0);

    res.status(200).json({
      success: true,
      data: serialize({
        cliente: {
          rut_cliente:    cliente.cliente_cliente_rut,
          nombre_display: nombreCompleto(cliente as ClienteRasp),
          estado_cliente: 'ACTIVO',
        },
        resumen_financiero: {
          deuda_total,
          total_facturado,
          total_pagado,
          es_moroso:   deuda_total > 0,
        },
        notas_venta,
        pagos,
        cupo_activo,
      }),
    });
  } catch (error) {
    console.error('[ClientsController.getClientHistory]', error);
    res.status(500).json({ success: false, message: 'Error interno al obtener historial.' });
  }
}

// ════════════════════════════════════════════
// POST /api/v1/finance/clients
// Crea un nuevo cliente en la BD local (Neon) y NO en la Rasp.
// La Rasp es lectura únicamente.
// Body requerido: { rut_cliente, razon_social, tipo_cliente }
// ════════════════════════════════════════════
export async function createClient(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body;

    const missing: string[] = [];
    if (!body.rut_cliente)  missing.push('rut_cliente');
    if (!body.razon_social) missing.push('razon_social');
    if (!body.tipo_cliente) missing.push('tipo_cliente');

    if (missing.length > 0) {
      res.status(400).json({ success: false, code: 'MISSING_FIELDS', fields: missing });
      return;
    }

    const cliente = await prisma.clienteFinanciero.create({
      data: {
        rut_cliente:        String(body.rut_cliente).trim().toUpperCase(),
        razon_social:       String(body.razon_social).trim(),
        tipo_cliente:       String(body.tipo_cliente).trim(),
        telefono_principal: body.telefono_principal ? String(body.telefono_principal).trim() : null,
        correo_principal:   body.correo_principal   ? String(body.correo_principal).trim()   : null,
        estado_cliente:     'ACTIVO',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Cliente creado en el módulo financiero.',
      data:    serialize(cliente),
    });
  } catch (error: any) {
    console.error('[ClientsController.createClient]', error);
    if (error && (error as any).code === 'P2002') {
      res.status(409).json({ success: false, code: 'RUT_DUPLICADO', message: `Ya existe un cliente con el RUT ${req.body.rut_cliente}.` });
      return;
    }
    res.status(500).json({ success: false, message: 'Error interno al crear el cliente.' });
  }
}
