<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { zipSync, strToU8, strFromU8, deflateSync, inflateSync } from 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';
function merge(geos) {
  const list = geos.filter(Boolean).map(g => { const h = g.index ? g.toNonIndexed() : g; const o = new THREE.BufferGeometry(); o.setAttribute('position', h.attributes.position); return o; });
  if (!list.length) return null; const m = list.length === 1 ? list[0] : mergeGeometries(list, false); m.computeVertexNormals(); return m;
}

/* ============================== UTILIDADES ============================== */
const $ = (s, el = document) => el.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = x => x - Math.floor(x);
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

/* Perfiles de impresora: cama X×Y×Z (mm), colores simultáneos y laminador recomendado */
const PRINTERS = {
  u1: { name: 'Snapmaker U1', bed: [270, 270, 270], colors: 4, slot: 'Cabezal', short: 'T', slicer: 'Snapmaker Orca', note: '4 cabezales: multicolor real sin torre de purga grande.' },
  k1: { name: 'Creality K1 / K1C / K1 SE', bed: [220, 220, 250], colors: 1, slicer: 'Creality Print', note: 'Un color. Los diseños multicolor se imprimen con pausas para cambiar el filamento.' },
  k1cfs: { name: 'Creality K1 / K1C / K1 SE + CFS', bed: [220, 215, 250], colors: 4, slot: 'Ranura CFS', short: 'R', slicer: 'Creality Print', note: 'CFS: 4 colores (hasta 16 con 4 CFS).' },
  k1max: { name: 'Creality K1 Max', bed: [300, 300, 300], colors: 1, slicer: 'Creality Print', note: 'Un color. Los diseños multicolor se imprimen con pausas.' },
  k1maxcfs: { name: 'Creality K1 Max + CFS', bed: [300, 295, 300], colors: 4, slot: 'Ranura CFS', short: 'R', slicer: 'Creality Print', note: 'CFS: 4 colores (hasta 16 con 4 CFS).' },
  bambu: { name: 'Bambu Lab X1 / P1 / A1 + AMS', bed: [256, 256, 256], colors: 4, slot: 'Ranura AMS', short: 'A', slicer: 'Bambu Studio', note: 'AMS: 4 colores.' },
  gen220: { name: 'Genérica 220 × 220 (un color)', bed: [220, 220, 250], colors: 1, slicer: 'Orca / Cura / Prusa', note: 'Un color.' },
};
const Settings = Object.assign({ brand: 'El taller de Almix', printer: 'u1', density: 1.24, currency: '$' },
  JSON.parse(localStorage.getItem('t3d.settings') || '{}'));
const printer = () => PRINTERS[Settings.printer] || PRINTERS.u1;
const ymdLocal = (d = new Date()) => { const z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }; // fecha del calendario local (toISOString da la de Londres: a la noche ya es mañana)
const saveSettings = () => localStorage.setItem('t3d.settings', JSON.stringify(Settings));

function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(t._h); t._h = setTimeout(() => t.className = '', err ? 5000 : 2600);
}

/* ============================== GEOMETRÍA ============================== */
function makeGeo(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (idx) g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function signedVolume(g) {
  const p = g.attributes.position.array, ix = g.index ? g.index.array : null;
  const n = ix ? ix.length : p.length / 3; let v = 0;
  for (let k = 0; k < n; k += 3) {
    const a = (ix ? ix[k] : k) * 3, b = (ix ? ix[k + 1] : k + 1) * 3, c = (ix ? ix[k + 2] : k + 2) * 3;
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}
function fixOrientation(g) {
  if (signedVolume(g) < 0) {
    if (g.index) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.index.needsUpdate = true; }
    else { const p = g.attributes.position.array; for (let k = 0; k < p.length; k += 9) for (let c = 0; c < 3; c++) { const t = p[k + 3 + c]; p[k + 3 + c] = p[k + 6 + c]; p[k + 6 + c] = t; } }
  }
  return g;
}
function triCount(g) { return g.index ? g.index.count / 3 : g.attributes.position.count / 3; }

/* Superficie cerrada a partir de dos rejillas (exterior/interior). Sirve para litofanías, relieves, lámparas y jarrones. */
function sheetGeo(nu, nv, outer, inner, closedU = false, colorFn = null) {
  const N = nu * nv, pos = new Float32Array(N * 6);
  const col = colorFn ? new Float32Array(N * 6) : null;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * nu + i, o = outer(i, j), n = inner(i, j);
    pos[k * 3] = o[0]; pos[k * 3 + 1] = o[1]; pos[k * 3 + 2] = o[2];
    pos[(N + k) * 3] = n[0]; pos[(N + k) * 3 + 1] = n[1]; pos[(N + k) * 3 + 2] = n[2];
    if (col) { const c = colorFn(i, j); col.set(c, k * 3); col.set(c, (N + k) * 3); }
  }
  const qU = closedU ? nu : nu - 1;
  const tris = qU * (nv - 1) * 4 + qU * 4 + (closedU ? 0 : (nv - 1) * 4);
  const ix = new Uint32Array(tris * 3); let m = 0;
  const q = (a, b, c, d) => { ix[m++] = a; ix[m++] = b; ix[m++] = c; ix[m++] = a; ix[m++] = c; ix[m++] = d; };
  const O = (i, j) => j * nu + i, I = (i, j) => N + j * nu + i, nx = i => closedU ? (i + 1) % nu : i + 1;
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < qU; i++) {
    const i1 = nx(i);
    q(O(i, j), O(i1, j), O(i1, j + 1), O(i, j + 1));
    q(I(i, j), I(i, j + 1), I(i1, j + 1), I(i1, j));
  }
  const J = nv - 1;
  for (let i = 0; i < qU; i++) {
    const i1 = nx(i);
    q(O(i, 0), I(i, 0), I(i1, 0), O(i1, 0));
    q(O(i, J), O(i1, J), I(i1, J), I(i, J));
  }
  if (!closedU) {
    const U = nu - 1;
    for (let j = 0; j < nv - 1; j++) {
      q(O(0, j), O(0, j + 1), I(0, j + 1), I(0, j));
      q(O(U, j), I(U, j), I(U, j + 1), O(U, j + 1));
    }
  }
  const g = makeGeo(pos, ix);
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  fixOrientation(g); g.computeVertexNormals();
  return g;
}

/* Sólido de revolución/prisma: anillos de puntos (cerrados) + tapas */
function loftSolid(nu, nv, pt) {
  const N = nu * nv, pos = new Float32Array((N + 2) * 3);
  let zb = 0, zt = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = pt(i, j); pos.set(p, (j * nu + i) * 3); if (j === 0) zb = p[2]; if (j === nv - 1) zt = p[2]; }
  const cb = N, ct = N + 1; pos.set([0, 0, zb], cb * 3); pos.set([0, 0, zt], ct * 3);
  const ix = []; const V = (i, j) => j * nu + (i % nu);
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) ix.push(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j), V(i + 1, j + 1), V(i, j + 1));
  for (let i = 0; i < nu; i++) { ix.push(cb, V(i + 1, 0), V(i, 0)); ix.push(ct, V(i, nv - 1), V(i + 1, nv - 1)); }
  const g = makeGeo(pos, new Uint32Array(ix)); fixOrientation(g); g.computeVertexNormals(); return g;
}

class Mesher {
  constructor() { this.p = []; this.i = []; }
  box(x0, y0, z0, x1, y1, z1) {
    const b = this.p.length / 3;
    this.p.push(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
    for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
      this.i.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]);
  }
  get empty() { return this.i.length === 0; }
  geo() { const g = makeGeo(new Float32Array(this.p), new Uint32Array(this.i)); g.computeVertexNormals(); return g; }
}

function roundRectPath(p, cx, cy, w, h, r) {
  r = Math.max(0.01, Math.min(r, w / 2 - 0.01, h / 2 - 0.01));
  const x = cx - w / 2, y = cy - h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}
const rrShape = (cx, cy, w, h, r) => roundRectPath(new THREE.Shape(), cx, cy, w, h, r);
const rrHole = (cx, cy, w, h, r) => roundRectPath(new THREE.Path(), cx, cy, w, h, r);
function circleShape(cx, cy, r, hole = false) { const s = hole ? new THREE.Path() : new THREE.Shape(); s.absarc(cx, cy, r, 0, Math.PI * 2, false); return s; }
function polyShape(pts, hole = false) { return hole ? new THREE.Path(pts.map(p => new THREE.Vector2(p[0], p[1]))) : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); }
function extrude(shapes, z0, depth, curveSegments = 10) {
  if (!shapes || (Array.isArray(shapes) && !shapes.length) || depth <= 0) return null;
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments });
  g.deleteAttribute('uv'); g.translate(0, 0, z0); return g;
}

/* ============================== RÁSTER → CONTORNOS ============================== */
const R = {
  canvas(w, h, bg = '#000') {
    const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); return [c, x];
  },
  field(ctx) { const { width: w, height: h } = ctx.canvas; const d = ctx.getImageData(0, 0, w, h).data; const f = new Float32Array(w * h); for (let k = 0; k < w * h; k++) f[k] = Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]) / 255; return f; },
  bin(f, t = 0.5) { const b = new Uint8Array(f.length); for (let k = 0; k < f.length; k++) b[k] = f[k] > t ? 1 : 0; return b; },
  fromBin(b, w, h, blur = 0) {
    const [c, x] = R.canvas(w, h); const id = x.createImageData(w, h);
    for (let k = 0; k < b.length; k++) { const v = b[k] ? 255 : 0; id.data[k * 4] = id.data[k * 4 + 1] = id.data[k * 4 + 2] = v; id.data[k * 4 + 3] = 255; }
    x.putImageData(id, 0, 0);
    if (blur > 0) { const [c2, x2] = R.canvas(w, h); x2.filter = `blur(${blur}px)`; x2.drawImage(c, 0, 0); return R.field(x2); }
    return R.field(x);
  },
  edt(bin, w, h) {
    const INF = 1e20, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const g = new Float64Array(w * h); for (let k = 0; k < w * h; k++) g[k] = bin[k] ? 0 : INF;
    const dt = (len) => {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    };
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; dt(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; dt(w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
    const out = new Float32Array(w * h); for (let k = 0; k < w * h; k++) out[k] = Math.sqrt(g[k]); return out;
  },
  dilate(bin, w, h, r) { const d = R.edt(bin, w, h), f = new Float32Array(w * h); for (let k = 0; k < f.length; k++) f[k] = clamp(r - d[k] + 0.5, 0, 1); return f; },
  union(...fs) { const o = new Float32Array(fs[0].length); for (const f of fs) if (f) for (let k = 0; k < o.length; k++) if (f[k] > o[k]) o[k] = f[k]; return o; },
  sub(a, b) { const o = new Float32Array(a.length); for (let k = 0; k < o.length; k++) o[k] = Math.min(a[k], 1 - b[k]); return o; },
  inter(a, b) { const o = new Float32Array(a.length); for (let k = 0; k < o.length; k++) o[k] = Math.min(a[k], b[k]); return o; },
  bbox(f, w, h, t = 0.5) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f[y * w + x] > t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
  },
  fillHoles(bin, w, h) {
    const out = new Uint8Array(w * h).fill(1), st = [];
    const push = (x, y) => { const k = y * w + x; if (!bin[k] && out[k]) { out[k] = 0; st.push(k); } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (st.length) { const k = st.pop(), x = k % w, y = (k / w) | 0; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
    return out;
  },
  contours(f, w, h, iso = 0.5) {
    const W = w + 2, H = h + 2, g = new Float32Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[(y + 1) * W + x + 1] = f[y * w + x];
    const nE = W * H * 2, n1 = new Int32Array(nE).fill(-1), n2 = new Int32Array(nE).fill(-1);
    const link = (a, b) => { if (n1[a] < 0) n1[a] = b; else n2[a] = b; if (n1[b] < 0) n1[b] = a; else n2[b] = a; };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const a = g[y * W + x], b = g[y * W + x + 1], c = g[(y + 1) * W + x + 1], d = g[(y + 1) * W + x];
      const id = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
      if (id === 0 || id === 15) continue;
      const T = (y * W + x) * 2, B = ((y + 1) * W + x) * 2, L = (y * W + x) * 2 + 1, Rr = (y * W + x + 1) * 2 + 1;
      switch (id) {
        case 1: case 14: link(L, B); break;
        case 2: case 13: link(B, Rr); break;
        case 3: case 12: link(L, Rr); break;
        case 4: case 11: link(T, Rr); break;
        case 6: case 9: link(T, B); break;
        case 7: case 8: link(L, T); break;
        case 5: { if ((a + b + c + d) / 4 > iso) { link(L, T); link(B, Rr); } else { link(L, B); link(T, Rr); } break; }
        case 10: { if ((a + b + c + d) / 4 > iso) { link(L, B); link(T, Rr); } else { link(L, T); link(B, Rr); } break; }
      }
    }
    const pt = k => {
      const cell = k >> 1, x = cell % W, y = (cell / W) | 0;
      if ((k & 1) === 0) { const a = g[y * W + x], b = g[y * W + x + 1]; return [x + (iso - a) / (b - a), y]; }
      const a = g[y * W + x], b = g[(y + 1) * W + x]; return [x, y + (iso - a) / (b - a)];
    };
    const seen = new Uint8Array(nE), loops = [];
    for (let s = 0; s < nE; s++) {
      if (n1[s] < 0 || seen[s]) continue;
      const loop = []; let prev = -1, cur = s;
      for (;;) {
        seen[cur] = 1; const p = pt(cur); loop.push(p[0] - 0.5, p[1] - 0.5);
        const nx = (n1[cur] !== prev) ? n1[cur] : n2[cur];
        if (nx < 0 || nx === s || seen[nx]) break; prev = cur; cur = nx;
      }
      if (loop.length >= 8) loops.push(loop);
    }
    return loops;
  },
  rdp(pts, eps) {
    const n = pts.length / 2; if (n < 10) return pts;
    const keep = new Uint8Array(n); keep[0] = 1; let far = 0, fd = -1;
    for (let i = 1; i < n; i++) { const dx = pts[i * 2] - pts[0], dy = pts[i * 2 + 1] - pts[1], d = dx * dx + dy * dy; if (d > fd) { fd = d; far = i; } }
    keep[far] = 1; const st = [[0, far], [far, n]], e2 = eps * eps;
    while (st.length) {
      const [a, b] = st.pop(); const bi = b % n;
      const ax = pts[a * 2], ay = pts[a * 2 + 1], bx = pts[bi * 2], by = pts[bi * 2 + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      let md = -1, mi = -1;
      for (let i = a + 1; i < b; i++) {
        const px = pts[i * 2] - ax, py = pts[i * 2 + 1] - ay; let t = L > 0 ? (px * dx + py * dy) / L : 0; t = clamp(t, 0, 1);
        const ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey; if (d > md) { md = d; mi = i; }
      }
      if (md > e2) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]); return out;
  },
  /* campo → THREE.Shape[] en mm (origen abajo-izquierda del lienzo) */
  shapes(f, w, h, pxmm, { iso = 0.5, eps = 0.35, minArea = 6 } = {}) {
    const area = l => { let a = 0; for (let i = 0, n = l.length; i < n; i += 2) { const j = (i + 2) % n; a += l[i] * l[j + 1] - l[j] * l[i + 1]; } return a / 2; };
    const polys = [];
    for (let l of R.contours(f, w, h, iso)) {
      l = R.rdp(l, eps); if (l.length < 6) continue; const A = Math.abs(area(l)); if (A < minArea) continue;
      const pts = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < l.length; i += 2) { const x = l[i] / pxmm, y = (h - l[i + 1]) / pxmm; pts.push(new THREE.Vector2(x, y)); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      polys.push({ pts, A, bb: [x0, y0, x1, y1] });
    }
    polys.sort((a, b) => b.A - a.A);
    const pip = (pts, p) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a.y > p.y) !== (b.y > p.y)) && (p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)) c = !c; } return c; };
    for (let i = 0; i < polys.length; i++) {
      const P = polys[i]; P.depth = 0; P.parent = null; const q = P.pts[0];
      for (let j = i - 1; j >= 0; j--) { const Q = polys[j], b = Q.bb; if (q.x >= b[0] && q.x <= b[2] && q.y >= b[1] && q.y <= b[3] && pip(Q.pts, q)) { P.parent = Q; P.depth = Q.depth + 1; break; } }
    }
    const shapes = [];
    for (const P of polys) if (P.depth % 2 === 0) { P.shape = new THREE.Shape(P.pts); shapes.push(P.shape); }
    for (const P of polys) if (P.depth % 2 === 1 && P.parent.shape) P.parent.shape.holes.push(new THREE.Path(P.pts));
    return shapes;
  },
  geo(f, w, h, pxmm, z0, depth, opt) { return extrude(R.shapes(f, w, h, pxmm, opt), z0, depth, 1); }
};

/* ============================== TEXTO ============================== */
const FONTS = [
  ['Fredoka', 700], ['Pacifico', 400], ['Lobster', 400], ['Baloo 2', 800], ['Bebas Neue', 400], ['Anton', 400],
  ['Permanent Marker', 400], ['Dancing Script', 700], ['Great Vibes', 400], ['Righteous', 400], ['Bangers', 400],
  ['Luckiest Guy', 400], ['Poppins', 800], ['Montserrat', 800], ['Sniglet', 800], ['Roboto Slab', 700], ['Allerta Stencil', 400], ['Stardos Stencil', 700], ['Big Shoulders Stencil Display', 800], ['Arial', 700], ['Georgia', 700]
];
const customFonts = [];
function fontWeight(fam) { const f = FONTS.find(x => x[0] === fam) || customFonts.find(x => x[0] === fam); return f ? f[1] : 700; }
async function ensureFont(fam) { try { await document.fonts.load(`${fontWeight(fam)} 80px "${fam}"`, 'AaÑñ'); } catch (e) { } }
const fontCss = (fam, px) => `${fontWeight(fam)} ${px}px "${fam}", sans-serif`;
let _mctx = null;
/* Estilo de texto global de la herramienta abierta (espaciado, interlineado, alineación, grosor, inclinación, arco) */
let TS = { sp: 0, lh: 1.15, al: 'center', bold: 0, slant: 0, arc: 0, adImg: null };
function setTextStyle(p) { TS = { sp: +p.tsEsp || 0, lh: +p.tsLin || 1.15, al: p.tsAl || 'center', bold: +p.tsNeg || 0, slant: +p.tsInc || 0, arc: +p.tsArc || 0, adImg: TS.adImg }; }
function measureText(text, fam, px, lh = TS.lh) {
  if (!_mctx) _mctx = document.createElement('canvas').getContext('2d');
  _mctx.font = fontCss(fam, px); _mctx.textAlign = 'center'; _mctx.letterSpacing = (TS.sp * px / 100) + 'px';
  const lines = String(text).split('\n'); let w = 0;
  const ms = lines.map(l => _mctx.measureText(l || ' '));
  for (const m of ms) w = Math.max(w, 2 * Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight), m.width);
  const asc = ms[0].actualBoundingBoxAscent || px * 0.75, desc = ms[ms.length - 1].actualBoundingBoxDescent || px * 0.2;
  let h = asc + desc + (lines.length - 1) * px * lh;
  w += TS.bold * px / 50 + Math.abs(Math.tan(TS.slant * Math.PI / 180)) * h;
  if (TS.arc && lines.length === 1) { const A = Math.abs(TS.arc) * Math.PI / 180, R0 = w / A; h += R0 * (1 - Math.cos(Math.min(A, Math.PI) / 2)) + px * 0.3; w = A >= Math.PI ? 2 * R0 + px : 2 * R0 * Math.sin(A / 2) + px; }
  return { w, h, asc, lines };
}
function drawText(ctx, text, fam, px, cx, cy, { lh = TS.lh, stroke = 0, color = '#fff' } = {}) {
  const m = measureText(text, fam, px, lh), bw = stroke + TS.bold * px / 100;
  ctx.save();
  ctx.font = fontCss(fam, px); ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = (TS.sp * px / 100) + 'px';
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.lineWidth = bw * 2;
  if (TS.slant) { const t = Math.tan(TS.slant * Math.PI / 180); ctx.transform(1, 0, -t, 1, t * cy, 0); }
  if (TS.arc && m.lines.length === 1) {
    const w0 = (() => { ctx.textAlign = 'center'; return ctx.measureText(m.lines[0]).width; })(), A = TS.arc * Math.PI / 180, R0 = w0 / Math.abs(A);
    const chars = Array.from(m.lines[0]), ws = chars.map(c => ctx.measureText(c).width + TS.sp * px / 100), tot = ws.reduce((a, b) => a + b, 0);
    const up = A > 0, ccx = cx, ccy = up ? cy + R0 - m.h * 0.15 + px * 0.35 : cy - R0 + m.h * 0.15 + px * 0.35;
    let a = (up ? -Math.PI / 2 : Math.PI / 2) + (up ? -1 : 1) * tot / R0 / 2; ctx.textAlign = 'center';
    chars.forEach((c, k) => { const da = ws[k] / R0; a += (up ? 1 : -1) * da / 2; ctx.save(); ctx.translate(ccx + R0 * Math.cos(a), ccy + R0 * Math.sin(a)); ctx.rotate(a + (up ? Math.PI / 2 : -Math.PI / 2)); ctx.fillText(c, 0, up ? 0 : px * 0.7); if (bw > 0) ctx.strokeText(c, 0, up ? 0 : px * 0.7); ctx.restore(); a += (up ? 1 : -1) * da / 2; });
    ctx.restore(); return;
  }
  ctx.textAlign = TS.al; const x = TS.al === 'left' ? cx - m.w / 2 : TS.al === 'right' ? cx + m.w / 2 : cx;
  const y0 = cy - m.h / 2 + m.asc;
  m.lines.forEach((l, i) => { ctx.fillText(l, x, y0 + i * px * lh); if (bw > 0) ctx.strokeText(l, x, y0 + i * px * lh); });
  ctx.restore();
}
/* Geometría de texto centrada en el origen */
async function textGeo(text, fam, sizeMM, z0, depth, { mirror = false, lh = TS.lh, pxmm = 10 } = {}) {
  if (!String(text).trim()) return null;
  await ensureFont(fam);
  const m = measureText(text, fam, sizeMM * pxmm, lh);
  const pad = sizeMM * pxmm * 0.5 + 10;
  const w = Math.ceil(m.w + pad * 2), h = Math.ceil(m.h + pad * 2);
  const [c, x] = R.canvas(w, h);
  if (mirror) x.setTransform(-1, 0, 0, 1, w, 0);
  drawText(x, text, fam, sizeMM * pxmm, w / 2, h / 2, { lh });
  const g = R.geo(R.field(x), w, h, pxmm, z0, depth);
  if (g) g.translate(-w / 2 / pxmm, -h / 2 / pxmm, 0);
  return g;
}

/* ============================== IMÁGENES ============================== */
function loadImageFile(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('No se pudo leer la imagen')); im.src = u; });
}
/* Escala de grises (0..1, fila 0 = arriba) con recorte tipo "cover" */
function imageGray(img, nu, nv, { fit = 'cover', bg = '#ffffff' } = {}) {
  const [c, x] = R.canvas(nu, nv, bg); x.imageSmoothingQuality = 'high';
  const iw = img.width, ih = img.height, ar = nu / nv, iar = iw / ih;
  if (fit === 'cover') { let sw = iw, sh = ih, sx = 0, sy = 0; if (iar > ar) { sw = ih * ar; sx = (iw - sw) / 2; } else { sh = iw / ar; sy = (ih - sh) / 2; } x.drawImage(img, sx, sy, sw, sh, 0, 0, nu, nv); }
  else x.drawImage(img, 0, 0, nu, nv);
  const d = x.getImageData(0, 0, nu, nv).data, g = new Float32Array(nu * nv);
  for (let k = 0; k < nu * nv; k++) { const a = d[k * 4 + 3] / 255; g[k] = ((0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]) / 255) * a + (1 - a); }
  return g;
}
function adjustGray(g, { bright = 0, contrast = 1, invert = false, gamma = 1 } = {}) {
  for (let k = 0; k < g.length; k++) { let v = (g[k] - 0.5) * contrast + 0.5 + bright; v = clamp(v, 0, 1); if (gamma !== 1) v = Math.pow(v, gamma); g[k] = invert ? 1 - v : v; }
  return g;
}
function blurGrid(g, w, h, r) {
  r = Math.round(r); if (r < 1) return g;
  const t = new Float32Array(g.length), o = new Float32Array(g.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += g[y * w + xx]; n++; } } t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += t[yy * w + x]; n++; } } o[y * w + x] = s / n; }
  return o;
}
/* Silueta binaria a partir de una imagen dibujada en un lienzo */
function silhouette(ctx, mode, thr = 0.5) {
  const { width: w, height: h } = ctx.canvas, d = ctx.getImageData(0, 0, w, h).data;
  const sil = new Uint8Array(w * h), dark = new Uint8Array(w * h);
  const br = d[0], bgg = d[1], bb = d[2];
  for (let k = 0; k < w * h; k++) {
    const a = d[k * 4 + 3] / 255, lum = ((0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]) / 255) * a + (1 - a);
    dark[k] = lum < thr ? 1 : 0;
    if (mode === 'alfa') sil[k] = a > 0.5 ? 1 : 0;
    else if (mode === 'fondo') { const dd = Math.hypot(d[k * 4] - br, d[k * 4 + 1] - bgg, d[k * 4 + 2] - bb) / 441; sil[k] = (a > 0.5 && dd > thr * 0.5) ? 1 : 0; }
    else sil[k] = dark[k];
  }
  for (let k = 0; k < w * h; k++) dark[k] = dark[k] && sil[k] ? 1 : 0;
  return { sil, dark };
}
function sampleScene() {
  const [c, x] = R.canvas(900, 640, '#fff');
  const g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#1b2a4a'); g.addColorStop(0.55, '#e6a26a'); g.addColorStop(1, '#f6e1c3');
  x.fillStyle = g; x.fillRect(0, 0, 900, 640);
  const sg = x.createRadialGradient(600, 300, 10, 600, 300, 140); sg.addColorStop(0, '#fffbe8'); sg.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = sg; x.fillRect(0, 0, 900, 640); x.fillStyle = '#fff8e0'; x.beginPath(); x.arc(600, 300, 60, 0, 7); x.fill();
  const mtn = (pts, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 640); for (const p of pts) x.lineTo(p[0], p[1]); x.lineTo(900, 640); x.fill(); };
  mtn([[0, 420], [140, 300], [260, 390], [400, 250], [560, 400], [700, 320], [900, 430]], '#5a4a6a');
  mtn([[0, 500], [180, 410], [330, 480], [500, 400], [680, 490], [900, 420]], '#2d2840');
  x.fillStyle = '#15121f'; for (let i = 0; i < 7; i++) { const tx = 60 + i * 130, ty = 560 - (i % 3) * 18; x.beginPath(); x.moveTo(tx, ty - 90); x.lineTo(tx - 30, ty); x.lineTo(tx + 30, ty); x.fill(); x.fillRect(tx - 5, ty, 10, 20); }
  x.fillStyle = '#fff'; x.font = '700 64px "Pacifico", cursive'; x.textAlign = 'center'; x.fillText('Recuerdos', 450, 140);
  return c;
}
function sampleIcon() {
  const [c, x] = R.canvas(600, 560, '#fff');
  x.fillStyle = '#111'; x.beginPath(); x.moveTo(300, 520);
  x.bezierCurveTo(60, 360, 20, 200, 120, 110); x.bezierCurveTo(200, 40, 280, 80, 300, 150);
  x.bezierCurveTo(320, 80, 400, 40, 480, 110); x.bezierCurveTo(580, 200, 540, 360, 300, 520); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(200, 190, 34, 52, -0.6, 0, 7); x.fill();
  return c;
}
function sampleArt() {
  const [c, x] = R.canvas(640, 640, '#fff');
  const g = x.createRadialGradient(320, 280, 20, 320, 320, 330); g.addColorStop(0, '#ffe6a8'); g.addColorStop(0.5, '#e8734a'); g.addColorStop(1, '#3a1c4a');
  x.fillStyle = g; x.fillRect(0, 0, 640, 640);
  for (let i = 0; i < 12; i++) { x.strokeStyle = `rgba(255,255,255,${0.15 + i * 0.03})`; x.lineWidth = 6; x.beginPath(); x.arc(320, 320, 40 + i * 22, i * 0.4, i * 0.4 + 3.6); x.stroke(); }
  x.fillStyle = '#1a0f22'; x.beginPath(); x.arc(320, 320, 70, 0, 7); x.fill(); x.fillStyle = '#ffd36b'; x.beginPath(); x.arc(320, 320, 30, 0, 7); x.fill();
  return c;
}
function sampleFoto() {
  const [c, x] = R.canvas(800, 640, '#fff'); const bg = x.createLinearGradient(0, 0, 0, 640); bg.addColorStop(0, '#e9edf3'); bg.addColorStop(1, '#c9cfd9'); x.fillStyle = bg; x.fillRect(0, 0, 800, 640);
  const ball = (cx, cy, r, c1, c2) => { x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(cx + r * 0.15, cy + r * 0.95, r * 0.9, r * 0.22, 0, 0, 7); x.fill(); const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r * 1.05); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  ball(400, 430, 150, '#fff7ea', '#b98a5c'); ball(400, 230, 105, '#fff7ea', '#b98a5c'); ball(318, 150, 42, '#fff1e0', '#a87850'); ball(482, 150, 42, '#fff1e0', '#a87850');
  ball(400, 262, 42, '#fffaf2', '#cfa77f'); ball(400, 248, 14, '#6b4a3a', '#1b120d'); ball(362, 212, 11, '#555', '#000'); ball(438, 212, 11, '#555', '#000');
  ball(268, 400, 52, '#fff7ea', '#b98a5c'); ball(532, 400, 52, '#fff7ea', '#b98a5c'); ball(330, 560, 58, '#fff7ea', '#b98a5c'); ball(470, 560, 58, '#fff7ea', '#b98a5c');
  return c;
}
const SAMPLES = { scene: sampleScene, icon: sampleIcon, art: sampleArt, foto: sampleFoto };

/* ============================== VISOR 3D ============================== */
const Viewer = {
  init(el) {
    this.el = el; this.mobile = innerWidth < 860 || matchMedia('(pointer:coarse)').matches; this.dirty = true;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0xeef1f6);
    const cam = this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 8000); cam.up.set(0, 0, 1); cam.position.set(140, -220, 160);
    s.add(new THREE.HemisphereLight(0xffffff, 0x8a94a8, 1.6));
    const d1 = new THREE.DirectionalLight(0xffffff, 1.8); d1.position.set(120, -160, 260); s.add(d1);
    const d2 = new THREE.DirectionalLight(0xffffff, 0.6); d2.position.set(-180, 140, 90); s.add(d2);
    this.plateGroup = new THREE.Group(); s.add(this.plateGroup); this.buildPlate();
    this.group = new THREE.Group(); s.add(this.group);
    this.makeRenderer();
    new ResizeObserver(() => this.resize()).observe(el); this.resize();
    /* Dibuja solo cuando algo cambia (y unas pocas veces por segundo en reposo): menos calor y memoria en el celular */
    let last = 0;
    const loop = t => { requestAnimationFrame(loop); if (this.lost || document.hidden) return; const moved = this.controls.update(); if (moved || this.dirty || t - last > 250) { this.renderer.render(this.scene, this.camera); this.dirty = false; last = t; } };
    requestAnimationFrame(loop);
  },
  /* Crea el renderizador; si el navegador corta el 3D por falta de memoria, se recupera solo */
  makeRenderer() {
    const old = this.renderer, clip = old ? old.localClippingEnabled : false, target = this.controls ? this.controls.target.clone() : null;
    if (this.controls) this.controls.dispose();
    if (old) { try { old.dispose(); } catch (e) { } old.domElement.remove(); }
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !this.mobile, preserveDrawingBuffer: false, powerPreference: this.mobile ? 'default' : 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, this.mobile ? 1.25 : 2)); r.localClippingEnabled = clip; this.el.appendChild(r.domElement);
    const c = this.controls = new OrbitControls(this.camera, r.domElement); c.enableDamping = true; c.dampingFactor = 0.12; if (target) c.target.copy(target);
    c.addEventListener('change', () => { this.dirty = true; });
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.lostMsg(true); clearTimeout(this._rt); this._rt = setTimeout(() => { if (this.lost) { this.lost = false; this.makeRenderer(); this.resize(); this.lostMsg(false); } }, 1500); });
    r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; this.dirty = true; this.lostMsg(false); });
    this.dirty = true;
  },
  lostMsg(on) { let m = this.el.querySelector('.lostmsg'); if (on && !m) { this.el.insertAdjacentHTML('beforeend', '<div class="lostmsg">Recuperando el visor 3D…</div>'); } else if (!on && m) m.remove(); },
  buildPlate() {
    this.plateGroup.clear(); const [X, Y] = printer().bed;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(X, Y), new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.9 }));
    plane.position.z = -0.6; this.plateGroup.add(plane);
    const pts = []; for (let x = -X / 2; x <= X / 2 + 0.01; x += X / 16) pts.push(x, -Y / 2, -0.5, x, Y / 2, -0.5); for (let y = -Y / 2; y <= Y / 2 + 0.01; y += Y / 16) pts.push(-X / 2, y, -0.5, X / 2, y, -0.5);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.plateGroup.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x4a4f62 }))); this.dirty = true;
  },
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || !this.renderer) return; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true; },
  setParts(parts) {
    for (const m of [...this.group.children]) { m.geometry.dispose(); m.material.dispose(); this.group.remove(m); }
    for (const p of parts) {
      const vc = !!p.geo.attributes.color;
      const mat = p.unlit && vc ? new THREE.MeshBasicMaterial({ vertexColors: true })
        : new THREE.MeshStandardMaterial({ color: vc ? 0xffffff : p.color, vertexColors: vc, roughness: 0.55, metalness: 0.02, flatShading: !p.smooth });
      this.group.add(new THREE.Mesh(p.geo, mat));
    }
    this.dirty = true;
  },
  fit() {
    const b = new THREE.Box3().setFromObject(this.group); if (b.isEmpty()) return;
    const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()).length();
    const dist = sz / (2 * Math.tan(this.camera.fov * Math.PI / 360)) * 1.05 + 10;
    this.controls.target.copy(c);
    this.camera.position.copy(c).add(new THREE.Vector3(0.45, -0.75, 0.55).normalize().multiplyScalar(dist));
    this.camera.near = Math.max(0.1, dist / 200); this.camera.far = dist * 20; this.camera.updateProjectionMatrix(); this.dirty = true;
  },
  shot() { this.renderer.render(this.scene, this.camera); return this.renderer.domElement.toDataURL('image/png'); }
};

/* ============================== EXPORTAR ============================== */
function stlBuffer(geos) {
  let n = 0; for (const g of geos) n += triCount(g);
  const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
  const head = (Settings.brand + ' - STL').slice(0, 79); for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
  dv.setUint32(80, n, true); let o = 84;
  for (const g of geos) {
    const p = g.attributes.position.array, ix = g.index ? g.index.array : null, cnt = ix ? ix.length : p.length / 3;
    for (let k = 0; k < cnt; k += 3) {
      const a = (ix ? ix[k] : k) * 3, b = (ix ? ix[k + 1] : k + 1) * 3, c = (ix ? ix[k + 2] : k + 2) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / L, true); dv.setFloat32(o + 4, ny / L, true); dv.setFloat32(o + 8, nz / L, true); o += 12;
      for (const q of [a, b, c]) { dv.setFloat32(o, p[q], true); dv.setFloat32(o + 4, p[q + 1], true); dv.setFloat32(o + 8, p[q + 2], true); o += 12; }
      dv.setUint16(o, 0, true); o += 2;
    }
  }
  return buf;
}
/* Nombre en castellano del color más parecido, para que el laminador muestre "Nombre · blanco #FFFFFF" en cada parte
   (Snapmaker Orca no lee los colores de los filamentos de un 3MF externo sin pisar la configuración de la impresora). */
const COLOR_NOMBRES = [['blanco', '#ffffff'], ['negro', '#000000'], ['negro', '#1d1f2b'], ['gris', '#8a8a8a'], ['rojo', '#c8352b'], ['rosa', '#e0457b'], ['rosa claro', '#f7b6c9'], ['fucsia', '#d01c8b'],
  ['naranja', '#f28c28'], ['amarillo', '#f2c230'], ['verde', '#2e8b57'], ['verde claro', '#8bd17c'], ['celeste', '#7ec8e3'], ['azul', '#2f5da8'], ['azul oscuro', '#1d3557'], ['violeta', '#6a3fa0'],
  ['lila', '#c9a0dc'], ['marrón', '#8b5a2b'], ['beige', '#e8d5b0'], ['dorado', '#d4a72c'], ['turquesa', '#2ec4b6']];
function colorNombre(hex) {
  const h = String(hex || '').replace('#', ''), rgb = x => [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16));
  if (!/^[0-9a-f]{6}$/i.test(h)) return '';
  const [r, g, b] = rgb(h); let best = '', d0 = Infinity;
  for (const [n, c] of COLOR_NOMBRES) { const [R2, G2, B2] = rgb(c.slice(1)), d = 2 * (r - R2) ** 2 + 4 * (g - G2) ** 2 + 3 * (b - B2) ** 2; if (d < d0) { d0 = d; best = n; } }
  return best;
}
const colorEtiqueta = hex => { const n = colorNombre(hex); return n ? `${n} #${String(hex).replace('#', '').toUpperCase()}` : ''; };
/* Qué color va en cada filamento: [{ slot, color, partes }] en orden de filamento */
function filamentosDe(parts, slots) {
  const m = new Map(); parts.forEach((p, i) => { const k = slots[i] || 1; if (!m.has(k)) m.set(k, { slot: k, color: p.color, partes: [] }); m.get(k).partes.push(p.name); });
  return [...m.values()].sort((a, b) => a.slot - b.slot);
}
/* 3MF con todas las piezas como un solo objeto y cada pieza asignada a un filamento/cabezal
   (formato de proyecto de OrcaSlicer, que usan Creality Print, Snapmaker Orca y Bambu Studio) */
function threeMF(parts, slots, name, pcfg = null) {
  const [BX, BY] = printer().bed, f = v => (Math.round(v * 1e4) / 1e4).toString();
  const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const out = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="es-ES" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Application">' + xe(Settings.brand) + '</metadata>\n<resources>\n'];
  parts.forEach((p, i) => {
    const pos = p.geo.attributes.position.array, idx = p.geo.index ? p.geo.index.array : null, V = [], T = [];
    if (idx) { for (let k = 0; k < pos.length; k += 3) V.push(`<vertex x="${f(pos[k])}" y="${f(pos[k + 1])}" z="${f(pos[k + 2])}"/>`); for (let k = 0; k < idx.length; k += 3) T.push(`<triangle v1="${idx[k]}" v2="${idx[k + 1]}" v3="${idx[k + 2]}"/>`); }
    else {
      const map = new Map(), id = k => { const key = f(pos[k]) + ',' + f(pos[k + 1]) + ',' + f(pos[k + 2]); let v = map.get(key); if (v === undefined) { v = map.size; map.set(key, v); const c = key.split(','); V.push(`<vertex x="${c[0]}" y="${c[1]}" z="${c[2]}"/>`); } return v; };
      for (let k = 0; k < pos.length; k += 9) { const a = id(k), b = id(k + 3), c = id(k + 6); if (a !== b && b !== c && a !== c) T.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`); }
    }
    out.push(`<object id="${i + 1}" type="model"><mesh><vertices>\n${V.join('\n')}\n</vertices><triangles>\n${T.join('\n')}\n</triangles></mesh></object>\n`);
  });
  const asm = parts.length + 1;
  out.push(`<object id="${asm}" type="model"><components>${parts.map((p, i) => `<component objectid="${i + 1}"/>`).join('')}</components></object>\n</resources>\n<build><item objectid="${asm}" transform="1 0 0 0 1 0 0 0 1 ${BX / 2} ${BY / 2} 0" printable="1"/></build>\n</model>`);
  const cfg = `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n  <object id="${asm}">\n    <metadata key="name" value="${xe(name)}"/>\n    <metadata key="extruder" value="${slots[0] || 1}"/>\n` + (pcfg ? Object.entries(cfgToOrca(pcfg)).map(([k, v]) => `    <metadata key="${k}" value="${xe(v)}"/>\n`).join('') : '') +
    parts.map((p, i) => `    <part id="${i + 1}" subtype="normal_part">\n      <metadata key="name" value="${xe(p.name + (colorEtiqueta(p.color) ? ' · ' + colorEtiqueta(p.color) : ''))}"/>\n      <metadata key="extruder" value="${slots[i] || 1}"/>\n` + (pcfg && p.print ? Object.entries(cfgToOrca({ ...pcfg, ...p.print })).filter(([k, v]) => cfgToOrca(pcfg)[k] !== v).map(([k, v]) => `      <metadata key="${k}" value="${xe(v)}"/>\n`).join('') : '') + `    </part>\n`).join('') + '  </object>\n</config>\n';
  const files = {
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/><Default Extension="png" ContentType="image/png"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(out.join('')),
    'Metadata/model_settings.config': strToU8(cfg),
  };
  return zipSync(files, { level: 6 });
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pieza';
function parseSTL(buf) {
  const dv = new DataView(buf); const n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  let pos;
  if (84 + n * 50 === buf.byteLength) {
    pos = new Float32Array(n * 9); let o = 84;
    for (let i = 0; i < n; i++) { o += 12; for (let k = 0; k < 9; k++) { pos[i * 9 + k] = dv.getFloat32(o, true); o += 4; } o += 2; }
  } else {
    const txt = new TextDecoder().decode(buf); const nums = []; const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g; let m;
    while ((m = re.exec(txt))) nums.push(+m[1], +m[2], +m[3]); pos = new Float32Array(nums);
  }
  return makeGeo(pos);
}
