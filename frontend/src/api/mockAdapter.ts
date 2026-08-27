import MockAdapter from 'axios-mock-adapter';
import type { AxiosInstance } from 'axios';
import {
  mockClients,
  mockSalesOrders,
  mockQuotations,
  mockPayments,
  mockPettyCash,
  mockMaterials,
  mockOperarios,
  mockTareas,
  mockProductividad,
  mockRemuneraciones,
} from './mockData';

export const setupMockAdapter = (api: AxiosInstance) => {
  // Configurar un pequeño retraso para simular red real (500ms)
  const mock = new MockAdapter(api, { delayResponse: 500 });

  console.warn('⚠️ MODO DEMO ACTIVADO: Usando datos simulados (Mock Adapter). No se conectará al backend real.');

  // ==========================================
  // Mock: Clients
  // ==========================================
  mock.onGet(/\/finance\/clients\/.+\/history/).reply((config) => {
    // Extraer RUT de la URL
    const match = config.url?.match(/\/finance\/clients\/(.+)\/history/);
    const rut = match ? decodeURIComponent(match[1]) : '';
    
    const client = mockClients.find(c => c.rut_cliente === rut) || mockClients[0];
    const clientSales = mockSalesOrders.filter(o => o.rut_cliente === client.rut_cliente);
    const clientPayments = mockPayments.filter(p => p.rut_cliente === client.rut_cliente);
    
    const totalFacturado = clientSales.reduce((acc, curr) => acc + (curr.monto_total || 0), 0);
    const totalPagado = clientPayments.reduce((acc, curr) => acc + curr.monto_pago, 0);
    const deuda = totalFacturado - totalPagado;

    const clientHistory = {
      cliente: client,
      notas_venta: clientSales,
      pagos: clientPayments,
      cupo_activo: { cupo_aprobado: 5000000, monto_utilizado: deuda },
      resumen_financiero: { deuda_total: Math.max(0, deuda), total_facturado: totalFacturado, total_pagado: totalPagado, es_moroso: client.es_moroso }
    };
    return [200, { success: true, data: clientHistory }];
  });

  mock.onGet('/finance/clients').reply(() => {
    return [200, { success: true, data: mockClients, meta: { total: mockClients.length, limit: 20 } }];
  });

  mock.onPost('/finance/clients').reply((config) => {
    const data = JSON.parse(config.data);
    const newClient = {
      ...data,
      nombre_display: data.razon_social,
      deuda_total: 0,
      es_moroso: false,
    };
    mockClients.push(newClient);
    return [201, { success: true, data: newClient }];
  });

  // ==========================================
  // Mock: Sales Orders
  // ==========================================
  mock.onGet('/finance/sales-orders').reply(() => {
    return [200, { success: true, data: mockSalesOrders, meta: { total: mockSalesOrders.length, limit: 20 } }];
  });

  mock.onPost('/finance/sales-orders').reply(() => {
    return [201, { success: true, data: { id_nota_venta: '99' } }];
  });

  // ==========================================
  // Mock: Quotations
  // ==========================================
  mock.onGet('/finance/quotations').reply(() => {
    return [200, { success: true, data: mockQuotations, meta: { total: mockQuotations.length, limit: 20 } }];
  });

  mock.onPost('/finance/quotations').reply(() => {
    return [201, { success: true, data: { id_cotizacion: '99' } }];
  });

  mock.onPut(/\/finance\/quotations\/\d+\/status/).reply((config) => {
    const data = JSON.parse(config.data);
    return [200, { success: true, data: { estado: data.estado } }];
  });

  mock.onPut(/\/finance\/quotations\/\d+/).reply((config) => {
    return [200, { success: true, data: { ...JSON.parse(config.data), id_cotizacion: '99' } }];
  });

  // ==========================================
  // Mock: Payments
  // ==========================================
  mock.onGet('/finance/payments').reply(() => {
    return [200, { success: true, data: mockPayments, meta: { total: mockPayments.length, limit: 20 } }];
  });

  mock.onPost('/finance/payments').reply(() => {
    return [201, { success: true, data: { id_pago_cliente: '99' } }];
  });

  // ==========================================
  // Mock: Petty Cash
  // ==========================================
  mock.onGet('/finance/petty-cash').reply(() => {
    return [200, { success: true, data: mockPettyCash, meta: { total: mockPettyCash.length, limit: 20 } }];
  });

  mock.onPost('/finance/petty-cash').reply(() => {
    return [201, { success: true, data: { id_fondo_fijo: '99' } }];
  });

  // ==========================================
  // Mock: Inventario (Materiales)
  // ==========================================
  mock.onGet('/inventario/materiales').reply(() => {
    return [200, { success: true, data: mockMaterials }];
  });

  // ==========================================
  // Mock: Recursos Humanos (RRHH)
  // ==========================================
  mock.onGet('/rrhh/operarios').reply(() => {
    return [200, { success: true, data: mockOperarios, meta: { total: mockOperarios.length, limit: 200 } }];
  });
  mock.onPost('/rrhh/operarios').reply((config) => {
    const data = JSON.parse(config.data);
    const newOp = { ...data, id_operario: '99', activo: true, fecha_ingreso: new Date().toISOString() };
    mockOperarios.push(newOp);
    return [201, { success: true, data: newOp }];
  });

  mock.onGet('/rrhh/tareas').reply(() => {
    return [200, { success: true, data: mockTareas, meta: { total: mockTareas.length, limit: 200 } }];
  });
  mock.onPost('/rrhh/tareas').reply(() => {
    return [201, { success: true, data: { id_tarea: '99', codigo_labor: 'LAB-099' } }];
  });

  mock.onGet('/rrhh/productividad').reply(() => {
    return [200, { success: true, data: mockProductividad }];
  });
  mock.onPost('/rrhh/productividad').reply((config) => {
    const data = JSON.parse(config.data);
    const op = mockOperarios.find(o => o.id_operario === data.id_operario) || mockOperarios[0];
    const tarea = mockTareas.find(t => t.id_tarea === data.id_tarea) || mockTareas[0];
    const newProd = {
      id_productividad: '99',
      hora_captura: new Date().toISOString(),
      fecha_labor: data.fecha_labor,
      cantidad_realizada: data.cantidad_realizada,
      monto_trato: (Number(tarea.valor_unitario_trato) * data.cantidad_realizada).toString(),
      operario: { nombre_completo: op.nombre_completo, cargo: op.cargo },
      tarea: { codigo_labor: tarea.codigo_labor, descripcion: tarea.descripcion, valor_unitario_trato: tarea.valor_unitario_trato }
    };
    mockProductividad.unshift(newProd);
    return [201, { success: true, data: newProd }];
  });

  mock.onGet('/rrhh/remuneraciones').reply(() => {
    return [200, { success: true, data: mockRemuneraciones }];
  });
  mock.onPost('/rrhh/remuneraciones/simular').reply(() => {
    return [200, { success: true, data: { lineas: mockRemuneraciones } }];
  });
  mock.onPost('/rrhh/remuneraciones/aprobar').reply(() => {
    return [200, { success: true, data: { lineas: mockRemuneraciones } }];
  });

  // Default catch-all para que no falle si falta alguna ruta
  mock.onAny().reply((config) => {
    console.warn('Ruta no simulada en modo demo:', config.url);
    return [404, { success: false, message: 'Mock endpoint no implementado.' }];
  });

  return mock;
};
