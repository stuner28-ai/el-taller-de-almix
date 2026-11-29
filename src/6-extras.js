
/* ============================== FILAMENTOS CARGADOS ============================== */
/* Settings.loaded[impresora] = { n: ranuras, cols: ['#hex', ...], names: [...] } */
function loadedInfo() { const PR = printer(); if (PR.colors < 2) return null; const L = (Settings.loaded || {})[Settings.printer]; return L && L.cols && L.cols.length ? L : null; }
function slotCount() { const L = loadedInfo(); return Math.max(printer().colors, L ? L.n : 0); }
function rgbOf(h) { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function colorDist(a, b) { const [r1, g1, b1] = rgbOf(a), [r2, g2, b2] = rgbOf(b), rm = (r1 + r2) / 2; return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2); }
function nearestSlot(hex, cols) { let best = 0, bd = 1e9; cols.forEach((c, k) => { const d = colorDist(hex, c); if (d < bd) { bd = d; best = k; } }); return best + 1; }
function renderLoadedSwatches() {
  const L = loadedInfo(), PR = printer(), b = $('#btnLoaded');
  b.classList.toggle('hidden', PR.colors < 2); $('#realColWrap').classList.toggle('hidden', !L);
  $('#loadedSw').innerHTML = L ? L.cols.slice(0, 8).map(c => `<span class="swc" style="background:${c}"></span>`).join('') : '<em style="font-style:normal;color:var(--muted)">configurar</em>';
}
async function openLoaded() {
  const PR = printer(); if (PR.colors < 2) return toast('Tu impresora es de un color: no hay ranuras que configurar');
  const cur = (Settings.loaded || {})[Settings.printer] || { n: PR.colors, cols: ['#ffffff', '#111111', '#e63946', '#f4c430'], names: [] };
  const spools = store.get('spools') || [];
  const isCFS = /CFS|AMS/.test(PR.slot || '');
  if (isCFS) { const r = await formDialog(`¿Cuántos ${PR.slot.includes('CFS') ? 'CFS' : 'AMS'} tienes?`, [{ k: 'n', label: 'Cantidad (4 ranuras cada uno)', t: 'sel', opts: [['4', '1'], ['8', '2'], ['12', '3'], ['16', '4']], v: String(cur.n || 4) }]); if (!r) return; cur.n = +r.n; }
  else cur.n = PR.colors;
  const fields = [];
  for (let k = 0; k < cur.n; k++) {
    fields.push({ k: 'c' + k, label: `${PR.short}${k + 1} · color`, t: 'color', v: cur.cols[k] || '#cccccc', half: true });
    fields.push({ k: 's' + k, label: 'Del inventario (opcional)', t: 'sel', opts: [['', '—'], ...spools.map(s => [s.id, `${s.nombre || s.color} · ${s.material}`])], v: (cur.spool || [])[k] || '', half: true });
  }
  const r = await formDialog(`Filamentos cargados · ${PR.name}`, fields); if (!r) return;
  const out = { n: cur.n, cols: [], names: [], spool: [] };
  for (let k = 0; k < cur.n; k++) { const sp = spools.find(s => s.id === r['s' + k]); out.cols.push(sp ? sp.color : r['c' + k]); out.names.push(sp ? (sp.nombre || sp.material) : ''); out.spool.push(r['s' + k] || ''); }
  Settings.loaded = { ...(Settings.loaded || {}), [Settings.printer]: out }; saveSettings(); store.set('slots', {});
  renderLoadedSwatches(); if (S.parts.length) updateHud(hudSize()); toast('Filamentos guardados: las piezas se asignan al color más parecido');
}
$('#btnLoaded').addEventListener('click', openLoaded);
$('#realCol').addEventListener('change', e => { S.realColors = e.target.checked; store.set('realColors', S.realColors); if (S.parts.length) updateHud(hudSize()); });
function applyRealColors() {
  const L = loadedInfo(), on = S.realColors && L;
  Viewer.group.children.forEach((m, i) => { const p = S.parts[i]; if (!p || p.geo.attributes.color || !m.material.color) return; m.material.color.set(on ? (L.cols[(S.slots[i] || 1) - 1] || p.color) : p.color); });
}

/* ============================== HISTORIAL Y DISEÑOS ============================== */
const Hist = { past: [], future: [], last: null };
function histSnapshot() { const o = {}; for (const f of S.tool.params) if (f.k && f.t !== 'img') o[f.k] = S.state[f.k]; return JSON.stringify(o); }
function histReset() { Hist.past = []; Hist.future = []; Hist.last = histSnapshot(); histButtons(); }
function histPush() { clearTimeout(Hist.t); Hist.t = setTimeout(() => { const s = histSnapshot(); if (s === Hist.last) return; Hist.past.push(Hist.last); if (Hist.past.length > 60) Hist.past.shift(); Hist.future = []; Hist.last = s; histButtons(); }, 450); }
function histApply(s) { Object.assign(S.state, JSON.parse(s)); Hist.last = s; const save = JSON.parse(s); store.set('tool.' + S.tool.id, save); renderParams(); rebuild(); histButtons(); }
function histButtons() { $('#bUndo').disabled = !Hist.past.length; $('#bRedo').disabled = !Hist.future.length; }
$('#bUndo').addEventListener('click', () => { if (!Hist.past.length) return; clearTimeout(Hist.t); Hist.future.push(Hist.last); histApply(Hist.past.pop()); });
$('#bRedo').addEventListener('click', () => { if (!Hist.future.length) return; Hist.past.push(Hist.last); histApply(Hist.future.pop()); });
$('#bReset').addEventListener('click', () => { if (!confirm('¿Volver a los valores originales de esta herramienta?')) return; Hist.past.push(Hist.last); const d = {}; for (const f of S.tool.params) if (f.k && f.t !== 'img') d[f.k] = f.v; histApply(JSON.stringify(d)); });
document.addEventListener('keydown', e => { if ($('#tool').classList.contains('hidden') || !(e.ctrlKey || e.metaKey) || ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return; if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); $('#bUndo').click(); } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); $('#bRedo').click(); } });

/* Base de datos local (IndexedDB) para diseños con imágenes */
const IDB = {
  db: null,
  open() { return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => { const r = indexedDB.open('almix', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); }); },
  async get(k) { const db = await this.open(); return new Promise(res => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); }); },
  async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
};
const imgToData = im => { if (!im) return null; const s = Math.min(1, 1200 / Math.max(im.width, im.height)), [c, x] = R.canvas(Math.round(im.width * s), Math.round(im.height * s), 'rgba(0,0,0,0)'); x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); };
const dataToImg = d => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = d; });
$('#bSave').addEventListener('click', async () => {
  const r = await formDialog('Guardar diseño', [{ k: 'name', label: 'Nombre del diseño', req: true, v: S.tool.name + ' ' + new Date().toLocaleDateString('es') }]); if (!r) return;
  const st = {}, imgs = {}; for (const f of S.tool.params) { if (!f.k) continue; if (f.t === 'img') { if (S.images[S.tool.id + '.' + f.k]) imgs[f.k] = imgToData(S.state[f.k]); } else st[f.k] = S.state[f.k]; }
  const list = (await IDB.get('designs')) || []; list.unshift({ id: uid(), tool: S.tool.id, name: r.name, date: today(), state: st, imgs, thumb: await resizeImage(Viewer.shot(), 320), printer: Settings.printer });
  await IDB.set('designs', list); toast('Diseño guardado ✔'); updateDesignCount();
});
async function updateDesignCount() { const list = (await IDB.get('designs')) || []; const n = list.filter(d => d.tool === S.tool?.id).length; $('#bDesigns').textContent = `📂 Mis diseños${n ? ' (' + n + ')' : ''}`; }
async function loadDesign(d) {
  const t = TOOLS.find(x => x.id === d.tool); if (!t) return;
  for (const [k, v] of Object.entries(d.imgs || {})) { const im = await dataToImg(v); if (im) S.images[t.id + '.' + k] = im; }
  store.set('tool.' + t.id, d.state);
  if (location.hash === '#/tool/' + t.id) openTool(t); else location.hash = '#/tool/' + t.id;
  toast('Diseño cargado: ' + d.name);
}
$('#bDesigns').addEventListener('click', () => openDesigns(S.tool.id));
async function openDesigns(toolId) {
  const all = (await IDB.get('designs')) || [], list = toolId ? all.filter(d => d.tool === toolId) : all, d = $('#formDlg');
  $('#formTitle').textContent = toolId ? 'Mis diseños · ' + S.tool.name : 'Mis diseños';
  $('#formBody').innerHTML = list.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;max-height:60vh;overflow:auto;padding:6px 0">${list.map(x => `<div class="pcard" style="cursor:pointer" data-load="${x.id}"><img src="${x.thumb}" style="aspect-ratio:1"><div class="pb" style="padding:8px"><b style="font-size:12px">${esc(x.name)}</b><br><small style="color:var(--muted)">${esc((TOOLS.find(t => t.id === x.tool) || {}).name || '')}</small><br><button class="ibtn" style="margin:4px 0 0" data-deld="${x.id}">🗑 Borrar</button></div></div>`).join('')}</div>` : '<p class="note">Todavía no guardaste diseños. Usa “💾 Guardar” mientras editas.</p>';
  $('#formBody').onclick = async e => {
    const del = e.target.closest('[data-deld]'); if (del) { e.stopPropagation(); if (!confirm('¿Borrar este diseño?')) return; await IDB.set('designs', all.filter(x => x.id !== del.dataset.deld)); d.close(); openDesigns(toolId); updateDesignCount(); return; }
    const c = e.target.closest('[data-load]'); if (c) { d.close(); loadDesign(all.find(x => x.id === c.dataset.load)); }
  };
  d.onclose = () => { $('#formBody').onclick = null; }; d.returnValue = ''; d.showModal();
}

/* ============================== ESTIMACIÓN SEGÚN IMPRESORA ============================== */
/* Valores aproximados y editables en el Cotizador → "Perfil de tu impresora" */
const PRINT_DEF = { u1: { gph: 22, watts: 160, swap: 6, purge: 0.15 }, k1: { gph: 20, watts: 150, swap: 0, purge: 0 }, k1cfs: { gph: 20, watts: 150, swap: 45, purge: 0.7 }, k1max: { gph: 24, watts: 180, swap: 0, purge: 0 }, k1maxcfs: { gph: 24, watts: 180, swap: 45, purge: 0.7 }, bambu: { gph: 20, watts: 140, swap: 40, purge: 0.6 }, gen220: { gph: 12, watts: 130, swap: 0, purge: 0 } };
function printProfile() { return Object.assign({}, PRINT_DEF[Settings.printer] || PRINT_DEF.gen220, (store.get('printProf') || {})[Settings.printer] || {}); }
function estimate() {
  if (!S.parts.length) return null;
  const q = Object.assign(quoteDefaults(), store.get('quote') || {}), pp = printProfile(), multi = printer().colors > 1, lay = 0.2;
  const rows = S.parts.map((p, i) => { p.geo.computeBoundingBox(); return { z0: p.geo.boundingBox.min.z, z1: p.geo.boundingBox.max.z, s: S.slots[i] || 1, v: partVolume(p.geo) }; });
  const top = Math.max(...rows.map(r => r.z1)); let changes = 0;
  if (multi) for (let z = lay / 2; z < top; z += lay) { const n = new Set(rows.filter(r => r.z0 <= z && r.z1 > z).map(r => r.s)).size; if (n > 1) changes += n; }
  const grams = rows.reduce((a, r) => a + r.v, 0) * Settings.density * q.fill / 100, purge = changes * pp.purge, g = grams + purge;
  const hours = g / Math.max(1, pp.gph) + changes * pp.swap / 3600;
  const mat = g / 1000 * q.kgPrice, elec = pp.watts / 1000 * hours * q.kwh, dep = (q.printer / Math.max(1, q.life)) * hours * (1 + q.maint / 100);
  const cost = (mat + elec + dep) * (1 + q.fail / 100) + q.labor / 60 * q.rate + q.post + q.pack, price = cost * (1 + q.margin / 100) * (1 + q.tax / 100);
  const fp = (store.get('fixedPrices') || {})[S.tool.id];
  return { grams: g, purge, changes, hours, price: fp || price, calc: price, fixed: !!fp };
}
function updateEstimate() {
  const e = estimate(), el = $('#estPill'); if (!e) return el.classList.add('hidden');
  const h = Math.floor(e.hours), m = Math.round((e.hours - h) * 60);
  if (CUSTOMER) { el.innerHTML = `💲 Precio: <b>${money(clientPrice(e))}</b>`; el.title = 'Precio estimado. Se confirma al hacer el pedido.'; el.classList.remove('hidden'); return; }
  el.style.cursor = 'pointer';
  el.innerHTML = `💲 <b>${money(e.price)}</b>${e.fixed ? ' <small>(fijo)</small>' : ''} · ≈ ${Math.round(e.grams)} g · ${h ? h + ' h ' : ''}${m} min${e.changes ? ` · ${e.changes} cambios (${e.purge.toFixed(1)} g purga)` : ''}`;
  el.title = `Estimación para ${printer().name} con tus costos del Cotizador. Para un precio exacto usa los gramos y el tiempo del laminador.`;
  el.classList.remove('hidden');
}

/* ============================== COPIA DE SEGURIDAD ============================== */
$('#bkExport').addEventListener('click', async () => {
  const data = { app: 'el-taller-de-almix', version: 1, fecha: new Date().toISOString(), settings: Settings, local: {}, designs: (await IDB.get('designs')) || [] };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('t3d.') && k !== 't3d.settings') data.local[k] = localStorage.getItem(k); }
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `copia_${slug(Settings.brand)}_${today()}.json`); toast('Copia de seguridad descargada ✔');
});
$('#bkImport').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const data = JSON.parse(await f.text()); if (data.app !== 'el-taller-de-almix') throw new Error('formato');
    if (!confirm(`Esto reemplaza tus pedidos, catálogo, filamentos, diseños y ajustes por los de la copia del ${new Date(data.fecha).toLocaleDateString('es')}. ¿Continuar?`)) return;
    for (const [k, v] of Object.entries(data.local || {})) localStorage.setItem(k, v);
    Object.assign(Settings, data.settings || {}); saveSettings(); await IDB.set('designs', data.designs || []);
    toast('Copia restaurada ✔'); setTimeout(() => location.reload(), 900);
  } catch (er) { toast('Ese archivo no es una copia válida', true); }
});

/* ============================== APP INSTALABLE ============================== */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => { });
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#btnInstall').classList.remove('hidden'); });
$('#btnInstall').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#btnInstall').classList.add('hidden'); });

/* ============================== FOTO DE PRODUCTO ============================== */
const PHOTO_BG = { claro: ['Blanco limpio', '#ffffff', '#e6eaf1'], crema: ['Crema cálido', '#fff8ee', '#ecd9bd'], oscuro: ['Oscuro elegante', '#454a60', '#12141c'], marca: ['Naranja Almix', '#ffc2a6', '#ff6a3d'], rosa: ['Rosa suave', '#fff0f5', '#f3a6c3'], cielo: ['Celeste', '#eef7ff', '#94c4ee'], menta: ['Menta', '#effff7', '#9fdcbf'] };
const PHOTO_ANG = { tres: ['3/4 (recomendado)', [0.5, -0.78, 0.55]], frente: ['De frente', [0, -1, 0.3]], arriba: ['Desde arriba', [0.02, -0.15, 1]], lado: ['Lateral', [1, -0.3, 0.35]], bajo: ['Contrapicado', [0.35, -1, 0.12]] };
function bgTexture(c1, c2, w, h) { const [c, x] = R.canvas(w, h); const g = x.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.5, Math.max(w, h) * 0.75); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
Viewer.photo = function ({ w, h, bg, dir, zoom = 0.78 }) {
  const r = this.renderer, s = this.scene, cam = this.camera;
  const prev = { bg: s.background, pr: r.getPixelRatio(), pos: cam.position.clone(), near: cam.near, far: cam.far };
  const box = new THREE.Box3().setFromObject(this.group), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const [sc, sx] = R.canvas(256, 256, 'rgba(0,0,0,0)'), g = sx.createRadialGradient(128, 128, 8, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 256, 256);
  const st = new THREE.CanvasTexture(sc), sh = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.45 + 8, sz.y * 1.45 + 8), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }));
  sh.position.set(c.x, c.y, box.min.z - 0.05); s.add(sh); this.plateGroup.visible = false; s.background = bg;
  r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h;
  const fov = cam.fov * Math.PI / 180, rad = sz.length() / 2, hf = Math.atan(Math.tan(fov / 2) * cam.aspect), dist = Math.max(rad / Math.sin(fov / 2), rad / Math.sin(hf)) * zoom;
  cam.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist)); cam.near = dist / 100; cam.far = dist * 10; cam.lookAt(c); cam.updateProjectionMatrix();
  r.render(s, cam); const url = r.domElement.toDataURL('image/png');
  s.remove(sh); sh.geometry.dispose(); sh.material.dispose(); st.dispose(); bg.dispose(); s.background = prev.bg; this.plateGroup.visible = true;
  r.setPixelRatio(prev.pr); cam.position.copy(prev.pos); cam.near = prev.near; cam.far = prev.far; this.resize(); cam.lookAt(this.controls.target);
  return url;
};
async function openPhoto() {
  if (!S.parts.length) return toast('No hay modelo', true);
  const pr = store.get('photoPrefs') || {};
  const r = await formDialog('Foto de producto', [
    { k: 'fmt', label: 'Formato', t: 'sel', opts: [['1080x1080', 'Cuadrado 1:1 (publicación)'], ['1080x1350', 'Vertical 4:5 (publicación)'], ['1080x1920', 'Historia / Reels 9:16'], ['1600x1200', 'Catálogo 4:3']], v: pr.fmt || '1080x1080' },
    { k: 'bg', label: 'Fondo', t: 'sel', opts: Object.entries(PHOTO_BG).map(([k, v]) => [k, v[0]]), v: pr.bg || 'claro', half: true },
    { k: 'ang', label: 'Ángulo', t: 'sel', opts: Object.entries(PHOTO_ANG).map(([k, v]) => [k, v[0]]), v: pr.ang || 'tres', half: true },
    { k: 'titulo', label: 'Texto (opcional)', v: S.tool.name }, { k: 'precio', label: 'Precio (opcional, ej: 25000)', half: true },
    { k: 'marca', label: 'Marca de agua', t: 'sel', opts: [['si', 'Logo y nombre'], ['no', 'Sin marca']], v: pr.marca || 'si', half: true },
    { k: 'cat', label: 'Además', t: 'sel', opts: [['no', 'Solo descargar'], ['si', 'Descargar y agregar al catálogo']], v: 'no' },
  ]);
  if (!r) return; store.set('photoPrefs', { fmt: r.fmt, bg: r.bg, ang: r.ang, marca: r.marca });
  const [W, H] = r.fmt.split('x').map(Number), B = PHOTO_BG[r.bg], dark = r.bg === 'oscuro';
  const shot = await dataToImg(Viewer.photo({ w: W, h: H, bg: bgTexture(B[1], B[2], 512, 512), dir: PHOTO_ANG[r.ang][1] }));
  await ensureFont('Poppins'); await ensureFont('Plus Jakarta Sans');
  const [c, x] = R.canvas(W, H, '#fff'); x.drawImage(shot, 0, 0); const ink = dark ? '#ffffff' : '#1d1f2b', u = Math.min(W, H) / 100;
  if (r.titulo.trim()) { x.fillStyle = ink; x.textAlign = 'center'; x.font = `800 ${Math.min(6.5 * u, fitText(r.titulo, 'Poppins', W * 0.86, 7 * u))}px "Poppins"`; x.fillText(r.titulo, W / 2, 11 * u); }
  if (+r.precio) { const t = money(+r.precio); x.font = `800 ${5 * u}px "Poppins"`; const tw = x.measureText(t).width + 6 * u; x.fillStyle = '#ff6a3d'; x.beginPath(); x.roundRect(W - tw - 4 * u, H - 12 * u, tw, 8.5 * u, 4.25 * u); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(t, W - tw / 2 - 4 * u, H - 6 * u); }
  if (r.marca === 'si') {
    let xx = 4 * u; if (Settings.logo) { const lg = await dataToImg(Settings.logo); if (lg) { const lh = 8 * u, lw = lg.width / lg.height * lh; x.drawImage(lg, xx, H - lh - 4 * u, lw, lh); xx += lw + 2 * u; } }
    x.textAlign = 'left'; x.fillStyle = ink; x.font = `800 ${3.6 * u}px "Plus Jakarta Sans"`; x.fillText(Settings.brand, xx, H - 7.8 * u);
    x.globalAlpha = 0.7; x.font = `600 ${2.8 * u}px "Plus Jakarta Sans"`; x.fillText(Settings.ig || (Settings.wa ? 'WhatsApp +' + Settings.wa : 'Impresión 3D a pedido'), xx, H - 4.4 * u); x.globalAlpha = 1;
  }
  const url = c.toDataURL('image/png'); S.lastPhoto = url; const a = document.createElement('a'); a.href = url; a.download = fname('foto') + '.png'; a.click();
  if (r.cat === 'si') { const list = store.get('catalog') || []; list.push({ id: uid(), nombre: r.titulo || S.tool.name, precio: +r.precio || 0, cat: (CATS.find(k => k[0] === S.tool.cat) || [])[1] || '', desc: '', img: await resizeImage(url, 640) }); if (saveList('catalog', list)) toast('Foto descargada y agregada al catálogo ✔'); }
  else toast('Foto descargada ✔');
}

/* ============================== IMPRIMIBLES: ETIQUETAS Y TARJETAS ============================== */
function qrData(text, cell = 5) { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createDataURL(cell, 1); }
function brandLink() { return Settings.ig ? 'https://instagram.com/' + Settings.ig.replace(/^@/, '') : Settings.wa ? 'https://wa.me/' + Settings.wa : ''; }
function printDoc(title, page, css, body) {
  const w = window.open('', '_blank'); if (!w) return toast('Permite ventanas emergentes para imprimir', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700;800&family=Dancing+Script:wght@700&display=swap"><style>
  @page{size:${page};margin:0}*{box-sizing:border-box}body{margin:0;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#1d1f2b;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .bar{position:fixed;top:10px;right:10px}.bar button{padding:10px 16px;border:0;border-radius:8px;background:#ff6a3d;color:#fff;font-weight:800;cursor:pointer}@media print{.bar{display:none}}${css}</style></head><body>
  <div class="bar"><button onclick="print()">Imprimir / Guardar PDF</button></div>${body}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
  w.document.close();
}
function printLabel(o) {
  const logo = Settings.logo ? `<img src="${Settings.logo}" style="height:14mm">` : '', link = brandLink();
  printDoc('Etiqueta de envío', '100mm 150mm', `.l{width:100mm;height:150mm;padding:6mm;display:flex;flex-direction:column;gap:3.5mm}.hd{display:flex;align-items:center;gap:3mm;border-bottom:1.2mm solid #1d1f2b;padding-bottom:3mm}.hd b{font-size:5mm}.k{font-size:2.6mm;font-weight:800;letter-spacing:.12em;color:#6b7080;text-transform:uppercase}.to{border:.5mm solid #1d1f2b;border-radius:3mm;padding:4mm;flex:1}.to .n{font-size:7mm;font-weight:800;line-height:1.1;margin:1mm 0 2mm}.to p{margin:.8mm 0;font-size:4mm}.ft{display:flex;gap:4mm;align-items:center;font-size:3.2mm}.ft img{width:24mm;height:24mm}`,
    `<div class="l"><div class="hd">${logo}<div><b>${esc(Settings.brand)}</b><br><span class="k">Envío</span></div><div style="margin-left:auto;text-align:right" class="k">Pedido<br><b style="font-size:4.5mm;color:#1d1f2b;letter-spacing:0">#${esc((o.id || '').slice(-5).toUpperCase())}</b></div></div>
    <div class="to"><div class="k">Destinatario</div><div class="n">${esc(o.cliente)}</div>${o.direccion ? `<p>${esc(o.direccion)}</p>` : ''}${o.localidad ? `<p><b>${esc(o.localidad)}</b></p>` : ''}${o.contacto ? `<p>Tel: ${esc(o.contacto)}</p>` : ''}</div>
    <div><div class="k">Contenido</div><div style="font-size:3.8mm">${esc(o.producto)} × ${o.cant || 1}</div></div>
    <div class="ft">${link ? `<img src="${qrData(link)}">` : ''}<div><div class="k">Remitente</div><b>${esc(Settings.brand)}</b><br>${Settings.wa ? 'WhatsApp +' + esc(Settings.wa) + '<br>' : ''}${esc(Settings.ig || '')}</div></div></div>`);
}
async function printThanks(o) {
  const r = await formDialog('Tarjeta de agradecimiento', [
    { k: 'titulo', label: 'Título', v: o && o.cliente ? `¡Gracias, ${o.cliente.split(' ')[0]}!` : '¡Gracias por tu compra!' },
    { k: 'msg', label: 'Mensaje', t: 'area', v: store.get('thanksMsg') || 'Cada pieza se imprime capa por capa especialmente para ti. Si te gustó, nos ayuda mucho que compartas una foto y nos etiquetes.' },
    { k: 'n', label: 'Cuántas por hoja', t: 'sel', opts: [['1', '1 tarjeta (A6)'], ['4', '4 tarjetas en hoja A4']], v: '1' },
  ]);
  if (!r) return; store.set('thanksMsg', r.msg);
  const link = brandLink(), card = `<div class="c"><div class="t">${esc(r.titulo)}</div><p>${esc(r.msg)}</p><div class="f">${Settings.logo ? `<img class="lg" src="${Settings.logo}">` : ''}<div><b>${esc(Settings.brand)}</b><br>${esc(Settings.ig || '')}${Settings.wa ? ' · WhatsApp +' + esc(Settings.wa) : ''}</div>${link ? `<img class="qr" src="${qrData(link)}">` : ''}</div></div>`;
  const css = `.c{width:148mm;height:105mm;padding:10mm 12mm;display:flex;flex-direction:column;background:linear-gradient(135deg,#fff 60%,#fff1ea);border:.3mm dashed #ddd;page-break-inside:avoid}.t{font-family:"Dancing Script",cursive;font-size:15mm;color:#ff6a3d;line-height:1}.c p{font-size:4.2mm;line-height:1.55;color:#444;flex:1;margin:5mm 0}.f{display:flex;align-items:center;gap:4mm;font-size:3.4mm}.lg{height:12mm}.qr{width:20mm;height:20mm;margin-left:auto}
  .grid{display:grid;grid-template-columns:105mm 105mm;grid-template-rows:148.5mm 148.5mm;width:210mm;height:297mm}.grid .c{width:105mm;height:148.5mm;padding:9mm}.grid .t{font-size:11mm}.grid p{font-size:3.7mm}`;
  if (r.n === '4') printDoc('Tarjetas de agradecimiento', 'A4', css, `<div class="grid">${card.repeat(4)}</div>`); else printDoc('Tarjeta de agradecimiento', 'A6 landscape', css, card);
}
