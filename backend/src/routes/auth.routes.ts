// src/routes/auth.routes.ts
// Rutas de autenticación y gestión de usuarios (schema pb_finanzas_rrhh)

import { Router } from 'express';
import {
  login,
  logout,
  getMe,
  createUser,
  listUsers,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller';
import { authMiddleware }    from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';

const router = Router();

// ─── Rutas públicas ──────────────────────────
router.post('/login',           login);
router.post('/forgot-password', forgotPassword);  // retorna 410
router.post('/reset-password',  resetPassword);   // retorna 410

// ─── Rutas protegidas ────────────────────────
router.post('/logout', authMiddleware, logout);
router.get('/me',      authMiddleware, getMe);

// ─── Gestión de usuarios (requiere admin) ────
router.get('/users',  authMiddleware, requirePermission('admin', 'leer'),  listUsers);
router.post('/users', authMiddleware, requirePermission('admin', 'crear'), createUser);

export default router;
