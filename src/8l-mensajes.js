
/* ============================== MENSAJES RÁPIDOS DE WHATSAPP ============================== */
/* Plantillas con datos del pedido: {cliente} {producto} {cantidad} {precio} {sena} {saldo} {entrega} {seguimiento} {marca} {instagram} */
const WA_TPL_DEF = [
  ['👋 Confirmo el pedido', '¡Hola {cliente}! Te confirmo tu pedido en {marca}: {cantidad} × {producto} por {precio}. Para empezar a imprimirlo te pido una seña de {sena}. ¡Gracias!'],
  ['🖨️ Ya lo estoy imprimiendo', '¡Hola {cliente}! Te cuento que tu {producto} ya está en la impresora 🖨️. Te aviso apenas esté listo.'],
  ['✅ Está listo', '¡Hola {cliente}! Tu {producto} ya está listo 🎉. Te queda un saldo de {saldo}. ¿Cuándo te queda bien retirarlo o que te lo envíe?'],
  ['📦 Seguimiento', '¡Hola {cliente}! Acá puedes ver en qué estado está tu pedido: {seguimiento}'],
  ['💲 Recordatorio de saldo', '¡Hola {cliente}! Te recuerdo que del pedido de {producto} queda un saldo de {saldo}. ¡Gracias!'],
  ['📅 Fecha de entrega', '¡Hola {cliente}! Tu pedido de {producto} va a estar listo para el {entrega}.'],
  ['💌 Gracias', '¡Gracias por tu compra, {cliente}! Espero que te encante 💛. Si nos etiquetas en {instagram} nos ayudas un montón.'],
];
const waTpls = () => store.get('waTpl') || WA_TPL_DEF;
function waFill(t, o) {
  const fecha = o.entrega ? new Date(o.entrega + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) : 'a confirmar';
  const v = { cliente: String(o.cliente || '').split(' ')[0] || '', producto: o.producto || 'pedido', cantidad: o.cant || 1, precio: money(o.precio), sena: money(o.sena || Math.round((+o.precio || 0) / 2)), saldo: money((+o.precio || 0) - (+o.sena || 0)), entrega: fecha, seguimiento: o.trk ? trkLink(o.trk) : '(pide el enlace con 📦 en Pedidos)', marca: Settings.brand, instagram: Settings.ig || Settings.brand };
  return t.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
}
function openWaMsg(o) {
  const d = $('#formDlg'), tel = String(o.contacto || '').replace(/\D/g, ''); $('#formTitle').textContent = '💬 Mensaje para ' + (o.cliente || 'el cliente');
  const tp = waTpls(), sug = { pendiente: 0, imprimiendo: 1, listo: 2, entregado: 6 }[o.estado] ?? 0;
  $('#formBody').innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${tp.map((t, i) => `<button type="button" class="chip${i === sug ? ' on' : ''}" data-wt="${i}">${esc(t[0])}</button>`).join('')}</div>
    <div class="fld"><label class="l">Mensaje (puedes cambiarlo antes de enviar)</label><textarea id="waTxt" rows="5"></textarea></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;margin-top:8px"><button type="button" class="btn ghost" id="waEdit">✏️ Editar mis mensajes</button><span style="display:flex;gap:8px"><button type="button" class="btn ghost" id="waCopy">📋 Copiar</button>${tel ? '<button type="button" class="btn acc" id="waGo">Enviar por WhatsApp</button>' : ''}</span></div>${tel ? '' : '<p class="note">Este pedido no tiene WhatsApp cargado: copia el mensaje o agrega el número editando el pedido.</p>'}`;
  const pick = i => { $('#waTxt').value = waFill(tp[i][1], o); $('#formBody').querySelectorAll('[data-wt]').forEach(b => b.classList.toggle('on', +b.dataset.wt === i)); };
  pick(Math.min(sug, tp.length - 1));
  $('#formBody').querySelectorAll('[data-wt]').forEach(b => b.onclick = () => pick(+b.dataset.wt));
  $('#waCopy').onclick = () => navigator.clipboard.writeText($('#waTxt').value).then(() => toast('Mensaje copiado ✔'), () => toast('No se pudo copiar', true));
  if (tel) $('#waGo').onclick = () => { window.open(`https://wa.me/${tel}?text=${encodeURIComponent($('#waTxt').value)}`, '_blank'); d.close(); };
  $('#waEdit').onclick = () => editWaTpls(() => openWaMsg(o));
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
function editWaTpls(back) {
  const d = $('#formDlg'); let tp = waTpls().map(t => [...t]); $('#formTitle').textContent = '✏️ Mis mensajes';
  const draw = () => {
    $('#formBody').innerHTML = `<p class="note">Palabras que se reemplazan solas: {cliente} {producto} {cantidad} {precio} {sena} {saldo} {entrega} {seguimiento} {marca} {instagram}</p>
      ${tp.map((t, i) => `<div class="box" style="margin:8px 0;padding:10px"><div style="display:flex;gap:6px"><input data-tn="${i}" value="${esc(t[0])}" style="flex:1;font-weight:700"><button type="button" class="ibtn" data-tx="${i}" title="Borrar">🗑</button></div><textarea data-tb="${i}" rows="3" style="width:100%;margin-top:6px">${esc(t[1])}</textarea></div>`).join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between"><span style="display:flex;gap:8px"><button type="button" class="btn ghost" id="wtAdd">＋ Mensaje</button><button type="button" class="btn ghost" id="wtReset">↺ Originales</button></span><button type="button" class="btn acc" id="wtSave">Guardar</button></div>`;
    const sync = () => { $('#formBody').querySelectorAll('[data-tn]').forEach(e => tp[+e.dataset.tn][0] = e.value); $('#formBody').querySelectorAll('[data-tb]').forEach(e => tp[+e.dataset.tb][1] = e.value); };
    $('#formBody').querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { sync(); tp.splice(+b.dataset.tx, 1); draw(); });
    $('#wtAdd').onclick = () => { sync(); tp.push(['Nuevo mensaje', '¡Hola {cliente}! ']); draw(); };
    $('#wtReset').onclick = () => { if (confirm('¿Volver a los mensajes originales?')) { tp = WA_TPL_DEF.map(t => [...t]); draw(); } };
    $('#wtSave').onclick = () => { sync(); tp = tp.filter(t => t[0].trim() && t[1].trim()); if (!tp.length) return toast('Deja al menos un mensaje', true); store.set('waTpl', tp); toast('Mensajes guardados ✔'); back ? back() : d.close(); };
  };
  draw();
}
