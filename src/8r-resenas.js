
/* ============================== RESEÑAS DE CLIENTES ============================== */
/* El cliente abre un enlace, deja estrellas y comentario; llega al buzón del taller; el dueño elige cuáles publicar
   y se muestran en el enlace para clientes y en la tienda descargada. */
let MY_INBOX = store.get('myInbox') || '';
if (!CUSTOMER) sha32(ensureSyncCode()).then(v => { MY_INBOX = v; store.set('myInbox', v); }).catch(() => { });
const resenaLink = nombre => MY_INBOX ? location.origin + location.pathname + '#/resena/' + MY_INBOX + '/' + encodeURIComponent(String(nombre || '').split(' ')[0]) : '';
const stars = n => '★'.repeat(Math.max(0, Math.min(5, n))) + '☆'.repeat(5 - Math.max(0, Math.min(5, n)));
const resenas = () => store.get('resenas') || [];

/* Mensaje de agradecimiento con el pedido de reseña (solo en los mensajes de fábrica) */
WA_TPL_DEF.splice(WA_TPL_DEF.findIndex(t => t[0] === '💌 Gracias'), 1, ['💌 Gracias y reseña', '¡Gracias por tu compra, {cliente}! Espero que te encante 💛. ¿Me dejarías tu opinión? Tarda un minuto: {resena}']);
const _waFillR = waFill;
waFill = function (t, o) { return _waFillR(String(t).replace(/\{resena\}/g, resenaLink(o.cliente) || '(el enlace de reseñas se activa cuando configures la nube)'), o); };

/* ---- Página pública para dejar la reseña ---- */
function renderResena(rest) {
  document.body.classList.add('trkview'); const [ib, nm] = rest.split('/'), el = $('#resena');
  if (!/^[0-9a-f]{32}$/.test(ib || '')) { el.innerHTML = '<div class="box" style="max-width:520px;margin:30px auto;text-align:center"><h2>Enlace incompleto</h2></div>'; return; }
  let n = 5;
  el.innerHTML = `<div class="box" style="max-width:520px;margin:24px auto">
    <h2 style="margin-top:0">¿Cómo te fue con tu pedido?</h2><p class="note">Tu opinión nos ayuda muchísimo. Tarda menos de un minuto.</p>
    <div id="rsSt" style="font-size:40px;letter-spacing:4px;cursor:pointer;color:#f4b400;user-select:none">${[1, 2, 3, 4, 5].map(k => `<span data-k="${k}">★</span>`).join('')}</div>
    <div class="fld"><label class="l">Tu nombre</label><input id="rsN" value="${esc(decodeURIComponent(nm || ''))}"></div>
    <div class="fld"><label class="l">Contanos qué te pareció</label><textarea id="rsT" rows="4" maxlength="400" placeholder="Me encantó el llavero, llegó rapidísimo…"></textarea></div>
    <label class="chk"><input type="checkbox" id="rsOk" checked> Pueden mostrar mi reseña con mi nombre</label>
    <button type="button" class="btn acc" id="rsGo" style="width:100%;margin-top:10px">Enviar reseña</button></div>`;
  const paint = () => el.querySelectorAll('#rsSt span').forEach(s => s.textContent = +s.dataset.k <= n ? '★' : '☆');
  el.querySelectorAll('#rsSt span').forEach(s => s.onclick = () => { n = +s.dataset.k; paint(); });
  $('#rsGo').onclick = async () => {
    const texto = $('#rsT').value.trim(), cliente = $('#rsN').value.trim().slice(0, 40);
    if (!texto && n >= 4) { if (!confirm('¿Enviar solo las estrellas, sin comentario?')) return; }
    $('#rsGo').disabled = true; $('#rsGo').textContent = 'Enviando…';
    try { await inboxCall('almix_inbox_send', { p_inbox: ib, p_data: { tipo: 'resena', estrellas: n, cliente: cliente || 'Cliente', texto: texto.slice(0, 400), publicar: $('#rsOk').checked, fecha: new Date().toISOString() } });
      el.innerHTML = `<div class="box" style="max-width:520px;margin:30px auto;text-align:center"><div style="font-size:48px">💛</div><h2>¡Gracias${cliente ? ', ' + esc(cliente.split(' ')[0]) : ''}!</h2><p>Tu reseña ya nos llegó.</p></div>`; }
    catch (e) { toast('No se pudo enviar: ' + e.message, true); $('#rsGo').disabled = false; $('#rsGo').textContent = 'Enviar reseña'; }
  };
}

/* ---- En Pedidos online ---- */
function resenaCard(r) {
  const o = r.data || {};
  return `<div class="box" style="margin:8px 0;padding:10px;border-left:4px solid #f4b400"><b>⭐ Reseña de ${esc(o.cliente || 'Cliente')}</b> <small style="color:var(--muted)">${new Date(r.created_at).toLocaleString('es')}</small>
    <div style="color:#f4b400;font-size:20px">${stars(+o.estrellas || 0)}</div>${o.texto ? `<p style="margin:4px 0">${esc(o.texto)}</p>` : ''}${o.publicar ? '' : '<small class="note">El cliente pidió no mostrarla.</small>'}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${o.publicar ? `<button type="button" class="btn acc sm" data-rpub="${r.id}">🌟 Publicar en mi tienda</button>` : ''}<button type="button" class="btn ghost sm" data-rdel="${r.id}">${o.publicar ? 'No publicar' : 'Archivar'}</button></div></div>`;
}
async function resenaClick(e, list, code, d) {
  const pub = e.target.closest('[data-rpub]'), del = e.target.closest('[data-rdel]'); if (!pub && !del) return false; e.preventDefault();
  const id = +(pub || del).dataset[pub ? 'rpub' : 'rdel'], row = list.find(x => x.id === id); if (!row) return true; const o = row.data || {};
  if (pub) { const l = resenas(); l.unshift({ id: uid(), cliente: o.cliente, estrellas: +o.estrellas || 5, texto: o.texto || '', fecha: (o.fecha || '').slice(0, 10) }); store.set('resenas', l.slice(0, 30)); }
  try { await inboxCall('almix_inbox_delete', { p_secret: code, p_id: id }); } catch (er) { }
  toast(pub ? 'Reseña publicada ✔ Vuelve a crear tu enlace para clientes para que aparezca.' : 'Reseña archivada'); d.close(); setTimeout(() => openInbox(), 200);
  return true;
}
function openResenas() {
  const d = $('#formDlg'), l = resenas(); $('#formTitle').textContent = '⭐ Reseñas publicadas';
  const link = resenaLink('');
  $('#formBody').innerHTML = `<p class="note">Se muestran en tu enlace para clientes y en la tienda descargada. Para pedir una reseña, usa el mensaje “💌 Gracias y reseña” (💬 en Pedidos) o comparte este enlace:</p>
    ${link ? `<div style="display:flex;gap:6px"><input readonly value="${esc(link)}" style="flex:1" onclick="this.select()"><button type="button" class="btn ghost sm" id="rsCopy">📋</button></div>` : '<p class="note">Configura la nube (Ajustes) para activar el enlace.</p>'}
    ${l.length ? l.map((r, k) => `<div class="box" style="margin:8px 0;padding:10px;display:flex;gap:8px;align-items:flex-start"><div style="flex:1"><b>${esc(r.cliente)}</b> <span style="color:#f4b400">${stars(r.estrellas)}</span><br><small>${esc(r.texto)}</small></div><button type="button" class="ibtn" data-rx="${k}" title="Quitar">🗑</button></div>`).join('') : '<p class="note">Todavía no publicaste reseñas.</p>'}`;
  if ($('#rsCopy')) $('#rsCopy').onclick = () => navigator.clipboard.writeText(link).then(() => toast('Enlace copiado ✔'));
  $('#formBody').querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { const x = resenas(); x.splice(+b.dataset.rx, 1); store.set('resenas', x); openResenas(); });
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
const resenasForLink = () => resenas().slice(0, 8).map(r => ({ c: String(r.cliente).slice(0, 30), e: r.estrellas, t: String(r.texto).slice(0, 180) }));
function resenasHTML(list) {
  if (!list || !list.length) return ''; const avg = list.reduce((a, r) => a + (+r.e || 0), 0) / list.length;
  return `<section style="max-width:1100px;margin:18px auto;padding:0 18px"><h2 style="margin:0 0 4px">⭐ Lo que dicen nuestros clientes</h2><p style="margin:0 0 10px;color:#6b7080">${avg.toFixed(1)} de 5 · ${list.length} reseña${list.length > 1 ? 's' : ''}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px">${list.map(r => `<div style="background:var(--card,#fff);border-radius:14px;padding:12px 14px;box-shadow:0 4px 16px rgba(0,0,0,.06)"><div style="color:#f4b400">${stars(+r.e || 0)}</div>${r.t ? `<p style="margin:6px 0">“${esc(r.t)}”</p>` : ''}<b style="font-size:13px">${esc(r.c)}</b></div>`).join('')}</div></section>`;
}
const _catalogHTMLr = catalogHTML;
catalogHTML = function (l) { const h = _catalogHTMLr(l), r = resenasHTML(resenasForLink()), i = h.indexOf('<footer>'); return r && i > 0 ? h.slice(0, i) + r + h.slice(i) : h; };
if (CUSTOMER && CUSTOMER.rv && CUSTOMER.rv.length) $('#hub .hero').insertAdjacentHTML('afterend', resenasHTML(CUSTOMER.rv));
