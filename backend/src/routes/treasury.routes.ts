import { Router } from 'express';
import {
  listCreditQuotas,
  createCreditQuota,
  updateCreditQuotaStatus,
  listClientFiles,
  createClientFile,
  listPurchaseInvoices,
  createPurchaseInvoice,
  getPurchaseInvoice,
  payPurchaseInvoice,
  listPettyCash,
  createPettyCash,
  validatePettyCash,
  listReconciliations,
  listExpenseCategories,
} from '../controllers/treasury.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get('/credit-quotas',           requirePermission('tesoreria', 'leer'),   listCreditQuotas);
router.post('/credit-quotas',          requirePermission('tesoreria', 'crear'),  createCreditQuota);
router.patch('/credit-quotas/:id/status', requirePermission('tesoreria', 'editar'), updateCreditQuotaStatus);
router.get('/client-files',  requirePermission('tesoreria', 'leer'),  listClientFiles);
router.post('/client-files', requirePermission('tesoreria', 'crear'), createClientFile);
router.get('/purchase-invoices',          requirePermission('tesoreria', 'leer'),   listPurchaseInvoices);
router.post('/purchase-invoices',         requirePermission('tesoreria', 'crear'),  createPurchaseInvoice);
router.get('/purchase-invoices/:id',      requirePermission('tesoreria', 'leer'),   getPurchaseInvoice);
router.post('/purchase-invoices/:id/pay', requirePermission('tesoreria', 'crear'),  payPurchaseInvoice);
router.get('/petty-cash',                 requirePermission('tesoreria', 'leer'),   listPettyCash);
router.post('/petty-cash',                requirePermission('tesoreria', 'crear'),  createPettyCash);
router.put('/petty-cash/:id/validate',    requirePermission('tesoreria', 'validar'),validatePettyCash);
router.get('/reconciliations',            requirePermission('tesoreria', 'leer'),   listReconciliations);
router.get('/categories',                 requirePermission('tesoreria', 'leer'),   listExpenseCategories);
export default router;
