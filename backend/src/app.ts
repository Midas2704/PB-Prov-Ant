// src/app.ts
// ============================================================
// Configuración central de Express
// Separado de main.ts para facilitar testing
// ============================================================

import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { config } from './config/env';

// Rutas
import authRoutes    from './routes/auth.routes';
import billingRoutes  from './routes/billing.routes';
import paymentsRoutes from './routes/payments.routes';
import treasuryRoutes from './routes/treasury.routes';
import clientsRoutes  from './routes/clients.routes';
import operarioRoutes      from './routes/operario.routes';
import tareaRoutes         from './routes/tarea.routes';
import productividadRoutes from './routes/productividad.routes';
import remuneracionRoutes  from './routes/remuneracion.routes';
import inventarioRoutes    from './routes/inventario.routes';

const app: Application = express();

// ─── Middlewares globales ────────────────────────────────────
app.use(cors({
  origin: config.corsOrigin,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Health check (sin autenticación) ───────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'Puertas Blindadas ERP - Backend',
    timestamp: new Date().toISOString(),
    env: config.nodeEnv,
  });
});

// ─── Rutas de la API v1 ──────────────────────────────────────
const API_PREFIX = '/api/v1';

// Submódulo: Autenticación
app.use(`${API_PREFIX}/auth`,    authRoutes);

// Submódulo: Finanzas y Control de Crédito
app.use(`${API_PREFIX}/finance`, billingRoutes);
app.use(`${API_PREFIX}/finance`, paymentsRoutes);
app.use(`${API_PREFIX}/finance`, treasuryRoutes);
app.use(`${API_PREFIX}/finance`, clientsRoutes);

// Submódulo: Inventario Anticorrupción
app.use(`${API_PREFIX}/inventario`, inventarioRoutes);

// Submódulo: Recursos Humanos
app.use(`${API_PREFIX}/rrhh`, operarioRoutes);
app.use(`${API_PREFIX}/rrhh`, tareaRoutes);
app.use(`${API_PREFIX}/rrhh`, productividadRoutes);
app.use(`${API_PREFIX}/rrhh`, remuneracionRoutes);

// ─── 404 — Ruta no encontrada ────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: 'El recurso solicitado no existe.',
  });
});

// ─── Error handler global ────────────────────────────────────
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[GlobalErrorHandler]', err);
  res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: config.isDev ? err.message : 'Error interno del servidor.',
    ...(config.isDev && { stack: err.stack }),
  });
});

export default app;
