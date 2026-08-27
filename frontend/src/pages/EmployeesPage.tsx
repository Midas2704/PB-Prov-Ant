// src/pages/EmployeesPage.tsx
// ============================================================
// Directorio de Personal — 100% conectado al backend real
// GET  /api/v1/rrhh/operarios        → carga inicial
// POST /api/v1/rrhh/operarios        → registro de nuevo operario
// PATCH /api/v1/rrhh/operarios/:id/toggle → baja lógica
// ============================================================

import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Users, Plus, X, Search, Loader2, CheckCircle,
  Briefcase, RefreshCw, AlertCircle, UserX, UserCheck,
} from 'lucide-react';
import api from '../api/axios';
import axios from 'axios';

// ─── Types ────────────────────────────────────────────────────
interface Operario {
  id_operario:         string;   // BigInt viene como string del backend
  rut_operario:        string;
  nombre_completo:     string;
  cargo:               string;
  sueldo_base_mensual: string;   // Decimal viene como "850000.00"
  activo:              boolean;
  fecha_ingreso:       string;
}

interface ApiMeta {
  page:       number;
  limit:      number;
  total:      number;
  totalPages: number;
}

// ─── Constantes ───────────────────────────────────────────────
const ROLES = ['Soldador', 'Pintor', 'Instalador', 'Ayudante', 'Jefe de Taller', 'Operario'];

// ─── Helpers ─────────────────────────────────────────────────
const formatCLP = (v?: string | number) => {
  const n = Number(v ?? 0);
  return isNaN(n)
    ? '—'
    : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);
};

const extractErrorMessage = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;
    // Errores de RUT duplicado con código específico
    if (data?.code === 'RUT_DUPLICADO') return 'Este RUT ya está registrado en el sistema.';
    if (data?.code === 'MISSING_FIELDS') return `Faltan campos: ${(data.fields ?? []).join(', ')}`;
    return data?.message ?? err.message ?? fallback;
  }
  return fallback;
};

// ═════════════════════════════════════════════════════════════
const EmployeesPage = () => {
  // ── Datos principales ──────────────────────────────────────
  const [operarios, setOperarios]   = useState<Operario[]>([]);
  const [meta, setMeta]             = useState<ApiMeta | null>(null);
  const [loading, setLoading]       = useState(true);
  const [loadError, setLoadError]   = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // ── Modal ──────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving]       = useState(false);

  // Form fields
  const [rut,    setRut]    = useState('');
  const [nombre, setNombre] = useState('');
  const [cargo,  setCargo]  = useState('');
  const [sueldo, setSueldo] = useState('');
  const [formError, setFormError] = useState('');

  // ── Toast ──────────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // ── Fetch operarios desde el backend real ──────────────────
  const fetchOperarios = useCallback(async (search?: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const params: Record<string, string> = { limit: '100' };
      if (search?.trim()) params.search = search.trim();

      const { data } = await api.get<{ success: boolean; data: Operario[]; meta: ApiMeta }>(
        '/rrhh/operarios',
        { params },
      );
      setOperarios(data.data);
      setMeta(data.meta);
    } catch (err) {
      const msg = extractErrorMessage(err, 'No se pudo conectar con el servidor.');
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // Carga inicial al montar el componente
  useEffect(() => {
    fetchOperarios();
  }, [fetchOperarios]);

  // ── Búsqueda local (client-side) ───────────────────────────
  // El backend ya soporta ?search= pero filtramos localmente
  // para una UX instantánea sin debounce adicional.
  const filteredOperarios = useMemo(() => {
    if (!searchTerm.trim()) return operarios;
    const lower = searchTerm.toLowerCase();
    return operarios.filter(
      (o) =>
        o.nombre_completo.toLowerCase().includes(lower) ||
        o.rut_operario.toLowerCase().includes(lower)    ||
        o.cargo.toLowerCase().includes(lower),
    );
  }, [operarios, searchTerm]);

  // ── KPIs calculados ────────────────────────────────────────
  const kpis = useMemo(() => {
    const activos       = filteredOperarios.filter((o) => o.activo);
    const nominaTotal   = activos.reduce((sum, o) => sum + Number(o.sueldo_base_mensual), 0);
    return { total: operarios.length, enBusqueda: filteredOperarios.length, nominaTotal };
  }, [operarios, filteredOperarios]);

  // ── Modal handlers ─────────────────────────────────────────
  const openModal = () => {
    setRut(''); setNombre(''); setCargo(''); setSueldo('');
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!saving) setModalOpen(false);
  };

  // ── Submit → POST /rrhh/operarios ─────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    // Validación en frontend
    if (!rut.trim())              { setFormError('El RUT es obligatorio.');                    return; }
    if (!nombre.trim())           { setFormError('El Nombre Completo es obligatorio.');        return; }
    if (!cargo)                   { setFormError('Debe seleccionar un Cargo.');                return; }
    if (!sueldo || Number(sueldo) <= 0) { setFormError('El Sueldo Base debe ser mayor a 0.'); return; }

    setSaving(true);
    try {
      const { data } = await api.post<{ success: boolean; data: Operario }>(
        '/rrhh/operarios',
        {
          rut_operario:        rut.trim().toUpperCase(),
          nombre_completo:     nombre.trim(),
          cargo,
          sueldo_base_mensual: Number(sueldo),
        },
      );

      // Agregar el nuevo operario al inicio del estado local (UI optimista post-confirmación)
      setOperarios((prev) => [data.data, ...prev]);
      setModalOpen(false);
      showToast(`✓ ${data.data.nombre_completo} registrado correctamente.`, 'success');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Error al registrar el operario.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle activo → PATCH /rrhh/operarios/:id/toggle ──────
  const handleToggle = async (operario: Operario) => {
    try {
      const { data } = await api.patch<{ success: boolean; data: { activo: boolean } }>(
        `/rrhh/operarios/${operario.id_operario}/toggle`,
      );
      setOperarios((prev) =>
        prev.map((o) =>
          o.id_operario === operario.id_operario ? { ...o, activo: data.data.activo } : o,
        ),
      );
      const accion = data.data.activo ? 'activado' : 'dado de baja';
      showToast(`${operario.nombre_completo} fue ${accion}.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'No se pudo cambiar el estado.'), 'error');
    }
  };

  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast Flotante ────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-800'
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
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Directorio de Personal</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {meta ? `${meta.total} operarios en la base de datos` : 'Gestión de operarios y nómina base'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchOperarios(searchTerm)}
            disabled={loading}
            title="Recargar desde la base de datos"
            className="p-2 rounded-lg border border-gray-300 text-gray-500 hover:text-gray-800 hover:bg-gray-50 disabled:opacity-40 transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={openModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
          >
            <Plus size={16} />
            Nuevo Operario
          </button>
        </div>
      </div>

      {/* ── KPI Strip ─────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total en Nómina',     value: String(kpis.total) },
          { label: 'En esta búsqueda',    value: String(kpis.enBusqueda) },
          { label: 'Nómina Mensual Base', value: formatCLP(kpis.nominaTotal) },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-lg px-5 py-4 shadow-sm">
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className="text-xl font-bold text-gray-900">{c.value}</p>
          </div>
        ))}
      </div>

      {/* ── Table Card ────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">Listado de Operarios</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Buscar por Nombre, RUT o Cargo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 w-72 pl-9 pr-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-1 focus:ring-[#ea580c] focus:border-[#ea580c] transition-shadow"
            />
          </div>
        </div>

        {/* ── Estado: Cargando ─── */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
            <Loader2 size={32} className="animate-spin text-[#ea580c]" />
            <p className="text-sm font-medium">Cargando directorio desde Neon...</p>
          </div>
        )}

        {/* ── Estado: Error de conexión ─── */}
        {!loading && loadError && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-red-500">
            <AlertCircle size={32} />
            <p className="text-sm font-semibold">{loadError}</p>
            <button
              onClick={() => fetchOperarios()}
              className="text-xs px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* ── Estado: Tabla con datos ─── */}
        {!loading && !loadError && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">RUT</th>
                  <th className="px-6 py-3">Nombre Completo</th>
                  <th className="px-6 py-3">Cargo</th>
                  <th className="px-6 py-3 text-right">Sueldo Base Mensual</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredOperarios.length > 0 ? (
                  filteredOperarios.map((o) => (
                    <tr
                      key={o.id_operario}
                      className={`hover:bg-gray-50 transition-colors ${!o.activo ? 'opacity-50' : ''}`}
                    >
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">
                        {o.rut_operario}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-medium">
                        {o.nombre_completo}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700">
                          <Briefcase size={12} />
                          {o.cargo}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        {formatCLP(o.sueldo_base_mensual)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          o.activo
                            ? 'bg-green-50 text-green-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${o.activo ? 'bg-green-500' : 'bg-gray-400'}`} />
                          {o.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={() => handleToggle(o)}
                          title={o.activo ? 'Dar de baja' : 'Reactivar'}
                          className={`p-1.5 rounded-md transition-colors ${
                            o.activo
                              ? 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                              : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                          }`}
                        >
                          {o.activo ? <UserX size={16} /> : <UserCheck size={16} />}
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <Users size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500 text-sm font-medium">
                        {searchTerm
                          ? 'No se encontraron operarios con esa búsqueda.'
                          : 'No hay operarios registrados aún.'}
                      </p>
                      {!searchTerm && (
                        <button
                          onClick={openModal}
                          className="mt-3 text-xs text-[#ea580c] hover:underline font-semibold"
                        >
                          Registrar el primer operario
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════
          Modal — Nuevo Operario
         ════════════════════════════════════════════════════════ */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeModal}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Users size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Registrar Operario</h2>
                  <p className="text-xs text-gray-500">Los datos se guardarán en Neon (pb_finanzas_rrhh)</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body — Formulario */}
            <form id="form-empleado" onSubmit={handleSubmit} className="px-6 py-5 space-y-4 overflow-y-auto">

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  RUT <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ej. 12345678-9"
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 font-mono focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Nombre Completo <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nombres y Apellidos"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Cargo <span className="text-red-500">*</span>
                </label>
                <select
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  disabled={saving}
                  className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50"
                >
                  <option value="" disabled>Seleccione un cargo...</option>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Sueldo Base Mensual <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium select-none">$</span>
                  <input
                    type="number"
                    min={1}
                    step={1000}
                    placeholder="0"
                    value={sueldo}
                    onChange={(e) => setSueldo(e.target.value)}
                    disabled={saving}
                    className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition font-semibold disabled:opacity-50"
                  />
                </div>
                {sueldo && Number(sueldo) > 0 && (
                  <p className="text-xs text-gray-400 mt-1 text-right">
                    {formatCLP(Number(sueldo))} CLP
                  </p>
                )}
              </div>

              {/* Error inline del formulario */}
              {formError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <AlertCircle size={16} className="text-red-500 shrink-0" />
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
                form="form-empleado"
                disabled={saving}
                className="inline-flex items-center justify-center min-w-[140px] px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 disabled:opacity-60 active:scale-95 transition-all"
              >
                {saving ? (
                  <><Loader2 size={15} className="animate-spin mr-2" /> Guardando en BD...</>
                ) : (
                  'Guardar Operario'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeesPage;
