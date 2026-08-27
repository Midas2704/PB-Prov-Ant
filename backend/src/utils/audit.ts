// src/utils/audit.ts
// ============================================================
// Utilidad de Auditoría — Registro Inmutable de Eventos Críticos
//
// Escribe en las tablas del schema `puertas_blindadas_integrado`:
//   - evento_auditoria        (encabezado del evento)
//   - detalle_evento_auditoria (atributos modificados con valor antes/después)
//
// REGLAS:
//  1. Se usa `queryRasp` con una transacción para garantizar atomicidad.
//  2. El registro es inmutable: no existe función de eliminación ni actualización.
//  3. Los errores de auditoría se loguean pero NUNCA lanzan excepción
//     (para no bloquear el flujo de negocio). El catch está en el caller.
//  4. La función captura fecha/hora con precisión de milisegundos usando
//     `CURRENT_TIMESTAMP(3)` de PostgreSQL.
//
// Uso:
//   await registrarEvento({
//     id_usuario: req.user.id_usuario,
//     accion: 'ANULACION_NV',
//     entidad: 'nota_venta',
//     registro: String(id_nota_venta),
//     motivo: 'Cliente solicitó anulación',
//     ip: req.ip,
//     detalles: [
//       { campo: 'estado_pedido', anterior: 'APROBADA', nuevo: 'ANULADA' },
//       { campo: 'descuento',     anterior: '0',        nuevo: '150000' },
//     ],
//   });
// ============================================================

import { Pool } from 'pg';

// ─── Tipos ────────────────────────────────────────────────────

export interface AuditDetalle {
  /** Nombre del atributo/columna modificado */
  campo: string;
  /** Valor antes del cambio (convertir a string antes de pasar) */
  anterior: string;
  /** Valor después del cambio (convertir a string antes de pasar) */
  nuevo: string;
  /** Observación adicional opcional */
  observacion?: string;
}

export interface AuditEventoParams {
  /** ID del usuario que realizó la acción (del JWT) */
  id_usuario: number;
  /**
   * Código de la acción realizada.
   * Valores estándar: 'APROBACION_COTIZACION' | 'ANULACION_NV' |
   * 'DESCUENTO_APLICADO' | 'CONVERSION_A_NV' | 'CAMBIO_ESTADO_NV' |
   * 'CREACION_COTIZACION' | 'EDICION_COTIZACION'
   */
  accion: string;
  /** Nombre de la tabla/entidad afectada (ej: 'nota_venta', 'cotizacion') */
  entidad: string;
  /** Identificador del registro afectado (ej: id_nota_venta.toString()) */
  registro: string;
  /** Motivo o justificación del cambio */
  motivo?: string;
  /** Observación libre */
  observacion?: string;
  /** IP de origen de la solicitud */
  ip?: string;
  /** Detalle de campos modificados con valores anterior/nuevo */
  detalles?: AuditDetalle[];
}

// ─── Implementación ────────────────────────────────────────────

const RASP_SCHEMA = 'puertas_blindadas_integrado';

/**
 * Registra un evento de auditoría inmutable en la Raspberry Pi.
 *
 * La función crea una transacción propia que:
 * 1. Inserta en `evento_auditoria` (encabezado)
 * 2. Inserta en `detalle_evento_auditoria` (uno por campo modificado)
 *
 * @throws No lanza excepciones — los errores se loguean internamente.
 */
export async function registrarEvento(
  params: AuditEventoParams,
  pool?: Pool
): Promise<void> {
  // Obtener el pool de la Raspberry Pi
  // Se importa dinámicamente para evitar dependencias circulares
  let client;

  try {
    const { getRaspClientForAudit } = await import('./audit-pool');
    client = await getRaspClientForAudit(pool);
  } catch (initErr) {
    console.error('[Auditoría] No se pudo obtener cliente de pool Rasp:', initErr);
    return; // No bloquear flujo
  }

  try {
    await client.query('BEGIN');
    await client.query(`SET search_path TO ${RASP_SCHEMA}, public`);

    // ── 1. Insertar encabezado del evento ─────────────────────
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

    // ── 2. Insertar detalles (si los hay) ─────────────────────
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
    // NUNCA lanzar excepción desde auditoría — solo loguear
    console.error(
      `[Auditoría] ERROR al registrar evento ${params.accion} en ${params.entidad}[${params.registro}]:`,
      err
    );
  } finally {
    client.release();
  }
}
