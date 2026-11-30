
/* ============================== HERRAMIENTAS ============================== */
const P = {
  hdr: label => ({ t: 'hdr', label }),
  num: (k, label, v, min, max, step = 1, o = {}) => ({ t: 'num', k, label, v, min, max, step, ...o }),
  sel: (k, label, v, opts, o = {}) => ({ t: 'sel', k, label, v, opts, ...o }),
  seg: (k, label, v, opts, o = {}) => ({ t: 'seg', k, label, v, opts, ...o }),
  text: (k, label, v, o = {}) => ({ t: 'text', k, label, v, ...o }),
  area: (k, label, v, o = {}) => ({ t: 'area', k, label, v, ...o }),
  chk: (k, label, v, o = {}) => ({ t: 'chk', k, label, v, ...o }),
  color: (k, label, v, o = {}) => ({ t: 'color', k, label, v, ...o }),
  img: (k, label, sample, o = {}) => ({ t: 'img', k, label, sample, ...o }),
  font: (k, label, v, o = {}) => ({ t: 'font', k, label, v, ...o }),
  note: (label, o = {}) => ({ t: 'note', label, ...o }),
};
const TOOLS = [];
const tool = d => { if (!d.link) d.params.push(...FINISH()); TOOLS.push(d); };
const part = (name, geo, color, o = {}) => geo ? { name, geo, color, ...o } : null;
const lightCol = (t, a, b) => { const k = Math.exp(-3.2 * (t - a) / Math.max(0.01, b - a)); return [0.03 + k, 0.025 + 0.86 * k, 0.02 + 0.6 * k]; };
const SIL_OPTS = [['oscuro', 'Partes oscuras'], ['alfa', 'PNG transparente'], ['fondo', 'Quitar color de fondo'], ['ia', 'Quitar fondo con IA (fotos)']];

function imageMasks(img, wmm, pxmm, mode, thr, padmm, mirror = false) {
  const iw = Math.max(4, Math.round(wmm * pxmm)), ih = Math.max(4, Math.round(iw * img.height / img.width));
  const [c, x] = R.canvas(iw, ih, mode === 'alfa' ? 'rgba(0,0,0,0)' : '#fff');
  if (mirror) x.setTransform(-1, 0, 0, 1, iw, 0);
  x.drawImage(img, 0, 0, iw, ih);
  const { sil, dark } = silhouette(x, mode, thr);
  const pad = Math.round(padmm * pxmm), w = iw + 2 * pad, h = ih + 2 * pad;
  const S = new Uint8Array(w * h), D = new Uint8Array(w * h);
  for (let y = 0; y < ih; y++) { S.set(sil.subarray(y * iw, y * iw + iw), (y + pad) * w + pad); D.set(dark.subarray(y * iw, y * iw + iw), (y + pad) * w + pad); }
  return { sil: S, dark: D, w, h };
}
/* Contenido 2D (texto o imagen) en un lienzo con margen. Devuelve campos */
/* ---------- ADORNOS (se dibujan en blanco dentro de un cuadro de lado s) ---------- */
const ORNAMENTS = {
  corazon: ['Corazón', (x, c, y, s) => { heartPath(x, c, y + s * 0.05, s * 1.05); x.fill(); }],
  estrella: ['Estrella', (x, c, y, s) => { starPath(x, c, y + s * 0.04, s * 0.52, s * 0.22); x.fill(); }],
  corona: ['Corona', (x, c, y, s) => { x.beginPath(); x.moveTo(c - s * 0.48, y + s * 0.32); x.lineTo(c - s * 0.48, y - s * 0.22); x.lineTo(c - s * 0.24, y + s * 0.02); x.lineTo(c, y - s * 0.36); x.lineTo(c + s * 0.24, y + s * 0.02); x.lineTo(c + s * 0.48, y - s * 0.22); x.lineTo(c + s * 0.48, y + s * 0.32); x.closePath(); x.fill(); for (const dx of [-0.48, 0, 0.48]) { x.beginPath(); x.arc(c + dx * s, y + (dx ? -0.27 : -0.41) * s, s * 0.07, 0, 7); x.fill(); } }],
  huella: ['Huellita', (x, c, y, s) => { x.beginPath(); x.ellipse(c, y + s * 0.16, s * 0.24, s * 0.2, 0, 0, 7); x.fill(); for (const [dx, dy, a] of [[-0.3, -0.06, -0.4], [-0.11, -0.3, -0.1], [0.11, -0.3, 0.1], [0.3, -0.06, 0.4]]) { x.beginPath(); x.ellipse(c + dx * s, y + dy * s, s * 0.09, s * 0.12, a, 0, 7); x.fill(); } }],
  hueso: ['Hueso', (x, c, y, s) => { x.fillRect(c - s * 0.32, y - s * 0.09, s * 0.64, s * 0.18); for (const dx of [-0.36, 0.36]) for (const dy of [-0.11, 0.11]) { x.beginPath(); x.arc(c + dx * s, y + dy * s, s * 0.13, 0, 7); x.fill(); } }],
  gato: ['Gato', (x, c, y, s) => { x.beginPath(); x.ellipse(c, y + s * 0.08, s * 0.4, s * 0.32, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(c - s * 0.4, y - s * 0.02); x.lineTo(c - s * 0.34, y - s * 0.46); x.lineTo(c - s * 0.08, y - s * 0.2); x.moveTo(c + s * 0.4, y - s * 0.02); x.lineTo(c + s * 0.34, y - s * 0.46); x.lineTo(c + s * 0.08, y - s * 0.2); x.fill(); }],
  flor: ['Flor', (x, c, y, s) => { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; x.beginPath(); x.arc(c + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.24, s * 0.2, 0, 7); x.fill(); } x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(c, y, s * 0.1, 0, 7); x.fill(); x.restore(); }],
  mariposa: ['Mariposa', (x, c, y, s) => { for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(c + sx * s * 0.22, y - s * 0.12, s * 0.22, s * 0.26, sx * 0.5, 0, 7); x.fill(); x.beginPath(); x.ellipse(c + sx * s * 0.18, y + s * 0.2, s * 0.15, s * 0.18, -sx * 0.4, 0, 7); x.fill(); } x.beginPath(); x.ellipse(c, y + s * 0.02, s * 0.05, s * 0.36, 0, 0, 7); x.fill(); }],
  luna: ['Luna', (x, c, y, s) => { x.beginPath(); x.arc(c, y, s * 0.45, 0, 7); x.fill(); x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(c + s * 0.2, y - s * 0.12, s * 0.38, 0, 7); x.fill(); x.restore(); }],
  sol: ['Sol', (x, c, y, s) => { x.beginPath(); x.arc(c, y, s * 0.24, 0, 7); x.fill(); x.lineWidth = s * 0.08; x.lineCap = 'round'; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.beginPath(); x.moveTo(c + Math.cos(a) * s * 0.33, y + Math.sin(a) * s * 0.33); x.lineTo(c + Math.cos(a) * s * 0.47, y + Math.sin(a) * s * 0.47); x.stroke(); } }],
  rayo: ['Rayo', (x, c, y, s) => { x.beginPath(); [[0.1, -0.5], [-0.3, 0.06], [-0.02, 0.06], [-0.12, 0.5], [0.3, -0.08], [0.02, -0.08]].forEach(([a, b], i) => i ? x.lineTo(c + a * s, y + b * s) : x.moveTo(c + a * s, y + b * s)); x.closePath(); x.fill(); }],
  nota: ['Nota musical', (x, c, y, s) => { x.beginPath(); x.ellipse(c - s * 0.12, y + s * 0.3, s * 0.17, s * 0.13, -0.4, 0, 7); x.fill(); x.fillRect(c + s * 0.02, y - s * 0.44, s * 0.08, s * 0.76); x.beginPath(); x.moveTo(c + s * 0.1, y - s * 0.44); x.quadraticCurveTo(c + s * 0.36, y - s * 0.3, c + s * 0.3, y - s * 0.06); x.quadraticCurveTo(c + s * 0.26, y - s * 0.24, c + s * 0.1, y - s * 0.24); x.fill(); }],
  arcoiris: ['Arcoíris', (x, c, y, s) => { x.lineWidth = s * 0.09; for (const r of [0.44, 0.31, 0.18]) { x.beginPath(); x.arc(c, y + s * 0.22, s * r, Math.PI, 0); x.stroke(); } }],
  diamante: ['Diamante', (x, c, y, s) => { x.beginPath(); x.moveTo(c - s * 0.42, y - s * 0.14); x.lineTo(c - s * 0.22, y - s * 0.36); x.lineTo(c + s * 0.22, y - s * 0.36); x.lineTo(c + s * 0.42, y - s * 0.14); x.lineTo(c, y + s * 0.42); x.closePath(); x.fill(); }],
  hoja: ['Hoja', (x, c, y, s) => { x.save(); x.translate(c, y); x.rotate(-Math.PI / 4); x.beginPath(); x.moveTo(0, -s * 0.5); x.bezierCurveTo(s * 0.42, -s * 0.25, s * 0.38, s * 0.3, 0, s * 0.46); x.bezierCurveTo(-s * 0.38, s * 0.3, -s * 0.42, -s * 0.25, 0, -s * 0.5); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = s * 0.05; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -s * 0.36); x.lineTo(0, s * 0.36); for (const t of [-0.16, 0.02, 0.2]) { x.moveTo(0, s * t); x.lineTo(s * 0.18, s * (t - 0.14)); x.moveTo(0, s * t); x.lineTo(-s * 0.18, s * (t - 0.14)); } x.stroke(); x.restore(); }],
  imagen: ['Imagen propia', (x, c, y, s) => { const im = TS.adImg; if (!im) return; const k = s / Math.max(im.width, im.height); x.drawImage(im, c - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); }],
  pelota: ['Pelota', (x, c, y, s) => { x.beginPath(); x.arc(c, y, s * 0.45, 0, 7); x.fill(); x.save(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = s * 0.06; x.beginPath(); x.arc(c, y, s * 0.45, 0, 7); x.moveTo(c - s * 0.45, y); x.quadraticCurveTo(c, y - s * 0.2, c + s * 0.45, y); x.moveTo(c, y - s * 0.45); x.quadraticCurveTo(c + s * 0.2, y, c, y + s * 0.45); x.stroke(); x.restore(); }],
};
const ORN_OPTS = [['ninguno', 'Sin adorno'], ...Object.entries(ORNAMENTS).map(([k, v]) => [k, v[0]])];
const ORN_POS = [['izquierda', 'Izquierda'], ['derecha', 'Derecha'], ['ambos', 'Ambos lados'], ['arriba', 'Arriba']];
/* Dibuja el adorno junto a la tinta ya dibujada en el lienzo */
/* Dibuja el adorno pegado a la tinta ya dibujada: mide la forma real del adorno y deja un espacio chico,
   así el borde de la base une adorno y texto en una sola pieza */
function drawOrnament(ctx, kind, pos, s, mirror = false) {
  if (!kind || kind === 'ninguno' || !ORNAMENTS[kind]) return;
  const { width: w, height: h } = ctx.canvas, bb = R.bbox(R.field(ctx), w, h); if (!bb) return;
  const S2 = Math.ceil(s * 1.6), [oc, ox] = R.canvas(S2, S2); ox.fillStyle = '#fff'; ox.strokeStyle = '#fff';
  if (mirror) ox.setTransform(-1, 0, 0, 1, S2, 0);
  ORNAMENTS[kind][1](ox, S2 / 2, S2 / 2, s);
  const ob = R.bbox(R.field(ox), S2, S2); if (!ob) return;
  const g = Math.max(2, s * 0.07), ow = ob.w, oh = ob.h;
  const put = (x0, y0) => ctx.drawImage(oc, ob.x0, ob.y0, ow, oh, Math.round(x0), Math.round(y0), ow, oh);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighten';
  if (pos === 'arriba') put(bb.cx - ow / 2, bb.y0 - g - oh);
  else { if (pos !== 'derecha') put(bb.x0 - g - ow, bb.cy - oh / 2); if (pos !== 'izquierda') put(bb.x1 + g, bb.cy - oh / 2); }
  ctx.restore();
}
async function content2D(p, padmm, { mirror = false, fill = false } = {}) {
  if (p.fuente === 'imagen') {
    if (!p.img) throw new Error('Sube una imagen');
    const pxmm = clamp(Math.sqrt(3e6 / ((p.anchoImg + 2 * padmm) ** 2)), 4, 10);
    const src = p.silueta === 'ia' ? await removeBg(p.img) : p.img;
    const m = imageMasks(src, p.anchoImg, pxmm, p.silueta === 'ia' ? 'alfa' : p.silueta, p.umbral, padmm, mirror);
    let sil = m.sil; if (fill) sil = R.fillHoles(sil, m.w, m.h);
    return { pxmm, w: m.w, h: m.h, main: R.fromBin(sil, m.w, m.h, 1), detail: R.fromBin(m.dark, m.w, m.h, 0.8), mainBin: sil };
  }
  await ensureFont(p.font);
  const m = measureText(p.texto, p.font, 100);
  const orn = p.adorno && p.adorno !== 'ninguno', os = p.tam * (p.adTam || 1.1), side = orn && p.adPos !== 'arriba' ? os * 1.3 * (p.adPos === 'ambos' ? 2 : 1) : 0, up = orn && p.adPos === 'arriba' ? os * 1.3 : 0;
  const Wmm = m.w / 100 * p.tam + 2 * padmm + p.tam * 0.6 + side * 2, Hmm = m.h / 100 * p.tam + 2 * padmm + p.tam * 0.6 + up * 2;
  const pxmm = clamp(Math.sqrt(3e6 / (Wmm * Hmm)), 4, 12);
  const w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm);
  const [c, x] = R.canvas(w, h); if (mirror) x.setTransform(-1, 0, 0, 1, w, 0);
  drawText(x, p.texto, p.font, p.tam * pxmm, w / 2, h / 2);
  if (orn) drawOrnament(x, p.adorno, mirror ? ({ izquierda: 'derecha', derecha: 'izquierda' }[p.adPos] || p.adPos) : p.adPos, os * pxmm, mirror);
  const main = R.field(x); let mainBin = R.bin(main);
  if (fill) { mainBin = R.fillHoles(mainBin, w, h); }
  return { pxmm, w, h, main: fill ? R.union(main, R.fromBin(mainBin, w, h, 0.8)) : main, detail: main, mainBin };
}
const srcParams = (defText, defFont, defSize, defW, sample = 'icon') => [
  P.seg('fuente', 'Contenido', 'texto', [['texto', 'Texto'], ['imagen', 'Imagen']]),
  P.area('texto', 'Texto', defText, { if: p => p.fuente === 'texto' }),
  P.font('font', 'Tipografía', defFont, { if: p => p.fuente === 'texto' }),
  P.num('tam', 'Tamaño de letra (mm)', defSize, 4, 120, 0.5, { if: p => p.fuente === 'texto' }),
  P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS, { if: p => p.fuente === 'texto' }),
  P.seg('adPos', 'Posición del adorno', 'izquierda', ORN_POS, { if: p => p.fuente === 'texto' && p.adorno !== 'ninguno' }),
  P.num('adTam', 'Tamaño del adorno (× letra)', 1.1, 0.5, 2.5, 0.05, { if: p => p.fuente === 'texto' && p.adorno !== 'ninguno' }),
  P.img('adImg', 'Imagen del adorno (silueta oscura o PNG)', null, { if: p => p.fuente === 'texto' && p.adorno === 'imagen' }),
  P.img('img', 'Imagen', sample, { if: p => p.fuente === 'imagen' }),
  P.sel('silueta', 'Cómo recortar la imagen', 'oscuro', SIL_OPTS, { if: p => p.fuente === 'imagen' }),
  P.num('umbral', 'Umbral', 0.5, 0.05, 0.95, 0.01, { if: p => p.fuente === 'imagen' }),
  P.num('anchoImg', 'Ancho de la imagen (mm)', defW, 10, 240, 1, { if: p => p.fuente === 'imagen' }),
];

/* ---------- LITOFANÍA ---------- */
function cylinderSheet(T, nu, nv, Rin, H, colorFn) {
  return sheetGeo(nu, nv,
    (i, j) => { const a = 2 * Math.PI * i / nu, r = Rin + T[j * nu + i]; return [r * Math.cos(a), r * Math.sin(a), j * H / (nv - 1)]; },
    (i, j) => { const a = 2 * Math.PI * i / nu; return [Rin * Math.cos(a), Rin * Math.sin(a), j * H / (nv - 1)]; }, true, colorFn);
}
function lampBase(Rout, hole, color) {
  const s = circleShape(0, 0, Rout + 3); s.holes.push(circleShape(0, 0, hole / 2, true));
  return part('Base para luz LED', extrude([s], -2.4, 2.8, 48), color);
}
tool({
  id: 'litofania', name: 'Haz tu litofanía', cat: 'luz', emo: '🖼️', grad: ['#ffd89b', '#c9772e'], tags: ['Popular'],
  desc: 'Convierte una foto en una litofanía plana, curva o en cilindro para lámpara.',
  params: [
    P.img('img', 'Foto', 'scene'),
    P.seg('forma', 'Forma', 'plana', [['plana', 'Plana'], ['curva', 'Curva'], ['cilindro', 'Lámpara']]),
    P.sel('silueta', 'Contorno', 'rect', [['rect', 'Rectángulo'], ['corazon', 'Corazón'], ['circulo', 'Círculo'], ['ovalo', 'Óvalo'], ['hexagono', 'Hexágono'], ['estrella', 'Estrella'], ['nube', 'Nube']], { if: p => p.forma === 'plana' }),
    P.chk('soporte', 'Soporte para pararla', false, { if: p => p.forma === 'plana' }),
    P.chk('argolla', 'Argolla para llavero o para colgar en la ventana', false, { if: p => p.forma === 'plana' }),
    P.num('ancho', 'Ancho (mm)', 120, 30, 250, 1, { if: p => p.forma !== 'cilindro' }),
    P.num('curv', 'Curvatura (°)', 120, 20, 300, 5, { if: p => p.forma === 'curva' }),
    P.num('diam', 'Diámetro (mm)', 80, 30, 200, 1, { if: p => p.forma === 'cilindro' }),
    P.num('alto', 'Alto (mm)', 110, 20, 250, 1, { if: p => p.forma === 'cilindro' }),
    P.hdr('Grosor y luz'),
    P.num('tmin', 'Grosor mínimo (mm)', 0.8, 0.4, 2, 0.1),
    P.num('tmax', 'Grosor máximo (mm)', 3.0, 1.5, 6, 0.1),
    P.num('marco', 'Marco (mm)', 3, 0, 15, 0.5),
    P.sel('res', 'Detalle', '0.25', [['0.2', 'Muy alto (0.2 mm)'], ['0.25', 'Alto (0.25 mm)'], ['0.3', 'Medio (0.3 mm)'], ['0.4', 'Rápido (0.4 mm)']]),
    P.chk('base', 'Base para vela/luz LED', true, { if: p => p.forma === 'cilindro' }),
    P.num('hueco', 'Hueco de la base (mm)', 40, 10, 120, 1, { if: p => p.forma === 'cilindro' && p.base }),
    P.hdr('Imagen'),
    P.num('brillo', 'Brillo', 0, -0.5, 0.5, 0.01),
    P.num('contraste', 'Contraste', 1.1, 0.4, 2.5, 0.05),
    P.num('suave', 'Suavizado', 0, 0, 3, 1),
    P.chk('invertir', 'Invertir (negativo)', false),
    P.chk('luz', 'Vista con luz de fondo', true),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una foto');
    const mob = innerWidth < 860 || matchMedia('(pointer:coarse)').matches, cyl = p.forma === 'cilindro';
    /* En el celular se limita la cantidad de puntos para que el visor no se quede sin memoria */
    let res = +p.res; if (mob) { const area = cyl ? Math.PI * p.diam * p.alto : p.ancho * p.ancho; res = Math.max(res, Math.sqrt(area / 160000)); }
    const Wmm = cyl ? Math.PI * p.diam : p.ancho;
    const fc = Math.round(p.marco / res);
    let nu = cyl ? Math.round(Wmm / res) : Math.round(Wmm / res) + 1;
    const innerW = cyl ? nu : nu - 2 * fc;
    let nv = cyl ? Math.round(p.alto / res) + 1 : Math.round((innerW * p.img.height / p.img.width)) + 2 * fc;
    const iu = innerW, iv = nv - 2 * fc;
    let g = imageGray(p.img, iu, iv, { fit: 'cover' });
    g = adjustGray(g, { bright: p.brillo, contrast: p.contraste, invert: p.invertir });
    g = blurGrid(g, iu, iv, p.suave);
    const T = new Float32Array(nu * nv), tmin = p.tmin, tmax = Math.max(p.tmax, tmin + 0.2);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const ii = cyl ? i : i - fc, jj = (nv - 1 - j) - fc;
      T[j * nu + i] = (ii >= 0 && ii < iu && jj >= 0 && jj < iv) ? tmin + (1 - g[jj * iu + ii]) * (tmax - tmin) : tmax;
    }
    const colorFn = p.luz ? (i, j) => lightCol(T[j * nu + i], tmin, tmax) : null;
    const Hmm = (nv - 1) * res; let geo;
    if (cyl) {
      geo = cylinderSheet(T, nu, nv, p.diam / 2 - tmax, Hmm, colorFn);
    } else if (p.forma === 'curva') {
      const span = p.curv * Math.PI / 180, Rc = Wmm / span;
      geo = sheetGeo(nu, nv,
        (i, j) => { const a = Math.PI / 2 - span / 2 + span * i / (nu - 1), r = Rc + T[j * nu + i]; return [r * Math.cos(a), r * Math.sin(a), j * res]; },
        (i, j) => { const a = Math.PI / 2 - span / 2 + span * i / (nu - 1); return [Rc * Math.cos(a), Rc * Math.sin(a), j * res]; }, false, colorFn);
      geo.rotateZ(Math.PI);
    } else {
      if (p.silueta && p.silueta !== 'rect') {
        const cw = nu - 1, ch = nv - 1, mf = drawField(cw, ch, x => drawBaseShape(x, p.silueta, { cx: cw / 2, cy: ch / 2, w: cw * (p.silueta === 'circulo' ? 0.7 : p.silueta === 'estrella' ? 0.6 : p.silueta === 'nube' ? 0.95 : 0.88), h: ch * (p.silueta === 'circulo' ? 0.7 : p.silueta === 'estrella' ? 0.6 : 0.88) }, 0, 0));
        const mb = R.bin(mf), o = new Uint8Array(cw * ch); for (let k = 0; k < o.length; k++) o[k] = mb[k] ? 0 : 1; const dd = R.edt(o, cw, ch), mask = new Uint8Array(cw * ch);
        for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) mask[j * cw + i] = mb[(ch - 1 - j) * cw + i];
        const T2 = new Float32Array(nu * nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const ci = Math.min(cw - 1, i), cj = Math.min(ch - 1, ch - 1 - Math.min(ch - 1, j)), d = dd[cj * cw + ci]; T2[j * nu + i] = d * res < p.marco + 0.5 ? tmax : T[j * nu + i]; }
        geo = maskedHeightSolid(mask, nu, nv, res, k => T2[k], null, p.luz ? k => lightCol(T2[k], tmin, tmax) : null);
      } else geo = sheetGeo(nu, nv, (i, j) => [i * res, j * res, T[j * nu + i]], (i, j) => [i * res, j * res, 0], false, colorFn);
      geo.rotateX(Math.PI / 2);
    }
    const parts = [part('Litofanía', geo, '#f4efe6', { smooth: true, unlit: p.luz })];
    if (p.forma === 'plana' && p.argolla) { geo.computeBoundingBox(); const bb = geo.boundingBox, cxm = (bb.min.x + bb.max.x) / 2; let zt = bb.max.z;
      if (p.silueta && p.silueta !== 'rect') { const pa = geo.attributes.position; let zc = -1e9; for (let k = 0; k < pa.count; k++) if (Math.abs(pa.getX(k) - cxm) < 1.5) zc = Math.max(zc, pa.getZ(k)); if (zc > -1e9) zt = zc; }
      const ro = 4.6, rh = 2.1, px = 12, n = Math.ceil(2 * (ro + 1) * px), f = drawField(n, n, x => { x.beginPath(); x.arc(n / 2, n / 2, ro * px, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(n / 2, n / 2, rh * px, 0, 7); x.fill(); }), rg = R.geo(f, n, n, px, 0, Math.min(tmax, 3));
      if (rg) { rg.translate(-n / px / 2, -n / px / 2, 0); rg.rotateX(Math.PI / 2); rg.translate(cxm, bb.max.y, zt + ro - 2.2); parts.push(part('Argolla', rg, '#f4efe6')); } }
    if (cyl && p.base) parts.push(lampBase(p.diam / 2, p.hueco, '#e9e4da'));
    if (p.forma === 'plana' && p.soporte) { const m = new Mesher(), L = Wmm * 0.55, x0 = (Wmm - L) / 2, g = tmax + 0.4; m.box(x0, -g - 6, -5, x0 + L, 6, 0.01); m.box(x0, -g - 3, 0, x0 + L, -g, 7); m.box(x0, 0, 0, x0 + L, 3, 10); parts.push(part('Soporte', m.geo(), '#3d3d48')); }
    return { parts, note: (res > +p.res ? `En el celular la vista previa usa menos detalle (${res.toFixed(2)} mm); para el archivo final con todo el detalle descárgalo desde la computadora. ` : '') + 'Imprime al 100 % de relleno, en blanco y de pie. Capa 0.12 mm recomendada.' + (p.argolla && p.forma === 'plana' ? ' La argolla va arriba: pasa una argolla de llavero o un hilo para colgarla en la ventana.' : '') };
  }
});

/* ---------- LÁMPARA DE PATRONES ---------- */
function patternFn(kind, rep, H, circ, seed) {
  const s = circ / rep, rnd = rng(seed);
  const seeds = []; const rows = Math.ceil(H / s) + 2;
  for (let r = -1; r < rows; r++) for (let c = 0; c < rep; c++) seeds.push([c + 0.15 + 0.7 * rnd(), r + 0.15 + 0.7 * rnd()]);
  return (x, y) => {
    const u = x / s, v = y / s;
    switch (kind) {
      case 'ondas': return 0.5 + 0.5 * Math.sin(2 * Math.PI * (u + 0.35 * Math.sin(2 * Math.PI * v / 1.6)));
      case 'rombos': { const a = Math.abs(frac(u + v) - 0.5) + Math.abs(frac(u - v) - 0.5); return 1 - smooth(0.12, 0.22, Math.abs(a - 0.5)); }
      case 'lunares': { const dx = frac(u) - 0.5, dy = frac(v + (Math.floor(u) % 2) * 0.5) - 0.5; return smooth(0.22, 0.32, Math.hypot(dx, dy)); }
      case 'espiral': return 0.5 + 0.5 * Math.sin(2 * Math.PI * (u + v * 0.7));
      case 'rayas': return smooth(0.3, 0.7, Math.abs(frac(u) - 0.5) * 2);
      case 'ladrillos': { const v2 = v * 2, row = Math.floor(v2), uu = u + (row % 2) * 0.5; return (frac(v2) < 0.14 || frac(uu) < 0.07) ? 1 : 0.08; }
      case 'escamas': { const row = Math.floor(v * 1.6), lu = frac(u + (row % 2) * 0.5) - 0.5, lv = frac(v * 1.6) - 0.15; const d = Math.hypot(lu, lv); return 1 - smooth(0.03, 0.09, Math.abs(d - 0.48)); }
      case 'estrellas': { const row = Math.floor(v), lu = frac(u + (row % 2) * 0.5) - 0.5, lv = frac(v) - 0.5, a = Math.atan2(lv, lu), r = Math.hypot(lu, lv), rs = 0.16 + 0.12 * Math.pow(Math.abs(Math.cos(2.5 * a)), 2); return smooth(rs - 0.02, rs + 0.03, r); }
      case 'corazones': { const row = Math.floor(v), lx = (frac(u + (row % 2) * 0.5) - 0.5) * 3.2, ly = -(frac(v) - 0.45) * 3.2, q = (lx * lx + ly * ly - 1) ** 3 - lx * lx * ly ** 3; return q < 0 ? 0 : 1; }
      case 'panal': {
        const rx = 1, ry = 1.7320508, px = u, py = v * ry / 1.5;
        const ax = ((px % rx) + rx) % rx - 0.5, ay = ((py % ry) + ry) % ry - ry / 2;
        const bx = (((px - 0.5) % rx) + rx) % rx - 0.5, by = (((py - ry / 2) % ry) + ry) % ry - ry / 2;
        const [gx, gy] = (ax * ax + ay * ay < bx * bx + by * by) ? [ax, ay] : [bx, by];
        const cx = Math.abs(gx), cy = Math.abs(gy), d = Math.max(cx * 0.5 + cy * 0.8660254, cx);
        return 1 - smooth(0.03, 0.09, 0.5 - d);
      }
      case 'voronoi': default: {
        let d1 = 9, d2 = 9; const cu = Math.floor(u), cv = Math.floor(v);
        for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) {
          const col = cu + du, row = cv + dv, cc = ((col % rep) + rep) % rep;
          const sd = seeds[(row + 1) * rep + cc]; if (!sd) continue;
          const d = Math.hypot(u - (col + sd[0] - cc), v - sd[1]);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        return 1 - smooth(0.04, 0.12, d2 - d1);
      }
    }
  };
}
tool({
  id: 'lampara', name: 'Lámpara de patrones', cat: 'luz', emo: '🏮', grad: ['#3a2f5b', '#e9a15a'],
  desc: 'Pantalla cilíndrica con patrones que dejan pasar la luz. Ideal con vela LED.',
  params: [
    P.sel('patron', 'Patrón', 'voronoi', [['voronoi', 'Celdas orgánicas'], ['panal', 'Panal'], ['ondas', 'Ondas'], ['rombos', 'Rombos'], ['lunares', 'Lunares'], ['espiral', 'Espiral'], ['rayas', 'Rayas'], ['ladrillos', 'Ladrillos'], ['escamas', 'Escamas'], ['estrellas', 'Estrellas'], ['corazones', 'Corazones']]),
    P.num('cono', 'Boca superior (% del diámetro)', 100, 50, 160, 1),
    P.num('rep', 'Repeticiones alrededor', 9, 3, 30, 1),
    P.num('seed', 'Variación', 7, 1, 999, 1, { if: p => p.patron === 'voronoi' }),
    P.num('diam', 'Diámetro (mm)', 85, 40, 200, 1),
    P.num('alto', 'Alto (mm)', 120, 30, 250, 1),
    P.num('tmin', 'Grosor fino (mm)', 0.6, 0.4, 2, 0.1),
    P.num('tmax', 'Grosor grueso (mm)', 2.4, 1.2, 5, 0.1),
    P.num('marco', 'Aro superior/inferior (mm)', 4, 0, 15, 0.5),
    P.chk('invertir', 'Invertir patrón', false),
    P.chk('base', 'Base para vela LED', true),
    P.num('hueco', 'Hueco de la base (mm)', 40, 10, 120, 1, { if: p => p.base }),
    P.chk('luz', 'Vista con luz', true),
  ],
  async build(p) {
    const res = 0.4, circ = Math.PI * p.diam, nu = Math.round(circ / res), nv = Math.round(p.alto / res) + 1, fc = Math.round(p.marco / res);
    const f = patternFn(p.patron, p.rep, p.alto, circ, p.seed), T = new Float32Array(nu * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      let v = f(i * res, j * res); if (p.invertir) v = 1 - v;
      T[j * nu + i] = (j < fc || j >= nv - fc) ? p.tmax : p.tmin + v * (p.tmax - p.tmin);
    }
    const Rb = p.diam / 2 - p.tmax, Rj = j => Rb * (1 + ((p.cono || 100) - 100) / 100 * j / (nv - 1));
    const geo = sheetGeo(nu, nv, (i, j) => { const a = 2 * Math.PI * i / nu, r = Rj(j) + T[j * nu + i]; return [r * Math.cos(a), r * Math.sin(a), j * p.alto / (nv - 1)]; }, (i, j) => { const a = 2 * Math.PI * i / nu, r = Rj(j); return [r * Math.cos(a), r * Math.sin(a), j * p.alto / (nv - 1)]; }, true, p.luz ? (i, j) => lightCol(T[j * nu + i], p.tmin, p.tmax) : null);
    const parts = [part('Pantalla', geo, '#f2ede4', { smooth: true, unlit: p.luz })];
    if (p.base) parts.push(lampBase(p.diam / 2, p.hueco, '#e8e2d8'));
    return { parts, note: 'Imprime en blanco o natural con 100 % de relleno y velocidad moderada.' };
  }
});

/* ---------- LETRERO CON NOMBRE ---------- */
tool({
  id: 'letrero', name: 'Letrero con nombre', cat: 'texto', emo: '✍️', grad: ['#ffdde1', '#ee9ca7'], tags: ['Multicolor'],
  desc: 'Nombre en 3D con base de contorno o placa. Incluye estilo inicial grande + nombre.',
  params: [
    P.seg('modo', 'Estilo', 'nombre', [['nombre', 'Solo nombre'], ['inicial', 'Inicial + nombre']]),
    P.area('texto', 'Texto', 'Jessica'),
    P.font('font', 'Tipografía', 'Pacifico'),
    P.num('tam', 'Tamaño de letra (mm)', 40, 8, 150, 1),
    P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS),
    P.seg('adPos', 'Posición del adorno', 'derecha', ORN_POS, { if: p => p.adorno !== 'ninguno' }),
    P.num('adTam', 'Tamaño del adorno (× letra)', 0.9, 0.4, 2.5, 0.05, { if: p => p.adorno !== 'ninguno' }), ADIMG(),
    P.area('sub', 'Subtítulo (opcional)', ''), P.font('fontS', 'Tipografía del subtítulo', 'Poppins', { if: p => p.sub.trim() }), P.num('tamS', 'Tamaño del subtítulo (mm)', 12, 4, 80, 0.5, { if: p => p.sub.trim() }),
    P.text('ini', 'Inicial (vacío = primera letra)', '', { if: p => p.modo === 'inicial' }),
    P.font('fontI', 'Tipografía de la inicial', 'Fredoka', { if: p => p.modo === 'inicial' }),
    P.num('tamI', 'Tamaño de la inicial (mm)', 120, 30, 250, 1, { if: p => p.modo === 'inicial' }),
    P.hdr('Relieve y base'),
    P.num('alto', 'Alto de las letras (mm)', 4, 0.6, 20, 0.2),
    P.seg('base', 'Base', 'contorno', [['contorno', 'Contorno'], ['placa', 'Placa'], ['ninguna', 'Ninguna']]),
    P.num('margen', 'Margen de la base (mm)', 4, 1, 25, 0.5, { if: p => p.base !== 'ninguna' }),
    P.num('gbase', 'Grosor de la base (mm)', 3, 1, 12, 0.2, { if: p => p.base !== 'ninguna' }),
    P.sel('formaPlaca', 'Forma de la placa', 'redondeado', BASE_SHAPES.filter(s => s[0] !== 'contorno'), { if: p => p.base === 'placa' }),
    P.num('radio', 'Radio de esquinas (mm)', 6, 0, 40, 1, { if: p => p.base === 'placa' && p.formaPlaca === 'redondeado' }),
    P.chk('agujeros', 'Agujeros para colgar', false, { if: p => p.base === 'placa' }),
    P.hdr('Colores'),
    P.color('c1', 'Letras', '#ff6b8a'), P.color('c3', 'Inicial', '#ffd166', { if: p => p.modo === 'inicial' }), P.color('c2', 'Base', '#ffffff', { if: p => p.base !== 'ninguna' }),
    ...TSP(), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    if (!p.texto.trim()) throw new Error('Escribe un texto');
    const ini = p.modo === 'inicial';
    await ensureFont(p.font); if (ini) await ensureFont(p.fontI);
    const ch = ini ? (p.ini.trim() || Array.from(p.texto.trim())[0].toUpperCase()) : '';
    const mN = measureText(p.texto, p.font, 100), nW = mN.w / 100 * p.tam, nH = mN.h / 100 * p.tam;
    let iW = 0, iH = 0; if (ini) { const mI = measureText(ch, p.fontI, 100); iW = mI.w / 100 * p.tamI; iH = mI.h / 100 * p.tamI; }
    const pad = (p.base === 'ninguna' ? 0 : p.margen) + 6 + p.tam * 0.35 + (p.adorno !== 'ninguno' ? p.tam * p.adTam * 1.3 : 0);
    const hasSub = !!p.sub.trim(); if (hasSub) await ensureFont(p.fontS); const mS = hasSub ? measureText(p.sub, p.fontS, 100) : { w: 0, h: 0 };
    const Wmm = Math.max(nW, iW, mS.w / 100 * (p.tamS || 12)) + 2 * pad + (p.formaPlaca && !['redondeado', 'rect'].includes(p.formaPlaca) ? p.tam : 0), Hmm = Math.max(nH, iH) + nH * 0.6 + 2 * pad + (hasSub ? mS.h / 100 * p.tamS * 1.6 : 0) + (p.formaPlaca && !['redondeado', 'rect'].includes(p.formaPlaca) ? p.tam : 0);
    const pxmm = clamp(Math.sqrt(4e6 / (Wmm * Hmm)), 3, 10), w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm);
    const [cn, xn] = R.canvas(w, h); drawText(xn, p.texto, p.font, p.tam * pxmm, w / 2, h / 2 + (ini ? iH * 0.22 * pxmm : 0));
    if (p.adorno !== 'ninguno') drawOrnament(xn, p.adorno, p.adPos, p.tam * p.adTam * pxmm);
    if (hasSub) { const b0 = R.bbox(R.field(xn), w, h); const sh = mS.h / 100 * p.tamS * pxmm; drawText(xn, p.sub, p.fontS, p.tamS * pxmm, w / 2, b0.y1 + p.tamS * 0.35 * pxmm + sh / 2); }
    const fN = R.field(xn); let fI = null;
    if (ini) { const [ci, xi] = R.canvas(w, h); drawText(xi, ch, p.fontI, p.tamI * pxmm, w / 2, h / 2 - nH * 0.1 * pxmm); fI = R.field(xi); }
    const U = ini ? R.union(fN, fI) : fN;
    let fB = null;
    if (p.base === 'contorno') fB = R.dilate(R.bin(U), w, h, p.margen * pxmm);
    else if (p.base === 'placa') {
      const bb = R.bbox(U, w, h); const m = p.margen * pxmm;
      const [cb, xb] = R.canvas(w, h); drawBaseShape(xb, p.formaPlaca || 'redondeado', bb, m, p.radio * pxmm);
      if (p.agujeros) { const r = 2.2 * pxmm; xb.fillStyle = '#000'; for (const hx of [bb.x0 - m + m * 0.5 + r, bb.x1 + m - m * 0.5 - r]) { xb.beginPath(); xb.arc(hx, bb.y0 - m + m * 0.5 + r, r, 0, 7); xb.fill(); } }
      fB = R.field(xb);
    }
    const z0 = fB ? p.gbase : 0, parts = [];
    if (fB) parts.push(part('Base', R.geo(fB, w, h, pxmm, 0, p.gbase), p.c2));
    if (ini) parts.push(part('Inicial', R.geo(fI, w, h, pxmm, z0, p.alto), p.c3));
    parts.push(part('Nombre', R.geo(fN, w, h, pxmm, z0, p.alto + (ini ? Math.max(1, p.alto * 0.5) : 0)), p.c1));
    return { parts, note: 'Para multicolor: importa todas las piezas a la vez y acepta "cargar como un solo objeto".' };
  }
});

/* ---------- LLAVERO ---------- */
tool({
  id: 'llavero', name: 'Llavero personalizado', cat: 'texto', emo: '🔑', grad: ['#a1c4fd', '#c2e9fb'], tags: ['Multicolor'],
  desc: 'Llavero con nombre o con tu imagen/logo, con borde y argolla.',
  params: [
    ...srcParams('Sofía', 'Fredoka', 14, 40),
    P.chk('detalle', 'Resaltar partes oscuras en relieve', true, { if: p => p.fuente === 'imagen' && p.silueta !== 'oscuro' }),
    P.hdr('Forma'),
    P.sel('formaBase', 'Forma de la base', 'contorno', BASE_SHAPES),
    P.num('borde', 'Borde (mm)', 2.5, 0.8, 10, 0.1),
    P.num('gbase', 'Grosor base (mm)', 3, 1, 8, 0.2),
    P.num('rel', 'Relieve (mm)', 1.2, 0.2, 5, 0.1),
    P.seg('argolla', 'Argolla', 'izquierda', [['izquierda', 'Izquierda'], ['arriba', 'Arriba'], ['ninguna', 'Sin argolla']]),
    P.num('agujero', 'Diámetro agujero (mm)', 4.5, 2, 12, 0.1, { if: p => p.argolla !== 'ninguna' }),
    P.hdr('Colores'), P.color('c1', 'Relieve', '#2b2d42'), P.color('c2', 'Base', '#ffd166'),
    ...TSP(p => p.fuente === 'texto'), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    const ringR = p.agujero / 2 + 2.6;
    const shaped = p.formaBase && p.formaBase !== 'contorno';
    const C = await content2D(p, p.borde + ringR * 2 + 4 + (shaped ? 6 + (p.tam || 14) * 0.7 : 0));
    const { w, h, pxmm } = C;
    let base = shaped ? drawField(w, h, x => drawBaseShape(x, p.formaBase, R.bbox(C.main, w, h), p.borde * pxmm, 3 * pxmm)) : R.dilate(C.mainBin, w, h, p.borde * pxmm);
    const parts = [];
    let hole = null;
    if (p.argolla !== 'ninguna') {
      const bb = R.bbox(base, w, h); const [cr, xr] = R.canvas(w, h); const [ch2, xh] = R.canvas(w, h);
      let cx, cy;
      if (p.argolla === 'izquierda') { cy = Math.round(bb.cy); let x = 0; while (x < w && base[cy * w + x] < 0.5) x++; if (x >= w) x = bb.x0; cx = x - ringR * pxmm * 0.35; }
      else { cx = Math.round(bb.cx); let y = 0; while (y < h && base[y * w + cx] < 0.5) y++; if (y >= h) y = bb.y0; cy = y - ringR * pxmm * 0.35; }
      xr.fillStyle = '#fff'; xr.beginPath(); xr.arc(cx, cy, ringR * pxmm, 0, 7); xr.fill();
      xh.fillStyle = '#fff'; xh.beginPath(); xh.arc(cx, cy, p.agujero / 2 * pxmm, 0, 7); xh.fill();
      hole = R.field(xh); base = R.sub(R.union(base, R.field(xr)), hole);
    }
    parts.push(part('Base', R.geo(base, w, h, pxmm, 0, p.gbase), p.c2));
    let top = null;
    if (p.fuente === 'texto') top = C.main;
    else if (p.silueta === 'oscuro') top = C.main;
    else if (p.detalle) top = C.detail;
    if (top) { if (hole) top = R.sub(top, hole); parts.push(part('Relieve', R.geo(top, w, h, pxmm, p.gbase, p.rel), p.c1)); }
    return { parts };
  }
});

/* ---------- SELLO ---------- */
tool({
  id: 'sello', name: 'Fabricante de sellos', cat: 'texto', emo: '🔖', grad: ['#f6d365', '#fda085'],
  desc: 'Sello con texto, logo o dibujo (ya en espejo) y mango aparte.',
  params: [
    ...srcParams('Hecho\ncon amor', 'Dancing Script', 9, 35),
    P.hdr('Sello'),
    P.sel('forma', 'Forma de la base', 'circulo', BASE_SHAPES),
    P.num('margen', 'Margen (mm)', 3, 1, 15, 0.5),
    P.num('gbase', 'Grosor base (mm)', 4, 2, 10, 0.5),
    P.num('rel', 'Relieve (mm)', 1.6, 0.6, 4, 0.1),
    P.chk('mango', 'Incluir mango', true),
    P.hdr('Colores'), P.color('c1', 'Relieve', '#e63946'), P.color('c2', 'Base y mango', '#f1faee'),
    ...TSP(p => p.fuente === 'texto'), ...RELIEFP(false),
  ],
  async build(p) {
    const C = await content2D(p, p.margen + 14, { mirror: true });
    const { w, h, pxmm } = C; const bb = R.bbox(C.main, w, h); if (!bb) throw new Error('Contenido vacío');
    let fB; const m = p.margen * pxmm;
    if (p.forma === 'contorno') fB = R.dilate(C.mainBin, w, h, m);
    else {
      fB = drawField(w, h, x => { x.save(); x.translate(w, 0); x.scale(-1, 1); drawBaseShape(x, p.forma, { ...bb, cx: w - bb.cx }, m, 3 * pxmm); x.restore(); });
    }
    const parts = [part('Base del sello', R.geo(fB, w, h, pxmm, 0, p.gbase), p.c2), part('Relieve (espejo)', R.geo(C.main, w, h, pxmm, p.gbase, p.rel), p.c1)];
    if (p.mango) {
      const bb2 = R.bbox(fB, w, h); const rb = clamp(Math.min(bb2.w, bb2.h) / pxmm * 0.32, 9, 24);
      const prof = [[0, 0], [rb, 0], [rb, 2.5], [rb * 0.5, 7], [rb * 0.42, 24], [rb * 0.8, 34], [rb * 0.82, 38], [rb * 0.55, 43], [0, 44]].map(q => new THREE.Vector2(q[0], q[1]));
      const g = new THREE.LatheGeometry(prof, 48); g.deleteAttribute('uv'); g.rotateX(Math.PI / 2); fixOrientation(g);
      g.translate((bb2.x1 / pxmm) + rb + 6, (h - bb2.cy) / pxmm, 0);
      parts.push(part('Mango (pegar al dorso)', g, p.c2, { smooth: true }));
    }
    return { parts, note: 'El relieve ya está en espejo para que el sello imprima correctamente. Pega el mango con cianoacrilato.' };
  }
});

/* ---------- CORTADOR DE GALLETAS ---------- */
tool({
  id: 'cortador', name: 'Cortador de galletas', cat: 'imagen', emo: '🍪', grad: ['#fbd786', '#c6a87a'],
  desc: 'Convierte una silueta o texto en un cortador con pestaña de refuerzo.',
  params: [
    ...srcParams('Ana', 'Luckiest Guy', 45, 70),
    P.hdr('Cortador'),
    P.num('pared', 'Grosor de pared (mm)', 1.0, 0.5, 3, 0.1),
    P.num('altura', 'Altura (mm)', 12, 5, 30, 0.5),
    P.num('pestana', 'Ancho de pestaña (mm)', 3, 0, 10, 0.5),
    P.num('gpest', 'Grosor de pestaña (mm)', 1.6, 0.6, 4, 0.1),
    P.chk('marcador', 'Sello marcador interior (marca el dibujo en la masa)', false),
    P.num('marcAlto', 'Alto de las líneas del marcador (mm)', 2.5, 1, 6, 0.1, { if: p => p.marcador }),
    P.color('c1', 'Color', '#4cc9f0'),
    ...TSP(p => p.fuente === 'texto'),
  ],
  async build(p) {
    const C = await content2D(p, p.pared + p.pestana + 3, { fill: true });
    const { w, h, pxmm } = C;
    const S = p.fuente === 'texto' ? R.dilate(C.mainBin, w, h, 1.2 * pxmm) : C.main;
    const Sb = R.bin(S); const d = R.edt(Sb, w, h);
    const ring = new Float32Array(w * h), fl = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) { ring[k] = Math.min(clamp(p.pared * pxmm - d[k] + 0.5, 0, 1), 1 - S[k]); fl[k] = Math.min(clamp((p.pared + p.pestana) * pxmm - d[k] + 0.5, 0, 1), 1 - S[k]); }
    const parts = [part('Pared cortante', R.geo(ring, w, h, pxmm, 0, p.altura), p.c1)];
    if (p.pestana > 0) parts.push(part('Pestaña', R.geo(fl, w, h, pxmm, 0, p.gpest), p.c1));
    if (p.marcador) {
      const M = await content2D(p, p.pared + p.pestana + 3, { mirror: true, fill: true }), Sm = p.fuente === 'texto' ? R.dilate(M.mainBin, M.w, M.h, 1.2 * M.pxmm) : M.main;
      const o = new Uint8Array(M.w * M.h); for (let k = 0; k < o.length; k++) o[k] = Sm[k] > 0.5 ? 0 : 1; const dd = R.edt(o, M.w, M.h), er = (mm) => { const f = new Float32Array(M.w * M.h); for (let k = 0; k < f.length; k++) f[k] = clamp(dd[k] - mm * M.pxmm + 0.5, 0, 1); return f; };
      const db = R.bin(M.detail), di = new Uint8Array(db.length); for (let k = 0; k < db.length; k++) di[k] = db[k] ? 0 : 1;
      const dOut = R.edt(db, M.w, M.h), dIn = R.edt(di, M.w, M.h), lw = 0.5 * M.pxmm, edge = new Float32Array(db.length);
      for (let k = 0; k < edge.length; k++) edge[k] = clamp(lw - (db[k] ? dIn[k] : dOut[k]) + 0.5, 0, 1);
      const baseM = er(p.pared + 0.6), lines = R.inter(edge, er(p.pared + 1.4)), off = w / pxmm + 10;
      const g1 = R.geo(baseM, M.w, M.h, M.pxmm, 0, 3), g2 = R.geo(lines, M.w, M.h, M.pxmm, 2.99, p.marcAlto); for (const g of [g1, g2]) g && g.translate(off, 0, 0);
      parts.push(part('Marcador: base', g1, '#f4d58d'), part('Marcador: líneas (en espejo)', g2, '#f4d58d'));
    }
    return { parts, note: 'Usa PLA o PETG apto para alimentos y lava antes de usar.' };
  }
});

/* ---------- PLACA EN RELIEVE ---------- */
tool({
  id: 'relieve', name: 'Placa en relieve', cat: 'imagen', emo: '🗿', grad: ['#d7d2cc', '#304352'],
  desc: 'Convierte cualquier imagen en una placa con relieve para decorar paredes.',
  params: [
    P.img('img', 'Imagen', 'art'),
    P.num('ancho', 'Ancho (mm)', 120, 30, 250, 1),
    P.num('gbase', 'Grosor base (mm)', 2, 0.6, 8, 0.2),
    P.num('rel', 'Profundidad del relieve (mm)', 3, 0.4, 15, 0.1),
    P.chk('invertir', 'Oscuro = más alto', false),
    P.num('suave', 'Suavizado', 1, 0, 4, 1),
    P.num('contraste', 'Contraste', 1, 0.4, 2.5, 0.05),
    P.num('marco', 'Marco (mm)', 4, 0, 15, 0.5),
    P.num('marcoAlto', 'Alto del marco sobre la base (mm)', 3.5, 0, 15, 0.1, { if: p => p.marco > 0 }),
    P.sel('res', 'Detalle', '0.3', [['0.25', 'Alto'], ['0.3', 'Medio'], ['0.4', 'Rápido']]),
    P.color('c1', 'Color', '#d9d4cc'),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una imagen');
    const res = +p.res, nu = Math.round(p.ancho / res) + 1, fc = Math.round(p.marco / res), iu = nu - 2 * fc;
    const iv = Math.round(iu * p.img.height / p.img.width), nv = iv + 2 * fc;
    let g = adjustGray(imageGray(p.img, iu, iv), { contrast: p.contraste, invert: p.invertir }); g = blurGrid(g, iu, iv, p.suave);
    const Hh = new Float32Array(nu * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const ii = i - fc, jj = (nv - 1 - j) - fc; Hh[j * nu + i] = (ii >= 0 && ii < iu && jj >= 0 && jj < iv) ? p.gbase + g[jj * iu + ii] * p.rel : p.gbase + p.marcoAlto; }
    return { parts: [part('Placa', sheetGeo(nu, nv, (i, j) => [i * res, j * res, Hh[j * nu + i]], (i, j) => [i * res, j * res, 0]), p.c1, { smooth: true })] };
  }
});

/* ---------- LIENZO DE COLOR (pintura con filamento) ---------- */
tool({
  id: 'croma', name: 'Lienzo de color', cat: 'imagen', emo: '🎨', grad: ['#f093fb', '#f5576c'], tags: ['Multicolor'],
  desc: 'Pintura con filamento por capas: cambia de color a ciertas alturas y la luz crea los tonos.',
  params: [
    P.img('img', 'Imagen', 'art'),
    P.num('ancho', 'Ancho (mm)', 100, 30, 250, 1),
    P.num('capa', 'Altura de capa (mm)', 0.08, 0.04, 0.28, 0.02),
    P.num('gbase', 'Base (mm)', 0.48, 0.16, 2, 0.04),
    P.num('hmax', 'Altura máxima (mm)', 2.0, 0.8, 5, 0.04),
    P.num('nc', 'Número de colores', 4, 2, 6, 1),
    P.color('k1', 'Color 1 (base, más oscuro)', '#141414'), P.color('k2', 'Color 2', '#8a2d3b'), P.color('k3', 'Color 3', '#e07a3f', { if: p => p.nc >= 3 }),
    P.color('k4', 'Color 4', '#f2c14e', { if: p => p.nc >= 4 }), P.color('k5', 'Color 5', '#f6e7b4', { if: p => p.nc >= 5 }), P.color('k6', 'Color 6', '#ffffff', { if: p => p.nc >= 6 }),
    P.num('contraste', 'Contraste', 1.1, 0.4, 2.5, 0.05), P.num('suave', 'Suavizado', 1, 0, 3, 1), P.chk('invertir', 'Invertir', false),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una imagen');
    const res = 0.25, nu = Math.round(p.ancho / res) + 1, nv = Math.round(nu * p.img.height / p.img.width);
    let g = adjustGray(imageGray(p.img, nu, nv), { contrast: p.contraste, invert: p.invertir }); g = blurGrid(g, nu, nv, p.suave);
    const cols = [p.k1, p.k2, p.k3, p.k4, p.k5, p.k6].slice(0, p.nc).map(hexToRgb), n = p.nc;
    const snap = z => Math.round(z / p.capa) * p.capa;
    const sw = []; for (let k = 1; k < n; k++) sw.push(snap(p.gbase + (p.hmax - p.gbase) * (k - 0.5) / (n - 0.5)));
    const Hh = new Float32Array(nu * nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) Hh[j * nu + i] = p.gbase + g[(nv - 1 - j) * nu + i] * (p.hmax - p.gbase);
    const colAt = z => { let k = 0; while (k < sw.length && z >= sw[k]) k++; const a = cols[k], prev = k > 0 ? sw[k - 1] : 0, next = k < sw.length ? sw[k] : p.hmax + 0.3; const t = clamp((z - prev) / (next - prev), 0, 1) * 0.55; const b = cols[Math.max(0, k - 1)]; return [lerp(b[0], a[0], 0.45 + t), lerp(b[1], a[1], 0.45 + t), lerp(b[2], a[2], 0.45 + t)]; };
    const geo = sheetGeo(nu, nv, (i, j) => [i * res, j * res, Hh[j * nu + i]], (i, j) => [i * res, j * res, 0], false, (i, j) => colAt(Hh[j * nu + i]));
    const hx = c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    let html = `<b>Cambios de color</b> (añádelos en el laminador)<table><tr><td>Inicio</td><td><span class="dot" style="background:${hx(cols[0])}"></span> Color 1</td></tr>`;
    sw.forEach((z, k) => { html += `<tr><td>${z.toFixed(2)} mm · capa ${Math.round(z / p.capa)}</td><td><span class="dot" style="background:${hx(cols[k + 1])}"></span> Color ${k + 2}</td></tr>`; });
    html += '</table>';
    return { parts: [part('Lienzo', geo, '#ffffff', { smooth: true, unlit: true })], html, note: 'Usa la altura de capa indicada y 100 % de relleno.' };
  }
});

/* ---------- QR ---------- */
tool({
  id: 'qr', name: 'Placa con código QR', cat: 'negocio', emo: '🔳', grad: ['#e0eafc', '#7f8fa6'], tags: ['Multicolor'],
  desc: 'QR para tu Instagram, WhatsApp, WiFi o menú. Con texto y agujero de llavero opcional.',
  params: [
    P.sel('tipo', 'Tipo de QR', 'url', [['url', 'Enlace / URL'], ['wa', 'WhatsApp'], ['wifi', 'Red WiFi'], ['texto', 'Texto libre']]),
    P.text('url', 'Enlace', 'https://instagram.com/eltallerdealmix', { if: p => p.tipo === 'url' }),
    P.text('tel', 'Número (con código de país)', '5491122334455', { if: p => p.tipo === 'wa' }),
    P.text('msg', 'Mensaje inicial', 'Hola, quiero hacer un pedido', { if: p => p.tipo === 'wa' }),
    P.text('ssid', 'Nombre de la red', 'MiWiFi', { if: p => p.tipo === 'wifi' }),
    P.text('pass', 'Contraseña', '', { if: p => p.tipo === 'wifi' }),
    P.area('txt', 'Texto', 'Gracias por tu compra', { if: p => p.tipo === 'texto' }),
    P.hdr('Placa'),
    P.num('lado', 'Tamaño del QR (mm)', 60, 25, 200, 1),
    P.num('gbase', 'Grosor base (mm)', 2, 1, 6, 0.2),
    P.num('rel', 'Relieve (mm)', 1, 0.4, 3, 0.1),
    P.num('quiet', 'Margen (módulos)', 2, 1, 6, 1),
    P.num('radio', 'Radio esquinas (mm)', 3, 0, 15, 0.5),
    P.seg('modulo', 'Estilo de los cuadritos', 'cuadrado', [['cuadrado', 'Cuadrados'], ['redondo', 'Redondeados'], ['puntos', 'Puntos']]),
    P.sel('icono', 'Ícono en el centro', 'ninguno', ORN_OPTS.filter(o => o[0] !== 'imagen')),
    P.text('etiqueta', 'Texto debajo', 'Escanéame'),
    P.font('font', 'Tipografía', 'Poppins'),
    P.num('tamE', 'Tamaño del texto (mm)', 8, 3, 30, 0.5),
    P.chk('agujero', 'Agujero de llavero', false),
    P.hdr('Colores'), P.color('c1', 'Código', '#111111'), P.color('c2', 'Base', '#ffffff'),
  ],
  async build(p) {
    let data = p.url;
    if (p.tipo === 'wa') data = `https://wa.me/${p.tel.replace(/\D/g, '')}${p.msg ? '?text=' + encodeURIComponent(p.msg) : ''}`;
    if (p.tipo === 'wifi') { const e = s => s.replace(/([\\;,:"])/g, '\\$1'); data = `WIFI:T:${p.pass ? 'WPA' : 'nopass'};S:${e(p.ssid)};P:${e(p.pass)};;`; }
    if (p.tipo === 'texto') data = p.txt;
    if (!data) throw new Error('Completa el contenido del QR');
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, p.icono && p.icono !== 'ninguno' ? 'H' : 'M'); q.addData(data); q.make();
    const n = q.getModuleCount(), m = p.lado / n, Q = p.quiet * m;
    const hasLbl = !!p.etiqueta.trim(); const lblH = hasLbl ? p.tamE * 1.5 : 0;
    const W = p.lado + 2 * Q, H = p.lado + 2 * Q + lblH;
    const mesh = new Mesher(); const x0 = -p.lado / 2, yTop = H / 2 - Q;
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!q.isDark(r, c)) { c++; continue; } let e = c; while (e < n && q.isDark(r, e)) e++; mesh.box(x0 + c * m, yTop - (r + 1) * m, p.gbase - 0.01, x0 + e * m, yTop - r * m, p.gbase + p.rel); c = e; } }
    const shapes = [rrShape(0, 0, W, H, p.radio)];
    if (p.agujero) { const t = circleShape(0, H / 2 + 4.5, 6.5); t.holes.push(circleShape(0, H / 2 + 4.5, 2.6, true)); shapes.push(t); }
    const parts = [part('Base', extrude(shapes, 0, p.gbase, 16), p.c2)];
    let codeGeos = [mesh.geo()];
    if ((p.modulo && p.modulo !== 'cuadrado') || (p.icono && p.icono !== 'ninguno')) {
      const px = 12, S2 = Math.ceil(p.lado * px), ic = p.icono && p.icono !== 'ninguno', hole = ic ? Math.round(n * 0.24) : 0, c0 = Math.floor((n - hole) / 2);
      const f = drawField(S2, S2, x => { const mm = S2 / n; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { if (!q.isDark(r, c)) continue; if (ic && r >= c0 - 1 && r <= c0 + hole && c >= c0 - 1 && c <= c0 + hole) continue; x.beginPath(); if (p.modulo === 'puntos') x.arc((c + 0.5) * mm, (r + 0.5) * mm, mm * 0.47, 0, 7); else if (p.modulo === 'redondo') x.roundRect(c * mm + 0.4, r * mm + 0.4, mm - 0.8, mm - 0.8, mm * 0.34); else x.rect(c * mm, r * mm, mm + 0.6, mm + 0.6); x.fill(); } if (ic) ORNAMENTS[p.icono][1](x, S2 / 2, S2 / 2, hole * mm * 0.92); });
      const g = R.geo(f, S2, S2, px, p.gbase - 0.01, p.rel + 0.01, { minArea: 1, eps: 0.2 }); if (g) { g.translate(x0, yTop - p.lado, 0); codeGeos = [g]; }
    }
    if (hasLbl) { const tg = await textGeo(p.etiqueta, p.font, p.tamE, p.gbase - 0.01, p.rel + 0.01); if (tg) { tg.translate(0, -H / 2 + lblH / 2 + Q * 0.3, 0); codeGeos.push(tg); } }
    parts.push(part('Código y texto', merge(codeGeos), p.c1));
    return { parts, note: 'Prueba escanear la vista previa con tu celular antes de imprimir. Usa colores con buen contraste.' };
  }
});

/* ---------- BANDEJA BENTO ---------- */
tool({
  id: 'bento', name: 'Bandeja organizadora Bento', cat: 'org', emo: '🍱', grad: ['#c3f0ca', '#4c9a6a'],
  desc: 'Bandeja paramétrica para cajones y escritorios. Divide cada fila como quieras.',
  params: [
    P.num('ancho', 'Ancho exterior (mm)', 160, 30, 350, 1),
    P.num('largo', 'Largo exterior (mm)', 110, 30, 350, 1),
    P.num('alto', 'Alto (mm)', 35, 8, 150, 1),
    P.text('filas', 'Divisiones por fila (ej: 3, 2, 4)', '3, 2'),
    P.num('altDiv', 'Alto de divisores (%)', 90, 30, 100, 5),
    P.num('pared', 'Pared exterior (mm)', 2, 0.8, 6, 0.1),
    P.num('div', 'Grosor divisores (mm)', 1.2, 0.6, 5, 0.1),
    P.num('piso', 'Piso (mm)', 1.6, 0.6, 6, 0.1),
    P.num('radio', 'Radio esquinas (mm)', 6, 0, 30, 0.5),
    P.color('c1', 'Color', '#7fc8a9'),
  ],
  async build(p) {
    const W = p.ancho, L = p.largo, w = p.pared, r = p.radio;
    const ring = rrShape(0, 0, W, L, r); ring.holes.push(rrHole(0, 0, W - 2 * w, L - 2 * w, Math.max(0.5, r - w)));
    const geos = [extrude([rrShape(0, 0, W, L, r)], 0, p.piso, 12), extrude([ring], 0, p.alto, 12)];
    const rows = p.filas.split(/[,;\s]+/).map(Number).filter(v => v > 0).slice(0, 20); if (!rows.length) rows.push(1);
    const iw = W - 2 * w, il = L - 2 * w, rh = il / rows.length, hd = p.alto * p.altDiv / 100, mesh = new Mesher(), t = p.div / 2;
    for (let k = 1; k < rows.length; k++) { const y = L / 2 - w - k * rh; mesh.box(-iw / 2 - 0.2, y - t, 0, iw / 2 + 0.2, y + t, hd); }
    rows.forEach((c, k) => { const yT = L / 2 - w - k * rh, yB = yT - rh; for (let i = 1; i < Math.min(c, 30); i++) { const x = -iw / 2 + i * iw / c; mesh.box(x - t, yB - 0.2, 0, x + t, yT + 0.2, hd); } });
    if (!mesh.empty) geos.push(mesh.geo());
    return { parts: [part('Bandeja', merge(geos), p.c1)] };
  }
});

/* ---------- CAJA CON TAPA ---------- */
/* Tapas: encaje (labio interior), exterior (tipo caja de zapatos), deslizante (corre por ranuras), con imanes, o sin tapa.
   Compartimientos: cuadrícula, solo a lo ancho, solo a lo largo, medidas distintas (proporciones) o filas con distinta cantidad. */
const numList = s => String(s || '').split(/[,;\s]+/).map(Number).filter(v => v > 0).slice(0, 12);
function boxDividers(p, x0, x1, y0, y1, z0, z1, t) {
  const m = new Mesher(), W = x1 - x0, D = y1 - y0, h = t / 2, cuts = l => { const s = l.reduce((a, b) => a + b, 0); let acc = 0; return l.slice(0, -1).map(v => (acc += v) / s); };
  const vx = f => { const x = x0 + f * W; m.box(x - h, y0 - 0.1, z0, x + h, y1 + 0.1, z1); }, hy = (f, a = x0, b = x1) => { const y = y0 + f * D; m.box(a - 0.1, y - h, z0, b + 0.1, y + h, z1); };
  const eq = n => Array.from({ length: Math.max(1, Math.round(n || 1)) }, () => 1);
  if (p.comp === 'ninguno') return null;
  if (p.comp === 'ancho') cuts(eq(p.divX)).forEach(f => vx(f));
  else if (p.comp === 'largo') cuts(eq(p.divY)).forEach(f => hy(f));
  else if (p.comp === 'prop') { const cx = numList(p.propX), cy = numList(p.propY); cuts(cx.length ? cx : [1]).forEach(f => vx(f)); cuts(cy.length ? cy : [1]).forEach(f => hy(f)); }
  else if (p.comp === 'filas') {
    const rows = numList(p.filasCols).map(Math.round); if (!rows.length) return null; const rh = D / rows.length;
    rows.forEach((c, k) => { const yA = y1 - k * rh, yB = yA - rh; if (k) m.box(x0 - 0.1, yA - h, z0, x1 + 0.1, yA + h, z1); for (let i = 1; i < Math.min(c, 20); i++) { const x = x0 + i * W / c; m.box(x - h, yB - 0.1, z0, x + h, yA + 0.1, z1); } });
  } else { cuts(eq(p.divX)).forEach(f => vx(f)); cuts(eq(p.divY)).forEach(f => hy(f)); }
  return m.empty ? null : m.geo();
}
/* Placa de tapa (se imprime boca abajo) con texto incrustado opcional y huecos para imanes en la cara de abajo */
async function boxLidPlate(p, W, D, mkShape, mask, lt, holes = [], hm = 0) {
  const geos = [], ink = 0.6; let txt = null, z = 0;
  if (p.texto.trim()) {
    await ensureFont(p.font);
    const pxmm = clamp(Math.sqrt(2.5e6 / (W * D)), 4, 10), cw = Math.ceil(W * pxmm), ch = Math.ceil(D * pxmm);
    const [cp, xp] = R.canvas(cw, ch); xp.fillStyle = '#fff'; mask(xp, pxmm, cw, ch);
    const [ct, xt] = R.canvas(cw, ch); xt.setTransform(-1, 0, 0, 1, cw, 0); drawText(xt, p.texto, p.font, p.tam * pxmm, cw / 2, ch / 2);
    const fP = R.field(xp), fT = R.inter(R.field(xt), fP), g1 = R.geo(R.sub(fP, fT), cw, ch, pxmm, 0, ink), g2 = R.geo(fT, cw, ch, pxmm, 0, ink);
    for (const g of [g1, g2]) g && g.translate(-cw / 2 / pxmm, -ch / 2 / pxmm, 0);
    geos.push(g1); txt = g2; z = ink;
  }
  if (holes.length && hm > 0) {
    geos.push(extrude([mkShape()], z, lt - hm - z, 16));
    const s = mkShape(); for (const [x, y, r] of holes) s.holes.push(circleShape(x, y, r, true)); geos.push(extrude([s], lt - hm, hm, 16));
  } else geos.push(extrude([mkShape()], z, lt - z, 16));
  return { lid: merge(geos.filter(Boolean)), txt };
}
tool({
  id: 'caja', name: 'Caja con tapa', cat: 'org', emo: '📦', grad: ['#e6c9a8', '#a0703a'], tags: ['Multicolor'],
  desc: 'Caja a medida con tapa de encaje, exterior, deslizante o con imanes, compartimientos a lo ancho, a lo largo o a medida, y texto incrustado en la tapa.',
  params: [
    P.num('ancho', 'Ancho interior (mm)', 80, 20, 300, 1),
    P.num('fondo', 'Fondo interior (mm)', 60, 20, 300, 1),
    P.num('alto', 'Alto interior (mm)', 40, 8, 200, 1),
    P.num('pared', 'Pared (mm)', 2, 1, 5, 0.1),
    P.num('radio', 'Radio esquinas (mm)', 5, 0, 30, 0.5, { if: p => p.tapa !== 'deslizante' }),
    P.hdr('Tapa'),
    P.sel('tapa', 'Tipo de tapa', 'encaje', [['encaje', 'De encaje (labio por dentro)'], ['exterior', 'Exterior (cubre por fuera, tipo caja de zapatos)'], ['deslizante', 'Deslizante (corre por ranuras)'], ['iman', 'Con imanes'], ['sin', 'Sin tapa']]),
    P.num('hol', 'Holgura de la tapa (mm)', 0.25, 0.05, 0.8, 0.05, { if: p => p.tapa !== 'sin' }),
    P.num('labio', 'Alto del labio de la tapa (mm)', 5, 2, 15, 0.5, { if: p => p.tapa === 'encaje' || p.tapa === 'exterior' }),
    P.num('imanD', 'Diámetro del imán (mm)', 6, 3, 15, 0.5, { if: p => p.tapa === 'iman' }), P.num('imanH', 'Alto del imán (mm)', 2, 1, 6, 0.5, { if: p => p.tapa === 'iman' }),
    P.hdr('Compartimientos'),
    P.sel('comp', 'Tipo', 'grilla', [['grilla', 'Cuadrícula (a lo ancho y a lo largo)'], ['ancho', 'Solo a lo ancho (columnas)'], ['largo', 'Solo a lo largo (filas)'], ['prop', 'De distintos tamaños (proporciones)'], ['filas', 'Filas con distinta cantidad de lugares'], ['ninguno', 'Sin compartimientos']]),
    P.num('divX', 'Columnas (a lo ancho)', 1, 1, 12, 1, { if: p => p.comp === 'grilla' || p.comp === 'ancho' }), P.num('divY', 'Filas (a lo largo)', 1, 1, 12, 1, { if: p => p.comp === 'grilla' || p.comp === 'largo' }),
    P.text('propX', 'Anchos de las columnas (proporción, ej. 2,1,1)', '2,1,1', { if: p => p.comp === 'prop' }), P.text('propY', 'Largos de las filas (proporción, ej. 1,2)', '1', { if: p => p.comp === 'prop' }),
    P.text('filasCols', 'Lugares por fila (ej. 3,2,4)', '3,2', { if: p => p.comp === 'filas' }),
    P.num('divT', 'Grosor de las divisiones (mm)', 1.2, 0.8, 4, 0.1, { if: p => p.comp !== 'ninguno' }), P.num('divH', 'Alto de las divisiones (% del máximo)', 100, 20, 100, 5, { if: p => p.comp !== 'ninguno' }),
    P.hdr('Texto en la tapa'),
    P.text('texto', 'Texto', 'Tornillos'),
    P.font('font', 'Tipografía', 'Righteous'),
    P.num('tam', 'Tamaño (mm)', 12, 4, 60, 0.5),
    P.hdr('Colores'), P.color('c1', 'Caja y tapa', '#c99a6b'), P.color('c2', 'Texto', '#2b2d42'),
  ],
  async build(p) {
    const tapa = p.tapa || 'encaje', slide = tapa === 'deslizante', w = slide ? Math.max(p.pared, 2.4) : p.pared, r = slide ? 0 : p.radio;
    const W = p.ancho + 2 * w, D = p.fondo + 2 * w, H = p.alto + w, lt = 2, parts = [], notes = [], ox = W + 12;
    /* --- Cuerpo --- */
    const body = [];
    if (slide) {
      const m = new Mesher(), gd = 1.2, gh = lt + p.hol + 0.2, cap = 1.6, wi = w - gd;
      m.box(-W / 2, -D / 2, 0, W / 2, D / 2, w);
      m.box(-W / 2, -D / 2, w, W / 2, -D / 2 + w, H); m.box(-W / 2, D / 2 - w, w, W / 2, D / 2, H);
      m.box(-W / 2, -D / 2 + w, w, -W / 2 + w, D / 2 - w, H); m.box(W / 2 - w, -D / 2 + w, w, W / 2, D / 2 - w, H);
      m.box(-W / 2, -D / 2, H, W / 2, -D / 2 + wi, H + gh); m.box(-W / 2, D / 2 - wi, H, W / 2, D / 2, H + gh); m.box(-W / 2, -D / 2 + wi, H, -W / 2 + wi, D / 2 - wi, H + gh);
      m.box(-W / 2, -D / 2, H + gh, W / 2, -D / 2 + w, H + gh + cap); m.box(-W / 2, D / 2 - w, H + gh, W / 2, D / 2, H + gh + cap); m.box(-W / 2, -D / 2 + w, H + gh, -W / 2 + w, D / 2 - w, H + gh + cap);
      body.push(m.geo());
      const LW = W - wi - p.hol, LD = p.fondo + 2 * gd - 2 * p.hol, nr = Math.min(9, LD / 4);
      /* En la placa (boca abajo) el frente queda en −X: ahí va la muesca para el dedo */
      const mk = () => { const s = new THREE.Shape(); s.moveTo(-LW / 2, -LD / 2); s.lineTo(LW / 2, -LD / 2); s.lineTo(LW / 2, LD / 2); s.lineTo(-LW / 2, LD / 2); s.lineTo(-LW / 2, nr); s.absarc(-LW / 2, 0, nr, Math.PI / 2, -Math.PI / 2, true); s.lineTo(-LW / 2, -LD / 2); return s; };
      const mask = (x, k, cw, ch) => { x.fillRect(0, 0, cw, ch); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(0, ch / 2, nr * k, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; };
      const { lid, txt } = await boxLidPlate(p, LW, LD, mk, mask, lt);
      lid.translate(ox, 0, 0); parts.push(part('Tapa deslizante (boca abajo)', lid, p.c1)); if (txt) { txt.translate(ox, 0, 0); parts.push(part('Texto incrustado', txt, p.c2)); }
      notes.push('Tapa deslizante: entra por el lado bajo de la caja y corre por las ranuras. La muesca sirve para abrirla con el dedo. Si queda dura, sube la holgura.');
    } else {
      const ring = rrShape(0, 0, W, D, r); ring.holes.push(rrHole(0, 0, p.ancho, p.fondo, Math.max(0.5, r - w)));
      body.push(extrude([rrShape(0, 0, W, D, r)], 0, w, 12), extrude([ring], w, H - w, 12));
    }
    /* --- Imanes: columnitas en las esquinas con hueco arriba --- */
    const holes = [];
    if (tapa === 'iman') {
      const rm = p.imanD / 2 + 0.1, s = p.imanD + 3.2, hm = p.imanH + 0.2, cx = p.ancho / 2 - s / 2, cy = p.fondo / 2 - s / 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = sx * cx, y = sy * cy; holes.push([x, y, rm]);
        const sq = () => { const q = new THREE.Shape(); q.moveTo(x - s / 2, y - s / 2); q.lineTo(x + s / 2, y - s / 2); q.lineTo(x + s / 2, y + s / 2); q.lineTo(x - s / 2, y + s / 2); q.lineTo(x - s / 2, y - s / 2); return q; };
        const top = sq(); top.holes.push(circleShape(x, y, rm, true)); body.push(extrude([sq()], w - 0.01, H - hm - w + 0.01, 8), extrude([top], H - hm, hm, 16));
      }
      const ltm = Math.max(lt, hm + 1), { lid, txt } = await boxLidPlate(p, W, D, () => rrShape(0, 0, W, D, r), (x, k, cw, ch) => { x.beginPath(); x.roundRect(0.5, 0.5, cw - 1, ch - 1, r * k); x.fill(); }, ltm, holes, hm);
      lid.translate(ox, 0, 0); parts.push(part('Tapa con imanes (boca abajo)', lid, p.c1)); if (txt) { txt.translate(ox, 0, 0); parts.push(part('Texto incrustado', txt, p.c2)); }
      notes.push(`Imanes de ${p.imanD} × ${p.imanH} mm: 4 en la caja y 4 en la tapa. Pégalos con gota de cianoacrilato y fíjate la polaridad antes de pegar los de la tapa.`);
    }
    /* --- Compartimientos --- */
    const top = tapa === 'encaje' ? H - p.labio - 0.8 : slide ? H - 0.2 : H - 0.3, hd = Math.max(w + 2, w + (top - w) * clamp((p.divH ?? 100) / 100, 0.2, 1));
    const dv = boxDividers({ ...p, comp: p.comp || 'grilla' }, -p.ancho / 2, p.ancho / 2, -p.fondo / 2, p.fondo / 2, w - 0.01, hd, p.divT || 1.2); if (dv) body.push(dv);
    parts.unshift(part('Caja', merge(body.filter(Boolean)), p.c1));
    /* --- Tapas de encaje y exterior --- */
    if (tapa === 'encaje' || tapa === 'exterior') {
      const ext = tapa === 'exterior', sk = 1.6, LW = ext ? W + 2 * (p.hol + sk) : W, LD = ext ? D + 2 * (p.hol + sk) : D, lr = ext ? r + p.hol + sk : r;
      const { lid, txt } = await boxLidPlate(p, LW, LD, () => rrShape(0, 0, LW, LD, lr), (x, k, cw, ch) => { x.beginPath(); x.roundRect(0.5, 0.5, cw - 1, ch - 1, lr * k); x.fill(); }, lt);
      let lip;
      if (ext) { lip = rrShape(0, 0, LW, LD, lr); lip.holes.push(rrHole(0, 0, W + 2 * p.hol, D + 2 * p.hol, Math.max(0.3, r + p.hol))); }
      else { const lipW = p.ancho - 2 * p.hol, lipD = p.fondo - 2 * p.hol, lr2 = Math.max(0.5, r - w - p.hol); lip = rrShape(0, 0, lipW, lipD, lr2); lip.holes.push(rrHole(0, 0, lipW - 2.4, lipD - 2.4, Math.max(0.3, lr2 - 1.2))); }
      const full = merge([lid, extrude([lip], lt, p.labio, 12)]); full.translate(ox + (LW - W) / 2, 0, 0); parts.push(part(ext ? 'Tapa exterior (boca abajo)' : 'Tapa (boca abajo)', full, p.c1));
      if (txt) { txt.translate(ox + (LW - W) / 2, 0, 0); parts.push(part('Texto incrustado', txt, p.c2)); }
      notes.push(ext ? 'Tapa exterior: cubre la caja por fuera como una caja de zapatos.' : 'Tapa de encaje: el labio entra por dentro de la caja.');
    }
    if (tapa !== 'sin' && p.texto.trim()) notes.push('La tapa se imprime boca abajo: el texto queda incrustado al ras en la cara de arriba.');
    if (dv && p.comp === 'filas') notes.push(`${numList(p.filasCols).length} filas con ${numList(p.filasCols).map(Math.round).join(', ')} lugares.`);
    return { parts, note: notes.join(' ') };
  }
});

/* ---------- ORGANIZADOR HEXAGONAL ---------- */
tool({
  id: 'hexorg', name: 'Organizador de escritorio', cat: 'org', emo: '🐝', grad: ['#a8edea', '#5aa0c8'],
  desc: 'Vasos hexagonales unidos tipo panal para lápices, brochas y herramientas.',
  params: [
    P.num('cols', 'Columnas', 3, 1, 8, 1), P.num('filas', 'Filas', 2, 1, 6, 1),
    P.num('diam', 'Ancho de cada vaso (mm)', 42, 20, 100, 1),
    P.num('hmin', 'Altura mínima (mm)', 45, 10, 200, 1), P.num('hmax', 'Altura máxima (mm)', 95, 10, 250, 1),
    P.sel('dist', 'Distribución de alturas', 'ola', [['ola', 'Ola'], ['pico', 'Pico al centro'], ['escalera', 'Escalera'], ['aleatoria', 'Aleatoria'], ['igual', 'Todas iguales']]),
    P.num('seed', 'Variación', 3, 1, 999, 1, { if: p => p.dist === 'aleatoria' }),
    P.num('pared', 'Pared (mm)', 1.6, 0.8, 4, 0.1), P.num('piso', 'Piso (mm)', 2, 0.8, 5, 0.1),
    P.color('c1', 'Color', '#56b4d3'),
  ],
  async build(p) {
    const R0 = p.diam / Math.sqrt(3), Ri = R0 - p.pared * 2 / Math.sqrt(3), Rs = R0 - p.pared / Math.sqrt(3), rnd = rng(p.seed);
    const hex = (cx, cy, r, hole) => polyShape([0, 1, 2, 3, 4, 5].map(k => [cx + r * Math.cos(k * Math.PI / 3), cy + r * Math.sin(k * Math.PI / 3)]), hole);
    const geos = []; const C = p.cols, F = p.filas;
    for (let c = 0; c < C; c++) for (let f = 0; f < F; f++) {
      const cx = c * 1.5 * Rs, cy = f * Math.sqrt(3) * Rs + (c % 2) * Math.sqrt(3) / 2 * Rs;
      let t = 1;
      if (p.dist === 'ola') t = 0.5 + 0.5 * Math.sin(c * 1.1 + f * 0.7);
      else if (p.dist === 'pico') { const d = Math.hypot(c - (C - 1) / 2, (f - (F - 1) / 2) * 1.2); t = 1 - d / (Math.hypot((C - 1) / 2, (F - 1) / 2 * 1.2) || 1); }
      else if (p.dist === 'escalera') t = C > 1 ? c / (C - 1) : 1;
      else if (p.dist === 'aleatoria') t = rnd();
      const h = p.dist === 'igual' ? p.hmax : lerp(p.hmin, p.hmax, t);
      const s = hex(cx, cy, R0); s.holes.push(hex(cx, cy, Ri, true));
      geos.push(extrude([s], 0, h), extrude([hex(cx, cy, R0)], 0, p.piso));
    }
    return { parts: [part('Organizador', merge(geos), p.c1)] };
  }
});

/* ---------- JARRÓN ---------- */
tool({
  id: 'jarron', name: 'Haz tu jarrón', cat: 'deco', emo: '🏺', grad: ['#fceabb', '#f8b500'],
  desc: 'Jarrón paramétrico con torsión, ondas y lados. Perfecto para modo jarrón (vase mode).',
  params: [
    P.num('alto', 'Altura (mm)', 160, 30, 300, 1),
    P.sel('perfil', 'Perfil', 'personalizado', [['personalizado', 'Personalizado'], ['botella', 'Botella'], ['copa', 'Copa'], ['bol', 'Bol / cuenco'], ['cilindro', 'Cilindro'], ['tulipan', 'Tulipán'], ['anfora', 'Ánfora']]),
    P.num('rb', 'Radio base (mm)', 32, 10, 120, 1, { if: p => p.perfil === 'personalizado' }), P.num('rm', 'Radio panza / máximo (mm)', 48, 10, 140, 1),
    P.num('rn', 'Radio cuello (mm)', 26, 8, 140, 1, { if: p => p.perfil === 'personalizado' }), P.num('rt', 'Radio boca (mm)', 34, 8, 140, 1, { if: p => p.perfil === 'personalizado' }),
    P.sel('textura', 'Textura', 'ninguna', [['ninguna', 'Ninguna'], ['espiral', 'Espiral'], ['puntos', 'Burbujas'], ['anillos', 'Anillos'], ['escamas', 'Escamas'], ['diamantes', 'Diamantes']]),
    P.num('texAmp', 'Relieve de la textura (mm)', 1.5, 0.2, 6, 0.1, { if: p => p.textura !== 'ninguna' }), P.num('texTam', 'Tamaño de la textura (mm)', 10, 3, 40, 0.5, { if: p => p.textura !== 'ninguna' }),
    P.num('lados', 'Lados (0 = redondo)', 0, 0, 12, 1),
    P.num('ondas', 'Ondas', 10, 0, 40, 1), P.num('amp', 'Profundidad de ondas (mm)', 2.5, 0, 12, 0.1),
    P.num('torsion', 'Torsión (°)', 90, -720, 720, 5),
    P.seg('modo', 'Tipo', 'solido', [['solido', 'Sólido (modo jarrón)'], ['hueco', 'Con pared']]),
    P.num('pared', 'Pared (mm)', 1.6, 0.8, 5, 0.1, { if: p => p.modo === 'hueco' }),
    P.color('c1', 'Color', '#e9a23b'),
  ],
  async build(p) {
    const PRE = { botella: [0.72, 1, 0.38, 0.42], copa: [0.4, 0.62, 0.95, 1.05], bol: [0.55, 0.92, 1.05, 1.12], cilindro: [1, 1, 1, 1], tulipan: [0.55, 1, 0.82, 1.06], anfora: [0.5, 1, 0.55, 0.75] }[p.perfil];
    const [rb, rm, rn, rt] = PRE ? PRE.map(k => k * p.rm) : [p.rb, p.rm, p.rn, p.rt];
    const ctrl = [rb, rb, rm, rn, rt, rt], zs = [-0.33, 0, 0.35, 0.75, 1, 1.25];
    const prof = t => { let k = 1; while (k < 4 && t > zs[k + 1]) k++; const u = (t - zs[k]) / (zs[k + 1] - zs[k]); const P0 = ctrl[k - 1], P1 = ctrl[k], P2 = ctrl[k + 1], P3 = ctrl[k + 2]; return 0.5 * ((2 * P1) + (-P0 + P2) * u + (2 * P0 - 5 * P1 + 4 * P2 - P3) * u * u + (-P0 + 3 * P1 - 3 * P2 + P3) * u * u * u); };
    const nu = 180, nv = Math.max(40, Math.round(p.alto / 1.2)), n = p.lados, tw = p.torsion * Math.PI / 180;
    const rad = (i, j, off = 0) => {
      const t = j / (nv - 1), a = 2 * Math.PI * i / nu; let r = prof(t);
      if (n >= 3) { const seg = 2 * Math.PI / n, aa = ((a - tw * t) % seg + seg) % seg - seg / 2; r *= Math.cos(Math.PI / n) / Math.cos(aa); }
      r += p.amp * Math.sin(p.ondas * (a - tw * t)) + vaseTex(p, a - tw * t, t, r); r -= off; const ang = a; return [Math.max(2, r) * Math.cos(ang), Math.max(2, r) * Math.sin(ang), t * p.alto];
    };
    let geo;
    if (p.modo === 'solido') geo = loftSolid(nu, nv, (i, j) => rad(i, j));
    else {
      const sh = sheetGeo(nu, nv, (i, j) => rad(i, j), (i, j) => rad(i, j, p.pared), true);
      const ring = []; for (let i = 0; i < nu; i++) { const q = rad(i, 0); ring.push([q[0], q[1]]); }
      geo = merge([sh, extrude([polyShape(ring)], 0, 2)]);
    }
    return { parts: [part('Jarrón', geo, p.c1, { smooth: true })], note: p.modo === 'solido' ? 'Activa "Modo jarrón / espiral" en tu laminador para imprimirlo hueco con una sola pared.' : '' };
  }
});

/* ---------- MARCO DE FOTOS ---------- */
const PHOTO = { tcg: [63, 88], tcgf: [67, 92], yugi: [59, 86], '10x15': [102, 152], '13x18': [127, 178], '9x13': [89, 127], '15x20': [152, 203], '20x25': [203, 254], instax: [54, 86], polaroid: [88, 107] };
tool({
  id: 'marco', name: 'Marco de fotos', cat: 'deco', emo: '🖼', grad: ['#ece9e6', '#b79b7a'], tags: ['Multicolor'],
  desc: 'Marco a medida (incluye estilo Polaroid) con ranura superior para deslizar la foto y texto.',
  params: [
    P.sel('foto', 'Tamaño de foto', '10x15', [['10x15', '10 × 15 cm'], ['tcg', 'Carta coleccionable (63 × 88)'], ['tcgf', 'Carta con funda (67 × 92)'], ['yugi', 'Carta japonesa (59 × 86)'], ['13x18', '13 × 18 cm'], ['9x13', '9 × 13 cm'], ['15x20', '15 × 20 cm'], ['20x25', '20 × 25 cm'], ['instax', 'Instax mini'], ['polaroid', 'Polaroid'], ['custom', 'Personalizado']]),
    P.num('fw', 'Ancho foto (mm)', 100, 30, 300, 1, { if: p => p.foto === 'custom' }), P.num('fh', 'Alto foto (mm)', 150, 30, 300, 1, { if: p => p.foto === 'custom' }),
    P.seg('ori', 'Orientación', 'v', [['v', 'Vertical'], ['h', 'Horizontal']]),
    P.seg('estilo', 'Estilo', 'clasico', [['clasico', 'Clásico'], ['polaroid', 'Polaroid']]),
    P.num('borde', 'Ancho del borde (mm)', 14, 5, 50, 1),
    P.num('solapa', 'Solapa que cubre la foto (mm)', 4, 2, 15, 0.5),
    P.num('frente', 'Grosor frontal (mm)', 2.4, 1.2, 6, 0.2),
    P.num('ranura', 'Espacio para foto (mm)', 1.6, 0.6, 5, 0.1),
    P.chk('pie', 'Pie de apoyo', true),
    P.hdr('Texto'),
    P.text('texto', 'Texto en el borde inferior', 'Nuestro primer viaje'), P.font('font', 'Tipografía', 'Dancing Script'), P.num('tam', 'Tamaño (mm)', 9, 3, 40, 0.5),
    P.hdr('Colores'), P.color('c1', 'Marco', '#f5efe6'), P.color('c2', 'Texto', '#c0392b'),
  ],
  async build(p) {
    let [fw, fh] = p.foto === 'custom' ? [p.fw, p.fh] : PHOTO[p.foto]; if (p.ori === 'h') [fw, fh] = [fh, fw];
    const b = p.borde, bb = p.estilo === 'polaroid' ? b * 3 : b, Wo = fw + 2 * b, Ho = fh + b + bb, cy = (bb - b) / 2;
    const win = [fw - 2 * p.solapa, fh - 2 * p.solapa], tol = 0.6;
    const outer = () => rrShape(0, 0, Wo, Ho, 3);
    const winHole = () => rrHole(0, cy, win[0], win[1], 1);
    const z1 = p.frente, z2 = z1 + p.ranura, z3 = z2 + 2;
    const L1 = outer(); L1.holes.push(winHole());
    const sx = fw / 2 + tol, sy0 = cy - fh / 2 - tol;
    const L2 = polyShape([[-Wo / 2, -Ho / 2], [Wo / 2, -Ho / 2], [Wo / 2, Ho / 2], [sx, Ho / 2], [sx, sy0], [-sx, sy0], [-sx, Ho / 2], [-Wo / 2, Ho / 2]]);
    const L3 = outer(); L3.holes.push(winHole());
    const geos = [extrude([L2], z1, p.ranura), extrude([L3], z2, 2)], parts = [];
    const ink = 0.6;
    if (p.texto.trim()) {
      await ensureFont(p.font);
      const pxmm = clamp(Math.sqrt(3e6 / (Wo * Ho)), 3, 8), cw = Math.ceil(Wo * pxmm), chh = Math.ceil(Ho * pxmm);
      const [cr, xr] = R.canvas(cw, chh); xr.fillStyle = '#fff'; xr.beginPath(); xr.roundRect(0.5, 0.5, cw - 1, chh - 1, 3 * pxmm); xr.fill();
      xr.fillStyle = '#000'; xr.beginPath(); xr.roundRect((Wo - win[0]) / 2 * pxmm, (Ho / 2 - cy - win[1] / 2) * pxmm, win[0] * pxmm, win[1] * pxmm, pxmm); xr.fill();
      const [ct, xt] = R.canvas(cw, chh); xt.setTransform(-1, 0, 0, 1, cw, 0); drawText(xt, p.texto, p.font, p.tam * pxmm, cw / 2, chh - bb / 2 * pxmm);
      const fR = R.field(xr), fT = R.inter(R.field(xt), fR);
      const g1 = R.geo(R.sub(fR, fT), cw, chh, pxmm, 0, ink), g2 = R.geo(fT, cw, chh, pxmm, 0, ink);
      for (const g of [g1, g2]) g && g.translate(-Wo / 2, -Ho / 2, 0);
      geos.push(g1, extrude([L1], ink, z1 - ink, 8));
      if (g2) parts.push(part('Texto incrustado', g2, p.c2));
    } else geos.push(extrude([L1], 0, z1, 8));
    if (p.pie) {
      const L = Ho * 0.35, F = Math.min(35, Ho * 0.15), s = polyShape([[-Ho / 2, z3 - 0.2], [-Ho / 2 + L, z3 - 0.2], [-Ho / 2 + F * 0.21, z3 + F]]);
      const g = extrude([s], 0, 12); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); g.translate(-6, 0, 0); geos.push(g);
    }
    parts.unshift(part('Marco (cara frontal abajo)', merge(geos), p.c1));
    return { parts, note: `Foto de ${fw}×${fh} mm. Se imprime con la cara frontal sobre la cama; la foto entra por la ranura superior.` };
  }
});

/* ---------- DADOS ---------- */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
tool({
  id: 'dados', name: 'Estudio de dados', cat: 'juegos', emo: '🎲', grad: ['#ff9a9e', '#a72a4a'], tags: ['Multicolor'],
  desc: 'Dados de 6 caras con puntos, números o tus propios textos y símbolos.',
  params: [
    P.seg('tipo', 'Tipo de dado', 'd6', [['d4', 'D4'], ['d6', 'D6'], ['d8', 'D8'], ['d12', 'D12'], ['d20', 'D20']]),
    P.num('lado', 'Tamaño (mm)', 20, 10, 60, 0.5), P.num('radio', 'Redondeo (mm)', 2.5, 0, 8, 0.1, { if: p => p.tipo === 'd6' }),
    P.seg('estilo', 'Caras', 'puntos', [['puntos', 'Puntos'], ['numeros', 'Números'], ['custom', 'Personalizado']], { if: p => p.tipo === 'd6' }),
    P.text('caras', 'Textos de las 6 caras (separados por coma)', 'SÍ, NO, QUIZÁS, ★, ♥, ?', { if: p => p.estilo === 'custom' }),
    P.font('font', 'Tipografía', 'Fredoka', { if: p => p.estilo !== 'puntos' }),
    P.num('rel', 'Relieve de símbolos (mm)', 0.6, 0.2, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Dado', '#e63946'), P.color('c2', 'Símbolos', '#ffffff'),
  ],
  async build(p) {
    if (p.tipo && p.tipo !== 'd6') return polyDice(p);
    const s = p.lado, hs = s / 2;
    const body = new RoundedBoxGeometry(s, s, s, 5, Math.min(p.radio, s / 2 - 0.1)); body.deleteAttribute('uv');
    const labels = p.estilo === 'custom' ? p.caras.split(',').map(x => x.trim()) : ['1', '2', '3', '4', '5', '6'];
    const rots = [g => g, g => g.rotateY(Math.PI / 2), g => g.rotateX(-Math.PI / 2), g => g.rotateX(Math.PI / 2), g => g.rotateY(-Math.PI / 2), g => g.rotateX(Math.PI)];
    const geos = [];
    for (let f = 0; f < 6; f++) {
      let g = null;
      if (p.estilo === 'puntos') { const r = s * 0.085, d = s * 0.27; g = extrude(PIPS[f + 1].map(([x, y]) => circleShape(x * d, y * d, r)), hs - 0.05, p.rel + 0.05, 20); }
      else { const lbl = labels[f] || ''; const len = Array.from(lbl).length || 1; g = await textGeo(lbl, p.font, s * (len > 3 ? 0.9 / len * 1.6 : len > 1 ? 0.42 : 0.55), hs - 0.05, p.rel + 0.05); if (g && p.estilo === 'numeros' && (lbl === '6' || lbl === '9')) { const g2 = extrude([rrShape(0, -s * 0.24, s * 0.22, s * 0.04, 0.2)], hs - 0.05, p.rel + 0.05); g = merge([g, g2]); } }
      if (g) { rots[f](g); geos.push(g); }
    }
    return { parts: [part('Dado', body, p.c1, { smooth: true }), part('Símbolos', merge(geos), p.c2)], note: 'Caras opuestas suman 7. Imprime con la cara 1 hacia arriba.' };
  }
});

/* ---------- PIXEL ART / ROMPECABEZAS ---------- */
function imageRGB(img, nu, nv) {
  const [c, x] = R.canvas(nu, nv, '#fff'); x.imageSmoothingQuality = 'high';
  const iw = img.width, ih = img.height, ar = nu / nv, iar = iw / ih; let sw = iw, sh = ih, sx = 0, sy = 0; if (iar > ar) { sw = ih * ar; sx = (iw - sw) / 2; } else { sh = iw / ar; sy = (ih - sh) / 2; }
  x.drawImage(img, sx, sy, sw, sh, 0, 0, nu, nv); const d = x.getImageData(0, 0, nu, nv).data, o = new Float32Array(nu * nv * 3);
  for (let k = 0; k < nu * nv; k++) { const a = d[k * 4 + 3] / 255; for (let c2 = 0; c2 < 3; c2++) o[k * 3 + c2] = (d[k * 4 + c2] / 255) * a + (1 - a); } return o;
}
function kmeans(px, n, K, seed = 1) {
  const r = rng(seed), C = []; C.push([px[0], px[1], px[2]]);
  while (C.length < K) { let best = -1, bi = 0; for (let i = 0; i < n; i++) { let md = 9; for (const c of C) { const d = (px[i * 3] - c[0]) ** 2 + (px[i * 3 + 1] - c[1]) ** 2 + (px[i * 3 + 2] - c[2]) ** 2; if (d < md) md = d; } const v = md * (0.9 + 0.2 * r()); if (v > best) { best = v; bi = i; } } C.push([px[bi * 3], px[bi * 3 + 1], px[bi * 3 + 2]]); }
  const lab = new Uint8Array(n);
  for (let it = 0; it < 12; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) { let md = 9, mk = 0; C.forEach((c, k) => { const d = (px[i * 3] - c[0]) ** 2 + (px[i * 3 + 1] - c[1]) ** 2 + (px[i * 3 + 2] - c[2]) ** 2; if (d < md) { md = d; mk = k; } }); lab[i] = mk; const s = S[mk]; s[0] += px[i * 3]; s[1] += px[i * 3 + 1]; s[2] += px[i * 3 + 2]; s[3]++; }
    S.forEach((s, k) => { if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return { C, lab };
}
tool({
  id: 'pixel', name: 'Pixel art y rompecabezas', cat: 'juegos', emo: '👾', grad: ['#84fab0', '#2f80ed'], tags: ['Multicolor'],
  desc: 'Pixeliza una imagen en un mosaico multicolor o en un rompecabezas de fichas con bandeja.',
  params: [
    P.img('img', 'Imagen', 'art'),
    P.seg('modo', 'Modo', 'mosaico', [['mosaico', 'Mosaico / posavasos'], ['puzzle', 'Rompecabezas']]),
    P.num('cols', 'Píxeles de ancho', 24, 8, 64, 1),
    P.seg('paleta', 'Paleta', 'auto', [['auto', 'Automática'], ['cargados', 'Mis filamentos cargados']]),
    P.num('nc', 'Colores', 5, 2, 8, 1, { if: p => p.paleta !== 'cargados' }),
    P.seg('formaPx', 'Forma del píxel', 'cuadrado', [['cuadrado', 'Cuadrado'], ['redondo', 'Redondo']]),
    P.num('px', 'Tamaño de píxel (mm)', 4, 2, 15, 0.5),
    P.num('gbase', 'Grosor base (mm)', 1.6, 0.6, 5, 0.2),
    P.num('rel', 'Alto de píxeles (mm)', 1.0, 0.4, 6, 0.2),
    P.num('tol', 'Holgura de fichas (mm)', 0.15, 0.05, 0.5, 0.05, { if: p => p.modo === 'puzzle' }),
    P.color('cb', 'Color de base/bandeja', '#222222'),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una imagen');
    const nu = p.cols, nv = Math.max(4, Math.round(nu * p.img.height / p.img.width)), px = imageRGB(p.img, nu, nv);
    const km = kmeans(px, nu * nv, p.nc); let C = km.C, lab = km.lab; const LD = p.paleta === 'cargados' ? loadedInfo() : null;
    if (LD) { C = LD.cols.map(hexToRgb); lab = new Uint8Array(nu * nv); for (let i = 0; i < nu * nv; i++) { let md = 9, mk = 0; C.forEach((c, k) => { const d = (px[i * 3] - c[0]) ** 2 + (px[i * 3 + 1] - c[1]) ** 2 + (px[i * 3 + 2] - c[2]) ** 2; if (d < md) { md = d; mk = k; } }); lab[i] = mk; } }
    const s = p.px, W = nu * s, H = nv * s, parts = [], wall = 2.4, puzzle = p.modo === 'puzzle';
    if (puzzle) { const tray = rrShape(0, 0, W + 2 * wall, H + 2 * wall, 2); const ring = rrShape(0, 0, W + 2 * wall, H + 2 * wall, 2); ring.holes.push(rrHole(0, 0, W + 2 * p.tol, H + 2 * p.tol, 0.3)); parts.push(part('Bandeja', merge([extrude([tray], 0, p.gbase), extrude([ring], 0, p.gbase + p.rel * 0.7)]), p.cb)); }
    else parts.push(part('Base', extrude([rrShape(0, 0, W, H, 1)], 0, p.gbase), p.cb));
    const hx = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
    let html = '<b>Colores</b><table>';
    C.forEach((c, k) => {
      const m = new Mesher(); let cnt = 0;
      for (let j = 0; j < nv; j++) {
        const y1 = H / 2 - j * s, y0 = y1 - s;
        if (puzzle) { for (let i = 0; i < nu; i++) if (lab[j * nu + i] === k) { cnt++; const x0 = -W / 2 + i * s; m.box(x0 + p.tol, y0 + p.tol, p.gbase, x0 + s - p.tol, y1 - p.tol, p.gbase + p.rel); } }
        else { let i = 0; while (i < nu) { if (lab[j * nu + i] !== k) { i++; continue; } let e = i; while (e < nu && lab[j * nu + e] === k) { e++; cnt++; } m.box(-W / 2 + i * s, y0, p.gbase - 0.01, -W / 2 + e * s, y1, p.gbase + p.rel); i = e; } }
      }
      if (!m.empty) { let gC = m.geo(); if (p.formaPx === 'redondo') { const sh = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (lab[j * nu + i] === k) sh.push(circleShape(-W / 2 + (i + 0.5) * s, H / 2 - (j + 0.5) * s, s / 2 - (puzzle ? p.tol : 0.05))); gC = extrude(sh, p.gbase - 0.01, p.rel + 0.01, 10); } parts.push(part(`Color ${k + 1}`, gC, hx(c))); html += `<tr><td><span class="dot" style="background:${hx(c)}"></span> Color ${k + 1}</td><td>${cnt} ${puzzle ? 'fichas' : 'píxeles'}</td></tr>`; }
    });
    return { parts, html: html + '</table>' };
  }
});

/* ---------- SHADOWBOX ---------- */
tool({
  id: 'shadowbox', name: 'Shadowbox por capas', cat: 'imagen', emo: '🌌', grad: ['#4b6cb7', '#182848'], tags: ['Multicolor'],
  desc: 'Divide una imagen en capas recortadas que, apiladas, crean profundidad (ideal con luz detrás).',
  params: [
    P.img('img', 'Imagen', 'scene'),
    P.num('ancho', 'Ancho (mm)', 120, 40, 250, 1),
    P.num('capas', 'Número de capas', 5, 2, 8, 1),
    P.num('gcapa', 'Grosor de capa (mm)', 1.2, 0.6, 3, 0.1),
    P.num('sep', 'Separación entre capas (mm)', 3, 0, 10, 0.5),
    P.num('marco', 'Marco (mm)', 6, 2, 20, 0.5),
    P.num('suave', 'Suavizado', 2, 0, 5, 1),
    P.chk('invertir', 'Invertir (claro al frente)', false),
    P.chk('separadores', 'Incluir marcos separadores', true),
    P.seg('vista', 'Vista', 'apilada', [['apilada', 'Apilada'], ['imprimir', 'Para imprimir']]),
    P.color('cA', 'Color capa trasera', '#fff4d6'), P.color('cB', 'Color capa frontal', '#1d2b53'),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una imagen');
    const W = p.ancho, H = W * p.img.height / p.img.width, pxmm = clamp(Math.sqrt(1.2e6 / (W * H)), 2, 6);
    const pad = 2, w = Math.ceil((W + 2 * pad) * pxmm), h = Math.ceil((H + 2 * pad) * pxmm);
    const iw = Math.round(W * pxmm), ih = Math.round(H * pxmm), P0 = Math.round(pad * pxmm);
    let g = adjustGray(imageGray(p.img, iw, ih), { invert: p.invertir }); g = blurGrid(g, iw, ih, p.suave);
    const [cf, xf] = R.canvas(w, h); xf.fillStyle = '#fff'; xf.fillRect(P0, P0, iw, ih); xf.fillStyle = '#000'; const m = p.marco * pxmm; xf.fillRect(P0 + m, P0 + m, iw - 2 * m, ih - 2 * m);
    const frame = R.field(xf), N = p.capas, parts = [], A = hexToRgb(p.cA), B = hexToRgb(p.cB);
    const hx = c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    const step = p.gcapa + p.sep, cols = Math.ceil(Math.sqrt(N + (p.separadores ? N - 1 : 0))), gapP = 8;
    const place = (geo, k) => { if (p.vista === 'imprimir') geo.translate((k % cols) * (W + 2 * pad + gapP), -Math.floor(k / cols) * (H + 2 * pad + gapP), 0); return geo; };
    for (let k = 0; k < N; k++) {
      const f = new Float32Array(w * h), th = k / N;
      for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) f[(y + P0) * w + x + P0] = clamp(((1 - g[y * iw + x]) - th) * 6 + 0.5, 0, 1);
      for (let q = 0; q < f.length; q++) if (frame[q] > f[q]) f[q] = frame[q];
      if (k === 0) for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) f[(y + P0) * w + x + P0] = 1;
      const z = p.vista === 'imprimir' ? 0 : k * step;
      const geo = R.geo(f, w, h, pxmm, z, p.gcapa, { minArea: 12 }); if (!geo) continue;
      place(geo, k); const t = N > 1 ? k / (N - 1) : 0;
      parts.push(part(`Capa ${k + 1}${k === 0 ? ' (trasera)' : k === N - 1 ? ' (frontal)' : ''}`, geo, hx([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)])));
    }
    if (p.separadores && p.sep > 0) {
      const sp = []; for (let k = 0; k < N - 1; k++) { const ring = rrShape(W / 2 + pad, H / 2 + pad, W, H, 0.5); ring.holes.push(rrHole(W / 2 + pad, H / 2 + pad, W - 2 * p.marco, H - 2 * p.marco, 0.5)); const g2 = extrude([ring], p.vista === 'imprimir' ? 0 : k * step + p.gcapa, p.sep, 4); place(g2, N + k); sp.push(g2); }
      parts.push(part('Separadores', merge(sp), '#9aa0b4'));
    }
    return { parts, note: 'Pega las capas en orden (1 = trasera) usando los separadores. Pon una tira LED detrás para un efecto increíble.' };
  }
});

/* ---------- TERRENO 3D ---------- */
const geoCache = {};
async function terrainData(p) {
    let lat = p.lat, lon = p.lon, label = '';
    if (p.lugar.trim()) {
      const key = p.lugar.trim().toLowerCase();
      if (!geoCache[key]) {
        const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(p.lugar.trim()));
        const j = await r.json(); if (!j.length) throw new Error('No encontré ese lugar'); geoCache[key] = j[0];
      }
      lat = +geoCache[key].lat; lon = +geoCache[key].lon; label = geoCache[key].display_name;
    }
    const mpp0 = 156543.03392 * Math.cos(lat * Math.PI / 180); let z = 14;
    while (z > 2 && (p.km * 1000) / (mpp0 / 2 ** z) > 900) z--;
    const n = 2 ** z, xt = (lon + 180) / 360 * n, yt = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
    const mpp = mpp0 / n, areaPx = (p.km * 1000) / mpp, half = areaPx / 2;
    const gx0 = xt * 256 - half, gy0 = yt * 256 - half, tx0 = Math.floor(gx0 / 256), ty0 = Math.floor(gy0 / 256), tx1 = Math.floor((gx0 + areaPx) / 256), ty1 = Math.floor((gy0 + areaPx) / 256);
    const [c, x] = R.canvas((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256);
    const load = (tx, ty) => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { x.drawImage(im, (tx - tx0) * 256, (ty - ty0) * 256); res(); }; im.onerror = () => rej(new Error('No se pudieron descargar los datos de elevación')); im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${((tx % n) + n) % n}/${ty}.png`; });
    const jobs = []; for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(load(tx, ty)); await Promise.all(jobs);
    const ox = gx0 - tx0 * 256, oy = gy0 - ty0 * 256, d = x.getImageData(0, 0, c.width, c.height).data;
    const res = Math.max(0.35, p.ancho / 400), nu = Math.round(p.ancho / res) + 1, nv = nu, E = new Float32Array(nu * nv);
    let mn = 1e9, mx = -1e9;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const sx = ox + i / (nu - 1) * areaPx, sy = oy + (1 - j / (nv - 1)) * areaPx, X = clamp(Math.floor(sx), 0, c.width - 2), Y = clamp(Math.floor(sy), 0, c.height - 2), fx = sx - X, fy = sy - Y;
      const el = (xx, yy) => { const k = (yy * c.width + xx) * 4; return Math.max(0, d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768); };
      const v = lerp(lerp(el(X, Y), el(X + 1, Y), fx), lerp(el(X, Y + 1), el(X + 1, Y + 1), fx), fy);
      E[j * nu + i] = v; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    return { E, nu, nv, res, mn, mx, label, lat, lon };
}

tool({
  id: 'terreno', name: 'Terreno y montañas 3D', cat: 'deco', emo: '🏔️', grad: ['#b1d39b', '#6a8d73'],
  desc: 'Relieve real de cualquier lugar del mundo (montañas, volcanes, tu ciudad) listo para imprimir.',
  params: [
    P.text('lugar', 'Buscar lugar (vacío = usar coordenadas)', 'Volcán Osorno, Chile'),
    P.num('lat', 'Latitud', -41.1, -85, 85, 0.0001, { if: p => !p.lugar.trim() }),
    P.num('lon', 'Longitud', -72.49, -180, 180, 0.0001, { if: p => !p.lugar.trim() }),
    P.num('km', 'Tamaño del área (km)', 14, 1, 120, 0.5),
    P.num('ancho', 'Ancho del modelo (mm)', 120, 40, 250, 1),
    P.num('exag', 'Exageración vertical', 1.6, 0.5, 6, 0.1),
    P.num('gbase', 'Base (mm)', 3, 1, 15, 0.5),
    P.chk('color', 'Vista con colores de altura', true),
  ],
  async build(p) {
    const { E, nu, nv, res, mn, mx, label, lat, lon } = await terrainData(p);
    const mmPerM = p.ancho / (p.km * 1000), ramp = [[0, [0.27, 0.45, 0.3]], [0.35, [0.55, 0.62, 0.38]], [0.6, [0.58, 0.47, 0.35]], [0.82, [0.62, 0.6, 0.58]], [1, [0.97, 0.97, 0.98]]];
    const colAt = t => { for (let k = 1; k < ramp.length; k++) if (t <= ramp[k][0]) { const a = ramp[k - 1], b = ramp[k], u = (t - a[0]) / (b[0] - a[0]); return a[1].map((v, q) => lerp(v, b[1][q], u)); } return ramp[4][1]; };
    const Z = k => p.gbase + (E[k] - mn) * mmPerM * p.exag;
    const geo = sheetGeo(nu, nv, (i, j) => [i * res, j * res, Z(j * nu + i)], (i, j) => [i * res, j * res, 0], false, p.color ? (i, j) => colAt((E[j * nu + i] - mn) / Math.max(1, mx - mn)) : null);
    return { parts: [part('Terreno', geo, '#c9b79c', { smooth: true })], html: `<b>${label ? label.split(',').slice(0, 3).join(',') : `${lat.toFixed(4)}, ${lon.toFixed(4)}`}</b><br>Altura: ${Math.round(mn)} – ${Math.round(mx)} m · Escala 1:${Math.round(1000 / mmPerM).toLocaleString('es')}<br><span style="color:#888">Datos: Mapzen Terrain Tiles (AWS) · Búsqueda: © OpenStreetMap</span>` };
  }
});
