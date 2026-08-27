import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  ProyectoTerrenoExterno,
  EstadoOperativoProyecto,
  ExternalServiceResponse,
} from '../interfaces/externals';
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
const PROYECTO_FALLBACK: ProyectoTerrenoExterno = {
  id_proyecto:           0,
  nombre_proyecto:       '[Servicio de Terreno no disponible]',
  rut_cliente:           'N/A',
  estado_operativo:      'EN_EJECUCION',  
  fecha_inicio_estimada: undefined,
  fecha_fin_estimada:    undefined,
  jefe_terreno:          undefined,
  porcentaje_avance:     0,
};
function logFallback(fn: string, error: unknown): void {
  const mensaje = error instanceof AxiosError
    ? `[${error.code ?? 'ERROR'}] ${error.message} → URL: ${error.config?.url}`
    : String(error);
  console.warn(`[TerrenoService.${fn}] Servicio externo no disponible. Usando Fallback. Detalle: ${mensaje}`);
}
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
    return {
      facturable:  true,
      estado:      'EN_EJECUCION',
      is_fallback: true,
    };
  }
}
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
    const fallbacks = ids.map((id) => ({ ...PROYECTO_FALLBACK, id_proyecto: id }));
    return {
      success:       false,
      data:          fallbacks,
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}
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
    logFallback('notificarNvEmitida', error);
  }
}
