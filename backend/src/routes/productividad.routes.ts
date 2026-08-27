import { Router } from 'express';
import {
  listProductividad,
  createProductividad,
  getResumenDiario,
} from '../controllers/productividad.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get('/productividad/resumen', requirePermission('rrhh', 'leer'),  getResumenDiario);
router.get('/productividad',         requirePermission('rrhh', 'leer'),  listProductividad);
router.post('/productividad',        requirePermission('rrhh', 'crear'), createProductividad);
export default router;
