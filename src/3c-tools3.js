
/* ============================== HERRAMIENTAS (3) ============================== */
/* Apila capas finas cuya forma cambia con la altura (chaflanes como Gridfinity) */
function stackLayers(z0, z1, step, shapeAt, seg = 8) { const g = []; for (let z = z0; z < z1 - 1e-6; z += step) { const t = Math.min(step, z1 - z); g.push(extrude(shapeAt(z + t / 2), z, t, seg)); } return g; }
function qrMatrix(text) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'M'); q.addData(text); q.make(); return q; }
function drawQR(x, q, x0, y0, size) { const n = q.getModuleCount(), m = size / n; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(x0 + c * m, y0 + r * m, m + 0.5, m + 0.5); }
/* Texto curvado sobre un arco (arriba: se lee en sentido horario; abajo: derecho) */
function drawArcText(x, text, fam, px, cx, cy, R, top = true) {
  x.font = fontCss(fam, px); x.textAlign = 'center'; x.textBaseline = 'middle';
  const chars = Array.from(text), ws = chars.map(c => x.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) * 1.05;
  let a = (top ? -Math.PI / 2 : Math.PI / 2) + (top ? -1 : 1) * tot / R / 2;
  chars.forEach((c, i) => { const da = ws[i] * 1.05 / R; a += (top ? 1 : -1) * da / 2; x.save(); x.translate(cx + R * Math.cos(a), cy + R * Math.sin(a)); x.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2)); x.fillText(c, 0, 0); x.restore(); a += (top ? 1 : -1) * da / 2; });
}

/* ---------- TARJETA / LLAVERO NFC ---------- */
const NFC_ICON = (x, cx, cy, s) => { x.lineCap = 'round'; x.lineWidth = s * 0.1; for (const r of [0.18, 0.34, 0.5]) { x.beginPath(); x.arc(cx - s * 0.25, cy, s * r, -Math.PI / 4, Math.PI / 4); x.stroke(); } x.beginPath(); x.arc(cx - s * 0.25, cy, s * 0.07, 0, 7); x.fill(); };
tool({
  id: 'nfc', name: 'Tarjeta y llavero NFC', cat: 'negocio', emo: '📶', grad: ['#c2e9fb', '#3a6ea5'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Tarjeta de presentación o llavero con un chip NFC escondido: al acercar el celular abre tu WhatsApp o Instagram.',
  params: [
    P.seg('forma', 'Formato', 'tarjeta', [['tarjeta', 'Tarjeta'], ['llavero', 'Llavero'], ['redondo', 'Redondo']]),
    P.text('titulo', 'Nombre', 'El taller de Almix'), P.text('sub', 'Subtítulo', '@eltallerdealmix'), P.font('font', 'Tipografía', 'Montserrat'),
    P.chk('icono', 'Ícono "acerca tu celular"', true),
    P.chk('qrAtras', 'QR en la parte de atrás <em>para celulares sin NFC: abre el mismo enlace que el chip</em>', false), P.text('url', 'Enlace del QR (el mismo que grabás en el chip)', 'https://wa.me/5491100000000', { if: p => p.qrAtras }),
    P.sel('tag', 'Chip NFC (sticker)', '25', [['25', 'Redondo 25 mm (NTAG213/215)'], ['30', 'Redondo 30 mm'], ['20', 'Redondo 20 mm']]),
    P.num('prof', 'Hueco para el chip (mm)', 0.8, 0.4, 2, 0.1),
    P.num('fondo', 'Grosor bajo el chip (mm)', 0.8, 0.4, 2, 0.1), P.num('grosor', 'Grosor total (mm)', 2.8, 1.8, 6, 0.1), P.num('rel', 'Relieve del texto (mm)', 0.6, 0.2, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Tarjeta', '#1d3557'), P.color('c2', 'Texto (y fondo del QR de atrás)', '#ffffff'),
    ...RELIEFP(false),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const F = { tarjeta: [85.6, 54], llavero: [62, 34], redondo: [42, 42] }[p.forma], [W, H] = F, td = +p.tag, ringR = 3;
    const outline = () => { const s = p.forma === 'redondo' ? circleShape(0, 0, W / 2) : rrShape(0, 0, W, H, p.forma === 'tarjeta' ? 3.2 : 6); if (p.forma !== 'tarjeta') s.holes.push(circleShape(p.forma === 'redondo' ? 0 : -W / 2 + 6, p.forma === 'redondo' ? H / 2 - 5 : 0, ringR - 0.8, true)); return s; };
    const tcx = p.forma === 'llavero' ? 4 : 0, tcy = p.forma === 'redondo' ? -3 : 0;
    const mid = outline(); mid.holes.push(circleShape(tcx, tcy, td / 2 + 0.3, true));
    const z1 = p.fondo, z2 = z1 + p.prof;
    // QR atrás: fondo claro (color del texto) incrustado en las primeras capas; los cuadraditos quedan del color de la tarjeta. En espejo, para que se lea desde atrás.
    let qbgB = null, inl = Math.min(0.6, z1 - 0.2); const bp = 10, bw = Math.ceil(W * bp), bh = Math.ceil(H * bp);
    if (p.qrAtras && String(p.url || '').trim()) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(String(p.url).trim()); q.make();
      const [qcx, qcy, S] = { tarjeta: [0, 0, H - 8], llavero: [4, 0, H - 6], redondo: [0, -1, 26] }[p.forma], n = q.getModuleCount(), m = S / (n + 4);
      const X = v => (v + W / 2) * bp, Y = v => bh - (v + H / 2) * bp, mir = x => { x.translate(bw, 0); x.scale(-1, 1); };
      const sq = drawField(bw, bh, x => { mir(x); x.beginPath(); x.roundRect(X(qcx - S / 2), Y(qcy + S / 2), S * bp, S * bp, m * bp); x.fill(); });
      const mods = drawField(bw, bh, x => { mir(x); drawQR(x, q, X(qcx - S / 2 + 2 * m), Y(qcy + S / 2 - 2 * m), (S - 4 * m) * bp); });
      qbgB = R.sub(sq, mods); var qMod = m;
    }
    const cutG = qbgB ? (() => { const g = R.geo(qbgB, bw, bh, bp, 0, inl, { minArea: 1, eps: 0.2 }); if (g) g.translate(-W / 2, -H / 2, 0); return g; })() : null;
    const outF = qbgB ? drawField(bw, bh, x => { x.beginPath(); if (p.forma === 'redondo') x.arc(bw / 2, bh / 2, W / 2 * bp, 0, 7); else x.roundRect(0, 0, bw, bh, (p.forma === 'tarjeta' ? 3.2 : 6) * bp); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); if (p.forma === 'llavero') x.arc(6 * bp, bh / 2, (ringR - 0.8) * bp, 0, 7); else if (p.forma === 'redondo') x.arc(bw / 2, 5 * bp, (ringR - 0.8) * bp, 0, 7); x.fill(); }) : null;
    const piso = qbgB ? (() => { const g = R.geo(R.sub(outF, qbgB), bw, bh, bp, 0, inl + 0.01); if (g) g.translate(-W / 2, -H / 2, 0); return merge([g, extrude([outline()], inl, z1 - inl, 48)]); })() : extrude([outline()], 0, z1, 48);
    const body = merge([piso, extrude([mid], z1, p.prof, 48), extrude([outline()], z2, Math.max(0.4, p.grosor - z2), 48)]);
    const pxmm = 10, w = Math.ceil(W * pxmm), h = Math.ceil(H * pxmm);
    const top = drawField(w, h, x => {
      const cx = w / 2 + tcx * pxmm, ic = p.icono ? 1 : 0;
      if (p.forma === 'tarjeta') {
        if (ic) NFC_ICON(x, w - 14 * pxmm, 13 * pxmm, 14 * pxmm);
        if (p.titulo) drawText(x, p.titulo, p.font, Math.min(8, fitText(p.titulo, p.font, W - 14, 9)) * pxmm, w / 2, h * 0.56);
        if (p.sub) drawText(x, p.sub, 'Poppins', Math.min(4.2, fitText(p.sub, 'Poppins', W - 18, 5)) * pxmm, w / 2, h * 0.76);
      } else {
        const aw = (p.forma === 'llavero' ? W - 16 : W * 0.7);
        if (ic) NFC_ICON(x, cx + 4 * pxmm, h / 2 - (p.forma === 'redondo' ? 6 : 7) * pxmm, 9 * pxmm);
        if (p.titulo) drawText(x, p.titulo, p.font, Math.min(6, fitText(p.titulo, p.font, aw, 7)) * pxmm, cx, h / 2 + 3 * pxmm);
        if (p.sub) drawText(x, p.sub, 'Poppins', Math.min(3.4, fitText(p.sub, 'Poppins', aw, 4)) * pxmm, cx, h / 2 + 9 * pxmm);
      }
    });
    const tg = R.geo(top, w, h, pxmm, p.grosor - 0.01, p.rel + 0.01, { minArea: 2, eps: 0.25 }); if (tg) tg.translate(-W / 2, -H / 2, 0);
    return { parts: [part('Cuerpo', body, p.c1), part('Texto', tg, p.c2), cutG ? part('Fondo del QR (atrás)', cutG, p.c2) : null].filter(Boolean), html: `<b>Pausa para insertar el chip</b><br>Agrega una pausa a <b>${z2.toFixed(2)} mm</b> (capa ${Math.round(z2 / 0.2) + 1} con capa de 0.2 mm). Coloca el sticker NFC en el hueco y reanuda.<br>Graba el chip con la app gratuita <i>NFC Tools</i> con tu enlace de WhatsApp o Instagram.`, note: 'El chip queda oculto dentro de la pieza. No uses filamento con carga metálica.' + (cutG ? ` QR atrás con cuadraditos de ${qMod.toFixed(2)} mm${qMod < 0.8 ? ' (chicos: probá la forma Tarjeta o un enlace más corto)' : ''}: va incrustado en las primeras capas y en espejo dentro del archivo, se lee derecho desde atrás. Los cuadraditos salen del color de la tarjeta y el fondo del color del texto: usá tarjeta oscura y texto claro.` : p.qrAtras ? ' Falta el enlace del QR.' : '') };
  }
});

/* ---------- GRIDFINITY ---------- */
const GF = 42, GFH = 7;
function gfSize(z) { return z < 0.8 ? 35.6 + 2 * z : z < 2.6 ? 37.2 : Math.min(41.5, 37.2 + 2 * (z - 2.6)); }
tool({
  id: 'gridfinity', name: 'Organizadores Gridfinity', cat: 'org', emo: '🧱', grad: ['#e0e0e0', '#7a7a8c'], tags: ['Nuevo'],
  desc: 'Cajitas y bases del sistema modular Gridfinity (42 mm). Combínalas para ordenar cajones y escritorios.',
  params: [
    P.seg('tipo', 'Pieza', 'caja', [['caja', 'Caja'], ['base', 'Base']]),
    P.num('nx', 'Ancho (unidades de 42 mm)', 2, 1, 8, 1), P.num('ny', 'Fondo (unidades)', 1, 1, 8, 1),
    P.num('hu', 'Alto (unidades de 7 mm)', 6, 2, 15, 1, { if: p => p.tipo === 'caja' }),
    P.num('divx', 'Divisiones a lo ancho', 2, 1, 8, 1, { if: p => p.tipo === 'caja' }), P.num('divy', 'Divisiones a lo largo', 1, 1, 8, 1, { if: p => p.tipo === 'caja' }),
    P.num('pared', 'Pared (mm)', 1.2, 0.8, 2.4, 0.1, { if: p => p.tipo === 'caja' }),
    P.chk('etiqueta', 'Pestaña para etiqueta', true, { if: p => p.tipo === 'caja' }),
    P.color('c1', 'Color', '#4a90d9'),
  ],
  async build(p) {
    const nx = p.nx, ny = p.ny, geos = [];
    if (p.tipo === 'base') {
      const Wb = GF * nx, Db = GF * ny, H = 4.65;
      const sock = z => z < 0.7 ? 36.3 + 2 * z : z < 2.5 ? 37.7 : Math.min(41.6, 37.7 + 2 * (z - 2.5));
      geos.push(...stackLayers(0, H, 0.25, z => { const s = rrShape(0, 0, Wb, Db, 4), q = sock(z); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s.holes.push(rrHole(-Wb / 2 + GF * (i + 0.5), -Db / 2 + GF * (j + 0.5), q, q, Math.max(0.8, 4 - (42 - q) / 2))); return s; }));
      return { parts: [part('Base Gridfinity', merge(geos), p.c1)], note: `Base de ${nx}×${ny} (${Wb}×${Db} mm). Imprime sin soportes.` };
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const cx = -GF * nx / 2 + GF * (i + 0.5), cy = -GF * ny / 2 + GF * (j + 0.5); geos.push(...stackLayers(0, 4.75, 0.25, z => { const s = gfSize(z); return rrShape(cx, cy, s, s, Math.max(0.8, 3.75 - (41.5 - s) / 2)); })); }
    const W = GF * nx - 0.5, D = GF * ny - 0.5, H = GFH * p.hu, w = p.pared, fl = 4.75;
    geos.push(extrude([rrShape(0, 0, W, D, 3.75)], fl - 0.01, 1.2, 12));
    const ring = rrShape(0, 0, W, D, 3.75); ring.holes.push(rrHole(0, 0, W - 2 * w, D - 2 * w, Math.max(0.5, 3.75 - w)));
    geos.push(extrude([ring], fl, H - fl, 12));
    const m = new Mesher(), iw = W - 2 * w, id = D - 2 * w, t = 0.6;
    for (let k = 1; k < p.divx; k++) { const x = -iw / 2 + k * iw / p.divx; m.box(x - t, -id / 2 - 0.1, fl, x + t, id / 2 + 0.1, H - 1); }
    for (let k = 1; k < p.divy; k++) { const y = -id / 2 + k * id / p.divy; m.box(-iw / 2 - 0.1, y - t, fl, iw / 2 + 0.1, y + t, H - 1); }
    if (p.etiqueta) { const s = polyShape([[id / 2 + 0.1, H], [id / 2 - 12, H], [id / 2 + 0.1, H - 12]]); const g = extrude([s], 0, iw, 2); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); g.translate(-iw / 2, 0, 0); geos.push(g); }
    if (!m.empty) geos.push(m.geo());
    return { parts: [part('Caja Gridfinity', merge(geos), p.c1)], note: `Caja ${nx}×${ny}×${p.hu} (${W}×${D}×${H} mm). Compatible con bases Gridfinity estándar.` };
  }
});

/* ---------- RUTA GPX SOBRE EL TERRENO ---------- */
function parseGPX(text) { const pts = []; const re = /<(trkpt|rtept|wpt)\b([^>]*)>/g; let m; while ((m = re.exec(text))) { if (m[1] === 'wpt') continue; const la = /lat="([-\d.]+)"/.exec(m[2]), lo = /lon="([-\d.]+)"/.exec(m[2]); if (la && lo) pts.push([+la[1], +lo[1]]); } return pts; }
const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2];
const hav = (a, b) => { const R = 6371, dLa = (b[0] - a[0]) * Math.PI / 180, dLo = (b[1] - a[1]) * Math.PI / 180, s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
tool({
  id: 'gpx', name: 'Ruta GPX en 3D', cat: 'deco', emo: '🥾', grad: ['#d4fc79', '#4a7c59'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Sube el recorrido de tu caminata, maratón o viaje en bici (GPX) y sale en relieve sobre las montañas reales.',
  params: [
    { t: 'file', k: 'gpx', label: 'Archivo GPX (Strava, Garmin, Wikiloc…)', accept: '.gpx' },
    P.text('lugar', 'Si no subes un GPX: lugar para la ruta de ejemplo', 'Cerro Catedral, Bariloche'),
    P.num('ancho', 'Ancho del modelo (mm)', 140, 60, 250, 1), P.num('exag', 'Exageración vertical', 1.5, 0.5, 6, 0.1), P.num('gbase', 'Base (mm)', 3, 1, 10, 0.5),
    P.num('margen', 'Margen alrededor de la ruta (%)', 25, 5, 100, 5),
    P.num('anchoR', 'Ancho de la línea (mm)', 1.6, 0.8, 5, 0.1), P.num('altoR', 'Alto de la línea (mm)', 1.2, 0.4, 4, 0.1),
    P.hdr('Colores'), P.color('c1', 'Terreno', '#c9b79c'), P.color('c2', 'Ruta', '#e63946'),
  ].filter(f => f && f.t),
  async build(p) {
    let pts = p.gpx ? parseGPX(p.gpx.text) : [], demo = false;
    if (p.gpx && pts.length < 2) throw new Error('El archivo no tiene puntos de recorrido (trkpt)');
    if (!pts.length) { const g = await geocode(p.lugar || 'Cerro Catedral, Bariloche'); demo = true; for (let k = 0; k <= 120; k++) { const a = k / 120 * Math.PI * 2; pts.push([g.lat + 0.012 * Math.sin(a) + 0.004 * Math.sin(3 * a), g.lon + 0.018 * Math.cos(a)]); } }
    const M = pts.map(q => merc(q[0], q[1])); let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const [x, y] of M) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, lon0 = cx * 360 - 180, lat0 = Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI;
    const ext = Math.max(x1 - x0, y1 - y0) * (1 + p.margen / 100) || 0.0005, km = Math.max(1, ext * 40075.016686 * Math.cos(lat0 * Math.PI / 180));
    const { E, nu, nv, res, mn } = await terrainData({ lugar: '', lat: lat0, lon: lon0, km, ancho: p.ancho });
    const mmPerM = p.ancho / (km * 1000), Zt = k => p.gbase + (E[k] - mn) * mmPerM * p.exag;
    const terr = sheetGeo(nu, nv, (i, j) => [i * res, j * res, Zt(j * nu + i)], (i, j) => [i * res, j * res, 0]);
    const cw = nu - 1, ch = nv - 1, toPx = ([x, y]) => [((x - cx) / ext + 0.5) * p.ancho / res, ((y - cy) / ext + 0.5) * p.ancho / res];
    const [cv, cx2] = R.canvas(cw, ch); cx2.strokeStyle = '#fff'; cx2.lineWidth = Math.max(1.5, p.anchoR / res); cx2.lineCap = 'round'; cx2.lineJoin = 'round'; cx2.beginPath(); M.forEach((q, i) => { const [a, b] = toPx(q); i ? cx2.lineTo(a, b) : cx2.moveTo(a, b); }); cx2.stroke();
    const fd = R.field(cx2), mask = new Uint8Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) mask[j * cw + i] = fd[(ch - 1 - j) * cw + i] > 0.5 ? 1 : 0;
    const route = maskedHeightSolid(mask, nu, nv, res, k => Zt(k) + p.altoR, k => Zt(k) - 0.6);
    let dist = 0; for (let i = 1; i < pts.length; i++) dist += hav(pts[i - 1], pts[i]);
    return { parts: [part('Terreno', terr, p.c1, { smooth: true }), part('Ruta', route, p.c2, { smooth: true })], html: `<b>${demo ? 'Ruta de ejemplo' : esc(p.gpx.name)}</b><br>${dist.toFixed(1)} km · ${pts.length} puntos · área ${km.toFixed(1)} km<br><span style="color:#888">Elevación: Mapzen Terrain Tiles (AWS)</span>`, note: 'Cambia de filamento cuando empieza la ruta, o usa 3MF multicolor.' };
  }
});

/* ---------- PLACA PARA MASCOTA ---------- */
/* QR con cuadraditos de al menos ~0.8 mm: enlace corto, corrección L y diseño que le deja lugar al código */
tool({
  id: 'mascotaqr', name: 'Placa para mascota con QR', cat: 'deco', emo: '🐶', grad: ['#ffe8a3', '#d98e04'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Chapita con el nombre, tu teléfono y un QR que abre WhatsApp si alguien encuentra a tu mascota.',
  params: [
    P.text('nombre', 'Nombre de la mascota', 'Toby'), P.text('tel', 'Teléfono (con código de país)', '5491122334455'), P.font('font', 'Tipografía', 'Fredoka'),
    P.seg('forma', 'Forma', 'placa', [['placa', 'Placa'], ['circulo', 'Círculo'], ['hueso', 'Hueso'], ['corazon', 'Corazón']]),
    P.chk('qr', 'Incluir QR de WhatsApp', true),
    P.chk('msg', 'Mensaje automático en el QR (“Encontré a…”)', false, { if: p => p.qr }),
    P.note('El mensaje automático hace el QR más denso: necesita una placa más grande para escanearse bien.', { if: p => p.qr && p.msg }),
    P.num('ancho', 'Ancho (mm)', 50, 25, 90, 1),
    P.num('gbase', 'Grosor (mm)', 3, 1.6, 6, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Placa', '#ffd166'), P.color('c2', 'Texto y QR (oscuro, para que se escanee)', '#1d1f2b'),
    ...RELIEFP(false),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const F = p.forma, W = p.ancho, H = F === 'hueso' ? W * 0.5 : F === 'placa' ? W * 0.6 : W, pxmm = 14, mg = 9;
    const w = Math.ceil((W + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm), cx = w / 2, cy = h / 2 + 2 * pxmm, Wp = W * pxmm, Hp = H * pxmm;
    const shape = drawField(w, h, x => {
      if (F === 'hueso') ORNAMENTS.hueso[1](x, cx, cy, Wp / 1.04);
      else if (F === 'corazon') { heartPath(x, cx, cy, Wp * 1.05); x.fill(); }
      else if (F === 'placa') { x.beginPath(); x.roundRect(cx - Wp / 2, cy - Hp / 2, Wp, Hp, Hp * 0.12); x.fill(); }
      else { x.beginPath(); x.arc(cx, cy, Wp / 2, 0, 7); x.fill(); }
    });
    const bb = R.bbox(shape, w, h), tab = drawField(w, h, x => { x.beginPath(); x.arc(bb.cx, bb.y0, 4.6 * pxmm, 0, 7); x.fill(); }), hole = drawField(w, h, x => { x.beginPath(); x.arc(bb.cx, bb.y0 - 1 * pxmm, 1.9 * pxmm, 0, 7); x.fill(); });
    const base = R.sub(R.union(shape, tab), hole), num = p.tel.replace(/\D/g, '');
    let q = null;
    if (p.qr && num) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; q = qrcode(0, 'L'); q.addData(`https://wa.me/${num}${p.msg ? '?text=' + encodeURIComponent('¡Hola! Encontré a ' + p.nombre) : ''}`); q.make(); }
    const n = q ? q.getModuleCount() : 0, m = 3.2 * pxmm;
    /* lado del QR (px) según la forma */
    const qs = !q ? 0 : F === 'placa' ? Hp - 2 * m : F === 'circulo' ? Wp * 0.5 : F === 'corazon' ? Wp * 0.42 : Hp * 0.62;
    let qPos = null; const setQ = (a, b) => { qPos = [a, b]; };
    const txt = drawField(w, h, x => {
      const nm = (tw, th, tx, ty) => { if (p.nombre.trim()) drawText(x, p.nombre, p.font, fitText(p.nombre, p.font, tw / pxmm, th / pxmm) * pxmm, tx, ty); };
      const tl = (tw, th, tx, ty) => { if (p.tel) drawText(x, p.tel, 'Poppins', fitText(p.tel, 'Poppins', tw / pxmm, th / pxmm) * pxmm, tx, ty); };
      if (!q) { const aw = Wp * (F === 'hueso' ? 0.62 : 0.66); nm(aw, Hp * 0.3, cx, cy - Hp * 0.08); tl(aw, Hp * 0.12, cx, cy + Hp * 0.2); return; }
      if (F === 'placa') { const qx = cx - Wp / 2 + m, qy = cy - qs / 2; setQ(qx, qy, qs); const tx0 = qx + qs + 2 * pxmm, tx1 = cx + Wp / 2 - m, tw = tx1 - tx0, tc = (tx0 + tx1) / 2; nm(tw, Hp * 0.36, tc, cy - Hp * 0.12); tl(tw, Hp * 0.13, tc, cy + Hp * 0.2); }
      else if (F === 'circulo') { setQ(cx - qs / 2, cy - qs / 2 + Wp * 0.08, qs); nm(Wp * 0.5, Wp * 0.13, cx, cy - Wp * 0.27); }
      else if (F === 'corazon') { const qy = cy - qs / 2 + Wp * 0.02; setQ(cx - qs / 2, qy, qs); nm(Wp * 0.22, Wp * 0.09, cx - Wp * 0.2, cy - Wp * 0.27); }
      else { const qx = cx - Wp * 0.31, qy = cy - qs / 2; setQ(qx, qy, qs); const tx0 = qx + qs + 1.5 * pxmm, tx1 = cx + Wp * 0.31, tw = tx1 - tx0, tc = (tx0 + tx1) / 2; nm(tw, Hp * 0.3, tc, cy - Hp * 0.1); tl(tw, Hp * 0.12, tc, cy + Hp * 0.18); }
    });
    const top = R.inter(R.union(R.dilate(R.bin(txt), w, h, 0.18 * pxmm), q && qPos ? drawField(w, h, x => drawQR(x, q, qPos[0], qPos[1], qs)) : null), shape);
    const lum = c => { const v = parseInt(String(c).slice(1), 16); return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 255000; }, inv = q && lum(p.c2) > lum(p.c1);
    const mod = q ? qs / n / pxmm : 0, need = q && mod < 0.8 ? Math.ceil(W * 0.8 / mod) : 0;
    const note = !q ? 'Placa con nombre y teléfono.' : need ? `⚠ Los cuadraditos del QR miden ${mod.toFixed(2)} mm y pueden no escanearse impresos. Agranda la placa a ${need} mm${p.msg ? ' o quita el mensaje automático' : ''}${F !== 'placa' && F !== 'circulo' ? ', o usa la forma Placa o Círculo, que le dejan más lugar al QR' : ''}.` : `QR con cuadraditos de ${mod.toFixed(2)} mm: se imprime bien con boquilla 0.4. Usa placa clara y QR oscuro: al revés, muchos celulares no lo leen.`;
    return { note: (inv ? '⚠ El QR es más claro que la placa: muchos celulares no leen QR invertidos. Usa el QR más oscuro que la placa. ' : '') + note, parts: [part('Placa', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y QR', R.geo(top, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1.5, eps: 0.2 }), p.c2)] };
  }
});

/* ---------- MACETAS Y PORTALÁPICES ---------- */
tool({
  id: 'maceta', name: 'Macetas y portalápices', cat: 'deco', emo: '🪴', grad: ['#c6ffdd', '#5a9e6f'], tags: ['Nuevo'],
  desc: 'Macetas con drenaje y plato, o portalápices, con formas, ondas, torsión y nombre curvado.',
  params: [
    P.seg('tipo', 'Tipo', 'maceta', [['maceta', 'Maceta'], ['lapicero', 'Portalápices']]),
    P.num('alto', 'Alto (mm)', 90, 30, 250, 1), P.num('rt', 'Radio de la boca (mm)', 48, 15, 120, 1), P.num('rb', 'Radio de la base (mm)', 36, 15, 120, 1),
    P.num('lados', 'Lados (0 = redonda)', 0, 0, 12, 1), P.num('ondas', 'Ondas', 14, 0, 40, 1), P.num('amp', 'Profundidad de ondas (mm)', 1.6, 0, 8, 0.1), P.num('torsion', 'Torsión (°)', 30, -360, 360, 5),
    P.num('pared', 'Pared (mm)', 2, 1.2, 5, 0.1), P.num('piso', 'Piso (mm)', 2.4, 1.2, 6, 0.2),
    P.num('drenaje', 'Agujeros de drenaje', 5, 0, 12, 1, { if: p => p.tipo === 'maceta' }), P.chk('plato', 'Incluir plato', true, { if: p => p.tipo === 'maceta' }),
    P.text('nombre', 'Nombre (opcional, mejor con forma redonda sin ondas)', ''), P.font('font', 'Tipografía', 'Pacifico'), P.num('tam', 'Tamaño del nombre (mm)', 14, 5, 40, 0.5),
    P.hdr('Colores'), P.color('c1', 'Color', '#d9825b'), P.color('c2', 'Nombre', '#ffffff'),
  ],
  async build(p) {
    const nu = 160, nv = Math.max(24, Math.round(p.alto / 2)), n = p.lados, tw = p.torsion * Math.PI / 180;
    const rad = (i, j, off = 0) => { const t = j / (nv - 1), a = 2 * Math.PI * i / nu; let r = lerp(p.rb, p.rt, t); if (n >= 3) { const sg = 2 * Math.PI / n, aa = ((a - tw * t) % sg + sg) % sg - sg / 2; r *= Math.cos(Math.PI / n) / Math.cos(aa); } r += p.amp * Math.sin(p.ondas * (a - tw * t)) - off; return [r * Math.cos(a), r * Math.sin(a), t * p.alto]; };
    const tube = sheetGeo(nu, nv, (i, j) => rad(i, j), (i, j) => rad(i, j, p.pared), true);
    const ring = []; for (let i = 0; i < nu; i++) { const q = rad(i, 0); ring.push([q[0], q[1]]); }
    const floor = polyShape(ring); const holes = p.tipo === 'maceta' ? p.drenaje : 0;
    for (let k = 0; k < holes; k++) { const a = k / Math.max(1, holes - 1) * Math.PI * 2, rr = holes === 1 ? 0 : p.rb * 0.45; floor.holes.push(circleShape(k === 0 && holes > 1 ? 0 : rr * Math.cos(a), k === 0 && holes > 1 ? 0 : rr * Math.sin(a), 3, true)); }
    const parts = [part(p.tipo === 'maceta' ? 'Maceta' : 'Portalápices', merge([tube, extrude([floor], 0, p.piso, 4)]), p.c1, { smooth: true })];
    if (p.nombre.trim()) {
      const Rm = (p.rb + p.rt) / 2, tg = await textGeo(p.nombre, p.font, p.tam, -0.8, 1.2 + 0.8, { pxmm: 8 });
      if (tg) { const g = tesselate(tg, 1.5), a = g.attributes.position.array; for (let k = 0; k < a.length; k += 3) { const x = a[k], y = a[k + 1], z = a[k + 2], zz = y + p.alto * 0.5, t = zz / p.alto, r = lerp(p.rb, p.rt, t) + z, ph = -Math.PI / 2 + x / Rm; a[k] = r * Math.cos(ph); a[k + 1] = r * Math.sin(ph); a[k + 2] = zz; } g.computeVertexNormals(); parts.push(part('Nombre', g, p.c2)); }
    }
    if (p.tipo === 'maceta' && p.plato) {
      const R2 = p.rb + 9, pl = sheetGeo(nu, 2, (i, j) => { const a = 2 * Math.PI * i / nu; return [R2 * Math.cos(a), R2 * Math.sin(a), j * 14]; }, (i, j) => { const a = 2 * Math.PI * i / nu; return [(R2 - 2) * Math.cos(a), (R2 - 2) * Math.sin(a), j * 14]; }, true);
      const g = merge([pl, extrude([circleShape(0, 0, R2 - 1)], 0, 2, 64)]); g.translate(p.rt + R2 + 15, 0, 0); parts.push(part('Plato', g, p.c1, { smooth: true }));
    }
    return { parts };
  }
});

/* ---------- MEDALLAS ---------- */
tool({
  id: 'medalla', name: 'Medallas personalizadas', cat: 'juegos', emo: '🏅', grad: ['#fceabb', '#c99a2e'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Medallas para torneos, escuelas y eventos con texto curvo, número o adorno y ranura para cinta.',
  params: [
    P.text('centro', 'Texto central', '1°'), P.sel('adorno', 'O un adorno en el centro', 'ninguno', ORN_OPTS),
    P.text('arriba', 'Texto curvo superior', 'TORNEO DE PRIMAVERA'), P.text('abajo', 'Texto curvo inferior', '2026'),
    P.font('font', 'Tipografía', 'Bebas Neue'), P.num('diam', 'Diámetro (mm)', 60, 30, 120, 1), ADIMG(),
    P.sel('formaM', 'Forma', 'circulo', [['circulo', 'Círculo'], ['estrella', 'Estrella'], ['escudo', 'Escudo'], ['hexagono', 'Hexágono'], ['insignia', 'Insignia ondulada']]), P.chk('laureles', 'Ramas de laurel', false),
    P.num('gbase', 'Grosor (mm)', 3, 1.6, 6, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 3, 0.1),
    P.seg('cinta', 'Sujeción', 'ranura', [['ranura', 'Ranura para cinta'], ['argolla', 'Argolla']]),
    P.hdr('Colores'), P.color('c1', 'Medalla', '#d4a017'), P.color('c2', 'Relieve', '#fff3c4'),
    ...RELIEFP(),
  ],
  async build(p) {
    await ensureFont(p.font); const D = p.diam, pxmm = clamp(Math.sqrt(2.5e6 / ((D + 24) ** 2)), 6, 14), w = Math.ceil((D + 10) * pxmm), h = Math.ceil((D + 26) * pxmm), cx = w / 2, cy = h - (D / 2 + 5) * pxmm, Rp = D / 2 * pxmm;
    const disc = drawField(w, h, x => { medalShape(x, p.formaM || 'circulo', cx, cy, Rp); if (p.cinta === 'ranura') { x.beginPath(); x.roundRect(cx - D * 0.24 * pxmm, cy - Rp - 10 * pxmm, D * 0.48 * pxmm, 14 * pxmm, 4 * pxmm); x.fill(); } else { x.beginPath(); x.arc(cx, cy - Rp - 2 * pxmm, 5 * pxmm, 0, 7); x.fill(); } });
    const cut = drawField(w, h, x => { if (p.cinta === 'ranura') { x.beginPath(); x.roundRect(cx - D * 0.17 * pxmm, cy - Rp - 6.5 * pxmm, D * 0.34 * pxmm, 3.2 * pxmm, 1.6 * pxmm); x.fill(); } else { x.beginPath(); x.arc(cx, cy - Rp - 2.5 * pxmm, 2.2 * pxmm, 0, 7); x.fill(); } });
    const top = drawField(w, h, x => {
      x.lineWidth = 1.6 * pxmm; if (!p.formaM || p.formaM === 'circulo') { x.beginPath(); x.arc(cx, cy, Rp - 1.8 * pxmm, 0, 7); x.stroke(); } x.lineWidth = 0.8 * pxmm; x.beginPath(); x.arc(cx, cy, Rp * 0.56, 0, 7); x.stroke();
      if (p.laureles) for (const sd of [-1, 1]) for (let k = 0; k < 9; k++) { const a = Math.PI / 2 + sd * (0.28 + k * 0.17), rr = Rp * 0.66; x.save(); x.translate(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); x.rotate(a + sd * Math.PI / 2 + sd * 0.5); x.beginPath(); x.ellipse(0, 0, Rp * 0.035, Rp * 0.085, 0, 0, 7); x.fill(); x.restore(); }
      const band = Rp * 0.78, fs = Rp * 0.17; if (p.arriba) drawArcText(x, p.arriba, p.font, fs, cx, cy, band, true); if (p.abajo) drawArcText(x, p.abajo, p.font, fs, cx, cy, band, false);
      if (p.adorno !== 'ninguno') ORNAMENTS[p.adorno][1](x, cx, cy, Rp * 0.78); else if (p.centro) { x.textBaseline = 'alphabetic'; drawText(x, p.centro, p.font, Math.min(Rp * 0.7, fitText(p.centro, p.font, D * 0.42, D * 0.42) * pxmm), cx, cy); }
    });
    return { parts: [part('Medalla', R.geo(R.sub(disc, cut), w, h, pxmm, 0, p.gbase), p.c1), part('Relieve', R.geo(R.sub(R.inter(top, disc), cut), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c2)] };
  }
});

/* ---------- IMANES DE HELADERA ---------- */
tool({
  id: 'iman', name: 'Imanes de heladera', cat: 'deco', emo: '🧲', grad: ['#ffd1dc', '#e85d75'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Imanes con tu texto, adorno o logo y hueco para imán de neodimio en la parte de atrás.',
  params: [
    ...srcParams('Hola', 'Pacifico', 22, 50),
    P.sel('forma', 'Forma', 'contorno', BASE_SHAPES),
    P.num('margen', 'Margen (mm)', 3, 1, 15, 0.5),
    P.sel('iman', 'Imán', '10x2', [['10x2', '10 × 2 mm'], ['10x3', '10 × 3 mm'], ['12x3', '12 × 3 mm'], ['8x2', '8 × 2 mm'], ['6x2', '6 × 2 mm']]), P.num('cant', 'Cantidad de imanes', 1, 1, 3, 1),
    P.num('gbase', 'Grosor base (mm)', 4, 2.5, 8, 0.2), P.num('rel', 'Relieve (mm)', 1.4, 0.4, 4, 0.1),
    P.hdr('Colores'), P.color('c1', 'Base', '#ffffff'), P.color('c2', 'Relieve', '#e85d75'),
    ...TSP(p => p.fuente === 'texto'), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    const C = await content2D(p, p.margen + 16), { w, h, pxmm } = C, bb = R.bbox(C.main, w, h); if (!bb) throw new Error('Contenido vacío'); const m = p.margen * pxmm;
    let base;
    if (p.forma === 'contorno') base = R.dilate(C.mainBin, w, h, m);
    else base = drawField(w, h, x => drawBaseShape(x, p.forma, bb, m, 3 * pxmm));
    const [md, mh] = p.iman.split('x').map(Number), n = p.cant, bb2 = R.bbox(base, w, h);
    const pockets = drawField(w, h, x => { for (let k = 0; k < n; k++) { const fx = n === 1 ? 0.5 : (k + 1) / (n + 1); x.beginPath(); x.arc(bb2.x0 + bb2.w * fx, bb2.cy, (md / 2 + 0.15) * pxmm, 0, 7); x.fill(); } });
    const depth = Math.min(mh + 0.2, p.gbase - 1);
    const g = merge([R.geo(R.sub(base, pockets), w, h, pxmm, 0, depth), R.geo(base, w, h, pxmm, depth - 0.01, p.gbase - depth + 0.01)]);
    const top = p.fuente === 'imagen' && p.silueta !== 'oscuro' ? C.detail : C.main;
    return { parts: [part('Base con hueco', g, p.c1), part('Relieve', R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01), p.c2)], note: `El hueco (${md}×${mh} mm) queda en la cara de abajo. Pega el imán con una gota de cianoacrilato.` };
  }
});

/* ---------- LETRAS 3D DE PIE ---------- */
tool({
  id: 'letras', name: 'Letras 3D de pie', cat: 'deco', emo: '🔠', grad: ['#fbc7d4', '#9796f0'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Letras gruesas que se paran solas para eventos, vidrieras y decoración: nombres, LOVE, iniciales.',
  params: [
    P.text('texto', 'Texto', 'LOVE'), P.font('font', 'Tipografía', 'Anton'), P.num('alto', 'Alto de las letras (mm)', 80, 20, 240, 1),
    P.num('prof', 'Profundidad (mm)', 18, 4, 60, 1), P.chk('base', 'Base para que no se caigan', true), P.num('altB', 'Alto de la base (mm)', 5, 2, 20, 0.5, { if: p => p.base }),
    P.seg('vista', 'Vista', 'pie', [['pie', 'De pie'], ['imprimir', 'Para imprimir']]),
    P.hdr('Colores'), P.color('c1', 'Letras', '#ff6f91'), P.color('c2', 'Base', '#ffffff', { if: p => p.base }),
    ...TSP(),
  ],
  async build(p) {
    if (!p.texto.trim()) throw new Error('Escribe un texto'); await ensureFont(p.font);
    const m = measureText(p.texto, p.font, 100), tam = p.alto / (m.h / 100), Wmm = m.w / 100 * tam + 20, Hmm = p.alto + 20, pxmm = clamp(Math.sqrt(3e6 / (Wmm * Hmm)), 2, 8), w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm);
    const f = drawField(w, h, x => drawText(x, p.texto, p.font, tam * pxmm, w / 2, h / 2)), bb = R.bbox(f, w, h);
    const g = R.geo(f, w, h, pxmm, 0, p.prof), parts = [];
    const LW = bb.w / pxmm, ymin = (h - bb.y1 - 1) / pxmm;
    if (p.vista === 'pie') {
      g.rotateX(Math.PI / 2); g.translate(0, p.prof / 2, -ymin + (p.base ? p.altB - 0.4 : 0)); parts.push(part('Letras', g, p.c1));
      if (p.base) parts.push(part('Base', extrude([rrShape(w / 2 / pxmm, 0, LW + 12, p.prof + 14, 4)], 0, p.altB, 12), p.c2));
    } else {
      parts.push(part('Letras (acostadas)', g, p.c1));
      if (p.base) { const b = extrude([rrShape(w / 2 / pxmm, -(p.prof + 14) / 2 - 10, LW + 12, p.prof + 14, 4)], 0, p.altB, 12); parts.push(part('Base', b, p.c2)); }
    }
    return { parts, note: p.vista === 'pie' ? 'Para imprimir cambia a "Para imprimir": las letras se acuestan y no necesitan soportes. Pégalas a la base.' : 'Cada letra sale como pieza separada en el laminador. Pégalas sobre la base.' };
  }
});
