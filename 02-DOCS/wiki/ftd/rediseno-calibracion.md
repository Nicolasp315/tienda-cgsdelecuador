---
author: Nicolás P
branch: feat/rediseno-calibracion
status: done
updated: 2026-11-30
landed_as: "main@20a3cdd (#3 feat(ui): rediseno editorial v4.2, catalogo en WebP y CTA de WhatsApp como enlaces)"
---
# Rediseño visual "Calibración"

## Intent

Reemplazar el mundo visual por defecto del index (hero con degradado verde + tarjetas apiladas +
FAQ) por la **"Calibración"**: el index se recorre como una calibración numerada de aspersor
(1 medir suelo → 2 fijar dosis → 3 aplicar → 4 evaluar). Vale la pena porque la tesis de la
empresa es que la dosis sale de un dato medido, y el sitio hoy dice lo contrario: se ve igual que
cualquier landing agro.

Plan de origen: `C:\Users\nicol\.opencode\plan\rediseno-calibracion.md`.
Contrato de dirección completo ahí; no se duplica acá.

## Scope

**Dentro:** `public/index.html`, `public/productos.html`, `public/servicios.html`,
`public/bioestimulantes.html`, `public/styles.css`, `public/fonts/` (nuevo).

**Fuera, decidido por el usuario:**

- Arreglos de la cola abierta #3 (WhatsApp sin contexto), #10 (estado error/vacío sin CSS),
  #11 (nav de `bioestimulantes.html`). Solo visual.
- Fotos: sin `srcset`, sin optimización, sin reemplazo. Solo CSS/SVG.
- Unificación de los 4 bloques `<style>` inline.
- `public/script.js`: **no se toca**. El catálogo y la ficha se reestilan por clase CSS.
  Motivo: ahí viven seis arreglos P0/P2 ya verificados (modal correcto, scroll móvil, guard de
  `mousedown`, `aria-label` único, devolución de foco, focus trap).
- `public/productos.json` y los precios cargados a mano.

## Checklist

Cada línea con lo que probaría que está hecha.

- [x] **Rama creada.** Prueba: `git branch --show-current` → `feat/rediseno-calibracion`.
- [x] **Línea base del detector registrada.** Prueba: conteos por archivo antes de tocar nada.
- [x] **Fuentes auto-hospedadas.** `public/fonts/` con 6 woff2 + `@font-face` + `preload`.
      Prueba: los 3 subsets `latin` responden 200 servido por HTTP; ninguna petición sale a
      `fonts.gstatic.com`.
- [x] **Tokens de la placa.** `:root` con `placa`, `grabado`, `alarma`, `boquilla-*`, y los alias
      viejos mientras dure la migración. Prueba: detector sin `low-contrast` en ninguna página.
- [x] **Degradados eliminados.** Prueba: `grep -c linear-gradient public/styles.css` → 0.
- [x] **Primer viewport del index.** Banda en `placa`, tick, cuadrante SVG con la aguja en rojo,
      trío de estados, dos acciones. Prueba: render medido a 390×844 (sin overflow, CTA a 686 px).
- [x] **Interacción firma.** Los 4 pasos con el marcador barriendo. Prueba: con
      `prefers-reduced-motion: reduce` y sin `animation-timeline` el marcador queda en la posición
      final, sin animación (la regla vive dentro de `@supports` + `no-preference`).
- [x] **Componentes compartidos.** Botón grabado, tick, chip ISO con etiqueta de texto.
      Prueba: el chip comunica sin depender del color (WCAG 1.4.1) — cada boquilla lleva su código
      `01`–`04` y su nombre.
- [x] **Catálogo y ficha reestilados.** Prueba: `git diff --stat public/script.js` → vacío.
- [x] **Servicios y bioestimulantes.** Prueba: render de las dos páginas, con sus bloques `<style>`
      alineados al vocabulario de la placa.
- [x] **AA en las 4 páginas.** Contraste ≥4.5:1 texto y ≥3:1 componentes, targets ≥44×44, foco
      visible, landmarks, `aria-current`. Prueba: detector sin `low-contrast` en ninguna.
- [x] **Invariantes intactos.** 0 apariciones del claim de certificación; `certificad*` = 2 y ambas
      dentro de "courier certificada"; `productos.json` sin cambios.

## Evidence

**Rama y baseline (Fase 0).** `git branch --show-current` → `feat/rediseno-calibracion`.

Detector, contado del array JSON (el wrapper `.cmd` no propaga el exit code de forma fiable):

| Archivo | Hallazgos |
|---|---|
| `public/index.html` | 9 — 8 `side-tab`, 1 `cramped-padding` |
| `public/productos.html` | 3 — `side-tab` |
| `public/servicios.html` | 0 |
| `public/bioestimulantes.html` | 11 — 6 `border-accent-on-rounded`, 5 `side-tab` |
| `public/styles.css` | 3 — 2 `side-tab`, 1 `border-accent-on-rounded` |

Los totales (18 `side-tab`, 7 `border-accent-on-rounded`) coinciden con lo que declara
`AGENTS.md`, así que la línea base es confiable.

**Viabilidad de fuentes.** `fonts.googleapis.com/css2?family=Big+Shoulders+Display` responde 200
con un User-Agent de Chrome y sirve **woff2 variable** (`font-weight: 400 800`) partido en
subsets. Solo hacen falta `latin` (U+0000-00FF…) y `latin-ext` (cubre los diacríticos del
español). Se descarta el subset `vietnamese`.

### Cierre (verificado hoy)

**Detector, después.** 1 hallazgo en total, y es el que `AGENTS.md` deja fuera de alcance:

| Archivo | Antes | Después | Qué queda |
|---|---|---|---|
| `public/index.html` | 9 | **1** | `cramped-padding` en `productos-section` (fuera de alcance) |
| `public/productos.html` | 3 | **0** | — |
| `public/servicios.html` | 0 | **0** | — |
| `public/bioestimulantes.html` | 11 | **0** | — |
| `public/styles.css` | 3 | **0** | — |

Los `undersized-ui-text` que el rediseño introdujo (22 en el index) se corrigieron subiendo el
piso tipográfico de los rótulos a `0.75rem`/`0.8rem`; el piso del detector es 11 px. Los
`numbered-section-labels` (los `01/02/03` junto a los títulos de valor) se eliminaron. Los
`all-caps-body` se resolvieron sacando `text-transform: uppercase` de todo texto que puede
llegar a ser una frase larga (títulos, CTAs, respuestas de FAQ) y conservándolo solo en rótulos
cortos.

**Los dos `low-contrast` que quedaban eran reales, no falsos positivos:**
`#E4E9E5` (`.seccion-titulo__bajada`) sobre blanco en `@media print`, porque el navegador no
imprime fondos y el texto claro se quedaba sin su placa; y el mismo caso en `.hero-title`,
`.hero-cuerpo`, `.placa-serial`, `.boquilla` y `.seccion-titulo__titulo`. Los botones oscuros
(`.btn-cotizar-general`, `.btn-agregar`) dependían del fondo para su contraste. Todo eso se
cubre ahora con un bloque de impresión explícito.

**Medición real a 390×844** (iframe servido por HTTP, no `file://`):

| Página | Overflow | Texto < 11 px | Contraste < 4.5 | Otras medidas |
|---|---|---|---|---|
| `index.html` | no | 0 | 0 | CTA del hero a 686 px; pasos en 1 columna; 4 fichas del carrusel |
| `productos.html` | no | 0 | 0 | 9 tarjetas; precio `$255,00 por 20 L` en Martian Mono |
| `servicios.html` | no | 0 | 0 | sin overflow |
| `bioestimulantes.html` | no | 0 | 0 | retícula de beneficios con `gap: 1px` |

Único objetivo táctil bajo 44 px que era un control: el `<input>` del buscador (38 px), corregido
con `min-height: 44px`. El resto de los enlaces bajos son `display: inline` dentro de un párrafo,
cubiertos por la excepción 2.5.8 de WCAG 2.2 AA.

**Invariantes** (script `verificar_invariantes.py`, no queda en el repo): los 2 bloques JSON-LD
de `index.html` y los 2 de `productos.html` parsean; los 5 pares del `FAQPage` coinciden con los
`<h3>`/`<p>` visibles comparando el texto sin etiquetas (lo visible lleva `<strong>` y `<a>`, el
JSON-LD va en texto plano); `certificad*` aparece 2 veces en los 4 HTML y ambas dentro de
"courier certificada". `public/script.js` sin cambios (`git diff` vacío). `productos.json` sin
cambios.

**Emoji.** La dirección los rechaza. Se quitaron de los 4 HTML (incluidos los que el script de
pares sustitutos no alcanzaba: `✉️` U+2709 + U+FE0F y `⚙️` U+2699 + U+FE0F, que son BMP). Se
conserva `✕` (U+2715) del botón de cerrar la ficha: es un glifo de interfaz con `aria-label`,
no decoración.

**Bloques `<style>` en línea.** `AGENTS.md` deja fuera de alcance *unificarlos* (moverlos a
`styles.css`), y eso se respetó: siguen en cada HTML. Pero dos de ellos contradecían la dirección
y no se podían dejar:
`servicios.html` definía `border-radius: 12px` + `box-shadow` + `#2e7d32` (el verde viejo) →
pasó a borde hairline, sin radio ni sombra, y el nombre del servicio en `--grabado`;
`bioestimulantes.html` pisaba `.beneficios-grid` con `gap: 25px`, que borraba por completo el
grabado de 1 px → el override se eliminó y la retícula global vuelve a aplicar.
También se sacó la regla `.header` duplicada de los 4 HTML: ahora los cuatro leen la misma del
`styles.css` (fondo `#3F4A44`, borde 1 px negro). No es unificación — cada bloque conserva lo
suyo — es dejar de contradecir la hoja global.

## Cierre real

- El rediseño se commiteó y aterrizó en `main` como `20a3cdd` (#3). Incluye también las fuentes
  auto-hospedadas (`public/fonts/`, 6 woff2) y el cambio del catálogo a WebP.
- **Sesión 2026-11-30 (post-cierre, ya dentro de #3):** se aplicó la paleta verde opción D
  (`--placa-honda #2A762E`, banda más saturada, misma luz; neutrales recalibrados) y se re-trabajó
  el hero de `index.html` a pedido del usuario: la grilla de 2 columnas (herencia del cuadrante)
  se colapsó a 1 columna centrada (`.hero-cuerpo`), y el título se dejó en negro (`#000`) como
  prueba aceptada por el usuario. Texto secundario de la banda en blanco para cumplir AA y evitar
  `gray-on-color`. Contraste verificado en las 4 páginas: 0 fallas. Detector: `styles.css` 0,
  `productos` 0, `servicios` 0, `bioestimulantes` 0, `index` 1 (`cramped-padding` en
  `productos-section`, preexistente y fuera de alcance).
- Pendiente de decisión (no bug): el footer sigue en `#232B26` (no sigue al token de la banda).

## Hallazgos de revisión (reportados 2026-11-30, pendientes)

Revisión manual del usuario sobre el sitio. No se corrigieron en esta sesión; se registran acá
para trabajarlos. Los marcados "confirmado en código" se verificaron en el repo; los otros quedan
como reportados.

1. **[confirmado] Acentos rotos en las 7 fichas de producto (`public/producto/*.html`).** Los
   acentos fueron reemplazados por `?` (el reporte indica 21 por archivo), incluso en `<title>` y
   `<meta name="description">`. Ejemplos reales: `Abono org?nico bioestimulante`, `Cat?logo`,
   `Presentaci?n disponible`, `Composici?n`, `Aplicaci?n`, `seg?n tu cultivo`, `pa?s`. La página
   declara UTF-8; el daño está en el contenido guardado. Afecta las 7 fichas.
2. **[reportado, producción] Pasarela de pago en modo prueba.** "Pagar con tarjeta" abre Payphone
   con total marcado `(TEST)` y el enlace de pago vence (`Expired`). Indica credenciales sandbox;
   no cobraría en real. Confirmar credenciales/ambiente en el despliegue.
3. **[confirmado] Buscador: concordancia y conteo engañoso.** Con 1 resultado y término, el
   mensaje arma `que coinciden con "..."` para singular y plural (`public/script.js`, sufijo fijo),
   y el contador global anuncia "9 productos" aunque 2 entradas son servicios (`productos.json`:
   7 Cultivos + 2 Servicios). Ajustar pluralización y/o el sustantivo del conteo.
4. **[confirmado] Ortografía/tildes.** `index.html`: "raíces mas fuertes" (falta tilde en "más"),
   "Analisis Técnico Zamorano" (falta tilde en "Análisis"). `servicios.html`: "especializta"
   (debería ser "especialista").
5. **[confirmado] Enlace que se auto-referencia.** En `servicios.html`, "toma de muestras guiada"
   enlaza a `servicios.html` (la misma página), sin llevar a un ancla ni a otra página.
6. **[reportado, confirmar flujo] Campos de entrega del carrito poco claros.** Los campos
   Nombre/Teléfono/Provincia/Dirección/finca/Notas se envían a `/api/crear-pago`, pero no se
   incluyen en el mensaje de "Consultar o pedir por WhatsApp" y (según reporte) siguen visibles con
   el carrito vacío. Riesgo: el usuario cree que los datos viajan por WhatsApp y se pierden.
7. **[confirmado, matiz] Logo sin texto alternativo útil.** `img/logo.jpg` tiene `alt=""` en las
   4 páginas (vacío, no ausente). Como marca principal del header, conviene decidir: `alt="CGS Del
   Ecuador"` (informativo) o dejarlo decorativo a conciencia; hoy queda silencioso para lector de
   pantalla.
8. **[reportado, DNS] Dominio apex sin resolver.** `cgsdelcuador.com` (sin `www`) no resuelve; el
   sitio vivo es `www.cgsdelecuador.com`. Verificar redirección/DNS del apex hacia `www`.

## Next

- Priorizar la corrección de los hallazgos 1 y 4 (son visibles y dañan confianza: texto roto y
  faltas de ortografía en páginas públicas). El 1 requiere reescribir los textos con los acentos
  correctos (no "parchar" el `?`).
- Definir con el dueño: #3 WhatsApp con contexto completo (botón flotante + CTA genérico del
  catálogo siguen genéricos), #10 estilos de `.catalogo-estado--error/--vacio`, #11 nav de
  `bioestimulantes.html`, y si el footer adopta la banda verde.
- Confirmar en producción/despliegue: credenciales Payphone (hallazgo 2) y redirección del apex
  (hallazgo 8).
- Antes de cualquier commit nuevo: trabajar en una rama de feature (nunca en `main`) y no usar
  `git add -A` (hay estado local de herramientas en la raíz).
