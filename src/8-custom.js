
/* ============================== PERSONALIZACIÓN: CAPAS EXTRA Y ACABADO ============================== */
/* Bisel en relieves y registro de campos para contorno de color y decoración */
R.geo = (function (prev) {
  return function (f, w, h, pxmm, z0, depth, opt) {
    if (R._inner) return prev.call(R, f, w, h, pxmm, z0, depth, opt);
    if (R._rec) R._rec.push({ f, w, h, pxmm, z0, depth });
    const bv = R._bevel || 0;
    if (bv > 0 && z0 > 0.05 && depth > 0.3) {
      const b = Math.min(bv, depth * 0.85), steps = 4, o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = f[k] > 0.5 ? 0 : 1;
      const d = R.edt(o, w, h), gs = [];
      if (R._chk) { const t = R.thin(f, w, h, pxmm); if (t) R._chk.push(t); }
      R._inner = true;
      try {
        gs.push(prev.call(R, f, w, h, pxmm, z0, depth - b, opt));
        for (let i = 1; i <= steps; i++) { const e = b * i / steps * pxmm, fe = new Float32Array(w * h); for (let k = 0; k < fe.length; k++) fe[k] = clamp(d[k] - e + 0.5, 0, 1); gs.push(prev.call(R, fe, w, h, pxmm, z0 + depth - b + b * (i - 1) / steps, b / steps + 0.001, opt)); }
      } finally { R._inner = false; }
      return merge(gs);
    }
    return prev.call(R, f, w, h, pxmm, z0, depth, opt);
  };
})(R.geo);
function patternField(kind, w, h, pxmm, size) {
  const s = Math.max(2, size * pxmm), r = rng(11);
  return drawField(w, h, x => {
    x.lineCap = 'round';
    if (kind === 'puntos' || kind === 'lunares') { for (let y = s / 2, row = 0; y < h + s; y += s * 0.87, row++) for (let X = (row % 2) * s / 2; X < w + s; X += s) { const big = kind === 'lunares' && (row + Math.round(X / s)) % 2; x.beginPath(); x.arc(X, y, s * (big ? 0.26 : 0.15), 0, 7); x.fill(); } }
    else if (kind === 'rayas') { x.lineWidth = s * 0.2; for (let k = -h; k < w + h; k += s) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); } }
    else if (kind === 'cuadricula') { x.lineWidth = s * 0.12; for (let k = 0; k < w; k += s) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, h); x.stroke(); } for (let k = 0; k < h; k += s) { x.beginPath(); x.moveTo(0, k); x.lineTo(w, k); x.stroke(); } }
    else if (kind === 'ondas') { x.lineWidth = s * 0.16; for (let y = 0; y < h + s; y += s * 0.6) { x.beginPath(); for (let X = 0; X <= w; X += 4) { const yy = y + Math.sin(X / s * Math.PI * 1.2) * s * 0.2; X ? x.lineTo(X, yy) : x.moveTo(X, yy); } x.stroke(); } }
    else if (kind === 'hexagonos') { x.lineWidth = s * 0.1; const R1 = s * 0.55; for (let y = 0, row = 0; y < h + s; y += R1 * 1.5, row++) for (let X = (row % 2) * R1 * 0.866; X < w + s; X += R1 * 1.732) { x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; k ? x.lineTo(X + R1 * Math.cos(a), y + R1 * Math.sin(a)) : x.moveTo(X + R1 * Math.cos(a), y + R1 * Math.sin(a)); } x.closePath(); x.stroke(); } }
    else if (kind === 'estrellas' || kind === 'corazones') { for (let y = s / 2, row = 0; y < h + s; y += s, row++) for (let X = (row % 2) * s / 2; X < w + s; X += s) { if (kind === 'estrellas') starPath(x, X, y, s * 0.32, s * 0.14, 5, -Math.PI / 2 + r() * 0.6); else heartPath(x, X, y, s * 0.55); x.fill(); } }
    else if (kind === 'confeti') { const n = Math.round(w * h / (s * s) * 1.4); for (let k = 0; k < n; k++) { x.save(); x.translate(r() * w, r() * h); x.rotate(r() * 3.14); if (r() < 0.5) x.fillRect(-s * 0.18, -s * 0.06, s * 0.36, s * 0.12); else { x.beginPath(); x.arc(0, 0, s * 0.09, 0, 7); x.fill(); } x.restore(); } }
  });
}
/* Contorno de color alrededor del relieve y patrón decorativo sobre la base */
function enhance(p, recs) {
  const out = []; if (!recs || !recs.length || !(p.cont > 0 || (p.fondo && p.fondo !== 'ninguno'))) return out;
  const tops = recs.filter(r => r.z0 > 0.05), bases = recs.filter(r => r.z0 <= 0.05); if (!tops.length) return out;
  const ref = tops[0], same = r => r.w === ref.w && r.h === ref.h && r.pxmm === ref.pxmm, { w, h, pxmm } = ref;
  const T = R.union(...tops.filter(same).map(r => r.f)), area = f => { let a = 0; for (let k = 0; k < f.length; k += 7) a += f[k]; return a; };
  const B = bases.filter(same).sort((a, b) => area(b.f) - area(a.f))[0]?.f || null, z = Math.min(...tops.filter(same).map(r => r.z0));
  R._inner = true;
  try {
    if (p.cont > 0) { let ring = R.sub(R.dilate(R.bin(T), w, h, p.cont * pxmm), T); if (B) ring = R.inter(ring, B); out.push(part('Contorno de color', R.geo(ring, w, h, pxmm, z - 0.01, ref.depth + 0.01), p.cCont || '#ffffff')); }
    if (p.fondo && p.fondo !== 'ninguno' && B) {
      const o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = B[k] > 0.5 ? 0 : 1; const d = R.edt(o, w, h), inner = new Float32Array(w * h), mg = (p.fondoMargen ?? 2) * pxmm;
      for (let k = 0; k < inner.length; k++) inner[k] = clamp(d[k] - mg + 0.5, 0, 1);
      const keep = R.dilate(R.bin(T), w, h, ((p.cont || 0) + 1.2) * pxmm), f = R.sub(R.inter(patternField(p.fondo, w, h, pxmm, p.fondoTam || 6), inner), keep);
      out.push(part('Decoración de fondo', R.geo(f, w, h, pxmm, z - 0.01, (p.fondoAlto || 0.6) + 0.01, { minArea: 2 }), p.cFondo || '#ffffff'));
    }
  } finally { R._inner = false; }
  return out.filter(Boolean);
}
function flipWinding(g) {
  if (g.index) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.index.needsUpdate = true; return; }
  for (const name of Object.keys(g.attributes)) { const a = g.attributes[name], n = a.itemSize, arr = a.array; for (let v = 0; v < a.count; v += 3) for (let c = 0; c < n; c++) { const i1 = (v + 1) * n + c, i2 = (v + 2) * n + c, t = arr[i1]; arr[i1] = arr[i2]; arr[i2] = t; } a.needsUpdate = true; }
}
function applyFinish(parts, p) {
  const s = (p.fEsc || 100) / 100, sz = s * (p.fEscZ || 100) / 100, rot = (p.fRot || 0) * Math.PI / 180, mir = !!p.fEsp;
  if (s === 1 && sz === 1 && !rot && !mir) return;
  const m = new THREE.Matrix4().makeRotationZ(rot).multiply(new THREE.Matrix4().makeScale(mir ? -s : s, s, sz));
  for (const q of parts) { if (!q || !q.geo) continue; q.geo.applyMatrix4(m); if (mir) flipWinding(q.geo); if (q.geo.attributes.normal) q.geo.computeVertexNormals(); }
}
/* Secciones plegables en el panel de parámetros */
const COLL_DEFAULT = ['Acabado', 'Estilo del texto', 'Estilo del relieve', 'Decoración de fondo'];
function isColl(tid, label) { const c = store.get('coll') || {}; const k = tid + '|' + label; return k in c ? c[k] : COLL_DEFAULT.includes(label); }
$('#params').addEventListener('click', e => { const h = e.target.closest('.hdr.sec'); if (!h) return; const c = store.get('coll') || {}; const k = S.tool.id + '|' + h.dataset.sec; c[k] = !isColl(S.tool.id, h.dataset.sec); store.set('coll', c); renderParams(); });

/* ---------- Dados poliédricos (D4, D8, D12, D20) con números en cada cara ---------- */
async function polyDice(p) {
  const r = p.lado * 0.62, body = { d4: () => new THREE.TetrahedronGeometry(r * 1.15), d8: () => new THREE.OctahedronGeometry(r), d12: () => new THREE.DodecahedronGeometry(r * 0.92), d20: () => new THREE.IcosahedronGeometry(r) }[p.tipo]();
  body.deleteAttribute('uv'); fixOrientation(body); body.computeVertexNormals();
  const pos = body.attributes.position.array, faces = new Map();
  for (let k = 0; k < pos.length; k += 9) {
    const a = new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2]), b = new THREE.Vector3(pos[k + 3], pos[k + 4], pos[k + 5]), c = new THREE.Vector3(pos[k + 6], pos[k + 7], pos[k + 8]);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(), key = [n.x, n.y, n.z].map(v => Math.round(v * 100)).join(',');
    if (!faces.has(key)) faces.set(key, { n, pts: [] }); faces.get(key).pts.push(a, b, c);
  }
  const list = [...faces.values()], geos = [];
  for (let i = 0; i < list.length; i++) {
    const f = list[i], uniq = []; for (const q of f.pts) if (!uniq.some(u => u.distanceTo(q) < 1e-3)) uniq.push(q);
    const ctr = uniq.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(uniq.length), rc = uniq.reduce((s, q) => s + q.distanceTo(ctr), 0) / uniq.length;
    const lbl = String(i + 1), size = rc * (uniq.length === 3 ? 0.62 : 0.72) * (lbl.length > 1 ? 0.8 : 1);
    let g = await textGeo(lbl, p.font || 'Fredoka', size, -0.05, p.rel + 0.05); if (!g) continue;
    if (lbl === '6' || lbl === '9') g = merge([g, extrude([rrShape(0, -size * 0.45, size * 0.4, size * 0.07, 0.2)], -0.05, p.rel + 0.05)]);
    const zA = f.n.clone(), up = Math.abs(zA.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), xA = new THREE.Vector3().crossVectors(up, zA).normalize(), yA = new THREE.Vector3().crossVectors(zA, xA);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(xA, yA, zA).setPosition(ctr)); geos.push(g);
  }
  return { parts: [part('Dado', body, p.c1), part('Números', merge(geos), p.c2)], note: `Dado ${p.tipo.toUpperCase()} con ${list.length} caras. Imprime con soportes en árbol o apoyado sobre una cara.` };
}
/* ---------- Texturas para jarrones ---------- */
function vaseTex(p, a, t, r) {
  if (!p.textura || p.textura === 'ninguna') return 0;
  const A = p.texAmp || 1.5, L = p.texTam || 10, u = a * Math.max(r, 5) / L, v = t * p.alto / L;
  switch (p.textura) {
    case 'espiral': return A * 0.5 * (1 + Math.sin(2 * Math.PI * (u + v * 0.6)));
    case 'anillos': return A * 0.5 * (1 + Math.sin(2 * Math.PI * v));
    case 'puntos': { const d = Math.hypot(frac(u) - 0.5, frac(v + (Math.floor(u) % 2) * 0.5) - 0.5); return A * Math.max(0, 1 - d / 0.42) ** 2; }
    case 'escamas': { const row = Math.floor(v), d = Math.hypot(frac(u + (row % 2) * 0.5) - 0.5, frac(v) - 0.1); return A * clamp(1 - d, 0, 1) ** 1.5; }
    case 'diamantes': return A * (1 - Math.abs(frac(u + v) - 0.5) * 2) * (1 - Math.abs(frac(u - v) - 0.5) * 2) * 2;
  }
  return 0;
}
/* ---------- Formas de medalla ---------- */
function medalShape(x, kind, cx, cy, Rp) {
  x.fillStyle = '#fff'; x.beginPath();
  if (kind === 'estrella') { x.lineJoin = 'round'; x.lineWidth = Rp * 0.12; starPath(x, cx, cy + Rp * 0.06, Rp * 1.12, Rp * 0.7); x.fill(); x.stroke(); return; }
  if (kind === 'escudo') { x.moveTo(cx - Rp, cy - Rp * 0.95); x.lineTo(cx + Rp, cy - Rp * 0.95); x.lineTo(cx + Rp, cy + Rp * 0.1); x.quadraticCurveTo(cx + Rp, cy + Rp * 0.75, cx, cy + Rp * 1.12); x.quadraticCurveTo(cx - Rp, cy + Rp * 0.75, cx - Rp, cy + Rp * 0.1); x.closePath(); x.fill(); return; }
  if (kind === 'hexagono') { for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; k ? x.lineTo(cx + Rp * 1.05 * Math.cos(a), cy + Rp * 1.05 * Math.sin(a)) : x.moveTo(cx + Rp * 1.05 * Math.cos(a), cy + Rp * 1.05 * Math.sin(a)); } x.closePath(); x.fill(); return; }
  if (kind === 'insignia') { x.arc(cx, cy, Rp * 0.94, 0, 7); x.fill(); for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10; x.beginPath(); x.arc(cx + Rp * 0.94 * Math.cos(a), cy + Rp * 0.94 * Math.sin(a), Rp * 0.12, 0, 7); x.fill(); } return; }
  x.arc(cx, cy, Rp, 0, 7); x.fill();
}

/* Captura de referencia (se usa para generar las imágenes de las tarjetas) */
window.__almixThumb = (w = 800, h = 500, dir = [0.5, -0.78, 0.55]) => Viewer.photo({ w, h, bg: bgTexture('#ffffff', '#e3e8f0', 512, 512), dir, zoom: 0.98 });
