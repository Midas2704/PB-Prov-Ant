import { config } from './config/env';  
import app from './app';
import prisma from './config/prisma';
const PORT = config.port;
async function bootstrap(): Promise<void> {
  try {
    await prisma.$connect();
    console.log('✅ Conectado a PostgreSQL (Neon)');
    const server = app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
      console.log(`📋 Health check: http://localhost:${PORT}/health`);
      console.log(`🔑 Auth API:     http://localhost:${PORT}/api/v1/auth`);
      console.log(`💰 Finance API:  http://localhost:${PORT}/api/v1/finance`);
      console.log(`🌍 Entorno: ${config.nodeEnv}`);
    });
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
