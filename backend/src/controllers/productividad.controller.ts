// src/controllers/productividad.controller.ts
// ============================================================
// ProductividadController — Registro diario de tratos (RRHH)
// Tabla: productividad_diaria (Prisma: productividadDiaria)
//
// Endpoints:
//   GET  /api/v1/rrhh/productividad     → listProductividad
//   POST /api/v1/rrhh/productividad     → createProductividad
//   GET  /api/v1/rrhh/productividad/resumen → getResumenDiario
// ============================================================

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';

// ─── Serialización BigInt + Decimal ──────────────────────────
const serialize = (data: any): any =>
  JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
      if (value !== null && typeof value === 'object' && typeof value.toFixed === 'function')
        return value.toFixed(2);
      return value;
    }),
  );

// ── GET /api/v1/rrhh/productividad ───────────────────────────
// Query: ?page=1&limit=50&fecha=YYYY-MM-DD&id_operario=&id_tarea=
// Por defecto devuelve el día actual si no se especifica fecha.
export async function listProductividad(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '50', fecha, id_operario, id_tarea } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.ProductividadDiariaWhereInput = {};

    // Filtrar por fecha (por defecto: hoy)
    const fechaFiltro = fecha ? new Date(String(fecha)) : new Date();
    fechaFiltro.setHours(0, 0, 0, 0);
    const fechaSiguiente = new Date(fechaFiltro);
    fechaSiguiente.setDate(fechaSiguiente.getDate() + 1);

    where.fecha_labor = {
      gte: fechaFiltro,
      lt:  fechaSiguiente,
    };

    if (id_operario) where.id_operario = BigInt(String(id_operario));
    if (id_tarea)    where.id_tarea    = BigInt(String(id_tarea));

    const [registros, total] = await Promise.all([
      prisma.productividadDiaria.findMany({
        where,
        skip,
        take:    Number(limit),
        orderBy: { hora_captura: 'desc' },
        include: {
          operario: {
            select: { id_operario: true, nombre_completo: true, cargo: true, rut_operario: true },
          },
          tarea: {
            select: { id_tarea: true, codigo_labor: true, descripcion: true, valor_unitario_trato: true },
          },
        },
      }),
      prisma.productividadDiaria.count({ where }),
    ]);

    // Calcular el monto de trato por cada registro: cantidad × valor_unitario
    const registrosConMonto = registros.map((r) => ({
      ...r,
      monto_trato: (Number(r.tarea.valor_unitario_trato) * r.cantidad_realizada).toFixed(2),
    }));

    res.status(200).json({
      success: true,
      data:    serialize(registrosConMonto),
      meta: {
        page: Number(page), limit: Number(limit), total,
        totalPages: Math.ceil(total / Number(limit)),
        fecha_consultada: fechaFiltro.toISOString().split('T')[0],
      },
    });
  } catch (error) {
    console.error('[ProductividadController.listProductividad]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar productividad.' });
  }
}

// ── POST /api/v1/rrhh/productividad ──────────────────────────
// Body requerido: { id_operario, id_tarea, cantidad_realizada }
// Body opcional:  { fecha_labor }  ← default: hoy
//
// Usa $transaction para: verificar existencia de operario y tarea,
// luego crear el registro de productividad de forma atómica.
export async function createProductividad(req: Request, res: Response): Promise<void> {
  try {
    const { id_operario, id_tarea, cantidad_realizada, fecha_labor } = req.body;

    // Validación de campos obligatorios
    const faltantes: string[] = [];
    if (!id_operario)                faltantes.push('id_operario');
    if (!id_tarea)                   faltantes.push('id_tarea');
    if (cantidad_realizada == null)  faltantes.push('cantidad_realizada');
    if (faltantes.length > 0) {
      res.status(400).json({ success: false, code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.', fields: faltantes });
      return;
    }

    const cantidad = Number(cantidad_realizada);
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      res.status(400).json({ success: false, code: 'INVALID_CANTIDAD',
        message: 'cantidad_realizada debe ser un entero positivo mayor a 0.' });
      return;
    }

    const idOperarioBig = BigInt(id_operario);
    const idTareaBig    = BigInt(id_tarea);

    // Transacción: verificar existencia + crear registro
    const resultado = await prisma.$transaction(async (tx) => {
      // Verificar que el operario existe y está activo
      const operario = await tx.operario.findUnique({
        where:  { id_operario: idOperarioBig },
        select: { id_operario: true, activo: true, nombre_completo: true },
      });
      if (!operario) {
        throw new Error(`OPERARIO_NOT_FOUND:No existe un operario con ID ${id_operario}.`);
      }
      if (!operario.activo) {
        throw new Error(`OPERARIO_INACTIVE:El operario ${operario.nombre_completo} está dado de baja.`);
      }

      // Verificar que la tarea existe
      const tarea = await tx.tareaCatalogada.findUnique({
        where:  { id_tarea: idTareaBig },
        select: { id_tarea: true, codigo_labor: true, valor_unitario_trato: true },
      });
      if (!tarea) {
        throw new Error(`TAREA_NOT_FOUND:No existe una tarea con ID ${id_tarea}.`);
      }

      // Crear el registro de productividad
      const produccion = await tx.productividadDiaria.create({
        data: {
          id_operario:       idOperarioBig,
          id_tarea:          idTareaBig,
          cantidad_realizada: cantidad,
          fecha_labor:       fecha_labor ? new Date(String(fecha_labor)) : new Date(),
        },
        include: {
          operario: { select: { nombre_completo: true, cargo: true } },
          tarea:    { select: { codigo_labor: true, descripcion: true, valor_unitario_trato: true } },
        },
      });

      // Monto calculado en el momento del registro (snapshot del valor)
      const monto_trato = (Number(tarea.valor_unitario_trato) * cantidad).toFixed(2);

      return { produccion, monto_trato };
    });

    res.status(201).json({
      success: true,
      message: 'Registro de productividad creado correctamente.',
      data:    serialize({ ...resultado.produccion, monto_trato: resultado.monto_trato }),
    });
  } catch (error: any) {
    console.error('[ProductividadController.createProductividad]', error);

    // Errores de negocio lanzados desde la transacción
    if (typeof error.message === 'string' && error.message.includes(':')) {
      const [code, message] = error.message.split(':');
      const statusMap: Record<string, number> = {
        OPERARIO_NOT_FOUND: 404,
        OPERARIO_INACTIVE:  400,
        TAREA_NOT_FOUND:    404,
      };
      res.status(statusMap[code] ?? 400).json({ success: false, code, message });
      return;
    }

    res.status(500).json({ success: false, message: 'Error interno al registrar productividad.' });
  }
}

// ── GET /api/v1/rrhh/productividad/resumen ────────────────────
// Devuelve el resumen del día: total tratos, monto total,
// desglosado por operario. Sin parámetros = hoy.
// Query: ?fecha=YYYY-MM-DD
export async function getResumenDiario(req: Request, res: Response): Promise<void> {
  try {
    const { fecha } = req.query;

    const fechaConsulta = fecha ? new Date(String(fecha)) : new Date();
    fechaConsulta.setHours(0, 0, 0, 0);
    const fechaSiguiente = new Date(fechaConsulta);
    fechaSiguiente.setDate(fechaSiguiente.getDate() + 1);

    const registros = await prisma.productividadDiaria.findMany({
      where: {
        fecha_labor: { gte: fechaConsulta, lt: fechaSiguiente },
      },
      include: {
        operario: { select: { id_operario: true, nombre_completo: true, cargo: true } },
        tarea:    { select: { codigo_labor: true, descripcion: true, valor_unitario_trato: true } },
      },
    });

    // Agrupar por operario
    const porOperario: Record<string, {
      id_operario: string;
      nombre_completo: string;
      cargo: string;
      total_tratos: number;
      monto_total: number;
      detalle: Array<{ codigo_labor: string; descripcion: string; cantidad: number; monto: number }>;
    }> = {};

    for (const r of registros) {
      const key = r.id_operario.toString();
      const montoLinea = Number(r.tarea.valor_unitario_trato) * r.cantidad_realizada;

      if (!porOperario[key]) {
        porOperario[key] = {
          id_operario:    r.id_operario.toString(),
          nombre_completo: r.operario.nombre_completo,
          cargo:          r.operario.cargo,
          total_tratos:   0,
          monto_total:    0,
          detalle:        [],
        };
      }

      porOperario[key].total_tratos += r.cantidad_realizada;
      porOperario[key].monto_total  += montoLinea;
      porOperario[key].detalle.push({
        codigo_labor: r.tarea.codigo_labor,
        descripcion:  r.tarea.descripcion,
        cantidad:     r.cantidad_realizada,
        monto:        montoLinea,
      });
    }

    const resumenArray = Object.values(porOperario).map((op) => ({
      ...op,
      monto_total: parseFloat(op.monto_total.toFixed(2)),
    }));

    const totales = {
      total_registros:  registros.length,
      total_operarios:  resumenArray.length,
      monto_global:     parseFloat(resumenArray.reduce((s, o) => s + o.monto_total, 0).toFixed(2)),
    };

    res.status(200).json({
      success: true,
      data: {
        fecha:    fechaConsulta.toISOString().split('T')[0],
        totales,
        operarios: resumenArray,
      },
    });
  } catch (error) {
    console.error('[ProductividadController.getResumenDiario]', error);
    res.status(500).json({ success: false, message: 'Error interno al obtener el resumen.' });
  }
}
