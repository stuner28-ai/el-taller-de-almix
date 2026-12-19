/* ---------- Calculador de precios (calculador/): costo de producción, precio mínimo (Gate 4) y sugerido para ML y WhatsApp/IG ---------- */
const CALC_PAGE = 'calculador/index.html';
function renderCalculador() {
  const P = $('#calculador');
  if (P.dataset.ready) return;
  P.dataset.ready = '1';
  P.innerHTML = `<div class="hero"><div><h1>🧮 Calculador de precios</h1><p>Elegí la impresora (Snapmaker U1 o K1), subí la captura del slicer o cargá gramos y tiempo: te da el costo de producción, el precio mínimo que pasa el Gate 4 y el sugerido para Mercado Libre y WhatsApp/Instagram, con el desglose de cada peso.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${CALC_PAGE}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/quote">💲 Cotizador</a><a class="btn ghost" href="#/catalog">🛍️ Catálogo y tienda</a></div></div>
    <iframe id="calcFrame" src="${CALC_PAGE}" title="Calculador de precios" allow="clipboard-write" style="width:100%;min-height:900px;border:0;display:block;border-radius:14px;background:#0b1433"></iframe>`;
  const f = $('#calcFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(700, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
