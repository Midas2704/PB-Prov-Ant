// src/pages/ClientsPage.tsx
// ============================================================
// Directorio de Clientes — Integrado con API (pb_finanzas_rrhh)
// RF01, RF02, RF03, RF04
// ============================================================

import { useEffect, useState, useCallback } from 'react';
import {
  Users, Search, X, AlertCircle, Loader2, Plus, CheckCircle,
  RefreshCw, ChevronLeft, ChevronRight, FileText, CreditCard,
} from 'lucide-react';
import { getClients, getClientHistory, createClient, type CreateClientPayload } from '../api/services';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Client {
  rut_cliente: string;
  razon_social?: string;
  tipo_cliente?: string;
  telefono_principal?: string;
  correo_principal?: string;
  deuda_total: number;
  _count?: { notas_venta: number; pagos: number };
}

interface SalesOrder {
  id_nota_venta: string;
  numero_nota_venta?: string;
  fecha_emision: string;
  estado_pago: string;
  monto_total?: number;
  moneda?: string;
}

interface Payment {
  id_pago_cliente: string;
  fecha_pago: string;
  monto_pago: number;
  estado_pago: string;
  tipo_pago?: string;
  medio_pago?: { nombre_medio: string };
}

interface ClientHistory {
  cliente: Client;
  notas_venta: SalesOrder[];
  pagos: Payment[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (v?: string | number) => {
  const n = Number(v ?? 0);
  return isNaN(n) ? '—' : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
};

const NV_BADGE: Record<string, string> = {
  PENDIENTE: 'bg-yellow-100 text-yellow-700',
  ABONADO: 'bg-blue-100   text-blue-700',
  PAGADO: 'bg-green-100  text-green-700',
  ANULADO: 'bg-red-100    text-red-700',
};

const PAY_BADGE: Record<string, string> = {
  INGRESADO: 'bg-orange-100 text-orange-700',
  ASIGNADO: 'bg-green-100  text-green-700',
  ANULADO: 'bg-red-100    text-red-700',
};

// ─── Debounce hook ────────────────────────────────────────────────────────────
function useDebounce<T>(value: T, delay = 350): T {
  const [deb, setDeb] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDeb(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return deb;
}

// ═════════════════════════════════════════════════════════════════════════════
const ClientsPage = () => {
  // ── Table state ────────────────────────────────────────────────────────────
  const [clients, setClients] = useState<Client[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, limit: 20 });

  // ── Filters ────────────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState('');
  const [soloDeudores, setSoloDeudores] = useState(false);
  const debouncedSearch = useDebounce(searchInput);

  // ── Drawer / modal state ───────────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedRut, setSelectedRut] = useState<string | null>(null);
  const [history, setHistory] = useState<ClientHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  // ── Create Modal state ─────────────────────────────────────────────────────
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Form Fields
  const [rutCliente, setRutCliente] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [tipoCliente, setTipoCliente] = useState('Residencial');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');

  // ── Toast State ────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // ── Fetch clients ──────────────────────────────────────────────────────────
  const fetchClients = useCallback(async (p = 1, search = '', deudores = false) => {
    setTableLoading(true);
    setTableError('');
    try {
      const params: any = { page: p, limit: 20 };
      if (search) params.search = search;
      if (deudores) params.solo_deudores = true;
      const res = await getClients(params);
      setClients(res.data ?? []);
      setMeta({ total: res.meta?.total ?? 0, limit: res.meta?.limit ?? 20 });
    } catch {
      setTableError('No se pudo conectar con el servidor.');
    } finally {
      setTableLoading(false);
    }
  }, []);

  // Re-fetch when filters or page change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, soloDeudores]);

  useEffect(() => {
    fetchClients(page, debouncedSearch, soloDeudores);
  }, [fetchClients, page, debouncedSearch, soloDeudores]);

  // ── Open drawer ────────────────────────────────────────────────────────────
  const openDrawer = async (rut: string) => {
    setSelectedRut(rut);
    setDrawerOpen(true);
    setHistory(null);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const res = await getClientHistory(rut);
      setHistory(res.data);
    } catch {
      setHistoryError('No se pudo cargar el historial del cliente.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeDrawer = () => { setDrawerOpen(false); setSelectedRut(null); };

  // ── Modals Handlers ────────────────────────────────────────────────────────
  const openCreateModal = () => {
    setRutCliente(''); setRazonSocial(''); setTipoCliente('Residencial');
    setTelefono(''); setCorreo(''); setFormError('');
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    if (!saving) setCreateModalOpen(false);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!rutCliente.trim()) { setFormError('El RUT es obligatorio.'); return; }
    if (!razonSocial.trim()) { setFormError('La Razón Social/Nombre es obligatoria.'); return; }

    setSaving(true);
    try {
      const payload: CreateClientPayload = {
        rut_cliente: rutCliente,
        razon_social: razonSocial,
        tipo_cliente: tipoCliente,
        telefono_principal: telefono || undefined,
        correo_principal: correo || undefined,
      };

      await createClient(payload);

      setCreateModalOpen(false);
      showToast('Cliente registrado correctamente.', 'success');
      fetchClients(1, debouncedSearch, soloDeudores); // Reload list
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.code === 'RUT_DUPLICADO') {
        setFormError(`El RUT ${rutCliente} ya se encuentra registrado.`);
        showToast('El RUT ya existe.', 'error');
      } else {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : 'Error interno.';
        setFormError(msg ?? 'No se pudo crear el cliente.');
        showToast('Error al guardar el cliente.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  // ── Pagination ─────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  const clientName = (c: Client) => c.razon_social ?? c.rut_cliente;

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast Flotante ──────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
          }`}>
          {toast.type === 'success' ? <CheckCircle size={18} className="text-green-600" /> : <AlertCircle size={18} className="text-red-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Directorio de Clientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">Gestión de contactos y estado financiero</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchClients(page, debouncedSearch, soloDeudores)}
            className="p-2 rounded-lg border border-gray-300 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors"
            title="Recargar"
          >
            <RefreshCw size={16} className={tableLoading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
          >
            <Plus size={16} /> Nuevo Cliente
          </button>
        </div>
      </div>

      {/* ── Toolbar: search + toggle ─────────────────────────────────────── */}
      <div className="flex items-center gap-4">
        {/* Search input */}
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            id="input-search-clients"
            type="text"
            placeholder="Buscar por RUT o Razón Social…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            className="w-full h-10 pl-9 pr-8 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Solo deudores toggle */}
        <label
          id="toggle-solo-deudores"
          className="flex items-center gap-2.5 cursor-pointer select-none"
        >
          <div
            onClick={() => setSoloDeudores(d => !d)}
            className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${soloDeudores ? 'bg-[#ea580c]' : 'bg-gray-300'
              }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${soloDeudores ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
          </div>
          <span className="text-sm font-medium text-gray-700">Solo morosos</span>
        </label>

        {/* Result count */}
        {!tableLoading && (
          <span className="text-xs text-gray-400 ml-auto font-medium">
            {meta.total} resultado{meta.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* ── Table card ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden min-h-[300px] relative">

        {tableLoading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex flex-col items-center justify-center">
            <Loader2 size={32} className="animate-spin text-[#ea580c] mb-2" />
          </div>
        )}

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
                <th className="px-6 py-3">RUT</th>
                <th className="px-6 py-3">Razón Social / Nombre</th>
                <th className="px-6 py-3">Teléfono</th>
                <th className="px-6 py-3">Correo</th>
                <th className="px-6 py-3 text-right">Deuda Total</th>
                <th className="px-6 py-3 text-center">NV / Pagos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {clients.length > 0 ? (
                clients.map(c => (
                  <tr
                    key={c.rut_cliente}
                    onClick={() => openDrawer(c.rut_cliente)}
                    className="hover:bg-orange-50/40 cursor-pointer transition-colors group"
                  >
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-700">
                      {c.rut_cliente}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900 group-hover:text-[#ea580c] transition-colors">
                      {clientName(c)}
                    </td>
                    <td className="px-6 py-4 text-gray-500 text-xs">{c.telefono_principal ?? '—'}</td>
                    <td className="px-6 py-4 text-gray-500 text-xs truncate max-w-[180px]">
                      {c.correo_principal ?? '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={`font-semibold text-sm ${c.deuda_total > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                        {c.deuda_total > 0 ? formatCLP(c.deuda_total) : '—'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center text-xs text-gray-500">
                      {c._count ? `${c._count.notas_venta} / ${c._count.pagos}` : '—'}
                    </td>
                  </tr>
                ))
              ) : !tableLoading && !tableError ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <Users size={32} className="mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">
                      {searchInput || soloDeudores
                        ? 'No se encontraron clientes con los filtros aplicados.'
                        : 'No hay clientes registrados.'}
                    </p>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200">
          <p className="text-xs text-gray-500">{meta.total > 0 ? `${meta.total} clientes` : ''}</p>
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
                <button key={n} onClick={() => setPage(n)}
                  className={`w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors ${page === n ? 'bg-[#ea580c] text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                >{n}</button>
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
          Modal — Nuevo Cliente
         ══════════════════════════════════════════════════════════════════ */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeCreateModal}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Users size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Nuevo Cliente</h2>
                  <p className="text-xs text-gray-500">Registrar en el directorio financiero</p>
                </div>
              </div>
              <button onClick={closeCreateModal} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form id="form-cliente" onSubmit={handleCreateSubmit} className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">RUT <span className="text-red-500">*</span></label>
                  <input type="text" placeholder="Ej. 76.543.210-K"
                    value={rutCliente} onChange={e => setRutCliente(e.target.value)} disabled={saving}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition" />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tipo <span className="text-red-500">*</span></label>
                  <select value={tipoCliente} onChange={e => setTipoCliente(e.target.value)} disabled={saving}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition">
                    <option value="Residencial">Residencial</option>
                    <option value="Constructora">Constructora</option>
                    <option value="Distribuidor">Distribuidor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Razón Social o Nombre <span className="text-red-500">*</span></label>
                <input type="text" placeholder="Ej. Constructora Los Álamos SPA"
                  value={razonSocial} onChange={e => setRazonSocial(e.target.value)} disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Teléfono Principal</label>
                  <input type="text" placeholder="+56 9 1234 5678"
                    value={telefono} onChange={e => setTelefono(e.target.value)} disabled={saving}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition" />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Correo de Contacto</label>
                  <input type="email" placeholder="contacto@empresa.cl"
                    value={correo} onChange={e => setCorreo(e.target.value)} disabled={saving}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition" />
                </div>
              </div>

              {formError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 mt-2">
                  <AlertCircle size={15} className="shrink-0 text-red-500" />{formError}
                </div>
              )}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button type="button" onClick={closeCreateModal} disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-colors">
                Cancelar
              </button>
              <button type="submit" form="form-cliente" disabled={saving}
                className="inline-flex items-center justify-center min-w-[140px] px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all">
                {saving ? <><Loader2 size={15} className="animate-spin mr-2" /> Guardando...</> : 'Registrar Cliente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          Drawer — Ficha Financiera del Cliente (RF02)
         ══════════════════════════════════════════════════════════════════ */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 bg-black/40" style={{ backdropFilter: 'blur(2px)' }} onClick={closeDrawer} />
      )}

      <div className={`fixed top-0 right-0 z-50 h-full w-full max-w-2xl bg-white shadow-2xl flex flex-col transition-transform duration-300 ${drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
              <Users size={18} className="text-[#ea580c]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                {history ? clientName(history.cliente) : 'Ficha del Cliente'}
              </h2>
              <p className="text-xs text-gray-500 font-mono">{selectedRut ?? ''}</p>
            </div>
          </div>
          <button onClick={closeDrawer} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {historyLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i}>
                    <div className="h-3 bg-gray-200 rounded w-16 mb-1.5" />
                    <div className="h-5 bg-gray-200 rounded w-32" />
                  </div>
                ))}
              </div>
              <div className="h-40 bg-gray-100 rounded-lg" />
              <div className="h-40 bg-gray-100 rounded-lg" />
            </div>
          ) : historyError ? (
            <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle size={16} className="shrink-0" />
              {historyError}
            </div>
          ) : history ? (
            <>
              {/* ── Contact data ────────────────────────────────── */}
              <section>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                  Datos de Contacto
                </h3>
                <div className="grid grid-cols-2 gap-x-8 gap-y-3 bg-gray-50 rounded-lg p-4 border border-gray-200">
                  {[
                    ['RUT', history.cliente.rut_cliente],
                    ['Razón Social', clientName(history.cliente)],
                    ['Tipo Cliente', history.cliente.tipo_cliente ?? '—'],
                    ['Teléfono', history.cliente.telefono_principal ?? '—'],
                    ['Correo', history.cliente.correo_principal ?? '—'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-xs text-gray-400 mb-0.5">{label}</p>
                      <p className="text-sm font-medium text-gray-800 break-all">{value}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* ── Notas de Venta ──────────────────────────────── */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <FileText size={14} className="text-[#ea580c]" />
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Notas de Venta ({history.notas_venta.length})
                  </h3>
                </div>
                {history.notas_venta.length > 0 ? (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr className="text-xs font-semibold text-gray-500">
                          <th className="px-4 py-2.5 text-left">Referencia</th>
                          <th className="px-4 py-2.5 text-left">Fecha</th>
                          <th className="px-4 py-2.5 text-right">Monto Neto</th>
                          <th className="px-4 py-2.5 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {history.notas_venta.map(nv => (
                          <tr key={nv.id_nota_venta} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-mono text-xs text-gray-700">
                              {nv.numero_nota_venta ?? `NV-${nv.id_nota_venta}`}
                            </td>
                            <td className="px-4 py-2.5 text-gray-600 text-xs">{formatDate(nv.fecha_emision)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-gray-900">{formatCLP(nv.monto_total)}</td>
                            <td className="px-4 py-2.5 text-center">
                              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold tracking-wide ${NV_BADGE[nv.estado_pago] ?? 'bg-gray-100 text-gray-600'}`}>
                                {nv.estado_pago}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 py-3 text-center">Sin notas de venta asociadas.</p>
                )}
              </section>

              {/* ── Pagos ───────────────────────────────────────── */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <CreditCard size={14} className="text-[#ea580c]" />
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Pagos Registrados ({history.pagos.length})
                  </h3>
                </div>
                {history.pagos.length > 0 ? (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr className="text-xs font-semibold text-gray-500">
                          <th className="px-4 py-2.5 text-left">Fecha</th>
                          <th className="px-4 py-2.5 text-left">Medio</th>
                          <th className="px-4 py-2.5 text-right">Monto</th>
                          <th className="px-4 py-2.5 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {history.pagos.map(p => (
                          <tr key={p.id_pago_cliente} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 text-gray-600 text-xs">{formatDate(p.fecha_pago)}</td>
                            <td className="px-4 py-2.5 text-gray-600 text-xs">{p.medio_pago?.nombre_medio ?? p.tipo_pago ?? '—'}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-gray-900">{formatCLP(p.monto_pago)}</td>
                            <td className="px-4 py-2.5 text-center">
                              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-bold tracking-wide ${PAY_BADGE[p.estado_pago] ?? 'bg-gray-100 text-gray-600'}`}>
                                {p.estado_pago}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 py-3 text-center">Sin pagos registrados.</p>
                )}
              </section>
            </>
          ) : null}
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button onClick={closeDrawer} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClientsPage;
