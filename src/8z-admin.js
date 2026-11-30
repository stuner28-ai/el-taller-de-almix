
/* ============================== ADMINISTRACIÓN DEL TALLER ============================== */
/* Resumen del negocio, filamentos (tipos, marcas, stock), insumos, impresoras y mantenimiento, proveedores y lista de compras. */
const MAT_DEF = [['PLA', 200, 60, 1.24], ['PLA+', 210, 60, 1.24], ['PLA Silk', 210, 60, 1.24], ['PLA Mate', 205, 60, 1.24], ['PLA Madera', 200, 60, 1.15], ['PETG', 235, 75, 1.27], ['ABS', 245, 100, 1.04], ['ASA', 250, 100, 1.07], ['TPU', 225, 50, 1.21], ['Nylon', 255, 80, 1.14], ['PC', 270, 110, 1.2], ['PLA-CF', 215, 60, 1.3]];
const materiales = () => store.get('materiales') || MAT_DEF.map(([nombre, ext, cama, dens]) => ({ id: slug(nombre), nombre, ext, cama, dens, notas: '' }));
const marcas = () => store.get('marcas') || ['Grilon3', 'Printalot', '3N3', 'Hellbot', 'Bambu Lab', 'Creality', 'eSun', 'Sunlu', 'Elegoo', 'Polymaker'];
const proveedores = () => store.get('proveedores') || [];
const INS_CATS = [['nfc', '📶 Chips NFC'], ['argollas', '🔗 Argollas y cadenitas'], ['imanes', '🧲 Imanes'], ['packaging', '📦 Cajas, bolsas y packaging'], ['tarjetas', '🪪 Tarjetas y etiquetas'], ['pintura', '🎨 Pintura y terminación'], ['pegamento', '🧴 Pegamento'], ['repuestos', '🔧 Repuestos (boquillas, camas…)'], ['otros', '🗂 Otros']];
/* formDialog con sugerencias (datalist) */
const _formDialogA = formDialog;
formDialog = function (title, fields, vals) {
  const p = _formDialogA(title, fields, vals);
  for (const f of fields) { const list = typeof f.list === 'function' ? f.list() : f.list; if (!list) continue; const el = $('#formBody').querySelector(`[name="${f.k}"]`); if (!el) continue; const id = 'dl_' + f.k; el.setAttribute('list', id); el.insertAdjacentHTML('afterend', `<datalist id="${id}">${list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`); }
  return p;
};
/* Filamentos: más datos por carrete */
Object.defineProperty(SPOOL_FIELDS[0], 'opts', { get: () => [...materiales().map(m => [m.nombre, m.nombre]), ['Otro', 'Otro']] });
SPOOL_FIELDS[1].list = marcas;
SPOOL_FIELDS.push({ k: 'diam', label: 'Diámetro', t: 'sel', opts: [['1.75', '1,75 mm'], ['2.85', '2,85 mm']], v: '1.75', half: true }, { k: 'temp', label: 'Temperatura (extrusor / cama)', half: true },
  { k: 'proveedor', label: 'Proveedor', half: true, list: () => proveedores().map(p => p.nombre) }, { k: 'compra', label: 'Fecha de compra', t: 'date', half: true },
  { k: 'ubic', label: 'Ubicación (caja, estante…)', half: true }, { k: 'lote', label: 'Lote / código', half: true }, { k: 'snotas', label: 'Notas (cómo imprime, ajustes que funcionaron)', t: 'area' });
const INS_FIELDS = [{ k: 'nombre', label: 'Nombre', req: true }, { k: 'cat', label: 'Categoría', t: 'sel', opts: INS_CATS, v: 'otros', half: true }, { k: 'unidad', label: 'Unidad', v: 'unidades', half: true },
  { k: 'stock', label: 'Stock actual', t: 'num', v: 0, half: true }, { k: 'minimo', label: 'Avisar con menos de', t: 'num', v: 10, half: true }, { k: 'costo', label: 'Costo por unidad', t: 'num', v: 0, half: true },
  { k: 'proveedor', label: 'Proveedor', half: true, list: () => proveedores().map(p => p.nombre) }, { k: 'porPedido', label: 'Descontar 1 al empaquetar cada pedido', t: 'sel', opts: [['no', 'No'], ['si', 'Sí (cajas, bolsas, tarjetas…)']], v: 'no' }, { k: 'notas', label: 'Notas', t: 'area' }];
const PRN_FIELDS = [{ k: 'nombre', label: 'Nombre (como la llamas)', req: true }, { k: 'modelo', label: 'Modelo', half: true }, { k: 'estado', label: 'Estado', t: 'sel', opts: [['activa', '✅ Activa'], ['reparacion', '🔧 En reparación'], ['baja', '⛔ De baja']], v: 'activa', half: true },
  { k: 'boquilla', label: 'Boquilla', v: '0.4 mm', half: true }, { k: 'horas', label: 'Horas de impresión acumuladas', t: 'num', v: 0, half: true }, { k: 'cada', label: 'Mantenimiento cada (horas)', t: 'num', v: 200, half: true }, { k: 'mantHoras', label: 'Horas en el último mantenimiento', t: 'num', v: 0, half: true },
  { k: 'compra', label: 'Fecha de compra', t: 'date', half: true }, { k: 'precio', label: 'Precio de compra', t: 'num', v: 0, half: true }, { k: 'notas', label: 'Notas', t: 'area' }];
const PROV_FIELDS = [{ k: 'nombre', label: 'Nombre', req: true }, { k: 'rubro', label: 'Qué le compras (filamento, NFC, cajas…)' }, { k: 'wa', label: 'WhatsApp (con código de país)', half: true }, { k: 'web', label: 'Web o Mercado Libre', half: true }, { k: 'notas', label: 'Notas (envío, mínimos, descuentos)', t: 'area' }];
const MAT_FIELDS = [{ k: 'nombre', label: 'Material', req: true }, { k: 'ext', label: 'Temp. extrusor (°C)', t: 'num', half: true }, { k: 'cama', label: 'Temp. cama (°C)', t: 'num', half: true }, { k: 'dens', label: 'Densidad (g/cm³)', t: 'num', v: 1.24, half: true }, { k: 'notas', label: 'Notas', t: 'area' }];

function shoppingList() {
  const alert = store.get('spoolAlert') ?? 150, out = [];
  for (const s of store.get('spools') || []) if (s.resto <= alert) out.push({ tipo: 'spool', id: s.id, txt: `Carrete ${s.material} ${s.marca || ''} ${s.nombre || ''}`.replace(/\s+/g, ' ').trim(), det: `quedan ${Math.round(s.resto)} g`, prov: s.proveedor || '', precio: +s.precio || 0 });
  for (const i of store.get('insumos') || []) if (+i.stock <= +i.minimo) out.push({ tipo: 'ins', id: i.id, txt: i.nombre, det: `quedan ${+i.stock || 0} ${i.unidad || ''}`, prov: i.proveedor || '', precio: +i.costo || 0 });
  return out;
}
function monthNums(key = today().slice(0, 7)) {
  const os = (store.get('orders') || []).filter(o => o.estado !== 'cancelado'), g = store.get('gastos') || [];
  const ing = os.filter(o => orderDate(o).startsWith(key)).reduce((a, o) => a + (+o.precio || 0), 0), gas = g.filter(x => (x.fecha || '').startsWith(key)).reduce((a, x) => a + (+x.monto || 0), 0);
  const costo = os.filter(o => orderDate(o).startsWith(key)).reduce((a, o) => a + (+o.costo || 0), 0);
  return { ing, gas, costo, neto: ing - gas };
}
const ADM_TABS = [['resumen', '📊 Resumen'], ['filamentos', '🧵 Filamentos'], ['insumos', '📦 Insumos'], ['impresoras', '🖨 Impresoras'], ['compras', '🛒 Lista de compras'], ['proveedores', '🤝 Proveedores'], ['materiales', '🧪 Tipos y marcas']];
let admFil = { mat: '', marca: '', q: '' };
function renderAdmin(tab) {
  if (!ADM_TABS.some(t => t[0] === tab)) tab = 'resumen';
  if (tab === 'impresoras' && !store.get('impresoras')) { store.set('impresoras', (store.get('fleet') || [printer().name]).map(n => ({ id: uid(), nombre: n, modelo: n === printer().name ? n : '', estado: 'activa', boquilla: '0.4 mm', horas: 0, cada: 200, mantHoras: 0, notas: '' }))); }
  const A = $('#admin'), shop = shoppingList();
  A.innerHTML = `<div class="hero"><div><h1>🗂 Administración</h1><p>Stock, compras, máquinas y números del negocio en un solo lugar.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="#/caja">💵 Caja y gastos</a><a class="btn ghost" href="#/clientes">👥 Clientes</a><a class="btn ghost" href="#/stats">📈 Estadísticas</a></div></div>
    <div class="chips" style="margin:0 0 14px">${ADM_TABS.map(([k, l]) => `<a class="chip${k === tab ? ' on' : ''}" href="#/admin/${k}">${l}${k === 'compras' && shop.length ? ` <b style="color:#e63946">(${shop.length})</b>` : ''}</a>`).join('')}</div><div id="admBody"></div>`;
  ({ resumen: admResumen, filamentos: admFilamentos, insumos: admInsumos, impresoras: admImpresoras, compras: admCompras, proveedores: admProveedores, materiales: admMateriales })[tab]($('#admBody'));
}
const admRe = () => renderAdmin(location.hash.slice(8) || 'resumen');
function crud(key, fields, title) {
  return {
    add: async (vals = {}) => { const x = await formDialog('Nuevo · ' + title, fields, vals); if (x) { saveList(key, [...(store.get(key) || []), { ...x, id: uid() }]); admRe(); } return x; },
    edit: async id => { const l = store.get(key) || [], i = l.findIndex(x => x.id === id); const x = await formDialog('Editar · ' + title, fields, l[i]); if (x) { l[i] = { ...l[i], ...x }; saveList(key, l); admRe(); } },
    del: id => { const l = store.get(key) || [], x = l.find(y => y.id === id); if (x && confirm(`¿Borrar “${x.nombre || x.material || ''}”?`)) { saveList(key, l.filter(y => y.id !== id)); admRe(); } },
  };
}

/* ---------- Resumen ---------- */
function admResumen(el) {
  const m = monthNums(), prev = monthNums(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15).toISOString().slice(0, 7));
  const os = store.get('orders') || [], act = os.filter(o => !['entregado', 'cancelado'].includes(o.estado)), late = act.filter(o => o.entrega && o.entrega < today());
  const sp = store.get('spools') || [], ins = store.get('insumos') || [], prn = store.get('impresoras') || [];
  const valFil = sp.reduce((a, s) => a + (+s.precio || 0) * (s.resto / (s.total || 1)), 0), valIns = ins.reduce((a, i) => a + (+i.stock || 0) * (+i.costo || 0), 0);
  const porCobrar = act.reduce((a, o) => a + Math.max(0, (+o.precio || 0) - (+o.sena || 0)), 0), key = today().slice(0, 7);
  const prods = {}; for (const o of os.filter(o => o.estado !== 'cancelado' && orderDate(o).startsWith(key))) { const k = o.producto.split(' · ')[0]; prods[k] = (prods[k] || 0) + (+o.precio || 0); }
  const top = Object.entries(prods).sort((a, b) => b[1] - a[1]).slice(0, 5), shop = shoppingList(), mant = prn.filter(p => p.cada && (+p.horas || 0) - (+p.mantHoras || 0) >= +p.cada);
  const fallas = os.filter(o => orderDate(o).startsWith(key)).reduce((a, o) => a + (+o.fallas || 0), 0), gUsados = os.filter(o => orderDate(o).startsWith(key)).reduce((a, o) => a + (+o.gramosUsados || 0), 0);
  const delta = (a, b) => b ? ` <small style="color:${a >= b ? '#2a9d8f' : '#e63946'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / b * 100))} %</small>` : '';
  el.innerHTML = `<div class="cards4"><div class="stat"><small>Ventas del mes</small><b>${money(m.ing)}${delta(m.ing, prev.ing)}</b></div><div class="stat"><small>Gastos del mes</small><b>${money(m.gas)}</b></div><div class="stat"><small>Ganancia neta del mes</small><b style="color:${m.neto < 0 ? '#e63946' : '#2a9d8f'}">${money(m.neto)}</b></div><div class="stat"><small>Por cobrar</small><b>${money(porCobrar)}</b></div></div>
    <div class="cards4"><div class="stat"><small>Pedidos activos</small><b>${act.length}${late.length ? ` <small style="color:#e63946">${late.length} atrasados</small>` : ''}</b></div><div class="stat"><small>Filamento en stock</small><b>${(sp.reduce((a, s) => a + (+s.resto || 0), 0) / 1000).toFixed(2)} kg</b></div><div class="stat"><small>Valor del stock</small><b>${money(valFil + valIns)}</b></div><div class="stat"><small>Para comprar</small><b style="color:${shop.length ? '#e63946' : 'inherit'}">${shop.length}</b></div></div>
    <div class="qgrid" style="grid-template-columns:1fr 1fr">
      <div class="box"><h3>Lo más vendido este mes</h3>${top.length ? `<table class="tbl" style="box-shadow:none">${top.map(([k, v]) => `<tr><td>${esc(k)}</td><td style="text-align:right">${money(v)}</td></tr>`).join('')}</table>` : '<p class="note">Todavía no hay ventas este mes.</p>'}
        <p class="note">Filamento usado este mes: <b>${(gUsados / 1000).toFixed(2)} kg</b> · impresiones fallidas: <b>${fallas}</b>${m.ing && m.costo ? ` · costo estimado de producción: <b>${Math.round(m.costo / m.ing * 100)} %</b> de las ventas` : ''}.</p></div>
      <div class="box"><h3>Para atender</h3>
        ${shop.length ? `<p>🛒 <b>${shop.length} cosa${shop.length > 1 ? 's' : ''} para comprar</b>: ${shop.slice(0, 6).map(s => esc(s.txt)).join(', ')}${shop.length > 6 ? '…' : ''} · <a href="#/admin/compras">ver lista</a></p>` : '<p>🛒 Stock al día.</p>'}
        ${mant.length ? mant.map(p => `<p>🔧 <b>${esc(p.nombre)}</b> necesita mantenimiento (${Math.round(p.horas - (+p.mantHoras || 0))} h de uso) · <a href="#/admin/impresoras">registrar</a></p>`).join('') : '<p>🔧 Impresoras al día.</p>'}
        ${late.length ? `<p>⚠ <b>${late.length} pedido${late.length > 1 ? 's' : ''} atrasado${late.length > 1 ? 's' : ''}</b> · <a href="#/hoy">ver Hoy</a></p>` : ''}
        <p class="note">💡 Cargá tus gastos fijos (luz, alquiler, publicidad) en <a href="#/caja">Caja</a> para que la ganancia neta sea real.</p></div></div>`;
}

/* ---------- Filamentos ---------- */
function admFilamentos(el) {
  const all = store.get('spools') || [], alert = store.get('spoolAlert') ?? 150, mats = [...new Set(all.map(s => s.material))], brs = [...new Set(all.map(s => s.marca).filter(Boolean))];
  const list = all.filter(s => (!admFil.mat || s.material === admFil.mat) && (!admFil.marca || s.marca === admFil.marca) && (!admFil.q || `${s.nombre} ${s.marca} ${s.material} ${s.ubic || ''}`.toLowerCase().includes(admFil.q.toLowerCase())));
  const group = k => { const m = {}; for (const s of all) { const g = s[k] || '—'; m[g] = m[g] || { n: 0, g: 0, v: 0 }; m[g].n++; m[g].g += +s.resto || 0; m[g].v += (+s.precio || 0) * (s.resto / (s.total || 1)); } return Object.entries(m).sort((a, b) => b[1].g - a[1].g); };
  const mt = (store.get('materiales') ? materiales() : materiales());
  el.innerHTML = `<div class="toolbar" style="flex-wrap:wrap;gap:8px"><select id="afMat"><option value="">Todos los materiales</option>${mats.map(m => `<option${m === admFil.mat ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select><select id="afBr"><option value="">Todas las marcas</option>${brs.map(m => `<option${m === admFil.marca ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <label class="search" style="min-width:200px">🔎<input id="afQ" placeholder="Color, ubicación…" value="${esc(admFil.q)}"></label><span style="margin-left:auto;display:flex;gap:8px"><a class="btn ghost" href="#/spools">Vista de carretes</a><button class="btn acc" id="afNew">＋ Carrete</button></span></div>
    <div style="overflow:auto"><table class="tbl"><tr><th></th><th>Color</th><th>Material</th><th>Marca</th><th>Quedan</th><th>Temp.</th><th>Ubicación</th><th>Proveedor</th><th></th></tr>
    ${list.map(s => { const low = s.resto <= alert, m = mt.find(x => x.nombre === s.material); return `<tr><td><i style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${esc(s.color)};border:1px solid #0002"></i></td><td><b>${esc(s.nombre || s.color)}</b>${s.snotas ? `<br><small style="color:var(--muted)">${esc(s.snotas)}</small>` : ''}</td><td>${esc(s.material)}${s.diam === '2.85' ? ' <small>2,85</small>' : ''}</td><td>${esc(s.marca || '')}</td>
      <td style="white-space:nowrap"><b style="color:${low ? '#e63946' : 'inherit'}">${Math.round(s.resto)} g</b> <small>/ ${s.total}</small>${low ? ' <span class="badge" style="background:#e63946">Recomprar</span>' : ''}</td><td><small>${esc(s.temp || (m ? `${m.ext} / ${m.cama} °C` : ''))}</small></td><td><small>${esc(s.ubic || '')}</small></td><td><small>${esc(s.proveedor || '')}</small></td>
      <td style="white-space:nowrap"><button class="ibtn" data-fu="${s.id}" title="Descontar gramos">−</button><button class="ibtn" data-fc="${s.id}" title="Cargar uno igual (compré otro)">⧉</button><button class="ibtn" data-fe="${s.id}">✏️</button><button class="ibtn" data-fd="${s.id}">🗑</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="note">No hay carretes con ese filtro.</td></tr>'}</table></div>
    <div class="qgrid" style="grid-template-columns:1fr 1fr;margin-top:16px">${[['Por material', 'material'], ['Por marca', 'marca']].map(([t, k]) => `<div class="box"><h3>${t}</h3><table class="tbl" style="box-shadow:none"><tr><th></th><th>Carretes</th><th>Stock</th><th>Valor</th></tr>${group(k).map(([g, v]) => `<tr><td>${esc(g)}</td><td>${v.n}</td><td>${(v.g / 1000).toFixed(2)} kg</td><td>${money(v.v)}</td></tr>`).join('')}</table></div>`).join('')}</div>`;
  const c = crud('spools', SPOOL_FIELDS, 'carrete');
  $('#afMat').onchange = e => { admFil.mat = e.target.value; admRe(); }; $('#afBr').onchange = e => { admFil.marca = e.target.value; admRe(); };
  $('#afQ').oninput = e => { admFil.q = e.target.value; clearTimeout(admFilamentos._t); admFilamentos._t = setTimeout(() => { admRe(); const q = $('#afQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); };
  $('#afNew').onclick = () => c.add();
  el.querySelectorAll('[data-fe]').forEach(b => b.onclick = () => c.edit(b.dataset.fe)); el.querySelectorAll('[data-fd]').forEach(b => b.onclick = () => c.del(b.dataset.fd));
  el.querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { const s = all.find(x => x.id === b.dataset.fc); buySpool(s); });
  el.querySelectorAll('[data-fu]').forEach(b => b.onclick = async () => { const l = store.get('spools') || [], s = l.find(x => x.id === b.dataset.fu), r = await formDialog(`Usar de ${s.nombre || s.material}`, [{ k: 'g', label: 'Gramos usados', t: 'num', v: 20 }]); if (r) { s.resto = Math.max(0, s.resto - r.g); saveList('spools', l); admRe(); } });
}
async function buySpool(s) {
  const r = await formDialog(`Compré · ${s.material} ${s.marca || ''} ${s.nombre || ''}`, [{ k: 'n', label: 'Cuántos carretes', t: 'num', v: 1, half: true }, { k: 'precio', label: 'Precio por carrete', t: 'num', v: +s.precio || 0, half: true }, { k: 'fecha', label: 'Fecha', t: 'date', v: today() }]); if (!r || !(r.n > 0)) return;
  const l = store.get('spools') || []; for (let k = 0; k < r.n; k++) l.push({ ...s, id: uid(), resto: +s.total || 1000, precio: r.precio, compra: r.fecha });
  _saveListCaja('spools', l); if (r.precio > 0) { const g = store.get('gastos') || []; g.push({ id: uid(), fecha: r.fecha, concepto: `${r.n} carrete${r.n > 1 ? 's' : ''} ${s.material} ${s.marca || ''} ${s.nombre || ''}`.replace(/\s+/g, ' '), cat: 'filamento', monto: r.precio * r.n }); saveList('gastos', g); }
  toast(`Cargado${r.precio > 0 ? ' y anotado en Caja' : ''} ✔`); admRe();
}

/* ---------- Insumos ---------- */
function admInsumos(el) {
  const l = store.get('insumos') || [], c = crud('insumos', INS_FIELDS, 'insumo');
  el.innerHTML = `<div class="toolbar"><p class="note" style="margin:0">Chips NFC, argollas, imanes, cajas, tarjetas… Los chips se descuentan solos al tildar “Chip NFC colocado” en un pedido, y lo marcado como “por pedido” al empaquetar.</p><button class="btn acc" id="aiNew" style="margin-left:auto">＋ Insumo</button></div>
    ${l.length ? `<div style="overflow:auto"><table class="tbl"><tr><th>Insumo</th><th>Categoría</th><th>Stock</th><th>Costo</th><th>Proveedor</th><th></th></tr>${l.map(i => { const low = +i.stock <= +i.minimo; return `<tr><td><b>${esc(i.nombre)}</b>${i.porPedido === 'si' ? ' <small class="badge" style="background:#3a86ff">por pedido</small>' : ''}${i.notas ? `<br><small style="color:var(--muted)">${esc(i.notas)}</small>` : ''}</td><td><small>${(INS_CATS.find(x => x[0] === i.cat) || INS_CATS[8])[1]}</small></td>
      <td style="white-space:nowrap"><button class="ibtn" data-is="${i.id}" data-d="-1">−</button> <b style="color:${low ? '#e63946' : 'inherit'}">${+i.stock || 0}</b> <small>${esc(i.unidad || '')}</small> <button class="ibtn" data-is="${i.id}" data-d="1">＋</button>${low ? ' <span class="badge" style="background:#e63946">Reponer</span>' : ''}</td><td>${money(i.costo || 0)}</td><td><small>${esc(i.proveedor || '')}</small></td>
      <td style="white-space:nowrap"><button class="ibtn" data-ib="${i.id}" title="Registrar compra">🛒</button><button class="ibtn" data-ie="${i.id}">✏️</button><button class="ibtn" data-id="${i.id}">🗑</button></td></tr>`; }).join('')}</table></div>`
    : `<div class="box" style="text-align:center"><p>Todavía no cargaste insumos.</p><button class="btn ghost" id="aiSeed">Cargar los típicos (chips NFC, argollas, imanes, cajas, tarjetas)</button></div>`}`;
  $('#aiNew').onclick = () => c.add();
  if ($('#aiSeed')) $('#aiSeed').onclick = () => { saveList('insumos', [['Stickers NFC NTAG213 25 mm', 'nfc', 50], ['Argollas para llavero', 'argollas', 50], ['Imanes de neodimio 10×2 mm', 'imanes', 50], ['Cajitas / bolsitas', 'packaging', 20, 'si'], ['Tarjetas de agradecimiento', 'tarjetas', 20, 'si']].map(([nombre, cat, minimo, pp]) => ({ id: uid(), nombre, cat, unidad: 'unidades', stock: 0, minimo, costo: 0, proveedor: '', porPedido: pp || 'no', notas: '' }))); toast('Cargados: completa el stock y el costo de cada uno ✔'); admRe(); };
  el.querySelectorAll('[data-ie]').forEach(b => b.onclick = () => c.edit(b.dataset.ie)); el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => c.del(b.dataset.id));
  el.querySelectorAll('[data-is]').forEach(b => b.onclick = () => { const x = store.get('insumos') || [], i = x.find(y => y.id === b.dataset.is); i.stock = Math.max(0, (+i.stock || 0) + +b.dataset.d); saveList('insumos', x); admRe(); });
  el.querySelectorAll('[data-ib]').forEach(b => b.onclick = () => buyInsumo(b.dataset.ib));
}
async function buyInsumo(id) {
  const x = store.get('insumos') || [], i = x.find(y => y.id === id); if (!i) return;
  const r = await formDialog(`Compré · ${i.nombre}`, [{ k: 'n', label: `Cantidad (${i.unidad || 'unidades'})`, t: 'num', v: Math.max(1, (+i.minimo || 0) * 2), half: true }, { k: 'total', label: 'Total pagado', t: 'num', v: (+i.costo || 0) * Math.max(1, (+i.minimo || 0) * 2), half: true }, { k: 'fecha', label: 'Fecha', t: 'date', v: today() }]); if (!r || !(r.n > 0)) return;
  i.stock = (+i.stock || 0) + r.n; if (r.total > 0) i.costo = Math.round(r.total / r.n * 100) / 100; saveList('insumos', x);
  if (r.total > 0) { const g = store.get('gastos') || []; g.push({ id: uid(), fecha: r.fecha, concepto: `${r.n} ${i.nombre}`, cat: i.cat === 'packaging' ? 'envios' : i.cat === 'repuestos' ? 'repuestos' : 'otros', monto: r.total }); saveList('gastos', g); }
  toast(`Stock actualizado${r.total > 0 ? ' y anotado en Caja' : ''} ✔`); admRe();
}

/* ---------- Impresoras ---------- */
function admImpresoras(el) {
  const l = store.get('impresoras') || [], c = crud('impresoras', PRN_FIELDS, 'impresora'), os = store.get('orders') || [];
  el.innerHTML = `<div class="toolbar"><p class="note" style="margin:0">Las horas se suman solas cuando marcas un pedido como impreso. Estas impresoras son las que aparecen en Hoy y en el Planificador.</p><button class="btn acc" id="apNew" style="margin-left:auto">＋ Impresora</button></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${l.map(p => { const uso = (+p.horas || 0) - (+p.mantHoras || 0), pc = p.cada ? clamp(uso / p.cada, 0, 1) : 0, need = p.cada && uso >= p.cada, cur = os.find(o => o.inicio && o.impresora === p.nombre && !stepDone(o, 'impreso')), log = (p.log || []).slice(-3).reverse();
      return `<div class="box"><div style="display:flex;justify-content:space-between;gap:8px"><div><h3 style="margin:0">${esc(p.nombre)}</h3><small style="color:var(--muted)">${esc(p.modelo || '')} · boquilla ${esc(p.boquilla || '—')}</small></div><span class="badge" style="background:${p.estado === 'activa' ? '#2a9d8f' : p.estado === 'baja' ? '#6c757d' : '#e9a23b'};height:fit-content">${{ activa: 'Activa', reparacion: 'En reparación', baja: 'De baja' }[p.estado] || 'Activa'}</span></div>
        <p style="margin:8px 0 4px">${cur ? `🖨 Imprimiendo <b>${esc(cur.producto)}</b>` : 'Libre'} · <b>${Math.round(+p.horas || 0)} h</b> totales</p>
        ${p.cada ? `<div class="bar"><i style="width:${pc * 100}%;background:${need ? '#e63946' : '#2a9d8f'}"></i></div><small style="color:${need ? '#e63946' : 'var(--muted)'};font-weight:700">${need ? '🔧 Toca mantenimiento' : `Próximo mantenimiento en ${Math.round(p.cada - uso)} h`}</small>` : ''}
        ${log.length ? `<div style="margin-top:6px">${log.map(m => `<small style="display:block;color:var(--muted)">${m.fecha.split('-').reverse().join('/')} · ${esc(m.tarea)}${m.costo ? ' · ' + money(m.costo) : ''}</small>`).join('')}</div>` : ''}
        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost sm" data-pm="${p.id}">🔧 Registrar mantenimiento</button><button class="ibtn" data-pe="${p.id}">✏️</button><button class="ibtn" data-pd="${p.id}">🗑</button></div></div>`; }).join('')}</div>`;
  $('#apNew').onclick = () => c.add();
  el.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => c.edit(b.dataset.pe)); el.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => c.del(b.dataset.pd));
  el.querySelectorAll('[data-pm]').forEach(b => b.onclick = async () => {
    const x = store.get('impresoras') || [], p = x.find(y => y.id === b.dataset.pm), r = await formDialog(`Mantenimiento · ${p.nombre}`, [{ k: 'tarea', label: 'Qué hiciste', v: 'Limpieza, lubricación de ejes y revisión de correas', list: ['Limpieza, lubricación de ejes y revisión de correas', 'Cambio de boquilla', 'Limpieza del extrusor', 'Nivelación y calibración', 'Cambio de PEI / cama', 'Cambio de tubo PTFE', 'Actualización de firmware'] }, { k: 'costo', label: 'Costo (repuestos; se anota en Caja)', t: 'num', v: 0, half: true }, { k: 'fecha', label: 'Fecha', t: 'date', v: today(), half: true }]);
    if (!r) return; p.log = [...(p.log || []), { fecha: r.fecha, tarea: r.tarea, costo: r.costo }]; p.mantHoras = +p.horas || 0; if (/boquilla/i.test(r.tarea)) p.boquillaDesde = r.fecha; saveList('impresoras', x);
    if (r.costo > 0) { const g = store.get('gastos') || []; g.push({ id: uid(), fecha: r.fecha, concepto: `${p.nombre}: ${r.tarea}`, cat: 'repuestos', monto: r.costo }); saveList('gastos', g); }
    toast('Mantenimiento registrado ✔'); admRe();
  });
}

/* ---------- Lista de compras ---------- */
function admCompras(el) {
  const items = shoppingList(), by = {}; for (const it of items) (by[it.prov || 'Sin proveedor'] = by[it.prov || 'Sin proveedor'] || []).push(it);
  const pv = proveedores();
  el.innerHTML = items.length ? Object.entries(by).map(([prov, its]) => { const p = pv.find(x => x.nombre === prov), tel = String(p?.wa || '').replace(/\D/g, ''), msg = `Hola${p ? ' ' + p.nombre : ''}! Te quería pedir:\n${its.map(i => '• ' + i.txt).join('\n')}\n¿Tenés stock y precio? Gracias!`;
      return `<div class="box" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">${esc(prov)}</h3><span style="display:flex;gap:6px">${tel ? `<a class="btn acc sm" target="_blank" href="https://wa.me/${tel}?text=${encodeURIComponent(msg)}">💬 Pedir por WhatsApp</a>` : ''}${p?.web ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(p.web)}">🌐 Web</a>` : ''}<button class="btn ghost sm" data-cc="${esc(prov)}">📋 Copiar lista</button></span></div>
        ${its.map(i => `<div class="agrow" style="cursor:default"><span><b>${esc(i.txt)}</b> <small style="color:#e63946">${esc(i.det)}</small></span><button class="btn ghost sm" data-cb="${i.tipo}:${i.id}">✔ Ya lo compré</button></div>`).join('')}</div>`; }).join('') + '<p class="note">La lista se arma sola con los carretes bajo el aviso y los insumos bajo su mínimo. Asigna proveedores a cada uno para agruparlos y pedir por WhatsApp.</p>'
    : '<div class="box" style="text-align:center"><p>🎉 No hace falta comprar nada.</p><p class="note">Acá aparecen los carretes bajo el aviso y los insumos bajo su mínimo.</p></div>';
  el.querySelectorAll('[data-cc]').forEach(b => b.onclick = () => navigator.clipboard.writeText(by[b.dataset.cc].map(i => '• ' + i.txt).join('\n')).then(() => toast('Lista copiada ✔')));
  el.querySelectorAll('[data-cb]').forEach(b => b.onclick = () => { const [t, id] = b.dataset.cb.split(':'); if (t === 'ins') buyInsumo(id); else { const s = (store.get('spools') || []).find(x => x.id === id); if (s) buySpool(s); } });
}

/* ---------- Proveedores ---------- */
function admProveedores(el) {
  const l = proveedores(), c = crud('proveedores', PROV_FIELDS, 'proveedor');
  el.innerHTML = `<div class="toolbar"><p class="note" style="margin:0">Tus proveedores de filamento, chips, packaging… Asígnalos a carretes e insumos para armar la lista de compras.</p><button class="btn acc" id="avNew" style="margin-left:auto">＋ Proveedor</button></div>
    ${l.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">${l.map(p => { const tel = String(p.wa || '').replace(/\D/g, ''), n = (store.get('spools') || []).filter(s => s.proveedor === p.nombre).length + (store.get('insumos') || []).filter(s => s.proveedor === p.nombre).length;
      return `<div class="box"><h3 style="margin:0">${esc(p.nombre)}</h3><small style="color:var(--muted)">${esc(p.rubro || '')}${n ? ` · ${n} producto${n > 1 ? 's' : ''}` : ''}</small>${p.notas ? `<p class="note">${esc(p.notas)}</p>` : ''}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${tel ? `<a class="btn ghost sm" target="_blank" href="https://wa.me/${tel}">💬 WhatsApp</a>` : ''}${p.web ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(p.web)}">🌐 Web</a>` : ''}<button class="ibtn" data-ve="${p.id}">✏️</button><button class="ibtn" data-vd="${p.id}">🗑</button></div></div>`; }).join('')}</div>` : '<div class="box" style="text-align:center;color:var(--muted)">Todavía no cargaste proveedores.</div>'}`;
  $('#avNew').onclick = () => c.add();
  el.querySelectorAll('[data-ve]').forEach(b => b.onclick = () => c.edit(b.dataset.ve)); el.querySelectorAll('[data-vd]').forEach(b => b.onclick = () => c.del(b.dataset.vd));
}

/* ---------- Tipos de material y marcas ---------- */
function admMateriales(el) {
  const ms = materiales(), br = marcas();
  el.innerHTML = `<div class="qgrid" style="grid-template-columns:1.4fr 1fr"><div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Tipos de material</h3><button class="btn acc sm" id="amNew">＋ Material</button></div><p class="sub">Aparecen al cargar un carrete. Las temperaturas se muestran como referencia.</p>
      <table class="tbl" style="box-shadow:none"><tr><th>Material</th><th>Extrusor</th><th>Cama</th><th>Densidad</th><th></th></tr>${ms.map(m => `<tr><td><b>${esc(m.nombre)}</b>${m.notas ? `<br><small style="color:var(--muted)">${esc(m.notas)}</small>` : ''}</td><td>${m.ext || ''} °C</td><td>${m.cama || ''} °C</td><td>${m.dens || ''}</td><td style="white-space:nowrap"><button class="ibtn" data-me="${m.id}">✏️</button><button class="ibtn" data-md="${m.id}">🗑</button></td></tr>`).join('')}</table></div>
    <div class="box"><h3>Marcas</h3><p class="sub">Sugerencias al cargar un carrete.</p><div style="display:flex;gap:6px;flex-wrap:wrap">${br.map((b, i) => `<span class="chip" style="cursor:default">${esc(b)} <a href="#" data-bd="${i}" style="margin-left:4px;color:#e63946;text-decoration:none">×</a></span>`).join('')}</div>
      <div style="display:flex;gap:6px;margin-top:10px"><input id="abN" placeholder="Nueva marca" style="flex:1"><button class="btn ghost sm" id="abAdd">＋ Agregar</button></div></div></div>`;
  const saveM = l => { store.set('materiales', l); admRe(); };
  $('#amNew').onclick = async () => { const m = await formDialog('Nuevo material', MAT_FIELDS); if (m) saveM([...ms, { ...m, id: uid() }]); };
  el.querySelectorAll('[data-me]').forEach(b => b.onclick = async () => { const i = ms.findIndex(x => x.id === b.dataset.me), m = await formDialog('Editar material', MAT_FIELDS, ms[i]); if (m) { ms[i] = { ...ms[i], ...m }; saveM(ms); } });
  el.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { if (confirm('¿Quitar este material de la lista? Los carretes cargados no cambian.')) saveM(ms.filter(x => x.id !== b.dataset.md)); });
  el.querySelectorAll('[data-bd]').forEach(a => a.onclick = e => { e.preventDefault(); store.set('marcas', br.filter((_, i) => i !== +a.dataset.bd)); admRe(); });
  $('#abAdd').onclick = () => { const v = $('#abN').value.trim(); if (!v) return; if (!br.some(x => x.toLowerCase() === v.toLowerCase())) store.set('marcas', [...br, v]); admRe(); };
}

/* ---------- Menú ---------- */
document.querySelector('[data-go="spools"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="admin">🗂 Administración</button>');
document.querySelector('[data-go="admin"]').addEventListener('click', () => location.hash = '#/admin');
tool({ id: 'administracion', name: 'Administración del taller', cat: 'negocio', emo: '🗂', grad: ['#a1c4fd', '#c2e9fb'], tags: ['Nuevo'], desc: 'Stock de filamentos por tipo y marca, insumos, impresoras y mantenimiento, proveedores, lista de compras y números del mes.', link: 'admin' });
tool({ id: 'hoytaller', name: 'Hoy en el taller', cat: 'negocio', emo: '☀', grad: ['#fff1a8', '#ffb86b'], tags: ['Nuevo'], desc: 'Qué imprimir, en qué impresora, qué entregar, cobrar y avisar hoy. Con los archivos de todo lo pendiente en un clic.', link: 'hoy' });
