// src/routes/billing.routes.ts — Incremento 1
import { Router } from 'express';
import {
  listQuotations, getQuotation, createQuotation, updateQuotation,
  approveQuotation, convertQuotationToSalesOrder,
  listSalesOrders, createSalesOrder, getSalesOrder,
  updateSalesOrderStatus, applyDiscount, voidSalesOrder,
  linkDocument, getExchangeRate,
} from '../controllers/billing.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';

const router = Router();
router.use(authMiddleware, auditMiddleware);

// ─── Cotizaciones ────────────────────────────────────────────
router.get('/quotations',              requirePermission('finanzas','leer'),    listQuotations);
router.post('/quotations',             requirePermission('finanzas','crear'),   createQuotation);
router.get('/quotations/:id',          requirePermission('finanzas','leer'),    getQuotation);
router.put('/quotations/:id',          requirePermission('finanzas','editar'),  updateQuotation);
router.post('/quotations/:id/approve', requirePermission('finanzas','editar'),  approveQuotation);
router.post('/quotations/:id/convert', requirePermission('finanzas','crear'),   convertQuotationToSalesOrder);

// ─── Notas de Venta ──────────────────────────────────────────
router.get('/sales-orders',                   requirePermission('finanzas','leer'),    listSalesOrders);
router.post('/sales-orders',                  requirePermission('finanzas','crear'),   createSalesOrder);
router.get('/sales-orders/:id',               requirePermission('finanzas','leer'),    getSalesOrder);
router.patch('/sales-orders/:id/status',      requirePermission('finanzas','editar'),  updateSalesOrderStatus);
router.patch('/sales-orders/:id/discount',    requirePermission('finanzas','editar'),  applyDiscount);
router.post('/sales-orders/:id/void',         requirePermission('finanzas','eliminar'),voidSalesOrder);
router.patch('/sales-orders/:id/link-document', requirePermission('finanzas','editar'), linkDocument);

// ─── Utilidades ──────────────────────────────────────────────
router.get('/exchange-rate', requirePermission('finanzas','leer'), getExchangeRate);

export default router;
