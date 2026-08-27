import { Pool } from 'pg';
export interface AuditDetalle {
  campo: string;
  anterior: string;
  nuevo: string;
  observacion?: string;
}
export interface AuditEventoParams {
  id_usuario: number;
  accion: string;
  entidad: string;
  registro: string;
  motivo?: string;
  observacion?: string;
  ip?: string;
  detalles?: AuditDetalle[];
}
const RASP_SCHEMA = 'puertas_blindadas_integrado';
export async function registrarEvento(
  params: AuditEventoParams,
  pool?: Pool
): Promise<void> {
  let client;
  try {
    const { getRaspClientForAudit } = await import('./audit-pool');
    client = await getRaspClientForAudit(pool);
  } catch (initErr) {
    console.error('[Auditoría] No se pudo obtener cliente de pool Rasp:', initErr);
    return; 
  }
  try {
    await client.query('BEGIN');
    await client.query(`SET search_path TO ${RASP_SCHEMA}, public`);
    const insertEvento = `
      INSERT INTO evento_auditoria (
        id_usuario,
        fecha_hora,
        accion_realizada,
        entidad_afectada,
        registro_afectado,
        motivo,
        observacion,
        ip_origen
      )
      VALUES ($1, CURRENT_TIMESTAMP(3), $2, $3, $4, $5, $6, $7::inet)
      RETURNING id_evento
    `;
    const eventoResult = await client.query(insertEvento, [
      params.id_usuario,
      params.accion,
      params.entidad,
      params.registro,
      params.motivo     ?? null,
      params.observacion ?? null,
      params.ip         ?? null,
    ]);
    const idEvento: bigint = eventoResult.rows[0].id_evento;
    if (params.detalles && params.detalles.length > 0) {
      const insertDetalle = `
        INSERT INTO detalle_evento_auditoria (
          id_evento,
          campo_modificado,
          valor_anterior,
          valor_nuevo,
          observacion
        )
        VALUES ($1, $2, $3, $4, $5)
      `;
      for (const d of params.detalles) {
        await client.query(insertDetalle, [
          idEvento,
          d.campo,
          d.anterior,
          d.nuevo,
          d.observacion ?? null,
        ]);
      }
    }
    await client.query('COMMIT');
    if (process.env.NODE_ENV === 'development') {
      console.info(
        `[Auditoría] Evento registrado → ID:${idEvento} | ` +
        `accion:${params.accion} | entidad:${params.entidad}[${params.registro}] | ` +
        `usuario:${params.id_usuario} | detalles:${params.detalles?.length ?? 0}`
      );
    }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => void 0);
    console.error(
      `[Auditoría] ERROR al registrar evento ${params.accion} en ${params.entidad}[${params.registro}]:`,
      err
    );
  } finally {
    client.release();
  }
}
