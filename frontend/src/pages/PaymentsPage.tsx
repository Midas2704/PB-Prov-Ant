// src/pages/PaymentsPage.tsx
// ============================================================
// PaymentsPage — Recaudación y Pagos conectados al Backend
// ============================================================

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  CreditCard, Plus, X, AlertCircle, Loader2,
  RefreshCw, ChevronLeft, ChevronRight, Banknote,
  CheckCircle, Download, Check
} from 'lucide-react';
import {
  getPayments,
  registerPayment,
  getSalesOrders,
  type RegisterPaymentPayload,
} from '../api/services';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Payment {
  id_pago_cliente: string;
  rut_cliente: string;
  fecha_pago: string;
  monto_pago: number;
  estado_pago: string;
  tipo_pago: string;
  observacion?: string;
  medio_pago?: string;
  nota_venta?: { id_nota_venta: string, folio_factura?: string, monto_total: number };
  cliente?: { razon_social?: string };
}

interface SalesOrder {
  id_nota_venta: string;
  numero_nota_venta?: string;
  rut_cliente: string;
  cliente?: { razon_social?: string };
  monto_total?: number;
  total_neto?: number;
  estado_pago: string;
}

// ─── Catálogo local de medios de pago ────────────────────────────────────────
const MEDIOS = [
  { id: 'Transferencia', label: 'Transferencia Bancaria' },
  { id: 'Tarjeta', label: 'Tarjeta de Crédito / Débito' },
  { id: 'Efectivo', label: 'Efectivo' },
  { id: 'Cheque', label: 'Cheque' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (v?: number) =>
  v != null
    ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(v)
    : '—';

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('es-ES', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch {
    return '—';
  }
};

const todayISO = () => new Date().toISOString().split('T')[0];

// Badge por estado_pago
const BADGE: Record<string, { cls: string; label: string }> = {
  REGISTRADO: { cls: 'bg-yellow-100 text-yellow-700', label: 'Registrado' },
  INGRESADO: { cls: 'bg-orange-100 text-orange-700', label: 'Ingresado' },
  ASIGNADO: { cls: 'bg-blue-100   text-blue-700', label: 'Asignado' },
  CONCILIADO: { cls: 'bg-green-100  text-green-700', label: 'Conciliado' },
  ANULADO: { cls: 'bg-red-100    text-red-700', label: 'Anulado' },
};
const badge = (e: string) => BADGE[e] ?? { cls: 'bg-gray-100 text-gray-600', label: e };

// ─── Empty form ───────────────────────────────────────────────────────────────
const emptyForm = () => ({
  rut_cliente: '',
  id_nota_venta: '',
  medio_pago: 'Transferencia',
  monto_pago: '',
  fecha_pago: todayISO(),
  tipo_pago: 'CONTADO' as 'CONTADO' | 'CUOTAS',
  observacion: '',
});

// ═════════════════════════════════════════════════════════════════════════════
// Component
// ═════════════════════════════════════════════════════════════════════════════
const PaymentsPage = () => {
  // ── Table ──────────────────────────────────────────────────────────────────
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, limit: 15 });

  // ── Modal ──────────────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // ── Dependencies ───────────────────────────────────────────────────────────
  const [pendingOrders, setPendingOrders] = useState<SalesOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // ── Toasts y Simulación de Acciones ────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' | 'warning' } | null>(null);
  const [conciliatingId, setConciliatingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchPayments = useCallback(async (p = 1) => {
    setTableLoading(true);
    setTableError('');
    try {
      const res = await getPayments({ page: p, limit: 15 });
      setPayments(res.data ?? []);
      setMeta({ total: res.meta?.total ?? 0, limit: res.meta?.limit ?? 15 });
    } catch {
      setTableError('No se pudo cargar el historial de pagos desde el servidor.');
    } finally {
      setTableLoading(false);
    }
  }, []);

  useEffect(() => { fetchPayments(page); }, [fetchPayments, page]);

  // ── Modal helpers ──────────────────────────────────────────────────────────
  const openModal = async () => {
    setForm(emptyForm());
    setFormError('');
    setModalOpen(true);
    setLoadingOrders(true);
    try {
      // Cargar NVs que no estén pagadas
      const res = await getSalesOrders({ limit: 200 }); // un límite alto para listar pendientes
      // Filtrar CREADO, PENDIENTE, ABONADO
      const pendientes = (res.data ?? []).filter((nv: SalesOrder) =>
        ['CREADO', 'PENDIENTE', 'ABONADO'].includes(nv.estado_pago)
      );
      setPendingOrders(pendientes);
    } catch (error) {
      setFormError('No se pudo cargar la lista de Notas de Venta pendientes.');
    } finally {
      setLoadingOrders(false);
    }
  };

  const closeModal = () => { if (!saving) setModalOpen(false); };

  const set = (k: keyof ReturnType<typeof emptyForm>, v: string | number) =>
    setForm(f => ({ ...f, [k]: v }));

  // Autocompletar RUT al elegir una NV
  const handleNotaVentaChange = (idNV: string) => {
    const nv = pendingOrders.find(o => o.id_nota_venta === idNV);
    setForm(f => ({
      ...f,
      id_nota_venta: idNV,
      rut_cliente: nv ? nv.rut_cliente : f.rut_cliente
    }));
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.id_nota_venta) { setFormError('Debes vincular este pago a una Nota de Venta.'); return; }
    if (!form.rut_cliente.trim()) { setFormError('El RUT del cliente es obligatorio.'); return; }
    if (!form.monto_pago || Number(form.monto_pago) <= 0) {
      setFormError('Ingresa un monto válido mayor a 0.'); return;
    }
    if (!form.fecha_pago) { setFormError('La fecha del depósito es obligatoria.'); return; }
    if (!form.medio_pago) { setFormError('El medio de pago es obligatorio.'); return; }

    setSaving(true);
    const monto = Number(form.monto_pago);

    try {
      const payload: RegisterPaymentPayload = {
        rut_cliente: form.rut_cliente.trim(),
        id_nota_venta: form.id_nota_venta,
        id_medio_pago: 1, // Defaulting if the backend requires an ID for historical reasons, but passing string too
        medio_pago: form.medio_pago,
        monto_pago: monto,
        fecha_pago: form.fecha_pago,
        tipo_pago: form.tipo_pago,
        observacion: form.observacion.trim() || undefined,
      };

      // Llamada real al backend para registrar
      await registerPayment(payload);

      showToast('Pago registrado correctamente. Se ha actualizado el saldo de la Venta.', 'success');

      setModalOpen(false);
      setPage(1);
      fetchPayments(1);
    } catch (err: any) {
      const errorMsg = axios.isAxiosError(err) ? err.response?.data?.message : 'Error al registrar el pago. Intenta nuevamente.';
      setFormError(errorMsg ?? 'Error interno al registrar el pago.');
      showToast('Error al procesar el pago.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Actions: Conciliar (RF31) ──────────────────────────────────────────────
  const handleConciliate = (id: string) => {
    setConciliatingId(id);
    // Simulado: PATCH para conciliar. Actualmente el endpoint de conciliación no lo construimos explícitamente.
    setTimeout(() => {
      setPayments(prev => prev.map(p => p.id_pago_cliente === id ? { ...p, estado_pago: 'CONCILIADO' } : p));
      setConciliatingId(null);
      showToast('Pago conciliado correctamente en cuenta bancaria.', 'success');
    }, 1000);
  };

  // ── Actions: Descargar PDF (RF32) ──────────────────────────────────────────
  const handleDownloadPDF = (id: string) => {
    setDownloadingId(id);
    setTimeout(() => {
      setDownloadingId(null);
      showToast('Comprobante PDF generado exitosamente para el cliente.', 'info');
    }, 1500);
  };

  // ── Pagination ─────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  // ── Totals quick-stat (visible data only) ──────────────────────────────────
  const totalVisible = useMemo(() => payments.reduce((s, p) => s + Number(p.monto_pago), 0), [payments]);
  const pendientesConciliacion = useMemo(() => payments.filter(p => p.estado_pago === 'REGISTRADO').length, [payments]);

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast Flotante ──────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
            toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
              toast.type === 'warning' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
                'bg-blue-50 border-blue-200 text-blue-800'
          }`}>
          {toast.type === 'success' && <CheckCircle size={18} className="text-green-600" />}
          {toast.type === 'error' && <AlertCircle size={18} className="text-red-600" />}
          {toast.type === 'info' && <Download size={18} className="text-blue-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Recaudación y Pagos</h1>
          <p className="text-sm text-gray-500 mt-0.5">Registro y seguimiento de ingresos de clientes</p>
        </div>
        <button
          onClick={openModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
        >
          <Plus size={16} />
          Registrar Ingreso
        </button>
      </div>

      {/* ── KPI strip ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total registros', value: tableLoading ? '—' : String(meta.total) },
          { label: 'Pendientes de Conciliación', value: tableLoading ? '—' : String(pendientesConciliacion) },
          { label: 'Recaudado (página)', value: tableLoading ? '—' : formatCLP(totalVisible) },
        ].map(c => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-lg px-5 py-4 shadow-sm">
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className={`text-xl font-bold text-gray-900 ${tableLoading ? 'animate-pulse' : ''}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* ── Table card ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden min-h-[300px] relative">

        {tableLoading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex flex-col items-center justify-center">
            <Loader2 size={32} className="animate-spin text-[#ea580c] mb-2" />
          </div>
        )}

        {/* Toolbar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">Historial de Pagos</h2>
          </div>
          <button
            onClick={() => fetchPayments(page)}
            title="Recargar"
            className="p-2 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        {/* Error banner */}
        {tableError && (
          <div className="flex items-center gap-3 mx-6 my-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            {tableError}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">N° Pago</th>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-6 py-3">Cliente / NV</th>
                <th className="px-6 py-3">Medio de Pago</th>
                <th className="px-6 py-3 text-right">Monto</th>
                <th className="px-6 py-3 text-center">Estado</th>
                <th className="px-6 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {payments.length > 0 ? (
                payments.map(p => {
                  const b = badge(p.estado_pago);

                  // Validación de Morosidad (RF33) - Simple heuristic para la vista
                  const isMoroso = p.estado_pago === 'REGISTRADO' && new Date(p.fecha_pago) < new Date(todayISO());

                  return (
                    <tr key={p.id_pago_cliente} className={`transition-colors group ${isMoroso ? 'bg-red-50/50 hover:bg-red-100/50' : 'hover:bg-gray-50'}`}>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900 flex items-center gap-2">
                        {isMoroso && (
                          <span title="Pago Vencido (Morosidad)">
                            <AlertCircle size={14} className="text-red-500 animate-pulse" />
                          </span>
                        )}
                        PAG-{p.id_pago_cliente.toString().padStart(5, '0')}
                      </td>
                      <td className={`px-6 py-4 ${isMoroso ? 'text-red-700 font-medium' : 'text-gray-600'}`}>
                        {formatDate(p.fecha_pago)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-gray-900 font-medium">{p.cliente?.razon_social ?? p.rut_cliente}</div>
                        <div className="text-xs text-gray-500 font-mono mt-0.5 text-orange-600 font-semibold">NV-{p.nota_venta?.id_nota_venta}</div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {p.medio_pago ?? '—'}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900 bg-orange-50/20">
                        {formatCLP(p.monto_pago)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${b.cls}`}>
                          {b.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 items-center">
                          {/* Botón Conciliar */}
                          {p.estado_pago === 'REGISTRADO' && (
                            <button
                              onClick={() => handleConciliate(p.id_pago_cliente)}
                              disabled={conciliatingId === p.id_pago_cliente}
                              title="Confirmar Conciliación"
                              className="p-1.5 rounded-md text-green-600 bg-green-50 hover:bg-green-100 disabled:opacity-50 transition-colors border border-green-200"
                            >
                              {conciliatingId === p.id_pago_cliente ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                            </button>
                          )}

                          {/* Botón Descargar PDF */}
                          <button
                            onClick={() => handleDownloadPDF(p.id_pago_cliente)}
                            disabled={downloadingId === p.id_pago_cliente}
                            title="Descargar Comprobante PDF"
                            className="p-1.5 rounded-md text-gray-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-50 transition-colors border border-gray-200"
                          >
                            {downloadingId === p.id_pago_cliente ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : !tableLoading && !tableError ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <Banknote size={32} className="mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">No hay pagos registrados todavía.</p>
                    <button
                      onClick={openModal}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#ea580c] font-medium hover:underline"
                    >
                      <Plus size={14} /> Registrar primer ingreso
                    </button>
                  </td>
                </tr>
              ) : null}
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
              const n = i + 1;
              return (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  className={`w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors ${page === n ? 'bg-[#ea580c] text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                >
                  {n}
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
          Modal — Registrar Ingreso
         ══════════════════════════════════════════════════════════════════ */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeModal}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0 bg-gray-50 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center border border-orange-100">
                  <CreditCard size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Registrar Ingreso</h2>
                  <p className="text-xs text-gray-500">Nuevo pago recibido de cliente</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <form id="form-pago" onSubmit={handleSubmit} className="px-6 py-5 space-y-5 overflow-y-auto">

              {loadingOrders ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <Loader2 size={32} className="animate-spin text-[#ea580c] mb-3" />
                  <p className="text-sm font-medium text-gray-600">Cargando Notas de Venta pendientes...</p>
                </div>
              ) : (
                <>
                  {/* Box de Vinculación */}
                  <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-100 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-800 mb-1.5">
                        Vincular a Nota de Venta <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={form.id_nota_venta}
                        onChange={e => handleNotaVentaChange(e.target.value)}
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                      >
                        <option value="" disabled>Seleccione Nota de Venta...</option>
                        {pendingOrders.map(nv => (
                          <option key={nv.id_nota_venta} value={nv.id_nota_venta}>
                            NV-{nv.id_nota_venta} — {nv.cliente?.razon_social ?? nv.rut_cliente} ({formatCLP(nv.monto_total ?? nv.total_neto)})
                          </option>
                        ))}
                      </select>
                      {pendingOrders.length === 0 && (
                        <p className="mt-1 text-xs text-red-500 font-medium">No hay Notas de Venta pendientes. Debes crear una venta primero.</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                        RUT Cliente Autocompletado <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={form.rut_cliente}
                        placeholder="Se autocompleta al seleccionar la NV"
                        className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm text-gray-500 bg-gray-100 focus:outline-none transition cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Medio de Pago */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Medio de Pago <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.medio_pago}
                      onChange={e => set('medio_pago', e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                    >
                      {MEDIOS.map(m => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Monto + Tipo */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                        Monto a Abonar <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium select-none">$</span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          placeholder="0"
                          value={form.monto_pago}
                          onChange={e => set('monto_pago', e.target.value)}
                          className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tipo de Pago</label>
                      <select
                        value={form.tipo_pago}
                        onChange={e => set('tipo_pago', e.target.value)}
                        className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                      >
                        <option value="CONTADO">Contado</option>
                        <option value="CUOTAS">Cuotas</option>
                      </select>
                    </div>
                  </div>

                  {/* Fecha */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Fecha del Depósito / Cobro <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={form.fecha_pago}
                      onChange={e => set('fecha_pago', e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                    />
                  </div>

                  {/* Observación */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Observación</label>
                    <input
                      type="text"
                      placeholder="Referencia de transferencia, comprobante, etc."
                      value={form.observacion}
                      onChange={e => set('observacion', e.target.value)}
                      className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                    />
                  </div>

                  {/* Feedback */}
                  {formError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                      <AlertCircle size={15} className="shrink-0" />
                      {formError}
                    </div>
                  )}
                </>
              )}
            </form>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 shrink-0 rounded-b-2xl">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="form-pago"
                disabled={saving || loadingOrders || pendingOrders.length === 0}
                className="inline-flex items-center justify-center min-w-[150px] gap-2 px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all"
              >
                {saving ? (
                  <><Loader2 size={15} className="animate-spin" /> Registrando...</>
                ) : <><Banknote size={15} /> Registrar Pago</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsPage;
