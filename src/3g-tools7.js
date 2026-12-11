
/* ============================== HERRAMIENTAS: HOGAR, MATE Y ACCESORIOS ============================== */
/* Lienzo en milímetros: se dibuja con y hacia arriba dentro de la caja [x0,x1]×[y0,y1]. */
function mmField(x0, y0, x1, y1, fn, maxPx = 10) {
  const pxmm = clamp(Math.sqrt(2.5e6 / Math.max(1, (x1 - x0) * (y1 - y0))), 3, maxPx);
  const w = Math.ceil((x1 - x0) * pxmm), h = Math.ceil((y1 - y0) * pxmm);
  const f = drawField(w, h, x => { x.setTransform(pxmm, 0, 0, -pxmm, -x0 * pxmm, y0 * pxmm + h); fn(x, pxmm); });
  return { f, w, h, pxmm, x0, y0 };
}
function mmGeo(F, f, z0, depth, o = { minArea: 1 }) { const g = R.geo(f || F.f, F.w, F.h, F.pxmm, z0, depth, o); if (g) g.translate(F.x0, F.y0, 0); return g; }
function mmText(x, text, fam, size, cx, cy, mirror = false, color = '#fff') { if (!String(text || '').trim()) return; x.save(); x.translate(cx, cy); x.scale(mirror ? -1 : 1, -1); drawText(x, text, fam, size, 0, 0, { color }); x.restore(); }
const CUT = x => { x.fillStyle = '#000'; x.strokeStyle = '#000'; };
const INK = x => { x.fillStyle = '#fff'; x.strokeStyle = '#fff'; };
/* Texto curvado sobre un cilindro de radio R0, centrado en el frente (-y) a la altura zc */
async function cylText(text, fam, size, R0, zc, depth) {
  const tg = await textGeo(text, fam, size, -0.6, depth + 0.6, { pxmm: 8 }); if (!tg) return null;
  const g = tesselate(tg, 1.2), a = g.attributes.position.array;
  for (let k = 0; k < a.length; k += 3) { const x = a[k], y = a[k + 1], z = a[k + 2], r = R0 + z, ph = -Math.PI / 2 + x / R0; a[k] = r * Math.cos(ph); a[k + 1] = r * Math.sin(ph); a[k + 2] = zc + y; }
  g.computeVertexNormals(); return g;
}
const bedWarn = (...d) => Math.max(...d) > 220 ? ` Ojo: mide ${Math.max(...d).toFixed(0)} mm y la cama de la K1 es de 220 mm; achicalo o usa la escala.` : '';

/* ---------- MATERA (TERMO Y MATE) ---------- */
tool({
  id: 'matera', name: 'Materas', cat: 'org', emo: '🧉', grad: ['#d4fc79', '#5a8f29'], tags: ['Nuevo'],
  desc: 'Porta termo y mate a medida, con lugar para la yerbera o la bombilla y tu nombre al frente. Medís el termo y el mate y sale justo.',
  params: [
    P.num('dt', 'Diámetro del termo (mm)', 92, 50, 130, 0.5), P.num('dm', 'Diámetro del mate (mm)', 75, 45, 110, 0.5),
    P.sel('extra', 'Hueco extra', 'bombilla', [['ninguno', 'Ninguno'], ['bombilla', 'Bombilla'], ['yerbera', 'Yerbera (cuadrada)'], ['ambos', 'Yerbera y bombilla']]),
    P.num('ye', 'Lado de la yerbera (mm)', 70, 40, 110, 0.5, { if: p => p.extra === 'yerbera' || p.extra === 'ambos' }),
    P.num('alto', 'Alto de las paredes (mm)', 60, 25, 140, 1), P.num('hol', 'Holgura (mm)', 1.5, 0.4, 4, 0.1),
    P.num('pared', 'Grosor de las paredes (mm)', 3, 2, 6, 0.2), P.num('gbase', 'Grosor de la base (mm)', 3, 1.6, 6, 0.2),
    P.text('texto', 'Texto al frente', 'Matera'), P.font('font', 'Tipografía', 'Pacifico'), P.num('tam', 'Alto del texto (mm)', 14, 5, 30, 0.5),
    P.hdr('Colores'), P.color('c1', 'Matera', '#7a4b2a'), P.color('c2', 'Texto', '#f3e6c8'),
  ],
  async build(p) {
    const t = p.pared, items = [{ c: p.dt + p.hol }, { c: p.dm + p.hol }];
    if (p.extra === 'yerbera' || p.extra === 'ambos') items.push({ s: p.ye + p.hol });
    if (p.extra === 'bombilla' || p.extra === 'ambos') items.push({ c: 13 });
    let cur = t; for (const it of items) { const s = it.c || it.s; it.x = cur + s / 2; cur += s + t; }
    const W = cur, D = Math.max(...items.map(i => i.c || i.s)) + 2 * t, r = Math.min(10, D / 3);
    const sh = rrShape(0, 0, W, D, r);
    for (const it of items) sh.holes.push(it.c ? circleShape(it.x - W / 2, 0, it.c / 2, true) : rrHole(it.x - W / 2, 0, it.s, it.s, 4));
    const body = merge([extrude([rrShape(0, 0, W, D, r)], 0, p.gbase, 24), extrude([sh], p.gbase - 0.01, p.alto - p.gbase + 0.01, 48)]);
    const parts = [part('Matera', body, p.c1)];
    if (String(p.texto).trim()) { await ensureFont(p.font); const sz = Math.min(p.tam, fitText(p.texto, p.font, W * 0.85, p.alto * 0.7)); parts.push(part('Texto', await frontText(p.texto, p.font, sz, 1, 0, -D / 2, p.alto / 2), p.c2)); }
    return { parts, note: `Matera de ${W.toFixed(0)} × ${D.toFixed(0)} × ${p.alto} mm. Se imprime tal cual, sin soportes. Medí el termo en la parte más ancha que entra en el hueco.${bedWarn(W, D)}` };
  }
});

/* ---------- YERBERA / AZUCARERA ---------- */
tool({
  id: 'yerbera', name: 'Yerberas y azucareras', cat: 'org', emo: '🫙', grad: ['#f6d365', '#8a6d3b'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Latas para yerba, azúcar, café o lo que quieras, redondas o cuadradas, con tapa a presión y el nombre en relieve.',
  params: [
    P.seg('forma', 'Forma', 'redonda', [['redonda', 'Redonda'], ['cuadrada', 'Cuadrada']]),
    P.num('d', 'Ancho interior (mm)', 85, 40, 150, 1), P.num('alto', 'Alto interior (mm)', 120, 30, 200, 1),
    P.num('pared', 'Grosor de pared (mm)', 2.4, 1.6, 5, 0.2), P.num('gbase', 'Grosor de la base (mm)', 2, 1.2, 5, 0.2),
    P.num('hol', 'Holgura de la tapa (mm)', 0.3, 0.1, 0.8, 0.05),
    P.text('texto', 'Texto', 'YERBA'), P.font('font', 'Tipografía', 'Bebas Neue'), P.num('tam', 'Alto del texto (mm)', 24, 6, 60, 0.5),
    P.hdr('Colores'), P.color('c1', 'Lata', '#f4f1ea'), P.color('c2', 'Texto', '#3b6b35'), P.color('c3', 'Tapa', '#3b6b35'),
  ],
  async build(p) {
    const rd = p.forma === 'redonda', a = p.d, t = p.pared, A = a + 2 * t, H = p.gbase + p.alto, seg = 96;
    const outer = (s, hole) => rd ? circleShape(0, 0, s / 2, hole) : (hole ? rrHole(0, 0, s, s, Math.max(1, s * 0.08)) : rrShape(0, 0, s, s, Math.max(1, s * 0.08)));
    const ring = (o, i) => { const s = outer(o); s.holes.push(outer(i, true)); return s; };
    const body = merge([extrude([outer(A)], 0, p.gbase, seg), extrude([ring(A, a)], p.gbase - 0.01, p.alto + 0.01, seg)]);
    const off = A / 2 + A / 2 + 1 + 8, li = a - 2 * p.hol;
    const lid = merge([extrude([outer(A + 1)], 0, 2.4, seg), extrude([ring(li, li - 3.2)], 2.39, 8, seg)]); lid.translate(off, 0, 0);
    const parts = [part('Lata', body, p.c1), part('Tapa', lid, p.c3)];
    if (String(p.texto).trim()) {
      await ensureFont(p.font); const sz = Math.min(p.tam, fitText(p.texto, p.font, (rd ? Math.PI * A * 0.4 : A * 0.85), p.alto * 0.6));
      parts.push(part('Texto', rd ? await cylText(p.texto, p.font, sz, A / 2, H * 0.55, 1) : await frontText(p.texto, p.font, sz, 1, 0, -A / 2, H * 0.55), p.c2));
    }
    const vol = (rd ? Math.PI * a * a / 4 : a * a) * p.alto / 1000;
    return { parts, note: `Capacidad: ${vol.toFixed(0)} cm³, unos ${Math.round(vol * 0.38)} g de yerba o ${Math.round(vol * 0.85)} g de azúcar (aproximado). La tapa se imprime boca abajo, al lado de la lata, y entra a presión. Para alimentos usa PETG y mejor no lavarla con agua caliente.${bedWarn(A + off, A, H)}` };
  }
});

/* ---------- JABONERA ---------- */
tool({
  id: 'jabonera', name: 'Jaboneras', cat: 'org', emo: '🧼', grad: ['#a1c4fd', '#c2e9fb'], tags: ['Nuevo'],
  desc: 'Jaboneras con nervios para que el jabón no quede en el agua y agujeros de desagüe. Elegís tamaño, forma y alto del borde.',
  params: [
    P.num('largo', 'Largo (mm)', 110, 60, 200, 1), P.num('ancho', 'Ancho (mm)', 75, 40, 150, 1), P.num('radio', 'Redondeo de las esquinas (mm)', 14, 2, 40, 1),
    P.num('alto', 'Alto del borde (mm)', 10, 4, 30, 0.5), P.num('nerv', 'Alto de los nervios (mm)', 4, 1.5, 10, 0.5), P.num('paso', 'Separación de los nervios (mm)', 9, 5, 20, 0.5),
    P.chk('desag', 'Agujeros de desagüe', true), P.num('gbase', 'Grosor de la base (mm)', 2.4, 1.6, 5, 0.2), P.num('pared', 'Grosor del borde (mm)', 2.4, 1.6, 5, 0.2),
    P.hdr('Colores'), P.color('c1', 'Jabonera', '#e8f3f8'),
  ],
  async build(p) {
    const L = p.largo, A = p.ancho, t = p.pared, r = Math.min(p.radio, A / 2 - 1, L / 2 - 1), n = Math.max(1, Math.floor((L - 2 * t - 6) / p.paso)), x0 = -(n - 1) * p.paso / 2;
    const floor = rrShape(0, 0, L, A, r);
    if (p.desag) for (let k = 0; k < n - 1; k++) for (const fy of [-0.25, 0, 0.25]) floor.holes.push(circleShape(x0 + (k + 0.5) * p.paso, fy * A, 1.8, true));
    const wall = rrShape(0, 0, L, A, r); wall.holes.push(rrHole(0, 0, L - 2 * t, A - 2 * t, Math.max(0.5, r - t)));
    const ribs = []; for (let k = 0; k < n; k++) ribs.push(extrude([rrShape(x0 + k * p.paso, 0, 2.2, A - 2 * t - 4, 1)], p.gbase - 0.01, p.nerv + 0.01, 4));
    const g = merge([extrude([floor], 0, p.gbase, 16), extrude([wall], p.gbase - 0.01, p.alto - p.gbase + 0.01, 16), ...ribs]);
    return { parts: [part('Jabonera', g, p.c1)], note: `Jabonera de ${L} × ${A} mm. Se imprime tal cual, sin soportes. Para el baño usa PETG, aguanta mejor la humedad.${bedWarn(L, A)}` };
  }
});

/* ---------- EMBUDO ---------- */
tool({
  id: 'embudo', name: 'Embudos', cat: 'org', emo: '🔻', grad: ['#fbc2eb', '#a6c1ee'], tags: ['Nuevo'],
  desc: 'Embudos a medida para botellas, frascos, aceite o filamento de resina. Con nervios en el pico para que salga el aire y aleta para colgar.',
  params: [
    P.num('D', 'Diámetro de la boca (mm)', 100, 30, 210, 1), P.num('d', 'Diámetro del pico (mm)', 12, 4, 40, 0.5), P.num('lp', 'Largo del pico (mm)', 35, 5, 100, 1),
    P.num('ang', 'Inclinación del cono (°)', 55, 45, 75, 1), P.num('pared', 'Grosor de pared (mm)', 1.6, 0.8, 4, 0.1),
    P.chk('nerv', 'Nervios en el pico (dejan salir el aire)', true), P.chk('aleta', 'Aleta para colgar', true),
    P.hdr('Colores'), P.color('c1', 'Embudo', '#ff8a3d'),
  ],
  async build(p) {
    const Ro = p.D / 2, rp = p.d / 2, t = p.pared, Hc = (Ro - rp) * Math.tan(p.ang * Math.PI / 180), Lp = p.lp, rt = rp * 0.85;
    const prof = [[Ro - t, 0], [Ro, 0], [rp + t, Hc], [rt + t, Hc + Lp], [rt, Hc + Lp], [rp, Hc], [Ro - t, 0]].map(q => new THREE.Vector2(q[0], q[1]));
    const g = new THREE.LatheGeometry(prof, 96); g.deleteAttribute('uv'); g.rotateX(Math.PI / 2); fixOrientation(g);
    const flange = circleShape(0, 0, Ro + 3); flange.holes.push(circleShape(0, 0, Ro - t * 0.5, true));
    const geos = [g, extrude([flange], 0, 2, 96)];
    if (p.aleta) { const tab = rrShape(Ro + 8, 0, 18, 16, 8); tab.holes.push(circleShape(Ro + 11, 0, 3.5, true)); geos.push(extrude([tab], 0, 2, 24)); }
    if (p.nerv) for (let k = 0; k < 3; k++) { const rb = extrude([rrShape(rp + t, 0, 2.2, 1.4, 0.3)], Hc, Lp * 0.85, 2); rb.rotateZ(k * Math.PI * 2 / 3); geos.push(rb); }
    const H = Hc + Lp;
    return { parts: [part('Embudo', merge(geos), p.c1, { smooth: true })], note: `Embudo de ${(p.D + 6).toFixed(0)} mm de boca y ${H.toFixed(0)} mm de alto. Se imprime con la boca apoyada en la cama, sin soportes.${bedWarn(p.D + 22 + (p.aleta ? 14 : 0), H)}` };
  }
});

/* ---------- ORGANIZADORES DE CABLES ---------- */
tool({
  id: 'cables', name: 'Organizadores de cables', cat: 'org', emo: '🔌', grad: ['#434343', '#9fa4c4'], tags: ['Nuevo'],
  desc: 'Peines para cables de escritorio, clips que se enganchan al borde de la mesa y enrolladores para auriculares y cargadores.',
  params: [
    P.seg('modo', 'Tipo', 'peine', [['peine', 'Peine'], ['clip', 'Clip de mesa'], ['enrollador', 'Enrollador']]),
    P.num('n', 'Cantidad de cables', 5, 1, 12, 1, { if: p => p.modo === 'peine' }), P.num('dc', 'Diámetro del cable (mm)', 6, 2, 16, 0.5, { if: p => p.modo !== 'enrollador' }),
    P.num('alto', 'Alto (mm)', 14, 6, 40, 1, { if: p => p.modo === 'peine' }), P.num('prof', 'Profundidad (mm)', 20, 12, 40, 1, { if: p => p.modo === 'peine' }),
    P.num('mesa', 'Grosor de la mesa (mm)', 25, 10, 60, 0.5, { if: p => p.modo === 'clip' }), P.num('ancho', 'Ancho del clip (mm)', 18, 8, 40, 1, { if: p => p.modo === 'clip' }),
    P.num('largo', 'Largo (mm)', 70, 40, 130, 1, { if: p => p.modo === 'enrollador' }), P.num('ae', 'Ancho (mm)', 24, 14, 50, 1, { if: p => p.modo === 'enrollador' }),
    P.hdr('Colores'), P.color('c1', 'Organizador', '#2b2b2b'),
  ],
  async build(p) {
    const dc = p.dc;
    if (p.modo === 'peine') {
      const pitch = dc + 7, W = p.n * pitch + 5, Dp = p.prof;
      const F = mmField(-W / 2 - 1, -Dp / 2 - 1, W / 2 + 1, Dp / 2 + 1, x => {
        x.beginPath(); x.roundRect(-W / 2, -Dp / 2, W, Dp, 3); x.fill(); CUT(x);
        for (let k = 0; k < p.n; k++) { const cx = -W / 2 + 2.5 + pitch * (k + 0.5), cy = Dp * 0.12; x.beginPath(); x.arc(cx, cy, dc / 2, 0, 7); x.fill(); x.fillRect(cx - dc * 0.35, -Dp / 2 - 1, dc * 0.7, cy + Dp / 2 + 1); }
      });
      return { parts: [part('Peine', mmGeo(F, null, 0, p.alto), p.c1)], note: `Peine de ${W.toFixed(0)} × ${Dp} mm para ${p.n} cables. Se pega con cinta doble faz. El cable entra a presión por la ranura: si queda flojo, bajá el diámetro.` };
    }
    if (p.modo === 'clip') {
      const t = 3.5, m = p.mesa + 0.4, L = 28, rr = dc / 2 + 2;
      const F = mmField(-t - 2 * rr - 4, -t - 3, L + 2, m + t + 3, x => {
        x.fillRect(-t, -t, t, m + 2 * t); x.fillRect(0, m, L, t); x.fillRect(0, -t, L * 0.7, t);
        x.beginPath(); x.moveTo(L * 0.7 - 3, 0); x.lineTo(L * 0.7, 0); x.lineTo(L * 0.7, 1.2); x.closePath(); x.fill();
        const cx = -t - rr + 0.6, cy = m * 0.55, gap = Math.asin(clamp(dc * 0.38 / (rr - 1), 0, 0.95));
        x.lineWidth = 2.4; x.beginPath(); x.arc(cx, cy, rr - 1.2, -Math.PI / 2 + gap, -Math.PI / 2 - gap + Math.PI * 2); x.stroke();
      });
      return { parts: [part('Clip', mmGeo(F, null, 0, p.ancho), p.c1)], note: `Clip para mesa de ${p.mesa} mm con un pasacables de ${dc} mm. Se imprime acostado, sin soportes. Si queda flojo en la mesa, bajá el grosor 0,5 mm.` };
    }
    const L = p.largo, A = p.ae, nd = Math.min(A * 0.3, 8);
    const F = mmField(-L / 2 - 1, -A / 2 - 1, L / 2 + 1, A / 2 + 1, x => {
      x.beginPath(); x.roundRect(-L / 2, -A / 2, L, A, A * 0.3); x.fill(); CUT(x);
      for (const s of [-1, 1]) { x.beginPath(); x.roundRect(-L / 2 + 14, s > 0 ? A / 2 - nd : -A / 2 - 1, L - 28, nd + 1, 2); x.fill(); }
      x.fillRect(L / 2 - 11, -1.4, 12, 2.8); x.beginPath(); x.arc(L / 2 - 11, 0, 2.2, 0, 7); x.fill();
    });
    return { parts: [part('Enrollador', mmGeo(F, null, 0, 3), p.c1)], note: `Enrollador de ${L} × ${A} mm. El cable se enrolla en el centro y la punta queda trabada en la ranura del costado.` };
  }
});

/* ---------- GANCHOS Y PERCHEROS ---------- */
tool({
  id: 'ganchos', name: 'Ganchos y percheros', cat: 'org', emo: '🪝', grad: ['#c79081', '#dfa579'], tags: ['Nuevo'],
  desc: 'Ganchos de pared para camperas, toallas, llaves o auriculares, con agujeros para atornillar. Se imprimen de costado para que sean fuertes.',
  params: [
    P.seg('tipo', 'Tipo', 'simple', [['simple', 'Simple'], ['doble', 'Doble'], ['auris', 'Auriculares']]),
    P.num('ancho', 'Ancho (mm)', 18, 8, 50, 1), P.num('hp', 'Alto de la placa (mm)', 60, 30, 140, 1), P.num('sal', 'Salida desde la pared (mm)', 35, 15, 90, 1),
    P.num('g', 'Grosor del brazo (mm)', 7, 4, 14, 0.5), P.num('gp', 'Grosor de la placa (mm)', 4, 3, 8, 0.5), P.num('tor', 'Diámetro del tornillo (mm)', 4.5, 3, 6, 0.1),
    P.hdr('Colores'), P.color('c1', 'Gancho', '#3a3a3a'),
  ],
  async build(p) {
    const gp = p.gp, g = p.g, hp = p.hp, s = p.tipo === 'auris' ? p.sal * 1.3 : p.sal, tip = p.tipo === 'auris' ? 22 : 14, rc = p.tipo === 'auris' ? 14 : 8;
    const arms = [{ y: g / 2 + 1, s }]; if (p.tipo === 'doble') arms.push({ y: hp * 0.55, s: s * 0.6 });
    const F = mmField(gp - 2, -1, gp + s + g + 2, hp + tip + 4, x => {
      x.lineWidth = g; x.lineCap = 'round'; x.lineJoin = 'round';
      for (const a of arms) { const xe = gp + a.s; x.beginPath(); x.moveTo(gp - 1, a.y); x.lineTo(xe - rc, a.y); x.quadraticCurveTo(xe, a.y, xe, a.y + rc); x.lineTo(xe, a.y + Math.max(rc, tip * (a.s / s))); x.stroke(); }
      x.fillRect(gp - 2, 0, 2.5, hp);
    });
    const plate = rrShape(hp / 2, p.ancho / 2, hp, p.ancho, Math.min(4, p.ancho / 3));
    const ys = p.tipo === 'doble' ? [(arms[0].y + arms[1].y) / 2 + 2, hp - 9] : [hp * 0.45, hp - 9];
    for (const y of ys) plate.holes.push(circleShape(y, p.ancho / 2, p.tor / 2, true));
    const pg = extrude([plate], 0, gp, 24); pg.applyMatrix4(YZ_TO_X());
    return { parts: [part('Gancho', merge([pg, mmGeo(F, null, 0, p.ancho)]), p.c1)], note: `Gancho de ${(gp + s + g).toFixed(0)} mm de salida. Se imprime acostado de costado (así ya sale en la cama), con 3 o 4 perímetros para que no se parta. Tornillos de ${p.tor} mm con tarugo.` };
  }
});

/* ---------- PASTILLERO ---------- */
tool({
  id: 'pastillero', name: 'Pastilleros', cat: 'org', emo: '💊', grad: ['#ffecd2', '#fcb69f'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Pastilleros semanales con una tapita por día y un color por toma (mañana, tarde, noche). Las letras van incrustadas en otro color.',
  params: [
    P.text('etq', 'Etiquetas (separadas por coma)', 'L,M,Mi,J,V,S,D'), P.num('tomas', 'Tomas por día', 2, 1, 3, 1),
    P.num('c', 'Tamaño de cada compartimento (mm)', 22, 14, 40, 0.5), P.num('alto', 'Alto (mm)', 18, 10, 40, 0.5),
    P.num('pared', 'Grosor de pared (mm)', 1.6, 1.2, 3, 0.1), P.num('hol', 'Holgura de las tapas (mm)', 0.25, 0.1, 0.6, 0.05), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c0', 'Caja', '#f4f4f4'), P.color('cl', 'Letras', '#ffffff'),
    P.color('k1', 'Tapas: mañana', '#f9c74f'), P.color('k2', 'Tapas: tarde', '#f3722c', { if: p => p.tomas > 1 }), P.color('k3', 'Tapas: noche', '#277da1', { if: p => p.tomas > 2 }),
  ],
  async build(p) {
    await ensureFont(p.font);
    const lab = String(p.etq).split(',').map(s => s.trim()).filter(Boolean).slice(0, 10); if (!lab.length) lab.push('1');
    const n = lab.length, m = p.tomas, c = p.c, t = p.pared, W = n * c + (n + 1) * t, D = m * c + (m + 1) * t, gb = 1.6;
    const sh = rrShape(0, 0, W, D, 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) sh.holes.push(rrHole(-W / 2 + t + c / 2 + i * (c + t), D / 2 - t - c / 2 - j * (c + t), c, c, 2));
    const parts = [part('Caja', merge([extrude([rrShape(0, 0, W, D, 3)], 0, gb, 8), extrude([sh], gb - 0.01, p.alto - gb + 0.01, 8)]), p.c0)];
    const lp = c + t - 0.6, pitch = lp + 3, tp = 1.8, pl = c - 2 * p.hol, Wl = n * pitch, cols = [p.k1, p.k2, p.k3], letters = [];
    for (let j = 0; j < m; j++) {
      const yc = -D / 2 - 8 - pitch / 2 - j * pitch;
      const xs = lab.map((_, i) => -Wl / 2 + pitch * (i + 0.5));
      const plate = mmField(-Wl / 2, yc - pitch / 2, Wl / 2, yc + pitch / 2, x => xs.forEach(cx => { x.beginPath(); x.roundRect(cx - lp / 2, yc - lp / 2, lp, lp, 2.5); x.fill(); }), 8);
      const let_ = mmField(-Wl / 2, yc - pitch / 2, Wl / 2, yc + pitch / 2, x => lab.forEach((s, i) => mmText(x, s, p.font, fitText(s, p.font, lp * 0.68, lp * 0.6), xs[i], yc, true)), 8);
      const plugs = xs.map(cx => { const r = rrShape(cx, yc, pl, pl, 2); r.holes.push(rrHole(cx, yc, pl - 2.4, pl - 2.4, 1)); return r; });
      parts.push(part(`Tapas ${['mañana', 'tarde', 'noche'][j]}`, merge([mmGeo(plate, R.sub(plate.f, let_.f), 0, 0.6), mmGeo(plate, null, 0.59, tp - 0.59), extrude(plugs, tp - 0.01, 2.5, 4)]), cols[j]));
      letters.push(mmGeo(plate, R.inter(let_.f, plate.f), 0, 0.6, { minArea: 0.3 }));
    }
    parts.push(part('Letras', merge(letters.filter(Boolean)), p.cl));
    return { parts, note: `Pastillero de ${n} días × ${m} toma${m > 1 ? 's' : ''} (${W.toFixed(0)} × ${D.toFixed(0)} mm). Las tapas se imprimen boca abajo: la letra queda incrustada y lisa del lado de la cama. Con el CFS cada toma sale de su color.${bedWarn(W, Wl)}` };
  }
});

/* ---------- TAPA DE LUZ (CAJA 5×10) ---------- */
tool({
  id: 'tapaluz', name: 'Tapas de luz', cat: 'org', emo: '💡', grad: ['#f5f7fa', '#c3cfe2'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Tapas ciegas o con ventana para cajas rectangulares de 5×10, con texto o dibujo incrustado. Todas las medidas se pueden ajustar.',
  params: [
    P.seg('modo', 'Tipo', 'ciega', [['ciega', 'Ciega'], ['ventana', 'Con ventana para bastidor']]),
    P.num('ancho', 'Ancho (mm)', 72, 50, 120, 0.5), P.num('alto', 'Alto (mm)', 118, 80, 160, 0.5), P.num('grosor', 'Grosor (mm)', 2.4, 1.6, 5, 0.2),
    P.num('sep', 'Distancia entre tornillos (mm)', 83.5, 50, 130, 0.1), P.num('tor', 'Diámetro del tornillo (mm)', 3.6, 2.5, 5, 0.1),
    P.num('vw', 'Ancho de la ventana (mm)', 46, 10, 100, 0.5, { if: p => p.modo === 'ventana' }), P.num('vh', 'Alto de la ventana (mm)', 66, 10, 130, 0.5, { if: p => p.modo === 'ventana' }),
    P.text('texto', 'Texto', 'Luz patio', { if: p => p.modo === 'ciega' }), P.font('font', 'Tipografía', 'Fredoka', { if: p => p.modo === 'ciega' }),
    P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS, { if: p => p.modo === 'ciega' }),
    P.hdr('Colores'), P.color('c1', 'Tapa', '#f7f7f7'), P.color('c2', 'Texto', '#2b2b2b', { if: p => p.modo === 'ciega' }),
  ],
  async build(p) {
    const A = p.ancho, H = p.alto, rr = 4;
    const holes = x => { CUT(x); for (const s of [-1, 1]) { x.beginPath(); x.arc(0, s * p.sep / 2, p.tor / 2, 0, 7); x.fill(); } if (p.modo === 'ventana') { x.beginPath(); x.roundRect(-p.vw / 2, -p.vh / 2, p.vw, p.vh, 1); x.fill(); } };
    const B = [-A / 2 - 1, -H / 2 - 1, A / 2 + 1, H / 2 + 1];
    const plate = mmField(...B, x => { x.beginPath(); x.roundRect(-A / 2, -H / 2, A, H, rr); x.fill(); holes(x); }, 8);
    const rim = mmField(...B, x => { x.beginPath(); x.roundRect(-A / 2 + 2, -H / 2 + 2, A - 4, H - 4, rr); x.fill(); CUT(x); x.beginPath(); x.roundRect(-A / 2 + 3.6, -H / 2 + 3.6, A - 7.2, H - 7.2, rr); x.fill(); }, 8);
    let art = null;
    if (p.modo === 'ciega' && (String(p.texto).trim() || p.adorno !== 'ninguno')) {
      await ensureFont(p.font);
      art = mmField(...B, x => {
        x.save(); x.scale(-1, 1);
        const orn = p.adorno !== 'ninguno' && ORNAMENTS[p.adorno], hasT = String(p.texto).trim(), aw = A * 0.7, gap = (p.sep - p.tor) / 2 - 6;
        if (orn) { x.save(); x.translate(0, hasT ? gap * 0.35 : 0); x.scale(1, -1); ORNAMENTS[p.adorno][1](x, 0, 0, Math.min(aw, gap * (hasT ? 0.9 : 1.6))); x.restore(); }
        if (hasT) mmText(x, p.texto, p.font, fitText(p.texto, p.font, aw, gap * 0.45), 0, orn ? -gap * 0.45 : 0, false);
        x.restore();
      }, 8);
    }
    const face = art ? R.sub(plate.f, art.f) : plate.f;
    const parts = [part('Tapa', merge([mmGeo(plate, face, 0, 0.6), mmGeo(plate, null, 0.59, p.grosor - 0.59), mmGeo(rim, R.inter(rim.f, plate.f), p.grosor - 0.01, 4)]), p.c1)];
    if (art) parts.push(part('Texto', mmGeo(plate, R.inter(art.f, plate.f), 0, 0.6, { minArea: 0.3 }), p.c2));
    return { parts, note: `Tapa de ${A} × ${H} mm con tornillos a ${p.sep} mm. Se imprime con el frente apoyado en la cama (queda liso) y el refuerzo hacia arriba. Antes de imprimir medí tu caja y tu bastidor: las medidas cambian según la marca.` };
  }
});

/* ---------- PANTALLA DE LÁMPARA (E27 / E14) ---------- */
tool({
  id: 'pantalla', name: 'Pantallas de lámpara', cat: 'luz', emo: '🏮', grad: ['#fceabb', '#f8b500'], tags: ['Nuevo'],
  desc: 'Pantallas para lámparas colgantes o de mesa con portalámparas E27 o E14: cilindro, cono, campana o globo, lisas o con texturas.',
  params: [
    P.sel('forma', 'Forma', 'cono', [['cilindro', 'Cilindro'], ['cono', 'Cono'], ['campana', 'Campana'], ['globo', 'Globo']]),
    P.num('db', 'Diámetro de abajo (mm)', 180, 60, 215, 1), P.num('dt', 'Diámetro de arriba (mm)', 90, 50, 200, 1, { if: p => p.forma !== 'cilindro' }),
    P.num('alto', 'Alto (mm)', 130, 40, 250, 1), P.num('pared', 'Grosor de pared (mm)', 1.2, 0.6, 3, 0.1),
    P.sel('tex', 'Textura', 'ondas', [['lisa', 'Lisa'], ['ondas', 'Ondas'], ['nervios', 'Nervios'], ['espiral', 'Espiral']]),
    P.num('amp', 'Profundidad de la textura (mm)', 3, 0.5, 10, 0.5, { if: p => p.tex !== 'lisa' }), P.num('nt', 'Cantidad de ondas', 24, 4, 80, 1, { if: p => p.tex !== 'lisa' }),
    P.sel('rosca', 'Portalámparas', 'e27', [['e27', 'E27 (rosca común)'], ['e14', 'E14 (rosca fina)'], ['otro', 'Otra medida']]),
    P.num('dh', 'Diámetro del agujero (mm)', 40.5, 10, 80, 0.5, { if: p => p.rosca === 'otro' }),
    P.hdr('Colores'), P.color('c1', 'Pantalla', '#f2ede4'),
  ],
  async build(p) {
    const H = p.alto, rb = p.db / 2, rt = p.forma === 'cilindro' ? rb : Math.min(p.dt, p.db) / 2, t = p.pared;
    const rad = z => { const u = z / H; switch (p.forma) { case 'cilindro': return rb; case 'cono': return lerp(rt, rb, u); case 'campana': return rt + (rb - rt) * u * u; default: return rt + (rb - rt) * Math.sin(Math.PI * 0.5 * Math.min(1, u * 1.15)) * (u > 0.87 ? 1 - (u - 0.87) * 1.2 : 1); } };
    const tex = (th, u) => p.tex === 'ondas' ? p.amp * 0.5 * (1 + Math.sin(p.nt * th)) : p.tex === 'nervios' ? p.amp * Math.pow(Math.max(0, Math.cos(p.nt * th / 2)), 8) : p.tex === 'espiral' ? p.amp * 0.5 * (1 + Math.sin(p.nt * th + u * Math.PI * 3)) : 0;
    const nu = p.tex === 'lisa' ? 128 : Math.max(128, p.nt * 10), nv = 90;
    const pt = (i, j, d) => { const th = i / nu * Math.PI * 2, u = j / (nv - 1), z = u * H, r = rad(z) + tex(th, u) - d; return [r * Math.cos(th), r * Math.sin(th), z]; };
    const shade = fixOrientation(sheetGeo(nu, nv, (i, j) => pt(i, j, 0), (i, j) => pt(i, j, t), true));
    const dh = p.rosca === 'e27' ? 40.5 : p.rosca === 'e14' ? 28.5 : p.dh, ri = rad(0) - t / 2, ring = circleShape(0, 0, dh / 2 + 6); ring.holes.push(circleShape(0, 0, dh / 2, true));
    const geos = [shade, extrude([ring], 0, 2.4, 96)];
    if (ri > dh / 2 + 8) for (let k = 0; k < 3; k++) { const L = ri - dh / 2 - 4, s = extrude([rrShape(dh / 2 + 4 + L / 2, 0, L + 1, 6, 1)], 0, 2.4, 2); s.rotateZ(k * Math.PI * 2 / 3 + Math.PI / 6); geos.push(s); }
    const steep = p.forma === 'campana' && 2 * (rb - rt) / H > 1.2 ? ' La campana abre mucho al final: si se cae la pared, subí el alto o achicá el diámetro de abajo.' : '';
    return { parts: [part('Pantalla', merge(geos), p.c1, { smooth: true })], note: `Pantalla de ${p.db} mm × ${H} mm para ${p.rosca === 'otro' ? `agujero de ${dh} mm` : p.rosca.toUpperCase()}. Se imprime boca abajo: el aro del portalámparas va apoyado en la cama. Usa lámparas LED (no calientan).${steep}${bedWarn(p.db + 2 * (p.tex === 'lisa' ? 0 : p.amp))}` };
  }
});

/* ---------- SUJETAPÁGINAS ---------- */
tool({
  id: 'sujetapaginas', name: 'Sujetapáginas', cat: 'org', emo: '📖', grad: ['#e0c3fc', '#8ec5fc'], tags: ['Nuevo'],
  desc: 'Anillo para el pulgar que mantiene el libro abierto con una sola mano. Regalo ideal para quien lee mucho.',
  params: [
    P.num('dd', 'Diámetro del dedo (mm)', 22, 14, 32, 0.5), P.num('L', 'Largo (mm)', 80, 50, 120, 1), P.num('g', 'Grosor (mm)', 3, 2, 5, 0.2),
    P.hdr('Colores'), P.color('c1', 'Sujetapáginas', '#8e6bbf'),
  ],
  async build(p) {
    const L = p.L, r = p.dd / 2, wh = Math.max(r + 3, L * 0.13);
    const F = mmField(-L / 2 - 1, -wh - 1, L / 2 + 1, wh + 1, x => {
      for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * L / 4, 0, L / 4, wh * 0.75, 0, 0, 7); x.fill(); }
      x.beginPath(); x.arc(0, 0, r + 3, 0, 7); x.fill(); CUT(x); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
    });
    return { parts: [part('Sujetapáginas', mmGeo(F, null, 0, p.g), p.c1)], note: `Sujetapáginas de ${L} mm para un dedo de ${p.dd} mm. Se pasa el pulgar por el agujero y las alas sostienen las páginas.` };
  }
});

/* ---------- PALETA DE PINTOR ---------- */
tool({
  id: 'paleta', name: 'Paletas de pintor', cat: 'org', emo: '🎨', grad: ['#ff9a9e', '#fad0c4'], tags: ['Nuevo'],
  desc: 'Paleta para pintura con agujero para el pulgar y pocitos para los colores. Sirve para acrílico, témpera y para pintar miniaturas.',
  params: [
    P.num('L', 'Largo (mm)', 200, 100, 215, 1), P.num('A', 'Ancho (mm)', 150, 80, 200, 1), P.num('n', 'Cantidad de pocitos', 6, 0, 12, 1), P.num('dp', 'Diámetro de los pocitos (mm)', 26, 12, 40, 1),
    P.num('dd', 'Diámetro del agujero del pulgar (mm)', 26, 18, 36, 0.5), P.num('g', 'Grosor (mm)', 2.4, 1.6, 4, 0.2),
    P.hdr('Colores'), P.color('c1', 'Paleta', '#f5f0e6'),
  ],
  async build(p) {
    const L = p.L, A = p.A, th = [-L * 0.26, -A * 0.12], B = [-L / 2 - 1, -A / 2 - 1, L / 2 + 1, A / 2 + 1];
    const wells = []; for (let k = 0; k < p.n; k++) { const a = Math.PI * (0.62 - 0.95 * k / Math.max(1, p.n - 1)); wells.push([Math.cos(a) * (L / 2 - p.dp * 0.75), Math.sin(a) * (A / 2 - p.dp * 0.75)]); }
    const F = mmField(...B, x => { x.beginPath(); x.ellipse(0, 0, L / 2, A / 2, 0, 0, 7); x.fill(); CUT(x); x.beginPath(); x.arc(...th, p.dd / 2, 0, 7); x.fill(); x.beginPath(); x.arc(-L / 2, -A * 0.3, A * 0.15, 0, 7); x.fill(); }, 8);
    const Wf = mmField(...B, x => { x.lineWidth = 2.4; for (const [cx, cy] of wells) { x.beginPath(); x.arc(cx, cy, p.dp / 2 + 1.2, 0, 7); x.stroke(); } x.beginPath(); x.arc(...th, p.dd / 2 + 1.5, 0, 7); x.stroke(); }, 8);
    return { parts: [part('Paleta', merge([mmGeo(F, null, 0, p.g), mmGeo(Wf, R.inter(Wf.f, F.f), p.g - 0.01, 4)]), p.c1)], note: `Paleta de ${L} × ${A} mm con ${p.n} pocitos. Se imprime plana, sin soportes. Para limpiarla fácil, pintala con una mano de barniz o usa PETG.${bedWarn(L, A)}` };
  }
});

/* ---------- PATENTE DECORATIVA ---------- */
tool({
  id: 'patente', name: 'Patentes decorativas', cat: 'deco', emo: '🚗', grad: ['#1e3c72', '#f5f5f5'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Patentes en miniatura estilo Mercosur o del modelo viejo, con tu texto: para bicicletas, cuartos, autitos a pedal o de regalo.',
  params: [
    P.seg('estilo', 'Estilo', 'nueva', [['nueva', 'Nueva (franja azul)'], ['vieja', 'Vieja (fondo negro)']]),
    P.text('texto', 'Texto', 'AB 123 CD'), P.text('franja', 'Texto de la franja', 'ARGENTINA', { if: p => p.estilo === 'nueva' }),
    P.font('font', 'Tipografía', 'Bebas Neue'), P.num('W', 'Ancho (mm)', 150, 60, 215, 1), P.chk('agujeros', 'Agujeros para atornillar', true),
    P.hdr('Colores'), P.color('cb', 'Fondo', '#f7f7f7', { if: p => p.estilo === 'nueva' }), P.color('cf', 'Franja', '#1d4f91', { if: p => p.estilo === 'nueva' }),
    P.color('ct', 'Letras y borde', '#111111'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const W = p.W, H = W * 0.325, nueva = p.estilo === 'nueva', bh = H * 0.2, B = [-W / 2 - 1, -H / 2 - 1, W / 2 + 1, H / 2 + 1];
    const holes = x => { if (!p.agujeros) return; CUT(x); for (const s of [-1, 1]) { x.beginPath(); x.arc(s * W * 0.38, nueva ? H / 2 - bh / 2 : H * 0.36, Math.max(1.6, W * 0.012), 0, 7); x.fill(); } };
    const base = mmField(...B, x => { x.beginPath(); x.roundRect(-W / 2, -H / 2, W, H, W * 0.03); x.fill(); holes(x); }, 8);
    const ink = mmField(...B, x => {
      x.lineWidth = W * 0.012; x.beginPath(); x.roundRect(-W / 2 + W * 0.02, -H / 2 + W * 0.02, W - W * 0.04, H - W * 0.04, W * 0.02); x.stroke();
      const cy = nueva ? -bh / 2 : 0; mmText(x, p.texto, p.font, fitText(p.texto, p.font, W * 0.84, (H - (nueva ? bh : 0)) * 0.62), 0, cy - H * 0.02); holes(x);
    }, 8);
    const g = 2, top = 0.8, parts = [];
    if (nueva) {
      const band = mmField(...B, x => { x.beginPath(); x.roundRect(-W / 2 + W * 0.03, H / 2 - W * 0.03 - bh, W - W * 0.06, bh, W * 0.01); x.fill(); CUT(x); mmText(x, p.franja, p.font, fitText(p.franja, p.font, W * 0.5, bh * 0.7), 0, H / 2 - W * 0.03 - bh / 2, false, '#000'); holes(x); }, 8);
      parts.push(part('Fondo', mmGeo(base, null, 0, g), p.cb), part('Franja', mmGeo(base, R.sub(band.f, ink.f), g - 0.01, top), p.cf));
    } else parts.push(part('Fondo', mmGeo(base, null, 0, g), '#151515'));
    parts.push(part('Letras y borde', mmGeo(base, R.inter(ink.f, base.f), g - 0.01, top), nueva ? p.ct : '#f2f2f2'));
    return { parts, note: `Patente de ${W} × ${H.toFixed(0)} mm. Es decorativa: no sirve como patente real. Con el CFS sale en ${nueva ? 3 : 2} colores; el cambio de color se hace en una sola capa.${bedWarn(W)}` };
  }
});

/* ============================== TANDA 2: MATE, CAJAS, ACCESIBILIDAD, LUZ Y CERÁMICA ============================== */
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* Reparte n puntos a lo largo de una polilínea [[r,z],...] según su largo */
function resamplePath(pts, n) {
  const d = [0]; for (let k = 1; k < pts.length; k++) d.push(d[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const out = [], T = d[d.length - 1]; let k = 1;
  for (let i = 0; i < n; i++) { const s = T * i / (n - 1); while (k < pts.length - 1 && d[k] < s) k++; const u = (s - d[k - 1]) / Math.max(1e-9, d[k] - d[k - 1]); out.push([lerp(pts[k - 1][0], pts[k][0], u), lerp(pts[k - 1][1], pts[k][1], u)]); }
  return out;
}
/* Vaso cerrado abajo: rf(z) es el radio exterior, tex(θ,z) suma relieve afuera */
function cupGeo(rf, H, t, gb, tex = null, nu = 128, nv = 120) {
  const O = [[0, 0]], I = [[0, gb]];
  for (let k = 0; k <= 200; k++) { const z = H * k / 200; O.push([rf(z), z]); if (z >= gb) I.push([Math.max(0.3, rf(z) - t), z]); }
  const o = resamplePath(O, nv), n = resamplePath(I, nv);
  const at = (q, i, ex) => { const th = i / nu * Math.PI * 2, r = q[0] + (ex && q[0] > 0.5 ? ex(th, q[1]) : 0); return [r * Math.cos(th), r * Math.sin(th), q[1]]; };
  return fixOrientation(sheetGeo(nu, nv, (i, j) => at(o[j], i, tex), (i, j) => at(n[j], i, null), true));
}
async function cylTextR(text, fam, size, rf, zc, depth) {
  const tg = await textGeo(text, fam, size, -0.8, depth + 0.8, { pxmm: 8 }); if (!tg) return null;
  const g = tesselate(tg, 1.2), a = g.attributes.position.array, R0 = rf(zc);
  for (let k = 0; k < a.length; k += 3) { const x = a[k], z = zc + a[k + 1], r = rf(z) + a[k + 2], ph = -Math.PI / 2 + x / R0; a[k] = r * Math.cos(ph); a[k + 1] = r * Math.sin(ph); a[k + 2] = z; }
  g.computeVertexNormals(); return g;
}
const boxGeo = (x0, y0, x1, y1, z0, z1) => extrude([polyShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])], z0, z1 - z0, 1);

/* ---------- VASOS Y FERNETEROS ---------- */
tool({
  id: 'vaso', name: 'Vasos y ferneteros', cat: 'deco', emo: '🥤', grad: ['#3a1c71', '#d76d77'], tags: ['Nuevo'],
  desc: 'Vasos, ferneteros y portalápices con facetas, ondas o nervios y tu nombre curvado alrededor. Elegís alto, boca y textura.',
  params: [
    P.num('alto', 'Alto (mm)', 150, 60, 210, 1), P.num('db', 'Diámetro de la base (mm)', 75, 40, 140, 1), P.num('dt', 'Diámetro de la boca (mm)', 95, 40, 160, 1),
    P.sel('tex', 'Textura', 'facetas', [['lisa', 'Lisa'], ['facetas', 'Facetas'], ['ondas', 'Ondas'], ['nervios', 'Nervios'], ['diamante', 'Diamante']]),
    P.num('nt', 'Cantidad de caras u ondas', 12, 5, 48, 1, { if: p => p.tex !== 'lisa' }), P.num('amp', 'Profundidad de la textura (mm)', 2, 0.5, 6, 0.25, { if: p => p.tex !== 'lisa' && p.tex !== 'facetas' }),
    P.num('pared', 'Grosor de pared (mm)', 2, 1.2, 4, 0.1), P.num('gbase', 'Grosor de la base (mm)', 2.4, 1.2, 5, 0.2),
    P.text('texto', 'Texto', 'Fernet con amigos'), P.font('font', 'Tipografía', 'Lobster'), P.num('tam', 'Alto del texto (mm)', 14, 5, 40, 0.5),
    P.hdr('Colores'), P.color('c1', 'Vaso', '#2d2d2d'), P.color('c2', 'Texto', '#e9c46a'),
  ],
  async build(p) {
    const H = p.alto, rb = p.db / 2, rt = p.dt / 2, rf = z => lerp(rb, rt, z / H), n = p.nt, A = p.amp;
    const tex = p.tex === 'lisa' ? null : (th, z) => {
      const w = sstep(1, 5, z) * sstep(H, H - 4, z), r = rf(z);
      if (p.tex === 'facetas') { const s = Math.PI * 2 / n, a = ((th % s) + s) % s - s / 2; return w * (r * Math.cos(Math.PI / n) / Math.cos(a) - r) - w * r * (1 - Math.cos(Math.PI / n)); }
      if (p.tex === 'ondas') return w * A * 0.5 * (1 + Math.sin(n * th + z / H * Math.PI * 2));
      if (p.tex === 'nervios') return w * A * Math.pow(Math.max(0, Math.cos(n * th / 2)), 6);
      return w * A * Math.abs(Math.sin(n * th / 2 + z / 12) * Math.sin(n * th / 2 - z / 12));
    };
    const parts = [part('Vaso', cupGeo(rf, H, p.pared, p.gbase, tex, p.tex === 'lisa' ? 128 : Math.max(144, n * 12), 140), p.c1, { smooth: true })];
    if (String(p.texto).trim()) { await ensureFont(p.font); const zc = H * 0.5, sz = Math.min(p.tam, fitText(p.texto, p.font, Math.PI * rf(zc) * 0.85, H * 0.4)); parts.push(part('Texto', await cylTextR(p.texto, p.font, sz, z => rf(z) + (tex ? A * 0.5 : 0), zc, 1), p.c2)); }
    return { parts, note: `Vaso de ${H} mm de alto y ${(Math.PI * ((rb + rt) / 2 - p.pared) ** 2 * (H - p.gbase) / 1000).toFixed(0)} cm³ aprox. Se imprime parado, sin soportes. Para tomar algo, imprimilo en PETG y no lo laves con agua caliente; el plástico impreso no es apto para lavavajillas.` };
  }
});

/* ---------- MATES PERSONALIZADOS ---------- */
tool({
  id: 'mate', name: 'Mates personalizados', cat: 'deco', emo: '🧉', grad: ['#a8e063', '#56ab2f'], tags: ['Nuevo'],
  desc: 'Mates tipo calabaza o camionero con nombre, escudo de texto o frase curvada alrededor. También sirven como funda para un vaso de acero o vidrio.',
  params: [
    P.seg('forma', 'Forma', 'calabaza', [['calabaza', 'Calabaza'], ['camionero', 'Camionero'], ['torpedo', 'Torpedo']]),
    P.num('alto', 'Alto (mm)', 95, 60, 140, 1), P.num('ancho', 'Ancho máximo (mm)', 82, 50, 120, 1), P.num('boca', 'Diámetro de la boca (mm)', 48, 25, 90, 0.5),
    P.num('pared', 'Grosor de pared (mm)', 2.4, 1.6, 5, 0.2),
    P.text('texto', 'Texto', 'Almix'), P.font('font', 'Tipografía', 'Pacifico'), P.num('tam', 'Alto del texto (mm)', 16, 5, 40, 0.5),
    P.hdr('Colores'), P.color('c1', 'Mate', '#6b4226'), P.color('c2', 'Texto', '#f4d35e'),
  ],
  async build(p) {
    const H = p.alto, Rb = p.ancho / 2, rm = p.boca / 2;
    const shapes = {
      calabaza: z => { const u = z / H, c = 0.42 * H, b = Rb * Math.sqrt(Math.max(0, 1 - ((z - c) / (Rb * 1.08)) ** 2)), nk = u > 0.5 ? rm * (1 + 0.1 * sstep(0.85, 1, u)) : 0; return Math.max(Math.max(b, nk), u < 0.04 ? Rb * 0.42 : 0, Rb * 0.42 * sstep(0.08, 0, u)); },
      camionero: z => { const u = z / H; return lerp(Rb * 0.78, Rb, sstep(0, 0.35, u)) - (Rb - rm) * sstep(0.55, 1, u) * 0.85 + 2 * sstep(0.93, 1, u); },
      torpedo: z => { const u = z / H; return lerp(Rb * 0.55, Rb, Math.sin(Math.PI * Math.min(1, u * 1.3) / 2)) * (1 - 0.0) - (Rb - rm) * sstep(0.6, 1, u); },
    };
    const rf = z => Math.max(rm * 0.6, shapes[p.forma](z));
    const parts = [part('Mate', cupGeo(rf, H, p.pared, 3, null, 128, 150), p.c1, { smooth: true })];
    if (String(p.texto).trim()) { await ensureFont(p.font); const zc = H * (p.forma === 'calabaza' ? 0.42 : 0.45), sz = Math.min(p.tam, fitText(p.texto, p.font, Math.PI * rf(zc) * 0.7, H * 0.3)); parts.push(part('Texto', await cylTextR(p.texto, p.font, sz, rf, zc, 1), p.c2)); }
    return { parts, note: `Mate de ${H} mm de alto y boca de ${p.boca} mm. Se imprime parado, sin soportes. El plástico impreso tiene poros: para cebar mate usa PETG y un vaso interior de acero o vidrio (medí su diámetro y ajustá la boca).` };
  }
});

/* ---------- CAJA CON TAPA CORREDIZA ---------- */
tool({
  id: 'corrediza', name: 'Cajas con tapa corrediza', cat: 'org', emo: '🗃️', grad: ['#e6dada', '#274046'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Cajas con tapa que se desliza por unas guías, para lápices, cartas, joyas, mazos o regalos. La tapa puede llevar un nombre en relieve.',
  params: [
    P.num('L', 'Largo exterior (mm)', 120, 40, 210, 1), P.num('W', 'Ancho exterior (mm)', 70, 30, 200, 1), P.num('H', 'Alto exterior (mm)', 40, 15, 150, 1),
    P.num('pared', 'Grosor de pared (mm)', 2.4, 2, 5, 0.2), P.num('gt', 'Grosor de la tapa (mm)', 2, 1.4, 4, 0.2), P.num('hol', 'Holgura (mm)', 0.3, 0.1, 0.8, 0.05),
    P.text('texto', 'Texto en la tapa', 'Lápices'), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c1', 'Caja', '#3c5a6b'), P.color('c3', 'Tapa', '#e9e2d0'), P.color('c2', 'Texto', '#3c5a6b'),
  ],
  async build(p) {
    const L = p.L, W = p.W, H = p.H, t = p.pared, gb = 2, lt = p.gt, cl = p.hol, d = Math.min(1.6, t - 1), zg = H - lt - 2 * cl - 1.2, x0 = -L / 2, x1 = L / 2, y0 = -W / 2, y1 = W / 2;
    const g = [boxGeo(x0, y0, x1, y1, 0, gb),
      boxGeo(x0, y0, x1, y0 + t, gb - 0.01, zg), boxGeo(x0, y1 - t, x1, y1, gb - 0.01, zg), boxGeo(x1 - t, y0, x1, y1, gb - 0.01, zg), boxGeo(x0, y0, x0 + t, y1, gb - 0.01, H),
      boxGeo(x0, y0, x1, y0 + t - d, zg - 0.01, H), boxGeo(x0, y1 - t + d, x1, y1, zg - 0.01, H),
      boxGeo(x0, y0, x1, y0 + t, H - 1.2, H), boxGeo(x0, y1 - t, x1, y1, H - 1.2, H)];
    const LL = L - t + d - cl, WW = W - 2 * (t - d) - 2 * cl, oy = W / 2 + 6 + WW / 2;
    const lid = [boxGeo(-LL / 2, oy - WW / 2, LL / 2, oy + WW / 2, 0, lt), boxGeo(LL / 2 - 8, oy - WW * 0.3, LL / 2 - 5, oy + WW * 0.3, lt - 0.01, lt + 1.2)];
    const parts = [part('Caja', merge(g), p.c1), part('Tapa', merge(lid), p.c3)];
    if (String(p.texto).trim()) { await ensureFont(p.font); const tg = await textGeo(p.texto, p.font, fitText(p.texto, p.font, LL * 0.7, WW * 0.5), lt - 0.01, 0.8); if (tg) { tg.translate(-4, oy, 0); parts.push(part('Texto', tg, p.c2)); } }
    return { parts, note: `Caja de ${L} × ${W} × ${H} mm. La tapa entra por el lado abierto y corre por las guías. Las guías tienen un voladizo chico que sale bien sin soportes. Si la tapa queda dura, subí la holgura.${bedWarn(L, W * 2 + 6)}` };
  }
});

/* ---------- GIRALLAVES ---------- */
tool({
  id: 'girallaves', name: 'Girallaves', cat: 'org', emo: '🔑', grad: ['#ffe259', '#ffa751'], tags: ['Nuevo', 'Accesibilidad'],
  desc: 'Mango grande para girar llaves con poca fuerza en las manos (artrosis, adultos mayores, chicos). La llave queda encerrada entre dos mitades con un tornillo.',
  params: [
    P.num('kw', 'Ancho de la cabeza de la llave (mm)', 24, 12, 40, 0.5), P.num('kh', 'Alto de la cabeza de la llave (mm)', 22, 10, 40, 0.5), P.num('kt', 'Grosor de la llave (mm)', 2.2, 1, 4, 0.1),
    P.num('bw', 'Ancho de la hoja de la llave (mm)', 8, 4, 15, 0.5), P.num('L', 'Largo del mango (mm)', 75, 50, 120, 1), P.num('A', 'Ancho del mango (mm)', 48, 30, 80, 1),
    P.num('tor', 'Diámetro del tornillo (mm)', 3.2, 2, 5, 0.1), P.text('texto', 'Texto', 'CASA'), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c1', 'Mango', '#f6a821'),
  ],
  async build(p) {
    const L = p.L, A = p.A, th = 5, pd = p.kt / 2 + 0.15, ky = L / 2 - p.kh / 2 - 6, B = [-A / 2 - 1, -L / 2 - 1, A / 2 + 1, L / 2 + 1];
    const half = mirror => {
      const sh = mmField(...B, x => { x.beginPath(); x.ellipse(0, 0, A / 2, L / 2, 0, 0, 7); x.fill(); CUT(x); x.beginPath(); x.arc(0, ky, p.tor / 2, 0, 7); x.fill(); x.beginPath(); x.ellipse(0, -L * 0.18, A * 0.18, L * 0.12, 0, 0, 7); x.fill(); }, 8);
      const pk = mmField(...B, x => { x.fillRect(-p.kw / 2 - 0.3, ky - p.kh / 2 - 0.3, p.kw + 0.6, p.kh + 0.6); x.fillRect(-p.bw / 2 - 0.3, ky, p.bw + 0.6, L); }, 8);
      return merge([mmGeo(sh, null, 0, th - pd), mmGeo(sh, R.sub(sh.f, pk.f), th - pd - 0.01, pd + 0.01)]);
    };
    const a = half(), b = half(); a.translate(-A / 2 - 4, 0, 0); b.translate(A / 2 + 4, 0, 0);
    const parts = [part('Mango', merge([a, b]), p.c1)];
    return { parts, note: `Se imprimen las dos mitades; la llave va en el hueco, con la hoja saliendo por arriba, y se cierra con un tornillo de ${p.tor} mm que pasa por el agujero de la llave (con tuerca). El hueco del medio es para agarrarlo mejor.` };
  }
});

/* ---------- ATRIL PARA CARTAS ---------- */
tool({
  id: 'atrilcartas', name: 'Atriles para cartas', cat: 'juegos', emo: '🃏', grad: ['#c31432', '#240b36'], tags: ['Nuevo', 'Accesibilidad'],
  desc: 'Atril para sostener las cartas sin tenerlas en la mano: ideal para chicos, personas mayores o con poca movilidad. Truco, chinchón, UNO.',
  params: [
    P.num('L', 'Largo (mm)', 180, 60, 215, 1), P.num('fil', 'Filas de cartas', 2, 1, 3, 1), P.num('ranura', 'Ancho de la ranura (mm)', 1.2, 0.6, 3, 0.1),
    P.num('ang', 'Inclinación (°)', 12, 0, 25, 1), P.num('alto', 'Alto (mm)', 28, 15, 45, 1),
    P.hdr('Colores'), P.color('c1', 'Atril', '#7a1f2b'),
  ],
  async build(p) {
    const n = p.fil, step = 16, D = 14 + n * step, H = p.alto, a = p.ang * Math.PI / 180;
    const F = mmField(-D / 2 - 1, -1, D / 2 + 1, H + 1, x => {
      x.beginPath(); x.moveTo(-D / 2, 0); x.lineTo(D / 2, 0); for (let k = n - 1; k >= 0; k--) { const yc = -D / 2 + 9 + k * step, zt = H * (0.55 + 0.45 * (k + 1) / n); x.lineTo(yc + 6, zt); x.lineTo(yc - 6, zt); } x.lineTo(-D / 2, H * 0.4); x.closePath(); x.fill();
      CUT(x); x.lineWidth = p.ranura; for (let k = 0; k < n; k++) { const yc = -D / 2 + 9 + k * step, zt = H * (0.55 + 0.45 * (k + 1) / n); x.beginPath(); x.moveTo(yc + Math.tan(a) * (zt + 2), zt + 2); x.lineTo(yc + Math.tan(a) * 4, 4 + 0 * zt); x.stroke(); }
    }, 10);
    const g = mmGeo(F, null, 0, p.L); g.applyMatrix4(YZ_TO_X()); g.translate(-p.L / 2, 0, 0);
    return { parts: [part('Atril', g, p.c1)], note: `Atril de ${p.L} mm con ${n} fila${n > 1 ? 's' : ''} de ranuras. Se imprime tal cual, sin soportes. Si las cartas quedan flojas, bajá el ancho de la ranura de a 0,1 mm.${bedWarn(p.L)}` };
  }
});

/* ---------- LÁMPARA DE LUNA ---------- */
tool({
  id: 'luna', name: 'Lámparas de Luna', cat: 'luz', emo: '🌕', grad: ['#232526', '#d7d2cc'], tags: ['Nuevo'],
  desc: 'Esfera litofanía con mares y cráteres que al encenderse por dentro parece la Luna. Cada número de semilla da una Luna distinta.',
  params: [
    P.num('d', 'Diámetro (mm)', 120, 60, 200, 1), P.num('ap', 'Agujero para la luz (mm)', 42, 20, 80, 1),
    P.num('tmin', 'Grosor mínimo (mm)', 0.8, 0.5, 1.5, 0.05), P.num('tmax', 'Grosor máximo (mm)', 2.6, 1.5, 4, 0.1),
    P.num('cr', 'Cantidad de cráteres', 140, 20, 400, 10), P.chk('mares', 'Mares oscuros', true), P.num('seed', 'Semilla', 7, 1, 999, 1),
    P.hdr('Colores'), P.color('c1', 'Luna', '#f2efe8'),
  ],
  async build(p) {
    const R0 = p.d / 2, ph0 = Math.asin(clamp(p.ap / p.d, 0.05, 0.9)), rnd = rng(p.seed);
    const uv = () => { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; };
    const mares = p.mares ? Array.from({ length: 7 }, () => ({ c: uv(), a: 0.25 + rnd() * 0.35 })) : [];
    const cr = Array.from({ length: p.cr }, () => { const s = Math.pow(rnd(), 2.2); return { c: uv(), a: 0.02 + s * 0.16 }; });
    const nu = 256, nv = 170, T = new Float32Array(nu * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const ph = lerp(ph0, Math.PI - 0.002, j / (nv - 1)), th = i / nu * Math.PI * 2, v = [Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), -Math.cos(ph)];
      let dk = 0.32 + 0.06 * Math.sin(v[0] * 23 + v[1] * 17) * Math.sin(v[2] * 19 - v[0] * 11);
      for (const m of mares) { const dd = Math.hypot(v[0] - m.c[0], v[1] - m.c[1], v[2] - m.c[2]); dk += 0.32 * Math.exp(-((dd / m.a) ** 2) * 2.2); }
      for (const c of cr) { const dd = Math.hypot(v[0] - c.c[0], v[1] - c.c[1], v[2] - c.c[2]); if (dd > c.a * 1.5) continue; const x = dd / c.a; if (x < 1) dk += 0.22 * (1 - x * x); dk -= 0.3 * Math.exp(-(((x - 1) / 0.13) ** 2)); }
      T[j * nu + i] = p.tmin + (p.tmax - p.tmin) * clamp(dk, 0, 1);
    }
    const P3 = (i, j, r) => { const ph = lerp(ph0, Math.PI - 0.002, j / (nv - 1)), th = i / nu * Math.PI * 2; return [r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), R0 * Math.cos(ph0) - r * Math.cos(ph) + (r - R0) * Math.cos(ph0)]; };
    const g = fixOrientation(sheetGeo(nu, nv, (i, j) => P3(i, j, R0), (i, j) => P3(i, j, R0 - T[j * nu + i]), true));
    const rb = R0 * Math.sin(ph0), ring = circleShape(0, 0, rb + 3); ring.holes.push(circleShape(0, 0, rb - p.tmax, true));
    return { parts: [part('Luna', merge([g, extrude([ring], 0, 1, 96)]), p.c1, { smooth: true, unlit: true })], note: `Luna de ${p.d} mm. Se imprime con el agujero apoyado en la cama, en PLA blanco, 100 % de relleno y sin soportes. Por dentro va una luz LED cálida (tira o lamparita chica). Probá otras semillas para cambiar el dibujo.` };
  }
});

/* ---------- RELOJ DE SOL ---------- */
tool({
  id: 'relojsol', name: 'Relojes de sol', cat: 'deco', emo: '☀️', grad: ['#f7971e', '#ffd200'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Reloj de sol de jardín calculado para tu latitud (hemisferio sur). Trae las horas marcadas y el gnomon con el ángulo justo.',
  params: [
    P.num('lat', 'Latitud sur (°)', 34.6, 20, 55, 0.1), P.note('Buenos Aires 34,6 · Córdoba 31,4 · Rosario 32,9 · Mendoza 32,9 · Bariloche 41,1 · Ushuaia 54,8'),
    P.num('D', 'Diámetro (mm)', 180, 100, 215, 1), P.num('g', 'Grosor (mm)', 4, 2.5, 8, 0.5), P.text('texto', 'Texto', 'Carpe diem'), P.font('font', 'Tipografía', 'Righteous'),
    P.hdr('Colores'), P.color('c1', 'Base', '#efe6d2'), P.color('c2', 'Horas', '#5b3a1e'), P.color('c3', 'Gnomon', '#5b3a1e'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const Rd = p.D / 2, la = p.lat * Math.PI / 180, yr = Rd * 0.55, B = [-Rd - 1, -Rd - 1, Rd + 1, Rd + 1];
    const base = mmField(...B, x => { x.beginPath(); x.arc(0, 0, Rd, 0, 7); x.fill(); }, 8);
    const ink = mmField(...B, x => {
      x.lineWidth = 1.4; x.lineCap = 'round';
      for (let h = 6; h <= 18; h++) {
        const th = Math.atan2(Math.sin(la) * Math.sin((h - 12) * Math.PI / 12), Math.cos((h - 12) * Math.PI / 12)), dx = Math.sin(th), dy = -Math.cos(th);
        const tEnd = t => { const b = 2 * yr * dy, c = yr * yr - t * t; return (-b + Math.sqrt(b * b - 4 * c)) / 2; }, t1 = tEnd(Rd - 14), t2 = tEnd(Rd - 6);
        x.beginPath(); x.moveTo(dx * 6, yr + dy * 6); x.lineTo(dx * t1, yr + dy * t1); x.stroke();
        mmText(x, String(h), p.font, Rd * 0.07, dx * t2, yr + dy * t2);
      }
      x.lineWidth = 1.2; x.beginPath(); x.arc(0, 0, Rd - 2.5, 0, 7); x.stroke();
      mmText(x, 'N', p.font, Rd * 0.09, 0, Rd - 10); mmText(x, p.texto, p.font, fitText(p.texto, p.font, Rd * 0.8, Rd * 0.12), 0, -Rd * 0.72);
    }, 8);
    const Lg = Rd * 0.95, gn = sideExtrude([[yr, p.g - 0.01], [yr - Lg, p.g - 0.01], [yr - Lg, p.g + Lg * Math.tan(la)]], 3, -1.5);
    return { parts: [part('Base', mmGeo(base, null, 0, p.g), p.c1), part('Horas', mmGeo(base, R.inter(ink.f, base.f), p.g - 0.01, 0.8, { minArea: 0.3 }), p.c2), part('Gnomon', gn, p.c3)],
      note: `Calculado para ${p.lat}° sur. Ponelo bien nivelado y con la "N" apuntando al norte geográfico (no al magnético: en Argentina la brújula se desvía varios grados). Marca la hora solar: en casi todo el país atrasa entre 40 minutos y 1 h 40 min respecto del reloj, según qué tan al oeste estés.` };
  }
});

/* ---------- RODILLO DE TEXTURAS (CERÁMICA) ---------- */
tool({
  id: 'rodillo', name: 'Rodillos de textura', cat: 'org', emo: '🏺', grad: ['#b79891', '#94716b'], tags: ['Nuevo'],
  desc: 'Rodillos para marcar texturas en arcilla, porcelana fría, masa o fondant: rombos, ondas, puntos, panal o líneas.',
  params: [
    P.sel('pat', 'Dibujo', 'rombos', [['rombos', 'Rombos'], ['ondas', 'Ondas'], ['puntos', 'Puntos'], ['panal', 'Panal'], ['lineas', 'Líneas cruzadas']]),
    P.num('d', 'Diámetro (mm)', 40, 20, 80, 1), P.num('L', 'Largo (mm)', 120, 30, 200, 1), P.num('esc', 'Tamaño del dibujo (mm)', 10, 4, 30, 0.5),
    P.num('prof', 'Profundidad (mm)', 1.5, 0.5, 4, 0.1), P.num('eje', 'Agujero para el eje (mm)', 8.4, 0, 20, 0.1),
    P.hdr('Colores'), P.color('c1', 'Rodillo', '#c9b8a8'),
  ],
  async build(p) {
    const R0 = p.d / 2, C = Math.PI * p.d, Pc = C / Math.max(2, Math.round(C / p.esc)), Pz = p.esc, H = p.L;
    const fr = v => v - Math.floor(v);
    const f = (s, z) => {
      const u = s / Pc, v = z / Pz;
      switch (p.pat) {
        case 'rombos': return sstep(0.62, 0.48, Math.abs(fr(u) - 0.5) + Math.abs(fr(v) - 0.5));
        case 'ondas': return 0.5 + 0.5 * Math.sin(2 * Math.PI * (v + 0.25 * Math.sin(2 * Math.PI * u)));
        case 'puntos': { const r1 = Math.hypot(fr(u) - 0.5, fr(v) - 0.5), r2 = Math.hypot(fr(u), fr(v + 0.5) - 0.5), r3 = Math.hypot(fr(u) - 1, fr(v + 0.5) - 0.5); return sstep(0.3, 0.2, Math.min(r1, r2, r3)); }
        case 'panal': { const a = Math.abs(Math.cos(Math.PI * (u + v))), b = Math.abs(Math.cos(Math.PI * (u - v))), c = Math.abs(Math.cos(Math.PI * 2 * u)); return sstep(0.25, 0.1, Math.min(a, b, c)); }
        default: return sstep(0.2, 0.08, Math.min(Math.abs(fr(u + v) - 0.5), Math.abs(fr(u - v) - 0.5)));
      }
    };
    const nu = Math.min(720, Math.round(C / 0.45)), nv = Math.min(500, Math.round(H / 0.45)) + 1, rh = p.eje > 0 ? p.eje / 2 : 0.5;
    const out = (i, j) => { const th = i / nu * Math.PI * 2, z = H * j / (nv - 1), w = sstep(2, 4, z) * sstep(H - 2, H - 4, z), r = R0 + p.prof * w * f(th * R0, z); return [r * Math.cos(th), r * Math.sin(th), z]; };
    const inn = (i, j) => { const th = i / nu * Math.PI * 2, z = H * j / (nv - 1); return [rh * Math.cos(th), rh * Math.sin(th), z]; };
    return { parts: [part('Rodillo', fixOrientation(sheetGeo(nu, nv, out, inn, true)), p.c1, { smooth: true })], note: `Rodillo de ${p.d} × ${p.L} mm. Se imprime parado, sin soportes. Por el agujero va un palito de madera o una varilla de ${p.eje} mm como mango. Para que la arcilla no se pegue, espolvoreá un poco de maicena.` };
  }
});

/* ---------- HERRAMIENTAS DE ALFARERÍA ---------- */
tool({
  id: 'alfareria', name: 'Herramientas de alfarería', cat: 'org', emo: '🫖', grad: ['#d1913c', '#ffd194'], tags: ['Nuevo'],
  desc: 'Set de costillas y raspadores para modelar y alisar cerámica: riñón, dentada, media luna y recta con perfil curvo.',
  params: [
    P.chk('rinon', 'Costilla riñón', true), P.chk('dentada', 'Costilla dentada', true), P.chk('media', 'Raspador media luna', true), P.chk('perfil', 'Costilla de perfil', true),
    P.num('esc', 'Tamaño (%)', 100, 60, 140, 5), P.num('g', 'Grosor (mm)', 2, 1, 4, 0.1), P.text('texto', 'Iniciales grabadas', 'AL'), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c1', 'Herramientas', '#e07a5f'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const k = p.esc / 100, cw = 90 * k, ch = 60 * k, B = [-cw - 6, -ch - 6, cw + 6, ch + 6], hole = (x, cx, cy) => { CUT(x); x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fill(); INK(x); };
    const tools = [];
    if (p.rinon) tools.push((x, cx, cy) => { x.beginPath(); x.ellipse(cx, cy, cw * 0.45, ch * 0.4, 0, 0, 7); x.fill(); CUT(x); x.beginPath(); x.ellipse(cx, cy - ch * 0.62, cw * 0.35, ch * 0.32, 0, 0, 7); x.fill(); INK(x); hole(x, cx, cy + ch * 0.2); });
    if (p.dentada) tools.push((x, cx, cy) => { const w = cw * 0.9, h = ch * 0.55; x.beginPath(); x.moveTo(cx - w / 2, cy - h / 2); const nT = Math.round(w / 4); for (let i = 0; i < nT; i++) { x.lineTo(cx - w / 2 + (i + 0.5) * w / nT, cy - h / 2 - 2.5); x.lineTo(cx - w / 2 + (i + 1) * w / nT, cy - h / 2); } x.quadraticCurveTo(cx + w / 2 + 6, cy + h / 2, cx, cy + h / 2 + 4); x.quadraticCurveTo(cx - w / 2 - 6, cy + h / 2, cx - w / 2, cy - h / 2); x.fill(); hole(x, cx, cy + h * 0.2); });
    if (p.media) tools.push((x, cx, cy) => { x.beginPath(); x.arc(cx, cy - ch * 0.3, cw * 0.45, 0, Math.PI); x.closePath(); x.fill(); hole(x, cx, cy); });
    if (p.perfil) tools.push((x, cx, cy) => { const w = cw * 0.9, h = ch * 0.7; x.beginPath(); x.moveTo(cx - w / 2, cy + h / 2); x.lineTo(cx + w / 2, cy + h / 2); x.lineTo(cx + w / 2, cy); x.bezierCurveTo(cx + w * 0.2, cy - h * 0.1, cx + w * 0.1, cy - h * 0.7, cx - w * 0.15, cy - h * 0.4); x.quadraticCurveTo(cx - w * 0.35, cy - h * 0.2, cx - w / 2, cy - h / 2); x.closePath(); x.fill(); hole(x, cx + w * 0.3, cy + h * 0.3); });
    if (!tools.length) return { parts: [], note: 'Elegí al menos una herramienta.' };
    const pos = [[-cw / 2 - 3, ch / 2 + 3], [cw / 2 + 3, ch / 2 + 3], [-cw / 2 - 3, -ch / 2 - 3], [cw / 2 + 3, -ch / 2 - 3]];
    const F = mmField(...B, x => tools.forEach((fn, i) => { INK(x); fn(x, ...pos[i]); }), 8);
    let top = F.f;
    if (String(p.texto).trim()) { const T = mmField(...B, x => tools.forEach((_, i) => mmText(x, p.texto, p.font, 9 * k, pos[i][0] - cw * 0.18, pos[i][1] + ch * 0.02)), 8); top = R.sub(F.f, T.f); }
    const parts = [part('Herramientas', merge([mmGeo(F, null, 0, p.g - 0.5), mmGeo(F, top, p.g - 0.51, 0.51)]), p.c1)];
    return { parts, note: `Set de ${tools.length} herramienta${tools.length > 1 ? 's' : ''}. Se imprimen planas. En PETG o TPU 95A quedan flexibles como las de verdad; en PLA son más rígidas.` };
  }
});

/* ============================== TANDA 3: COCINA, ESCRITORIO Y NEGOCIO ============================== */
/* ---------- TARJETERO ---------- */
tool({
  id: 'tarjetero', name: 'Tarjeteros', cat: 'negocio', emo: '💳', grad: ['#1f4037', '#99f2c8'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Porta tarjetas de presentación para el mostrador o tarjetero para tarjetas de crédito, con tu marca en relieve al frente.',
  params: [
    P.seg('tipo', 'Tarjetas', 'presentacion', [['presentacion', 'De presentación (90×50)'], ['credito', 'De crédito (86×54)'], ['otra', 'Otra medida']]),
    P.num('tw', 'Ancho de la tarjeta (mm)', 90, 30, 150, 0.5, { if: p => p.tipo === 'otra' }), P.num('th', 'Alto de la tarjeta (mm)', 50, 20, 120, 0.5, { if: p => p.tipo === 'otra' }),
    P.num('cap', 'Espacio para tarjetas (mm de pila)', 15, 3, 50, 0.5), P.num('ang', 'Inclinación (°)', 15, 0, 30, 1, { if: p => p.tipo === 'presentacion' }),
    P.text('texto', 'Texto al frente', 'Almix 3D'), P.font('font', 'Tipografía', 'Righteous'),
    P.hdr('Colores'), P.color('c1', 'Tarjetero', '#1f4037'), P.color('c2', 'Texto', '#99f2c8'),
  ],
  async build(p) {
    const [cw, ch] = p.tipo === 'credito' ? [85.6, 54] : p.tipo === 'otra' ? [p.tw, p.th] : [90, 50], t = 2.4, gb = 2.4, W = cw + 1.2 + 2 * t, D = p.cap + 2 * t, parts = [];
    if (p.tipo === 'presentacion') {
      const a = p.ang * Math.PI / 180, hb = ch * 0.55, hf = ch * 0.3, pr = [[-D / 2, 0], [D / 2 + 6, 0], [D / 2 + 6, gb]];
      const F = mmField(-D / 2 - 2, -1, D / 2 + 10 + hb * Math.sin(a), hb + 4, x => {
        x.beginPath(); x.moveTo(-D / 2 - 1, 0); x.lineTo(D / 2 + 9, 0); x.lineTo(D / 2 + 9, gb); x.lineTo(D / 2 + t + Math.tan(a) * gb, gb); x.lineTo(D / 2 + t + Math.tan(a) * hb, hb); x.lineTo(D / 2 + Math.tan(a) * hb, hb); x.lineTo(D / 2 + Math.tan(a) * gb, gb + 0.01);
        x.lineTo(-D / 2 + t + Math.tan(a) * gb, gb); x.lineTo(-D / 2 + t + Math.tan(a) * hf, hf); x.lineTo(-D / 2 + Math.tan(a) * hf, hf); x.closePath(); x.fill();
      }, 10);
      const g = mmGeo(F, null, -W / 2, W); g.applyMatrix4(YZ_TO_X()); void pr;
      parts.push(part('Tarjetero', g, p.c1));
      if (String(p.texto).trim()) { await ensureFont(p.font); const sz = fitText(p.texto, p.font, W * 0.8, hf * 0.6), tg = await frontText(p.texto, p.font, sz, 0.8, 0, -D / 2, hf / 2); if (tg) { tg.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, Math.tan(a))); parts.push(part('Texto', tg, p.c2)); } }
      return { parts, note: `Porta tarjetas para ${p.cap} mm de tarjetas (unas ${Math.round(p.cap / 0.35)}). Se imprime acostado de costado, sin soportes.` };
    }
    const H = ch * 0.75, nt = 30;
    const g = merge([boxGeo(-W / 2, -D / 2, W / 2, D / 2, 0, gb), boxGeo(-W / 2, D / 2 - t, W / 2, D / 2, gb - 0.01, H), boxGeo(-W / 2, -D / 2, -W / 2 + t, D / 2, gb - 0.01, H), boxGeo(W / 2 - t, -D / 2, W / 2, D / 2, gb - 0.01, H),
      boxGeo(-W / 2, -D / 2, -nt / 2, -D / 2 + t, gb - 0.01, H), boxGeo(nt / 2, -D / 2, W / 2, -D / 2 + t, gb - 0.01, H), boxGeo(-nt / 2, -D / 2, nt / 2, -D / 2 + t, gb - 0.01, H * 0.35)]);
    parts.push(part('Tarjetero', g, p.c1));
    if (String(p.texto).trim()) { await ensureFont(p.font); parts.push(part('Texto', await frontText(p.texto, p.font, fitText(p.texto, p.font, (W - nt) / 2 - 6, H * 0.3), 0.8, -W / 4 - nt / 4, -D / 2, H * 0.6), p.c2)); }
    return { parts, note: `Tarjetero de ${W.toFixed(0)} × ${D.toFixed(0)} × ${H.toFixed(0)} mm. El hueco del frente es para sacar las tarjetas con el dedo. Sin soportes.` };
  }
});

/* ---------- ORGANIZADOR DE CAJONES ---------- */
tool({
  id: 'cajonera', name: 'Organizadores de cajón', cat: 'org', emo: '🗄️', grad: ['#757f9a', '#d7dde8'], tags: ['Nuevo'],
  desc: 'Bandejas con divisiones a la medida exacta de tu cajón: cubiertos, maquillaje, herramientas o tornillos. Si el cajón es grande, se arma en módulos.',
  params: [
    P.num('W', 'Ancho (mm)', 200, 40, 215, 1), P.num('D', 'Profundidad (mm)', 150, 40, 215, 1), P.num('H', 'Alto (mm)', 45, 15, 120, 1),
    P.num('cols', 'Columnas', 3, 1, 8, 1), P.num('rows', 'Filas', 2, 1, 8, 1), P.chk('larga', 'Primera columna entera (para cubiertos largos)', false),
    P.num('pared', 'Grosor de pared (mm)', 1.6, 1.2, 3, 0.1), P.num('div', 'Alto de las divisiones (%)', 100, 40, 100, 5),
    P.hdr('Colores'), P.color('c1', 'Organizador', '#e9edf2'),
  ],
  async build(p) {
    const W = p.W, D = p.D, H = p.H, t = p.pared, gb = 1.6, hd = gb + (H - gb) * p.div / 100, ring = rrShape(0, 0, W, D, 3); ring.holes.push(rrHole(0, 0, W - 2 * t, D - 2 * t, Math.max(0.5, 3 - t)));
    const g = [extrude([rrShape(0, 0, W, D, 3)], 0, gb, 8), extrude([ring], gb - 0.01, H - gb + 0.01, 8)], cw = (W - 2 * t) / p.cols, rh = (D - 2 * t) / p.rows;
    for (let i = 1; i < p.cols; i++) { const x = -W / 2 + t + i * cw; g.push(boxGeo(x - t / 2, -D / 2 + t / 2, x + t / 2, D / 2 - t / 2, gb - 0.01, hd)); }
    for (let j = 1; j < p.rows; j++) { const y = -D / 2 + t + j * rh, xa = p.larga && p.cols > 1 ? -W / 2 + t + cw : -W / 2 + t / 2; g.push(boxGeo(xa, y - t / 2, W / 2 - t / 2, y + t / 2, gb - 0.01, hd)); }
    return { parts: [part('Organizador', merge(g), p.c1)], note: `Organizador de ${W} × ${D} × ${H} mm con ${p.cols * p.rows} compartimentos. Medí el cajón por dentro y restale 2 mm. Si el cajón es más grande que la cama, armalo en varios módulos.` };
  }
});

/* ---------- ABRE FRASCOS Y BOTELLAS ---------- */
tool({
  id: 'abrefrascos', name: 'Abre frascos y botellas', cat: 'org', emo: '🫙', grad: ['#ee9ca7', '#ffdde1'], tags: ['Nuevo', 'Accesibilidad'],
  desc: 'Abridor en V con dientes que agarra tapas de todos los tamaños, con destapador de botellas en el mango. Ideal para manos con poca fuerza.',
  params: [
    P.num('dmax', 'Tapa más grande (mm)', 90, 50, 130, 1), P.num('dmin', 'Tapa más chica (mm)', 25, 15, 50, 1), P.num('L', 'Largo total (mm)', 200, 120, 215, 1), P.num('g', 'Grosor (mm)', 8, 5, 14, 0.5),
    P.chk('dest', 'Destapador de botellas', true), P.text('texto', 'Texto', 'Cocina'), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c1', 'Abridor', '#e05a6b'),
  ],
  async build(p) {
    const R0 = p.dmax / 2 + 18, L = p.L, hx = -L / 2 + R0, B = [-L / 2 - 1, -R0 - 1, L / 2 + 1, R0 + 1], mouth = hx - R0 - 2, apex = hx + R0 * 0.45, half = p.dmax / 2, hm = p.dmin * 0.2;
    await ensureFont(p.font);
    const F = mmField(...B, x => {
      x.beginPath(); x.arc(hx, 0, R0, 0, 7); x.fill(); x.beginPath(); x.roundRect(hx, -14, L / 2 - hx, 28, 14); x.fill(); CUT(x);
      x.beginPath(); x.moveTo(mouth, half); x.lineTo(apex, hm); x.lineTo(apex, -hm); x.lineTo(mouth, -half); x.closePath(); x.fill();
      if (p.dest) { x.beginPath(); x.roundRect(L / 2 - 36, -8, 24, 16, 8); x.fill(); INK(x); x.fillRect(L / 2 - 36, 6, 10, 2.5); CUT(x); }
      mmText(x, p.texto, p.font, fitText(p.texto, p.font, L / 2 - hx - (p.dest ? 50 : 20), 10), (hx + R0 * 0.2 + L / 2 - (p.dest ? 40 : 10)) / 2, 0, false, '#000');
    }, 8);
    const teeth = mmField(...B, x => { for (const s of [-1, 1]) for (let k = 1; k < 12; k++) { const u = k / 12, px = lerp(mouth, apex, u), py = s * lerp(half, hm, u); x.beginPath(); x.moveTo(px - 2.2, py + s * 0.6); x.lineTo(px + 2.2, py + s * 0.6); x.lineTo(px, py - s * 2); x.closePath(); x.fill(); } }, 8);
    const head = mmField(...B, x => { x.beginPath(); x.arc(hx, 0, R0, 0, 7); x.fill(); }, 8);
    const body = R.union(F.f, R.inter(teeth.f, head.f));
    return { parts: [part('Abridor', mmGeo(F, body, 0, p.g), p.c1)], note: `Abridor para tapas de ${p.dmin} a ${p.dmax} mm. Se apoya la tapa en la V hasta que trabe y se gira el frasco. Imprimilo con 4 perímetros y 30 % de relleno para que no se doble.` };
  }
});

/* ---------- ADAPTADOR DE MANGUERA ---------- */
tool({
  id: 'manguera', name: 'Adaptadores de manguera', cat: 'org', emo: '🚿', grad: ['#4facfe', '#00f2fe'], tags: ['Nuevo'],
  desc: 'Adaptadores y reducciones con espiga para unir mangueras de distinto diámetro: riego, acuarios, aspiradoras o compresores.',
  params: [
    P.num('d1', 'Diámetro interior de la manguera 1 (mm)', 16, 3, 60, 0.5), P.num('d2', 'Diámetro interior de la manguera 2 (mm)', 12, 3, 60, 0.5),
    P.num('lg', 'Largo de cada espiga (mm)', 25, 10, 60, 1), P.num('pared', 'Grosor de pared (mm)', 1.6, 1, 4, 0.1), P.chk('espiga', 'Espigas con dientes (agarran mejor)', true),
    P.hdr('Colores'), P.color('c1', 'Adaptador', '#3a7bd5'),
  ],
  async build(p) {
    const r1 = p.d1 / 2, r2 = p.d2 / 2, t = p.pared, lg = p.lg, rc = Math.max(r1, r2) + 3, hc = 6, O = [];
    const barb = (r, z0, z1, up) => { const n = p.espiga ? Math.max(2, Math.floor((z1 - z0) / 6)) : 1, s = (z1 - z0) / n; for (let k = 0; k < n; k++) { const a = z0 + k * s, b = a + s; if (p.espiga) up ? O.push([r * 1.12, a + 0.01], [r * 0.97, b]) : O.push([r * 0.97, a + 0.01], [r * 1.12, b]); else O.push([r, a + 0.01], [r, b]); } };
    O.push([r1 * 0.97, 0]); barb(r1, 0, lg, false); O.push([rc, lg], [rc, lg + hc]); barb(r2, lg + hc, 2 * lg + hc, true); O.push([r2 * 0.97, 2 * lg + hc]);
    const H = 2 * lg + hc, ri = z => z < lg + hc / 2 ? Math.max(1, r1 * 0.97 - t) : Math.max(1, r2 * 0.97 - t);
    const prof = [...O, [ri(H), H], [ri(lg + hc * 0.5 + 0.01), lg + hc * 0.5 + 0.01], [ri(lg + hc * 0.5 - 0.01), lg + hc * 0.5 - 0.01], [ri(0), 0], O[0]].map(q => new THREE.Vector2(q[0], q[1]));
    const g = new THREE.LatheGeometry(prof, 64); g.deleteAttribute('uv'); g.rotateX(Math.PI / 2); fixOrientation(g);
    return { parts: [part('Adaptador', g, p.c1, { smooth: true })], note: `Reducción de ${p.d1} a ${p.d2} mm. Se imprime parado, sin soportes. Para agua usa PETG y ajustá con abrazaderas. Si las espigas quedan muy justas, bajá el diámetro 0,5 mm.` };
  }
});

/* ---------- COLADORES ---------- */
tool({
  id: 'colador', name: 'Coladores y rejillas', cat: 'org', emo: '🥣', grad: ['#c9d6ff', '#e2e2e2'], tags: ['Nuevo'],
  desc: 'Rejillas para la pileta de la cocina o el baño, filtros para la ducha y coladores chicos para té. Elegís diámetro, agujeros y borde.',
  params: [
    P.num('d', 'Diámetro (mm)', 80, 30, 200, 1), P.num('h', 'Profundidad (mm)', 12, 0, 60, 1), P.num('ag', 'Diámetro de los agujeros (mm)', 2.5, 1, 8, 0.1), P.num('sep', 'Separación de los agujeros (mm)', 5, 2.5, 15, 0.5),
    P.num('ala', 'Ala del borde (mm)', 6, 0, 20, 0.5), P.chk('manija', 'Perilla para sacarlo', true), P.num('g', 'Grosor (mm)', 1.6, 1, 4, 0.1),
    P.hdr('Colores'), P.color('c1', 'Colador', '#9aa5b1'),
  ],
  async build(p) {
    const R0 = p.d / 2, t = p.g, B = [-R0 - p.ala - 1, -R0 - p.ala - 1, R0 + p.ala + 1, R0 + p.ala + 1];
    const F = mmField(...B, x => { x.beginPath(); x.arc(0, 0, R0, 0, 7); x.fill(); CUT(x); const s = p.sep, rr = R0 - 3 - p.ag; for (let j = -Math.ceil(rr / s); j <= rr / s; j++) for (let i = -Math.ceil(rr / s) - 1; i <= rr / s + 1; i++) { const cx = (i + (j % 2 ? 0.5 : 0)) * s, cy = j * s * 0.866; if (Math.hypot(cx, cy) < rr && (!p.manija || Math.hypot(cx, cy) > 8)) { x.beginPath(); x.arc(cx, cy, p.ag / 2, 0, 7); x.fill(); } } }, 10);
    const g = [mmGeo(F, null, 0, t)];
    if (p.h > 0) { const ring = circleShape(0, 0, R0); ring.holes.push(circleShape(0, 0, R0 - t, true)); g.push(extrude([ring], t - 0.01, p.h, 96)); }
    if (p.ala > 0) { const fl = circleShape(0, 0, R0 + p.ala); fl.holes.push(circleShape(0, 0, R0 - t, true)); g.push(extrude([fl], Math.max(0, p.h + t - t), t, 96)); }
    if (p.manija) { const kn = new THREE.CylinderGeometry(4, 5, p.h + 10, 32); kn.deleteAttribute('uv'); kn.rotateX(Math.PI / 2); kn.translate(0, 0, (p.h + 10) / 2 + t - 0.01); g.push(kn); }
    return { parts: [part('Colador', merge(g), p.c1)], note: `Colador de ${p.d} mm. Se imprime con la base en la cama, sin soportes. Para cocina usa PETG. Si los agujeros salen tapados, subí el diámetro o usa una boquilla de 0,4 mm con 0,2 mm de capa.` };
  }
});

/* ---------- PROYECTOR DE SOMBRAS (VELADOR DE ESTRELLAS) ---------- */
tool({
  id: 'proyector', name: 'Proyectores de sombras', cat: 'luz', emo: '✨', grad: ['#0f2027', '#2c5364'], tags: ['Nuevo'],
  desc: 'Velador cilíndrico calado que proyecta estrellas, corazones o lunas en las paredes. Va con una velita LED o una luz chica adentro.',
  params: [
    P.sel('motivo', 'Motivo', 'estrella', [['estrella', 'Estrellas'], ['corazon', 'Corazones'], ['luna', 'Lunas y estrellas'], ['mezcla', 'Mezcla']]),
    P.num('d', 'Diámetro (mm)', 90, 50, 180, 1), P.num('H', 'Alto (mm)', 110, 40, 200, 1), P.num('n', 'Cantidad de figuras', 45, 10, 150, 1), P.num('tam', 'Tamaño de las figuras (mm)', 10, 4, 25, 0.5),
    P.num('pared', 'Grosor de pared (mm)', 1.6, 1, 3, 0.1), P.num('seed', 'Semilla', 3, 1, 999, 1), P.text('texto', 'Nombre calado (opcional)', ''), P.font('font', 'Tipografía', 'Fredoka'),
    P.hdr('Colores'), P.color('c1', 'Velador', '#1d2b3a'),
  ],
  async build(p) {
    const R0 = p.d / 2, C = Math.PI * p.d, H = p.H, rnd = rng(p.seed), kinds = { estrella: ['estrella'], corazon: ['corazon'], luna: ['luna', 'estrella', 'estrella'], mezcla: ['estrella', 'corazon', 'luna'] }[p.motivo], items = [];
    for (let k = 0, tries = 0; k < p.n && tries < p.n * 40; tries++) { const s = p.tam * (0.6 + rnd() * 0.7), x = rnd() * C, y = 8 + s / 2 + rnd() * (H - 16 - s); if (items.some(o => Math.min(Math.abs(o.x - x), C - Math.abs(o.x - x)) < (o.s + s) * 0.6 && Math.abs(o.y - y) < (o.s + s) * 0.6)) continue; items.push({ x, y, s, k: kinds[Math.floor(rnd() * kinds.length)], r: rnd() * 6 }); k++; }
    if (String(p.texto).trim()) await ensureFont(p.font);
    const F = mmField(-0.6, 0, C + 0.6, H, x => {
      x.fillRect(-0.6, 0, C + 1.2, H); CUT(x);
      for (const o of items) for (const dx of [0, C, -C]) { x.save(); x.translate(o.x + dx, o.y); x.rotate(o.r); x.scale(1, -1); ORNAMENTS[o.k][1](x, 0, 0, o.s); x.restore(); }
      if (String(p.texto).trim()) { x.fillStyle = '#000'; mmText(x, p.texto, p.font, fitText(p.texto, p.font, C * 0.35, H * 0.25), C * 0.25, H / 2, false, '#000'); }
    }, 7);
    const flat = mmGeo(F, null, 0, p.pared), g = tesselate(flat, 2), a = g.attributes.position.array;
    for (let k = 0; k < a.length; k += 3) { const u = a[k], v = a[k + 1], w = a[k + 2], r = R0 - w, ph = u / R0; a[k] = r * Math.cos(ph); a[k + 1] = r * Math.sin(ph); a[k + 2] = v; }
    g.computeVertexNormals(); fixOrientation(g);
    const base = circleShape(0, 0, R0 - 0.2); base.holes.push(circleShape(0, 0, Math.min(20, R0 * 0.4), true));
    return { parts: [part('Velador', merge([g, extrude([base], 0, 2, 96)]), p.c1)], note: `Velador de ${p.d} × ${H} mm con ${items.length} figuras caladas. Se imprime parado, sin soportes. Por el agujero de la base entra una velita LED (nunca una vela de verdad). Las sombras se ven mejor con una luz chica y en un cuarto oscuro.` };
  }
});

/* ---------- SELLO SECO ---------- */
tool({
  id: 'selloseco', name: 'Sellos secos', cat: 'negocio', emo: '🔏', grad: ['#bdc3c7', '#2c3e50'], tags: ['Nuevo'],
  desc: 'Par de placas macho y hembra para marcar en relieve papel, tarjetas, invitaciones o etiquetas, sin tinta. Con tu logo de texto o iniciales.',
  params: [
    P.text('texto', 'Texto', 'Almix'), P.font('font', 'Tipografía', 'Great Vibes'), P.seg('forma', 'Forma', 'circulo', [['circulo', 'Círculo'], ['cuadrado', 'Cuadrado']]),
    P.chk('aro', 'Aro alrededor', true), P.num('d', 'Diámetro (mm)', 40, 20, 70, 1), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 1.5, 0.05), P.num('hol', 'Holgura de la hembra (mm)', 0.35, 0.15, 0.8, 0.05),
    P.hdr('Colores'), P.color('c1', 'Placas', '#2c3e50'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const D = p.d, r = D / 2, B = [-r - 1, -r - 1, r + 1, r + 1], plateDraw = x => { x.beginPath(); if (p.forma === 'circulo') x.arc(0, 0, r, 0, 7); else x.roundRect(-r, -r, D, D, 3); x.fill(); };
    const art = mirror => mmField(...B, x => { x.save(); if (mirror) x.scale(-1, 1); mmText(x, p.texto, p.font, fitText(p.texto, p.font, D * 0.7, D * 0.45), 0, 0); if (p.aro) { x.lineWidth = 1; x.beginPath(); if (p.forma === 'circulo') x.arc(0, 0, r - 3, 0, 7); else x.roundRect(-r + 3, -r + 3, D - 6, D - 6, 2); x.stroke(); } x.restore(); }, 12);
    const pl = mmField(...B, plateDraw, 12), m = art(false), f = art(true), fd = R.dilate(R.bin(f.f), f.w, f.h, p.hol * f.pxmm), gp = 3;
    const male = merge([mmGeo(pl, null, 0, gp), mmGeo(pl, R.inter(m.f, pl.f), gp - 0.01, p.rel, { minArea: 0.2 })]);
    const female = merge([mmGeo(pl, null, 0, gp - p.rel - 0.2), mmGeo(pl, R.sub(pl.f, fd), gp - p.rel - 0.21, p.rel + 0.21, { minArea: 0.2 })]);
    male.translate(-r - 4, 0, 0); female.translate(r + 4, 0, 0);
    return { parts: [part('Placas', merge([male, female]), p.c1)], note: `Placa macho (izquierda, con el texto en relieve) y hembra (derecha, con el texto hundido y espejado). Pegalas enfrentadas en una pinza o prensita: la macho abajo y la hembra arriba. Imprimí a 0,12 mm de capa para más detalle.` };
  }
});
