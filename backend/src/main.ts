// src/main.ts
// ============================================================
// Punto de entrada del servidor
// Importa config PRIMERO para validar variables de entorno
// ============================================================

import { config } from './config/env';  // Valida .env al inicio
import app from './app';
import prisma from './config/prisma';

const PORT = config.port;

async function bootstrap(): Promise<void> {
  try {
    // Verificar conexión a la BD antes de iniciar el servidor
    await prisma.$connect();
    console.log('✅ Conectado a PostgreSQL (Neon)');

    const server = app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
      console.log(`📋 Health check: http://localhost:${PORT}/health`);
      console.log(`🔑 Auth API:     http://localhost:${PORT}/api/v1/auth`);
      console.log(`💰 Finance API:  http://localhost:${PORT}/api/v1/finance`);
      console.log(`🌍 Entorno: ${config.nodeEnv}`);
    });

    // ─── Graceful shutdown ───────────────────────────────────
    const shutdown = async (signal: string): Promise<void> => {
      console.log(`\n⚠️  ${signal} recibido. Cerrando servidor...`);
      server.close(async () => {
        await prisma.$disconnect();
        console.log('🔌 Conexión a BD cerrada.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT',  () => shutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

bootstrap();
