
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
