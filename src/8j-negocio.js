
/* ============================== CAJA: GASTOS Y GANANCIA NETA ============================== */
const GASTO_CATS = [['filamento', '🧵 Filamento'], ['repuestos', '🔧 Repuestos y mantenimiento'], ['luz', '⚡ Luz'], ['envios', '📦 Envíos y packaging'], ['publicidad', '📣 Publicidad'], ['herramientas', '🛠 Herramientas y equipos'], ['otros', '🗂 Otros']];
const GASTO_FIELDS = [{ k: 'fecha', label: 'Fecha', t: 'date', half: true }, { k: 'monto', label: 'Monto', t: 'num', v: 0, half: true, req: true }, { k: 'concepto', label: 'Concepto', req: true }, { k: 'cat', label: 'Categoría', t: 'sel', opts: GASTO_CATS, v: 'filamento' }];
const orderDate = o => o.entregado || o.entrega || o.creado || '';
function renderCaja() {
  const gastos = store.get('gastos') || [], orders = (store.get('orders') || []).filter(o => o.estado !== 'cancelado'), now = new Date(), months = [];
  for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.toISOString().slice(0, 7), l: d.toLocaleDateString('es', { month: 'short' }).replace('.', ''), ing: 0, gas: 0 }); }
  for (const o of orders) { const m = months.find(x => orderDate(o).startsWith(x.key)); if (m) m.ing += +o.precio || 0; }
  for (const g of gastos) { const m = months.find(x => (g.fecha || '').startsWith(x.key)); if (m) m.gas += +g.monto || 0; }
  const mes = months[11], neto = mes.ing - mes.gas, anio = months.reduce((a, m) => a + m.ing - m.gas, 0);
  const cobrado = orders.reduce((a, o) => a + (o.estado === 'entregado' && !o.debe ? +o.precio || 0 : +o.sena || 0), 0), porCobrar = orders.filter(o => o.estado !== 'entregado' || o.debe).reduce((a, o) => a + (o.precio - (o.sena || 0)), 0); // debe: entregado sin cobrar el saldo
  const byCat = GASTO_CATS.map(([k, l]) => [l, gastos.filter(g => g.cat === k && (g.fecha || '').startsWith(mes.key)).reduce((a, g) => a + (+g.monto || 0), 0)]).filter(x => x[1] > 0);
  const list = [...gastos].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  $('#caja').innerHTML = `<div class="hero"><div><h1>Caja</h1><p>Anota tus gastos y mira cuánto te queda de verdad: ventas menos gastos, mes a mes.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="gCsv">⬇ Exportar (CSV)</button><button class="btn acc" id="gNew">＋ Anotar gasto</button></div></div>
  <div class="cards4"><div class="stat"><small>Ventas este mes</small><b>${money(mes.ing)}</b></div><div class="stat"><small>Gastos este mes</small><b>${money(mes.gas)}</b></div>
    <div class="stat"><small>Ganancia neta del mes</small><b style="color:${neto < 0 ? '#e63946' : '#2a9d8f'}">${money(neto)}</b></div><div class="stat"><small>Neto últimos 12 meses</small><b>${money(anio)}</b></div></div>
  <div class="cards4" style="margin-top:-6px"><div class="stat"><small>Cobrado (entregados + señas)</small><b>${money(cobrado)}</b></div><div class="stat"><small>Por cobrar</small><b>${money(porCobrar)}</b></div><div class="stat"><small>Gastos anotados</small><b>${gastos.length}</b></div><div class="stat"><small>Margen del mes</small><b>${mes.ing ? Math.round(neto / mes.ing * 100) + ' %' : '—'}</b></div></div>
  <div class="qgrid" style="grid-template-columns:1.4fr 1fr">
    <div class="box"><h3>Ganancia neta por mes</h3><p class="sub">Ventas menos gastos · últimos 12 meses</p>${barChart(months.map(m => ({ ...m, v: Math.max(0, m.ing - m.gas) })), { color: '#2a9d8f', fmt: money })}
      <h3 style="margin-top:18px">Gastos por mes</h3>${barChart(months.map(m => ({ ...m, v: m.gas })), { color: '#e63946', fmt: money })}</div>
    <div class="box"><h3>Gastos de este mes por categoría</h3>${byCat.length ? `<table class="tbl" style="box-shadow:none">${byCat.map(([l, v]) => `<tr><td>${l}</td><td style="text-align:right">${money(v)}</td></tr>`).join('')}</table>` : '<p class="note">Sin gastos anotados este mes.</p>'}
      <p class="note" style="margin-top:10px">💡 Cuando cargas un carrete nuevo en Filamentos te ofrezco anotarlo acá como gasto.</p></div>
  </div>
  <div class="box" style="margin-top:18px"><h3>Gastos anotados</h3>${list.length ? `<div style="overflow:auto"><table class="tbl" style="box-shadow:none"><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th style="text-align:right">Monto</th><th></th></tr>
    ${list.map(g => `<tr><td style="white-space:nowrap">${(g.fecha || '').split('-').reverse().join('/')}</td><td>${esc(g.concepto)}</td><td>${(GASTO_CATS.find(c => c[0] === g.cat) || GASTO_CATS[6])[1]}</td><td style="text-align:right;white-space:nowrap">${money(g.monto)}</td>
    <td style="white-space:nowrap"><button class="ibtn" data-ged="${g.id}" title="Editar">✏️</button><button class="ibtn" data-gdel="${g.id}" title="Borrar">🗑</button></td></tr>`).join('')}</table></div>` : '<p class="note">Todavía no anotaste gastos. Toca “＋ Anotar gasto”.</p>'}</div>`;
  const save = l => { saveList('gastos', l); renderCaja(); };
  $('#gNew').onclick = async () => { const g = await formDialog('Anotar gasto', GASTO_FIELDS, { fecha: today() }); if (g) save([...gastos, { ...g, monto: +g.monto || 0, id: uid() }]); };
  $('#caja').querySelectorAll('[data-ged]').forEach(b => b.onclick = async () => { const i = gastos.findIndex(x => x.id === b.dataset.ged), g = await formDialog('Editar gasto', GASTO_FIELDS, gastos[i]); if (g) { gastos[i] = { ...gastos[i], ...g, monto: +g.monto || 0 }; save(gastos); } });
  $('#caja').querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { if (confirm('¿Borrar este gasto?')) save(gastos.filter(x => x.id !== b.dataset.gdel)); });
  $('#gCsv').onclick = () => { const cols = ['fecha', 'concepto', 'cat', 'monto']; download(new Blob(['﻿' + cols.join(';') + '\n' + list.map(g => cols.map(c => `"${String(g[c] ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' }), `gastos_${slug(Settings.brand)}_${today()}.csv`); };
}
/* Al guardar un carrete nuevo, ofrece anotarlo como gasto */
const _saveListCaja = saveList;
saveList = function (k, v) {
  if (k === 'spools') { const old = new Set((store.get('spools') || []).map(s => s.id)), nuevos = (v || []).filter(s => !old.has(s.id) && +s.precio > 0);
    const ok = _saveListCaja(k, v); if (ok && nuevos.length) setTimeout(() => { for (const s of nuevos) if (confirm(`¿Anotar ${money(s.precio)} del carrete "${s.marca || ''} ${s.material || ''} ${s.nombre || ''}" como gasto en Caja?`.replace(/\s+/g, ' '))) { const g = store.get('gastos') || []; g.push({ id: uid(), fecha: today(), concepto: `Carrete ${[s.marca, s.material, s.nombre || s.color].filter(Boolean).join(' ')}`, cat: 'filamento', monto: +s.precio }); _saveListCaja('gastos', g); toast('Gasto anotado en Caja ✔'); } }, 50); return ok; }
  const ok = _saveListCaja(k, v); if (ok && k === 'orders') trackSyncAll(v); return ok;
};

/* ============================== CLIENTES ============================== */
let cquery = '';
const ckey = s => String(s || '').trim().toLowerCase();
function clientList() {
  const m = new Map();
  for (const o of store.get('orders') || []) { if (!o.cliente) continue; const k = ckey(o.cliente); const c = m.get(k) || { k, nombre: o.cliente, contacto: '', n: 0, total: 0, saldo: 0, ultimo: '', direccion: '', localidad: '' };
    if (o.estado !== 'cancelado') { c.n += 1; c.total += +o.precio || 0; if (o.estado !== 'entregado' || o.debe) c.saldo += o.precio - (o.sena || 0); }
    const d = o.creado || o.entrega || ''; if (d >= c.ultimo) { c.ultimo = d; c.nombre = o.cliente; if (o.contacto) c.contacto = o.contacto; if (o.direccion) c.direccion = o.direccion; if (o.localidad) c.localidad = o.localidad; } else if (!c.contacto && o.contacto) c.contacto = o.contacto;
    m.set(k, c); }
  return [...m.values()];
}
function renderClientes() {
  const notes = store.get('clientNotes') || {}, all = clientList().sort((a, b) => b.total - a.total), hace = d => d ? Math.floor((Date.now() - new Date(d)) / 864e5) : 9999;
  const rows = cquery ? all.filter(c => (c.nombre + ' ' + c.contacto + ' ' + (notes[c.k] || '')).toLowerCase().includes(cquery.toLowerCase())) : all;
  const frec = all.filter(c => c.n >= 2).length, dorm = all.filter(c => hace(c.ultimo) > 90), wa = (c, t) => `https://wa.me/${c.contacto.replace(/\D/g, '')}?text=${encodeURIComponent(t)}`;
  $('#clientes').innerHTML = `<div class="hero"><div><h1>Clientes</h1><p>Se arma solo con tus pedidos: cuánto compró cada uno, cuándo fue la última vez y qué le debe al taller.</p></div>
    <div style="display:flex;gap:8px"><button class="btn ghost" id="cCsv">⬇ Exportar (CSV)</button></div></div>
  <div class="cards4"><div class="stat"><small>Clientes</small><b>${all.length}</b></div><div class="stat"><small>Volvieron a comprar</small><b>${frec}</b></div><div class="stat"><small>Sin comprar hace +90 días</small><b>${dorm.length}</b></div><div class="stat"><small>Le deben al taller</small><b>${money(all.reduce((a, c) => a + Math.max(0, c.saldo), 0))}</b></div></div>
  <div class="toolbar"><label class="search" style="min-width:240px">🔎<input id="cq" placeholder="Buscar cliente, teléfono o nota" value="${esc(cquery)}"></label></div>
  ${rows.length ? `<div style="overflow:auto"><table class="tbl"><tr><th>Cliente</th><th>Pedidos</th><th>Total comprado</th><th>Saldo</th><th>Último pedido</th><th>Nota</th><th></th></tr>
  ${rows.map(c => { const dd = hace(c.ultimo); return `<tr><td><b>${esc(c.nombre)}</b>${c.contacto ? `<br><small style="color:var(--muted)">${esc(c.contacto)}</small>` : ''}${c.localidad ? `<br><small style="color:var(--muted)">📍 ${esc(c.localidad)}</small>` : ''}</td>
    <td>${c.n}${c.n >= 3 ? ' ⭐' : ''}</td><td style="white-space:nowrap">${money(c.total)}</td><td style="white-space:nowrap;${c.saldo > 0 ? 'color:#e63946;font-weight:800' : ''}">${money(c.saldo)}</td>
    <td style="white-space:nowrap">${c.ultimo ? c.ultimo.split('-').reverse().join('/') : '—'}${dd < 9999 ? `<br><small style="color:var(--muted)">hace ${dd} días</small>` : ''}</td>
    <td style="max-width:220px"><small>${esc(notes[c.k] || '')}</small></td>
    <td style="white-space:nowrap">${c.contacto ? `<a class="ibtn" target="_blank" title="Escribir por WhatsApp" href="${wa(c, `¡Hola ${c.nombre}! Te escribo de ${Settings.brand}.`)}">💬</a>${dd > 60 ? `<a class="ibtn" target="_blank" title="Invitar a volver a comprar" href="${wa(c, `¡Hola ${c.nombre}! ¿Cómo estás? Te escribo de ${Settings.brand}: tenemos diseños nuevos y, por ser cliente, te hago un precio especial en tu próximo pedido. ¿Te muestro?`)}">🎁</a>` : ''}${c.saldo > 0 ? `<a class="ibtn" target="_blank" title="Recordar saldo" href="${wa(c, `¡Hola ${c.nombre}! Te recuerdo que queda un saldo de ${money(c.saldo)} por tu pedido en ${Settings.brand}. ¡Gracias!`)}">💲</a>` : ''}` : ''}
      <button class="ibtn" data-cnote="${esc(c.k)}" title="Nota del cliente">📝</button><button class="ibtn" data-cord="${esc(c.nombre)}" title="Ver sus pedidos">📋</button></td></tr>`; }).join('')}</table></div>`
    : `<div class="box" style="text-align:center;color:var(--muted)">${all.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay clientes: aparecen solos cuando cargas pedidos.'}</div>`}`;
  $('#cq').oninput = e => { cquery = e.target.value; clearTimeout(renderClientes._t); renderClientes._t = setTimeout(() => { renderClientes(); const q = $('#cq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); };
  $('#clientes').querySelectorAll('[data-cnote]').forEach(b => b.onclick = async () => { const k = b.dataset.cnote, r = await formDialog('Nota del cliente', [{ k: 'nota', label: 'Gustos, colores, fechas importantes, cómo paga…', t: 'area' }], { nota: notes[k] || '' }); if (r) { notes[k] = r.nota; store.set('clientNotes', notes); renderClientes(); } });
  $('#clientes').querySelectorAll('[data-cord]').forEach(b => b.onclick = () => { oquery = b.dataset.cord; ofilter = 'todos'; location.hash = '#/orders'; });
  $('#cCsv').onclick = () => { const cols = ['nombre', 'contacto', 'localidad', 'direccion', 'n', 'total', 'saldo', 'ultimo']; download(new Blob(['﻿' + [...cols, 'nota'].join(';') + '\n' + all.map(c => [...cols.map(k => c[k]), notes[c.k] || ''].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' }), `clientes_${slug(Settings.brand)}_${today()}.csv`); };
}

/* ============================== SEGUIMIENTO DEL PEDIDO PARA EL CLIENTE ============================== */
const trkToken = () => { const a = new Uint8Array(18), c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; crypto.getRandomValues(a); return [...a].map(x => c[x % c.length]).join(''); };
const trkLink = t => location.origin + location.pathname + '#/seguir/' + t;
async function trackData(o) {
  let thumb = ''; if (o.thumb) try { thumb = await resizeImage(o.thumb, 160); } catch (e) { }
  return { brand: Settings.brand, wa: Settings.wa || '', cliente: (o.cliente || '').split(' ')[0], producto: o.producto || '', cant: +o.cant || 1, estado: o.estado || 'pendiente', entrega: o.entrega || '', total: +o.precio || 0, saldo: Math.max(0, (+o.precio || 0) - (+o.sena || 0)), thumb, cur: Settings.currency };
}
const trkSig = o => JSON.stringify([o.cliente, o.producto, o.cant, o.estado, o.entrega, o.precio, o.sena, Settings.brand, Settings.wa]);
async function trackPush(o) { await inboxCall('almix_track_put', { p_secret: ensureSyncCode(), p_token: o.trk, p_data: await trackData(o) }); const s = store.get('trkSig') || {}; s[o.id] = trkSig(o); store.set('trkSig', s); }
function trackSyncAll(list) {
  const s = store.get('trkSig') || {};
  for (const o of list || []) if (o.trk && s[o.id] !== trkSig(o)) trackPush(o).catch(e => console.warn('seguimiento', e));
}
async function openTracking(o) {
  const list = store.get('orders') || [], i = list.findIndex(x => x.id === o.id); if (i < 0) return;
  if (!list[i].trk) { list[i].trk = trkToken(); store.set('orders', list); if (location.hash === '#/orders') renderOrders(); }
  o = list[i]; const d = $('#formDlg'); $('#formTitle').textContent = '📦 Seguimiento del pedido'; $('#formBody').innerHTML = '<p class="note">Publicando el estado…</p>'; d.returnValue = ''; d.onclose = null; d.showModal();
  try { await trackPush(o); } catch (e) { $('#formBody').innerHTML = `<p class="note">No se pudo publicar: ${esc(e.message)}</p>`; return; }
  const url = trkLink(o.trk), msg = `¡Hola ${o.cliente}! Puedes ver en qué estado está tu pedido de ${Settings.brand} acá: ${url}`;
  $('#formBody').innerHTML = `<p>Tu cliente ve en esta página el estado de su pedido, la fecha de entrega y el saldo. <b>Se actualiza sola</b> cada vez que cambias el pedido.</p>
    <div class="fld"><label class="l">Enlace de seguimiento</label><input readonly value="${esc(url)}" onclick="this.select()"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn ghost" id="tkCopy">📋 Copiar enlace</button>${o.contacto ? `<a class="btn acc" target="_blank" href="https://wa.me/${o.contacto.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}">💬 Enviar por WhatsApp</a>` : ''}<a class="btn ghost" target="_blank" href="${esc(url)}">👀 Ver como cliente</a><button type="button" class="btn ghost" id="tkOff">Desactivar</button></div>`;
  $('#tkCopy').onclick = () => navigator.clipboard.writeText(url).then(() => toast('Enlace copiado ✔'), () => prompt('Copia este enlace:', url));
  $('#tkOff').onclick = async () => { if (!confirm('El enlace dejará de funcionar. ¿Desactivar?')) return; try { await inboxCall('almix_track_delete', { p_secret: ensureSyncCode(), p_token: o.trk }); } catch (e) { } const l = store.get('orders') || [], k = l.findIndex(x => x.id === o.id); if (k >= 0) { delete l[k].trk; store.set('orders', l); } d.close(); if (location.hash === '#/orders') renderOrders(); toast('Seguimiento desactivado'); };
}
async function renderSeguir(token) {
  document.body.classList.add('trkview'); const el = $('#seguir'); el.innerHTML = '<div class="box" style="max-width:560px;margin:30px auto;text-align:center"><p class="note">Buscando tu pedido…</p></div>';
  let r = null; try { r = await inboxCall('almix_track_get', { p_token: token }); } catch (e) { }
  if (!r || !r.data) { el.innerHTML = '<div class="box" style="max-width:560px;margin:30px auto;text-align:center"><h2>No encontramos este pedido</h2><p class="note">El enlace puede estar mal copiado o el taller lo desactivó. Escríbele al taller para consultar.</p></div>'; return; }
  const o = r.data, steps = [['pendiente', 'Recibido', '📝'], ['imprimiendo', 'Imprimiendo', '🖨️'], ['listo', 'Listo para entregar', '📦'], ['entregado', 'Entregado', '🎉']], cur = steps.findIndex(s => s[0] === o.estado), canc = o.estado === 'cancelado';
  const mon = v => (o.cur || '$') + ' ' + Math.round(v).toLocaleString('es');
  document.title = 'Tu pedido · ' + o.brand;
  el.innerHTML = `<div class="box" style="max-width:560px;margin:24px auto;padding:22px">
    <div style="text-align:center"><small style="color:var(--muted);font-weight:700">${esc(o.brand)}</small><h1 style="margin:4px 0 2px;font-size:24px">${o.cliente ? '¡Hola ' + esc(o.cliente) + '!' : 'Tu pedido'}</h1><p class="note" style="margin:0">Así va tu pedido</p></div>
    <div style="display:flex;gap:12px;align-items:center;margin:18px 0;padding:12px;border:1px solid var(--line);border-radius:14px">${o.thumb ? `<img src="${o.thumb}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px">` : '<span style="font-size:40px">🧩</span>'}<div><b>${esc(o.producto)}</b><br><small style="color:var(--muted)">Cantidad: ${o.cant}</small></div></div>
    ${canc ? '<p style="text-align:center;font-weight:800;color:#e63946">Este pedido fue cancelado.</p>' : `<div style="display:flex;justify-content:space-between;position:relative;margin:8px 0 18px">
      <div style="position:absolute;left:12%;right:12%;top:20px;height:4px;background:var(--line);border-radius:4px"><div style="height:100%;width:${Math.max(0, cur) / 3 * 100}%;background:var(--accent);border-radius:4px"></div></div>
      ${steps.map((s, i) => `<div style="flex:1;text-align:center;position:relative"><div style="width:44px;height:44px;margin:0 auto;border-radius:50%;display:grid;place-items:center;font-size:20px;background:${i <= cur ? 'var(--accent)' : 'var(--card)'};border:3px solid ${i <= cur ? 'var(--accent)' : 'var(--line)'}">${s[2]}</div><small style="display:block;margin-top:6px;font-weight:${i === cur ? 800 : 600};color:${i <= cur ? 'var(--ink)' : 'var(--muted)'}">${s[1]}</small></div>`).join('')}</div>`}
    <table class="tbl" style="box-shadow:none">${o.entrega ? `<tr><td>Entrega estimada</td><td style="text-align:right"><b>${o.entrega.split('-').reverse().join('/')}</b></td></tr>` : ''}<tr><td>Total</td><td style="text-align:right">${mon(o.total)}</td></tr><tr><td>Saldo a pagar</td><td style="text-align:right"><b>${o.saldo > 0 ? mon(o.saldo) : 'Pagado ✔'}</b></td></tr></table>
    <p class="note" style="text-align:center;margin-top:12px">Actualizado: ${new Date(r.updated_at).toLocaleString('es')}</p>
    ${o.wa ? `<div style="text-align:center;margin-top:10px"><a class="btn acc" target="_blank" href="https://wa.me/${String(o.wa).replace(/\D/g, '')}?text=${encodeURIComponent('¡Hola! Te consulto por mi pedido: ' + o.producto)}">💬 Consultar al taller</a></div>` : ''}</div>`;
}

/* ---------- Menú ---------- */
{
  const m = $('#ddBiz').closest('.dd').querySelector('.ddm'), st = m.querySelector('[data-go="stats"]');
  st.insertAdjacentHTML('afterend', '<button class="navbtn" data-go="caja">💰 Caja</button><button class="navbtn" data-go="clientes">👥 Clientes</button>');
  m.querySelectorAll('[data-go="caja"],[data-go="clientes"]').forEach(b => b.addEventListener('click', () => location.hash = '#/' + b.dataset.go));
}
tool({ id: 'finanzas', name: 'Caja y gastos', cat: 'negocio', emo: '💰', grad: ['#a8e063', '#2a9d8f'], tags: ['Nuevo'], desc: 'Anota tus gastos y mira la ganancia neta del mes: ventas menos filamento, repuestos, envíos y más.', link: 'caja' });
tool({ id: 'clientes', name: 'Clientes', cat: 'negocio', emo: '👥', grad: ['#fbc2eb', '#a18cd1'], tags: ['Nuevo'], desc: 'Tu lista de clientes armada sola con los pedidos: cuánto compró cada uno, saldos, notas y mensajes por WhatsApp.', link: 'clientes' });
