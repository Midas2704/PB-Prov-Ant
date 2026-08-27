// src/pages/BillingPage.tsx
// ============================================================
// BillingPage — Notas de Venta Integrado al Backend (pb_finanzas_rrhh)
// ============================================================

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  FileText, Plus, X, Trash2, AlertCircle, Loader2,
  RefreshCw, ChevronLeft, ChevronRight, Settings, Save, Ban, AlertTriangle
} from 'lucide-react';
import {
  getSalesOrders,
  createSalesOrder,
  listQuotations,
  updateQuotationStatus,
  type CreateSalesOrderPayload,
  getClients,
  getMateriales
} from '../api/services';
import axios from 'axios';
import { BUSINESS_CONSTANTS } from '../utils/constants';

// ─── Types ────────────────────────────────────────────────────────────────────
interface SalesOrder {
  id_nota_venta: string;
  numero_nota_venta?: string;
  fecha_emision: string;
  rut_cliente: string;
  cliente?: { razon_social?: string; nombres_cliente?: string };
  monto_total?: number;
  total_neto?: number;
  estado_pago: string; // En el backend, las NVs tienen estado_pago y estado_despacho. Usamos estado_pago.
  folios_guias?: string;
  folios_facturas?: string;
}

interface Quotation {
  id_cotizacion: string;
  numero_cotizacion?: string;
  fecha_emision: string;
  rut_cliente: string;
  cliente?: { razon_social?: string; nombres_cliente?: string };
  monto_total?: number;
  estado: string;
}

interface ExternalClient {
  rut_cliente: string;
  razon_social?: string;
  tipo_cliente?: string;
}

interface ExternalProduct {
  id_producto: number;
  sku: string;
  nombre: string;
  precio_unitario: number;
}

interface FormItem {
  id_producto_externo?: number;
  descripcion_item: string;
  cantidad: number;
  precio_unitario: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (v?: number) =>
  v != null
    ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(v)
    : '—';

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
};

const ESTADO_BADGE: Record<string, string> = {
  CREADO:      'bg-yellow-100 text-yellow-700',
  PENDIENTE:   'bg-yellow-100 text-yellow-700',
  ABONADO:     'bg-blue-100 text-blue-700',
  PAGADO:      'bg-green-100 text-green-700',
  CANCELADO:   'bg-red-100 text-red-700',
  ANULADO:     'bg-red-100 text-red-700',
};

const estadoBadge = (estado: string) =>
  ESTADO_BADGE[estado] ?? 'bg-gray-100 text-gray-600';

const estadoLabel: Record<string, string> = {
  CREADO:     'Creado',
  PENDIENTE:  'Pendiente',
  ABONADO:    'Abonado',
  PAGADO:     'Pagado',
  CANCELADO:  'Cancelado',
  ANULADO:    'Anulado',
};

const emptyItem = (): FormItem => ({ descripcion_item: '', cantidad: 1, precio_unitario: 0 });

const emptyForm = () => ({
  rut_cliente: '',
  numero_cotizacion: '',
  moneda: 'CLP',
  observacion: '',
  venta_exenta: false,
  tipo_descuento: 'MONTO' as 'MONTO' | 'PORCENTAJE',
  valor_descuento: 0,
  items: [emptyItem()],
});

// ═════════════════════════════════════════════════════════════════════════════
const BillingPage = () => {
  // ── Tabs State ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'COTIZACIONES' | 'NOTAS_VENTA'>('NOTAS_VENTA');

  // ── Table state ────────────────────────────────────────────────────────────
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, limit: 15 });

  // ── Modal state ────────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  
  // Dependencias para el Formulario (Clientes y Catálogo)
  const [clients, setClients] = useState<ExternalClient[]>([]);
  const [catalog, setCatalog] = useState<ExternalProduct[]>([]);
  const [loadingDependencies, setLoadingDependencies] = useState(false);
  const [fallbackWarning, setFallbackWarning] = useState(false);

  // ── Toast State ────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Exchange Rate state (RF15 & RF16) ───────────────────────────────────────
  const [exchangeRate, setExchangeRate] = useState<{ valor: number; fecha: string } | null>(null);
  const [loadingExchange, setLoadingExchange] = useState(false);

  // ── Manage Modal state (Folios & Cancel) ───────────────────────────────────
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [folioGuia, setFolioGuia] = useState('');
  const [folioFactura, setFolioFactura] = useState('');
  const [savingFolios, setSavingFolios] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const handleApproveQuotation = async (id: string) => {
    setUpdatingStatusId(id);
    try {
      await updateQuotationStatus(id, 'APROBADA');
      showToast('Cotización aprobada. Se generará la Nota de Venta correspondiente.', 'success');
      fetchQuotationsList(page);
    } catch {
      showToast('Error al aprobar la cotización.', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleRejectQuotation = async (id: string) => {
    setUpdatingStatusId(id);
    try {
      await updateQuotationStatus(id, 'RECHAZADA');
      showToast('Cotización rechazada.', 'warning');
      fetchQuotationsList(page);
    } catch {
      showToast('Error al rechazar la cotización.', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const fetchOrders = useCallback(async (p = 1) => {
    setTableLoading(true);
    setTableError('');
    try {
      const res = await getSalesOrders({ page: p, limit: 15 });
      setOrders(res.data ?? []);
      setMeta({ total: res.meta?.total ?? 0, limit: res.meta?.limit ?? 15 });
    } catch {
      setTableError('No se pudo cargar el historial de ventas.');
    } finally {
      setTableLoading(false);
    }
  }, []);

  const fetchQuotationsList = useCallback(async (p = 1) => {
    setTableLoading(true);
    setTableError('');
    try {
      const res = await listQuotations({ page: p, limit: 15 });
      setQuotations(res.data ?? []);
      setMeta({ total: res.meta?.total ?? 0, limit: res.meta?.limit ?? 15 });
    } catch {
      setTableError('No se pudo cargar el historial de cotizaciones.');
    } finally {
      setTableLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'NOTAS_VENTA') fetchOrders(page);
    else fetchQuotationsList(page);
  }, [fetchOrders, fetchQuotationsList, page, activeTab]);

  // ── Exchange Rate Effect ───────────────────────────────────────────────────
  useEffect(() => {
    if (form.moneda === 'USD' || form.moneda === 'EUR') {
      setLoadingExchange(true);
      setExchangeRate(null);
      const indicator = form.moneda === 'USD' ? 'dolar' : 'euro';
      
      fetch(`https://mindicador.cl/api/${indicator}`)
        .then(res => res.json())
        .then(data => {
          if (data && data.serie && data.serie.length > 0) {
            setExchangeRate({ valor: data.serie[0].valor, fecha: data.serie[0].fecha });
          }
        })
        .catch(err => {
          console.error("Error fetching mindicador", err);
        })
        .finally(() => {
          setLoadingExchange(false);
        });
    } else {
      setExchangeRate(null);
    }
  }, [form.moneda]);

  // ── Modal helpers ──────────────────────────────────────────────────────────
  const openModal = async () => {
    setForm(emptyForm());
    setFormError('');
    setFallbackWarning(false);
    setModalOpen(true);
    setLoadingDependencies(true);

    try {
      // Cargar clientes y catálogo de productos (anticorrupción) en paralelo
      const [clientsRes, catalogRes] = await Promise.all([
        getClients({ limit: 500 }), // Traer todos para el select
        getMateriales()
      ]);

      setClients(clientsRes.data ?? []);
      setCatalog(catalogRes.data ?? []);

      if (catalogRes.is_fallback) {
        setFallbackWarning(true);
        showToast('Servicio de inventario desconectado. Usando lista de precios estimada (Fallback).', 'warning');
      }

      if (clientsRes.data?.length > 0) {
        setForm(f => ({ ...f, rut_cliente: clientsRes.data[0].rut_cliente }));
      }
    } catch (error) {
      setFormError('No se pudieron cargar los datos necesarios (Clientes/Productos).');
    } finally {
      setLoadingDependencies(false);
    }
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
  };

  const openManageModal = (order: SalesOrder) => {
    setSelectedOrder(order);
    setFolioGuia(order.folios_guias || '');
    setFolioFactura(order.folios_facturas || '');
    setManageModalOpen(true);
    setCancelConfirmOpen(false);
  };

  // ── Item management ────────────────────────────────────────────────────────
  const addItem = () =>
    setForm(f => ({ ...f, items: [...f.items, emptyItem()] }));

  const removeItem = (idx: number) =>
    setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const updateItem = (idx: number, field: keyof FormItem, value: string | number) =>
    setForm(f => {
      const items = [...f.items];
      items[idx] = { ...items[idx], [field]: value };
      return { ...f, items };
    });

  const handleProductSelect = (idx: number, id_producto: string) => {
    const pId = Number(id_producto);
    const prod = catalog.find(c => c.id_producto === pId);
    
    setForm(f => {
      const items = [...f.items];
      if (prod) {
        items[idx] = { 
          ...items[idx], 
          id_producto_externo: prod.id_producto,
          descripcion_item: prod.nombre,
          precio_unitario: prod.precio_unitario
        };
      } else {
        items[idx] = { 
          ...items[idx], 
          id_producto_externo: undefined,
          descripcion_item: '',
          precio_unitario: 0
        };
      }
      return { ...f, items };
    });
  };

  // ── Submit Quotation / Sales Order ─────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.rut_cliente.trim()) { setFormError('Debe seleccionar un cliente.'); return; }
    if (form.items.some(it => !it.descripcion_item.trim())) {
      setFormError('Todos los ítems deben tener una descripción o producto seleccionado.'); return;
    }
    if (form.items.some(it => it.cantidad <= 0)) {
      setFormError('La cantidad de los ítems debe ser mayor a 0.'); return;
    }
    if (form.tipo_descuento === 'PORCENTAJE' && form.valor_descuento > 100) {
      setFormError('El porcentaje de descuento no puede ser superior al 100%.'); return;
    }

    setSaving(true);
    try {
      const payload: CreateSalesOrderPayload = {
        rut_cliente: form.rut_cliente.trim(),
        moneda: form.moneda,
        venta_exenta: form.venta_exenta,
        tipo_descuento: form.tipo_descuento,
        valor_descuento: form.valor_descuento,
        items: form.items.map((it) => ({
          id_producto_externo: it.id_producto_externo,
          descripcion_item: it.descripcion_item,
          cantidad: Number(it.cantidad),
          precio_unitario: Number(it.precio_unitario),
        })),
      };

      await createSalesOrder(payload);
      
      showToast('Nota de Venta creada correctamente.', 'success');
      setModalOpen(false);
      fetchOrders(1);
      setPage(1);
    } catch (err: any) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : 'Error al guardar. Intenta nuevamente.';
      setFormError(msg ?? 'Error al guardar la venta.');
      showToast('Error al procesar la solicitud.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Folios & Cancel Handlers (Simulados para UI) ───────────────────────────
  const handleSaveFolios = () => {
    if (!selectedOrder) return;
    setSavingFolios(true);
    // Simular guardado asíncrono, la BD ya tiene esta tabla pero el endpoint PATCH no lo terminamos.
    setTimeout(() => {
      setOrders(prev => prev.map(o => 
        o.id_nota_venta === selectedOrder.id_nota_venta 
          ? { ...o, folios_guias: folioGuia, folios_facturas: folioFactura } 
          : o
      ));
      setSavingFolios(false);
      setManageModalOpen(false);
    }, 600);
  };

  const handleCancelOrder = () => {
    if (!selectedOrder) return;
    setCanceling(true);
    setTimeout(() => {
      setOrders(prev => prev.map(o => 
        o.id_nota_venta === selectedOrder.id_nota_venta 
          ? { ...o, estado_pago: 'ANULADO' } 
          : o
      ));
      setCanceling(false);
      setCancelConfirmOpen(false);
      setManageModalOpen(false);
    }, 800);
  };

  // ── Pagination ─────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  // ── Calculated Totals ──────────────────────────────────────────────────────
  const montoNeto = useMemo(() => form.items.reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.precio_unitario) || 0), 0), [form.items]);
  const descuentoAplicado = useMemo(() => {
    const val = Number(form.valor_descuento) || 0;
    return form.tipo_descuento === 'PORCENTAJE' 
      ? montoNeto * (val / 100)
      : val;
  }, [montoNeto, form.tipo_descuento, form.valor_descuento]);
  
  const netoConDescuento = Math.max(0, montoNeto - descuentoAplicado);
  const montoIva = form.venta_exenta ? 0 : netoConDescuento * BUSINESS_CONSTANTS.IVA;
  const montoTotal = netoConDescuento + montoIva;

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast ──────────────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
          toast.type === 'warning' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' : 
          'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'warning' ? <AlertTriangle size={18} className="text-yellow-600" /> :
           toast.type === 'error' ? <AlertCircle size={18} className="text-red-600" /> :
           <AlertCircle size={18} className="text-green-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Page Header ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Ventas y Facturación</h1>
          <p className="text-sm text-gray-500 mt-0.5">Gestión de Notas de Venta y Cotizaciones</p>
        </div>
        <button
          onClick={openModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
        >
          <Plus size={16} />
          Nueva Cotización
        </button>
      </div>

      {/* ── Stats strip ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Registros', value: tableLoading ? '—' : String(meta.total) },
          { label: 'Página actual', value: tableLoading ? '—' : String(page) + ' / ' + totalPages },
          { label: 'Mostrando', value: tableLoading ? '—' : String(activeTab === 'COTIZACIONES' ? quotations.length : orders.length) + (activeTab === 'COTIZACIONES' ? ' cotizaciones' : ' ventas') },
        ].map(card => (
          <div key={card.label} className="bg-white border border-gray-200 rounded-lg px-5 py-4 shadow-sm">
            <p className="text-xs text-gray-500 mb-1">{card.label}</p>
            <p className={`text-xl font-bold text-gray-900 ${tableLoading ? 'animate-pulse' : ''}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-6 border-b border-gray-200">
        <button
          onClick={() => { setActiveTab('COTIZACIONES'); setPage(1); }}
          className={`pb-3 text-sm font-semibold transition-colors relative ${activeTab === 'COTIZACIONES' ? 'text-[#ea580c]' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Cotizaciones Emitidas
          {activeTab === 'COTIZACIONES' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#ea580c] rounded-t-full" />
          )}
        </button>
        <button
          onClick={() => { setActiveTab('NOTAS_VENTA'); setPage(1); }}
          className={`pb-3 text-sm font-semibold transition-colors relative ${activeTab === 'NOTAS_VENTA' ? 'text-[#ea580c]' : 'text-gray-500 hover:text-gray-700'}`}
        >
          Notas de Venta (Confirmadas)
          {activeTab === 'NOTAS_VENTA' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#ea580c] rounded-t-full" />
          )}
        </button>
      </div>

      {/* ── Main Table Card ────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden min-h-[300px] relative">
        
        {tableLoading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex flex-col items-center justify-center">
            <Loader2 size={32} className="animate-spin text-[#ea580c] mb-2" />
          </div>
        )}

        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">
              {activeTab === 'COTIZACIONES' ? 'Historial de Cotizaciones' : 'Historial de Ventas'}
            </h2>
          </div>
          <button
            onClick={() => fetchOrders(page)}
            title="Recargar tabla"
            className="p-2 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        {tableError && (
          <div className="flex items-center gap-3 mx-6 my-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            {tableError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">Referencia</th>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-6 py-3">Cliente</th>
                <th className="px-6 py-3 text-right">Monto Total</th>
                <th className="px-6 py-3 text-center">Estado</th>
                <th className="px-6 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {activeTab === 'NOTAS_VENTA' ? (
                orders.length > 0 ? (
                  orders.map(order => (
                    <tr key={order.id_nota_venta} className={`hover:bg-gray-50 transition-colors group ${order.estado_pago === 'ANULADO' || order.estado_pago === 'CANCELADO' ? 'opacity-60' : ''}`}>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">
                        {order.numero_nota_venta ?? `NV-${order.id_nota_venta}`}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {formatDate(order.fecha_emision)}
                      </td>
                      <td className="px-6 py-4 text-gray-700 truncate max-w-[200px]">
                        {order.cliente?.razon_social ?? order.cliente?.nombres_cliente ?? order.rut_cliente}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900 bg-orange-50/20">
                        {formatCLP(order.monto_total ?? order.total_neto)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${estadoBadge(order.estado_pago)}`}>
                          {estadoLabel[order.estado_pago] ?? order.estado_pago}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => openManageModal(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium text-gray-600 hover:text-[#ea580c] hover:bg-orange-50 transition-colors border border-gray-200 bg-white"
                        >
                          <Settings size={14} />
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  ))
                ) : !tableLoading && !tableError ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <FileText size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500 text-sm">No hay Notas de Venta registradas.</p>
                    </td>
                  </tr>
                ) : null
              ) : (
                quotations.length > 0 ? (
                  quotations.map(quotation => (
                    <tr key={quotation.id_cotizacion} className={`hover:bg-gray-50 transition-colors group ${quotation.estado === 'RECHAZADA' ? 'opacity-60' : ''}`}>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">
                        {quotation.numero_cotizacion ?? `COT-${quotation.id_cotizacion}`}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {formatDate(quotation.fecha_emision)}
                      </td>
                      <td className="px-6 py-4 text-gray-700 truncate max-w-[200px]">
                        {quotation.cliente?.razon_social ?? quotation.cliente?.nombres_cliente ?? quotation.rut_cliente}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900 bg-orange-50/20">
                        {formatCLP(quotation.monto_total)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${
                          quotation.estado === 'APROBADA' ? 'bg-green-100 text-green-700' :
                          quotation.estado === 'RECHAZADA' ? 'bg-red-100 text-red-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {quotation.estado}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {quotation.estado === 'ENVIADA' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleApproveQuotation(quotation.id_cotizacion)}
                              disabled={updatingStatusId === quotation.id_cotizacion}
                              className="px-2.5 py-1.5 rounded text-xs font-medium bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-50 transition-colors"
                            >
                              {updatingStatusId === quotation.id_cotizacion ? <Loader2 size={13} className="animate-spin inline" /> : 'Aprobar'}
                            </button>
                            <button
                              onClick={() => handleRejectQuotation(quotation.id_cotizacion)}
                              disabled={updatingStatusId === quotation.id_cotizacion}
                              className="px-2.5 py-1.5 rounded text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
                            >
                              Rechazar
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 select-none">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : !tableLoading && !tableError ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <FileText size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500 text-sm">No hay Cotizaciones registradas.</p>
                    </td>
                  </tr>
                ) : null
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 bg-white">
          <p className="text-xs text-gray-500">
            {meta.total > 0 ? `${meta.total} registros en total` : ''}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1 || tableLoading}
              className="w-8 h-8 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft size={15} />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
              const p = i + 1;
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors ${
                    page === p ? 'bg-[#ea580c] text-white' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || tableLoading}
              className="w-8 h-8 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          Modal — Nueva Venta
         ══════════════════════════════════════════════════════════════════ */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0 bg-gray-50 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center border border-orange-100">
                  <FileText size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Registrar Cotización / NV</h2>
                  <p className="text-xs text-gray-500">Agrega productos del inventario y asocia un cliente</p>
                </div>
              </div>
              <button onClick={closeModal} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors">
                <X size={18} />
              </button>
            </div>

            {/* Form Body */}
            <form id="form-venta" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              
              {loadingDependencies ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 size={32} className="animate-spin text-[#ea580c] mb-3" />
                  <p className="text-sm font-medium text-gray-600">Cargando directorio de clientes y catálogo...</p>
                </div>
              ) : (
                <>
                  {/* Row 1: Cliente + Moneda */}
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                        Cliente <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={form.rut_cliente}
                        onChange={e => setForm(f => ({ ...f, rut_cliente: e.target.value }))}
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                      >
                        {clients.length === 0 && <option value="">Sin clientes registrados</option>}
                        {clients.map(c => (
                          <option key={c.rut_cliente} value={c.rut_cliente}>
                            {c.rut_cliente} - {c.razon_social || c.tipo_cliente}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">Moneda Comercial</label>
                      <select
                        value={form.moneda}
                        onChange={e => setForm(f => ({ ...f, moneda: e.target.value }))}
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                      >
                        <option value="CLP">CLP — Peso Chileno</option>
                        <option value="USD">USD — Dólar (Estimado)</option>
                        <option value="EUR">EUR — Euro (Estimado)</option>
                      </select>
                    </div>
                  </div>

                  {/* Advertencia de Fallback */}
                  {fallbackWarning && (
                    <div className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <AlertTriangle size={16} className="text-yellow-600 mt-0.5 shrink-0" />
                      <p className="text-xs text-yellow-800 font-medium leading-relaxed">
                        El servicio de Inventario no está disponible. Se cargó una lista de productos de respaldo (Fallback). Los precios podrían no estar actualizados al día de hoy.
                      </p>
                    </div>
                  )}

                  {/* Items section */}
                  <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
                      <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                        Ítems de Venta ({form.items.length})
                      </h3>
                      <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-xs font-bold text-[#ea580c] hover:text-orange-700 transition-colors bg-white px-2.5 py-1.5 border border-orange-200 rounded shadow-sm">
                        <Plus size={14} /> Agregar ítem
                      </button>
                    </div>

                    <div className="p-4 space-y-3 bg-gray-50/50">
                      {/* Cabecera tabla */}
                      <div className="grid grid-cols-12 gap-3 px-1">
                        <span className="col-span-6 text-xs text-gray-500 font-semibold uppercase">Producto del Catálogo</span>
                        <span className="col-span-2 text-xs text-gray-500 font-semibold uppercase text-center">Cant.</span>
                        <span className="col-span-3 text-xs text-gray-500 font-semibold uppercase text-right">Unitario (CLP)</span>
                        <span className="col-span-1" />
                      </div>

                      {form.items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-3 items-center bg-white rounded-lg p-2 border border-gray-200 shadow-sm relative group">
                          
                          <div className="col-span-6">
                            <select
                              value={item.id_producto_externo || ''}
                              onChange={e => handleProductSelect(idx, e.target.value)}
                              className="w-full h-9 px-2 text-sm border-0 border-r border-gray-100 bg-transparent focus:ring-0 text-gray-800 font-medium"
                            >
                              <option value="" disabled>Seleccione producto...</option>
                              {catalog.map(p => (
                                <option key={p.id_producto} value={p.id_producto}>
                                  {p.sku} — {p.nombre}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="col-span-2">
                            <input
                              type="number" min={1}
                              value={item.cantidad || ''}
                              onChange={e => updateItem(idx, 'cantidad', Number(e.target.value))}
                              className="w-full h-9 px-2 text-center text-sm border border-gray-200 rounded bg-gray-50 focus:bg-white focus:ring-1 focus:ring-[#ea580c] focus:border-[#ea580c] transition text-gray-900 font-semibold"
                            />
                          </div>

                          <div className="col-span-3 relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                            <input
                              type="number" min={0}
                              value={item.precio_unitario || ''}
                              onChange={e => updateItem(idx, 'precio_unitario', Number(e.target.value))}
                              className="w-full h-9 pl-6 pr-2 text-right text-sm border border-gray-200 rounded bg-gray-50 focus:bg-white focus:ring-1 focus:ring-[#ea580c] focus:border-[#ea580c] transition text-gray-900 font-semibold"
                            />
                          </div>

                          <div className="col-span-1 flex justify-center">
                            {form.items.length > 1 && (
                              <button type="button" onClick={() => removeItem(idx)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors" title="Eliminar ítem">
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Resumen Comercial y Tributario */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start mt-6">
                    {/* Exención / Descuento */}
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-4">
                      <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide flex items-center gap-2">
                        <Settings size={14} className="text-gray-500" /> Opciones Tributarias
                      </h3>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input type="checkbox" checked={form.venta_exenta} onChange={e => setForm(f => ({ ...f, venta_exenta: e.target.checked }))} className="w-4 h-4 text-[#ea580c] border-gray-300 rounded focus:ring-[#ea580c]" />
                        <span className="text-sm font-medium text-gray-700">Venta Exenta de IVA</span>
                      </label>
                      <div className="pt-2">
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Descuento Global</label>
                        <div className="flex bg-white border border-gray-300 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-[#ea580c] focus-within:border-[#ea580c] transition shadow-sm">
                          <select value={form.tipo_descuento} onChange={e => setForm(f => ({ ...f, tipo_descuento: e.target.value as any, valor_descuento: 0 }))} className="h-9 px-3 bg-gray-50 border-r border-gray-300 text-sm font-medium text-gray-700 focus:outline-none">
                            <option value="MONTO">$ Fijo</option>
                            <option value="PORCENTAJE">% Porc.</option>
                          </select>
                          <input type="number" min={0} max={form.tipo_descuento === 'PORCENTAJE' ? 100 : undefined} value={form.valor_descuento === 0 ? '' : form.valor_descuento} onChange={e => setForm(f => ({ ...f, valor_descuento: e.target.value === '' ? 0 : Number(e.target.value) }))} className="w-full h-9 px-3 text-sm text-gray-900 focus:outline-none" />
                        </div>
                      </div>
                    </div>

                    {/* Resumen Monetario */}
                    <div className="bg-orange-50/50 rounded-xl p-4 border border-orange-100/50 shadow-sm">
                      <div className="space-y-2 mb-4 text-sm">
                        <div className="flex justify-between text-gray-600 font-medium"><span>Subtotal Neto:</span> <span>{formatCLP(montoNeto)}</span></div>
                        <div className="flex justify-between text-gray-600 font-medium"><span>Descuento:</span> <span className="text-green-600">-{formatCLP(descuentoAplicado)}</span></div>
                        <div className="flex justify-between text-gray-600 font-medium"><span>Base Imponible:</span> <span>{formatCLP(netoConDescuento)}</span></div>
                        {!form.venta_exenta && (
                          <div className="flex justify-between text-gray-600 font-medium"><span>IVA (19%):</span> <span>{formatCLP(montoIva)}</span></div>
                        )}
                      </div>
                      <div className="pt-3 border-t border-orange-200/50 flex justify-between items-end">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total a Cobrar</span>
                        <span className="text-3xl font-black text-[#ea580c] tracking-tight">{formatCLP(montoTotal)}</span>
                      </div>
                      
                      {/* Moneda Extranjera Referencial */}
                      {(form.moneda === 'USD' || form.moneda === 'EUR') && exchangeRate && (
                        <div className="mt-2 text-right text-xs text-gray-500 font-medium flex justify-end items-center gap-1">
                          Ref: {(montoTotal / exchangeRate.valor).toLocaleString('en-US', { style: 'currency', currency: form.moneda })}
                          <span className="text-[10px] text-gray-400">({form.moneda} a {formatCLP(exchangeRate.valor)})</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {formError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 mt-2">
                      <AlertCircle size={15} className="shrink-0 text-red-500" />{formError}
                    </div>
                  )}
                </>
              )}
            </form>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 shrink-0 rounded-b-2xl">
              <button type="button" onClick={closeModal} disabled={saving} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50">
                Cancelar
              </button>
              <button type="submit" form="form-venta" disabled={saving || loadingDependencies} className="inline-flex items-center justify-center min-w-[150px] gap-2 px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all disabled:opacity-50">
                {saving ? <><Loader2 size={16} className="animate-spin" /> Procesando...</> : <><Save size={16} /> Emitir Cotización</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Gestionar Folios se mantiene igual... */}
      {manageModalOpen && selectedOrder && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}>
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
               {/* Manage Modal Header */}
               <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 bg-gray-50">
                 <div className="flex items-center gap-3">
                   <div className="w-9 h-9 rounded-lg bg-orange-100 flex items-center justify-center">
                     <Settings size={18} className="text-[#ea580c]" />
                   </div>
                   <div>
                     <h2 className="text-base font-semibold text-gray-900">
                       Gestionar Venta: {selectedOrder.numero_nota_venta || `NV-${selectedOrder.id_nota_venta}`}
                     </h2>
                     <p className="text-xs text-gray-500">Folios y Anulación</p>
                   </div>
                 </div>
                 <button onClick={() => setManageModalOpen(false)} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors">
                   <X size={18} />
                 </button>
               </div>
   
               {/* Manage Modal Body */}
               <div className="px-6 py-5 space-y-6">
                 
                 {selectedOrder.estado_pago === 'ANULADO' || selectedOrder.estado_pago === 'CANCELADO' ? (
                   <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
                     <Ban size={18} className="text-red-500 mt-0.5 shrink-0" />
                     <div>
                       <h4 className="text-sm font-semibold text-red-800">Esta venta está anulada</h4>
                       <p className="text-xs text-red-600 mt-1">No puedes modificar los folios de una venta que ya ha sido cancelada o anulada.</p>
                     </div>
                   </div>
                 ) : (
                   <>
                     {/* Ingreso de Folios */}
                     <div className="space-y-4">
                       <h3 className="text-sm font-semibold text-gray-800 border-b pb-2 border-gray-100">Folios Tributarios SII</h3>
                       
                       <div>
                         <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                           Folio Guía de Despacho (Opcional)
                         </label>
                         <input
                           type="text"
                           placeholder="Ej. 12345"
                           value={folioGuia}
                           onChange={e => setFolioGuia(e.target.value)}
                           className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                         />
                       </div>
                       
                       <div>
                         <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                           Folio Factura (Opcional)
                         </label>
                         <input
                           type="text"
                           placeholder="Ej. 98765"
                           value={folioFactura}
                           onChange={e => setFolioFactura(e.target.value)}
                           className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                         />
                       </div>
   
                       <button
                         onClick={handleSaveFolios}
                         disabled={savingFolios}
                         className="w-full flex justify-center items-center gap-2 h-10 rounded-lg bg-[#ea580c] text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-60 transition-colors"
                       >
                         {savingFolios ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                         {savingFolios ? 'Guardando...' : 'Guardar Folios'}
                       </button>
                     </div>
   
                     {/* Zona de Peligro: Anulación */}
                     <div className="pt-4 border-t border-red-100">
                       <h3 className="text-sm font-semibold text-red-600 mb-2">Zona de Peligro</h3>
                       <p className="text-xs text-gray-500 mb-3">La anulación de una venta es un proceso irreversible.</p>
                       
                       {!cancelConfirmOpen ? (
                         <button
                           onClick={() => setCancelConfirmOpen(true)}
                           className="w-full h-10 flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 hover:border-red-300 transition-colors"
                         >
                           <Ban size={16} /> Anular Venta
                         </button>
                       ) : (
                         <div className="p-4 rounded-lg border border-red-300 bg-white shadow-sm space-y-3">
                           {folioFactura ? (
                             <div className="flex items-start gap-2 text-red-700 bg-red-50 p-2.5 rounded text-xs font-medium leading-relaxed">
                               <AlertCircle size={16} className="shrink-0 mt-0.5" />
                               Atención: Esta venta ya fue facturada. La anulación en el ERP requiere que emitas manualmente una Nota de Crédito en el portal del SII para cuadrar la deuda a cero.
                             </div>
                           ) : (
                             <div className="text-sm text-gray-800 font-medium">¿Estás seguro de que deseas anular esta venta?</div>
                           )}
                           
                           <div className="flex items-center gap-2 pt-2">
                             <button
                               onClick={() => setCancelConfirmOpen(false)}
                               disabled={canceling}
                               className="flex-1 h-9 rounded-md border border-gray-300 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
                             >
                               Cancelar
                             </button>
                             <button
                               onClick={handleCancelOrder}
                               disabled={canceling}
                               className="flex-1 h-9 flex justify-center items-center gap-2 rounded-md bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60 transition-colors"
                             >
                               {canceling ? <Loader2 size={15} className="animate-spin" /> : 'Confirmar'}
                             </button>
                           </div>
                         </div>
                       )}
                     </div>
                   </>
                 )}
               </div>
             </div>
           </div>
      )}

    </div>
  );
};

export default BillingPage;
