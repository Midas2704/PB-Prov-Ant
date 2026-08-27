// src/routes/operario.routes.ts
// ============================================================
// Rutas del módulo RRHH — Directorio de Operarios
// Prefijo registrado en app.ts: /api/v1/rrhh
//
// Todos los endpoints requieren JWT válido (authMiddleware)
// más el permiso RBAC correspondiente al módulo 'rrhh'.
// ============================================================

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

// Aplicar autenticación y auditoría a TODAS las rutas de este módulo
router.use(authMiddleware, auditMiddleware);

// ─── Directorio de Operarios ─────────────────────────────────
// GET  /api/v1/rrhh/operarios?page=1&limit=20&search=...&activo=true
router.get(
  '/operarios',
  requirePermission('rrhh', 'leer'),
  listOperarios,
);

// GET  /api/v1/rrhh/operarios/:id
router.get(
  '/operarios/:id',
  requirePermission('rrhh', 'leer'),
  getOperario,
);

// POST /api/v1/rrhh/operarios
router.post(
  '/operarios',
  requirePermission('rrhh', 'crear'),
  createOperario,
);

// PUT  /api/v1/rrhh/operarios/:id
router.put(
  '/operarios/:id',
  requirePermission('rrhh', 'editar'),
  updateOperario,
);

// PATCH /api/v1/rrhh/operarios/:id/toggle  → activa/desactiva (baja lógica)
router.patch(
  '/operarios/:id/toggle',
  requirePermission('rrhh', 'editar'),
  toggleOperarioActivo,
);

export default router;
