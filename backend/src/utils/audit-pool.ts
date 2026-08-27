// src/utils/audit-pool.ts
// ─────────────────────────────────────────────────────────────
// Helper para obtener un PoolClient de la Raspberry Pi para uso
// exclusivo del sistema de auditoría. Evita dependencias circulares
// entre rasp-pool.ts y audit.ts.
// ─────────────────────────────────────────────────────────────

import { Pool, PoolClient } from 'pg';

let _auditPool: Pool | null = null;

function getOrCreateAuditPool(): Pool {
  if (_auditPool) return _auditPool;

  _auditPool = new Pool({
    host:     process.env.RASP_DB_HOST     ?? 'localhost',
    port:     parseInt(process.env.RASP_DB_PORT ?? '5432', 10),
    user:     process.env.RASP_DB_USER,
    password: process.env.RASP_DB_PASSWORD,
    database: process.env.RASP_DB_NAME     ?? 'puertas_blindadas',
    max: 3,                          // Pool pequeño dedicado a auditoría
    idleTimeoutMillis: 60_000,
    connectionTimeoutMillis: 8_000,
    ssl:
      process.env.RASP_DB_SSL === 'true'
        ? { rejectUnauthorized: false }
        : false,
  });

  _auditPool.on('error', (err) => {
    console.error('[AuditPool] Error en cliente inactivo:', err.message);
  });

  return _auditPool;
}

/**
 * Retorna un PoolClient listo para transacciones de auditoría.
 * Si se provee un pool externo (tests), lo usa en su lugar.
 */
export async function getRaspClientForAudit(pool?: Pool): Promise<PoolClient> {
  const p = pool ?? getOrCreateAuditPool();
  return p.connect();
}
