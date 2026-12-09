/* ============================== ASISTENTE DEL TALLER (por voz, mirando la pantalla) ==============================
   Compartís la ventana del laminador (Snapmaker Orca, Bambu Studio, Cura…), le hablás o le escribís, y la asistente mira
   una captura de lo que se ve y te contesta en voz alta. La IA es Gemini, con tu clave guardada en Supabase (función «asistente»).
   El micrófono y la voz son los de Chrome (gratis). Las capturas solo se mandan cuando preguntás; no queda nada grabado. */

const ASI_URL = SYNC_DEFAULT.url + '/functions/v1/asistente';
const ASI_PROGRAMAS = ['Snapmaker Orca', 'Bambu Studio', 'OrcaSlicer', 'Snapmaker Luban', 'Cura', 'Creality Print', 'PrusaSlicer', 'Fusion 360', 'Blender', 'Tinkercad', 'Otro programa'];
const ASI_RAPIDAS = [
  ['Revisá mi laminado', 'Revisá lo que se ve en el laminador y decime qué cambiarías para que salga bien a la primera.'],
  ['Gastar menos filamento', '¿Cómo gasto menos filamento en esta impresión? Mirá la purga, el relleno y los soportes.'],
  ['Soportes', '¿Están bien los soportes? ¿Qué cambiarías para que salgan fácil y no marquen la pieza?'],
  ['Multicolor con 4 cabezales', 'Esta impresión es multicolor: ¿cómo la aprovecho mejor con los 4 cabezales de la U1 y una torre de purga chica?'],
  ['Orientación', '¿Está bien orientada la pieza en la cama? ¿La girarías?'],
  ['Más rápido', '¿Cómo hago que esta impresión tarde menos sin perder calidad?'],
];
const ASI = { stream: null, programa: store.get('asiProg') || 'Snapmaker Orca', chat: [], voz: store.get('asiVoz') ?? true, escuchando: false, rec: null, ocupado: false, estado: null };

function asiContexto() {
  const pr = printer(), sp = (store.get('spools') || []).filter(s => (+s.resto || 0) > 30).slice(0, 12);
  return [`Impresora: ${pr.name}${pr.colors > 1 ? ` (multicolor: ${pr.colors} colores a la vez)` : ''}. ${pr.note || ''}`,
    sp.length ? 'Filamentos disponibles: ' + sp.map(s => `${s.material || ''} ${s.nombre || s.color || ''} (${Math.round(+s.resto || 0)} g)`.replace(/\s+/g, ' ').trim()).join(', ') + '.' : '',
  ].filter(Boolean).join('\n');
}

/* captura de la ventana compartida, achicada a JPEG (máx. 1280 px) */
function asiCaptura() {
  const v = $('#asiVid'); if (!ASI.stream || !v || !v.videoWidth) return '';
  const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}
async function asiCompartir() {
  if (ASI.stream) { ASI.stream.getTracks().forEach(t => t.stop()); ASI.stream = null; return renderAsistente(); }
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('Este navegador no deja compartir la pantalla: usá Chrome o Edge en la compu', true);
  try {
    ASI.stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 2 }, audio: false });
    ASI.stream.getVideoTracks()[0].addEventListener('ended', () => { ASI.stream = null; if (location.hash === '#/asistente') renderAsistente(); });
    renderAsistente();
  } catch { toast('No se compartió la pantalla'); }
}

function asiHablar(t) {
  if (!ASI.voz || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), vs = speechSynthesis.getVoices();
  u.voice = vs.find(v => /es[-_](AR|419|US|MX)/i.test(v.lang) && /female|mujer|paulina|sabina|helena|google/i.test(v.name)) || vs.find(v => /^es/i.test(v.lang)) || null;
  u.lang = u.voice?.lang || 'es-AR'; u.rate = 1.05; speechSynthesis.speak(u);
}
function asiEscuchar() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Este navegador no reconoce la voz: escribí la pregunta (en Chrome funciona)', true);
  if (ASI.escuchando && ASI.rec) { ASI.rec.stop(); return; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const r = new SR(); r.lang = 'es-AR'; r.interimResults = true; r.continuous = false; ASI.rec = r;
  const inp = $('#asiTxt'); let final = '';
  r.onresult = e => { let t = ''; for (const x of e.results) { t += x[0].transcript; if (x.isFinal) final = t; } if (inp) inp.value = t; };
  r.onend = () => { ASI.escuchando = false; asiBotonMic(); const q = (final || inp?.value || '').trim(); if (q) asiPreguntar(q); };
  r.onerror = e => { ASI.escuchando = false; asiBotonMic(); if (e.error === 'not-allowed') toast('Dale permiso al micrófono para hablarle', true); };
  ASI.escuchando = true; asiBotonMic(); r.start();
}
function asiBotonMic() { const b = $('#asiMic'); if (b) { b.classList.toggle('on', ASI.escuchando); b.textContent = ASI.escuchando ? '⏹ Te escucho…' : '🎙 Hablar'; } }

async function asiPreguntar(texto) {
  texto = String(texto || '').trim(); if (!texto || ASI.ocupado) return;
  const img = asiCaptura(); ASI.ocupado = true;
  ASI.chat.push({ rol: 'vos', texto, img: img ? true : false }); const inp = $('#asiTxt'); if (inp) inp.value = '';
  asiPintarChat();
  let d; try {
    const r = await fetch(ASI_URL + '?modo=preguntar', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' },
      body: JSON.stringify({ texto, imagen: img, programa: ASI.programa, contexto: asiContexto(), historial: ASI.chat.slice(0, -1).slice(-8).map(x => ({ rol: x.rol === 'vos' ? 'usuario' : 'asistente', texto: x.texto })) }) });
    d = await r.json().catch(() => ({ ok: false, error: 'Respuesta inválida (' + r.status + ')' }));
  } catch { d = { ok: false, error: 'Sin conexión con el servidor' }; }
  ASI.ocupado = false;
  if (d.ok) { ASI.chat.push({ rol: 'asistente', texto: d.texto }); if (ASI.estado) ASI.estado.usadas = d.usadas; asiHablar(d.texto); }
  else { if (d.configurado === false && ASI.estado) ASI.estado.configurado = false; ASI.chat.push({ rol: 'error', texto: d.error || 'No respondió' }); }
  if (location.hash === '#/asistente') renderAsistente();
}
function asiPintarChat() {
  const C = $('#asiChat'); if (!C) return;
  C.innerHTML = ASI.chat.length ? ASI.chat.map(x => `<div class="asi-m ${x.rol}">${x.rol === 'vos' && x.img ? '<small>🖥 con captura</small>' : ''}${esc(x.texto)}${x.rol === 'asistente' ? '<button type="button" class="asi-rep" data-asirep title="Escuchar de nuevo">🔊</button>' : ''}</div>`).join('')
    + (ASI.ocupado ? '<div class="asi-m asistente"><span class="b3spin"></span> Mirando la pantalla…</div>' : '')
    : `<p class="note">${ASI.stream ? 'Listo: preguntá lo que quieras sobre lo que se ve.' : 'Compartí la ventana del laminador para que la asistente vea lo que estás haciendo. También podés preguntarle sin compartir.'}</p>`;
  C.scrollTop = C.scrollHeight;
}

function renderAsistente() {
  const S = $('#asistente'); if (!S) return; const e = ASI.estado;
  const sinClave = e && e.configurado === false;
  S.innerHTML = `<div class="hero"><div><h1>🎙 Asistente del taller</h1><p>Compartí la ventana del laminador, hablale o escribile, y te contesta en voz alta mirando lo que tenés en pantalla.</p></div></div>
    ${sinClave ? `<div class="box asi-conf"><b>Falta conectar Gemini (una sola vez)</b><ol>
      <li>Entrá a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey ↗</a> con tu cuenta de Google y tocá <b>Create API key</b>.</li>
      <li><b>No actives la facturación</b>: así es gratis y Google no te puede cobrar nunca. El plan gratis tiene un límite de consultas por día, que alcanza para el taller.</li>
      <li>En Supabase → tu proyecto → Edge Functions → <b>Secrets</b>, agregá <code>GEMINI_API_KEY</code> con esa clave. No la pases por el chat.</li>
      <li>Volvé acá y tocá «Probar de nuevo».</li></ol><button type="button" class="btn acc sm" data-asire>Probar de nuevo</button></div>` : ''}
    <div class="asi-grid">
      <div class="box asi-pant">
        <div class="asi-bar"><select id="asiProg" title="¿Qué programa estás usando?">${ASI_PROGRAMAS.map(p => `<option${p === ASI.programa ? ' selected' : ''}>${p}</option>`).join('')}</select>
          <button type="button" class="btn ${ASI.stream ? 'ghost' : 'acc'} sm" id="asiComp">${ASI.stream ? '⏹ Dejar de compartir' : '🖥 Compartir la ventana'}</button></div>
        ${ASI.stream ? '<video id="asiVid" autoplay muted playsinline></video>' : `<div class="asi-vacio">🖥<small>En la ventana de Chrome elegí <b>Ventana</b> → tu laminador. La asistente solo mira cuando le preguntás.</small></div>`}
        <p class="note" style="margin:6px 0 0">${e && e.configurado ? `Gemini (${esc(e.modelo || '')}) · ${e.usadas || 0} de ${e.tope} consultas hoy` : e ? '' : 'Conectando…'}</p>
      </div>
      <div class="box asi-hab">
        <div id="asiChat" class="asi-chat"></div>
        <div class="asi-rap">${ASI_RAPIDAS.map(([n, q], i) => `<button type="button" class="chip" data-asiq="${i}">${n}</button>`).join('')}</div>
        <form id="asiForm" class="asi-in"><button type="button" class="btn acc" id="asiMic">🎙 Hablar</button><input id="asiTxt" placeholder="O escribí tu pregunta…" maxlength="600" autocomplete="off"><button class="btn ghost">Enviar</button></form>
        <div class="asi-pie"><label class="chk"><input type="checkbox" id="asiVoz"${ASI.voz ? ' checked' : ''}> Contestar en voz alta</label>${ASI.chat.length ? '<button type="button" class="btn ghost sm" data-asinew>Nueva charla</button>' : ''}</div>
      </div>
    </div>
    <p class="note">Las capturas van a Google (Gemini, plan gratis) solo cuando preguntás, y no se guardan en el taller. En el plan gratis Google puede usarlas para mejorar su servicio: no compartas ventanas con datos privados de clientes. Los consejos son un punto de partida: revisá la vista previa del laminado antes de imprimir.</p>`;
  if (ASI.stream) { const v = $('#asiVid'); v.srcObject = ASI.stream; }
  asiPintarChat();
  $('#asiProg').onchange = ev => { ASI.programa = ev.target.value; store.set('asiProg', ASI.programa); };
  $('#asiComp').onclick = asiCompartir;
  $('#asiMic').onclick = asiEscuchar;
  $('#asiVoz').onchange = ev => { ASI.voz = ev.target.checked; store.set('asiVoz', ASI.voz); if (!ASI.voz && 'speechSynthesis' in window) speechSynthesis.cancel(); };
  $('#asiForm').onsubmit = ev => { ev.preventDefault(); asiPreguntar($('#asiTxt').value); };
  S.querySelectorAll('[data-asiq]').forEach(b => b.onclick = () => asiPreguntar(ASI_RAPIDAS[+b.dataset.asiq][1]));
  S.onclick = ev => {
    if (ev.target.closest('[data-asirep]')) { const t = ev.target.closest('.asi-m').firstChild?.textContent || ''; const ult = [...ASI.chat].reverse().find(x => x.rol === 'asistente'); asiHablar(t && t.length > 3 ? t : ult?.texto || ''); }
    if (ev.target.closest('[data-asinew]')) { ASI.chat = []; if ('speechSynthesis' in window) speechSynthesis.cancel(); renderAsistente(); }
    if (ev.target.closest('[data-asire]')) { ASI.estado = null; renderAsistente(); asiEstado(); }
  };
  if (!ASI.estado) asiEstado();
}
async function asiEstado() {
  try { ASI.estado = await (await fetch(ASI_URL + '?modo=estado', { headers: { apikey: SYNC_DEFAULT.key } })).json(); } catch { ASI.estado = { configurado: null }; }
  if (location.hash === '#/asistente') renderAsistente();
}

(function asiIniciar() {
  document.querySelector('main').insertAdjacentHTML('beforeend', '<section id="asistente" class="page hidden"></section>');
  const ref = $('#ddBiz') && $('#ddBiz').closest('.dd').querySelector('.ddm [data-go="buscar3d"]');
  if (ref && !document.querySelector('.navbtn[data-go="asistente"]')) {
    ref.insertAdjacentHTML('afterend', '<button class="navbtn" data-go="asistente">🎙 Asistente (laminador)</button>');
    document.querySelector('.navbtn[data-go="asistente"]').addEventListener('click', () => location.hash = '#/asistente');
  }
  if ('speechSynthesis' in window) speechSynthesis.getVoices(); // carga las voces antes de la primera respuesta
})();

document.head.insertAdjacentHTML('beforeend', `<style>
.asi-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:16px;align-items:start}@media (max-width:900px){.asi-grid{grid-template-columns:1fr}}
.asi-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.asi-bar select{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;background:var(--card);color:var(--ink)}
.asi-pant video{width:100%;border-radius:12px;background:#111;display:block;max-height:60vh}
.asi-vacio{display:grid;place-items:center;gap:6px;text-align:center;min-height:220px;border:2px dashed var(--line);border-radius:12px;font-size:42px;padding:16px}.asi-vacio small{font-size:13.5px;color:var(--muted);max-width:340px}
.asi-chat{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:160px;overflow:auto;padding:2px}
.asi-m{padding:9px 12px;border-radius:14px;font-size:14.5px;line-height:1.45;max-width:92%;white-space:pre-wrap;position:relative}
.asi-m.vos{align-self:flex-end;background:var(--accent);color:#fff;border-bottom-right-radius:4px}.asi-m.vos small{display:block;opacity:.8;font-size:11px}
.asi-m.asistente{align-self:flex-start;background:var(--bg);border:1px solid var(--line);border-bottom-left-radius:4px;padding-right:34px}
.asi-m.error{align-self:center;background:#fdecea;color:#b3261e;font-size:13px}
.asi-rep{position:absolute;right:6px;top:6px;border:0;background:none;cursor:pointer;font-size:14px;opacity:.7}
.asi-rap{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.asi-in{display:flex;gap:8px}.asi-in input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;background:var(--bg);color:var(--ink)}
#asiMic.on{background:#e63946;border-color:#e63946;animation:asiLat 1s infinite}@keyframes asiLat{50%{opacity:.7}}
.asi-pie{display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap}
.asi-conf ol{margin:8px 0 10px;padding-left:20px;font-size:13.5px;line-height:1.55}.asi-conf code{font-size:12px;background:var(--bg);padding:1px 5px;border-radius:6px}
#asistente>.note{margin-top:12px}
</style>`);
