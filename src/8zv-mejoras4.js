/* ============================== MEJORAS 4 ==============================
   1) Publicaciones de Mercado Libre unidas a productos del catálogo: las ventas traen costo, gramos y horas
      (ganancia real) y descuentan las unidades listas del stock.
   2) Recibo de pago para el cliente (imagen con tu logo, para mandar por WhatsApp).
   3) Preguntas de Mercado Libre sin responder, con respuestas rápidas guardadas. */

/* ---------- 1) Unir publicaciones con el catálogo ---------- */
const mlVinc = () => store.get('mlVinculos') || {};
function mlDatosProducto(p, n) {
  const s = typeof precioSugerido === 'function' ? precioSugerido(p) : null;
  return { costo: s ? Math.round(s.costo * n) : 0, gramos: Math.round((+p.gramos || 0) * n), horas: Math.round((+p.horas || 0) * n * 10) / 10 };
}
// completa costo/gramos/horas de un pedido de ML si todas sus publicaciones están unidas; con stock=true descuenta las unidades listas
function mlAplicarVinculo(o, stock, cat = store.get('catalog') || []) {
  if (!o.mlItems || !o.mlItems.length) return false;
  const v = mlVinc(), prods = o.mlItems.map(i => [i, cat.find(p => p.id === v[i.item])]);
  if (prods.some(([, p]) => !p)) return false;
  let costo = 0, gramos = 0, horas = 0;
  for (const [i, p] of prods) { const d = mlDatosProducto(p, +i.cant || 1); costo += d.costo; gramos += d.gramos; horas += d.horas; }
  if (!(+o.costo > 0) && costo > 0) o.costo = costo;
  if (!(+o.gramos > 0) && gramos > 0) o.gramos = gramos;
  if (!(+o.horas > 0) && horas > 0) o.horas = Math.round(horas * 10) / 10;
  if (stock && !o.stockDesc) {
    for (const [i, p] of prods) { const s = typeof stockOf === 'function' ? stockOf(p) : null; if (s !== null && s > 0) { p.stock = String(Math.max(0, s - (+i.cant || 1))); o.stockDesc = true; } }
  }
  return true;
}
const _mlvAP = mlVentaAPedido;
mlVentaAPedido = function (v) {
  const o = _mlvAP(v);
  o.mlItems = (v.items || []).filter(i => i.item).map(i => ({ item: i.item, titulo: i.titulo, cant: +i.cant || 1 }));
  const cat = store.get('catalog') || [];
  if (mlAplicarVinculo(o, o.estado !== 'cancelado', cat) && o.stockDesc) { saveList('catalog', cat); const low = cat.filter(p => typeof stockLow === 'function' && stockLow(p)); if (low.length) setTimeout(() => toast('⚠ Poco stock: ' + low.map(p => p.nombre).join(', ')), 1500); }
  return o;
};
function mlPublicaciones() { // todas las publicaciones vistas en ventas de ML
  const m = new Map(); for (const o of store.get('orders') || []) for (const i of o.mlItems || []) if (!m.has(i.item)) m.set(i.item, i.titulo); return [...m];
}
function mlUnirHTML() {
  const pubs = mlPublicaciones(); if (!pubs.length) return '';
  const v = mlVinc(), cat = (store.get('catalog') || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre)), sin = pubs.filter(([id]) => !v[id]).length;
  return `<details class="mlu"${sin ? ' open' : ''}><summary><b>🔗 Unir publicaciones con tu catálogo</b> ${sin ? `<span class="mlu-n">${sin} sin unir</span>` : '<span class="note">todas unidas ✔</span>'}</summary>
    <p class="note" style="margin:6px 0">Elegí qué producto es cada publicación: sus ventas traen costo, gramos y horas (ganancia real) y descuentan las unidades listas del stock. Se hace una sola vez.</p>
    ${pubs.map(([id, t]) => `<label class="mlu-f"><span>${esc(t || id)}</span><select data-mlu="${esc(id)}"><option value="">— sin unir —</option>${cat.map(p => `<option value="${esc(p.id)}"${v[id] === p.id ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>`).join('')}</details>`;
}
const _mlvDlg4 = mlVentasDlg;
mlVentasDlg = function () {
  _mlvDlg4(); const d = $('#mlvDlg'); if (!mlVentasCfg().conectado && !mlPublicaciones().length) return;
  const bt = d.querySelector('.b3cbtn');
  if (mlVentasCfg().conectado) bt.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ghost sm" data-mlpq>💬 Preguntas</button>');
  bt.insertAdjacentHTML('beforebegin', mlUnirHTML());
  d.onchange = e => {
    const id = e.target.dataset.mlu; if (id == null) return;
    const v = mlVinc(); if (e.target.value) v[id] = e.target.value; else delete v[id]; store.set('mlVinculos', v);
    const l = store.get('orders') || []; let n = 0; for (const o of l) if ((o.mlItems || []).some(i => i.item === id) && mlAplicarVinculo(o, false)) n++;
    if (n) saveList('orders', l); toast(e.target.value ? `Unida ✔${n ? ' · ' + n + ' venta' + (n > 1 ? 's' : '') + ' con costo' : ''}` : 'Desunida');
    const s = d.querySelector('.mlu-n'); const sin = mlPublicaciones().filter(([x]) => !mlVinc()[x]).length; if (s) s.textContent = sin ? sin + ' sin unir' : 'todas unidas ✔';
  };
  const oc = d.onclick; d.onclick = e => { if (e.target.closest('[data-mlpq]')) { d.close(); mlPreguntasDlg(); } else oc && oc(e); };
};

/* ---------- 2) Recibo de pago ---------- */
function reciboTexto(o) {
  const saldo = Math.max(0, (+o.precio || 0) - (+o.sena || 0));
  return `${Settings.brand || 'El taller de Almix'} · Recibo\n${o.cliente ? 'Cliente: ' + o.cliente + '\n' : ''}${o.producto} ×${o.cant || 1}\nTotal: ${money(o.precio)}\nPagado: ${money(o.sena || 0)}\n${saldo > 0 ? 'Saldo: ' + money(saldo) : 'Pagado en su totalidad ✔'}\n¡Gracias por tu compra!`;
}
async function reciboImagen(o) {
  const W = 900, pad = 56, cv = document.createElement('canvas'), x = cv.getContext('2d');
  const saldo = Math.max(0, (+o.precio || 0) - (+o.sena || 0)), fecha = today().split('-').reverse().join('/');
  const envolver = (t, max, font) => { x.font = font; const out = []; let l = ''; for (const w of String(t).split(/\s+/)) { const p = l ? l + ' ' + w : w; if (x.measureText(p).width > max && l) { out.push(l); l = w; } else l = p; } if (l) out.push(l); return out; };
  const prodL = envolver(o.producto || '', W - pad * 2 - (Math.max(0, (+o.precio || 0) - (+o.sena || 0)) <= 0 ? 250 : 0), '600 30px system-ui,sans-serif');
  cv.width = W; cv.height = 900 + prodL.length * 40;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, cv.height); x.fillStyle = '#ff6a3d'; x.fillRect(0, 0, W, 14);
  let y = 70;
  if (Settings.logo) { try { const im = await fbCargarImg(Settings.logo), h = 90, w = Math.min(260, im.naturalWidth * h / im.naturalHeight); x.drawImage(im, pad, y - 20, w, h); } catch { } }
  x.textAlign = 'right'; x.fillStyle = '#1d1f2b'; x.font = '800 40px system-ui,sans-serif'; x.fillText('RECIBO', W - pad, y + 20);
  x.font = '24px system-ui,sans-serif'; x.fillStyle = '#6b7080'; x.fillText(fecha, W - pad, y + 56); x.textAlign = 'left';
  y += 120; x.fillStyle = '#1d1f2b'; x.font = '800 30px system-ui,sans-serif'; x.fillText(Settings.brand || 'El taller de Almix', pad, y);
  if (o.cliente) { y += 46; x.font = '24px system-ui,sans-serif'; x.fillStyle = '#6b7080'; x.fillText('Cliente', pad, y); x.fillStyle = '#1d1f2b'; x.font = '600 28px system-ui,sans-serif'; x.fillText(o.cliente, pad + 110, y); }
  y += 40; x.strokeStyle = '#e3e5ec'; x.lineWidth = 2; x.beginPath(); x.moveTo(pad, y); x.lineTo(W - pad, y); x.stroke();
  y += 50; const yProd = y; x.fillStyle = '#1d1f2b'; x.font = '600 30px system-ui,sans-serif'; prodL.forEach(l => { x.fillText(l, pad, y); y += 40; });
  x.font = '24px system-ui,sans-serif'; x.fillStyle = '#6b7080'; x.fillText('Cantidad: ' + (o.cant || 1), pad, y); y += 30;
  y += 20; x.beginPath(); x.moveTo(pad, y); x.lineTo(W - pad, y); x.stroke(); y += 50;
  const fila = (a, b, fuerte, color) => { x.textAlign = 'left'; x.font = (fuerte ? '800 ' : '') + '28px system-ui,sans-serif'; x.fillStyle = '#1d1f2b'; x.fillText(a, pad, y); x.textAlign = 'right'; x.fillStyle = color || '#1d1f2b'; x.fillText(b, W - pad, y); y += 46; };
  fila('Total', money(o.precio), true); fila('Pagado', money(o.sena || 0)); fila('Saldo', money(saldo), true, saldo > 0 ? '#e63946' : '#1a7f45');
  x.textAlign = 'center';
  if (saldo <= 0) { x.save(); x.translate(W - pad - 115, yProd + 8); x.rotate(-0.2); x.strokeStyle = '#1a7f45'; x.lineWidth = 5; x.strokeRect(-110, -38, 220, 70); x.fillStyle = '#1a7f45'; x.font = '800 34px system-ui,sans-serif'; x.fillText('PAGADO', 0, 10); x.restore(); }
  y += 20; x.fillStyle = '#6b7080'; x.font = '24px system-ui,sans-serif'; x.fillText('¡Gracias por tu compra!' + (Settings.ig ? '  ·  @' + Settings.ig.replace(/^@/, '') : ''), W / 2, y);
  if (Settings.wa) { y += 34; x.fillText('WhatsApp ' + Settings.wa, W / 2, y); }
  const fin = document.createElement('canvas'); fin.width = W; fin.height = Math.min(cv.height, y + 40); // recortar (cambiar el alto borra el dibujo)
  fin.getContext('2d').drawImage(cv, 0, 0); return fin;
}
async function reciboDlg(id) {
  const o = (store.get('orders') || []).find(x => x.id === id); if (!o) return;
  let d = $('#recDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="recDlg" class="b3dlg mldlg"></dialog>'); d = $('#recDlg'); }
  d.innerHTML = '<p class="note">Armando el recibo…</p>'; if (!d.open) d.showModal();
  const cv = await reciboImagen(o), url = cv.toDataURL('image/png'), nombre = `recibo_${slug(o.cliente || 'cliente')}_${today()}.png`;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], nombre, { type: 'image/png' });
  const puede = navigator.canShare && navigator.canShare({ files: [file] }), tel = (o.contacto || '').replace(/\D/g, '');
  d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 8px">🧾 Recibo</h3><img src="${url}" alt="Recibo" style="width:100%;max-height:60vh;object-fit:contain;border:1px solid var(--line);border-radius:10px">
    <p class="note" style="margin:8px 0">${puede ? '«Compartir» lo manda como imagen (elegí WhatsApp).' : 'Descargalo y adjuntalo en WhatsApp, o mandá el texto.'}</p>
    <div class="b3cbtn">${tel ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(tel)}?text=${encodeURIComponent(reciboTexto(o))}">💬 Mandar el texto</a>` : ''}<button type="button" class="btn ghost sm" data-recd>⬇ Descargar</button>${puede ? '<button type="button" class="btn acc sm" data-recs>📤 Compartir</button>' : ''}<button class="btn ghost sm">Cerrar</button></div></form>`;
  d.onclick = async e => {
    if (e.target.closest('[data-recd]')) download(blob, nombre);
    if (e.target.closest('[data-recs]')) { try { await navigator.share({ files: [file], title: 'Recibo', text: reciboTexto(o) }); } catch { } }
  };
}
const _ordRec = renderOrders;
renderOrders = function () {
  _ordRec();
  document.querySelectorAll('#orders [data-wam]').forEach(b => { if (!b.previousElementSibling || !b.previousElementSibling.matches('[data-rec]')) b.insertAdjacentHTML('beforebegin', `<button class="ibtn" data-rec="${b.dataset.wam}" title="Recibo de pago para el cliente">🧾</button>`); });
};
document.addEventListener('click', e => { const b = e.target.closest('#orders [data-rec]'); if (b) { e.preventDefault(); reciboDlg(b.dataset.rec); } });

/* ---------- 3) Preguntas de Mercado Libre ---------- */
const ML_RESP_DEF = ['¡Hola! Sí, tenemos stock y lo despachamos en 24/48 h hábiles. ¡Saludos!', '¡Hola! Lo imprimimos a pedido: está listo en 3 a 5 días hábiles. ¡Saludos!', '¡Hola! Lo hacemos en varios colores: decinos cuál querés después de comprar y lo imprimimos así. ¡Saludos!', '¡Hola! Las medidas están en la descripción de la publicación. Cualquier duda, consultanos. ¡Saludos!'];
const mlResp = () => store.get('mlRespuestas') || ML_RESP_DEF;
async function mlPreguntasDlg() {
  let d = $('#mlpDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="mlpDlg" class="b3dlg mldlg"></dialog>'); d = $('#mlpDlg'); }
  d.innerHTML = '<p class="note">Buscando preguntas sin responder…</p>'; if (!d.open) d.showModal();
  const r = await mlPost('preguntas', { clave: mlClave() });
  if (!r.ok) { d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 8px">💬 Preguntas de Mercado Libre</h3><p>${esc(r.error || 'Mercado Libre no respondió')}</p><p class="note">Si dice que falta permiso, tildá <b>Preguntas</b> (lectura y escritura) en tu app de developers.mercadolibre.com.ar y volvé a conectar.</p><div class="b3cbtn"><button class="btn acc sm">Cerrar</button></div></form>`; return; }
  const qs = r.preguntas || [], hace = f => { const m = Math.round((Date.now() - new Date(f)) / 6e4); return m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
  const pinta = () => {
    const rs = mlResp();
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 4px">💬 Preguntas de Mercado Libre</h3>
      <p class="note" style="margin:0 0 10px">${qs.length ? `${qs.length} sin responder. Tocá una respuesta rápida para usarla y editala si hace falta.` : 'No tenés preguntas sin responder ✔'}</p>
      <div class="mlp-l">${qs.map(q => `<div class="box mlp" data-q="${q.id}"><small class="note">${q.titulo ? (q.link ? `<a href="${esc(q.link)}" target="_blank" rel="noopener">${esc(q.titulo)}</a>` : esc(q.titulo)) : esc(q.item)} · ${hace(q.fecha)}</small>
        <p style="margin:4px 0 8px"><b>${esc(q.texto)}</b></p>
        <div class="mlp-r">${rs.map((t, k) => `<button type="button" class="chip" data-mlr="${k}" title="${esc(t)}">${esc(t.slice(0, 38))}${t.length > 38 ? '…' : ''}</button>`).join('')}</div>
        <textarea rows="3" maxlength="2000" placeholder="Tu respuesta"></textarea>
        <div class="b3cbtn"><button type="button" class="btn ghost sm" data-mlg>⭐ Guardar como rápida</button><button type="button" class="btn acc sm" data-mls>Responder</button></div></div>`).join('')}</div>
      <details style="margin-top:8px"><summary class="note">Editar respuestas rápidas</summary><textarea id="mlpEd" rows="6" style="width:100%;margin-top:6px">${esc(rs.join('\n'))}</textarea><small class="note">Una por línea.</small></details>
      <div class="b3cbtn"><button class="btn ghost sm">Cerrar</button></div></form>`;
  };
  pinta();
  d.onchange = e => { if (e.target.id === 'mlpEd') { store.set('mlRespuestas', e.target.value.split('\n').map(s => s.trim()).filter(Boolean)); pinta(); } };
  d.onclick = async e => {
    const box = e.target.closest('.mlp'); if (!box) return; const ta = box.querySelector('textarea');
    const r1 = e.target.closest('[data-mlr]'); if (r1) { ta.value = mlResp()[+r1.dataset.mlr] || ''; ta.focus(); return; }
    if (e.target.closest('[data-mlg]')) { const t = ta.value.trim(); if (!t) return toast('Escribí la respuesta primero', true); const rs = mlResp(); if (!rs.includes(t)) { store.set('mlRespuestas', [...rs, t]); const v = ta.value; pinta(); d.querySelector(`.mlp[data-q="${box.dataset.q}"] textarea`).value = v; toast('Respuesta rápida guardada ✔'); } return; }
    const s = e.target.closest('[data-mls]'); if (!s) return;
    const t = ta.value.trim(); if (!t) return toast('Escribí la respuesta', true);
    s.disabled = true; s.textContent = 'Enviando…';
    const a = await mlPost('responder', { clave: mlClave(), id: +box.dataset.q, texto: t });
    if (!a.ok) { s.disabled = false; s.textContent = 'Responder'; return toast('Mercado Libre: ' + (a.error || 'no se pudo responder'), true); }
    const i = qs.findIndex(q => String(q.id) === box.dataset.q); if (i >= 0) qs.splice(i, 1);
    toast('Respondida ✔'); pinta();
  };
}

document.head.insertAdjacentHTML('beforeend', `<style>
.mlu{margin:0 0 12px;border:1px solid var(--line);border-radius:10px;padding:8px 10px}.mlu summary{cursor:pointer}.mlu-n{color:#e63946;font-weight:700;font-size:13px}
.mlu-f{display:grid;grid-template-columns:1fr 200px;gap:8px;align-items:center;margin:4px 0;font-size:14px}.mlu-f select{min-width:0}
.mlp-l{max-height:58vh;overflow:auto;display:grid;gap:10px}.mlp{padding:10px}.mlp textarea{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:6px;background:var(--bg);color:var(--ink)}
.mlp-r{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px}.mlp-r .chip{font-size:12px}
@media (max-width:600px){.mlu-f{grid-template-columns:1fr}}
</style>`);
