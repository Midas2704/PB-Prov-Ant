// src/controllers/remuneracion.controller.ts
// ============================================================
// RemuneracionController — Motor de Cálculo de Sueldos (RRHH)
// Tabla: remuneracion_mensual (Prisma: remuneracionMensual)
//
// ─── Flujo de Nómina ────────────────────────────────────────
//
//  1. SIMULAR  POST /remuneraciones/simular
//     ├─ Lee todos los operarios activos
//     ├─ Por cada uno: agrupa productividad_diaria del mes/año
//     │   y calcula: bonos = Σ(cantidad × valor_unitario_trato)
//     ├─ sueldo_liquido_final = sueldo_base + bonos
//     └─ Retorna el array calculado — SIN escribir en BD
//
//  2. APROBAR  POST /remuneraciones/aprobar
//     ├─ Re-ejecuta el cálculo completo (no confía en el body)
//     ├─ Verifica que no exista nómina CERRADA para ese periodo
//     └─ $transaction → createMany de RemuneracionMensual
//
//  3. LISTAR   GET /remuneraciones?mes=&anio=&id_operario=
//     └─ Devuelve registros guardados con datos del operario
//
// Reglas críticas:
//   - BigInt  → .toString()   antes de JSON.stringify
//   - Decimal → .toFixed(2)   antes de JSON.stringify
// ============================================================

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';

// ─── Serialización ────────────────────────────────────────────
const serialize = (data: any): any =>
  JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
      if (value !== null && typeof value === 'object' && typeof value.toFixed === 'function')
        return value.toFixed(2);
      return value;
    }),
  );

// ─── Validación de mes/año ────────────────────────────────────
function validarPeriodo(mes: unknown, anio: unknown): { mes: number; anio: number } | string {
  const m = Number(mes);
  const a = Number(anio);
  if (!Number.isInteger(m) || m < 1 || m > 12)
    return 'El campo mes debe ser un entero entre 1 y 12.';
  if (!Number.isInteger(a) || a < 2020 || a > 2099)
    return 'El campo anio debe ser un entero válido (2020–2099).';
  return { mes: m, anio: a };
}

// ─── Nombre del mes en español ─────────────────────────────────
const MESES_ES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// ─────────────────────────────────────────────────────────────────
// Motor central de cálculo — reutilizado en /simular y /aprobar
// Devuelve el arreglo de líneas de nómina calculadas en memoria.
// ─────────────────────────────────────────────────────────────────
interface LineaNomina {
  id_operario:         string;
  rut_operario:        string;
  nombre_completo:     string;
  cargo:               string;
  total_sueldo_base:   number;
  total_bonos_tratos:  number;
  sueldo_liquido_final: number;
  detalle_tratos: Array<{
    codigo_labor:          string;
    descripcion:           string;
    valor_unitario:        number;
    total_cantidad:        number;
    subtotal:              number;
  }>;
}

async function calcularNomina(mes: number, anio: number): Promise<LineaNomina[]> {
  // Rango de fechas del período
  const fechaInicio = new Date(anio, mes - 1, 1);             // 1er día del mes
  const fechaFin    = new Date(anio, mes, 1);                  // 1er día del mes siguiente

  // Traer todos los operarios activos con su productividad del período
  const operarios = await prisma.operario.findMany({
    where:   { activo: true },
    orderBy: { nombre_completo: 'asc' },
    include: {
      productividades: {
        where: {
          fecha_labor: {
            gte: fechaInicio,
            lt:  fechaFin,
          },
        },
        include: {
          tarea: {
            select: {
              codigo_labor:         true,
              descripcion:          true,
              valor_unitario_trato: true,
            },
          },
        },
      },
    },
  });

  const lineas: LineaNomina[] = operarios.map((op) => {
    const sueldoBase = Number(op.sueldo_base_mensual);

    // Agrupar tratos por código de labor para el detalle
    const agrupado = new Map<string, {
      codigo_labor:   string;
      descripcion:    string;
      valor_unitario: number;
      total_cantidad: number;
      subtotal:       number;
    }>();

    for (const prod of op.productividades) {
      const key     = prod.tarea.codigo_labor;
      const valor   = Number(prod.tarea.valor_unitario_trato);
      const cantidad = prod.cantidad_realizada;
      const sub     = valor * cantidad;

      if (agrupado.has(key)) {
        const entry = agrupado.get(key)!;
        entry.total_cantidad += cantidad;
        entry.subtotal       += sub;
      } else {
        agrupado.set(key, {
          codigo_labor:   key,
          descripcion:    prod.tarea.descripcion,
          valor_unitario: valor,
          total_cantidad: cantidad,
          subtotal:       sub,
        });
      }
    }

    const detalle_tratos  = Array.from(agrupado.values());
    const totalBonos      = detalle_tratos.reduce((s, d) => s + d.subtotal, 0);
    const sueldoLiquido   = sueldoBase + totalBonos;

    return {
      id_operario:          op.id_operario.toString(),
      rut_operario:         op.rut_operario,
      nombre_completo:      op.nombre_completo,
      cargo:                op.cargo,
      total_sueldo_base:    sueldoBase,
      total_bonos_tratos:   totalBonos,
      sueldo_liquido_final: sueldoLiquido,
      detalle_tratos,
    };
  });

  return lineas;
}

// ═══════════════════════════════════════════════════════════════
// POST /api/v1/rrhh/remuneraciones/simular
//
// Body: { mes: number, anio: number }
// Retorna el array de cálculos — NO persiste nada.
// ═══════════════════════════════════════════════════════════════
export async function simularNomina(req: Request, res: Response): Promise<void> {
  try {
    const validacion = validarPeriodo(req.body.mes, req.body.anio);
    if (typeof validacion === 'string') {
      res.status(400).json({ success: false, code: 'INVALID_PERIODO', message: validacion });
      return;
    }

    const { mes, anio } = validacion;
    const lineas        = await calcularNomina(mes, anio);

    // Resumen general del período
    const resumen = {
      periodo:           `${MESES_ES[mes]} ${anio}`,
      mes,
      anio,
      total_operarios:   lineas.length,
      masa_salarial_base: lineas.reduce((s, l) => s + l.total_sueldo_base,   0),
      total_bonos:        lineas.reduce((s, l) => s + l.total_bonos_tratos,  0),
      masa_salarial_total: lineas.reduce((s, l) => s + l.sueldo_liquido_final, 0),
    };

    res.status(200).json({
      success: true,
      message: `Simulación de nómina ${MESES_ES[mes]} ${anio} generada. No se ha guardado ningún dato.`,
      data: { resumen, lineas },
    });
  } catch (error) {
    console.error('[RemuneracionController.simularNomina]', error);
    res.status(500).json({ success: false, message: 'Error interno al calcular la simulación.' });
  }
}

// ═══════════════════════════════════════════════════════════════
// POST /api/v1/rrhh/remuneraciones/aprobar
//
// Body: { mes: number, anio: number }
//
// 1. Re-calcula la nómina desde la BD (no usa datos del frontend)
// 2. Verifica que no exista nómina CERRADA para el período
// 3. $transaction → inserta un RemuneracionMensual por operario
// ═══════════════════════════════════════════════════════════════
export async function aprobarNomina(req: Request, res: Response): Promise<void> {
  try {
    const validacion = validarPeriodo(req.body.mes, req.body.anio);
    if (typeof validacion === 'string') {
      res.status(400).json({ success: false, code: 'INVALID_PERIODO', message: validacion });
      return;
    }

    const { mes, anio } = validacion;

    // ── Guard: verificar si ya existe una nómina CERRADA para este período ──
    const nominaExistente = await prisma.remuneracionMensual.findFirst({
      where: {
        mes_periodo:  mes,
        anio_periodo: anio,
        estado_nomina: 'CERRADA',
      },
    });

    if (nominaExistente) {
      res.status(409).json({
        success: false,
        code:    'NOMINA_YA_CERRADA',
        message: `La nómina de ${MESES_ES[mes]} ${anio} ya fue aprobada y cerrada. No se puede volver a procesar.`,
        data: {
          periodo:            `${MESES_ES[mes]} ${anio}`,
          id_primera_linea:   nominaExistente.id_remuneracion.toString(),
        },
      });
      return;
    }

    // ── Re-calcular desde cero (fuente de verdad: la BD) ──────────────────
    const lineas = await calcularNomina(mes, anio);

    if (lineas.length === 0) {
      res.status(400).json({
        success: false,
        code:    'NO_OPERARIOS_ACTIVOS',
        message: 'No hay operarios activos para generar la nómina.',
      });
      return;
    }

    // ── $transaction: insertar todas las líneas atómicamente ─────────────
    const registros = await prisma.$transaction(async (tx) => {
      // Eliminar líneas ABIERTA previas del mismo período (re-procesamiento)
      await tx.remuneracionMensual.deleteMany({
        where: {
          mes_periodo:  mes,
          anio_periodo: anio,
          estado_nomina: 'ABIERTA',
        },
      });

      // Insertar la nómina final con estado CERRADA
      const insertadas = await Promise.all(
        lineas.map((linea) =>
          tx.remuneracionMensual.create({
            data: {
              id_operario:          BigInt(linea.id_operario),
              mes_periodo:          mes,
              anio_periodo:         anio,
              total_sueldo_base:    new Prisma.Decimal(linea.total_sueldo_base),
              total_bonos_tratos:   new Prisma.Decimal(linea.total_bonos_tratos),
              sueldo_liquido_final: new Prisma.Decimal(linea.sueldo_liquido_final),
              estado_nomina:        'CERRADA',
            },
          }),
        ),
      );

      return insertadas;
    });

    const resumen = {
      periodo:              `${MESES_ES[mes]} ${anio}`,
      mes,
      anio,
      total_operarios:      lineas.length,
      masa_salarial_total:  lineas.reduce((s, l) => s + l.sueldo_liquido_final, 0),
      total_bonos:          lineas.reduce((s, l) => s + l.total_bonos_tratos,   0),
      registros_generados:  registros.length,
    };

    res.status(201).json({
      success: true,
      message: `✓ Nómina de ${MESES_ES[mes]} ${anio} aprobada y cerrada. ${registros.length} registros generados.`,
      data: {
        resumen,
        lineas: serialize(lineas),
      },
    });
  } catch (error) {
    console.error('[RemuneracionController.aprobarNomina]', error);
    res.status(500).json({ success: false, message: 'Error interno al aprobar la nómina.' });
  }
}

// ═══════════════════════════════════════════════════════════════
// GET /api/v1/rrhh/remuneraciones
// Query: ?mes=&anio=&id_operario=&estado_nomina=&page=1&limit=50
// Lista los registros persistidos de nómina.
// ═══════════════════════════════════════════════════════════════
export async function listRemuneraciones(req: Request, res: Response): Promise<void> {
  try {
    const { mes, anio, id_operario, estado_nomina, page = '1', limit = '50' } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.RemuneracionMensualWhereInput = {};
    if (mes)           where.mes_periodo  = Number(mes);
    if (anio)          where.anio_periodo = Number(anio);
    if (estado_nomina) where.estado_nomina = String(estado_nomina);
    if (id_operario)   where.id_operario  = BigInt(String(id_operario));

    const [remuneraciones, total] = await Promise.all([
      prisma.remuneracionMensual.findMany({
        where,
        skip,
        take:    Number(limit),
        orderBy: [{ anio_periodo: 'desc' }, { mes_periodo: 'desc' }],
        include: {
          operario: {
            select: {
              rut_operario:    true,
              nombre_completo: true,
              cargo:           true,
            },
          },
        },
      }),
      prisma.remuneracionMensual.count({ where }),
    ]);

    // Enriquecer con nombre del período
    const enriquecidas = remuneraciones.map((r) => ({
      ...r,
      nombre_periodo: `${MESES_ES[r.mes_periodo] ?? r.mes_periodo} ${r.anio_periodo}`,
    }));

    res.status(200).json({
      success: true,
      data:    serialize(enriquecidas),
      meta: {
        page:       Number(page),
        limit:      Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('[RemuneracionController.listRemuneraciones]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar remuneraciones.' });
  }
}

// ═══════════════════════════════════════════════════════════════
// GET /api/v1/rrhh/remuneraciones/periodos
// Devuelve el listado de períodos únicos que ya tienen nómina cerrada.
// Útil para poblar el selector de mes/año en el frontend.
// ═══════════════════════════════════════════════════════════════
export async function listPeriodos(req: Request, res: Response): Promise<void> {
  try {
    // Períodos distintos donde hay nómina, ordenados de más reciente a más antiguo
    const raw = await prisma.remuneracionMensual.findMany({
      select:  { mes_periodo: true, anio_periodo: true, estado_nomina: true },
      distinct: ['mes_periodo', 'anio_periodo'],
      orderBy: [{ anio_periodo: 'desc' }, { mes_periodo: 'desc' }],
    });

    const periodos = raw.map((p) => ({
      mes:            p.mes_periodo,
      anio:           p.anio_periodo,
      nombre_periodo: `${MESES_ES[p.mes_periodo] ?? p.mes_periodo} ${p.anio_periodo}`,
      estado_nomina:  p.estado_nomina,
    }));

    res.status(200).json({ success: true, data: periodos });
  } catch (error) {
    console.error('[RemuneracionController.listPeriodos]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar períodos.' });
  }
}
