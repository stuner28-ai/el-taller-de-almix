
/* ============================== HERRAMIENTAS: EVENTOS, ESCUELA Y MEDALLA DE IDENTIFICACIÓN ============================== */
/* Pone de pie una pieza dibujada en el plano: el alto del dibujo pasa a ser el alto real (z). */
function standPanel(g, Wf, yPos, lift, back = false) { if (!g) return null; g.translate(-Wf / 2, 0, 0); g.rotateX(Math.PI / 2); if (back) g.rotateZ(Math.PI); g.translate(0, yPos, lift); return g; }
/* Texto + adorno a la izquierda, centrado en (cx, cy) dentro de un ancho aw y alto ah (en px) */
function textWithOrn(x, p, cx, cy, aw, ah, pxmm) {
  const orn = p.adorno && p.adorno !== 'ninguno', os = orn ? Math.min(ah * 0.95, aw * 0.3) : 0, a0 = cx - aw / 2, a1 = cx + aw / 2;
  if (orn) ORNAMENTS[p.adorno][1](x, a0 + os / 2, cy, os);
  const t0 = orn ? a0 + os + 1.5 * pxmm : a0;
  if (String(p.texto || '').trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, (a1 - t0) / pxmm, ah / pxmm) * pxmm, (t0 + a1) / 2, cy);
}

/* ---------- SERVILLETEROS ---------- */
tool({
  id: 'servilletero', name: 'Servilleteros', cat: 'deco', emo: '🍽️', grad: ['#fdfbfb', '#c9a227'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Servilleteros con nombre, frase o adorno en relieve o calado, para casa, eventos o gastronomía. Salen en una sola pieza y sin soportes.',
  params: [
    P.text('texto', 'Texto', 'Buen provecho'), P.font('font', 'Tipografía', 'Pacifico'),
    P.sel('adorno', 'Adorno', 'ninguno', ORN_OPTS), ADIMG(),
    P.seg('estilo', 'Diseño', 'relieve', [['relieve', 'En relieve'], ['calado', 'Calado']]),
    P.note('En calado, el centro de letras como la O se cae: usa una tipografía Stencil o una letra cursiva.', { if: p => p.estilo === 'calado' }),
    P.sel('tope', 'Borde de arriba', 'arco', [['recto', 'Recto'], ['arco', 'Arco'], ['ondas', 'Ondas'], ['picos', 'Picos']]),
    P.chk('atras', 'Diseño también atrás', true),
    P.num('largo', 'Largo (mm)', 130, 70, 200, 1), P.num('alto', 'Alto (mm)', 75, 40, 120, 1), P.num('sep', 'Espacio para las servilletas (mm)', 35, 15, 70, 1),
    P.num('pared', 'Grosor de las paredes (mm)', 3, 2, 6, 0.2), P.num('gbase', 'Grosor de la base (mm)', 3, 2, 8, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 2.5, 0.1, { if: p => p.estilo === 'relieve' }),
    P.hdr('Colores'), P.color('c1', 'Servilletero', '#fdfbfb'), P.color('c2', 'Relieve', '#c9a227', { if: p => p.estilo === 'relieve' }),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const L = p.largo, H = p.alto, mg = 4, pxmm = clamp(Math.sqrt(2.5e6 / ((L + 2 * mg) * (H * 1.1 + 2 * mg))), 4, 10);
    const w = Math.ceil((L + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm), x0 = mg * pxmm, x1 = w - mg * pxmm, yb = h - mg * pxmm, Hp = H * pxmm, Lp = L * pxmm;
    const wall = drawField(w, h, x => {
      x.beginPath(); x.moveTo(x0, yb);
      if (p.tope === 'arco') { x.lineTo(x0, yb - Hp * 0.78); x.quadraticCurveTo(w / 2, yb - Hp * 1.22, x1, yb - Hp * 0.78); }
      else if (p.tope === 'ondas') { x.lineTo(x0, yb - Hp * 0.88); for (let k = 0; k < 3; k++) { const a = x0 + Lp * k / 3, b = x0 + Lp * (k + 1) / 3; x.quadraticCurveTo((a + b) / 2, yb - Hp * 1.12, b, yb - Hp * 0.88); } }
      else if (p.tope === 'picos') { x.lineTo(x0, yb - Hp * 0.86); for (let k = 0; k < 5; k++) { const a = x0 + Lp * k / 5, b = x0 + Lp * (k + 1) / 5; x.lineTo((a + b) / 2, yb - Hp); x.lineTo(b, yb - Hp * 0.86); } }
      else { x.lineTo(x0, yb - Hp); x.lineTo(x1, yb - Hp); }
      x.lineTo(x1, yb); x.closePath(); x.fill();
    });
    const top = drawField(w, h, x => textWithOrn(x, p, w / 2, yb - Hp * 0.42, Lp * 0.8, Hp * 0.38, pxmm));
    const cal = p.estilo === 'calado', wallF = cal ? R.sub(wall, top) : wall, relF = cal ? null : R.inter(top, wall);
    const t = p.pared, sep = p.sep, Wf = w / pxmm, lift = p.gbase - 0.01 - mg;
    const mk = (f, z0, d, back) => f ? standPanel(R.geo(f, w, h, pxmm, z0, d, { minArea: 2 }), Wf, back ? sep / 2 : -sep / 2, lift, back) : null;
    const BW = L + 8, BD = sep + 2 * t + 8, bp = 6, bw = Math.ceil((BW + 4) * bp), bh = Math.ceil((BD + 4) * bp);
    const bg = R.geo(drawField(bw, bh, x => { x.beginPath(); x.roundRect(2 * bp, 2 * bp, BW * bp, BD * bp, 4 * bp); x.fill(); }), bw, bh, bp, 0, p.gbase); bg.translate(-bw / bp / 2, -bh / bp / 2, 0);
    const body = merge([bg, mk(wallF, 0, t, false), mk(p.atras ? wallF : wall, 0, t, true)]);
    const parts = [part('Servilletero', body, p.c1)];
    if (!cal) parts.push(part('Relieve', merge([mk(relF, t - 0.01, p.rel + 0.01, false), p.atras ? mk(relF, t - 0.01, p.rel + 0.01, true) : null]), p.c2));
    return { parts, note: `Servilletero de ${L} × ${BD.toFixed(0)} mm y ${H} mm de alto. Se imprime parado, sin soportes. Para gastronomía usa PETG.${cal ? '' : ' El relieve en otro color suma muchos cambios de filamento (más tiempo y purga): en calado o de un solo color sale más barato.'}` };
  }
});

/* ---------- CENTROS DE MESA ---------- */
tool({
  id: 'centromesa', name: 'Centros de mesa', cat: 'deco', emo: '🕯️', grad: ['#fceabb', '#f8b500'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Centros de mesa para casamientos, cumpleaños y eventos: número de mesa, iniciales o nombre parado sobre una base con hueco para velitas.',
  params: [
    P.text('texto', 'Texto', 'Mesa 1'), P.font('font', 'Tipografía', 'Lobster'),
    P.sel('adorno', 'Adorno', 'corazon', ORN_OPTS), ADIMG(),
    P.num('alto', 'Alto del cartel (mm)', 70, 30, 150, 1), P.num('ancho', 'Ancho máximo del cartel (mm)', 140, 50, 220, 1),
    P.num('grosorC', 'Grosor del cartel (mm)', 4, 2.4, 8, 0.2), P.num('borde', 'Borde alrededor de las letras (mm)', 3, 1.5, 8, 0.5),
    P.sel('baseF', 'Base', 'ovalo', [['ovalo', 'Óvalo'], ['rect', 'Rectángulo'], ['circulo', 'Círculo']]), P.num('gbase', 'Alto de la base (mm)', 8, 5, 20, 0.5),
    P.chk('vela', 'Hueco para velitas (LED o de té)', true), P.num('velaD', 'Diámetro de la velita (mm)', 39, 20, 60, 0.5, { if: p => p.vela }), P.num('cantV', 'Cantidad de velitas', 2, 1, 3, 1, { if: p => p.vela }),
    P.seg('armado', 'Armado', 'unido', [['unido', 'Una sola pieza'], ['encastre', 'Cartel aparte, encastrado']]),
    P.chk('letras', 'Letras en relieve de otro color al frente', true),
    P.hdr('Colores'), P.color('c1', 'Base', '#ffffff'), P.color('c2', 'Cartel', '#c9a227'), P.color('c3', 'Letras', '#ffffff', { if: p => p.letras }),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const mg = 6, Wm = p.ancho, Hm = p.alto, pxmm = clamp(Math.sqrt(2.5e6 / ((Wm + 2 * mg) * (Hm + 2 * mg))), 4, 10), w = Math.ceil((Wm + 2 * mg) * pxmm), h = Math.ceil((Hm + 2 * mg) * pxmm), B = p.borde * pxmm;
    const content = drawField(w, h, x => textWithOrn(x, p, w / 2, h / 2 - B * 0.3, Wm * pxmm - 2 * B, Hm * pxmm - 2 * B - 4 * pxmm, pxmm));
    const cb = R.bbox(content, w, h); if (!cb) throw new Error('Escribe un texto');
    const bar = drawField(w, h, x => { x.fillRect(cb.x0 - B * 0.6, cb.y1 - 1 * pxmm, cb.w + B * 1.2, B + 4 * pxmm); });
    let sign = R.union(R.fromBin(R.fillHoles(R.bin(R.dilate(R.bin(content), w, h, B)), w, h), w, h, 0.8), bar);
    const sb = R.bbox(sign, w, h), signW = sb.w / pxmm, bottomY = (h - sb.y1) / pxmm, enc = p.armado === 'encastre';
    const dv = Math.min(5, p.gbase - 2), n = p.vela ? p.cantV : 0, vd = p.velaD;
    const BWb = Math.max(signW + 20, n * (vd + 8) + 16), BD = p.vela ? vd + 40 : 50, yBack = BD * 0.24;
    const bp = 6, Wb = p.baseF === 'circulo' ? Math.max(BWb, BD) : BWb, Db = p.baseF === 'circulo' ? Wb : BD, bw = Math.ceil((Wb + 4) * bp), bh = Math.ceil((Db + 4) * bp), bcx = bw / 2, bcy = bh / 2;
    const shape = drawField(bw, bh, x => { x.beginPath(); if (p.baseF === 'rect') x.roundRect(bcx - Wb * bp / 2, bcy - Db * bp / 2, Wb * bp, Db * bp, 6 * bp); else x.ellipse(bcx, bcy, Wb * bp / 2, Db * bp / 2, 0, 0, 7); x.fill(); });
    const tabW = Math.max(10, signW * 0.6);
    const holes = drawField(bw, bh, x => {
      for (let k = 0; k < n; k++) { x.beginPath(); x.arc(bcx + (k - (n - 1) / 2) * (vd + 8) * bp, bcy + (p.baseF === 'circulo' ? Db * 0.18 : BD * 0.14) * bp, (vd + 0.6) / 2 * bp, 0, 7); x.fill(); }
      if (enc) x.fillRect(bcx - (tabW + 0.4) / 2 * bp, bcy - yBack * bp - (p.grosorC + 0.3) / 2 * bp, (tabW + 0.4) * bp, (p.grosorC + 0.3) * bp);
    });
    const lower = R.geo(shape, bw, bh, bp, 0, p.gbase - dv), upper = R.geo(R.sub(shape, holes), bw, bh, bp, p.gbase - dv - 0.01, dv + 0.01);
    const base = merge([lower, upper]); base.translate(-bw / bp / 2, -bh / bp / 2, 0);
    let sg, lg = null; const lf = p.letras ? R.inter(content, sign) : null;
    if (enc) {
      const tab = drawField(w, h, x => x.fillRect((sb.x0 + sb.x1) / 2 - tabW / 2 * pxmm, sb.y1 - 1, tabW * pxmm, (dv - 0.4) * pxmm));
      sign = R.union(sign, tab); sg = R.geo(sign, w, h, pxmm, 0, p.grosorC); sg.translate(-w / pxmm / 2, -h / pxmm / 2 - (Db / 2 + Hm / 2 + 8), 0);
      if (lf) { lg = R.geo(lf, w, h, pxmm, p.grosorC - 0.01, 0.81, { minArea: 2 }); if (lg) lg.translate(-w / pxmm / 2, -h / pxmm / 2 - (Db / 2 + Hm / 2 + 8), 0); }
    } else { sg = standPanel(R.geo(sign, w, h, pxmm, 0, p.grosorC), w / pxmm, yBack + p.grosorC / 2, p.gbase - 1 - bottomY); if (lf) lg = standPanel(R.geo(lf, w, h, pxmm, p.grosorC - 0.01, 0.81, { minArea: 2 }), w / pxmm, yBack + p.grosorC / 2, p.gbase - 1 - bottomY); }
    return {
      parts: [part('Base', base, p.c1), part('Cartel', sg, p.c2), lg ? part('Letras', lg, p.c3) : null].filter(Boolean),
      note: `Base de ${Wb.toFixed(0)} × ${Db.toFixed(0)} mm y cartel de ${signW.toFixed(0)} mm de ancho.${n ? ` Entra${n > 1 ? 'n' : ''} ${n} velita${n > 1 ? 's' : ''} de ${vd} mm; usa velitas LED para no derretir el plástico.` : ''}${enc ? ' Imprime el cartel acostado y encástralo en la ranura de la base (si queda flojo, una gota de pegamento).' : ' Se imprime en una pieza; si el cartel es muy alto, elige “Cartel aparte”.'}`
    };
  }
});

/* Mixo (el panda rojo de Almix) de frente, para la regla: silueta, partes claras y partes oscuras */
function mixoHead(x, cx, cy, S, capa) {
  const E = (a, b, rx, ry, rot = 0) => { x.beginPath(); x.ellipse(cx + a * S, cy + b * S, rx * S, ry * S, rot, 0, 7); x.fill(); };
  if (capa === 'silueta') { E(-0.3, -0.33, 0.16, 0.2, -0.5); E(0.3, -0.33, 0.16, 0.2, 0.5); E(0, 0, 0.5, 0.4); E(-0.4, 0.12, 0.15, 0.13); E(0.4, 0.12, 0.15, 0.13); }
  else if (capa === 'claro') { E(-0.3, -0.31, 0.085, 0.11, -0.5); E(0.3, -0.31, 0.085, 0.11, 0.5); E(-0.38, 0.12, 0.13, 0.1); E(0.38, 0.12, 0.13, 0.1); E(-0.17, -0.15, 0.065, 0.04); E(0.17, -0.15, 0.065, 0.04); E(0, 0.16, 0.18, 0.13); }
  else { E(-0.17, -0.01, 0.048, 0.048); E(0.17, -0.01, 0.048, 0.048); E(0, 0.1, 0.055, 0.038);
    x.lineWidth = Math.max(0.028 * S, 1); x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy + 0.12 * S); x.lineTo(cx, cy + 0.17 * S); x.moveTo(cx - 0.07 * S, cy + 0.17 * S); x.quadraticCurveTo(cx - 0.035 * S, cy + 0.215 * S, cx, cy + 0.17 * S); x.quadraticCurveTo(cx + 0.035 * S, cy + 0.215 * S, cx + 0.07 * S, cy + 0.17 * S); x.stroke(); }
}
function reglaMixo(p) {
  const cm = +p.largo, W = Math.max(p.ancho, 28), S = W * 1.1, z0mm = S + 4, L = z0mm + cm * 10 + 6, top = S * 0.45, Ht = W + top + 2;
  const u = clamp(Math.sqrt(3e6 / ((L + 6) * (Ht + 6))), 5, 12), w = Math.ceil((L + 6) * u), h = Math.ceil((Ht + 6) * u), x0 = 3 * u, yT = (3 + top) * u, Wp = W * u, hcx = x0 + S * u / 2, hcy = yT + 0.1 * Wp;
  const zx = x0 + z0mm * u, py0 = yT + 0.6 * Wp, py1 = yT + Wp - 1.6 * u, pxa = x0 + 0.6 * u, pxb = x0 + (S + 1) * u;
  const body = drawField(w, h, x => { x.beginPath(); x.roundRect(x0 + 0.2 * S * u, yT, L * u - 0.2 * S * u, Wp, 3 * u); x.fill(); mixoHead(x, hcx, hcy, S * u, 'silueta'); x.beginPath(); x.roundRect(pxa - 0.6 * u, py0 - 0.6 * u, pxb - pxa + 1.2 * u, py1 - py0 + 1.2 * u, 3 * u); x.fill(); });
  const fig = Math.min(0.36 * W, 12), fy = yT + 0.71 * Wp, sh = fig * u;
  const holes = drawField(w, h, x => { const xs = k => zx + (cm * 10) * (k + 0.5) / 5 * u;
    starPath(x, xs(0), fy + sh * 0.04, sh * 0.56, sh * 0.23); x.fill(); heartPath(x, xs(1), fy + sh * 0.02, sh * 1.05); x.fill();
    x.beginPath(); x.arc(xs(2), fy, sh / 2, 0, 7); x.fill();
    x.beginPath(); x.moveTo(xs(3), fy - sh * 0.5); x.lineTo(xs(3) + sh * 0.55, fy + sh * 0.45); x.lineTo(xs(3) - sh * 0.55, fy + sh * 0.45); x.closePath(); x.fill();
    x.beginPath(); x.roundRect(xs(4) - sh * 0.45, fy - sh * 0.45, sh * 0.9, sh * 0.9, sh * 0.08); x.fill(); });
  const tw = 0.8 * u, marks = drawField(w, h, x => {
    const step = p.marcas === 'mm' ? 1 : 5;
    for (let mm = 0; mm <= cm * 10; mm += step) { const len = mm % 10 === 0 ? 6 : mm % 5 === 0 ? 4.5 : 3, xx = zx + mm * u; x.fillRect(xx - tw / 2, yT, mm % 10 === 0 ? tw * 1.2 : tw, len * u); if (mm % 10 === 0 && mm) { x.font = `800 ${3.6 * u}px Poppins`; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText(String(mm / 10), xx, yT + 7 * u); } }
    mixoHead(x, hcx, hcy, S * u, 'claro'); x.beginPath(); x.roundRect(pxa, py0, pxb - pxa, py1 - py0, 2.4 * u); x.fill(); });
  const name = drawField(w, h, x => { const t = String(p.texto || '').trim(); if (t) drawText(x, t, p.font, fitText(t, p.font, (pxb - pxa) / u - 4, (py1 - py0) / u * 0.72) * u, (pxa + pxb) / 2, (py0 + py1) / 2); });
  const dark = drawField(w, h, x => mixoHead(x, hcx, hcy, S * u, 'oscuro'));
  const solid = R.sub(body, holes), light = R.sub(R.sub(R.inter(R.dilate(R.bin(marks), w, h, 0.1 * u), body), name), dark);
  const parts = [part('Regla', R.geo(solid, w, h, u, 0, p.gbase), p.c1),
    part('Marcas, Mixo y placa', R.geo(R.inter(light, solid), w, h, u, p.gbase - 0.01, p.rel + 0.01, { minArea: 0.8 }), p.c2),
    part('Ojos y nariz', R.geo(R.inter(dark, body), w, h, u, p.gbase - 0.01, p.rel + 0.01, { minArea: 0.5 }), p.c3 || '#3b2418')];
  return { parts, note: `Regla de ${cm} cm con Mixo (${Math.round(L)} × ${Math.round(Ht)} mm) y figuras caladas para dibujar: estrella, corazón, círculo, triángulo y cuadrado. Imprímela plana con 100 % de relleno para que no se doble.${p.marcas === 'mm' ? ' Las marcas cada mm son finas: usa boquilla 0.4 y capa 0.12.' : ''}` };
}

/* ---------- REGLA PERSONALIZADA ---------- */
tool({
  id: 'regla', name: 'Reglas personalizadas', cat: 'texto', emo: '📏', grad: ['#a1ffce', '#2a9d8f'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Regla escolar con el nombre y un ícono, marcas cada medio centímetro y números. Perfecta para el kit escolar o como souvenir.',
  params: [
    P.seg('diseno', 'Diseño', 'clasica', [['clasica', 'Clásica'], ['mixo', 'Con Mixo y figuras']]),
    P.text('texto', 'Nombre', 'Valentina'), P.font('font', 'Tipografía', 'Baloo 2'), P.sel('adorno', 'Ícono', 'estrella', ORN_OPTS, { if: p => p.diseno !== 'mixo' }), ADIMG(),
    P.seg('largo', 'Largo', '15', [['10', '10 cm'], ['15', '15 cm'], ['20', '20 cm']]), P.seg('marcas', 'Marcas', 'medio', [['medio', 'Cada medio cm'], ['mm', 'Cada mm (fina)']]),
    P.num('ancho', 'Ancho (mm)', 30, 22, 45, 1), P.num('gbase', 'Grosor (mm)', 2.4, 1.6, 4, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 1.6, 0.1),
    P.hdr('Colores'), P.color('c1', 'Regla', '#2a9d8f'), P.color('c2', 'Marcas y nombre', '#ffffff'), P.color('c3', 'Ojos y nariz de Mixo', '#3b2418', { if: p => p.diseno === 'mixo' }),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    if (p.diseno === 'mixo') return reglaMixo(p);
    const cm = +p.largo, L = cm * 10 + 12, W = p.ancho, pxmm = clamp(Math.sqrt(3e6 / ((L + 4) * (W + 4))), 5, 12), w = Math.ceil((L + 4) * pxmm), h = Math.ceil((W + 4) * pxmm), x0 = 2 * pxmm, y0 = 2 * pxmm, z = x0 + 6 * pxmm;
    const body = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, y0, L * pxmm, W * pxmm, 3 * pxmm); x.fill(); });
    const tw = 0.8 * pxmm, top = drawField(w, h, x => {
      const step = p.marcas === 'mm' ? 1 : 5;
      for (let mm = 0; mm <= cm * 10; mm += step) { const len = mm % 10 === 0 ? 7 : mm % 5 === 0 ? 5 : 3, xx = z + mm * pxmm; x.fillRect(xx - tw / 2, y0, mm % 10 === 0 ? tw * 1.2 : tw, len * pxmm); if (mm % 10 === 0) { x.font = `800 ${3.6 * pxmm}px Poppins`; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText(String(mm / 10), xx, y0 + 8 * pxmm); } }
      const cy = y0 + W * pxmm * 0.72, ah = W * pxmm * 0.36; textWithOrn(x, p, x0 + L * pxmm / 2, cy, L * pxmm * 0.7, ah, pxmm);
    });
    return { parts: [part('Regla', R.geo(body, w, h, pxmm, 0, p.gbase), p.c1), part('Marcas y nombre', R.geo(R.inter(top, body), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1 }), p.c2)], note: `Regla de ${cm} cm (${L} × ${W} mm). Imprímela plana con 100 % de relleno para que no se doble.${p.marcas === 'mm' ? ' Las marcas cada mm son finas: usa boquilla 0.4 y capa 0.12.' : ''}` };
  }
});

/* ---------- BANDERITA PARA LÁPIZ ---------- */
tool({
  id: 'lapiz', name: 'Banderitas para lápices', cat: 'texto', emo: '✏️', grad: ['#ffe259', '#ffa751'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Banderita con el nombre que se pasa por el lápiz para que no se pierda. Ideal para el kit escolar.',
  params: [
    P.text('texto', 'Nombre', 'Mateo'), P.font('font', 'Tipografía', 'Fredoka'), P.sel('adorno', 'Ícono', 'ninguno', ORN_OPTS), ADIMG(),
    P.seg('forma', 'Forma', 'bandera', [['bandera', 'Banderín'], ['rect', 'Rectángulo'], ['nube', 'Nube']]),
    P.num('anchoC', 'Largo de la banderita (mm)', 40, 25, 70, 1), P.num('altoC', 'Alto (mm)', 14, 10, 24, 0.5), P.num('agujero', 'Diámetro del lápiz (mm)', 8.2, 6, 12, 0.1),
    P.num('gbase', 'Grosor (mm)', 4, 2.4, 8, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Banderita', '#ffa751'), P.color('c2', 'Nombre', '#ffffff'),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const D = p.agujero, ro = D / 2 + 2.2, Wc = p.anchoC, Hc = p.altoC, L = 2 * ro + Wc - 2, pxmm = clamp(Math.sqrt(3e6 / ((L + 6) * (Math.max(Hc, 2 * ro) + 6))), 6, 14);
    const w = Math.ceil((L + 6) * pxmm), h = Math.ceil((Math.max(Hc, 2 * ro) + 6) * pxmm), cy = h / 2, rx = 3 * pxmm + ro * pxmm, fx0 = rx + (ro - 2) * pxmm, Wp = Wc * pxmm, Hp = Hc * pxmm;
    const body = drawField(w, h, x => {
      x.beginPath(); x.arc(rx, cy, ro * pxmm, 0, 7); x.fill(); x.beginPath();
      if (p.forma === 'bandera') { const n = Hp * 0.3; x.moveTo(fx0, cy - Hp / 2); x.lineTo(fx0 + Wp, cy - Hp / 2); x.lineTo(fx0 + Wp - n, cy); x.lineTo(fx0 + Wp, cy + Hp / 2); x.lineTo(fx0, cy + Hp / 2); x.closePath(); }
      else if (p.forma === 'nube') { const r = Hp * 0.32; x.roundRect(fx0, cy - Hp / 2 + r * 0.4, Wp - r * 0.4, Hp - r * 0.8, r); x.fill(); for (let k = 0; k <= 3; k++) { x.beginPath(); x.arc(fx0 + r + (Wp - 2 * r) * k / 3, cy - Hp / 2 + r, r, 0, 7); x.fill(); x.beginPath(); x.arc(fx0 + r + (Wp - 2 * r) * k / 3, cy + Hp / 2 - r, r, 0, 7); x.fill(); } x.beginPath(); }
      else x.roundRect(fx0, cy - Hp / 2, Wp, Hp, Hp * 0.2);
      x.fill();
    });
    const hole = drawField(w, h, x => { x.beginPath(); x.arc(rx, cy, D / 2 * pxmm, 0, 7); x.fill(); });
    const tx0 = rx + ro * pxmm + 1.2 * pxmm, tx1 = fx0 + Wp - (p.forma === 'bandera' ? Hp * 0.3 : 1.5 * pxmm);
    const top = drawField(w, h, x => textWithOrn(x, p, (tx0 + tx1) / 2, cy, tx1 - tx0, Hp * 0.7, pxmm));
    const b2 = R.sub(body, hole);
    return { parts: [part('Banderita', R.geo(b2, w, h, pxmm, 0, p.gbase), p.c1), part('Nombre', R.geo(R.inter(R.dilate(R.bin(top), w, h, 0.15 * pxmm), b2), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1 }), p.c2)], note: `Agujero de ${D} mm: entra a presión en un lápiz común (≈ 7.5 mm). Si queda flojo, baja 0.2 mm; si no entra, súbelo.` };
  }
});

/* ---------- ETIQUETAS PARA CUADERNOS Y LONCHERAS ---------- */
tool({
  id: 'etiqueta', name: 'Etiquetas con nombre', cat: 'texto', emo: '🏷️', grad: ['#c2e9fb', '#81a4fd'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Placas finas con nombre e ícono para pegar con cinta doble faz en cuadernos, cartucheras, loncheras o botellas.',
  params: [
    P.text('texto', 'Nombre', 'Sofía'), P.font('font', 'Tipografía', 'Fredoka'), P.sel('adorno', 'Ícono', 'corazon', ORN_OPTS), ADIMG(),
    P.sel('forma', 'Forma', 'rect', [['rect', 'Rectángulo'], ['ovalo', 'Óvalo'], ['nube', 'Nube']]),
    P.num('anchoC', 'Ancho (mm)', 55, 30, 120, 1), P.num('altoC', 'Alto (mm)', 20, 10, 50, 0.5), P.num('gbase', 'Grosor (mm)', 1.6, 1, 4, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1), P.chk('borde', 'Borde en relieve', true),
    P.hdr('Colores'), P.color('c1', 'Etiqueta', '#81a4fd'), P.color('c2', 'Nombre', '#ffffff'),
    ...TSP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const Wc = p.anchoC, Hc = p.altoC, pxmm = clamp(Math.sqrt(3e6 / ((Wc + 6) * (Hc + 6))), 6, 14), w = Math.ceil((Wc + 6) * pxmm), h = Math.ceil((Hc + 6) * pxmm), cx = w / 2, cy = h / 2, Wp = Wc * pxmm, Hp = Hc * pxmm;
    const shp = (x, ins) => { const W2 = Wp - 2 * ins, H2 = Hp - 2 * ins; x.beginPath(); if (p.forma === 'ovalo') x.ellipse(cx, cy, W2 / 2, H2 / 2, 0, 0, 7); else if (p.forma === 'nube') { const r = H2 * 0.3, n = Math.max(2, Math.round(W2 / (r * 1.5))); x.roundRect(cx - W2 / 2 + r * 0.6, cy - H2 / 2 + r * 0.6, W2 - r * 1.2, H2 - r * 1.2, r); x.fill(); for (let k = 0; k <= n; k++) { const px = cx - W2 / 2 + r + (W2 - 2 * r) * k / n; x.beginPath(); x.arc(px, cy - H2 / 2 + r, r, 0, 7); x.fill(); x.beginPath(); x.arc(px, cy + H2 / 2 - r, r, 0, 7); x.fill(); } x.beginPath(); x.arc(cx - W2 / 2 + r, cy, r, 0, 7); x.fill(); x.beginPath(); x.arc(cx + W2 / 2 - r, cy, r, 0, 7); } else x.roundRect(cx - W2 / 2, cy - H2 / 2, W2, H2, Math.min(H2 * 0.3, 4 * pxmm)); x.fill(); };
    const base = drawField(w, h, x => shp(x, 0)), inner = drawField(w, h, x => shp(x, (p.borde ? 2.2 : 1.2) * pxmm)), rim = p.borde ? R.sub(base, drawField(w, h, x => shp(x, 1.2 * pxmm))) : null;
    const pad = (p.borde ? 3.4 : 2.4) * pxmm, top = drawField(w, h, x => textWithOrn(x, p, cx, cy, Wp - 2 * pad - (p.forma === 'ovalo' ? Wp * 0.12 : 0), Hp - 2 * pad, pxmm));
    const relief = rim ? R.union(R.inter(top, inner), rim) : R.inter(top, inner);
    return { parts: [part('Etiqueta', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Nombre', R.geo(relief, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1.5 }), p.c2)], note: `Etiqueta de ${Wc} × ${Hc} mm. Pégala con cinta doble faz; para loncheras y botellas usa PETG.` };
  }
});

/* ---------- TOPE DE LÁPIZ CON INICIAL ---------- */
tool({
  id: 'tope', name: 'Topes de lápiz con inicial', cat: 'texto', emo: '✏️', grad: ['#a1c4fd', '#fbc2eb'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Tapita para la punta de atrás del lápiz, con la inicial incrustada en otro color. Parte del kit escolar.',
  params: [
    P.text('texto', 'Inicial', 'V'), P.font('font', 'Tipografía', 'Fredoka'),
    P.seg('forma', 'Forma', 'circulo', [['circulo', 'Círculo'], ['estrella', 'Estrella'], ['corazon', 'Corazón']]),
    P.num('ancho', 'Ancho del escudo (mm)', 18, 14, 30, 0.5), P.num('agujero', 'Diámetro del lápiz (mm)', 8.2, 6, 12, 0.1), P.num('largo', 'Largo del tubo (mm)', 12, 6, 20, 0.5),
    P.num('gbase', 'Grosor del escudo (mm)', 2.4, 1.6, 4, 0.2),
    P.hdr('Colores'), P.color('c1', 'Tope', '#2F5DA8'), P.color('c2', 'Inicial', '#ffffff'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const S = p.ancho, D = p.agujero, ro = D / 2 + 1.6, pxmm = 12, w = Math.ceil((S + 6) * pxmm), h = w, c = w / 2, s = S * pxmm;
    const shape = drawField(w, h, x => {
      if (p.forma === 'estrella') { starPath(x, c, c, s / 2, Math.max(s * 0.3, (ro + 1) * pxmm)); x.fill(); }
      else if (p.forma === 'corazon') { heartPath(x, c, c + s * 0.04, s * 1.1); x.fill(); }
      else { x.beginPath(); x.arc(c, c, s / 2, 0, 7); x.fill(); }
    });
    const L = ([...(p.texto || '').trim()][0] || '').toUpperCase(), k = { estrella: 0.4, corazon: 0.45, circulo: 0.58 }[p.forma] || 0.58;
    // La inicial va incrustada en la cara que apoya en la cama: se dibuja en espejo para que se lea derecha.
    const letter = drawField(w, h, x => { if (!L) return; x.translate(w, 0); x.scale(-1, 1); drawText(x, L, p.font, fitText(L, p.font, S * k, S * k) * pxmm, c, c - (p.forma === 'corazon' ? s * 0.02 : 0)); });
    const tube = drawField(w, h, x => { x.beginPath(); x.arc(c, c, ro * pxmm, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(c, c, D / 2 * pxmm, 0, 7); x.fill(); });
    const inl = Math.min(0.6, p.gbase - 1), lt = R.inter(letter, shape);
    const parts = [
      part('Tope', R.geo(R.sub(shape, lt), w, h, pxmm, 0, inl + 0.01), p.c1),
      part('Tope (cuerpo)', R.geo(shape, w, h, pxmm, inl, p.gbase - inl + 0.01), p.c1),
      part('Tubo', R.geo(tube, w, h, pxmm, p.gbase, p.largo), p.c1),
      part('Inicial', R.geo(lt, w, h, pxmm, 0, inl, { minArea: 1 }), p.c2),
    ].filter(Boolean);
    return { parts, note: `Tope de ${S} mm con tubo de ${D} mm. Se imprime con el escudo apoyado en la cama y el tubo hacia arriba: no lleva soportes y la inicial queda incrustada y lisa. Si queda flojo en el lápiz, baja 0.2 mm; si no entra, súbelo.` };
  }
});

/* ---------- PORTA-NOMBRE PARA LÁPIZ (placa con nombre e íconos, tubo a lo largo del lápiz) ---------- */
const inkBox = (f, w, h) => { let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f[y * w + x] > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [x0, y0, x1, y1]; };
function tuboX(xa, xb, yc, zc, ro, ri) { // tubo horizontal a lo largo de X (en mm), entre xa y xb
  const sh = new THREE.Shape(); sh.absarc(-zc, yc, ro, 0, Math.PI * 2, false); const hl = new THREE.Path(); hl.absarc(-zc, yc, ri, 0, Math.PI * 2, true); sh.holes.push(hl);
  const g = new THREE.ExtrudeGeometry(sh, { depth: xb - xa, bevelEnabled: false, curveSegments: 40 }); g.deleteAttribute('uv'); g.rotateY(Math.PI / 2); g.translate(xa, 0, 0); return g;
}
const ORN_PICK = ORN_OPTS.filter(o => o[0] !== 'imagen');
tool({
  id: 'portalapiz', name: 'Porta-nombre para lápiz', cat: 'texto', emo: '✏️', grad: ['#c3aed6', '#9b5de5'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Placa con el nombre y un ícono a cada lado que se calza a lo largo del lápiz. El nombre y los íconos van incrustados en otro color y quedan lisos.',
  params: [
    P.text('texto', 'Nombre', 'Sofía'), P.font('font', 'Tipografía', 'Fredoka'),
    P.sel('izq', 'Ícono de la izquierda', 'corazon', ORN_PICK), P.sel('der', 'Ícono de la derecha', 'estrella', ORN_PICK),
    P.num('alto', 'Alto de las letras (mm)', 10, 7, 16, 0.5), P.num('manga', 'Tubo extra hacia la punta (mm)', 12, 0, 40, 1), P.num('agujero', 'Diámetro del lápiz (mm)', 8.2, 6, 12, 0.1),
    P.num('gbase', 'Grosor de la placa (mm)', 3, 2, 5, 0.2),
    P.hdr('Colores'), P.color('c1', 'Placa y tubo', '#9b5de5'), P.color('c2', 'Nombre e íconos', '#ffffff'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const u = 10, t = String(p.texto || '').trim() || ' ', A = p.alto, sp0 = TS.sp; TS.sp = 8; // letras un poco separadas: el color de la placa entre letra y letra queda de más de 0.8 mm
    const fs = fitText(t, p.font, 999, A), tw = measureText(t, p.font, fs).w, os = A * 1.3, gap = 2;
    const li = p.izq !== 'ninguno' && ORNAMENTS[p.izq], ld = p.der !== 'ninguno' && ORNAMENTS[p.der], pad = 2.6;
    const cw = (li ? os + gap : 0) + tw + (ld ? gap + os : 0), D = p.agujero, ro = D / 2 + 1.6, mg = 6, sp = 2.9;
    const Wmm = p.manga + cw + 2 * pad + 2 * mg, Hmm = Math.max(os, A * 1.2) + 2 * pad + 2 * mg, w = Math.ceil(Wmm * u), h = Math.ceil(Hmm * u), cy = h / 2;
    const cx0 = (mg + p.manga + pad) * u; // empieza el contenido; el tubo extra queda a la izquierda
    const draw = x => { let xx = cx0; if (li) { li[1](x, xx + os * u / 2, cy, os * u); xx += (os + gap) * u; } drawText(x, t, p.font, fs * u, xx + tw * u / 2, cy); xx += tw * u; if (ld) ld[1](x, xx + (gap + os / 2) * u, cy, os * u); };
    // El nombre va incrustado en la cara que apoya en la cama: se dibuja en espejo para que se lea derecho
    const mir = fn => drawField(w, h, x => { x.translate(w, 0); x.scale(-1, 1); fn(x); });
    const cont = R.bin(mir(draw)); TS.sp = sp0; const plate0 = R.dilate(R.bin(cont), w, h, pad * u);
    const bx = inkBox(R.bin(plate0), w, h); if (!bx) return { parts: [], note: 'Escribe un nombre.' };
    const pr = bx[2] / u, ycm = (h - cy) / u, xTube1 = Wmm - mg; // en espejo el tubo extra queda a la derecha
    const spine = drawField(w, h, x => { x.beginPath(); x.roundRect(bx[2] - 2 * u, cy - sp * u, (xTube1 - pr + 2) * u, 2 * sp * u, sp * u); x.fill(); });
    const plate = R.union(plate0, spine), inl = 0.6, lt = R.inter(cont, plate0), zc = p.gbase + ro - 0.8;
    const parts = [
      part('Placa', merge([R.geo(R.sub(plate, lt), w, h, u, 0, inl + 0.01), R.geo(plate, w, h, u, inl, p.gbase - inl), tuboX(bx[0] / u + 3, xTube1, ycm, zc, ro, D / 2)]), p.c1),
      part('Nombre e íconos', R.geo(lt, w, h, u, 0, inl, { minArea: 0.8 }), p.c2),
    ];
    return { parts, note: `Porta-nombre de ${(xTube1 - bx[0] / u).toFixed(0)} mm con tubo de ${D} mm. Se imprime con la placa apoyada en la cama y el tubo arriba: sin soportes, y el nombre queda incrustado y liso. Si queda flojo en el lápiz, baja 0.2 mm; si no entra, súbelo.` };
  }
});

/* ---------- NOMBRE DESLIZABLE PARA LÁPIZ (letras unidas con agujero a lo largo) ---------- */
tool({
  id: 'nombrelapiz', name: 'Nombre deslizable para lápiz', cat: 'texto', emo: '✏️', grad: ['#ffd166', '#06d6a0'], tags: ['Nuevo'],
  desc: 'Las letras del nombre unidas, con un agujero a lo largo para pasar el lápiz. Se imprime acostado, sin soportes.',
  params: [
    P.text('texto', 'Nombre', 'EMMA'), P.font('font', 'Tipografía', 'Luckiest Guy'), P.chk('mayus', 'En mayúsculas', true),
    P.num('alto', 'Alto de las letras (mm)', 17, 12, 24, 0.5), P.num('junto', 'Letras más juntas (%)', 6, 0, 15, 1), P.num('agujero', 'Diámetro del lápiz (mm)', 8.2, 6, 12, 0.1), P.num('pared', 'Pared alrededor del lápiz (mm)', 1.4, 1, 2.4, 0.1),
    P.hdr('Colores'), P.color('c1', 'Nombre', '#06d6a0'),
  ],
  async build(p) {
    await ensureFont(p.font);
    const u = 10, t0 = String(p.texto || '').trim(), t = (p.mayus ? t0.toUpperCase() : t0) || ' ', A = p.alto, sp0 = TS.sp; TS.sp = -(+p.junto || 0);
    const fs = fitText(t, p.font, 999, A), tw = measureText(t, p.font, fs).w;
    const D = p.agujero, r = D / 2, ro = r + p.pared, T = D + 2 * p.pared, mg = 5, w = Math.ceil((tw + 2 * mg) * u), h = Math.ceil((A * 1.6 + 2 * mg) * u);
    const txt = drawField(w, h, x => drawText(x, t, p.font, fs * u, w / 2, h / 2)); TS.sp = sp0;
    const bx = inkBox(R.bin(txt), w, h); if (!bx) return { parts: [], note: 'Escribe un nombre.' };
    // Entre letra y letra el nombre se une con un tubo redondo (no una barra plana), así las letras se siguen leyendo
    const yc = bx[3] - ro * u, xa = bx[0] + ro * u * 0.6, xb = bx[2] - ro * u * 0.6, letters = R.bin(txt), zc = T / 2, step = 0.3, geos = [];
    const half = (rr, za, zb) => { const d = za <= zc && zb >= zc ? 0 : Math.min(Math.abs(za - zc), Math.abs(zb - zc)); return Math.sqrt(Math.max(0, rr * rr - d * d)); };
    for (let za = 0; za < T - 1e-6; za += step) {
      const zb = Math.min(za + step, T), ho = half(ro, za, zb), hi = half(r, za, zb);
      const tube = drawField(w, h, x => { if (ho > 0.2) { x.beginPath(); x.roundRect(xa, yc - ho * u, xb - xa, 2 * ho * u, ho * u); x.fill(); } });
      const hole = drawField(w, h, x => { if (hi > 0) x.fillRect(0, yc - hi * u, w, 2 * hi * u); });
      geos.push(R.geo(R.sub(R.union(letters, tube), hole), w, h, u, za, zb - za + 0.01));
    }
    return { parts: [part('Nombre', merge(geos), p.c1)], note: `Nombre de ${((bx[2] - bx[0]) / u).toFixed(0)} × ${((bx[3] - bx[1]) / u).toFixed(0)} × ${T.toFixed(1)} mm con agujero de ${D} mm a lo largo. Se imprime acostado (letras apoyadas en la cama), sin soportes: el arco del agujero sale bien. Si queda flojo en el lápiz, baja 0.2 mm; si no entra, súbelo.` };
  }
});

/* ---------- MEDALLA DE IDENTIFICACIÓN PARA PERSONAS MAYORES ---------- */
const rndTok = n => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(v => a[v % a.length]).join(''); };
function fichaCur() { let c = store.get('fichaCur'); if (!c || !c.token) { c = { token: rndTok(16), key: rndTok(24) }; store.set('fichaCur', c); const ks = store.get('fichaKeys') || {}; ks[c.token] = c.key; store.set('fichaKeys', ks); } return c; }
const fichaURL = t => location.origin + location.pathname + '#/id/' + t;
const fichaOn = p => p.qrModo === 'ficha';
tool({
  id: 'medallaid', name: 'Medalla de identificación para personas mayores', cat: 'deco', emo: '🧓', grad: ['#d4fc79', '#1d3557'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Medalla o chapita para personas mayores o con Alzheimer que pueden perderse. El QR abre una ficha con sus datos y un botón para avisar a la familia con la ubicación.',
  params: [
    P.text('nombre', 'Nombre (en la medalla)', 'Rosa'), P.text('linea', 'Frase corta', 'Si me ves perdida, escaneá'),
    P.text('tel', 'Teléfono de un familiar (con código de país)', '5491122334455'), P.chk('verTel', 'Mostrar el teléfono en la medalla', true),
    P.font('font', 'Tipografía', 'Fredoka'),
    P.seg('forma', 'Forma', 'chapa', [['chapa', 'Chapita'], ['medalla', 'Medalla'], ['pulsera', 'Para pulsera']]),
    P.sel('qrModo', 'El QR abre', 'almixid', [['almixid', 'Almix ID: la familia carga sus datos (recomendado)'], ['ficha', 'Ficha simple con sus datos'], ['whatsapp', 'WhatsApp del familiar'], ['llamada', 'Llamada al familiar'], ['ninguno', 'Sin QR']]),
    P.text('idCode', 'Código Almix ID', '', { if: p => p.qrModo === 'almixid' }),
    P.note('<button type="button" class="btn acc sm owner" data-aid="asistencia">🎟 Usar un código nuevo</button> La familia lo activa con la tarjeta (código y PIN) en id.almix.com.ar y elige qué se muestra.', { if: p => p.qrModo === 'almixid' }),
    P.text('fNombre', 'Ficha · Nombre completo', 'Rosa Martínez', { if: fichaOn }),
    P.area('fNotas', 'Ficha · Qué tiene que saber quien la encuentre', 'Tengo Alzheimer y puedo estar desorientada. Por favor, quedate conmigo y avisá a mi familia.', { if: fichaOn }),
    P.area('fContactos', 'Ficha · Familiares (uno por renglón: nombre y teléfono)', 'Ana (hija) 5491122334455\nJuan (hijo) 5491166778899', { if: fichaOn }),
    P.text('fDir', 'Ficha · Barrio o dirección (opcional)', '', { if: fichaOn }), P.area('fMed', 'Ficha · Salud: medicación, alergias, grupo sanguíneo (opcional)', '', { if: fichaOn }),
    P.img('fFoto', 'Ficha · Foto (opcional, ayuda a reconocerla)', null, { if: fichaOn }),
    P.note('<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn acc sm" data-ficha="pub">🌐 Publicar o actualizar la ficha</button><button type="button" class="btn ghost sm" data-ficha="ver">👁 Ver ficha</button><button type="button" class="btn ghost sm" data-ficha="nueva">＋ Ficha nueva</button><button type="button" class="btn ghost sm owner" data-ficha="lista">📋 Mis fichas</button></div><span id="fichaSt"></span><br>Quien escanee verá estos datos: no pongas la dirección completa si no quieres.', { if: fichaOn }),
    P.num('ancho', 'Ancho (mm)', 56, 30, 90, 1), P.num('gbase', 'Grosor (mm)', 2.4, 1.6, 5, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Medalla (clara)', '#ffffff'), P.color('c2', 'Texto y QR (oscuro)', '#1d3557'),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const F = p.forma, W = p.ancho, H = F === 'chapa' ? W * 0.58 : F === 'pulsera' ? W * 0.42 : W, pxmm = 12, mg = 9;
    const w = Math.ceil((W + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm), cx = w / 2, cy = h / 2 + 2 * pxmm, Wp = W * pxmm, Hp = H * pxmm, m = 3 * pxmm, slot = F === 'pulsera' ? 6 * pxmm : 0;
    const shape = drawField(w, h, x => { x.beginPath(); if (F === 'medalla') x.arc(cx, cy, Wp / 2, 0, 7); else x.roundRect(cx - Wp / 2, cy - Hp / 2, Wp, Hp, Math.min(Hp * 0.16, 5 * pxmm)); x.fill(); });
    let base;
    if (F === 'pulsera') base = R.sub(shape, drawField(w, h, x => { for (const s of [-1, 1]) x.fillRect(cx + s * (Wp / 2 - slot / 2 - 0.5 * pxmm) - 1.6 * pxmm, cy - Hp * 0.36, 3.2 * pxmm, Hp * 0.72); }));
    else { const bb = R.bbox(shape, w, h), ax = F === 'chapa' ? bb.x0 + 1 * pxmm : bb.cx, ay = F === 'chapa' ? cy : bb.y0; base = R.sub(R.union(shape, drawField(w, h, x => { x.beginPath(); x.arc(ax - (F === 'chapa' ? 3 * pxmm : 0), ay, 4.6 * pxmm, 0, 7); x.fill(); })), drawField(w, h, x => { x.beginPath(); x.arc(ax - (F === 'chapa' ? 3.6 * pxmm : 0), ay - (F === 'chapa' ? 0 : 1 * pxmm), 1.9 * pxmm, 0, 7); x.fill(); })); }
    const num = String(p.tel || '').replace(/\D/g, ''), url = p.qrModo === 'almixid' ? aidURL(p.idCode) : p.qrModo === 'ficha' ? fichaURL(fichaCur().token) : p.qrModo === 'whatsapp' && num ? `https://wa.me/${num}` : p.qrModo === 'llamada' && num ? `tel:+${num}` : '';
    let q = null; if (url) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; q = qrcode(0, 'L'); q.addData(url); q.make(); }
    const telTxt = p.verTel && num ? '+' + num : '';
    let qs = 0, qx = 0, qy = 0;
    const txt = drawField(w, h, x => {
      const T = (s, f, tw, th, tx, ty) => { if (String(s).trim()) drawText(x, s, f, fitText(s, f, tw / pxmm, th / pxmm) * pxmm, tx, ty); };
      if (F === 'medalla') {
        if (q) { qs = Wp * 0.5; qx = cx - qs / 2; qy = cy - qs / 2 + Wp * 0.05; }
        T(p.nombre, p.font, Wp * 0.56, Wp * 0.11, cx, cy - Wp * (q ? 0.29 : 0.12)); if (!q) T(p.linea, 'Poppins', Wp * 0.7, Wp * 0.07, cx, cy + Wp * 0.04);
        T(telTxt, 'Poppins', Wp * (q ? 0.44 : 0.6), Wp * 0.06, cx, cy + Wp * (q ? 0.39 : 0.18));
      } else {
        const x0 = cx - Wp / 2 + m + slot, x1 = cx + Wp / 2 - m - slot;
        if (q) { qs = Hp - 2 * m; qx = x0; qy = cy - qs / 2; }
        const t0 = q ? x0 + qs + 2 * pxmm : x0, tw = x1 - t0, tc = (t0 + x1) / 2, rows = [[p.nombre, p.font, 0.36], [p.linea, 'Poppins', 0.13], [telTxt, 'Poppins', 0.14]].filter(r => String(r[0]).trim());
        const tot = rows.reduce((a, r) => a + r[2], 0) + (rows.length - 1) * 0.05; let y = cy - Hp * tot / 2;
        for (const r of rows) { T(r[0], r[1], tw, Hp * r[2], tc, y + Hp * r[2] / 2); y += Hp * (r[2] + 0.05); }
      }
    });
    const top = R.inter(R.union(R.dilate(R.bin(txt), w, h, 0.18 * pxmm), q ? drawField(w, h, x => drawQR(x, q, qx, qy, qs)) : null), shape);
    const mod = q ? qs / q.getModuleCount() / pxmm : 0, need = q && mod < 0.8 ? Math.ceil(W * 0.8 / mod) : 0;
    const notes = [];
    if (need) notes.push(`⚠ Los cuadraditos del QR miden ${mod.toFixed(2)} mm y pueden no escanearse impresos: agranda la medalla a ${need} mm${F === 'pulsera' ? ' o usa “Chapita”' : ''}.`);
    else if (q) notes.push(`QR con cuadraditos de ${mod.toFixed(2)} mm: se imprime bien con boquilla 0.4.`);
    if (p.qrModo === 'ficha') notes.push('Publica la ficha con el botón 🌐 antes de imprimir: si no, el QR abre una página vacía.');
    if (p.qrModo === 'almixid') notes.push(p.idCode ? `Almix ID ${String(p.idCode).toUpperCase()}: incluye su tarjeta de activación en el paquete.` : CUSTOMER ? 'El código y el PIN para activarlo vienen con tu pedido.' : '⚠ Falta el código Almix ID: el QR abre la demo. Toca “🎟 Usar un código nuevo”.');
    notes.push('Usa PETG o TPU y colores con mucho contraste (medalla clara, QR oscuro).');
    return { parts: [part('Medalla', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y QR', R.geo(top, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1.5, eps: 0.2 }), p.c2)], note: notes.join(' ') };
  }
});

/* ---------- COLGANTES PARA PUERTA ---------- */
tool({
  id: 'colgante', name: 'Colgantes para puerta', cat: 'deco', emo: '🚪', grad: ['#a1c4fd', '#ff9a9e'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Carteles que se cuelgan del picaporte: “No molestar”, el nombre del cuarto de los chicos, oficinas, hoteles o consultorios.',
  params: [
    P.area('texto', 'Texto', 'Cuarto\nde Mateo'), P.font('font', 'Tipografía', 'Luckiest Guy'), P.sel('adorno', 'Adorno (arriba del texto)', 'estrella', ORN_OPTS), ADIMG(),
    P.sel('forma', 'Forma', 'arco', [['arco', 'Punta redondeada'], ['rect', 'Rectángulo'], ['nube', 'Abajo en nube']]),
    P.num('ancho', 'Ancho (mm)', 90, 60, 140, 1), P.num('alto', 'Alto (mm)', 190, 120, 240, 1), P.num('agujero', 'Diámetro del agujero del picaporte (mm)', 42, 25, 70, 0.5), P.chk('ranura', 'Ranura lateral para colgarlo fácil', true),
    P.num('gbase', 'Grosor (mm)', 2.4, 1.6, 4, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 2.5, 0.1), P.chk('borde', 'Borde en relieve', true),
    P.hdr('Colores'), P.color('c1', 'Colgante', '#a1c4fd'), P.color('c2', 'Texto y borde', '#1d3557'),
    ...TSP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const W = p.ancho, H = p.alto, pxmm = clamp(Math.sqrt(3e6 / ((W + 6) * (H + 6))), 4, 10), w = Math.ceil((W + 6) * pxmm), h = Math.ceil((H + 6) * pxmm), x0 = 3 * pxmm, y0 = 3 * pxmm, Wp = W * pxmm, Hp = H * pxmm, cx = w / 2;
    const hr = p.agujero / 2 * pxmm, hy = y0 + Math.max(hr + 10 * pxmm, Wp * 0.36);
    const shp = (x, ins) => {
      const a = x0 + ins, b = y0 + ins, W2 = Wp - 2 * ins, H2 = Hp - 2 * ins; x.beginPath();
      if (p.forma === 'arco') { x.moveTo(a, b + W2 / 2); x.arc(a + W2 / 2, b + W2 / 2, W2 / 2, Math.PI, 0); x.lineTo(a + W2, b + H2 - 6 * pxmm); x.quadraticCurveTo(a + W2, b + H2, a + W2 - 6 * pxmm, b + H2); x.lineTo(a + 6 * pxmm, b + H2); x.quadraticCurveTo(a, b + H2, a, b + H2 - 6 * pxmm); x.closePath(); x.fill(); }
      else if (p.forma === 'nube') { const r = W2 / 6; x.roundRect(a, b, W2, H2 - r, 8 * pxmm); x.fill(); for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(a + r * (1 + 2 * k), b + H2 - r * 1.2, r * 1.05, 0, 7); x.fill(); } }
      else { x.roundRect(a, b, W2, H2, 8 * pxmm); x.fill(); }
    };
    const hole = drawField(w, h, x => { x.beginPath(); x.arc(cx, hy, hr, 0, 7); x.fill(); if (p.ranura) x.fillRect(cx, hy - 4 * pxmm, Wp, 8 * pxmm); });
    const outer = drawField(w, h, x => shp(x, 0)), base = R.sub(outer, hole), ins = p.borde ? 2.2 * pxmm : 1.2 * pxmm, holeB = R.bin(hole);
    const inner = R.sub(drawField(w, h, x => shp(x, ins)), R.dilate(holeB, w, h, ins));
    const rim = p.borde ? R.union(R.sub(base, drawField(w, h, x => shp(x, 1.4 * pxmm))), R.inter(R.sub(R.dilate(holeB, w, h, 1.4 * pxmm), hole), outer)) : null;
    const top0 = hy + hr + 6 * pxmm, bot = y0 + Hp - (p.forma === 'nube' ? W / 4 : 10) * pxmm, orn = p.adorno !== 'ninguno', os = orn ? Math.min(Wp * 0.4, (bot - top0) * 0.3) : 0;
    const top = drawField(w, h, x => {
      if (orn) ORNAMENTS[p.adorno][1](x, cx, top0 + os / 2, os);
      const t0 = top0 + (orn ? os + 4 * pxmm : 0), th = bot - t0;
      if (p.texto.trim() && th > 5 * pxmm) drawText(x, p.texto, p.font, fitText(p.texto, p.font, (Wp - 16 * pxmm) / pxmm, th / pxmm) * pxmm, cx, t0 + th / 2);
    });
    const relief = rim ? R.union(R.inter(top, inner), rim) : R.inter(top, inner);
    return { parts: [part('Colgante', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y borde', R.geo(relief, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c2)], note: `Colgante de ${W} × ${H} mm con agujero de ${p.agujero} mm. Si no entra en tu cama, imprímelo en diagonal o bájale el alto.` };
  }
});

/* ---------- MARCADORES DE COPAS ---------- */
tool({
  id: 'copa', name: 'Marcadores de copas', cat: 'deco', emo: '🥂', grad: ['#f6d365', '#b5179e'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Anillos con nombre que se enganchan en el pie de la copa para que nadie confunda la suya. Souvenir ideal para casamientos y cumpleaños: usa “Lote” para todos los invitados.',
  params: [
    P.text('texto', 'Nombre', 'Sofi'), P.font('font', 'Tipografía', 'Pacifico'),
    P.sel('forma', 'Etiqueta', 'corazon', [['corazon', 'Corazón'], ['circulo', 'Círculo'], ['estrella', 'Estrella'], ['etiqueta', 'Rectángulo']]),
    P.num('tam', 'Tamaño de la etiqueta (mm)', 26, 16, 40, 0.5), P.num('tallo', 'Diámetro del pie de la copa (mm)', 8, 5, 14, 0.5),
    P.num('gbase', 'Grosor (mm)', 2.4, 1.6, 4, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Marcador', '#b5179e'), P.color('c2', 'Nombre', '#ffffff'),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const T = p.tam, ri = p.tallo / 2 + 0.3, ro = ri + 2.2, L = T + 2 * ro + 8, pxmm = clamp(Math.sqrt(2e6 / (L * (T + 8))), 8, 16), w = Math.ceil((L + 8) * pxmm), h = Math.ceil((T + 8) * pxmm), cy = h / 2;
    const rx = 4 * pxmm + ro * pxmm, tx = rx + (ro + T / 2 - 1) * pxmm, Tp = T * pxmm;
    const tag = (x, k = 1) => { const s = Tp * k; x.beginPath(); if (p.forma === 'corazon') { heartPath(x, tx, cy + s * 0.05, s * 1.12); x.fill(); } else if (p.forma === 'estrella') { starPath(x, tx, cy + s * 0.04, s * 0.56, s * 0.3); x.fill(); } else if (p.forma === 'etiqueta') { x.roundRect(tx - s / 2, cy - s * 0.36, s, s * 0.72, s * 0.14); x.fill(); } else { x.arc(tx, cy, s / 2, 0, 7); x.fill(); } };
    const body = drawField(w, h, x => { x.beginPath(); x.arc(rx, cy, ro * pxmm, 0, 7); x.fill(); x.fillRect(rx, cy - 1.8 * pxmm, tx - rx, 3.6 * pxmm); tag(x); });
    const cut = drawField(w, h, x => { x.beginPath(); x.arc(rx, cy, ri * pxmm, 0, 7); x.fill(); x.save(); x.translate(rx, cy); x.rotate(-Math.PI / 2 - 0.35); x.fillRect(0, -(p.tallo * 0.42) * pxmm, (ro + 1) * pxmm, p.tallo * 0.84 * pxmm); x.restore(); });
    const b2 = R.sub(body, cut), inner = drawField(w, h, x => tag(x, 0.78));
    const top = drawField(w, h, x => { if (p.texto.trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, Tp * 0.74 / pxmm, Tp * 0.42 / pxmm) * pxmm, tx, cy + (p.forma === 'corazon' ? -Tp * 0.04 : 0)); });
    return { parts: [part('Marcador', R.geo(b2, w, h, pxmm, 0, p.gbase), p.c1), part('Nombre', R.geo(R.inter(R.dilate(R.bin(top), w, h, 0.15 * pxmm), inner), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1 }), p.c2)], note: `Anillo para pies de copa de ${p.tallo} mm. Imprímelo en PETG o TPU para que se abra y cierre sin quebrarse. Para todos los invitados usa 📦 Lote.` };
  }
});

/* ---------- SEÑALÉTICA CON BRAILLE ---------- */
/* Braille español grado 1: letras, ñ, vocales acentuadas, ü, números (signo 3456) y signos básicos */
const BRAILLE = { a: '1', b: '12', c: '14', d: '145', e: '15', f: '124', g: '1245', h: '125', i: '24', j: '245', k: '13', l: '123', m: '134', n: '1345', o: '135', p: '1234', q: '12345', r: '1235', s: '234', t: '2345', u: '136', v: '1236', w: '2456', x: '1346', y: '13456', z: '1356', 'ñ': '12456', 'á': '12356', 'é': '2346', 'í': '34', 'ó': '346', 'ú': '23456', 'ü': '1256', '.': '3', ',': '2', ';': '23', ':': '25', '-': '36', '?': '26', '¿': '26', '!': '235', '¡': '235', '(': '126', ')': '345', '/': '6', ' ': '' };
const BR_NUM = '1234567890'.split('').reduce((o, d, k) => (o[d] = BRAILLE['abcdefghij'[k]], o), {});
function brailleCells(text, caps) {
  const out = []; let inNum = false;
  for (const ch of String(text)) {
    if (/[0-9]/.test(ch)) { if (!inNum) { out.push('3456'); inNum = true; } out.push(BR_NUM[ch]); continue; }
    if (inNum && /[a-j]/i.test(ch)) out.push('5'); inNum = false;
    const lo = ch.toLowerCase(); if (!(lo in BRAILLE)) continue;
    if (caps && ch !== lo) out.push('46'); out.push(BRAILLE[lo]);
  }
  return out;
}
tool({
  id: 'braille', name: 'Señalética con braille', cat: 'texto', emo: '⠃', grad: ['#e0eafc', '#1d3557'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Carteles para baños, oficinas, consultorios y comercios con texto en relieve y braille real (grado 1, español). Alto contraste y medidas de punto estándar.',
  params: [
    P.area('texto', 'Texto', 'Baño'), P.font('font', 'Tipografía (mejor sin adornos)', 'Montserrat'),
    P.sel('adorno', 'Pictograma', 'ninguno', ORN_OPTS), ADIMG(),
    P.chk('braille', 'Braille debajo del texto', true), P.chk('caps', 'Marcar mayúsculas en braille', false, { if: p => p.braille }),
    P.note('El braille se escribe según el texto (cada renglón, un renglón de braille). Puntos de 1.5 mm, separados 2.5 mm, celdas cada 6.2 mm.', { if: p => p.braille }),
    P.num('ancho', 'Ancho (mm)', 150, 60, 250, 1), P.num('alto', 'Alto (mm)', 150, 40, 250, 1),
    P.sel('fijacion', 'Fijación', 'cinta', [['cinta', 'Cinta doble faz'], ['tornillos', '2 agujeros para tornillos'], ['cuatro', '4 agujeros para tornillos']]),
    P.num('gbase', 'Grosor (mm)', 3, 2, 6, 0.2), P.num('rel', 'Relieve del texto (mm)', 1, 0.8, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Placa', '#1d3557'), P.color('c2', 'Texto, pictograma y braille', '#ffffff'),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const lines = String(p.texto).split('\n').map(s => s.trim()).filter(Boolean), cells = p.braille ? lines.map(l => brailleCells(l, p.caps)) : [];
    const maxC = cells.reduce((a, c) => Math.max(a, c.length), 0), mg = 10, needW = maxC ? maxC * 6.2 + 2 * mg : 0;
    const W = Math.max(p.ancho, needW), H = p.alto, pxmm = clamp(Math.sqrt(3e6 / ((W + 4) * (H + 4))), 8, 14), w = Math.ceil((W + 4) * pxmm), h = Math.ceil((H + 4) * pxmm), x0 = 2 * pxmm, y0 = 2 * pxmm, Wp = W * pxmm, Hp = H * pxmm, cx = w / 2;
    const plate = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, y0, Wp, Hp, 5 * pxmm); x.fill(); });
    const holes = p.fijacion === 'cinta' ? null : drawField(w, h, x => { const pts = p.fijacion === 'cuatro' ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0]]; for (const [sx, sy] of pts) { x.beginPath(); x.arc(cx + sx * (Wp / 2 - 6 * pxmm), y0 + Hp / 2 + sy * (Hp / 2 - 6 * pxmm), 2.2 * pxmm, 0, 7); x.fill(); } });
    const base = holes ? R.sub(plate, holes) : plate;
    const brH = cells.length ? cells.length * 10 + 4 : 0, pad = (p.fijacion === 'cinta' ? 8 : 13) * pxmm, orn = p.adorno !== 'ninguno';
    const areaT = y0 + pad, areaB = y0 + Hp - pad - brH * pxmm, avail = areaB - areaT, os = orn ? Math.min(avail * 0.55, Wp - 2 * pad) : 0;
    const top = drawField(w, h, x => {
      if (orn) ORNAMENTS[p.adorno][1](x, cx, areaT + os / 2, os);
      const t0 = areaT + (orn ? os + 4 * pxmm : 0), th = areaB - t0;
      if (lines.length && th > 4 * pxmm) drawText(x, lines.join('\n'), p.font, Math.min(fitText(lines.join('\n'), p.font, (Wp - 2 * pad) / pxmm, th / pxmm), 45) * pxmm, cx, t0 + th / 2);
    });
    /* Puntos de braille como cúpulas (tres escalones) */
    const by0 = y0 + Hp - pad - brH * pxmm + 4 * pxmm, dots = [];
    cells.forEach((row, li) => { const rw = row.length * 6.2 - 3.7, sx = cx - rw / 2 * pxmm; row.forEach((cell, ci) => { for (const d of cell) { const k = +d - 1, col = k < 3 ? 0 : 1, rr = k % 3; dots.push([sx + (ci * 6.2 + col * 2.5) * pxmm, by0 + (li * 10 + rr * 2.5) * pxmm]); } }); });
    const domes = [[0.75, 0, 0.35], [0.6, 0.34, 0.2], [0.42, 0.53, 0.17]].map(([r, z, dz]) => dots.length ? R.geo(drawField(w, h, x => { for (const [a, b] of dots) { x.beginPath(); x.arc(a, b, r * pxmm, 0, 7); x.fill(); } }), w, h, pxmm, p.gbase - 0.01 + z, dz + 0.01, { minArea: 0.2, eps: 0.1 }) : null);
    const textGeo = R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 });
    const parts = [part('Placa', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y braille', merge([textGeo, ...domes]), p.c2)];
    const notes = [`Cartel de ${W.toFixed(0)} × ${H} mm.`];
    if (needW > p.ancho) notes.push(`Se ensanchó a ${needW.toFixed(0)} mm para que entre el braille.`);
    if (cells.length) notes.push(`${cells.reduce((a, c) => a + c.length, 0)} celdas de braille. Imprime la placa acostada con capa de 0.12 mm para que los puntos salgan redondos, y pide que una persona que lea braille lo revise antes de entregar.`);
    if (p.rel < 0.8) notes.push('Para que el texto se lea al tacto, usa al menos 0.8 mm de relieve.');
    return { parts, note: notes.join(' ') };
  }
});

/* ---------- ETIQUETAS PARA VALIJAS ---------- */
tool({
  id: 'equipaje', name: 'Etiquetas para valijas', cat: 'texto', emo: '🧳', grad: ['#89f7fe', '#66a6ff'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Etiquetas para valijas, mochilas y bolsos con nombre y un QR de Almix ID (te avisan con su ubicación) o a tu WhatsApp. Con ranura para la correa.',
  params: [
    P.text('texto', 'Nombre', 'Valentina Gómez'), P.text('tel', 'Teléfono (con código de país)', '5491122334455'), P.text('linea', 'Frase', 'Si encontrás mi valija, escribime'),
    P.font('font', 'Tipografía', 'Righteous'),
    P.sel('qrModo', 'El QR abre', 'almixid', [['almixid', 'Almix ID: te avisan con su ubicación (recomendado)'], ['whatsapp', 'Tu WhatsApp'], ['ninguno', 'Sin QR']]),
    P.text('idCode', 'Código Almix ID', '', { if: p => p.qrModo === 'almixid' }),
    P.note('<button type="button" class="btn acc sm owner" data-aid="pertenencias">🎟 Usar un código nuevo</button> El dueño lo activa con la tarjeta (código y PIN) en id.almix.com.ar y elige qué se muestra.', { if: p => p.qrModo === 'almixid' }),
    P.chk('verTel', 'Mostrar el teléfono', true),
    P.num('ancho', 'Ancho (mm)', 90, 60, 130, 1), P.num('alto', 'Alto (mm)', 55, 40, 90, 1), P.num('gbase', 'Grosor (mm)', 3, 2, 5, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1), P.chk('borde', 'Borde en relieve', true),
    P.hdr('Colores'), P.color('c1', 'Etiqueta (clara)', '#ffd166'), P.color('c2', 'Texto y QR (oscuro)', '#1d3557'),
    ...TSP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const W = p.ancho, H = p.alto, slotW = 9, pxmm = clamp(Math.sqrt(3e6 / ((W + 4) * (H + 4))), 8, 14), w = Math.ceil((W + 4) * pxmm), h = Math.ceil((H + 4) * pxmm), x0 = 2 * pxmm, y0 = 2 * pxmm, Wp = W * pxmm, Hp = H * pxmm, cy = y0 + Hp / 2;
    const plate = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, y0, Wp, Hp, 6 * pxmm); x.fill(); });
    const slot = drawField(w, h, x => { x.beginPath(); x.roundRect(x0 + 3.5 * pxmm, cy - Hp * 0.32, 3.5 * pxmm, Hp * 0.64, 1.75 * pxmm); x.fill(); });
    const base = R.sub(plate, slot), rim = p.borde ? R.sub(base, drawField(w, h, x => { x.beginPath(); x.roundRect(x0 + 1.3 * pxmm, y0 + 1.3 * pxmm, Wp - 2.6 * pxmm, Hp - 2.6 * pxmm, 5 * pxmm); x.fill(); })) : null;
    const num = String(p.tel || '').replace(/\D/g, ''); let q = null;
    const qrUrl = p.qrModo === 'almixid' ? aidURL(p.idCode) : p.qrModo === 'whatsapp' && num ? 'https://wa.me/' + num : (p.qrModo === undefined && p.qr && num ? 'https://wa.me/' + num : '');
    if (qrUrl) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; q = qrcode(0, 'L'); q.addData(qrUrl); q.make(); }
    const m = 4 * pxmm, cx0 = x0 + slotW * pxmm, qs = q ? Math.min(Hp - 2 * m, Math.max(q.getModuleCount() * 1.05 * pxmm, Wp * 0.3)) : 0, qx = x0 + Wp - m - qs, tx0 = cx0, tx1 = q ? qx - 3 * pxmm : x0 + Wp - m, tw = tx1 - tx0, tc = (tx0 + tx1) / 2;
    const txt = drawField(w, h, x => {
      const rows = [[p.texto, p.font, 0.3], [p.linea, 'Poppins', 0.11], [p.verTel && num ? '+' + num : '', 'Poppins', 0.13]].filter(r => String(r[0]).trim());
      const tot = rows.reduce((a, r) => a + r[2], 0) + (rows.length - 1) * 0.06; let y = cy - Hp * tot / 2;
      for (const r of rows) { drawText(x, r[0], r[1], fitText(r[0], r[1], tw / pxmm, Hp * r[2] / pxmm) * pxmm, tc, y + Hp * r[2] / 2); y += Hp * (r[2] + 0.06); }
    });
    const top = R.union(R.dilate(R.bin(txt), w, h, 0.18 * pxmm), q ? drawField(w, h, x => drawQR(x, q, qx, cy - qs / 2, qs)) : null, rim);
    const mod = q ? qs / q.getModuleCount() / pxmm : 0;
    return { parts: [part('Etiqueta', R.geo(base, w, h, pxmm, 0, p.gbase), p.c1), part('Texto y QR', R.geo(R.inter(top, base), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 1.5, eps: 0.2 }), p.c2)], note: `Etiqueta de ${W} × ${H} mm con ranura para una correa de hasta 25 mm.${q ? ` QR con cuadraditos de ${mod.toFixed(2)} mm${mod < 0.8 ? ': agranda la etiqueta para que se escanee bien' : ''}.` : ''} Usa PETG o TPU para que aguante los golpes.${p.qrModo === 'almixid' ? (p.idCode ? ` Almix ID ${String(p.idCode).toUpperCase()}: incluye su tarjeta de activación en el paquete.` : CUSTOMER ? ' El código y el PIN para activarlo vienen con tu pedido.' : ' ⚠ Falta el código Almix ID: el QR abre la demo. Toca “🎟 Usar un código nuevo”.') : ''}` };
  }
});

/* ---------- CARTEL DE MOSTRADOR NFC ---------- */
/* El chip se mete por una ranura que llega al borde de arriba: no hace falta pausar la impresión. */
tool({
  id: 'nfcstand', name: 'Cartel de mostrador NFC', cat: 'negocio', emo: '🪧', grad: ['#c2e9fb', '#1d3557'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Cartel parado para el mostrador o la mesa con un chip NFC escondido: tus clientes acercan el celular y se abre tu Instagram, WhatsApp, menú o reseñas.',
  params: [
    P.area('texto', 'Texto', 'Acercá tu celular\ny seguinos'), P.text('sub', 'Debajo', '@almix.3d'), P.font('font', 'Tipografía', 'Montserrat'),
    P.chk('icono', 'Ícono "acerca tu celular"', true),
    P.chk('qrAtras', 'QR en la parte de atrás <em>para celulares sin NFC: abre el mismo enlace que el chip</em>', false), P.text('url', 'Enlace del QR (el mismo que grabás en el chip)', 'https://instagram.com/almix.3d', { if: p => p.qrAtras }),
    P.sel('tag', 'Chip NFC (sticker)', '25', [['25', 'Redondo 25 mm (NTAG213/215)'], ['30', 'Redondo 30 mm'], ['20', 'Redondo 20 mm']]),
    P.num('ancho', 'Ancho (mm)', 90, 60, 150, 1), P.num('alto', 'Alto (mm)', 120, 70, 180, 1), P.num('grosor', 'Grosor del cartel (mm)', 4, 3, 7, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Cartel', '#1d3557'), P.color('c2', 'Texto (y fondo del QR de atrás)', '#ffffff'),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const W = p.ancho, H = p.alto, mg = 4, pxmm = clamp(Math.sqrt(2.5e6 / ((W + 2 * mg) * (H + 2 * mg))), 5, 10), w = Math.ceil((W + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm);
    const x0 = mg * pxmm, y0 = mg * pxmm, Wp = W * pxmm, Hp = H * pxmm, cx = w / 2, td = +p.tag, chipY = y0 + Hp * 0.36;
    const plate = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, y0, Wp, Hp, 6 * pxmm); x.fill(); });
    const slot = drawField(w, h, x => { const r = (td / 2 + 0.4) * pxmm; x.beginPath(); x.arc(cx, chipY, r, 0, 7); x.fill(); x.fillRect(cx - r, y0 - 2, 2 * r, chipY - y0 + 2); });
    const back = 1.2, prof = 0.9, front = Math.max(0.8, p.grosor - back - prof);
    // QR atrás: fondo claro (color del texto) incrustado en la cara de atrás, en espejo; los cuadraditos quedan del color del cartel
    let qbg = null, qMod = 0; const inl = 0.6;
    if (p.qrAtras && String(p.url || '').trim()) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(String(p.url).trim()); q.make();
      const S = Math.min(W - 16, H * 0.5) * pxmm, n = q.getModuleCount(), m = S / (n + 4), bx = cx - S / 2, by = y0 + Hp * 0.68 - S / 2, mir = x => { x.translate(w, 0); x.scale(-1, 1); }; qMod = m / pxmm;
      const sq = drawField(w, h, x => { mir(x); x.beginPath(); x.roundRect(bx, by, S, S, m); x.fill(); });
      qbg = R.sub(sq, drawField(w, h, x => { mir(x); drawQR(x, q, bx + 2 * m, by + 2 * m, S - 4 * m); }));
    }
    const body = merge([qbg ? merge([R.geo(R.sub(plate, qbg), w, h, pxmm, 0, inl + 0.01), R.geo(plate, w, h, pxmm, inl, back - inl)]) : R.geo(plate, w, h, pxmm, 0, back), R.geo(R.sub(plate, slot), w, h, pxmm, back - 0.01, prof + 0.02), R.geo(plate, w, h, pxmm, back + prof, front)]);
    const top = drawField(w, h, x => {
      if (p.icono) NFC_ICON(x, cx, chipY, Math.min(Wp * 0.42, (td + 8) * pxmm));
      const t0 = chipY + (td / 2 + 8) * pxmm, t1 = y0 + Hp - (p.sub ? 16 : 8) * pxmm;
      if (String(p.texto).trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, (Wp - 14 * pxmm) / pxmm, (t1 - t0) / pxmm) * pxmm, cx, (t0 + t1) / 2);
      if (p.sub) drawText(x, p.sub, 'Poppins', Math.min(6, fitText(p.sub, 'Poppins', (Wp - 16 * pxmm) / pxmm, 7)) * pxmm, cx, y0 + Hp - 9 * pxmm);
    });
    const rel = R.geo(R.inter(R.dilate(R.bin(top), w, h, 0.15 * pxmm), plate), w, h, pxmm, p.grosor - 0.01, p.rel + 0.01, { minArea: 1.5 });
    const T = p.grosor, BD = 46, bp = 6, BW = W + 10, bw = Math.ceil((BW + 4) * bp), bh = Math.ceil((BD + 4) * bp);
    const baseF = drawField(bw, bh, x => { x.beginPath(); x.roundRect(2 * bp, 2 * bp, BW * bp, BD * bp, 6 * bp); x.fill(); });
    const base = R.geo(baseF, bw, bh, bp, 0, 5); base.translate(-bw / bp / 2, -bh / bp / 2, 0);
    const lift = 5 - 0.01 - mg, yPos = T / 2 + 4;
    const g = standPanel(body, w / pxmm, yPos, lift), r = standPanel(rel, w / pxmm, yPos, lift), qg = qbg ? standPanel(R.geo(qbg, w, h, pxmm, 0, inl, { minArea: 1, eps: 0.2 }), w / pxmm, yPos, lift) : null;
    return { parts: [part('Cartel', merge([base, g]), p.c1), part('Texto', r, p.c2), qg ? part('Fondo del QR (atrás)', qg, p.c2) : null].filter(Boolean), note: `Cartel de ${W} × ${H} mm.${qg ? ` QR atrás con cuadraditos de ${qMod.toFixed(2)} mm: va incrustado en la cara de atrás y en espejo dentro del archivo, se lee derecho desde atrás. Los cuadraditos salen del color del cartel y el fondo del color del texto.` : p.qrAtras ? ' Falta el enlace del QR.' : ''} Se imprime parado, en una pieza. Al terminar, mete el sticker NFC de ${td} mm por la ranura de arriba hasta el fondo y tapa la ranura con una gota de pegamento. Graba el enlace con la app gratuita “NFC Tools”. Ojo: el texto en otro color obliga a cambiar de filamento en cada capa (mucha purga y tiempo); en un solo color sale mucho más barato.` };
  }
});

/* ---------- IDENTIFICADOR ESCOLAR (mochila, chapita o llavero, con QR y/o chip NFC) ---------- */
const idOn = p => p.qr || p.nfc;
/* Mochilita Almix ID: nombre arriba, bolsillo con cierre y tiras en relieve, QR siempre atrás; con chip, el bolsillo lleva el símbolo NFC y un texto */
function nfcIcon(x, cx, cy, L) {
  const lw = Math.max(L * 0.085, 1), r = L * 0.2; x.lineWidth = lw; x.lineCap = 'round';
  x.beginPath(); x.roundRect(cx - L / 2 + lw / 2, cy - L / 2 + lw / 2, L - lw, L - lw, r); x.stroke();
  const ox = cx - L * 0.22; x.beginPath(); x.arc(ox, cy, L * 0.07, 0, 7); x.fill();
  for (const k of [0.17, 0.29, 0.41]) { x.beginPath(); x.arc(ox, cy, L * k, -0.85, 0.85); x.stroke(); }
}
function mochilaID(p, q, td) {
  const W = p.ancho, H = W * 1.22, mg = 8, pxmm = clamp(Math.sqrt(3e6 / ((W + 2 * mg) * (H + 2 * mg))), 8, 14), u = pxmm;
  const w = Math.ceil((W + 2 * mg) * u), h = Math.ceil((H + 2 * mg) * u), x0 = mg * u, y0 = mg * u, Wp = W * u, Hp = H * u, cx = w / 2;
  const s = 0.065 * Wp, bx0 = x0 + s, bw = Wp - 2 * s, bt = y0 + 0.15 * Hp, bb = y0 + Hp, bh = bb - bt;
  const bodyPath = () => { const P = new Path2D(); P.roundRect(bx0, bt, bw, bh, [0.36 * bw, 0.36 * bw, 0.14 * bw, 0.14 * bw]); return P; };
  const hc = y0 + 0.085 * Hp, tabR = 0.15 * Wp;
  const straps = [[x0, 1], [x0 + Wp - 2 * s, -1]].map(([sx]) => [sx, bt + 0.4 * bh, 2 * s, 0.36 * bh]);
  const shape = drawField(w, h, x => { x.fill(bodyPath()); x.beginPath(); x.arc(cx, hc, tabR, 0, 7); x.fill(); x.fillRect(cx - tabR, hc, 2 * tabR, bt - hc + 0.1 * bh); for (const [a, b, c, d] of straps) { x.beginPath(); x.roundRect(a, b, c, d, s * 0.6); x.fill(); } });
  const hole = drawField(w, h, x => { x.beginPath(); x.arc(cx, hc, Math.max(2.4 * u, 0.055 * Wp), 0, 7); x.fill(); });
  const base = R.sub(shape, hole);
  // bolsillo, cierre y tirador
  const px0 = bx0 + 0.1 * bw, pw = bw * 0.8, py0 = bt + 0.5 * bh, py1 = bb - 0.08 * bh, ph = py1 - py0, zy = py0 + 0.2 * ph, lw = Math.max(1.3 * u, 0.022 * Wp);
  const atras = !!q, hasTxt = td || atras, l1 = td ? String(p.bolsillo ?? 'Acercá el celu') : 'Escaneá atrás', l2 = td && atras ? 'o QR atrás' : '';
  const det = drawField(w, h, x => {
    x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); x.roundRect(px0, py0, pw, ph, 0.12 * pw); x.stroke();
    x.fillRect(px0, zy - lw * 0.45, pw, lw * 0.9);
    x.beginPath(); x.roundRect(px0 + 0.86 * pw - lw * 1.3, zy, lw * 1.3, ph * 0.16, lw * 0.6); x.fill();
    for (const [a, b, c, d] of straps) { const i = 0.9 * u; x.beginPath(); x.roundRect(a + i, b + i, c - 2 * i, d - 2 * i, s * 0.4); x.fill(); }
    // nombre (y curso) en la parte de arriba
    const ny0 = bt + 0.1 * bh, ny1 = py0 - 0.06 * bh, nh = ny1 - ny0, nw = bw * 0.8, nm = String(p.nombre || '').trim(), cu = String(p.curso || '').trim();
    if (nm && cu) { const h1 = nh * 0.66, h2 = nh * 0.26; drawText(x, nm, p.font, fitText(nm, p.font, nw / u, h1 * 0.92 / u) * u, cx, ny0 + h1 / 2); drawText(x, cu, 'Poppins', fitText(cu, 'Poppins', nw * 0.7 / u, h2 * 0.9 / u) * u, cx, ny1 - h2 / 2); }
    else if (nm) drawText(x, nm, p.font, fitText(nm, p.font, nw / u, nh * 0.9 / u) * u, cx, ny0 + nh / 2);
    // contenido del bolsillo
    const iy0 = zy + ph * 0.16 + lw * 0.6, iy1 = py1 - lw * 1.2, ih = iy1 - iy0, icy = (iy0 + iy1) / 2, ix0 = px0 + lw * 1.8, ix1 = px0 + pw - lw * 1.8;
    if (td) {
      const L = Math.min(ih * 0.9, 0.22 * pw); nfcIcon(x, ix0 + L / 2, icy, L);
      const tx0 = ix0 + L + 1.4 * u, tw = ix1 - tx0, rows = [l1, l2].filter(t => t.trim());
      if (rows.length === 2) { const rh = ih * 0.4, fs = Math.min(fitText(rows[0], 'Poppins', tw / u, rh / u), fitText(rows[1], 'Poppins', tw / u, rh / u)) * u; drawText(x, rows[0], 'Poppins', fs, tx0 + tw / 2, icy - fs * 0.62); drawText(x, rows[1], 'Poppins', fs, tx0 + tw / 2, icy + fs * 0.62); }
      else if (rows.length) drawText(x, rows[0], 'Poppins', fitText(rows[0], 'Poppins', tw / u, ih * 0.55 / u) * u, tx0 + tw / 2, icy);
    } else if (hasTxt) drawText(x, l1, 'Poppins', fitText(l1, 'Poppins', (pw - lw * 4) / u, ih * 0.55 / u) * u, px0 + pw / 2, icy);
    else if (p.adorno !== 'ninguno' && ORNAMENTS[p.adorno]) ORNAMENTS[p.adorno][1](x, px0 + pw / 2, icy, ih * 0.9);
  });
  const top = R.dilate(R.bin(det), w, h, 0.12 * u);
  const rim = drawField(w, h, x => { x.lineWidth = 2.4 * u; x.stroke(bodyPath()); });
  // QR atrás: incrustado en la cara que apoya en la cama, en espejo, con margen de 2 cuadraditos
  let qbg = null, qb = null, qbS = 0; const inl = 0.6;
  if (atras) { qbS = Math.min(0.66 * (bw / u), 0.6 * (bh / u)); const n = q.getModuleCount(), S = qbS * u, mq = S / (n + 4), bxq = cx - S / 2, byq = bt + bh * 0.52 - S / 2, mir = x => { x.translate(w, 0); x.scale(-1, 1); };
    qbg = drawField(w, h, x => { mir(x); x.beginPath(); x.roundRect(bxq, byq, S, S, mq); x.fill(); });
    qb = drawField(w, h, x => { mir(x); drawQR(x, q, bxq + 2 * mq, byq + 2 * mq, S - 4 * mq); }); }
  const floor = z => qbg ? merge([R.geo(R.sub(base, qbg), w, h, u, 0, inl + 0.01), R.geo(base, w, h, u, inl, z - inl)]) : R.geo(base, w, h, u, 0, z);
  let body, pauseZ = 0;
  if (td) { const z1 = 0.8, pr = 0.9, rest = Math.max(0.8, p.gbase - z1 - pr); pauseZ = z1 + pr;
    const ch = drawField(w, h, x => { x.beginPath(); x.arc(cx, bt + bh * 0.52, (td / 2 + 0.3) * u, 0, 7); x.fill(); });
    body = merge([floor(z1), R.geo(R.sub(base, ch), w, h, u, z1 - 0.01, pr + 0.02), R.geo(base, w, h, u, pauseZ, rest)]); }
  else body = floor(p.gbase);
  const G = td ? 0.8 + 0.9 + Math.max(0.8, p.gbase - 1.7) : p.gbase, rel = p.rel;
  const parts = [part('Cuerpo', merge([body, R.geo(R.sub(R.inter(rim, base), top), w, h, u, G - 0.01, rel * 0.6 + 0.01, { minArea: 1 })]), p.c1),
    part('Nombre y detalles', R.geo(R.inter(top, base), w, h, u, G - 0.01, rel + 0.01, { minArea: 1.2 }), p.c2)];
  if (qbg) { parts.push(part('Fondo del QR (atrás)', R.geo(R.sub(qbg, qb), w, h, u, 0, inl, { minArea: 1, eps: 0.2 }), p.cqr || '#ffffff')); parts.push(part('QR (atrás)', R.geo(R.inter(qb, qbg), w, h, u, 0, inl, { minArea: 1, eps: 0.2 }), p.cqm || '#1d1f2b')); }
  if (td) parts[0].chip = true;
  const notes = [];
  if (q) { const mod = qbS / (q.getModuleCount() + 4); notes.push(mod < 0.8 ? `⚠ Los cuadraditos del QR miden ${mod.toFixed(2)} mm: agranda el ancho a ${Math.ceil(W * 0.8 / mod)} mm para que se escanee bien.` : `QR atrás con cuadraditos de ${mod.toFixed(2)} mm, incrustado en las primeras capas (0 a 0.6 mm) y en espejo dentro del archivo: se lee derecho desde atrás. No lo des vuelta en el laminador.`); }
  if (idOn(p)) notes.push(p.idCode ? `Almix ID ${String(p.idCode).toUpperCase()}: incluye su tarjeta de activación en el paquete.` : CUSTOMER ? 'El código y el PIN para activarlo vienen con tu pedido.' : '⚠ Falta el código Almix ID: el QR abre la demo. Toca “🎟 Usar un código nuevo” antes de descargar.');
  if (td) notes.push(`Chip NFC de ${td} mm: pausa la impresión a ${pauseZ.toFixed(2)} mm, mete el sticker en el hueco y sigue. Graba en el chip el mismo enlace del QR (${aidURL(p.idCode)}) con la app “NFC Tools”.`);
  return { parts: parts.filter(Boolean), note: notes.join(' '), html: td ? `<b>Pausa para el chip</b><br>A los <b>${pauseZ.toFixed(2)} mm</b>: mete el sticker NFC y sigue imprimiendo.` : undefined };
}
tool({
  id: 'idescolar', name: 'Identificador para mochilas', cat: 'texto', emo: '🎒', grad: ['#fbc2eb', '#3a86ff'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Identificador con forma de mochila, chapita o llavero, con el nombre y, si quieres, un QR y/o un chip NFC que abren una ficha para avisar a la familia si se pierde.',
  params: [
    P.seg('forma', 'Diseño', 'mochila', [['mochila', 'Mochila'], ['chapita', 'Chapita'], ['llavero', 'Llavero']]),
    P.text('nombre', 'Nombre', 'Valentina'), P.text('curso', 'Curso o grado (opcional)', '3° B'), P.font('font', 'Tipografía', 'Fredoka'),
    P.sel('adorno', 'Ícono (si no lleva QR)', 'estrella', ORN_OPTS.filter(o => o[0] !== 'imagen')),
    P.chk('qr', 'Agregar QR (abre la ficha)', true), P.chk('qrAtras', 'QR en la parte de atrás <em>adelante quedan el nombre, el ícono y “Escaneá atrás”</em>', false, { if: p => p.qr && p.forma !== 'mochila' }), P.note('En la mochila el QR va siempre atrás: adelante quedan el nombre y el bolsillo.', { if: p => p.qr && p.forma === 'mochila' }), P.chk('nfc', 'Agregar chip NFC (abre la misma ficha)', false),
    P.text('bolsillo', 'Texto del bolsillo (junto al símbolo NFC)', 'Acercá el celu', { if: p => p.nfc && p.forma === 'mochila' }),
    P.sel('tag', 'Chip NFC (sticker)', '25', [['25', 'Redondo 25 mm (NTAG213/215)'], ['20', 'Redondo 20 mm']], { if: p => p.nfc }),
    P.text('idCode', 'Código Almix ID', '', { if: idOn }),
    P.note('<button type="button" class="btn acc sm owner" data-aid="escolar">🎟 Usar un código nuevo</button> El QR y el chip abren id.almix.com.ar con este código. La familia lo activa con la tarjeta (código y PIN) y carga a quién avisar; el nombre del chico nunca se muestra.', { if: idOn }),
    P.num('ancho', 'Ancho (mm)', 62, 40, 100, 1), P.num('gbase', 'Grosor (mm)', 3.2, 2.4, 6, 0.2), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2, 0.1),
    P.hdr('Colores'), P.color('c1', 'Cuerpo', '#3a86ff'), P.color('c2', 'Nombre, detalles y QR de adelante', '#1d1f2b'), P.color('cqr', 'Fondo del QR de atrás', '#ffffff', { if: p => p.qr && (p.qrAtras || p.forma === 'mochila') }), P.color('cqm', 'Cuadraditos del QR de atrás', '#1d1f2b', { if: p => p.qr && p.forma === 'mochila' }),
    ...TSP(),
  ],
  async build(p) {
    await ensureFont(p.font); await ensureFont('Poppins');
    const F = p.forma, W = p.ancho, H = F === 'mochila' ? W * 1.22 : F === 'chapita' ? W * 0.62 : W * 0.42, mg = 8, pxmm = clamp(Math.sqrt(3e6 / ((W + 2 * mg) * (H + 2 * mg))), 8, 14);
    const w = Math.ceil((W + 2 * mg) * pxmm), h = Math.ceil((H + 2 * mg) * pxmm), x0 = mg * pxmm, y0 = mg * pxmm, Wp = W * pxmm, Hp = H * pxmm, cx = w / 2;
    let q = null; if (p.qr) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; q = qrcode(0, 'L'); q.addData(aidURL(p.idCode)); q.make(); }
    const td = p.nfc ? (F === 'llavero' ? 20 : +p.tag) : 0, atras = !!(q && p.qrAtras), qf = atras ? null : q, hint = atras ? 'Escaneá atrás' : '';
    if (F === 'mochila') return mochilaID(p, q, td);
    let shape, hole, pocket = null, qx = 0, qy = 0, qs = 0, chip = null, textBox, ornBox = null, hintBox = null, qbS = 0, qbY = 0;
    if (F === 'mochila') {
      const bt = y0 + 0.17 * Hp, hc = y0 + 0.13 * Hp;
      shape = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, bt, Wp, Hp - (bt - y0), 0.2 * Wp); x.fill(); x.beginPath(); x.arc(cx, hc, 0.17 * Wp, 0, 7); x.fill(); x.fillRect(x0 + 0.06 * Wp, bt + 0.05 * Hp, 0.05 * Wp, 0.5 * Hp); x.fillRect(x0 + 0.89 * Wp, bt + 0.05 * Hp, 0.05 * Wp, 0.5 * Hp); });
      hole = drawField(w, h, x => { x.beginPath(); x.arc(cx, hc, 0.1 * Wp, 0, 7); x.fill(); });
      const py0 = y0 + 0.62 * Hp, py1 = y0 + 0.95 * Hp;
      pocket = drawField(w, h, x => { x.beginPath(); x.roundRect(x0 + 0.1 * Wp, py0, 0.8 * Wp, py1 - py0, 0.08 * Wp); x.fill(); });
      textBox = [cx, (py0 + py1) / 2, 0.72 * Wp, (py1 - py0) * 0.8];
      if (qf) { qs = Math.min(0.38 * Hp, 0.66 * Wp); qx = cx - qs / 2; qy = y0 + 0.215 * Hp; } else if (atras) { ornBox = [cx, y0 + 0.365 * Hp, 0.25 * Hp]; hintBox = [cx, y0 + 0.555 * Hp, 0.62 * Wp, 0.065 * Hp]; } else ornBox = [cx, y0 + 0.4 * Hp, 0.32 * Hp];
      qbS = Math.min(0.66 * W, 0.62 * H); qbY = y0 + 0.585 * Hp;
      chip = [cx, (py0 + py1) / 2];
    } else {
      const tabR = (F === 'chapita' ? 4.6 : 4.2) * pxmm, tx = x0 + 1 * pxmm;
      shape = drawField(w, h, x => { x.beginPath(); x.roundRect(x0, y0, Wp, Hp, Math.min(Hp * 0.18, 5 * pxmm)); x.fill(); x.beginPath(); x.arc(tx - 3 * pxmm, y0 + Hp / 2, tabR, 0, 7); x.fill(); });
      hole = drawField(w, h, x => { x.beginPath(); x.arc(tx - 3.6 * pxmm, y0 + Hp / 2, 1.9 * pxmm, 0, 7); x.fill(); });
      const m = 3 * pxmm; let left = x0 + m, right = x0 + Wp - m;
      if (qf) { qs = Hp - 2 * m; qx = right - qs; qy = y0 + m; right = qx - 2 * pxmm; }
      else if (F === 'chapita') { ornBox = [left + (Hp - 2 * m) * 0.45, y0 + Hp / 2, (Hp - 2 * m) * 0.8]; left += (Hp - 2 * m) * 0.95; }
      textBox = [(left + right) / 2, y0 + Hp / 2, right - left, Hp - 2 * m];
      chip = [x0 + Wp * (qf ? 0.36 : 0.5), y0 + Hp / 2]; qbS = H - 4; qbY = y0 + Hp / 2;
    }
    const base = R.sub(shape, hole);
    const txt = drawField(w, h, x => {
      const [tcx, tcy, tw, th] = textBox, rows = [[p.nombre, p.font, hint && !hintBox ? (p.curso ? 0.48 : 0.66) : p.curso ? 0.62 : 1], [p.curso, 'Poppins', hint && !hintBox ? 0.22 : 0.28], [hintBox ? '' : hint, 'Poppins', 0.2]].filter(r => String(r[0]).trim());
      let y = tcy - th * (rows.length > 1 ? 0.45 : 0.5) + 0;
      if (rows.length === 1) drawText(x, rows[0][0], rows[0][1], fitText(rows[0][0], rows[0][1], tw / pxmm, th * 0.9 / pxmm) * pxmm, tcx, tcy);
      else for (const r of rows) { const rh = th * r[2]; drawText(x, r[0], r[1], fitText(r[0], r[1], tw / pxmm, rh * 0.9 / pxmm) * pxmm, tcx, y + rh / 2); y += rh + th * 0.06; }
      if (ornBox && p.adorno !== 'ninguno') ORNAMENTS[p.adorno][1](x, ornBox[0], ornBox[1], ornBox[2]);
      if (hintBox) drawText(x, hint, 'Poppins', fitText(hint, 'Poppins', hintBox[2] / pxmm, hintBox[3] / pxmm) * pxmm, hintBox[0], hintBox[1]);
    });
    const qrF = qf ? drawField(w, h, x => drawQR(x, q, qx, qy, qs)) : null;
    // QR atrás: incrustado en la cara que apoya en la cama, en espejo para que se lea derecho desde atrás, con fondo claro y margen de 2 cuadraditos
    let qbg = null, qb = null; const inl = 0.6;
    if (atras) { const n = q.getModuleCount(), S = qbS * pxmm, mq = S / (n + 4), bx = cx - S / 2, by = qbY - S / 2, mir = x => { x.translate(w, 0); x.scale(-1, 1); };
      qbg = drawField(w, h, x => { mir(x); x.beginPath(); x.roundRect(bx, by, S, S, mq); x.fill(); });
      qb = drawField(w, h, x => { mir(x); drawQR(x, q, bx + 2 * mq, by + 2 * mq, S - 4 * mq); }); }
    const floor = z => qbg ? merge([R.geo(R.sub(base, qbg), w, h, pxmm, 0, inl + 0.01), R.geo(base, w, h, pxmm, inl, z - inl)]) : R.geo(base, w, h, pxmm, 0, z);
    const top = R.dilate(R.bin(txt), w, h, 0.16 * pxmm);
    let body, pauseZ = 0;
    if (td) {
      const z1 = 0.8, pr = 0.9, rest = Math.max(0.8, p.gbase - z1 - pr); pauseZ = z1 + pr;
      const ch = drawField(w, h, x => { x.beginPath(); x.arc(chip[0], chip[1], (td / 2 + 0.3) * pxmm, 0, 7); x.fill(); });
      body = merge([floor(z1), R.geo(R.sub(base, ch), w, h, pxmm, z1 - 0.01, pr + 0.02), R.geo(base, w, h, pxmm, pauseZ, rest)]);
    } else body = floor(p.gbase);
    const G = td ? 0.8 + 0.9 + Math.max(0.8, p.gbase - 1.7) : p.gbase, pk = 0.6;
    const parts = [part('Cuerpo', body, p.c1)];
    if (pocket) { parts.push(part('Bolsillo', R.geo(R.inter(pocket, base), w, h, pxmm, G - 0.01, pk + 0.01), p.c3)); parts.push(part(qf ? 'Nombre y QR' : 'Nombre', merge([R.geo(R.inter(top, pocket), w, h, pxmm, G + pk - 0.01, p.rel + 0.01, { minArea: 1.5 }), qrF ? R.geo(qrF, w, h, pxmm, G - 0.01, p.rel + 0.01, { minArea: 1, eps: 0.2 }) : null, R.geo(R.sub(R.inter(top, base), pocket), w, h, pxmm, G - 0.01, p.rel + 0.01, { minArea: 1.5 })]), p.c2)); }
    else parts.push(part(qf ? 'Nombre y QR' : 'Nombre', R.geo(R.inter(R.union(top, qrF), base), w, h, pxmm, G - 0.01, p.rel + 0.01, { minArea: 1.5, eps: 0.2 }), p.c2));
    if (qbg) { parts.push(part('Fondo del QR (atrás)', R.geo(R.sub(qbg, qb), w, h, pxmm, 0, inl, { minArea: 1, eps: 0.2 }), p.cqr || '#ffffff')); parts.push(part('QR (atrás)', R.geo(R.inter(qb, qbg), w, h, pxmm, 0, inl, { minArea: 1, eps: 0.2 }), p.c2)); }
    if (td) parts[0].chip = true;
    const mod = qf ? qs / q.getModuleCount() / pxmm : atras ? qbS / (q.getModuleCount() + 4) : 0, notes = [];
    if (q) notes.push(mod < 0.8 ? `⚠ Los cuadraditos del QR miden ${mod.toFixed(2)} mm: agranda el ancho a ${Math.ceil(W * 0.8 / mod)} mm para que se escanee bien.` : `QR con cuadraditos de ${mod.toFixed(2)} mm.${atras ? ' El QR va atrás, incrustado en las primeras capas (0 a 0.6 mm) y en espejo dentro del archivo: se lee derecho desde atrás. No lo des vuelta en el laminador.' : ''}`);
    if (idOn(p)) notes.push(p.idCode ? `Almix ID ${String(p.idCode).toUpperCase()}: incluye su tarjeta de activación en el paquete.` : CUSTOMER ? 'El código y el PIN para activarlo vienen con tu pedido.' : '⚠ Falta el código Almix ID: el QR abre la demo. Toca “🎟 Usar un código nuevo” antes de descargar.');
    if (td) notes.push(`Chip NFC de ${td} mm: pausa la impresión a ${pauseZ.toFixed(2)} mm, mete el sticker en el hueco y sigue. Graba en el chip el mismo enlace del QR (${aidURL(p.idCode)}) con la app “NFC Tools”.`);
    return { parts, note: notes.join(' '), html: td ? `<b>Pausa para el chip</b><br>A los <b>${pauseZ.toFixed(2)} mm</b>: mete el sticker NFC y sigue imprimiendo.` : undefined };
  }
});
