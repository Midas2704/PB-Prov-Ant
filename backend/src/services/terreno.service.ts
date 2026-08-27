// src/services/terreno.service.ts
// ============================================================
// TerrenoService — Cliente HTTP del Microservicio de Proyectos/Terreno
//
// Responsabilidades:
//   - Comunicarse con la API REST del módulo de Terreno (Lenin)
//   - Proveer un Fallback Data si el servicio no está disponible
//   - NUNCA lanzar excepciones al módulo de Finanzas (contrato crítico)
//
// Configuración:
//   TERRENO_SERVICE_URL  → URL base del microservicio (desde .env)
//   TERRENO_API_KEY      → API Key de autenticación (desde .env)
//   TERRENO_TIMEOUT_MS   → Timeout por request (default: 5000ms)
//
// Uso principal: resolver id_proyecto_externo en NotaVenta
// para mostrar contexto del proyecto al equipo de finanzas.
// ============================================================

import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  ProyectoTerrenoExterno,
  EstadoOperativoProyecto,
  ExternalServiceResponse,
} from '../interfaces/externals';

// ─── Configuración del cliente HTTP ──────────────────────────
const BASE_URL   = process.env.TERRENO_SERVICE_URL ?? 'http://localhost:3002/api/v1';
const API_KEY    = process.env.TERRENO_API_KEY     ?? '';
const TIMEOUT_MS = Number(process.env.TERRENO_TIMEOUT_MS ?? 5000);

const httpClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    'X-Service-Name': 'pb-finanzas-rrhh',
    ...(API_KEY && { 'X-API-Key': API_KEY }),
  },
});

// ─── Fallback Data ────────────────────────────────────────────
// Estado neutral que no bloquea ninguna operación financiera.
// El estado 'EN_EJECUCION' es el más seguro: permite emitir NVs.

const PROYECTO_FALLBACK: ProyectoTerrenoExterno = {
  id_proyecto:           0,
  nombre_proyecto:       '[Servicio de Terreno no disponible]',
  rut_cliente:           'N/A',
  estado_operativo:      'EN_EJECUCION',  // Permisivo: no bloquea la NV
  fecha_inicio_estimada: undefined,
  fecha_fin_estimada:    undefined,
  jefe_terreno:          undefined,
  porcentaje_avance:     0,
};

// ─── Helper interno ───────────────────────────────────────────
function logFallback(fn: string, error: unknown): void {
  const mensaje = error instanceof AxiosError
    ? `[${error.code ?? 'ERROR'}] ${error.message} → URL: ${error.config?.url}`
    : String(error);

  console.warn(`[TerrenoService.${fn}] Servicio externo no disponible. Usando Fallback. Detalle: ${mensaje}`);
}

// ═══════════════════════════════════════════════════════════════
// FUNCIONES PÚBLICAS DEL SERVICIO
// ═══════════════════════════════════════════════════════════════

/**
 * Obtiene el estado operativo de un proyecto por su ID.
 * Usado para enriquecer los datos de una NotaVenta con contexto de terreno.
 *
 * @param id - ID del proyecto en el sistema de Terreno (id_proyecto_externo)
 * @returns El proyecto con su estado, o Fallback Data si el servicio falla.
 *
 * @example
 * const proyecto = await getProyectoStatus(42);
 * if (proyecto.is_fallback) {
 *   // Mostrar advertencia en UI — datos no actualizados
 * }
 * console.log(proyecto.data.estado_operativo); // 'EN_EJECUCION'
 */
export async function getProyectoStatus(
  id: number,
): Promise<ExternalServiceResponse<ProyectoTerrenoExterno>> {
  try {
    const { data } = await httpClient.get<{ success: boolean; data: ProyectoTerrenoExterno }>(
      `/proyectos/${id}`,
    );

    return {
      success:     true,
      data:        data.data,
      is_fallback: false,
    };
  } catch (error) {
    logFallback('getProyectoStatus', error);
    return {
      success:       false,
      data:          { ...PROYECTO_FALLBACK, id_proyecto: id },
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}

/**
 * Verifica si un proyecto está en un estado que permite emitir una Nota de Venta.
 * Estados que BLOQUEAN la emisión: COMPLETADO, CANCELADO.
 * En modo Fallback: siempre retorna true (permisivo) para no bloquear finanzas.
 *
 * @param id_proyecto - ID del proyecto a validar
 */
export async function isProyectoFacturable(
  id_proyecto: number,
): Promise<{ facturable: boolean; estado: EstadoOperativoProyecto; is_fallback: boolean }> {
  try {
    const { data } = await httpClient.get<{ success: boolean; data: ProyectoTerrenoExterno }>(
      `/proyectos/${id_proyecto}`,
    );

    const estado      = data.data.estado_operativo;
    const bloqueantes: EstadoOperativoProyecto[] = ['COMPLETADO', 'CANCELADO'];
    const facturable  = !bloqueantes.includes(estado);

    return { facturable, estado, is_fallback: false };
  } catch (error) {
    logFallback('isProyectoFacturable', error);
    // Modo degradado: optimistic — no bloquear la operación financiera
    return {
      facturable:  true,
      estado:      'EN_EJECUCION',
      is_fallback: true,
    };
  }
}

/**
 * Obtiene múltiples proyectos por sus IDs en una sola llamada (batch).
 * Optimiza el N+1 problem al renderizar listas de Notas de Venta.
 *
 * @param ids - Array de IDs de proyectos a consultar
 */
export async function getProyectosBatch(
  ids: number[],
): Promise<ExternalServiceResponse<ProyectoTerrenoExterno[]>> {
  if (ids.length === 0) {
    return { success: true, data: [], is_fallback: false };
  }

  try {
    const { data } = await httpClient.get<{ success: boolean; data: ProyectoTerrenoExterno[] }>(
      '/proyectos/batch',
      { params: { ids: ids.join(',') } },
    );

    return {
      success:     true,
      data:        data.data,
      is_fallback: false,
    };
  } catch (error) {
    logFallback('getProyectosBatch', error);
    // Generar fallback para cada ID solicitado
    const fallbacks = ids.map((id) => ({ ...PROYECTO_FALLBACK, id_proyecto: id }));
    return {
      success:       false,
      data:          fallbacks,
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}

/**
 * Notifica al microservicio de Terreno que se emitió una NV para su proyecto.
 * Es una operación fire-and-forget: el fallo NO bloquea la respuesta al cliente.
 *
 * @param id_proyecto  - ID del proyecto en Terreno
 * @param id_nota_venta - ID de la NV emitida (como string para BigInt safety)
 * @param monto_total   - Monto total de la NV en CLP
 */
export async function notificarNvEmitida(
  id_proyecto:   number,
  id_nota_venta: string,
  monto_total:   number,
): Promise<void> {
  try {
    await httpClient.post(`/proyectos/${id_proyecto}/eventos`, {
      tipo_evento:   'NV_EMITIDA',
      id_nota_venta,
      monto_total,
      origen:        'pb-finanzas-rrhh',
      timestamp:     new Date().toISOString(),
    });

    console.info(
      `[TerrenoService.notificarNvEmitida] Notificación enviada → Proyecto ${id_proyecto}, NV ${id_nota_venta}`,
    );
  } catch (error) {
    // Fire-and-forget: solo loggear, nunca interrumpir el flujo financiero
    logFallback('notificarNvEmitida', error);
  }
}
