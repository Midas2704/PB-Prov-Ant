import api from './axios';

// ==========================================
// Billing Services — Notas de Venta
// ==========================================
export const getSalesOrders = async (params?: { page?: number; limit?: number; estado_pago?: string }) => {
  const response = await api.get('/finance/sales-orders', { params });
  return response.data;
};

export interface CreateSalesOrderPayload {
  rut_cliente: string;
  moneda?: string;
  venta_exenta?: boolean;
  tipo_descuento?: 'MONTO' | 'PORCENTAJE';
  valor_descuento?: number;
  items: {
    id_producto_externo?: number;
    descripcion_item: string;
    cantidad: number;
    precio_unitario: number;
  }[];
}

export const createSalesOrder = async (data: CreateSalesOrderPayload) => {
  const response = await api.post('/finance/sales-orders', data);
  return response.data;
};

// ==========================================
// Billing Services — Cotizaciones
// ==========================================
export const listQuotations = async (params?: { page?: number; limit?: number; estado?: string }) => {
  const response = await api.get('/finance/quotations', { params });
  return response.data;
};

export interface QuotationItem {
  descripcion_item: string;
  cantidad: number;
  precio_unitario: number;
}

export interface CreateQuotationPayload {
  rut_cliente: string;
  numero_cotizacion: string;
  fecha_vigencia?: string;
  moneda?: string;
  observacion?: string;
  venta_exenta?: boolean;
  tipo_descuento?: 'MONTO' | 'PORCENTAJE';
  valor_descuento?: number;
  items: QuotationItem[];
}

export const createQuotation = async (data: CreateQuotationPayload) => {
  const response = await api.post('/finance/quotations', data);
  return response.data;
};

export const updateQuotationStatus = async (id: string, estado: 'APROBADA' | 'RECHAZADA') => {
  const response = await api.put(`/finance/quotations/${id}/status`, { estado });
  return response.data;
};

export const updateQuotation = async (id: string, data: CreateQuotationPayload) => {
  const response = await api.put(`/finance/quotations/${id}`, data);
  return response.data;
};

// ==========================================
// Payments Services
// ==========================================
export const getPayments = async (params?: {
  page?: number;
  limit?: number;
  estado_pago?: string;
  rut_cliente?: string;
}) => {
  const response = await api.get('/finance/payments', { params });
  return response.data;
};

export interface RegisterPaymentPayload {
  rut_cliente: string;
  id_nota_venta: string;
  id_medio_pago: number;
  monto_pago: number;
  fecha_pago: string;          // ISO date string  "YYYY-MM-DD"
  medio_pago: string;          // 'Efectivo', 'Cheque', 'Transferencia', 'Tarjeta'
  tipo_pago?: 'CONTADO' | 'CUOTAS';
  observacion?: string;
}

export const registerPayment = async (data: RegisterPaymentPayload) => {
  const response = await api.post('/finance/payments', data);
  return response.data;
};

// ==========================================
// Treasury Services
// ==========================================
export const getPettyCash = async (params?: {
  page?: number;
  limit?: number;
  estado_validacion?: string;
}) => {
  const response = await api.get('/finance/petty-cash', { params });
  return response.data;
};

export interface CreatePettyCashPayload {
  descripcion: string;   // backend field name
  monto: number;
  fecha_gasto: string;   // "YYYY-MM-DD"
}

export const createPettyCash = async (data: CreatePettyCashPayload) => {
  const response = await api.post('/finance/petty-cash', data);
  return response.data;
};

export const validatePettyCash = async (
  id: string,
  estado_validacion: 'APROBADO' | 'RECHAZADO',
) => {
  const response = await api.put(`/finance/petty-cash/${id}/validate`, {
    estado_validacion,
  });
  return response.data;
};

// ==========================================
// Clients Services (RF01–RF04)
// ==========================================
export const getClients = async (params?: {
  page?: number;
  limit?: number;
  search?: string;
  solo_deudores?: boolean;
}) => {
  const response = await api.get('/finance/clients', { params });
  return response.data;
};

export interface CreateClientPayload {
  rut_cliente: string;
  razon_social: string;
  tipo_cliente: string;
  telefono_principal?: string;
  correo_principal?: string;
}

export const createClient = async (data: CreateClientPayload) => {
  const response = await api.post('/finance/clients', data);
  return response.data;
};

export const getClientHistory = async (rut: string) => {
  const response = await api.get(`/finance/clients/${encodeURIComponent(rut)}/history`);
  return response.data;
};

// ==========================================
// Inventario Services (Capa Anticorrupción)
// ==========================================
export const getMateriales = async () => {
  const response = await api.get('/inventario/materiales');
  return response.data;
};

