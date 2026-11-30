
/* ============================== ACEPTAR PEDIDO Y AVISAR AL CLIENTE ============================== */
/* Al aceptar un pedido (desde Pedidos online o desde Pedidos) se pone el tiempo estimado, se guarda la fecha
   de entrega y se arma el mensaje de confirmación para mandarlo por WhatsApp. */
const ACC_UNITS = [['habiles', 'días hábiles'], ['corridos', 'días'], ['semanas', 'semanas']];
function addWorkDays(n, unit) {
  const d = new Date(); d.setHours(12, 0, 0, 0); n = Math.max(0, Math.round(+n || 0));
  if (unit === 'semanas') d.setDate(d.getDate() + n * 7);
  else if (unit === 'corridos') d.setDate(d.getDate() + n);
  else { let k = 0; while (k < n) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) k++; } }
  return d.toISOString().slice(0, 10);
}
const fechaLarga = iso => new Date(iso + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
function acceptMsg(x) {
  const nombre = String(x.cliente || '').trim().split(' ')[0], l = [`¡Hola${nombre ? ' ' + nombre : ''}! 🎉 Tu pedido${x.nro ? ' ' + x.nro : ''} en ${Settings.brand} está confirmado.`, ''];
  for (const i of x.items) l.push(`• ${i.cant > 1 ? i.cant + ' × ' : ''}${i.producto}`);
  if (x.total) l.push('', `Total: ${money(x.total)}`);
  if (x.fecha) l.push(`⏱️ Va a estar listo en ${x.n} ${(ACC_UNITS.find(u => u[0] === x.unit) || ACC_UNITS[0])[1]}, aproximadamente el ${fechaLarga(x.fecha)}.`);
  if (x.sena) l.push('', `Para empezar necesito una seña de ${money(x.sena)}.${x.pago ? '\n' + x.pago : ''}`);
  if (x.payUrl) l.push(`💳 Puedes pagar acá: ${x.payUrl}`);
  if (x.link) l.push('', `📦 Puedes seguir tu pedido acá: ${x.link}`);
  l.push('', '¡Gracias por elegirnos!');
  return l.join('\n');
}
function acceptOrder(ids, src = null) {
  const list = store.get('orders') || [], os = ids.map(id => list.find(o => o.id === id)).filter(Boolean); if (!os.length) return;
  const first = os[0], shop = store.get('shopCfg') || {}, tel = String(first.contacto || '').replace(/\D/g, ''), last = store.get('accLast') || { n: 7, unit: 'habiles', link: true };
  const total = src && src.total ? +src.total : os.reduce((a, o) => a + (+o.precio || 0), 0);
  const senaPend = src && src.sena ? +src.sena : (os.reduce((a, o) => a + (+o.sena || 0), 0) ? 0 : (+shop.sena ? Math.ceil(total * shop.sena / 100) : 0));
  const base = { cliente: first.cliente, nro: src?.nro || '', items: os.map(o => ({ cant: +o.cant || 1, producto: o.producto })), total, sena: senaPend, pago: src?.pago || shop.pago || '', payUrl: payOk(shop.linkPago) ? shop.linkPago.trim() : '' };
  const d = $('#formDlg'); $('#formTitle').textContent = '✅ Aceptar pedido de ' + (first.cliente || 'cliente');
  $('#formBody').innerHTML = `<div class="two"><div class="fld"><label class="l">Tiempo estimado</label><div style="display:flex;gap:6px"><input type="number" id="acN" min="0" value="${last.n}" style="width:80px"><select id="acU">${ACC_UNITS.map(u => `<option value="${u[0]}"${u[0] === last.unit ? ' selected' : ''}>${u[1]}</option>`).join('')}</select></div></div>
    <div class="fld"><label class="l">Fecha de entrega <em>puedes cambiarla</em></label><input type="date" id="acF"></div></div>
    <div class="two"><div class="fld"><label class="l">Seña a pedir</label><input type="number" id="acS" min="0" value="${senaPend}"></div><div class="fld"><label class="l">Opciones</label><label class="chk"><input type="checkbox" id="acL"${last.link ? ' checked' : ''}> Enlace para seguir el pedido</label><label class="chk"><input type="checkbox" id="acP"> Pasar a “Imprimiendo”</label></div></div>
    <div class="fld"><label class="l">Mensaje <em>puedes editarlo antes de enviar</em></label><textarea id="acM" rows="9"></textarea></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between"><button type="button" class="btn ghost" id="acSave">Guardar sin enviar</button>${tel ? '<button type="button" class="btn acc" id="acGo">💬 Confirmar por WhatsApp</button>' : '<span class="note">Este pedido no tiene WhatsApp: copia el mensaje.</span>'}</div>`;
  let edited = false, tok = first.trk || '';
  const linkTok = () => { if (!tok) tok = trkToken(); return tok; };
  const draw = () => { if (edited) return; $('#acM').value = acceptMsg({ ...base, n: +$('#acN').value || 0, unit: $('#acU').value, fecha: $('#acF').value, sena: +$('#acS').value || 0, link: $('#acL').checked ? trkLink(linkTok()) : '' }); };
  const recalc = () => { $('#acF').value = addWorkDays($('#acN').value, $('#acU').value); draw(); };
  recalc();
  $('#acN').oninput = recalc; $('#acU').onchange = recalc; $('#acF').onchange = draw; $('#acS').oninput = draw; $('#acL').onchange = draw; $('#acM').oninput = () => { edited = true; };
  const save = () => {
    const l = store.get('orders') || [], fecha = $('#acF').value, sena = +$('#acS').value || 0;
    for (const o of os) { const k = l.findIndex(x => x.id === o.id); if (k < 0) continue; l[k].entrega = fecha || l[k].entrega; l[k].aceptado = today(); if ($('#acP').checked) l[k].estado = 'imprimiendo'; }
    if ($('#acL').checked) { const k = l.findIndex(x => x.id === first.id); if (k >= 0) l[k].trk = linkTok(); }
    store.set('accLast', { n: +$('#acN').value || 0, unit: $('#acU').value, link: $('#acL').checked });
    if (base.sena !== sena && sena) { const k = l.findIndex(x => x.id === first.id); if (k >= 0) l[k].notas = [l[k].notas, 'Seña pedida ' + money(sena)].filter(Boolean).join(' · '); }
    const ok = saveList('orders', l); if (ok && location.hash === '#/orders') renderOrders(); return ok;
  };
  $('#acSave').onclick = () => { if (save()) { toast('Pedido aceptado ✔'); d.close(); } };
  if (tel) $('#acGo').onclick = () => { const msg = $('#acM').value; window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank'); if (save()) { toast('Pedido aceptado y mensaje listo en WhatsApp ✔'); d.close(); } };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
