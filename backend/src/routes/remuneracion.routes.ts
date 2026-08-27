// src/routes/remuneracion.routes.ts
// ============================================================
// Rutas del Motor de Nómina — RRHH (schema pb_finanzas_rrhh)
//
// Prefijo en app.ts: /api/v1/rrhh
//
// IMPORTANTE: Las rutas estáticas (/simular, /aprobar, /periodos)
// deben registrarse ANTES que las dinámicas (/:id, ?mes=&anio=)
// para evitar que Express las interprete como parámetros.
// ============================================================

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

// ─── Rutas estáticas (deben ir primero) ─────────────────────

// GET  /api/v1/rrhh/remuneraciones/periodos
// Lista los períodos con nómina ya generada (para el selector del frontend)
router.get(
  '/remuneraciones/periodos',
  requirePermission('rrhh', 'leer'),
  listPeriodos,
);

// POST /api/v1/rrhh/remuneraciones/simular
// Motor de cálculo — previsualización, NO persiste nada en BD
router.post(
  '/remuneraciones/simular',
  requirePermission('rrhh', 'leer'),    // Solo leer — no necesita permiso de crear
  simularNomina,
);

// POST /api/v1/rrhh/remuneraciones/aprobar
// Cierre de mes — persiste la nómina con estado CERRADA
// Requiere permiso rrhh:crear (operación de escritura crítica)
router.post(
  '/remuneraciones/aprobar',
  requirePermission('rrhh', 'crear'),
  aprobarNomina,
);

// ─── Rutas genéricas (deben ir después) ─────────────────────

// GET  /api/v1/rrhh/remuneraciones?mes=&anio=&id_operario=&estado_nomina=
// Lista los registros de nómina ya persistidos
router.get(
  '/remuneraciones',
  requirePermission('rrhh', 'leer'),
  listRemuneraciones,
);

export default router;
