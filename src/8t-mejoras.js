
/* ============================== TIENDA ONLINE, PAGO, AGENDA Y ESTADÍSTICAS ONLINE ============================== */
/* ---- Tienda online en la nube: la misma tienda descargable, publicada con un enlace fijo ---- */
function tiendaTok() { let t = store.get('tiendaTok'); if (!t) { t = rndTok(20); store.set('tiendaTok', t); } return t; }
const tiendaURL = () => location.origin + location.pathname + '#/tienda/' + tiendaTok();
async function publishTienda() {
  const list = store.get('catalog') || []; if (!list.length) throw new Error('Tu catálogo está vacío: agrega productos primero');
  await inboxCall('almix_tienda_put', { p_secret: ensureSyncCode(), p_token: tiendaTok(), p_html: catalogHTML(list) });
  store.set('tiendaPub', Date.now());
}
async function openTiendaPublic(tok) {
  document.body.innerHTML = '<p style="font-family:system-ui;text-align:center;margin-top:40px;color:#6b7080">Cargando la tienda…</p>';
  let html = null; try { html = await inboxCall('almix_tienda_get', { p_token: tok }); } catch (e) { }
  if (!html) { document.body.innerHTML = '<div style="font-family:system-ui;text-align:center;margin-top:40px"><h2>Tienda no encontrada</h2><p style="color:#6b7080">Puede que todavía no esté publicada.</p></div>'; return; }
  document.open(); document.write(html); document.close();
}
const _renderCatalogT = renderCatalog;
renderCatalog = function () {
  _renderCatalogT(); const pub = store.get('tiendaPub'), hero = $('#catalog .hero'); if (!hero) return;
  hero.insertAdjacentHTML('afterend', `<div class="box" style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><b>☁ Tienda online</b>
    ${pub ? `<input readonly value="${esc(tiendaURL())}" style="flex:1;min-width:200px;border:1px solid var(--line);border-radius:8px;padding:6px" onclick="this.select()"><button type="button" class="btn ghost sm" id="tCopy">📋 Copiar</button><button type="button" class="btn ghost sm" id="tQr">QR</button><a class="btn ghost sm" target="_blank" href="${esc(tiendaURL())}">👁 Ver</a><button type="button" class="btn acc sm" id="tPub">↻ Actualizar</button><small class="note" style="margin:0">Se actualiza sola cuando cambias el catálogo · ${new Date(pub).toLocaleString('es')}</small>`
      : '<span class="note" style="margin:0;flex:1">Publica tu catálogo con un enlace fijo para Instagram o WhatsApp, sin mandar archivos.</span><button type="button" class="btn acc sm" id="tPub">☁ Publicar tienda online</button>'}</div>`);
  $('#tPub').onclick = async () => { $('#tPub').disabled = true; try { await publishTienda(); toast('Tienda online publicada ✔'); renderCatalog(); } catch (e) { toast(e.message, true); $('#tPub').disabled = false; } };
  if ($('#tCopy')) $('#tCopy').onclick = () => navigator.clipboard.writeText(tiendaURL()).then(() => toast('Enlace copiado ✔'));
  if ($('#tQr')) $('#tQr').onclick = () => { const w = window.open('', '_blank'); if (w) w.document.write(`<title>QR tienda</title><div style="text-align:center;font-family:system-ui;margin-top:30px"><h2>${esc(Settings.brand)}</h2><img src="${qrData(tiendaURL(), 8)}" style="width:320px;image-rendering:pixelated"><p>${esc(tiendaURL())}</p></div>`); };
};
let tiendaT = 0;
const _saveListT = saveList;
saveList = function (k, v) { const ok = _saveListT(k, v); if (ok && k === 'catalog' && store.get('tiendaPub') && !CUSTOMER) { clearTimeout(tiendaT); tiendaT = setTimeout(() => publishTienda().catch(e => console.warn('tienda', e)), 3000); } return ok; };

/* ---- Enlace de pago para la seña ---- */
const payOk = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '').trim());
const _shopForLinkP = shopForLink;
shopForLink = function () { const s = store.get('shopCfg') || {}, o = _shopForLinkP(); const pay = payOk(s.linkPago) ? s.linkPago.trim() : ''; if (!pay) return o; return { ...(o || { env: 0, envGratis: 0, minPed: 0, sena: 0, pago: '', cup: [] }), payUrl: pay }; };
const _orderDoneP = orderDone;
orderDone = function (o, st) {
  _orderDoneP(o, st); const u = (CUSTOMER && CUSTOMER.sh && CUSTOMER.sh.payUrl) || o.payUrl; if (!u || !payOk(u)) return;
  const row = $('#formBody .carttimer') || $('#formBody p'); row.insertAdjacentHTML('afterend', `<a class="btn acc" target="_blank" rel="noopener" href="${esc(u)}" style="margin-top:8px;display:inline-block">💳 Pagar ${o.sena ? 'la seña de ' + money(o.sena) : 'online'}</a>`);
};

/* ---- Agenda de entregas ---- */
let agMes = 0;
const isLate = o => o.entrega && o.entrega < today() && !['entregado', 'cancelado'].includes(o.estado);
function renderAgenda() {
  const el = $('#agenda'), list = (store.get('orders') || []).filter(o => o.entrega && o.estado !== 'cancelado'), late = list.filter(isLate);
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + agMes); const y = base.getFullYear(), m = base.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const col = e => (ESTADOS.find(x => x[0] === e) || ESTADOS[0])[2], hoy = today();
  const next7 = list.filter(o => o.entrega >= hoy && o.entrega <= addWorkDays(7, 'corridos') && o.estado !== 'entregado').sort((a, b) => a.entrega.localeCompare(b.entrega));
  const chip = o => `<div class="agi" data-ag="${o.id}" style="border-left:3px solid ${isLate(o) ? '#e63946' : col(o.estado)}">${esc(o.cliente || 'Cliente')}<small>${esc(String(o.producto || '').slice(0, 40))}</small></div>`;
  let cells = ''; for (let k = 0; k < first; k++) cells += '<div class="agd off"></div>';
  for (let d = 1; d <= days; d++) { const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, os = list.filter(o => o.entrega === iso); cells += `<div class="agd${iso === hoy ? ' hoy' : ''}"><b>${d}</b>${os.map(chip).join('')}</div>`; }
  el.innerHTML = `<div class="hero"><div><h1>📅 Agenda de entregas</h1><p>Tus pedidos según la fecha de entrega. Los atrasados aparecen en rojo.</p></div></div>
    ${late.length ? `<div class="box" style="border:2px solid #e63946;margin-bottom:12px"><b style="color:#e63946">⏰ ${late.length} pedido${late.length > 1 ? 's' : ''} atrasado${late.length > 1 ? 's' : ''}</b>${late.map(o => `<div class="agrow" data-ag="${o.id}"><span>${esc(o.cliente || 'Cliente')} · ${esc(String(o.producto || '').slice(0, 50))}</span><small>era para el ${new Date(o.entrega + 'T12:00').toLocaleDateString('es')}</small></div>`).join('')}</div>` : ''}
    <div class="box" style="margin-bottom:12px"><b>Próximos 7 días</b>${next7.length ? next7.map(o => `<div class="agrow" data-ag="${o.id}"><span>${esc(o.cliente || 'Cliente')} · ${esc(String(o.producto || '').slice(0, 50))}</span><small>${fechaLarga(o.entrega)} · ${esc((ESTADOS.find(x => x[0] === o.estado) || ['', ''])[1])}</small></div>`).join('') : '<p class="note" style="margin:6px 0 0">No hay entregas esta semana.</p>'}</div>
    <div class="box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><button type="button" class="btn ghost sm" id="agPrev">←</button><b>${(t => t[0].toUpperCase() + t.slice(1))(base.toLocaleDateString('es', { month: 'long', year: 'numeric' }))}</b><button type="button" class="btn ghost sm" id="agNext">→</button></div>
    <div class="agg">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => `<div class="agh">${d}</div>`).join('')}${cells}</div></div>`;
  $('#agPrev').onclick = () => { agMes--; renderAgenda(); }; $('#agNext').onclick = () => { agMes++; renderAgenda(); };
  el.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => agendaOrder(b.dataset.ag));
}
function agendaOrder(id) {
  const o = (store.get('orders') || []).find(x => x.id === id); if (!o) return; const d = $('#formDlg');
  $('#formTitle').textContent = '📋 ' + (o.cliente || 'Pedido');
  $('#formBody').innerHTML = `<p><b>${esc(o.producto || '')}</b>${o.cant > 1 ? ' × ' + o.cant : ''}<br>Entrega: ${o.entrega ? fechaLarga(o.entrega) : '—'}${isLate(o) ? ' <b style="color:#e63946">(atrasado)</b>' : ''}<br>Estado: ${esc((ESTADOS.find(x => x[0] === o.estado) || ['', ''])[1])} · ${money(o.precio)}</p>
    <div class="fld"><label class="l">Cambiar fecha de entrega</label><input type="date" id="agF" value="${o.entrega || ''}"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn acc" id="agSave">Guardar fecha</button>${o.contacto ? '<button type="button" class="btn ghost" id="agMsg">💬 Mensaje</button>' : ''}<button type="button" class="btn ghost" id="agGo">Ver en Pedidos</button></div>`;
  $('#agSave').onclick = () => { const l = store.get('orders') || [], k = l.findIndex(x => x.id === id); if (k < 0) return; l[k].entrega = $('#agF').value; if (saveList('orders', l)) { toast('Fecha actualizada ✔'); d.close(); renderAgenda(); } };
  if ($('#agMsg')) $('#agMsg').onclick = () => openWaMsg(o);
  $('#agGo').onclick = () => { d.close(); location.hash = '#/orders'; };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="orders"]').insertAdjacentHTML('afterend', '<button class="navbtn" id="navAgenda">📅 Agenda</button>');
$('#navAgenda').addEventListener('click', () => { $('#dd').classList.remove('open'); location.hash = '#/agenda'; });
if (!CUSTOMER) setTimeout(() => { const late = (store.get('orders') || []).filter(isLate); if (late.length && store.get('lateWarn') !== today()) { store.set('lateWarn', today()); toast(`⏰ Tienes ${late.length} pedido${late.length > 1 ? 's' : ''} atrasado${late.length > 1 ? 's' : ''}: míralos en Negocio → Agenda`, true); } }, 6000);

/* ---- Estadísticas de la tienda online ---- */
function logOnline(o) {
  if (!o || !(o.items || o.producto)) return; const l = store.get('ventasOnline') || [];
  l.push({ fecha: today(), nro: o.nro || '', total: +(o.total ?? o.precio) || 0, cupon: o.cupon || '', cupDesc: +o.cupDesc || 0, gc: !!(o.cupon && /^GC-/.test(o.cupon)), items: (o.items || [{ tool: o.tool, producto: o.producto, cant: 1, total: +o.precio || 0 }]).map(i => ({ tool: i.tool || '', cant: +i.cant || 1, total: +i.total || 0 })) });
  store.set('ventasOnline', l.slice(-2000));
}
const _renderStatsO = renderStats;
renderStats = function () {
  _renderStatsO(); const l = store.get('ventasOnline') || [], el = $('#stats'); if (!el) return;
  const mes = today().slice(0, 7), lm = l.filter(v => v.fecha.startsWith(mes)), tot = l.reduce((a, v) => a + v.total, 0), totM = lm.reduce((a, v) => a + v.total, 0);
  const prod = {}; for (const v of l) for (const i of v.items) { const n = (TOOLS.find(t => t.id === i.tool) || {}).name || 'Otros'; prod[n] = (prod[n] || 0) + i.cant; }
  const top = Object.entries(prod).sort((a, b) => b[1] - a[1]).slice(0, 6), maxQ = top.length ? top[0][1] : 1;
  const cups = {}; for (const v of l) if (v.cupon) cups[v.gc ? 'Gift cards' : v.cupon] = (cups[v.gc ? 'Gift cards' : v.cupon] || 0) + 1;
  el.insertAdjacentHTML('beforeend', `<div class="box" style="margin-top:18px"><h3 style="margin-top:0">🛒 Tienda online</h3>${!l.length ? '<p class="note">Todavía no aceptaste pedidos del enlace para clientes. Los vas a ver acá desde el primero que aceptes.</p>' : `
    <div class="cards4"><div class="stat"><small>Pedidos online</small><b>${l.length}</b></div><div class="stat"><small>Vendido online</small><b>${money(tot)}</b></div><div class="stat"><small>Este mes</small><b>${money(totM)}</b><small>${lm.length} pedido${lm.length === 1 ? '' : 's'}</small></div><div class="stat"><small>Ticket promedio</small><b>${money(tot / l.length)}</b></div></div>
    <div class="two" style="margin-top:12px"><div><b>Lo más pedido</b>${top.map(([n, q]) => `<div style="margin:6px 0"><small>${esc(n)} · ${q} u.</small><div style="height:8px;border-radius:4px;background:var(--line)"><div style="height:8px;border-radius:4px;background:var(--accent);width:${Math.round(q / maxQ * 100)}%"></div></div></div>`).join('')}</div>
    <div><b>Cupones y gift cards</b>${Object.keys(cups).length ? Object.entries(cups).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0"><small>${esc(c)}</small><b>${n}</b></div>`).join('') : '<p class="note">Ningún pedido usó códigos todavía.</p>'}<p class="note">${Math.round(l.filter(v => v.cupon).length / l.length * 100)} % de los pedidos usó un código.</p></div></div>`}</div>`);
};
