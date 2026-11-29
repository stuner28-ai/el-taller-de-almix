
/* ============================== HERRAMIENTAS (4) ============================== */
/* Permuta ejes de una geometría dibujada en el plano (y,z) y extruida en x */
const YZ_TO_X = () => new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
function sideExtrude(pts, width, x0 = 0) { const g = extrude([polyShape(pts)], 0, width, 4); g.applyMatrix4(YZ_TO_X()); g.translate(x0, 0, 0); return g; }
/* Texto vertical pegado a una cara frontal (mirando hacia -y) */
async function frontText(text, fam, size, depth, cx, yFace, cz) { const g = await textGeo(text, fam, size, -0.3, depth + 0.3); if (!g) return null; g.rotateX(Math.PI / 2); g.translate(cx, yFace, cz); return g; }

/* ---------- TROFEO ---------- */
tool({
  id: 'trofeo', name: 'Trofeos personalizados', cat: 'juegos', emo: '🏆', grad: ['#fff1a8', '#c9962b'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Trofeo con base escalonada, columna y copa, estrella o adorno arriba, y placa con texto al frente.',
  params: [
    P.sel('cima', 'Figura de arriba', 'copa', [['copa', 'Copa'], ['estrella', 'Estrella'], ['adorno', 'Adorno a elección'], ['texto', 'Número o texto']]),
    P.sel('adorno', 'Adorno', 'corazon', ORN_OPTS.filter(o => o[0] !== 'ninguno'), { if: p => p.cima === 'adorno' }), ADIMG(),
    P.text('cimaTxt', 'Número o texto de arriba', '1°', { if: p => p.cima === 'texto' }),
    P.text('placa', 'Texto de la placa', 'CAMPEÓN 2026'), P.font('font', 'Tipografía', 'Bebas Neue'),
    P.num('alto', 'Alto total (mm)', 150, 80, 250, 1), P.num('ancho', 'Ancho de la base (mm)', 70, 40, 140, 1),
    P.seg('columna', 'Columna', 'redonda', [['redonda', 'Redonda'], ['cuadrada', 'Cuadrada'], ['hexagonal', 'Hexagonal']]),
    P.hdr('Colores'), P.color('c1', 'Base', '#2b2d42'), P.color('c2', 'Columna y figura', '#e0b13a'), P.color('c3', 'Placa', '#ffffff'),
  ],
  async build(p) {
    const W = p.ancho, h1 = 14, h2 = 10, rest = p.alto - h1 - h2, colH = rest * 0.45, topH = rest * 0.55, cr = W * 0.08;
    const base = merge([extrude([rrShape(0, 0, W, W * 0.75, 4)], 0, h1, 8), extrude([rrShape(0, 0, W * 0.72, W * 0.54, 3)], h1 - 0.01, h2, 8)]);
    const z0 = h1 + h2 - 0.01, sides = { redonda: 40, cuadrada: 4, hexagonal: 6 }[p.columna];
    const col = sides === 40 ? extrude([circleShape(0, 0, cr)], z0, colH, 40) : extrude([polyShape(Array.from({ length: sides }, (_, k) => [cr * 1.2 * Math.cos(k * 2 * Math.PI / sides + Math.PI / 4), cr * 1.2 * Math.sin(k * 2 * Math.PI / sides + Math.PI / 4)]))], z0, colH);
    const zt = z0 + colH - 0.5, geos = [col];
    if (p.cima === 'copa') {
      const R1 = topH * 0.42, prof = [[0, 0], [cr * 1.6, 0], [cr * 1.6, 3], [cr * 0.7, 8], [cr * 0.7, topH * 0.3], [R1 * 0.7, topH * 0.45], [R1, topH * 0.75], [R1 * 1.05, topH], [R1 * 1.05 - 2.2, topH], [R1 - 2.2, topH * 0.77], [R1 * 0.7 - 2.2, topH * 0.5], [0, topH * 0.38]].map(q => new THREE.Vector2(q[0], q[1]));
      const g = new THREE.LatheGeometry(prof, 64); g.deleteAttribute('uv'); g.rotateX(Math.PI / 2); g.translate(0, 0, zt); fixOrientation(g); geos.push(g);
      for (const sx of [-1, 1]) { const t = new THREE.TorusGeometry(topH * 0.13, 2.2, 10, 24, Math.PI); t.deleteAttribute('uv'); t.rotateX(Math.PI / 2); t.rotateY(sx * Math.PI / 2); t.translate(sx * R1 * 0.95, 0, zt + topH * 0.62); geos.push(t); }
    } else {
      const s = topH * 0.9, px = 6, n = Math.ceil(s * 1.4 * px), f = drawField(n, n, x => {
        if (p.cima === 'estrella') { starPath(x, n / 2, n / 2, s * px * 0.5, s * px * 0.22); x.fill(); }
        else if (p.cima === 'adorno') ORNAMENTS[p.adorno][1](x, n / 2, n / 2, s * px);
        else drawText(x, p.cimaTxt || '1', p.font, s * px * 0.85, n / 2, n / 2);
      });
      const g = R.geo(f, n, n, px, -4, 8); if (g) { g.translate(-n / 2 / px, -n / 2 / px, 0); g.rotateX(Math.PI / 2); g.computeBoundingBox(); g.translate(0, 0, zt - g.boundingBox.min.z - 2); geos.push(g); }
    }
    const parts = [part('Base', base, p.c1), part('Columna y figura', merge(geos), p.c2)];
    if (p.placa.trim()) { await ensureFont(p.font); const pw = W * 0.85; const pl = merge([extrude([rrShape(0, 0, pw, h1 - 4, 1.5)], -0.01, 1.2, 4)]); pl.rotateX(Math.PI / 2); pl.translate(0, -W * 0.375 + 0.01, h1 / 2); const tg = await frontText(p.placa, p.font, Math.min(h1 - 6, fitText(p.placa, p.font, pw - 6, h1 - 6)), 0.8, 0, -W * 0.375 - 1.2, h1 / 2); parts.push(part('Placa', merge([pl, tg]), p.c3)); }
    return { parts, note: 'Imprime base, columna y figura por separado si tu impresora es de un color, y pégalas. La copa necesita soportes en árbol.' };
  }
});

/* ---------- SOPORTE PARA CELULAR / TABLET ---------- */
tool({
  id: 'soporte', name: 'Soporte para celular o tablet', cat: 'org', emo: '📱', grad: ['#d9e7ff', '#5b7bd5'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Soporte inclinado a medida con ranura para el grosor de tu equipo, hueco para el cable y nombre al frente.',
  params: [
    P.seg('equipo', 'Equipo', 'celular', [['celular', 'Celular'], ['tablet', 'Tablet']]),
    P.num('ancho', 'Ancho (mm)', 70, 30, 200, 1), P.num('angulo', 'Inclinación (°)', 65, 45, 80, 1), P.num('grosorEq', 'Grosor del equipo con funda (mm)', 11, 5, 25, 0.5),
    P.chk('cable', 'Hueco para el cable de carga', true),
    P.text('texto', 'Texto al frente', 'Almix'), P.font('font', 'Tipografía', 'Righteous'),
    P.hdr('Colores'), P.color('c1', 'Soporte', '#3a86ff'), P.color('c2', 'Texto', '#ffffff'),
  ],
  async build(p) {
    const tab = p.equipo === 'tablet', L = tab ? 110 : 80, H = tab ? 120 : 95, lip = tab ? 16 : 14, t = 5, g = p.grosorEq + 0.6, a = (90 - p.angulo) * Math.PI / 180, W = p.ancho;
    const bx = 5 + g, ex = bx + Math.sin(a) * H, ez = 5 + Math.cos(a) * H, nx = Math.cos(a) * t, nz = -Math.sin(a) * t;
    const profs = [[[0, 0], [L, 0], [L, 5], [0, 5]], [[0, 0], [5, 0], [5, lip], [0, lip]], [[bx, 2], [bx + nx, 2 + nz + 3], [ex + nx, ez + nz], [ex, ez]], [[bx + H * 0.45 * Math.sin(a) + nx, 5 + H * 0.45 * Math.cos(a)], [L, 2], [L, 5], [bx + H * 0.45 * Math.sin(a) + nx + 3, 5 + H * 0.45 * Math.cos(a) + 3]]];
    const geos = [];
    for (const pr of profs) { const pts = pr.map(([y, z]) => [y - L / 2, z]); if (p.cable && pr === profs[1]) { const half = (W - 14) / 2; geos.push(sideExtrude(pts, half, -W / 2), sideExtrude(pts, half, 7)); } else geos.push(sideExtrude(pts, W, -W / 2)); }
    const parts = [part('Soporte', merge(geos), p.c1)];
    if (p.texto.trim()) { await ensureFont(p.font); const tg = await frontText(p.texto, p.font, Math.min(lip - 5, fitText(p.texto, p.font, p.cable ? (W - 18) / 2 : W - 8, lip - 5)), 0.8, p.cable ? -W / 4 - 3.5 : 0, -L / 2, lip / 2); if (tg) parts.push(part('Texto', tg, p.c2)); }
    return { parts, note: 'Se imprime acostado de costado sin soportes si lo giras 90° en el laminador, o tal cual con soportes mínimos.' };
  }
});

/* ---------- CARTEL DE LETRAS CON LUZ LED ---------- */
tool({
  id: 'neon', name: 'Cartel con luz LED', cat: 'luz', emo: '🌟', grad: ['#ff9de2', '#5b2a86'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Letras tipo canal con paredes y tapa difusora para poner tira LED adentro. Para locales, eventos y habitaciones.',
  params: [
    P.text('texto', 'Texto', 'Almix'), P.font('font', 'Tipografía', 'Pacifico'), P.num('tam', 'Tamaño de letra (mm)', 55, 30, 200, 1),
    P.num('engrosar', 'Engrosar letras para la tira (mm)', 4, 0, 12, 0.5), P.num('pared', 'Pared (mm)', 1.6, 1, 3, 0.1), P.num('prof', 'Profundidad del canal (mm)', 18, 8, 40, 1),
    P.seg('fondo', 'Fondo', 'placa', [['placa', 'Placa trasera'], ['letras', 'Solo letras']]), P.num('margen', 'Margen de la placa (mm)', 10, 3, 40, 1, { if: p => p.fondo === 'placa' }),
    P.hdr('Colores'), P.color('c1', 'Paredes', '#222222'), P.color('c2', 'Tapa difusora (blanco o natural)', '#fff6fb'), P.color('c3', 'Placa trasera', '#111111', { if: p => p.fondo === 'placa' }),
  ],
  async build(p) {
    if (!p.texto.trim()) throw new Error('Escribe un texto'); await ensureFont(p.font);
    const m = measureText(p.texto, p.font, 100), Wmm = m.w / 100 * p.tam + 2 * (p.engrosar + p.margen + 10), Hmm = m.h / 100 * p.tam + 2 * (p.engrosar + p.margen + 10), pxmm = clamp(Math.sqrt(3e6 / (Wmm * Hmm)), 2, 8);
    const w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm), txt = drawField(w, h, x => drawText(x, p.texto, p.font, p.tam * pxmm, w / 2, h / 2));
    const inner = p.engrosar > 0 ? R.dilate(R.bin(txt), w, h, p.engrosar * pxmm) : txt, outer = R.dilate(R.bin(inner), w, h, p.pared * pxmm), wall = R.sub(outer, inner), back = 2.4;
    const parts = [];
    if (p.fondo === 'placa') { const bb = R.bbox(outer, w, h), mg = p.margen * pxmm; parts.push(part('Placa trasera', R.geo(drawField(w, h, x => { x.beginPath(); x.roundRect(bb.x0 - mg, bb.y0 - mg, bb.w + 2 * mg, bb.h + 2 * mg, 6 * pxmm); x.fill(); }), w, h, pxmm, 0, back), p.c3)); }
    else parts.push(part('Fondo de las letras', R.geo(outer, w, h, pxmm, 0, back), p.c3 || p.c1));
    parts.push(part('Paredes del canal', R.geo(wall, w, h, pxmm, back - 0.01, p.prof), p.c1));
    const cap = R.geo(R.dilate(R.bin(inner), w, h, 0.5), w, h, pxmm, 0, 1.6); if (cap) { cap.translate(0, -(R.bbox(outer, w, h).h / pxmm) - 12 - (p.fondo === 'placa' ? 2 * p.margen : 0), 0); parts.push(part('Tapa difusora (imprimir aparte)', cap, p.c2)); }
    return { parts, note: 'Imprime la tapa en PLA blanco o natural (2 capas) para que difunda la luz. Pega la tira LED en el fondo del canal y saca el cable por un agujero que perfores atrás.' };
  }
});

/* ---------- RELOJ DE PARED ---------- */
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
tool({
  id: 'reloj', name: 'Reloj de pared', cat: 'deco', emo: '🕰️', grad: ['#f5f0e6', '#8a6f4d'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Esfera de reloj personalizada con números, rayas o puntos, texto y agujero para la máquina de reloj estándar.',
  params: [
    P.sel('forma', 'Forma', 'circulo', [['circulo', 'Círculo'], ['hexagono', 'Hexágono'], ['cuadrado', 'Cuadrado redondeado'], ['insignia', 'Insignia ondulada']]),
    P.num('diam', 'Diámetro (mm)', 200, 100, 300, 1), P.sel('marcas', 'Marcas de las horas', 'arabes', [['arabes', 'Números 1–12'], ['romanos', 'Números romanos'], ['cuartos', 'Solo 12, 3, 6, 9'], ['rayas', 'Rayas'], ['puntos', 'Puntos']]),
    P.chk('minutos', 'Marcas de minutos', true), P.text('texto', 'Texto', 'El taller de Almix'), P.font('font', 'Tipografía', 'Montserrat'),
    P.num('eje', 'Agujero para el eje (mm)', 8, 5, 12, 0.5), P.num('gbase', 'Grosor (mm)', 4, 2.5, 8, 0.5), P.num('rel', 'Relieve (mm)', 1.2, 0.4, 3, 0.1),
    P.hdr('Colores'), P.color('c1', 'Esfera', '#f5f0e6'), P.color('c2', 'Números y marcas', '#2b2d42'),
  ],
  async build(p) {
    await ensureFont(p.font); const D = p.diam, pxmm = clamp(Math.sqrt(3e6 / (D * D)), 3, 8), n = Math.ceil((D + 4) * pxmm), c = n / 2, R0 = D / 2 * pxmm;
    const face = drawField(n, n, x => { if (p.forma === 'cuadrado') { x.beginPath(); x.roundRect(c - R0, c - R0, 2 * R0, 2 * R0, R0 * 0.18); x.fill(); } else medalShape(x, p.forma, c, c, R0); });
    const hole = drawField(n, n, x => { x.beginPath(); x.arc(c, c, (p.eje / 2 + 0.2) * pxmm, 0, 7); x.fill(); });
    const top = drawField(n, n, x => {
      const rN = R0 * 0.78, fs = R0 * 0.16;
      for (let k = 0; k < 12; k++) { const a = -Math.PI / 2 + k * Math.PI / 6, X = c + Math.cos(a) * rN, Y = c + Math.sin(a) * rN;
        if (p.marcas === 'rayas') { x.save(); x.translate(c + Math.cos(a) * R0 * 0.82, c + Math.sin(a) * R0 * 0.82); x.rotate(a); x.fillRect(-R0 * 0.07, -R0 * (k % 3 ? 0.012 : 0.022), R0 * 0.14, R0 * (k % 3 ? 0.024 : 0.044)); x.restore(); }
        else if (p.marcas === 'puntos') { x.beginPath(); x.arc(c + Math.cos(a) * R0 * 0.82, c + Math.sin(a) * R0 * 0.82, R0 * (k % 3 ? 0.025 : 0.045), 0, 7); x.fill(); }
        else if (p.marcas !== 'cuartos' || k % 3 === 0) drawText(x, p.marcas === 'romanos' ? ROMAN[k] : String(k || 12), p.font, fs * (p.marcas === 'romanos' ? 0.8 : 1), X, Y); }
      if (p.minutos) for (let k = 0; k < 60; k++) if (k % 5) { const a = k * Math.PI / 30; x.beginPath(); x.arc(c + Math.cos(a) * R0 * 0.93, c + Math.sin(a) * R0 * 0.93, Math.max(R0 * 0.008, 1.2 * pxmm / 2), 0, 7); x.fill(); }
      if (p.texto.trim()) drawText(x, p.texto, p.font, Math.min(R0 * 0.09, fitText(p.texto, p.font, D * 0.5, D * 0.08) * pxmm), c, c + R0 * 0.4);
    });
    return { parts: [part('Esfera', R.geo(R.sub(face, hole), n, n, pxmm, 0, p.gbase), p.c1), part('Números y marcas', R.geo(R.sub(R.inter(top, face), R.dilate(R.bin(hole), n, n, 4 * pxmm)), n, n, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c2)], note: `Usa una máquina de reloj de eje largo (agujero de ${p.eje} mm, esfera de ${p.gbase} mm de grosor). Si no entra en tu cama, baja el diámetro.` };
  }
});

/* ---------- ROMPECABEZAS DE FOTO ---------- */
tool({
  id: 'fotopuzzle', name: 'Rompecabezas de foto', cat: 'juegos', emo: '🧩', grad: ['#ffe0c2', '#d1683c'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Tu foto en piezas de rompecabezas encastrables: como litofanía (se ve a contraluz) o con la foto en relieve.',
  params: [
    P.img('img', 'Foto', 'scene'), P.seg('estilo', 'Estilo', 'lito', [['lito', 'Litofanía (a contraluz)'], ['relieve', 'Relieve']]),
    P.num('ancho', 'Ancho (mm)', 150, 60, 250, 1), P.num('cols', 'Columnas', 4, 2, 10, 1), P.num('filas', 'Filas', 3, 2, 10, 1), P.num('seed', 'Variación de cortes', 5, 1, 999, 1),
    P.num('tmin', 'Grosor mínimo (mm)', 1, 0.6, 3, 0.1), P.num('tmax', 'Grosor máximo (mm)', 3.2, 1.5, 6, 0.1), P.chk('separar', 'Mostrar piezas separadas', true), P.chk('luz', 'Vista con luz', true, { if: p => p.estilo === 'lito' }),
    P.hdr('Colores'), P.color('c1', 'Piezas A', '#f4efe6'), P.color('c2', 'Piezas B', '#eae2d3'),
  ],
  async build(p) {
    if (!p.img) throw new Error('Sube una foto');
    const res = 0.3, nu = Math.round(p.ancho / res) + 1, nv = Math.round((nu - 1) * p.img.height / p.img.width) + 1, cw = nu - 1, ch = nv - 1;
    const g = adjustGray(imageGray(p.img, nu, nv), { contrast: 1.1 }), lito = p.estilo === 'lito';
    const Z = k => { const j = Math.floor(k / nu), i = k % nu, v = g[(nv - 1 - j) * nu + i]; return lito ? p.tmin + (1 - v) * (p.tmax - p.tmin) : p.tmin + v * (p.tmax - p.tmin); };
    const C = p.cols, F = p.filas, pw = cw / C, ph = ch / F, r = rng(p.seed), vS = [], hS = [];
    for (let f = 0; f < F; f++) for (let c = 0; c < C - 1; c++) vS.push(r() < 0.5 ? 1 : -1); for (let f = 0; f < F - 1; f++) for (let c = 0; c < C; c++) hS.push(r() < 0.5 ? 1 : -1);
    const A = [], B = [], col = lito && p.luz ? k => lightCol(Z(k), p.tmin, p.tmax) : null;
    for (let f = 0; f < F; f++) for (let c = 0; c < C; c++) {
      const x0 = c * pw, y0 = f * ph, x1 = x0 + pw, y1 = y0 + ph, sT = f > 0 ? -hS[(f - 1) * C + c] : 0, sB = f < F - 1 ? hS[f * C + c] : 0, sL = c > 0 ? -vS[f * (C - 1) + c - 1] : 0, sR = c < C - 1 ? vS[f * (C - 1) + c] : 0;
      const [cv, x] = R.canvas(cw, ch); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(x0, y0); jigsawEdge(x, [x0, y0], [x1, y0], sT); jigsawEdge(x, [x1, y0], [x1, y1], sR); jigsawEdge(x, [x1, y1], [x0, y1], sB); jigsawEdge(x, [x0, y1], [x0, y0], sL); x.closePath(); x.fill(); x.strokeStyle = '#000'; x.lineWidth = Math.max(1, 0.35 / res); x.stroke();
      const fd = R.field(x), mask = new Uint8Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) mask[j * cw + i] = fd[(ch - 1 - j) * cw + i] > 0.5 ? 1 : 0;
      const geo = maskedHeightSolid(mask, nu, nv, res, Z, null, col); if (!geo) continue; if (p.separar) geo.translate(c * 5, -f * 5, 0); ((c + f) % 2 ? B : A).push(geo);
    }
    const mg = list => col ? mergeColored(list) : merge(list);
    return { parts: [part('Piezas A', mg(A), p.c1, { smooth: true, unlit: !!col }), part('Piezas B', mg(B), p.c2, { smooth: true, unlit: !!col })], note: lito ? 'Imprime en blanco al 100 % de relleno con la cara lisa sobre la cama. Arma el rompecabezas sobre una ventana o caja de luz.' : 'Imprime con capa fina para ver más detalle.' };
  }
});

/* ---------- PORTARRETRATOS CON CAJA DE LUZ ---------- */
tool({
  id: 'litobox', name: 'Portarretratos con luz', cat: 'luz', emo: '🖼️', grad: ['#fff4d6', '#d9a441'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Litofanía de tu foto que encastra sobre una caja con lugar para una luz LED a pilas o USB.',
  params: [
    P.img('img', 'Foto', 'scene'), P.num('ancho', 'Ancho de la foto (mm)', 120, 60, 200, 1),
    P.num('tmin', 'Grosor mínimo (mm)', 0.8, 0.4, 2, 0.1), P.num('tmax', 'Grosor máximo (mm)', 3, 1.5, 5, 0.1), P.num('altoCaja', 'Alto de la caja (mm)', 28, 18, 60, 1),
    P.text('texto', 'Texto en la caja', 'Nuestro lugar'), P.font('font', 'Tipografía', 'Dancing Script'), P.chk('luz', 'Vista con luz', true),
    P.hdr('Colores'), P.color('c1', 'Caja', '#3b2f2a'), P.color('c2', 'Texto', '#f2d38b'),
  ],
  async build(p) {
    const lt = TOOLS.find(t => t.id === 'litofania');
    const o = await lt.build({ img: p.img, forma: 'plana', silueta: 'rect', ancho: p.ancho, tmin: p.tmin, tmax: p.tmax, marco: 3, res: '0.3', brillo: 0, contraste: 1.1, suave: 0, invertir: false, luz: p.luz, soporte: false });
    const lit = o.parts[0]; lit.geo.computeBoundingBox(); const bb = lit.geo.boundingBox, W = p.ancho + 14, D = 34, H = p.altoCaja, w = 2.4, g = p.tmax + 0.5;
    lit.geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, H - 4 - bb.min.z);
    const ring = rrShape(0, 0, W, D, 4); ring.holes.push(rrHole(0, 0, W - 2 * w, D - 2 * w, 2));
    const top = rrShape(0, 0, W, D, 4); top.holes.push(rrHole(0, 0, p.ancho + 1, g, 0.3));
    const box = merge([extrude([ring], 0, H - 2.4, 8), extrude([top], H - 2.4 - 0.01, 2.4, 8)]);
    const parts = [part('Litofanía', lit.geo, '#f4efe6', { smooth: true, unlit: p.luz }), part('Caja (abierta abajo)', box, p.c1, { print: { infill: 15, walls: 3, brim: 0, pattern: 'gyroid' } })];
    if (p.texto.trim()) { await ensureFont(p.font); const tg = await frontText(p.texto, p.font, Math.min(H * 0.45, fitText(p.texto, p.font, W - 16, H * 0.5)), 0.8, 0, -D / 2, H * 0.45); if (tg) parts.push(part('Texto', tg, p.c2)); }
    return { parts, note: 'La caja queda abierta abajo: mete una luz LED a pilas o un "puck" USB y apoya la caja encima. La litofanía encastra en la ranura de arriba.' };
  }
});

/* ---------- RECUERDOS PARA EVENTOS ---------- */
tool({
  id: 'recuerdos', name: 'Recuerdos para eventos', cat: 'negocio', emo: '🎉', grad: ['#ffd3e8', '#b05c8a'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Souvenirs en lote para bodas, 15 años, bautismos y cumpleaños: un nombre por pieza más la frase del evento.',
  params: [
    P.area('nombres', 'Invitados (uno por línea)', 'Sofía\nMateo\nValentina\nLucas\nEmma\nBenjamín'), P.text('evento', 'Frase del evento', 'Boda Ana & Luis · 12.10.26'),
    P.font('font', 'Tipografía del nombre', 'Pacifico'), P.font('font2', 'Tipografía de la frase', 'Poppins'), P.num('tam', 'Tamaño del nombre (mm)', 13, 6, 30, 0.5),
    P.sel('adorno', 'Adorno', 'corazon', ORN_OPTS), P.sel('formaBase', 'Forma', 'redondeado', BASE_SHAPES), P.seg('uso', 'Uso', 'llavero', [['llavero', 'Llavero'], ['iman', 'Imán / marcasitio'], ['tarjeta', 'Tarjeta de mesa']]),
    P.num('gbase', 'Grosor (mm)', 3, 1.6, 6, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 3, 0.1),
    P.hdr('Colores'), P.color('c1', 'Base', '#ffffff'), P.color('c2', 'Texto', '#b05c8a'),
  ],
  async build(p) {
    const names = p.nombres.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 60); if (!names.length) throw new Error('Escribe al menos un invitado');
    await ensureFont(p.font); await ensureFont(p.font2);
    const bases = [], tops = [], zip = {}, P0 = printer().bed[0] - 10; let X = 0, Y = 0, rowH = 0;
    for (let i = 0; i < names.length; i++) {
      const n = names[i], mN = measureText(n, p.font, 100), es = p.tam * 0.42, mE = measureText(p.evento || ' ', p.font2, 100);
      const Wmm = Math.max(mN.w / 100 * p.tam, mE.w / 100 * es) + p.tam * 3.5 + 20, Hmm = mN.h / 100 * p.tam + es * 2 + p.tam * 1.5 + 20, pxmm = clamp(Math.sqrt(1.2e6 / (Wmm * Hmm)), 4, 10), w = Math.ceil(Wmm * pxmm), h = Math.ceil(Hmm * pxmm);
      const [c, x] = R.canvas(w, h); drawText(x, n, p.font, p.tam * pxmm, w / 2, h / 2 - es * 0.6 * pxmm); if (p.adorno !== 'ninguno') drawOrnament(x, p.adorno, 'izquierda', p.tam * 0.9 * pxmm);
      if (p.evento.trim()) { const b0 = R.bbox(R.field(x), w, h); drawText(x, p.evento, p.font2, es * pxmm, w / 2, b0.y1 + es * 1.1 * pxmm); }
      const top = R.field(x), bb = R.bbox(top, w, h); let base = p.formaBase === 'contorno' ? R.dilate(R.bin(top), w, h, 2.5 * pxmm) : drawField(w, h, xx => drawBaseShape(xx, p.formaBase, bb, 3 * pxmm, 3 * pxmm));
      if (p.uso === 'llavero') { const b2 = R.bbox(base, w, h), ring = drawField(w, h, xx => { xx.beginPath(); xx.arc(b2.x0 + 1.5 * pxmm, b2.y0 + 1.5 * pxmm, 4.6 * pxmm, 0, 7); xx.fill(); }), hole = drawField(w, h, xx => { xx.beginPath(); xx.arc(b2.x0 + 1.5 * pxmm, b2.y0 + 1.5 * pxmm, 2.2 * pxmm, 0, 7); xx.fill(); }); base = R.sub(R.union(base, ring), hole); }
      const gB = R.geo(base, w, h, pxmm, 0, p.gbase), gT = R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01);
      if (p.uso === 'tarjeta') { for (const g of [gB, gT]) { g.rotateX(Math.PI / 2 - 0.26); } }
      const box = new THREE.Box3(); for (const g of [gB, gT]) { g.computeBoundingBox(); box.union(g.boundingBox); } const sz = box.getSize(new THREE.Vector3());
      if (X > 0 && X + sz.x > P0) { X = 0; Y -= rowH + 5; rowH = 0; }
      for (const g of [gB, gT]) g.translate(X - box.min.x, Y - box.max.y, -box.min.z);
      if (p.uso === 'tarjeta') { const ft = extrude([rrShape(X + sz.x / 2, Y - sz.y + 4, sz.x, 8, 2)], 0, 2.4); bases.push(ft); }
      bases.push(gB); tops.push(gT); zip[`${String(i + 1).padStart(2, '0')}_${slug(n)}_base.stl`] = gB; zip[`${String(i + 1).padStart(2, '0')}_${slug(n)}_texto.stl`] = gT;
      X += sz.x + 5; rowH = Math.max(rowH, sz.y);
    }
    return { parts: [part(`Bases (${names.length})`, merge(bases), p.c1), part(`Textos (${names.length})`, merge(tops), p.c2)], zip, note: `${names.length} recuerdos. El ZIP trae base y texto de cada invitado por separado.` };
  }
});
