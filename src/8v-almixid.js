
/* ============================== ALMIX ID (almix-id.vercel.app) ============================== */
/* Cada pieza con QR o NFC lleva un código de Almix ID. La familia lo activa con el código y el PIN de la tarjeta
   que va en el paquete, y carga sus datos en su panel. El taller genera los códigos y ve si ya los activaron. */
const AID = 'https://almix-id.vercel.app';
const aidURL = code => AID + '/t/' + (String(code || '').trim().toUpperCase() || 'DEMOESCOLAR');
const aidCodes = () => store.get('almixIds') || [];
const aidOk = () => !!store.get('almixIdOk');
const AID_TPL = { escolar: '🎒 Escolar', asistencia: '🧓 Asistencia', pertenencias: '🧳 Pertenencias' };
function aidNext(tpl) {
  const l = aidCodes(), c = l.find(x => x.template === tpl && !x.usado); if (!c) return null;
  c.usado = today(); store.set('almixIds', l); return c.code;
}
async function aidMint(tpl, n) {
  const r = await inboxCall('almix_id_mint', { p_secret: ensureSyncCode(), p_template: tpl, p_n: n }); if (!Array.isArray(r)) throw new Error('No se pudieron generar');
  store.set('almixIds', [...r.map(x => ({ ...x, creado: today(), usado: '', impreso: false })), ...aidCodes()]); return r;
}
/* Tarjetas de activación para imprimir (van dentro del paquete) */
function aidCards(list) {
  const card = c => `<div class="c"><div class="h"><b>Almix ID</b><span>${AID_TPL[c.template] || ''}</span></div><div class="g"><img src="${qrData(AID + '/panel?activar=' + c.code, 3)}"><div><p>Escaneá el QR para activarlo<br>o entrá a <b>almix-id.vercel.app/panel</b></p><p class="k">Código <b>${esc(c.code)}</b></p><p class="k">PIN <b>${esc(c.pin)}</b></p></div></div><p class="s">Guardá esta tarjeta. Paso a paso en almix-id.vercel.app/como-activar · Hecho por ${esc(Settings.brand)}.</p></div>`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Tarjetas Almix ID</title><style>@page{size:A4;margin:10mm}body{font-family:system-ui,sans-serif;margin:0}
  .c{width:85mm;height:54mm;box-sizing:border-box;border:0.3mm dashed #bbb;border-radius:3mm;padding:4mm;display:inline-block;margin:1.5mm;vertical-align:top;position:relative;page-break-inside:avoid}
  .h{display:flex;justify-content:space-between;font-size:4mm;color:#1d3557}.g{display:flex;gap:3mm;align-items:center;margin-top:2mm}.g img{width:20mm;height:20mm;image-rendering:pixelated}
  .g p{margin:0 0 1.2mm;font-size:2.8mm;line-height:1.3}.k{font-size:3.6mm!important}.k b{font-family:monospace;font-size:4.4mm;letter-spacing:.4mm}.s{font-size:2.3mm;color:#6b7080;margin:2mm 0 0}</style></head><body>${list.map(card).join('')}<script>setTimeout(()=>print(),400)<\/script></body></html>`;
}
async function openAlmixId() {
  const d = $('#formDlg'); $('#formTitle').textContent = '🔗 Almix ID';
  const l = aidCodes(), libres = t => l.filter(x => x.template === t && !x.usado).length;
  $('#formBody').innerHTML = `<p class="note">Conecta el taller con <a href="${AID}" target="_blank" rel="noopener">almix-id.vercel.app</a>: los QR y chips NFC de tus identificadores (mochila, medallas, kits) abren esa página, y la familia carga sus datos con el código y el PIN de la tarjeta de activación.</p>
    ${aidOk() ? '<p><b style="color:#2a9d8f">✔ Este taller está conectado.</b></p>' : '<div class="box" style="padding:10px"><p style="margin-top:0">Para generar códigos, primero conecta este taller (solo se puede conectar uno).</p><button type="button" class="btn acc" id="aidCon">🔗 Conectar este taller</button></div>'}
    ${aidOk() ? `<div class="two"><div class="fld"><label class="l">Tipo</label><select id="aidT"><option value="escolar">🎒 Escolar (mochilas, kits escolares)</option><option value="asistencia">🧓 Asistencia (medallas, pulseras)</option><option value="pertenencias">🧳 Pertenencias (valijas, mochilas, llaves)</option></select></div><div class="fld"><label class="l">Cantidad</label><input type="number" id="aidN" min="1" max="100" value="10"></div></div>
      <button type="button" class="btn acc" id="aidGen">＋ Generar códigos</button>
      <p class="note">Libres: escolar ${libres('escolar')} · asistencia ${libres('asistencia')} · pertenencias ${libres('pertenencias')}. Cuando usas “🎟 Usar un código nuevo” en una pieza, se toma el siguiente libre.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><button type="button" class="btn ghost sm" id="aidPrint">🖨 Imprimir tarjetas de los códigos usados sin imprimir</button><button type="button" class="btn ghost sm" id="aidSt">↻ Ver cuáles activaron</button><a class="btn ghost sm" href="${AID}/como-activar" target="_blank" rel="noopener">📄 Guía para el cliente</a><button type="button" class="btn ghost sm" id="aidGuia">📋 Copiar mensaje con la guía</button></div>
      <div id="aidList">${l.slice(0, 80).map(c => `<div class="agrow" style="cursor:default"><span><b style="font-family:monospace">${esc(c.code)}</b> · ${AID_TPL[c.template]}${c.usado ? ` · usado ${esc(c.para || '')}` : ' · libre'}${c.impreso ? ' · 🖨' : ''}</span><small data-ast="${esc(c.code)}"><a href="${esc(aidURL(c.code))}" target="_blank">ver</a> · <a href="#" data-acard="${esc(c.code)}">tarjeta</a></small></div>`).join('') || '<p class="note">Todavía no generaste códigos.</p>'}</div>` : ''}`;
  if ($('#aidCon')) $('#aidCon').onclick = async () => { try { const r = await inboxCall('almix_id_connect', { p_secret: ensureSyncCode() }); if (!r || !r.ok) throw new Error(r?.error || 'No se pudo conectar'); store.set('almixIdOk', true); toast('Taller conectado con Almix ID ✔'); openAlmixId(); } catch (e) { toast(e.message, true); } };
  if ($('#aidGen')) $('#aidGen').onclick = async () => { const n = Math.max(1, Math.min(100, Math.round(+$('#aidN').value || 1))); $('#aidGen').disabled = true; try { await aidMint($('#aidT').value, n); toast(`${n} código${n > 1 ? 's' : ''} generado${n > 1 ? 's' : ''} ✔`); openAlmixId(); } catch (e) { toast(e.message, true); $('#aidGen').disabled = false; } };
  if ($('#aidPrint')) $('#aidPrint').onclick = () => { const x = aidCodes(), sel = x.filter(c => c.usado && !c.impreso); if (!sel.length) return toast('No hay códigos usados sin imprimir', true); const w = window.open(URL.createObjectURL(new Blob([aidCards(sel)], { type: 'text/html' })), '_blank'); if (!w) return toast('Permite las ventanas emergentes', true); sel.forEach(c => c.impreso = true); store.set('almixIds', x); };
  $('#formBody').querySelectorAll('[data-acard]').forEach(a => a.onclick = e => { e.preventDefault(); const c = aidCodes().find(x => x.code === a.dataset.acard); if (c) window.open(URL.createObjectURL(new Blob([aidCards([c])], { type: 'text/html' })), '_blank'); });
  if ($('#aidGuia')) $('#aidGuia').onclick = async () => { const t = `¡Hola! Tu identificador ya está listo. Para activarlo, escaneá el QR de la tarjeta que viene en el paquete y seguí los pasos (código y PIN están en la tarjeta). Guía paso a paso: ${AID}/como-activar`; try { await navigator.clipboard.writeText(t); toast('Mensaje copiado ✔ Pegalo en WhatsApp'); } catch (e) { prompt('Copiá este mensaje:', t); } };
  if ($('#aidSt')) $('#aidSt').onclick = async () => { try { const r = await inboxCall('almix_id_status', { p_secret: ensureSyncCode(), p_codes: aidCodes().map(c => c.code).slice(0, 500) }); for (const s of r || []) { const el = $('#formBody').querySelector(`[data-ast="${s.code}"]`); if (el) el.insertAdjacentHTML('afterbegin', s.perfil ? '<b style="color:#2a9d8f">✔ activado</b> · ' : s.activado ? '<b style="color:#e9a23b">activado, sin datos</b> · ' : 'sin activar · '); } } catch (e) { toast(e.message, true); } };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
$('#bShop').insertAdjacentHTML('afterend', '<button type="button" class="btn ghost sm" id="bAid">🔗 Almix ID</button>');
$('#bAid').addEventListener('click', openAlmixId);
/* “🎟 Usar un código nuevo” dentro de una herramienta */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-aid]'); if (!b || !S.tool) return; e.preventDefault();
  if (CUSTOMER) return toast('El código y el PIN para activarlo vienen con tu pedido.');
  if (!aidOk()) return toast('Primero conecta el taller en Ajustes → 🔗 Almix ID', true);
  const c = aidNext(b.dataset.aid); if (!c) return toast(`No quedan códigos ${b.dataset.aid} libres: genera más en Ajustes → 🔗 Almix ID`, true);
  const x = aidCodes(), it = x.find(y => y.code === c); if (it) { it.para = S.state.nombre || ''; store.set('almixIds', x); }
  setParam(S.tool.params.findIndex(f => f.k === 'idCode'), c, true); renderParams(); rebuild(true); toast('Código ' + c + ' asignado ✔ Imprime su tarjeta de activación desde 🔗 Almix ID.');
});
