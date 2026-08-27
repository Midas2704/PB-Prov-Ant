// src/controllers/operario.controller.ts
// ============================================================
// OperarioController — Directorio de Personal (RRHH)
//
// Tablas involucradas:
//   - operario  (nómina de personal operativo)
//
// Endpoints:
//   GET    /api/v1/rrhh/operarios            → listOperarios
//   GET    /api/v1/rrhh/operarios/:id        → getOperario
//   POST   /api/v1/rrhh/operarios            → createOperario
//   PUT    /api/v1/rrhh/operarios/:id        → updateOperario
//   PATCH  /api/v1/rrhh/operarios/:id/toggle → toggleOperarioActivo
// ============================================================

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';

// ─── Helper: serializa BigInt y Decimal para JSON ────────────
// Decimal → string numérico legible por el frontend
// BigInt  → string (JSON.stringify los rechaza nativamente)
const serialize = (data: any): any =>
  JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
      // Los objetos Decimal de Prisma exponen .toFixed()
      if (
        value !== null &&
        typeof value === 'object' &&
        typeof value.toFixed === 'function'
      ) {
        return value.toFixed(2);
      }
      return value;
    }),
  );

// ─────────────────────────────────────────────────────────────
// GET /api/v1/rrhh/operarios
// Query params:
//   ?page=1        → paginación (default 1)
//   ?limit=20      → registros por página (default 20)
//   ?search=texto  → filtra por RUT exacto o nombre parcial
//   ?activo=true   → filtrar solo activos (default: todos)
// ─────────────────────────────────────────────────────────────
export async function listOperarios(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '20', search, activo } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    // ── Construcción dinámica del filtro ──────────────────────
    const where: Prisma.OperarioWhereInput = {};

    // Filtro de estado activo/inactivo
    if (activo !== undefined) {
      where.activo = activo === 'true';
    }

    // Búsqueda libre por RUT exacto o nombre parcial
    if (search) {
      where.OR = [
        { rut_operario: { equals: String(search), mode: 'insensitive' } },
        { nombre_completo: { contains: String(search), mode: 'insensitive' } },
        { cargo: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    // ── Consulta en paralelo: datos + conteo total ────────────
    const [operarios, total] = await Promise.all([
      prisma.operario.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { nombre_completo: 'asc' },
        select: {
          id_operario:         true,
          rut_operario:        true,
          nombre_completo:     true,
          cargo:               true,
          sueldo_base_mensual: true,
          activo:              true,
          fecha_ingreso:       true,
        },
      }),
      prisma.operario.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: serialize(operarios),
      meta: {
        page:        Number(page),
        limit:       Number(limit),
        total,
        totalPages:  Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('[OperarioController.listOperarios]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar operarios.' });
  }
}

// ─────────────────────────────────────────────────────────────
// GET /api/v1/rrhh/operarios/:id
// Devuelve un operario completo con sus últimas productividades
// y el resumen de su última remuneración cerrada.
// ─────────────────────────────────────────────────────────────
export async function getOperario(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);

    const operario = await prisma.operario.findUnique({
      where: { id_operario: id },
      include: {
        // Últimas 10 entradas de productividad con descripción de tarea
        productividades: {
          orderBy: { fecha_labor: 'desc' },
          take: 10,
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
        // Última remuneración registrada
        remuneraciones: {
          orderBy: [{ anio_periodo: 'desc' }, { mes_periodo: 'desc' }],
          take: 1,
        },
      },
    });

    if (!operario) {
      res.status(404).json({
        success: false,
        code: 'OPERARIO_NOT_FOUND',
        message: `No se encontró el operario con ID ${req.params.id}.`,
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: serialize(operario),
    });
  } catch (error) {
    console.error('[OperarioController.getOperario]', error);

    // ID con formato inválido (ej: letras en lugar de número)
    if (error instanceof SyntaxError || (error as any).message?.includes('Cannot convert')) {
      res.status(400).json({ success: false, code: 'INVALID_ID', message: 'El ID proporcionado no es válido.' });
      return;
    }

    res.status(500).json({ success: false, message: 'Error interno al obtener el operario.' });
  }
}

// ─────────────────────────────────────────────────────────────
// POST /api/v1/rrhh/operarios
// Body requerido:
//   { rut_operario, nombre_completo, cargo, sueldo_base_mensual }
// Body opcional:
//   { activo, fecha_ingreso }
// ─────────────────────────────────────────────────────────────
export async function createOperario(req: Request, res: Response): Promise<void> {
  try {
    const {
      rut_operario,
      nombre_completo,
      cargo,
      sueldo_base_mensual,
      activo = true,
      fecha_ingreso,
    } = req.body;

    // ── Validación de campos obligatorios ─────────────────────
    const camposFaltantes: string[] = [];
    if (!rut_operario)        camposFaltantes.push('rut_operario');
    if (!nombre_completo)     camposFaltantes.push('nombre_completo');
    if (!cargo)               camposFaltantes.push('cargo');
    if (sueldo_base_mensual === undefined || sueldo_base_mensual === null) {
      camposFaltantes.push('sueldo_base_mensual');
    }

    if (camposFaltantes.length > 0) {
      res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.',
        fields: camposFaltantes,
      });
      return;
    }

    // ── Validación del sueldo base ────────────────────────────
    const sueldo = Number(sueldo_base_mensual);
    if (isNaN(sueldo) || sueldo < 0) {
      res.status(400).json({
        success: false,
        code: 'INVALID_SUELDO',
        message: 'El sueldo_base_mensual debe ser un número positivo.',
      });
      return;
    }

    // ── Inserción en BD ───────────────────────────────────────
    const nuevoOperario = await prisma.operario.create({
      data: {
        rut_operario:        String(rut_operario).trim().toUpperCase(),
        nombre_completo:     String(nombre_completo).trim(),
        cargo:               String(cargo).trim(),
        sueldo_base_mensual: new Prisma.Decimal(sueldo),
        activo:              Boolean(activo),
        ...(fecha_ingreso && { fecha_ingreso: new Date(fecha_ingreso) }),
      },
    });

    res.status(201).json({
      success: true,
      message: 'Operario registrado exitosamente.',
      data: serialize(nuevoOperario),
    });
  } catch (error: any) {
    console.error('[OperarioController.createOperario]', error);

    // ── Error de unicidad (RUT duplicado) — código P2002 Prisma ─
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({
        success: false,
        code: 'RUT_DUPLICADO',
        message: `Ya existe un operario registrado con el RUT proporcionado.`,
      });
      return;
    }

    res.status(500).json({ success: false, message: 'Error interno al registrar el operario.' });
  }
}

// ─────────────────────────────────────────────────────────────
// PUT /api/v1/rrhh/operarios/:id
// Actualiza datos editables de un operario existente.
// El campo rut_operario NO es editable (es el identificador único).
// ─────────────────────────────────────────────────────────────
export async function updateOperario(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { nombre_completo, cargo, sueldo_base_mensual, fecha_ingreso } = req.body;

    // Verificar existencia primero
    const existe = await prisma.operario.findUnique({ where: { id_operario: id } });
    if (!existe) {
      res.status(404).json({
        success: false,
        code: 'OPERARIO_NOT_FOUND',
        message: `No se encontró el operario con ID ${req.params.id}.`,
      });
      return;
    }

    // ── Construir objeto de actualización solo con los campos enviados ──
    const updateData: Prisma.OperarioUpdateInput = {};

    if (nombre_completo !== undefined) updateData.nombre_completo = String(nombre_completo).trim();
    if (cargo !== undefined)           updateData.cargo = String(cargo).trim();
    if (fecha_ingreso !== undefined)   updateData.fecha_ingreso = new Date(fecha_ingreso);

    if (sueldo_base_mensual !== undefined) {
      const sueldo = Number(sueldo_base_mensual);
      if (isNaN(sueldo) || sueldo < 0) {
        res.status(400).json({
          success: false,
          code: 'INVALID_SUELDO',
          message: 'El sueldo_base_mensual debe ser un número positivo.',
        });
        return;
      }
      updateData.sueldo_base_mensual = new Prisma.Decimal(sueldo);
    }

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({
        success: false,
        code: 'NO_FIELDS_TO_UPDATE',
        message: 'No se enviaron campos válidos para actualizar.',
      });
      return;
    }

    const operarioActualizado = await prisma.operario.update({
      where:  { id_operario: id },
      data:   updateData,
    });

    res.status(200).json({
      success: true,
      message: 'Operario actualizado exitosamente.',
      data: serialize(operarioActualizado),
    });
  } catch (error) {
    console.error('[OperarioController.updateOperario]', error);
    res.status(500).json({ success: false, message: 'Error interno al actualizar el operario.' });
  }
}

// ─────────────────────────────────────────────────────────────
// PATCH /api/v1/rrhh/operarios/:id/toggle
// Activa o desactiva un operario (baja lógica).
// No elimina el registro para preservar historial de RRHH.
// ─────────────────────────────────────────────────────────────
export async function toggleOperarioActivo(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);

    const operario = await prisma.operario.findUnique({
      where:  { id_operario: id },
      select: { id_operario: true, activo: true, nombre_completo: true },
    });

    if (!operario) {
      res.status(404).json({
        success: false,
        code: 'OPERARIO_NOT_FOUND',
        message: `No se encontró el operario con ID ${req.params.id}.`,
      });
      return;
    }

    const nuevoEstado = !operario.activo;

    const actualizado = await prisma.operario.update({
      where: { id_operario: id },
      data:  { activo: nuevoEstado },
      select: {
        id_operario:     true,
        rut_operario:    true,
        nombre_completo: true,
        activo:          true,
      },
    });

    res.status(200).json({
      success: true,
      message: `Operario ${nuevoEstado ? 'activado' : 'dado de baja'} exitosamente.`,
      data: serialize(actualizado),
    });
  } catch (error) {
    console.error('[OperarioController.toggleOperarioActivo]', error);
    res.status(500).json({ success: false, message: 'Error interno al cambiar estado del operario.' });
  }
}
