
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
  return { grams: g, purge, changes, hours, price };
}
function updateEstimate() {
  const e = estimate(), el = $('#estPill'); if (!e) return el.classList.add('hidden');
  const h = Math.floor(e.hours), m = Math.round((e.hours - h) * 60);
  el.innerHTML = `💲 <b>${money(e.price)}</b> · ≈ ${Math.round(e.grams)} g · ${h ? h + ' h ' : ''}${m} min${e.changes ? ` · ${e.changes} cambios (${e.purge.toFixed(1)} g purga)` : ''}`;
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
