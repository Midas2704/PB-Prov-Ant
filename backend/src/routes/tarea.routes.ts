import { Router } from 'express';
import {
  listTareas,
  getTarea,
  createTarea,
  updateTarea,
} from '../controllers/tarea.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { auditMiddleware }   from '../middlewares/audit.middleware';
const router = Router();
router.use(authMiddleware, auditMiddleware);
router.get('/tareas',     requirePermission('rrhh', 'leer'),   listTareas);
router.get('/tareas/:id', requirePermission('rrhh', 'leer'),   getTarea);
router.post('/tareas',    requirePermission('rrhh', 'crear'),  createTarea);
router.put('/tareas/:id', requirePermission('rrhh', 'editar'), updateTarea);
export default router;
