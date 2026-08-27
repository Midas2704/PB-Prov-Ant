// billing.controller.ts — Incremento 1: Cotizaciones + Notas de Venta
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import axios from 'axios';
import prisma from '../config/prisma';
import { queryRaspRows, queryRaspOne } from '../config/rasp-pool';
import { registrarEvento } from '../utils/audit';

const BUSINESS_CONSTANTS = {
  IVA: 0.19,
};
const ROLES_DESCUENTO = ['Gerencia', 'Administrador'];

const serialize = (d: unknown): unknown =>
  JSON.parse(JSON.stringify(d, (_k, v) => {
    if (typeof v === 'bigint') return v.toString();
    if (v !== null && typeof v === 'object' && typeof (v as any).toFixed === 'function') return (v as any).toFixed(2);
    return v;
  }));

// ── Tipo de cambio Banco Central ─────────────────────────────
async function getTipoCambio(divisa: string): Promise<number> {
  if (divisa === 'CLP') return 1;
  try {
    const serie = divisa === 'USD' ? 'F073.TCO.PRE.Z.D' : 'F072.CLP.EUR.N.O.D';
    const hoy = new Date().toISOString().split('T')[0];
    const url = `https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?user=${process.env.BCENTAL_USER}&pass=${process.env.BCENTAL_PASS}&function=GetSeries&timeseries=${serie}&firstdate=${hoy}&lastdate=${hoy}`;
    const r = await axios.get(url, { timeout: 8000 });
    const val = r.data?.Series?.Obs?.[0]?.value;
    return val ? parseFloat(val) : 1;
  } catch { return 1; }
}

// ── Costo material desde Raspberry Pi ────────────────────────
async function getCostoMaterial(sku: string): Promise<number> {
  const row = await queryRaspOne<{ precio_unitario: string }>(
    `SELECT precio_unitario FROM precio_historico_material
     WHERE sku = $1 ORDER BY fecha_inicio DESC LIMIT 1`, [sku]);
  return row ? parseFloat(row.precio_unitario) : 0;
}

// ════ COTIZACIONES ═══════════════════════════════════════════

// GET /api/v1/finance/quotations
export async function listQuotations(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '20', rut_cliente, estado } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const condiciones: string[] = [];
    const params: unknown[] = [];
    let idx = 1;
    if (rut_cliente) { condiciones.push(`rut_cliente = $${idx++}`); params.push(rut_cliente); }
    if (estado)      { condiciones.push(`estado = $${idx++}`);      params.push(estado); }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const [rows, countRows] = await Promise.all([
      queryRaspRows(`SELECT q.*, c.razon_social FROM cotizacion q LEFT JOIN cliente c ON q.rut_cliente=c.rut_cliente ${where} ORDER BY q.fecha_emision DESC LIMIT $${idx++} OFFSET $${idx++}`, [...params, Number(limit), skip]),
      queryRaspOne<{total:string}>(`SELECT COUNT(*) AS total FROM cotizacion q ${where}`, params),
    ]);
    const total = parseInt(countRows?.total ?? '0', 10);
    res.json({ success: true, data: serialize(rows), meta: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total/Number(limit)) } });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al listar cotizaciones.' }); }
}

// GET /api/v1/finance/quotations/:id
export async function getQuotation(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    const [cotizacion, items] = await Promise.all([
      queryRaspOne(`SELECT q.*, c.razon_social, c.telefono_principal, c.correo_principal FROM cotizacion q LEFT JOIN cliente c ON q.rut_cliente=c.rut_cliente WHERE q.id_cotizacion=$1`, [id]),
      queryRaspRows(`SELECT d.*, m.nombre_material FROM detalle_cotizacion d LEFT JOIN material m ON d.id_producto_terminado::text=m.sku WHERE d.id_cotizacion=$1`, [id]),
    ]);
    if (!cotizacion) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    res.json({ success: true, data: serialize({ ...cotizacion, items }) });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al obtener cotización.' }); }
}

// POST /api/v1/finance/quotations
export async function createQuotation(req: Request, res: Response): Promise<void> {
  try {
    const { rut_cliente, id_proyecto, moneda = 'CLP', margen_pct, items = [], observacion } = req.body;
    if (!rut_cliente) { res.status(400).json({ success: false, code: 'MISSING_FIELDS', fields: ['rut_cliente'] }); return; }
    const cliente = await queryRaspOne(`SELECT rut_cliente FROM cliente WHERE rut_cliente=$1`, [rut_cliente]);
    if (!cliente) { res.status(404).json({ success: false, code: 'CLIENT_NOT_FOUND' }); return; }

    const tipo_cambio = await getTipoCambio(moneda);
    let subtotal_costos = 0;
    const itemsConCosto = await Promise.all((items as any[]).map(async (it: any) => {
      const costo = it.sku ? await getCostoMaterial(it.sku) : (it.costo_estimado_unitario ?? 0);
      const cantidad = parseFloat(it.cantidad ?? 1);
      subtotal_costos += costo * cantidad;
      const margen = parseFloat(margen_pct ?? 0) / 100;
      const precio_unitario = margen < 1 && margen > 0 ? costo / (1 - margen) : costo;
      return { ...it, costo_estimado_unitario: costo, precio_unitario };
    }));

    const numero = `COT-${Date.now()}`;
    const [cotRow] = await queryRaspRows<{id_cotizacion:string}>(
      `INSERT INTO cotizacion (rut_cliente,id_proyecto,id_usuario_creador,numero_cotizacion,moneda,tipo_cambio,margen_pct,estado,observacion)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'BORRADOR',$8) RETURNING id_cotizacion`,
      [rut_cliente, id_proyecto??null, req.user!.id_usuario, numero, moneda, tipo_cambio, margen_pct??0, observacion??null]
    );
    const id_cotizacion = cotRow.id_cotizacion;

    for (const it of itemsConCosto) {
      await queryRaspRows(
        `INSERT INTO detalle_cotizacion (id_cotizacion,id_producto_terminado,descripcion_item,cantidad,precio_unitario,costo_estimado_unitario,descuento)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [id_cotizacion, it.id_producto_terminado??null, it.descripcion_item??null, it.cantidad, it.precio_unitario, it.costo_estimado_unitario, it.descuento??0]
      );
    }

    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'CREACION_COTIZACION', entidad: 'cotizacion', registro: id_cotizacion, ip: req.ip });
    res.status(201).json({ success: true, message: 'Cotización creada.', data: { id_cotizacion, numero_cotizacion: numero, subtotal_costos } });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al crear cotización.' }); }
}

// PUT /api/v1/finance/quotations/:id
export async function updateQuotation(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    const cot = await queryRaspOne<{estado:string}>(`SELECT estado FROM cotizacion WHERE id_cotizacion=$1`, [id]);
    if (!cot) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    if (cot.estado === 'APROBADA') { res.status(409).json({ success: false, code: 'LOCKED', message: 'No se puede editar una cotización aprobada.' }); return; }
    const { moneda, margen_pct, observacion, fecha_vigencia } = req.body;
    await queryRaspRows(`UPDATE cotizacion SET moneda=COALESCE($1,moneda), margen_pct=COALESCE($2,margen_pct), observacion=COALESCE($3,observacion), fecha_vigencia=COALESCE($4,fecha_vigencia) WHERE id_cotizacion=$5`,
      [moneda??null, margen_pct??null, observacion??null, fecha_vigencia??null, id]);
    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'EDICION_COTIZACION', entidad: 'cotizacion', registro: id, ip: req.ip });
    res.json({ success: true, message: 'Cotización actualizada.' });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al actualizar cotización.' }); }
}

// POST /api/v1/finance/quotations/:id/approve
export async function approveQuotation(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    const perfil = (req.user as any)?.nombre_perfil ?? '';
    if (!ROLES_DESCUENTO.includes(perfil)) { res.status(403).json({ success: false, code: 'RBAC_FORBIDDEN', message: 'Solo Gerencia o Administrador pueden aprobar cotizaciones.' }); return; }
    const cot = await queryRaspOne<{estado:string}>(`SELECT estado FROM cotizacion WHERE id_cotizacion=$1`, [id]);
    if (!cot) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    if (cot.estado === 'APROBADA') { res.status(409).json({ success: false, code: 'ALREADY_APPROVED' }); return; }
    await queryRaspRows(`UPDATE cotizacion SET estado='APROBADA' WHERE id_cotizacion=$1`, [id]);
    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'APROBACION_COTIZACION', entidad: 'cotizacion', registro: id,
      detalles: [{ campo: 'estado', anterior: cot.estado, nuevo: 'APROBADA' }], ip: req.ip });
    res.json({ success: true, message: 'Cotización aprobada.' });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al aprobar cotización.' }); }
}

// POST /api/v1/finance/quotations/:id/convert
export async function convertQuotationToSalesOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    const [cot, items] = await Promise.all([
      queryRaspOne<any>(`SELECT * FROM cotizacion WHERE id_cotizacion=$1`, [id]),
      queryRaspRows<any>(`SELECT * FROM detalle_cotizacion WHERE id_cotizacion=$1`, [id]),
    ]);
    if (!cot) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    if (cot.estado !== 'APROBADA') { res.status(409).json({ success: false, code: 'NOT_APPROVED', message: 'La cotización debe estar aprobada para convertirse.' }); return; }

    const esExento = req.body.es_exento === true;
    const monto_neto = items.reduce((s: number, it: any) => s + parseFloat(it.precio_unitario) * parseFloat(it.cantidad), 0);
    const monto_iva = esExento ? 0 : monto_neto * BUSINESS_CONSTANTS.IVA;
    const monto_total = monto_neto + monto_iva;
    const numero = `NV-${Date.now()}`;

    const nv = await prisma.notaVenta.create({
      data: {
        rut_cliente: cot.rut_cliente,
        monto_neto:  new Prisma.Decimal(monto_neto),
        monto_iva:   new Prisma.Decimal(monto_iva),
        monto_total: new Prisma.Decimal(monto_total),
        estado_pago: 'CREADO',
        id_proyecto_externo: cot.id_proyecto ? BigInt(cot.id_proyecto) : null,
      },
    });

    await queryRaspRows(`UPDATE cotizacion SET estado='CONVERTIDA' WHERE id_cotizacion=$1`, [id]);
    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'CONVERSION_A_NV', entidad: 'cotizacion', registro: id,
      detalles: [{ campo: 'estado', anterior: 'APROBADA', nuevo: 'CONVERTIDA' }, { campo: 'id_nota_venta', anterior: '', nuevo: nv.id_nota_venta.toString() }], ip: req.ip });

    res.status(201).json({ success: true, message: 'Nota de Venta creada desde cotización.', data: serialize({ id_nota_venta: nv.id_nota_venta, monto_total }) });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al convertir cotización.' }); }
}

// ════ NOTAS DE VENTA ══════════════════════════════════════════

// GET /api/v1/finance/sales-orders
export async function listSalesOrders(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '20', estado_pago, rut_cliente, desde, hasta } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where: Prisma.NotaVentaWhereInput = {};
    if (estado_pago) where.estado_pago = String(estado_pago);
    if (rut_cliente) where.rut_cliente  = String(rut_cliente);
    if (desde && hasta) where.fecha_emision = { gte: new Date(String(desde)), lte: new Date(String(hasta)) };
    const [data, total] = await Promise.all([
      prisma.notaVenta.findMany({ where, skip, take: Number(limit), orderBy: { fecha_emision: 'desc' },
        include: { cliente: { select: { razon_social: true } }, _count: { select: { items: true, pagos: true } } } }),
      prisma.notaVenta.count({ where }),
    ]);
    res.json({ success: true, data: serialize(data), meta: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total/Number(limit)) } });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al listar notas de venta.' }); }
}

// POST /api/v1/finance/sales-orders
export async function createSalesOrder(req: Request, res: Response): Promise<void> {
  try {
    const { rut_cliente, moneda = 'CLP', es_exento = false, descuento_monto = 0, descuento_pct = 0,
            folio_factura, folio_guia_despacho, id_proyecto_externo, items = [] } = req.body;
    if (!rut_cliente) { res.status(400).json({ success: false, code: 'MISSING_FIELDS', fields: ['rut_cliente'] }); return; }

    const tipo_cambio = await getTipoCambio(String(moneda));

    let subtotal = 0;
    for (const it of items as any[]) {
      subtotal += parseFloat(it.precio_unitario ?? 0) * parseFloat(it.cantidad ?? 1);
    }

    const descuento = descuento_pct > 0 ? subtotal * (descuento_pct / 100) : descuento_monto;
    const monto_neto  = Math.round(subtotal - descuento);
    const monto_iva   = es_exento ? 0 : Math.round(monto_neto * BUSINESS_CONSTANTS.IVA);
    const monto_clp   = Math.round((monto_neto + monto_iva) * tipo_cambio);

    const nv = await prisma.$transaction(async (tx) => {
      const nota = await tx.notaVenta.create({
        data: {
          rut_cliente:         String(rut_cliente),
          folio_factura:       folio_factura       ? String(folio_factura)       : null,
          folio_guia_despacho: folio_guia_despacho ? String(folio_guia_despacho) : null,
          monto_neto:          new Prisma.Decimal(monto_neto),
          monto_iva:           new Prisma.Decimal(monto_iva),
          monto_total:         new Prisma.Decimal(monto_clp),
          estado_pago:         'CREADO',
          id_proyecto_externo: id_proyecto_externo ? BigInt(id_proyecto_externo) : null,
        },
      });
      if ((items as any[]).length > 0) {
        await tx.itemNotaVenta.createMany({
          data: (items as any[]).map((it: any) => ({
            id_nota_venta: nota.id_nota_venta,
            id_producto_externo: BigInt(it.id_producto_externo ?? 0),
            cantidad: parseInt(it.cantidad ?? 1),
            precio_unitario_pactado: new Prisma.Decimal(it.precio_unitario ?? 0),
          })),
        });
      }
      return nota;
    });

    res.status(201).json({ success: true, message: 'Nota de Venta creada.', data: serialize({ id_nota_venta: nv.id_nota_venta, monto_neto, monto_iva, monto_total: monto_clp, tipo_cambio, moneda }) });
  } catch (e: any) {
    console.error(e);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') { res.status(400).json({ success: false, code: 'FK_VIOLATION' }); return; }
    res.status(500).json({ success: false, message: 'Error al crear nota de venta.' });
  }
}

// GET /api/v1/finance/sales-orders/:id
export async function getSalesOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const nv = await prisma.notaVenta.findUnique({ where: { id_nota_venta: id },
      include: { cliente: { select: { rut_cliente: true, razon_social: true, correo_principal: true } }, items: true, pagos: { orderBy: { fecha_pago: 'desc' } } } });
    if (!nv) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    res.json({ success: true, data: serialize(nv) });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al obtener nota de venta.' }); }
}

// PATCH /api/v1/finance/sales-orders/:id/status
export async function updateSalesOrderStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { estado_pago } = req.body;
    const validos = ['CREADO', 'PENDIENTE', 'PAGADO', 'ANULADO'];
    if (!validos.includes(estado_pago)) { res.status(400).json({ success: false, code: 'INVALID_STATE' }); return; }
    const nv = await prisma.notaVenta.findUnique({ where: { id_nota_venta: id }, select: { estado_pago: true } });
    if (!nv) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    await prisma.notaVenta.update({ where: { id_nota_venta: id }, data: { estado_pago } });
    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'CAMBIO_ESTADO_NV', entidad: 'nota_venta', registro: req.params.id,
      detalles: [{ campo: 'estado_pago', anterior: nv.estado_pago, nuevo: estado_pago }], ip: req.ip });
    res.json({ success: true, message: `Estado actualizado a ${estado_pago}.` });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al actualizar estado.' }); }
}

// PATCH /api/v1/finance/sales-orders/:id/discount
export async function applyDiscount(req: Request, res: Response): Promise<void> {
  try {
    const perfil = (req.user as any)?.nombre_perfil ?? '';
    if (!ROLES_DESCUENTO.includes(perfil)) { res.status(403).json({ success: false, code: 'RBAC_FORBIDDEN', message: 'Solo Gerencia o Administrador pueden aplicar descuentos.' }); return; }
    const id = BigInt(req.params.id);
    const { descuento_monto, descuento_pct, motivo } = req.body;
    const nv = await prisma.notaVenta.findUnique({ where: { id_nota_venta: id } });
    if (!nv) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    if (nv.estado_pago === 'ANULADO') { res.status(409).json({ success: false, code: 'ANULADO' }); return; }

    const netoPrev = Number(nv.monto_neto);
    const descuento = descuento_pct > 0 ? netoPrev * (descuento_pct / 100) : (descuento_monto ?? 0);
    const nuevo_neto  = Math.round(netoPrev - descuento);
    const nuevo_iva   = Math.round(nuevo_neto * BUSINESS_CONSTANTS.IVA);
    const nuevo_total = nuevo_neto + nuevo_iva;

    await prisma.notaVenta.update({ where: { id_nota_venta: id },
      data: { monto_neto: new Prisma.Decimal(nuevo_neto), monto_iva: new Prisma.Decimal(nuevo_iva), monto_total: new Prisma.Decimal(nuevo_total) } });

    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'DESCUENTO_APLICADO', entidad: 'nota_venta', registro: req.params.id, motivo,
      detalles: [{ campo: 'monto_total', anterior: nv.monto_total.toString(), nuevo: String(nuevo_total) }], ip: req.ip });

    res.json({ success: true, message: 'Descuento aplicado.', data: serialize({ nuevo_neto, nuevo_iva, nuevo_total }) });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al aplicar descuento.' }); }
}

// POST /api/v1/finance/sales-orders/:id/void
export async function voidSalesOrder(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { motivo, folio_nota_credito } = req.body;
    const nv = await prisma.notaVenta.findUnique({ where: { id_nota_venta: id }, include: { _count: { select: { pagos: true } } } });
    if (!nv) { res.status(404).json({ success: false, code: 'NOT_FOUND' }); return; }
    if (nv.estado_pago === 'ANULADO') { res.status(409).json({ success: false, code: 'ALREADY_VOIDED' }); return; }
    if (nv.folio_factura && !folio_nota_credito) {
      res.status(422).json({ success: false, code: 'NOTA_CREDITO_REQUIRED', message: 'La NV tiene factura vinculada. Se requiere folio de Nota de Crédito para anular.' }); return;
    }
    await prisma.notaVenta.update({ where: { id_nota_venta: id },
      data: { estado_pago: 'ANULADO', monto_neto: new Prisma.Decimal(0), monto_iva: new Prisma.Decimal(0), monto_total: new Prisma.Decimal(0) } });
    await registrarEvento({ id_usuario: req.user!.id_usuario, accion: 'ANULACION_NV', entidad: 'nota_venta', registro: req.params.id, motivo,
      detalles: [
        { campo: 'estado_pago', anterior: nv.estado_pago, nuevo: 'ANULADO' },
        { campo: 'monto_total', anterior: nv.monto_total.toString(), nuevo: '0' },
        ...(folio_nota_credito ? [{ campo: 'folio_nota_credito', anterior: '', nuevo: folio_nota_credito }] : []),
      ], ip: req.ip });
    res.json({ success: true, message: 'Nota de Venta anulada de forma irreversible.' });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al anular.' }); }
}

// POST /api/v1/finance/sales-orders/:id/link-document
export async function linkDocument(req: Request, res: Response): Promise<void> {
  try {
    const id = BigInt(req.params.id);
    const { folio_factura, folio_guia_despacho } = req.body;
    if (!folio_factura && !folio_guia_despacho) { res.status(400).json({ success: false, message: 'Se requiere al menos un folio.' }); return; }
    await prisma.notaVenta.update({ where: { id_nota_venta: id },
      data: { ...(folio_factura ? { folio_factura: String(folio_factura) } : {}), ...(folio_guia_despacho ? { folio_guia_despacho: String(folio_guia_despacho) } : {}) } });
    res.json({ success: true, message: 'Documento vinculado.' });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al vincular documento.' }); }
}

// GET /api/v1/finance/exchange-rate?divisa=USD
export async function getExchangeRate(req: Request, res: Response): Promise<void> {
  try {
    const divisa = String(req.query.divisa ?? 'USD').toUpperCase();
    const valor  = await getTipoCambio(divisa);
    res.json({ success: true, data: { divisa, valor_clp: valor, fecha: new Date().toISOString().split('T')[0] } });
  } catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Error al obtener tipo de cambio.' }); }
}
