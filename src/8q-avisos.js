
/* ============================== AVISOS Y MIS PEDIDOS ============================== */
/* ---- Dueño: aviso con sonido cuando entra un pedido online (mientras la página está abierta) ---- */
function beep() { try { const A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime; [[880, 0], [1175, 0.16]].forEach(([f, d]) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.3); o.connect(g).connect(A.destination); o.start(t + d); o.stop(t + d + 0.32); }); setTimeout(() => A.close(), 800); } catch (e) { } }
const avisosOn = () => store.get('avisos') !== false;
function setNavDot(n) { const b = $('#ddBiz'); if (!b) return; let s = b.querySelector('.ndot'); if (n && !s) { b.insertAdjacentHTML('beforeend', '<span class="ndot"></span>'); s = b.querySelector('.ndot'); } if (s) { s.textContent = n || ''; s.classList.toggle('hidden', !n); } }
async function checkNewOrders(first = false) {
  if (CUSTOMER || !sync().code) return; let l; try { l = await inboxList(); } catch (e) { return; }
  const seen = new Set(store.get('inboxSeen') || []), nuevos = l.filter(r => !seen.has(r.id));
  setNavDot(l.length); if (location.hash === '#/orders') refreshInboxBadge();
  if (!nuevos.length || !avisosOn()) return;
  if (first && !store.get('inboxSeen')) { store.set('inboxSeen', l.map(r => r.id)); return; }
  store.set('inboxSeen', [...seen, ...nuevos.map(r => r.id)].slice(-500));
  const o = nuevos[0].data || {}, txt = nuevos.length > 1 ? `${nuevos.length} novedades en Pedidos online` : o.tipo === 'especial' ? `Consulta a medida de ${o.cliente || 'un cliente'}` : o.tipo === 'resena' ? `Nueva reseña de ${o.cliente || 'un cliente'}: ${'★'.repeat(+o.estrellas || 0)}` : `Pedido online de ${o.cliente || 'un cliente'} · ${money(o.total || o.precio)}`;
  beep(); toast('📥 ' + txt);
  if ('Notification' in window && Notification.permission === 'granted') { try { const n = new Notification(Settings.brand + ' · ' + txt, { body: 'Toca para verlo en Pedidos online', icon: 'icon-192.png', tag: 'almix-pedido' }); n.onclick = () => { window.focus(); location.hash = '#/orders'; setTimeout(() => openInbox(), 400); n.close(); }; } catch (e) { } }
}
if (!CUSTOMER) { setTimeout(() => checkNewOrders(true), 4000); setInterval(() => checkNewOrders(false), 90000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewOrders(false); }); }
const _openInboxAv = openInbox;
openInbox = async function () {
  await _openInboxAv();
  try { const l = await inboxList(); store.set('inboxSeen', [...new Set([...(store.get('inboxSeen') || []), ...l.map(r => r.id)])].slice(-500)); } catch (e) { }
  const body = $('#formBody'); if (!body) return;
  const perm = 'Notification' in window ? Notification.permission : 'na';
  body.insertAdjacentHTML('afterbegin', `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><label class="chk" style="margin:0"><input type="checkbox" id="avOn"${avisosOn() ? ' checked' : ''}> 🔔 Avisarme con sonido cuando llegue un pedido</label>${perm === 'default' ? '<button type="button" class="btn ghost sm" id="avPerm">Activar notificaciones</button>' : ''}</div>`);
  $('#avOn').onchange = e => { store.set('avisos', e.target.checked); if (e.target.checked) beep(); };
  if ($('#avPerm')) $('#avPerm').onclick = async () => { try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notificaciones activadas ✔' : 'El navegador no dio permiso', r !== 'granted'); } catch (e) { } $('#avPerm').remove(); };
};

/* ---- Al marcar Listo o Entregado, sugerir el mensaje para el cliente ---- */
document.addEventListener('change', e => {
  const s = e.target; if (!s || !s.dataset || !s.dataset.st || !['listo', 'entregado'].includes(s.value) || store.get('sugMsg') === false) return;
  setTimeout(() => { const o = (store.get('orders') || []).find(x => x.id === s.dataset.st); if (o && String(o.contacto || '').replace(/\D/g, '').length >= 6) openWaMsg(o); }, 250);
});

/* ---- Cliente: mis pedidos (quedan guardados en su celular) ---- */
function misPedidos() { return store.get('misPedidos') || []; }
const _sendCartMis = sendCart;
sendCart = async function (info) {
  const c = cartGet(), snap = c.items.map(i => ({ tool: i.tool, name: i.name, emo: i.emo, det: i.det, qty: i.qty, unit: i.unit, thumb: i.thumb, diseno: i.diseno, medidas: i.medidas }));
  await _sendCartMis(info);
  const last = store.get('lastOrder'); if (!last) return;
  const l = misPedidos(); l.unshift({ ...last, snap }); while (l.length > 20) l.pop();
  try { store.set('misPedidos', l); } catch (e) { store.set('misPedidos', l.slice(0, 5).map(x => ({ ...x, snap: x.snap.map(i => ({ ...i, thumb: null })) }))); }
  misBtn();
};
function misBtn() { if (!CUSTOMER || $('#misPedBtn') || !misPedidos().length) return; $('.hero p').insertAdjacentHTML('afterend', '<button type="button" class="btn ghost" id="misPedBtn" style="margin:10px 8px 0 0">🧾 Mis pedidos</button>'); $('#misPedBtn').onclick = openMisPedidos; }
function openMisPedidos() {
  const d = $('#formDlg'), l = misPedidos(); $('#formTitle').textContent = '🧾 Mis pedidos';
  $('#formBody').innerHTML = !l.length ? '<p class="note">Todavía no hiciste pedidos desde este celular.</p>' : `<p class="note">Tus pedidos a ${esc(Settings.brand)} hechos desde este dispositivo.</p>` + l.map((o, k) => `<div class="box" style="margin:8px 0;padding:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Pedido ${esc(o.nro)}</b><small style="color:var(--muted)">${new Date(o.fecha).toLocaleDateString('es')}</small></div>
    ${(o.snap || []).map(i => `<div style="display:flex;gap:8px;align-items:center;margin-top:6px">${i.thumb ? `<img src="${i.thumb}" style="width:38px;height:38px;border-radius:8px;object-fit:cover">` : `<span style="font-size:24px">${i.emo || '📦'}</span>`}<small style="flex:1">${i.qty} × ${esc(i.name)}${i.det ? ' · ' + esc(i.det) : ''}</small></div>`).join('')}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px"><b>${money(o.total)}</b><span style="display:flex;gap:6px"><button type="button" class="btn ghost sm" data-mrec="${k}">🧾 Comprobante</button><button type="button" class="btn acc sm" data-mrep="${k}">🔁 Volver a pedir</button></span></div></div>`).join('');
  $('#formBody').querySelectorAll('[data-mrec]').forEach(b => b.onclick = () => { const o = l[+b.dataset.mrec]; window.open(URL.createObjectURL(new Blob([receiptHTML(o)], { type: 'text/html' })), '_blank'); });
  $('#formBody').querySelectorAll('[data-mrep]').forEach(b => b.onclick = () => {
    const o = l[+b.dataset.mrep], c = cartGet(); for (const i of o.snap || []) c.items.push({ ...i, id: uid(), img: false });
    if (c.items.length && !c.exp && cartMins()) c.exp = Date.now() + cartMins() * 60000; cartSave(c);
    toast('Lo sumamos a tu carrito. Si alguna imagen tuya era parte del diseño, mándala de nuevo por WhatsApp.'); openCart();
  });
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
if (CUSTOMER) misBtn();
