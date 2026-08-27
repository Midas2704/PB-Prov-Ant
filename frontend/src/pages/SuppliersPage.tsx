// src/pages/SuppliersPage.tsx
import { useState } from 'react';
import {
  Truck, Package, Plus, X, Loader2, CheckCircle, UploadCloud, FileText, FileSpreadsheet, Building2
} from 'lucide-react';

// ─── Types & Mock Data ───────────────────────────────────────────────────────
interface Supplier {
  id: string;
  rut: string;
  razon_social: string;
  categoria: string;
  contacto: string;
}

interface PurchaseInvoice {
  id: string;
  numero_factura: string;
  proveedor_id: string;
  proveedor_nombre: string;
  fecha: string;
  monto_neto: number;
  iva: number;
  monto_total: number;
}

const initialSuppliers: Supplier[] = [
  { id: '1', rut: '76.123.456-7', razon_social: 'Acero del Sur S.A.', categoria: 'Materia Prima', contacto: 'ventas@acerosdelsur.cl' },
  { id: '2', rut: '77.987.654-3', razon_social: 'Pinturas Maestro', categoria: 'Insumos', contacto: '+56 9 1234 5678' },
  { id: '3', rut: '78.555.444-K', razon_social: 'Ferretería Industrial 360', categoria: 'Herramientas', contacto: 'contacto@ferre360.cl' },
];

const initialInvoices: PurchaseInvoice[] = [
  { id: '101', numero_factura: '14589', proveedor_id: '1', proveedor_nombre: 'Acero del Sur S.A.', fecha: '2026-05-18', monto_neto: 1000000, iva: 190000, monto_total: 1190000 },
  { id: '102', numero_factura: '9985', proveedor_id: '2', proveedor_nombre: 'Pinturas Maestro', fecha: '2026-05-19', monto_neto: 250000, iva: 47500, monto_total: 297500 },
];

const CATEGORIAS = ['Materia Prima', 'Herramientas', 'Insumos', 'Servicios', 'Equipamiento'];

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

// ═════════════════════════════════════════════════════════════════════════════
const SuppliersPage = () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'proveedores' | 'facturas'>('proveedores');
  
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);
  const [invoices, setInvoices] = useState<PurchaseInvoice[]>(initialInvoices);

  // ── Modals State ───────────────────────────────────────────────────────────
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Form Proveedor
  const [rutProv, setRutProv] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [categoria, setCategoria] = useState('');
  const [contacto, setContacto] = useState('');

  // Form Factura
  const [proveedorId, setProveedorId] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [montoNeto, setMontoNeto] = useState('');
  const [fechaFactura, setFechaFactura] = useState(todayISO());
  const [file, setFile] = useState<File | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // ── Handlers Proveedor ─────────────────────────────────────────────────────
  const openSupplierModal = () => {
    setRutProv(''); setRazonSocial(''); setCategoria(''); setContacto('');
    setFormError('');
    setSupplierModalOpen(true);
  };

  const closeSupplierModal = () => {
    if (!saving) setSupplierModalOpen(false);
  };

  const handleSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!rutProv.trim()) { setFormError('El RUT es obligatorio.'); return; }
    if (!razonSocial.trim()) { setFormError('La Razón Social es obligatoria.'); return; }
    if (!categoria) { setFormError('Debe seleccionar una Categoría.'); return; }

    setSaving(true);
    
    setTimeout(() => {
      const newSupplier: Supplier = {
        id: Math.random().toString(36).substring(7),
        rut: rutProv.trim(),
        razon_social: razonSocial.trim(),
        categoria,
        contacto: contacto.trim(),
      };
      
      setSuppliers(prev => [newSupplier, ...prev]);
      setSaving(false);
      setSupplierModalOpen(false);
      showToast('Proveedor registrado correctamente', 'success');
    }, 1000);
  };

  // ── Handlers Factura ───────────────────────────────────────────────────────
  const openInvoiceModal = () => {
    setProveedorId(''); setNumeroFactura(''); setMontoNeto(''); setFile(null); setFechaFactura(todayISO());
    setFormError('');
    setInvoiceModalOpen(true);
  };

  const closeInvoiceModal = () => {
    if (!saving) setInvoiceModalOpen(false);
  };

  const handleInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!proveedorId) { setFormError('Debe seleccionar un Proveedor.'); return; }
    if (!numeroFactura.trim()) { setFormError('El Número de Factura es obligatorio.'); return; }
    if (!montoNeto || Number(montoNeto) <= 0) { setFormError('El Monto Neto debe ser mayor a 0.'); return; }
    if (!file) { setFormError('Es obligatorio adjuntar el archivo (PDF/XML) de la factura.'); return; }

    setSaving(true);
    
    setTimeout(() => {
      const prov = suppliers.find(s => s.id === proveedorId);
      if (!prov) return;

      const neto = Number(montoNeto);
      const iva = neto * 0.19;
      const total = neto + iva;

      const newInvoice: PurchaseInvoice = {
        id: Math.random().toString(36).substring(7),
        numero_factura: numeroFactura.trim(),
        proveedor_id: prov.id,
        proveedor_nombre: prov.razon_social,
        fecha: fechaFactura,
        monto_neto: neto,
        iva: iva,
        monto_total: total,
      };
      
      setInvoices(prev => [newInvoice, ...prev]);
      setSaving(false);
      setInvoiceModalOpen(false);
      showToast('Factura de compra registrada correctamente', 'success');
    }, 1000);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 relative">

      {/* ── Toast Flotante ──────────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[100] px-4 py-3 rounded-lg shadow-lg border animate-in fade-in slide-in-from-top-4 flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle size={18} className="text-green-600" /> : <X size={18} className="text-red-600" />}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Proveedores y Compras</h1>
          <p className="text-sm text-gray-500 mt-0.5">Gestión de suministros y cuentas por pagar</p>
        </div>
        
        {/* Pestañas (Tabs) */}
        <div className="flex p-1 bg-gray-200 rounded-lg">
          <button
            onClick={() => setActiveTab('proveedores')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md transition-all ${
              activeTab === 'proveedores' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Truck size={16} /> Proveedores
          </button>
          <button
            onClick={() => setActiveTab('facturas')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md transition-all ${
              activeTab === 'facturas' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <FileSpreadsheet size={16} /> Facturas de Compra
          </button>
        </div>
      </div>

      {/* ── Tab: Proveedores ────────────────────────────────────────────── */}
      {activeTab === 'proveedores' && (
        <div className="animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-800">Directorio de Proveedores</h2>
            <button
              onClick={openSupplierModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea580c] text-white text-sm font-semibold shadow-sm hover:bg-orange-600 active:scale-95 transition-all"
            >
              <Plus size={16} />
              Nuevo Proveedor
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3">RUT Proveedor</th>
                    <th className="px-6 py-3">Razón Social</th>
                    <th className="px-6 py-3">Categoría</th>
                    <th className="px-6 py-3">Contacto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {suppliers.map(s => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">{s.rut}</td>
                      <td className="px-6 py-4 text-gray-800 font-medium flex items-center gap-2">
                        <Building2 size={16} className="text-gray-400" />
                        {s.razon_social}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700">
                          {s.categoria}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{s.contacto || '—'}</td>
                    </tr>
                  ))}
                  {suppliers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-16 text-center text-gray-500 text-sm">
                        No hay proveedores registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Facturas de Compra ─────────────────────────────────────── */}
      {activeTab === 'facturas' && (
        <div className="animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-800">Historial de Compras y Cuentas por Pagar</h2>
            <button
              onClick={openInvoiceModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 text-white text-sm font-semibold shadow-sm hover:bg-green-700 active:scale-95 transition-all"
            >
              <Plus size={16} />
              Registrar Compra
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3">N° Factura</th>
                    <th className="px-6 py-3">Proveedor</th>
                    <th className="px-6 py-3">Fecha</th>
                    <th className="px-6 py-3 text-right">Monto Neto</th>
                    <th className="px-6 py-3 text-right">IVA (19%)</th>
                    <th className="px-6 py-3 text-right">Monto Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invoices.map(inv => (
                    <tr key={inv.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-900">
                        <div className="flex items-center gap-1.5">
                          <FileText size={14} className="text-gray-400" />
                          #{inv.numero_factura}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-medium">{inv.proveedor_nombre}</td>
                      <td className="px-6 py-4 text-gray-600">{formatDate(inv.fecha)}</td>
                      <td className="px-6 py-4 text-right text-gray-600">{formatCLP(inv.monto_neto)}</td>
                      <td className="px-6 py-4 text-right text-gray-500">{formatCLP(inv.iva)}</td>
                      <td className="px-6 py-4 text-right font-bold text-green-700 bg-green-50/30">
                        {formatCLP(inv.monto_total)}
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-gray-500 text-sm">
                        No hay facturas de compra registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          Modal — Nuevo Proveedor
         ══════════════════════════════════════════════════════════════════ */}
      {supplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm" onClick={closeSupplierModal}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                  <Truck size={18} className="text-[#ea580c]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Nuevo Proveedor</h2>
                  <p className="text-xs text-gray-500">Agrega un socio comercial</p>
                </div>
              </div>
              <button onClick={closeSupplierModal} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100"><X size={18} /></button>
            </div>

            <form id="form-prov" onSubmit={handleSupplierSubmit} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">RUT <span className="text-red-500">*</span></label>
                <input type="text" placeholder="Ej. 76.123.456-7" value={rutProv} onChange={e => setRutProv(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Razón Social <span className="text-red-500">*</span></label>
                <input type="text" placeholder="Nombre de la empresa" value={razonSocial} onChange={e => setRazonSocial(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Categoría <span className="text-red-500">*</span></label>
                <select value={categoria} onChange={e => setCategoria(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50">
                  <option value="" disabled>Seleccione categoría...</option>
                  {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Contacto (Email o Teléfono)</label>
                <input type="text" placeholder="Datos de contacto" value={contacto} onChange={e => setContacto(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
              </div>
              {formError && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{formError}</div>}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button type="button" onClick={closeSupplierModal} disabled={saving} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium bg-white hover:bg-gray-50 disabled:opacity-50">Cancelar</button>
              <button type="submit" form="form-prov" disabled={saving} className="inline-flex items-center px-5 py-2 rounded-lg bg-[#ea580c] text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-60"><Loader2 size={15} className={`mr-2 ${saving ? 'animate-spin' : 'hidden'}`} /> Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          Modal — Nueva Factura
         ══════════════════════════════════════════════════════════════════ */}
      {invoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm" onClick={closeInvoiceModal}>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-green-50 flex items-center justify-center">
                  <FileSpreadsheet size={18} className="text-green-600" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Registrar Compra</h2>
                  <p className="text-xs text-gray-500">Ingresar factura de proveedor</p>
                </div>
              </div>
              <button onClick={closeInvoiceModal} className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100"><X size={18} /></button>
            </div>

            <form id="form-fac" onSubmit={handleInvoiceSubmit} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Proveedor <span className="text-red-500">*</span></label>
                <select value={proveedorId} onChange={e => setProveedorId(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50">
                  <option value="" disabled>Seleccione proveedor...</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.razon_social}</option>)}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">N° Factura <span className="text-red-500">*</span></label>
                  <input type="text" placeholder="Ej. 14589" value={numeroFactura} onChange={e => setNumeroFactura(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Fecha <span className="text-red-500">*</span></label>
                  <input type="date" value={fechaFactura} onChange={e => setFechaFactura(e.target.value)} disabled={saving} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Monto Neto <span className="text-red-500">*</span></label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                  <input type="number" min={1} placeholder="0" value={montoNeto} onChange={e => setMontoNeto(e.target.value)} disabled={saving} className="w-full h-10 pl-7 pr-3 border border-gray-300 rounded-lg text-sm text-gray-900 font-semibold focus:ring-2 focus:ring-[#ea580c]/30 focus:border-[#ea580c] transition disabled:opacity-50" />
                </div>
                {montoNeto && Number(montoNeto) > 0 && (
                  <div className="mt-2 text-xs text-gray-500 flex justify-between bg-gray-50 p-2 rounded">
                    <span>IVA (19%): {formatCLP(Number(montoNeto) * 0.19)}</span>
                    <span className="font-bold text-gray-900">Total: {formatCLP(Number(montoNeto) * 1.19)}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Factura PDF/XML <span className="text-red-500">*</span></label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center cursor-pointer hover:bg-gray-50 transition-colors">
                  <input type="file" className="hidden" id="file-upload" onChange={e => setFile(e.target.files?.[0] || null)} />
                  <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center">
                    <UploadCloud size={20} className="text-gray-400 mb-1" />
                    <span className="text-sm font-medium text-blue-600">Subir archivo</span>
                    {file && <span className="text-xs text-gray-500 mt-1">{file.name}</span>}
                  </label>
                </div>
              </div>

              {formError && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{formError}</div>}
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button type="button" onClick={closeInvoiceModal} disabled={saving} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium bg-white hover:bg-gray-50 disabled:opacity-50">Cancelar</button>
              <button type="submit" form="form-fac" disabled={saving || !file} className="inline-flex items-center px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60"><Loader2 size={15} className={`mr-2 ${saving ? 'animate-spin' : 'hidden'}`} /> Guardar Factura</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuppliersPage;
