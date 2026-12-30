/* ==========================================================================
   CGS Del Ecuador - carrito de compra (localStorage) + pago PayPhone
   La fuente de precios es /productos.json en el servidor; este archivo solo
   guarda ids y cantidades en el navegador.
   ========================================================================== */

(function () {
'use strict';

const CLAVE_CARRITO = 'cgs_carrito_v1';
const WHATSAPP_CARRITO = '593963518696';

function leerCarrito() {
  try {
    const raw = localStorage.getItem(CLAVE_CARRITO);
    const datos = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(datos)) return [];
    return datos
      .filter(x => x && x.id && Number.isInteger(x.cantidad) && x.cantidad > 0)
      .map(x => ({ id: String(x.id), cantidad: Math.min(99, x.cantidad) }));
  } catch (e) {
    return [];
  }
}

function guardarCarrito(items) {
  try {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(items));
  } catch (e) {
    console.warn('No se pudo guardar el carrito:', e);
  }
  actualizarContadorCarrito();
  window.dispatchEvent(new CustomEvent('cgs:carrito', { detail: items }));
}

function agregarAlCarrito(id, cantidad = 1) {
  const items = leerCarrito();
  const existente = items.find(x => x.id === String(id));
  if (existente) existente.cantidad = Math.min(99, existente.cantidad + cantidad);
  else items.push({ id: String(id), cantidad: Math.min(99, cantidad) });
  guardarCarrito(items);
  return items;
}

function cambiarCantidadCarrito(id, cantidad) {
  const items = leerCarrito();
  const existente = items.find(x => x.id === String(id));
  if (!existente) return;
  if (cantidad <= 0) {
    guardarCarrito(items.filter(x => x.id !== String(id)));
  } else {
    existente.cantidad = Math.min(99, cantidad);
    guardarCarrito(items);
  }
}

function quitarDelCarrito(id) {
  guardarCarrito(leerCarrito().filter(x => x.id !== String(id)));
}

function vaciarCarrito() {
  guardarCarrito([]);
}

function formatearPrecio(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '';
  const [entero, decimales] = numero.toFixed(2).split('.');
  return `$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimales}`;
}

function actualizarContadorCarrito() {
  const total = leerCarrito().reduce((sum, x) => sum + x.cantidad, 0);
  document.querySelectorAll('[data-carrito-contador]').forEach(el => {
    el.textContent = String(total);
    el.hidden = total === 0;
  });
}

function asegurarEnlaceCarrito() {
  if (document.querySelector('[data-carrito-float]')) return;
  const enlace = document.createElement('a');
  enlace.href = '/carrito.html';
  enlace.className = 'carrito-float';
  enlace.setAttribute('data-carrito-float', '');
  enlace.setAttribute('aria-label', 'Ver carrito de compra');
  enlace.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
  const badge = document.createElement('span');
  badge.className = 'carrito-badge carrito-float__badge';
  badge.setAttribute('data-carrito-contador', '');
  badge.hidden = true;
  enlace.append(badge);
  document.body.append(enlace);
}

function mostrarAviso(texto) {
  let aviso = document.getElementById('cgs-aviso-carrito');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'cgs-aviso-carrito';
    aviso.className = 'carrito-aviso';
    aviso.setAttribute('role', 'status');
    aviso.setAttribute('aria-live', 'polite');
    document.body.append(aviso);
  }
  aviso.textContent = texto;
  aviso.classList.add('visible');
  clearTimeout(mostrarAviso._t);
  mostrarAviso._t = setTimeout(() => aviso.classList.remove('visible'), 2600);
}

function vincularAgregar() {
  document.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-agregar-carrito]');
    if (!boton) return;
    const id = boton.getAttribute('data-agregar-carrito');
    const nombre = boton.getAttribute('data-producto-nombre') || 'Producto';
    agregarAlCarrito(id, 1);
    mostrarAviso(`${nombre} agregado al carrito`);
  });
}

/* ---------------- Página del carrito ------------------------------------- */
let productosCarrito = [];

async function cargarCatalogoCarrito() {
  const respuesta = await fetch('/productos.json');
  if (!respuesta.ok) throw new Error('No se pudo cargar el catálogo');
  productosCarrito = await respuesta.json();
  return productosCarrito;
}

function productoPorId(id) {
  return productosCarrito.find(p => String(p.id) === String(id));
}

function renderizarCarrito() {
  const lista = document.getElementById('carritoLista');
  const resumen = document.getElementById('carritoResumen');
  const cajaPago = document.getElementById('carritoPago');
  if (!lista || !resumen) return;

  const items = leerCarrito().map(x => ({ ...x, producto: productoPorId(x.id) })).filter(x => x.producto);
  if (cajaPago) cajaPago.innerHTML = '';

  if (items.length === 0) {
    lista.innerHTML = '<p class="carrito-vacio">Tu carrito está vacío. <a href="/productos.html">Ver catálogo</a></p>';
    resumen.innerHTML = '';
    return;
  }

  lista.textContent = '';
  resumen.textContent = '';
  let total = 0;

  items.forEach(({ id, cantidad, producto }) => {
    const subtotal = Number(producto.precio || 0) * cantidad;
    total += subtotal;

    const fila = document.createElement('div');
    fila.className = 'carrito-fila';
    fila.setAttribute('data-fila-id', id);

    const img = document.createElement('img');
    img.className = 'carrito-fila__img';
    img.src = producto.imagen || '/img/placeholder.svg';
    img.alt = producto.nombre || '';
    img.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'carrito-fila__info';
    const titulo = document.createElement('h2');
    titulo.textContent = producto.nombre || '';
    const detalle = document.createElement('p');
    detalle.textContent = [producto.presentacion, formatearPrecio(producto.precio) + ' c/u'].filter(Boolean).join(' · ');
    const subtotalEl = document.createElement('p');
    subtotalEl.className = 'carrito-fila__subtotal';
    subtotalEl.textContent = 'Subtotal: ' + formatearPrecio(subtotal);
    info.append(titulo, detalle, subtotalEl);

    const controles = document.createElement('div');
    controles.className = 'carrito-fila__controles';
    const menos = document.createElement('button');
    menos.type = 'button';
    menos.className = 'carrito-cant-btn';
    menos.textContent = '−';
    menos.setAttribute('aria-label', `Quitar una unidad de ${producto.nombre}`);
    menos.addEventListener('click', () => cambiarCantidadCarrito(id, cantidad - 1));

    const cantidadEl = document.createElement('span');
    cantidadEl.className = 'carrito-cant';
    cantidadEl.textContent = String(cantidad);

    const mas = document.createElement('button');
    mas.type = 'button';
    mas.className = 'carrito-cant-btn';
    mas.textContent = '+';
    mas.setAttribute('aria-label', `Agregar una unidad de ${producto.nombre}`);
    mas.addEventListener('click', () => cambiarCantidadCarrito(id, cantidad + 1));

    const quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'carrito-quitar';
    quitar.textContent = 'Eliminar';
    quitar.setAttribute('aria-label', `Eliminar ${producto.nombre} del carrito`);
    quitar.addEventListener('click', () => quitarDelCarrito(id));

    controles.append(menos, cantidadEl, mas, quitar);
    fila.append(img, info, controles);
    lista.append(fila);
  });

  const resumenTotal = document.createElement('p');
  resumenTotal.className = 'carrito-total';
  resumenTotal.innerHTML = '<strong>Total:</strong> ' + formatearPrecio(total);

  const nota = document.createElement('p');
  nota.className = 'ficha-nota';
  nota.textContent = 'El envío se coordina por WhatsApp una vez confirmado el pago.';

  const botonPagar = document.createElement('button');
  botonPagar.type = 'button';
  botonPagar.className = 'btn-cotizar-general ficha-cta ficha-cta--pago';
  botonPagar.id = 'btn-pagar-carrito';
  botonPagar.textContent = 'Pagar con tarjeta (' + formatearPrecio(total) + ')';
  botonPagar.addEventListener('click', iniciarPagoCarrito);

  const estado = document.createElement('p');
  estado.className = 'ficha-nota';
  estado.id = 'pago-estado-msg';
  estado.setAttribute('aria-live', 'polite');

  const wa = document.createElement('a');
  const mensaje = '¡Hola! Quiero hacer este pedido en CGS Del Ecuador:\n' +
    items.map(x => `- ${x.cantidad}x ${x.producto.nombre}${x.producto.presentacion ? ' (' + x.producto.presentacion + ')' : ''}`).join('\n') +
    `\nTotal productos: ${formatearPrecio(total)}. ¿Cómo coordinamos el envío?`;
  wa.className = 'btn-cotizar-general ficha-cta ficha-cta--secundario';
  wa.href = `https://wa.me/${WHATSAPP_CARRITO}?text=${encodeURIComponent(mensaje)}`;
  wa.target = '_blank';
  wa.rel = 'noopener noreferrer';
  wa.textContent = 'Consultar o pedir por WhatsApp';

  resumen.append(resumenTotal, nota, botonPagar, estado, wa);
}

function leerCampo(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function leerCliente() {
  return {
    nombre: leerCampo('clienteNombre'),
    telefono: leerCampo('clienteTelefono'),
    provincia: leerCampo('clienteProvincia'),
    direccion: leerCampo('clienteDireccion'),
    notas: leerCampo('clienteNotas'),
  };
}

async function leerRespuestaSegura(respuesta) {
  const texto = await respuesta.text();
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error(respuesta.ok
      ? 'El servidor devolvió una respuesta inválida.'
      : `Error del servidor (HTTP ${respuesta.status}): ${texto.slice(0, 120)}`);
  }
}

async function iniciarPagoCarrito() {
  const btn = document.getElementById('btn-pagar-carrito');
  const msg = document.getElementById('pago-estado-msg');
  const box = document.getElementById('carritoPago');
  if (!btn || !msg || !box) return;

  const items = leerCarrito();
  if (!items.length) {
    msg.textContent = 'Tu carrito está vacío.';
    return;
  }

  btn.disabled = true;
  msg.textContent = 'Preparando el pago seguro...';
  box.innerHTML = '';

  try {
    const respuesta = await fetch('/api/crear-pago', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, cliente: leerCliente() })
    });
    const data = await leerRespuestaSegura(respuesta);
    if (!respuesta.ok || !data.payWithCard) {
      throw new Error(data.error || (data.detalle && data.detalle.message) || 'No se pudo iniciar el pago.');
    }
    msg.textContent = 'Abriendo el formulario seguro de PayPhone...';
    window.location.assign(data.payWithCard);
  } catch (error) {
    console.error('Error iniciando pago:', error);
    msg.textContent = 'No se pudo iniciar el pago. ' + (error && error.message ? error.message : '') +
      '. También puedes coordinar el pedido por WhatsApp.';
    btn.disabled = false;
  }
}

async function iniciarPaginaCarrito() {
  try {
    await cargarCatalogoCarrito();
    renderizarCarrito();
  } catch (error) {
    const lista = document.getElementById('carritoLista');
    if (lista) lista.textContent = 'No se pudo cargar el catálogo. Recarga la página.';
  }
  window.addEventListener('cgs:carrito', renderizarCarrito);
}

function iniciarCarrito() {
  asegurarEnlaceCarrito();
  actualizarContadorCarrito();
  vincularAgregar();
  if (document.getElementById('carritoLista')) iniciarPaginaCarrito();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarCarrito);
} else {
  iniciarCarrito();
}

})();
