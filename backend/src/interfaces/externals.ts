export interface MaterialExterno {
  id_producto: number;
  sku: string;
  nombre: string;
  descripcion?: string;
  categoria?: string;
  precio_unitario: number;
  unidad_medida?: string;
  stock_disponible: number;
  activo: boolean;
}
export interface ListaMaterialesExternos {
  data: MaterialExterno[];
  total: number;
  page: number;
  limit: number;
}
export type EstadoOperativoProyecto =
  | 'PLANIFICACION'
  | 'EN_EJECUCION'
  | 'PAUSADO'
  | 'COMPLETADO'
  | 'CANCELADO';
export interface ProyectoTerrenoExterno {
  id_proyecto: number;
  nombre_proyecto: string;
  rut_cliente: string;
  estado_operativo: EstadoOperativoProyecto;
  fecha_inicio_estimada?: string;
  fecha_fin_estimada?: string;
  jefe_terreno?: string;
  porcentaje_avance?: number;
}
export interface ExternalServiceResponse<T> {
  success: boolean;
  data: T;
  is_fallback?: boolean;
  error_message?: string;
}
