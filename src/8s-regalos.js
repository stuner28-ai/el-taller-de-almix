
/* ============================== GIFT CARDS Y PEDIDOS A MEDIDA ============================== */
/* ---- Gift cards: viajan en el enlace para clientes como cupones de monto fijo; al aceptar el pedido se descuenta el saldo ---- */
const giftcards = () => store.get('giftcards') || [];
const gcActive = g => !g.usado && (+g.saldo > 0) && (!g.vence || g.vence >= today());
const _shopForLinkG = shopForLink;
shopForLink = function () {
  const o = _shopForLinkG() || { env: 0, envGratis: 0, minPed: 0, sena: 0, pago: '', cup: [] };
  const gc = giftcards().filter(gcActive).map(g => ({ c: g.code, m: +g.saldo, ...(g.vence ? { v: g.vence } : {}), gc: 1 }));
  o.cup = [...o.cup.filter(c => !gc.some(g => g.c === c.c)), ...gc];
  return o.env || o.minPed || o.sena || o.pago || o.cup.length ? o : null;
};
function gcCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(6)); return 'GC-' + [...b].map(v => a[v % a.length]).join(''); }
function gcText(g) { return `🎁 ¡${g.para ? 'Hola ' + g.para + '! ' : ''}Tienes una gift card de ${Settings.brand}${g.de ? ' de parte de ' + g.de : ''} por ${money(g.saldo)}.${g.msg ? '\n"' + g.msg + '"' : ''}\nCódigo: *${g.code}*${g.vence ? '\nVálida hasta el ' + new Date(g.vence + 'T12:00').toLocaleDateString('es') : ''}${store.get('clientUrl') ? '\nElige tu regalo acá y usa el código al finalizar: ' + store.get('clientUrl') : ''}`; }
function gcPrint(g) {
  const url = store.get('clientUrl') || brandLink(), qr = url ? qrData(url, 4) : '';
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Gift card ${esc(g.code)}</title><style>@page{size:A4;margin:12mm}body{font-family:system-ui,sans-serif;margin:0}
  .c{width:90mm;height:55mm;border-radius:5mm;padding:6mm;box-sizing:border-box;color:#fff;background:linear-gradient(135deg,#ff6a3d,#b5179e);position:relative;display:inline-block;margin:4mm;vertical-align:top}
  .c h1{margin:0;font-size:5mm}.m{font-size:11mm;font-weight:900;margin:2mm 0}.k{font-family:monospace;font-size:4.5mm;background:rgba(255,255,255,.22);display:inline-block;padding:1mm 2.5mm;border-radius:2mm}
  .s{font-size:3mm;opacity:.9;margin-top:1.5mm}.q{position:absolute;right:5mm;bottom:5mm;width:17mm;height:17mm;background:#fff;border-radius:2mm;padding:1mm}.b{background:#fff;color:#1d1f2b}</style></head><body>
  <div class="c">${Settings.logo ? `<img src="${Settings.logo}" style="height:8mm;float:right;background:#fff;border-radius:2mm;padding:1mm">` : ''}<h1>${esc(Settings.brand)}</h1><div class="s">GIFT CARD${g.para ? ' · para ' + esc(g.para) : ''}</div><div class="m">${money(g.saldo)}</div><div class="k">${esc(g.code)}</div>${g.vence ? `<div class="s">Válida hasta ${new Date(g.vence + 'T12:00').toLocaleDateString('es')}</div>` : ''}${qr ? `<img class="q" src="${qr}">` : ''}</div>
  <div class="c b"><h1>${g.de ? 'De parte de ' + esc(g.de) : '¡Un regalo para vos!'}</h1><p style="font-size:4mm;line-height:1.4">${esc(g.msg || 'Elige lo que más te guste y lo hacemos a tu medida.')}</p><div class="s" style="color:#6b7080">Escanea el QR, elige tu producto y usa el código ${esc(g.code)} al finalizar el pedido.</div></div>
  <script>setTimeout(()=>print(),400)<\/script></body></html>`;
  const w = window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank'); if (!w) toast('Permite las ventanas emergentes para imprimir', true);
}
function openGiftcards() {
  const d = $('#formDlg'), l = giftcards(); $('#formTitle').textContent = '🎁 Gift cards';
  $('#formBody').innerHTML = `<p class="note">Cada gift card es un código con saldo que tu cliente usa al finalizar el pedido en tu enlace para clientes. Al aceptar el pedido se descuenta sola. <b>Después de crear o usar gift cards, vuelve a crear el enlace para clientes.</b></p>
    <div style="text-align:right;margin-bottom:8px"><button type="button" class="btn acc" id="gcNew">＋ Nueva gift card</button></div>
    ${l.length ? l.map((g, k) => `<div class="box" style="margin:6px 0;padding:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;opacity:${gcActive(g) ? 1 : 0.55}"><div style="flex:1;min-width:160px"><b>${esc(g.code)}</b> · <b style="color:var(--accent)">${money(g.saldo)}</b>${+g.saldo !== +g.monto ? ` <small>(de ${money(g.monto)})</small>` : ''}<br><small style="color:var(--muted)">${g.para ? 'Para ' + esc(g.para) : ''}${g.de ? ' · de ' + esc(g.de) : ''}${g.vence ? ' · vence ' + new Date(g.vence + 'T12:00').toLocaleDateString('es') : ''}${gcActive(g) ? '' : ' · ' + (g.usado || +g.saldo <= 0 ? 'usada' : 'vencida')}</small></div>
      <button type="button" class="ibtn" data-gp="${k}" title="Imprimir">🖨</button><button type="button" class="ibtn" data-gw="${k}" title="Enviar por WhatsApp">💬</button>${gcActive(g) ? `<button type="button" class="ibtn" data-gu="${k}" title="Marcar como usada">✅</button>` : ''}<button type="button" class="ibtn" data-gd="${k}" title="Borrar">🗑</button></div>`).join('') : '<p class="note">Todavía no creaste gift cards.</p>'}`;
  $('#gcNew').onclick = async () => {
    const v = new Date(); v.setMonth(v.getMonth() + 6);
    const r = await formDialog('Nueva gift card', [{ k: 'monto', label: 'Monto', t: 'num', req: true, half: true }, { k: 'vence', label: 'Vence', t: 'date', v: v.toISOString().slice(0, 10), half: true }, { k: 'para', label: 'Para (opcional)', half: true }, { k: 'de', label: 'De parte de (opcional)', half: true }, { k: 'msg', label: 'Mensaje (opcional)', t: 'area' }]);
    if (r && +r.monto > 0) { const x = giftcards(); x.unshift({ code: gcCode(), monto: +r.monto, saldo: +r.monto, vence: r.vence || '', para: r.para, de: r.de, msg: r.msg, creado: today(), usado: false }); store.set('giftcards', x); toast('Gift card creada ✔ Vuelve a crear tu enlace para clientes para que se pueda usar.'); }
    openGiftcards();
  };
  const upd = fn => { const x = giftcards(); fn(x); store.set('giftcards', x); openGiftcards(); };
  $('#formBody').querySelectorAll('[data-gp]').forEach(b => b.onclick = () => gcPrint(l[+b.dataset.gp]));
  $('#formBody').querySelectorAll('[data-gw]').forEach(b => b.onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(gcText(l[+b.dataset.gw])), '_blank'));
  $('#formBody').querySelectorAll('[data-gu]').forEach(b => b.onclick = () => upd(x => { x[+b.dataset.gu].usado = true; }));
  $('#formBody').querySelectorAll('[data-gd]').forEach(b => b.onclick = () => { if (confirm('¿Borrar esta gift card? El código deja de funcionar cuando vuelvas a crear el enlace.')) upd(x => x.splice(+b.dataset.gd, 1)); });
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
/* Al aceptar un pedido online que usó una gift card, se descuenta el saldo */
function gcRedeem(o) {
  if (!o || !o.cupon) return; const x = giftcards(), g = x.find(y => y.code === o.cupon); if (!g) return;
  g.saldo = Math.max(0, Math.round(((+g.saldo || 0) - (+o.cupDesc || 0)) * 100) / 100); if (g.saldo <= 0) g.usado = true; store.set('giftcards', x);
  toast(g.saldo > 0 ? `Gift card ${g.code}: le quedan ${money(g.saldo)}. Vuelve a crear el enlace para actualizarla.` : `Gift card ${g.code} usada ✔ Vuelve a crear el enlace para darla de baja.`);
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="spools"]').insertAdjacentHTML('afterend', '<button class="navbtn" id="navGift">🎁 Gift cards</button>');
$('#navGift').addEventListener('click', () => { $('#dd').classList.remove('open'); openGiftcards(); });

/* ---- Pedido a medida (cliente) ---- */
async function openEspecial() {
  const d = $('#formDlg'), sv = store.get('clienteDatos') || {}; $('#formTitle').textContent = '✏️ Pedido a medida';
  $('#formBody').innerHTML = `<p class="note">¿No encontraste lo que buscás? Contanos qué necesitás y ${esc(Settings.brand)} te responde con el presupuesto.</p>
    <div class="two"><div class="fld"><label class="l">Tu nombre *</label><input id="eN" value="${esc(sv.nombre || '')}"></div><div class="fld"><label class="l">Tu WhatsApp *</label><input id="eT" inputmode="tel" value="${esc(sv.tel || '')}"></div></div>
    <div class="fld"><label class="l">¿Qué necesitás? *</label><textarea id="eQ" rows="3" placeholder="Ej.: un repuesto para la perilla del horno, 20 souvenirs con forma de mariposa…"></textarea></div>
    <div class="two"><div class="fld"><label class="l">Medidas aproximadas</label><input id="eM" placeholder="Ej.: 5 × 3 cm"></div><div class="fld"><label class="l">Cantidad y para cuándo</label><input id="eC" placeholder="Ej.: 20 para el 15/12"></div></div>
    <div class="fld"><label class="l">Fotos o dibujos <em>hasta 3</em></label><input type="file" id="eF" accept="image/*" multiple><div id="eP" style="display:flex;gap:6px;margin-top:6px"></div></div>
    <div style="display:flex;justify-content:space-between;gap:8px;margin-top:8px"><button type="button" class="btn ghost" id="eX">Cancelar</button><button type="button" class="btn acc" id="eGo">Enviar consulta</button></div>`;
  let fotos = [];
  $('#eF').onchange = async () => { fotos = []; for (const f of [...$('#eF').files].slice(0, 3)) { try { fotos.push(await resizeImage(await loadImageFile(f), 1000)); } catch (e) { } } $('#eP').innerHTML = fotos.map(u => `<img src="${u}" style="width:64px;height:64px;object-fit:cover;border-radius:8px">`).join(''); };
  $('#eX').onclick = () => d.close();
  $('#eGo').onclick = async () => {
    const x = { nombre: $('#eN').value.trim(), tel: $('#eT').value.trim(), q: $('#eQ').value.trim() };
    if (!x.nombre || !x.tel || !x.q) return toast('Completa tu nombre, tu WhatsApp y qué necesitás', true);
    store.set('clienteDatos', { ...sv, nombre: x.nombre, tel: x.tel });
    $('#eGo').disabled = true; $('#eGo').textContent = 'Enviando…';
    try {
      if (!CUSTOMER || !CUSTOMER.ib) throw new Error('Este enlace no recibe pedidos online: escríbenos por WhatsApp');
      await inboxCall('almix_inbox_send', { p_inbox: CUSTOMER.ib, p_data: { tipo: 'especial', cliente: x.nombre, contacto: x.tel, texto: x.q.slice(0, 1000), medidas: $('#eM').value.trim().slice(0, 120), cuando: $('#eC').value.trim().slice(0, 120), fotos, thumb: fotos[0] ? await resizeImage(fotos[0], 240) : null, producto: 'A medida: ' + x.q.slice(0, 80), precio: 0, fecha: new Date().toISOString() } }, CUSTOMER.su, CUSTOMER.sk);
      $('#formBody').innerHTML = `<div style="text-align:center;padding:10px"><div style="font-size:44px">📨</div><h3>¡Consulta enviada!</h3><p>${esc(Settings.brand)} la revisa y te escribe por WhatsApp con el presupuesto.</p><button type="button" class="btn acc" id="eOk">Listo</button></div>`; $('#eOk').onclick = () => d.close();
    } catch (e) { toast(e.message, true); $('#eGo').disabled = false; $('#eGo').textContent = 'Enviar consulta'; }
  };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
if (CUSTOMER) { $('#hub .hero p').insertAdjacentHTML('afterend', '<button type="button" class="btn ghost" id="espBtn" style="margin:10px 8px 0 0">✏️ ¿Algo a medida?</button>'); $('#espBtn').onclick = openEspecial; }

/* ---- Pedido a medida en Pedidos online (dueño) ---- */
function especialCard(r) {
  const o = r.data || {}, tel = String(o.contacto || '').replace(/\D/g, '');
  return `<div class="box" style="margin:8px 0;padding:10px;border-left:4px solid #3a86ff"><b>✏️ A medida · ${esc(o.cliente || 'Cliente')}</b> <small style="color:var(--muted)">${new Date(r.created_at).toLocaleString('es')}</small>
    <p style="margin:6px 0;white-space:pre-line">${esc(o.texto || '')}</p>${o.medidas ? `<small>📏 ${esc(o.medidas)}</small><br>` : ''}${o.cuando ? `<small>🗓️ ${esc(o.cuando)}</small><br>` : ''}<small>${esc(o.contacto || '')}</small>
    ${(o.fotos || []).length ? `<div style="display:flex;gap:6px;margin-top:6px">${o.fotos.map((u, k) => `<a href="${u}" download="consulta_${slug(o.cliente || 'cliente')}_${k + 1}.jpg"><img src="${u}" style="width:70px;height:70px;object-fit:cover;border-radius:8px"></a>`).join('')}</div>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${tel ? `<a class="btn acc sm" target="_blank" href="https://wa.me/${tel}?text=${encodeURIComponent(`¡Hola ${String(o.cliente || '').split(' ')[0]}! Soy de ${Settings.brand}, recibí tu consulta: "${String(o.texto || '').slice(0, 80)}". `)}">💬 Responder</a>` : ''}<button type="button" class="btn ghost sm" data-eadd="${r.id}">＋ Crear pedido</button><button type="button" class="btn ghost sm" data-idel="${r.id}">🗑</button></div></div>`;
}
async function especialClick(e, list, code, d) {
  const b = e.target.closest('[data-eadd]'); if (!b) return false; e.preventDefault();
  const row = list.find(x => x.id === +b.dataset.eadd), o = row?.data || {}; if (!row) return true;
  const precio = prompt('Precio que le pasaste (podés dejarlo en 0 y completarlo después):', '0'); if (precio === null) return true;
  const orders = store.get('orders') || [], oid = uid(); if (o.fotos && o.fotos[0]) await IDB.set('img:' + oid, o.fotos[0]);
  orders.push({ id: oid, hasImg: !!(o.fotos && o.fotos[0]), creado: today(), cliente: o.cliente || 'Cliente', contacto: o.contacto || '', producto: 'A medida: ' + String(o.texto || '').slice(0, 120), cant: 1, precio: +precio || 0, sena: 0, estado: 'pendiente', entrega: '', notas: [o.medidas, o.cuando].filter(Boolean).join(' · '), thumb: o.thumb || '' });
  if (!saveList('orders', orders)) return true;
  try { await inboxCall('almix_inbox_delete', { p_secret: code, p_id: row.id }); } catch (er) { }
  toast('Pedido creado ✔'); d.close(); if (location.hash === '#/orders') renderOrders(); setTimeout(() => acceptOrder([oid]), 200);
  return true;
}
