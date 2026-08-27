import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  MaterialExterno,
  ListaMaterialesExternos,
  ExternalServiceResponse,
} from '../interfaces/externals';
const BASE_URL    = process.env.INVENTARIO_SERVICE_URL ?? 'http://localhost:3001/api/v1';
const API_KEY     = process.env.INVENTARIO_API_KEY     ?? '';
const TIMEOUT_MS  = Number(process.env.INVENTARIO_TIMEOUT_MS ?? 5000);
const httpClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    'X-Service-Name': 'pb-finanzas-rrhh',
    ...(API_KEY && { 'X-API-Key': API_KEY }),
  },
});
const MATERIAL_FALLBACK: MaterialExterno = {
  id_producto:      0,
  sku:              'N/A',
  nombre:           '[Servicio de Inventario no disponible]',
  descripcion:      'Datos de respaldo — el microservicio de Inventario está fuera de línea.',
  categoria:        'DESCONOCIDO',
  precio_unitario:  0,
  unidad_medida:    'unidad',
  stock_disponible: 0,
  activo:           false,
};
const LISTA_MATERIALES_FALLBACK: ListaMaterialesExternos = {
  data:  [],
  total: 0,
  page:  1,
  limit: 20,
};
function logFallback(fn: string, error: unknown): void {
  const mensaje = error instanceof AxiosError
    ? `[${error.code ?? 'ERROR'}] ${error.message} → URL: ${error.config?.url}`
    : String(error);
  console.warn(`[InventarioService.${fn}] Servicio externo no disponible. Usando Fallback. Detalle: ${mensaje}`);
}
export async function getMaterialBySku(
  sku: string,
): Promise<ExternalServiceResponse<MaterialExterno>> {
  try {
    const { data } = await httpClient.get<{ success: boolean; data: MaterialExterno }>(
      `/productos/sku/${encodeURIComponent(sku)}`,
    );
    return {
      success:     true,
      data:        data.data,
      is_fallback: false,
    };
  } catch (error) {
    logFallback('getMaterialBySku', error);
    return {
      success:       false,
      data:          { ...MATERIAL_FALLBACK, sku },
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}
export async function getMaterialById(
  id: number,
): Promise<ExternalServiceResponse<MaterialExterno>> {
  try {
    const { data } = await httpClient.get<{ success: boolean; data: MaterialExterno }>(
      `/productos/${id}`,
    );
    return {
      success:     true,
      data:        data.data,
      is_fallback: false,
    };
  } catch (error) {
    logFallback('getMaterialById', error);
    return {
      success:       false,
      data:          { ...MATERIAL_FALLBACK, id_producto: id },
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}
export async function listMateriales(
  page     = 1,
  limit    = 20,
  categoria?: string,
  search?:    string,
): Promise<ExternalServiceResponse<ListaMaterialesExternos>> {
  try {
    const params: Record<string, unknown> = { page, limit };
    if (categoria) params.categoria = categoria;
    if (search)    params.search    = search;
    const { data } = await httpClient.get<{ success: boolean; data: ListaMaterialesExternos }>(
      '/productos',
      { params },
    );
    return {
      success:     true,
      data:        data.data,
      is_fallback: false,
    };
  } catch (error) {
    logFallback('listMateriales', error);
    return {
      success:       false,
      data:          LISTA_MATERIALES_FALLBACK,
      is_fallback:   true,
      error_message: error instanceof AxiosError ? error.message : 'Error desconocido',
    };
  }
}
export async function checkStock(
  id_producto:        number,
  cantidad_requerida: number,
): Promise<{ disponible: boolean; stock_actual: number; is_fallback: boolean }> {
  try {
    const { data } = await httpClient.get<{
      success: boolean;
      data: { stock_disponible: number };
    }>(`/productos/${id_producto}/stock`);
    const stock_actual = data.data.stock_disponible;
    return {
      disponible:   stock_actual >= cantidad_requerida,
      stock_actual,
      is_fallback:  false,
    };
  } catch (error) {
    logFallback('checkStock', error);
    return {
      disponible:  true,   
      stock_actual: -1,    
      is_fallback: true,
    };
  }
}
