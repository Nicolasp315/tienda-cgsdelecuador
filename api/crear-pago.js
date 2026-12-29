// api/crear-pago.js
// Prepara la transacción en PayPhone (Cajita de Pagos v3) y devuelve clientSecret.
// Variables de entorno requeridas en Vercel: PAYPHONE_TOKEN, PAYPHONE_STORE_ID

const fs = require('fs');
const path = require('path');

function leerProductos() {
  const candidatos = [
    path.join(__dirname, '..', 'public', 'productos.json'),
    path.join(process.cwd(), 'public', 'productos.json'),
    path.join(__dirname, 'productos.json'),
  ];
  for (const p of candidatos) {
    try { if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) {}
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

module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const token = process.env.PAYPHONE_TOKEN;
  const storeId = process.env.PAYPHONE_STORE_ID || process.env.STORE_ID;
  if (!token || !storeId) {
    return res.status(500).json({ error: 'Pago no configurado. Falta PAYPHONE_TOKEN o PAYPHONE_STORE_ID/STORE_ID en el servidor.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const productoId = String(body.productoId || '').trim();
    if (!productoId) return res.status(400).json({ error: 'Falta productoId' });

    const productos = leerProductos();
    const producto = productos.find(p => p.id === productoId);
    if (!producto) return res.status(404).json({ error: 'Producto no encontrado' });
    if (typeof producto.precio !== 'number' || producto.precio <= 0) {
      return res.status(400).json({ error: 'Este producto no tiene pago en línea disponible' });
    }

    // PayPhone espera montos en centavos (entero). $405.00 => 40500
    const montoCentavos = Math.round(producto.precio * 100);
    const clientTransactionId = `CGS-${producto.id}-${Date.now()}`.slice(0, 50);

    const payload = {
      amount: montoCentavos,
      amountWithoutTax: montoCentavos,
      amountWithTax: 0,
      tax: 0,
      service: 0,
      tip: 0,
      currency: 'USD',
      reference: `${producto.nombre} (${producto.presentacion || '20 L'}) - CGS Del Ecuador`,
      clientTransactionId,
      storeId,
      additionalData: producto.nombre,
    };

    // Endpoint Cajita de Pagos v3 (preparación)
    const phRes = await fetch('https://paymentbox.payphonetodoesposible.com/api/v2/payment-button-box/payment-intents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await phRes.json().catch(() => ({}));
    if (!phRes.ok) {
      return res.status(phRes.status).json({ error: 'PayPhone rechazó la solicitud', detalle: data });
    }

    return res.status(200).json({
      ok: true,
      clientSecret: data.clientSecret,
      paymentId: data.paymentId,
      clientTransactionId,
      producto: { id: producto.id, nombre: producto.nombre, precio: producto.precio, presentacion: producto.presentacion }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Error interno', detalle: String(err && err.message || err) });
  }
};
