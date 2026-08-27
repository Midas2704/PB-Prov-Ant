import { Router } from 'express';
import {
  listClients,
  createClient,
  getClient,
  getClientHistory,
} from '../controllers/clients.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get('/clients',     requirePermission('finanzas', 'leer'),  listClients);
router.post('/clients',    requirePermission('finanzas', 'crear'), createClient);
router.get('/clients/:rut', requirePermission('finanzas', 'leer'), getClient);
router.get('/clients/:rut/history', requirePermission('finanzas', 'leer'), getClientHistory);
export default router;
