// src/interfaces/externals.ts
// ============================================================
// Contratos de Tipos — Microservicios Externos
//
// Este archivo define las interfaces TypeScript que representan
// los datos que esperamos recibir de los microservicios de
// Inventario (Omar) y Terreno/Proyectos (Lenin).
//
// Son el "contrato" entre nuestro módulo de Finanzas y el mundo
// exterior. Si los servicios externos cambian su API, solo
// debemos actualizar estas interfaces y los mocks de fallback.
// ============================================================

// ─────────────────────────────────────────────────────────────
// MICROSERVICIO DE INVENTARIO
// Representa un material/producto del catálogo de Omar.
// Campo id_producto_externo en item_nota_venta apunta a este id.
// ─────────────────────────────────────────────────────────────

export interface MaterialExterno {
  /** ID único del producto en el sistema de Inventario */
  id_producto: number;
  /** SKU interno del almacén (ej: "PB-ACE-001") */
  sku: string;
  /** Nombre comercial del material (ej: "Acero Galvanizado 3mm") */
  nombre: string;
  /** Descripción técnica del material */
  descripcion?: string;
  /** Categoría del producto (ej: "Laminas", "Herrajes", "Acabados") */
  categoria?: string;
  /** Precio de venta unitario en CLP */
  precio_unitario: number;
  /** Unidad de medida (ej: "unidad", "metro", "kg") */
  unidad_medida?: string;
  /** Cantidad disponible en bodega */
  stock_disponible: number;
  /** Si el producto está activo en el catálogo */
  activo: boolean;
}

/** Respuesta paginada del endpoint GET /productos del microservicio */
export interface ListaMaterialesExternos {
  data: MaterialExterno[];
  total: number;
  page: number;
  limit: number;
}

// ─────────────────────────────────────────────────────────────
// MICROSERVICIO DE TERRENO / PROYECTOS
// Representa el estado operativo de un proyecto de Lenin.
// Campo id_proyecto_externo en nota_venta apunta a este id.
// ─────────────────────────────────────────────────────────────

/** Estados posibles de un proyecto en el módulo de Terreno */
export type EstadoOperativoProyecto =
  | 'PLANIFICACION'
  | 'EN_EJECUCION'
  | 'PAUSADO'
  | 'COMPLETADO'
  | 'CANCELADO';

export interface ProyectoTerrenoExterno {
  /** ID único del proyecto en el sistema de Lenin */
  id_proyecto: number;
  /** Nombre descriptivo del proyecto */
  nombre_proyecto: string;
  /** RUT del cliente vinculado al proyecto */
  rut_cliente: string;
  /** Estado operativo actual del proyecto en terreno */
  estado_operativo: EstadoOperativoProyecto;
  /** Fecha estimada de inicio en terreno */
  fecha_inicio_estimada?: string;
  /** Fecha estimada de cierre */
  fecha_fin_estimada?: string;
  /** Nombre del jefe de terreno asignado */
  jefe_terreno?: string;
  /** Porcentaje de avance (0-100) */
  porcentaje_avance?: number;
}

// ─────────────────────────────────────────────────────────────
// ESTRUCTURA GENÉRICA DE RESPUESTA DE MICROSERVICIOS EXTERNOS
// Todos los microservicios del ERP deben cumplir este contrato.
// ─────────────────────────────────────────────────────────────

export interface ExternalServiceResponse<T> {
  success: boolean;
  data: T;
  /** Si el dato viene de un mock de fallback (servicio caído) */
  is_fallback?: boolean;
  /** Mensaje de error del servicio externo si aplica */
  error_message?: string;
}
