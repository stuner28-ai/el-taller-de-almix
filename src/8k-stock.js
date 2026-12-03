
/* ============================== STOCK DE PRODUCTOS TERMINADOS ============================== */
/* Cada producto del catálogo puede tener unidades listas. Vacío = se hace a pedido. */
PROD_FIELDS.splice(4, 0, { k: 'stock', label: 'Unidades listas (vacío = se hace a pedido)', half: true }, { k: 'stockMin', label: 'Avisarme con menos de', t: 'num', half: true });
const stockOf = p => (p.stock === '' || p.stock == null || isNaN(+p.stock)) ? null : Math.max(0, Math.round(+p.stock));
const stockLow = p => { const s = stockOf(p); return s !== null && s <= (+p.stockMin || 0); };
const _renderCatalogStock = renderCatalog;
renderCatalog = function () {
  _renderCatalogStock();
  const list = store.get('catalog') || [], low = list.filter(stockLow), withS = list.filter(p => stockOf(p) !== null);
  if (withS.length) $('#catalog .hero').insertAdjacentHTML('afterend', `<div class="box" style="margin-bottom:14px;display:flex;gap:18px;flex-wrap:wrap;align-items:center"><b>📦 Stock</b><span>${withS.reduce((a, p) => a + stockOf(p), 0)} unidades listas en ${withS.length} producto${withS.length > 1 ? 's' : ''}</span>${low.length ? `<span style="color:#e63946;font-weight:800">⚠ Reponer: ${low.map(p => esc(p.nombre)).join(', ')}</span>` : '<span class="note" style="margin:0">Todo con stock suficiente</span>'}</div>`);
  $('#catalog').querySelectorAll('[data-ce]').forEach(b => {
    const p = list.find(x => x.id === b.dataset.ce); if (!p) return; const s = stockOf(p);
    b.insertAdjacentHTML('beforebegin', s === null ? `<div class="note" style="margin:0 0 8px">🛠 Se hace a pedido <button class="ibtn" data-sk="${p.id}" data-d="set">＋ Stock</button></div>`
      : `<div style="display:flex;gap:6px;align-items:center;margin:0 0 8px"><b style="color:${stockLow(p) ? '#e63946' : 'var(--ink)'}">📦 ${s} listo${s === 1 ? '' : 's'}</b><button class="ibtn" data-sk="${p.id}" data-d="-1">−</button><button class="ibtn" data-sk="${p.id}" data-d="1">＋</button></div>`);
  });
  $('#catalog').querySelectorAll('[data-sk]').forEach(b => b.onclick = () => {
    const l = store.get('catalog') || [], p = l.find(x => x.id === b.dataset.sk); if (!p) return;
    if (b.dataset.d === 'set') { const v = prompt(`¿Cuántas unidades de "${p.nombre}" tienes listas?`, '1'); if (v === null || isNaN(+v)) return; p.stock = String(Math.max(0, Math.round(+v))); }
    else p.stock = String(Math.max(0, (stockOf(p) || 0) + +b.dataset.d));
    if (saveList('catalog', l)) renderCatalog();
  });
};
/* Al entregar un pedido de un producto del catálogo, ofrece descontarlo del stock */
const _saveListStock = saveList;
saveList = function (k, v) {
  if (k !== 'orders') return _saveListStock(k, v);
  const prev = new Map((store.get('orders') || []).map(o => [o.id, o.estado])), ok = _saveListStock(k, v); if (!ok) return ok;
  const done = (v || []).filter(o => o.estado === 'entregado' && !o.stockDesc && prev.has(o.id) && prev.get(o.id) !== 'entregado'); // stockDesc: ya descontado al venderse en ML
  if (done.length) setTimeout(() => {
    const cat = store.get('catalog') || []; let changed = false;
    for (const o of done) {
      const prod = ckey(o.producto); const p = cat.filter(x => stockOf(x) > 0 && ckey(x.nombre) && prod.startsWith(ckey(x.nombre))).sort((a, b) => b.nombre.length - a.nombre.length)[0]; if (!p) continue;
      const n = Math.min(stockOf(p), Math.max(1, +o.cant || 1));
      if (confirm(`¿Descontar ${n} de "${p.nombre}" del stock? (quedan ${stockOf(p)})`)) { p.stock = String(stockOf(p) - n); changed = true; }
    }
    if (changed) { _saveListStock('catalog', cat); toast('Stock actualizado ✔'); const low = cat.filter(stockLow); if (low.length) toast('⚠ Poco stock: ' + low.map(p => p.nombre).join(', ')); }
  }, 80);
  return ok;
};
