// src/routes/payments.routes.ts
// Rutas del módulo Pagos (schema pb_finanzas_rrhh)
// Entidades activas: pago_cliente
// Stubs 410: asignación de pagos, hitos de cobro

import { Router } from 'express';
import {
  listPayments,
  registerPayment,
  getPayment,
  updatePaymentStatus,
  // Stubs de compatibilidad (410)
  assignPayment,
  listPaymentMethods,
  listCollectionMilestones,
  getClientCreditLimit,
} from '../controllers/payments.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';

const router = Router();

router.use(authMiddleware, auditMiddleware);

// ─── Pagos de clientes (ACTIVOS) ────────────
router.get('/payments',                requirePermission('finanzas', 'leer'),   listPayments);
router.post('/payments',               requirePermission('finanzas', 'crear'),  registerPayment);
router.get('/payments/:id',            requirePermission('finanzas', 'leer'),   getPayment);
router.patch('/payments/:id/status',   requirePermission('finanzas', 'editar'), updatePaymentStatus);

// ─── Catálogos y legacy ──────────────────────
router.get('/payment-methods',                  requirePermission('finanzas', 'leer'), listPaymentMethods);
router.post('/payments/:id/assign',             requirePermission('finanzas', 'editar'), assignPayment);
router.get('/collection-milestones',            requirePermission('finanzas', 'leer'), listCollectionMilestones);
router.get('/credit-limits/:rut_cliente',       requirePermission('finanzas', 'leer'), getClientCreditLimit);

export default router;
