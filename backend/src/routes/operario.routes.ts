import { Router } from 'express';
import {
  listOperarios,
  getOperario,
  createOperario,
  updateOperario,
  toggleOperarioActivo,
} from '../controllers/operario.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get(
  '/operarios',
  requirePermission('rrhh', 'leer'),
  listOperarios,
);
router.get(
  '/operarios/:id',
  requirePermission('rrhh', 'leer'),
  getOperario,
);
router.post(
  '/operarios',
  requirePermission('rrhh', 'crear'),
  createOperario,
);
router.put(
  '/operarios/:id',
  requirePermission('rrhh', 'editar'),
  updateOperario,
);
router.patch(
  '/operarios/:id/toggle',
  requirePermission('rrhh', 'editar'),
  toggleOperarioActivo,
);
export default router;
