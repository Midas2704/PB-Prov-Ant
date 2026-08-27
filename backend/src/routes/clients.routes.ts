// src/routes/clients.routes.ts
// Rutas del módulo Clientes Financieros (schema pb_finanzas_rrhh)
// Entidades activas: cliente_financiero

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

// ─── Directorio de clientes ──────────────────
// GET  /api/v1/finance/clients?page=1&limit=20&search=...&solo_deudores=true
router.get('/clients',     requirePermission('finanzas', 'leer'),  listClients);

// POST /api/v1/finance/clients
router.post('/clients',    requirePermission('finanzas', 'crear'), createClient);

// GET  /api/v1/finance/clients/:rut
router.get('/clients/:rut', requirePermission('finanzas', 'leer'), getClient);

// GET  /api/v1/finance/clients/:rut/history  — RF02 Ficha financiera
router.get('/clients/:rut/history', requirePermission('finanzas', 'leer'), getClientHistory);

export default router;
