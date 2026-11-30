
/* ============================== KITS (escolar, NFC e identificación) ============================== */
/* Un solo formulario arma todas las piezas del kit con el mismo estilo, con precio total y descarga o carrito. */
const FONT_OPTS = () => FONTS.filter(f => !/Stencil|Arial|Georgia/.test(f[0])).map(f => [f[0], f[0]]);
const KITS = {
  escolar: {
    name: 'Kit escolar completo', emo: '🎒', title: 'Kit escolar', grad: ['#ffecd2', '#fcb69f'], key: 'kit', who: s => s.nombre,
    desc: 'Arma en un paso etiquetas, banderitas para lápices, regla, llavero, señalador y sello con el mismo nombre, letra y colores. Con precio total y descarga de todo junto.',
    intro: 'Escribe el nombre una vez y elige letra, colores e ícono: armamos todas las piezas iguales. Elige cuántas quieres de cada una.',
    ficha: s => !!(s.qr || s.nfc),
    fields: [['nombre', 'Nombre', 'text', 'Valentina'], ['curso', 'Curso o grado <em>opcional, va en las etiquetas</em>', 'text', '3° B'], ['font', 'Tipografía', 'font', 'Fredoka'], ['icono', 'Ícono', 'orn', 'estrella'], ['bg', 'Color de fondo', 'color', '#3a86ff'], ['fg', 'Color de las letras', 'color', '#ffffff'],
      ['qr', '➕ Identificación con QR <em>abre una ficha para avisar a la familia (suma al precio)</em>', 'chk', false], ['nfc', '➕ Chip NFC <em>al acercar un celular abre la misma ficha (suma el chip al precio)</em>', 'chk', false],
      ['idForma', 'Diseño del identificador', 'sel', 'mochila', [['mochila', '🎒 Forma de mochila'], ['chapita', '🪪 Chapita'], ['llavero', '🔑 Llavero']], s => s.qr || s.nfc],
      ['fNotas', 'Ficha · Mensaje para quien encuentre al chico o sus cosas', 'area', 'Si me encontrás perdido o encontrás mis cosas, por favor avisá a mi familia.', null, s => s.qr || s.nfc],
      ['fContactos', 'Ficha · Familia <em>uno por renglón: nombre y teléfono con código de país</em>', 'area', 'Mamá 5491122334455\nPapá 5491166778899', null, s => s.qr || s.nfc]],
    items: [
      ['etiqueta', 'etiqueta', '🏷️ Etiquetas para cuadernos y loncheras', 6, s => ({ texto: s.nombre + (s.curso ? '\n' + s.curso : ''), font: s.font, adorno: s.icono, c1: s.bg, c2: s.fg })],
      ['lapiz', 'lapiz', '✏️ Banderitas para lápices', 6, s => ({ texto: s.nombre, font: s.font, adorno: 'ninguno', c1: s.bg, c2: s.fg })],
      ['regla', 'regla', '📏 Regla de 15 cm', 1, s => ({ texto: s.nombre, font: s.font, adorno: s.icono, largo: '15', c1: s.bg, c2: s.fg })],
      ['llavero', 'llavero', '🔑 Llavero para la mochila', 1, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: s.icono, adPos: 'izquierda', c1: s.fg, c2: s.bg })],
      ['senalador', 'senalador', '🔖 Señalador', 1, s => ({ texto: s.nombre, font: s.font, adorno: s.icono, c1: s.bg, c2: s.fg })],
      ['sello', 'sello', '🖍️ Sello con el nombre', 0, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: 'ninguno', c1: s.bg, c2: '#ffffff' })],
      ['ident', 'idescolar', '🎒 Identificador para la mochila', 1, s => ({ forma: s.idForma || 'mochila', nombre: s.nombre, curso: s.curso, font: s.font, adorno: s.icono, qr: !!s.qr, nfc: !!s.nfc, fNotas: s.fNotas, fContactos: s.fContactos, c1: s.bg, c2: s.fg === '#ffffff' ? '#1d1f2b' : s.fg, c3: '#ffd166' }), s => s.qr || s.nfc],
    ],
  },
  nfc: {
    name: 'Kit NFC para negocios', emo: '📶', title: 'Kit NFC', grad: ['#c2e9fb', '#1d3557'], key: 'kitNfc', who: s => s.titulo,
    desc: 'Tarjetas, llaveros, fichas redondas y un cartel de mostrador con chip NFC, todos con la misma marca: al acercar el celular abren tu WhatsApp, Instagram o reseñas.',
    intro: 'Escribe la marca una vez y elige letra y colores: armamos todas las piezas iguales. Después grabas el mismo enlace en cada chip con la app gratuita “NFC Tools”.',
    fields: [['titulo', 'Nombre o marca', 'text', 'El taller de Almix'], ['sub', 'Debajo del nombre <em>usuario, web o frase</em>', 'text', '@eltallerdealmix'], ['cartel', 'Texto del cartel de mostrador', 'area', 'Acercá tu celular\ny seguinos'], ['font', 'Tipografía', 'font', 'Montserrat'], ['tag', 'Chip NFC', 'sel', '25', [['25', 'Redondo 25 mm'], ['30', 'Redondo 30 mm'], ['20', 'Redondo 20 mm']]], ['bg', 'Color de fondo', 'color', '#1d3557'], ['fg', 'Color de las letras', 'color', '#ffffff']],
    items: [
      ['tarjetas', 'nfc', '💳 Tarjetas de presentación NFC', 10, s => ({ forma: 'tarjeta', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, c1: s.bg, c2: s.fg })],
      ['llaveros', 'nfc', '🔑 Llaveros NFC', 5, s => ({ forma: 'llavero', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, c1: s.bg, c2: s.fg })],
      ['redondos', 'nfc', '⚪ Fichas redondas NFC', 5, s => ({ forma: 'redondo', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, c1: s.bg, c2: s.fg })],
      ['cartel', 'nfcstand', '🪧 Cartel de mostrador NFC', 1, s => ({ texto: s.cartel, sub: s.sub, font: s.font, tag: s.tag, c1: s.bg, c2: s.fg })],
    ],
  },
  cuidado: {
    name: 'Kit de identificación para personas que se pueden perder', emo: '🧓', title: 'Kit de identificación', grad: ['#d4fc79', '#1d3557'], key: 'kitCuidado', who: s => s.nombre,
    desc: 'Chapita, medalla, placa para pulsera y tarjeta para la billetera con los mismos datos y el mismo QR: abre la ficha con un botón para avisar a la familia con la ubicación.',
    intro: 'Carga los datos una vez: todas las piezas llevan el mismo QR, que abre una sola ficha. Publica la ficha antes de imprimir.',
    ficha: true,
    fields: [['nombre', 'Nombre (en las piezas)', 'text', 'Rosa'], ['linea', 'Frase corta', 'text', 'Si me ves perdida, escaneá'], ['tel', 'Teléfono de un familiar <em>con código de país</em>', 'text', '5491122334455'],
      ['fNombre', 'Ficha · Nombre completo', 'text', 'Rosa Martínez'], ['fNotas', 'Ficha · Qué tiene que saber quien la encuentre', 'area', 'Tengo Alzheimer y puedo estar desorientada. Por favor, quedate conmigo y avisá a mi familia.'],
      ['fContactos', 'Ficha · Familiares <em>uno por renglón: nombre y teléfono</em>', 'area', 'Ana (hija) 5491122334455\nJuan (hijo) 5491166778899'], ['fDir', 'Ficha · Barrio o dirección <em>opcional</em>', 'text', ''], ['fMed', 'Ficha · Salud <em>opcional</em>', 'area', ''],
      ['font', 'Tipografía', 'font', 'Fredoka'], ['bg', 'Color de las piezas (claro)', 'color', '#ffffff'], ['fg', 'Color del texto y el QR (oscuro)', 'color', '#1d3557']],
    items: [
      ['chapa', 'medallaid', '🪪 Chapita para llavero o collar', 1, s => ({ ...kitFicha(s), forma: 'chapa', ancho: 56, qrModo: 'ficha' })],
      ['medalla', 'medallaid', '⭕ Medalla redonda', 0, s => ({ ...kitFicha(s), forma: 'medalla', ancho: 54, qrModo: 'ficha' })],
      ['pulsera', 'medallaid', '⌚ Placa para pulsera (nombre y teléfono)', 1, s => ({ ...kitFicha(s), forma: 'pulsera', ancho: 60, qrModo: 'ninguno' })],
      ['billetera', 'medallaid', '💳 Tarjeta para la billetera', 1, s => ({ ...kitFicha(s), forma: 'chapa', ancho: 85, qrModo: 'ficha', gbase: 1.6 })],
    ],
  },
};
const kidFicha = s => ({ ...s, fNombre: s.nombre + (s.curso ? ' · ' + s.curso : ''), tel: (fichaContacts(s.fContactos)[0] || {}).t || '', linea: 'Si me encontrás, escaneá', fDir: '', fMed: '' });
const kitFicha = s => ({ nombre: s.nombre, linea: s.linea, tel: s.tel, verTel: true, font: s.font, fNombre: s.fNombre, fNotas: s.fNotas, fContactos: s.fContactos, fDir: s.fDir, fMed: s.fMed, c1: s.bg, c2: s.fg });
for (const [id, k] of Object.entries(KITS)) tool({ id: id === 'escolar' ? 'kitescolar' : 'kit' + id, name: k.name, cat: id === 'nfc' ? 'negocio' : id === 'cuidado' ? 'deco' : 'texto', emo: k.emo, grad: k.grad, tags: ['Nuevo', 'Multicolor'], desc: k.desc, link: id === 'escolar' ? 'kit' : 'kit/' + id });
let KIT = 'escolar';
const kitDef = () => KITS[KIT];
function kitState() { const k = kitDef(), st = Object.assign(Object.fromEntries(k.fields.map(f => [f[0], f[3]])), store.get(k.key) || {}); st.qty = Object.assign(Object.fromEntries(k.items.map(i => [i[0], i[3]])), st.qty || {}); return st; }
const kitItems = s => kitDef().items.filter(i => !i[5] || i[5](s));
const kitHasFicha = s => { const f = kitDef().ficha; return typeof f === 'function' ? f(s) : !!f; };
function kitItemState(key, s) { const it = kitDef().items.find(i => i[0] === key), t = TOOLS.find(x => x.id === it[1]); return Object.assign(defaults(t), it[4](s)); }
/* Precio de una pieza ya construida, con la misma fórmula del visor */
function priceForParts(t, parts) {
  const sv = [S.tool, S.parts, S.slots]; S.tool = t; S.parts = parts; S.slots = slotsFor(parts);
  try { const e = estimate(); return CUSTOMER ? clientPrice(e) : Math.ceil(e.price); } finally { [S.tool, S.parts, S.slots] = sv; }
}
let kitCalc = null, kitTimer = 0;
async function kitCompute() {
  const s = kitState(), out = [], my = kitCalc = {};
  for (const it of kitItems(s)) {
    const q = +s.qty[it[0]] || 0; if (!q) continue; const t = TOOLS.find(x => x.id === it[1]); if (!t) continue;
    const st = kitItemState(it[0], s); let unit = 0;
    try { if (s.font) await ensureFont(s.font); const parts = await buildFor(t, st); unit = priceForParts(t, parts); } catch (e) { console.warn('kit', it[0], e); }
    if (kitCalc !== my) return null; out.push({ id: it[0], tool: it[1], label: it[2], q, unit, st, t });
  }
  return out;
}
function kitField(f, s) {
  const [k, label, t, , opts, cond] = f, v = s[k] ?? ''; if (cond && !cond(s)) return '';
  if (t === 'chk') return `<label class="chk" style="grid-column:1/-1;margin:4px 0"><input type="checkbox" data-kf="${k}"${v ? ' checked' : ''}> ${label}</label>`;
  const inp = t === 'area' ? `<textarea data-kf="${k}" rows="2">${esc(v)}</textarea>` : t === 'font' ? `<select data-kf="${k}">${FONT_OPTS().map(o => `<option${o[0] === v ? ' selected' : ''}>${o[0]}</option>`).join('')}</select>`
    : t === 'orn' ? `<select data-kf="${k}">${ORN_OPTS.filter(o => o[0] !== 'imagen').map(o => `<option value="${o[0]}"${o[0] === v ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`
    : t === 'sel' ? `<select data-kf="${k}">${opts.map(o => `<option value="${o[0]}"${o[0] === v ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`
    : `<input data-kf="${k}" type="${t === 'color' ? 'color' : 'text'}" value="${esc(v)}">`;
  return `<div class="fld"${t === 'area' ? ' style="grid-column:1/-1"' : ''}><label class="l">${label}</label>${inp}</div>`;
}
function renderKit(id = 'escolar') {
  KIT = KITS[id] ? id : 'escolar'; const k = kitDef(), s = kitState(), el = $('#kit');
  const others = Object.entries(KITS).filter(([x]) => x !== KIT).map(([x, o]) => `<a class="btn ghost sm" href="#/kit${x === 'escolar' ? '' : '/' + x}">${o.emo} ${o.title}</a>`).join('');
  el.innerHTML = `<div class="hero"><div><h1>${k.emo} ${k.title}</h1><p>${k.intro}</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${others}</div></div>${CUSTOMER ? '<a class="btn ghost" href="#/">← Volver</a>' : ''}</div>
    <div class="kitgrid"><div class="box"><div class="kitf">${k.fields.map(f => kitField(f, s)).join('')}</div>
      ${kitHasFicha(s) ? `<div class="box" style="margin:8px 0;padding:10px;background:#f6f7fb"><b>🌐 Ficha online</b><p class="note" style="margin:4px 0">Todas las piezas con QR abren esta ficha. Quien la escanee ve estos datos.</p><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn acc sm" data-kfi="pub">🌐 Publicar o actualizar</button><button type="button" class="btn ghost sm" data-kfi="ver">👁 Ver ficha</button><button type="button" class="btn ghost sm" data-kfi="nueva">＋ Ficha nueva</button></div><div id="kfSt" class="note" style="margin-top:4px"></div>${KIT === 'escolar' && s.nfc ? `<p class="note" style="margin:6px 0 0">📶 Graba en el chip NFC este enlace: <code style="user-select:all">${esc(fichaURL(fichaCur().token))}</code></p>` : ''}</div>` : ''}
      <div class="hdr">Qué lleva el kit</div>
      ${kitItems(s).map(i => `<div class="kitrow"><span style="flex:1">${i[2]}</span><input type="number" min="0" max="100" data-kq="${i[0]}" value="${+s.qty[i[0]] || 0}"><button type="button" class="ibtn" data-kv="${i[0]}" title="Ver y retocar esta pieza">👁</button><b data-kp="${i[0]}" style="min-width:92px;text-align:right">…</b></div>`).join('')}
    </div><div class="box" id="kitSum"><p class="note">Calculando precios…</p></div></div>`;
  const save = e => { const st = kitState(); el.querySelectorAll('[data-kf]').forEach(i => st[i.dataset.kf] = i.type === 'checkbox' ? i.checked : i.value); if (e && e.target && e.target.type === 'checkbox') { store.set(k.key, st); return renderKit(KIT); } el.querySelectorAll('[data-kq]').forEach(i => st.qty[i.dataset.kq] = Math.max(0, Math.round(+i.value || 0))); store.set(k.key, st); clearTimeout(kitTimer); kitTimer = setTimeout(kitRefresh, 700); kitFichaSt(); };
  el.querySelectorAll('input,select,textarea').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', save));
  el.querySelectorAll('[data-kv]').forEach(b => b.onclick = () => { const it = k.items.find(x => x[0] === b.dataset.kv); window.open(location.origin + location.pathname + location.search + '#/d/' + it[1] + '/' + packJSON(kitItemState(b.dataset.kv, kitState())), '_blank'); });
  el.querySelectorAll('[data-kfi]').forEach(b => b.onclick = async () => {
    const a = b.dataset.kfi;
    if (a === 'ver') return window.open(fichaURL(fichaCur().token), '_blank');
    if (a === 'nueva') { if (!confirm('¿Empezar una ficha nueva? El QR de las piezas cambia.')) return; store.set('fichaCur', null); fichaCur(); kitRefresh(); kitFichaSt(); return; }
    b.disabled = true; try { await fichaPublish(KIT === 'escolar' ? kidFicha(kitState()) : kitState()); toast('Ficha publicada ✔'); } catch (e) { toast(e.message, true); } finally { b.disabled = false; kitFichaSt(); }
  });
  kitFichaSt(); kitRefresh();
}
async function kitFichaSt() {
  const el = $('#kfSt'); if (!el || !kitHasFicha(kitState())) return; const c = fichaCur(), pub = (store.get('fichaPub') || {})[c.token];
  if (!pub) { el.innerHTML = '<b style="color:#e63946">Ficha sin publicar: publícala antes de imprimir.</b>'; return; }
  const d = await fichaData(KIT === 'escolar' ? kidFicha(kitState()) : kitState()); el.innerHTML = pub === JSON.stringify({ ...d, foto: !!d.foto }) ? '<b style="color:#2a9d8f">✔ Ficha publicada y al día.</b>' : '<b style="color:#e9a23b">Hay cambios sin publicar.</b>';
}
async function kitRefresh() {
  const sum = $('#kitSum'); if (!sum) return; sum.innerHTML = '<p class="note">Calculando precios…</p>';
  const list = await kitCompute(); if (!list || !$('#kitSum')) return; const k = kitDef(), s = kitState(), who = k.who(s) || k.title;
  document.querySelectorAll('[data-kp]').forEach(b => { const r = list.find(x => x.id === b.dataset.kp); b.textContent = r ? `${r.q} × ${money(r.unit)}` : '—'; });
  const units = list.reduce((a, r) => a + r.q, 0), sub = list.reduce((a, r) => a + r.q * r.unit, 0), d = CUSTOMER ? discountFor(units + cartRaw().items.reduce((a, i) => a + i.qty, 0), sub) : { pct: 0 };
  $('#kitSum').innerHTML = `<h3 style="margin-top:0">Total del kit</h3><div class="cartsum"><div><span>${units} piezas</span><span>${money(sub)}</span></div>${d.pct ? `<div style="color:#2a9d8f"><span>${esc(d.why)}</span><span>− ${money(sub * d.pct / 100)}</span></div>` : ''}<div class="ctot"><span>Total</span><span>${money(sub * (1 - d.pct / 100))}</span></div>${d.next ? `<p class="note">🎁 ${esc(d.next)}</p>` : ''}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${CUSTOMER ? '<button type="button" class="btn acc" id="kAdd">🛒 Agregar el kit al carrito</button>' : '<button type="button" class="btn acc" id="kZip">⬇ Descargar kit (3MF)</button><button type="button" class="btn ghost" id="kOrd">📋 Crear pedido</button>'}</div>
    <p class="note">Toca 👁 para ver o retocar una pieza por separado.${CUSTOMER ? '' : ' El ZIP trae un 3MF por pieza con sus colores y la configuración recomendada; imprime la cantidad indicada en el nombre.'}${list.some(r => ['nfc', 'nfcstand'].includes(r.tool)) ? ` Necesitas un sticker NFC (NTAG213/215) por pieza${nfcChip() ? `; el precio ya incluye ${money(nfcChip())} por chip` : ''}.` : ''}</p>`;
  if (CUSTOMER) $('#kAdd').onclick = () => {
    if (kitHasFicha(s) && !(store.get('fichaPub') || {})[fichaCur().token]) return toast('Primero publica la ficha (botón 🌐) para que el QR funcione', true);
    const c = cartGet(); for (const r of list) c.items.push({ id: uid(), tool: r.tool, name: r.t.name, emo: r.t.emo, det: `${who} (${k.title.toLowerCase()})${kitHasFicha(s) ? ' · ficha ' + fichaCur().token : ''} · ${r.label.replace(/^\S+\s/, '')}`, qty: r.q, unit: r.unit, thumb: null, diseno: location.origin + location.pathname + '#/d/' + r.tool + '/' + packJSON(r.st), medidas: '', img: false });
    if (c.items.length === list.length && cartMins()) c.exp = Date.now() + cartMins() * 60000; cartSave(c); toast('Kit agregado al carrito 🛒'); openCart();
  };
  else {
    $('#kZip').onclick = async () => {
      if (kitHasFicha(s) && !(store.get('fichaPub') || {})[fichaCur().token] && !confirm('La ficha todavía no está publicada: el QR va a abrir una página vacía. ¿Descargar igual?')) return;
      const files = {}; toast('Generando el kit…');
      try { for (const r of list) { await nextFrame(); const parts = await buildFor(r.t, r.st), cfg = printCfg(r.tool, r.st); files[`${slug(who)}_${r.id}_x${r.q}.3mf`] = threeMF(parts, slotsFor(parts), `${r.t.name} · ${who}`, cfg); }
        download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), `${slug(k.title)}_${slug(who)}.zip`); toast('Kit listo ✔'); }
      catch (e) { toast('No se pudo generar el kit: ' + e.message, true); }
    };
    $('#kOrd').onclick = () => { const o = store.get('orders') || []; o.push({ id: uid(), creado: today(), cliente: '', contacto: '', producto: `${k.title} · ${who}: ` + list.map(r => `${r.q} ${r.label.replace(/^\S+\s/, '').toLowerCase()}`).join(', '), cant: 1, precio: Math.round(sub), sena: 0, estado: 'pendiente', entrega: '', notas: kitHasFicha(s) ? 'Ficha ' + fichaCur().token + (KIT === 'escolar' && s.nfc ? ' · grabar en el chip: ' + fichaURL(fichaCur().token) : '') : '' }); if (saveList('orders', o)) { toast('Pedido creado: completa el cliente en Pedidos ✔'); location.hash = '#/orders'; } };
  }
}
