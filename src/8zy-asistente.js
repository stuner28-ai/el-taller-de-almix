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
    (() => { try { return asiPlanTexto() ? 'Plan de impresión: ' + asiPlanTexto() : ''; } catch { return ''; } })(),
    mt.length ? 'Mantenimiento vencido: ' + mt.map(m => m.nom).join(', ') + '.' : '',
    `Impresora: ${pr.name}${pr.colors > 1 ? ` (multicolor: ${pr.colors} colores a la vez)` : ''}. ${pr.note || ''}`,
    (() => { try { const e = orcaExperiencia(); return e ? 'Cómo salieron impresiones anteriores: ' + e + '.' : ''; } catch { return ''; } })(),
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
  try { const pl = asiPlanTexto(); if (pl) p.push(pl); } catch { }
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
const ORCA = { ok: null, t: 0, ocupado: '', ult: store.get('orcaUlt') || null, err: '', perm: '', propios: { calidad: [], filamento: [] }, comp: null, placa: null, exp: null, vars: null };
const ORCA_OPC = { targetAddressSpace: 'loopback' }; // Chrome: pedido a esta misma PC
const ORCA_MATS = ['PLA', 'PLA High Speed', 'PETG', 'PETG HF', 'ABS', 'ASA', 'TPU', 'PCTG'];
const ORCA_EXT = /\.(stl|3mf|obj|step|stp)$/i;
const orcaCfg = () => Object.assign({ material: 'PLA', capa: '0.20', relleno: '', soportes: '', brim: '', orientar: '', paredes: '', patron: '', planchado: '', uso: '', proc_propio: '', fil_propio: '' }, store.get('orcaCfg') || {});
const orcaMinTxt = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
const orcaHist = () => store.get('orcaHist') || [];
async function orcaListo(forzar) {
  if (!forzar && ORCA.ok !== null && Date.now() - ORCA.t < 60000) return ORCA.ok;
  try { const d = await (await fetch(ORCA_URL + '/estado', { ...ORCA_OPC, signal: AbortSignal.timeout(1500) })).json(); ORCA.ok = !!(d.ok && d.orca && d.perfiles); ORCA.propios = d.propios || { calidad: [], filamento: [] }; } catch { ORCA.ok = false; }
  if (!ORCA.ok) { ORCA.perm = ''; for (const n of ['local-network-access', 'loopback-network']) { try { ORCA.perm = (await navigator.permissions.query({ name: n })).state; break; } catch { } } }
  ORCA.t = Date.now(); return ORCA.ok;
}
function orcaParams(c) { const p = new URLSearchParams({ material: c.material, capa: c.capa }); for (const k of ['relleno', 'soportes', 'brim', 'orientar', 'paredes', 'patron', 'planchado', 'proc_propio', 'fil_propio', 'escala']) if (c[k] !== '' && c[k] != null) p.set(k, c[k]);
  const cal = orcaCalib()[c.material]; if (cal && c.temp !== 'perfil' && !c.fil_propio) { if (cal.temp) p.set('temp', cal.temp); if (cal.retr != null) p.set('retraccion', cal.retr); } return p; }
function orcaGuardar(d) { ORCA.ult = d; store.set('orcaUlt', d); const { vistas, ...liv } = d; store.set('orcaHist', [liv, ...orcaHist().filter(x => x.id !== d.id)].slice(0, 8)); }
function orcaPreparar(d, nombre, c, guardar = true) {
  if (!d.ok) { if (d.no_entra && d.id) ORCA.noEntra = { id: d.id, nombre, medidas: d.medidas, cfg: c }; throw new Error(d.error || 'Orca no pudo laminar'); }
  ORCA.noEntra = null;
  d.gramos = Math.max(1, Math.round(d.gramos)); d.nombre = nombre; d.fecha = asiHoy(); d.cfg = c;
  d.cambios = d.sin_colores && d.colores > 1 ? (d.colores - 1) * 20 * (d.copias || 1) : 0; // Orca no pudo con los colores: estimamos los cambios como el Cotizador
  delete d.por_color; delete d.detalle; delete d.opciones;
  if (guardar) orcaGuardar(d); return d;
}
async function orcaLaminar(f, o = {}) {
  const c = Object.assign(orcaCfg(), o), p = orcaParams(c); p.set('nombre', f.name);
  const r = await fetch(`${ORCA_URL}/laminar?${p}`, { ...ORCA_OPC, method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } });
  const d = orcaPreparar(await r.json(), f.name.replace(ORCA_EXT, ''), c);
  orcaMiniatura(d).then(() => orcaPintar()); return d;
}
async function orcaRelaminar(u, o = {}, copias = 1, guardar = false) { // otro material o varias copias, sin volver a mandar el archivo
  const c = Object.assign(orcaCfg(), u.cfg || {}, o), p = orcaParams(c); p.set('id', u.id); p.set('copias', copias);
  const d = orcaPreparar(await (await fetch(`${ORCA_URL}/relaminar?${p}`, { ...ORCA_OPC, method: 'POST' })).json(), u.nombre, c, guardar);
  if (u.thumb) Object.assign(d, { thumb: u.thumb, vistas: u.vistas, mapa: u.mapa }); return d;
}
function orcaPrecio(u, n = 1) { // precio sugerido por unidad con Mis costos, igual que el Cotizador
  try { const q = cotCfg(), mr = orcaMinReal(u.minutos), r = cotCalcLinea(cotLinea({ gramos: u.gramos, horas: Math.floor(mr / 60), mins: mr % 60, cambios: u.cambios || 0, medido: true, cant: n, total: n > 1 }), q), red = +q.roundTo || 0; return red > 0 ? Math.ceil(r.calculado / red) * red : Math.round(r.calculado); } catch { return 0; }
}
// colores por cara: rojo = voladizo de más de 45° sin apoyo (necesita soporte), azul = apoya en la cama, naranja = el resto
function orcaColorear(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = p.length / 9, col = new Float32Array(p.length);
  g.computeBoundingBox(); const z0 = g.boundingBox.min.z, tol = Math.max(0.2, (g.boundingBox.max.z - z0) * 0.002);
  let vol = 0, cama = 0, tot = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, L = Math.hypot(nx, ny, nz) || 1, a = L / 2, cz = nz / L;
    const zmin = Math.min(p[o + 2], p[o + 5], p[o + 8]), zmax = Math.max(p[o + 2], p[o + 5], p[o + 8]);
    let c = [1, 0.48, 0.27];
    if (cz < -0.9 && zmax - z0 < tol) { c = [0.25, 0.5, 0.95]; cama += a; }
    else if (cz < -0.7071 && zmin - z0 > tol) { c = [0.88, 0.1, 0.14]; vol += a; }
    tot += a; for (let k = 0; k < 3; k++) col.set(c, o + k * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  return { g, voladizo: Math.round(vol / (tot || 1) * 1000) / 10, cama: Math.round(cama) };
}
function orcaEscena(g, w, h) {
  const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setSize(w, h); ren.setClearColor(0xf4f5f8);
  const sc = new THREE.Scene(), mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide }));
  sc.add(mesh, new THREE.HemisphereLight(0xffffff, 0x556070, 1.1)); const luz = new THREE.DirectionalLight(0xffffff, 1.3); luz.position.set(1, -1.5, 2); sc.add(luz); const luz2 = new THREE.DirectionalLight(0xffffff, 0.9); luz2.position.set(-1, 1, -2); sc.add(luz2);
  const bb = g.boundingBox, bs = g.boundingSphere, lado = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y) * 1.4 + 4;
  const cama = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshBasicMaterial({ color: 0xd6dae3, transparent: true, opacity: 0.6 }));
  cama.position.set(bs.center.x, bs.center.y, bb.min.z - 0.05); sc.add(cama);
  const cam = new THREE.PerspectiveCamera(30, w / h, bs.radius / 50, bs.radius * 20); cam.up.set(0, 0, 1);
  const mirar = (v, up = [0, 0, 1]) => { cam.up.set(...up); cam.position.copy(bs.center).add(new THREE.Vector3(...v).normalize().multiplyScalar(bs.radius / Math.sin(15 * Math.PI / 180) * 1.05)); cam.lookAt(bs.center); };
  const fin = () => { mesh.material.dispose(); cama.geometry.dispose(); cama.material.dispose(); ren.dispose(); ren.forceContextLoss?.(); };
  return { ren, sc, cam, mirar, fin };
}
const ORCA_VISTAS = [['perspectiva', [1, -1.25, 0.9]], ['frente', [0, -1, 0.12]], ['costado', [1, 0, 0.12]], ['desde abajo', [0.0001, -0.35, -1]]];
async function orcaMalla(id) { // el STL del trabajo (queda en memoria el último)
  if (ORCA.malla?.id === id) return ORCA.malla.buf;
  const r = await fetch(`${ORCA_URL}/malla?id=${encodeURIComponent(id)}`, ORCA_OPC); if (!r.ok) return null;
  const buf = await r.arrayBuffer(); if (buf.byteLength > 150e6) return null; ORCA.malla = { id, buf }; return buf;
}
async function orcaMiniatura(d) { // vista previa con mapa de voladizos + 4 vistas para que el experto «vea» la pieza
  try {
    const buf = await orcaMalla(d.id); if (!buf) return;
    const geo = parseSTL(buf), { g, voladizo, cama } = orcaColorear(geo), E = orcaEscena(g, 256, 256);
    E.mirar(ORCA_VISTAS[0][1]); E.ren.render(E.sc, E.cam); d.thumb = E.ren.domElement.toDataURL('image/jpeg', 0.8);
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const cx = cv.getContext('2d'); cx.font = 'bold 15px sans-serif';
    ORCA_VISTAS.forEach(([t, v], i) => { E.mirar(v); E.ren.render(E.sc, E.cam); const x = (i % 2) * 256, y = (i >> 1) * 256; cx.drawImage(E.ren.domElement, x, y); cx.fillStyle = '#333'; cx.fillText(t, x + 8, y + 20); });
    cx.strokeStyle = '#999'; cx.beginPath(); cx.moveTo(256, 0); cx.lineTo(256, 512); cx.moveTo(0, 256); cx.lineTo(512, 256); cx.stroke();
    d.vistas = cv.toDataURL('image/jpeg', 0.8); d.mapa = { voladizo, cama };
    E.fin(); geo.dispose(); if (g !== geo) g.dispose();
    if (ORCA.ult && ORCA.ult.id === d.id) { Object.assign(ORCA.ult, { thumb: d.thumb, vistas: d.vistas, mapa: d.mapa }); store.set('orcaUlt', ORCA.ult); }
    store.set('orcaHist', orcaHist().map(x => x.id === d.id ? { ...x, thumb: d.thumb, mapa: d.mapa } : x));
  } catch { }
}
async function orcaVisor(u) { // ver la pieza en 3D, girándola con el dedo o el mouse
  const buf = await orcaMalla(u.id); if (!buf) return toast('No pude traer el modelo del ayudante de Orca', true);
  const geo = parseSTL(buf), { g, voladizo } = orcaColorear(geo), w = Math.min(520, innerWidth - 40), E = orcaEscena(g, w, w);
  const dl = document.createElement('dialog'); dl.className = 'orca-visor';
  dl.innerHTML = `<b>${esc(u.nombre)}</b><div class="orca-ley"><span style="background:#e01a24"></span>voladizo (necesita soporte) · ${voladizo}% <span style="background:#4080f2"></span>apoya en la cama <span style="background:#ff7a45"></span>resto</div>
    ${u.cfg?.orientar === '1' ? '<p class="note" style="margin:4px 0">Se ve como viene en el archivo; Orca la va a girar al laminar.</p>' : ''}<div data-v3d></div><div class="asi-bar" style="justify-content:space-between"><small class="note">Arrastrá para girar, rueda o pellizco para acercar</small><button type="button" class="btn sm" data-cerrar>Cerrar</button></div>`;
  document.body.appendChild(dl); dl.querySelector('[data-v3d]').appendChild(E.ren.domElement); E.mirar(ORCA_VISTAS[0][1]);
  const ctl = new OrbitControls(E.cam, E.ren.domElement); ctl.target.copy(g.boundingSphere.center); ctl.enableDamping = true; ctl.update();
  let vivo = true; const loop = () => { if (!vivo) return; ctl.update(); E.ren.render(E.sc, E.cam); requestAnimationFrame(loop); }; loop();
  const cerrar = () => { if (!vivo) return; vivo = false; ctl.dispose(); E.fin(); geo.dispose(); if (g !== geo) g.dispose(); dl.remove(); };
  dl.querySelector('[data-cerrar]').onclick = () => { dl.close(); cerrar(); }; dl.addEventListener('close', cerrar); dl.showModal();
}
async function orcaAbrir(id) {
  try { const d = await (await fetch(`${ORCA_URL}/abrir?id=${encodeURIComponent(id)}`, { ...ORCA_OPC, method: 'POST' })).json(); toast(d.ok ? 'Abriendo en Snapmaker Orca…' : d.error, !d.ok); }
  catch { toast('No encontré el ayudante de Orca en esta PC', true); }
}
async function orcaGcode(u) {
  try {
    const r = await fetch(`${ORCA_URL}/gcode?id=${encodeURIComponent(u.id)}`, ORCA_OPC); if (!r.ok) throw new Error((await r.json()).error);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = u.nombre + (u.copias > 1 ? `-x${u.copias}` : '') + '.gcode'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(u.placas > 1 ? `G-code de la placa 1 de ${u.placas} descargado` : 'G-code descargado: pasalo a la U1 por USB o con la app de Snapmaker');
  } catch (e) { toast(e.message && e.message !== 'Failed to fetch' ? e.message : 'No encontré el ayudante de Orca en esta PC', true); }
}
const orcaErr = e => e.message === 'Failed to fetch' ? 'Se cortó la conexión con el ayudante de Orca.' : e.message;
function orcaElegir(accept = '.stl,.3mf,.obj,.step,.stp') { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files[0] || null); i.click(); }); }

/* --- recuadro de Orca en Jarvis --- */
function orcaHTML() {
  const c = orcaCfg(), u = ORCA.ult, h = orcaHist().filter(x => !u || x.id !== u.id), pv = u ? orcaPrecio(u) : 0, P = ORCA.propios;
  const sel = (k, ops) => `<select data-orcak="${k}">${ops.map(([v, t]) => `<option value="${esc(v)}"${String(c[k]) === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const est = ORCA.ok === null ? '<small class="orca-st">Buscando…</small>' : ORCA.ok ? '<small class="orca-st on">● Conectado</small>' : '<small class="orca-st">○ Apagado</small>';
  const vr = ORCA.vars && u && ORCA.vars.base === u.id ? ORCA.vars : null, ex = ORCA.exp && u && ORCA.exp.base === u.id ? ORCA.exp : null, busy = ORCA.ocupado ? ` disabled` : '', pl = ORCA.placa && u && ORCA.placa.base === u.id ? ORCA.placa : null, cmp = ORCA.comp && u && ORCA.comp.base === u.id ? ORCA.comp : null;
  return `<div class="asi-bar" style="justify-content:space-between"><b>🧩 Snapmaker Orca</b>${est}</div>
    ${ORCA.ok === false && ORCA.perm === 'denied' ? `<p class="note" style="margin:6px 0">Si el ayudante ya está abierto, Chrome está bloqueando el acceso a esta PC: tocá el ícono a la izquierda de la dirección → <b>Configuración del sitio</b> → <b>Acceso a la red local</b> (o «Dispositivos de la red local») → <b>Permitir</b>, y recargá.</p>` : ''}
    ${ORCA.ok === false ? `<p class="note" style="margin:6px 0">Para laminar con Orca, en esta PC abrí <b>«Iniciar ayudante Orca (sin ventana)»</b> (está en la carpeta del taller, <code>_privado\\orca</code>) y tocá «Buscar de nuevo». Con <b>«Arrancar con Windows»</b> queda prendido siempre. Solo funciona en la PC donde está Orca.</p>
      <button type="button" class="btn ghost sm" data-orcare>Buscar de nuevo</button>` : ORCA.ok ? `<p class="note" style="margin:6px 0 8px">Mandale un STL o 3MF: lo lamina con los perfiles de la U1 sin abrir la ventana y te dice los gramos, el tiempo y el precio sugerido.</p>
      <div class="asi-bar orca-opc">${c.fil_propio ? '' : sel('material', ORCA_MATS.map(m => [m, m]))}
        ${c.proc_propio ? '' : sel('capa', ['0.08', '0.12', '0.16', '0.20', '0.24', '0.28'].map(m => [m, `capa ${m} mm`]))}
        ${sel('relleno', [['', 'relleno del perfil'], ...['10', '15', '20', '30', '50', '100'].map(m => [m, `relleno ${m}%`])])}
        ${sel('soportes', [['', 'soportes del perfil'], ['1', 'con soportes'], ['0', 'sin soportes']])}
        ${sel('brim', [['', 'borde del perfil'], ['1', 'con borde (brim)'], ['0', 'sin borde']])}
        ${sel('orientar', [['', 'como viene el archivo'], ['1', 'que Orca lo oriente']])}
        ${sel('uso', [['', '¿para qué es? (lo deduce el experto)'], ...Object.entries(ORCA_USOS).map(([k, v]) => [k, v[0]])])}
        ${P.calidad.length ? sel('proc_propio', [['', 'calidad de la U1'], ...P.calidad.map(n => [n, '⭐ ' + n])]) : ''}
        ${P.filamento.length ? sel('fil_propio', [['', 'filamento genérico'], ...P.filamento.map(n => [n, '⭐ ' + n])]) : ''}</div>
      <div class="asi-bar"><label class="btn acc sm" style="cursor:pointer">${ORCA.ocupado ? '⏳ ' + esc(ORCA.ocupado) : '📐 Laminar archivo'}<input type="file" accept=".stl,.3mf,.obj,.step,.stp" data-orcaf hidden${busy}></label><button type="button" class="btn ghost sm" data-orcacal${busy}>🌡 Calibrar</button><button type="button" class="btn ghost sm" data-orcafcot${busy}>📷 Cotizar desde una foto</button>${(() => { const k = Object.entries(orcaCalib()); return k.length ? `<small class="note">Calibradas: ${k.map(([m, x]) => `${esc(m)} ${[x.temp ? x.temp + ' °C' : '', x.retr != null ? 'retracción ' + x.retr + ' mm' : ''].filter(Boolean).join(', ')}`).join(' · ')}${orcaCalib()[c.material] ? ` · ${sel('temp', [['', 'usar lo calibrado'], ['perfil', 'usar el perfil']])}` : ''}</small>` : ''; })()}</div>` : ''}
    ${ORCA.err ? `<p class="note" style="color:#e63946;margin:6px 0 0">${esc(ORCA.err)}</p>` : ''}${ORCA.noEntra ? orcaNoEntraHTML(ORCA.noEntra.medidas, ORCA.noEntra.id) : ''}${ORCA.fcot ? orcaFotoCotHTML(ORCA.fcot) : ''}
    ${u ? `<div class="orca-res">${u.thumb ? `<img class="orca-th" src="${u.thumb}" alt="Ver en 3D" title="Ver en 3D con mapa de voladizos" data-orcav3d>` : ''}<span class="orca-nom"><b>${esc(u.nombre)}</b><small>${esc(u.perfil || '')} · ${esc(u.fecha || '')}${u.colores > 1 ? ` · ${u.colores} colores` : ''}</small></span><span class="orca-num">${u.gramos} g · ${orcaMinTxt(u.minutos)}${pv ? `<small>precio sugerido ${money(pv)}</small>` : ''}</span>
      ${(() => { const rv = orcaRiesgos(u); return rv.length ? `<div class="orca-rev"><b>🔎 Revisión rápida</b>${rv.map(([i, t]) => `<p>${i} ${esc(t)}</p>`).join('')}</div>` : '<p class="note" style="margin:0;width:100%">🔎 Revisión rápida: no veo riesgos en los números.</p>'; })()}
      ${(() => { const F = orcaFactor(); return F.n ? `<p class="note" style="margin:0;width:100%">⏱ ${F.usa ? `Según ${F.n} impresiones, tu U1 tarda ${F.f > 1 ? 'un ' + Math.round((F.f - 1) * 100) + '% más' : 'un ' + Math.round((1 - F.f) * 100) + '% menos'} de lo que estima Orca: el precio lo calculo con ~${orcaMinTxt(orcaMinReal(u.minutos))}.` : F.n < 2 ? 'Anotá el tiempo real de un par de impresiones más (👍 Bien) y corrijo las estimaciones de Orca con lo que tarda tu U1.' : 'Tu U1 tarda casi lo mismo que estima Orca.'}</p>` : ''; })()}
      ${u.cfg?.escala ? '' : orcaNoEntraHTML(u.medidas, u.id)}
      ${u.aviso ? `<p class="note" style="margin:0;width:100%">⚠ ${esc(u.aviso)}${u.cambios ? ` Para el precio sumé ${u.cambios} cambios de color estimados.` : ''}</p>` : ''}
      <div class="asi-bar"><button type="button" class="btn acc sm" data-orcaexp${busy}>🎓 Consultar al experto</button><button type="button" class="btn ghost sm" data-orcacot>💲 Al Cotizador</button>${ORCA.ok ? `<button type="button" class="btn ghost sm" data-orcaplaca${busy}>🧱 Varias unidades</button><button type="button" class="btn ghost sm" data-orcaopt${busy}>⚙ Optimizar</button><button type="button" class="btn ghost sm" data-orcafotos${busy}>📸 Fotos para vender</button><button type="button" class="btn ghost sm" data-orcaml${busy}>📊 Precio en Mercado Libre</button><button type="button" class="btn ghost sm" data-orcavar${busy}>🎯 Variantes por uso</button><button type="button" class="btn ghost sm" data-orcacmp${busy}>⚖ Comparar materiales</button><button type="button" class="btn ghost sm" data-orcagc>⬇ G-code</button><button type="button" class="btn ghost sm" data-orcaab="${esc(u.id)}">↗ Abrir en Orca</button>` : ''}</div>
      <div class="asi-bar orca-salio">${u.salio ? `<small>${u.salio.ok ? '👍 Salió bien' + (u.salio.real ? ` en ${orcaMinTxt(u.salio.real)}` : '') : '👎 Salió con fallas'}${u.salio.nota ? ': ' + esc(u.salio.nota) : ''} · <a href="#" data-orcasal="x">cambiar</a></small>` : `<small>¿Ya la imprimiste? ¿Cómo salió?</small><button type="button" class="btn ghost sm" data-orcasal="1">👍 Bien</button><button type="button" class="btn ghost sm" data-orcasal="0">👎 Con fallas</button>`}</div>
      ${u.calibracion ? orcaCalHTML(u) : ''}${ORCA.ml && ORCA.ml.base === u.id ? orcaMLHTML(ORCA.ml) : ''}${u.colores_hex?.length > 1 ? orcaColHTML(u) : ''}${vr ? orcaVarHTML(vr) : ''}${ex ? orcaExpHTML(ex, u) : ''}${pl ? orcaPlacaHTML(pl) : ''}${cmp ? orcaCompHTML(cmp) : ''}</div>` : ''}
    ${h.length ? `<details class="orca-hist"><summary>Laminados anteriores (${h.length})</summary>${h.map(x => `<button type="button" data-orcah="${esc(x.id)}">${x.thumb ? `<img src="${x.thumb}" alt="">` : '<i></i>'}<span>${esc(x.nombre)}</span><small>${x.gramos} g · ${orcaMinTxt(x.minutos)} · ${esc(x.fecha || '')}</small></button>`).join('')}</details>` : ''}`;
}
function orcaPlacaHTML(pl) {
  const d = pl.d, n = d.copias, pu = orcaPrecio(d, n);
  return `<div class="orca-sub"><b>🧱 ${n} unidades</b> · ${d.placas > 1 ? `${d.placas} placas (entran unas ${d.por_placa} por placa)` : 'entran todas en una placa'}
    <div class="orca-kv"><span>Total<b>${d.gramos} g · ${orcaMinTxt(d.minutos)}</b></span><span>Cada una<b>${Math.round(d.gramos / n * 10) / 10} g · ${orcaMinTxt(d.minutos / n)}</b></span>${pu ? `<span>Precio sugerido<b>${money(pu)} c/u · ${money(pu * n)}</b></span>` : ''}</div>
    <div class="asi-bar"><button type="button" class="btn ghost sm" data-orcaplcot>💲 Al Cotizador</button><button type="button" class="btn ghost sm" data-orcaplgc>⬇ G-code${d.placas > 1 ? ' (placa 1)' : ''}</button></div></div>`;
}
function orcaCompHTML(cmp) {
  return `<div class="orca-sub"><b>⚖ Mismo modelo en otros materiales</b><table class="orca-tb"><tr><th></th><th>Gramos</th><th>Tiempo</th><th>Precio</th><th></th></tr>
    ${cmp.filas.map((f, i) => `<tr><td>${esc(f.material)}</td>${f.d ? `<td>${f.d.gramos} g</td><td>${orcaMinTxt(f.d.minutos)}</td><td>${money(orcaPrecio(f.d))}</td><td><button type="button" class="btn ghost sm" data-orcacmpu="${i}">Usar</button></td>` : `<td colspan="4"><small>${esc(f.err || '⏳')}</small></td>`}</tr>`).join('')}</table>
    <p class="note" style="margin:4px 0 0">El precio usa el costo por kilo de Mis costos para todos; si un material te sale más caro, cambialo en el Cotizador.</p></div>`;
}
/* --- revisión rápida (gratis, sin internet): riesgos que se ven en los números --- */
function orcaRiesgos(u) {
  const m = u.medidas || {}, a = u.ajustes || {}, c = u.cfg || {}, R = [], t = m.tamano_mm || [];
  const orientada = c.orientar === '1', brim = c.brim === '1' || /outer|inner|auto/.test(a.brim_type || '') && +(a.brim_width || 0) > 0, sop = a.enable_support === '1' || c.soportes === '1';
  const mat = (c.fil_propio || c.material || a.filament_type || 'PLA').toUpperCase();
  if (t.some(x => x > 270)) R.push(['⛔', `Mide ${t.join(' × ')} mm: no entra en la cama de la U1 (270 mm). Hay que achicarla o partirla.`]);
  if (!orientada && m.alto_sobre_base >= 3 && !brim) R.push(['⚠', `Es alta y finita (${m.alto_sobre_base} veces su base): se puede despegar o caer. Poné borde o dejá que Orca la oriente.`]);
  else if (!orientada && m.apoyo_cama_mm2 > 0 && m.apoyo_cama_mm2 < 80 && !brim) R.push(['⚠', `Apoya muy poco en la cama (${m.apoyo_cama_mm2} mm²): conviene borde.`]);
  if (m.voladizos_pct >= 8 && !sop && !orientada) R.push(['⚠', `${m.voladizos_pct}% de la superficie queda en el aire y no lleva soportes: revisá los voladizos.`]);
  if (m.voladizos_pct !== undefined && m.voladizos_pct < 1 && sop) R.push(['💡', 'Lleva soportes pero casi no tiene voladizos: sacarlos ahorra material y tiempo.']);
  if (/ABS|ASA/.test(mat)) R.push(['ℹ', `${mat} se contrae al enfriar: imprimilo con la tapa cerrada, sin corrientes de aire y con borde si tiene esquinas grandes.`]);
  if (/PETG/.test(mat)) R.push(['ℹ', 'PETG en PEI liso se pega de más: pasale pegamento en barra para despegarlo sin romper la cama.']);
  if (/TPU/.test(mat)) R.push(['ℹ', 'TPU: imprimilo lento y sin retracciones largas.']);
  if (u.minutos > 8 * 60) R.push(['💡', `Son ${orcaMinTxt(u.minutos)}: con capa 0.28 o menos relleno baja bastante (probá «Variantes por uso»).`]);
  if (+(String(a.sparse_infill_density || '').replace('%', '')) >= 50 && !/resist/i.test(c.uso || '')) R.push(['💡', `Relleno ${a.sparse_infill_density}: más paredes dan más resistencia gastando menos que tanto relleno.`]);
  if (m.triangulos > 1.5e6) R.push(['ℹ', `El modelo es muy pesado (${Math.round(m.triangulos / 1e6 * 10) / 10} millones de triángulos): puede tardar en laminarse.`]);
  if (u.sin_colores && u.colores > 1) R.push(['ℹ', `Tiene ${u.colores} colores y la U1 tiene 4 cabezales${u.colores > 4 ? ': vas a tener que cambiar filamento a mano o juntar colores' : ''}.`]);
  R.push(...orcaPatrones(u));
  return R;
}
/* --- variantes por uso: el mismo modelo laminado de 4 formas, para elegir --- */
const ORCA_VAR = [
  ['estetica', '✨ Estética', { capa: '0.12', paredes: '3', relleno: '15', patron: 'gyroid', planchado: '1' }],
  ['funcional', '🔧 Funcional', { capa: '0.20', paredes: '3', relleno: '25', patron: 'gyroid', planchado: '0' }],
  ['resistente', '💪 Resistente', { capa: '0.24', paredes: '5', relleno: '40', patron: 'cubic', planchado: '0' }],
  ['ahorro', '💰 Ahorro', { capa: '0.28', paredes: '2', relleno: '10', patron: 'lightning', planchado: '0' }]];
function orcaVarHTML(v) {
  const uso = orcaCfg().uso, top = i => v.mejor != null ? i === v.mejor : v.filas[i].k === uso;
  return `<div class="orca-sub"><b>${v.titulo || '🎯 Variantes por uso'}</b><table class="orca-tb"><tr><th></th><th>Gramos</th><th>Tiempo</th><th>Precio</th><th></th></tr>
    ${v.filas.map((f, i) => `<tr${top(i) ? ' class="orca-rec"' : ''}><td>${f.t}${top(i) ? ' ⭐' : ''}<br><small>capa ${f.o.capa} · ${f.o.paredes} paredes · ${f.o.relleno}% ${f.o.patron}${f.o.planchado === '1' ? ' · planchado' : ''}${f.o.orientar === '1' ? ' · Orca la orienta' : ''}</small></td>${f.d ? `<td>${f.d.gramos} g</td><td>${orcaMinTxt(f.d.minutos)}</td><td>${money(orcaPrecio(f.d))}</td><td><button type="button" class="btn ghost sm" data-orcavaru="${i}">Usar</button></td>` : `<td colspan="4"><small>${esc(f.err || '⏳')}</small></td>`}</tr>`).join('')}</table>
    <p class="note" style="margin:4px 0 0">${v.nota || `Material, soportes, borde y orientación quedan como los elegiste. «Ahorro» usa relleno lightning: solo para piezas que no cargan peso.${uso ? '' : ' Elegí arriba «¿para qué es?» y te marco con ⭐ la que va.'}`}</p></div>`;
}
/* --- optimizador: prueba combinaciones que cumplen el uso y se queda con la más barata --- */
const ORCA_OPT = {
  estetica: [{ capa: '0.12', paredes: '3', relleno: '10', patron: 'gyroid', planchado: '1' }, { capa: '0.16', paredes: '3', relleno: '10', patron: 'gyroid', planchado: '1' }, { capa: '0.16', paredes: '2', relleno: '10', patron: 'lightning', planchado: '1' }, { capa: '0.12', paredes: '2', relleno: '8', patron: 'lightning', planchado: '0' }],
  funcional: [{ capa: '0.20', paredes: '3', relleno: '20', patron: 'gyroid', planchado: '0' }, { capa: '0.20', paredes: '3', relleno: '20', patron: 'grid', planchado: '0' }, { capa: '0.16', paredes: '3', relleno: '20', patron: 'cubic', planchado: '0' }, { capa: '0.20', paredes: '4', relleno: '15', patron: 'gyroid', planchado: '0' }],
  resistente: [{ capa: '0.24', paredes: '4', relleno: '40', patron: 'cubic', planchado: '0' }, { capa: '0.24', paredes: '5', relleno: '30', patron: 'gyroid', planchado: '0' }, { capa: '0.20', paredes: '4', relleno: '35', patron: 'gyroid', planchado: '0' }, { capa: '0.28', paredes: '5', relleno: '35', patron: 'cubic', planchado: '0' }],
  ahorro: [{ capa: '0.28', paredes: '2', relleno: '8', patron: 'lightning', planchado: '0' }, { capa: '0.28', paredes: '2', relleno: '10', patron: 'gyroid', planchado: '0' }, { capa: '0.24', paredes: '2', relleno: '8', patron: 'lightning', planchado: '0' }, { capa: '0.28', paredes: '2', relleno: '12', patron: 'grid', planchado: '0' }]};
const ORCA_OPT_REGLA = { estetica: 'capa fina (0.12–0.16) y planchado', funcional: 'al menos 3 paredes y 15–20 % de relleno', resistente: 'al menos 4 paredes y 30 % de relleno o más', ahorro: 'lo mínimo que se sostiene' };
/* --- tiempo real: cuánto se desvía la U1 de lo que estima Orca --- */
function orcaFactor() {
  const xs = orcaNotas().filter(n => n.real > 0 && n.est >= 10).map(n => Math.min(2, Math.max(0.5, n.real / n.est))).sort((a, b) => a - b);
  if (!xs.length) return { f: 1, n: 0, usa: false };
  const f = xs.length % 2 ? xs[xs.length >> 1] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
  return { f, n: xs.length, usa: xs.length >= 2 && Math.abs(f - 1) >= 0.03 };
}
const orcaMinReal = m => { const F = orcaFactor(); return F.usa ? Math.round(m * F.f) : m; };
/* --- calibración: temperatura elegida por material (y por carrete) --- */
const orcaCalib = () => store.get('orcaCalib') || {};
const ORCA_CAL = { temperatura: { ic: '🌡', nom: 'temperatura', col: 'Temperatura', u: '°C', k: 'temp' }, retraccion: { ic: '🧵', nom: 'retracción', col: 'Retracción', u: 'mm', k: 'retr' } };
function orcaCalHTML(u) {
  const C = u.calibracion, B = C.bloques, T = ORCA_CAL[C.tipo] || ORCA_CAL.temperatura, val = b => C.tipo === 'retraccion' ? b.valor : b.temp;
  return `<div class="orca-sub"><b>${T.ic} Torre de ${T.nom} · ${esc(C.material)}</b>
    <p class="note" style="margin:4px 0">1) Bajá el G-code (⬇ G-code) e imprimilo con el filamento en el <b>cabezal 1</b>. Cada bloque de 10 mm sale con otra ${T.nom}${C.tipo === 'retraccion' ? ' (abajo la más corta)' : ' (abajo la más caliente)'}. 2) Cuando termine, sacale una foto de frente, con buena luz${C.tipo === 'retraccion' ? ', mirando los hilos entre las dos columnas' : ''}, y mandala: te digo qué valor quedó mejor y lo guardo${C.spool ? ' en el carrete' : ''}.</p>
    <table class="orca-tb"><tr><th>Bloque</th><th>Altura</th><th>${T.col}</th></tr>${[...B].reverse().map(b => `<tr${C.elegida === val(b) ? ' class="orca-rec"' : ''}><td>${b.n}${b.n === 1 ? ' (abajo)' : b.n === B.length ? ' (arriba)' : ''}</td><td>${b.z}–${b.z + 10} mm</td><td>${val(b)} ${T.u}${C.elegida === val(b) ? ' ⭐' : ''}</td></tr>`).join('')}</table>
    ${C.elegida != null ? `<p style="margin:6px 0 0">✅ Quedó <b>${C.elegida} ${T.u}</b> de ${T.nom} para ${esc(C.material)}: la uso sola al laminar con ese material.</p>` : ''}${C.texto ? `<p class="note" style="margin:4px 0 0">${esc(C.texto)}</p>` : ''}
    <div class="asi-bar"><button type="button" class="btn ghost sm" data-orcacalfoto${ORCA.ocupado ? ' disabled' : ''}>📸 Mandar foto de la torre</button></div></div>`;
}
/* --- aprender de las fallas: patrones en lo que anotaste --- */
const ORCA_FALLAS = [[/hilo|telara|pelo/i, 'hilos', 'calibrá la retracción (🌡 Calibrar → retracción) o bajá 5 °C'], [/despeg|levant|warp|esquina|cay/i, 'despegue o warping', 'poné borde, limpiá la cama con alcohol y bajá la velocidad de la primera capa'],
  [/capa.*corr|corrid|desplaz/i, 'capas corridas', 'revisá correas y bajá la aceleración'], [/d[eé]bil|rompi|quebr|parti/i, 'piezas débiles', 'más paredes y más temperatura para que se unan las capas'],
  [/soporte/i, 'soportes', 'probá soportes en árbol o que Orca la oriente'], [/colg|voladiz|puente/i, 'voladizos caídos', 'soportes o reorientar'], [/grano|burbuj|sobre/i, 'granos o sobreextrusión', 'secá el filamento y revisá el flujo']];
function orcaPatrones(u) {
  const N = orcaNotas(), R = [], mat = String(u.cfg?.material || '').toUpperCase(), del = N.filter(n => mat && String(n.perfil || '').toUpperCase().includes(' ' + mat));
  const mal = del.filter(n => !n.ok);
  if (del.length >= 2 && mal.length >= 2 && mal.length * 2 >= del.length) {
    const tipos = ORCA_FALLAS.map(([re, nom, tip]) => [nom, tip, mal.filter(n => re.test(n.nota || '')).length]).filter(x => x[2]).sort((a, b) => b[2] - a[2]);
    R.push(['📉', `Con ${u.cfg.material} te salieron con fallas ${mal.length} de ${del.length} impresiones${tipos.length ? ` (sobre todo ${tipos[0][0]}): ${tipos[0][1]}` : ''}.`]);
  }
  const misma = N.filter(n => n.id !== u.id && n.nombre === u.nombre && !n.ok).at(-1);
  if (misma) R.push(['📉', `La vez pasada «${u.nombre}» salió con fallas${misma.nota ? ': ' + misma.nota.slice(0, 140) : ''}.`]);
  return R;
}
/* --- fotos y video para vender, dibujadas desde el modelo 3D --- */
async function orcaFotos(u) {
  const sp = (store.get('spools') || []).filter(s => /^#[0-9a-f]{6}/i.test(s.color || ''));
  const r = await formDialog('📸 Fotos para vender', [{ k: 'color', label: 'Color de la pieza', t: 'sel', opts: [['#ff7a45', 'Naranja Almix'], ...sp.map(s => [s.color, `${s.material || ''} ${s.nombre || ''}`.trim()]), ['#f2f2f2', 'Blanco'], ['#222222', 'Negro']], v: sp[0]?.color || '#ff7a45', half: true },
    { k: 'fondo', label: 'Fondo', t: 'sel', opts: [['claro', 'Claro'], ['oscuro', 'Oscuro'], ['calido', 'Cálido']], v: 'claro', half: true }]); if (!r) return;
  const buf = await orcaMalla(u.id); if (!buf) return toast('No pude traer el modelo del ayudante de Orca', true);
  const geo0 = parseSTL(buf), geo = geo0.index ? geo0.toNonIndexed() : geo0; geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const T = 1080, ren = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); ren.setSize(T, T); ren.setPixelRatio(1); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(), mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(r.color), roughness: 0.45, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.6 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; sc.add(mesh);
  const bb = geo.boundingBox, bs = geo.boundingSphere, c = bs.center;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(bs.radius * 12, bs.radius * 12), new THREE.ShadowMaterial({ opacity: 0.22 })); piso.position.set(c.x, c.y, bb.min.z); piso.receiveShadow = true; sc.add(piso);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.0));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(c.x + bs.radius * 2, c.y - bs.radius * 3, c.z + bs.radius * 5); sol.target.position.copy(c); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); const sh = sol.shadow.camera; sh.left = sh.bottom = -bs.radius * 5; sh.right = sh.top = bs.radius * 5; sh.near = 0.1; sh.far = bs.radius * 20; sol.shadow.radius = 6; sc.add(sol, sol.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(c.x - bs.radius * 3, c.y + bs.radius * 3, c.z + bs.radius * 2); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(28, 1, bs.radius / 50, bs.radius * 30); cam.up.set(0, 0, 1);
  const fondos = { claro: ['#ffffff', '#e9ecf2'], oscuro: ['#3a3f4b', '#14161b'], calido: ['#fff4ea', '#f0d9c4'] }, [f1, f2] = fondos[r.fondo] || fondos.claro;
  const cv = document.createElement('canvas'); cv.width = cv.height = T; const cx = cv.getContext('2d');
  const cuadro = ang => {
    const d = bs.radius / Math.sin(14 * Math.PI / 180) * 1.08, a = ang * Math.PI / 180;
    cam.position.set(c.x + Math.sin(a) * d * 0.82, c.y - Math.cos(a) * d * 0.82, c.z + d * 0.45); cam.lookAt(c); ren.render(sc, cam);
    const g = cx.createRadialGradient(T / 2, T * 0.42, T * 0.05, T / 2, T / 2, T * 0.75); g.addColorStop(0, f1); g.addColorStop(1, f2); cx.fillStyle = g; cx.fillRect(0, 0, T, T); cx.drawImage(ren.domElement, 0, 0);
  };
  const fotos = [20, 110, 200, 300].map(a => { cuadro(a); return cv.toDataURL('image/jpeg', 0.9); });
  let video = null;
  try {
    const st = cv.captureStream(30), tipo = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), rec = new MediaRecorder(st, { mimeType: tipo, videoBitsPerSecond: 6e6 }), partes = [];
    rec.ondataavailable = e => e.data.size && partes.push(e.data); const listo = new Promise(res => rec.onstop = res); rec.start();
    const t0 = performance.now(), dur = 6000; await new Promise(res => { const paso = () => { const t = performance.now() - t0; cuadro(20 + t / dur * 360); t < dur ? setTimeout(paso, 33) : res(); }; paso(); });
    rec.stop(); await listo; video = { url: URL.createObjectURL(new Blob(partes, { type: tipo.split(';')[0] })), ext: tipo.includes('mp4') ? 'mp4' : 'webm' };
  } catch { }
  geo0.dispose(); if (geo !== geo0) geo.dispose(); mat.dispose(); piso.geometry.dispose(); ren.dispose(); ren.forceContextLoss?.();
  const nom = String(u.nombre || 'pieza').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-');
  const dl = document.createElement('dialog'); dl.className = 'orca-visor orca-fotos';
  dl.innerHTML = `<b>📸 ${esc(u.nombre)}</b><p class="note" style="margin:4px 0">Dibujadas desde el modelo 3D, listas para publicar (1080 × 1080). Tocá una para bajarla.</p>
    <div class="orca-fgrid">${fotos.map((f, i) => `<a href="${f}" download="${nom}-${i + 1}.jpg"><img src="${f}" alt=""></a>`).join('')}</div>
    ${video ? `<video src="${video.url}" autoplay loop muted playsinline></video><a class="btn ghost sm" href="${video.url}" download="${nom}-360.${video.ext}">⬇ Video que gira (${video.ext.toUpperCase()})</a>` : ''}
    <div class="asi-bar" style="justify-content:flex-end"><button type="button" class="btn sm" data-cerrar>Cerrar</button></div>`;
  document.body.appendChild(dl); dl.querySelector('[data-cerrar]').onclick = () => { dl.close(); dl.remove(); }; dl.addEventListener('close', () => dl.remove()); dl.showModal();
}
/* --- precio comparado con lo que más se vende en Mercado Libre --- */
async function orcaML(u) {
  const def = (ORCA.exp?.base === u.id && ORCA.exp.r.tipo) || String(u.nombre || '').replace(/[_+\-]+/g, ' ').replace(/\b(3mf|stl)\b/ig, '').trim();
  const r = await formDialog('📊 Comparar con Mercado Libre', [{ k: 'q', label: '¿Cómo lo buscaría la gente? (2 a 4 palabras)', v: def }]); if (!r || !String(r.q).trim()) return;
  return orcaTarea('Mirando Mercado Libre…', async () => {
    const d = await mlPost('masvendidos', { clave: mlClave(), q: String(r.q).trim() + ' impreso 3d' });
    const pv = orcaPrecio(u), ps = (d.top || []).map(x => +x.precio).filter(x => x > 0).sort((a, b) => a - b);
    ORCA.ml = { base: u.id, q: r.q, d, ps, pv };
    if (d.ok && ps.length) { const med = ps[ps.length >> 1]; asiHablar(`En ${d.catNombre || 'esa categoría'} los más vendidos están entre ${money(ps[0])} y ${money(ps.at(-1))}, con un precio medio de ${money(med)}. ${pv ? (pv < med * 0.8 ? 'Estás cobrando bastante menos: podrías subir.' : pv > med * 1.25 ? 'Estás por encima: fijate que se justifique.' : 'Estás en precio.') : ''}`); }
  });
}
function orcaMLHTML(m) {
  const d = m.d, ps = m.ps, med = ps.length ? ps[ps.length >> 1] : 0;
  if (!d.ok) return `<div class="orca-sub"><b>📊 Mercado Libre</b><p class="note" style="margin:4px 0">${d.sinPermiso ? 'Mercado Libre no deja ver los más vendidos de esa categoría sin tu cuenta: conectala en <b>Vender → Mercado Libre</b> y probá de nuevo.' : esc(d.error || 'No pude consultar Mercado Libre.')}</p></div>`;
  const pos = m.pv && med ? Math.round((m.pv / med - 1) * 100) : null;
  return `<div class="orca-sub"><b>📊 «${esc(m.q)}» en Mercado Libre</b> <small class="note">${esc(d.catNombre || '')}</small>
    ${ps.length ? `<div class="orca-kv"><span>Más barato<b>${money(ps[0])}</b></span><span>Precio medio<b>${money(med)}</b></span><span>Más caro<b>${money(ps.at(-1))}</b></span>${m.pv ? `<span>Tu precio sugerido<b>${money(m.pv)}</b></span>` : ''}</div>
    ${pos != null ? `<p style="margin:4px 0">${pos < -20 ? `💡 Estás un ${-pos}% por debajo del precio medio: podrías cobrar más.` : pos > 25 ? `⚠ Estás un ${pos}% por encima: que se note la diferencia (calidad, colores, personalizado).` : `✅ Estás en precio (${pos >= 0 ? '+' : ''}${pos}% del medio).`}</p>` : ''}` : '<p class="note">No encontré precios en esa categoría.</p>'}
    <details><summary class="note">Ver los ${(d.top || []).length} más vendidos</summary>${(d.top || []).map(x => `<p style="margin:3px 0;font-size:12.5px">${x.pos}. <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titulo)}</a> · ${x.precio ? money(x.precio) : '—'}</p>`).join('')}</details>
    <p class="note" style="margin:4px 0 0">Son los más vendidos de toda la categoría (no solo impresos en 3D): tomalo como referencia. Al publicar, Mercado Libre cobra su comisión aparte.</p></div>`;
}
/* --- cotizar desde la foto que manda el cliente: busca modelos parecidos con gramos y horas publicados --- */
async function orcaFotoCot() {
  const r = await formDialog('📷 Cotizar desde una foto', [{ k: 'foto', label: 'La foto que te mandó el cliente', t: 'img', v: '' }, { k: 'nota', label: '¿Qué te pidió? (tamaño, colores, cantidad; opcional)', t: 'area', v: '' }]);
  if (!r?.foto) return;
  const F = ORCA.fcot = { img: r.foto, nota: r.nota || '', estado: 'Mirando la foto…', items: [], texto: '', consulta: '', lectura: null }; orcaPintar();
  try {
    const d = await (await fetch(ASI_URL + '?modo=preguntar', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' },
      body: JSON.stringify({ texto: `Un cliente quiere que le imprima lo de la foto${r.nota ? ' (' + String(r.nota).slice(0, 300) + ')' : ''}. Decí qué es en una oración, cómo lo imprimirías en la U1 y pasalo a presupuesto: accion «presupuesto» con tu estimación de gramos y minutos, y SIEMPRE una tarea «buscar_modelo» con 2 a 4 palabras en inglés para encontrar modelos parecidos en MakerWorld o Printables. En el texto no digas que lo pasaste a ninguna pantalla: la app muestra los números al lado.`, imagen: r.foto, foto: true, personaje: ASI.pers }) })).json();
    if (!d.ok) throw new Error(d.error || 'Jarvis no respondió');
    F.texto = d.texto; F.lectura = d.lectura; F.consulta = (d.tareas || []).find(t => t.tipo === 'buscar_modelo')?.consulta || ''; asiHablar(d.texto);
    if (F.consulta) {
      F.estado = `Buscando «${F.consulta}»…`; orcaPintar();
      const res = (await b3dLlamar(b3dTerminos(F.consulta), 'all', 'principal')).resultados || [];
      const cand = res.filter(m => B3D_FICHA.includes(m.repo) && b3dIdFicha(m)).slice(0, 6);
      F.estado = 'Leyendo gramos y horas publicados…'; orcaPintar();
      const fichas = await Promise.all(cand.map(m => b3dFicha(m).catch(() => null)));
      F.items = cand.map((m, i) => { const f = fichas[i], k = b3dPerfilIdx(f, m.repo); if (k < 0) return null; const a = b3dAdaptar(f.p[k], m.repo); return { m, g: a.gramos, h: a.horas, perfil: f.p[k].titulo || '', origen: a.origen.nombre, precio: b3dCalc(a.gramos, a.horas).unit }; }).filter(Boolean).slice(0, 4);
    }
    F.estado = '';
  } catch (e) { F.estado = ''; F.err = e.message; }
  orcaPintar();
}
function orcaFotoCotHTML(F) {
  const L = F.lectura;
  return `<div class="orca-sub orca-fcot"><div class="asi-bar" style="justify-content:space-between"><b>📷 Cotización desde la foto</b><button type="button" class="btn ghost sm" data-orcafcotx>✕</button></div>
    <div style="display:flex;gap:10px;align-items:flex-start"><img src="${F.img}" alt="" class="orca-th"><div style="flex:1">${F.texto ? `<p style="margin:0 0 4px">${esc(F.texto)}</p>` : ''}${F.estado ? `<p class="note">⏳ ${esc(F.estado)}</p>` : ''}${F.err ? `<p class="note" style="color:#e63946">${esc(F.err)}</p>` : ''}
    ${L && L.gramos ? `<p class="note" style="margin:0">Estimación a ojo de Jarvis: ${L.gramos} g · ${orcaMinTxt(L.minutos)} · ${money(b3dCalc(L.gramos, L.minutos / 60).unit)} <button type="button" class="btn ghost sm" data-orcafcotu="-1">Al Cotizador</button></p>` : ''}</div></div>
    ${F.items.length ? `<p class="note" style="margin:6px 0 2px">Modelos parecidos con gramos y horas <b>publicados por sus autores</b> (adaptados a la U1):</p>${F.items.map((x, i) => `<div class="orca-fit">${x.m.img ? `<img src="${esc(x.m.img)}" alt="" loading="lazy">` : ''}<span><a href="${esc(x.m.url)}" target="_blank" rel="noopener">${esc(x.m.titulo)}</a><small>${esc(x.m.repo)} · ${x.g} g · ${b3dHoras(x.h)} · <b>${money(x.precio)}</b></small></span><button type="button" class="btn ghost sm" data-orcafcotu="${i}">Al Cotizador</button></div>`).join('')}
      <p class="note" style="margin:4px 0 0">Si el cliente lo quiere de otro tamaño, bajá el modelo, laminalo acá con Orca y te doy el número exacto.</p>` : F.estado || !F.consulta ? '' : '<p class="note">No encontré modelos con perfiles publicados; usá la estimación de Jarvis o buscá en Buscar 3D.</p>'}</div>`;
}
/* --- tandas: pedidos agrupados por material y color, de a 4 colores (los 4 cabezales de la U1) --- */
const ASI_COLORES = ['negro', 'blanco', 'rojo', 'azul', 'verde', 'amarillo', 'naranja', 'rosa', 'violeta', 'lila', 'gris', 'dorado', 'plateado', 'marrón', 'celeste', 'transparente', 'beige', 'fucsia', 'turquesa'];
function asiTandas(P) {
  const filas = P.filas.filter(f => !printing(f.o)); if (filas.length < 2) return null;
  const nrm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clave = o => { const t = nrm(o.producto + ' ' + (o.notas || '')), mat = (t.match(/\b(petg|abs|asa|tpu|pctg|pla)\b/) || [])[1] || 'pla', cols = ASI_COLORES.filter(c => t.includes(nrm(c))); return { mat: mat.toUpperCase(), cols: cols.length ? cols : ['sin color'] }; };
  const grupos = new Map();
  for (const f of filas) { const k = clave(f.o); const g = grupos.get(k.mat) || { mat: k.mat, filas: [] }; g.filas.push(f); grupos.set(k.mat, g); }
  const cargas = [];
  for (const g of [...grupos.values()].sort((a, b) => (a.filas[0].o.entrega || '9999').localeCompare(b.filas[0].o.entrega || '9999'))) {
    const porCol = new Map(); for (const f of g.filas) for (const c of clave(f.o).cols) { if (!porCol.has(c)) porCol.set(c, []); porCol.get(c).push(f); }
    const cols = [...porCol.keys()].sort((a, b) => (porCol.get(a)[0].o.entrega || '9999').localeCompare(porCol.get(b)[0].o.entrega || '9999'));
    const vistos = new Set();
    for (let i = 0; i < cols.length; i += 4) { const cs = cols.slice(i, i + 4), fs = [...new Set(cs.flatMap(c => porCol.get(c)))].filter(f => !vistos.has(f)); fs.forEach(f => vistos.add(f)); if (!fs.length) continue; cargas.push({ mat: g.mat, cols: cs, filas: fs, h: fs.reduce((t, f) => t + f.h, 0), entrega: fs.map(f => f.o.entrega).filter(Boolean).sort()[0] || '' }); }
  }
  const cambiosFecha = filas.reduce((t, f, i) => t + (i && JSON.stringify(clave(f.o)) !== JSON.stringify(clave(filas[i - 1].o)) ? 1 : 0), 0);
  return { cargas, cambiosFecha };
}
function asiTandasHTML(P) {
  const T = asiTandas(P); if (!T || !T.cargas.length) return '';
  const d = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
  return `<details class="asi-tandas"${T.cargas.length > 1 ? ' open' : ''}><summary><b>🎨 Tandas por material y color</b> <small class="note">${T.cargas.length} carga${T.cargas.length > 1 ? 's' : ''} de filamento${T.cambiosFecha > T.cargas.length - 1 ? ` en vez de ${T.cambiosFecha + 1} cambios imprimiendo por fecha` : ''}</small></summary>
    ${T.cargas.map((c, i) => `<p style="margin:5px 0"><b>${i + 1}. ${esc(c.mat)} · ${c.cols.map(x => esc(x)).join(', ')}</b> <small class="note">(${c.cols.length > 1 ? 'un color por cabezal' : 'un cabezal'}${c.h ? ' · ' + orcaMinTxt(c.h * 60) : ''}${c.entrega ? ' · primera entrega ' + d(c.entrega) : ''})</small><br><small>${c.filas.map(f => `${esc(f.o.producto)} — ${esc(f.o.cliente || '')}`).join(' · ')}</small></p>`).join('')}
    <p class="note" style="margin:4px 0 0">Saco el color y el material de lo que escribiste en el producto y en las notas del pedido. Con la U1 cargás hasta 4 colores a la vez: así cambiás menos de carrete.</p></details>`;
}
/* --- colores para los 4 cabezales, con los carretes que hay --- */
const orcaRGB = h => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const orcaDist = (a, b) => { const x = orcaRGB(a), y = orcaRGB(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
function orcaColHTML(u) {
  const cols = u.colores_hex, sp = (store.get('spools') || []).filter(s => /^#[0-9a-f]{6}/i.test(s.color || '') && (s.resto || 0) > 20), usados = new Set();
  const sw = c => `<i class="orca-sw" style="background:${esc(c)}"></i>`;
  let junta = '';
  if (cols.length > 4) {
    const pares = []; for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) pares.push([orcaDist(cols[i], cols[j]), cols[i], cols[j]]);
    junta = `<p class="note" style="margin:4px 0">Tiene ${cols.length} colores y la U1 tiene 4 cabezales. Los más parecidos para juntar en uno: ${pares.sort((a, b) => a[0] - b[0]).slice(0, cols.length - 4).map(([, a, b]) => sw(a) + '+' + sw(b)).join(' · ')}</p>`;
  }
  const filas = cols.slice(0, 4).map((c, i) => {
    const mat = String(u.cfg?.material || 'PLA').split(' ')[0].toUpperCase(), otro = s => !String(s.material || '').toUpperCase().startsWith(mat);
    const op = sp.filter(s => !usados.has(s.id)).map(s => [orcaDist(c, s.color), s]).filter(x => x[0] < 110).sort((a, b) => a[0] + (otro(a[1]) ? 200 : 0) - b[0] - (otro(b[1]) ? 200 : 0))[0];
    if (op && op[0] < 110) usados.add(op[1].id);
    return `<tr><td>Cabezal ${i + 1}</td><td>${sw(c)}</td><td>${op && op[0] < 110 ? `${sw(op[1].color)} ${esc(`${op[1].material || ''} ${op[1].nombre || ''}`.trim())} <small>(quedan ${Math.round(op[1].resto)} g${op[0] > 60 ? ', parecido' : ''})${otro(op[1]) ? ` · ⚠ es ${esc(op[1].material)}, no ${esc(mat)}` : ''}</small>` : '<small>No tenés un carrete parecido: usá otro color o comprá uno.</small>'}</td></tr>`;
  }).join('');
  return `<div class="orca-sub"><b>🎨 Qué carrete va en cada cabezal</b>${junta}<table class="orca-tb">${filas}</table><p class="note" style="margin:4px 0 0">Lo elijo por el color que cargaste en Filamentos; revisá que alcance para la pieza (${u.gramos} g en total).</p></div>`;
}
/* --- piezas que no entran en la cama --- */
function orcaNoEntraHTML(m, id) {
  const t = (m && m.tamano_mm) || [], mx = Math.max(...t, 0); if (mx <= 270) return '';
  const pc = Math.floor(265 / mx * 100), partes = Math.ceil(mx / 260);
  return `<div class="orca-sub"><b>📏 No entra en la cama</b><p class="note" style="margin:4px 0">Mide ${t.join(' × ')} mm y la U1 imprime hasta 270 × 270 × 270 mm. Dos caminos: achicarla al ${pc}%, o partirla en ${partes} partes en Orca (herramienta <b>Cortar</b>, tecla C; conviene cortar en una zona plana y pegar con cianoacrilato, o agregar «conectores» de encastre).</p>
    <div class="asi-bar"><button type="button" class="btn acc sm" data-orcaesc="${pc}" data-id="${esc(id)}"${ORCA.ocupado ? ' disabled' : ''}>Achicar al ${pc}%</button><button type="button" class="btn ghost sm" data-orcaab="${esc(id)}">✂ Abrir en Orca para partirla</button></div></div>`;
}
/* --- lo que el taller aprendió: cómo salió cada impresión --- */
const orcaNotas = () => store.get('orcaNotas') || [];
function orcaExperiencia() {
  return orcaNotas().slice(-10).map(n => `«${n.nombre}» (${n.tipo ? n.tipo + ', ' : ''}${n.perfil}): ${n.ok ? 'salió bien' : 'salió con fallas'}${n.nota ? ' — ' + n.nota : ''}`).join('; ');
}
function orcaStock() {
  return (store.get('spools') || []).filter(s => (s.resto || 0) > 20).slice(0, 15).map(s => `${s.material || '?'} ${s.nombre || s.color || ''} (${Math.round(s.resto)} g${s.temp ? ', calibrado a ' + s.temp + ' °C' : ''})`.replace(/\s+/g, ' ')).join(', ');
}
const orcaHash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
/* --- experto en impresión y laminado (Gemini, con los datos reales de Orca) --- */
const ORCA_USOS = { estetica: ['decorativa (estética)', 'Decorativa o para exhibir: priorizar la estética'], funcional: ['funcional (medidas, encastres)', 'Pieza funcional: que cumpla su función y las medidas sean exactas'],
  resistente: ['que aguante (resistencia)', 'Tiene que aguantar esfuerzo, peso o golpes: priorizar la resistencia'], ahorro: ['económica (ahorro)', 'Para vender barato o en cantidad, o prototipo: priorizar el ahorro de material y tiempo'] };
const ORCA_AJ = { layer_height: 'altura de capa', wall_loops: 'perímetros', top_shell_layers: 'capas superiores', bottom_shell_layers: 'capas inferiores', sparse_infill_density: 'relleno', sparse_infill_pattern: 'patrón de relleno',
  enable_support: 'soportes', support_type: 'tipo de soporte', support_threshold_angle: 'ángulo umbral de soporte', brim_type: 'borde', brim_width: 'ancho del borde', nozzle_temperature: 'temperatura de boquilla', hot_plate_temp: 'cama (PEI liso)',
  textured_plate_temp: 'cama (texturada)', curr_bed_type: 'tipo de cama', outer_wall_speed: 'velocidad pared exterior', filament_type: 'filamento', seam_position: 'costura', ironing_type: 'planchado', print_settings_id: 'perfil de calidad', alto_impreso_mm: 'alto de la pieza ya acomodada en la placa (mm)', capas: 'capas' };
function orcaDatosExperto(u) {
  const m = u.medidas || {}, c = u.cfg || {}, L = [`Modelo: «${u.nombre}»${u.copias > 1 ? ` (${u.copias} copias)` : ''}.`, `Laminado: ${u.perfil || ''}. Resultado: ${u.gramos} g, ${orcaMinTxt(u.minutos)}, ${u.placas || 1} placa(s)${u.colores > 1 ? `, ${u.colores} colores` : ''}.`,
    `Elegido en la app: material ${c.fil_propio || c.material || 'PLA'}, capa ${c.proc_propio || c.capa || '0.20'}, relleno ${c.relleno ? c.relleno + '%' : 'del perfil'}, soportes ${c.soportes === '1' ? 'sí' : c.soportes === '0' ? 'no' : 'del perfil'}, borde ${c.brim === '1' ? 'sí' : c.brim === '0' ? 'no' : 'del perfil'}, orientación ${c.orientar === '1' ? 'automática de Orca' : 'como viene el archivo'}${c.paredes ? `, ${c.paredes} paredes` : ''}${c.patron ? `, patrón ${c.patron}` : ''}${c.planchado === '1' ? ', con planchado' : ''}.`];
  if (m.tamano_mm) L.push(`Medidas tal como viene el archivo: ${m.tamano_mm.join(' × ')} mm (ancho × fondo × alto), volumen ${m.volumen_cm3} cm³, superficie apoyada en la cama ${m.apoyo_cama_mm2} mm², ${m.voladizos_pct}% de la superficie es voladizo de más de 45°, alto ${m.alto_sobre_base} veces el lado menor de la base, ${m.triangulos} triángulos.`);
  if (u.aviso) L.push('Aviso del laminado: ' + u.aviso);
  const a = u.ajustes || {}, aj = Object.keys(ORCA_AJ).filter(k => a[k] != null).map(k => `${ORCA_AJ[k]}: ${a[k]}`); if (aj.length) L.push('Ajustes que usó Orca: ' + aj.join('; ') + '.');
  const rv = orcaRiesgos(u); if (rv.length) L.push('Revisión automática: ' + rv.map(x => x[1]).join(' '));
  const st = orcaStock(); if (st) L.push('Filamentos que hay en el taller (preferí estos; si recomendás otro material, decí que hay que comprarlo): ' + st + '.');
  const ca = Object.entries(orcaCalib()); if (ca.length) L.push('Temperaturas calibradas en el taller con torre: ' + ca.map(([m, x]) => `${m} ${[x.temp ? x.temp + ' °C' : '', x.retr != null ? 'retracción ' + x.retr + ' mm' : ''].filter(Boolean).join(', ')}`).join('; ') + '.');
  const F = orcaFactor(); if (F.usa) L.push(`La U1 del taller tarda en realidad ${Math.round(F.f * 100)}% de lo que estima Orca (medido en ${F.n} impresiones).`);
  const ex = orcaExperiencia(); if (ex) L.push('Cómo salieron impresiones anteriores en este taller (aprendé de esto): ' + ex + '.');
  return L.join('\n');
}
async function orcaExperto(u, pregunta = '', foto = '') {
  const uso = (ORCA_USOS[orcaCfg().uso] || [])[1] || '', datos = orcaDatosExperto(u) + (u.vistas ? '\nLa imagen del modelo son 4 vistas tal como viene en el archivo (perspectiva, frente, costado y desde abajo): en ROJO las caras en voladizo de más de 45° sin apoyo (necesitan soporte o reorientar), en AZUL lo que apoya en la cama y en naranja el resto. El mapa no tiene en cuenta si Orca la gira.' : '') + (u.mapa ? `\nMapa de voladizos calculado: ${u.mapa.voladizo}% de la superficie en rojo, ${u.mapa.cama} mm² apoyados en la cama.` : ''), clave = orcaHash(datos.replace(/«[^»]*»: (salió|Revisión)[^;]*/g, '') + '|' + uso + '|' + pregunta);
  const cache = store.get('orcaExpCache') || {}, hit = cache[clave];
  if (!foto && hit && Date.now() - hit.t < 7 * 864e5) return { ...hit.r, guardada: true };
  const r = await fetch(ASI_URL + '?modo=experto', { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' }, body: JSON.stringify({ datos, imagen: u.vistas || u.thumb || '', foto, uso, pregunta, personaje: ASI.pers }) });
  const d = await r.json().catch(() => ({ ok: false, error: 'Respuesta inválida (' + r.status + ')' }));
  if (!d.ok) throw new Error(d.error || 'El experto no respondió'); if (ASI.estado) ASI.estado.usadas = d.usadas;
  if (!foto) cache[clave] = { t: Date.now(), r: d }; store.set('orcaExpCache', Object.fromEntries(Object.entries(cache).sort((a, b) => b[1].t - a[1].t).slice(0, 25))); return d;
}
const orcaExpCfg = a => ({ capa: a.capa, relleno: String(a.relleno), paredes: String(a.paredes), patron: a.patron, planchado: a.planchado === 'si' ? '1' : '0', soportes: a.soportes === 'si' ? '1' : '0', brim: a.brim === 'si' ? '1' : '0', material: a.material, orientar: a.orientar === 'si' ? '1' : '', proc_propio: '', fil_propio: '' });
function orcaExpHTML(e, u) {
  const r = e.r, a = r.ajustes, c = u.cfg || {}, col = { bajo: '#2a9d8f', medio: '#e9a23b', alto: '#e63946' }[r.riesgo];
  const cam = [['Capa', c.proc_propio || c.capa, a.capa + ' mm'], ['Relleno', c.relleno ? c.relleno + '%' : 'perfil', a.relleno + '%'], ['Soportes', { 1: 'sí', 0: 'no' }[c.soportes] || 'perfil', a.soportes], ['Borde', { 1: 'sí', 0: 'no' }[c.brim] || 'perfil', a.brim], ['Material', c.fil_propio || c.material, a.material], ['Orientar', c.orientar === '1' ? 'sí' : 'no', a.orientar], ['Paredes', c.paredes || 'perfil', a.paredes], ['Patrón de relleno', c.patron || 'perfil', a.patron], ['Planchado', { 1: 'sí', 0: 'no' }[c.planchado] || 'perfil', a.planchado]];
  const pr = r.prioridades || {}, barras = [['estetica', '✨ Estética', '#c77dff'], ['funcionalidad', '🔧 Funcionalidad', '#4895ef'], ['resistencia', '💪 Resistencia', '#e76f51'], ['ahorro', '💰 Ahorro', '#2a9d8f']];
  return `<div class="orca-sub orca-exp"><b>🎓 El experto opina</b> <span class="orca-riesgo" style="background:${col}">riesgo ${esc(r.riesgo)}</span>${r.guardada ? ' <small class="note">(respuesta guardada: no gastó consulta)</small>' : ''}
    ${r.tipo ? `<p class="orca-tipo"><b>${esc(r.tipo)}</b> · ${esc(r.uso)}${r.uso_deducido ? ' <small>(lo deduje; si es otro uso, elegilo arriba en «¿para qué es?»)</small>' : ''}</p>
    <div class="orca-prio">${barras.map(([k, t, col]) => `<span><small>${t} <b>${pr[k] || 0}%</b></small><i><em style="width:${pr[k] || 0}%;background:${col}"></em></i></span>`).join('')}</div>` : ''}
    <p style="margin:6px 0">${esc(r.texto)}</p>${r.puntos.length ? `<ul>${r.puntos.map(p => `<li><b>${esc(p.tema)}:</b> ${esc(p.consejo)}</li>`).join('')}</ul>` : ''}
    ${e.antes ? `<p class="note" style="margin:4px 0">Con lo que recomendó: <b>${u.gramos} g · ${orcaMinTxt(u.minutos)}${orcaPrecio(u) ? ' · ' + money(orcaPrecio(u)) : ''}</b> (antes ${e.antes.gramos} g · ${orcaMinTxt(e.antes.minutos)}${e.antes.precio ? ' · ' + money(e.antes.precio) : ''}).</p>` : `<table class="orca-tb"><tr><th></th><th>Ahora</th><th>Recomienda</th></tr>${cam.map(([k, x, y]) => `<tr><td>${k}</td><td>${esc(String(x))}</td><td>${esc(String(y))}</td></tr>`).join('')}</table>
    ${a.por_que ? `<p class="note" style="margin:4px 0">${esc(a.por_que)}</p>` : ''}${ORCA.ok ? `<div class="asi-bar"><button type="button" class="btn acc sm" data-orcaexpap${ORCA.ocupado ? ' disabled' : ''}>✔ Aplicar y laminar de nuevo</button></div>` : ''}`}
    <div class="asi-bar"><input type="text" data-orcaexpq placeholder="Preguntale algo sobre esta pieza…" style="flex:1;min-width:160px"><button type="button" class="btn ghost sm" data-orcaexpp${ORCA.ocupado ? ' disabled' : ''}>Preguntar</button></div></div>`;
}
function orcaGuardarSalio(u, s) {
  if (s) u.salio = { ...s, fecha: asiHoy() }; ORCA.ult = u; store.set('orcaUlt', u);
  store.set('orcaHist', orcaHist().map(x => x.id === u.id ? { ...x, salio: u.salio } : x));
  const n = orcaNotas().filter(x => x.id !== u.id);
  if (s) n.push({ id: u.id, nombre: u.nombre, perfil: u.perfil, tipo: ORCA.exp?.base === u.id ? ORCA.exp.r.tipo : '', ok: s.ok, nota: s.nota, real: s.real || 0, est: u.minutos, fecha: asiHoy() });
  store.set('orcaNotas', n.slice(-30));
}
function orcaPintar() { const b = $('#asistente .asi-orca'); if (b) b.innerHTML = orcaHTML(); }
async function orcaTarea(etq, fn) { ORCA.ocupado = etq; ORCA.err = ''; orcaPintar(); try { return await fn(); } catch (e) { ORCA.err = orcaErr(e); } finally { ORCA.ocupado = ''; orcaPintar(); } }
async function orcaClick(ev) {
  const g = s => ev.target.closest(s), u = ORCA.ult;
  if (g('[data-orcare]')) { ORCA.ok = null; orcaPintar(); await orcaListo(true); return orcaPintar(); }
  if (g('[data-orcacot]') && u) return orcaAlCotizador(u);
  if (g('[data-orcagc]') && u) return orcaGcode(u);
  const a = g('[data-orcaab]'); if (a) return orcaAbrir(a.dataset.orcaab);
  const hb = g('[data-orcah]'); if (hb) { const x = orcaHist().find(y => y.id === hb.dataset.orcah); if (x) { ORCA.ult = x; store.set('orcaUlt', x); orcaPintar(); } return; }
  if (g('[data-orcaplaca]') && u) {
    const r = await formDialog('¿Cuántas unidades?', [{ k: 'n', label: `Unidades de «${u.nombre}» (Orca las acomoda en la placa)`, t: 'num', v: ORCA.placa?.n || 10 }]); const n = Math.min(200, Math.round(+r?.n || 0)); if (!(n > 1)) return;
    return orcaTarea(`Acomodando ${n} en la placa…`, async () => { const d = await orcaRelaminar(u, {}, n); ORCA.placa = { base: u.id, n, d }; const pu = orcaPrecio(d, n);
      asiHablar(`${n} unidades: ${d.placas > 1 ? d.placas + ' placas' : 'una placa'}, ${d.gramos} gramos y ${orcaMinTxt(d.minutos)} en total${pu ? `; unos ${money(pu)} cada una` : ''}.`); });
  }
  if (g('[data-orcaplcot]') && ORCA.placa) return orcaAlCotizador(ORCA.placa.d, ORCA.placa.n);
  if (g('[data-orcaplgc]') && ORCA.placa) return orcaGcode(ORCA.placa.d);
  if (g('[data-orcacmp]') && u) {
    const mats = ['PLA', 'PETG', 'PLA High Speed'], cmp = ORCA.comp = { base: u.id, filas: mats.map(m => ({ material: m, d: !u.cfg?.fil_propio && (u.cfg?.material || 'PLA') === m ? u : null })) };
    return orcaTarea('Comparando materiales…', async () => { for (const f of cmp.filas) if (!f.d) { try { f.d = await orcaRelaminar(u, { material: f.material, fil_propio: '' }); } catch (e) { f.err = orcaErr(e); } orcaPintar(); } });
  }
  if ((g('[data-orcaexp]') || g('[data-orcaexpp]')) && u) {
    const q = g('[data-orcaexpp]') ? ($('#asistente [data-orcaexpq]')?.value || '').trim() : '';
    return orcaTarea('El experto está mirando la pieza…', async () => { const r = await orcaExperto(u, q); ORCA.exp = { base: u.id, r };
      ASI.chat.push({ rol: 'asistente', texto: r.texto }); asiHablar(r.texto); });
  }
  if (g('[data-orcaexpap]') && u && ORCA.exp) {
    const e = ORCA.exp, c = orcaExpCfg(e.r.ajustes);
    return orcaTarea('Laminando con lo que recomendó el experto…', async () => { const d = await orcaRelaminar(u, c, u.copias || 1, true);
      ORCA.exp = { ...e, base: d.id, antes: { gramos: u.gramos, minutos: u.minutos, precio: orcaPrecio(u) } }; ORCA.placa = ORCA.comp = null;
      store.set('orcaCfg', Object.assign(orcaCfg(), c));
      asiHablar(`Listo: con esos ajustes son ${d.gramos} gramos y ${orcaMinTxt(d.minutos)}; antes eran ${u.gramos} gramos y ${orcaMinTxt(u.minutos)}.`); });
  }
  if (g('[data-orcaopt]') && u) {
    let uso = orcaCfg().uso;
    if (!uso) { const r = await formDialog('¿Para qué es la pieza?', [{ k: 'uso', label: 'Busco la forma más barata de imprimirla que cumpla con…', t: 'sel', opts: Object.entries(ORCA_USOS).map(([k, v]) => [k, v[0]]), v: 'funcional' }]); if (!r) return; uso = r.uso; store.set('orcaCfg', Object.assign(orcaCfg(), { uso })); }
    const m = u.medidas || {}, riesgo = u.cfg?.orientar !== '1' && ((u.mapa?.voladizo || m.voladizos_pct || 0) > 3 || (m.alto_sobre_base || 0) >= 3);
    const base = ORCA_OPT[uso] || ORCA_OPT.funcional, cand = [...base, ...(riesgo ? base.map(o => ({ ...o, orientar: '1' })) : [])];
    const v = ORCA.vars = { base: u.id, titulo: `⚙ Optimizado para «${(ORCA_USOS[uso] || [''])[0]}»`, mejor: null, filas: cand.map((o, i) => ({ k: uso, t: `Opción ${i + 1}`, o, d: null })),
      nota: `Probé ${cand.length} combinaciones que cumplen con ${ORCA_OPT_REGLA[uso] || 'el uso'}${riesgo ? ', también dejando que Orca la oriente' : ''}; la ⭐ es la más barata. El precio incluye material y tiempo de máquina.` };
    return orcaTarea(`Optimizando (${cand.length} pruebas)…`, async () => {
      for (const f of v.filas) { try { f.d = await orcaRelaminar(u, f.o); } catch (e) { f.err = orcaErr(e); } orcaPintar(); }
      const ok = v.filas.map((f, i) => [f, i]).filter(([f]) => f.d); if (!ok.length) return;
      const [b, bi] = ok.reduce((a, c) => orcaPrecio(c[0].d) < orcaPrecio(a[0].d) || (orcaPrecio(c[0].d) === orcaPrecio(a[0].d) && c[0].d.minutos < a[0].d.minutos) ? c : a); v.mejor = bi; orcaPintar();
      const dg = u.gramos - b.d.gramos, dm = u.minutos - b.d.minutos;
      asiHablar(`Listo. La mejor es la opción ${bi + 1}: ${b.d.gramos} gramos y ${orcaMinTxt(b.d.minutos)}${dg > 0 || dm > 0 ? `, ${dg > 0 ? dg + ' gramos menos' : ''}${dg > 0 && dm > 0 ? ' y ' : ''}${dm > 0 ? orcaMinTxt(dm) + ' menos' : ''} que ahora` : ''}.`); });
  }
  if (g('[data-orcacal]')) {
    const sp = (store.get('spools') || []), c0 = orcaCfg(), cal0 = orcaCalib()[c0.material] || {};
    const r = await formDialog('🌡 Calibrar con una torre', [{ k: 'tipo', label: 'Qué calibrar', t: 'sel', opts: [['temperatura', '🌡 Temperatura (calidad y unión de capas)'], ['retraccion', '🧵 Retracción (hilos entre partes)']], v: cal0.temp ? 'retraccion' : 'temperatura' },
      { k: 'material', label: 'Material', t: 'sel', opts: ORCA_MATS.map(m => [m, m]), v: c0.material || 'PLA', half: true },
      { k: 'spool', label: 'Carrete (para anotarle el valor)', t: 'sel', opts: [['', '—'], ...sp.map(s => [s.id, `${s.material || ''} ${s.nombre || ''}`.trim()])], v: '', half: true },
      { k: 'desde', label: 'Desde (vacío = lo típico del material)', t: 'num', v: '', half: true }, { k: 'hasta', label: 'Hasta', t: 'num', v: '', half: true }, { k: 'paso', label: 'De a cuánto (°C o mm; vacío = 5 °C o 0,2 mm)', t: 'num', v: '' }]);
    if (!r) return; const T = ORCA_CAL[r.tipo];
    return orcaTarea(`Armando la torre de ${T.nom}…`, async () => {
      const q = new URLSearchParams({ material: r.material, tipo: r.tipo }); for (const k of ['desde', 'hasta', 'paso']) if (r[k]) q.set(k, String(r[k]));
      const ct = orcaCalib()[r.material]; if (r.tipo === 'retraccion' && ct?.temp) q.set('temp', ct.temp);
      const d = orcaPreparar(await (await fetch(`${ORCA_URL}/calibrar?${q}`, { ...ORCA_OPC, method: 'POST' })).json(), `Torre de ${T.nom} ${r.material}`, { ...c0, material: r.material });
      d.calibracion.spool = r.spool || ''; orcaGuardar(d); orcaMiniatura(d).then(() => orcaPintar());
      const B = d.calibracion.bloques, v = b => r.tipo === 'retraccion' ? b.valor : b.temp;
      asiHablar(`Listo, la torre tiene ${B.length} bloques, de ${v(B[0])} a ${v(B.at(-1))} ${r.tipo === 'retraccion' ? 'milímetros' : 'grados'}. Bajá el G-code, imprimila y después mandame una foto.`); });
  }
  if (g('[data-orcacalfoto]') && u?.calibracion) {
    const C = u.calibracion, ret = C.tipo === 'retraccion', T = ORCA_CAL[C.tipo] || ORCA_CAL.temperatura, val = b => ret ? b.valor : b.temp;
    const r = await formDialog('Foto de la torre', [{ k: 'foto', label: 'Sacale una foto de frente, con buena luz, que se vean las columnas y los puentes', t: 'img', v: '' }]); if (!r?.foto) return;
    return orcaTarea('El experto está mirando la torre…', async () => {
      const vals = C.bloques.map(val);
      const x = await orcaExperto(u, ret
        ? `Esto es una TORRE DE RETRACCIÓN de ${C.material} impresa en la U1: ${C.bloques.length} bloques de 10 mm; de ABAJO hacia ARRIBA: ${C.bloques.map(b => `bloque ${b.n} con ${b.valor} mm`).join(', ')}. Cada bloque tiene dos columnas separadas: mirá los HILOS entre ellas. Elegí el valor MÁS CHICO que casi no deja hilos (más retracción de la necesaria puede trabar el filamento o dejar huecos). En el texto decí cuál y por qué en 2 o 3 oraciones, y terminalo con «VALOR ELEGIDO: N» usando uno de esos valores.`
        : `Esto es una TORRE DE TEMPERATURA de ${C.material} impresa en la U1: ${C.bloques.length} bloques de 10 mm; de ABAJO hacia ARRIBA: ${C.bloques.map(b => `bloque ${b.n} a ${b.temp} °C`).join(', ')}. Cada bloque tiene dos columnas (mirá los hilos entre ellas), un puente arriba (que no cuelgue) y caras laterales (capas parejas, brillo, sin granos). Mirá la FOTO y elegí la mejor temperatura: en el texto decí cuál y por qué en 2 o 3 oraciones, y terminalo con «VALOR ELEGIDO: N» usando uno de esos valores.`, r.foto);
      const m = (x.texto || '').match(/(?:ELEGID[OA]):?\s*(\d+(?:[.,]\d+)?)/i), t = m ? +m[1].replace(',', '.') : null;
      C.texto = (x.texto || '').replace(/\s*(VALOR|TEMPERATURA) ELEGID[OA]:?\s*\d+([.,]\d+)?\s*(°C|mm)?\.?\s*$/i, '');
      if (t != null && vals.includes(t)) {
        C.elegida = t; const cal = orcaCalib(); cal[C.material] = { ...(cal[C.material] || {}), [T.k]: t, fecha: asiHoy(), spool: C.spool || cal[C.material]?.spool || '' }; store.set('orcaCalib', cal);
        if (C.spool) store.set('spools', (store.get('spools') || []).map(s => s.id === C.spool ? { ...s, [T.k]: t } : s));
      }
      orcaGuardar(u); asiHablar(C.texto + (C.elegida != null ? ` Guardé ${String(C.elegida).replace('.', ',')} ${ret ? 'milímetros de retracción' : 'grados'} para ${C.material}.` : ' No pude sacar un valor claro de la foto; probá con otra.'));
    });
  }
  if (g('[data-orcafotos]') && u) return orcaTarea('Dibujando las fotos…', () => orcaFotos(u));
  if (g('[data-orcaml]') && u) return orcaML(u);
  if (g('[data-orcafcot]')) return orcaFotoCot();
  if (g('[data-orcafcotx]')) { ORCA.fcot = null; return orcaPintar(); }
  const fu = g('[data-orcafcotu]'); if (fu && ORCA.fcot) { const F = ORCA.fcot, i = +fu.dataset.orcafcotu, x = F.items[i];
    const p = i < 0 ? { nombre: (F.texto || 'Pedido por foto').split(/[.:]/)[0].slice(0, 60), gramos: Math.round(F.lectura.gramos), minutos: F.lectura.minutos, perfil: 'estimación de Jarvis desde la foto', publicado: true }
      : { nombre: x.m.titulo, gramos: x.g, minutos: Math.round(x.h * 60), perfil: `perfil publicado en ${x.m.repo} (${x.origen}) · ${x.m.url}`, publicado: true };
    return orcaAlCotizador(p); }
  const es = g('[data-orcaesc]'); if (es) {
    const id = es.dataset.id, pc = es.dataset.orcaesc, base = ORCA.noEntra?.id === id ? { id, nombre: ORCA.noEntra.nombre, cfg: ORCA.noEntra.cfg } : u && u.id === id ? u : null; if (!base) return;
    return orcaTarea(`Achicándola al ${pc}%…`, async () => { const d = await orcaRelaminar(base, { escala: pc }, 1, true); ORCA.noEntra = null; orcaMiniatura(d).then(() => orcaPintar()); asiHablar(`Listo, al ${pc} por ciento entra: ${d.gramos} gramos y ${orcaMinTxt(d.minutos)}.`); });
  }
  if (g('[data-orcavar]') && u) {
    const v = ORCA.vars = { base: u.id, filas: ORCA_VAR.map(([k, t, o]) => ({ k, t, o, d: null })) };
    return orcaTarea('Laminando 4 variantes…', async () => { for (const f of v.filas) { try { f.d = await orcaRelaminar(u, f.o); } catch (e) { f.err = orcaErr(e); } orcaPintar(); }
      const ok = v.filas.filter(f => f.d); if (ok.length) { const ba = ok.reduce((a, b) => a.d.gramos <= b.d.gramos ? a : b), rp = ok.reduce((a, b) => a.d.minutos <= b.d.minutos ? a : b);
        asiHablar(`Listo. La más económica es ${ba.t.replace(/^\S+ /, '')} con ${ba.d.gramos} gramos, y la más rápida ${rp.t.replace(/^\S+ /, '')} con ${orcaMinTxt(rp.d.minutos)}.`); } });
  }
  const vu = g('[data-orcavaru]'); if (vu && ORCA.vars) { const f = ORCA.vars.filas[+vu.dataset.orcavaru]; if (f?.d) { orcaGuardar(f.d); store.set('orcaCfg', Object.assign(orcaCfg(), f.o)); ORCA.vars = null; orcaPintar(); toast(`Ahora uso la variante ${f.t}`); } return; }
  if (g('[data-orcav3d]') && u) return orcaVisor(u);
  const sb = g('[data-orcasal]'); if (sb && u) {
    ev.preventDefault(); const v = sb.dataset.orcasal;
    if (v === 'x') { delete u.salio; orcaGuardarSalio(u, null); return orcaPintar(); }
    let nota = '', foto = '', real = 0;
    if (v === '1') { const r = await formDialog('¡Bien! ¿Cuánto tardó de verdad?', [{ k: 'h', label: `Horas (Orca estimó ${orcaMinTxt(u.minutos)}; si no sabés, dejalo vacío)`, t: 'num', v: '', half: true }, { k: 'm', label: 'Minutos', t: 'num', v: '', half: true }]); if (!r) return; real = Math.round((+r.h || 0) * 60 + (+r.m || 0)); }
    if (v === '0') { const r = await formDialog('¿Qué falló?', [{ k: 'nota', label: 'Contale al experto qué pasó (se despegó, hilos, capas corridas, quedó débil…)', t: 'area', v: '' }, { k: 'foto', label: 'Foto de la pieza (opcional): el experto la mira y te dice qué falló y qué cambiar', t: 'img', v: '' }]); if (!r) return; nota = String(r.nota || '').trim().slice(0, 200); foto = r.foto || ''; }
    orcaGuardarSalio(u, { ok: v === '1', nota, real }); orcaPintar(); toast(v === '1' ? (real ? `Anotado: tardó ${orcaMinTxt(real)} (Orca estimó ${orcaMinTxt(u.minutos)}) 👍` : 'Anotado: salió bien 👍') : 'Anotado: el experto lo va a tener en cuenta');
    if (foto) return orcaTarea('El experto está mirando la foto…', async () => { const r = await orcaExperto(u, `La pieza salió con fallas${nota ? ': ' + nota : ''}. Te mando una FOTO de cómo salió: decí qué falla ves, la causa más probable y qué cambiar para la próxima.`, foto); ORCA.exp = { base: u.id, r };
      if (r.texto) { const n = orcaNotas(), k = n.findIndex(x => x.id === u.id); if (k >= 0) { n[k].nota = (n[k].nota ? n[k].nota + '. ' : '') + 'Diagnóstico de la foto: ' + r.texto.slice(0, 220); store.set('orcaNotas', n); } }
      ASI.chat.push({ rol: 'asistente', texto: r.texto }); asiHablar(r.texto); });
    if (v === '0' && nota) asiHablar('Anotado. La próxima vez que consultes al experto lo va a tener en cuenta.'); return;
  }
  const cu = g('[data-orcacmpu]'); if (cu && ORCA.comp) { const f = ORCA.comp.filas[+cu.dataset.orcacmpu]; if (f?.d) { orcaGuardar(f.d); ORCA.comp = null; orcaPintar(); toast(`Ahora uso el laminado en ${f.material}`); } }
}
function orcaAlCotizador(u, n = 1) { // suma una línea al presupuesto en curso, con los números del laminado
  const mr = u.publicado ? u.minutos : orcaMinReal(u.minutos); COT.lineas.push(cotLinea({ tipo: 'archivo', medido: true, nombre: u.nombre, cant: n, total: n > 1, gramos: u.gramos, horas: Math.floor(mr / 60), mins: mr % 60, cambios: u.cambios || 0, notas: `Laminado con Orca · ${u.perfil}${n > 1 ? ` · ${n} unidades en ${u.placas} placa${u.placas > 1 ? 's' : ''}` : ''}` }));
  cotGuardarBorrador(); cotTab = 'nuevo'; location.hash = '#/quote'; window.focus(); toast(`Sumé «${u.nombre}»${n > 1 ? ` × ${n}` : ''} al presupuesto`);
}
async function orcaCambio(ev) {
  const t = ev.target;
  if (t.dataset.orcak) { store.set('orcaCfg', Object.assign(orcaCfg(), { [t.dataset.orcak]: t.value })); if (['proc_propio', 'fil_propio'].includes(t.dataset.orcak)) orcaPintar(); return; }
  if (t.dataset.orcaf !== undefined && t.files[0]) {
    const f = t.files[0]; ORCA.placa = ORCA.comp = null;
    const d = await orcaTarea('Laminando…', () => orcaLaminar(f)); if (!d) return;
    const pv = orcaPrecio(d), txt = `Laminé «${d.nombre}» con Orca: ${d.gramos} gramos y ${orcaMinTxt(d.minutos)} de impresión${pv ? `; con tus costos, cobralo unos ${money(pv)}` : ''}.${d.aviso ? ' Ojo: ' + d.aviso : ''}`;
    ASI.chat.push({ rol: 'asistente', texto: txt, lectura: { nombre: d.nombre, gramos: d.gramos, minutos: d.minutos } }); asiRefrescar(); asiHablar(txt);
  }
}

/* --- medir con Orca los pedidos y el catálogo --- */
async function orcaMedirPedido(id) {
  if (!(await orcaListo(true))) return toast('Prendé el ayudante de Orca en esta PC para medir el pedido', true);
  const o0 = (store.get('orders') || []).find(x => x.id === id); if (!o0) return;
  const f = await orcaElegir(); if (!f) return; const n = Math.max(1, Math.min(200, Math.round(+o0.cant || 1)));
  toast(`Laminando «${o0.producto}»${n > 1 ? ` × ${n}` : ''} con Orca…`);
  try {
    let d = await orcaLaminar(f); if (n > 1) d = await orcaRelaminar(d, {}, n);
    const l = store.get('orders') || [], o = l.find(x => x.id === id); if (!o) return;
    o.gramos = d.gramos; o.horas = Math.max(0.1, Math.round(d.minutos / 6) / 10); o.orca = { perfil: d.perfil, fecha: d.fecha, placas: d.placas || 1 };
    saveList('orders', l); toast(`«${o.producto}»: ${d.gramos} g y ${orcaMinTxt(d.minutos)}${n > 1 ? ` para las ${n} unidades` : ''}. Al marcarlo impreso te propongo descontar esos gramos.`);
    if (location.hash.startsWith('#/orders')) renderOrders();
  } catch (e) { toast(orcaErr(e), true); }
}
async function orcaMedirCatalogo() {
  if (!(await orcaListo(true))) return toast('Prendé el ayudante de Orca en esta PC para medir el catálogo', true);
  let d = $('#orcaCatDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="orcaCatDlg" class="b3dlg mldlg"></dialog>'); d = $('#orcaCatDlg'); }
  const pinta = () => {
    const cat = (store.get('catalog') || []).slice().sort((a, b) => (+a.gramos > 0 && +a.horas > 0) - (+b.gramos > 0 && +b.horas > 0) || a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 4px">📐 Medir el catálogo con Orca</h3><p class="note" style="margin:0 0 8px">Elegí el archivo de cada producto: Orca lo lamina con ${esc(orcaCfg().material)} y guarda los gramos y el tiempo reales. Arriba están los que todavía no tienen medidas.</p>
      <label class="note" style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><input type="checkbox" id="orcaCatPr"${store.get('orcaCatPrecio') ? ' checked' : ''}> Cambiar también el precio por el sugerido con Mis costos</label>
      <div class="orca-cat">${cat.map(p => { const ok = +p.gramos > 0 && +p.horas > 0; return `<div><span><b>${esc(p.nombre)}</b><small>${ok ? `${Math.round(+p.gramos)} g · ${orcaMinTxt(+p.horas * 60)}` : 'sin medir'} · ${money(+p.precio || 0)}</small></span><button type="button" class="btn ${ok ? 'ghost' : 'acc'} sm" data-ocm="${esc(p.id)}">${ok ? 'Volver a medir' : '📐 Medir'}</button></div>`; }).join('') || '<p class="note">Tu catálogo está vacío.</p>'}</div>
      <div class="b3cbtn"><button class="btn ghost sm">Cerrar</button></div></form>`;
  };
  d.onchange = e => { if (e.target.id === 'orcaCatPr') store.set('orcaCatPrecio', e.target.checked); };
  d.onclick = async e => {
    const b = e.target.closest('[data-ocm]'); if (!b) return; const f = await orcaElegir(); if (!f) return;
    b.disabled = true; b.textContent = '⏳ Laminando…';
    try {
      const r = await orcaLaminar(f), cat = store.get('catalog') || [], p = cat.find(x => x.id === b.dataset.ocm); if (!p) return;
      p.gramos = r.gramos; p.horas = Math.round(r.minutos / 60 * 100) / 100; if (store.get('orcaCatPrecio')) { const pv = orcaPrecio(r); if (pv) p.precio = pv; }
      saveList('catalog', cat); toast(`«${p.nombre}»: ${r.gramos} g · ${orcaMinTxt(r.minutos)}${store.get('orcaCatPrecio') ? ' · ' + money(p.precio) : ''}`); pinta();
      if (location.hash.startsWith('#/catalog')) renderCatalog();
    } catch (er) { toast(orcaErr(er), true); pinta(); }
  };
  pinta(); d.showModal();
}
const _orcaRO = renderOrders;
renderOrders = function () { // botón 📐 en cada pedido activo
  _orcaRO(); orcaListo().then(ok => { if (!ok) return; document.querySelectorAll('#orders [data-ed]').forEach(b => { if (b.previousElementSibling?.dataset?.orcap) return; const o = (store.get('orders') || []).find(x => x.id === b.dataset.ed); if (!o || ['entregado', 'cancelado'].includes(o.estado)) return; b.insertAdjacentHTML('beforebegin', `<button class="ibtn" data-orcap="${esc(o.id)}" title="${o.orca ? `Medido con Orca: ${Math.round(+o.gramos || 0)} g · ${o.horas} h. Tocá para medir de nuevo` : 'Medir con Orca: gramos y horas reales del pedido'}">📐${o.orca ? '✔' : ''}</button>`); }); });
};
document.addEventListener('click', e => { const b = e.target.closest('#orders [data-orcap]'); if (b) orcaMedirPedido(b.dataset.orcap); });
const _orcaRC = renderCatalog;
renderCatalog = function () {
  _orcaRC(); orcaListo().then(ok => { const h = $('#catalog .hero > div:last-child'); if (!ok || !h || $('#cOrca') || !(store.get('catalog') || []).length) return; h.insertAdjacentHTML('afterbegin', '<button class="btn ghost" id="cOrca" title="Gramos y horas reales de cada producto">📐 Medir con Orca</button>'); $('#cOrca').onclick = orcaMedirCatalogo; });
};

/* ---------- plan de impresión con tiempos reales ---------- */
function asiPlan() {
  const cfg = cotCfg(), hd = Math.max(1, +cfg.hoursDay || 10), prs = printerNames(), cat = store.get('catalog') || [], hoy = asiHoy();
  const act = asiActivos().filter(o => ['pendiente', 'imprimiendo'].includes(o.estado) && !stepDone(o, 'impreso'));
  const libre = Object.fromEntries(prs.map(p => [p, 0])); // horas ocupadas de cada impresora desde ahora
  for (const o of act) if (printing(o) && libre[o.impresora] !== undefined) libre[o.impresora] += Math.max(0, (endTime(o) - Date.now()) / 3600e3);
  const horasDe = o => { if (+o.horas > 0) return { h: +o.horas, real: !!o.orca }; const p = cat.find(x => x.nombre && o.producto && x.nombre.toLowerCase() === o.producto.toLowerCase()); return p && +p.horas > 0 ? { h: +p.horas * (+o.cant || 1), real: false } : { h: 0, real: false }; };
  const fecha = dias => { const d = new Date(); d.setDate(d.getDate() + dias); return ymdLocal(d); };
  const filas = act.filter(o => !printing(o)).sort((a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999')).map(o => {
    const { h, real } = horasDe(o), pr = prs.reduce((a, b) => libre[b] < libre[a] ? b : a, o.impresora && libre[o.impresora] !== undefined ? o.impresora : prs[0]);
    const ini = libre[pr]; libre[pr] += h; const fin = fecha(Math.floor(Math.max(0, libre[pr] - 0.001) / hd));
    return { o, h, real, pr, empieza: fecha(Math.floor(ini / hd)), termina: h ? fin : '', tarde: !!(h && o.entrega && fin > o.entrega), sinTiempo: !h, hoy: Math.floor(ini / hd) === 0 };
  });
  return { filas, hd, prs, sinTiempo: filas.filter(f => f.sinTiempo).length, tarde: filas.filter(f => f.tarde), hoy: filas.filter(f => f.hoy && f.h), fechaHoy: hoy };
}
function asiPlanTexto() {
  const P = asiPlan(); if (!P.filas.length) return '';
  const t = [P.hoy.length ? `Para imprimir hoy: ${P.hoy.slice(0, 4).map(f => `${f.o.producto} de ${f.o.cliente} (${orcaMinTxt(f.h * 60)})`).join(', ')}.` : ''];
  if (P.tarde.length) t.push(`Con ${P.hd} horas de impresión por día no llego${P.tarde.length > 1 ? 'an' : ''} a tiempo: ${P.tarde.slice(0, 3).map(f => `${f.o.producto} de ${f.o.cliente} (entrega ${f.o.entrega}, termina ${f.termina})`).join(', ')}.`);
  if (P.sinTiempo) t.push(`${P.sinTiempo} pedido${P.sinTiempo > 1 ? 's' : ''} sin horas de impresión: medilos con Orca para planificar mejor.`);
  return t.filter(Boolean).join(' ');
}
function asiPlanHTML() {
  let P; try { P = asiPlan(); } catch { return ''; }
  const d = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—';
  return `<b>🗓 Plan de impresión</b><p class="note" style="margin:4px 0 8px">Con ${P.hd} h de impresión por día${P.prs.length > 1 ? ` y ${P.prs.length} impresoras` : ''}, en orden de entrega. Las horas medidas con Orca llevan ✔. Cambiá las horas por día en el Cotizador → Mis costos.</p>
    ${P.filas.length ? `<table class="orca-tb asi-plan"><tr><th>Pedido</th><th>Horas</th><th>Termina</th><th>Entrega</th></tr>${P.filas.slice(0, 12).map(f => `<tr class="${f.tarde ? 'tarde' : ''}${f.hoy && f.h ? ' hoy' : ''}"><td>${esc(f.o.producto)}<small>${esc(f.o.cliente || '')}${P.prs.length > 1 ? ' · ' + esc(f.pr) : ''}</small></td><td>${f.h ? orcaMinTxt(f.h * 60) + (f.real ? ' ✔' : '') : '<small>sin horas</small>'}</td><td>${f.h ? d(f.termina) : '—'}</td><td>${d(f.o.entrega)}${f.tarde ? ' ⚠' : ''}</td></tr>`).join('')}</table>
      ${asiTandasHTML(P)}${P.tarde.length ? `<p class="note" style="color:#e63946;margin:6px 0 0">⚠ ${P.tarde.length} pedido${P.tarde.length > 1 ? 's' : ''} no llega${P.tarde.length > 1 ? 'n' : ''} a la fecha: avisale al cliente o imprimí más horas.</p>` : ''}` : '<p class="note">No hay pedidos para imprimir.</p>'}`;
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
        <div class="box asi-planb">${asiPlanHTML()}</div>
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
.orca-th{width:64px;height:64px;border-radius:10px;object-fit:cover;flex:none}.orca-nom{flex:1;min-width:140px}
.orca-tipo{margin:6px 0 4px;font-size:13.5px}.orca-prio{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px 12px;margin:4px 0 6px}.orca-prio small{display:block;font-size:11.5px}.orca-prio i{display:block;height:6px;border-radius:9px;background:var(--line);overflow:hidden}.orca-prio em{display:block;height:100%;border-radius:9px}.orca-th{cursor:zoom-in}.orca-visor{border:0;border-radius:16px;padding:14px;max-width:96vw}.orca-visor{overflow:hidden}.orca-visor canvas{display:block;max-width:100%;height:auto!important;border-radius:10px;margin:8px 0;touch-action:none}.orca-ley{font-size:12px;color:var(--muted)}.orca-ley span{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 3px 0 8px;vertical-align:-1px}.orca-sw{display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid var(--line);vertical-align:-2px}.orca-fgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}.orca-fgrid img{width:100%;border-radius:10px;display:block}.orca-fotos video{width:100%;border-radius:10px;margin:4px 0}.orca-fotos{width:min(560px,96vw)}.orca-fit{display:flex;gap:8px;align-items:center;margin:6px 0}.orca-fit img{width:56px;height:56px;object-fit:cover;border-radius:8px}.orca-fit span{flex:1;min-width:0;display:flex;flex-direction:column}.orca-fit small{color:var(--muted)}.asi-tandas{margin-top:8px}.orca-rev{width:100%;font-size:13px;padding:6px 10px;border-radius:10px;background:var(--bg);border:1px dashed var(--line)}.orca-rev p{margin:3px 0}.orca-rec td{background:rgba(255,122,69,.08)}.orca-salio small{color:var(--muted)}.orca-riesgo{color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;margin-left:6px}.orca-exp ul{margin:4px 0 6px;padding-left:18px;font-size:13.5px}.orca-exp li{margin:3px 0}.orca-sub{width:100%;margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--bg)}.orca-kv{display:flex;flex-wrap:wrap;gap:6px 16px;margin:6px 0}.orca-kv span{font-size:12px;color:var(--muted)}.orca-kv b{display:block;color:var(--ink,inherit);font-size:13.5px}
.orca-tb{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}.orca-tb th{text-align:left;font-size:11.5px;color:var(--muted);font-weight:600;padding:3px 4px}.orca-tb td{padding:4px;border-top:1px solid var(--line)}.orca-tb small{display:block;color:var(--muted);font-size:11.5px}
.asi-plan tr.tarde td{color:#e63946}.asi-plan tr.hoy td:first-child{border-left:3px solid #2a9d8f}.orca-cat>div{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--line)}.orca-cat small{display:block;color:var(--muted);font-size:12px}.orca-cat{max-height:55vh;overflow:auto}
.orca-hist img,.orca-hist i{width:28px;height:28px;border-radius:6px;object-fit:cover;flex:none;background:var(--line)}.orca-hist button span{flex:1}
.orca-hist{margin-top:8px;font-size:13px}.orca-hist summary{cursor:pointer;color:var(--muted)}.orca-hist button{display:flex;justify-content:space-between;gap:8px;width:100%;background:none;border:0;border-top:1px solid var(--line);padding:6px 2px;cursor:pointer;color:inherit;font:inherit;text-align:left}.orca-hist small{color:var(--muted)}.orca-res .asi-bar{width:100%}
</style>`);
