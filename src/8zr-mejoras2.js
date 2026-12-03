/* ============================== MEJORAS DEL TALLER ==============================
   1) Foto con fondo blanco, gratis y en el aparato (IA de @imgly o «por color» para fondos lisos).
   2) Compartir el catálogo por WhatsApp como mensaje.
   3) Ganancia real contra presupuestada: tiempo real de impresión, gramos reales, fallas y comisión de ML.
   4) Aviso de precios viejos: productos del catálogo que con tus costos de hoy quedaron baratos.
   5) Plan de impresión: reparte entre impresoras, cuenta lo que ya se imprime y dice cuántas horas por día hacen falta.
   6) Filamento: sugiere el carrete por color y avisa si el stock alcanza para lo pendiente. */

/* ---------- 1) Foto con fondo blanco ---------- */
const FB_LIB = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';
let fbLibP = null;
const fbCargarImg = src => new Promise((ok, mal) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = mal; i.src = src; });
/* recorta por color: el fondo es lo parecido al color de los bordes y conectado con ellos */
function fbPorColor(img, tol) {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)), W = Math.round((img.naturalWidth || img.width) * k), H = Math.round((img.naturalHeight || img.height) * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
  const D = x.getImageData(0, 0, W, H), p = D.data, bordes = [];
  for (let i = 0; i < W; i += 4) bordes.push(i, (H - 1) * W + i); for (let j = 0; j < H; j += 4) bordes.push(j * W, j * W + W - 1);
  const med = ch => { const a = bordes.map(i => p[i * 4 + ch]).sort((m, n) => m - n); return a[a.length >> 1]; }, fondo = [med(0), med(1), med(2)];
  const lejos = i => { const r = p[i * 4] - fondo[0], g = p[i * 4 + 1] - fondo[1], b = p[i * 4 + 2] - fondo[2]; return Math.sqrt(r * r * 0.3 + g * g * 0.59 + b * b * 0.11) * 1.7; };
  const bg = new Uint8Array(W * H), pila = []; for (const i of bordes) if (lejos(i) < tol) { bg[i] = 1; pila.push(i); }
  while (pila.length) { const i = pila.pop(), cx = i % W; for (const n of [cx > 0 ? i - 1 : -1, cx < W - 1 ? i + 1 : -1, i - W, i + W]) if (n >= 0 && n < W * H && !bg[n] && lejos(n) < tol) { bg[n] = 1; pila.push(n); } }
  for (let i = 0; i < W * H; i++) if (bg[i]) p[i * 4 + 3] = 0;
  for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) { const i = y * W + xx; if (!bg[i] && (bg[i - 1] || bg[i + 1] || bg[i - W] || bg[i + W])) p[i * 4 + 3] = 140; } // borde suave
  x.putImageData(D, 0, 0); return c;
}
/* producto recortado (con transparencia) → cuadrado 1200 px, fondo blanco, centrado con margen y sombra suave opcional */
function fbComponer(src, sombra) {
  const W = src.width, H = src.height, x = src.getContext ? src.getContext('2d', { willReadFrequently: true }) : null;
  let c0 = src; if (!x) { c0 = document.createElement('canvas'); c0.width = W; c0.height = H; c0.getContext('2d').drawImage(src, 0, 0); }
  const a = c0.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (a[(y * W + i) * 4 + 3] > 60) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const S = 1200, m = S * 0.09, bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min((S - 2 * m) / bw, (S - 2 * m) / bh), dw = bw * k, dh = bh * k, dx = (S - dw) / 2, dy = (S - dh) / 2;
  const out = document.createElement('canvas'); out.width = out.height = S; const o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, S, S);
  if (sombra) { o.save(); o.filter = 'blur(18px)'; o.fillStyle = 'rgba(0,0,0,.18)'; o.beginPath(); o.ellipse(S / 2, dy + dh - 4, dw * 0.42, Math.max(10, dh * 0.035), 0, 0, Math.PI * 2); o.fill(); o.restore(); }
  o.drawImage(c0, x0, y0, bw, bh, dx, dy, dw, dh); return out;
}
/* abre el diálogo; o = { src (dataURL o URL), alUsar(dataURL) } */
function fotoFondoBlanco(o = {}) {
  let d = $('#fbdlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="fbdlg" class="b3dlg mldlg"></dialog>'); d = $('#fbdlg'); }
  const st = { img: null, modo: store.get('fbModo') || 'color', tol: 38, sombra: store.get('fbSombra') ?? true, res: null, ocupado: '', error: '' };
  const pintar = () => {
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 2px">✨ Foto con fondo blanco</h3><p class="note" style="margin:0 0 10px">Para la primera foto de Mercado Libre y el catálogo: deja el producto sobre blanco, centrado y cuadrado (1200 × 1200). Se hace en tu aparato, gratis; la foto no se sube a ningún lado.</p>
      <label class="btn ghost sm fb-file">📷 ${st.img ? 'Elegir otra foto' : 'Elegir foto'}<input type="file" accept="image/*" hidden data-fbf></label>
      <div class="fb-modos"><label class="chk"><input type="radio" name="fbm" value="color"${st.modo === 'color' ? ' checked' : ''}> 🎨 Por color <small>(rápido; foto sobre fondo liso)</small></label><label class="chk"><input type="radio" name="fbm" value="ia"${st.modo === 'ia' ? ' checked' : ''}> 🤖 Automático con IA <small>(cualquier fondo; la primera vez baja unos 40 MB, mejor con Wi-Fi)</small></label></div>
      ${st.modo === 'color' ? `<div class="fld"><label class="l">Cuánto borrar <em>${st.tol}</em></label><input type="range" min="8" max="90" value="${st.tol}" data-fbt style="width:100%"></div>` : ''}
      <label class="chk"><input type="checkbox" data-fbs${st.sombra ? ' checked' : ''}> Sombra suave abajo</label>
      ${st.ocupado ? `<p class="note"><span class="b3spin"></span> ${esc(st.ocupado)}</p>` : ''}${st.error ? `<p class="note" style="color:#c0392b">⚠ ${esc(st.error)}</p>` : ''}
      <div class="fb-prev">${st.img ? `<div><small>Original</small><img src="${st.img.src}" alt=""></div>` : ''}<div><small>Resultado</small>${st.res ? `<img src="${st.res}" alt="">` : '<span class="note">Elegí una foto</span>'}</div></div>
      <div class="b3cbtn"><span>${st.res ? `<button type="button" class="btn ghost sm" data-fbdl>⬇ Descargar JPG</button>` : ''}</span><span>${st.res && o.alUsar ? '<button type="button" class="btn acc sm" data-fbuse>Usar esta foto</button> ' : ''}<button class="btn ghost sm">Cerrar</button></span></div></form>`;
  };
  const procesar = async () => {
    if (!st.img) return; st.error = ''; st.res = null;
    try {
      if (st.modo === 'ia') {
        st.ocupado = 'Cargando la IA…'; pintar();
        fbLibP = fbLibP || import(FB_LIB); const lib = await fbLibP;
        const blob = await (await fetch(st.img.src)).blob();
        const sal = await lib.removeBackground(blob, { output: { format: 'image/png' }, progress: (k, a, t) => { if (/fetch/.test(k) && t) { const s = `Bajando la IA (solo la primera vez)… ${Math.round(a / t * 100)}%`; if (s !== st.ocupado) { st.ocupado = s; const n = d.querySelector('.b3spin'); if (n) n.parentNode.lastChild.textContent = ' ' + s; } } } });
        st.ocupado = 'Recortando…'; pintar();
        const u = URL.createObjectURL(sal), im = await fbCargarImg(u); URL.revokeObjectURL(u);
        const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
        const out = fbComponer(c, st.sombra); if (!out) throw new Error('No encontré el producto en la foto');
        st.res = out.toDataURL('image/jpeg', 0.9);
      } else {
        st.ocupado = 'Recortando…'; pintar(); await new Promise(r => setTimeout(r, 30));
        const out = fbComponer(fbPorColor(st.img, st.tol), st.sombra); if (!out) throw new Error('Borró todo: bajá «Cuánto borrar»');
        st.res = out.toDataURL('image/jpeg', 0.9);
      }
    } catch (e) { st.error = st.modo === 'ia' ? 'No se pudo usar la IA (' + (e.message || 'sin conexión') + '). Probá «Por color».' : e.message; }
    st.ocupado = ''; pintar();
  };
  const cargar = async src => { try { st.img = await fbCargarImg(src); procesar(); } catch { st.error = 'No pude abrir esa foto'; pintar(); } };
  let tt = 0;
  d.oninput = d.onchange = e => { const t = e.target;
    if (t.dataset.fbf !== undefined && t.files && t.files[0]) { const r = new FileReader(); r.onload = () => cargar(r.result); r.readAsDataURL(t.files[0]); }
    if (t.name === 'fbm' && e.type === 'change') { st.modo = t.value; store.set('fbModo', st.modo); procesar(); }
    if (t.dataset.fbs !== undefined && e.type === 'change') { st.sombra = t.checked; store.set('fbSombra', st.sombra); procesar(); }
    if (t.dataset.fbt !== undefined) { st.tol = +t.value; const l = t.parentNode.querySelector('em'); if (l) l.textContent = st.tol; clearTimeout(tt); tt = setTimeout(procesar, e.type === 'change' ? 0 : 250); } };
  d.onclick = e => { const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-fbdl')) { const a = document.createElement('a'); a.href = st.res; a.download = `foto_${slug(Settings.brand)}_${Date.now() % 1e6}.jpg`; a.click(); }
    if (b.hasAttribute('data-fbuse')) { o.alUsar(st.res); d.close(); } };
  pintar(); d.showModal(); if (o.src) cargar(o.src);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-fondob]'); if (!b) return; e.preventDefault(); fotoFondoBlanco(); });

/* ---------- 2) y 4) Catálogo: compartir por WhatsApp, fondo blanco y precios viejos ---------- */
PROD_FIELDS.push({ k: 'gramos', label: 'Gramos por unidad (para controlar el precio)', t: 'num', half: true }, { k: 'horas', label: 'Horas de impresión por unidad', t: 'num', half: true });
function precioSugerido(p, q = cotCfg()) {
  if (!(+p.gramos > 0) || !(+p.horas > 0)) return null;
  const r = cotCalcLinea(cotLinea({ gramos: +p.gramos, horas: +p.horas, medido: true }), q), red = +q.roundTo || 0;
  return { precio: red > 0 ? Math.ceil(r.calculado / red) * red : Math.round(r.calculado), costo: r.costo };
}
function preciosViejos() { // los que con tus costos de hoy quedaron más de 3 % abajo (salvo que hayas dicho «dejarlo así» para ese valor)
  const q = cotCfg(); return (store.get('catalog') || []).map(p => ({ p, s: precioSugerido(p, q) })).filter(({ p, s }) => s && +p.precio > 0 && s.precio > p.precio * 1.03 && !(+p.precioOk >= s.precio));
}
const _mjCatalog = renderCatalog;
renderCatalog = function () {
  _mjCatalog();
  const C = $('#catalog'), list = store.get('catalog') || [], hero = C.querySelector('.hero'); if (!hero) return;
  const bar = hero.querySelector('div:last-child'); if (bar && list.length) bar.insertAdjacentHTML('beforeend', '<button class="btn ghost" id="cWa">📲 Compartir por WhatsApp</button>');
  const viejos = preciosViejos(), sinDatos = list.filter(p => !(+p.gramos > 0 && +p.horas > 0)).length;
  if (viejos.length || (sinDatos && list.length)) hero.insertAdjacentHTML('afterend', `<div class="box mj-viejos">${viejos.length ? `<h3>💲 ${viejos.length} producto${viejos.length > 1 ? 's quedaron baratos' : ' quedó barato'} con tus costos de hoy</h3>
      <table class="tbl" style="box-shadow:none">${viejos.map(({ p, s }) => `<tr><td>${esc(p.nombre)}</td><td style="text-align:right;white-space:nowrap"><s>${money(p.precio)}</s> → <b>${money(s.precio)}</b></td><td style="text-align:right;white-space:nowrap"><small class="note">${p.precio < s.costo ? `perdés ${money(s.costo - p.precio)} por unidad` : `ganás ${Math.round((p.precio - s.costo) / s.costo * 100)}% en vez de ${Math.round(cotCfg().margin)}%`}</small></td><td style="white-space:nowrap"><button class="btn acc sm" data-mjup="${p.id}">Actualizar</button> <button class="btn ghost sm" data-mjok="${p.id}" title="No avisar más hasta que vuelvan a subir los costos">Dejarlo así</button></td></tr>`).join('')}</table>
      ${viejos.length > 1 ? '<button class="btn acc sm" data-mjupall style="margin-top:8px">Actualizar todos</button>' : ''}` : ''}
      ${sinDatos ? `<p class="note" style="margin:${viejos.length ? '10px' : '0'} 0 0">${sinDatos} producto${sinDatos > 1 ? 's' : ''} sin gramos ni horas: editalos (✏️) y cargalos para que avise si el precio queda viejo. Los que pasás desde el presupuesto («Actualizar el catálogo») ya los traen.</p>` : ''}</div>`);
  const setP = (ids, campo) => { const l = store.get('catalog') || [], q = cotCfg(); let n = 0; for (const p of l) if (ids.includes(p.id)) { const s = precioSugerido(p, q); if (!s) continue; if (campo === 'precio') p.precio = s.precio; else p.precioOk = s.precio; n++; } if (n && saveList('catalog', l)) { renderCatalog(); toast(campo === 'precio' ? `${n} precio${n > 1 ? 's' : ''} actualizado${n > 1 ? 's' : ''} ✔` : 'Listo, no aviso más por ese producto hasta que suban los costos'); } };
  C.querySelectorAll('[data-mjup]').forEach(b => b.onclick = () => setP([b.dataset.mjup], 'precio'));
  C.querySelectorAll('[data-mjok]').forEach(b => b.onclick = () => setP([b.dataset.mjok], 'precioOk'));
  const all = C.querySelector('[data-mjupall]'); if (all) all.onclick = () => setP(viejos.map(v => v.p.id), 'precio');
  // ✨ fondo blanco en cada producto con foto
  C.querySelectorAll('[data-ce]').forEach(b => { const p = list.find(x => x.id === b.dataset.ce); if (!p || !p.img) return;
    b.insertAdjacentHTML('afterend', `<button class="ibtn" data-mjfb="${p.id}" title="Foto con fondo blanco">✨ Fondo blanco</button>`); });
  C.querySelectorAll('[data-mjfb]').forEach(b => b.onclick = () => { const p = list.find(x => x.id === b.dataset.mjfb);
    fotoFondoBlanco({ src: p.img, alUsar: async url => { const chica = await resizeImage(await fbCargarImg(url), 640); const l = store.get('catalog') || [], x = l.find(y => y.id === p.id); if (x) { x.img = chica; if (saveList('catalog', l)) { renderCatalog(); toast('Foto actualizada ✔'); } } } }); });
  const wa = $('#cWa'); if (wa) wa.onclick = () => {
    const l = store.get('catalog') || [], pub = store.get('tiendaPub') && typeof tiendaURL === 'function' ? tiendaURL() : '';
    const txt = [`*${Settings.brand}* · productos impresos en 3D ✨`, '', ...l.filter(p => +p.precio > 0).map(p => `• ${p.nombre}: ${money(p.precio)}`), '', pub ? `Mirá fotos y armá tu pedido acá: ${pub}` : 'Hechos a pedido, también personalizados. ¡Escribime y lo coordinamos!'].join('\n');
    navigator.clipboard?.writeText(txt).catch(() => {}); window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); toast('Mensaje armado (también quedó copiado) ✔');
  };
};

/* ---------- 3) Ganancia real ---------- */
const CANALES = [['directo', 'Venta directa / WhatsApp'], ['ml_clasica', 'Mercado Libre · Clásica'], ['ml_premium', 'Mercado Libre · Premium'], ['tienda', 'Tienda online'], ['otro', 'Otro']];
ORDER_FIELDS.splice(Math.max(0, ORDER_FIELDS.findIndex(f => f.k === 'notas')), 0,
  { k: 'canal', label: 'Dónde se vendió', t: 'sel', opts: CANALES, v: 'directo', half: true },
  { k: 'gramosUsados', label: 'Gramos usados de verdad (0 = no sé)', t: 'num', half: true },
  { k: 'horasReal', label: 'Horas reales de impresión (0 = no sé)', t: 'num', half: true });
// al marcar impreso, guarda cuánto tardó de verdad (antes se perdía)
const _mjPrinted = markPrinted;
markPrinted = async function (o) { if (+o.inicio > 0) o.horasReal = Math.round(((+o.horasReal || 0) + (Date.now() - o.inicio) / 3600e3) * 100) / 100; return _mjPrinted(o); };
const mjPorHora = q => { const a = cotCalcLinea(cotLinea({ horas: 1, medido: true }), q), b = cotCalcLinea(cotLinea({ medido: true }), q); return a.costo - b.costo; };
function gananciaReal(o, q = cotCfg(), porH = mjPorHora(q)) {
  const precio = +o.precio || 0, est = +o.costo || 0; if (!(precio > 0) || !(est > 0)) return null;
  const sp = (store.get('spools') || []).find(s => s.id === o.spool), porG = (sp && +sp.precio > 0 && +sp.total > 0 ? sp.precio / (sp.total / 1000) : +q.kgPrice || 0) / 1000;
  const extraG = +o.gramosUsados > 0 && +o.gramos > 0 ? +o.gramosUsados - +o.gramos : 0, fallaG = +o.gramosFalla || 0;
  const extraH = +o.horasReal > 0 && +o.horas > 0 ? +o.horasReal - +o.horas : 0;
  let com = 0; if (/^ml_/.test(o.canal || '') && typeof mlCargos === 'function') { const n = Math.max(1, +o.cant || 1); com = mlCargos(precio / n, o.canal === 'ml_premium' ? 'premium' : 'clasica').total * n; }
  const fil = extraG * porG, falla = fallaG * porG, tiempo = extraH * porH, real = est + fil + falla + tiempo + com;
  return { precio, est, real, gEst: precio - est, gReal: precio - real, fil, falla, tiempo, com, medido: !!(extraG || fallaG || extraH || com) };
}
const _mjStats = renderStats;
renderStats = function () {
  _mjStats();
  const q = cotCfg(), porH = mjPorHora(q), desde = new Date(Date.now() - 183 * 864e5).toISOString().slice(0, 10);
  const L = (store.get('orders') || []).filter(o => o.estado !== 'cancelado' && (o.estado === 'entregado' || stepDone(o, 'impreso')) && orderDate(o) >= desde).map(o => ({ o, g: gananciaReal(o, q, porH) })).filter(x => x.g);
  const box = document.createElement('div'); box.className = 'box mj-real'; box.style.marginTop = '18px';
  if (!L.length) { box.innerHTML = '<h3>🎯 Ganancia real contra presupuestada</h3><p class="note">Todavía no hay pedidos impresos con costo guardado en los últimos 6 meses. Cuando guardás un pedido desde el presupuesto lleva el costo; al imprimir desde ☀ Hoy se guarda el tiempo real y los gramos del carrete.</p>'; $('#stats').appendChild(box); return; }
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), gE = sum(L, x => x.g.gEst), gR = sum(L, x => x.g.gReal), pct = gE ? Math.round(gR / gE * 100) : 0;
  const grupo = f => { const m = {}; for (const x of L) { const k = f(x.o) || '—'; m[k] = m[k] || { n: 0, e: 0, r: 0 }; m[k].n++; m[k].e += x.g.gEst; m[k].r += x.g.gReal; } return Object.entries(m).sort((a, b) => b[1].r - a[1].r); };
  const fila = ([k, v]) => { const d = v.e ? Math.round((v.r - v.e) / Math.abs(v.e) * 100) : 0; return `<tr><td>${esc(k)}</td><td>${v.n}</td><td style="text-align:right">${money(v.e)}</td><td style="text-align:right"><b>${money(v.r)}</b></td><td style="text-align:right;color:${d < -10 ? '#e63946' : d < 0 ? '#b85c00' : '#2a9d8f'};font-weight:700">${d > 0 ? '+' : ''}${d}%</td></tr>`; };
  const cab = t => `<tr class="mj-cab"><td>${t}</td><td>Ped.</td><td style="text-align:right">Presupuestada</td><td style="text-align:right">Real</td><td></td></tr>`;
  const se = sum(L, x => x.g.fil), sf = sum(L, x => x.g.falla), st = sum(L, x => x.g.tiempo), sc = sum(L, x => x.g.com), medidos = L.filter(x => x.g.medido).length;
  const canal = k => (CANALES.find(c => c[0] === k) || [0, k === '—' || !k ? 'Sin indicar' : k])[1];
  box.innerHTML = `<h3>🎯 Ganancia real contra presupuestada <small class="note">últimos 6 meses · ${L.length} pedido${L.length > 1 ? 's' : ''}</small></h3>
    <div class="cards4" style="margin:8px 0 12px"><div class="stat"><small>Presupuestaste ganar</small><b>${money(gE)}</b></div><div class="stat"><small>Ganaste de verdad</small><b style="color:${pct < 90 ? '#e63946' : '#2a9d8f'}">${money(gR)}</b></div><div class="stat"><small>Te quedó</small><b>${pct}%</b></div><div class="stat"><small>Se fue en</small><b style="font-size:13px;line-height:1.35;font-weight:700">${[se > 0 && `filamento de más ${money(se)}`, sf > 0 && `fallas ${money(sf)}`, st > 0 && `tiempo de más ${money(st)}`, sc > 0 && `comisión ML ${money(sc)}`].filter(Boolean).join('<br>') || 'Nada: salió como lo calculaste'}</b></div></div>
    <div class="qgrid" style="grid-template-columns:1fr 1fr"><table class="tbl" style="box-shadow:none">${cab('Producto')}${grupo(o => o.producto).slice(0, 8).map(fila).join('')}</table><table class="tbl" style="box-shadow:none">${cab('Dónde se vendió')}${grupo(o => o.canal).map(([k, v]) => fila([canal(k), v])).join('')}</table></div>
    <p class="note">${medidos < L.length ? `${L.length - medidos} pedido${L.length - medidos > 1 ? 's' : ''} sin datos reales todavía (cuentan como presupuestados). ` : ''}El tiempo real se guarda al marcar «Impreso» en ☀ Hoy después de «▶ Empezar»; los gramos, al elegir el carrete; las fallas, con «Falló». Para Mercado Libre indicá en el pedido «Dónde se vendió».</p>`;
  $('#stats').appendChild(box);
};

/* ---------- 6) Filamento: carrete sugerido, fallas aparte y si alcanza ---------- */
askFilament = async function (o) {
  const sp = (store.get('spools') || []).filter(s => +s.resto > 0); if (!sp.length) return;
  const falla = o.estado === 'pendiente' && !(+o.inicio > 0), txt = `${o.producto || ''} ${o.notas || ''}`.toLowerCase(), g0 = +o.gramos || 0;
  const pista = s => [s.nombre, s.color].filter(Boolean).some(w => String(w).trim().length > 2 && txt.includes(String(w).trim().toLowerCase()));
  const conPista = sp.filter(pista).sort((a, b) => a.resto - b.resto), ult = sp.find(s => s.id === store.get('ultimoSpool'));
  const def = sp.find(s => s.id === o.spool) || conPista.find(s => s.resto >= g0) || conPista[0] || ult || sp[0];
  const r = await formDialog(`${falla ? 'Filamento desperdiciado' : 'Filamento usado'} · ${o.producto}`, [{ k: 's', label: 'Carrete' + (conPista.length ? ' (sugerido por el color del pedido)' : ''), t: 'sel', opts: [['', '— No descontar —'], ...sp.map(s => [s.id, `${s.material} ${s.marca || ''} ${s.nombre || ''} · quedan ${Math.round(s.resto)} g`.replace(/\s+/g, ' ')])], v: def.id }, { k: 'g', label: falla ? 'Gramos desperdiciados' : 'Gramos usados (total del pedido)', t: 'num', v: o.gramos || 0 }]);
  if (!r || !r.s || !(r.g > 0)) return; const all = store.get('spools') || [], s = all.find(x => x.id === r.s); if (!s) return;
  s.resto = Math.max(0, s.resto - r.g); saveList('spools', all); store.set('ultimoSpool', s.id); o.spool = s.id;
  if (falla) o.gramosFalla = (+o.gramosFalla || 0) + r.g; else o.gramosUsados = r.g;
  const alert = store.get('spoolAlert') ?? 150; if (s.resto <= alert) toast(`⚠ Queda poco de ${s.nombre || s.material} (${Math.round(s.resto)} g): está en la lista de compras`, true); else toast(`Descontados ${r.g} g de ${s.nombre || s.material} ✔`);
};
function filamentoPendiente() {
  const pend = ordersAll().filter(o => ['pendiente', 'imprimiendo'].includes(o.estado) && !stepDone(o, 'impreso')), sp = store.get('spools') || [];
  const necesita = pend.reduce((a, o) => a + (+o.gramos || 0), 0), sinG = pend.filter(o => !(+o.gramos > 0)).length, hay = sp.reduce((a, s) => a + Math.max(0, +s.resto || 0), 0);
  return { pend: pend.length, necesita, sinG, hay, falta: Math.max(0, necesita - hay), spools: sp.length };
}
const mjFilBox = () => { const f = filamentoPendiente(); if (!f.pend || !f.spools) return '';
  return `<div class="box mj-fil${f.falta ? ' warn' : ''}"><b>${f.falta ? '⚠ No te alcanza el filamento' : '🧵 Filamento para lo pendiente'}</b>: ${f.pend} pedido${f.pend > 1 ? 's' : ''} sin imprimir necesitan unos <b>${Math.round(f.necesita)} g</b> y tenés <b>${Math.round(f.hay)} g</b> en carretes${f.falta ? ` (faltan ~${Math.round(f.falta)} g)` : ''}.${f.sinG ? ` <small class="note">${f.sinG} pedido${f.sinG > 1 ? 's' : ''} sin gramos cargados no cuentan.</small>` : ''} <small class="note">Revisá que los colores que piden estén entre los carretes.</small></div>`; };
const _mjSpools = renderSpools;
renderSpools = function () { _mjSpools(); const h = $('#spools .hero'), b = mjFilBox(); if (h && b) h.insertAdjacentHTML('afterend', b); };
const _mjHoy = renderHoy;
renderHoy = function () { _mjHoy(); const h = $('#hoy .hero'), f = filamentoPendiente(); if (h && f.falta) h.insertAdjacentHTML('afterend', mjFilBox()); };

/* ---------- 5) Plan de impresión ---------- */
/* cuándo termina una cola de «h» horas imprimiendo «hpd» horas por día: lo que entra hoy termina hoy; si no, a mitad del día que toque */
const planFin = (h, hpd, now = Date.now()) => new Date(now + (h <= hpd ? h * 3600e3 : (Math.ceil(h / hpd) - 1) * 864e5 + 432e5));
function planCalc() {
  const fleet = printerNames(), hpd = Math.max(1, Math.min(24, +store.get('planHours') || 10)), now = Date.now(), day = 864e5;
  const act = ordersAll().filter(o => ['pendiente', 'imprimiendo'].includes(o.estado) && !stepDone(o, 'impreso')).sort((a, b) => (printing(b) - printing(a)) || (a.entrega || '9999').localeCompare(b.entrega || '9999'));
  const q = {}, carga = {}; fleet.forEach(f => { q[f] = []; carga[f] = 0; });
  for (const o of act) {
    const resta = printing(o) ? Math.max(0, (+o.horas || 0) - (now - o.inicio) / 3600e3) : +o.horas || 0;
    let f = fleet.includes(o.impresora) ? o.impresora : null, auto = false;
    if (!f) { f = fleet.reduce((m, x) => carga[x] < carga[m] ? x : m, fleet[0]); auto = true; }
    carga[f] += resta; const finD = planFin(carga[f], hpd, now), finS = finD.toISOString().slice(0, 10);
    const dias = o.entrega ? Math.max(0.5, (new Date(o.entrega + 'T20:00') - now) / day) : 0; // días hasta la entrega (a la noche)
    q[f].push({ o, resta, auto, acc: carga[f], fin: finD, late: !!(o.entrega && +o.horas && finS > o.entrega), dias, necesita: o.entrega && dias > 0 ? carga[f] / dias : 0 });
  }
  const items = Object.values(q).flat(), late = items.filter(x => x.late), req = Math.max(0, ...items.filter(x => x.o.entrega && x.o.entrega >= today()).map(x => x.necesita));
  return { fleet, hpd, q, carga, late, req, sinHoras: items.filter(x => !(+x.o.horas > 0)).length, total: items.length };
}
renderPlan = function () {
  const P = planCalc(), fecha = d => d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }), hs = h => b3dHorasTxt(h);
  const consejo = P.late.length ? (P.req <= 24 ? `Para llegar con todos te harían falta unas <b>${Math.ceil(P.req)} h de impresión por día</b> (hoy calculás ${P.hpd} h), o pasá trabajos a otra impresora.` : 'Ni imprimiendo 24 h por día llegás con todos: avisale a esos clientes o sumá otra impresora.') : '';
  const cols = P.fleet.map(f => `<div class="box pl-col"><h3>🖨 ${esc(f)}</h3><p class="sub">${hs(P.carga[f])} en cola${P.carga[f] ? ` · termina todo ${fecha(planFin(P.carga[f], P.hpd))}` : ''}</p>
    ${P.q[f].map((x, i) => { const o = x.o; return `<div class="pl-it${x.late ? ' late' : ''}${i === 0 ? ' first' : ''}">${i === 0 ? `<small class="pl-tag">${printing(o) ? '🖨 Imprimiendo' : '▶ Sigue'}</small>` : ''}<b>${esc(o.producto)}</b> <small style="color:var(--muted)">× ${o.cant || 1}</small><br><small>${esc(o.cliente || '')} · entrega ${o.entrega ? o.entrega.split('-').reverse().join('/') : '—'}${printing(o) && x.resta ? ` · faltan ${hs(x.resta)}` : ''}</small>
      <div class="pl-ctl"><input type="number" step="0.5" min="0" data-ph="${o.id}" value="${o.horas || ''}" placeholder="horas"><select data-pf="${o.id}"><option value="">Automática${x.auto ? ' (' + esc(f) + ')' : ''}</option>${P.fleet.map(y => `<option value="${esc(y)}"${!x.auto && y === f ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></div>
      <small class="pl-fin">${+o.horas ? (x.late ? '⚠ No llega: termina ' : 'Listo aprox. ') + fecha(x.fin) : 'Cargá las horas de impresión'}</small></div>`; }).join('') || '<p class="note">Sin trabajos.</p>'}</div>`).join('');
  $('#plan').innerHTML = `<div class="hero"><div><h1>Planificador</h1><p>Lo que falta imprimir, ordenado por fecha de entrega y repartido entre tus impresoras (lo que no tiene impresora va a la que se libera primero). Cuenta lo que ya se está imprimiendo.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="note">Horas de impresión por día <input type="number" id="plH" min="1" max="24" value="${P.hpd}" style="width:60px;border:1px solid var(--line);border-radius:8px;padding:5px"></label>${(store.get('impresoras') || []).length ? '' : '<button class="btn ghost" id="plFleet">🖨 Mis impresoras</button>'}<button class="btn ghost" id="plIcs">📅 Exportar calendario</button></div></div>
    ${P.total ? `<div class="box pl-res${P.late.length ? ' warn' : ''}">${P.late.length ? `⚠ <b>${P.late.length} pedido${P.late.length > 1 ? 's' : ''} no llega${P.late.length > 1 ? 'n' : ''} a tiempo</b>: ${P.late.slice(0, 4).map(x => esc(x.o.cliente || x.o.producto)).join(', ')}. ${consejo}` : `✔ Con ${P.hpd} h por día llegás con todo.`}${P.sinHoras ? ` <small class="note">${P.sinHoras} sin horas cargadas: no cuentan.</small>` : ''}</div>` : ''}
    <div class="pl-cols">${cols}</div>`;
  const all = ordersAll(), save = () => { saveList('orders', all); renderPlan(); };
  $('#plH').onchange = e => { store.set('planHours', Math.max(1, Math.min(24, +e.target.value || 10))); renderPlan(); };
  $('#plan').querySelectorAll('[data-ph]').forEach(i => i.onchange = () => { const o = all.find(x => x.id === i.dataset.ph); if (o) { o.horas = +i.value || 0; save(); } });
  $('#plan').querySelectorAll('[data-pf]').forEach(s => s.onchange = () => { const o = all.find(x => x.id === s.dataset.pf); if (o) { o.impresora = s.value; save(); } });
  const fl = $('#plFleet'); if (fl) fl.onclick = async () => { const r = await formDialog('Mis impresoras', [{ k: 'f', label: 'Una por línea (ej: U1, K1 con CFS, K1 Max)', t: 'area', v: printerNames().join('\n') }]); if (r) { store.set('fleet', r.f.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 8)); renderPlan(); } };
  $('#plIcs').onclick = () => download(new Blob([icsFor(all.filter(o => !['entregado', 'cancelado'].includes(o.estado)))], { type: 'text/calendar' }), `entregas_${slug(Settings.brand)}.ics`);
};

/* ---------- Avisos en el Inicio ---------- */
const _mjInicio = renderInicio;
renderInicio = function () {
  _mjInicio();
  const A = $('#inicio .in-avisos'); if (!A) return;
  const v = preciosViejos().length, f = filamentoPendiente(), pl = planCalc().late.length;
  const extra = [pl && `🗓 <b>${pl} pedido${pl > 1 ? 's' : ''} no llega${pl > 1 ? 'n' : ''}</b> con las horas de impresión que tenés: <a href="#/plan">ver el plan</a>`,
    f.falta && f.spools && `🧵 No te alcanza el filamento para lo pendiente (faltan ~${Math.round(f.falta)} g): <a href="#/spools">ver carretes</a>`,
    v && `💲 ${v > 1 ? v + ' productos del catálogo quedaron baratos' : '1 producto del catálogo quedó barato'} con tus costos de hoy: <a href="#/catalog">revisar precios</a>`].filter(Boolean);
  if (!extra.length) return;
  if (A.classList.contains('ok')) { A.classList.remove('ok'); A.innerHTML = '<a href="#/hoy">Ver el día completo →</a>'; }
  A.insertAdjacentHTML('afterbegin', extra.map(x => `<div>${x}</div>`).join(''));
};

document.head.insertAdjacentHTML('beforeend', `<style>
.fb-file{display:inline-flex;align-items:center;gap:6px;cursor:pointer;margin-bottom:8px}
.fb-modos{display:grid;gap:4px;margin:4px 0 8px}.fb-modos small{color:var(--muted)}
.fb-prev{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:10px}.fb-prev>div{display:flex;flex-direction:column;gap:4px}.fb-prev small{color:var(--muted);font-weight:700}
.fb-prev img{width:100%;aspect-ratio:1;object-fit:contain;border:1px solid var(--line);border-radius:10px;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px}
.mj-viejos{margin:14px 0;border-color:rgba(230,150,0,.5)}.mj-viejos h3{margin:0 0 6px}.mj-viejos s{color:var(--muted)}
.mj-cab td{font-size:11.5px;color:var(--muted);text-transform:uppercase;font-weight:800}
.mj-fil{margin:14px 0;font-size:14px}.mj-fil.warn{border-color:#e63946;background:rgba(230,57,70,.06)}
.pl-res{margin:0 0 14px;font-size:14px}.pl-res.warn{border-color:#e63946;background:rgba(230,57,70,.06)}
.pl-cols{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}.pl-col{min-width:260px;flex:1}
.pl-it{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:8px 0}.pl-it.late{border-color:#e63946}.pl-it.first{box-shadow:0 0 0 2px rgba(255,106,61,.35)}
.pl-tag{display:inline-block;font-weight:800;color:var(--accent);margin-bottom:2px}
.pl-ctl{display:flex;gap:6px;align-items:center;margin-top:6px}.pl-ctl input{width:70px;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--bg);color:var(--ink)}.pl-ctl select{flex:1;min-width:0;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--bg);color:var(--ink)}
.pl-fin{color:var(--muted);font-weight:700}.pl-it.late .pl-fin{color:#e63946}
</style>`);
