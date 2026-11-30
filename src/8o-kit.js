
/* ============================== KIT ESCOLAR ============================== */
/* Un solo formulario (nombre, letra, colores, ícono) arma todas las piezas del kit con el mismo estilo. */
tool({ id: 'kitescolar', name: 'Kit escolar completo', cat: 'texto', emo: '🎒', grad: ['#ffecd2', '#fcb69f'], tags: ['Nuevo', 'Multicolor'], desc: 'Arma en un paso etiquetas, banderitas para lápices, regla, llavero, señalador y sello con el mismo nombre, letra y colores. Con precio total y descarga de todo junto.', link: 'kit' });
const KIT_ITEMS = [
  ['etiqueta', '🏷️ Etiquetas para cuadernos y loncheras', 6, s => ({ texto: s.nombre + (s.curso ? '\n' + s.curso : ''), font: s.font, adorno: s.icono, c1: s.bg, c2: s.fg })],
  ['lapiz', '✏️ Banderitas para lápices', 6, s => ({ texto: s.nombre, font: s.font, adorno: 'ninguno', c1: s.bg, c2: s.fg })],
  ['regla', '📏 Regla de 15 cm', 1, s => ({ texto: s.nombre, font: s.font, adorno: s.icono, largo: '15', c1: s.bg, c2: s.fg })],
  ['llavero', '🔑 Llavero para la mochila', 1, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: s.icono, adPos: 'izquierda', c1: s.fg, c2: s.bg })],
  ['senalador', '🔖 Señalador', 1, s => ({ texto: s.nombre, font: s.font, adorno: s.icono, c1: s.bg, c2: s.fg })],
  ['sello', '🖍️ Sello con el nombre', 0, s => ({ fuente: 'texto', texto: s.nombre, font: s.font, adorno: 'ninguno', c1: s.bg, c2: '#ffffff' })],
];
function kitState() { return Object.assign({ nombre: 'Valentina', curso: '3° B', font: 'Fredoka', icono: 'estrella', bg: '#3a86ff', fg: '#ffffff', qty: Object.fromEntries(KIT_ITEMS.map(i => [i[0], i[2]])) }, store.get('kit') || {}); }
function kitItemState(id, s) { const it = KIT_ITEMS.find(i => i[0] === id), t = TOOLS.find(x => x.id === id); return Object.assign(defaults(t), it[3](s)); }
/* Precio de una pieza ya construida, con la misma fórmula del visor */
function priceForParts(t, parts) {
  const sv = [S.tool, S.parts, S.slots]; S.tool = t; S.parts = parts; S.slots = slotsFor(parts);
  try { const e = estimate(); return CUSTOMER ? clientPrice(e) : Math.ceil(e.price); } finally { [S.tool, S.parts, S.slots] = sv; }
}
let kitCalc = null, kitTimer = 0;
async function kitCompute() {
  const s = kitState(), out = [], my = kitCalc = {};
  for (const it of KIT_ITEMS) {
    const q = +s.qty[it[0]] || 0; if (!q) continue; const t = TOOLS.find(x => x.id === it[0]); if (!t) continue;
    const st = kitItemState(it[0], s); let unit = 0;
    try { await ensureFont(s.font); const parts = await buildFor(t, st); unit = priceForParts(t, parts); } catch (e) { console.warn('kit', it[0], e); }
    if (kitCalc !== my) return null; out.push({ id: it[0], label: it[1], q, unit, st, t });
  }
  return out;
}
function renderKit() {
  const s = kitState(), el = $('#kit');
  el.innerHTML = `<div class="hero"><div><h1>🎒 Kit escolar</h1><p>Escribe el nombre una vez y elige letra, colores e ícono: armamos todas las piezas iguales. Elige cuántas quieres de cada una.</p></div>${CUSTOMER ? '<a class="btn ghost" href="#/">← Volver</a>' : ''}</div>
    <div class="kitgrid"><div class="box">
      <div class="two"><div class="fld"><label class="l">Nombre</label><input id="kn" value="${esc(s.nombre)}"></div><div class="fld"><label class="l">Curso o grado <em>opcional, va en las etiquetas</em></label><input id="kc" value="${esc(s.curso)}"></div></div>
      <div class="two"><div class="fld"><label class="l">Tipografía</label><select id="kf">${FONTS.filter(f => !/Stencil|Arial|Georgia/.test(f[0])).map(f => `<option${f[0] === s.font ? ' selected' : ''}>${f[0]}</option>`).join('')}</select></div><div class="fld"><label class="l">Ícono</label><select id="ki">${ORN_OPTS.filter(o => o[0] !== 'imagen').map(o => `<option value="${o[0]}"${o[0] === s.icono ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></div></div>
      <div class="two"><div class="fld"><label class="l">Color de fondo</label><input type="color" id="kbg" value="${s.bg}"></div><div class="fld"><label class="l">Color de las letras</label><input type="color" id="kfg" value="${s.fg}"></div></div>
      <div class="hdr">Qué lleva el kit</div>
      ${KIT_ITEMS.map(i => `<div class="kitrow"><span style="flex:1">${i[1]}</span><input type="number" min="0" max="50" data-kq="${i[0]}" value="${+s.qty[i[0]] || 0}"><button type="button" class="ibtn" data-kv="${i[0]}" title="Ver y retocar esta pieza">👁</button><b data-kp="${i[0]}" style="min-width:92px;text-align:right">…</b></div>`).join('')}
    </div><div class="box" id="kitSum"><p class="note">Calculando precios…</p></div></div>`;
  const save = () => { const st = kitState(); st.nombre = $('#kn').value; st.curso = $('#kc').value; st.font = $('#kf').value; st.icono = $('#ki').value; st.bg = $('#kbg').value; st.fg = $('#kfg').value; el.querySelectorAll('[data-kq]').forEach(i => st.qty[i.dataset.kq] = Math.max(0, Math.round(+i.value || 0))); store.set('kit', st); clearTimeout(kitTimer); kitTimer = setTimeout(kitRefresh, 600); };
  el.querySelectorAll('input,select').forEach(i => i.addEventListener('input', save));
  el.querySelectorAll('[data-kv]').forEach(b => b.onclick = () => window.open(location.origin + location.pathname + location.search + '#/d/' + b.dataset.kv + '/' + packJSON(kitItemState(b.dataset.kv, kitState())), '_blank'));
  kitRefresh();
}
async function kitRefresh() {
  const sum = $('#kitSum'); if (!sum) return; sum.innerHTML = '<p class="note">Calculando precios…</p>';
  const list = await kitCompute(); if (!list || !$('#kitSum')) return;
  document.querySelectorAll('[data-kp]').forEach(b => { const r = list.find(x => x.id === b.dataset.kp); b.textContent = r ? `${r.q} × ${money(r.unit)}` : '—'; });
  const units = list.reduce((a, r) => a + r.q, 0), sub = list.reduce((a, r) => a + r.q * r.unit, 0), d = CUSTOMER ? discountFor(units + cartRaw().items.reduce((a, i) => a + i.qty, 0), sub) : { pct: 0 };
  $('#kitSum').innerHTML = `<h3 style="margin-top:0">Total del kit</h3><div class="cartsum"><div><span>${units} piezas</span><span>${money(sub)}</span></div>${d.pct ? `<div style="color:#2a9d8f"><span>${esc(d.why)}</span><span>− ${money(sub * d.pct / 100)}</span></div>` : ''}<div class="ctot"><span>Total</span><span>${money(sub * (1 - d.pct / 100))}</span></div>${d.next ? `<p class="note">🎁 ${esc(d.next)}</p>` : ''}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${CUSTOMER ? '<button type="button" class="btn acc" id="kAdd">🛒 Agregar el kit al carrito</button>' : '<button type="button" class="btn acc" id="kZip">⬇ Descargar kit (3MF)</button><button type="button" class="btn ghost" id="kOrd">📋 Crear pedido</button>'}</div>
    <p class="note">Toca 👁 para ver o retocar una pieza por separado.${CUSTOMER ? '' : ' El ZIP trae un 3MF por pieza con sus colores y la configuración recomendada; imprime la cantidad indicada en el nombre.'}</p>`;
  const s = kitState();
  if (CUSTOMER) $('#kAdd').onclick = () => { const c = cartGet(); for (const r of list) c.items.push({ id: uid(), tool: r.id, name: r.t.name, emo: r.t.emo, det: s.nombre + ' (kit escolar)', qty: r.q, unit: r.unit, thumb: null, diseno: location.origin + location.pathname + '#/d/' + r.id + '/' + packJSON(r.st), medidas: '', img: false }); if (c.items.length === list.length && cartMins()) c.exp = Date.now() + cartMins() * 60000; cartSave(c); toast('Kit agregado al carrito 🛒'); openCart(); };
  else {
    $('#kZip').onclick = async () => {
      const files = {}; $('#busy').classList.remove('hidden');
      try { for (const r of list) { $('#busy div').lastChild.textContent = 'Generando ' + r.t.name + '…'; await nextFrame(); const parts = await buildFor(r.t, r.st), cfg = printCfg(r.id, r.st); files[`${slug(s.nombre)}_${r.id}_x${r.q}.3mf`] = threeMF(parts, slotsFor(parts), `${r.t.name} · ${s.nombre}`, cfg); }
        download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), `kit_escolar_${slug(s.nombre)}.zip`); toast('Kit listo ✔'); }
      catch (e) { toast('No se pudo generar el kit: ' + e.message, true); } finally { $('#busy div').lastChild.textContent = 'Generando…'; $('#busy').classList.add('hidden'); }
    };
    $('#kOrd').onclick = () => { const o = store.get('orders') || []; o.push({ id: uid(), creado: today(), cliente: '', contacto: '', producto: `Kit escolar · ${s.nombre}: ` + list.map(r => `${r.q} ${r.t.name.toLowerCase()}`).join(', '), cant: 1, precio: Math.round(sub), sena: 0, estado: 'pendiente', entrega: '', notas: '' }); if (saveList('orders', o)) { toast('Pedido creado: completa el cliente en Pedidos ✔'); location.hash = '#/orders'; } };
  }
}
