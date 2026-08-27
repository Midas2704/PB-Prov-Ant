// src/controllers/treasury.controller.ts
// ============================================================
// TreasuryController — Tesorería: Cupos de Crédito y Fichas de Cliente
//
// Tablas del schema pb_finanzas_rrhh disponibles para este módulo:
//   - cupo_credito_cliente   (Prisma: cupoCreditoCliente)
//   - ficha_clientefinanciero (Prisma: fichaClienteFinanciero)
//
// Tablas eliminadas del schema antiguo (no migradas al nuevo):
//   - factura_compra, detalle_factura_compra, gasto_caja_chica,
//     movimiento_financiero, proveedor, categoria_gasto
//
// NOTA: Las funciones de Purchase Invoices y Petty Cash retornan 410
// para informar al frontend que esas entidades ya no existen.
// ============================================================

import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';

// ─── Helper de serialización ─────────────────────────────────
const serialize = (data: any): any =>
  JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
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

// ════════════════════════════════════════════
// CUPOS DE CRÉDITO
// ════════════════════════════════════════════

// ─────────────────────────────────────────────
// GET /api/v1/finance/credit-quotas
// Query: ?rut_cliente=&estado=&page=1&limit=20
// ─────────────────────────────────────────────
export async function listCreditQuotas(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '20', rut_cliente, estado } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.CupoCreditoClienteWhereInput = {};
    if (rut_cliente) where.rut_cliente = String(rut_cliente);
    if (estado) where.estado = String(estado);

    const [cupos, total] = await Promise.all([
      prisma.cupoCreditoCliente.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { vigencia: 'desc' },
        include: {
          cliente: { select: { razon_social: true, estado_cliente: true } },
        },
      }),
      prisma.cupoCreditoCliente.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: serialize(cupos),
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('[TreasuryController.listCreditQuotas]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar cupos de crédito.' });
  }
}

// ─────────────────────────────────────────────
// POST /api/v1/finance/credit-quotas
// Body requerido: { rut_cliente, cupo_aprobado, vigencia }
// Body opcional:  { score_confianza, monto_utilizado }
// ─────────────────────────────────────────────
export async function createCreditQuota(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body;

    const camposFaltantes: string[] = [];
    if (!body.rut_cliente) camposFaltantes.push('rut_cliente');
    if (!body.cupo_aprobado) camposFaltantes.push('cupo_aprobado');
    if (!body.vigencia) camposFaltantes.push('vigencia');

    if (camposFaltantes.length > 0) {
      res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.',
        fields: camposFaltantes,
      });
      return;
    }

    // Verificar que el cliente exista
    const cliente = await prisma.clienteFinanciero.findUnique({
      where: { rut_cliente: String(body.rut_cliente) },
    });

    if (!cliente) {
      res.status(404).json({
        success: false,
        code: 'CLIENT_NOT_FOUND',
        message: `No existe un cliente con RUT ${body.rut_cliente}.`,
      });
      return;
    }

    const cupo = await prisma.cupoCreditoCliente.create({
      data: {
        rut_cliente: String(body.rut_cliente),
        cupo_aprobado: new Prisma.Decimal(Number(body.cupo_aprobado)),
        monto_utilizado: body.monto_utilizado
          ? new Prisma.Decimal(Number(body.monto_utilizado))
          : new Prisma.Decimal(0),
        score_confianza: body.score_confianza ? Number(body.score_confianza) : 100,
        vigencia: new Date(body.vigencia),
        estado: 'ACTIVO',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Cupo de crédito creado correctamente.',
      data: serialize(cupo),
    });
  } catch (error) {
    console.error('[TreasuryController.createCreditQuota]', error);
    res.status(500).json({ success: false, message: 'Error interno al crear cupo de crédito.' });
  }
}

// ─────────────────────────────────────────────
// PATCH /api/v1/finance/credit-quotas/:id/status
// Body: { estado: 'ACTIVO' | 'SUSPENDIDO' | 'VENCIDO' }
// ─────────────────────────────────────────────
export async function updateCreditQuotaStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { estado } = req.body;

    const estadosValidos = ['ACTIVO', 'SUSPENDIDO', 'VENCIDO'];
    if (!estado || !estadosValidos.includes(String(estado))) {
      res.status(400).json({
        success: false,
        code: 'INVALID_STATE',
        message: `Estado inválido. Valores permitidos: ${estadosValidos.join(', ')}.`,
      });
      return;
    }

    const existe = await prisma.cupoCreditoCliente.findUnique({
      where: { id_cupo: id },
    });

    if (!existe) {
      res.status(404).json({
        success: false,
        code: 'CUPO_NOT_FOUND',
        message: `Cupo de crédito con ID ${req.params.id} no encontrado.`,
      });
      return;
    }

    const actualizado = await prisma.cupoCreditoCliente.update({
      where: { id_cupo: id },
      data: { estado: String(estado) },
    });

    res.status(200).json({
      success: true,
      message: `Cupo de crédito actualizado a '${estado}'.`,
      data: serialize(actualizado),
    });
  } catch (error) {
    console.error('[TreasuryController.updateCreditQuotaStatus]', error);
    res.status(500).json({ success: false, message: 'Error interno al actualizar el cupo.' });
  }
}

// ════════════════════════════════════════════
// FICHAS DE CLIENTE
// ════════════════════════════════════════════

// ─────────────────────────────────────────────
// GET /api/v1/finance/client-files?rut_cliente=
// ─────────────────────────────────────────────
export async function listClientFiles(req: Request, res: Response): Promise<void> {
  try {
    const { rut_cliente, page = '1', limit = '20' } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.FichaClienteFinancieroWhereInput = {};
    if (rut_cliente) where.rut_cliente = String(rut_cliente);

    const [fichas, total] = await Promise.all([
      prisma.fichaClienteFinanciero.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { fecha_creacion: 'desc' },
        include: {
          cliente: { select: { razon_social: true, estado_cliente: true } },
        },
      }),
      prisma.fichaClienteFinanciero.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: serialize(fichas),
      meta: { page: Number(page), limit: Number(limit), total },
    });
  } catch (error) {
    console.error('[TreasuryController.listClientFiles]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}

// ─────────────────────────────────────────────
// POST /api/v1/finance/client-files
// Body: { rut_cliente, observaciones?, estado_revision? }
// ─────────────────────────────────────────────
export async function createClientFile(req: Request, res: Response): Promise<void> {
  try {
    const { rut_cliente, observaciones, estado_revision } = req.body;

    if (!rut_cliente) {
      res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'El campo rut_cliente es obligatorio.',
      });
      return;
    }

    const cliente = await prisma.clienteFinanciero.findUnique({
      where: { rut_cliente: String(rut_cliente) },
    });

    if (!cliente) {
      res.status(404).json({
        success: false,
        code: 'CLIENT_NOT_FOUND',
        message: `No existe un cliente con RUT ${rut_cliente}.`,
      });
      return;
    }

    const ficha = await prisma.fichaClienteFinanciero.create({
      data: {
        rut_cliente: String(rut_cliente),
        observaciones: observaciones ? String(observaciones) : null,
        estado_revision: estado_revision ? String(estado_revision) : 'APROBADO',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Ficha de cliente creada correctamente.',
      data: serialize(ficha),
    });
  } catch (error) {
    console.error('[TreasuryController.createClientFile]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}

// ════════════════════════════════════════════
// STUBS 410 — Entidades eliminadas del schema
// ════════════════════════════════════════════

const removedFeatureResponse = (name: string) =>
  (_req: Request, res: Response): void => {
    res.status(410).json({
      success: false,
      code: 'FEATURE_REMOVED',
      message: `'${name}' fue eliminado en la migración al schema desacoplado pb_finanzas_rrhh.`,
    });
  };

export const listPurchaseInvoices = removedFeatureResponse('Facturas de Compra');
export const createPurchaseInvoice = removedFeatureResponse('Facturas de Compra');
export const getPurchaseInvoice = removedFeatureResponse('Facturas de Compra');
export const payPurchaseInvoice = removedFeatureResponse('Facturas de Compra');
export const listPettyCash = removedFeatureResponse('Gastos de Caja Chica');
export const createPettyCash = removedFeatureResponse('Gastos de Caja Chica');
export const validatePettyCash = removedFeatureResponse('Gastos de Caja Chica');
export const listReconciliations = removedFeatureResponse('Conciliación Bancaria');
export const listExpenseCategories = removedFeatureResponse('Categorías de Gasto');
