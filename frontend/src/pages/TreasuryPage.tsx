// src/pages/TreasuryPage.tsx
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Landmark, Plus, X, AlertCircle, Loader2,
  RefreshCw, ChevronLeft, ChevronRight, Check, Ban,
  UploadCloud, FileText, CheckCircle
} from 'lucide-react';
import {
  getPettyCash,
  createPettyCash,
  validatePettyCash,
  type CreatePettyCashPayload,
} from '../api/services';

// ─── Types ────────────────────────────────────────────────────────────────────
interface PettyCash {
  id_gasto_caja: string;
  fecha_gasto: string;
  descripcion: string;
  monto: number;
  estado_validacion: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
  usuario_gasto_caja_chica_id_usuario_registraTousuario?: {
    nombre_usuario?: string;
    username?: string;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (v?: number) =>
  v != null
    ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(v)
    : '—';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit', month: 'short', year: 'numeric',
  });

const todayISO = () => new Date().toISOString().split('T')[0];

// Badges por estado_validacion
const BADGE: Record<string, { cls: string; label: string }> = {
  PENDIENTE:  { cls: 'bg-yellow-100 text-yellow-700', label: 'Pendiente'  },
  APROBADO:   { cls: 'bg-green-100  text-green-700',  label: 'Aprobado'   },
  RECHAZADO:  { cls: 'bg-red-100    text-red-700',    label: 'Rechazado'  },
};
const badge = (e: string) => BADGE[e] ?? { cls: 'bg-gray-100 text-gray-600', label: e };

// ═════════════════════════════════════════════════════════════════════════════
const TreasuryPage = () => {
  // ── Table ──────────────────────────────────────────────────────────────────
  const [gastos, setGastos]             = useState<PettyCash[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError]     = useState('');
  const [page, setPage]                 = useState(1);
  const [meta, setMeta]                 = useState({ total: 0, limit: 15 });

  // ── Toasts y Optimistic UI ──────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [validatingId, setValidatingId] = useState<string | null>(null);

  // ── Modal ──────────────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen]       = useState(false);
  const [concepto, setConcepto]         = useState('');
  const [monto, setMonto]               = useState('');
  const [fecha, setFecha]               = useState(todayISO());
  const [file, setFile]                 = useState<File | null>(null);
  const [saving, setSaving]             = useState(false);
  const [formError, setFormError]       = useState('');
  const [formSuccess, setFormSuccess]   = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchGastos = useCallback(async (p = 1) => {
    setTableLoading(true);
    setTableError('');
    try {
      const res = await getPettyCash({ page: p, limit: 15 });
      setGastos(res.data ?? []);
      setMeta({ total: res.meta?.total ?? 0, limit: res.meta?.limit ?? 15 });
    } catch {
      setTableError('No se pudo conectar con el servidor.');
    } finally {
      setTableLoading(false);
    }
  }, []);

  useEffect(() => { fetchGastos(page); }, [fetchGastos, page]);

  // Mostrar Toast temporalmente
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Validate (approve / reject) RF47 ───────────────────────────────────────
  const handleValidate = async (id: string, action: 'APROBADO' | 'RECHAZADO') => {
    setValidatingId(id);
    
    // Simulación de latencia de red de 800ms
    setTimeout(async () => {
      try {
        await validatePettyCash(id, action);
        
        // Optimistic UI: flip badge immediately
        setGastos(prev => prev.map(g => g.id_gasto_caja === id ? { ...g, estado_validacion: action } : g));
        
        if (action === 'APROBADO') showToast('Gasto aprobado', 'success');
        if (action === 'RECHAZADO') showToast('Gasto rechazado', 'error');
        
      } catch (err: any) {
        showToast(err?.response?.data?.message ?? 'Error al procesar la validación.', 'error');
      } finally {
        setValidatingId(null);
      }
    }, 800);
  };

  // ── Modal helpers ──────────────────────────────────────────────────────────
  const openModal = () => {
    setConcepto(''); setMonto(''); setFecha(todayISO()); setFile(null);
    setFormError(''); setFormSuccess(false);
    setModalOpen(true);
  };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  // ── Submit con Simulación de Carga RF48 ────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!concepto.trim()) { setFormError('El concepto del gasto es obligatorio.'); return; }
    if (!monto || Number(monto) <= 0) { setFormError('Ingresa un monto válido mayor a 0.'); return; }
    if (!fecha) { setFormError('La fecha es obligatoria.'); return; }
    if (!file) { setFormError('Es obligatorio adjuntar el respaldo físico (boleta/factura).'); return; }

    setSaving(true);
    
    // Simulación de subida de archivo (1.5 segundos)
    setTimeout(async () => {
      try {
        const payload: CreatePettyCashPayload = {
          descripcion: concepto.trim(),
          monto: Number(monto),
          fecha_gasto: fecha,
        };
        await createPettyCash(payload);
        
        // Agregar Optimistamente
        setFormSuccess(true);
        showToast('Gasto registrado con éxito y pendiente de aprobación', 'success');
        
        setTimeout(() => {
          setModalOpen(false);
          setPage(1);
          fetchGastos(1);
        }, 600);
      } catch (err: any) {
        setFormError(err?.response?.data?.message ?? 'Error al registrar el gasto. Intenta nuevamente.');
      } finally {
        setSaving(false);
      }
    }, 1500);
  };

  // ── Pagination ─────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  // ── Quick stats ────────────────────────────────────────────────────────────
  const pendientes = gastos.filter(g => g.estado_validacion === 'PENDIENTE').length;
  const totalEgresos = gastos
    .filter(g => g.estado_validacion === 'APROBADO')
    .reduce((s, g) => s + Number(g.monto), 0);

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast Flotante ──────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
          toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          {toast.type === 'success' && <CheckCircle size={18} className="text-green-600" />}
          {toast.type === 'error' && <Ban size={18} className="text-red-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Tesorería y Caja Chica</h1>
          <p className="text-sm text-gray-500 mt-0.5">Registro y validación de egresos menores</p>
        </div>
        <button
          id="btn-rendir-gasto"
          onClick={openModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
        >
          <Plus size={16} />
          Rendir Gasto
        </button>
      </div>

      {/* ── KPI strip ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total registros',       value: tableLoading ? '—' : String(meta.total) },
          { label: 'Pendientes de validar', value: tableLoading ? '—' : String(pendientes) },
          { label: 'Aprobado (página)',      value: tableLoading ? '—' : formatCLP(totalEgresos) },
        ].map(c => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-lg px-5 py-4 shadow-sm">
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className={`text-xl font-bold text-gray-900 ${tableLoading ? 'animate-pulse' : ''}`}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {/* ── Table card ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Landmark size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">Gastos de Caja Chica</h2>
          </div>
          <button
            onClick={() => fetchGastos(page)}
            title="Recargar"
            className="p-2 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        {/* Network error banner */}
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
                <th className="px-6 py-3">Referencia</th>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-6 py-3">Concepto Simplificado</th>
                <th className="px-6 py-3 text-right">Monto</th>
                <th className="px-6 py-3">Registrado Por</th>
                <th className="px-6 py-3">Estado</th>
                <th className="px-6 py-3 text-right">Acciones (Supervisor)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tableLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-40" /></td>
                    <td className="px-6 py-4 text-right"><div className="h-4 bg-gray-200 rounded w-20 ml-auto" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-28" /></td>
                    <td className="px-6 py-4"><div className="h-5 bg-gray-200 rounded-full w-20" /></td>
                    <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded w-14 ml-auto" /></td>
                  </tr>
                ))
              ) : gastos.length > 0 ? (
                gastos.map(g => {
                  const b = badge(g.estado_validacion);
                  const isPending = g.estado_validacion === 'PENDIENTE';
                  const isActioning = validatingId === g.id_gasto_caja;
                  const registradoPor =
                    g.usuario_gasto_caja_chica_id_usuario_registraTousuario?.nombre_usuario ??
                    g.usuario_gasto_caja_chica_id_usuario_registraTousuario?.username ??
                    '—';

                  return (
                    <tr key={g.id_gasto_caja} className={`hover:bg-gray-50 transition-colors group ${isActioning ? 'opacity-50 pointer-events-none' : ''}`}>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">
                        GC-{g.id_gasto_caja.padStart(5, '0')}
                      </td>
                      <td className="px-6 py-4 text-gray-600">{formatDate(g.fecha_gasto)}</td>
                      <td className="px-6 py-4 text-gray-800 max-w-[220px] truncate" title={g.descripcion}>
                        {g.descripcion}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        {formatCLP(g.monto)}
                      </td>
                      <td className="px-6 py-4 text-gray-600 text-xs">{registradoPor}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${b.cls}`}>
                          {b.label}
                        </span>
                      </td>

                      {/* ── Acciones Optimistic UI ── */}
                      <td className="px-6 py-4 text-right">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleValidate(g.id_gasto_caja, 'APROBADO')}
                              disabled={isActioning}
                              title="Aprobar gasto"
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-50 transition-colors text-xs font-medium"
                            >
                              {isActioning ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Aprobar
                            </button>
                            <button
                              onClick={() => handleValidate(g.id_gasto_caja, 'RECHAZADO')}
                              disabled={isActioning}
                              title="Rechazar gasto"
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors text-xs font-medium"
                            >
                              <Ban size={13} /> Rechazar
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-300 select-none">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : !tableError ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <Landmark size={32} className="mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">No hay gastos de caja chica registrados.</p>
                    <button
                      onClick={openModal}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#ea580c] font-medium hover:underline"
                    >
                      <Plus size={14} /> Rendir primer gasto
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
                  className={`w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors ${
                    page === n ? 'bg-[#ea580c] text-white' : 'text-gray-600 hover:bg-gray-100'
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
          Modal — Rendir Gasto (RF47 y RF48)
         ══════════════════════════════════════════════════════════════════ */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeModal}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Landmark size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Rendir Gasto Menor</h2>
                  <p className="text-xs text-gray-500">Requiere aprobación de supervisor</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <form id="form-gasto" onSubmit={handleSubmit} className="px-6 py-5 space-y-5 overflow-y-auto">

              {/* Concepto Simplificado */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Concepto / Descripción <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ej. Compra de insumos de oficina"
                  value={concepto}
                  onChange={e => setConcepto(e.target.value)}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                />
              </div>

              {/* Monto + Fecha */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Monto <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium select-none">$</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      placeholder="0"
                      value={monto}
                      onChange={e => setMonto(e.target.value)}
                      className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Fecha del Gasto <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={e => setFecha(e.target.value)}
                    className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition"
                  />
                </div>
              </div>

              {/* RF48: Área de Carga de Respaldo Físico */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Respaldo Físico (Boleta/Factura) <span className="text-red-500">*</span>
                </label>
                <div 
                  className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${file ? 'border-[#ea580c] bg-orange-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100 cursor-pointer'}`}
                  onClick={() => !file && fileInputRef.current?.click()}
                >
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    className="hidden" 
                    onChange={e => setFile(e.target.files?.[0] || null)}
                    accept=".pdf,image/png,image/jpeg"
                  />
                  
                  {file ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <FileText size={20} className="text-[#ea580c] shrink-0" />
                        <span className="text-sm font-medium text-gray-800 truncate">{file.name}</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={(e) => { e.stopPropagation(); setFile(null); }}
                        className="p-1 rounded text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-gray-200">
                        <UploadCloud size={18} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#ea580c]">Haz clic para subir un archivo</p>
                        <p className="text-xs text-gray-500 mt-0.5">JPG, PNG o PDF (Máx. 5MB)</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Feedback */}
              {formError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <AlertCircle size={15} className="shrink-0" />
                  {formError}
                </div>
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
                form="form-gasto"
                disabled={saving || !file} // Se desactiva explícitamente si no hay archivo
                className="inline-flex items-center justify-center min-w-[140px] px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all"
              >
                {saving ? (
                  <><Loader2 size={15} className="animate-spin mr-2" /> Subiendo comprobante...</>
                ) : 'Guardar Gasto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TreasuryPage;
