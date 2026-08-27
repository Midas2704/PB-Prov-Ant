// src/controllers/payments.controller.ts
// ============================================================
// PaymentsController — Pagos de Clientes
//
// Tablas del schema pb_finanzas_rrhh:
//   - pago_cliente      (Prisma: pagoCliente)
//   - nota_venta        (Prisma: notaVenta)     — referencia
//   - cliente_financiero (Prisma: clienteFinanciero) — referencia
//
// Tablas eliminadas del schema antiguo (no migradas):
//   - asignacion_pago_cliente, hito_cobro, medio_pago,
//     limite_credito_cliente, credito_proyecto, alerta_financiera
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
// PAGOS DE CLIENTES
// ════════════════════════════════════════════

// ─────────────────────────────────────────────
// GET /api/v1/finance/payments
// Query: ?page=1&limit=20&estado_pago=&rut_cliente=&desde=&hasta=
// ─────────────────────────────────────────────
export async function listPayments(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '20', estado_pago, rut_cliente, desde, hasta } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: Prisma.PagoClienteWhereInput = {};
    if (estado_pago)  where.estado_pago  = String(estado_pago);
    if (rut_cliente)  where.rut_cliente  = String(rut_cliente);
    if (desde && hasta) {
      where.fecha_pago = {
        gte: new Date(String(desde)),
        lte: new Date(String(hasta)),
      };
    }

    const [pagos, total] = await Promise.all([
      prisma.pagoCliente.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { fecha_pago: 'desc' },
        include: {
          cliente: {
            select: { razon_social: true, tipo_cliente: true },
          },
          nota_venta: {
            select: {
              id_nota_venta:     true,
              folio_factura:     true,
              monto_total:       true,
              estado_pago:       true,
            },
          },
        },
      }),
      prisma.pagoCliente.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: serialize(pagos),
      meta: {
        page:       Number(page),
        limit:      Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('[PaymentsController.listPayments]', error);
    res.status(500).json({ success: false, message: 'Error interno al listar pagos.' });
  }
}

// ─────────────────────────────────────────────
// POST /api/v1/finance/payments
// Body requerido: { rut_cliente, id_nota_venta, monto_pagado, medio_pago }
// Body opcional:  { cantidad_cuotas, fecha_vencimiento_documento }
//
// Medios de pago válidos: Efectivo | Cheque | Transferencia | Tarjeta
// ─────────────────────────────────────────────
export async function registerPayment(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body;

    // Validación de campos obligatorios
    const camposFaltantes: string[] = [];
    if (!body.rut_cliente)    camposFaltantes.push('rut_cliente');
    if (!body.id_nota_venta)  camposFaltantes.push('id_nota_venta');
    if (!body.monto_pagado)   camposFaltantes.push('monto_pagado');
    if (!body.medio_pago)     camposFaltantes.push('medio_pago');

    if (camposFaltantes.length > 0) {
      res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.',
        fields: camposFaltantes,
      });
      return;
    }

    const monto = Number(body.monto_pagado);
    if (isNaN(monto) || monto <= 0) {
      res.status(400).json({
        success: false,
        code: 'INVALID_AMOUNT',
        message: 'El monto_pagado debe ser un número mayor a 0.',
      });
      return;
    }

    const mediosValidos = ['Efectivo', 'Cheque', 'Transferencia', 'Tarjeta'];
    if (!mediosValidos.includes(String(body.medio_pago))) {
      res.status(400).json({
        success: false,
        code: 'INVALID_MEDIO_PAGO',
        message: `Medio de pago inválido. Opciones: ${mediosValidos.join(', ')}.`,
      });
      return;
    }

    // Verificar que la Nota de Venta exista y pertenezca al cliente
    const notaVenta = await prisma.notaVenta.findUnique({
      where: { id_nota_venta: BigInt(body.id_nota_venta) },
    });

    if (!notaVenta) {
      res.status(404).json({
        success: false,
        code: 'NOTA_VENTA_NOT_FOUND',
        message: `No existe una Nota de Venta con ID ${body.id_nota_venta}.`,
      });
      return;
    }

    if (notaVenta.rut_cliente !== String(body.rut_cliente)) {
      res.status(400).json({
        success: false,
        code: 'RUT_MISMATCH',
        message: 'El RUT del cliente no coincide con el de la Nota de Venta.',
      });
      return;
    }

    if (notaVenta.estado_pago === 'ANULADO') {
      res.status(400).json({
        success: false,
        code: 'NV_ANULADA',
        message: 'No se pueden registrar pagos en una Nota de Venta anulada.',
      });
      return;
    }

    // Registrar el pago
    const pago = await prisma.pagoCliente.create({
      data: {
        rut_cliente:                 String(body.rut_cliente),
        id_nota_venta:               BigInt(body.id_nota_venta),
        monto_pagado:                new Prisma.Decimal(monto),
        medio_pago:                  String(body.medio_pago),
        estado_pago:                 'REGISTRADO',
        cantidad_cuotas:             body.cantidad_cuotas     ? Number(body.cantidad_cuotas)         : 1,
        fecha_vencimiento_documento: body.fecha_vencimiento_documento
          ? new Date(body.fecha_vencimiento_documento)
          : null,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Pago registrado correctamente.',
      data: serialize({ id_pago: pago.id_pago, estado_pago: pago.estado_pago }),
    });
  } catch (error) {
    console.error('[PaymentsController.registerPayment]', error);
    res.status(500).json({ success: false, message: 'Error interno al registrar el pago.' });
  }
}

// ─────────────────────────────────────────────
// GET /api/v1/finance/payments/:id
// ─────────────────────────────────────────────
export async function getPayment(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);

    const pago = await prisma.pagoCliente.findUnique({
      where: { id_pago: id },
      include: {
        cliente:    { select: { rut_cliente: true, razon_social: true } },
        nota_venta: { select: { id_nota_venta: true, folio_factura: true, monto_total: true } },
      },
    });

    if (!pago) {
      res.status(404).json({
        success: false,
        code: 'PAYMENT_NOT_FOUND',
        message: `Pago con ID ${req.params.id} no encontrado.`,
      });
      return;
    }

    res.status(200).json({ success: true, data: serialize(pago) });
  } catch (error) {
    console.error('[PaymentsController.getPayment]', error);
    res.status(500).json({ success: false, message: 'Error interno al obtener el pago.' });
  }
}

// ─────────────────────────────────────────────
// PATCH /api/v1/finance/payments/:id/status
// Body: { estado_pago: 'REGISTRADO' | 'CONCILIADO' | 'ANULADO' }
// ─────────────────────────────────────────────
export async function updatePaymentStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { estado_pago } = req.body;

    const estadosValidos = ['REGISTRADO', 'CONCILIADO', 'ANULADO'];
    if (!estado_pago || !estadosValidos.includes(String(estado_pago))) {
      res.status(400).json({
        success: false,
        code: 'INVALID_STATE',
        message: `Estado inválido. Valores permitidos: ${estadosValidos.join(', ')}.`,
      });
      return;
    }

    const existe = await prisma.pagoCliente.findUnique({
      where: { id_pago: id },
      select: { id_pago: true, estado_pago: true },
    });

    if (!existe) {
      res.status(404).json({
        success: false,
        code: 'PAYMENT_NOT_FOUND',
        message: `Pago con ID ${req.params.id} no encontrado.`,
      });
      return;
    }

    const actualizado = await prisma.pagoCliente.update({
      where: { id_pago: id },
      data:  { estado_pago: String(estado_pago) },
      select: { id_pago: true, estado_pago: true },
    });

    res.status(200).json({
      success: true,
      message: `Estado del pago actualizado a '${estado_pago}'.`,
      data: serialize(actualizado),
    });
  } catch (error) {
    console.error('[PaymentsController.updatePaymentStatus]', error);
    res.status(500).json({ success: false, message: 'Error interno al actualizar el estado del pago.' });
  }
}

// ─────────────────────────────────────────────
// Stubs de compatibilidad para rutas del schema anterior
// que ya no existen en pb_finanzas_rrhh
// ─────────────────────────────────────────────
export async function assignPayment(_req: Request, res: Response): Promise<void> {
  res.status(410).json({
    success: false,
    code: 'FEATURE_REMOVED',
    message: 'La asignación de pagos a proyectos/hitos fue eliminada en la migración al schema desacoplado.',
  });
}

export async function listPaymentMethods(_req: Request, res: Response): Promise<void> {
  // En el nuevo schema, medio_pago es un VARCHAR libre. Devolvemos el catálogo fijo.
  res.status(200).json({
    success: true,
    data: ['Efectivo', 'Cheque', 'Transferencia', 'Tarjeta'],
  });
}

export async function listCollectionMilestones(_req: Request, res: Response): Promise<void> {
  res.status(410).json({
    success: false,
    code: 'FEATURE_REMOVED',
    message: 'Los hitos de cobro fueron eliminados en la migración al schema desacoplado.',
  });
}

export async function getClientCreditLimit(req: Request, res: Response): Promise<void> {
  // Redirigir a la consulta de cupo de crédito real del nuevo schema
  try {
    const { rut_cliente } = req.params;

    const cupo = await prisma.cupoCreditoCliente.findFirst({
      where: { rut_cliente: String(rut_cliente), estado: 'ACTIVO' },
      orderBy: { vigencia: 'desc' },
    });

    res.status(200).json({
      success: true,
      data: cupo ? serialize(cupo) : null,
    });
  } catch (error) {
    console.error('[PaymentsController.getClientCreditLimit]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}
