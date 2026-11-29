
/* ============================== PERSONALIZACIÓN COMPARTIDA ============================== */
/* Grupos de parámetros reutilizables (se llaman dentro de las listas de parámetros de cada herramienta) */
const BASE_SHAPES = [['contorno', 'Contorno del texto'], ['redondeado', 'Rectángulo redondeado'], ['rect', 'Rectángulo'], ['circulo', 'Círculo'], ['ovalo', 'Óvalo'], ['corazon', 'Corazón'], ['estrella', 'Estrella'], ['hexagono', 'Hexágono'], ['escudo', 'Escudo'], ['nube', 'Nube'], ['insignia', 'Insignia ondulada'], ['etiqueta', 'Etiqueta']];
const PATTERNS = [['ninguno', 'Sin patrón'], ['puntos', 'Puntos'], ['lunares', 'Lunares'], ['rayas', 'Rayas diagonales'], ['cuadricula', 'Cuadrícula'], ['ondas', 'Ondas'], ['hexagonos', 'Panal'], ['estrellas', 'Estrellitas'], ['corazones', 'Corazones'], ['confeti', 'Confeti']];
function FINISH() { return [P.hdr('Acabado'), P.num('fEsc', 'Escala general (%)', 100, 10, 400, 1), P.num('fEscZ', 'Altura (%)', 100, 10, 400, 1), P.num('fRot', 'Rotación (°)', 0, -180, 180, 5), P.chk('fEsp', 'Espejo (invertir izquierda/derecha)', false)]; }
function TSP(cond) {
  const o = cond ? { if: cond } : {};
  return [P.hdr('Estilo del texto'), P.num('tsEsp', 'Espaciado entre letras (%)', 0, -20, 80, 1, o), P.num('tsLin', 'Interlineado', 1.15, 0.7, 2.5, 0.05, o),
    P.seg('tsAl', 'Alineación', 'center', [['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']], o), P.num('tsNeg', 'Grosor extra de letra (%)', 0, 0, 12, 0.5, o),
    P.num('tsInc', 'Inclinación / itálica (°)', 0, -25, 25, 1, o), P.num('tsArc', 'Curvar texto en arco (°)', 0, -270, 270, 5, o)];
}
function RELIEFP(contorno = true) {
  return [P.hdr('Estilo del relieve'), P.num('bisel', 'Bisel en los bordes del relieve (mm)', 0, 0, 3, 0.1),
    ...(contorno ? [P.num('cont', 'Contorno de color alrededor del relieve (mm)', 0, 0, 5, 0.1), P.color('cCont', 'Color del contorno', '#ffffff', { if: p => p.cont > 0 })] : [])];
}
function DECORP() {
  return [P.hdr('Decoración de fondo'), P.sel('fondo', 'Patrón sobre la base', 'ninguno', PATTERNS), P.num('fondoTam', 'Tamaño del patrón (mm)', 6, 2, 30, 0.5, { if: p => p.fondo !== 'ninguno' }),
    P.num('fondoAlto', 'Alto del patrón (mm)', 0.6, 0.2, 3, 0.1, { if: p => p.fondo !== 'ninguno' }), P.num('fondoMargen', 'Separación del borde (mm)', 2, 0, 10, 0.5, { if: p => p.fondo !== 'ninguno' }),
    P.color('cFondo', 'Color del patrón', '#ffffff', { if: p => p.fondo !== 'ninguno' })];
}
const ADIMG = () => P.img('adImg', 'Imagen del adorno (silueta oscura o PNG)', null, { if: p => p.adorno === 'imagen' });

/* Dibuja una forma de base alrededor de una caja (bb en px) con margen m (px) */
function drawBaseShape(x, kind, bb, m, rad = 0) {
  const cx = bb.cx, cy = bb.cy, W = bb.w + 2 * m, H = bb.h + 2 * m, R0 = Math.hypot(bb.w, bb.h) / 2 + m * 0.6; x.fillStyle = '#fff'; x.beginPath();
  switch (kind) {
    case 'rect': x.rect(cx - W / 2, cy - H / 2, W, H); break;
    case 'circulo': x.arc(cx, cy, R0, 0, 7); break;
    case 'ovalo': x.ellipse(cx, cy, W / 2 * 1.12, H / 2 * 1.3, 0, 0, 7); break;
    case 'corazon': heartPath(x, cx, cy + H * 0.05, Math.max(W * 1.15, H * 1.6)); break;
    case 'estrella': { x.lineJoin = 'round'; x.lineWidth = m; starPath(x, cx, cy + R0 * 0.08, R0 * 1.55, R0 * 0.85); x.fill(); x.stroke(); return; }
    case 'hexagono': for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, r = Math.max(W / 2 / Math.cos(Math.PI / 6) * 0.98, H / 2 / Math.cos(Math.PI / 6) * 1.12); k ? x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : x.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath(); break;
    case 'escudo': { const L = cx - W / 2 * 1.05, Rr = cx + W / 2 * 1.05, T = cy - H / 2 * 1.1; x.moveTo(L, T); x.lineTo(Rr, T); x.lineTo(Rr, cy + H * 0.1); x.quadraticCurveTo(Rr, cy + H * 0.55, cx, cy + H * 0.8); x.quadraticCurveTo(L, cy + H * 0.55, L, cy + H * 0.1); x.closePath(); break; }
    case 'nube': { x.roundRect(cx - W / 2, cy - H * 0.1, W, H * 0.6, H * 0.3); x.fill(); for (const [a, b, r] of [[-0.32, 0, 0.42], [-0.05, -0.18, 0.55], [0.25, -0.08, 0.48], [0.4, 0.1, 0.36]]) { x.beginPath(); x.arc(cx + a * W, cy + b * H, r * H, 0, 7); x.fill(); } return; }
    case 'insignia': { const n = 18, r1 = R0 * 1.02, r2 = R0 * 0.1; x.arc(cx, cy, r1, 0, 7); x.fill(); for (let k = 0; k < n; k++) { const a = k * Math.PI * 2 / n; x.beginPath(); x.arc(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), r2 * 1.4, 0, 7); x.fill(); } return; }
    case 'etiqueta': { const L = cx - W / 2 - H * 0.35, Rr = cx + W / 2; x.moveTo(L, cy); x.lineTo(L + H * 0.45, cy - H / 2); x.lineTo(Rr, cy - H / 2); x.lineTo(Rr, cy + H / 2); x.lineTo(L + H * 0.45, cy + H / 2); x.closePath(); break; }
    default: x.roundRect(cx - W / 2, cy - H / 2, W, H, Math.min(rad, W / 2, H / 2));
  }
  x.fill();
}
/* Silueta blanca (para adornos con imagen propia) */
const _silCache = new WeakMap();
function silCanvas(img) {
  if (!img) return null; if (_silCache.has(img)) return _silCache.get(img);
  const s = Math.min(1, 600 / Math.max(img.width, img.height)), w = Math.max(2, Math.round(img.width * s)), h = Math.max(2, Math.round(img.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), a = d.data; let hasAlpha = false; for (let k = 3; k < a.length; k += 4) if (a[k] < 200) { hasAlpha = true; break; }
  for (let k = 0; k < a.length; k += 4) { const lum = (0.299 * a[k] + 0.587 * a[k + 1] + 0.114 * a[k + 2]) / 255, on = hasAlpha ? a[k + 3] > 128 : lum < 0.5; a[k] = a[k + 1] = a[k + 2] = 255; a[k + 3] = on ? 255 : 0; }
  x.putImageData(d, 0, 0); _silCache.set(img, c); return c;
}
