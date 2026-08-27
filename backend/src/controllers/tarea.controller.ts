// src/controllers/tarea.controller.ts
// ============================================================
// TareaController — Catálogo de Labores/Tratos (RRHH)
// Tabla: tarea_catalogada (Prisma: tareaCatalogada)
//
// Endpoints:
//   GET  /api/v1/rrhh/tareas       → listTareas
//   GET  /api/v1/rrhh/tareas/:id   → getTarea
//   POST /api/v1/rrhh/tareas       → createTarea (codigo_labor autogenerado)
//   PUT  /api/v1/rrhh/tareas/:id   → updateTarea (solo descripcion / valor)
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

// ─── Generador de código LAB-NNN ─────────────────────────────
// Lee el último registro y extrae el número del código para incrementarlo.
// Si no hay tareas → LAB-001. Si el último es LAB-007 → LAB-008.
async function generarCodigoLabor(): Promise<string> {
  const ultima = await prisma.tareaCatalogada.findFirst({
    orderBy: { id_tarea: 'desc' },
    select:  { codigo_labor: true, id_tarea: true },
  });

  let siguiente = 1;
  if (ultima) {
    const match = ultima.codigo_labor.match(/(\d+)$/);
    siguiente = match ? parseInt(match[1], 10) + 1 : Number(ultima.id_tarea) + 1;
  }

  return `LAB-${String(siguiente).padStart(3, '0')}`;
}

// ── GET /api/v1/rrhh/tareas ───────────────────────────────────
export async function listTareas(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '50', search } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.TareaCatalogadaWhereInput = {};
    if (search) {
      where.OR = [
        { codigo_labor: { contains: String(search), mode: 'insensitive' } },
        { descripcion:  { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const [tareas, total] = await Promise.all([
      prisma.tareaCatalogada.findMany({
        where,
        skip,
        take:    Number(limit),
        orderBy: { id_tarea: 'asc' },
        include: { _count: { select: { productividades: true } } },
      }),
      prisma.tareaCatalogada.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data:    serialize(tareas),
      meta: {
        page: Number(page), limit: Number(limit), total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('[TareaController.listTareas]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar tareas.' });
  }
}

// ── GET /api/v1/rrhh/tareas/:id ──────────────────────────────
export async function getTarea(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const tarea = await prisma.tareaCatalogada.findUnique({
      where:   { id_tarea: id },
      include: {
        productividades: {
          orderBy: { fecha_labor: 'desc' },
          take:    10,
          include: { operario: { select: { nombre_completo: true, cargo: true } } },
        },
        _count: { select: { productividades: true } },
      },
    });

    if (!tarea) {
      res.status(404).json({ success: false, code: 'TAREA_NOT_FOUND',
        message: `Tarea con ID ${req.params.id} no encontrada.` });
      return;
    }

    res.status(200).json({ success: true, data: serialize(tarea) });
  } catch (error) {
    console.error('[TareaController.getTarea]', error);
    res.status(500).json({ success: false, message: 'Error interno al obtener la tarea.' });
  }
}

// ── POST /api/v1/rrhh/tareas ─────────────────────────────────
// Body requerido: { descripcion, valor_unitario_trato }
// Body opcional:  { codigo_labor }  ← se autogenera si no viene
export async function createTarea(req: Request, res: Response): Promise<void> {
  try {
    const { descripcion, valor_unitario_trato, codigo_labor: codigoManual } = req.body;

    const faltantes: string[] = [];
    if (!descripcion)                  faltantes.push('descripcion');
    if (valor_unitario_trato == null)  faltantes.push('valor_unitario_trato');
    if (faltantes.length > 0) {
      res.status(400).json({ success: false, code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.', fields: faltantes });
      return;
    }

    const valor = Number(valor_unitario_trato);
    if (isNaN(valor) || valor < 0) {
      res.status(400).json({ success: false, code: 'INVALID_VALOR',
        message: 'El valor_unitario_trato debe ser un número positivo.' });
      return;
    }

    const codigo_labor = codigoManual
      ? String(codigoManual).trim().toUpperCase()
      : await generarCodigoLabor();

    const tarea = await prisma.tareaCatalogada.create({
      data: {
        codigo_labor,
        descripcion:          String(descripcion).trim(),
        valor_unitario_trato: new Prisma.Decimal(valor),
      },
    });

    res.status(201).json({
      success: true,
      message: `Tarea ${tarea.codigo_labor} creada correctamente.`,
      data:    serialize(tarea),
    });
  } catch (error: any) {
    console.error('[TareaController.createTarea]', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ success: false, code: 'CODIGO_DUPLICADO',
        message: 'El código de labor ya existe. Omite el campo codigo_labor para que se autogenere.' });
      return;
    }
    res.status(500).json({ success: false, message: 'Error interno al crear la tarea.' });
  }
}

// ── PUT /api/v1/rrhh/tareas/:id ──────────────────────────────
// Campos editables: descripcion, valor_unitario_trato
// codigo_labor es INMUTABLE (identificador de negocio)
export async function updateTarea(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { valor_unitario_trato, descripcion } = req.body;

    const existe = await prisma.tareaCatalogada.findUnique({ where: { id_tarea: id } });
    if (!existe) {
      res.status(404).json({ success: false, code: 'TAREA_NOT_FOUND',
        message: `Tarea con ID ${req.params.id} no encontrada.` });
      return;
    }

    const updateData: Prisma.TareaCatalogadaUpdateInput = {};
    if (descripcion !== undefined) updateData.descripcion = String(descripcion).trim();
    if (valor_unitario_trato !== undefined) {
      const valor = Number(valor_unitario_trato);
      if (isNaN(valor) || valor < 0) {
        res.status(400).json({ success: false, code: 'INVALID_VALOR',
          message: 'El valor_unitario_trato debe ser un número positivo.' });
        return;
      }
      updateData.valor_unitario_trato = new Prisma.Decimal(valor);
    }

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({ success: false, code: 'NO_FIELDS_TO_UPDATE',
        message: 'Envía al menos descripcion o valor_unitario_trato para actualizar.' });
      return;
    }

    const actualizada = await prisma.tareaCatalogada.update({
      where: { id_tarea: id }, data: updateData,
    });

    res.status(200).json({
      success: true,
      message: `Tarea ${actualizada.codigo_labor} actualizada.`,
      data:    serialize(actualizada),
    });
  } catch (error) {
    console.error('[TareaController.updateTarea]', error);
    res.status(500).json({ success: false, message: 'Error interno al actualizar la tarea.' });
  }
}
