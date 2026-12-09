/* ============================== ASISTENTE DEL TALLER (por voz, mirando la pantalla) ==============================
   Compartís la ventana del laminador (Snapmaker Orca, Bambu Studio, Cura…), le hablás o le escribís, y la asistente mira
   una captura de lo que se ve y te contesta en voz alta. La IA es Gemini (plan gratis), con la clave guardada en Supabase (función «asistente»).
   Extras: ventana flotante encima del laminador (Document Picture-in-Picture de Chrome), manos libres con «Almix, …»,
   marcas sobre la captura, «pasalo al presupuesto» (lee gramos y tiempo del laminador) y memoria del taller.
   El micrófono y la voz son los de Chrome (gratis). Las capturas solo se mandan cuando preguntás; no queda nada grabado. */

const ASI_URL = SYNC_DEFAULT.url + '/functions/v1/asistente';
const ASI_PROGRAMAS = ['Snapmaker Orca', 'Bambu Studio', 'OrcaSlicer', 'Snapmaker Luban', 'Cura', 'Creality Print', 'PrusaSlicer', 'Fusion 360', 'Blender', 'Tinkercad', 'Otro programa'];
const ASI_RAPIDAS = [
  ['Revisá mi laminado', 'Revisá lo que se ve en el laminador y decime qué cambiarías para que salga bien a la primera.'],
  ['Pasar al presupuesto', 'Pasá esta impresión al presupuesto: leé del laminador los gramos, el tiempo y los colores.'],
  ['Gastar menos filamento', '¿Cómo gasto menos filamento en esta impresión? Mirá la purga, el relleno y los soportes.'],
  ['Soportes', '¿Están bien los soportes? ¿Qué cambiarías para que salgan fácil y no marquen la pieza?'],
  ['Multicolor con 4 cabezales', 'Esta impresión es multicolor: ¿cómo la aprovecho mejor con los 4 cabezales de la U1 y una torre de purga chica?'],
  ['Orientación', '¿Está bien orientada la pieza en la cama? ¿La girarías?'],
  ['Más rápido', '¿Cómo hago que esta impresión tarde menos sin perder calidad?'],
];
const ASI_DESPIERTA = /\b(?:al ?mi(?:x|ks|cs|s)|armix|almics|elmix)\b[\s,.:;!¡¿?]*/i;
const ASI = { stream: null, programa: store.get('asiProg') || 'Snapmaker Orca', chat: [], voz: store.get('asiVoz') ?? true, manos: store.get('asiManos') ?? false,
  escuchando: false, rec: null, ocupado: false, hablando: false, despierta: 0, estado: null, pip: null };

const asiMem = () => store.get('asiMem') || [];
const asiQ = s => (ASI.pip ? ASI.pip.document : document).querySelector(s);

function asiContexto() {
  const pr = printer(), sp = (store.get('spools') || []).filter(s => (+s.resto || 0) > 30).slice(0, 10), mem = asiMem().slice(-15);
  return [`Impresora: ${pr.name}${pr.colors > 1 ? ` (multicolor: ${pr.colors} colores a la vez)` : ''}. ${pr.note || ''}`,
    mem.length ? 'Datos del taller que te pidieron recordar: ' + mem.map(m => m.t).join(' · ') : '',
    sp.length ? 'Filamentos disponibles: ' + sp.map(s => `${s.material || ''} ${s.nombre || s.color || ''} (${Math.round(+s.resto || 0)} g)`.replace(/\s+/g, ' ').trim()).join(', ') + '.' : '',
  ].filter(Boolean).join('\n');
}

/* ---------- pantalla compartida ---------- */
async function asiCaptura() {
  if (!ASI.stream) return '';
  let src = null, w = 0, h = 0;
  try { if (window.ImageCapture) { src = await new ImageCapture(ASI.stream.getVideoTracks()[0]).grabFrame(); w = src.width; h = src.height; } } catch { src = null; }
  if (!src) { const v = $('#asiVid'); if (!v || !v.videoWidth) return ''; src = v; w = v.videoWidth; h = v.videoHeight; }
  const k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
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

/* ---------- voz que habla ---------- */
function asiHablar(t) {
  if (!ASI.voz || !('speechSynthesis' in window) || !t) return false;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), vs = speechSynthesis.getVoices();
  u.voice = vs.find(v => /es[-_](AR|419|US|MX)/i.test(v.lang) && /female|mujer|paulina|sabina|helena|google/i.test(v.name)) || vs.find(v => /^es/i.test(v.lang)) || null;
  u.lang = u.voice?.lang || 'es-AR'; u.rate = 1.05;
  const fin = () => { if (!ASI.hablando) return; ASI.hablando = false; asiOrb(); asiReanudar(); };
  u.onend = fin; u.onerror = fin; ASI.hablando = true; asiOrb(); speechSynthesis.speak(u);
  setTimeout(() => { if (!speechSynthesis.speaking) fin(); }, t.length * 95 + 4000); // por si Chrome no avisa que terminó
  return true;
}
function asiCallar() { if ('speechSynthesis' in window) speechSynthesis.cancel(); ASI.hablando = false; }
function asiBip() {
  try { const A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain(); o.frequency.value = 880; g.gain.value = 0.07; o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + 0.12); o.onended = () => A.close(); } catch { }
}

/* ---------- micrófono: botón (una pregunta) o manos libres («Almix, …») ---------- */
function asiRecStart(modo) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Este navegador no reconoce la voz: escribí la pregunta (en Chrome funciona)', true); return false; }
  asiRecStop();
  const r = new SR(); r.lang = 'es-AR'; r.interimResults = true; r.continuous = modo === 'manos'; r._modo = modo; ASI.rec = r;
  let final = '';
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { if (modo === 'manos') asiOirManos(x[0].transcript); else final += x[0].transcript; } else interim += x[0].transcript; }
    const inp = asiQ('#asiTxt'); if (inp && (modo === 'una' || ASI.despierta > Date.now())) inp.value = modo === 'una' ? final + interim : interim.replace(ASI_DESPIERTA, '');
  };
  r.onend = () => {
    if (ASI.rec !== r) return; ASI.rec = null; ASI.escuchando = false; asiOrb();
    if (modo === 'una') { const q = (final || asiQ('#asiTxt')?.value || '').trim(); if (q) asiPreguntar(q); else asiReanudar(); }
    else setTimeout(asiReanudar, 300); // Chrome corta la escucha continua cada tanto: se vuelve a prender
  };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { ASI.manos = false; store.set('asiManos', false); toast('Dale permiso al micrófono para hablarle', true); asiPintarPanel(); }
  };
  try { r.start(); ASI.escuchando = true; asiOrb(); return true; } catch { ASI.rec = null; return false; }
}
function asiRecStop() { const r = ASI.rec; ASI.rec = null; ASI.escuchando = false; if (r) try { r.abort(); } catch { } asiOrb(); }
function asiReanudar() { if (ASI.manos && !ASI.rec && !ASI.hablando && !ASI.ocupado) asiRecStart('manos'); }
function asiOirManos(t) {
  t = String(t || '').trim(); const m = t.match(ASI_DESPIERTA);
  if (m) { const resto = t.slice(m.index + m[0].length).trim(); if (resto.length > 3) return asiPreguntar(resto); ASI.despierta = Date.now() + 9000; asiBip(); asiOrb(); setTimeout(asiOrb, 9100); return; }
  if (ASI.despierta > Date.now() && t.length > 3) { ASI.despierta = 0; asiPreguntar(t); }
}
function asiBotonHablar() {
  if (ASI.hablando) { asiCallar(); asiOrb(); }
  if (ASI.rec && ASI.rec._modo === 'una') { ASI.rec.stop(); return; } // termina y manda lo que escuchó
  asiCallar(); asiRecStart('una');
}

/* ---------- preguntar ---------- */
async function asiPreguntar(texto) {
  texto = String(texto || '').trim(); if (!texto || ASI.ocupado) return;
  asiRecStop(); asiCallar(); ASI.despierta = 0;
  ASI.ocupado = true; const img = await asiCaptura();
  ASI.chat.push({ rol: 'vos', texto, conImg: !!img }); const inp = asiQ('#asiTxt'); if (inp) inp.value = '';
  asiPintarChat(); asiOrb();
  let d; try {
    const r = await fetch(ASI_URL + '?modo=preguntar', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' },
      body: JSON.stringify({ texto, imagen: img, programa: ASI.programa, contexto: asiContexto(), historial: ASI.chat.slice(0, -1).filter(x => x.rol !== 'error').slice(-8).map(x => ({ rol: x.rol === 'vos' ? 'usuario' : 'asistente', texto: x.texto })) }) });
    d = await r.json().catch(() => ({ ok: false, error: 'Respuesta inválida (' + r.status + ')' }));
  } catch { d = { ok: false, error: 'Sin conexión con el servidor' }; }
  ASI.ocupado = false;
  if (d.ok) {
    const m = { rol: 'asistente', texto: d.texto };
    if (img && d.marcas?.length) { m.img = img; m.marcas = d.marcas; }
    if (d.accion === 'recordar' && d.recordar) {
      const mem = asiMem(); if (!mem.some(x => x.t.toLowerCase() === d.recordar.toLowerCase())) { mem.push({ t: d.recordar, f: today() }); store.set('asiMem', mem.slice(-30)); }
      m.recordado = d.recordar;
    }
    if (d.accion === 'presupuesto') m.lectura = d.lectura || { gramos: 0, minutos: 0 };
    ASI.chat.push(m); if (ASI.estado) ASI.estado.usadas = d.usadas;
  } else { if (d.configurado === false && ASI.estado) ASI.estado.configurado = false; ASI.chat.push({ rol: 'error', texto: d.error || 'No respondió' }); }
  ASI.chat = ASI.chat.slice(-30); ASI.chat.slice(0, -6).forEach(x => { delete x.img; delete x.marcas; }); // las capturas viejas no se guardan
  if (location.hash === '#/asistente' && !ASI.pip) renderAsistente(); else asiPintarPanel();
  if (!(d.ok && asiHablar(d.texto))) asiReanudar();
}
function asiCotizar(L) {
  const q = Object.assign(quoteDefaults(), store.get('quote') || {});
  q.grams = Math.max(1, Math.round(L.gramos)); q.hours = Math.floor((L.minutos || 0) / 60); q.mins = (L.minutos || 0) % 60;
  if (L.nombre) q.name = L.nombre.replace(/\.(3mf|stl|gcode|obj|step)$/i, '');
  store.set('quote', q); location.hash = '#/quote'; window.focus();
  toast(`Pasé ${q.grams} g y ${q.hours} h ${q.mins} min al Cotizador`);
}

/* ---------- panel (va en la página o en la ventana flotante) ---------- */
function asiEstadoTxt() {
  if (ASI.ocupado) return 'Mirando la pantalla…'; if (ASI.hablando) return 'Hablando… (tocá 🎙 para cortarla)';
  if (ASI.rec?._modo === 'una') return 'Te escucho…'; if (ASI.despierta > Date.now()) return '¡Decime!';
  if (ASI.rec?._modo === 'manos') return 'Decí «Almix» y tu pregunta'; return ASI.stream ? 'Lista, mirando tu pantalla' : 'Lista';
}
function asiOrb() {
  const cl = ASI.ocupado ? 'piensa' : ASI.hablando ? 'habla' : ASI.despierta > Date.now() ? 'atenta' : ASI.escuchando ? 'escucha' : 'quieta';
  const o = asiQ('#asiOrb'); if (o) o.className = 'asi-orb ' + cl;
  const t = asiQ('#asiEst'); if (t) t.textContent = asiEstadoTxt();
  const b = asiQ('#asiMic'); if (b) { const on = ASI.rec?._modo === 'una'; b.classList.toggle('on', on); b.textContent = on ? '⏹ Listo' : '🎙 Hablar'; }
}
function asiMsgHTML(x, i) {
  if (x.rol === 'vos') return `<div class="asi-m vos">${x.conImg ? '<small>🖥 con captura</small>' : ''}${esc(x.texto)}</div>`;
  if (x.rol === 'error') return `<div class="asi-m error">${esc(x.texto)}</div>`;
  let ex = '';
  if (x.img) ex += `<div class="asi-shot" data-asishot title="Tocá para agrandar"><img src="${x.img}" alt="Captura con marcas">${x.marcas.map((k, j) => `<span class="asi-mark" style="left:${k.x / 10}%;top:${k.y / 10}%"><b>${j + 1}</b></span>${k.etiqueta ? `<em style="left:${k.x / 10}%;top:${k.y / 10}%">${esc(k.etiqueta)}</em>` : ''}`).join('')}</div>`;
  if (x.lectura && x.lectura.gramos > 0) { const L = x.lectura; ex += `<div class="asi-card">📋 <b>${esc(L.nombre || 'Impresión')}</b><span>${L.gramos} g · ${Math.floor(L.minutos / 60)} h ${L.minutos % 60} min${L.colores > 1 ? ` · ${L.colores} colores` : ''}</span><button type="button" class="btn acc sm" data-asicot="${i}">Abrir en el Cotizador</button></div>`; }
  if (x.recordado) ex += `<div class="asi-card">🧠 Lo anoté: ${esc(x.recordado)}</div>`;
  return `<div class="asi-m asistente">${esc(x.texto)}<button type="button" class="asi-rep" data-asirep="${i}" title="Escuchar de nuevo">🔊</button>${ex}</div>`;
}
function asiPintarChat() {
  const C = asiQ('#asiChat'); if (!C) return;
  C.innerHTML = ASI.chat.length ? ASI.chat.map(asiMsgHTML).join('') + (ASI.ocupado ? '<div class="asi-m asistente"><span class="b3spin"></span> Mirando la pantalla…</div>' : '')
    : `<p class="note">${ASI.stream ? 'Listo: preguntá lo que quieras sobre lo que se ve.' : 'Compartí la ventana del laminador para que la asistente vea lo que estás haciendo. También podés preguntarle sin compartir.'}${ASI.manos ? ' Con manos libres, decí «Almix» y tu pregunta.' : ''}</p>`;
  C.scrollTop = C.scrollHeight;
}
function asiPanelHTML() {
  const e = ASI.estado, mem = asiMem();
  return `<div class="asi-top"><div class="asi-orb" id="asiOrb"><i></i><i></i><i></i></div>
      <div class="asi-est"><b id="asiEst"></b><small>${e && e.configurado ? `${e.usadas || 0} de ${e.tope} consultas hoy${ASI.stream ? ' · 🖥 viendo' : ''}` : e ? '' : 'Conectando…'}</small></div>
      ${ASI.pip ? '' : '<button type="button" class="btn ghost sm" data-asipip title="Abrir en una ventanita siempre visible, encima del laminador">⧉ Flotante</button>'}</div>
    <div id="asiChat" class="asi-chat"></div>
    <div class="asi-rap">${ASI_RAPIDAS.map(([n], i) => `<button type="button" class="chip" data-asiq="${i}">${n}</button>`).join('')}</div>
    <form id="asiForm" class="asi-in"><button type="button" class="btn acc" id="asiMic">🎙 Hablar</button><input id="asiTxt" placeholder="O escribí tu pregunta…" maxlength="600" autocomplete="off"><button class="btn ghost">Enviar</button></form>
    <div class="asi-pie"><label class="chk" title="Escucha todo el tiempo y responde cuando decís «Almix, …»"><input type="checkbox" id="asiManos"${ASI.manos ? ' checked' : ''}> Manos libres («Almix, …»)</label>
      <label class="chk"><input type="checkbox" id="asiVoz"${ASI.voz ? ' checked' : ''}> Contestar en voz alta</label>
      ${ASI.chat.length ? '<button type="button" class="btn ghost sm" data-asinew>Nueva charla</button>' : ''}</div>
    <details class="asi-mem"><summary>🧠 Lo que recuerdo del taller (${mem.length})</summary>${mem.length ? '<ul>' + mem.map((m, i) => `<li><span>${esc(m.t)}</span><button type="button" data-asiolv="${i}" title="Olvidar">✕</button></li>`).join('') + '</ul>' : ''}<p class="note">Decile «acordate que…» (por ejemplo «acordate que con el PLA rojo uso 205 grados») y lo tiene en cuenta en las próximas respuestas.</p></details>`;
}
function asiPintarPanel() {
  const P = ASI.pip ? ASI.pip.document.getElementById('asiPanel') : $('#asiPanelMain'); if (!P) return;
  P.innerHTML = asiPanelHTML(); asiPintarChat(); asiOrb();
  P.querySelector('#asiForm').onsubmit = ev => { ev.preventDefault(); asiPreguntar(P.querySelector('#asiTxt').value); };
  P.onchange = ev => {
    const t = ev.target;
    if (t.id === 'asiVoz') { ASI.voz = t.checked; store.set('asiVoz', ASI.voz); if (!ASI.voz) { asiCallar(); asiOrb(); asiReanudar(); } }
    if (t.id === 'asiManos') { ASI.manos = t.checked; store.set('asiManos', ASI.manos); if (ASI.manos) asiReanudar(); else if (ASI.rec?._modo === 'manos') asiRecStop(); asiPintarChat(); }
  };
  P.onclick = ev => {
    const g = s => ev.target.closest(s);
    if (g('#asiMic')) return asiBotonHablar();
    if (g('[data-asiq]')) return asiPreguntar(ASI_RAPIDAS[+g('[data-asiq]').dataset.asiq][1]);
    if (g('[data-asirep]')) { const x = ASI.chat[+g('[data-asirep]').dataset.asirep]; const v = ASI.voz; ASI.voz = true; asiRecStop(); asiHablar(x?.texto || ''); ASI.voz = v; return; }
    if (g('[data-asicot]')) return asiCotizar(ASI.chat[+g('[data-asicot]').dataset.asicot].lectura);
    if (g('[data-asishot]')) return g('[data-asishot]').classList.toggle('big');
    if (g('[data-asiolv]')) { const mem = asiMem(); mem.splice(+g('[data-asiolv]').dataset.asiolv, 1); store.set('asiMem', mem); asiPintarPanel(); P.querySelector('.asi-mem').open = true; return; }
    if (g('[data-asinew]')) { ASI.chat = []; asiCallar(); asiPintarPanel(); asiReanudar(); return; }
    if (g('[data-asipip]')) return asiFlotar();
  };
}

/* ventana flotante: queda encima de todas las ventanas (Chrome/Edge en la compu) */
async function asiFlotar() {
  if (!window.documentPictureInPicture) return toast('La ventana flotante necesita Chrome o Edge actualizados en la compu', true);
  if (ASI.pip) return ASI.pip.focus();
  let w; try { w = await documentPictureInPicture.requestWindow({ width: 400, height: 640 }); } catch { return toast('No se pudo abrir la ventana flotante', true); }
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach(s => w.document.head.appendChild(s.cloneNode(true)));
  for (const a of document.documentElement.attributes) w.document.documentElement.setAttribute(a.name, a.value);
  w.document.body.className = document.body.className + ' asi-pipbody'; w.document.title = 'Asistente · El taller de Almix';
  w.document.body.innerHTML = '<div id="asiPanel" class="asi-panel"></div>';
  ASI.pip = w;
  w.addEventListener('pagehide', () => { ASI.pip = null; if (location.hash === '#/asistente') renderAsistente(); });
  if (location.hash === '#/asistente') renderAsistente(); else asiPintarPanel();
}

function renderAsistente() {
  const S = $('#asistente'); if (!S) return; const e = ASI.estado;
  S.innerHTML = `<div class="hero"><div><h1>🎙 Asistente del taller</h1><p>Compartí la ventana del laminador, hablale o escribile, y te contesta en voz alta mirando lo que tenés en pantalla.</p></div></div>
    ${e && e.configurado === false ? `<div class="box asi-conf"><b>Falta conectar Gemini (una sola vez)</b><ol>
      <li>Entrá a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey ↗</a> con tu cuenta de Google y tocá <b>Create API key</b>.</li>
      <li><b>No actives la facturación</b>: así es gratis y Google no te puede cobrar nunca. El plan gratis tiene un límite de consultas por día, que alcanza para el taller.</li>
      <li>En Supabase → tu proyecto → Edge Functions → <b>Secrets</b>, agregá <code>GEMINI_API_KEY</code> con esa clave. No la pases por el chat.</li>
      <li>Volvé acá y tocá «Probar de nuevo».</li></ol><button type="button" class="btn acc sm" data-asire>Probar de nuevo</button></div>` : ''}
    <div class="asi-grid">
      <div class="box asi-pant">
        <div class="asi-bar"><select id="asiProg" title="¿Qué programa estás usando?">${ASI_PROGRAMAS.map(p => `<option${p === ASI.programa ? ' selected' : ''}>${p}</option>`).join('')}</select>
          <button type="button" class="btn ${ASI.stream ? 'ghost' : 'acc'} sm" id="asiComp">${ASI.stream ? '⏹ Dejar de compartir' : '🖥 Compartir la ventana'}</button></div>
        ${ASI.stream ? '<video id="asiVid" autoplay muted playsinline></video>' : `<div class="asi-vacio">🖥<small>En la ventana de Chrome elegí <b>Ventana</b> → tu laminador. La asistente solo mira cuando le preguntás.</small></div>`}
        <p class="note" style="margin:6px 0 0">Tip: tocá <b>⧉ Flotante</b> para tener la asistente en una ventanita siempre visible encima del laminador, y activá <b>manos libres</b> para preguntarle diciendo «Almix, …».</p>
      </div>
      <div class="box asi-hab">${ASI.pip ? '<div class="asi-flota"><div class="asi-orb quieta"><i></i><i></i><i></i></div><p>La asistente está en la <b>ventana flotante</b>.</p><button type="button" class="btn ghost sm" data-asivolver>Traerla acá</button></div>' : '<div id="asiPanelMain" class="asi-panel"></div>'}</div>
    </div>
    <p class="note">Las capturas van a Google (Gemini, plan gratis) solo cuando preguntás, y no se guardan en el taller. En el plan gratis Google puede usarlas para mejorar su servicio: no compartas ventanas con datos privados de clientes. Los consejos son un punto de partida: revisá la vista previa del laminado antes de imprimir.</p>`;
  if (ASI.stream) $('#asiVid').srcObject = ASI.stream;
  $('#asiProg').onchange = ev => { ASI.programa = ev.target.value; store.set('asiProg', ASI.programa); };
  $('#asiComp').onclick = asiCompartir;
  S.querySelector('[data-asire]')?.addEventListener('click', () => { ASI.estado = null; renderAsistente(); asiEstado(); });
  S.querySelector('[data-asivolver]')?.addEventListener('click', () => ASI.pip?.close());
  asiPintarPanel();
  if (!ASI.estado) asiEstado();
}
async function asiEstado() {
  try { ASI.estado = await (await fetch(ASI_URL + '?modo=estado', { headers: { apikey: SYNC_DEFAULT.key } })).json(); } catch { ASI.estado = { configurado: null }; }
  if (location.hash === '#/asistente' && !ASI.pip) renderAsistente(); else asiPintarPanel();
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
.asi-top{display:flex;align-items:center;gap:12px;margin-bottom:10px}.asi-est{flex:1;min-width:0;display:flex;flex-direction:column}.asi-est b{font-size:15px}.asi-est small{color:var(--muted);font-size:12px}
.asi-orb{width:58px;height:58px;flex:none;position:relative;border-radius:50%;background:#15162a;overflow:hidden;box-shadow:0 0 18px rgba(120,110,255,.35)}
.asi-orb i{position:absolute;inset:4px;border-radius:50%;mix-blend-mode:screen;opacity:.9;animation:asiGira 6s linear infinite}
.asi-orb i:nth-child(1){background:radial-gradient(circle at 30% 30%,#5ea2ff,transparent 62%)}
.asi-orb i:nth-child(2){background:radial-gradient(circle at 72% 40%,#a46bff,transparent 62%);animation-duration:8s;animation-direction:reverse}
.asi-orb i:nth-child(3){background:radial-gradient(circle at 50% 78%,#ff5fb7,transparent 62%);animation-duration:5s}
.asi-orb::after{content:'';position:absolute;inset:18px;border-radius:50%;background:radial-gradient(circle,#fff,rgba(255,255,255,0) 70%);opacity:.85}
.asi-orb.escucha i{animation-duration:2.6s}.asi-orb.escucha{box-shadow:0 0 18px rgba(255,95,183,.5)}
.asi-orb.atenta{animation:asiLat .7s infinite;box-shadow:0 0 24px rgba(255,95,183,.9)}.asi-orb.atenta i{animation-duration:1.6s}
.asi-orb.piensa i{animation-duration:1s}.asi-orb.habla{animation:asiHabla .45s ease-in-out infinite alternate}
@keyframes asiGira{to{transform:rotate(360deg)}}@keyframes asiHabla{from{transform:scale(.9)}to{transform:scale(1.07)}}@keyframes asiLat{50%{opacity:.65}}
.asi-chat{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:160px;overflow:auto;padding:2px}
.asi-m{padding:9px 12px;border-radius:14px;font-size:14.5px;line-height:1.45;max-width:92%;white-space:pre-wrap;position:relative}
.asi-m.vos{align-self:flex-end;background:var(--accent);color:#fff;border-bottom-right-radius:4px}.asi-m.vos small{display:block;opacity:.8;font-size:11px}
.asi-m.asistente{align-self:flex-start;background:var(--bg);border:1px solid var(--line);border-bottom-left-radius:4px;padding-right:34px}
.asi-m.error{align-self:center;background:#fdecea;color:#b3261e;font-size:13px}
.asi-rep{position:absolute;right:6px;top:6px;border:0;background:none;cursor:pointer;font-size:14px;opacity:.7}
.asi-shot{position:relative;margin-top:8px;border-radius:10px;overflow:hidden;cursor:zoom-in;border:1px solid var(--line);white-space:normal}
.asi-shot img{width:100%;display:block}
.asi-shot.big{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(96vw,1280px);z-index:9999;cursor:zoom-out;box-shadow:0 0 0 100vmax rgba(0,0,0,.7)}
.asi-mark{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border:3px solid #ff2d55;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.8);animation:asiLat 1s infinite}
.asi-mark b{position:absolute;top:-11px;right:-11px;background:#ff2d55;color:#fff;font-size:11px;border-radius:50%;width:18px;height:18px;display:grid;place-items:center}
.asi-shot em{position:absolute;transform:translate(-50%,20px);background:rgba(0,0,0,.78);color:#fff;font-style:normal;font-size:11px;padding:2px 6px;border-radius:6px;white-space:nowrap;pointer-events:none}
.asi-card{display:flex;flex-direction:column;gap:6px;align-items:flex-start;margin-top:8px;padding:9px 10px;border-radius:10px;background:var(--card);border:1px solid var(--line);white-space:normal;font-size:13.5px}
.asi-rap{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.asi-in{display:flex;gap:8px}.asi-in input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;background:var(--bg);color:var(--ink)}
#asiMic.on{background:#e63946;border-color:#e63946;animation:asiLat 1s infinite}
.asi-pie{display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap;font-size:13.5px}
.asi-mem{margin-top:10px;font-size:13.5px}.asi-mem summary{cursor:pointer;font-weight:600}.asi-mem ul{margin:8px 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.asi-mem li{display:flex;gap:8px;align-items:center;justify-content:space-between;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:5px 8px}.asi-mem li button{border:0;background:none;cursor:pointer;color:var(--muted)}
.asi-flota{display:grid;place-items:center;gap:10px;text-align:center;min-height:220px}
.asi-conf ol{margin:8px 0 10px;padding-left:20px;font-size:13.5px;line-height:1.55}.asi-conf code{font-size:12px;background:var(--bg);padding:1px 5px;border-radius:6px}
body.asi-pipbody{margin:0;padding:12px;overflow:auto;min-height:100vh;box-sizing:border-box}body.asi-pipbody .asi-chat{max-height:none;flex:1}
body.asi-pipbody .asi-panel{display:flex;flex-direction:column;min-height:calc(100vh - 24px)}body.asi-pipbody .asi-rap .chip{font-size:12px;padding:4px 8px}
#asistente>.note{margin-top:12px}
</style>`);
