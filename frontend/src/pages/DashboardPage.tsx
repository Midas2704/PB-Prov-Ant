import { useEffect, useState } from 'react';
import { getSalesOrders, getPayments, getPettyCash, getClients } from '../api/services';

const DashboardPage = () => {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    nvCount: 0,
    totalRecaudado: 0,
    totalCajaChica: 0,
    totalClientes: 0,
    empresas: 0,
    deudaTotal: 0,
    morosos: 0,
    cxcPendientes: 0,
  });
  const [indicadores, setIndicadores] = useState<{ uf?: number, dolar?: number, euro?: number } | null>(null);
  const [operaciones, setOperaciones] = useState<any[]>([]);

  useEffect(() => {
    const fetchIndicadores = async () => {
      try {
        const res = await fetch('https://mindicador.cl/api');
        const data = await res.json();
        setIndicadores({
          uf: data.uf.valor,
          dolar: data.dolar.valor,
          euro: data.euro.valor
        });
      } catch (err) {
        console.error('Error fetching mindicador:', err);
      }
    };
    fetchIndicadores();

    const fetchData = async () => {
      try {
        setLoading(true);
        // Llamar a los endpoints en paralelo
        const [nvData, pyData, pcData, clientsData] = await Promise.all([
          getSalesOrders({ limit: 5 }),
          getPayments({ limit: 5 }),
          getPettyCash({ limit: 5 }),
          getClients({ limit: 1000 }), // Get all to calc metrics
        ]);

        // Calcular KPIs
        const nvTotal = nvData.meta?.total || nvData.data?.length || 0;
        const totalRecaudado = pyData.data?.reduce((sum: number, p: any) => sum + Number(p.monto_pago), 0) || 0;
        const totalCajaChica = pcData.data?.reduce((sum: number, g: any) => sum + Number(g.monto), 0) || 0;
        
        const clientsList = clientsData.data || [];
        const totalClientes = clientsList.length;
        const empresas = clientsList.filter((c: any) => c.tipo_cliente === 'Constructora' || c.tipo_cliente === 'Distribuidor' || c.tipo_cliente === 'Empresa').length;
        const deudaTotal = clientsList.reduce((sum: number, c: any) => sum + (c.deuda_total || 0), 0);
        const morosos = clientsList.filter((c: any) => (c.deuda_total || 0) > 0).length;
        // As we don't have separate CxC pending endpoint, we estimate by unpaid sales orders total. We can just use the nvTotal as proxy or from sales orders.
        const cxcPendientes = nvData.data?.filter((nv: any) => nv.estado_pago === 'PENDIENTE').length || 0;

        setMetrics({
          nvCount: nvTotal,
          totalRecaudado,
          totalCajaChica,
          totalClientes,
          empresas,
          deudaTotal,
          morosos,
          cxcPendientes
        });

        // Consolidar "Últimas operaciones" (Merge y Sort simplificado para el ejemplo)
        const mixed = [
          ...(nvData.data?.map((nv: any) => ({
            id: `NV-${nv.id_nota_venta}`,
            ref: `NV-${new Date(nv.fecha_emision).getFullYear()}-${String(nv.id_nota_venta).padStart(5, '0')}`,
            fecha: new Date(nv.fecha_emision).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
            tipo: 'Nota de Venta',
            cliente: nv.cliente?.razon_social || nv.rut_cliente,
            monto: nv.total_neto, // O total con IVA
            estado: nv.estado_pedido,
            color: 'text-gray-900',
            badge: nv.estado_pedido === 'COMPLETADA' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
          })) || []),
          ...(pyData.data?.map((py: any) => ({
            id: `PY-${py.id_pago_cliente}`,
            ref: `RC-${new Date(py.fecha_pago).getFullYear()}-${String(py.id_pago_cliente).padStart(5, '0')}`,
            fecha: new Date(py.fecha_pago).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
            tipo: 'Recibo de Caja',
            cliente: py.rut_cliente,
            monto: py.monto_pago,
            estado: py.estado_pago,
            color: 'text-gray-900',
            badge: 'bg-green-100 text-green-700'
          })) || []),
          ...(pcData.data?.map((pc: any) => ({
            id: `PC-${pc.id_gasto_caja}`,
            ref: `EG-${new Date(pc.fecha_gasto).getFullYear()}-${String(pc.id_gasto_caja).padStart(5, '0')}`,
            fecha: new Date(pc.fecha_gasto).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
            tipo: 'Egreso Caja',
            cliente: pc.descripcion,
            monto: -Math.abs(pc.monto), // Egreso negativo
            estado: pc.estado_validacion,
            color: 'text-red-600',
            badge: pc.estado_validacion === 'APROBADO' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          })) || [])
        ];

        // Ordenar por ID descendente de forma simple para que se vean mezclados y actualizados
        setOperaciones(mixed.slice(0, 5));

      } catch (error) {
        console.error('Error al cargar datos del dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Formateador de moneda CLP
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(value);
  };

  return (
    <>
      {/* Indicadores Económicos */}
      <div className="flex gap-6 mb-6">
        <div className="flex flex-col">
          <span className="text-xs font-bold text-gray-500">UF</span>
          <span className="text-sm font-bold text-gray-900">{indicadores?.uf ? `$${indicadores.uf.toLocaleString('es-CL')}` : '...'}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-gray-500">DÓLAR</span>
          <span className="text-sm font-bold text-gray-900">{indicadores?.dolar ? `$${indicadores.dolar.toLocaleString('es-CL')}` : '...'}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-gray-500">EURO</span>
          <span className="text-sm font-bold text-gray-900">{indicadores?.euro ? `$${indicadores.euro.toLocaleString('es-CL')}` : '...'}</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-5 mb-8">

        {/* Card 1: Total Clientes */}
        <div className={`border border-gray-200 rounded-lg bg-white p-5 flex flex-col shadow-sm ${loading ? 'animate-pulse' : ''}`}>
          <div className="flex justify-between items-start">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${loading ? 'bg-gray-200' : 'bg-blue-50'}`}>
              {!loading && (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              )}
            </div>
            {!loading && <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-600">Total</span>}
          </div>
          <div className="mt-3">
            {loading ? <div className="h-6 w-20 bg-gray-200 rounded mb-1"></div> : <p className="text-xl font-bold text-gray-900">{metrics.totalClientes}</p>}
            <p className="text-xs text-gray-500 mt-1">{metrics.empresas} empresas</p>
          </div>
        </div>

        {/* Card 2: Deuda Total Activa */}
        <div className={`border border-gray-200 rounded-lg bg-white p-5 flex flex-col shadow-sm border-l-4 border-l-red-500 ${loading ? 'animate-pulse' : ''}`}>
          <div className="flex justify-between items-start">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${loading ? 'bg-gray-200' : 'bg-red-50'}`}>
              {!loading && (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              )}
            </div>
          </div>
          <div className="mt-3">
            {loading ? <div className="h-6 w-24 bg-gray-200 rounded mb-1"></div> : <p className="text-xl font-bold text-red-600">{formatCurrency(metrics.deudaTotal)}</p>}
            <p className="text-xs text-gray-500 mt-1">Deuda Total Activa</p>
          </div>
        </div>

        {/* Card 3: Total Pagado */}
        <div className={`border border-gray-200 rounded-lg bg-white p-5 flex flex-col shadow-sm border-l-4 border-l-green-500 ${loading ? 'animate-pulse' : ''}`}>
          <div className="flex justify-between items-start">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${loading ? 'bg-gray-200' : 'bg-green-50'}`}>
              {!loading && (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              )}
            </div>
          </div>
          <div className="mt-3">
            {loading ? <div className="h-6 w-24 bg-gray-200 rounded mb-1"></div> : <p className="text-xl font-bold text-green-600">{formatCurrency(metrics.totalRecaudado)}</p>}
            <p className="text-xs text-gray-500 mt-1">Total Pagado</p>
          </div>
        </div>

        {/* Card 4: Clientes Morosos */}
        <div className={`border border-gray-200 rounded-lg bg-white p-5 flex flex-col shadow-sm ${loading ? 'animate-pulse' : ''}`}>
          <div className="flex justify-between items-start">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${loading ? 'bg-gray-200' : 'bg-orange-50'}`}>
              {!loading && (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              )}
            </div>
          </div>
          <div className="mt-3">
            {loading ? <div className="h-6 w-16 bg-gray-200 rounded mb-1"></div> : <p className="text-xl font-bold text-gray-900">{metrics.morosos}</p>}
            <p className="text-xs text-gray-500 mt-1">{metrics.totalClientes > 0 ? Math.round((metrics.morosos/metrics.totalClientes)*100) : 0}% de la cartera</p>
          </div>
        </div>

        {/* Card 5: Cuentas por Cobrar Pendientes */}
        <div className={`border border-gray-200 rounded-lg bg-white p-5 flex flex-col shadow-sm ${loading ? 'animate-pulse' : ''}`}>
          <div className="flex justify-between items-start">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${loading ? 'bg-gray-200' : 'bg-purple-50'}`}>
              {!loading && (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#a855f7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline>
                </svg>
              )}
            </div>
          </div>
          <div className="mt-3">
            {loading ? <div className="h-6 w-16 bg-gray-200 rounded mb-1"></div> : <p className="text-xl font-bold text-gray-900">{metrics.cxcPendientes}</p>}
            <p className="text-xs text-gray-500 mt-1">Documentos impagos</p>
          </div>
        </div>


      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-lg bg-white overflow-hidden shadow-sm">
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">Últimas Operaciones</h2>
          <button className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-md text-sm font-medium text-gray-600 bg-white hover:bg-gray-50 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><polyline points="14 2 14 8 20 8" /><path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" />
            </svg>
            Exportar
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-medium text-gray-500">
                <th className="p-4">Referencia</th>
                <th className="p-4">Fecha</th>
                <th className="p-4">Tipo</th>
                <th className="p-4">Cliente / Concepto</th>
                <th className="p-4 text-right">Monto</th>
                <th className="p-4">Estado</th>
                <th className="p-4"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Skeleton Rows
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-gray-100 last:border-0 animate-pulse bg-white">
                    <td className="p-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                    <td className="p-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                    <td className="p-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                    <td className="p-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                    <td className="p-4 flex justify-end"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                    <td className="p-4"><div className="h-5 bg-gray-200 rounded-full w-20"></div></td>
                    <td className="p-4"></td>
                  </tr>
                ))
              ) : operaciones.length > 0 ? (
                operaciones.map((op, idx) => (
                  <tr key={idx} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors bg-white">
                    <td className="p-4 font-mono text-xs font-medium text-gray-900">{op.ref}</td>
                    <td className="p-4 text-sm text-gray-600">{op.fecha}</td>
                    <td className="p-4 text-sm text-gray-600">{op.tipo}</td>
                    <td className="p-4 text-sm text-gray-600">{op.cliente}</td>
                    <td className={`p-4 text-sm font-semibold text-right ${op.color}`}>{formatCurrency(op.monto)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${op.badge}`}>
                        {op.estado === 'PENDIENTE' ? 'Pendiente' :
                          op.estado === 'COMPLETADA' || op.estado === 'INGRESADO' || op.estado === 'APROBADO' ? 'Completada' : op.estado}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-gray-500">No hay operaciones registradas aún.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center p-4 border-t border-gray-200 bg-white">
          <p className="text-sm text-gray-500">Mostrando {operaciones.length} operaciones recientes</p>
          <div className="flex items-center gap-1">
            <button className="w-7 h-7 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:opacity-50" disabled>◀</button>
            <button className="w-7 h-7 flex items-center justify-center rounded bg-[#ea580c] text-white text-sm font-medium">1</button>
            <button className="w-7 h-7 flex items-center justify-center rounded text-gray-600 hover:bg-gray-100 text-sm">2</button>
            <button className="w-7 h-7 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100">▶</button>
          </div>
        </div>
      </div>
    </>
  );
};

export default DashboardPage;
