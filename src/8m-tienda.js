
/* ============================== TIENDA PARA CLIENTES ============================== */
/* Precio sin mostrar costos ni ganancia, cantidad, descuentos por cantidad o monto, carrito con tiempo,
   pedido al buzón del taller y por mail (Gmail del dueño) y botón de contacto personalizado. */

/* ---- Precio: el enlace lleva solo 3 coeficientes (por gramo, por hora y fijo) con la ganancia ya incluida ---- */
function priceCoef() {
  const q = Object.assign(quoteDefaults(), store.get('quote') || {}), pp = printProfile(), M = (1 + q.margin / 100) * (1 + q.tax / 100), f = 1 + q.fail / 100;
  const r = v => Math.round(v * 1e5) / 1e5;
  return { A: r(q.kgPrice / 1000 * f * M), B: r((pp.watts / 1000 * q.kwh + q.printer / Math.max(1, q.life) * (1 + q.maint / 100)) * f * M), C: r((q.labor / 60 * q.rate + q.post + q.pack) * M) };
}
const _clientPriceBase = clientPrice;
clientPrice = function (e) {
  const fp = CUSTOMER && CUSTOMER.fp && S.tool ? CUSTOMER.fp[S.tool.id] : 0;
  if (CUSTOMER && CUSTOMER.k && e && !fp) { const k = CUSTOMER.k, r = CUSTOMER.r || 1; return Math.max(CUSTOMER.min || 0, Math.ceil((e.grams * k.A + e.hours * k.B + k.C) / r) * r); }
  return _clientPriceBase(e);
};

/* ---- Descuentos ---- */
const tiersOf = s => String(s || '').split(',').map(t => t.split(':').map(v => +String(v).replace(/[^\d.]/g, ''))).filter(t => t[0] > 0 && t[1] > 0).sort((a, b) => a[0] - b[0]);
function discountFor(units, sub) {
  const C = CUSTOMER || {}, tq = tiersOf(C.dq), tm = tiersOf(C.dm); let q = null, m = null;
  for (const t of tq) if (units >= t[0]) q = t; for (const t of tm) if (sub >= t[0]) m = t;
  const pq = q ? q[1] : 0, pm = m ? m[1] : 0, pct = Math.max(pq, pm);
  const why = !pct ? '' : pq >= pm ? `${pq} % por llevar ${q[0]} o más unidades` : `${pm} % por compras desde ${money(m[0])}`;
  const nq = tq.find(t => units < t[0] && t[1] > pct), nm = tm.find(t => sub < t[0] && t[1] > pct);
  const next = nq ? `Suma ${nq[0] - units} unidad${nq[0] - units > 1 ? 'es' : ''} más y obtén ${nq[1]} % de descuento` : nm ? `Suma ${money(nm[0] - sub)} más y obtén ${nm[1]} % de descuento` : '';
  return { pct, why, next };
}
function promoText() { const C = CUSTOMER || {}, a = tiersOf(C.dq).map(t => `${t[1]} % desde ${t[0]} unidades`), b = tiersOf(C.dm).map(t => `${t[1]} % desde ${money(t[0])}`); return [...a, ...b].join(' · '); }

/* ---- Carrito con tiempo ---- */
const cartMins = () => CUSTOMER && CUSTOMER.ct != null ? +CUSTOMER.ct : 60;
function cartRaw() { return store.get('cart') || { items: [], exp: 0 }; }
function cartGet() { const c = cartRaw(); if (c.items.length && c.exp && Date.now() > c.exp) { cartClear(true); return { items: [], exp: 0 }; } return c; }
function cartSave(c) { if (!c.items.length) c.exp = 0; store.set('cart', c); cartBadge(); }
function cartClear(expired) { store.set('cart', { items: [], exp: 0 }); cartBadge(); if (expired) toast('Se terminó el tiempo de tu carrito y se vació. Puedes volver a armarlo cuando quieras.', true); }
const SHOP = () => (CUSTOMER && CUSTOMER.sh) || {};
function findCoupon(code, T) {
  const k = String(code || '').trim().toUpperCase(); if (!k) return { error: 'Escribe el código' };
  const c = (SHOP().cup || []).find(x => x.c === k); if (!c) return { error: 'Ese código no existe' };
  if (c.v && today() > c.v) return { error: 'Ese código ya venció' };
  if (c.min && T.sub - T.desc < c.min) return { error: `Ese código es para compras desde ${money(c.min)}` };
  return { c };
}
function cartTotals(c, x = {}) {
  const sh = SHOP(), units = c.items.reduce((a, i) => a + i.qty, 0), sub = c.items.reduce((a, i) => a + i.qty * i.unit, 0), d = discountFor(units, sub), desc = Math.round(sub * d.pct) / 100, after = sub - desc;
  const cu = x.cupon, cupDesc = cu ? Math.min(after, cu.p ? Math.round(after * cu.p) / 100 : +cu.m || 0) : 0, base = after - cupDesc;
  const envio = x.envio && sh.env ? (sh.envGratis && base >= sh.envGratis ? 0 : +sh.env) : 0, total = base + envio;
  return { units, sub, pct: d.pct, why: d.why, next: d.next, desc, cupCode: cu ? cu.c : '', cupDesc, envio, envGratis: !!(x.envio && sh.env && sh.envGratis && base >= sh.envGratis), total, sena: sh.sena ? Math.ceil(total * sh.sena / 100) : 0 };
}
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function cartBadge() {
  const b = $('#cartFab'); if (!b) return; const c = cartRaw(), n = c.items.reduce((a, i) => a + i.qty, 0);
  b.classList.toggle('hidden', !n); $('#cartN').textContent = n; $('#cartT').textContent = c.exp ? '⏳ ' + mmss(c.exp - Date.now()) : '';
  const t = $('#cartTimer'); if (t) t.textContent = c.exp ? mmss(c.exp - Date.now()) : '';
}
async function cartAdd() {
  if (!S.parts.length) return toast('Tu diseño todavía no está listo', true);
  const e = estimate(), unit = clientPrice(e), qty = Math.max(1, Math.round(+$('#cQty').value || 1)), key = batchKey(S.tool);
  let det = key ? String(S.state[key] || '').replace(/\n/g, ' ') : '';
  if ((S.tool.id === 'medallaid' && S.state.qrModo === 'ficha') || (S.tool.id === 'idescolar' && (S.state.qr || S.state.nfc))) det += ` · ficha ${fichaCur().token}${(store.get('fichaPub') || {})[fichaCur().token] ? '' : ' (sin publicar)'}`;
  const imgF = S.tool.params.find(f => f.t === 'img' && (!f.if || f.if(S.state)) && S.images[S.tool.id + '.' + f.k]), id = uid();
  if (imgF) { const im = S.state[imgF.k]; try { await IDB.set('cartimg:' + id, await resizeImage(im.toDataURL ? im.toDataURL('image/png') : imgToData(im), 1000)); } catch (er) { } }
  const sz = new THREE.Box3().setFromObject(Viewer.group).getSize(new THREE.Vector3()), c = cartGet();
  c.items.push({ id, tool: S.tool.id, name: S.tool.name, emo: S.tool.emo, det, qty, unit, thumb: await resizeImage(Viewer.shot(), 240), diseno: location.origin + location.pathname + '#/d/' + S.tool.id + '/' + packJSON(designState()), medidas: `${sz.x.toFixed(0)} × ${sz.y.toFixed(0)} × ${sz.z.toFixed(0)} mm`, img: !!imgF });
  if (c.items.length === 1 && cartMins()) c.exp = Date.now() + cartMins() * 60000;
  cartSave(c); toast('Agregado al carrito 🛒'); openCart();
}
function cartLines(c) { return c.items.map(i => `<div class="cartrow">${i.thumb ? `<img src="${i.thumb}" alt="">` : `<span class="cemo">${i.emo || '📦'}</span>`}<div style="flex:1;min-width:0"><b>${esc(i.name)}</b>${i.det ? `<br><small>${esc(i.det)}</small>` : ''}<br><small style="color:var(--muted)">${money(i.unit)} c/u</small></div>
  <div class="cq"><button type="button" data-cq="${i.id}" data-d="-1">−</button><span>${i.qty}</span><button type="button" data-cq="${i.id}" data-d="1">＋</button></div><b style="min-width:84px;text-align:right">${money(i.qty * i.unit)}</b><button type="button" class="ibtn" data-cx="${i.id}" title="Quitar">✕</button></div>`).join(''); }
function cartSummary(T) { const sh = SHOP(); return `<div class="cartsum"><div><span>Subtotal (${T.units} u.)</span><span>${money(T.sub)}</span></div>${T.pct ? `<div style="color:#2a9d8f"><span>Descuento: ${esc(T.why)}</span><span>− ${money(T.desc)}</span></div>` : ''}${T.cupCode ? `<div style="color:#2a9d8f"><span>Código ${esc(T.cupCode)}</span><span>− ${money(T.cupDesc)}</span></div>` : ''}${T.envio || T.envGratis ? `<div><span>Envío</span><span>${T.envGratis ? '¡Gratis!' : money(T.envio)}</span></div>` : ''}<div class="ctot"><span>Total</span><span>${money(T.total)}</span></div>${T.sena ? `<div style="color:#9a5200"><span>Seña para empezar (${sh.sena} %)</span><span>${money(T.sena)}</span></div>` : ''}${T.next ? `<p class="note" style="margin:4px 0 0">🎁 ${esc(T.next)}</p>` : ''}${sh.minPed && T.sub - T.desc < sh.minPed ? `<p class="note" style="margin:4px 0 0;color:#e63946">Pedido mínimo: ${money(sh.minPed)}</p>` : ''}${sh.env && sh.envGratis && !T.envGratis ? `<p class="note" style="margin:4px 0 0">🚚 Envío gratis desde ${money(sh.envGratis)}</p>` : ''}</div>`; }
function openCart() {
  const d = $('#formDlg'), c = cartGet(); $('#formTitle').textContent = '🛒 Tu carrito';
  if (!c.items.length) { $('#formBody').innerHTML = '<p class="note">Tu carrito está vacío. Elige un producto, personalízalo y tócale “Agregar al carrito”.</p>'; }
  else {
    const T = cartTotals(c);
    $('#formBody').innerHTML = `${c.exp ? `<div class="carttimer">⏳ Guardamos tu carrito y sus precios por <b id="cartTimer">${mmss(c.exp - Date.now())}</b> min</div>` : ''}${cartLines(c)}${cartSummary(T)}
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" id="cKeep">← Seguir eligiendo</button><button type="button" class="btn acc" id="cGo">Finalizar pedido →</button></div>`;
    $('#formBody').querySelectorAll('[data-cq]').forEach(b => b.onclick = () => { const k = cartGet(), it = k.items.find(x => x.id === b.dataset.cq); if (!it) return; it.qty = Math.max(1, it.qty + +b.dataset.d); cartSave(k); openCart(); });
    $('#formBody').querySelectorAll('[data-cx]').forEach(b => b.onclick = () => { const k = cartGet(); k.items = k.items.filter(x => x.id !== b.dataset.cx); cartSave(k); openCart(); });
    $('#cKeep').onclick = () => { d.close(); if (!S.tool) location.hash = '#/'; };
    $('#cGo').onclick = () => checkout();
  }
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
function checkout() {
  const c = cartGet(); if (!c.items.length) return openCart(); const saved = store.get('clienteDatos') || {}, sh = SHOP(); let cup = null;
  const T0 = cartTotals(c); if (sh.minPed && T0.sub - T0.desc < sh.minPed) { toast(`El pedido mínimo es de ${money(sh.minPed)}. Te faltan ${money(sh.minPed - (T0.sub - T0.desc))}.`, true); return openCart(); }
  $('#formTitle').textContent = 'Finalizar pedido';
  $('#formBody').innerHTML = `<div class="two"><div class="fld"><label class="l">Tu nombre *</label><input id="kNom" value="${esc(saved.nombre || '')}"></div><div class="fld"><label class="l">Tu WhatsApp *</label><input id="kTel" inputmode="tel" value="${esc(saved.tel || '')}"></div></div>
    <div class="fld"><label class="l">Tu mail <em>te mandamos el detalle del pedido</em></label><input id="kMail" type="email" value="${esc(saved.email || '')}"></div>
    <div class="two"><div class="fld"><label class="l">Entrega</label><select id="kEnt"><option value="retiro">Retiro en el taller</option><option value="envio">Envío a domicilio${sh.env ? ' (' + money(sh.env) + (sh.envGratis ? ', gratis desde ' + money(sh.envGratis) : '') + ')' : ''}</option></select></div><div class="fld hidden" id="kDirF"><label class="l">Dirección</label><input id="kDir" value="${esc(saved.dir || '')}"></div></div>
    <div class="fld"><label class="l">Comentarios <em>colores, fecha que lo necesitas…</em></label><textarea id="kNot" rows="2"></textarea></div>
    ${(sh.cup || []).length ? `<div class="fld"><label class="l">Código de descuento</label><div style="display:flex;gap:6px"><input id="kCup" style="flex:1;text-transform:uppercase"><button type="button" class="btn ghost" id="kCupOk">Aplicar</button></div></div>` : ''}
    <div id="kSum"></div><div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" id="kBack">← Volver al carrito</button><button type="button" class="btn acc" id="kOk">Confirmar pedido</button></div>`;
  const opts = () => ({ cupon: cup, envio: $('#kEnt').value === 'envio' }), draw = () => { $('#kSum').innerHTML = cartSummary(cartTotals(cartGet(), opts())); };
  draw();
  $('#kEnt').onchange = () => { $('#kDirF').classList.toggle('hidden', $('#kEnt').value !== 'envio'); draw(); };
  if ($('#kCupOk')) $('#kCupOk').onclick = () => { const r = findCoupon($('#kCup').value, cartTotals(cartGet())); if (r.error) { cup = null; toast(r.error, true); } else { cup = r.c; toast(`Código ${cup.c} aplicado ✔`); } draw(); };
  $('#kBack').onclick = () => openCart();
  $('#kOk').onclick = async () => {
    const info = { nombre: $('#kNom').value.trim(), tel: $('#kTel').value.trim(), email: $('#kMail').value.trim(), ent: $('#kEnt').value, dir: $('#kDir').value.trim(), notas: $('#kNot').value.trim(), cupon: cup };
    if (!info.nombre || !info.tel) return toast('Completa tu nombre y tu WhatsApp', true);
    if (info.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email)) return toast('Revisa tu mail', true);
    if (info.ent === 'envio' && !info.dir) return toast('Escribe la dirección de envío', true);
    if ($('#kCup') && $('#kCup').value.trim() && !cup) return toast('Toca “Aplicar” para usar tu código de descuento, o bórralo', true);
    store.set('clienteDatos', { nombre: info.nombre, tel: info.tel, email: info.email, dir: info.dir });
    $('#kOk').disabled = true; $('#kOk').textContent = 'Enviando…';
    try { await sendCart(info); } catch (e) { console.warn(e); toast('No se pudo enviar el pedido: ' + e.message, true); $('#kOk').disabled = false; $('#kOk').textContent = 'Confirmar pedido'; }
  };
}
async function sendCart(info) {
  const c = cartGet(), T = cartTotals(c, { cupon: info.cupon, envio: info.ent === 'envio' }), nro = 'P' + Date.now().toString(36).slice(-5).toUpperCase(), sh = SHOP();
  const items = []; for (const it of c.items) items.push({ tool: it.tool, producto: it.name + (it.det ? ' · ' + it.det : ''), cant: it.qty, unit: it.unit, total: it.qty * it.unit, thumb: it.thumb, diseno: it.diseno, medidas: it.medidas, img: it.img ? (await IDB.get('cartimg:' + it.id)) || null : null });
  const base = { tipo: 'carrito', nro, cliente: info.nombre, contacto: info.tel, email: info.email, entrega: info.ent === 'envio' ? 'Envío a ' + info.dir : 'Retiro en el taller', notas: info.notas, subtotal: T.sub, pct: T.pct, motivo: T.why, descuento: T.desc, cupon: T.cupCode, cupDesc: T.cupDesc, envio: T.envio, sena: T.sena, senaPct: sh.sena || 0, pago: sh.pago || '', payUrl: sh.payUrl || '', total: T.total, cur: Settings.currency, fecha: new Date().toISOString(), producto: `${items.length} producto${items.length > 1 ? 's' : ''}: ${items.map(i => i.producto).join(' / ')}`.slice(0, 300), precio: T.total, thumb: items[0]?.thumb || null };
  let data = { ...base, items }; if (JSON.stringify(data).length > 2.6e6) { data = { ...base, items: items.map(i => ({ ...i, img: null })), notas: (info.notas ? info.notas + ' · ' : '') + 'Las imágenes eran muy pesadas: pídeselas por WhatsApp.' }; }
  let inbox = false; if (CUSTOMER && CUSTOMER.ib) { await inboxCall('almix_inbox_send', { p_inbox: CUSTOMER.ib, p_data: data }, CUSTOMER.su, CUSTOMER.sk); inbox = true; }
  let mailed = false; const mail = { ...base, marca: Settings.brand, wa: Settings.wa || '', items: items.map(i => ({ producto: i.producto, cant: i.cant, unit: i.unit, total: i.total, thumb: i.thumb, diseno: i.diseno })) };
  if (CUSTOMER && CUSTOMER.gm) { try { await fetch(CUSTOMER.gm, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(mail) }); mailed = true; } catch (e) { console.warn('mail', e); } }
  store.set('lastOrder', { ...mail, items: mail.items.map(i => ({ ...i, thumb: null })) }); cartClear(false);
  orderDone(mail, { inbox, mailed });
}
function orderExtras(o) { const l = []; if (o.pct) l.push([`Descuento ${o.pct} %`, -o.descuento]); if (o.cupon) l.push([`Código ${o.cupon}`, -o.cupDesc]); if (o.envio) l.push(['Envío', o.envio]); return l; }
function orderText(o) { return `Pedido ${o.nro} · ${o.marca}\n` + o.items.map(i => `• ${i.cant} × ${i.producto} = ${money(i.total)}`).join('\n') + `\nSubtotal: ${money(o.subtotal)}` + orderExtras(o).map(([k, v]) => `\n${k}: ${v < 0 ? '− ' : ''}${money(Math.abs(v))}`).join('') + `\n*Total: ${money(o.total)}*` + (o.sena ? `\nSeña para empezar: ${money(o.sena)}` : '') + `\nEntrega: ${o.entrega}` + (o.notas ? `\nComentarios: ${o.notas}` : '') + `\nNombre: ${o.cliente} · ${o.contacto}${o.email ? ' · ' + o.email : ''}`; }
function receiptHTML(o) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pedido ${esc(o.nro)}</title><style>body{font-family:system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px;color:#1d1f2b}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #eee;text-align:left}td:last-child,th:last-child{text-align:right}.t{font-size:20px;font-weight:800}.pay{background:#fff4e6;border-radius:12px;padding:12px;margin-top:12px;white-space:pre-line}</style></head><body>
  <h2>${esc(o.marca)}</h2><p>Pedido <b>${esc(o.nro)}</b> · ${new Date(o.fecha).toLocaleString('es')}</p><p>${esc(o.cliente)} · ${esc(o.contacto)}${o.email ? ' · ' + esc(o.email) : ''}<br>${esc(o.entrega)}${o.notas ? '<br>Comentarios: ' + esc(o.notas) : ''}</p>
  <table><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Total</th></tr>${o.items.map(i => `<tr><td>${esc(i.producto)}</td><td>${i.cant}</td><td>${money(i.unit)}</td><td>${money(i.total)}</td></tr>`).join('')}
  <tr><td colspan="3">Subtotal</td><td>${money(o.subtotal)}</td></tr>${orderExtras(o).map(([k, v]) => `<tr><td colspan="3">${esc(k)}</td><td>${v < 0 ? '− ' : ''}${money(Math.abs(v))}</td></tr>`).join('')}<tr class="t"><td colspan="3">Total</td><td>${money(o.total)}</td></tr></table>
  ${o.sena ? `<div class="pay"><b>Seña para empezar: ${money(o.sena)}</b>${o.pago ? '\n' + esc(o.pago) : ''}</div>` : o.pago ? `<div class="pay">${esc(o.pago)}</div>` : ''}
  ${o.payUrl ? `<p><a href="${esc(o.payUrl)}" style="font-weight:800">💳 Pagar online</a></p>` : ''}<p style="color:#6b7080;font-size:13px">El taller te contacta para confirmar el pedido y la fecha de entrega.</p><script>setTimeout(()=>print(),400)<\/script></body></html>`;
}
function orderDone(o, st) {
  const d = $('#formDlg'), em = CUSTOMER && CUSTOMER.em; $('#formTitle').textContent = '✅ ¡Pedido enviado!';
  const mailto = em ? `mailto:${em}?${o.email ? 'cc=' + encodeURIComponent(o.email) + '&' : ''}subject=${encodeURIComponent('Pedido ' + o.nro + ' · ' + o.cliente)}&body=${encodeURIComponent(orderText(o).replace(/\*/g, ''))}` : '';
  $('#formBody').innerHTML = `<p style="font-size:16px">Gracias, <b>${esc(o.cliente)}</b>. Tu pedido <b>${esc(o.nro)}</b> por <b>${money(o.total)}</b> ${st.inbox ? `ya le llegó a ${esc(o.marca)}` : 'está listo para enviar'}.</p>
    ${st.mailed ? `<p class="note">📧 ${o.email ? `Te mandamos el detalle a <b>${esc(o.email)}</b> (revisa también la carpeta de spam).` : 'El taller recibió el detalle por mail.'}</p>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${Settings.wa ? `<a class="btn acc" target="_blank" href="https://wa.me/${Settings.wa}?text=${encodeURIComponent('¡Hola! ' + orderText(o))}">💬 Avisar por WhatsApp</a>` : ''}${!st.mailed && mailto ? `<a class="btn ghost" href="${mailto}">📧 Enviar por mail</a>` : ''}<button type="button" class="btn ghost" id="oRec">🧾 Ver comprobante</button><button type="button" class="btn ghost" id="oEnd">Listo</button></div>
    ${o.sena || o.pago ? `<div class="carttimer" style="white-space:pre-line;margin-top:10px">${o.sena ? `💳 <b>Seña para empezar: ${money(o.sena)}</b>` : ''}${o.pago ? (o.sena ? '\n' : '') + esc(o.pago) : ''}</div>` : ''}
    <p class="note" style="margin-top:10px">El taller te contacta para confirmar los detalles y la fecha de entrega.</p>`;
  $('#oRec').onclick = () => { const w = window.open(URL.createObjectURL(new Blob([receiptHTML(o)], { type: 'text/html' })), '_blank'); if (!w) toast('Permite las ventanas emergentes para ver el comprobante', true); };
  $('#oEnd').onclick = () => { d.close(); location.hash = '#/'; };
  d.querySelector('.df').classList.add('hidden'); if (!d.open) d.showModal();
}

/* ---- Botón de contacto ---- */
const CONTACT_CH = [['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['email', 'Mail'], ['telefono', 'Llamada'], ['link', 'Otro enlace']];
function contactHref(cb) {
  const to = String(cb.to || '').trim(), msg = cb.msg || '';
  if (cb.ch === 'instagram') return 'https://instagram.com/' + to.replace(/^@/, '').replace(/.*instagram\.com\//, '');
  if (cb.ch === 'email') return `mailto:${to}${msg ? '?subject=' + encodeURIComponent(msg) : ''}`;
  if (cb.ch === 'telefono') return 'tel:+' + to.replace(/\D/g, '');
  if (cb.ch === 'link') return /^https?:\/\//.test(to) ? to : 'https://' + to;
  return `https://wa.me/${to.replace(/\D/g, '')}${msg ? '?text=' + encodeURIComponent(msg) : ''}`;
}
function contactBtnHTML(cb, side = 'left') {
  if (!cb || !cb.on || !cb.to) return ''; const ico = { whatsapp: '💬', instagram: '📸', email: '📧', telefono: '📞', link: '🔗' }[cb.ch] || '💬';
  return `<a href="${esc(contactHref(cb))}" target="_blank" rel="noopener" style="position:fixed;${side}:16px;bottom:16px;z-index:60;background:${esc(cb.col || '#25d366')};color:#fff;border-radius:99px;padding:13px 18px;font:800 15px system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.22)">${ico} ${esc(cb.t || 'Contactame')}</a>`;
}
async function editContactBtn() {
  const cb = store.get('contactBtn') || { on: 'si', t: '¿Dudas? Escribime', ch: 'whatsapp', to: Settings.wa || '', msg: `¡Hola ${Settings.brand}! Tengo una consulta`, col: '#25d366' };
  const r = await formDialog('Botón de contacto', [
    { k: 'on', label: 'Mostrar el botón en el enlace para clientes y en la tienda', t: 'sel', opts: [['si', 'Sí'], ['no', 'No']], v: cb.on === false ? 'no' : cb.on === true ? 'si' : cb.on },
    { k: 't', label: 'Texto del botón', v: cb.t }, { k: 'ch', label: 'Abre', t: 'sel', opts: CONTACT_CH, v: cb.ch, half: true }, { k: 'to', label: 'Número, usuario, mail o enlace', v: cb.to, half: true },
    { k: 'msg', label: 'Mensaje inicial (WhatsApp) o asunto (mail)', v: cb.msg }, { k: 'col', label: 'Color', t: 'color', v: cb.col },
  ]); if (!r) return; r.on = r.on === 'si'; store.set('contactBtn', r); toast('Botón de contacto guardado ✔ Vuelve a crear tu enlace para clientes para que lo incluya.');
}
const _catalogHTMLc = catalogHTML;
catalogHTML = function (list) { const h = _catalogHTMLc(list), b = contactBtnHTML(store.get('contactBtn'), 'left'), i = h.lastIndexOf('</body>'); return b && i > 0 ? h.slice(0, i) + b + h.slice(i) : h; };

/* ---- Mails por Gmail (Google Apps Script del dueño: gratis, sale de su propio Gmail) ---- */
const GMAIL_SCRIPT = `// El taller de Almix · mails de pedidos desde tu Gmail
// Pega este código en script.google.com, guarda y publícalo como "Aplicación web"
// (Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario).
const MAX_POR_HORA = 40;
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}'), yo = Session.getEffectiveUser().getEmail();
    const cache = CacheService.getScriptCache(), n = Number(cache.get('n') || 0);
    if (n >= MAX_POR_HORA) return res({ ok: false, error: 'limite' });
    cache.put('n', String(n + 1), 3600);
    if (d.tipo === 'prueba') { GmailApp.sendEmail(yo, 'Prueba de mails · ' + limpio(d.marca), 'Funciona: los pedidos de tu enlace para clientes te van a llegar a este mail.'); return res({ ok: true }); }
    const imgs = {}, html = armar(d, imgs), txt = texto(d);
    GmailApp.sendEmail(yo, 'Nuevo pedido ' + limpio(d.nro) + ' · ' + limpio(d.cliente), txt, { htmlBody: html, inlineImages: imgs, name: limpio(d.marca), replyTo: valido(d.email) ? d.email : yo });
    if (valido(d.email)) GmailApp.sendEmail(d.email, 'Tu pedido ' + limpio(d.nro) + ' en ' + limpio(d.marca), txt, { htmlBody: html, inlineImages: imgs, name: limpio(d.marca), replyTo: yo });
    return res({ ok: true });
  } catch (err) { return res({ ok: false, error: String(err) }); }
}
function res(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function limpio(s) { return String(s == null ? '' : s).replace(/[\\r\\n]+/g, ' ').slice(0, 300); }
function h(s) { return limpio(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function valido(m) { return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(m || '')); }
function plata(d, x) { return h(d.cur || '$') + ' ' + Number(x || 0).toFixed(2).replace('.', ','); }
function texto(d) {
  const l = ['Pedido ' + limpio(d.nro) + ' · ' + limpio(d.marca), ''];
  (d.items || []).slice(0, 50).forEach(function (i) { l.push(Number(i.cant) + ' x ' + limpio(i.producto) + ' = ' + plata(d, i.total)); });
  l.push('', 'Subtotal: ' + plata(d, d.subtotal)); if (Number(d.pct)) l.push('Descuento ' + Number(d.pct) + ' %: - ' + plata(d, d.descuento));
  if (d.cupon) l.push('Código ' + limpio(d.cupon) + ': - ' + plata(d, d.cupDesc)); if (Number(d.envio)) l.push('Envío: ' + plata(d, d.envio));
  l.push('TOTAL: ' + plata(d, d.total), '', 'Cliente: ' + limpio(d.cliente) + ' · ' + limpio(d.contacto) + ' · ' + limpio(d.email), 'Entrega: ' + limpio(d.entrega));
  if (d.notas) l.push('Comentarios: ' + limpio(d.notas));
  if (Number(d.sena)) l.push('', 'Seña para empezar: ' + plata(d, d.sena)); if (d.pago) l.push(String(d.pago).slice(0, 500)); if (String(d.payUrl || '').indexOf('https://') === 0) l.push('Pagar online: ' + limpio(d.payUrl));
  return l.join('\\n');
}
function armar(d, imgs) {
  let filas = '';
  (d.items || []).slice(0, 50).forEach(function (i, k) {
    let img = '';
    const m = /^data:(image\\/(?:jpeg|png));base64,(.+)$/.exec(String(i.thumb || ''));
    if (m && k < 12) { imgs['i' + k] = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'i' + k); img = '<img src="cid:i' + k + '" width="64" height="64" style="border-radius:8px;object-fit:cover">'; }
    filas += '<tr><td style="padding:6px">' + img + '</td><td style="padding:6px">' + h(i.producto) + '</td><td style="padding:6px;text-align:center">' + Number(i.cant) + '</td><td style="padding:6px;text-align:right">' + plata(d, i.total) + '</td></tr>';
  });
  return '<div style="font-family:Arial,sans-serif;max-width:620px;color:#1d1f2b"><h2>' + h(d.marca) + '</h2><p>Pedido <b>' + h(d.nro) + '</b></p>' +
    '<table style="width:100%;border-collapse:collapse">' + filas + '</table>' +
    '<p style="text-align:right">Subtotal: ' + plata(d, d.subtotal) + (Number(d.pct) ? '<br>Descuento ' + Number(d.pct) + ' %: - ' + plata(d, d.descuento) : '') + (d.cupon ? '<br>Código ' + h(d.cupon) + ': - ' + plata(d, d.cupDesc) : '') + (Number(d.envio) ? '<br>Envío: ' + plata(d, d.envio) : '') + '<br><b style="font-size:20px">Total: ' + plata(d, d.total) + '</b></p>' +
    '<p>Cliente: <b>' + h(d.cliente) + '</b> · ' + h(d.contacto) + ' · ' + h(d.email) + '<br>Entrega: ' + h(d.entrega) + (d.notas ? '<br>Comentarios: ' + h(d.notas) : '') + '</p>' +
    (Number(d.sena) || d.pago ? '<p style="background:#fff4e6;border-radius:10px;padding:10px">' + (Number(d.sena) ? '<b>Seña para empezar: ' + plata(d, d.sena) + '</b><br>' : '') + String(d.pago || '').slice(0, 500).split(/\\n/).map(h).join('<br>') + '</p>' : '') +
    (String(d.payUrl || '').indexOf('https://') === 0 ? '<p><a href="' + h(d.payUrl) + '" style="background:#009ee3;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Pagar online</a></p>' : '') +
    '<p style="color:#6b7080;font-size:13px">El taller te contacta para confirmar el pedido y la fecha de entrega.</p></div>';
}`;
function openGmailSetup() {
  const d = $('#formDlg'); $('#formTitle').textContent = '📧 Mails de pedidos por Gmail';
  $('#formBody').innerHTML = `<p>Cuando un cliente confirma un pedido desde tu enlace, te llega un mail <b>a ti y a él</b> con el detalle y los precios. Sale desde <b>tu Gmail</b>, gratis (hasta 100 mails por día).</p>
    <ol style="padding-left:18px;line-height:1.7;margin:0"><li>Entra a <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> con tu cuenta de Gmail (se abre un proyecto nuevo).</li>
    <li>Borra lo que haya y pega este código: <button type="button" class="btn ghost sm" id="gsCopy">📋 Copiar código</button></li>
    <li>Toca <b>Implementar → Nueva implementación</b>, elige <b>Aplicación web</b>, en “Ejecutar como” deja <b>Yo</b> y en “Quién tiene acceso” elige <b>Cualquier usuario</b>.</li>
    <li>Toca <b>Implementar</b>, dale permiso con tu cuenta y copia la <b>URL de la aplicación web</b> (termina en <code>/exec</code>).</li><li>Pégala acá abajo, toca <b>Probar</b> y revisa tu mail.</li></ol>
    <textarea readonly rows="5" style="width:100%;font-size:11px;margin-top:6px">${esc(GMAIL_SCRIPT)}</textarea>
    <div class="fld"><label class="l">URL de la aplicación web</label><input id="gsUrl" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(store.get('gmailUrl') || '')}"></div>
    <div class="fld"><label class="l">Tu mail <em>por si falla el envío automático</em></label><input id="gsMail" type="email" value="${esc(store.get('ownerMail') || '')}"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between"><button type="button" class="btn ghost" id="gsTest">📨 Probar</button><button type="button" class="btn acc" id="gsSave">Guardar</button></div>
    <p class="note">Después de guardar, vuelve a crear tu enlace para clientes para que lo incluya.</p>`;
  $('#gsCopy').onclick = () => navigator.clipboard.writeText(GMAIL_SCRIPT).then(() => toast('Código copiado ✔'), () => toast('Selecciona el código del cuadro y cópialo', true));
  const url = () => $('#gsUrl').value.trim();
  $('#gsTest').onclick = async () => { if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url())) return toast('La URL tiene que ser la de la aplicación web y terminar en /exec', true); try { await fetch(url(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ tipo: 'prueba', marca: Settings.brand }) }); toast('Enviado: revisa tu Gmail en un minuto ✔'); } catch (e) { toast('No se pudo conectar: ' + e.message, true); } };
  $('#gsSave').onclick = () => { const u = url(); if (u && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) return toast('La URL tiene que terminar en /exec', true); store.set('gmailUrl', u); store.set('ownerMail', $('#gsMail').value.trim()); toast('Guardado ✔'); d.close(); };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
$('#bClientLink').closest('.fld').insertAdjacentHTML('afterend', `<div class="fld"><label class="l">Pedidos por mail y contacto</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="bGmail">📧 Mails por Gmail</button><button type="button" class="btn ghost sm" id="bContact">🟢 Botón de contacto</button></div></div>`);
$('#bGmail').addEventListener('click', openGmailSetup);
$('#bContact').insertAdjacentHTML('afterend', '<button type="button" class="btn ghost sm" id="bShop">🛒 Envío, seña y cupones</button>');
function parseCoupons(t) {
  return String(t || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [c, v, ve, mi] = l.split(/[:;,]/).map(x => (x || '').trim()); const pct = /%/.test(v || ''), n = +String(v || '').replace(/[^\d.]/g, '');
    return c && n > 0 ? { c: c.toUpperCase(), ...(pct ? { p: Math.min(100, n) } : { m: n }), ...(/^\d{4}-\d{2}-\d{2}$/.test(ve || '') ? { v: ve } : {}), ...(+mi > 0 ? { min: +mi } : {}) } : null; }).filter(Boolean);
}
function shopForLink() { const s = store.get('shopCfg') || {}; const o = { env: +s.env || 0, envGratis: +s.envGratis || 0, minPed: +s.minPed || 0, sena: Math.min(100, +s.sena || 0), pago: String(s.pago || '').slice(0, 500), cup: parseCoupons(s.cupones) }; return o.env || o.minPed || o.sena || o.pago || o.cup.length ? o : null; }
$('#bShop').addEventListener('click', async () => {
  const s = store.get('shopCfg') || {};
  const r = await formDialog('Tienda: envío, seña y cupones', [
    { k: 'env', label: 'Costo de envío a domicilio (0 = no se cobra)', t: 'num', v: s.env || 0, half: true }, { k: 'envGratis', label: 'Envío gratis desde (monto, 0 = nunca)', t: 'num', v: s.envGratis || 0, half: true },
    { k: 'minPed', label: 'Pedido mínimo (0 = sin mínimo)', t: 'num', v: s.minPed || 0, half: true }, { k: 'sena', label: 'Seña para empezar (% del total)', t: 'num', v: s.sena ?? 50, half: true },
    { k: 'linkPago', label: 'Enlace de pago (Mercado Pago u otro, empieza con https://): el cliente ve un botón “Pagar”', v: s.linkPago || '' },
    { k: 'pago', label: 'Cómo te pagan la seña (alias, CVU, link de pago…): lo ve el cliente al terminar el pedido y en el mail', t: 'area', v: s.pago || '' },
    { k: 'cupones', label: 'Cupones, uno por renglón: CÓDIGO:descuento:vence:mínimo · ej. BIENVENIDA:10%:2026-12-31 · AMIGOS:500::5000', t: 'area', v: s.cupones || '' },
  ]); if (!r) return;
  store.set('shopCfg', r); const n = parseCoupons(r.cupones).length; toast(`Guardado ✔ ${n ? n + ' cupón' + (n > 1 ? 'es' : '') + '. ' : ''}Vuelve a crear tu enlace para clientes para que lo incluya.`);
}); $('#bContact').addEventListener('click', editContactBtn);

/* ---- Interfaz del cliente ---- */
if (CUSTOMER) {
  document.body.insertAdjacentHTML('beforeend', `<button type="button" id="cartFab" class="hidden">🛒 <b id="cartN">0</b> <span id="cartT"></span></button>${contactBtnHTML(CUSTOMER.cb, 'left')}`);
  $('#cartFab').onclick = openCart; cartGet(); cartBadge(); setInterval(() => { const c = cartRaw(); if (c.items.length && c.exp && Date.now() > c.exp) { cartClear(true); if ($('#formDlg').open && $('#formTitle').textContent.includes('carrito')) openCart(); } else cartBadge(); }, 1000);
  $('#btnOrder').classList.add('hidden');
  $('#btnOrder').insertAdjacentHTML('afterend', `<span class="qtyw">Cantidad <input type="number" id="cQty" min="1" value="1"></span><button class="btn acc" id="btnCartAdd">🛒 Agregar al carrito</button>`);
  $('#btnCartAdd').onclick = () => cartAdd(); $('#cQty').oninput = () => updateEstimate();
  const promo = promoText(); if (promo) $('.hero p').insertAdjacentHTML('afterend', `<div class="promo-cl">🎁 Descuentos: ${esc(promo)}</div>`);
  if (CUSTOMER.kit) $('.hero p').insertAdjacentHTML('afterend', '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><a class="btn acc" href="#/kit">🎒 Kit escolar</a><a class="btn acc" href="#/kit/cuidado">🧓 Kit de identificación</a><a class="btn acc" href="#/kit/nfc">📶 Kit NFC</a></div>');
  $('.hero p').textContent = `Elige un producto, personalízalo y mira el precio al instante. Súmalo al carrito y te lo preparamos en ${Settings.brand}.`;
}
const _updEstC = updateEstimate;
updateEstimate = function () {
  _updEstC(); if (!CUSTOMER) return; const e = estimate(), el = $('#estPill'); if (!e) return;
  const unit = clientPrice(e), q = Math.max(1, Math.round(+($('#cQty')?.value) || 1)), inCart = cartRaw().items.reduce((a, i) => a + i.qty, 0), sub = unit * q, d = discountFor(q + inCart, sub + cartRaw().items.reduce((a, i) => a + i.qty * i.unit, 0));
  el.innerHTML = `💲 <b>${money(unit)}</b> c/u${q > 1 ? ` · ${q} u. = <b>${money(sub)}</b>` : ''}${d.pct ? ` · <span style="color:#2a9d8f">−${d.pct} % en el carrito</span>` : ''}`;
  el.title = (d.next || 'Precio por unidad.') + ' El precio final se confirma al hacer el pedido.';
};
