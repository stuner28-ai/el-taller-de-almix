
/* ============================== IA LOCAL (gratis, en el navegador) ============================== */
/* Profundidad con Depth Anything V2 Small (Apache-2.0) vía transformers.js. Se descarga una sola vez (~27 MB) y queda en caché. */
let _depthPipe = null, _depthLoading = null; const _depthCache = new WeakMap();
async function depthMap(img) {
  if (_depthCache.has(img)) return _depthCache.get(img);
  if (!_depthPipe) {
    if (!_depthLoading) _depthLoading = (async () => {
      toast('Preparando la IA de profundidad… (solo la primera vez, unos 27 MB)');
      const T = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3');
      return T.pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { dtype: 'q8' });
    })();
    _depthPipe = await _depthLoading;
  }
  const s = Math.min(1, 640 / Math.max(img.width, img.height)), [c, x] = R.canvas(Math.round(img.width * s), Math.round(img.height * s), '#fff');
  x.drawImage(img, 0, 0, c.width, c.height);
  const out = await _depthPipe(c.toDataURL('image/png')), d = out.depth, n = d.width * d.height, ch = d.channels || 1, v = new Float32Array(n);
  let mn = 1e9, mx = -1e9; for (let k = 0; k < n; k++) { const q = d.data[k * ch]; v[k] = q; if (q < mn) mn = q; if (q > mx) mx = q; }
  for (let k = 0; k < n; k++) v[k] = (v[k] - mn) / Math.max(1, mx - mn);
  const [dc, dx] = R.canvas(d.width, d.height), id = dx.createImageData(d.width, d.height);
  for (let k = 0; k < n; k++) { const g = Math.round(v[k] * 255); id.data[k * 4] = id.data[k * 4 + 1] = id.data[k * 4 + 2] = g; id.data[k * 4 + 3] = 255; }
  dx.putImageData(id, 0, 0);
  const res = { w: d.width, h: d.height, v, canvas: dc, thr: otsu(v) }; _depthCache.set(img, res); return res;
}
/* Apertura morfológica: borra uniones y tiras más finas que 2r */
function openMask(b, w, h, r) {
  const o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = b[k] ? 0 : 1;
  const din = R.edt(o, w, h), er = new Uint8Array(w * h); for (let k = 0; k < er.length; k++) er[k] = din[k] > r ? 1 : 0;
  const dout = R.edt(er, w, h), out = new Uint8Array(w * h); for (let k = 0; k < out.length; k++) out[k] = dout[k] <= r && b[k] ? 1 : 0; return out;
}
/* Deja solo la mancha más grande (el objeto principal) */
function largestComponent(b, w, h) {
  const lab = new Int32Array(w * h), st = []; let best = 0, bestId = 0, id = 0;
  for (let s = 0; s < w * h; s++) { if (!b[s] || lab[s]) continue; id++; let n = 0; st.push(s); lab[s] = id;
    while (st.length) { const k = st.pop(); n++; const x = k % w, y = (k / w) | 0; for (const q of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) if (q >= 0 && b[q] && !lab[q]) { lab[q] = id; st.push(q); } }
    if (n > best) { best = n; bestId = id; } }
  const o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = lab[k] === bestId ? 1 : 0; return o;
}
function otsu(v) {
  const hist = new Float64Array(256); for (const q of v) hist[Math.min(255, Math.round(q * 255))]++;
  const tot = v.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128; for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, b = wB * wF * (mB - mF) ** 2; if (b > best) { best = b; th = i; } }
  return th / 255;
}
/* Quita el fondo: devuelve un lienzo con la imagen original y transparencia fuera del objeto principal */
const _bgCache = new WeakMap();
async function removeBg(img, ajuste = 0) {
  const key = _bgCache.get(img); if (key && key.aj === ajuste) return key.c;
  const dm = await depthMap(img), thr = clamp(dm.thr + ajuste, 0.02, 0.98), s = Math.min(1, 1200 / Math.max(img.width, img.height));
  const [c, x] = R.canvas(Math.round(img.width * s), Math.round(img.height * s), 'rgba(0,0,0,0)'); x.drawImage(img, 0, 0, c.width, c.height);
  const [mc, mx] = R.canvas(c.width, c.height, 'rgba(0,0,0,0)'); mx.imageSmoothingQuality = 'high'; mx.filter = 'blur(1px)'; mx.drawImage(dm.canvas, 0, 0, c.width, c.height);
  const md = mx.getImageData(0, 0, c.width, c.height).data, id = x.getImageData(0, 0, c.width, c.height);
  const fg = new Uint8Array(c.width * c.height); for (let k = 0; k < fg.length; k++) fg[k] = md[k * 4] / 255 > thr ? 1 : 0;
  const keep = largestComponent(openMask(fg, c.width, c.height, Math.max(2, c.width / 120)), c.width, c.height); for (let k = 0; k < fg.length; k++) if (!keep[k]) id.data[k * 4 + 3] = 0;
  x.putImageData(id, 0, 0); _bgCache.set(img, { aj: ajuste, c }); return c;
}

/* ---------- FOTO A RELIEVE 3D ---------- */
tool({
  id: 'foto3d', name: 'Foto a relieve 3D (IA)', cat: 'imagen', emo: '🧠', grad: ['#c3cfe2', '#5f72bd'], tags: ['Nuevo'],
  desc: 'La IA calcula la profundidad real de tu foto (caras, mascotas, objetos) y la convierte en un relieve con volumen. Gratis, en tu navegador.',
  params: [
    P.img('img', 'Foto', 'foto'),
    P.seg('recorte', 'Forma', 'placa', [['placa', 'Placa completa'], ['silueta', 'Recortar el objeto (sin fondo)']]),
    P.num('ajFondo', 'Ajuste del recorte', 0, -0.4, 0.4, 0.01, { if: p => p.recorte === 'silueta' }),
    P.num('ancho', 'Ancho (mm)', 100, 30, 250, 1), P.num('prof', 'Profundidad del relieve (mm)', 8, 1, 40, 0.5), P.num('gbase', 'Base (mm)', 2, 0.6, 10, 0.2),
    P.num('curva', 'Realce de volumen', 1, 0.4, 2.5, 0.05), P.num('detalle', 'Detalle de la foto (%)', 15, 0, 60, 1), P.num('suave', 'Suavizado', 1, 0, 4, 1),
    P.num('marco', 'Marco (mm)', 0, 0, 15, 0.5, { if: p => p.recorte === 'placa' }), P.chk('hundido', 'Invertir (hundido, tipo molde)', false),
    P.sel('res', 'Detalle de malla', '0.3', [['0.25', 'Alto'], ['0.3', 'Medio'], ['0.4', 'Rápido']]), P.color('c1', 'Color', '#d8d2c6'),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una foto');
    const dm = await depthMap(p.img), res = +p.res, nu = Math.round(p.ancho / res) + 1, fc = p.recorte === 'placa' ? Math.round(p.marco / res) : 0, iu = nu - 2 * fc;
    const iv = Math.round(iu * p.img.height / p.img.width), nv = iv + 2 * fc;
    let D = blurGrid(imageGray(dm.canvas, iu, iv, { fit: 'stretch' }), iu, iv, p.suave), L = imageGray(p.img, iu, iv, { fit: 'stretch' });
    const thr = clamp(dm.thr + (p.ajFondo || 0), 0.02, 0.98), sil = p.recorte === 'silueta';
    const Hh = new Float32Array(nu * nv), mask = sil ? new Uint8Array((nu - 1) * (nv - 1)) : null;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const ii = i - fc, jj = (nv - 1 - j) - fc, inside = ii >= 0 && ii < iu && jj >= 0 && jj < iv;
      if (!inside) { Hh[j * nu + i] = p.gbase + p.prof * 0.6; continue; }
      let d = D[jj * iu + ii]; if (sil) d = clamp((d - thr) / Math.max(0.05, 1 - thr), 0, 1);
      let v = Math.pow(d, 1 / p.curva) * (1 - p.detalle / 100) + L[jj * iu + ii] * (p.detalle / 100) * d;
      if (p.hundido) v = 1 - v; Hh[j * nu + i] = p.gbase + v * p.prof;
    }
    let geo;
    if (sil) {
      const cw = nu - 1, chh = nv - 1; for (let j = 0; j < chh; j++) for (let i = 0; i < cw; i++) { const ii = Math.min(iu - 1, i), jj = Math.min(iv - 1, nv - 2 - j); mask[j * cw + i] = D[Math.max(0, jj) * iu + ii] > thr ? 1 : 0; }
      const mk = largestComponent(openMask(mask, cw, chh, Math.max(2, 2.5 / res)), cw, chh); geo = maskedHeightSolid(mk, nu, nv, res, k => Hh[k]);
      if (!geo) throw new Error('No se detectó un objeto. Prueba con "Placa completa" o mueve el ajuste del recorte');
    } else geo = sheetGeo(nu, nv, (i, j) => [i * res, j * res, Hh[j * nu + i]], (i, j) => [i * res, j * res, 0]);
    return { parts: [part('Relieve', geo, p.c1, { smooth: true })], note: 'Funciona mejor con fotos nítidas de un objeto o persona sobre fondo simple. Imprime con capa fina (0.12 mm) para más detalle.' };
  }
});

/* ---------- VECTORIZAR IMAGEN (SVG + 3D) ---------- */
function loopsToPath(loops, pxmm) { return loops.map(l => { let d = ''; for (let i = 0; i < l.length; i += 2) d += (i ? 'L' : 'M') + (l[i] / pxmm).toFixed(2) + ' ' + (l[i + 1] / pxmm).toFixed(2); return d + 'Z'; }).join(''); }
tool({
  id: 'vector', name: 'Vectorizar imagen (SVG)', cat: 'imagen', emo: '✒️', grad: ['#fdfbfb', '#9ea7b8'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Convierte un dibujo, logo o foto en contornos vectoriales SVG para corte láser, vinilo o grabado, y también en 3D por capas.',
  params: [
    P.img('img', 'Imagen', 'icon'),
    P.seg('modo', 'Modo', 'silueta', [['silueta', 'Silueta (1 color)'], ['niveles', 'Por tonos (varios colores)']]),
    P.sel('silueta', 'Cómo recortar', 'oscuro', [['oscuro', 'Partes oscuras'], ['alfa', 'PNG transparente'], ['fondo', 'Quitar color de fondo'], ['ia', 'Quitar fondo con IA']], { if: p => p.modo === 'silueta' }),
    P.num('umbral', 'Umbral', 0.5, 0.05, 0.95, 0.01, { if: p => p.modo === 'silueta' && p.silueta !== 'alfa' }),
    P.num('niveles', 'Cantidad de tonos', 3, 2, 6, 1, { if: p => p.modo === 'niveles' }),
    P.chk('rellenar', 'Rellenar huecos interiores', false, { if: p => p.modo === 'silueta' }),
    P.num('ancho', 'Ancho (mm)', 80, 10, 300, 1), P.num('suave', 'Suavizado de bordes', 1, 0, 6, 0.5), P.num('simplif', 'Simplificar trazos', 0.4, 0.1, 3, 0.05),
    P.hdr('Versión 3D'), P.num('grosor', 'Grosor (mm)', 2, 0.4, 10, 0.2), P.num('escalon', 'Alto extra por tono (mm)', 0.6, 0, 4, 0.1, { if: p => p.modo === 'niveles' }),
    P.color('c1', 'Color (o tono más oscuro)', '#1d1f2b'), P.color('c2', 'Tono más claro', '#c9ccd8', { if: p => p.modo === 'niveles' }),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una imagen');
    let src = p.img; if (p.modo === 'silueta' && p.silueta === 'ia') src = await removeBg(p.img);
    const pxmm = clamp(Math.sqrt(2.5e6 / (p.ancho * p.ancho * src.height / src.width)), 3, 12), pad = 3, iw = Math.round(p.ancho * pxmm), ih = Math.round(iw * src.height / src.width), w = iw + 2 * pad * pxmm, h = ih + 2 * pad * pxmm, P0 = pad * pxmm;
    const fields = []; let FW = w, FH = h;
    if (p.modo === 'silueta') {
      const mode = p.silueta === 'ia' ? 'alfa' : p.silueta, m = imageMasks(src, p.ancho, pxmm, mode, p.umbral, pad);
      let sil = m.sil; if (p.rellenar) sil = R.fillHoles(sil, m.w, m.h); fields.push(R.fromBin(sil, m.w, m.h, p.suave)); FW = m.w; FH = m.h;
    } else {
      const g = imageGray(src, iw, ih, { fit: 'stretch' }), N = p.niveles;
      for (let k = 1; k <= N - 1; k++) { const b = new Uint8Array(w * h); for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) if (g[y * iw + x] < k / N) b[(y + P0) * w + x + P0] = 1; fields.push(R.fromBin(b, w, h, p.suave)); }
      fields.reverse();
    }
    const W2 = FW, H2 = FH;
    const cA = hexToRgb(p.c1), cB = hexToRgb(p.c2 || '#c9ccd8'), hx = c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(W2 / pxmm).toFixed(1)}mm" height="${(H2 / pxmm).toFixed(1)}mm" viewBox="0 0 ${(W2 / pxmm).toFixed(2)} ${(H2 / pxmm).toFixed(2)}">`;
    const parts = [], n = fields.length;
    fields.forEach((f, k) => {
      const t = n > 1 ? k / (n - 1) : 0, col = hx([lerp(cB[0], cA[0], t), lerp(cB[1], cA[1], t), lerp(cB[2], cA[2], t)]);
      const loops = R.contours(f, W2, H2).map(l => R.rdp(l, p.simplif)).filter(l => l.length >= 6);
      svg += `<path fill="${n > 1 ? col : '#000'}" fill-rule="evenodd" d="${loopsToPath(loops, pxmm)}"/>`;
      const z0 = p.modo === 'niveles' ? k * p.escalon : 0, g = R.geo(f, W2, H2, pxmm, z0 - (k ? 0.01 : 0), p.grosor + (k ? 0.01 : 0), { eps: p.simplif });
      parts.push(part(n > 1 ? `Tono ${k + 1}` : 'Silueta', g, n > 1 ? col : p.c1));
    });
    svg += '</svg>';
    return { parts, svg, note: 'Descarga el SVG con el botón "⬇ SVG" para usarlo en corte láser, plotter de vinilo o Inkscape.' };
  }
});
$('#btnSvg').addEventListener('click', () => { if (!S.out?.svg) return; download(new Blob([S.out.svg], { type: 'image/svg+xml' }), fname() + '.svg'); toast('SVG descargado ✔'); });
