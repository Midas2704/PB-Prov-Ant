// src/pages/ProductivityPage.tsx
// ============================================================
// Registro de Productividad — conectado a la API real
// Al montar: GET /rrhh/operarios  → selector de operarios activos
//            GET /rrhh/tareas     → selector de labores
//            GET /rrhh/productividad?fecha=hoy → historial del día
// Al enviar: POST /rrhh/productividad → registrar trato
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import {
  Hammer, CheckCircle, X, Loader2, Clock,
  ClipboardCheck, AlertCircle, RefreshCw,
} from 'lucide-react';
import api from '../api/axios';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────
interface Operario {
  id_operario:     string;
  nombre_completo: string;
  cargo:           string;
  activo:          boolean;
}

interface Tarea {
  id_tarea:             string;
  codigo_labor:         string;
  descripcion:          string;
  valor_unitario_trato: string;
}

interface RegistroProductividad {
  id_productividad: string;
  hora_captura:     string;
  fecha_labor:      string;
  cantidad_realizada: number;
  monto_trato:      string;   // calculado por el backend
  operario: {
    nombre_completo: string;
    cargo:           string;
  };
  tarea: {
    codigo_labor:         string;
    descripcion:          string;
    valor_unitario_trato: string;
  };
}

// ─── Helpers ──────────────────────────────────────────────────
const todayISO = () => new Date().toISOString().split('T')[0];

const formatCLP = (v?: string | number) => {
  const n = Number(v ?? 0);
  return isNaN(n)
    ? '—'
    : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);
};

const formatHora = (isoString: string) => {
  try {
    return new Date(isoString).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
};

const extractError = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    const d = err.response?.data;
    if (d?.code === 'OPERARIO_INACTIVE') return 'El operario está dado de baja y no puede registrar tratos.';
    if (d?.code === 'OPERARIO_NOT_FOUND') return 'El operario seleccionado no existe en la base de datos.';
    if (d?.code === 'TAREA_NOT_FOUND') return 'La labor seleccionada no existe en el catálogo.';
    return d?.message ?? err.message ?? fallback;
  }
  return fallback;
};

// ═════════════════════════════════════════════════════════════
const ProductivityPage = () => {
  // ── Datos ──────────────────────────────────────────────────
  const [operarios, setOperarios] = useState<Operario[]>([]);
  const [tareas,    setTareas]    = useState<Tarea[]>([]);
  const [records,   setRecords]   = useState<RegistroProductividad[]>([]);

  // ── Estados de carga ───────────────────────────────────────
  const [loadingSelectors, setLoadingSelectors] = useState(true);
  const [loadingTable,     setLoadingTable]     = useState(true);
  const [selectorErr,      setSelectorErr]      = useState<string | null>(null);
  const [tableErr,         setTableErr]         = useState<string | null>(null);

  // ── Form State ─────────────────────────────────────────────
  const [fecha,      setFecha]      = useState(todayISO());
  const [operarioId, setOperarioId] = useState('');
  const [tareaId,    setTareaId]    = useState('');
  const [cantidad,   setCantidad]   = useState('');
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState('');

  // ── Toast ──────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // ── Tarea seleccionada (para preview de monto) ─────────────
  const tareaSeleccionada = tareas.find(t => t.id_tarea === tareaId);
  const montoPreview = tareaSeleccionada && cantidad && Number(cantidad) > 0
    ? Number(tareaSeleccionada.valor_unitario_trato) * Number(cantidad)
    : null;

  // ── Fetch selectores (operarios activos + todas las tareas) ──
  const fetchSelectors = useCallback(async () => {
    setLoadingSelectors(true);
    setSelectorErr(null);
    try {
      const [resOps, resTareas] = await Promise.all([
        api.get<{ success: boolean; data: Operario[] }>('/rrhh/operarios', {
          params: { limit: '200', activo: 'true' },
        }),
        api.get<{ success: boolean; data: Tarea[] }>('/rrhh/tareas', {
          params: { limit: '200' },
        }),
      ]);
      // Solo mostrar operarios activos en el selector
      setOperarios(resOps.data.data.filter(o => o.activo));
      setTareas(resTareas.data.data);
    } catch (err) {
      setSelectorErr(extractError(err, 'No se pudieron cargar los datos de referencia.'));
    } finally {
      setLoadingSelectors(false);
    }
  }, []);

  // ── Fetch historial del día ─────────────────────────────────
  const fetchHistorial = useCallback(async (fechaFiltro?: string) => {
    setLoadingTable(true);
    setTableErr(null);
    try {
      const { data } = await api.get<{ success: boolean; data: RegistroProductividad[] }>(
        '/rrhh/productividad',
        { params: { fecha: fechaFiltro ?? todayISO(), limit: '100' } },
      );
      setRecords(data.data);
    } catch (err) {
      setTableErr(extractError(err, 'No se pudo cargar el historial del día.'));
    } finally {
      setLoadingTable(false);
    }
  }, []);

  // Carga inicial: selectores + historial en paralelo
  useEffect(() => {
    fetchSelectors();
    fetchHistorial();
  }, [fetchSelectors, fetchHistorial]);

  // Recargar historial cuando cambia la fecha
  useEffect(() => {
    if (fecha) fetchHistorial(fecha);
  }, [fecha, fetchHistorial]);

  // ── POST /rrhh/productividad ────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!fecha)                              { setFormError('La Fecha es obligatoria.');                    return; }
    if (!operarioId)                         { setFormError('Debe seleccionar un Operario.');               return; }
    if (!tareaId)                            { setFormError('Debe seleccionar una Labor Realizada.');       return; }
    if (!cantidad || Number(cantidad) <= 0)  { setFormError('La Cantidad debe ser un entero mayor a 0.');  return; }

    setSaving(true);
    try {
      const { data } = await api.post<{ success: boolean; data: RegistroProductividad }>(
        '/rrhh/productividad',
        {
          id_operario:       operarioId,
          id_tarea:          tareaId,
          cantidad_realizada: Number(cantidad),
          fecha_labor:       fecha,
        },
      );

      // Insertar al inicio del historial (UI inmediata)
      setRecords(prev => [data.data, ...prev]);

      // Reset solo los campos de selección, mantener fecha
      setOperarioId('');
      setTareaId('');
      setCantidad('');

      showToast(
        `✓ ${data.data.operario.nombre_completo} — ${data.data.tarea.codigo_labor} × ${data.data.cantidad_realizada} = ${formatCLP(data.data.monto_trato)}`,
        'success',
      );
    } catch (err) {
      const msg = extractError(err, 'Error al registrar el trato.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Total acumulado del historial visible ──────────────────
  const totalAcumulado = records.reduce((sum, r) => sum + Number(r.monto_trato ?? 0), 0);

  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast ─────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] max-w-sm px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-start gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success'
            ? <CheckCircle size={18} className="text-green-600 shrink-0 mt-0.5" />
            : <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />}
          <span className="text-sm font-semibold leading-snug">{toast.message}</span>
        </div>
      )}

      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Registro de Productividad</h1>
          <p className="text-sm text-gray-500 mt-0.5">Control diario de tratos y labores de taller</p>
        </div>
        <button
          onClick={() => { fetchSelectors(); fetchHistorial(fecha); }}
          disabled={loadingSelectors || loadingTable}
          title="Recargar todo"
          className="p-2 rounded-lg border border-gray-300 text-gray-500 hover:text-gray-800 hover:bg-gray-50 disabled:opacity-40 transition-colors"
        >
          <RefreshCw size={16} className={(loadingSelectors || loadingTable) ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* ── Error de selectores ──────────────────────────────── */}
      {selectorErr && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          <span>{selectorErr}</span>
          <button onClick={fetchSelectors} className="ml-auto text-xs px-3 py-1 rounded bg-red-100 hover:bg-red-200 transition-colors font-medium">
            Reintentar
          </button>
        </div>
      )}

      {/* ── Formulario de ingreso rápido ─────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-200 bg-gray-50">
          <Hammer size={18} className="text-[#ea580c]" />
          <h2 className="text-sm font-semibold text-gray-900">Ingreso Rápido de Trato</h2>
          {loadingSelectors && <Loader2 size={14} className="animate-spin text-gray-400 ml-auto" />}
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">

            {/* Fecha */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Fecha</label>
              <input type="date" value={fecha}
                onChange={e => setFecha(e.target.value)} disabled={saving}
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
            </div>

            {/* Operario */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Operario <span className="text-red-500">*</span>
              </label>
              <select value={operarioId} onChange={e => setOperarioId(e.target.value)}
                disabled={saving || loadingSelectors}
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50">
                <option value="" disabled>
                  {loadingSelectors ? 'Cargando...' : 'Seleccionar...'}
                </option>
                {operarios.map(op => (
                  <option key={op.id_operario} value={op.id_operario}>
                    {op.nombre_completo}
                  </option>
                ))}
              </select>
            </div>

            {/* Labor */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Labor Realizada <span className="text-red-500">*</span>
              </label>
              <select value={tareaId} onChange={e => setTareaId(e.target.value)}
                disabled={saving || loadingSelectors}
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50">
                <option value="" disabled>
                  {loadingSelectors ? 'Cargando...' : 'Seleccionar...'}
                </option>
                {tareas.map(t => (
                  <option key={t.id_tarea} value={t.id_tarea}>
                    {t.codigo_labor}: {t.descripcion}
                  </option>
                ))}
              </select>
            </div>

            {/* Cantidad */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Cantidad <span className="text-red-500">*</span>
              </label>
              <input type="number" min={1} step={1} placeholder="Ej. 5"
                value={cantidad} onChange={e => setCantidad(e.target.value)} disabled={saving}
                className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 text-center focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-semibold disabled:opacity-50" />
              {/* Preview del monto calculado */}
              {montoPreview !== null && (
                <p className="text-xs text-emerald-600 font-semibold mt-1 text-center">
                  ≈ {formatCLP(montoPreview)}
                </p>
              )}
            </div>

            {/* Botón */}
            <div>
              <button type="submit" disabled={saving || loadingSelectors}
                className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all">
                {saving
                  ? <><Loader2 size={16} className="animate-spin" /> Registrando...</>
                  : 'Registrar Trato'}
              </button>
            </div>
          </div>

          {/* Error del formulario */}
          {formError && (
            <div className="mt-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle size={15} className="shrink-0" />{formError}
            </div>
          )}
        </form>
      </div>

      {/* ── Historial del día ─────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <ClipboardCheck size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">
              Historial del Día {!loadingTable && `(${records.length} registros)`}
            </h2>
          </div>
          {!loadingTable && records.length > 0 && (
            <div className="text-sm font-bold text-emerald-700">
              Total: {formatCLP(totalAcumulado)}
            </div>
          )}
        </div>

        {/* Loading tabla */}
        {loadingTable && (
          <div className="flex items-center justify-center py-12 gap-3 text-gray-400">
            <Loader2 size={24} className="animate-spin text-[#ea580c]" />
            <span className="text-sm">Cargando historial...</span>
          </div>
        )}

        {/* Error tabla */}
        {!loadingTable && tableErr && (
          <div className="flex flex-col items-center justify-center py-12 gap-3 text-red-500">
            <AlertCircle size={28} />
            <p className="text-sm font-semibold">{tableErr}</p>
            <button onClick={() => fetchHistorial(fecha)}
              className="text-xs px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors">
              Reintentar
            </button>
          </div>
        )}

        {/* Tabla */}
        {!loadingTable && !tableErr && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Hora</th>
                  <th className="px-6 py-3">Operario</th>
                  <th className="px-6 py-3">Labor</th>
                  <th className="px-6 py-3 text-center">Cantidad</th>
                  <th className="px-6 py-3 text-right">Monto Trato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.length > 0 ? (
                  records.map((r, i) => (
                    <tr key={r.id_productividad}
                      className={`hover:bg-gray-50 transition-colors ${i === 0 ? 'animate-in fade-in slide-in-from-top-1' : ''}`}>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-500">
                        <div className="flex items-center gap-1.5">
                          <Clock size={12} className="text-gray-400" />
                          {formatHora(r.hora_captura)}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-gray-800 font-medium text-sm">{r.operario.nombre_completo}</p>
                        <p className="text-gray-400 text-xs">{r.operario.cargo}</p>
                      </td>
                      <td className="px-6 py-4 text-gray-600 text-xs">
                        <span className="inline-flex px-2 py-1 rounded bg-orange-50 font-mono text-[10px] text-[#ea580c] font-bold mr-2">
                          {r.tarea.codigo_labor}
                        </span>
                        {r.tarea.descripcion}
                      </td>
                      <td className="px-6 py-4 text-center font-bold text-gray-900 text-base">
                        {r.cantidad_realizada}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-emerald-700">
                        {formatCLP(r.monto_trato)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center">
                      <Hammer size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500 text-sm">Aún no hay registros para este día.</p>
                      <p className="text-gray-400 text-xs mt-1">
                        Usa el formulario de arriba para ingresar el primer trato.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductivityPage;
