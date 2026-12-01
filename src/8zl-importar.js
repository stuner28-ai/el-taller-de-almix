
/* ---------- Catálogo: importar los productos de las colecciones del sitio ----------
   Lee catalogo-productos.json (generado desde los datos de cada colección) y suma al catálogo
   lo que todavía no está, con foto (enlace a la imagen publicada), categoría, descripción y precio 0. */
async function catalogoColecciones() {
  const r = await fetch('catalogo-productos.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('No se pudo leer la lista de productos de las colecciones');
  const base = location.href.split('#')[0].replace(/[^/]*$/, '');
  return (await r.json()).productos.map(p => ({ ...p, img: p.img ? base + p.img : '', link: p.link ? base + p.link : '' }));
}
async function importarColecciones() {
  let todos; try { todos = await catalogoColecciones(); } catch (e) { return toast(e.message, true); }
  const list = store.get('catalog') || [];
  const ya = new Set(list.map(p => p.origen).filter(Boolean)), nombres = new Set(list.map(p => (p.nombre || '').trim().toLowerCase()));
  const nuevos = todos.filter(p => !ya.has(p.clave) && !nombres.has(p.nombre.trim().toLowerCase()));
  const d = $('#formDlg'); $('#formTitle').textContent = '📥 Importar de las colecciones'; d.returnValue = ''; d.onclose = null;
  if (!nuevos.length) { $('#formBody').innerHTML = `<p>Ya tenés en el catálogo todos los productos de las colecciones (${todos.length}). 👍</p><div style="text-align:right"><button type="button" class="btn" id="impOk">Listo</button></div>`; d.showModal(); $('#impOk').onclick = () => d.close(); return; }
  const cats = [...new Set(nuevos.map(p => p.cat))];
  $('#formBody').innerHTML = `<p class="note" style="margin-top:0">Se suman con su foto, categoría y descripción, <b>con precio 0</b> para que pongas el tuyo. No se repite nada de lo que ya tenés.</p>
    <div style="display:grid;gap:6px;margin:10px 0">${cats.map(c => { const n = nuevos.filter(p => p.cat === c).length; return `<label class="chk" style="font-weight:700"><input type="checkbox" data-icat="${esc(c)}" checked> ${esc(c)} <small style="color:var(--muted)">(${n})</small></label>`; }).join('')}</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="btn ghost" id="impNo">Cancelar</button><button type="button" class="btn acc" id="impSi">📥 Importar <span id="impN">${nuevos.length}</span> productos</button></div>`;
  d.showModal();
  const elegidos = () => { const on = new Set([...$('#formBody').querySelectorAll('[data-icat]')].filter(i => i.checked).map(i => i.dataset.icat)); return nuevos.filter(p => on.has(p.cat)); };
  $('#formBody').querySelectorAll('[data-icat]').forEach(i => i.onchange = () => { $('#impN').textContent = elegidos().length; });
  $('#impNo').onclick = () => d.close();
  $('#impSi').onclick = () => {
    const sel = elegidos(); if (!sel.length) return toast('Elegí al menos una categoría', true);
    const add = sel.map(p => ({ id: uid(), nombre: p.nombre, cat: p.cat, precio: 0, desc: p.desc, img: p.img, origen: p.clave, link: p.link }));
    if (saveList('catalog', [...(store.get('catalog') || []), ...add])) { d.close(); toast(`${add.length} productos sumados al catálogo ✔ Poné los precios con ✏️`); renderCatalog(); }
  };
}
const _renderCatalogImp = renderCatalog;
renderCatalog = function () {
  _renderCatalogImp();
  const nuevo = $('#cNew'); if (!nuevo || $('#cImp')) return;
  nuevo.insertAdjacentHTML('beforebegin', '<button class="btn ghost" id="cImp" title="Suma al catálogo los productos de Universo Mixos, La casa de los Mixos, Hogar, Souvenirs, Regalos, Personalizados, Nuevas colecciones, Colecciones 3D y Tags">📥 Importar de las colecciones</button>');
  $('#cImp').onclick = importarColecciones;
  const vacio = [...$('#catalog').querySelectorAll('.box')].find(b => /catálogo está vacío/.test(b.textContent));
  if (vacio) vacio.insertAdjacentHTML('beforeend', '<p style="margin:8px 0 0">O tocá <b>📥 Importar de las colecciones</b> para sumar de una vez todos los productos del taller.</p>');
};
