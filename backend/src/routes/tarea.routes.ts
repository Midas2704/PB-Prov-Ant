// src/routes/tarea.routes.ts
// Rutas del Catálogo de Tareas — RRHH (schema pb_finanzas_rrhh)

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

// GET  /api/v1/rrhh/tareas
router.get('/tareas',     requirePermission('rrhh', 'leer'),   listTareas);

// GET  /api/v1/rrhh/tareas/:id
router.get('/tareas/:id', requirePermission('rrhh', 'leer'),   getTarea);

// POST /api/v1/rrhh/tareas
router.post('/tareas',    requirePermission('rrhh', 'crear'),  createTarea);

// PUT  /api/v1/rrhh/tareas/:id
router.put('/tareas/:id', requirePermission('rrhh', 'editar'), updateTarea);

export default router;
