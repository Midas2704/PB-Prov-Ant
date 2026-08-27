// src/routes/productividad.routes.ts
// Rutas del Registro de Productividad — RRHH (schema pb_finanzas_rrhh)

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

// GET  /api/v1/rrhh/productividad/resumen  ← debe ir ANTES de /:id para no colisionar
router.get('/productividad/resumen', requirePermission('rrhh', 'leer'),  getResumenDiario);

// GET  /api/v1/rrhh/productividad?fecha=YYYY-MM-DD&id_operario=&id_tarea=
router.get('/productividad',         requirePermission('rrhh', 'leer'),  listProductividad);

// POST /api/v1/rrhh/productividad
router.post('/productividad',        requirePermission('rrhh', 'crear'), createProductividad);

export default router;
