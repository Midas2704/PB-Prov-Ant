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
router.post('/login',           login);
router.post('/forgot-password', forgotPassword);  
router.post('/reset-password',  resetPassword);   
router.post('/logout', authMiddleware, logout);
router.get('/me',      authMiddleware, getMe);
router.get('/users',  authMiddleware, requirePermission('admin', 'leer'),  listUsers);
router.post('/users', authMiddleware, requirePermission('admin', 'crear'), createUser);
export default router;
