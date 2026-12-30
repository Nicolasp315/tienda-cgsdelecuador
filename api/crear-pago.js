// api/crear-pago.js
// Prepara la transacción en PayPhone (Botón de Pago por redirección) para el carrito.
// El monto SIEMPRE se calcula en el servidor desde public/productos.json:
// el navegador solo envía ids y cantidades, nunca precios.
// Variables de entorno requeridas en Vercel: PAYPHONE_TOKEN y STORE_ID (o PAYPHONE_STORE_ID).

const fs = require('fs');
const path = require('path');

function leerProductos() {
  const candidatos = [
    path.join(__dirname, '..', 'public', 'productos.json'),
    path.join(process.cwd(), 'public', 'productos.json'),
    path.join(__dirname, 'productos.json'),
  ];
  for (const p of candidatos) {
    try {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (e) {}
  }
  throw new Error('No se pudo leer productos.json');
}

function cors(req, res) {
  const origin = (req.headers && req.headers.origin) || '';
  const permitidos = ['https://cgsdelecuador.com', 'https://www.cgsdelecuador.com', 'http://localhost:3000', 'http://127.0.0.1:8411'];
  if (permitidos.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  else res.setHeader('Access-Control-Allow-Origin', 'https://cgsdelecuador.com');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function normalizarItems(body, productos) {
  const porId = new Map(productos.map(p => [String(p.id), p]));
  const entradas = Array.isArray(body.items) && body.items.length > 0
    ? body.items
    : (body.productoId ? [{ id: body.productoId, cantidad: 1 }] : []);

  if (entradas.length === 0) throw Object.assign(new Error('El carrito está vacío'), { status: 400 });
  if (entradas.length > 30) throw Object.assign(new Error('Máximo 30 líneas por pedido'), { status: 400 });

  const lineas = [];
  for (const entrada of entradas) {
    const id = String((entrada && entrada.id) || '').trim();
    const cantidad = Number((entrada && entrada.cantidad) !== undefined ? entrada.cantidad : 1);
    if (!id) throw Object.assign(new Error('Falta el id de un producto'), { status: 400 });
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
      throw Object.assign(new Error('Cantidad inválida para ' + id), { status: 400 });
    }
    const producto = porId.get(id);
    if (!producto) throw Object.assign(new Error('Producto no encontrado: ' + id), { status: 404 });
    if (typeof producto.precio !== 'number' || producto.precio <= 0) {
      throw Object.assign(new Error('Este producto no tiene pago en línea: ' + producto.nombre), { status: 400 });
    }
    const unitCents = Math.round(producto.precio * 100);
    const ya = lineas.find(l => l.producto.id === id);
    if (ya) {
      ya.cantidad += cantidad;
    } else {
      lineas.push({ producto, cantidad, unitCents });
    }
  }

  const totalCents = lineas.reduce((sum, l) => sum + l.unitCents * l.cantidad, 0);
  return { lineas, totalCents };
}

module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const token = process.env.PAYPHONE_TOKEN;
  const storeId = process.env.PAYPHONE_STORE_ID || process.env.STORE_ID;
  const faltan = [!token && 'PAYPHONE_TOKEN', !storeId && 'PAYPHONE_STORE_ID o STORE_ID'].filter(Boolean);
  if (faltan.length) {
    return res.status(500).json({ error: 'Pago no configurado. Faltan en Vercel: ' + faltan.join(', ') });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        return res.status(400).json({ error: 'JSON inválido en la solicitud', recibido: body.slice(0, 120) });
      }
    }
    if (!body || typeof body !== 'object') body = {};
    const productos = leerProductos();
    const { lineas, totalCents } = normalizarItems(body, productos);

    const sufijo = Math.random().toString(36).slice(2, 8);
    const clientTransactionId = `CGS-${Date.now()}-${sufijo}`.slice(0, 50);
    const descripcion = lineas.map(l => `${l.cantidad}x ${l.producto.nombre}`).join(', ').slice(0, 180);

    const cliente = body.cliente && typeof body.cliente === 'object' ? body.cliente : {};
    const optionalParameter = [
      cliente.provincia ? `Provincia: ${cliente.provincia}` : '',
      cliente.direccion ? `Dirección: ${cliente.direccion}` : '',
      cliente.notas ? `Notas: ${cliente.notas}` : '',
    ].filter(Boolean).join(' | ').slice(0, 250);

    const payload = {
      amount: totalCents,
      amountWithoutTax: totalCents,
      amountWithTax: 0,
      tax: 0,
      service: 0,
      tip: 0,
      currency: 'USD',
      reference: descripcion || 'Pedido CGS Del Ecuador',
      clientTransactionId,
      storeId,
      responseUrl: 'https://www.cgsdelecuador.com/pago-respuesta.html',
      cancellationUrl: 'https://www.cgsdelecuador.com/carrito.html',
      lang: 'es',
      timeZone: -5,
      order: {
        lineItems: lineas.map(l => ({
          productName: l.producto.nombre,
          unitPrice: l.unitCents,
          quantity: l.cantidad,
          totalAmount: l.unitCents * l.cantidad,
          taxAmount: 0,
          productSKU: String(l.producto.id),
        })),
      },
    };

    if (cliente.nombre || cliente.telefono) {
      payload.order.billTo = {
        firstName: String(cliente.nombre || '').slice(0, 60),
        phoneNumber: String(cliente.telefono || '').slice(0, 30),
        country: 'EC',
      };
    }
    if (optionalParameter) payload.optionalParameter = optionalParameter;

    const phRes = await fetch('https://pay.payphonetodoesposible.com/api/button/Prepare', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await phRes.json().catch(() => ({}));
    if (!phRes.ok) {
      const motivo = (data && (data.message || data.error || data.errorDescription)) ||
        'PayPhone rechazó la solicitud' + (data && data.errorCode ? ` (código ${data.errorCode})` : '');
      return res.status(phRes.status).json({
        error: motivo,
        detalle: data,
      });
    }

    if (!data.payWithCard || !data.paymentId) {
      return res.status(502).json({ error: 'PayPhone no devolvió el enlace de pago', detalle: data });
    }

    return res.status(200).json({
      ok: true,
      paymentId: data.paymentId,
      payWithCard: data.payWithCard,
      payWithPayPhone: data.payWithPayPhone,
      clientTransactionId,
      total: totalCents / 100,
      items: lineas.map(l => ({ id: l.producto.id, nombre: l.producto.nombre, cantidad: l.cantidad, precio: l.producto.precio })),
    });
  } catch (err) {
    const status = err && err.status ? err.status : 500;
    return res.status(status).json({ error: String(err && err.message || err) });
  }
};
