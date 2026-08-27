// src/config/rasp-pool.ts
// ============================================================
// Pool de conexión directa a la base de datos PostgreSQL
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// alojada en la Raspberry Pi (Solo Lectura / READ-ONLY)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
//
// Esquema: puertas_blindadas_integrado
// Tablas accedidas:
//   - cliente            (Módulo Terreno — listado y búsqueda)
//   - material           (Módulo Inventario — costos para cotizaciones)
//   - precio_historico_material (Módulo Inventario — precio vigente)
//
// IMPORTANTE: Este pool NUNCA realiza operaciones de escritura
// sobre la Raspberry Pi. Todas las escrituras van al schema
// pb_finanzas_rrhh en Neon.tech vía Prisma.
// ============================================================

import { Pool, QueryResult, QueryResultRow } from 'pg';

// ─── Configuración del pool ────────────────────────────────────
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
    max:              5,          // Máximo 5 conexiones simultáneas (la Rasp tiene recursos limitados)
    idleTimeoutMillis: 30_000,   // Cierra conexiones ociosas a los 30s
    connectionTimeoutMillis: 8_000, // Timeout de conexión: 8s
    ssl:
      process.env.RASP_DB_SSL === 'true'
        ? { rejectUnauthorized: false }
        : false,
  });

  // Manejador de errores del pool — evita crash de proceso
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

// ─── Wrapper principal de consulta ────────────────────────────
/**
 * Ejecuta una query en la Raspberry Pi dentro del schema
 * `puertas_blindadas_integrado`. El `search_path` se establece
 * por conexión dentro de la transacción.
 *
 * @param sql    - Sentencia SQL con placeholders $1, $2, ...
 * @param params - Array de parámetros para la sentencia
 * @returns      Promise con el QueryResult de pg
 */
export async function queryRasp<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool   = getRaspPool();
  const client = await pool.connect();

  try {
    // Establecer el search_path para esta sesión de cliente
    await client.query(`SET search_path TO ${RASP_SCHEMA}, public`);
    const result = await client.query<T>(sql, params);
    return result;
  } finally {
    client.release();
  }
}

/**
 * Variante que devuelve solo el array de filas.
 */
export async function queryRaspRows<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await queryRasp<T>(sql, params);
  return result.rows;
}

/**
 * Variante que devuelve la primera fila o `null`.
 */
export async function queryRaspOne<T extends QueryResultRow = Record<string, string>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const result = await queryRasp<T>(sql, params);
  return result.rows[0] ?? null;
}

/**
 * Verifica la conectividad con la Raspberry Pi.
 * Retorna `true` si la conexión es exitosa, `false` si falla.
 */
export async function checkRaspConnection(): Promise<boolean> {
  try {
    await queryRasp('SELECT 1 AS ping');
    return true;
  } catch {
    return false;
  }
}

/**
 * Cierra el pool de conexiones (útil para shutdown graceful).
 */
export async function closeRaspPool(): Promise<void> {
  if (raspPool) {
    await raspPool.end();
    raspPool = null;
  }
}
