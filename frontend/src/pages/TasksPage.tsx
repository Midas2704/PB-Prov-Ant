// src/pages/TasksPage.tsx
// ============================================================
// Catálogo de Labores — conectado a la API real
// GET  /api/v1/rrhh/tareas        → carga inicial
// POST /api/v1/rrhh/tareas        → crear (codigo_labor autogenerado)
// PUT  /api/v1/rrhh/tareas/:id    → editar valor / descripcion
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList, Plus, X, Loader2, CheckCircle,
  Pencil, Wrench, RefreshCw, AlertCircle,
} from 'lucide-react';
import api from '../api/axios';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────
interface Tarea {
  id_tarea:             string;   // BigInt → string
  codigo_labor:         string;
  descripcion:          string;
  valor_unitario_trato: string;   // Decimal → "5000.00"
  _count?: { productividades: number };
}

// ─── Helpers ──────────────────────────────────────────────────
const formatCLP = (v?: string | number) => {
  const n = Number(v ?? 0);
  return isNaN(n)
    ? '—'
    : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);
};

const extractError = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    const d = err.response?.data;
    if (d?.code === 'CODIGO_DUPLICADO') return 'El código de labor ya existe. Omite el campo para autogenerarlo.';
    return d?.message ?? err.message ?? fallback;
  }
  return fallback;
};

// ═════════════════════════════════════════════════════════════
const TasksPage = () => {
  // ── Datos ──────────────────────────────────────────────────
  const [tareas, setTareas]   = useState<Tarea[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // ── Modals ─────────────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen,   setEditOpen]   = useState(false);
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState('');

  // ── Form fields ────────────────────────────────────────────
  const [descripcion,    setDescripcion]    = useState('');
  const [valorUnitario,  setValorUnitario]  = useState('');
  const [editingTarea,   setEditingTarea]   = useState<Tarea | null>(null);
  const [editDesc,       setEditDesc]       = useState('');
  const [editValor,      setEditValor]      = useState('');

  // ── Toast ──────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // ── Fetch tareas ───────────────────────────────────────────
  const fetchTareas = useCallback(async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      const { data } = await api.get<{ success: boolean; data: Tarea[] }>('/rrhh/tareas', {
        params: { limit: '200' },
      });
      setTareas(data.data);
    } catch (err) {
      setLoadErr(extractError(err, 'No se pudo conectar con el servidor.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTareas(); }, [fetchTareas]);

  // ── Abrir / cerrar modales ─────────────────────────────────
  const openCreate = () => {
    setDescripcion(''); setValorUnitario(''); setFormError('');
    setCreateOpen(true);
  };
  const closeCreate = () => { if (!saving) setCreateOpen(false); };

  const openEdit = (t: Tarea) => {
    setEditingTarea(t);
    setEditDesc(t.descripcion);
    setEditValor(String(Number(t.valor_unitario_trato)));
    setFormError('');
    setEditOpen(true);
  };
  const closeEdit = () => { if (!saving) { setEditOpen(false); setEditingTarea(null); } };

  // ── POST /rrhh/tareas ──────────────────────────────────────
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!descripcion.trim())              { setFormError('La Descripción es obligatoria.');          return; }
    if (!valorUnitario || Number(valorUnitario) <= 0) { setFormError('El Valor Unitario debe ser mayor a 0.'); return; }

    setSaving(true);
    try {
      const { data } = await api.post<{ success: boolean; data: Tarea }>('/rrhh/tareas', {
        descripcion:          descripcion.trim(),
        valor_unitario_trato: Number(valorUnitario),
        // codigo_labor omitido → el backend lo autogenera como LAB-NNN
      });
      setTareas(prev => [...prev, data.data]);
      setCreateOpen(false);
      showToast(`✓ ${data.data.codigo_labor} — ${data.data.descripcion} creada.`, 'success');
    } catch (err) {
      const msg = extractError(err, 'Error al crear la labor.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── PUT /rrhh/tareas/:id ───────────────────────────────────
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!editingTarea) return;
    if (!editValor || Number(editValor) <= 0) { setFormError('El Valor Unitario debe ser mayor a 0.'); return; }

    setSaving(true);
    try {
      const { data } = await api.put<{ success: boolean; data: Tarea }>(
        `/rrhh/tareas/${editingTarea.id_tarea}`,
        {
          descripcion:          editDesc.trim() || editingTarea.descripcion,
          valor_unitario_trato: Number(editValor),
        },
      );
      setTareas(prev => prev.map(t => t.id_tarea === editingTarea.id_tarea ? data.data : t));
      setEditOpen(false);
      setEditingTarea(null);
      showToast(`✓ ${data.data.codigo_labor} actualizada.`, 'success');
    } catch (err) {
      const msg = extractError(err, 'Error al actualizar la labor.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast ─────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success'
            ? <CheckCircle size={18} className="text-green-600 shrink-0" />
            : <AlertCircle size={18} className="text-red-600 shrink-0" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Catálogo de Tarifas y Labores</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {tareas.length > 0 ? `${tareas.length} labores en el catálogo` : 'Gestión de tratos y valores unitarios de manufactura'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchTareas} disabled={loading} title="Recargar"
            className="p-2 rounded-lg border border-gray-300 text-gray-500 hover:text-gray-800 hover:bg-gray-50 disabled:opacity-40 transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
          >
            <Plus size={16} /> Nueva Labor
          </button>
        </div>
      </div>

      {/* ── Table Card ────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <ClipboardList size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">
              Listado de Labores {!loading && `(${tareas.length})`}
            </h2>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
            <Loader2 size={32} className="animate-spin text-[#ea580c]" />
            <p className="text-sm font-medium">Cargando catálogo...</p>
          </div>
        )}

        {/* Error */}
        {!loading && loadErr && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-red-500">
            <AlertCircle size={32} />
            <p className="text-sm font-semibold">{loadErr}</p>
            <button onClick={fetchTareas} className="text-xs px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors">
              Reintentar
            </button>
          </div>
        )}

        {/* Table */}
        {!loading && !loadErr && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Código Labor</th>
                  <th className="px-6 py-3">Descripción</th>
                  <th className="px-6 py-3 text-center">Usos</th>
                  <th className="px-6 py-3 text-right">Valor Unitario</th>
                  <th className="px-6 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tareas.length > 0 ? (
                  tareas.map(t => (
                    <tr key={t.id_tarea} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4 font-mono text-xs font-bold text-[#ea580c]">
                        {t.codigo_labor}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-medium">
                        <div className="flex items-center gap-2">
                          <Wrench size={14} className="text-gray-400 shrink-0" />
                          {t.descripcion}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 text-xs font-bold text-gray-600">
                          {t._count?.productividades ?? 0}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        {formatCLP(t.valor_unitario_trato)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openEdit(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium text-gray-600 hover:text-[#ea580c] hover:bg-orange-50 transition-colors border border-gray-200 hover:border-orange-200"
                        >
                          <Pencil size={13} /> Editar
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center">
                      <ClipboardList size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500 text-sm mb-2">No hay labores registradas en el catálogo.</p>
                      <button onClick={openCreate} className="text-xs text-[#ea580c] hover:underline font-semibold">
                        Crear la primera labor
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ══ Modal: Nueva Labor ══════════════════════════════════ */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeCreate}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Plus size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Nueva Labor</h2>
                  <p className="text-xs text-gray-500">El código LAB-NNN se genera automáticamente</p>
                </div>
              </div>
              <button onClick={closeCreate} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form id="form-labor" onSubmit={handleCreateSubmit} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Descripción del Trato <span className="text-red-500">*</span>
                </label>
                <input type="text" placeholder="Ej. Ensamblaje de Componentes"
                  value={descripcion} onChange={e => setDescripcion(e.target.value)} disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Valor Unitario <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium select-none">$</span>
                  <input type="number" min={1} step={1} placeholder="0"
                    value={valorUnitario} onChange={e => setValorUnitario(e.target.value)} disabled={saving}
                    className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-semibold disabled:opacity-50" />
                </div>
                {valorUnitario && Number(valorUnitario) > 0 && (
                  <p className="text-xs text-gray-400 mt-1 text-right">{formatCLP(Number(valorUnitario))} CLP</p>
                )}
              </div>
              {formError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <AlertCircle size={15} className="shrink-0 text-red-500" />{formError}
                </div>
              )}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button type="button" onClick={closeCreate} disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-colors">
                Cancelar
              </button>
              <button type="submit" form="form-labor" disabled={saving}
                className="inline-flex items-center justify-center min-w-[130px] px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all">
                {saving ? <><Loader2 size={15} className="animate-spin mr-2" /> Guardando...</> : 'Guardar Labor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Modal: Editar Tarifa ════════════════════════════════ */}
      {editOpen && editingTarea && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeEdit}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Pencil size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Editar Labor</h2>
                  <p className="text-xs text-gray-500 font-mono">{editingTarea.codigo_labor}</p>
                </div>
              </div>
              <button onClick={closeEdit} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form id="form-editar" onSubmit={handleEditSubmit} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Descripción</label>
                <input type="text" value={editDesc} onChange={e => setEditDesc(e.target.value)} disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Nuevo Valor Unitario <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium select-none">$</span>
                  <input type="number" min={1} step={1} placeholder="0"
                    value={editValor} onChange={e => setEditValor(e.target.value)} disabled={saving}
                    className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-semibold disabled:opacity-50" />
                </div>
              </div>
              {formError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <AlertCircle size={15} className="shrink-0 text-red-500" />{formError}
                </div>
              )}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button type="button" onClick={closeEdit} disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-colors">
                Cancelar
              </button>
              <button type="submit" form="form-editar" disabled={saving}
                className="inline-flex items-center justify-center min-w-[120px] px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all">
                {saving ? <><Loader2 size={15} className="animate-spin mr-2" /> Guardando...</> : 'Actualizar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TasksPage;
