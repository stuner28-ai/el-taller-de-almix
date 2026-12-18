
/* ============================== KITS (escolar, NFC e identificación) ============================== */
/* Un solo formulario arma todas las piezas del kit con el mismo estilo, con precio total y descarga o carrito. */
const FONT_OPTS = () => FONTS.filter(f => !/Stencil|Arial|Georgia/.test(f[0])).map(f => [f[0], f[0]]);
/* Paletas del kit escolar: las mismas que muestra la web de Almix ID (color principal, color de detalle). */
const KIT_PALETAS = [['oceano', '🌊 Océano', '#2F5DA8', '#7EC8E3'], ['arcoiris', '🌈 Arcoíris', '#6A3FA0', '#F2C230'], ['dino', '🦖 Dino', '#2E8B57', '#F28C28'], ['princesa', '👑 Princesa', '#E0457B', '#C9A0DC'], ['clasica', '❤️ Clásica', '#C8352B', '#F2C230']];
const kitPal = s => { const p = KIT_PALETAS.find(x => x[0] === s.paleta); return p ? [p[2], p[3]] : [s.bg || '#2F5DA8', s.ac || '#7EC8E3']; };
const KITS = {
  escolar: {
    name: 'Kit escolar completo', emo: '🎒', title: 'Kit escolar', grad: ['#ffecd2', '#fcb69f'], key: 'kitEscolar2', who: s => s.nombre,
    desc: 'El mismo kit que se vende en la web: llavero para la mochila, señalador, etiqueta para la cartuchera y 3 topes de lápiz con la inicial. Con Almix ID, el llavero es la mochilita con chip y QR.',
    intro: 'Escribe el nombre una vez y elige la paleta y el ícono: armamos las piezas del kit iguales a las de la web. Abajo puedes sumar extras.',
    aid: s => !!(s.qr || s.nfc), aidTpl: 'escolar',
    fields: [['nombre', 'Nombre', 'text', 'Valentina'], ['curso', 'Curso o grado <em>opcional, va en la etiqueta</em>', 'text', ''],
      ['nivel', 'Kit', 'sel', 'escuela', [['escuela', '🎒 Mi Nombre (primaria, con topes de lápiz)'], ['jardin', '🧸 Jardín (sin topes: piezas chicas)']]],
      ['paleta', 'Paleta', 'sel', 'oceano', KIT_PALETAS.map(([v, l]) => [v, l]).concat([['propia', '🎨 Colores a elección']])],
      ['font', 'Tipografía', 'font', 'Fredoka'], ['icono', 'Ícono', 'sel', 'estrella', [['estrella', '⭐ Estrella'], ['corazon', '❤️ Corazón']]],
      ['bg', 'Color principal', 'color', '#2F5DA8', null, s => s.paleta === 'propia'], ['ac', 'Color de detalle', 'color', '#7EC8E3', null, s => s.paleta === 'propia'],
      ['qr', '➕ Almix ID con QR <em>la mochilita reemplaza al llavero y abre la página para avisar a la familia</em>', 'chk', false], ['qrAtras', 'QR en la parte de atrás <em>adelante quedan el nombre, el ícono y “Escaneá atrás”</em>', 'chk', false, null, s => s.qr], ['nfc', '➕ Chip NFC <em>al acercar un celular abre la misma página (suma el chip al precio)</em>', 'chk', false],
      ['idForma', 'Diseño del identificador', 'sel', 'mochila', [['mochila', '🎒 Mochilita (como en la web)'], ['chapita', '🪪 Chapita'], ['llavero', '🔑 Llavero']], s => s.qr || s.nfc],
      ['idCode', 'Código Almix ID', 'text', '', null, s => s.qr || s.nfc]],
    items: [
      ['llavero', 'llavero', '🔑 Llavero con el nombre para la mochila', 1, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: s.icono, adPos: 'izquierda', c1: '#ffffff', c2: kitPal(s)[0] }), s => !(s.qr || s.nfc)],
      ['ident', 'idescolar', '🎒 Mochilita Almix ID con chip y QR', 1, s => ({ forma: s.idForma || 'mochila', nombre: s.nombre, curso: s.curso, font: s.font, adorno: s.icono, qr: !!s.qr, qrAtras: !!(s.qr && s.qrAtras), nfc: !!s.nfc, idCode: s.idCode, c1: kitPal(s)[0], c2: (s.idForma || 'mochila') === 'mochila' ? '#ffffff' : '#1d1f2b', cqr: '#ffffff', cqm: '#1d1f2b' }), s => s.qr || s.nfc],
      ['senalador', 'senalador', '🔖 Señalador 40 × 150 mm', 1, s => ({ texto: s.nombre, font: s.font, adorno: s.icono, largo: 150, ancho: 40, c1: kitPal(s)[0], c2: '#ffffff' })],
      ['cartuchera', 'etiqueta', '🏷️ Etiqueta para la cartuchera', 1, s => ({ texto: s.nombre + (s.curso ? '\n' + s.curso : ''), font: s.font, adorno: s.icono, anchoC: 60, altoC: 22, c1: kitPal(s)[0], c2: '#ffffff' })],
      ['tope', 'tope', '✏️ Topes de lápiz con la inicial', 3, s => ({ texto: s.nombre, font: s.font, forma: s.icono === 'corazon' ? 'corazon' : 'estrella', ancho: s.icono === 'corazon' ? 20 : 22, c1: kitPal(s)[0], c2: '#ffffff' }), s => s.nivel !== 'jardin'],
      ['etiqueta', 'etiqueta', '➕ Extra · Etiquetas para cuadernos', 0, s => ({ texto: s.nombre + (s.curso ? '\n' + s.curso : ''), font: s.font, adorno: s.icono, c1: kitPal(s)[0], c2: '#ffffff' })],
      ['lapiz', 'lapiz', '➕ Extra · Banderitas para lápices', 0, s => ({ texto: s.nombre, font: s.font, adorno: 'ninguno', c1: kitPal(s)[0], c2: '#ffffff' }), s => s.nivel !== 'jardin'],
      ['regla', 'regla', '➕ Extra · Regla de 15 cm con Mixo y figuras', 0, s => ({ diseno: 'mixo', texto: s.nombre, font: s.font, adorno: s.icono, largo: '15', c1: kitPal(s)[0], c2: '#ffffff', c3: '#3b2418' })],
      ['portalapiz', 'portalapiz', '➕ Extra · Porta-nombre para lápiz', 0, s => ({ texto: s.nombre, font: s.font, izq: s.icono, der: s.icono === 'corazon' ? 'estrella' : 'corazon', c1: kitPal(s)[0], c2: '#ffffff' })],
      ['nombrelapiz', 'nombrelapiz', '➕ Extra · Nombre deslizable para lápiz', 0, s => ({ texto: s.nombre, font: 'Luckiest Guy', mayus: true, c1: kitPal(s)[0] })],
      ['sello', 'sello', '➕ Extra · Sello con el nombre', 0, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: 'ninguno', c1: kitPal(s)[0], c2: '#ffffff' })],
    ],
  },
  nfc: {
    name: 'Kit NFC para negocios', emo: '📶', title: 'Kit NFC', grad: ['#c2e9fb', '#1d3557'], key: 'kitNfc', who: s => s.titulo,
    desc: 'Tarjetas, llaveros, fichas redondas y un cartel de mostrador con chip NFC, todos con la misma marca: al acercar el celular abren tu WhatsApp, Instagram o reseñas.',
    intro: 'Escribe la marca una vez y elige letra y colores: armamos todas las piezas iguales. Después grabas el mismo enlace en cada chip con la app gratuita “NFC Tools”.',
    fields: [['titulo', 'Nombre o marca', 'text', 'El taller de Almix'], ['sub', 'Debajo del nombre <em>usuario, web o frase</em>', 'text', '@almix.3d'], ['cartel', 'Texto del cartel de mostrador', 'area', 'Acercá tu celular\ny seguinos'], ['qrAtras', 'QR en la parte de atrás <em>para celulares sin NFC: abre el mismo enlace que grabás en los chips</em>', 'chk', false], ['url', 'Enlace del QR', 'text', 'https://wa.me/5491100000000', null, s => s.qrAtras], ['font', 'Tipografía', 'font', 'Montserrat'], ['tag', 'Chip NFC', 'sel', '25', [['25', 'Redondo 25 mm'], ['30', 'Redondo 30 mm'], ['20', 'Redondo 20 mm']]], ['bg', 'Color de fondo', 'color', '#1d3557'], ['fg', 'Color de las letras', 'color', '#ffffff']],
    items: [
      ['tarjetas', 'nfc', '💳 Tarjetas de presentación NFC', 10, s => ({ forma: 'tarjeta', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, qrAtras: !!s.qrAtras, url: s.url, c1: s.bg, c2: s.fg })],
      ['llaveros', 'nfc', '🔑 Llaveros NFC', 5, s => ({ forma: 'llavero', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, qrAtras: !!s.qrAtras, url: s.url, c1: s.bg, c2: s.fg })],
      ['redondos', 'nfc', '⚪ Fichas redondas NFC', 5, s => ({ forma: 'redondo', titulo: s.titulo, sub: s.sub, font: s.font, tag: s.tag, qrAtras: !!s.qrAtras, url: s.url, c1: s.bg, c2: s.fg })],
      ['cartel', 'nfcstand', '🪧 Cartel de mostrador NFC', 1, s => ({ texto: s.cartel, sub: s.sub, font: s.font, tag: s.tag, qrAtras: !!s.qrAtras, url: s.url, c1: s.bg, c2: s.fg })],
    ],
  },
  cuidado: {
    name: 'Kit de identificación para personas que se pueden perder', emo: '🧓', title: 'Kit de identificación', grad: ['#d4fc79', '#1d3557'], key: 'kitCuidado', who: s => s.nombre,
    desc: 'Chapita, medalla, placa para pulsera y tarjeta para la billetera con el mismo QR de Almix ID: quien la encuentra avisa a la familia con la ubicación.',
    intro: 'Carga los datos una vez: todas las piezas llevan el mismo código de Almix ID. La familia lo activa con la tarjeta y carga a quién avisar.',
    aid: () => true, aidTpl: 'asistencia',
    fields: [['nombre', 'Nombre (en las piezas)', 'text', 'Rosa'], ['linea', 'Frase corta', 'text', 'Si me ves perdida, escaneá'], ['tel', 'Teléfono de un familiar <em>con código de país</em>', 'text', '5491122334455'],
      ['idCode', 'Código Almix ID', 'text', ''],
      ['font', 'Tipografía', 'font', 'Fredoka'], ['bg', 'Color de las piezas (claro)', 'color', '#ffffff'], ['fg', 'Color del texto y el QR (oscuro)', 'color', '#1d3557']],
    items: [
      ['chapa', 'medallaid', '🪪 Chapita para llavero o collar', 1, s => ({ ...kitFicha(s), forma: 'chapa', ancho: 56, qrModo: 'almixid' })],
      ['medalla', 'medallaid', '⭕ Medalla redonda', 0, s => ({ ...kitFicha(s), forma: 'medalla', ancho: 54, qrModo: 'almixid' })],
      ['pulsera', 'medallaid', '⌚ Placa para pulsera (nombre y teléfono)', 1, s => ({ ...kitFicha(s), forma: 'pulsera', ancho: 60, qrModo: 'ninguno' })],
      ['billetera', 'medallaid', '💳 Tarjeta para la billetera', 1, s => ({ ...kitFicha(s), forma: 'chapa', ancho: 85, qrModo: 'almixid', gbase: 1.6 })],
    ],
  },
};
const kidFicha = s => ({ ...s, fNombre: s.nombre + (s.curso ? ' · ' + s.curso : ''), tel: (fichaContacts(s.fContactos)[0] || {}).t || '', linea: 'Si me encontrás, escaneá', fDir: '', fMed: '' });
const kitFicha = s => ({ nombre: s.nombre, linea: s.linea, tel: s.tel, verTel: true, font: s.font, idCode: s.idCode, c1: s.bg, c2: s.fg });
for (const [id, k] of Object.entries(KITS)) tool({ id: id === 'escolar' ? 'kitescolar' : 'kit' + id, name: k.name, cat: id === 'nfc' ? 'negocio' : id === 'cuidado' ? 'deco' : 'texto', emo: k.emo, grad: k.grad, tags: ['Nuevo', 'Multicolor'], desc: k.desc, link: id === 'escolar' ? 'kit' : 'kit/' + id });
let KIT = 'escolar';
const kitDef = () => KITS[KIT];
function kitState() { const k = kitDef(), st = Object.assign(Object.fromEntries(k.fields.map(f => [f[0], f[3]])), store.get(k.key) || {}); st.qty = Object.assign(Object.fromEntries(k.items.map(i => [i[0], i[3]])), st.qty || {}); return st; }
const kitItems = s => kitDef().items.filter(i => !i[5] || i[5](s));
const kitHasFicha = s => { const f = kitDef().aid; return typeof f === 'function' ? f(s) : !!f; };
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
      ${kitHasFicha(s) ? `<div class="box" style="margin:8px 0;padding:10px;background:#f6f7fb"><b>🔗 Almix ID</b><p class="note" style="margin:4px 0">Todas las piezas con QR o NFC abren <b>${esc(aidURL(s.idCode))}</b>. La familia lo activa con la tarjeta (código y PIN) y carga a quién avisar.</p>${CUSTOMER ? '<p class="note" style="margin:0">El código y la tarjeta de activación vienen con tu pedido.</p>' : `<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn acc sm" data-kaid="new">🎟 Usar un código nuevo</button><a class="btn ghost sm" target="_blank" href="${esc(aidURL(s.idCode))}">👁 Ver</a></div>${s.idCode ? '' : '<p class="note" style="margin:4px 0 0;color:#e63946"><b>Falta el código: el QR abre la demo.</b></p>'}`}</div>` : ''}
      <div class="hdr">Qué lleva el kit</div>
      ${kitItems(s).map(i => `<div class="kitrow"><span style="flex:1">${i[2]}</span><input type="number" min="0" max="100" data-kq="${i[0]}" value="${+s.qty[i[0]] || 0}"><button type="button" class="ibtn" data-kv="${i[0]}" title="Ver y retocar esta pieza">👁</button><b data-kp="${i[0]}" style="min-width:92px;text-align:right">…</b></div>`).join('')}
    </div><div class="box" id="kitSum"><p class="note">Calculando precios…</p></div></div>`;
  const save = e => { const st = kitState(); el.querySelectorAll('[data-kf]').forEach(i => st[i.dataset.kf] = i.type === 'checkbox' ? i.checked : i.value); if (e && e.target && (e.target.type === 'checkbox' || e.target.tagName === 'SELECT')) { store.set(k.key, st); return renderKit(KIT); } el.querySelectorAll('[data-kq]').forEach(i => st.qty[i.dataset.kq] = Math.max(0, Math.round(+i.value || 0))); store.set(k.key, st); clearTimeout(kitTimer); kitTimer = setTimeout(kitRefresh, 700); kitFichaSt(); };
  el.querySelectorAll('input,select,textarea').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', save));
  el.querySelectorAll('[data-kv]').forEach(b => b.onclick = () => { const it = k.items.find(x => x[0] === b.dataset.kv); window.open(location.origin + location.pathname + location.search + '#/d/' + it[1] + '/' + packJSON(kitItemState(b.dataset.kv, kitState())), '_blank'); });
  el.querySelectorAll('[data-kaid]').forEach(b => b.onclick = () => {
    if (!aidOk()) return toast('Primero conecta el taller en Ajustes → 🔗 Almix ID', true);
    const tpl = kitDef().aidTpl, c = aidNext(tpl); if (!c) return toast(`No quedan códigos ${tpl} libres: genera más en Ajustes → 🔗 Almix ID`, true);
    const x = aidCodes(), it = x.find(y => y.code === c); if (it) { it.para = k.who(kitState()) || ''; store.set('almixIds', x); }
    const st = kitState(); st.idCode = c; store.set(k.key, st); toast('Código ' + c + ' asignado ✔'); renderKit(KIT);
  });
  kitRefresh();
}
function kitFichaSt() { }
async function kitRefresh() {
  const sum = $('#kitSum'); if (!sum) return; sum.innerHTML = '<p class="note">Calculando precios…</p>';
  const list = await kitCompute(); if (!list || !$('#kitSum')) return; const k = kitDef(), s = kitState(), who = k.who(s) || k.title;
  document.querySelectorAll('[data-kp]').forEach(b => { const r = list.find(x => x.id === b.dataset.kp); b.textContent = r ? `${r.q} × ${money(r.unit)}` : '—'; });
  const units = list.reduce((a, r) => a + r.q, 0), sub = list.reduce((a, r) => a + r.q * r.unit, 0), d = CUSTOMER ? discountFor(units + cartRaw().items.reduce((a, i) => a + i.qty, 0), sub) : { pct: 0 };
  $('#kitSum').innerHTML = `<h3 style="margin-top:0">Total del kit</h3><div class="cartsum"><div><span>${units} piezas</span><span>${money(sub)}</span></div>${d.pct ? `<div style="color:#2a9d8f"><span>${esc(d.why)}</span><span>− ${money(sub * d.pct / 100)}</span></div>` : ''}<div class="ctot"><span>Total</span><span>${money(sub * (1 - d.pct / 100))}</span></div>${d.next ? `<p class="note">🎁 ${esc(d.next)}</p>` : ''}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${CUSTOMER ? '<button type="button" class="btn acc" id="kAdd">🛒 Agregar el kit al carrito</button>' : '<button type="button" class="btn acc" id="kZip">⬇ Descargar kit (3MF)</button><button type="button" class="btn ghost" id="kOrd">📋 Crear pedido</button>'}</div>
    <p class="note">Toca 👁 para ver o retocar una pieza por separado.${CUSTOMER ? '' : ' El ZIP trae un 3MF por pieza con sus colores y la configuración recomendada; imprime la cantidad indicada en el nombre.'}${list.some(r => ['nfc', 'nfcstand'].includes(r.tool)) ? ` Necesitas un sticker NFC (NTAG213/215) por pieza${nfcChip() ? `; el precio ya incluye ${money(nfcChip())} por chip` : ''}.` : ''}</p>`;
  if (CUSTOMER) $('#kAdd').onclick = () => {
    const c = cartGet(); for (const r of list) c.items.push({ id: uid(), tool: r.tool, name: r.t.name, emo: r.t.emo, det: `${who} (${k.title.toLowerCase()})${kitHasFicha(s) ? ' · Almix ID ' + (s.idCode || 'a asignar') : ''} · ${r.label.replace(/^\S+\s/, '')}`, qty: r.q, unit: r.unit, thumb: null, diseno: location.origin + location.pathname + '#/d/' + r.tool + '/' + packJSON(r.st), medidas: '', img: false });
    if (c.items.length === list.length && cartMins()) c.exp = Date.now() + cartMins() * 60000; cartSave(c); toast('Kit agregado al carrito 🛒'); openCart();
  };
  else {
    $('#kZip').onclick = async () => {
      if (kitHasFicha(s) && !s.idCode && !confirm('Falta el código Almix ID: el QR va a abrir la demo. ¿Descargar igual?')) return;
      const files = {}, txt = [`${k.title} · ${who}`, 'Qué filamento cargar en cada posición para cada archivo.', '']; toast('Generando el kit…');
      try { for (const r of list) { await nextFrame(); const parts = await buildFor(r.t, r.st), cfg = printCfg(r.tool, r.st); const fn = `${slug(who)}_${r.id}_x${r.q}.3mf`, sl = slotsFor(parts); files[fn] = threeMF(parts, sl, `${r.t.name} · ${who}`, cfg); txt.push(`${fn}  (imprimir ${r.q})`, ...filamentosDe(parts, sl).map(f => `  Filamento ${f.slot}: ${colorEtiqueta(f.color) || f.color}  (${f.partes.join(', ')})`), ''); }
        files['colores.txt'] = strToU8(txt.join('\r\n'));
        download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), `${slug(k.title)}_${slug(who)}.zip`); toast('Kit listo ✔'); }
      catch (e) { toast('No se pudo generar el kit: ' + e.message, true); }
    };
    $('#kOrd').onclick = () => { const o = store.get('orders') || []; o.push({ id: uid(), creado: today(), cliente: '', contacto: '', producto: `${k.title} · ${who}: ` + list.map(r => `${r.q} ${r.label.replace(/^\S+\s/, '').toLowerCase()}`).join(', '), cant: 1, precio: Math.round(sub), sena: 0, estado: 'pendiente', entrega: '', notas: kitHasFicha(s) ? 'Almix ID ' + (s.idCode || 'a asignar') + (s.idCode ? ' · grabar en el chip: ' + aidURL(s.idCode) + ' · incluir la tarjeta de activación' : '') : '' }); if (saveList('orders', o)) { toast('Pedido creado: completa el cliente en Pedidos ✔'); location.hash = '#/orders'; } };
  }
}
