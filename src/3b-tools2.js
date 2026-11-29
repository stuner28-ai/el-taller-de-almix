
/* ============================== HERRAMIENTAS (2) ============================== */
async function geocode(q) {
  const key = q.trim().toLowerCase();
  if (!geoCache[key]) {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q.trim()));
    const j = await r.json(); if (!j.length) throw new Error('No encontré ese lugar'); geoCache[key] = j[0];
  }
  const g = geoCache[key]; return { lat: +g.lat, lon: +g.lon, label: g.display_name.split(',').slice(0, 3).join(',') };
}
/* Dibuja un campo a partir de una función de dibujo sobre lienzo negro */
function drawField(w, h, fn) { const [c, x] = R.canvas(w, h); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; fn(x); return R.field(x); }
function starPath(x, cx, cy, ro, ri, n = 5, rot = -Math.PI / 2) { x.beginPath(); for (let k = 0; k < n * 2; k++) { const r = k % 2 ? ri : ro, a = rot + k * Math.PI / n; k ? x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : x.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath(); }
function heartPath(x, cx, cy, s) { x.beginPath(); x.moveTo(cx, cy + s * 0.45); x.bezierCurveTo(cx - s * 0.6, cy + s * 0.05, cx - s * 0.5, cy - s * 0.5, cx, cy - s * 0.22); x.bezierCurveTo(cx + s * 0.5, cy - s * 0.5, cx + s * 0.6, cy + s * 0.05, cx, cy + s * 0.45); x.closePath(); }
function fitText(text, fam, maxW, maxH, lh = 1.15) { const m = measureText(text, fam, 100, lh); return Math.max(1, Math.min(maxW / (m.w / 100), maxH / (m.h / 100))); }

/* ---------- MAPA ESTELAR ---------- */
let STAR_DB = null;
async function starData() {
  if (STAR_DB) return STAR_DB;
  const base = 'https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/';
  const [s, l] = await Promise.all([fetch(base + 'stars.6.json').then(r => r.json()), fetch(base + 'constellations.lines.json').then(r => r.json())]);
  STAR_DB = { stars: s.features.map(f => [f.geometry.coordinates[0], f.geometry.coordinates[1], f.properties.mag]), lines: l.features.flatMap(f => f.geometry.coordinates) };
  return STAR_DB;
}
tool({
  id: 'estrellas', name: 'Mapa estelar', cat: 'deco', emo: '✨', grad: ['#0f2027', '#2c5364'], tags: ['Nuevo', 'Multicolor'],
  desc: 'El cielo exacto de una fecha y lugar especial: nacimientos, aniversarios, el día que se conocieron.',
  params: [
    P.text('lugar', 'Lugar', 'Buenos Aires, Argentina'),
    P.text('fecha', 'Fecha (AAAA-MM-DD)', '2020-02-14'), P.text('hora', 'Hora local (HH:MM)', '21:30'),
    P.num('utc', 'Zona horaria (UTC ±)', -3, -12, 14, 0.5),
    P.hdr('Diseño'),
    P.num('diam', 'Diámetro del cielo (mm)', 110, 50, 220, 1),
    P.seg('forma', 'Forma', 'placa', [['placa', 'Placa con texto'], ['circulo', 'Solo círculo']]),
    P.num('mag', 'Estrellas visibles (magnitud)', 4.8, 3, 6, 0.1),
    P.chk('lineas', 'Dibujar constelaciones', true),
    P.seg('cielo', 'Forma del cielo', 'circulo', [['circulo', 'Círculo'], ['corazon', 'Corazón']]), P.chk('reticula', 'Cuadrícula de coordenadas', false),
    P.area('titulo', 'Texto', 'El día que nos conocimos', { if: p => p.forma === 'placa' }),
    P.chk('datos', 'Agregar lugar y fecha', true, { if: p => p.forma === 'placa' }),
    P.font('font', 'Tipografía', 'Dancing Script', { if: p => p.forma === 'placa' }),
    P.num('gbase', 'Grosor base (mm)', 2.4, 1, 6, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Fondo', '#14213d'), P.color('c2', 'Estrellas y texto', '#ffffff'),
    ...RELIEFP(false),
  ],
  async build(p) {
    const { lat, lon, label } = await geocode(p.lugar || 'Buenos Aires');
    const [Y, M, D] = p.fecha.split(/[-/]/).map(Number), [hh, mm] = p.hora.split(':').map(Number);
    if (!Y || !M || !D) throw new Error('Fecha inválida: usa AAAA-MM-DD');
    const t = Date.UTC(Y, M - 1, D, hh || 0, mm || 0) - p.utc * 3600000;
    const db = await starData(), JD = t / 86400000 + 2440587.5, lst = ((280.46061837 + 360.98564736629 * (JD - 2451545) + lon) % 360 + 360) % 360;
    const rad = Math.PI / 180, sl = Math.sin(lat * rad), cl = Math.cos(lat * rad);
    const proj = (raL, dec) => {
      const ra = raL < 0 ? raL + 360 : raL, H = (lst - ra) * rad, d = dec * rad;
      const sa = Math.sin(d) * sl + Math.cos(d) * cl * Math.cos(H), alt = Math.asin(clamp(sa, -1, 1));
      const az = Math.atan2(-Math.sin(H) * Math.cos(d), cl * Math.sin(d) - sl * Math.cos(d) * Math.cos(H));
      const r = Math.tan((Math.PI / 2 - alt) / 2); return [-r * Math.sin(az), r * Math.cos(az), alt];
    };
    const Rm = p.diam / 2, placa = p.forma === 'placa', textH = placa ? 34 : 0, mg = 8;
    const Wmm = p.diam + 2 * mg, Hmm = p.diam + 2 * mg + textH, pxmm = clamp(Math.sqrt(3e6 / (Wmm * Hmm)), 4, 10);
    const w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm), cx = w / 2, cy = (mg + Rm) * pxmm, Rp = Rm * pxmm;
    if (placa) { await ensureFont(p.font); await ensureFont('Poppins'); }
    const top = drawField(w, h, x => {
      const hz = p.cielo === 'corazon', sky = (r) => { x.beginPath(); if (hz) heartPath(x, cx, cy + r * 0.12, r * 2.25); else x.arc(cx, cy, r, 0, 7); };
      x.lineWidth = 0.9 * pxmm; sky(Rp + 2 * pxmm); x.stroke();
      x.save(); sky(Rp); x.clip();
      if (p.reticula) { x.lineWidth = Math.max(0.4 * pxmm, 1.2); x.globalAlpha = 1; for (const alt of [30, 60]) { x.beginPath(); x.arc(cx, cy, Math.tan((90 - alt) * Math.PI / 360) * Rp, 0, 7); x.stroke(); } for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * Rp * 0.27, cy + Math.sin(a) * Rp * 0.27); x.lineTo(cx + Math.cos(a) * Rp, cy + Math.sin(a) * Rp); x.stroke(); } }
      if (p.lineas) { x.lineWidth = Math.max(0.45 * pxmm, 1.5); x.lineCap = 'round'; for (const line of db.lines) { x.beginPath(); let on = false; for (const [ra, de] of line) { const q = proj(ra, de); if (q[2] < -0.05) { on = false; continue; } const X = cx + q[0] * Rp, Yy = cy - q[1] * Rp; on ? x.lineTo(X, Yy) : x.moveTo(X, Yy); on = true; } x.stroke(); } }
      for (const [ra, de, mag] of db.stars) { if (mag > p.mag) continue; const q = proj(ra, de); if (q[2] <= 0) continue; const r = clamp(0.32 + (p.mag - mag) * 0.2, 0.32, 1.3) * pxmm; x.beginPath(); x.arc(cx + q[0] * Rp, cy - q[1] * Rp, r, 0, 7); x.fill(); }
      x.restore();
      if (placa) {
        const ty = (mg * 1.4 + p.diam) * pxmm;
        if (p.titulo.trim()) { const s = fitText(p.titulo, p.font, (Wmm - 16), 14); drawText(x, p.titulo, p.font, s * pxmm, cx, ty + 9 * pxmm); }
        if (p.datos) { const d = `${label.split(',')[0]} · ${String(D).padStart(2, '0')}.${String(M).padStart(2, '0')}.${Y} · ${p.hora}`; drawText(x, d, 'Poppins', Math.min(5, fitText(d, 'Poppins', Wmm - 20, 6)) * pxmm, cx, ty + 22 * pxmm); }
      }
    });
    const base = drawField(w, h, x => { x.beginPath(); if (placa) x.roundRect(0.5, 0.5, w - 1, h - 1, 6 * pxmm); else if (p.cielo === 'corazon') heartPath(x, cx, cy + Rp * 0.14, (Rm + 6) * pxmm * 2.3); else x.arc(cx, cy, (Rm + 5) * pxmm, 0, 7); x.fill(); });
    return { parts: [part('Base', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Estrellas y texto', R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2, eps: 0.25 }), p.c2)], html: `<b>${label}</b><br>Lat ${lat.toFixed(3)}, Lon ${lon.toFixed(3)}<br><span style="color:#888">Estrellas: catálogo d3-celestial (Yale BSC)</span>`, note: 'Cambia de filamento a la altura de la base para que las estrellas salgan en otro color.' };
  }
});

/* ---------- TARJETA DE CANCIÓN ---------- */
tool({
  id: 'cancion', name: 'Tarjeta de canción', cat: 'texto', emo: '🎵', grad: ['#1db954', '#0b3d20'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Placa estilo reproductor con título, artista, controles y QR que abre la canción.',
  params: [
    P.text('titulo', 'Canción', 'Nuestra canción'), P.text('artista', 'Artista', 'Tu artista favorito'),
    P.text('url', 'Enlace (Spotify, YouTube…)', 'https://open.spotify.com/'),
    P.font('font', 'Tipografía', 'Montserrat'),
    P.num('ancho', 'Ancho (mm)', 75, 50, 150, 1),
    P.text('t1', 'Tiempo actual', '1:24'), P.text('t2', 'Duración', '3:45'),
    P.num('gbase', 'Grosor (mm)', 2.4, 1.2, 6, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.chk('soporte', 'Incluir soporte', true),
    P.hdr('Colores'), P.color('c1', 'Placa', '#111111'), P.color('c2', 'Detalles', '#ffffff'),
    ...RELIEFP(false),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const W = p.ancho, H = W * 1.55, pxmm = clamp(Math.sqrt(3e6 / (W * H)), 4, 12), w = Math.ceil(W * pxmm), h = Math.ceil(H * pxmm), u = w / 100;
    let q = null; if (p.url.trim()) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; q = qrcode(0, 'M'); q.addData(p.url.trim()); q.make(); }
    const top = drawField(w, h, x => {
      if (q) { const n = q.getModuleCount(), qs = 66 * u, m = qs / n, x0 = (w - qs) / 2, y0 = 9 * u; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(x0 + c * m, y0 + r * m, m + 0.6, m + 0.6); }
      const ty = 86 * u; x.textAlign = 'left';
      const s1 = Math.min(9 * u, fitText(p.titulo, p.font, 86 * u, 9 * u)); x.font = fontCss(p.font, s1); x.fillText(p.titulo, 7 * u, ty);
      const s2 = Math.min(5.5 * u, fitText(p.artista, 'Poppins', 86 * u, 6 * u)); x.font = fontCss('Poppins', s2); x.fillText(p.artista, 7 * u, ty + 8 * u);
      const by = ty + 17 * u; x.fillRect(7 * u, by, 86 * u, 1.4 * u); x.beginPath(); x.arc(7 * u + 86 * u * 0.38, by + 0.7 * u, 2.6 * u, 0, 7); x.fill();
      x.font = fontCss('Poppins', 4 * u); x.fillText(p.t1, 7 * u, by + 8 * u); x.textAlign = 'right'; x.fillText(p.t2, 93 * u, by + 8 * u);
      const cyy = by + 20 * u, tri = (cx2, dir, s) => { x.beginPath(); x.moveTo(cx2 - dir * s, cyy - s); x.lineTo(cx2 + dir * s, cyy); x.lineTo(cx2 - dir * s, cyy + s); x.fill(); };
      x.beginPath(); x.arc(50 * u, cyy, 8 * u, 0, 7); x.fill();
      tri(25 * u, -1, 3.6 * u); x.fillRect(19.5 * u, cyy - 3.6 * u, 1.4 * u, 7.2 * u); tri(75 * u, 1, 3.6 * u); x.fillRect(79.1 * u, cyy - 3.6 * u, 1.4 * u, 7.2 * u);
      x.fillStyle = '#000'; tri(51.2 * u, 1, 3.6 * u);
      x.fillStyle = '#fff'; heartPath(x, 10 * u, cyy, 6 * u); x.fill();
      x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(87 * u, cyy - 3 * u); x.lineTo(93 * u, cyy - 3 * u); x.moveTo(87 * u, cyy); x.lineTo(93 * u, cyy); x.moveTo(87 * u, cyy + 3 * u); x.lineTo(93 * u, cyy + 3 * u); x.stroke();
    });
    const base = drawField(w, h, x => { x.beginPath(); x.roundRect(0.5, 0.5, w - 1, h - 1, 5 * u); x.fill(); });
    const parts = [part('Placa', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Detalles', R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2, eps: 0.25 }), p.c2)];
    if (p.soporte) {
      const m = new Mesher(), gap = p.gbase + 0.4, L = Math.min(W * 0.7, 60), X0 = W + 12, Y0 = 10;
      m.box(X0, Y0, 0, X0 + L, Y0 + gap + 12, 4); m.box(X0, Y0, 4 - 0.01, X0 + L, Y0 + 4, 9); m.box(X0, Y0 + 4 + gap, 4 - 0.01, X0 + L, Y0 + 8 + gap, 16);
      parts.push(part('Soporte', m.geo(), p.c1));
    }
    return { parts, note: 'Escanea el QR de la vista previa para comprobar que abre tu canción.' };
  }
});

/* ---------- PLACA DE NACIMIENTO ---------- */
function babyShape(x, kind, X, Y, W, H) {
  x.beginPath();
  if (kind === 'nube') { const r = H * 0.28; x.roundRect(X + W * 0.06, Y + H * 0.42, W * 0.88, H * 0.5, H * 0.25); x.fill(); for (const [a, b, rr] of [[0.2, 0.55, 0.9], [0.4, 0.33, 1.3], [0.62, 0.36, 1.15], [0.8, 0.56, 0.95]]) { x.beginPath(); x.arc(X + W * a, Y + H * b, r * rr, 0, 7); x.fill(); } return; }
  if (kind === 'corazon') { heartPath(x, X + W / 2, Y + H * 0.52, Math.min(W, H * 1.05) * 1.05); x.fill(); return; }
  if (kind === 'circulo') { x.ellipse(X + W / 2, Y + H / 2, W / 2, H / 2, 0, 0, 7); x.fill(); return; }
  if (kind === 'estrella') { x.lineJoin = 'round'; x.lineWidth = W * 0.06; starPath(x, X + W / 2, Y + H * 0.55, W * 0.5, W * 0.25); x.fill(); x.stroke(); return; }
  x.roundRect(X, Y, W, H, Math.min(W, H) * 0.12); x.fill();
}
tool({
  id: 'bebe', name: 'Placa de nacimiento', cat: 'texto', emo: '👶', grad: ['#fbc2eb', '#a6c1ee'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Recuerdo de nacimiento con nombre, fecha, hora, peso y talla en forma de nube, corazón o estrella.',
  params: [
    P.text('nombre', 'Nombre', 'Mila'), P.font('font', 'Tipografía del nombre', 'Pacifico'),
    P.text('fecha', 'Fecha', '14 · 03 · 2025'), P.text('hora', 'Hora', '08:45'), P.text('peso', 'Peso', '3,200 kg'), P.text('talla', 'Talla', '50 cm'),
    P.font('font2', 'Tipografía de los datos', 'Poppins'),
    P.sel('forma', 'Forma', 'nube', [['nube', 'Nube'], ['corazon', 'Corazón'], ['circulo', 'Círculo'], ['estrella', 'Estrella'], ['rect', 'Rectángulo']]),
    P.sel('deco', 'Decoración', 'estrellas', [['estrellas', 'Estrellitas'], ['corazones', 'Corazones'], ['ninguna', 'Ninguna']]),
    P.num('ancho', 'Ancho (mm)', 130, 60, 240, 1),
    P.num('gbase', 'Grosor base (mm)', 3, 1.2, 8, 0.2), P.num('rel', 'Relieve (mm)', 1.6, 0.4, 5, 0.1),
    P.chk('agujero', 'Agujero para colgar', true),
    P.hdr('Colores'), P.color('c1', 'Base', '#ffd6e0'), P.color('c2', 'Texto', '#ffffff'),
    ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont(p.font2);
    const ar = { nube: 0.72, corazon: 0.9, circulo: 1, estrella: 1, rect: 0.75 }[p.forma], W = p.ancho, H = W * ar, mg = 6;
    const pxmm = clamp(Math.sqrt(3e6 / ((W + 2 * mg) * (H + 2 * mg))), 4, 10), w = Math.ceil((W + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm), M = mg * pxmm, Wp = W * pxmm, Hp = H * pxmm;
    let base = drawField(w, h, x => babyShape(x, p.forma, M, M, Wp, Hp));
    const bb = R.bbox(base, w, h);
    const area = { nube: [0.62, 0.66, 0.6], corazon: [0.5, 0.5, 0.48], circulo: [0.66, 0.6, 0.5], estrella: [0.42, 0.42, 0.56], rect: [0.82, 0.72, 0.5] }[p.forma];
    const aw = Wp * area[0], ah = Hp * area[1], cy = M + Hp * area[2];
    const lines = [p.fecha, [p.hora, p.peso, p.talla].filter(Boolean).join('  ·  ')].filter(s => s.trim()).join('\n');
    const top = drawField(w, h, x => {
      const sN = fitText(p.nombre || ' ', p.font, aw / pxmm, ah * 0.5 / pxmm) * pxmm; drawText(x, p.nombre, p.font, sN, w / 2, cy - ah * 0.17);
      if (lines) { const sD = Math.min(sN * 0.3, fitText(lines, p.font2, aw / pxmm, ah * 0.38 / pxmm) * pxmm); drawText(x, lines, p.font2, sD, w / 2, cy + ah * 0.3, { lh: 1.35 }); }
      if (p.deco !== 'ninguna') { const r = rng(5); for (let k = 0; k < 7; k++) { const a = r() * Math.PI * 2, rr = 0.36 + 0.06 * r(), px = w / 2 + Math.cos(a) * Wp * rr, py = M + Hp * 0.5 + Math.sin(a) * Hp * rr * 0.9, s = (2.5 + 2 * r()) * pxmm; if (p.deco === 'estrellas') starPath(x, px, py, s, s * 0.45); else heartPath(x, px, py, s * 1.6); x.fill(); } }
    });
    let topF = R.inter(top, base);
    if (p.agujero) { const hole = drawField(w, h, x => { x.beginPath(); x.arc(bb.cx, bb.y0 + 6 * pxmm, 2.5 * pxmm, 0, 7); x.fill(); }); base = R.sub(base, hole); topF = R.sub(topF, R.dilate(R.bin(hole), w, h, 1.5 * pxmm)); }
    return { parts: [part('Base', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y adornos', R.geo(topF, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 3 }), p.c2)] };
  }
});

/* ---------- TOPPER DE TORTA ---------- */
tool({
  id: 'topper', name: 'Topper para torta', cat: 'texto', emo: '🎂', grad: ['#ffecd2', '#fcb69f'], tags: ['Nuevo'],
  desc: 'Adorno de texto con palitos para tortas y pasteles: cumpleaños, bodas, baby showers.',
  params: [
    P.area('texto', 'Texto', 'Feliz\nCumple'), P.font('font', 'Tipografía', 'Pacifico'),
    P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS), P.seg('adPos', 'Posición del adorno', 'arriba', ORN_POS, { if: p => p.adorno !== 'ninguno' }), P.num('adTam', 'Tamaño del adorno (× letra)', 0.8, 0.3, 2, 0.05, { if: p => p.adorno !== 'ninguno' }), ADIMG(),
    P.num('ancho', 'Ancho (mm)', 120, 40, 240, 1),
    P.num('union', 'Engrosado para unir letras (mm)', 1.6, 0.4, 5, 0.1),
    P.num('grosor', 'Grosor (mm)', 3, 1.6, 6, 0.2),
    P.num('palitos', 'Cantidad de palitos', 2, 1, 3, 1), P.num('largo', 'Largo de palitos (mm)', 60, 20, 120, 1), P.num('anchoP', 'Ancho de palitos (mm)', 4.5, 3, 10, 0.5),
    P.chk('dos', 'Texto en relieve de otro color', false), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 3, 0.1, { if: p => p.dos }),
    P.hdr('Colores'), P.color('c1', 'Topper', '#f4c430'), P.color('c2', 'Texto', '#ffffff', { if: p => p.dos }),
    ...TSP(),
  ],
  async build(p) {
    if (!p.texto.trim()) throw new Error('Escribe un texto');
    await ensureFont(p.font); const m = measureText(p.texto, p.font, 100), tam = p.ancho / (m.w / 100), th = m.h / 100 * tam;
    const orn = p.adorno && p.adorno !== 'ninguno', os = tam * (p.adTam || 0.8), Wmm = p.ancho + 2 * p.union + 16 + (orn && p.adPos !== 'arriba' ? os * 2.6 : 0), Hmm = th + p.largo + 2 * p.union + 16 + (orn && p.adPos === 'arriba' ? os * 1.4 : 0), pxmm = clamp(Math.sqrt(3e6 / (Wmm * Hmm)), 4, 10);
    const w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm), cyT = (8 + p.union + th / 2 + (orn && p.adPos === 'arriba' ? os * 1.4 : 0)) * pxmm;
    const txt = drawField(w, h, x => { drawText(x, p.texto, p.font, tam * pxmm, w / 2, cyT); if (orn) drawOrnament(x, p.adorno, p.adPos, os * pxmm); });
    let sil = R.dilate(R.bin(txt), w, h, p.union * pxmm); const bb = R.bbox(sil, w, h);
    const sticks = drawField(w, h, x => {
      const n = p.palitos, aw = p.anchoP * pxmm;
      for (let k = 0; k < n; k++) {
        const fx = n === 1 ? 0.5 : n === 2 ? [0.3, 0.7][k] : [0.2, 0.5, 0.8][k]; let X = Math.round(bb.x0 + bb.w * fx);
        let yb = -1; for (let y = h - 1; y >= 0; y--) if (sil[y * w + X] > 0.5) { yb = y; break; } if (yb < 0) yb = bb.y1;
        const y0 = yb - 3 * pxmm, y1 = bb.y1 + p.largo * pxmm; x.beginPath(); x.moveTo(X - aw / 2, y0); x.lineTo(X + aw / 2, y0); x.lineTo(X + aw / 2, y1 - aw); x.lineTo(X, y1); x.lineTo(X - aw / 2, y1 - aw); x.closePath(); x.fill();
      }
    });
    sil = R.union(sil, sticks);
    const parts = [part('Topper', R.geo(sil, w, h, pxmm, 0, p.grosor), p.c1)];
    if (p.dos) parts.push(part('Texto', R.geo(txt, w, h, pxmm, p.grosor - 0.01, p.rel + 0.01), p.c2));
    return { parts, note: 'Usa PLA nuevo y limpio; envuelve los palitos en film si tocarán la torta.' };
  }
});

/* ---------- CUENCO PARA MASCOTA ---------- */
tool({
  id: 'mascota', name: 'Cuenco para mascota', cat: 'deco', emo: '🐾', grad: ['#fdfcfb', '#e2d1c3'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Plato para perros y gatos con el nombre en relieve y base elevada opcional.',
  params: [
    P.text('nombre', 'Nombre', 'COOPER'), P.font('font', 'Tipografía', 'Luckiest Guy'), P.num('tam', 'Tamaño del nombre (mm)', 16, 6, 40, 0.5),
    P.chk('huellas', 'Huellitas a los lados', true),
    P.num('diam', 'Diámetro exterior (mm)', 140, 70, 240, 1), P.num('alto', 'Alto (mm)', 55, 25, 120, 1),
    P.num('pared', 'Pared en el borde (mm)', 3, 1.6, 8, 0.2), P.num('piso', 'Piso (mm)', 3, 1.2, 8, 0.2),
    P.num('rel', 'Relieve del nombre (mm)', 1.6, 0.6, 4, 0.1),
    P.chk('elevada', 'Base elevada', false), P.num('altB', 'Alto de la base (mm)', 70, 30, 200, 1, { if: p => p.elevada }),
    P.hdr('Colores'), P.color('c1', 'Cuenco', '#f2b880'), P.color('c2', 'Nombre', '#ffffff'), P.color('c3', 'Base', '#6b4f3a', { if: p => p.elevada }),
  ],
  async build(p) {
    const Ro = p.diam / 2, H = p.alto, Ri0 = Ro * 0.62, Rit = Ro - p.pared, nu = 160, nv = 30;
    const bowl = sheetGeo(nu, nv,
      (i, j) => { const a = 2 * Math.PI * i / nu, z = j / (nv - 1) * H; return [Ro * Math.cos(a), Ro * Math.sin(a), z]; },
      (i, j) => { const a = 2 * Math.PI * i / nu, t = j / (nv - 1), z = p.piso + t * (H - p.piso), r = Ri0 + (Rit - Ri0) * Math.sin(t * Math.PI / 2); return [r * Math.cos(a), r * Math.sin(a), z]; }, true);
    const geos = [bowl, extrude([circleShape(0, 0, Ri0 + 1)], 0, p.piso, 64)];
    const bend = g => { const a = g.attributes.position.array; for (let k = 0; k < a.length; k += 3) { const x = a[k], y = a[k + 1], z = a[k + 2], ph = -Math.PI / 2 + x / Ro, r = Ro + z; a[k] = r * Math.cos(ph); a[k + 1] = r * Math.sin(ph); a[k + 2] = y + H * 0.5; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); return g; };
    const deco = [];
    const tg = await textGeo(p.nombre, p.font, p.tam, -0.5, p.rel + 0.5, { pxmm: 8 }); if (tg) deco.push(bend(tesselate(tg, 1.5)));
    if (p.huellas) for (const sx of [-1, 1]) {
      const cx = sx * (Ro * 0.9), s = p.tam * 0.5, sh = [new THREE.Shape().absellipse(cx, -s * 0.25, s * 0.55, s * 0.45, 0, Math.PI * 2)];
      for (const [dx, dy] of [[-0.62, 0.38], [-0.22, 0.72], [0.22, 0.72], [0.62, 0.38]]) sh.push(new THREE.Shape().absellipse(cx + dx * s, dy * s, s * 0.2, s * 0.26, 0, Math.PI * 2));
      deco.push(bend(tesselate(extrude(sh, -0.5, p.rel + 0.5, 16), 1.5)));
    }
    const parts = [part('Cuenco', merge(geos), p.c1, { smooth: true }), part('Nombre', merge(deco), p.c2)];
    if (p.elevada) {
      const t = circleShape(0, 0, Ro + 5); t.holes.push(circleShape(0, 0, Ro + 0.4, true));
      const lip = circleShape(0, 0, Ro + 5); lip.holes.push(circleShape(0, 0, Ro - 8, true));
      const g = merge([extrude([t], 0, p.altB, 96), extrude([lip], p.altB - H * 0.4 - 3, 3, 96)]); g.translate(p.diam + 20, 0, 0);
      parts.push(part('Base elevada', g, p.c3));
    }
    return { parts, note: 'Para agua y comida usa PETG y lávalo a mano. El nombre va curvado sobre la pared.' };
  }
});
/* Subdivide triángulos largos para poder curvar geometría */
function tesselate(g, maxLen) {
  const src = (g.index ? g.toNonIndexed() : g).attributes.position.array, out = [];
  const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const rec = (a, b, c, d) => {
    const ab = L(a, b), bc = L(b, c), ca = L(c, a), m = Math.max(ab, bc, ca);
    if (m <= maxLen || d > 8) { out.push(...a, ...b, ...c); return; }
    if (m === ab) { const q = mid(a, b); rec(a, q, c, d + 1); rec(q, b, c, d + 1); }
    else if (m === bc) { const q = mid(b, c); rec(a, b, q, d + 1); rec(a, q, c, d + 1); }
    else { const q = mid(c, a); rec(a, b, q, d + 1); rec(q, b, c, d + 1); }
  };
  for (let k = 0; k < src.length; k += 9) rec([src[k], src[k + 1], src[k + 2]], [src[k + 3], src[k + 4], src[k + 5]], [src[k + 6], src[k + 7], src[k + 8]], 0);
  return makeGeo(new Float32Array(out));
}

/* ---------- SEÑALÉTICA ---------- */
const ICONS = {
  wifi: (x, cx, cy, s) => { x.lineCap = 'round'; x.lineWidth = s * 0.11; for (const r of [0.22, 0.42, 0.62]) { x.beginPath(); x.arc(cx, cy + s * 0.32, s * r, -Math.PI * 0.75, -Math.PI * 0.25); x.stroke(); } x.beginPath(); x.arc(cx, cy + s * 0.32, s * 0.08, 0, 7); x.fill(); },
  hombre: (x, cx, cy, s, dress = false) => { x.beginPath(); x.arc(cx, cy - s * 0.36, s * 0.12, 0, 7); x.fill(); x.beginPath(); if (dress) { x.moveTo(cx - s * 0.1, cy - s * 0.2); x.lineTo(cx + s * 0.1, cy - s * 0.2); x.lineTo(cx + s * 0.24, cy + s * 0.14); x.lineTo(cx - s * 0.24, cy + s * 0.14); x.fill(); } else x.roundRect(cx - s * 0.17, cy - s * 0.2, s * 0.34, s * 0.36, s * 0.06); x.fill(); x.fillRect(cx - s * 0.13, cy + s * 0.1, s * 0.1, s * 0.38); x.fillRect(cx + s * 0.03, cy + s * 0.1, s * 0.1, s * 0.38); },
  mujer: (x, cx, cy, s) => ICONS.hombre(x, cx, cy, s, true),
  bano: (x, cx, cy, s) => { ICONS.hombre(x, cx - s * 0.25, cy, s * 0.95); x.fillRect(cx - s * 0.02, cy - s * 0.48, s * 0.04, s * 0.96); ICONS.hombre(x, cx + s * 0.25, cy, s * 0.95, true); },
  flecha: (x, cx, cy, s) => { x.beginPath(); x.moveTo(cx - s * 0.45, cy - s * 0.12); x.lineTo(cx + s * 0.05, cy - s * 0.12); x.lineTo(cx + s * 0.05, cy - s * 0.32); x.lineTo(cx + s * 0.45, cy); x.lineTo(cx + s * 0.05, cy + s * 0.32); x.lineTo(cx + s * 0.05, cy + s * 0.12); x.lineTo(cx - s * 0.45, cy + s * 0.12); x.fill(); },
  cafe: (x, cx, cy, s) => { x.beginPath(); x.roundRect(cx - s * 0.32, cy - s * 0.08, s * 0.48, s * 0.42, s * 0.1); x.fill(); x.lineWidth = s * 0.08; x.beginPath(); x.arc(cx + s * 0.2, cy + s * 0.1, s * 0.12, -Math.PI / 2, Math.PI / 2); x.stroke(); x.lineCap = 'round'; x.lineWidth = s * 0.06; for (const dx of [-0.2, -0.08, 0.04]) { x.beginPath(); x.moveTo(cx + dx * s, cy - s * 0.16); x.quadraticCurveTo(cx + (dx + 0.06) * s, cy - s * 0.28, cx + dx * s, cy - s * 0.4); x.stroke(); } },
  corazon: (x, cx, cy, s) => { heartPath(x, cx, cy, s * 0.95); x.fill(); },
  estrella: (x, cx, cy, s) => { starPath(x, cx, cy, s * 0.46, s * 0.2); x.fill(); },
  reloj: (x, cx, cy, s) => { x.lineWidth = s * 0.09; x.beginPath(); x.arc(cx, cy, s * 0.4, 0, 7); x.stroke(); x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy - s * 0.26); x.moveTo(cx, cy); x.lineTo(cx + s * 0.18, cy + s * 0.08); x.stroke(); },
};
tool({
  id: 'senal', name: 'Señalética para negocios', cat: 'negocio', emo: '🪧', grad: ['#c9d6ff', '#4a5a8a'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Carteles de Abierto, WiFi, Baño, mesas, horarios o lo que necesites, con ícono.',
  params: [
    P.sel('icono', 'Ícono', 'ninguno', [['ninguno', 'Sin ícono'], ['wifi', 'WiFi'], ['bano', 'Baño'], ['mujer', 'Mujer'], ['hombre', 'Hombre'], ['flecha', 'Flecha'], ['cafe', 'Café'], ['reloj', 'Horario'], ['corazon', 'Corazón'], ['estrella', 'Estrella']]),
    P.text('texto', 'Texto principal', 'ABIERTO'), P.area('texto2', 'Texto secundario', 'Lun a Sáb · 9 a 19 h'),
    P.font('font', 'Tipografía', 'Montserrat'),
    P.num('ancho', 'Ancho (mm)', 160, 40, 300, 1), P.num('alto', 'Alto (mm)', 70, 20, 250, 1), P.num('radio', 'Radio esquinas (mm)', 8, 0, 40, 0.5),
    P.chk('borde', 'Borde decorativo', true),
    P.sel('fijacion', 'Fijación', 'agujeros', [['agujeros', '2 agujeros arriba'], ['esquinas', '4 agujeros en esquinas'], ['ninguna', 'Ninguna (cinta doble faz)']]),
    P.num('gbase', 'Grosor (mm)', 3, 1.2, 8, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 4, 0.1),
    P.hdr('Colores'), P.color('c1', 'Placa', '#1d3557'), P.color('c2', 'Texto e ícono', '#f1faee'),
    ...TSP(), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const W = p.ancho, H = p.alto, pxmm = clamp(Math.sqrt(3e6 / (W * H)), 4, 10), w = Math.ceil(W * pxmm), h = Math.ceil(H * pxmm), u = pxmm;
    const holes = []; const hr = 2.2;
    if (p.fijacion === 'agujeros') holes.push([W * 0.12, 6.5], [W * 0.88, 6.5]); else if (p.fijacion === 'esquinas') holes.push([7, 7], [W - 7, 7], [7, H - 7], [W - 7, H - 7]);
    const top = drawField(w, h, x => {
      const ic = p.icono !== 'ninguno', pad = 7, ihs = Math.min(H * 0.62, W * 0.35), tx0 = ic ? pad + ihs + 5 : pad, tw = W - tx0 - pad;
      if (ic) ICONS[p.icono](x, (pad + ihs / 2) * u, h / 2, ihs * u);
      const has2 = !!p.texto2.trim(), mh = has2 ? H * 0.38 : H * 0.55;
      const s1 = fitText(p.texto || ' ', p.font, tw, mh), s2 = has2 ? Math.min(s1 * 0.5, fitText(p.texto2, 'Poppins', tw, H * 0.3)) : 0;
      const tot = s1 * 0.8 + (has2 ? s2 * 1.4 * p.texto2.split('\n').length : 0), y0 = H / 2 - tot / 2;
      if (p.texto.trim()) drawText(x, p.texto, p.font, s1 * u, (tx0 + tw / 2) * u, (y0 + s1 * 0.4) * u);
      if (has2) drawText(x, p.texto2, 'Poppins', s2 * u, (tx0 + tw / 2) * u, (y0 + s1 * 0.8 + s2 * 0.9 * p.texto2.split('\n').length) * u);
      if (p.borde) { x.lineWidth = 1.2 * u; x.beginPath(); x.roundRect(3.2 * u, 3.2 * u, w - 6.4 * u, h - 6.4 * u, Math.max(1, p.radio - 3) * u); x.stroke(); }
    });
    const hole = drawField(w, h, x => { for (const [hx, hy] of holes) { x.beginPath(); x.arc(hx * u, hy * u, hr * u, 0, 7); x.fill(); } });
    const base = R.sub(drawField(w, h, x => { x.beginPath(); x.roundRect(0.5, 0.5, w - 1, h - 1, p.radio * u); x.fill(); }), hole);
    const topF = R.sub(R.inter(top, base), R.dilate(R.bin(hole), w, h, 1.4 * u));
    return { parts: [part('Placa', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto e ícono', R.geo(topF, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 3 }), p.c2)] };
  }
});

/* ---------- HORIZONTE DE CIUDAD ---------- */
const osmCache = {};
tool({
  id: 'horizonte', name: 'Horizonte de ciudad', cat: 'deco', emo: '🏙️', grad: ['#d3cce3', '#5b6b8a'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Los edificios reales de cualquier barrio o ciudad (OpenStreetMap) sobre una base con marco.',
  params: [
    P.text('lugar', 'Lugar', 'Puerta del Sol, Madrid'),
    P.num('radio', 'Radio del área (m)', 350, 100, 1200, 10),
    P.seg('forma', 'Forma', 'circulo', [['circulo', 'Círculo'], ['cuadrado', 'Cuadrado']]),
    P.num('diam', 'Tamaño del modelo (mm)', 140, 60, 250, 1),
    P.num('exag', 'Exageración de altura', 1.5, 0.5, 5, 0.1), P.num('hdef', 'Altura por defecto (m)', 10, 3, 40, 1),
    P.num('gbase', 'Base (mm)', 3, 1, 10, 0.5), P.chk('marco', 'Marco', true),
    P.hdr('Colores'), P.color('c1', 'Base', '#2b2d42'), P.color('c2', 'Edificios', '#edf2f4'),
  ],
  async build(p) {
    const { lat, lon, label } = await geocode(p.lugar);
    const key = `${lat.toFixed(5)},${lon.toFixed(5)},${p.radio}`;
    if (!osmCache[key]) {
      const q = `[out:json][timeout:40];way["building"](around:${Math.round(p.radio * 1.45)},${lat},${lon});out geom;`;
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 60000);
      const ask = u => fetch(u, { method: 'POST', signal: ac.signal, body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
      const data = await Promise.any(['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'].map(ask)).catch(() => null);
      clearTimeout(tm); ac.abort();
      if (!data) throw new Error('Los servidores de mapas están ocupados. Prueba de nuevo en un minuto o con un radio menor.'); osmCache[key] = data.elements || [];
    }
    const els = osmCache[key], s = (p.diam / 2) / p.radio, kx = Math.cos(lat * Math.PI / 180) * 111320, ky = 110540, circ = p.forma === 'circulo', Rm = p.diam / 2;
    const clampP = (x, y) => { if (circ) { const d = Math.hypot(x, y); return d > Rm ? [x * Rm / d, y * Rm / d] : [x, y]; } return [clamp(x, -Rm, Rm), clamp(y, -Rm, Rm)]; };
    const geos = []; let n = 0;
    for (const e of els) {
      if (!e.geometry || e.geometry.length < 4) continue;
      const pts = e.geometry.map(g => [(g.lon - lon) * kx * s, (g.lat - lat) * ky * s]); pts.pop();
      const c = pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]);
      if (circ ? Math.hypot(c[0], c[1]) > Rm - 1 : Math.max(Math.abs(c[0]), Math.abs(c[1])) > Rm - 1) continue;
      const t = e.tags || {}; let hm = parseFloat(t.height) || (parseFloat(t['building:levels']) * 3.2) || p.hdef; if (!(hm > 0)) hm = p.hdef;
      const sh = polyShape(pts.map(q => clampP(q[0], q[1]))); const g = extrude([sh], p.gbase - 0.01, Math.max(0.6, hm * s * p.exag)); if (g) { geos.push(g); n++; }
    }
    if (!n) throw new Error('No hay edificios mapeados en esa zona. Prueba con otro lugar o un radio mayor.');
    const bs = circ ? circleShape(0, 0, Rm + (p.marco ? 4 : 1.5)) : rrShape(0, 0, 2 * Rm + (p.marco ? 8 : 3), 2 * Rm + (p.marco ? 8 : 3), 3);
    const baseG = [extrude([bs], 0, p.gbase, 96)];
    if (p.marco) { const f = circ ? circleShape(0, 0, Rm + 4) : rrShape(0, 0, 2 * Rm + 8, 2 * Rm + 8, 3); f.holes.push(circ ? circleShape(0, 0, Rm + 1, true) : rrHole(0, 0, 2 * Rm + 2, 2 * Rm + 2, 1)); baseG.push(extrude([f], p.gbase - 0.01, 2.5, 96)); }
    return { parts: [part('Base', merge(baseG), p.c1), part('Edificios', merge(geos), p.c2)], html: `<b>${label}</b><br>${n} edificios · escala 1:${Math.round(1000 / s).toLocaleString('es')}<br><span style="color:#888">Datos © colaboradores de OpenStreetMap</span>` };
  }
});

/* ---------- ROMPECABEZAS DE TERRENO ---------- */
function jigsawEdge(x, A, B, sgn) {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
  const P2 = (u, v) => [A[0] + dx * u + nx * v * L * sgn, A[1] + dy * u + ny * v * L * sgn];
  if (!sgn) { x.lineTo(B[0], B[1]); return; }
  const seq = [[0.35, 0], [[0.4, 0], [0.42, 0.08], [0.38, 0.14]], [[0.32, 0.24], [0.42, 0.3], [0.5, 0.3]], [[0.58, 0.3], [0.68, 0.24], [0.62, 0.14]], [[0.58, 0.08], [0.6, 0], [0.65, 0]], [1, 0]];
  for (const s of seq) { if (typeof s[0] === 'number') { const q = P2(s[0], s[1]); x.lineTo(q[0], q[1]); } else { const [a, b, c] = s.map(t => P2(t[0], t[1])); x.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]); } }
}
function maskedHeightSolid(mask, nu, nv, res, Z, Zb = null, colFn = null) {
  const cw = nu - 1, map = new Int32Array(nu * nv).fill(-1), pos = [], idx = [], col = [];
  const V = (i, j) => { const k = j * nu + i; if (map[k] < 0) { map[k] = pos.length / 6; pos.push(i * res, j * res, Z(k), i * res, j * res, Zb ? Zb(k) : 0); if (colFn) { const c = colFn(k); col.push(...c, ...c); } } return map[k]; };
  const T = (i, j) => V(i, j) * 2, B = (i, j) => V(i, j) * 2 + 1, in_ = (i, j) => i >= 0 && j >= 0 && i < cw && j < nv - 1 && mask[j * cw + i];
  const q = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < cw; i++) {
    if (!mask[j * cw + i]) continue;
    q(T(i, j), T(i + 1, j), T(i + 1, j + 1), T(i, j + 1)); q(B(i, j), B(i, j + 1), B(i + 1, j + 1), B(i + 1, j));
    if (!in_(i, j - 1)) q(T(i, j), B(i, j), B(i + 1, j), T(i + 1, j));
    if (!in_(i, j + 1)) q(T(i, j + 1), T(i + 1, j + 1), B(i + 1, j + 1), B(i, j + 1));
    if (!in_(i - 1, j)) q(T(i, j), T(i, j + 1), B(i, j + 1), B(i, j));
    if (!in_(i + 1, j)) q(T(i + 1, j), B(i + 1, j), B(i + 1, j + 1), T(i + 1, j + 1));
  }
  if (!idx.length) return null;
  const pa = new Float32Array(pos);
  const g = makeGeo(pa, new Uint32Array(idx)); if (colFn) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); fixOrientation(g); g.computeVertexNormals(); return g;
}
tool({
  id: 'terrapuzzle', name: 'Rompecabezas de terreno', cat: 'juegos', emo: '🧩', grad: ['#c1dfc4', '#3f6b4f'], tags: ['Nuevo', 'Multicolor'],
  desc: 'El relieve real de un lugar cortado en piezas de rompecabezas encastrables.',
  params: [
    P.text('lugar', 'Buscar lugar', 'Monte Fitz Roy, Argentina'),
    P.num('lat', 'Latitud', -49.27, -85, 85, 0.0001, { if: p => !p.lugar.trim() }), P.num('lon', 'Longitud', -73.04, -180, 180, 0.0001, { if: p => !p.lugar.trim() }),
    P.num('km', 'Tamaño del área (km)', 12, 1, 120, 0.5), P.num('ancho', 'Ancho del modelo (mm)', 150, 60, 250, 1),
    P.num('exag', 'Exageración vertical', 1.4, 0.5, 6, 0.1), P.num('gbase', 'Base (mm)', 4, 2, 15, 0.5),
    P.num('cols', 'Piezas por lado (columnas)', 4, 2, 8, 1), P.num('filas', 'Filas', 4, 2, 8, 1),
    P.num('seed', 'Variación de cortes', 3, 1, 999, 1), P.chk('separar', 'Mostrar piezas separadas', true),
    P.hdr('Colores'), P.color('c1', 'Piezas A', '#8fb996'), P.color('c2', 'Piezas B', '#c9b38a'),
  ],
  async build(p) {
    const { E, nu, nv, res, mn, label, lat, lon } = await terrainData(p);
    const mmPerM = p.ancho / (p.km * 1000), Z = k => p.gbase + (E[k] - mn) * mmPerM * p.exag;
    const cw = nu - 1, ch = nv - 1, C = p.cols, F = p.filas, pw = cw / C, ph = ch / F, r = rng(p.seed);
    const vS = [], hS = []; for (let f = 0; f < F; f++) for (let c = 0; c < C - 1; c++) vS.push(r() < 0.5 ? 1 : -1); for (let f = 0; f < F - 1; f++) for (let c = 0; c < C; c++) hS.push(r() < 0.5 ? 1 : -1);
    const A = [], Bp = [];
    for (let f = 0; f < F; f++) for (let c = 0; c < C; c++) {
      const x0 = c * pw, y0 = f * ph, x1 = x0 + pw, y1 = y0 + ph;
      const sT = f > 0 ? -hS[(f - 1) * C + c] : 0, sB = f < F - 1 ? hS[f * C + c] : 0, sL = c > 0 ? -vS[f * (C - 1) + c - 1] : 0, sR = c < C - 1 ? vS[f * (C - 1) + c] : 0;
      const [cv, x] = R.canvas(cw, ch); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(x0, y0);
      jigsawEdge(x, [x0, y0], [x1, y0], sT); jigsawEdge(x, [x1, y0], [x1, y1], sR); jigsawEdge(x, [x1, y1], [x0, y1], sB); jigsawEdge(x, [x0, y1], [x0, y0], sL);
      x.closePath(); x.fill(); x.strokeStyle = '#000'; x.lineWidth = Math.max(1, 0.35 / res); x.stroke();
      const fd = R.field(x), mask = new Uint8Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) mask[j * cw + i] = fd[(ch - 1 - j) * cw + i] > 0.5 ? 1 : 0;
      const g = maskedHeightSolid(mask, nu, nv, res, Z); if (!g) continue;
      if (p.separar) g.translate(c * 5, -f * 5, 0);
      ((c + f) % 2 ? Bp : A).push(g);
    }
    return { parts: [part('Piezas A', merge(A), p.c1, { smooth: true }), part('Piezas B', merge(Bp), p.c2, { smooth: true })], html: `<b>${label || `${lat.toFixed(3)}, ${lon.toFixed(3)}`}</b><br>${C * F} piezas · holgura ≈ 0.3 mm`, note: 'Cada pieza es un objeto separado: el laminador las reconoce al "dividir en objetos".' };
  }
});

/* ---------- ABANICO DE LITOFANÍA ---------- */
tool({
  id: 'abanico', name: 'Abanico de litofanía', cat: 'luz', emo: '🪭', grad: ['#f7e7c4', '#b5835a'], tags: ['Nuevo'],
  desc: 'Tu foto repartida en hojas que se abren como un abanico. Se une con un tornillo M3.',
  params: [
    P.img('img', 'Foto', 'scene'),
    P.num('hojas', 'Cantidad de hojas', 9, 4, 16, 1), P.num('angulo', 'Apertura (°)', 150, 90, 180, 5),
    P.num('radio', 'Radio (mm)', 140, 70, 200, 1), P.num('r0', 'Inicio de la imagen (mm)', 45, 20, 100, 1),
    P.num('tmin', 'Grosor mínimo (mm)', 0.8, 0.4, 2, 0.1), P.num('tmax', 'Grosor máximo (mm)', 2.6, 1.4, 5, 0.1),
    P.num('contraste', 'Contraste', 1.1, 0.4, 2.5, 0.05),
    P.seg('vista', 'Vista', 'abierto', [['abierto', 'Abierto'], ['imprimir', 'Para imprimir']]),
    P.chk('luz', 'Vista con luz', true),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una foto');
    const A = p.angulo * Math.PI / 180, R1 = p.radio, R0 = p.r0, N = p.hojas, res = 0.4;
    const bx = R1 * Math.sin(A / 2), by0 = R0 * Math.cos(A / 2) > 0 ? R0 * Math.min(1, Math.cos(A / 2)) : 0, bw = 2 * bx, bh = R1 - by0;
    const gw = Math.round(bw / res), gh = Math.round(bh / res), g = adjustGray(imageGray(p.img, gw, gh), { contrast: p.contraste });
    const sample = (x, y) => { const i = clamp(Math.round((x + bx) / res), 0, gw - 1), j = clamp(Math.round((R1 - y) / res), 0, gh - 1); return g[j * gw + i]; };
    const parts = [], wedge = A / N, nv = Math.round((R1 - R0) / res) + 1;
    for (let k = 0; k < N; k++) {
      const a0 = Math.PI / 2 + A / 2 - (k + 1) * wedge, a1 = a0 + wedge, nu = Math.max(4, Math.round(wedge * R1 / res) + 1);
      const T = new Float32Array(nu * nv);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = a0 + wedge * i / (nu - 1), r = R0 + j * res; const edge = i < 2 || i > nu - 3 || j > nv - 6; T[j * nu + i] = edge ? p.tmax : p.tmin + (1 - sample(r * Math.cos(a), r * Math.sin(a))) * (p.tmax - p.tmin); }
      const pt = (i, j, z) => { const a = a0 + wedge * i / (nu - 1), r = R0 + j * res; return [r * Math.cos(a), r * Math.sin(a), z]; };
      const sheet = sheetGeo(nu, nv, (i, j) => pt(i, j, T[j * nu + i]), (i, j) => pt(i, j, 0), false, p.luz ? (i, j) => lightCol(T[j * nu + i], p.tmin, p.tmax) : null);
      const am = (a0 + a1) / 2, armW = Math.min(9, 2 * R0 * Math.sin(wedge / 2) + 4);
      const ring = circleShape(0, 0, 7); ring.holes.push(circleShape(0, 0, 1.65, true));
      const arm = polyShape([[5.5, -armW / 2], [R0 + 3, -armW / 2], [R0 + 3, armW / 2], [5.5, armW / 2]]);
      const hub = extrude([ring, arm], 0, p.tmax, 32); hub.rotateZ(am);
      if (p.luz) { const cnt = hub.attributes.position.count, col = new Float32Array(cnt * 3); for (let q = 0; q < cnt; q++) col.set(lightCol(p.tmax, p.tmin, p.tmax), q * 3); hub.setAttribute('color', new THREE.BufferAttribute(col, 3)); hub.deleteAttribute('normal'); hub.computeVertexNormals(); }
      const geos = [sheet, hub];
      for (const gg of geos) { if (p.vista === 'imprimir') { gg.rotateZ(Math.PI / 2 - am); gg.translate(k * (2 * R1 * Math.sin(wedge / 2) + 14), 0, 0); } else gg.translate(0, 0, k * (p.tmax + 0.3)); }
      parts.push(part(`Hoja ${k + 1}`, p.luz ? mergeColored(geos) : merge(geos), '#f2ede4', { smooth: true, unlit: p.luz }));
    }
    return { parts, note: 'Imprime cada hoja plana, en blanco y al 100 %. Únelas por el agujero con un tornillo M3 y tuerca.' };
  }
});
function mergeColored(geos) {
  const list = geos.map(g => { const h = g.index ? g.toNonIndexed() : g; const o = new THREE.BufferGeometry(); o.setAttribute('position', h.attributes.position); o.setAttribute('color', h.attributes.color); return o; });
  const m = mergeGeometries(list, false); m.computeVertexNormals(); return m;
}

/* ---------- LIGHTBOX ---------- */
tool({
  id: 'lightbox', name: 'Hacer mi lightbox', cat: 'luz', emo: '💡', grad: ['#fceabb', '#3b2667'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Caja de luz con capas recortadas de tu imagen y espacio para tira LED.',
  params: [
    P.img('img', 'Imagen', 'scene'),
    P.num('ancho', 'Ancho de la imagen (mm)', 120, 50, 220, 1), P.num('capas', 'Capas', 5, 2, 8, 1),
    P.num('gcapa', 'Grosor de capa (mm)', 1.2, 0.6, 3, 0.1), P.num('sep', 'Separación (mm)', 3, 1, 10, 0.5),
    P.num('marco', 'Marco de capa (mm)', 6, 3, 20, 0.5), P.num('suave', 'Suavizado', 2, 0, 5, 1), P.chk('invertir', 'Invertir', false),
    P.num('led', 'Espacio para LED (mm)', 15, 6, 40, 1), P.num('pared', 'Pared de la caja (mm)', 2, 1.2, 4, 0.2),
    P.hdr('Colores'), P.color('cA', 'Capa trasera', '#fff4d6'), P.color('cB', 'Capa frontal', '#1d2b53'), P.color('c3', 'Caja', '#222222'),
  ],
  async build(p) {
    const sb = TOOLS.find(t => t.id === 'shadowbox');
    const out = await sb.build({ ...p, separadores: true, vista: 'apilada' });
    const parts = out.parts.filter(Boolean), box = new THREE.Box3(); for (const q of parts) { q.geo.computeBoundingBox(); box.union(q.geo.boundingBox); }
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), tol = 0.5, w = p.pared;
    const iw = sz.x + 2 * tol, ih = sz.y + 2 * tol, ow = iw + 2 * w, oh = ih + 2 * w, z0 = box.min.z - p.led - 2, z1 = box.max.z + 0.2;
    const back = rrShape(c.x, c.y, ow, oh, 2); back.holes.push(circleShape(c.x, c.y - ih / 2 + 8, 3.5, true));
    const walls = rrShape(c.x, c.y, ow, oh, 2); walls.holes.push(rrHole(c.x, c.y, iw, ih, 0.5));
    const lip = rrShape(c.x, c.y, ow, oh, 2); lip.holes.push(rrHole(c.x, c.y, iw - 2 * p.marco + 2, ih - 2 * p.marco + 2, 0.5));
    parts.push(part('Caja (fondo y paredes)', merge([extrude([back], z0, 2, 8), extrude([walls], z0, z1 - z0, 8)]), p.c3));
    parts.push(part('Tapa frontal', extrude([lip], z1, 1.6, 8), p.c3));
    return { parts, note: 'Pega la tira LED dentro del fondo, pasa el cable por el agujero, apila las capas con separadores y cierra con la tapa frontal.' };
  }
});

/* ---------- LLAVEROS EN LOTE ---------- */
tool({
  id: 'lote', name: 'Llaveros en lote', cat: 'negocio', emo: '🗝️', grad: ['#a1ffce', '#2a9d8f'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Pega una lista de nombres y obtén todos los llaveros acomodados en la cama, más un ZIP por nombre.',
  params: [
    P.area('nombres', 'Nombres (uno por línea)', 'Sofía\nMateo\nValentina\nLucas\nEmma\nBenjamín'),
    P.font('font', 'Tipografía', 'Fredoka'), P.num('tam', 'Tamaño de letra (mm)', 12, 4, 40, 0.5),
    P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS), P.seg('adPos', 'Posición del adorno', 'derecha', ORN_POS, { if: p => p.adorno !== 'ninguno' }),
    P.num('adTam', 'Tamaño del adorno (× letra)', 1.1, 0.5, 2.5, 0.05, { if: p => p.adorno !== 'ninguno' }),
    P.num('borde', 'Borde (mm)', 2.2, 0.8, 8, 0.1), P.num('gbase', 'Grosor base (mm)', 3, 1, 8, 0.2), P.num('rel', 'Relieve (mm)', 1.2, 0.2, 5, 0.1),
    P.seg('argolla', 'Argolla', 'izquierda', [['izquierda', 'Izquierda'], ['arriba', 'Arriba'], ['ninguna', 'Sin argolla']]),
    P.num('agujero', 'Diámetro agujero (mm)', 4.5, 2, 12, 0.1, { if: p => p.argolla !== 'ninguna' }),
    P.num('sepL', 'Separación entre llaveros (mm)', 4, 2, 20, 0.5),
    P.hdr('Colores'), P.color('c1', 'Relieve', '#2b2d42'), P.color('c2', 'Base', '#ffd166'),
    ...TSP(), ...RELIEFP(false),
  ],
  async build(p) {
    const names = p.nombres.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 80); if (!names.length) throw new Error('Escribe al menos un nombre');
    const kc = TOOLS.find(t => t.id === 'llavero'), items = [];
    for (const n of names) { const o = await kc.build({ ...p, fuente: 'texto', texto: n }); const ps = o.parts.filter(Boolean); const b = new THREE.Box3(); ps.forEach(q => { q.geo.computeBoundingBox(); b.union(q.geo.boundingBox); }); items.push({ n, ps, b }); }
    const P0 = printer().bed[0] - 10; let x = 0, y = 0, rowH = 0; const bases = [], tops = [], zip = {};
    items.forEach((it, i) => {
      const s = it.b.getSize(new THREE.Vector3()); if (x > 0 && x + s.x > P0) { x = 0; y -= rowH + p.sepL; rowH = 0; }
      for (const q of it.ps) { q.geo.translate(x - it.b.min.x, y - it.b.max.y, 0); (q.name === 'Base' ? bases : tops).push(q.geo); zip[`${String(i + 1).padStart(2, '0')}_${slug(it.n)}_${slug(q.name)}.stl`] = q.geo; }
      x += s.x + p.sepL; rowH = Math.max(rowH, s.y);
    });
    return { parts: [part(`Bases (${names.length})`, merge(bases), p.c2), part(`Relieves (${names.length})`, merge(tops), p.c1)], zip, note: `${names.length} llaveros. El ZIP trae base y relieve de cada nombre por separado.` };
  }
});

/* ---------- CAMISETA PERSONALIZADA ---------- */
function shirtPath(x, X, Y, W, H, v = false) {
  const P2 = (a, b) => [X + a / 100 * W, Y + b / 100 * H];
  x.beginPath(); x.moveTo(...P2(36, 3)); if (v) x.lineTo(...P2(50, 20)); else x.quadraticCurveTo(...P2(50, 15), ...P2(64, 3)); if (v) x.lineTo(...P2(64, 3)); [[86, 10], [100, 32], [83, 40], [81, 98], [19, 98], [17, 40], [0, 32], [14, 10]].forEach(q => x.lineTo(...P2(...q))); x.closePath();
}
tool({
  id: 'camiseta', name: 'Camiseta personalizada', cat: 'juegos', emo: '👕', grad: ['#74ebd5', '#3b6ea5'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Camiseta deportiva en miniatura con nombre y número, sola o sobre placa. Ideal para fans y regalos.',
  params: [
    P.text('nombre', 'Nombre', 'MESSI'), P.text('numero', 'Número', '10'), P.font('font', 'Tipografía', 'Bebas Neue'),
    P.num('ancho', 'Ancho (mm)', 90, 40, 200, 1),
    P.seg('cuello', 'Cuello', 'redondo', [['redondo', 'Redondo'], ['v', 'En V']]),
    P.sel('diseno', 'Diseño de la camiseta', 'liso', [['liso', 'Liso'], ['vertical', 'Rayas verticales'], ['horizontal', 'Rayas horizontales'], ['banda', 'Banda diagonal'], ['mitades', 'Mitad y mitad'], ['pecho', 'Franja en el pecho']]),
    P.num('rayAnch', 'Ancho de las rayas (mm)', 9, 3, 40, 0.5, { if: p => p.diseno !== 'liso' && p.diseno !== 'mitades' }), P.color('c5', 'Color del diseño', '#ffffff', { if: p => p.diseno !== 'liso' }),
    P.chk('ribete', 'Cuello y mangas de otro color', true), P.chk('placa', 'Montar sobre placa', false),
    P.text('pie', 'Texto en la placa', 'CAMPEÓN 2026', { if: p => p.placa }),
    P.num('gbase', 'Grosor (mm)', 3, 1.2, 8, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 3, 0.1),
    P.hdr('Colores'), P.color('c1', 'Camiseta', '#75aadb'), P.color('c2', 'Nombre y número', '#ffffff'), P.color('c3', 'Ribete', '#1d3557', { if: p => p.ribete }), P.color('c4', 'Placa', '#222222', { if: p => p.placa }),
    ...RELIEFP(false),
  ],
  async build(p) {
    await ensureFont(p.font);
    const W = p.ancho, H = W, ex = p.placa ? 14 : 4, foot = p.placa && p.pie.trim() ? 16 : 0, Wm = W + 2 * ex, Hm = H + 2 * ex + foot;
    const pxmm = clamp(Math.sqrt(3e6 / (Wm * Hm)), 4, 10), w = Math.ceil(Wm * pxmm), h = Math.ceil(Hm * pxmm), X = ex * pxmm, Y = ex * pxmm, Wp = W * pxmm, Hp = H * pxmm;
    const shirt = drawField(w, h, x => { shirtPath(x, X, Y, Wp, Hp, p.cuello === 'v'); x.fill(); });
    const txt = drawField(w, h, x => {
      if (p.nombre.trim()) drawText(x, p.nombre, p.font, fitText(p.nombre, p.font, W * 0.56, H * 0.14) * pxmm, X + Wp / 2, Y + Hp * 0.3);
      if (p.numero.trim()) drawText(x, p.numero, p.font, fitText(p.numero, p.font, W * 0.5, H * 0.42) * pxmm, X + Wp / 2, Y + Hp * 0.64);
    });
    const parts = [], z0 = p.placa ? 2.4 : 0;
    if (p.placa) {
      const plate = drawField(w, h, x => { x.beginPath(); x.roundRect(0.5, 0.5, w - 1, h - 1, 5 * pxmm); x.fill(); });
      parts.push(part('Placa', R.geo(plate, w, h, pxmm, 0, 2.4), p.c4));
      if (foot) { await ensureFont('Poppins'); const ft = drawField(w, h, x => drawText(x, p.pie, p.font, fitText(p.pie, p.font, W * 0.9, 10) * pxmm, w / 2, h - (foot / 2 + 2) * pxmm)); parts.push(part('Texto de placa', R.geo(ft, w, h, pxmm, 2.39, p.rel + 0.01), p.c2)); }
    }
    let trim = null;
    if (p.ribete) {
      trim = R.inter(drawField(w, h, x => { x.lineWidth = W * 0.05 * pxmm; x.lineCap = 'round'; x.beginPath(); const P2 = (a, b) => [X + a / 100 * Wp, Y + b / 100 * Hp]; x.moveTo(...P2(36, 3)); if (p.cuello === 'v') { x.lineTo(...P2(50, 20)); x.lineTo(...P2(64, 3)); } else x.quadraticCurveTo(...P2(50, 15), ...P2(64, 3)); x.stroke(); x.beginPath(); x.moveTo(...P2(100, 32)); x.lineTo(...P2(83, 40)); x.moveTo(...P2(0, 32)); x.lineTo(...P2(17, 40)); x.stroke(); }), shirt);
      parts.push(part('Ribete', R.geo(trim, w, h, pxmm, z0 + p.gbase - 0.01, p.rel * 0.6 + 0.01), p.c3));
    }
    if (p.diseno && p.diseno !== 'liso') {
      const rw = (p.rayAnch || 9) * pxmm, sf = drawField(w, h, x => {
        if (p.diseno === 'vertical') for (let k = X + rw * 0.5; k < X + Wp; k += rw * 2) x.fillRect(k, 0, rw, h);
        else if (p.diseno === 'horizontal') for (let k = Y + Hp * 0.22; k < Y + Hp; k += rw * 2) x.fillRect(0, k, w, rw);
        else if (p.diseno === 'banda') { x.save(); x.translate(X + Wp / 2, Y + Hp / 2); x.rotate(-0.7); x.fillRect(-w, -rw, 2 * w, rw * 2); x.restore(); }
        else if (p.diseno === 'mitades') x.fillRect(X + Wp / 2, 0, w, h);
        else x.fillRect(0, Y + Hp * 0.42, w, rw * 1.4);
      });
      const halo = R.dilate(R.bin(txt), w, h, 1.3 * pxmm);
      parts.push(part('Diseño', R.geo(R.sub(R.sub(R.inter(sf, shirt), trim || new Float32Array(w * h)), halo), w, h, pxmm, z0 + p.gbase - 0.01, 0.41), p.c5));
    }
    parts.unshift(part('Camiseta', R.geo(shirt, w, h, pxmm, z0 - 0.01, p.gbase + 0.01), p.c1));
    parts.push(part('Nombre y número', R.geo(R.inter(txt, shirt), w, h, pxmm, z0 + p.gbase - 0.01, p.rel + 0.01), p.c2));
    return { parts };
  }
});
