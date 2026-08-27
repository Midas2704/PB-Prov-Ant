import { Router } from 'express';
import { listMateriales } from '../services/inventario.service';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Endpoint de la capa anticorrupción para que el frontend consuma el catálogo
router.get('/materiales', authMiddleware, async (req, res) => {
  try {
    const result = await listMateriales(1, 200); // Límite alto para cargar catálogo completo temporalmente
    res.json({
      success: result.success,
      data: result.data.data || [], // Extrae la data del paginado interno
      is_fallback: result.is_fallback,
    });
  } catch (error) {
    console.error('[InventarioRoutes]', error);
    res.status(500).json({ success: false, message: 'Error al consultar inventario.' });
  }
});

export default router;
