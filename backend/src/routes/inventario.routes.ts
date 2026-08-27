import { Router } from 'express';
import { listMateriales } from '../services/inventario.service';
import { authMiddleware } from '../middlewares/auth.middleware';
const router = Router();
router.get('/materiales', authMiddleware, async (req, res) => {
  try {
    const result = await listMateriales(1, 200); 
    res.json({
      success: result.success,
      data: result.data.data || [], 
      is_fallback: result.is_fallback,
    });
  } catch (error) {
    console.error('[InventarioRoutes]', error);
    res.status(500).json({ success: false, message: 'Error al consultar inventario.' });
  }
});
export default router;
