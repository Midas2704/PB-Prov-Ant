// src/pages/PayrollPage.tsx
// ============================================================
// Remuneraciones y Nómina — conectado a la API real
//
// Flujo:
// 1. Al cambiar mes/año -> GET /rrhh/remuneraciones
//    Si hay registros, la nómina está CERRADA.
// 2. Si no hay registros -> POST /rrhh/remuneraciones/simular
//    Muestra el preview, estado ABIERTA.
// 3. Aprobar -> POST /rrhh/remuneraciones/aprobar
//    Cierra la nómina de forma irreversible.
// ============================================================

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet, Search, Loader2, CheckCircle, X, Eye, Calculator, Calendar, AlertCircle, AlertTriangle
} from 'lucide-react';
import api from '../api/axios';
import axios from 'axios';

// ─── Types ───────────────────────────────────────────────────────────────────
interface DetalleTrato {
  codigo_labor: string;
  descripcion: string;
  valor_unitario: number;
  total_cantidad: number;
  subtotal: number;
}

interface LineaNomina {
  id_operario: string;
  rut_operario: string;
  nombre_completo?: string; // Viene en simulación
  operario?: {              // Viene en GET (BD)
    nombre_completo: string;
    cargo: string;
  };
  cargo?: string;           // Viene en simulación
  total_sueldo_base: string | number;
  total_bonos_tratos: string | number;
  sueldo_liquido_final: string | number;
  detalle_tratos?: DetalleTrato[]; // Viene en simulación
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (v?: string | number) => {
  const n = Number(v ?? 0);
  return isNaN(n)
    ? '—'
    : new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);
};

const extractError = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    const d = err.response?.data;
    if (d?.code === 'NOMINA_YA_CERRADA') return 'La nómina de este período ya fue aprobada y cerrada.';
    if (d?.code === 'NO_OPERARIOS_ACTIVOS') return 'No hay operarios activos para este período.';
    return d?.message ?? err.message ?? fallback;
  }
  return fallback;
};

// ═════════════════════════════════════════════════════════════════════════════
const PayrollPage = () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const now = new Date();
  // El backend usa mes 1-12, js usa 0-11
  const [mes, setMes] = useState(now.getMonth() + 1); 
  const [anio, setAnio] = useState(now.getFullYear());
  
  const [records, setRecords] = useState<LineaNomina[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [approving, setApproving] = useState(false);
  
  const [nominaCerrada, setNominaCerrada] = useState(false);
  const [nominaSimulada, setNominaSimulada] = useState(false);
  
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modals
  const [selectedWorker, setSelectedWorker] = useState<LineaNomina | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // ── Fetch Inicial (Ver si está cerrada) ────────────────────────────────────
  const fetchNominaGuardada = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setNominaSimulada(false);
    try {
      const { data } = await api.get<{ success: boolean; data: LineaNomina[] }>(
        '/rrhh/remuneraciones',
        { params: { mes, anio, limit: '200' } }
      );
      
      if (data.data.length > 0) {
        setRecords(data.data);
        setNominaCerrada(true);
      } else {
        setRecords([]);
        setNominaCerrada(false);
      }
    } catch (err) {
      setLoadError(extractError(err, 'No se pudo consultar el estado de la nómina.'));
      setRecords([]);
      setNominaCerrada(false);
    } finally {
      setLoading(false);
    }
  }, [mes, anio]);

  // Al cambiar mes/año, ver si ya hay datos en BD
  useEffect(() => {
    fetchNominaGuardada();
  }, [fetchNominaGuardada]);

  // ── Simular Nómina ─────────────────────────────────────────────────────────
  const handleSimular = async () => {
    setSimulating(true);
    setLoadError(null);
    try {
      const { data } = await api.post('/rrhh/remuneraciones/simular', { mes, anio });
      setRecords(data.data.lineas);
      setNominaCerrada(false);
      setNominaSimulada(true);
      showToast(`Simulación generada para ${MESES[mes - 1]} ${anio}`, 'success');
    } catch (err) {
      const msg = extractError(err, 'Error al simular la nómina.');
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setSimulating(false);
    }
  };

  // ── Aprobar Nómina ─────────────────────────────────────────────────────────
  const handleAprobarConfimar = async () => {
    setApproving(true);
    setConfirmModalOpen(false);
    try {
      const { data } = await api.post('/rrhh/remuneraciones/aprobar', { mes, anio });
      
      // La respuesta de aprobar devuelve las líneas y el estado
      setRecords(data.data.lineas);
      setNominaCerrada(true);
      setNominaSimulada(false);
      showToast(`✓ Nómina de ${MESES[mes - 1]} ${anio} aprobada y cerrada`, 'success');
    } catch (err) {
      const msg = extractError(err, 'Error al aprobar la nómina.');
      showToast(msg, 'error');
    } finally {
      setApproving(false);
    }
  };

  // ── Cálculos Dinámicos de Tabla ────────────────────────────────────────────
  const filteredRecords = useMemo(() => {
    if (!searchTerm.trim()) return records;
    const lower = searchTerm.toLowerCase();
    return records.filter(r => {
      const nombre = r.nombre_completo || r.operario?.nombre_completo || '';
      return nombre.toLowerCase().includes(lower);
    });
  }, [records, searchTerm]);

  const totalNominaMensual = useMemo(() => {
    return records.reduce((acc, r) => acc + Number(r.sueldo_liquido_final), 0);
  }, [records]);

  // ── Handlers de Modales ────────────────────────────────────────────────────
  const openDetailModal = (worker: LineaNomina) => {
    setSelectedWorker(worker);
    setDetailModalOpen(true);
  };

  const closeDetailModal = () => {
    setDetailModalOpen(false);
    setSelectedWorker(null);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast ─────────────────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle size={18} className="text-green-600" /> : <AlertCircle size={18} className="text-red-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Remuneraciones y Nómina</h1>
            <p className="text-sm text-gray-500 mt-0.5">Motor de cálculo de sueldos y bonos por trato</p>
          </div>
          
          {nominaCerrada && (
            <span className="animate-in zoom-in ml-4 px-4 py-1.5 bg-green-100 text-green-800 border border-green-300 rounded-full text-sm font-bold tracking-widest uppercase shadow-sm flex items-center gap-2">
              <CheckCircle size={16} /> NÓMINA CERRADA
            </span>
          )}
          {nominaSimulada && !nominaCerrada && (
            <span className="animate-in zoom-in ml-4 px-4 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-sm font-bold tracking-widest uppercase shadow-sm flex items-center gap-2">
              <Calculator size={16} /> SIMULACIÓN ACTIVA
            </span>
          )}
        </div>
        
        {/* Botón Principal */}
        {!nominaCerrada && records.length === 0 && !nominaSimulada && (
           <button
            onClick={handleSimular}
            disabled={simulating || loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gray-800 text-white text-sm font-semibold shadow-sm hover:bg-gray-700 active:scale-95 transition-all disabled:opacity-50"
          >
            {simulating ? <><Loader2 size={18} className="animate-spin" /> Calculando...</> : <><Calculator size={18} /> Simular Nómina</>}
          </button>
        )}
        
        {(!nominaCerrada && nominaSimulada) && (
          <button
            onClick={() => setConfirmModalOpen(true)}
            disabled={approving || simulating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all disabled:opacity-50"
          >
            {approving ? <><Loader2 size={18} className="animate-spin" /> Cerrando...</> : <><Wallet size={18} /> Aprobar Nómina Mensual</>}
          </button>
        )}
      </div>

      {/* ── Selectores y KPIs ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm col-span-1 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-3 text-gray-800">
            <Calendar size={18} className="text-[#ea580c]" />
            <h3 className="text-sm font-semibold">Periodo de Cálculo</h3>
          </div>
          <div className="flex gap-3">
            <select
              value={mes}
              onChange={e => setMes(Number(e.target.value))}
              disabled={loading || simulating || approving}
              className="flex-1 h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 disabled:opacity-50"
            >
              {MESES.map((m, i) => (
                <option key={i + 1} value={i + 1}>{m}</option> // Mes es 1-12
              ))}
            </select>
            <select
              value={anio}
              onChange={e => setAnio(Number(e.target.value))}
              disabled={loading || simulating || approving}
              className="w-28 h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#ea580c]/30 disabled:opacity-50"
            >
              {[2024, 2025, 2026].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-gradient-to-br from-gray-900 to-[#1a1f2c] border border-gray-800 rounded-lg p-5 shadow-sm col-span-1 md:col-span-2 relative overflow-hidden">
          <div className="absolute -right-4 -top-4 opacity-10">
            <Calculator size={120} className="text-white" />
          </div>
          <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-1">
            Costo Total de Nómina {nominaCerrada ? '(Real)' : '(Proyectado)'}
          </p>
          <p className="text-4xl font-black text-white">
            {formatCLP(totalNominaMensual)}
          </p>
          <div className="mt-3 text-xs text-green-400 flex items-center gap-1.5 font-medium">
            <CheckCircle size={14} /> 
            Incluye {records.length} operarios procesados.
          </div>
        </div>
      </div>

      {/* ── Mensajes de Error ───────────────────────────────────────────── */}
      {loadError && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* ── Tabla Maestra de Remuneraciones ─────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden relative min-h-[200px]">
        
        {(loading || simulating || approving) && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] z-10 flex flex-col items-center justify-center">
            <Loader2 size={32} className="animate-spin text-[#ea580c] mb-2" />
            <span className="text-sm font-medium text-gray-600">
              {simulating ? 'Calculando bonos y liquidaciones...' : approving ? 'Cerrando nómina...' : 'Consultando registros...'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-[#ea580c]" />
            <h2 className="text-sm font-semibold text-gray-900">Desglose de Liquidaciones ({MESES[mes - 1]} {anio})</h2>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input 
              type="text" 
              placeholder="Buscar operario..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="h-9 w-64 pl-9 pr-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-1 focus:ring-[#ea580c] focus:border-[#ea580c] transition-shadow disabled:opacity-50"
              disabled={records.length === 0}
            />
          </div>
        </div>

        {records.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Operario</th>
                  <th className="px-6 py-3 text-right">Sueldo Base</th>
                  <th className="px-6 py-3 text-right">Total Bonos (Tratos)</th>
                  <th className="px-6 py-3 text-right bg-orange-50/50">Sueldo Líquido Final</th>
                  <th className="px-6 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRecords.map((r) => (
                  <tr key={r.id_operario} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="text-gray-900 font-medium">{r.nombre_completo || r.operario?.nombre_completo}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{r.cargo || r.operario?.cargo}</div>
                    </td>
                    <td className="px-6 py-4 text-right text-gray-600">
                      {formatCLP(r.total_sueldo_base)}
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-green-700">
                      +{formatCLP(r.total_bonos_tratos)}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-[#ea580c] bg-orange-50/30 text-base">
                      {formatCLP(r.sueldo_liquido_final)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => openDetailModal(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium text-blue-700 hover:bg-blue-50 transition-colors border border-gray-200 hover:border-blue-200 bg-white disabled:opacity-50"
                        title={nominaCerrada ? "El detalle está en la BD y no se muestra aquí en nóminas cerradas por ahora" : "Ver detalle de bonos"}
                        disabled={nominaCerrada} // Desactivamos el detalle de tratos en GET normal porque no viene (se puede agregar luego)
                      >
                        <Eye size={14} />
                        {nominaCerrada ? 'N/A' : 'Ver detalle'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                <tr>
                  <td className="px-6 py-4 font-bold text-gray-900 text-right uppercase text-xs" colSpan={3}>
                    Totales de Nómina:
                  </td>
                  <td className="px-6 py-4 text-right font-black text-gray-900 text-lg">
                    {formatCLP(totalNominaMensual)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          !loading && !simulating && (
            <div className="py-20 text-center">
              <Calculator size={40} className="mx-auto text-gray-300 mb-3" />
              <h3 className="text-gray-900 font-semibold mb-1">Sin datos para {MESES[mes - 1]} {anio}</h3>
              <p className="text-gray-500 text-sm max-w-sm mx-auto">
                No se han calculado remuneraciones para este periodo. Haz clic en "Simular Nómina" para calcular.
              </p>
            </div>
          )
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          Modal — Detalle de Tratos y Bonos (Solo en Simulación)
         ══════════════════════════════════════════════════════════════════ */}
      {detailModalOpen && selectedWorker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={closeDetailModal}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0 bg-gray-50 rounded-t-2xl">
              <div>
                <h2 className="text-base font-bold text-gray-900">Detalle de Bonos de Productividad</h2>
                <p className="text-sm text-gray-600 mt-0.5">{selectedWorker.nombre_completo} ({selectedWorker.cargo})</p>
              </div>
              <button
                onClick={closeDetailModal}
                className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-5 overflow-y-auto">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-100">
                <span className="text-sm font-semibold text-gray-500 uppercase">Sueldo Base Mensual</span>
                <span className="text-sm font-medium text-gray-900">{formatCLP(selectedWorker.total_sueldo_base)}</span>
              </div>

              <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-3">
                Tratos Realizados ({selectedWorker.detalle_tratos?.length || 0})
              </h3>
              
              {selectedWorker.detalle_tratos && selectedWorker.detalle_tratos.length > 0 ? (
                <ul className="space-y-3">
                  {selectedWorker.detalle_tratos.map((bono, i) => (
                    <li key={i} className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg flex justify-between items-center">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-800">{bono.codigo_labor} - {bono.descripcion}</span>
                        <span className="text-xs text-gray-500 mt-0.5">
                          {bono.total_cantidad} unidades x {formatCLP(bono.valor_unitario)}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-green-700">
                        +{formatCLP(bono.subtotal)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-4 bg-gray-50 rounded-lg text-center text-sm text-gray-500 italic">
                  Este operario no registra bonos de productividad este mes.
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-gray-200 flex justify-between items-center bg-orange-50 -mx-6 -mb-5 px-6 py-4 rounded-b-2xl">
                <span className="text-sm font-bold text-gray-900 uppercase">Líquido Final a Pagar</span>
                <span className="text-xl font-black text-[#ea580c]">
                  {formatCLP(selectedWorker.sueldo_liquido_final)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          Modal — Confirmar Aprobación
         ══════════════════════════════════════════════════════════════════ */}
      {confirmModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={() => setConfirmModalOpen(false)}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-amber-600 mb-4">
              <AlertTriangle size={28} />
              <h2 className="text-lg font-bold text-gray-900">¿Cerrar Nómina Definitivamente?</h2>
            </div>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Estás a punto de aprobar y cerrar la nómina de <strong>{MESES[mes - 1]} {anio}</strong>.
              <br /><br />
              Esta acción guardará los cálculos en la base de datos y marcará el periodo como CERRADO. No se podrán modificar los tratos de este periodo posteriormente.
            </p>
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={handleAprobarConfimar}
                className="px-4 py-2 bg-[#ea580c] hover:bg-orange-600 text-white text-sm font-bold rounded-lg transition-colors flex items-center gap-2 shadow-sm"
              >
                Sí, Cerrar Nómina
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default PayrollPage;
