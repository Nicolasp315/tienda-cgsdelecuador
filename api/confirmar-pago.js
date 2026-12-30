// api/confirmar-pago.js
// Confirma la transacción en PayPhone (obligatorio en la URL de respuesta).
// Variables de entorno requeridas en Vercel: PAYPHONE_TOKEN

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
  if (!token) return res.status(500).json({ error: 'Pago no configurado. Falta PAYPHONE_TOKEN en el servidor.' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const id = Number(body.id);
    const clientTxId = String(body.clientTxId || '').trim();
    if (!id || !clientTxId) return res.status(400).json({ error: 'Faltan parámetros id o clientTxId' });

    // Endpoint de confirmación (Botón de Pago)
    const phRes = await fetch('https://pay.payphonetodoesposible.com/api/button/V2/Confirm', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id, clientTxId })
    });

    const data = await phRes.json().catch(() => ({}));
    if (!phRes.ok) {
      return res.status(phRes.status).json({ error: 'No se pudo confirmar el pago', detalle: data });
    }

    // statusCode 3 = Approved según docs de PayPhone
    const tx = data.data || data;
    const aprobado = tx.statusCode === 3 || tx.transactionStatus === 'Approved';
    return res.status(200).json({ ok: true, aprobado, data });
  } catch (err) {
    return res.status(500).json({ error: 'Error interno', detalle: String(err && err.message || err) });
  }
};
