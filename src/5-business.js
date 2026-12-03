
/* ============================== NEGOCIO ============================== */
tool({ id: 'pedidos', name: 'Gestor de pedidos', cat: 'negocio', emo: '📋', grad: ['#ffe29f', '#ff719a'], tags: ['Nuevo'], desc: 'Organiza clientes, entregas, estados y cobros de cada pedido.', link: 'orders' });
tool({ id: 'catalogo', name: 'Catálogo para clientes', cat: 'negocio', emo: '🛍️', grad: ['#fddb92', '#d1fdff'], tags: ['Nuevo'], desc: 'Arma tu catálogo con fotos y precios y compártelo con botón de pedido por WhatsApp.', link: 'catalog' });
tool({ id: 'filamentos', name: 'Inventario de filamentos', cat: 'negocio', emo: '🧵', grad: ['#d4fc79', '#6aa84f'], tags: ['Nuevo'], desc: 'Controla cuánto queda de cada carrete y recibe aviso para recomprar.', link: 'spools' });

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtPesos = x => { x = +x || 0; const c = Math.abs(x) < 100 && x % 1 ? 2 : 0; return x.toLocaleString('es-AR', { minimumFractionDigits: c, maximumFractionDigits: c }); }; // pesos: 12.345 · centavos solo en montos chicos
const money = x => Settings.currency + ' ' + fmtPesos(x);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toISOString().slice(0, 10);
function saveList(k, v) { try { store.set(k, v); return true; } catch (e) { toast('Sin espacio en el navegador: usa imágenes más pequeñas o borra productos', true); return false; } }
async function resizeImage(src, max = 640, type = 'image/jpeg') {
  const img = typeof src === 'string' ? await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; }) : src;
  const s = Math.min(1, max / Math.max(img.width, img.height)), [c, x] = R.canvas(Math.round(img.width * s), Math.round(img.height * s), type === 'image/png' ? 'rgba(0,0,0,0)' : '#fff');
  x.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL(type, 0.82);
}
/* Diálogo de formulario genérico */
function formDialog(title, fields, vals = {}) {
  return new Promise(res => {
    const d = $('#formDlg'); $('#formTitle').textContent = title;
    $('#formBody').innerHTML = fields.map(f => {
      const v = vals[f.k] ?? f.v ?? '';
      let inp;
      if (f.t === 'sel') inp = `<select name="${f.k}">${f.opts.map(([a, b]) => `<option value="${a}"${a === v ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
      else if (f.t === 'area') inp = `<textarea name="${f.k}" rows="2">${esc(v)}</textarea>`;
      else if (f.t === 'img') inp = `<label class="drop"><img data-img="${f.k}" src="${esc(v)}" alt=""><div><b>Elegir foto</b>Se reduce automáticamente</div><input type="file" accept="image/*" hidden data-file="${f.k}"></label>`;
      else inp = `<input name="${f.k}" type="${f.t === 'num' ? 'number' : f.t || 'text'}" ${f.t === 'num' ? 'step="any"' : ''} value="${esc(v)}" ${f.req ? 'required' : ''}>`;
      return `<div class="fld"${f.half ? ' style="display:inline-block;width:calc(50% - 6px);margin-right:6px;vertical-align:top"' : ''}><label class="l">${f.label}</label>${inp}</div>`;
    }).join('');
    const imgs = {};
    $('#formBody').querySelectorAll('[data-file]').forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const url = await resizeImage(await loadImageFile(f)); imgs[inp.dataset.file] = url; $('#formBody').querySelector(`[data-img="${inp.dataset.file}"]`).src = url; });
    d.onclose = () => {
      if (d.returnValue !== 'ok') return res(null);
      const o = { ...vals }; for (const f of fields) { if (f.t === 'img') { if (imgs[f.k]) o[f.k] = imgs[f.k]; continue; } const el = $('#formBody').querySelector(`[name="${f.k}"]`); o[f.k] = f.t === 'num' ? +el.value || 0 : el.value; }
      res(o);
    };
    d.returnValue = ''; d.showModal();
  });
}
$('#setLogo').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const url = await resizeImage(await loadImageFile(f), 300, 'image/png'); $('#setLogoImg').src = url; $('#setLogoImg').dataset.new = '1'; });

/* ---------- PEDIDOS ---------- */
const ESTADOS = [['pendiente', 'Pendiente', '#e9a23b'], ['imprimiendo', 'Imprimiendo', '#3a86ff'], ['listo', 'Listo para entregar', '#2a9d8f'], ['entregado', 'Entregado', '#6c757d'], ['cancelado', 'Cancelado', '#e63946']];
const ORDER_FIELDS = [
  { k: 'cliente', label: 'Cliente', req: true }, { k: 'contacto', label: 'WhatsApp / teléfono', half: true }, { k: 'entrega', label: 'Fecha de entrega', t: 'date', half: true },
  { k: 'direccion', label: 'Dirección de envío (opcional)' }, { k: 'localidad', label: 'Localidad / código postal', half: true },
  { k: 'producto', label: 'Producto', req: true }, { k: 'cant', label: 'Cantidad', t: 'num', v: 1, half: true }, { k: 'precio', label: 'Precio total', t: 'num', half: true },
  { k: 'sena', label: 'Seña / pagado', t: 'num', v: 0, half: true }, { k: 'costo', label: 'Costo (para calcular ganancia)', t: 'num', v: 0, half: true }, { k: 'horas', label: 'Horas de impresión', t: 'num', v: 0, half: true }, { k: 'estado', label: 'Estado', t: 'sel', opts: ESTADOS.map(e => [e[0], e[1]]), v: 'pendiente', half: true },
  { k: 'notas', label: 'Notas (colores, medidas…)', t: 'area' },
];
let ofilter = 'activos', oquery = '';
function renderOrders() {
  const list = store.get('orders') || [], month = today().slice(0, 7);
  const act = list.filter(o => !['entregado', 'cancelado'].includes(o.estado));
  const porCobrar = act.reduce((a, o) => a + (o.precio - (o.sena || 0)), 0);
  const mes = list.filter(o => o.estado === 'entregado' && (o.entregado || o.entrega || '').startsWith(month)).reduce((a, o) => a + (+o.precio || 0), 0);
  const tarde = act.filter(o => o.entrega && o.entrega < today()).length;
  let rows = list.filter(o => ofilter === 'todos' ? true : ofilter === 'activos' ? !['entregado', 'cancelado'].includes(o.estado) : o.estado === ofilter);
  if (oquery) rows = rows.filter(o => (o.cliente + ' ' + o.producto + ' ' + (o.notas || '')).toLowerCase().includes(oquery.toLowerCase()));
  rows.sort((a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999'));
  $('#orders').innerHTML = `
  <div class="hero"><div><h1>Pedidos</h1><p>Todo se guarda en este navegador. Exporta a Excel para tener respaldo.</p></div>
  <div style="display:flex;gap:8px"><button class="btn ghost" id="oInbox">📥 Pedidos online</button><button class="btn ghost" id="oRes">⭐ Reseñas</button><button class="btn ghost" id="oThx">💌 Tarjetas</button><button class="btn ghost" id="oCsv">⬇ Exportar Excel (CSV)</button><button class="btn acc" id="oNew">＋ Nuevo pedido</button></div></div>
  <div class="cards4">
    <div class="stat"><small>Pedidos activos</small><b>${act.length}</b></div>
    <div class="stat"><small>Por cobrar</small><b>${money(porCobrar)}</b></div>
    <div class="stat"><small>Entregado este mes</small><b>${money(mes)}</b></div>
    <div class="stat"><small>Atrasados</small><b style="color:${tarde ? '#e63946' : 'inherit'}">${tarde}</b></div>
  </div>
  <div class="toolbar"><div class="chips" style="margin:0">${[['activos', 'Activos'], ...ESTADOS.map(e => [e[0], e[1]]), ['todos', 'Todos']].map(([k, l]) => `<button class="chip${ofilter === k ? ' on' : ''}" data-of="${k}">${l}</button>`).join('')}</div>
  <label class="search" style="margin-left:auto;min-width:220px">🔎<input id="oq" placeholder="Buscar cliente o producto" value="${esc(oquery)}"></label></div>
  ${rows.length ? `<div style="overflow:auto"><table class="tbl"><tr><th>Entrega</th><th>Cliente</th><th>Producto</th><th>Cant.</th><th>Precio</th><th>Saldo</th><th>Estado</th><th></th></tr>
  ${rows.map(o => { const late = o.entrega && o.entrega < today() && !['entregado', 'cancelado'].includes(o.estado); const e = ESTADOS.find(x => x[0] === o.estado) || ESTADOS[0]; return `<tr>
    <td style="white-space:nowrap;${late ? 'color:#e63946;font-weight:800' : ''}">${o.entrega ? o.entrega.split('-').reverse().join('/') : '—'}${late ? ' ⚠' : ''}</td>
    <td><b>${esc(o.cliente)}</b>${o.contacto ? `<br><small style="color:var(--muted)">${esc(o.contacto)}</small>` : ''}</td>
    <td>${o.thumb ? `<img src="${o.thumb}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px;float:left;margin-right:8px">` : ''}${esc(o.producto)}${o.notas ? `<br><small style="color:var(--muted)">${esc(o.notas)}</small>` : ''}${o.diseno ? `<br><a href="${esc(o.diseno)}" style="font-size:12px;font-weight:800;color:var(--accent)">🔗 Abrir diseño</a>` : ''}${o.hasImg ? ` <a href="#" data-oimg="${o.id}" style="font-size:12px;font-weight:800;color:var(--accent)">⬇ Imagen</a>` : ''}</td>
    <td>${o.cant || 1}</td><td style="white-space:nowrap">${money(o.precio)}</td><td style="white-space:nowrap">${money(o.precio - (o.sena || 0))}</td>
    <td><select data-st="${o.id}" style="border-color:${e[2]};color:${e[2]}">${ESTADOS.map(x => `<option value="${x[0]}"${x[0] === o.estado ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></td>
    <td style="white-space:nowrap">${o.estado === 'pendiente' ? `<button class="ibtn" data-acc="${o.id}" title="Aceptar y avisar al cliente con el tiempo estimado">✅</button>` : ''}<button class="ibtn" data-wam="${o.id}" title="Mensaje rápido por WhatsApp">💬</button>${o.entrega ? `<a class="ibtn" target="_blank" title="Agregar a Google Calendar" href="${gcalLink(o)}">📅</a>` : ''}<button class="ibtn" data-trk="${o.id}" title="Enlace de seguimiento para el cliente">📦</button><button class="ibtn" data-lbl="${o.id}" title="Etiqueta de envío">🏷</button><button class="ibtn" data-thx="${o.id}" title="Tarjeta de agradecimiento">💌</button><button class="ibtn" data-ed="${o.id}" title="Editar">✏️</button><button class="ibtn" data-del="${o.id}" title="Borrar">🗑</button></td></tr>`; }).join('')}
  </table></div>` : `<div class="box" style="text-align:center;color:var(--muted)">No hay pedidos ${ofilter === 'todos' ? '' : 'en esta vista'}. Crea uno con “Nuevo pedido” o desde el Cotizador.</div>`}`;
  const save = l => { saveList('orders', l); renderOrders(); };
  $('#oNew').onclick = async () => { const o = await formDialog('Nuevo pedido', ORDER_FIELDS, { entrega: '' }); if (o) save([...list, { ...o, id: uid(), creado: today() }]); };
  $('#oCsv').onclick = () => {
    const cols = ['creado', 'entrega', 'cliente', 'contacto', 'producto', 'cant', 'precio', 'sena', 'estado', 'notas'];
    const csv = '﻿' + cols.join(';') + '\n' + list.map(o => cols.map(c => `"${String(o[c] ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    download(new Blob([csv], { type: 'text/csv' }), `pedidos_${slug(Settings.brand)}_${today()}.csv`);
  };
  $('#oThx').onclick = () => printThanks(null); $('#oInbox').onclick = () => openInbox(); $('#oRes').onclick = () => openResenas(); refreshInboxBadge();
  $('#orders').querySelectorAll('[data-oimg]').forEach(b => b.onclick = async () => { const d = await IDB.get('img:' + b.dataset.oimg); if (!d) return toast('No se encontró la imagen', true); const a = document.createElement('a'); a.href = d; a.download = 'imagen_cliente.jpg'; a.click(); });
  $('#orders').querySelectorAll('[data-acc]').forEach(b => b.onclick = () => acceptOrder([b.dataset.acc]));
  $('#orders').querySelectorAll('[data-wam]').forEach(b => b.onclick = () => openWaMsg(list.find(x => x.id === b.dataset.wam)));
  $('#orders').querySelectorAll('[data-trk]').forEach(b => b.onclick = () => openTracking(list.find(x => x.id === b.dataset.trk)));
  $('#orders').querySelectorAll('[data-lbl]').forEach(b => b.onclick = () => printLabel(list.find(x => x.id === b.dataset.lbl)));
  $('#orders').querySelectorAll('[data-thx]').forEach(b => b.onclick = () => printThanks(list.find(x => x.id === b.dataset.thx)));
  $('#orders').querySelectorAll('[data-of]').forEach(b => b.onclick = () => { ofilter = b.dataset.of; renderOrders(); });
  $('#oq').oninput = e => { oquery = e.target.value; clearTimeout(renderOrders._t); renderOrders._t = setTimeout(() => { renderOrders(); const q = $('#oq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); };
  $('#orders').querySelectorAll('[data-st]').forEach(s => s.onchange = () => { const o = list.find(x => x.id === s.dataset.st); o.estado = s.value; if (s.value === 'entregado') o.entregado = today(); save(list); });
  $('#orders').querySelectorAll('[data-ed]').forEach(b => b.onclick = async () => { const i = list.findIndex(x => x.id === b.dataset.ed); const o = await formDialog('Editar pedido', ORDER_FIELDS, list[i]); if (o) { list[i] = o; save(list); } });
  $('#orders').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const o = list.find(x => x.id === b.dataset.del); if (confirm(`¿Borrar el pedido de ${o.cliente}? No se puede deshacer.`)) save(list.filter(x => x !== o)); });
}
async function addOrderFromQuote(q, n, unit, cost = 0, hours = 0) {
  const o = await formDialog('Guardar como pedido', ORDER_FIELDS, { producto: q.name, cant: n, precio: Math.round(unit * n * 100) / 100, costo: Math.round(cost * n * 100) / 100, horas: Math.round(hours * n * 10) / 10, estado: 'pendiente', sena: 0, entrega: '' });
  if (!o) return; const list = store.get('orders') || []; list.push({ ...o, id: uid(), creado: today() }); saveList('orders', list); toast('Pedido guardado ✔');
}

/* ---------- PRESUPUESTO PDF ---------- */
function quotePDF(q, n, unit) {
  const w = window.open('', '_blank'); if (!w) return toast('Permite ventanas emergentes para generar el PDF', true);
  const num = 'P-' + Date.now().toString().slice(-6), d = new Date(), venc = new Date(Date.now() + 15 * 864e5);
  const f = x => x.toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' });
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Presupuesto ${num}</title><style>
  body{font-family:"Segoe UI",system-ui,sans-serif;color:#1d1f2b;margin:0;padding:48px;max-width:780px;margin:auto}
  header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #ff6a3d;padding-bottom:18px}
  header img{max-height:70px;max-width:180px}h1{margin:0;font-size:26px}.mut{color:#6b7080;font-size:13px;line-height:1.6}
  table{width:100%;border-collapse:collapse;margin:28px 0}th{background:#f3f4f8;text-align:left;padding:10px;font-size:12px;text-transform:uppercase;letter-spacing:.05em}td{padding:12px 10px;border-bottom:1px solid #e3e5ec}
  .r{text-align:right}.tot{font-size:22px;font-weight:800}.tot td{border:0}.box{background:#f8f9fb;border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.6}
  @media print{body{padding:24px}button{display:none}}</style></head><body>
  <header><div>${Settings.logo ? `<img src="${Settings.logo}"><br>` : ''}<h1>${esc(Settings.brand)}</h1><div class="mut">${Settings.wa ? 'WhatsApp: +' + esc(Settings.wa) + '<br>' : ''}${Settings.ig ? 'Instagram: ' + esc(Settings.ig) : ''}</div></div>
  <div class="mut" style="text-align:right"><b style="font-size:18px;color:#1d1f2b">PRESUPUESTO</b><br>N.º ${num}<br>Fecha: ${f(d)}<br>Válido hasta: ${f(venc)}</div></header>
  <table><tr><th>Descripción</th><th class="r">Cantidad</th><th class="r">Precio unitario</th><th class="r">Subtotal</th></tr>
  <tr><td><b>${esc(q.name)}</b><br><span class="mut">Impresión 3D personalizada</span></td><td class="r">${n}</td><td class="r">${money(unit)}</td><td class="r">${money(unit * n)}</td></tr>
  <tr class="tot"><td colspan="3" class="r">Total</td><td class="r">${money(unit * n)}</td></tr></table>
  <div class="box"><b>Condiciones</b><br>• Se requiere una seña del 50 % para comenzar la producción.<br>• Tiempo estimado de entrega a confirmar según la demanda.<br>• Los colores pueden variar levemente según el filamento disponible.</div>
  <p class="mut" style="text-align:center;margin-top:40px">¡Gracias por elegir ${esc(Settings.brand)}!</p>
  <p style="text-align:center"><button onclick="print()" style="padding:10px 18px;border:0;border-radius:8px;background:#ff6a3d;color:#fff;font-weight:700;cursor:pointer">Guardar como PDF / Imprimir</button></p>
  <script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}

/* ---------- CATÁLOGO ---------- */
const PROD_FIELDS = [{ k: 'img', label: 'Foto', t: 'img' }, { k: 'nombre', label: 'Nombre', req: true }, { k: 'precio', label: 'Precio', t: 'num', half: true }, { k: 'cat', label: 'Categoría', half: true }, { k: 'desc', label: 'Descripción (medidas, colores, personalización)', t: 'area' }];
function renderCatalog() {
  const list = store.get('catalog') || [];
  $('#catalog').innerHTML = `
  <div class="hero"><div><h1>Catálogo y tienda</h1><p>Agrega productos (también desde cualquier herramienta con “＋ Catálogo”) y exporta una página para compartir con tus clientes.${Settings.wa ? '' : ' <b>Configura tu WhatsApp en Ajustes</b> para el botón de pedido.'}</p></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="note">Descuentos (unidades:%) <input id="cTiers" value="${esc(store.get('catalogTiers') || '5:10, 10:15')}" style="width:110px;border:1px solid var(--line);border-radius:8px;padding:5px"></label><button class="btn ghost" id="cPrev">👁 Vista previa</button><button class="btn ghost" id="cExp">⬇ Descargar tienda</button><button class="btn acc" id="cNew">＋ Producto</button></div></div>
  ${list.length ? `<div class="grid">${list.map(p => `<div class="pcard">${p.img ? `<img src="${p.img}">` : '<img alt="">'}<div class="pb"><small style="color:var(--muted)">${esc(p.cat)}</small><h4>${esc(p.nombre)}</h4><div class="pr">${money(p.precio)}</div><p class="note" style="margin:0 0 8px">${esc(p.desc)}</p><button class="ibtn" data-ce="${p.id}">✏️ Editar</button><button class="ibtn" data-cd="${p.id}">🗑</button></div></div>`).join('')}</div>`
      : '<div class="box" style="text-align:center;color:var(--muted)">Tu catálogo está vacío. Abre una herramienta, diseña un producto y pulsa “＋ Catálogo”.</div>'}`;
  const save = l => { if (saveList('catalog', l)) renderCatalog(); };
  $('#cTiers').onchange = e => store.set('catalogTiers', e.target.value);
  $('#cNew').onclick = async () => { const p = await formDialog('Nuevo producto', PROD_FIELDS); if (p) save([...list, { ...p, id: uid() }]); };
  $('#catalog').querySelectorAll('[data-ce]').forEach(b => b.onclick = async () => { const i = list.findIndex(x => x.id === b.dataset.ce); const p = await formDialog('Editar producto', PROD_FIELDS, list[i]); if (p) { list[i] = p; save(list); } });
  $('#catalog').querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { const p = list.find(x => x.id === b.dataset.cd); if (confirm(`¿Quitar "${p.nombre}" del catálogo?`)) save(list.filter(x => x !== p)); });
  $('#cPrev').onclick = () => { const u = URL.createObjectURL(new Blob([catalogHTML(list)], { type: 'text/html' })); window.open(u, '_blank'); };
  $('#cExp').onclick = () => download(new Blob([catalogHTML(list)], { type: 'text/html' }), `catalogo_${slug(Settings.brand)}.html`);
}
function catalogHTML(list) {
  const cats = [...new Set(list.map(p => p.cat).filter(Boolean))], tiers = (store.get('catalogTiers') || '5:10, 10:15').split(',').map(t => t.split(':').map(Number)).filter(t => t[0] > 0 && t[1] > 0).sort((a, b) => a[0] - b[0]);
  const data = { brand: Settings.brand, wa: Settings.wa || '', cur: Settings.currency, tiers, items: list.map(p => ({ id: p.id, n: p.nombre, p: +p.precio || 0 })) };
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tienda · ${esc(Settings.brand)}</title><style>
  body{margin:0;font-family:"Segoe UI",system-ui,sans-serif;background:#f4f5f8;color:#1d1f2b}header{background:#1d1f2b;color:#fff;padding:34px 20px;text-align:center}
  header img{max-height:80px;background:#fff;border-radius:12px;padding:6px}header h1{margin:10px 0 4px}header p{margin:0;opacity:.75}.promo{margin-top:10px;display:inline-block;background:#ff6a3d;border-radius:99px;padding:5px 12px;font-weight:700;font-size:13px}
  .chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:18px}.chips button{border:1px solid #ddd;background:#fff;border-radius:99px;padding:7px 14px;font-weight:700;cursor:pointer}.chips button.on{background:#ff6a3d;color:#fff;border-color:#ff6a3d}
  main{max-width:1100px;margin:auto;padding:0 18px 110px;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px}
  .p{background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.07);display:flex;flex-direction:column}.p img{width:100%;aspect-ratio:4/3;object-fit:cover;background:#eee}
  .b{padding:14px 16px;display:flex;flex-direction:column;flex:1}.b h3{margin:0}.pr{color:#ff6a3d;font-size:20px;font-weight:800;margin:6px 0}.b p{color:#6b7080;font-size:14px;margin:0 0 12px;flex:1}
  .row{display:flex;gap:8px;align-items:center}.q{display:flex;border:1px solid #ddd;border-radius:10px;overflow:hidden}.q button{border:0;background:#f3f4f8;width:32px;font-size:18px;cursor:pointer}.q span{min-width:30px;text-align:center;align-self:center;font-weight:700}
  .add{flex:1;border:0;background:#1d1f2b;color:#fff;font-weight:800;padding:10px;border-radius:10px;cursor:pointer}
  .fab{position:fixed;right:18px;bottom:18px;background:#25d366;color:#fff;border:0;border-radius:99px;padding:14px 20px;font-weight:800;font-size:16px;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer}
  .drawer{position:fixed;inset:0;background:rgba(0,0,0,.4);display:none}.drawer.on{display:block}.dp{position:absolute;right:0;top:0;bottom:0;width:min(420px,100%);background:#fff;padding:20px;overflow:auto;display:flex;flex-direction:column}
  .it{display:flex;gap:10px;align-items:center;border-bottom:1px solid #eee;padding:10px 0}.it b{flex:1}.tot{font-size:22px;font-weight:800;margin:14px 0}.mut{color:#6b7080;font-size:13px}input{width:100%;border:1px solid #ddd;border-radius:10px;padding:10px;font:inherit;box-sizing:border-box;margin:6px 0}
  .send{border:0;background:#25d366;color:#fff;font-weight:800;padding:14px;border-radius:12px;font-size:16px;cursor:pointer;margin-top:8px}.stk{display:inline-block;align-self:flex-start;background:#e7f8ee;color:#1a7f45;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:800;margin:-2px 0 8px}.stk.o{background:#fff3e6;color:#b85c00}footer{text-align:center;color:#6b7080;padding:20px;font-size:13px}</style></head><body>
  <header>${Settings.logo ? `<img src="${Settings.logo}">` : ''}<h1>${esc(Settings.brand)}</h1><p>Productos impresos en 3D, hechos a pedido${Settings.ig ? ' · ' + esc(Settings.ig) : ''}</p>${tiers.length ? `<div class="promo">${tiers.map(t => `${t[1]}% off desde ${t[0]} unidades`).join(' · ')}</div>` : ''}</header>
  ${cats.length > 1 ? `<div class="chips"><button class="on" data-c="">Todo</button>${cats.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '<div style="height:20px"></div>'}
  <main>${list.map(p => `<div class="p" data-cat="${esc(p.cat)}">${p.img ? `<img src="${p.img}" alt="${esc(p.nombre)}">` : ''}<div class="b"><h3>${esc(p.nombre)}</h3><div class="pr">${money(p.precio)}</div>${typeof stockOf === 'function' && stockOf(p) !== null ? (stockOf(p) > 0 ? '<div class="stk">✔ Listo para entregar</div>' : '<div class="stk o">Se hace a pedido</div>') : ''}<p>${esc(p.desc)}</p>
    <div class="row"><div class="q"><button data-m="${p.id}">−</button><span id="q_${p.id}">1</span><button data-p="${p.id}">+</button></div><button class="add" data-add="${p.id}">Agregar</button></div></div></div>`).join('')}</main>
  <button class="fab" id="fab">🛒 Mi pedido (<span id="cnt">0</span>)</button>
  <div class="drawer" id="dr"><div class="dp"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Mi pedido</h2><button id="cl" style="border:0;background:none;font-size:24px;cursor:pointer">×</button></div><div id="items" style="flex:1"></div>
    <div id="sum"></div><input id="nm" placeholder="Tu nombre"><input id="nt" placeholder="Notas: colores, nombres a personalizar, fecha…"><button class="send" id="send">Enviar pedido por WhatsApp</button><p class="mut">Te respondemos para confirmar detalles, envío y forma de pago.</p></div></div>
  <footer>Precios sujetos a cambios · ${new Date().toLocaleDateString('es')}</footer>
  <script>const D=${JSON.stringify(data).replace(/</g, '\\u003c')};const cart={},qs={};const $=s=>document.querySelector(s);
  const m=x=>{const c=Math.abs(x)<100&&x%1?2:0;return D.cur+' '+x.toLocaleString('es-AR',{minimumFractionDigits:c,maximumFractionDigits:c});};
  document.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.chips button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('.p').forEach(p=>p.style.display=!b.dataset.c||p.dataset.cat===b.dataset.c?'':'none')});
  document.addEventListener('click',e=>{const t=e.target;if(t.dataset.p||t.dataset.m){const id=t.dataset.p||t.dataset.m;qs[id]=Math.max(1,(qs[id]||1)+(t.dataset.p?1:-1));$('#q_'+id).textContent=qs[id];}
  if(t.dataset.add){const id=t.dataset.add;cart[id]=(cart[id]||0)+(qs[id]||1);qs[id]=1;$('#q_'+id).textContent=1;draw();t.textContent='¡Agregado!';setTimeout(()=>t.textContent='Agregar',900);}
  if(t.dataset.r){delete cart[t.dataset.r];draw();}});
  function calc(){let u=0,s=0;for(const[id,q]of Object.entries(cart)){const it=D.items.find(i=>i.id===id);u+=q;s+=q*it.p;}let pct=0;for(const t of D.tiers)if(u>=t[0])pct=t[1];return{u,s,pct,tot:s*(1-pct/100)};}
  function draw(){const c=calc();$('#cnt').textContent=c.u;$('#items').innerHTML=Object.entries(cart).map(([id,q])=>{const it=D.items.find(i=>i.id===id);return '<div class="it"><b>'+it.n+'</b><span>'+q+' × '+m(it.p)+'</span><button data-r="'+id+'" style="border:0;background:#f3f4f8;border-radius:8px;cursor:pointer">✕</button></div>'}).join('')||'<p class="mut">Todavía no agregaste productos.</p>';
  const nx=D.tiers.find(t=>c.u<t[0]);$('#sum').innerHTML=(c.pct?'<div class="mut">Subtotal '+m(c.s)+' · descuento '+c.pct+'%</div>':'')+'<div class="tot">Total: '+m(c.tot)+'</div>'+(nx?'<div class="mut">Agrega '+(nx[0]-c.u)+' más y obtén '+nx[1]+'% de descuento</div>':'');}
  $('#fab').onclick=()=>{draw();$('#dr').classList.add('on')};$('#cl').onclick=()=>$('#dr').classList.remove('on');$('#dr').onclick=e=>{if(e.target.id==='dr')$('#dr').classList.remove('on')};
  $('#send').onclick=()=>{const c=calc();if(!c.u)return alert('Agrega al menos un producto');if(!D.wa)return alert('Esta tienda no tiene WhatsApp configurado');
  const lines=Object.entries(cart).map(([id,q])=>{const it=D.items.find(i=>i.id===id);return '• '+q+' × '+it.n+' ('+m(it.p)+')'});
  const NL=String.fromCharCode(10),msg='¡Hola '+D.brand+'! Quiero hacer este pedido:'+NL+lines.join(NL)+(c.pct?NL+'Descuento: '+c.pct+'%':'')+NL+'*Total: '+m(c.tot)+'*'+($('#nm').value?NL+'Nombre: '+$('#nm').value:'')+($('#nt').value?NL+'Notas: '+$('#nt').value:'');
  open('https://wa.me/'+D.wa+'?text='+encodeURIComponent(msg),'_blank');};draw();<\/script></body></html>`;
}
$('#btnCat').addEventListener('click', async () => {
  if (!S.parts.length) return toast('No hay modelo', true);
  const img = await resizeImage(Viewer.shot(), 640);
  const q = Object.assign(quoteDefaults(), store.get('quote') || {});
  const p = await formDialog('Agregar al catálogo', PROD_FIELDS, { img, nombre: S.tool.name, cat: (CATS.find(c => c[0] === S.tool.cat) || [])[1] || '', precio: 0, desc: '' });
  if (!p) return; const list = store.get('catalog') || []; list.push({ ...p, id: uid() }); if (saveList('catalog', list)) toast('Agregado al catálogo ✔');
});

/* ---------- FILAMENTOS ---------- */
const SPOOL_FIELDS = [
  { k: 'material', label: 'Material', t: 'sel', opts: ['PLA', 'PLA Silk', 'PLA Mate', 'PETG', 'ABS', 'ASA', 'TPU', 'Otro'].map(x => [x, x]), v: 'PLA', half: true }, { k: 'marca', label: 'Marca', half: true },
  { k: 'nombre', label: 'Nombre del color', half: true }, { k: 'color', label: 'Color', t: 'color', v: '#ff6a3d', half: true },
  { k: 'total', label: 'Peso del carrete (g)', t: 'num', v: 1000, half: true }, { k: 'resto', label: 'Restante (g)', t: 'num', v: 1000, half: true },
  { k: 'precio', label: 'Precio del carrete', t: 'num', v: 0 },
];
function renderSpools() {
  const list = store.get('spools') || [], alert = store.get('spoolAlert') ?? 150;
  const low = list.filter(s => s.resto <= alert), kg = list.reduce((a, s) => a + (+s.resto || 0), 0) / 1000, val = list.reduce((a, s) => a + (s.precio || 0) * (s.resto / (s.total || 1)), 0);
  $('#spools').innerHTML = `
  <div class="hero"><div><h1>Filamentos</h1><p>Descuenta los gramos de cada impresión y sabrás cuándo recomprar.</p></div>
  <div style="display:flex;gap:8px;align-items:center"><label class="note">Avisar bajo <input type="number" id="sAl" value="${alert}" style="width:70px;border:1px solid var(--line);border-radius:8px;padding:5px"> g</label><button class="btn acc" id="sNew">＋ Carrete</button></div></div>
  <div class="cards4"><div class="stat"><small>Carretes</small><b>${list.length}</b></div><div class="stat"><small>Filamento disponible</small><b>${kg.toFixed(2)} kg</b></div><div class="stat"><small>Valor en stock</small><b>${money(val)}</b></div><div class="stat"><small>Por recomprar</small><b style="color:${low.length ? '#e63946' : 'inherit'}">${low.length}</b></div></div>
  ${list.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${list.map(s => { const pc = clamp(s.resto / (s.total || 1), 0, 1), isLow = s.resto <= alert; return `<div class="spool"><div class="disc" style="background:${s.color}"></div><div style="flex:1;min-width:0">
    <b>${esc(s.nombre || s.color)}</b> <span class="badge" style="background:#23263a">${esc(s.material)}</span> ${isLow ? '<span class="badge" style="background:#e63946">Recomprar</span>' : ''}<br><small style="color:var(--muted)">${esc(s.marca)}</small>
    <div class="bar"><i style="width:${pc * 100}%;background:${isLow ? '#e63946' : s.color}"></i></div><small><b>${Math.round(s.resto)} g</b> de ${s.total} g</small>
    <div style="margin-top:6px"><button class="ibtn" style="margin:0" data-su="${s.id}">− Usar gramos</button><button class="ibtn" data-se="${s.id}">✏️</button><button class="ibtn" data-sd="${s.id}">🗑</button></div></div></div>`; }).join('')}</div>`
      : '<div class="box" style="text-align:center;color:var(--muted)">Agrega tus carretes para llevar el control.</div>'}`;
  const save = l => { saveList('spools', l); renderSpools(); };
  $('#sAl').onchange = e => { store.set('spoolAlert', +e.target.value || 0); renderSpools(); };
  $('#sNew').onclick = async () => { const s = await formDialog('Nuevo carrete', SPOOL_FIELDS); if (s) save([...list, { ...s, id: uid() }]); };
  $('#spools').querySelectorAll('[data-su]').forEach(b => b.onclick = async () => { const s = list.find(x => x.id === b.dataset.su); const r = await formDialog(`Usar de ${s.nombre || s.material}`, [{ k: 'g', label: 'Gramos usados', t: 'num', v: (store.get('quote') || {}).grams || 20 }]); if (r) { s.resto = Math.max(0, s.resto - r.g); save(list); } });
  $('#spools').querySelectorAll('[data-se]').forEach(b => b.onclick = async () => { const i = list.findIndex(x => x.id === b.dataset.se); const s = await formDialog('Editar carrete', SPOOL_FIELDS, list[i]); if (s) { list[i] = s; save(list); } });
  $('#spools').querySelectorAll('[data-sd]').forEach(b => b.onclick = () => { const s = list.find(x => x.id === b.dataset.sd); if (confirm('¿Borrar este carrete?')) save(list.filter(x => x !== s)); });
}
