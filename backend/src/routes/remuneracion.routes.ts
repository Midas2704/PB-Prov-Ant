import { Router } from 'express';
import {
  simularNomina,
  aprobarNomina,
  listRemuneraciones,
  listPeriodos,
} from '../controllers/remuneracion.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get(
  '/remuneraciones/periodos',
  requirePermission('rrhh', 'leer'),
  listPeriodos,
);
router.post(
  '/remuneraciones/simular',
  requirePermission('rrhh', 'leer'),    
  simularNomina,
);
router.post(
  '/remuneraciones/aprobar',
  requirePermission('rrhh', 'crear'),
  aprobarNomina,
);
router.get(
  '/remuneraciones',
  requirePermission('rrhh', 'leer'),
  listRemuneraciones,
);
export default router;
