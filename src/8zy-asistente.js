/* ============================== ASISTENTE DEL TALLER («el Jarvis de la impresión 3D») ==============================
   Compartís la ventana del laminador, le hablás o le escribís, y te contesta en voz alta mirando lo que tenés en pantalla.
   Además maneja el taller por voz (anota pedidos, cambia estados, descuenta filamento, abre pantallas — con confirmación),
   da el parte del día, avisa sola lo importante y vigila la impresión con una cámara.
   IA: Gemini (plan gratis) vía la función «asistente» de Supabase, con tope diario. Micrófono y voz: los de Chrome (gratis).
   Las capturas solo se mandan cuando preguntás (o en cada chequeo de la vigilancia); no queda nada grabado. */

const ASI_URL = SYNC_DEFAULT.url + '/functions/v1/asistente';
const ASI_PROGRAMAS = ['Snapmaker Orca', 'Bambu Studio', 'OrcaSlicer', 'Snapmaker Luban', 'Cura', 'Creality Print', 'PrusaSlicer', 'Fusion 360', 'Blender', 'Tinkercad', 'Otro programa'];
const ASI_RAPIDAS = [
  ['📅 Parte del día', null, 'parte'],
  ['📊 Resumen semanal', null, 'semana'],
  ['📷 Diagnosticar falla', 'Mirá esta foto de una pieza impresa: ¿qué falla tiene, por qué pasó y qué cambio en Snapmaker Orca?', 'foto'],
  ['📷 Cotizar encargo', 'Un cliente quiere esto: ¿cómo lo imprimirías y cuánto filamento y tiempo llevaría? Pasalo al presupuesto y buscá modelos parecidos.', 'foto'],
  ['📷 Textos para vender', 'Armame la publicación para Mercado Libre y el posteo de Instagram de esta pieza.', 'foto'],
  ['Revisá mi laminado', 'Revisá lo que se ve en el laminador y decime qué cambiarías para que salga bien a la primera.'],
  ['Pasar al presupuesto', 'Pasá esta impresión al presupuesto: leé del laminador los gramos, el tiempo y los colores.'],
  ['Gastar menos filamento', '¿Cómo gasto menos filamento en esta impresión? Mirá la purga, el relleno y los soportes.'],
  ['Soportes', '¿Están bien los soportes? ¿Qué cambiarías para que salgan fácil y no marquen la pieza?'],
  ['Multicolor con 4 cabezales', 'Esta impresión es multicolor: ¿cómo la aprovecho mejor con los 4 cabezales de la U1 y una torre de purga chica?'],
  ['Orientación', '¿Está bien orientada la pieza en la cama? ¿La girarías?'],
];
const ASI_PANTALLAS = { inicio: 'Inicio', hoy: 'Hoy', quote: 'Cotizador', orders: 'Pedidos', spools: 'Filamentos', catalog: 'Catálogo', caja: 'Caja', clientes: 'Clientes', agenda: 'Agenda', stats: 'Estadísticas', vender: 'Vender', buscar3d: 'Buscar modelos' };
const ASI_DESPIERTA = /\b(?:al ?mi(?:x|ks|cs|s)|armix|almics|elmix|jarvis|yarvis|charvis|harvis|llarvis)\b[\s,.:;!¡¿?]*/i;
const ASI_SI = /^(s[ií]|dale|confirm\w*|hacelo|ok|okey|perfecto|de una|correcto|adelante|guardalo|procede)(?=[\s,.!]|$)/i, ASI_NO = /^(no|cancel\w*|dej[aá]|nada|olvidalo|par[aá])(?=[\s,.!]|$)/i;
const ASI_PARTE = /parte del d[ií]a|c[oó]mo viene (el|mi) d[ií]a|resumen del d[ií]a|qu[eé] tengo (para )?hoy/i;
const ASI_SEMANA = /resumen (de la )?semana|resumen semanal|c[oó]mo (me )?(fue|vino|va) (la|esta) semana|balance (de la|semanal)/i;
const ASI_MANT = [['cama', 'Limpiar la cama (alcohol isopropílico)', 25], ['boquilla', 'Limpiar las 4 boquillas', 100], ['ejes', 'Lubricar ejes y guías', 200], ['correas', 'Revisar la tensión de las correas', 400]];
const ASI = { stream: null, programa: store.get('asiProg') || 'Snapmaker Orca', chat: [], voz: store.get('asiVoz') ?? true, manos: store.get('asiManos') ?? false,
  pers: store.get('asiPers') || 'almix', escuchando: false, rec: null, ocupado: false, hablando: false, despierta: 0, estado: null, pip: null,
  fotoAdj: '', cam: null, camId: store.get('asiCamId') || '', vigMin: +store.get('asiVigMin') || 10, vigTimer: null, vigUlt: null, vigN: 0, wake: null };

const asiMem = () => store.get('asiMem') || [];
const asiQ = s => (ASI.pip ? ASI.pip.document : document).querySelector(s);
const asiNom = () => ASI.pers === 'jarvis' ? 'Jarvis' : 'Almix';
const asiNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const asiActivos = () => (store.get('orders') || []).filter(o => !['entregado', 'cancelado'].includes(o.estado));
const asiHoy = () => new Date().toLocaleDateString('sv-SE'); // fecha local (today() usa la hora UTC y a la noche ya da mañana)
const asiManiana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('sv-SE'); };
const asiBajos = () => { const a = store.get('spoolAlert') ?? 150; return (store.get('spools') || []).filter(s => (+s.resto || 0) <= a); };
const asiSpoolNom = s => `${s.material || ''} ${s.nombre || s.color || ''}`.replace(/\s+/g, ' ').trim();
const asiPed = o => `${o.cant > 1 ? o.cant + ' ' : ''}${o.producto} de ${o.cliente}`;

function asiContexto() {
  const pr = printer(), hoy = asiHoy(), dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], al = store.get('spoolAlert') ?? 150;
  const act = asiActivos().slice(0, 30), sp = (store.get('spools') || []).slice(0, 25), mem = asiMem().slice(-15);
  const ah = new Date(), mt = asiMantEstado().filter(m => m.falta <= 0);
  return [`Ahora: ${hoy} ${String(ah.getHours()).padStart(2, '0')}:${String(ah.getMinutes()).padStart(2, '0')} (${dias[ah.getDay()]}).`,
    mt.length ? 'Mantenimiento vencido: ' + mt.map(m => m.nom).join(', ') + '.' : '',
    `Impresora: ${pr.name}${pr.colors > 1 ? ` (multicolor: ${pr.colors} colores a la vez)` : ''}. ${pr.note || ''}`,
    ORCA.ult ? `Último laminado con Snapmaker Orca: «${ORCA.ult.nombre}», ${ORCA.ult.gramos} g y ${orcaMinTxt(ORCA.ult.minutos)} (${ORCA.ult.perfil}, ${ORCA.ult.fecha}).` : '',
    mem.length ? 'Datos del taller que te pidieron recordar: ' + mem.map(m => m.t).join(' · ') : '',
    act.length ? 'Pedidos activos:\n' + act.map(o => `- ${o.cliente} · ${o.cant || 1} × ${o.producto} · $${o.precio || 0}${o.sena ? ` (seña $${o.sena})` : ''} · entrega ${o.entrega || 'sin fecha'}${o.entrega && o.entrega < hoy ? ' (ATRASADO)' : ''} · ${o.estado}`).join('\n') : 'Pedidos activos: ninguno.',
    sp.length ? 'Filamentos: ' + sp.map(s => `${asiSpoolNom(s)}${s.marca ? ' ' + s.marca : ''} (${Math.round(+s.resto || 0)} g${(+s.resto || 0) <= al ? ', bajo' : ''})`).join(', ') + '.' : 'Filamentos: no hay carretes cargados.',
  ].filter(Boolean).join('\n');
}

/* ---------- parte del día y avisos (sin IA: no gasta consultas) ---------- */
function asiParte() {
  const h = new Date().getHours(), hoy = asiHoy(), man = asiManiana(), act = asiActivos(), lista = a => a.slice(0, 4).map(asiPed).join(', ') + (a.length > 4 ? ` y ${a.length - 4} más` : '');
  const paraHoy = act.filter(o => o.entrega === hoy), tarde = act.filter(o => o.entrega && o.entrega < hoy), manana = act.filter(o => o.entrega === man), listos = act.filter(o => o.estado === 'listo'), bajos = asiBajos();
  const p = [(h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches') + (ASI.pers === 'jarvis' ? '. Este es el parte del taller.' : '. Te cuento cómo viene el día.')];
  p.push(act.length ? `Tenés ${act.length} pedido${act.length > 1 ? 's' : ''} activo${act.length > 1 ? 's' : ''}.` : 'No tenés pedidos activos.');
  if (tarde.length) p.push(`Atrasado${tarde.length > 1 ? 's' : ''}: ${lista(tarde)}.`);
  if (paraHoy.length) p.push(`Para entregar hoy: ${lista(paraHoy)}.`);
  if (manana.length) p.push(`Mañana: ${lista(manana)}.`);
  if (listos.length) p.push(`Listo${listos.length > 1 ? 's' : ''} para entregar: ${lista(listos)}.`);
  if (bajos.length) p.push(`Filamento por acabarse: ${bajos.slice(0, 4).map(s => `${asiSpoolNom(s)} (${Math.round(+s.resto || 0)} g)`).join(', ')}.`);
  const mt = asiMantEstado().filter(m => m.falta <= 0); if (mt.length) p.push(`Mantenimiento pendiente: ${mt.map(m => m.nom.toLowerCase()).join(', ')}.`);
  if (new Date().getDay() === 1) p.push(asiSemana());
  if (!tarde.length && !paraHoy.length && !bajos.length && !mt.length) p.push(ASI.pers === 'jarvis' ? 'Todo en orden.' : 'Todo tranqui.');
  return p.join(' ');
}
function asiAvisoCorto() {
  const hoy = asiHoy(), act = asiActivos(), n = act.filter(o => o.entrega === hoy).length, t = act.filter(o => o.entrega && o.entrega < hoy).length, b = asiBajos().length, p = [];
  if (t) p.push(`${t} pedido${t > 1 ? 's' : ''} atrasado${t > 1 ? 's' : ''}`); if (n) p.push(`${n} entrega${n > 1 ? 's' : ''} hoy`); if (b) p.push(`${b} filamento${b > 1 ? 's' : ''} por acabarse`);
  return p.length ? p.join(', ') : '';
}
function asiDarParte(hablar) { const t = asiParte(); ASI.chat.push({ rol: 'asistente', texto: t, parte: true }); asiPintarPanel(); if (hablar) asiHablar(t); }

/* ---------- resumen semanal (sin IA) ---------- */
function asiSemana() {
  const d = n => ymdLocal(new Date(Date.now() - n * 864e5)), o = store.get('orders') || [], ent = (a, b) => o.filter(x => x.estado === 'entregado' && orderDate(x) > d(b) && orderDate(x) <= d(a));
  const est = ent(0, 7), ant = ent(7, 14), suma = l => l.reduce((a, x) => a + (+x.precio || 0), 0), gan = l => l.filter(x => +x.costo > 0).reduce((a, x) => a + (+x.precio || 0) - (+x.costo || 0), 0);
  const v = suma(est), va = suma(ant), top = {}; est.forEach(x => top[x.producto] = (top[x.producto] || 0) + (+x.cant || 1));
  const t = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 3), parados = asiActivos().filter(x => x.estado === 'pendiente' && (x.creado || '9') < d(7));
  const p = [est.length ? `En los últimos 7 días entregaste ${est.length} pedido${est.length > 1 ? 's' : ''} por ${money(v)}` + (va ? `, ${v >= va ? 'un ' + Math.round((v - va) / va * 100) + ' % más' : 'un ' + Math.round((va - v) / va * 100) + ' % menos'} que la semana anterior` : '') + '.' : 'En los últimos 7 días no entregaste pedidos.'];
  if (gan(est) > 0) p.push(`Ganancia de los que tienen costo cargado: ${money(gan(est))}.`);
  if (t.length) p.push(`Lo que más salió: ${t.map(([k, n]) => `${k} (${n})`).join(', ')}.`);
  if (parados.length) p.push(`Hay ${parados.length} pedido${parados.length > 1 ? 's' : ''} pendiente${parados.length > 1 ? 's' : ''} hace más de una semana: ${parados.slice(0, 3).map(asiPed).join(', ')}.`);
  return p.join(' ');
}
function asiDarSemana(hablar) { const t = asiSemana(); ASI.chat.push({ rol: 'asistente', texto: t, parte: true }); asiPintarPanel(); if (hablar) asiHablar(t); }

/* ---------- mantenimiento por horas de impresión ---------- */
function asiHorasImpresas() { return (store.get('orders') || []).filter(o => ['listo', 'entregado'].includes(o.estado)).reduce((a, o) => a + (+o.horas || 0), 0) + (+store.get('asiHorasExtra') || 0); }
function asiMantEstado() {
  const h = asiHorasImpresas(), m = store.get('asiMant') || {};
  if (ASI_MANT.some(([k]) => m[k] == null)) { ASI_MANT.forEach(([k]) => { if (m[k] == null) m[k] = h; }); store.set('asiMant', m); }
  return ASI_MANT.map(([k, nom, cada]) => { const uso = Math.max(0, h - m[k]); return { k, nom, cada, uso, falta: Math.round((cada - uso) * 10) / 10 }; });
}
function asiMantHecho(k) { const m = store.get('asiMant') || {}, it = ASI_MANT.find(x => x[0] === asiNorm(k)); if (!it) throw new Error(`No conozco el mantenimiento «${k}»`); m[it[0]] = asiHorasImpresas(); store.set('asiMant', m); return `Anotado: ${it[1].toLowerCase()}. Te aviso de nuevo en ${it[2]} horas de impresión.`; }
function asiMantHTML() {
  const e = asiMantEstado();
  return `<b>🔧 Mantenimiento</b><p class="note" style="margin:4px 0 8px">Cuenta las horas de los pedidos listos y entregados (${Math.round(asiHorasImpresas())} h en total). Cuando toque algo, te avisa en el parte del día.</p>
    ${e.map(m => `<div class="asi-mt${m.falta <= 0 ? ' vence' : ''}"><span>${m.nom}<small>${m.falta <= 0 ? 'Ya toca' : `faltan ${Math.ceil(m.falta)} h`} · cada ${m.cada} h</small></span><i style="--p:${Math.min(100, m.uso / m.cada * 100)}%"></i><button type="button" class="btn ghost sm" data-asimt="${m.k}">Hecho ✔</button></div>`).join('')}
    <div class="asi-bar" style="margin-top:8px"><button type="button" class="btn ghost sm" data-asihx>＋ Sumar horas de impresión</button></div>`;
}

/* ---------- recordatorios con hora ---------- */
const asiRecs = () => store.get('asiRecord') || [];
function asiRecordar(t) {
  const cuando = t.minutos > 0 ? Date.now() + t.minutos * 60000 : t.cuando ? new Date(t.cuando).getTime() : NaN;
  if (!isFinite(cuando)) throw new Error('No entendí para cuándo es el recordatorio');
  if (cuando < Date.now() - 60000) throw new Error('Esa hora ya pasó');
  const l = asiRecs(); l.push({ id: uid(), texto: t.texto || 'Recordatorio', cuando }); store.set('asiRecord', l.slice(-40));
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => { });
  return `Te aviso ${asiCuando(cuando)}: ${t.texto}.`;
}
function asiCuando(ms) {
  const d = new Date(ms), hoy = asiHoy(), dia = ymdLocal(d), hh = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  return dia === hoy ? `hoy a las ${hh}` : dia === asiManiana() ? `mañana a las ${hh}` : `el ${d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric' })} a las ${hh}`;
}
function asiRevisarRecs() {
  const l = asiRecs(), ya = l.filter(r => r.cuando <= Date.now()); if (!ya.length) return;
  store.set('asiRecord', l.filter(r => r.cuando > Date.now()));
  ya.forEach(r => {
    const t = `Recordatorio: ${r.texto}`; asiBip(3, 660); toast('⏰ ' + t); const tt = $('#toast'); clearTimeout(tt._h); tt._h = setTimeout(() => tt.className = '', 15000);
    try { if (Notification.permission === 'granted') new Notification(`⏰ ${asiNom()}`, { body: r.texto }); } catch { }
    ASI.chat.push({ rol: 'asistente', texto: '⏰ ' + t, alerta: true }); asiHablar(t, true);
  });
  asiPintarPanel();
}

/* ---------- fotos adjuntas (diagnóstico, encargos, textos para vender) ---------- */
function asiElegirFoto(luego) {
  const inp = (ASI.pip ? ASI.pip.document : document).createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try { ASI.fotoAdj = await resizeImage(await loadImageFile(f), 1280, 'image/jpeg'); } catch { return toast('No pude abrir esa imagen', true); }
    asiPintarPanel(); if (luego) asiPreguntar(luego);
  };
  inp.click();
}
async function asiCopiar(t) { try { await navigator.clipboard.writeText(t); toast('Copiado ✔'); } catch { toast('No se pudo copiar', true); } }

/* ---------- capturas (pantalla compartida y cámara) ---------- */
async function asiFoto(stream, vidSel, max = 1280) {
  if (!stream) return '';
  let src = null, w = 0, h = 0;
  try { if (window.ImageCapture) { src = await new ImageCapture(stream.getVideoTracks()[0]).grabFrame(); w = src.width; h = src.height; } } catch { src = null; }
  if (!src) { const v = $(vidSel); if (!v || !v.videoWidth) return ''; src = v; w = v.videoWidth; h = v.videoHeight; }
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}
const asiCaptura = () => asiFoto(ASI.stream, '#asiVid');
async function asiCompartir() {
  if (ASI.stream) { ASI.stream.getTracks().forEach(t => t.stop()); ASI.stream = null; return renderAsistente(); }
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('Este navegador no deja compartir la pantalla: usá Chrome o Edge en la compu', true);
  try {
    ASI.stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 2 }, audio: false });
    ASI.stream.getVideoTracks()[0].addEventListener('ended', () => { ASI.stream = null; if (location.hash === '#/asistente') renderAsistente(); });
    renderAsistente();
  } catch { toast('No se compartió la pantalla'); }
}

/* ---------- voz ---------- */
function asiVoz() {
  const vs = speechSynthesis.getVoices(), es = vs.filter(v => /^es/i.test(v.lang)), loc = v => /es[-_](AR|419|US|MX)/i.test(v.lang) ? 1 : 0;
  const fem = /female|mujer|paulina|sabina|helena|monica|laura|elvira|dalia|google/i, mas = /male|hombre|jorge|diego|pablo|enrique|ra[uú]l|alvaro|tom[aá]s|jorge|carlos|juan/i;
  const quiero = ASI.pers === 'jarvis' ? v => mas.test(v.name) && !/female/i.test(v.name) : v => fem.test(v.name);
  return es.filter(quiero).sort((a, b) => loc(b) - loc(a))[0] || es.sort((a, b) => loc(b) - loc(a))[0] || null;
}
function asiHablar(t, forzar) {
  if ((!ASI.voz && !forzar) || !('speechSynthesis' in window) || !t) return false;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t);
  u.voice = asiVoz(); u.lang = u.voice?.lang || 'es-AR'; u.rate = ASI.pers === 'jarvis' ? 0.98 : 1.05; u.pitch = ASI.pers === 'jarvis' ? 0.85 : 1;
  const fin = () => { if (!ASI.hablando) return; ASI.hablando = false; asiOrb(); asiReanudar(); };
  u.onend = fin; u.onerror = fin; ASI.hablando = true; asiRecStop(); asiOrb(); speechSynthesis.speak(u);
  setTimeout(() => { if (!speechSynthesis.speaking) fin(); }, t.length * 95 + 4000); // por si Chrome no avisa que terminó
  return true;
}
function asiCallar() { if ('speechSynthesis' in window) speechSynthesis.cancel(); ASI.hablando = false; }
function asiBip(n = 1, f = 880) {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(A.destination); o.start(A.currentTime + i * 0.25); o.stop(A.currentTime + i * 0.25 + 0.14); }
    setTimeout(() => A.close(), n * 300 + 200);
  } catch { }
}

/* ---------- micrófono: botón (una pregunta) o manos libres («Almix…» / «Jarvis…») ---------- */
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
  if (m) { const resto = t.slice(m.index + m[0].length).trim(); if (resto.length > 1) return asiPreguntar(resto); ASI.despierta = Date.now() + 9000; asiBip(); asiOrb(); setTimeout(asiOrb, 9100); return; }
  if (ASI.despierta > Date.now() && t.length > 1) { ASI.despierta = 0; return asiPreguntar(t); }
  if (asiPendientes().length && (ASI_SI.test(t) || ASI_NO.test(t))) asiPreguntar(t); // «sí» / «no» a una tarea sin repetir el nombre
}
function asiBotonHablar() {
  if (ASI.hablando) { asiCallar(); asiOrb(); }
  if (ASI.rec && ASI.rec._modo === 'una') { ASI.rec.stop(); return; } // termina y manda lo que escuchó
  asiCallar(); asiRecStart('una');
}

/* ---------- tareas en el taller (con confirmación) ---------- */
function asiPendientes() { const r = []; ASI.chat.forEach((m, i) => (m.tareas || []).forEach((t, j) => { if (t.st === 'pend') r.push([i, j]); })); return r; }
function asiTareaTxt(t) {
  if (t.tipo === 'pedido_nuevo') return `📋 Nuevo pedido: ${t.cant || 1} × ${t.producto} para ${t.cliente}${t.precio ? ` · ${money(t.precio)}` : ''}${t.entrega ? ` · entrega ${t.entrega.split('-').reverse().join('/')}` : ''}${t.notas ? ` · ${t.notas}` : ''}`;
  if (t.tipo === 'pedido_estado') return `🔄 Pedido de «${t.pedido}» → ${(ESTADOS.find(e => e[0] === asiNorm(t.estado)) || [0, t.estado])[1]}`;
  if (t.tipo === 'recordatorio') return `⏰ Recordatorio: ${t.texto}`;
  if (t.tipo === 'mantenimiento') return `🔧 Mantenimiento hecho: ${t.item}`;
  if (t.tipo === 'buscar_modelo') return `🔎 Buscar modelos: ${t.consulta}`;
  if (t.tipo === 'descontar_filamento') return `🧵 Descontar ${Math.round(t.gramos)} g de «${t.filamento}»`;
  return `↗ Abrir ${ASI_PANTALLAS[t.pantalla] || t.pantalla}`;
}
function asiBuscarSpool(q) {
  const pal = asiNorm(q).split(' ').filter(w => w.length > 1), list = store.get('spools') || [];
  const sc = list.map(s => [s, pal.filter(w => asiNorm(`${s.material} ${s.nombre} ${s.color} ${s.marca}`).includes(w)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  if (!sc.length) throw new Error(`No encontré un carrete de «${q}»`);
  if (sc[1] && sc[1][1] === sc[0][1]) throw new Error(`Hay varios carretes que coinciden con «${q}»: ${sc.filter(x => x[1] === sc[0][1]).slice(0, 4).map(x => asiSpoolNom(x[0])).join(', ')}. Decime cuál.`);
  return [list, sc[0][0]];
}
function asiHacer(t) {
  if (t.tipo === 'pedido_nuevo') {
    const list = store.get('orders') || [];
    list.push({ cliente: t.cliente, contacto: '', entrega: t.entrega || '', direccion: '', localidad: '', producto: t.producto, cant: t.cant || 1, precio: t.precio || 0, sena: 0, costo: 0, horas: 0, estado: 'pendiente', notas: t.notas || '', id: uid(), creado: today() });
    saveList('orders', list); return `Pedido guardado: ${t.cant || 1} × ${t.producto} para ${t.cliente}.`;
  }
  if (t.tipo === 'pedido_estado') {
    const est = ESTADOS.find(e => e[0] === asiNorm(t.estado)); if (!est) throw new Error(`No entendí el estado «${t.estado}»`);
    const list = store.get('orders') || [], q = asiNorm(t.pedido), pal = q.split(' ').filter(w => w.length > 2);
    const coincide = o => { const s = asiNorm(o.cliente + ' ' + o.producto); return s.includes(q) || (pal.length && pal.every(w => s.includes(w))); };
    let c = list.filter(o => !['entregado', 'cancelado'].includes(o.estado) && coincide(o)); if (!c.length) c = list.filter(coincide);
    if (!c.length) throw new Error(`No encontré un pedido de «${t.pedido}»`);
    if (c.length > 1) throw new Error(`Hay ${c.length} pedidos que coinciden con «${t.pedido}»: ${c.slice(0, 4).map(asiPed).join(', ')}. Decime cuál.`);
    c[0].estado = est[0]; if (est[0] === 'entregado') c[0].entregado = today(); saveList('orders', list);
    if (location.hash === '#/orders') renderOrders(); return `Listo: el pedido de ${c[0].cliente} quedó en «${est[1]}».`;
  }
  if (t.tipo === 'descontar_filamento') {
    const [list, s] = asiBuscarSpool(t.filamento), g = Math.max(0, Math.round(t.gramos)); if (!g) throw new Error('Faltan los gramos');
    s.resto = Math.max(0, (+s.resto || 0) - g); saveList('spools', list); if (location.hash === '#/spools') renderSpools();
    const al = store.get('spoolAlert') ?? 150;
    return `Descontados ${g} g de ${asiSpoolNom(s)}: quedan ${Math.round(s.resto)} g.` + (s.resto <= al ? ` Ojo: ya está por acabarse, conviene recomprar.` : '');
  }
  if (t.tipo === 'recordatorio') return asiRecordar(t);
  if (t.tipo === 'mantenimiento') return asiMantHecho(t.item);
  if (t.tipo === 'buscar_modelo') {
    if (!t.consulta) throw new Error('Falta qué buscar');
    location.hash = '#/buscar3d'; setTimeout(() => { try { b3dBuscar(t.consulta); } catch { } }, 400); return `Busqué modelos de «${t.consulta}».`;
  }
  if (t.tipo === 'abrir') {
    if (!ASI_PANTALLAS[t.pantalla]) throw new Error(`No conozco la pantalla «${t.pantalla}»`);
    location.hash = '#/' + t.pantalla; return `Abrí ${ASI_PANTALLAS[t.pantalla]}.`;
  }
  throw new Error('Tarea desconocida');
}
function asiResolver(i, j, si) {
  const t = ASI.chat[i]?.tareas?.[j]; if (!t || t.st !== 'pend') return '';
  if (!si) { t.st = 'no'; return 'Cancelado.'; }
  try { t.res = asiHacer(t); t.st = 'hecha'; return t.res; } catch (e) { t.st = 'error'; t.res = e.message; return e.message; }
}

/* ---------- preguntar ---------- */
async function asiPreguntar(texto) {
  texto = String(texto || '').trim(); if (!texto || ASI.ocupado) return;
  asiRecStop(); asiCallar(); ASI.despierta = 0;
  const inp = asiQ('#asiTxt'); if (inp) inp.value = '';
  const pend = asiPendientes(), corto = texto.replace(/[.!¡¿?]/g, '').trim();
  if (pend.length && corto.split(' ').length <= 4 && (ASI_SI.test(corto) || ASI_NO.test(corto))) { // confirmar o cancelar sin gastar consultas
    const si = ASI_SI.test(corto); ASI.chat.push({ rol: 'vos', texto });
    const r = pend.map(([i, j]) => asiResolver(i, j, si)).join(' ');
    ASI.chat.push({ rol: 'asistente', texto: r }); asiRefrescar(); if (!asiHablar(r)) asiReanudar(); return;
  }
  if (ASI_SEMANA.test(texto) && !ASI.fotoAdj) { ASI.chat.push({ rol: 'vos', texto }); asiDarSemana(true); if (!ASI.voz) asiReanudar(); return; }
  if (ASI_PARTE.test(texto)) { ASI.chat.push({ rol: 'vos', texto }); asiDarParte(true); if (!ASI.voz) asiReanudar(); return; }
  ASI.ocupado = true; const foto = ASI.fotoAdj, img = foto || await asiCaptura(); ASI.fotoAdj = '';
  ASI.chat.push({ rol: 'vos', texto, conImg: !!img && !foto, foto: foto || undefined });
  asiPintarChat(); asiOrb();
  let d; try {
    const r = await fetch(ASI_URL + '?modo=preguntar', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' },
      body: JSON.stringify({ texto, imagen: img, foto: !!foto, programa: ASI.stream && !foto ? ASI.programa : '', personaje: ASI.pers, contexto: asiContexto(), historial: ASI.chat.slice(0, -1).filter(x => x.rol !== 'error').slice(-8).map(x => ({ rol: x.rol === 'vos' ? 'usuario' : 'asistente', texto: x.texto })) }) });
    d = await r.json().catch(() => ({ ok: false, error: 'Respuesta inválida (' + r.status + ')' }));
  } catch { d = { ok: false, error: 'Sin conexión con el servidor' }; }
  ASI.ocupado = false;
  let decir = '';
  if (d.ok) {
    const m = { rol: 'asistente', texto: d.texto }; decir = d.texto;
    if (img && d.marcas?.length) { m.img = img; m.marcas = d.marcas; }
    if (d.accion === 'recordar' && d.recordar) {
      const mem = asiMem(); if (!mem.some(x => x.t.toLowerCase() === d.recordar.toLowerCase())) { mem.push({ t: d.recordar, f: today() }); store.set('asiMem', mem.slice(-30)); }
      m.recordado = d.recordar;
    }
    if (d.publicacion?.titulo) m.pub = { titulo: d.publicacion.titulo, descripcion: d.publicacion.descripcion.replace(/\\n/g, '\n'), instagram: d.publicacion.instagram.replace(/\\n/g, '\n') };
    if (d.accion === 'presupuesto') m.lectura = d.lectura || { gramos: 0, minutos: 0 };
    if (d.tareas?.length) {
      m.tareas = d.tareas.map(t => ({ ...t, st: 'pend' }));
      m.tareas.forEach((t, j) => { if (['abrir', 'recordatorio', 'buscar_modelo', 'mantenimiento'].includes(t.tipo)) { try { t.res = asiHacer(t); t.st = 'hecha'; } catch (e) { t.st = 'error'; t.res = e.message; } } });
    }
    ASI.chat.push(m); if (ASI.estado) ASI.estado.usadas = d.usadas;
  } else { if (d.configurado === false && ASI.estado) ASI.estado.configurado = false; ASI.chat.push({ rol: 'error', texto: d.error || 'No respondió' }); }
  asiRefrescar();
  if (!(decir && asiHablar(decir))) asiReanudar();
}
function asiRefrescar() {
  ASI.chat = ASI.chat.slice(-30); ASI.chat.slice(0, -6).forEach(x => { delete x.img; delete x.marcas; delete x.foto; }); // las capturas viejas no se guardan
  if (location.hash === '#/asistente' && !ASI.pip) renderAsistente(); else asiPintarPanel();
}
function asiCotizar(L) {
  const q = Object.assign(quoteDefaults(), store.get('quote') || {});
  q.grams = Math.max(1, Math.round(L.gramos)); q.hours = Math.floor((L.minutos || 0) / 60); q.mins = (L.minutos || 0) % 60;
  if (L.nombre) q.name = L.nombre.replace(/\.(3mf|stl|gcode|obj|step)$/i, '');
  store.set('quote', q); location.hash = '#/quote'; window.focus();
  toast(`Pasé ${q.grams} g y ${q.hours} h ${q.mins} min al Cotizador`);
}

/* ---------- Snapmaker Orca en esta PC (ayudante local, gratis, sin internet) ---------- */
const ORCA_URL = 'http://127.0.0.1:8739';
const ORCA = { ok: null, t: 0, ocupado: false, ult: store.get('orcaUlt') || null, err: '', perm: '' };
const ORCA_OPC = { targetAddressSpace: 'loopback' }; // Chrome: pedido a esta misma PC
const orcaCfg = () => Object.assign({ material: 'PLA', capa: '0.20', relleno: '', soportes: '' }, store.get('orcaCfg') || {});
const orcaMinTxt = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
const orcaHist = () => store.get('orcaHist') || [];
async function orcaListo(forzar) {
  if (!forzar && ORCA.ok !== null && Date.now() - ORCA.t < 60000) return ORCA.ok;
  try { const d = await (await fetch(ORCA_URL + '/estado', { ...ORCA_OPC, signal: AbortSignal.timeout(1500) })).json(); ORCA.ok = !!(d.ok && d.orca && d.perfiles); } catch { ORCA.ok = false; }
  if (!ORCA.ok) { ORCA.perm = ''; for (const n of ['local-network-access', 'loopback-network']) { try { ORCA.perm = (await navigator.permissions.query({ name: n })).state; break; } catch { } } }
  ORCA.t = Date.now(); return ORCA.ok;
}
async function orcaLaminar(f, o = {}) {
  const c = Object.assign(orcaCfg(), o), p = new URLSearchParams({ nombre: f.name, material: c.material, capa: c.capa });
  if (c.relleno !== '') p.set('relleno', c.relleno); if (c.soportes !== '') p.set('soportes', c.soportes);
  const r = await fetch(`${ORCA_URL}/laminar?${p}`, { ...ORCA_OPC, method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } });
  const d = await r.json(); if (!d.ok) throw new Error(d.error || 'Orca no pudo laminar');
  d.gramos = Math.max(1, Math.round(d.gramos)); d.nombre = f.name.replace(/\.(stl|3mf|obj|step|stp)$/i, ''); d.fecha = asiHoy();
  d.cambios = d.sin_colores && d.colores > 1 ? (d.colores - 1) * 20 : 0; // Orca no pudo con los colores: estimamos los cambios como el Cotizador
  delete d.por_color; delete d.detalle;
  ORCA.ult = d; store.set('orcaUlt', d); store.set('orcaHist', [d, ...orcaHist().filter(x => x.id !== d.id)].slice(0, 8)); return d;
}
function orcaPrecio(u) { // precio sugerido con Mis costos, igual que el Cotizador
  try { const q = cotCfg(), r = cotCalcLinea(cotLinea({ gramos: u.gramos, horas: Math.floor(u.minutos / 60), mins: u.minutos % 60, cambios: u.cambios || 0, medido: true }), q), red = +q.roundTo || 0; return red > 0 ? Math.ceil(r.calculado / red) * red : Math.round(r.calculado); } catch { return 0; }
}
async function orcaAbrir(id) {
  try { const d = await (await fetch(`${ORCA_URL}/abrir?id=${encodeURIComponent(id)}`, { ...ORCA_OPC, method: 'POST' })).json(); toast(d.ok ? 'Abriendo en Snapmaker Orca…' : d.error, !d.ok); }
  catch { toast('No encontré el ayudante de Orca en esta PC', true); }
}
async function orcaGcode(u) {
  try {
    const r = await fetch(`${ORCA_URL}/gcode?id=${encodeURIComponent(u.id)}`, ORCA_OPC); if (!r.ok) throw new Error((await r.json()).error);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = u.nombre + '.gcode'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('G-code descargado: pasalo a la U1 por USB o con la app de Snapmaker');
  } catch (e) { toast(e.message && e.message !== 'Failed to fetch' ? e.message : 'No encontré el ayudante de Orca en esta PC', true); }
}
function orcaHTML() {
  const c = orcaCfg(), u = ORCA.ult, h = orcaHist().filter(x => !u || x.id !== u.id), pv = u ? orcaPrecio(u) : 0;
  const sel = (k, ops) => `<select data-orcak="${k}">${ops.map(([v, t]) => `<option value="${v}"${String(c[k]) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const est = ORCA.ok === null ? '<small class="orca-st">Buscando…</small>' : ORCA.ok ? '<small class="orca-st on">● Conectado</small>' : '<small class="orca-st">○ Apagado</small>';
  return `<div class="asi-bar" style="justify-content:space-between"><b>🧩 Snapmaker Orca</b>${est}</div>
    ${ORCA.ok === false && ORCA.perm === 'denied' ? `<p class="note" style="margin:6px 0">Si el ayudante ya está abierto, Chrome está bloqueando el acceso a esta PC: tocá el ícono a la izquierda de la dirección → <b>Configuración del sitio</b> → <b>Acceso a la red local</b> (o «Dispositivos de la red local») → <b>Permitir</b>, y recargá.</p>` : ''}
    ${ORCA.ok === false ? `<p class="note" style="margin:6px 0">Para laminar con Orca, en esta PC abrí <b>«Iniciar ayudante Orca (sin ventana)»</b> (está en la carpeta del taller, <code>_privado\\orca</code>) y tocá «Buscar de nuevo». Con <b>«Arrancar con Windows»</b> queda prendido siempre. Solo funciona en la PC donde está Orca.</p>
      <button type="button" class="btn ghost sm" data-orcare>Buscar de nuevo</button>` : ORCA.ok ? `<p class="note" style="margin:6px 0 8px">Mandale un STL o 3MF: lo lamina con los perfiles de la U1 sin abrir la ventana y te dice los gramos, el tiempo y el precio sugerido.</p>
      <div class="asi-bar orca-opc">${sel('material', ['PLA', 'PLA High Speed', 'PETG', 'PETG HF', 'ABS', 'ASA', 'TPU', 'PCTG'].map(m => [m, m]))}
        ${sel('capa', ['0.08', '0.12', '0.16', '0.20', '0.24', '0.28'].map(m => [m, `capa ${m} mm`]))}
        ${sel('relleno', [['', 'relleno del perfil'], ...['10', '15', '20', '30', '50', '100'].map(m => [m, `relleno ${m}%`])])}
        ${sel('soportes', [['', 'soportes del perfil'], ['1', 'con soportes'], ['0', 'sin soportes']])}</div>
      <div class="asi-bar"><label class="btn acc sm" style="cursor:pointer">${ORCA.ocupado ? '⏳ Laminando…' : '📐 Laminar archivo'}<input type="file" accept=".stl,.3mf,.obj,.step,.stp" data-orcaf hidden${ORCA.ocupado ? ' disabled' : ''}></label></div>` : ''}
    ${ORCA.err ? `<p class="note" style="color:#e63946;margin:6px 0 0">${esc(ORCA.err)}</p>` : ''}
    ${u ? `<div class="orca-res"><span><b>${esc(u.nombre)}</b><small>${esc(u.perfil || '')} · ${esc(u.fecha || '')}${u.colores > 1 ? ` · ${u.colores} colores` : ''}</small></span><span class="orca-num">${u.gramos} g · ${orcaMinTxt(u.minutos)}${pv ? `<small>precio sugerido ${money(pv)}</small>` : ''}</span>
      ${u.aviso ? `<p class="note" style="margin:0;width:100%">⚠ ${esc(u.aviso)}${u.cambios ? ` Para el precio sumé ${u.cambios} cambios de color estimados.` : ''}</p>` : ''}
      <div class="asi-bar"><button type="button" class="btn ghost sm" data-orcacot>💲 Al Cotizador</button>${ORCA.ok ? `<button type="button" class="btn ghost sm" data-orcagc>⬇ G-code</button><button type="button" class="btn ghost sm" data-orcaab="${esc(u.id)}">↗ Abrir en Orca</button>` : ''}</div></div>` : ''}
    ${h.length ? `<details class="orca-hist"><summary>Laminados anteriores (${h.length})</summary>${h.map(x => `<button type="button" data-orcah="${esc(x.id)}"><span>${esc(x.nombre)}</span><small>${x.gramos} g · ${orcaMinTxt(x.minutos)} · ${esc(x.fecha || '')}</small></button>`).join('')}</details>` : ''}`;
}
function orcaPintar() { const b = $('#asistente .asi-orca'); if (b) b.innerHTML = orcaHTML(); }
async function orcaClick(ev) {
  if (ev.target.closest('[data-orcare]')) { ORCA.ok = null; orcaPintar(); await orcaListo(true); return orcaPintar(); }
  if (ev.target.closest('[data-orcacot]') && ORCA.ult) return orcaAlCotizador(ORCA.ult);
  if (ev.target.closest('[data-orcagc]') && ORCA.ult) return orcaGcode(ORCA.ult);
  const a = ev.target.closest('[data-orcaab]'); if (a) return orcaAbrir(a.dataset.orcaab);
  const hb = ev.target.closest('[data-orcah]'); if (hb) { const x = orcaHist().find(y => y.id === hb.dataset.orcah); if (x) { ORCA.ult = x; store.set('orcaUlt', x); orcaPintar(); } }
}
function orcaAlCotizador(u) { // suma una línea al presupuesto en curso, con los números del laminado
  COT.lineas.push(cotLinea({ tipo: 'archivo', medido: true, nombre: u.nombre, gramos: u.gramos, horas: Math.floor(u.minutos / 60), mins: u.minutos % 60, cambios: u.cambios || 0, notas: `Laminado con Orca · ${u.perfil}` }));
  cotGuardarBorrador(); cotTab = 'nuevo'; location.hash = '#/quote'; window.focus(); toast(`Sumé «${u.nombre}» al presupuesto`);
}
async function orcaCambio(ev) {
  const t = ev.target;
  if (t.dataset.orcak) { store.set('orcaCfg', Object.assign(orcaCfg(), { [t.dataset.orcak]: t.value })); return; }
  if (t.dataset.orcaf !== undefined && t.files[0]) {
    const f = t.files[0]; ORCA.ocupado = true; ORCA.err = ''; orcaPintar();
    try {
      const d = await orcaLaminar(f), pv = orcaPrecio(d), txt = `Laminé «${d.nombre}» con Orca: ${d.gramos} gramos y ${orcaMinTxt(d.minutos)} de impresión${pv ? `; con tus costos, cobralo unos ${money(pv)}` : ''}.${d.aviso ? ' Ojo: ' + d.aviso : ''}`;
      ASI.chat.push({ rol: 'asistente', texto: txt, lectura: { nombre: d.nombre, gramos: d.gramos, minutos: d.minutos } }); ORCA.ocupado = false; asiRefrescar(); asiHablar(txt);
    } catch (e) { ORCA.ocupado = false; ORCA.err = e.message === 'Failed to fetch' ? 'Se cortó la conexión con el ayudante de Orca.' : e.message; orcaPintar(); }
  }
}

/* ---------- vigilar la impresión con una cámara ---------- */
async function asiCamaras() { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch { return []; } }
async function asiVigilar() {
  if (ASI.cam) return asiVigParar('Vigilancia apagada.');
  if (!navigator.mediaDevices?.getUserMedia) return toast('Este navegador no deja usar la cámara', true);
  try { ASI.cam = await navigator.mediaDevices.getUserMedia({ video: ASI.camId ? { deviceId: { exact: ASI.camId } } : { facingMode: 'environment' }, audio: false }); }
  catch { try { ASI.cam = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); } catch { return toast('No pude abrir la cámara: revisá el permiso', true); } }
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => { });
  try { ASI.wake = await navigator.wakeLock?.request('screen'); } catch { }
  ASI.vigN = 0; ASI.vigUlt = null; renderAsistente();
  setTimeout(asiVigChequear, 2500); ASI.vigTimer = setInterval(asiVigChequear, ASI.vigMin * 60000);
  toast(`Vigilando la impresión: miro cada ${ASI.vigMin} minutos`);
}
function asiVigParar(msg) {
  clearInterval(ASI.vigTimer); ASI.vigTimer = null; ASI.cam?.getTracks().forEach(t => t.stop()); ASI.cam = null;
  try { ASI.wake?.release(); } catch { } ASI.wake = null; if (msg) toast(msg); if (location.hash === '#/asistente') renderAsistente(); else asiPintarPanel();
}
async function asiVigChequear() {
  if (!ASI.cam) return; const img = await asiFoto(ASI.cam, '#asiCamVid', 960); if (!img) return;
  let d; try {
    d = await (await fetch(ASI_URL + '?modo=preguntar', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' }, body: JSON.stringify({ texto: 'vigilar', imagen: img, vigilar: true, personaje: ASI.pers }) })).json();
  } catch { d = { ok: false, error: 'Sin conexión' }; }
  if (!ASI.cam) return;
  if (!d.ok) { ASI.vigUlt = { hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }), texto: d.error || 'No respondió', error: true }; if (d.tope) asiVigParar('Se llegó al tope de consultas de hoy: paré la vigilancia.'); asiPintarVig(); return; }
  ASI.vigN++; if (ASI.estado) ASI.estado.usadas = d.usadas;
  ASI.vigUlt = { hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }), texto: d.texto, problema: d.problema };
  if (d.problema) {
    const t = `¡Atención! ${d.texto}`; ASI.chat.push({ rol: 'asistente', texto: t, alerta: true, foto: img }); asiBip(3, 1040); asiHablar(t, true);
    try { if (Notification.permission === 'granted') new Notification(`⚠ ${asiNom()}: revisá la impresora`, { body: d.texto }); } catch { }
    const tt = document.title; let k = 0; const fl = setInterval(() => { document.title = k++ % 2 ? tt : '⚠ ¡Revisá la impresora!'; if (k > 12) { clearInterval(fl); document.title = tt; } }, 800);
    asiRefrescar();
  } else asiPintarVig();
}
function asiVigHTML() {
  const u = ASI.vigUlt, horas = ASI.vigMin ? Math.round(60 / ASI.vigMin) : 0;
  return `<div class="asi-vig"><b>📷 Vigilar la impresión</b>
    <p class="note" style="margin:4px 0 8px">Apuntá una cámara a la impresora (la de la compu, o abrí el taller en el celular y usá la de atrás). Cada tanto mira cómo va y, si ve que se despegó la pieza o salen «fideos», te avisa a los gritos.</p>
    ${ASI.cam ? '<video id="asiCamVid" autoplay muted playsinline></video>' : ''}
    <div class="asi-bar"><select id="asiCamSel" title="Cámara"><option value="">Cámara automática</option></select>
      <select id="asiVigMin" title="Cada cuánto mira">${[5, 10, 15, 30].map(m => `<option value="${m}"${m === ASI.vigMin ? ' selected' : ''}>cada ${m} min</option>`).join('')}</select>
      <button type="button" class="btn ${ASI.cam ? 'ghost' : 'acc'} sm" id="asiVigBtn">${ASI.cam ? '⏹ Dejar de vigilar' : '👁 Empezar a vigilar'}</button></div>
    <p class="note" id="asiVigEst" style="margin:6px 0 0">${ASI.cam ? (u ? `${u.problema ? '⚠' : u.error ? '⚠' : '✔'} ${u.hora}: ${esc(u.texto)} · ` : 'Primer chequeo en unos segundos… · ') + `${ASI.vigN} chequeos` : `Gasta unas ${horas} consultas por hora de impresión.`}</p></div>`;
}
function asiPintarVig() { const e = $('#asiVigEst'); if (e) { const w = document.createElement('div'); w.innerHTML = asiVigHTML(); e.replaceWith(w.querySelector('#asiVigEst')); } asiOrb(); }

/* ---------- panel (va en la página o en la ventana flotante) ---------- */
function asiEstadoTxt() {
  if (ASI.ocupado) return 'Pensando…'; if (ASI.hablando) return 'Hablando… (tocá 🎙 para cortar)';
  if (ASI.rec?._modo === 'una') return 'Te escucho…'; if (ASI.despierta > Date.now()) return '¡Decime!';
  if (ASI.rec?._modo === 'manos') return `Decí «${asiNom()}» y lo que necesitás`; return 'A tu disposición';
}
function asiOrb() {
  const cl = ASI.ocupado ? 'piensa' : ASI.hablando ? 'habla' : ASI.despierta > Date.now() ? 'atenta' : ASI.escuchando ? 'escucha' : 'quieta';
  const o = asiQ('#asiOrb'); if (o) o.className = `asi-orb ${cl}${ASI.pers === 'jarvis' ? ' jarvis' : ''}`;
  const t = asiQ('#asiEst'); if (t) t.textContent = asiEstadoTxt();
  const b = asiQ('#asiMic'); if (b) { const on = ASI.rec?._modo === 'una'; b.classList.toggle('on', on); b.textContent = on ? '⏹ Listo' : '🎙 Hablar'; }
  const s = asiQ('#asiSub'); if (s) s.textContent = [ASI.estado?.configurado ? `${ASI.estado.usadas || 0} de ${ASI.estado.tope} consultas hoy` : '', ASI.stream ? '🖥 viendo la pantalla' : '', ASI.cam ? '📷 vigilando' : ''].filter(Boolean).join(' · ');
}
function asiMsgHTML(x, i) {
  if (x.rol === 'vos') return `<div class="asi-m vos">${x.conImg ? '<small>🖥 con captura</small>' : ''}${x.foto ? `<img class="asi-mini" src="${x.foto}" alt="Foto">` : ''}${esc(x.texto)}</div>`;
  if (x.rol === 'error') return `<div class="asi-m error">${esc(x.texto)}</div>`;
  let ex = '';
  if (x.img) ex += `<div class="asi-shot" data-asishot title="Tocá para agrandar"><img src="${x.img}" alt="Captura con marcas">${x.marcas.map((k, j) => `<span class="asi-mark" style="left:${k.x / 10}%;top:${k.y / 10}%"><b>${j + 1}</b></span>${k.etiqueta ? `<em style="left:${k.x / 10}%;top:${k.y / 10}%">${esc(k.etiqueta)}</em>` : ''}`).join('')}</div>`;
  if (x.foto) ex += `<div class="asi-shot" data-asishot><img src="${x.foto}" alt="Foto de la impresora"></div>`;
  if (x.lectura && x.lectura.gramos > 0) { const L = x.lectura; ex += `<div class="asi-card">📋 <b>${esc(L.nombre || 'Impresión')}</b><span>${L.gramos} g · ${Math.floor(L.minutos / 60)} h ${L.minutos % 60} min${L.colores > 1 ? ` · ${L.colores} colores` : ''}</span><button type="button" class="btn acc sm" data-asicot="${i}">Abrir en el Cotizador</button></div>`; }
  if (x.pub) ex += `<div class="asi-card asi-pub">${[['titulo', 'Título (Mercado Libre)'], ['descripcion', 'Descripción (Mercado Libre)'], ['instagram', 'Posteo de Instagram']].map(([k, l]) => `<div><b>${l}</b><p>${esc(x.pub[k])}</p><button type="button" class="btn ghost sm" data-asicp="${i}:${k}">📋 Copiar</button></div>`).join('')}</div>`;
  if (x.recordado) ex += `<div class="asi-card">🧠 Lo anoté: ${esc(x.recordado)}</div>`;
  (x.tareas || []).forEach((t, j) => {
    ex += `<div class="asi-card asi-t ${t.st}"><span>${esc(asiTareaTxt(t))}</span>${t.st === 'pend' ? `<div class="asi-tb"><button type="button" class="btn acc sm" data-asitok="${i}:${j}">✔ Confirmar</button><button type="button" class="btn ghost sm" data-asitno="${i}:${j}">Cancelar</button></div>`
      : `<small>${t.st === 'hecha' ? '✔ ' + esc(t.res || 'Hecho') : t.st === 'no' ? 'Cancelado' : '⚠ ' + esc(t.res || 'No se pudo')}</small>`}</div>`;
  });
  return `<div class="asi-m asistente${x.alerta ? ' alerta' : ''}${x.parte ? ' parte' : ''}">${esc(x.texto)}<button type="button" class="asi-rep" data-asirep="${i}" title="Escuchar de nuevo">🔊</button>${ex}</div>`;
}
function asiPintarChat() {
  const C = asiQ('#asiChat'); if (!C) return;
  C.innerHTML = ASI.chat.length ? ASI.chat.map(asiMsgHTML).join('') + (ASI.ocupado ? '<div class="asi-m asistente"><span class="b3spin"></span> Pensando…</div>' : '')
    : `<p class="note">Preguntale lo que quieras del laminador${ASI.stream ? '' : ' (compartí la ventana para que la vea)'}, o pedile cosas del taller: «anotá un pedido de 3 llaveros para Juan a 4500 cada uno para el viernes», «¿cuánto PLA blanco me queda?», «pasá el pedido de Ana a listo», «abrime Pedidos».${ASI.manos ? ` Con manos libres, empezá diciendo «${asiNom()}».` : ''}</p>`;
  C.scrollTop = C.scrollHeight;
}
function asiPanelHTML() {
  const mem = asiMem();
  return `<div class="asi-top"><div class="asi-orb" id="asiOrb"><i></i><i></i><i></i></div>
      <div class="asi-est"><b><span class="asi-nom">${asiNom()}</span> · <span id="asiEst"></span></b><small id="asiSub"></small></div>
      ${ASI.pip ? '' : '<button type="button" class="btn ghost sm" data-asipip title="Abrir en una ventanita siempre visible, encima del laminador">⧉ Flotante</button>'}</div>
    <div id="asiChat" class="asi-chat"></div>
    <div class="asi-rap">${ASI_RAPIDAS.map(([n], i) => `<button type="button" class="chip" data-asiq="${i}">${n}</button>`).join('')}</div>
    ${ASI.fotoAdj ? `<div class="asi-adj"><img src="${ASI.fotoAdj}" alt="Foto adjunta"><span>Foto lista: preguntá algo sobre ella</span><button type="button" data-asifx title="Quitar">✕</button></div>` : ''}
    <form id="asiForm" class="asi-in"><button type="button" class="btn acc" id="asiMic">🎙 Hablar</button><button type="button" class="btn ghost" data-asifoto title="Adjuntar o sacar una foto">📷</button><input id="asiTxt" placeholder="Preguntá o pedí algo…" maxlength="600" autocomplete="off"><button class="btn ghost">Enviar</button></form>
    <div class="asi-pie"><label class="chk" title="Escucha todo el tiempo y responde cuando decís su nombre"><input type="checkbox" id="asiManos"${ASI.manos ? ' checked' : ''}> Manos libres («${asiNom()}, …»)</label>
      <label class="chk"><input type="checkbox" id="asiVoz"${ASI.voz ? ' checked' : ''}> Voz</label>
      <select id="asiPers" title="Personaje"><option value="almix"${ASI.pers === 'almix' ? ' selected' : ''}>Almix (cálida)</option><option value="jarvis"${ASI.pers === 'jarvis' ? ' selected' : ''}>Jarvis (mayordomo)</option></select>
      ${ASI.chat.length ? '<button type="button" class="btn ghost sm" data-asinew>Nueva charla</button>' : ''}</div>
    ${asiRecs().length ? `<details class="asi-mem" open><summary>⏰ Recordatorios (${asiRecs().length})</summary><ul>${asiRecs().sort((a, b) => a.cuando - b.cuando).map(r => `<li><span>${esc(r.texto)} <small>· ${asiCuando(r.cuando)}</small></span><button type="button" data-asirx="${r.id}" title="Borrar">✕</button></li>`).join('')}</ul></details>` : ''}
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
    if (t.id === 'asiPers') { ASI.pers = t.value; store.set('asiPers', ASI.pers); asiPintarPanel(); asiHablar(ASI.pers === 'jarvis' ? 'Jarvis en línea. A tus órdenes.' : 'Hola, soy Almix. ¿En qué te ayudo?'); }
  };
  P.onclick = ev => {
    const g = s => ev.target.closest(s);
    if (g('#asiMic')) return asiBotonHablar();
    if (g('[data-asiq]')) { const [, q, k] = ASI_RAPIDAS[+g('[data-asiq]').dataset.asiq]; if (k === 'parte') return asiDarParte(true); if (k === 'semana') return asiDarSemana(true); if (k === 'foto' && !ASI.fotoAdj) return asiElegirFoto(q); return asiPreguntar(q); }
    if (g('[data-asifoto]')) return asiElegirFoto();
    if (g('[data-asifx]')) { ASI.fotoAdj = ''; return asiPintarPanel(); }
    if (g('[data-asirx]')) { store.set('asiRecord', asiRecs().filter(r => r.id !== g('[data-asirx]').dataset.asirx)); return asiPintarPanel(); }
    if (g('[data-asicp]')) { const [i, k] = g('[data-asicp]').dataset.asicp.split(':'); return asiCopiar(ASI.chat[+i]?.pub?.[k] || ''); }
    if (g('[data-asirep]')) { const x = ASI.chat[+g('[data-asirep]').dataset.asirep]; asiHablar(x?.texto || '', true); return; }
    if (g('[data-asitok]') || g('[data-asitno]')) { const b = g('[data-asitok]') || g('[data-asitno]'), [i, j] = (b.dataset.asitok || b.dataset.asitno).split(':').map(Number), r = asiResolver(i, j, !!b.dataset.asitok); asiPintarPanel(); if (r) asiHablar(r); return; }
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
  let w; try { w = await documentPictureInPicture.requestWindow({ width: 400, height: 660 }); } catch { return toast('No se pudo abrir la ventana flotante', true); }
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach(s => w.document.head.appendChild(s.cloneNode(true)));
  for (const a of document.documentElement.attributes) w.document.documentElement.setAttribute(a.name, a.value);
  w.document.body.className = document.body.className + ' asi-pipbody'; w.document.title = asiNom() + ' · El taller de Almix';
  w.document.body.innerHTML = '<div id="asiPanel" class="asi-panel"></div>';
  ASI.pip = w;
  w.addEventListener('pagehide', () => { ASI.pip = null; if (location.hash === '#/asistente') renderAsistente(); });
  if (location.hash === '#/asistente') renderAsistente(); else asiPintarPanel();
}

function renderAsistente() {
  const S = $('#asistente'); if (!S) return; const e = ASI.estado;
  if (store.get('asiParteDia') !== asiHoy()) { store.set('asiParteDia', asiHoy()); ASI.chat.push({ rol: 'asistente', texto: asiParte(), parte: true }); if (navigator.userActivation?.hasBeenActive) setTimeout(() => asiHablar(ASI.chat.filter(x => x.parte).pop()?.texto), 300); }
  S.innerHTML = `<div class="hero"><div><h1>🎙 Asistente del taller</h1><p>Tu «Jarvis» de la impresión 3D: mira el laminador, te aconseja en voz alta, maneja pedidos y filamentos por voz, te da el parte del día y vigila la impresora.</p></div></div>
    ${e && e.configurado === false ? `<div class="box asi-conf"><b>Falta conectar Gemini (una sola vez)</b><ol>
      <li>Entrá a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey ↗</a> con tu cuenta de Google y tocá <b>Create API key</b>.</li>
      <li><b>No actives la facturación</b>: así es gratis y Google no te puede cobrar nunca. El plan gratis tiene un límite de consultas por día, que alcanza para el taller.</li>
      <li>En Supabase → tu proyecto → Edge Functions → <b>Secrets</b>, agregá <code>GEMINI_API_KEY</code> con esa clave. No la pases por el chat.</li>
      <li>Volvé acá y tocá «Probar de nuevo».</li></ol><button type="button" class="btn acc sm" data-asire>Probar de nuevo</button></div>` : ''}
    <div class="asi-grid">
      <div class="asi-izq">
        <div class="box asi-pant">
          <div class="asi-bar"><select id="asiProg" title="¿Qué programa estás usando?">${ASI_PROGRAMAS.map(p => `<option${p === ASI.programa ? ' selected' : ''}>${p}</option>`).join('')}</select>
            <button type="button" class="btn ${ASI.stream ? 'ghost' : 'acc'} sm" id="asiComp">${ASI.stream ? '⏹ Dejar de compartir' : '🖥 Compartir la ventana'}</button></div>
          ${ASI.stream ? '<video id="asiVid" autoplay muted playsinline></video>' : `<div class="asi-vacio">🖥<small>En la ventana de Chrome elegí <b>Ventana</b> → tu laminador. Solo mira cuando le preguntás.</small></div>`}
          <p class="note" style="margin:6px 0 0">Tip: tocá <b>⧉ Flotante</b> para tenerla en una ventanita siempre visible encima del laminador, y activá <b>manos libres</b> para hablarle diciendo su nombre.</p>
        </div>
        <div class="box">${asiVigHTML()}</div>
        <div class="box asi-orca">${orcaHTML()}</div>
        <div class="box asi-mant">${asiMantHTML()}</div>
      </div>
      <div class="box asi-hab">${ASI.pip ? `<div class="asi-flota"><div class="asi-orb quieta${ASI.pers === 'jarvis' ? ' jarvis' : ''}"><i></i><i></i><i></i></div><p>${asiNom()} está en la <b>ventana flotante</b>.</p><button type="button" class="btn ghost sm" data-asivolver>Traerla acá</button></div>` : '<div id="asiPanelMain" class="asi-panel"></div>'}</div>
    </div>
    <p class="note">Las capturas y fotos van a Google (Gemini, plan gratis) solo cuando preguntás o en cada chequeo de la vigilancia, y no se guardan en el taller. En el plan gratis Google puede usarlas para mejorar su servicio: no compartas ventanas con datos privados de clientes. Los consejos son un punto de partida: revisá la vista previa del laminado antes de imprimir. Lo que guarda en el taller (pedidos, filamento) siempre te lo hace confirmar.</p>`;
  if (ASI.stream) $('#asiVid').srcObject = ASI.stream;
  if (ASI.cam) $('#asiCamVid').srcObject = ASI.cam;
  $('#asiProg').onchange = ev => { ASI.programa = ev.target.value; store.set('asiProg', ASI.programa); };
  $('#asiComp').onclick = asiCompartir;
  $('#asiVigBtn').onclick = asiVigilar;
  $('#asiVigMin').onchange = ev => { ASI.vigMin = +ev.target.value; store.set('asiVigMin', ASI.vigMin); if (ASI.cam) { clearInterval(ASI.vigTimer); ASI.vigTimer = setInterval(asiVigChequear, ASI.vigMin * 60000); } asiPintarVig(); };
  asiCamaras().then(cs => { const s = $('#asiCamSel'); if (!s) return; cs.forEach((c, i) => s.insertAdjacentHTML('beforeend', `<option value="${esc(c.deviceId)}"${c.deviceId === ASI.camId ? ' selected' : ''}>${esc(c.label || 'Cámara ' + (i + 1))}</option>`)); });
  $('#asiCamSel').onchange = ev => { ASI.camId = ev.target.value; store.set('asiCamId', ASI.camId); if (ASI.cam) { asiVigParar(); asiVigilar(); } };
  S.querySelector('.asi-mant').onclick = async ev => {
    const b = ev.target.closest('[data-asimt]'); if (b) { toast(asiMantHecho(b.dataset.asimt)); return renderAsistente(); }
    if (ev.target.closest('[data-asihx]')) { const r = await formDialog('Sumar horas de impresión', [{ k: 'h', label: 'Horas que imprimiste fuera de los pedidos', t: 'num', v: 1 }]); if (r && +r.h) { store.set('asiHorasExtra', (+store.get('asiHorasExtra') || 0) + +r.h); renderAsistente(); } }
  };
  const ob = S.querySelector('.asi-orca'); ob.onclick = orcaClick; ob.onchange = orcaCambio;
  if (ORCA.ok === null || Date.now() - ORCA.t > 60000) orcaListo().then(orcaPintar);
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
    ref.insertAdjacentHTML('afterend', '<button class="navbtn" data-go="asistente">🎙 Asistente (Jarvis)</button>');
    document.querySelector('.navbtn[data-go="asistente"]').addEventListener('click', () => location.hash = '#/asistente');
  }
  if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } // carga las voces antes de la primera respuesta
  setInterval(asiRevisarRecs, 15000); setTimeout(asiRevisarRecs, 3000); // recordatorios (funcionan con el taller abierto)
  // aviso por su cuenta: una vez por día, al abrir el taller, si hay algo importante
  setTimeout(() => {
    if (store.get('asiAvisoDia') === asiHoy() || location.hash === '#/asistente' || !(store.get('orders') || store.get('spools'))) return;
    let a = asiAvisoCorto(); const mt = asiMantEstado().filter(m => m.falta <= 0).length; if (mt) a = (a ? a + ', ' : '') + `${mt} mantenimiento${mt > 1 ? 's' : ''} pendiente${mt > 1 ? 's' : ''}`; if (!a) return; store.set('asiAvisoDia', asiHoy());
    toast(`🎙 ${asiNom()}: hoy tenés ${a}. Pedime el parte del día en Asistente.`); const t = $('#toast'); clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 9000);
  }, 7000);
})();

document.head.insertAdjacentHTML('beforeend', `<style>
.asi-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:16px;align-items:start}@media (max-width:900px){.asi-grid{grid-template-columns:1fr}}
.asi-izq{display:flex;flex-direction:column;gap:16px}
.asi-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.asi-bar select,.asi-pie select{border:1px solid var(--line);border-radius:10px;padding:7px 9px;font:inherit;background:var(--card);color:var(--ink)}
.asi-pant video,.asi-vig video{width:100%;border-radius:12px;background:#111;display:block;max-height:50vh;margin-bottom:8px}
.asi-vacio{display:grid;place-items:center;gap:6px;text-align:center;min-height:200px;border:2px dashed var(--line);border-radius:12px;font-size:42px;padding:16px}.asi-vacio small{font-size:13.5px;color:var(--muted);max-width:340px}
.asi-top{display:flex;align-items:center;gap:12px;margin-bottom:10px}.asi-est{flex:1;min-width:0;display:flex;flex-direction:column}.asi-est b{font-size:15px}.asi-est small{color:var(--muted);font-size:12px}
.asi-orb{width:58px;height:58px;flex:none;position:relative;border-radius:50%;background:#15162a;overflow:hidden;box-shadow:0 0 18px rgba(120,110,255,.35)}
.asi-orb i{position:absolute;inset:4px;border-radius:50%;mix-blend-mode:screen;opacity:.9;animation:asiGira 6s linear infinite}
.asi-orb i:nth-child(1){background:radial-gradient(circle at 30% 30%,#5ea2ff,transparent 62%)}
.asi-orb i:nth-child(2){background:radial-gradient(circle at 72% 40%,#a46bff,transparent 62%);animation-duration:8s;animation-direction:reverse}
.asi-orb i:nth-child(3){background:radial-gradient(circle at 50% 78%,#ff5fb7,transparent 62%);animation-duration:5s}
.asi-orb::after{content:'';position:absolute;inset:18px;border-radius:50%;background:radial-gradient(circle,#fff,rgba(255,255,255,0) 70%);opacity:.85}
.asi-orb.jarvis{background:#06141c;box-shadow:0 0 20px rgba(0,210,255,.45);border:2px solid rgba(0,210,255,.55)}
.asi-orb.jarvis i:nth-child(1){background:radial-gradient(circle at 30% 30%,#00d2ff,transparent 62%)}.asi-orb.jarvis i:nth-child(2){background:radial-gradient(circle at 72% 40%,#1de9b6,transparent 62%)}.asi-orb.jarvis i:nth-child(3){background:radial-gradient(circle at 50% 78%,#ffc857,transparent 62%)}
.asi-orb.escucha i{animation-duration:2.6s}.asi-orb.escucha{box-shadow:0 0 18px rgba(255,95,183,.5)}
.asi-orb.atenta{animation:asiLat .7s infinite;box-shadow:0 0 24px rgba(255,95,183,.9)}.asi-orb.atenta i{animation-duration:1.6s}
.asi-orb.piensa i{animation-duration:1s}.asi-orb.habla{animation:asiHabla .45s ease-in-out infinite alternate}
@keyframes asiGira{to{transform:rotate(360deg)}}@keyframes asiHabla{from{transform:scale(.9)}to{transform:scale(1.07)}}@keyframes asiLat{50%{opacity:.65}}
.asi-chat{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:160px;overflow:auto;padding:2px}
.asi-m{padding:9px 12px;border-radius:14px;font-size:14.5px;line-height:1.45;max-width:92%;white-space:pre-wrap;position:relative}
.asi-m.vos{align-self:flex-end;background:var(--accent);color:#fff;border-bottom-right-radius:4px}.asi-m.vos small{display:block;opacity:.8;font-size:11px}
.asi-m.asistente{align-self:flex-start;background:var(--bg);border:1px solid var(--line);border-bottom-left-radius:4px;padding-right:34px}
.asi-m.parte{border-left:4px solid #5ea2ff}.asi-m.alerta{border:2px solid #e63946;background:#fdecea;color:#7a1610}
.asi-m.error{align-self:center;background:#fdecea;color:#b3261e;font-size:13px}
.asi-rep{position:absolute;right:6px;top:6px;border:0;background:none;cursor:pointer;font-size:14px;opacity:.7}
.asi-shot{position:relative;margin-top:8px;border-radius:10px;overflow:hidden;cursor:zoom-in;border:1px solid var(--line);white-space:normal}
.asi-shot img{width:100%;display:block}
.asi-shot.big{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(96vw,1280px);z-index:9999;cursor:zoom-out;box-shadow:0 0 0 100vmax rgba(0,0,0,.7)}
.asi-mark{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border:3px solid #ff2d55;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.8);animation:asiLat 1s infinite}
.asi-mark b{position:absolute;top:-11px;right:-11px;background:#ff2d55;color:#fff;font-size:11px;border-radius:50%;width:18px;height:18px;display:grid;place-items:center}
.asi-shot em{position:absolute;transform:translate(-50%,20px);background:rgba(0,0,0,.78);color:#fff;font-style:normal;font-size:11px;padding:2px 6px;border-radius:6px;white-space:nowrap;pointer-events:none}
.asi-card{display:flex;flex-direction:column;gap:6px;align-items:flex-start;margin-top:8px;padding:9px 10px;border-radius:10px;background:var(--card);border:1px solid var(--line);white-space:normal;font-size:13.5px}
.asi-t.pend{border-color:#e9a23b}.asi-t.hecha{border-color:#2a9d8f}.asi-t.error{border-color:#e63946}.asi-t small{color:var(--muted)}.asi-tb{display:flex;gap:6px}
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
.asi-mini{display:block;max-width:180px;border-radius:8px;margin:2px 0 6px}
.asi-adj{display:flex;align-items:center;gap:8px;margin-bottom:8px;padding:6px;border:1px dashed var(--line);border-radius:10px;font-size:13px}.asi-adj img{width:54px;height:54px;object-fit:cover;border-radius:8px}.asi-adj span{flex:1}.asi-adj button{border:0;background:none;cursor:pointer;color:var(--muted)}
.asi-pub{gap:10px}.asi-pub>div{width:100%}.asi-pub p{margin:4px 0;white-space:pre-wrap;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 8px;max-height:160px;overflow:auto}
.asi-mt{display:grid;grid-template-columns:1fr 90px auto;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line);font-size:13.5px}.asi-mt small{display:block;color:var(--muted);font-size:11.5px}
.asi-mt i{height:8px;border-radius:6px;background:linear-gradient(90deg,#2a9d8f var(--p),var(--line) var(--p))}.asi-mt.vence i{background:#e63946}.asi-mt.vence small{color:#e63946;font-weight:600}
.orca-st{color:var(--muted);font-size:12px}.orca-st.on{color:#2a9d8f;font-weight:600}
.orca-res{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:space-between;margin-top:10px;padding-top:8px;border-top:1px solid var(--line);font-size:13.5px}.orca-res small{display:block;color:var(--muted);font-size:11.5px}.orca-num{font-weight:700;font-size:15px;text-align:right}.orca-num small{display:block;font-weight:600;color:#2a9d8f;font-size:12.5px}.orca-opc select{flex:1 1 130px}
.orca-hist{margin-top:8px;font-size:13px}.orca-hist summary{cursor:pointer;color:var(--muted)}.orca-hist button{display:flex;justify-content:space-between;gap:8px;width:100%;background:none;border:0;border-top:1px solid var(--line);padding:6px 2px;cursor:pointer;color:inherit;font:inherit;text-align:left}.orca-hist small{color:var(--muted)}.orca-res .asi-bar{width:100%}
</style>`);
