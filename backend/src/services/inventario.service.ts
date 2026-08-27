// src/services/inventario.service.ts
// ============================================================
// InventarioService — Cliente HTTP del Microservicio de Inventario
//
// Responsabilidades:
//   - Comunicarse con la API REST del módulo de Inventario (Omar)
//   - Proveer un Fallback Data si el servicio no está disponible
//   - NUNCA lanzar excepciones al módulo de Finanzas (contrato crítico)
//
// Configuración:
//   INVENTARIO_SERVICE_URL  → URL base del microservicio (desde .env)
//   INVENTARIO_API_KEY      → API Key de autenticación (desde .env)
//   INVENTARIO_TIMEOUT_MS   → Timeout por request (default: 5000ms)
//
// Patrón: Circuit Breaker suave — si el servicio falla, se usa
// Fallback Data para que el módulo de Finanzas siga operando.
// ============================================================

import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  MaterialExterno,
  ListaMaterialesExternos,
  ExternalServiceResponse,
} from '../interfaces/externals';

// ─── Configuración del cliente HTTP ──────────────────────────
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

// ─── Fallback Data ────────────────────────────────────────────
// Datos mock que se retornan cuando el microservicio no responde.
// Permite que el módulo de Finanzas opere en modo degradado.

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

// ─── Helper interno ───────────────────────────────────────────
function logFallback(fn: string, error: unknown): void {
  const mensaje = error instanceof AxiosError
    ? `[${error.code ?? 'ERROR'}] ${error.message} → URL: ${error.config?.url}`
    : String(error);

  console.warn(`[InventarioService.${fn}] Servicio externo no disponible. Usando Fallback. Detalle: ${mensaje}`);
}

// ═══════════════════════════════════════════════════════════════
// FUNCIONES PÚBLICAS DEL SERVICIO
// ═══════════════════════════════════════════════════════════════

/**
 * Obtiene un material por su SKU desde el microservicio de Inventario.
 *
 * @param sku - Código SKU del producto (ej: "PB-ACE-001")
 * @returns El material encontrado, o Fallback Data si el servicio falla.
 *
 * @example
 * const material = await getMaterialBySku('PB-ACE-001');
 * if (material.is_fallback) {
 *   // El servicio de inventario está caído — manejarlo en el caller
 * }
 */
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

/**
 * Obtiene un material por su ID numérico desde el microservicio de Inventario.
 * Usado para resolver id_producto_externo en ItemNotaVenta.
 *
 * @param id - ID numérico del producto (BigInt convertido a number)
 */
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

/**
 * Lista materiales con paginación y filtro opcional por categoría.
 * Útil para el selector de productos al crear ítems de una Nota de Venta.
 *
 * @param page     - Número de página (default: 1)
 * @param limit    - Registros por página (default: 20)
 * @param categoria - Filtro opcional por categoría
 * @param search    - Búsqueda libre por nombre o SKU
 */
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

/**
 * Verifica si un producto tiene stock suficiente antes de crear un ítem de NV.
 * Retorna true en modo Fallback para no bloquear la operación financiera.
 *
 * @param id_producto    - ID del producto en inventario
 * @param cantidad_requerida - Cantidad a reservar
 */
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
    // En modo degradado: permitir la operación financiera sin validación de stock
    return {
      disponible:  true,   // Optimistic fallback — no bloquear la NV
      stock_actual: -1,    // -1 indica "desconocido"
      is_fallback: true,
    };
  }
}
