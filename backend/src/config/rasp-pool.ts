import { Pool, QueryResult, QueryResultRow } from 'pg';
const RASP_SCHEMA = 'terreno';
let raspPool: Pool | null = null;
function getRaspPool(): Pool {
  if (raspPool) return raspPool;
  const host     = process.env.RASP_DB_HOST     ?? 'localhost';
  const port     = parseInt(process.env.RASP_DB_PORT ?? '5432', 10);
  const database = process.env.RASP_DB_NAME     ?? 'puertas_blindadas';
  const user = process.env.RASP_DB_USER;
  const password = process.env.RASP_DB_PASSWORD;
  if (!user || !password) {
    throw new Error('Faltan credenciales obligatorias de la base de datos (RASP_DB_USER, RASP_DB_PASSWORD)');
  }
  raspPool = new Pool({
    host,
    port,
    user,
    password,
    database,
    max:              5,          
    idleTimeoutMillis: 30_000,   
    connectionTimeoutMillis: 8_000, 
    ssl:
      process.env.RASP_DB_SSL === 'true'
        ? { rejectUnauthorized: false }
        : false,
  });
  raspPool.on('error', (err) => {
    console.error('[RaspPool] Error inesperado en cliente inactivo:', err.message);
  });
  if (process.env.NODE_ENV === 'development') {
    console.info(
      `[RaspPool] Pool inicializado → ${host}:${port}/${database} (schema: ${RASP_SCHEMA})`
    );
  }
  return raspPool;
}
export async function queryRasp<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool   = getRaspPool();
  const client = await pool.connect();
  try {
    await client.query(`SET search_path TO ${RASP_SCHEMA}, public`);
    const result = await client.query<T>(sql, params);
    return result;
  } finally {
    client.release();
  }
}
export async function queryRaspRows<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await queryRasp<T>(sql, params);
  return result.rows;
}
export async function queryRaspOne<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const result = await queryRasp<T>(sql, params);
  return result.rows[0] ?? null;
}
export async function checkRaspConnection(): Promise<boolean> {
  try {
    await queryRasp('SELECT 1 AS ping');
    return true;
  } catch {
    return false;
  }
}
export async function closeRaspPool(): Promise<void> {
  if (raspPool) {
    await raspPool.end();
    raspPool = null;
  }
}
