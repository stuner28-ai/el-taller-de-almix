
/* ============================== HERRAMIENTAS: POSAVASOS Y SEÑALADORES ============================== */
/* ---------- POSAVASOS ---------- */
tool({
  id: 'posavasos', name: 'Posavasos personalizados', cat: 'deco', emo: '☕', grad: ['#f6d365', '#a0522d'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Posavasos con texto, adorno o tu logo, borde de color, patrón de fondo y hueco abajo para pegar corcho o goma antideslizante.',
  params: [
    P.seg('modo', 'Centro', 'texto', [['texto', 'Texto'], ['adorno', 'Adorno o imagen']]),
    P.area('texto', 'Texto', 'Café\ncon amor', { if: p => p.modo === 'texto' }), P.font('font', 'Tipografía', 'Pacifico', { if: p => p.modo === 'texto' }),
    P.sel('adorno', 'Adorno', 'corazon', ORN_OPTS.slice(1), { if: p => p.modo === 'adorno' }), ADIMG(),
    P.num('escala', 'Tamaño del centro (%)', 100, 40, 130, 1),
    P.sel('forma', 'Forma', 'circulo', [['circulo', 'Círculo'], ['cuadrado', 'Cuadrado redondeado'], ['hexagono', 'Hexágono'], ['insignia', 'Ondulado']]),
    P.num('diam', 'Tamaño (mm)', 95, 60, 130, 1), P.num('gbase', 'Grosor de la base (mm)', 4, 2.4, 8, 0.2), P.num('rel', 'Relieve (mm)', 1.2, 0.4, 3, 0.1),
    P.chk('borde', 'Borde elevado (evita que el vaso se deslice)', true), P.num('anchoB', 'Ancho del borde (mm)', 3, 1.2, 10, 0.2, { if: p => p.borde }), P.num('altoB', 'Alto del borde (mm)', 1.2, 0.4, 4, 0.1, { if: p => p.borde }),
    P.chk('corcho', 'Hueco abajo para corcho o goma', false), P.num('corchoP', 'Profundidad del hueco (mm)', 1, 0.4, 3, 0.1, { if: p => p.corcho }),
    P.hdr('Colores'), P.color('c1', 'Base', '#3d2b1f'), P.color('c2', 'Borde', '#f4a261', { if: p => p.borde }), P.color('c3', 'Relieve', '#ffffff'),
    ...TSP(p => p.modo === 'texto'), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    if (p.modo === 'texto') await ensureFont(p.font);
    const D = p.diam, pxmm = clamp(Math.sqrt(3e6 / ((D + 8) ** 2)), 5, 12), w = Math.ceil((D + 8) * pxmm), h = w, cx = w / 2, cy = h / 2, Rp = D / 2 * pxmm;
    const shp = (x, r) => { if (p.forma === 'cuadrado') { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(cx - r, cy - r, 2 * r, 2 * r, r * 0.2); x.fill(); } else medalShape(x, p.forma, cx, cy, r); };
    const rimW = p.borde ? p.anchoB * pxmm : 0, base = drawField(w, h, x => shp(x, Rp)), inner = drawField(w, h, x => shp(x, Rp - rimW));
    const s = (Rp - rimW - 2 * pxmm) * 2 * p.escala / 100;
    const top = drawField(w, h, x => {
      if (p.modo === 'adorno') ORNAMENTS[p.adorno][1](x, cx, cy, s * 0.8);
      else if (p.texto.trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, s / pxmm * 0.8, s / pxmm * 0.55) * pxmm, cx, cy);
    });
    let g;
    if (p.corcho) {
      const rec = drawField(w, h, x => shp(x, Rp - 3 * pxmm)), dz = Math.min(p.corchoP, p.gbase - 1.2);
      if (R._rec) R._rec.push({ f: base, w, h, pxmm, z0: 0, depth: p.gbase });
      R._inner = true; try { g = merge([R.geo(R.sub(base, rec), w, h, pxmm, 0, dz), R.geo(base, w, h, pxmm, dz - 0.01, p.gbase - dz + 0.01)]); } finally { R._inner = false; }
    } else g = R.geo(base, w, h, pxmm, 0, p.gbase);
    const parts = [part('Base', g, p.c1)];
    if (p.borde) parts.push(part('Borde', R.geo(R.sub(base, inner), w, h, pxmm, p.gbase - 0.01, p.altoB + 0.01), p.c2));
    parts.push(part('Relieve', R.geo(R.inter(top, inner), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c3));
    return { parts, note: `Posavasos de ${D} mm.${p.corcho ? ' Recorta un círculo de corcho o goma EVA y pégalo en el hueco de abajo.' : ''} Para que resista el calor de tazas usa PETG.` };
  }
});

/* ---------- SEÑALADORES ---------- */
tool({
  id: 'senalador', name: 'Señaladores para libros', cat: 'texto', emo: '🔖', grad: ['#c2e9fb', '#6a5acd'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Señaladores con nombre o frase, adorno, puntas de cinta y agujero para un cordón o borla. Ideales como souvenir.',
  params: [
    P.text('texto', 'Texto', 'Valentina'), P.font('font', 'Tipografía', 'Dancing Script'),
    P.sel('adorno', 'Adorno al final', 'estrella', ORN_OPTS), ADIMG(),
    P.num('largo', 'Largo (mm)', 150, 80, 220, 1), P.num('ancho', 'Ancho (mm)', 40, 20, 70, 1),
    P.sel('forma', 'Forma de la punta', 'recta', [['recta', 'Recta'], ['cinta', 'Cola de cinta (V)'], ['punta', 'En punta']]),
    P.num('radio', 'Redondeo de esquinas (mm)', 5, 0, 15, 0.5), P.chk('agujero', 'Agujero para cordón o borla', true),
    P.num('gbase', 'Grosor (mm)', 1.8, 1, 4, 0.1), P.num('rel', 'Relieve (mm)', 0.8, 0.4, 2.5, 0.1),
    P.hdr('Colores'), P.color('c1', 'Señalador', '#6a5acd'), P.color('c2', 'Relieve', '#ffffff'),
    ...TSP(), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const L = p.largo, W = p.ancho, pxmm = clamp(Math.sqrt(3e6 / ((L + 8) * (W + 8))), 4, 12), w = Math.ceil((L + 8) * pxmm), h = Math.ceil((W + 8) * pxmm);
    const x0 = 4 * pxmm, y0 = 4 * pxmm, Lp = L * pxmm, Wp = W * pxmm, cy = h / 2, r = Math.min(p.radio, W / 2 - 0.5) * pxmm, tip = p.forma === 'recta' ? 0 : Wp * 0.4;
    const body = drawField(w, h, x => {
      x.beginPath(); x.roundRect(x0, y0, Lp - (p.forma === 'punta' ? tip : 0), Wp, p.forma === 'recta' ? r : [r, 0, 0, r]); x.fill();
      if (p.forma === 'punta') { x.beginPath(); x.moveTo(x0 + Lp - tip - 1, y0); x.lineTo(x0 + Lp, cy); x.lineTo(x0 + Lp - tip - 1, y0 + Wp); x.closePath(); x.fill(); }
      if (p.forma === 'cinta') { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(x0 + Lp + 1, y0 - 1); x.lineTo(x0 + Lp - tip, cy); x.lineTo(x0 + Lp + 1, y0 + Wp + 1); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over'; }
    });
    const hr = 2.6 * pxmm, hx = x0 + Math.max(7 * pxmm, r * 0.6 + hr + 3 * pxmm);
    const hole = drawField(w, h, x => { if (p.agujero) { x.beginPath(); x.arc(hx, cy, hr, 0, 7); x.fill(); } });
    const a0 = (p.agujero ? hx + hr + 4 * pxmm : x0 + 5 * pxmm), a1 = x0 + Lp - (p.forma === 'recta' ? 5 * pxmm : tip + 4 * pxmm), orn = p.adorno !== 'ninguno', os = Math.min(Wp * 0.62, (a1 - a0) * 0.3);
    const top = drawField(w, h, x => {
      const t1 = orn ? a1 - os - 3 * pxmm : a1;
      if (orn) ORNAMENTS[p.adorno][1](x, a1 - os / 2, cy, os);
      if (p.texto.trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, (t1 - a0) / pxmm, W * 0.62) * pxmm, (a0 + t1) / 2, cy);
    });
    const parts = [part('Señalador', R.geo(R.sub(body, hole), w, h, pxmm, 0, p.gbase), p.c1), part('Relieve', R.geo(R.sub(R.inter(top, body), hole), w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c2)];
    return { parts, note: `Señalador de ${L} × ${W} mm. Imprímelo plano; con 1.8 mm queda flexible y no marca las hojas.${p.agujero ? ' Pasa un cordón o una borla por el agujero.' : ''}` };
  }
});

/* ---------- ESTACAS PARA PLANTAS ---------- */
tool({
  id: 'estaca', name: 'Estacas para plantas', cat: 'deco', emo: '🌱', grad: ['#d4fc79', '#2e8b57'], tags: ['Nuevo', 'Multicolor'],
  desc: 'Carteles con estaca para macetas y huertas: nombre de la planta, ícono y una segunda línea con cuidados. Usa “Lote” para hacer toda la huerta.',
  params: [
    P.area('texto', 'Texto', 'Albahaca'), P.font('font', 'Tipografía', 'Baloo 2'),
    P.sel('adorno', 'Ícono', 'hoja', ORN_OPTS), ADIMG(),
    P.sel('forma', 'Forma del cartel', 'rect', [['rect', 'Rectángulo'], ['ovalo', 'Óvalo'], ['bandera', 'Banderín'], ['nube', 'Nube']]),
    P.num('anchoC', 'Ancho del cartel (mm)', 70, 30, 150, 1), P.num('altoC', 'Alto del cartel (mm)', 26, 12, 70, 1),
    P.num('largoE', 'Largo de la estaca (mm)', 90, 30, 220, 1), P.num('anchoE', 'Ancho de la estaca (mm)', 9, 5, 20, 0.5),
    P.num('gbase', 'Grosor (mm)', 3, 1.6, 6, 0.2), P.num('rel', 'Relieve (mm)', 1, 0.4, 2.5, 0.1),
    P.chk('borde', 'Borde en relieve', true),
    P.hdr('Colores'), P.color('c1', 'Cartel y estaca', '#2e8b57'), P.color('c2', 'Texto e ícono', '#ffffff'),
    ...TSP(), ...RELIEFP(), ...DECORP(),
  ],
  async build(p) {
    await ensureFont(p.font);
    const Wc = p.anchoC, Hc = p.altoC, L = p.largoE, We = Math.min(p.anchoE, Wc - 4);
    const pxmm = clamp(Math.sqrt(3e6 / ((Wc + 8) * (Hc + L + 8))), 4, 12), w = Math.ceil((Wc + 8) * pxmm), h = Math.ceil((Hc + L + 8) * pxmm);
    const x0 = 4 * pxmm, y0 = 4 * pxmm, Wp = Wc * pxmm, Hp = Hc * pxmm, cx = w / 2, scy = y0 + Hp / 2, ew = We * pxmm, tipL = Math.min(ew * 1.6, L * pxmm * 0.4);
    const sign = (x, ins) => {
      const a = x0 + ins, b = y0 + ins, W2 = Wp - 2 * ins, H2 = Hp - 2 * ins; if (W2 <= 0 || H2 <= 0) return; x.beginPath();
      if (p.forma === 'ovalo') x.ellipse(cx, scy, W2 / 2, H2 / 2, 0, 0, 7);
      else if (p.forma === 'bandera') { const n = H2 * 0.22; x.moveTo(a, b); x.lineTo(a + W2, b); x.lineTo(a + W2 - n, b + H2 / 2); x.lineTo(a + W2, b + H2); x.lineTo(a, b + H2); x.lineTo(a + n, b + H2 / 2); x.closePath(); }
      else if (p.forma === 'nube') { const r = H2 * 0.3, n = Math.max(2, Math.round(W2 / (r * 1.5))); x.roundRect(a + r * 0.6, b + r * 0.6, W2 - r * 1.2, H2 - r * 1.2, r); x.fill(); for (let k = 0; k <= n; k++) { const px = a + r + (W2 - 2 * r) * k / n; x.beginPath(); x.arc(px, b + r, r, 0, 7); x.fill(); x.beginPath(); x.arc(px, b + H2 - r, r, 0, 7); x.fill(); } x.beginPath(); x.arc(a + r, scy, r, 0, 7); x.fill(); x.beginPath(); x.arc(a + W2 - r, scy, r, 0, 7); }
      else x.roundRect(a, b, W2, H2, Math.min(H2 * 0.25, 4 * pxmm));
      x.fill();
    };
    const body = drawField(w, h, x => {
      sign(x, 0); const sy = y0 + Hp - 2 * pxmm, ey = y0 + Hp + L * pxmm;
      x.beginPath(); x.moveTo(cx - ew / 2, sy); x.lineTo(cx + ew / 2, sy); x.lineTo(cx + ew / 2, ey - tipL); x.lineTo(cx, ey); x.lineTo(cx - ew / 2, ey - tipL); x.closePath(); x.fill();
    });
    const inner = drawField(w, h, x => sign(x, (p.borde ? 2.2 : 1.2) * pxmm)), rim = p.borde ? R.sub(drawField(w, h, x => sign(x, 0)), drawField(w, h, x => sign(x, 1.2 * pxmm))) : null;
    const orn = p.adorno !== 'ninguno', pad = (p.borde ? 3.5 : 2.5) * pxmm, padX = (p.forma === 'bandera' ? Hp * 0.22 : p.forma === 'ovalo' ? Wp * 0.07 : 0) + pad, avH = Hp - 2 * pad, os = orn ? avH * (p.forma === 'ovalo' ? 0.72 : 0.95) : 0;
    const ax0 = x0 + padX, ax1 = x0 + Wp - padX;
    const top = drawField(w, h, x => {
      if (orn) ORNAMENTS[p.adorno][1](x, ax0 + os / 2, scy, os);
      const t0 = orn ? ax0 + os + 1.5 * pxmm : ax0;
      if (p.texto.trim()) drawText(x, p.texto, p.font, fitText(p.texto, p.font, (ax1 - t0) / pxmm, avH / pxmm) * pxmm, (t0 + ax1) / 2, scy);
    });
    const relief = rim ? R.union(R.inter(top, inner), rim) : R.inter(top, inner);
    return {
      parts: [part('Estaca', R.geo(body, w, h, pxmm, 0, p.gbase), p.c1), part('Texto e ícono', R.geo(relief, w, h, pxmm, p.gbase - 0.01, p.rel + 0.01, { minArea: 2 }), p.c2)],
      note: `Cartel de ${Wc} × ${Hc} mm con estaca de ${L} mm. Imprímela acostada; para exterior usa PETG o ASA, que aguantan sol y riego.`
    };
  }
});

/* ---------- PLANTILLAS PARA PINTAR (STENCIL) ---------- */
/* Piezas sueltas (islas): partes de la plantilla que no tocan el borde y se caerían al recortar */
function stencilIslands(solid, w, h) {
  const lab = new Uint8Array(w * h), st = new Int32Array(w * h), out = [];
  for (let s0 = 0; s0 < w * h; s0++) {
    if (!solid[s0] || lab[s0]) continue; let sp = 0, edge = false, x0 = w, x1 = 0, y0 = h, y1 = 0, cnt = 0; st[sp++] = s0; lab[s0] = 1;
    while (sp) {
      const k = st[--sp], x = k % w, y = (k / w) | 0; cnt++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && solid[k - 1] && !lab[k - 1]) { lab[k - 1] = 1; st[sp++] = k - 1; } if (x < w - 1 && solid[k + 1] && !lab[k + 1]) { lab[k + 1] = 1; st[sp++] = k + 1; }
      if (y > 0 && solid[k - w] && !lab[k - w]) { lab[k - w] = 1; st[sp++] = k - w; } if (y < h - 1 && solid[k + w] && !lab[k + w]) { lab[k + w] = 1; st[sp++] = k + w; }
    }
    if (!edge) out.push({ x0, x1, y0, y1, cnt });
  }
  return out;
}
tool({
  id: 'stencil', name: 'Plantillas para pintar (stencil)', cat: 'texto', emo: '🎨', grad: ['#fbc2eb', '#a6c1ee'], tags: ['Nuevo'],
  desc: 'Plantillas finas para pintar con aerosol, pincel o esponja: textos, logos o dibujos. Agrega puentes automáticos para que el centro de letras como la O no se caiga.',
  params: [
    P.seg('fuente', 'Contenido', 'texto', [['texto', 'Texto'], ['imagen', 'Imagen']]),
    P.area('texto', 'Texto', 'HOLA', { if: p => p.fuente === 'texto' }), P.font('font', 'Tipografía', 'Allerta Stencil', { if: p => p.fuente === 'texto' }),
    P.note('Las tipografías “Stencil” ya traen sus puentes. Con otras, deja activados los puentes automáticos.', { if: p => p.fuente === 'texto' }),
    P.img('img', 'Imagen (se recortan las partes oscuras)', 'icon', { if: p => p.fuente === 'imagen' }),
    P.sel('silueta', 'Cómo recortar la imagen', 'oscuro', SIL_OPTS.filter(o => o[0] !== 'ia'), { if: p => p.fuente === 'imagen' }),
    P.num('umbral', 'Umbral', 0.5, 0.05, 0.95, 0.01, { if: p => p.fuente === 'imagen' }),
    P.num('ancho', 'Ancho de la plantilla (mm)', 160, 40, 250, 1), P.num('alto', 'Alto de la plantilla (mm)', 80, 30, 250, 1),
    P.num('margen', 'Margen alrededor del dibujo (mm)', 12, 5, 40, 1), P.num('gbase', 'Grosor (mm)', 0.8, 0.4, 2.4, 0.1),
    P.chk('puentes', 'Puentes automáticos para las piezas sueltas', true), P.num('anchoP', 'Ancho de los puentes (mm)', 1.6, 0.8, 4, 0.1, { if: p => p.puentes }),
    P.seg('dirP', 'Dirección de los puentes', 'v', [['v', 'Verticales'], ['h', 'Horizontales']], { if: p => p.puentes }),
    P.chk('agujero', 'Agujeros en las esquinas (para fijarla con chinches)', false),
    P.hdr('Color'), P.color('c1', 'Plantilla', '#ff6a3d'), ...TSP(p => p.fuente === 'texto'),
  ],
  async build(p) {
    const W = p.ancho, H = p.alto, pxmm = clamp(Math.sqrt(3e6 / (W * H)), 3, 10), w = Math.ceil(W * pxmm), h = Math.ceil(H * pxmm), M = p.margen * pxmm;
    const aw = w - 2 * M, ah = h - 2 * M; if (aw < 4 || ah < 4) throw new Error('El margen es demasiado grande para la plantilla');
    let cut;
    if (p.fuente === 'imagen') {
      if (!p.img) throw new Error('Sube una imagen');
      const k = Math.min(aw / p.img.width, ah / p.img.height), m = imageMasks(p.img, p.img.width * k / pxmm, pxmm, p.silueta, p.umbral, 0);
      cut = new Uint8Array(w * h); const ox = Math.round((w - m.w) / 2), oy = Math.round((h - m.h) / 2);
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const X = x + ox, Y = y + oy; if (m.sil[y * m.w + x] && X >= 0 && X < w && Y >= 0 && Y < h) cut[Y * w + X] = 1; }
    } else {
      await ensureFont(p.font); if (!p.texto.trim()) throw new Error('Escribe un texto');
      cut = R.bin(drawField(w, h, x => drawText(x, p.texto, p.font, fitText(p.texto, p.font, aw / pxmm, ah / pxmm) * pxmm, w / 2, h / 2)));
    }
    const solidOf = () => { const s = new Uint8Array(w * h); for (let k = 0; k < s.length; k++) s[k] = cut[k] ? 0 : 1; return s; };
    let isl = stencilIslands(solidOf(), w, h), bridges = 0;
    if (p.puentes && isl.length) {
      const bw = Math.max(2, Math.round(p.anchoP * pxmm)), vert = p.dirP !== 'h';
      for (let it = 0; it < 5 && isl.length; it++) {
        for (const I of isl) {
          if (I.cnt < 4) continue; const off = it * bw * 2 * (it % 2 ? 1 : -1);
          if (vert) { const c0 = Math.round((I.x0 + I.x1) / 2 + off - bw / 2); for (let y = 0; y < h; y++) cut.fill(0, y * w + Math.max(0, c0), y * w + Math.min(w, c0 + bw)); }
          else { const r0 = Math.round((I.y0 + I.y1) / 2 + off - bw / 2); for (let y = Math.max(0, r0); y < Math.min(h, r0 + bw); y++) cut.fill(0, y * w, y * w + w); }
          bridges++;
        }
        isl = stencilIslands(solidOf(), w, h);
      }
    }
    const left = isl.filter(I => I.cnt > 4).length;
    const f = drawField(w, h, x => {
      x.fillRect(0, 0, w, h);
      if (p.agujero) { x.fillStyle = '#000'; const r = 2.5 * pxmm, d = Math.max(r + pxmm, Math.min(M / 2, 6 * pxmm)); for (const [a, b] of [[d, d], [w - d, d], [d, h - d], [w - d, h - d]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } }
    });
    for (let k = 0; k < f.length; k++) if (cut[k]) f[k] = 0;
    return {
      parts: [part('Plantilla', R.geo(f, w, h, pxmm, 0, p.gbase, { minArea: 1, eps: 0.25 }), p.c1)],
      note: `Plantilla de ${W} × ${H} mm y ${p.gbase} mm de grosor.${bridges ? ` Se agregaron ${bridges} puente${bridges > 1 ? 's' : ''} para sostener las piezas sueltas.` : ''}${left ? ` ⚠ Quedan ${left} pieza${left > 1 ? 's' : ''} suelta${left > 1 ? 's' : ''}: activa los puentes, cambia su dirección o usa una tipografía Stencil.` : ''} Imprímela en PETG o PLA con la primera capa bien pegada. Al pintar, fíjala con cinta y carga poca pintura.`
    };
  }
});
