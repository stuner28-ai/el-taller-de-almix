/* ============================== MEJORAS 5 ==============================
   1) Cobros pendientes: al entregar con saldo te pregunta si te pagaron; si no, queda «debe» y aparece en el Inicio.
   2) Gastos fijos que se repiten: se anotan solos en Caja cada mes (y te pide confirmar el monto).
   3) Meta del mes: punto de equilibrio con tus gastos fijos y tu margen; barra de avance en Inicio y Caja.
   4) Subir todos los precios de una (por %, por categoría, con vista previa y deshacer).
   5) Foto del pedido terminado: sacarla, mandarla al cliente y pasarla al catálogo.
   6) Envíos de Mercado Libre: límite de despacho (aviso en el Inicio) y etiqueta en PDF. */

const pct0 = n => Math.round(n) + '%';
const fechaCorta = f => f ? String(f).slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '';

/* ---------- 1) Cobros pendientes ---------- */
const saldoDe = o => Math.max(0, (+o.precio || 0) - (+o.sena || 0));
const deudas = () => (store.get('orders') || []).filter(o => o.estado === 'entregado' && o.debe && saldoDe(o) > 0);
const _svDeuda = saveList;
saveList = function (k, v) {
  if (k !== 'orders' || !Array.isArray(v)) return _svDeuda(k, v);
  const prev = new Map((store.get('orders') || []).map(o => [o.id, o.estado])), ok = _svDeuda(k, v); if (!ok) return ok;
  const nuevos = v.filter(o => o.estado === 'entregado' && prev.has(o.id) && prev.get(o.id) !== 'entregado' && !o.mlId && saldoDe(o) > 0 && o.debe == null);
  if (nuevos.length) setTimeout(() => {
    const l = store.get('orders') || [];
    for (const n of nuevos) { const o = l.find(x => x.id === n.id); if (!o) continue;
      if (confirm(`${o.cliente || 'El cliente'} · ${o.producto}\n¿Te pagó el saldo de ${money(saldoDe(o))}?\n\nAceptar = sí, me pagó · Cancelar = me lo debe`)) { o.sena = +o.precio || 0; o.debe = false; }
      else { o.debe = true; toast(`Anotado: ${o.cliente || 'el cliente'} te debe ${money(saldoDe(o))}. Lo vas a ver en el Inicio.`); } }
    _svDeuda('orders', l); if (location.hash.startsWith('#/orders')) renderOrders();
  }, 150);
  return ok;
};
function deudaPagada(id) { const l = store.get('orders') || [], o = l.find(x => x.id === id); if (!o) return; o.sena = +o.precio || 0; o.debe = false; saveList('orders', l); toast('Cobrado ✔'); }
const deudaTexto = o => `¡Hola${o.cliente ? ' ' + o.cliente.split(' ')[0] : ''}! Te escribo de ${Settings.brand || 'El taller de Almix'} por el saldo de ${money(saldoDe(o))} de «${o.producto}». ¿Cuándo te queda cómodo pasarlo? ¡Gracias!`;
function deudasHTML() {
  const d = deudas(); if (!d.length) return '';
  const tot = d.reduce((a, o) => a + saldoDe(o), 0);
  return `<div class="box in-deu"><h3>💰 Te deben ${money(tot)} <small class="note">pedidos entregados sin cobrar el saldo</small></h3>
    ${d.slice(0, 8).map(o => `<div class="in-segit"><span><b>${esc(o.cliente || 'Sin nombre')}</b> · ${esc(o.producto)} · <b>${money(saldoDe(o))}</b> <small class="note">entregado ${fechaCorta(o.entregado || o.entrega)}${o.recordado ? ' · ya le recordaste' : ''}</small></span>
      <span>${waNum(o.contacto) ? `<a class="btn acc sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(o.contacto)}?text=${encodeURIComponent(deudaTexto(o))}" data-deur="${o.id}">💬 Recordar</a>` : ''}<button type="button" class="btn ghost sm" data-deurec="${o.id}" title="Recibo">💵</button><button type="button" class="btn ghost sm" data-deup="${o.id}">✔ Me pagó</button></span></div>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-deur],[data-deurec],[data-deup]'); if (!t) return;
  if (t.dataset.deup) { deudaPagada(t.dataset.deup); renderInicio(); }
  if (t.dataset.deurec) reciboDlg(t.dataset.deurec);
  if (t.dataset.deur) { const l = store.get('orders') || [], o = l.find(x => x.id === t.dataset.deur); if (o) { o.recordado = today(); saveList('orders', l); setTimeout(renderInicio, 400); } }
});

/* ---------- 2) Gastos fijos que se repiten ---------- */
if (!GASTO_CATS.some(c => c[0] === 'fijos')) GASTO_CATS.splice(GASTO_CATS.length - 1, 0, ['fijos', '🏠 Alquiler y servicios']);
const FIJO_FIELDS = [{ k: 'concepto', label: 'Concepto (alquiler, luz, internet, monotributo…)', req: true }, { k: 'monto', label: 'Monto aproximado por mes', t: 'num', v: 0, half: true, req: true }, { k: 'dia', label: 'Día del mes en que se paga', t: 'num', v: 10, half: true }, { k: 'cat', label: 'Categoría', t: 'sel', opts: GASTO_CATS, v: 'fijos' }];
const gastosFijos = () => store.get('gastosFijos') || [];
function fijosAplicar() {
  const mes = today().slice(0, 7), dia = +today().slice(8, 10), g = store.get('gastos') || []; let n = 0;
  for (const f of gastosFijos()) {
    if (dia < Math.max(1, Math.min(28, +f.dia || 1))) continue;
    if (g.some(x => x.fijoId === f.id && (x.fecha || '').startsWith(mes))) continue;
    g.push({ id: uid(), fecha: mes + '-' + String(Math.max(1, Math.min(28, +f.dia || 1))).padStart(2, '0'), monto: +f.monto || 0, concepto: f.concepto, cat: f.cat || 'fijos', fijoId: f.id, revisar: true }); n++;
  }
  if (n) saveList('gastos', g); return n;
}
function fijosHTML() {
  const fs = gastosFijos(), mes = today().slice(0, 7), rev = (store.get('gastos') || []).filter(g => g.revisar && (g.fecha || '').startsWith(mes));
  return `<div class="box mj-fijos" style="margin-top:18px"><h3>🔁 Gastos fijos <small class="note">se anotan solos cada mes el día que elegís</small></h3>
    ${rev.length ? `<div class="mj-rev"><b>Confirmá los montos de este mes:</b>${rev.map(g => `<label class="mj-revf"><span>${esc(g.concepto)}</span><input type="number" min="0" value="${+g.monto || 0}" data-grev="${g.id}"><button type="button" class="ibtn" data-gok="${g.id}" title="Está bien">✔</button></label>`).join('')}</div>` : ''}
    ${fs.length ? `<table class="tbl" style="box-shadow:none"><tr><th>Concepto</th><th>Día</th><th style="text-align:right">Monto</th><th></th></tr>${fs.map(f => `<tr><td>${esc(f.concepto)}</td><td>${+f.dia || 1}</td><td style="text-align:right">${money(f.monto)}</td><td style="white-space:nowrap"><button class="ibtn" data-fed="${f.id}" title="Editar">✏️</button><button class="ibtn" data-fdel="${f.id}" title="Borrar">🗑</button></td></tr>`).join('')}
      <tr><td colspan="2"><b>Total por mes</b></td><td style="text-align:right"><b>${money(fs.reduce((a, f) => a + (+f.monto || 0), 0))}</b></td><td></td></tr></table>` : '<p class="note">Cargá lo que pagás todos los meses (alquiler, luz, internet, monotributo, publicidad) y se anota solo.</p>'}
    <button type="button" class="btn ghost sm" id="fNew" style="margin-top:8px">＋ Gasto fijo</button></div>`;
}

/* ---------- 3) Meta del mes ---------- */
function metaCalc() {
  const mes = today().slice(0, 7), orders = (store.get('orders') || []).filter(o => o.estado !== 'cancelado');
  let fijos = gastosFijos().reduce((a, f) => a + (+f.monto || 0), 0), deFijos = fijos > 0;
  if (!fijos) { // sin gastos fijos cargados: promedio de lo anotado en Caja los 3 meses anteriores (sin filamento)
    const g = store.get('gastos') || [], ms = [1, 2, 3].map(k => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); return d.toISOString().slice(0, 7); });
    fijos = Math.round(g.filter(x => x.cat !== 'filamento' && ms.some(m => (x.fecha || '').startsWith(m))).reduce((a, x) => a + (+x.monto || 0), 0) / 3);
  }
  const hace90 = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), conCosto = orders.filter(o => +o.costo > 0 && +o.precio > 0 && orderDate(o) >= hace90);
  const ventas90 = conCosto.reduce((a, o) => a + (+o.precio), 0), margen = ventas90 > 0 ? Math.max(0.05, Math.min(0.95, conCosto.reduce((a, o) => a + (+o.precio - +o.costo), 0) / ventas90)) : 0.5;
  const equilibrio = fijos > 0 ? Math.round(fijos / margen) : 0, manual = +store.get('metaMes') || 0, meta = manual || equilibrio;
  const vendido = orders.filter(o => orderDate(o).startsWith(mes)).reduce((a, o) => a + (+o.precio || 0), 0);
  const fin = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate(), quedan = Math.max(1, fin - +today().slice(8, 10) + 1);
  return { fijos, deFijos, margen, margenReal: conCosto.length > 0, equilibrio, manual, meta, vendido, pct: meta ? vendido / meta * 100 : 0, falta: Math.max(0, meta - vendido), quedan };
}
function metaHTML(enCaja) {
  const m = metaCalc();
  if (!m.meta) return enCaja ? `<div class="box mj-meta"><h3>🎯 Meta del mes</h3><p class="note">Cargá tus gastos fijos acá abajo (o poné una meta a mano) y te calculo cuánto tenés que vender para no perder plata. <label>Meta a mano: <input type="number" min="0" step="1000" value="" data-meta style="width:110px"></label></p></div>` : '';
  const col = m.pct >= 100 ? '#2a9d8f' : m.pct >= 60 ? '#e9a23b' : '#e63946';
  return `<div class="box mj-meta"><h3>🎯 Meta del mes <small class="note">${m.manual ? 'puesta a mano' : 'punto de equilibrio'}</small></h3>
    <div class="mj-bar"><i style="width:${Math.min(100, m.pct)}%;background:${col}"></i></div>
    <p style="margin:6px 0 0">Vendiste <b>${money(m.vendido)}</b> de <b>${money(m.meta)}</b> (${pct0(m.pct)}). ${m.falta > 0 ? `Faltan <b>${money(m.falta)}</b> en ${m.quedan} día${m.quedan > 1 ? 's' : ''} (≈ ${money(Math.ceil(m.falta / m.quedan))} por día).` : '<b>¡Meta cumplida! 🎉</b>'}</p>
    ${enCaja ? `<p class="note" style="margin:6px 0 0">Gastos fijos ${money(m.fijos)}${m.deFijos ? '' : ' (promedio de lo anotado, sin filamento)'} ÷ margen ${pct0(m.margen * 100)}${m.margenReal ? ' (de tus pedidos con costo, últimos 90 días)' : ' (estimado: cargá costos en tus pedidos)'} = <b>${money(m.equilibrio)}</b> para no perder plata. Meta a mano: <input type="number" min="0" step="1000" value="${m.manual || ''}" placeholder="automática" data-meta style="width:110px"></p>` : ''}</div>`;
}
document.addEventListener('change', e => { if (e.target.matches('[data-meta]')) { store.set('metaMes', Math.max(0, +e.target.value || 0)); renderCaja(); } });

/* Caja: gastos fijos y meta */
const _cajaM5 = renderCaja;
renderCaja = function () {
  if (fijosAplicar()) toast('Anoté tus gastos fijos del mes: confirmá los montos ✔');
  _cajaM5();
  const C = $('#caja'), q = C && C.querySelector('.qgrid'); if (!q) return;
  q.insertAdjacentHTML('beforebegin', metaHTML(true)); q.insertAdjacentHTML('afterend', fijosHTML());
  const F = C.querySelector('.mj-fijos'), guardar = l => { store.set('gastosFijos', l); renderCaja(); };
  $('#fNew').onclick = async () => { const f = await formDialog('Gasto fijo', FIJO_FIELDS, {}); if (f) guardar([...gastosFijos(), { ...f, monto: +f.monto || 0, dia: Math.max(1, Math.min(28, +f.dia || 1)), id: uid() }]); };
  F.onclick = async e => {
    const ed = e.target.closest('[data-fed]'), del = e.target.closest('[data-fdel]'), ok = e.target.closest('[data-gok]'), l = gastosFijos();
    if (ed) { const i = l.findIndex(x => x.id === ed.dataset.fed), f = await formDialog('Editar gasto fijo', FIJO_FIELDS, l[i]); if (f) { l[i] = { ...l[i], ...f, monto: +f.monto || 0, dia: Math.max(1, Math.min(28, +f.dia || 1)) }; guardar(l); } }
    if (del && confirm('¿Dejar de anotar este gasto fijo? Lo ya anotado queda en Caja.')) guardar(l.filter(x => x.id !== del.dataset.fdel));
    if (ok) { const g = store.get('gastos') || [], x = g.find(y => y.id === ok.dataset.gok); if (x) { delete x.revisar; saveList('gastos', g); renderCaja(); } }
  };
  F.onchange = e => { const id = e.target.dataset.grev; if (!id) return; const g = store.get('gastos') || [], x = g.find(y => y.id === id); if (x) { x.monto = Math.max(0, +e.target.value || 0); delete x.revisar; saveList('gastos', g); renderCaja(); toast('Monto actualizado ✔'); } };
};
setTimeout(() => { if (!(typeof CUSTOMER !== 'undefined' && CUSTOMER) && fijosAplicar()) toast('Anoté tus gastos fijos del mes en Caja: confirmá los montos'); }, 3000);

/* ---------- 4) Subir todos los precios ---------- */
function redondearPrecio(v) { const red = +(cotCfg().roundTo) || 0; return red > 0 ? Math.ceil(v / red) * red : Math.round(v); }
function preciosDlg() {
  let d = $('#preDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="preDlg" class="b3dlg mldlg"></dialog>'); d = $('#preDlg'); }
  const cats = [...new Set((store.get('catalog') || []).map(p => p.cat).filter(Boolean))].sort(), ult = store.get('aumentoUltimo');
  let pct = 10, cat = '';
  const pinta = () => {
    const l = (store.get('catalog') || []).filter(p => +p.precio > 0 && (!cat || p.cat === cat));
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 6px">📈 Subir precios</h3>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 8px"><label>Subir <input type="number" step="1" value="${pct}" data-pp style="width:70px"> %</label>
      <label>de <select data-pc><option value="">todo el catálogo</option>${cats.map(c => `<option${c === cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
      <p class="note" style="margin:0 0 6px">${+(cotCfg().roundTo) > 0 ? `Se redondea para arriba a múltiplos de ${money(+cotCfg().roundTo)} (como en tus presupuestos).` : 'Se redondea al peso.'} Para bajar, poné un número negativo.</p>
      <div style="max-height:46vh;overflow:auto"><table class="tbl" style="box-shadow:none"><tr><th>Producto</th><th style="text-align:right">Hoy</th><th style="text-align:right">Queda</th></tr>
      ${l.map(p => `<tr><td>${esc(p.nombre)}</td><td style="text-align:right">${money(p.precio)}</td><td style="text-align:right"><b>${money(redondearPrecio(p.precio * (1 + pct / 100)))}</b></td></tr>`).join('') || '<tr><td colspan="3" class="note">No hay productos con precio.</td></tr>'}</table></div>
      <div class="b3cbtn">${ult ? `<button type="button" class="btn ghost sm" data-pu>↩ Deshacer el del ${fechaCorta(ult.fecha)}</button>` : ''}<button class="btn ghost sm">Cancelar</button><button type="button" class="btn acc sm" data-pa${l.length && pct ? '' : ' disabled'}>Aplicar a ${l.length}</button></div></form>`;
  };
  pinta();
  d.onchange = e => { if (e.target.matches('[data-pp]')) { pct = Math.max(-90, Math.min(300, +e.target.value || 0)); pinta(); } if (e.target.matches('[data-pc]')) { cat = e.target.value; pinta(); } };
  d.onclick = e => {
    if (e.target.closest('[data-pa]')) {
      const l = store.get('catalog') || [], antes = {};
      for (const p of l) if (+p.precio > 0 && (!cat || p.cat === cat)) { antes[p.id] = +p.precio; p.precio = redondearPrecio(+p.precio * (1 + pct / 100)); }
      if (saveList('catalog', l)) { store.set('aumentoUltimo', { fecha: today(), pct, antes }); toast(`Precios actualizados: ${Object.keys(antes).length} producto${Object.keys(antes).length > 1 ? 's' : ''} ✔`); d.close(); renderCatalog(); }
    }
    if (e.target.closest('[data-pu]')) {
      const u = store.get('aumentoUltimo'), l = store.get('catalog') || []; if (!u) return;
      for (const p of l) if (u.antes[p.id] != null) p.precio = u.antes[p.id];
      if (saveList('catalog', l)) { store.set('aumentoUltimo', null); toast('Precios anteriores restaurados ✔'); d.close(); renderCatalog(); }
    }
  };
  if (!d.open) d.showModal();
}
const _catM5 = renderCatalog;
renderCatalog = function () {
  _catM5(); const h = $('#catalog .hero > div:last-child'); if (!h || $('#cSubir') || !(store.get('catalog') || []).length) return;
  h.insertAdjacentHTML('afterbegin', '<button class="btn ghost" id="cSubir" title="Subir todos los precios un porcentaje">📈 Subir precios</button>');
  $('#cSubir').onclick = preciosDlg;
};

/* ---------- 5) Foto del pedido terminado ---------- */
const leerArchivo = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(f); });
function fotoElegir(id) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return;
    try { const data = await resizeImage(await leerArchivo(f), 1200); await IDB.set('fin:' + id, data); const l = store.get('orders') || [], o = l.find(x => x.id === id); if (o) { o.fotoFin = true; saveList('orders', l); } fotoDlg(id); if (location.hash.startsWith('#/orders')) renderOrders(); }
    catch { toast('No pude leer esa foto', true); } };
  i.click();
}
async function fotoDlg(id) {
  const o = (store.get('orders') || []).find(x => x.id === id); if (!o) return;
  const data = await IDB.get('fin:' + id); if (!data) return fotoElegir(id);
  let d = $('#finDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="finDlg" class="b3dlg mldlg"></dialog>'); d = $('#finDlg'); }
  const blob = await (await fetch(data)).blob(), file = new File([blob], `pedido_${slug(o.cliente || 'listo')}.jpg`, { type: 'image/jpeg' }), puede = navigator.canShare && navigator.canShare({ files: [file] });
  const txt = `¡Hola${o.cliente ? ' ' + o.cliente.split(' ')[0] : ''}! Tu pedido «${o.producto}» ya está listo 🎉${saldoDe(o) > 0 ? ` Queda un saldo de ${money(saldoDe(o))}.` : ''} ¿Coordinamos la entrega?`;
  const cat = (store.get('catalog') || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 8px">📸 ${esc(o.producto)}</h3><img src="${data}" alt="" style="width:100%;max-height:52vh;object-fit:contain;border-radius:10px;background:#f4f5f8">
    <div class="b3cbtn" style="flex-wrap:wrap">${waNum(o.contacto) ? `<a class="btn acc sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(o.contacto)}?text=${encodeURIComponent(txt)}">💬 Avisar que está listo</a>` : ''}${puede ? '<button type="button" class="btn ghost sm" data-fs>📤 Compartir la foto</button>' : ''}<button type="button" class="btn ghost sm" data-fd>⬇ Descargar</button><button type="button" class="btn ghost sm" data-fc>🔄 Cambiar</button></div>
    ${cat.length ? `<p class="note" style="margin:10px 0 4px">Usar esta foto en el catálogo:</p><div style="display:flex;gap:6px"><select data-fp style="flex:1"><option value="">— elegí el producto —</option>${cat.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}${p.img ? ' (ya tiene foto)' : ''}</option>`).join('')}</select><button type="button" class="btn ghost sm" data-fu>🛍 Usar</button></div>` : ''}
    <p class="note" style="margin:8px 0 0">${puede ? 'WhatsApp no deja adjuntar la foto desde un link: mandá el aviso y después «Compartir la foto».' : 'WhatsApp no deja adjuntar la foto desde un link: descargala y adjuntala en el chat.'}</p>
    <div class="b3cbtn"><button class="btn ghost sm">Cerrar</button></div></form>`;
  d.onclick = async e => {
    if (e.target.closest('[data-fs]')) { try { await navigator.share({ files: [file], text: txt }); } catch { } }
    if (e.target.closest('[data-fd]')) download(blob, file.name);
    if (e.target.closest('[data-fc]')) { d.close(); fotoElegir(id); }
    if (e.target.closest('[data-fu]')) { const pid = d.querySelector('[data-fp]').value; if (!pid) return toast('Elegí el producto', true);
      const l = store.get('catalog') || [], p = l.find(x => x.id === pid); if (!p) return; if (p.img && !confirm(`"${p.nombre}" ya tiene foto. ¿Reemplazarla?`)) return;
      p.img = await resizeImage(data, 560); if (saveList('catalog', l)) toast('Foto puesta en el catálogo ✔'); }
  };
  if (!d.open) d.showModal();
}

/* ---------- 6) Envíos de Mercado Libre ---------- */
const _mlvAP5 = mlVentaAPedido;
mlVentaAPedido = function (v) { const o = _mlvAP5(v); if (v.envio) o.mlEnvio = String(v.envio); return o; };
async function mlEnviosActualizar() {
  const l = store.get('orders') || [], act = l.filter(o => o.mlId && o.mlEnvio && !['entregado', 'cancelado'].includes(o.estado)).slice(0, 30); if (!act.length) return 0;
  const d = await mlPost('envios', { clave: mlClave(), ids: act.map(o => o.mlEnvio) }); if (!d.ok) return 0;
  let n = 0;
  for (const e of d.envios || []) { const o = act.find(x => x.mlEnvio === String(e.id)); if (!o || e.error) continue;
    o.mlEnvioEstado = e.estado; if (e.limite) { o.despacharAntes = String(e.limite).slice(0, 10); if (!o.entrega) o.entrega = o.despacharAntes; }
    if (e.estado === 'delivered') { o.estado = 'entregado'; o.entregado = o.entregado || today(); }
    n++; }
  if (n) saveList('orders', l); return n;
}
const _mlTraer5 = mlTraerVentas;
mlTraerVentas = async function (btn) { await _mlTraer5(btn); try { if (await mlEnviosActualizar() && location.hash.startsWith('#/orders')) renderOrders(); } catch { } };
async function mlEtiqueta(id, b) {
  if (b) { b.disabled = true; }
  try {
    const r = await fetch(ML_URL + '?modo=etiqueta', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' }, body: JSON.stringify({ clave: mlClave(), id }) });
    if ((r.headers.get('content-type') || '').includes('pdf')) download(await r.blob(), `etiqueta_ML_${id}.pdf`);
    else { const d = await r.json().catch(() => ({})); toast(d.error || 'No pude bajar la etiqueta', true); }
  } catch (e) { toast('No pude bajar la etiqueta: ' + e.message, true); }
  finally { if (b) b.disabled = false; }
}
const despachosUrgentes = () => (store.get('orders') || []).filter(o => o.mlEnvio && o.mlEnvioEstado === 'ready_to_ship' && o.despacharAntes && o.despacharAntes <= new Date(Date.now() + 864e5).toISOString().slice(0, 10));

/* Pedidos: botones 📸, 🏷 y marca «debe» */
const _ordM5 = renderOrders;
renderOrders = function () {
  _ordM5(); const l = store.get('orders') || [];
  document.querySelectorAll('#orders [data-rec]').forEach(b => {
    const o = l.find(x => x.id === b.dataset.rec); if (!o || b.parentElement.querySelector('[data-fin]')) return;
    b.insertAdjacentHTML('beforebegin', `<button class="ibtn" data-fin="${o.id}" title="${o.fotoFin ? 'Ver la foto del pedido terminado' : 'Foto del pedido terminado'}">${o.fotoFin ? '🖼' : '📸'}</button>${o.mlEnvio && o.mlEnvioEstado === 'ready_to_ship' ? `<button class="ibtn" data-etq="${esc(o.mlEnvio)}" title="Etiqueta de envío de Mercado Libre${o.despacharAntes ? ' · despachar antes del ' + fechaCorta(o.despacharAntes) : ''}">🚚</button>` : ''}`);
    if (o.debe && saldoDe(o) > 0) { const tr = b.closest('tr'), td = tr && tr.children[5]; if (td && !td.querySelector('.mj-debe')) td.insertAdjacentHTML('beforeend', ' <small class="mj-debe">debe</small>'); }
  });
};
document.addEventListener('click', e => {
  const f = e.target.closest('#orders [data-fin]'); if (f) { e.preventDefault(); fotoDlg(f.dataset.fin); }
  const t = e.target.closest('#orders [data-etq]'); if (t) { e.preventDefault(); mlEtiqueta(t.dataset.etq, t); }
});

/* Inicio: deudas, despachos de ML y meta */
const _inM5 = renderInicio;
renderInicio = function () {
  _inM5(); const P = $('#inicio'), A = P && P.querySelector('.in-avisos'); if (!A) return;
  const urg = despachosUrgentes(), extra = urg.map(o => `📦 Mercado Libre: despachá <b>${esc(o.producto)}</b> ${o.despacharAntes < today() ? '<b style="color:#e63946">(se pasó el límite)</b>' : o.despacharAntes === today() ? '<b>hoy</b>' : 'mañana'} · <a href="#/orders">etiqueta</a>`);
  if (extra.length) { if (A.classList.contains('ok')) { A.classList.remove('ok'); A.innerHTML = '<a href="#/hoy">Ver el día completo →</a>'; } A.insertAdjacentHTML('afterbegin', extra.map(x => `<div>${x}</div>`).join('')); }
  const deu = deudasHTML(); if (deu) A.insertAdjacentHTML('afterend', deu);
  const ult = P.querySelector('.in-sem') || P.querySelector('.in-ult'), meta = metaHTML(false); if (meta && ult) ult.insertAdjacentHTML('beforebegin', meta);
};

document.head.insertAdjacentHTML('beforeend', `<style>
.mj-bar{height:12px;border-radius:99px;background:var(--line);overflow:hidden}.mj-bar i{display:block;height:100%;border-radius:99px}
.mj-meta{margin:0 0 16px}#inicio .mj-meta{margin:16px 0}.mj-meta input,.mj-revf input{border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--bg);color:var(--ink)}
.mj-rev{display:flex;flex-direction:column;gap:6px;margin:0 0 10px;padding:8px 10px;border-radius:10px;background:rgba(233,162,59,.1)}.mj-revf{display:flex;gap:8px;align-items:center}.mj-revf span{flex:1}.mj-revf input{width:110px}
.in-deu{margin-top:16px;border-left:5px solid #e63946}
.mj-debe{background:#e63946;color:#fff;border-radius:6px;padding:0 5px;font-weight:800}
</style>`);
