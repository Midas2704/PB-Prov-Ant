export const mockClients = [
  {
    rut_cliente: '76.123.456-7',
    razon_social: 'Constructora Los Álamos SPA',
    nombre_display: 'Constructora Los Álamos SPA',
    tipo_cliente: 'Constructora',
    telefono_principal: '+56 9 1234 5678',
    correo_principal: 'contacto@losalamos.cl',
    deuda_total: 1500000,
    es_moroso: true,
    _count: { notas_venta: 3, pagos: 2 },
  },
  {
    rut_cliente: '12.345.678-9',
    razon_social: 'Juan Pérez Silva',
    nombre_display: 'Juan Pérez Silva',
    tipo_cliente: 'Residencial',
    telefono_principal: '+56 9 8765 4321',
    correo_principal: 'juan.perez@gmail.com',
    deuda_total: 0,
    es_moroso: false,
    _count: { notas_venta: 1, pagos: 1 },
  },
  {
    rut_cliente: '77.888.999-0',
    razon_social: 'Inmobiliaria Horizonte',
    nombre_display: 'Inmobiliaria Horizonte',
    tipo_cliente: 'Empresa',
    telefono_principal: '+56 9 1122 3344',
    correo_principal: 'ventas@horizonte.cl',
    deuda_total: 5000000,
    es_moroso: true,
    _count: { notas_venta: 5, pagos: 3 },
  },
  {
    rut_cliente: '15.555.666-K',
    razon_social: 'María González',
    nombre_display: 'María González',
    tipo_cliente: 'Residencial',
    telefono_principal: '+56 9 9988 7766',
    correo_principal: 'mgonzalez@hotmail.com',
    deuda_total: 0,
    es_moroso: false,
    _count: { notas_venta: 2, pagos: 2 },
  },
  {
    rut_cliente: '99.000.111-2',
    razon_social: 'Seguridad Global Ltda.',
    nombre_display: 'Seguridad Global Ltda.',
    tipo_cliente: 'Empresa',
    telefono_principal: '+56 2 2345 6789',
    correo_principal: 'admin@seguridadglobal.cl',
    deuda_total: 250000,
    es_moroso: false,
    _count: { notas_venta: 10, pagos: 9 },
  }
];

export const mockSalesOrders = [
  {
    id_nota_venta: '1',
    rut_cliente: '76.123.456-7',
    folio_factura: 'F-2026-0001',
    numero_nota_venta: 'NV-1',
    fecha_emision: new Date().toISOString(),
    monto_neto: 2521008,
    monto_iva: 478992,
    monto_total: 3000000,
    estado_pago: 'PENDIENTE',
    cliente: { razon_social: 'Constructora Los Álamos SPA' },
    _count: { items: 2, pagos: 1 },
  },
  {
    id_nota_venta: '2',
    rut_cliente: '12.345.678-9',
    folio_factura: 'F-2026-0002',
    numero_nota_venta: 'NV-2',
    fecha_emision: new Date(Date.now() - 86400000 * 5).toISOString(),
    monto_neto: 840336,
    monto_iva: 159664,
    monto_total: 1000000,
    estado_pago: 'PAGADO',
    cliente: { razon_social: 'Juan Pérez Silva' },
    _count: { items: 1, pagos: 1 },
  },
  {
    id_nota_venta: '3',
    rut_cliente: '77.888.999-0',
    folio_factura: 'F-2026-0003',
    numero_nota_venta: 'NV-3',
    fecha_emision: new Date(Date.now() - 86400000 * 10).toISOString(),
    monto_neto: 4201680,
    monto_iva: 798320,
    monto_total: 5000000,
    estado_pago: 'PENDIENTE',
    cliente: { razon_social: 'Inmobiliaria Horizonte' },
    _count: { items: 5, pagos: 0 },
  },
  {
    id_nota_venta: '4',
    rut_cliente: '15.555.666-K',
    folio_factura: 'F-2026-0004',
    numero_nota_venta: 'NV-4',
    fecha_emision: new Date(Date.now() - 86400000 * 15).toISOString(),
    monto_neto: 1260504,
    monto_iva: 239496,
    monto_total: 1500000,
    estado_pago: 'PAGADO',
    cliente: { razon_social: 'María González' },
    _count: { items: 2, pagos: 1 },
  },
  {
    id_nota_venta: '5',
    rut_cliente: '99.000.111-2',
    folio_factura: 'F-2026-0005',
    numero_nota_venta: 'NV-5',
    fecha_emision: new Date(Date.now() - 86400000 * 20).toISOString(),
    monto_neto: 2100840,
    monto_iva: 399160,
    monto_total: 2500000,
    estado_pago: 'PAGADO_PARCIAL',
    cliente: { razon_social: 'Seguridad Global Ltda.' },
    _count: { items: 3, pagos: 2 },
  }
];

export const mockQuotations = [
  {
    id_cotizacion: '1',
    rut_cliente: '76.123.456-7',
    numero_cotizacion: 'COT-2026-001',
    fecha_emision: new Date().toISOString(),
    monto_neto: 4201680,
    monto_iva: 798320,
    monto_total: 5000000,
    estado: 'ENVIADA',
    cliente: { razon_social: 'Constructora Los Álamos SPA' },
    _count: { items: 4 },
  },
  {
    id_cotizacion: '2',
    rut_cliente: '12.345.678-9',
    numero_cotizacion: 'COT-2026-002',
    fecha_emision: new Date(Date.now() - 86400000 * 2).toISOString(),
    monto_neto: 1260504,
    monto_iva: 239496,
    monto_total: 1500000,
    estado: 'APROBADA',
    cliente: { razon_social: 'Juan Pérez Silva' },
    _count: { items: 2 },
  },
  {
    id_cotizacion: '3',
    rut_cliente: '77.888.999-0',
    numero_cotizacion: 'COT-2026-003',
    fecha_emision: new Date(Date.now() - 86400000 * 4).toISOString(),
    monto_neto: 8403361,
    monto_iva: 1596639,
    monto_total: 10000000,
    estado: 'RECHAZADA',
    cliente: { razon_social: 'Inmobiliaria Horizonte' },
    _count: { items: 10 },
  },
  {
    id_cotizacion: '4',
    rut_cliente: '15.555.666-K',
    numero_cotizacion: 'COT-2026-004',
    fecha_emision: new Date(Date.now() - 86400000 * 6).toISOString(),
    monto_neto: 2521008,
    monto_iva: 478992,
    monto_total: 3000000,
    estado: 'ENVIADA',
    cliente: { razon_social: 'María González' },
    _count: { items: 3 },
  },
  {
    id_cotizacion: '5',
    rut_cliente: '99.000.111-2',
    numero_cotizacion: 'COT-2026-005',
    fecha_emision: new Date(Date.now() - 86400000 * 8).toISOString(),
    monto_neto: 1680672,
    monto_iva: 319328,
    monto_total: 2000000,
    estado: 'APROBADA',
    cliente: { razon_social: 'Seguridad Global Ltda.' },
    _count: { items: 2 },
  }
];

export const mockPayments = [
  {
    id_pago_cliente: '1',
    rut_cliente: '12.345.678-9',
    id_nota_venta: '2',
    monto_pago: 1000000,
    monto_pagado: 1000000,
    fecha_pago: new Date(Date.now() - 86400000 * 3).toISOString(),
    medio_pago: 'Transferencia Bancaria',
    estado_pago: 'CONFIRMADO',
  },
  {
    id_pago_cliente: '2',
    rut_cliente: '76.123.456-7',
    id_nota_venta: '1',
    monto_pago: 1500000,
    monto_pagado: 1500000,
    fecha_pago: new Date(Date.now() - 86400000 * 1).toISOString(),
    medio_pago: 'Cheque a 30 días',
    estado_pago: 'INGRESADO',
  },
  {
    id_pago_cliente: '3',
    rut_cliente: '15.555.666-K',
    id_nota_venta: '4',
    monto_pago: 1500000,
    monto_pagado: 1500000,
    fecha_pago: new Date(Date.now() - 86400000 * 12).toISOString(),
    medio_pago: 'Tarjeta de Crédito',
    estado_pago: 'CONFIRMADO',
  },
  {
    id_pago_cliente: '4',
    rut_cliente: '99.000.111-2',
    id_nota_venta: '5',
    monto_pago: 1000000,
    monto_pagado: 1000000,
    fecha_pago: new Date(Date.now() - 86400000 * 18).toISOString(),
    medio_pago: 'Transferencia Bancaria',
    estado_pago: 'CONFIRMADO',
  },
  {
    id_pago_cliente: '5',
    rut_cliente: '99.000.111-2',
    id_nota_venta: '5',
    monto_pago: 1250000,
    monto_pagado: 1250000,
    fecha_pago: new Date(Date.now() - 86400000 * 16).toISOString(),
    medio_pago: 'Efectivo',
    estado_pago: 'CONFIRMADO',
  }
];

export const mockPettyCash = [
  {
    id_gasto_caja: '1',
    fecha_gasto: new Date().toISOString(),
    descripcion: 'Compra de artículos de aseo',
    monto: 45000,
    estado_validacion: 'APROBADO',
  },
  {
    id_gasto_caja: '2',
    fecha_gasto: new Date(Date.now() - 86400000 * 2).toISOString(),
    descripcion: 'Reparación chapa puerta oficina',
    monto: 25000,
    estado_validacion: 'PENDIENTE',
  },
  {
    id_gasto_caja: '3',
    fecha_gasto: new Date(Date.now() - 86400000 * 3).toISOString(),
    descripcion: 'Caja chica para café y azúcar',
    monto: 15000,
    estado_validacion: 'APROBADO',
  },
  {
    id_gasto_caja: '4',
    fecha_gasto: new Date(Date.now() - 86400000 * 4).toISOString(),
    descripcion: 'Pago taxi urgente',
    monto: 8500,
    estado_validacion: 'PENDIENTE',
  },
  {
    id_gasto_caja: '5',
    fecha_gasto: new Date(Date.now() - 86400000 * 5).toISOString(),
    descripcion: 'Material de escritorio',
    monto: 35000,
    estado_validacion: 'RECHAZADO',
  }
];

export const mockMaterials = [
  { id_producto: 1, sku: 'MAT-001', nombre: 'Barra de metal de 9mm', precio_unitario: 8500 },
  { id_producto: 2, sku: 'MAT-002', nombre: 'Plancha de madera 1.25x1.50 m', precio_unitario: 15000 },
  { id_producto: 3, sku: 'MAT-003', nombre: 'Puerta Blindada Nivel 3 (Acero)', precio_unitario: 450000 },
  { id_producto: 4, sku: 'MAT-004', nombre: 'Marco Reforzado Antibarretas', precio_unitario: 85000 },
  { id_producto: 5, sku: 'MAT-005', nombre: 'Cerradura Biométrica Alta Seguridad', precio_unitario: 120000 },
];

export const mockOperarios = [
  { id_operario: '1', rut_operario: '11.111.111-1', nombre_completo: 'Carlos Sánchez', cargo: 'Soldador', sueldo_base_mensual: '850000.00', activo: true, fecha_ingreso: '2025-01-15' },
  { id_operario: '2', rut_operario: '22.222.222-2', nombre_completo: 'Luis Gómez', cargo: 'Pintor', sueldo_base_mensual: '750000.00', activo: true, fecha_ingreso: '2025-02-01' },
  { id_operario: '3', rut_operario: '33.333.333-3', nombre_completo: 'Ana Martínez', cargo: 'Ensamblador', sueldo_base_mensual: '700000.00', activo: true, fecha_ingreso: '2025-03-10' },
  { id_operario: '4', rut_operario: '44.444.444-4', nombre_completo: 'Roberto Castillo', cargo: 'Supervisor', sueldo_base_mensual: '1200000.00', activo: true, fecha_ingreso: '2024-11-20' },
  { id_operario: '5', rut_operario: '55.555.555-5', nombre_completo: 'Pedro Rojas', cargo: 'Soldador', sueldo_base_mensual: '850000.00', activo: false, fecha_ingreso: '2024-10-05' },
];

export const mockTareas = [
  { id_tarea: '1', codigo_labor: 'LAB-001', descripcion: 'Soldadura de Marco 2m', valor_unitario_trato: '5000.00', _count: { productividades: 5 } },
  { id_tarea: '2', codigo_labor: 'LAB-002', descripcion: 'Pintura Electroestática', valor_unitario_trato: '3500.00', _count: { productividades: 2 } },
  { id_tarea: '3', codigo_labor: 'LAB-003', descripcion: 'Instalación Cerradura Biométrica', valor_unitario_trato: '15000.00', _count: { productividades: 8 } },
  { id_tarea: '4', codigo_labor: 'LAB-004', descripcion: 'Corte Plancha Acero', valor_unitario_trato: '2500.00', _count: { productividades: 10 } },
  { id_tarea: '5', codigo_labor: 'LAB-005', descripcion: 'Ensamblaje Final Puerta N3', valor_unitario_trato: '25000.00', _count: { productividades: 3 } },
];

export const mockProductividad = [
  {
    id_productividad: '1', hora_captura: new Date().toISOString(), fecha_labor: new Date().toISOString().split('T')[0], cantidad_realizada: 5, monto_trato: '25000.00',
    operario: { nombre_completo: 'Carlos Sánchez', cargo: 'Soldador' },
    tarea: { codigo_labor: 'LAB-001', descripcion: 'Soldadura de Marco 2m', valor_unitario_trato: '5000.00' }
  },
  {
    id_productividad: '2', hora_captura: new Date(Date.now() - 3600000).toISOString(), fecha_labor: new Date().toISOString().split('T')[0], cantidad_realizada: 10, monto_trato: '35000.00',
    operario: { nombre_completo: 'Luis Gómez', cargo: 'Pintor' },
    tarea: { codigo_labor: 'LAB-002', descripcion: 'Pintura Electroestática', valor_unitario_trato: '3500.00' }
  },
  {
    id_productividad: '3', hora_captura: new Date(Date.now() - 7200000).toISOString(), fecha_labor: new Date().toISOString().split('T')[0], cantidad_realizada: 2, monto_trato: '30000.00',
    operario: { nombre_completo: 'Ana Martínez', cargo: 'Ensamblador' },
    tarea: { codigo_labor: 'LAB-003', descripcion: 'Instalación Cerradura Biométrica', valor_unitario_trato: '15000.00' }
  },
  {
    id_productividad: '4', hora_captura: new Date(Date.now() - 86400000).toISOString(), fecha_labor: new Date(Date.now() - 86400000).toISOString().split('T')[0], cantidad_realizada: 20, monto_trato: '50000.00',
    operario: { nombre_completo: 'Carlos Sánchez', cargo: 'Soldador' },
    tarea: { codigo_labor: 'LAB-004', descripcion: 'Corte Plancha Acero', valor_unitario_trato: '2500.00' }
  },
  {
    id_productividad: '5', hora_captura: new Date(Date.now() - 172800000).toISOString(), fecha_labor: new Date(Date.now() - 172800000).toISOString().split('T')[0], cantidad_realizada: 1, monto_trato: '25000.00',
    operario: { nombre_completo: 'Ana Martínez', cargo: 'Ensamblador' },
    tarea: { codigo_labor: 'LAB-005', descripcion: 'Ensamblaje Final Puerta N3', valor_unitario_trato: '25000.00' }
  }
];

export const mockRemuneraciones = [
  {
    id_operario: '1', rut_operario: '11.111.111-1', operario: { nombre_completo: 'Carlos Sánchez', cargo: 'Soldador' },
    total_sueldo_base: '850000', total_bonos_tratos: '75000', sueldo_liquido_final: '925000'
  },
  {
    id_operario: '2', rut_operario: '22.222.222-2', operario: { nombre_completo: 'Luis Gómez', cargo: 'Pintor' },
    total_sueldo_base: '750000', total_bonos_tratos: '35000', sueldo_liquido_final: '785000'
  },
  {
    id_operario: '3', rut_operario: '33.333.333-3', operario: { nombre_completo: 'Ana Martínez', cargo: 'Ensamblador' },
    total_sueldo_base: '700000', total_bonos_tratos: '55000', sueldo_liquido_final: '755000'
  },
  {
    id_operario: '4', rut_operario: '44.444.444-4', operario: { nombre_completo: 'Roberto Castillo', cargo: 'Supervisor' },
    total_sueldo_base: '1200000', total_bonos_tratos: '0', sueldo_liquido_final: '1200000'
  },
  {
    id_operario: '5', rut_operario: '55.555.555-5', operario: { nombre_completo: 'Pedro Rojas', cargo: 'Soldador' },
    total_sueldo_base: '850000', total_bonos_tratos: '0', sueldo_liquido_final: '850000'
  }
];
