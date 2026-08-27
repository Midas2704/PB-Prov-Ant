import { config } from './env';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Client } from 'pg';
async function runMigration(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL_DIRECT ?? config.databaseUrl;
  const client = new Client({ connectionString });
  try {
    console.log('🔌 Conectando a Neon.tech...');
    await client.connect();
    console.log('✅ Conectado correctamente.\n');
    const sqlPath = join(__dirname, '..', '..', '..', 'puertas_blindadas_integrado_v2_desde_cero.sql');
    console.log(`📄 Leyendo script SQL: ${sqlPath}`);
    let sql: string;
    try {
      sql = readFileSync(sqlPath, 'utf-8');
    } catch {
      console.error(`❌ No se encontró el archivo SQL en: ${sqlPath}`);
      console.error('   Asegúrate de que el archivo está en: c:\\Users\\GH\\Desktop\\PBlindadas\\');
      process.exit(1);
    }
    console.log(`📊 Script cargado (${(sql.length / 1024).toFixed(1)} KB)`);
    console.log('⚙️  Ejecutando migración en Neon.tech...\n');
    console.log('   Esto puede tardar 30-60 segundos por el volumen de tablas...\n');
    await client.query(sql);
    console.log('✅ ¡Migración completada exitosamente!');
    console.log('   Tablas creadas en schema: puertas_blindadas_integrado\n');
    console.log('📋 Próximos pasos:');
    console.log('   1. npm run db:pull      ← genera los modelos Prisma');
    console.log('   2. npm run db:generate  ← compila el cliente TypeScript');
    console.log('   3. npm run dev          ← inicia el servidor\n');
  } catch (error) {
    console.error('❌ Error durante la migración:', error);
    throw error;
  } finally {
    await client.end();
    console.log('🔌 Conexión cerrada.');
  }
}
runMigration().catch((err) => {
  console.error(err);
  process.exit(1);
});
