
/* ============================== INTERFAZ ============================== */
const CATS = [['all', 'Todas'], ['fav', '★ Favoritas'], ['rec', '🕘 Recientes'], ['luz', 'Litofanías y luz'], ['texto', 'Nombres y texto'], ['imagen', 'De imagen a 3D'], ['org', 'Organización'], ['deco', 'Hogar y deco'], ['juegos', 'Juegos'], ['negocio', 'Negocio']];
tool({ id: 'cotizador', name: 'Cotizador de impresión', cat: 'negocio', emo: '💲', grad: ['#43e97b', '#1a8f5a'], desc: 'Calcula costo y precio de venta: filamento, luz, desgaste, mano de obra y margen.', link: 'quote' });

const S = { tool: null, state: {}, images: {}, parts: [], seq: 0, lastSize: 0, cat: 'all' };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('t3d.' + k)); } catch (e) { return null; } }, set: (k, v) => localStorage.setItem('t3d.' + k, JSON.stringify(v)) };

function renderHub() {
  $('#chips').innerHTML = CATS.map(([k, l]) => `<button class="chip${S.cat === k ? ' on' : ''}" data-c="${k}">${l}</button>`).join('');
  const q = $('#q').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const F = favs(), RC = recents();
  let list = (CUSTOMER ? customerTools() : TOOLS).filter(t => (S.cat === 'all' || t.cat === S.cat || (S.cat === 'fav' && F.includes(t.id)) || (S.cat === 'rec' && RC.includes(t.id))) && (!q || (t.name + ' ' + t.desc).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)));
  if (S.cat === 'rec') list.sort((a, b) => RC.indexOf(a.id) - RC.indexOf(b.id));
  $('#grid').innerHTML = list.map(t => `<div class="card" data-id="${t.id}">
    <div class="art" style="background:linear-gradient(135deg,${t.grad[0]},${t.grad[1]})"><div class="tag">${(t.tags || []).map(x => `<span class="${x === 'Multicolor' ? 'mc' : ''}">${x === 'Multicolor' ? '🎨 ' : ''}${x}</span>`).join('')}</div><div class="emo">${t.emo}</div>${CUSTOMER ? '' : `<button class="fav" data-fav="${t.id}" title="Favorita">${F.includes(t.id) ? '★' : '☆'}</button>`}${t.link ? '' : `<img class="thumb" src="thumbs/${t.id}.webp" alt="" loading="lazy" onerror="this.remove()">`}</div>
    <div class="body"><div><h3>${t.name}</h3><p>${t.desc}</p></div><div class="go">→</div></div></div>`).join('') || (S.cat === 'fav' ? '<p style="color:var(--muted)">Toca la ☆ de una herramienta para tenerla acá.</p>' : S.cat === 'rec' ? '<p style="color:var(--muted)">Todavía no abriste herramientas.</p>' : '<p style="color:var(--muted)">No hay herramientas con ese nombre.</p>');
}
$('#chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { S.cat = c.dataset.c; renderHub(); } });
$('#q').addEventListener('input', renderHub);
$('#grid').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) location.hash = '#/' + (TOOLS.find(t => t.id === c.dataset.id).link || 'tool/' + c.dataset.id); });

function show(view) {
  for (const v of ['hub', 'tool', 'quote', 'orders', 'catalog', 'spools', 'stats', 'plan', 'medir', 'stickers', 'caja', 'clientes', 'seguir', 'ficha', 'kit', 'resena', 'agenda', 'hoy', 'admin', 'tagsqr', 'colecciones', 'mixos', 'nuevas', 'hogar', 'celebraciones', 'regalos', 'personalizar', 'estudio3d', 'calculador', 'portada', 'buscar3d', 'inicio', 'vender', 'asistente']) { const el = $('#' + v); if (el) el.classList.toggle('hidden', v !== view); }
  document.querySelectorAll('.navbtn[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === view || (view === 'tool' && b.dataset.go === 'hub')));
  $('#ddBiz').classList.toggle('on', ['quote', 'orders', 'plan', 'stats', 'catalog', 'spools', 'caja', 'clientes', 'hoy', 'admin', 'tagsqr', 'colecciones', 'mixos', 'nuevas', 'hogar', 'celebraciones', 'regalos', 'personalizar', 'estudio3d', 'calculador', 'portada', 'buscar3d', 'vender', 'asistente'].includes(view)); $('#dd').classList.remove('open');
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => location.hash = '#/' + (b.dataset.go === 'hub' ? '' : b.dataset.go)));
$('#brand').addEventListener('click', () => location.hash = '#/');
$('#ddBiz').addEventListener('click', e => { e.stopPropagation(); $('#dd').classList.toggle('open'); });
document.addEventListener('click', e => { if (!e.target.closest('#dd')) $('#dd').classList.remove('open'); });
$('#back').addEventListener('click', () => location.hash = '#/');

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('d/') && openSharedDesign(h)) return;
  if (h.startsWith('tienda/')) { openTiendaPublic(h.slice(7)); return; }
  if (h === 'agenda' && !CUSTOMER) { show('agenda'); renderAgenda(); window.scrollTo(0, 0); return; }
  if (h.startsWith('resena/')) { show('resena'); renderResena(h.slice(7)); window.scrollTo(0, 0); return; }
  if (h.startsWith('id/')) { show('ficha'); renderFicha(h.slice(3)); window.scrollTo(0, 0); return; }
  if (h === 'kit' || h.startsWith('kit/')) { document.body.classList.remove('trkview'); show('kit'); renderKit(h.slice(4) || 'escolar'); window.scrollTo(0, 0); return; }
  if (h.startsWith('seguir/')) { show('seguir'); renderSeguir(h.slice(7)); window.scrollTo(0, 0); return; } document.body.classList.remove('trkview');
  if (CUSTOMER && !h.startsWith('tool/')) { show('hub'); renderHub(); return; }
  if (h.startsWith('tool/')) { const t = TOOLS.find(x => x.id === h.slice(5)); if (t && !t.link) return openTool(t); }
  if (h === 'quote') { show('quote'); renderQuote(); return; }
  if (h === 'inicio') { show('inicio'); renderInicio(); window.scrollTo(0, 0); return; }
  if (h === 'buscar3d' || h === 'biblioteca' || h.startsWith('biblioteca/')) { show('buscar3d'); renderBuscar3D(h === 'buscar3d' ? 'buscar' : h); window.scrollTo(0, 0); return; }
  if (h === 'asistente') { show('asistente'); renderAsistente(); window.scrollTo(0, 0); return; }
  if (h === 'vender') { show('vender'); renderVender(); window.scrollTo(0, 0); return; }
  if (h === 'portada') { show('portada'); renderPortada(); window.scrollTo(0, 0); return; }
  if (h === 'estudio3d') { show('estudio3d'); renderEstudio3D(); window.scrollTo(0, 0); return; }
  if (h === 'calculador') { show('calculador'); renderCalculador(); window.scrollTo(0, 0); return; }
  if (h === 'personalizar') { show('personalizar'); renderPersonalizar(); window.scrollTo(0, 0); return; }
  if (h === 'regalos') { show('regalos'); renderRegalos(); window.scrollTo(0, 0); return; }
  if (h === 'celebraciones') { show('celebraciones'); renderCelebraciones(); window.scrollTo(0, 0); return; }
  if (h === 'hogar') { show('hogar'); renderHogar(); window.scrollTo(0, 0); return; }
  if (h === 'nuevas' || h.startsWith('nuevas/')) { show('nuevas'); renderNuevas(h.slice(7)); window.scrollTo(0, 0); return; }
  if (h === 'mixos' || h.startsWith('mixos/')) { show('mixos'); renderMixos(h.slice(6)); window.scrollTo(0, 0); return; }
  if (h === 'colecciones' || h.startsWith('colecciones/')) { show('colecciones'); renderColecciones(h.slice(12)); window.scrollTo(0, 0); return; }
  if (h === 'editor3d') { location.replace('#/estudio3d'); return; }
  if (h === 'tagsqr') { show('tagsqr'); renderTagsQR(); window.scrollTo(0, 0); return; }
  if (h === 'hoy') { show('hoy'); renderHoy(); window.scrollTo(0, 0); return; }
  if (h === 'admin' || h.startsWith('admin/')) { show('admin'); renderAdmin(h.slice(6) || 'resumen'); window.scrollTo(0, 0); return; }
  if (['orders', 'catalog', 'spools', 'stats', 'plan', 'medir', 'stickers', 'caja', 'clientes'].includes(h)) { show(h); ({ orders: renderOrders, catalog: renderCatalog, spools: renderSpools, stats: renderStats, plan: renderPlan, medir: renderMedir, stickers: renderStickers, caja: renderCaja, clientes: renderClientes })[h](); window.scrollTo(0, 0); return; }
  show('hub'); renderHub(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- Panel de parámetros ---------- */
function defaults(t) { const o = {}; for (const f of t.params) if (f.k) o[f.k] = f.v; return o; }
function openTool(t) {
  show('tool'); if (!Viewer.renderer) { Viewer.init($('#viewer')); applyTheme(); }
  S.tool = t; S.lastSize = 0; pushRecent(t.id);
  const saved = store.get('tool.' + t.id) || {};
  S.state = Object.assign(defaults(t), saved);
  for (const f of t.params) { if (f.t === 'img') S.state[f.k] = S.images[t.id + '.' + f.k] || (f.sample ? SAMPLES[f.sample]() : null); if (f.t === 'file') S.state[f.k] = S.images[t.id + '.' + f.k] || null; }
  $('#toolTitle').textContent = t.name; $('#toolDesc').textContent = t.desc;
  const ref = $('#toolRef'); ref.classList.remove('hidden'); ref.onerror = () => ref.classList.add('hidden'); ref.src = 'thumbs/' + t.id + '.webp';
  renderParams(); updateBatchBtn(); histReset(); updateDesignCount(); $('#realCol').checked = S.realColors = !!store.get('realColors'); rebuild(true);
}
function fontOptions(v) { return [...FONTS, ...customFonts].map(([f]) => `<option value="${f}" style="font-family:'${f}'"${f === v ? ' selected' : ''}>${f}</option>`).join('') + '<option value="__upload">＋ Subir mi fuente (.ttf/.otf)…</option>'; }
function renderParams() {
  const ae = document.activeElement, afld = ae && ae.closest ? ae.closest('#params .fld') : null, keep = afld ? { i: afld.dataset.i, tag: ae.tagName, type: ae.type, a: ae.selectionStart, b: ae.selectionEnd } : null;
  const t = S.tool, st = S.state, box = $('#params'); let html = t.presets ? `<div class="hdr" style="margin-top:10px">Diseños listos</div><div class="chips" style="margin:0 0 6px">${t.presets.map((pr, i) => `<button class="chip" data-preset="${i}">${pr[0]}</button>`).join('')}</div>` : '', sec = null; const shown = new Set();
  t.params.forEach((f, i) => {
    if (f.if && !f.if(st)) return;
    if (f.t === 'hdr') { sec = f.label; const c = isColl(t.id, f.label); html += `<div class="hdr sec" data-sec="${f.label}" style="cursor:pointer;user-select:none"><span>${c ? '▸' : '▾'}</span> <span>${f.label}</span></div>`; return; }
    if (sec && isColl(t.id, sec)) return; shown.add(i);
    const id = 'f' + i;
    if (f.t === 'hdr') { html += `<div class="hdr">${f.label}</div>`; return; }
    if (f.t === 'note') { html += `<p class="note">${f.label}</p>`; return; }
    html += `<div class="fld" data-i="${i}">`;
    if (f.t === 'chk') html += `<label class="chk"><input type="checkbox" id="${id}"${st[f.k] ? ' checked' : ''}> ${f.label}</label>`;
    else {
      html += `<label class="l" for="${id}">${f.label}</label>`;
      if (f.t === 'num') html += `<div class="rng"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${st[f.k]}"><input type="number" data-n="${i}" min="${f.min}" max="${f.max}" step="${f.step}" value="${st[f.k]}"></div>`;
      else if (f.t === 'sel') html += `<select id="${id}">${f.opts.map(([v, l]) => `<option value="${v}"${String(st[f.k]) === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
      else if (f.t === 'seg') html += `<div class="seg" id="${id}">${f.opts.map(([v, l]) => `<button data-v="${v}" class="${st[f.k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      else if (f.t === 'text') html += `<input type="text" id="${id}" value="${String(st[f.k]).replace(/"/g, '&quot;')}">`;
      else if (f.t === 'area') html += `<textarea id="${id}" rows="2">${String(st[f.k]).replace(/</g, '&lt;')}</textarea>`;
      else if (f.t === 'color') html += `<div class="colr"><input type="color" id="${id}" value="${st[f.k]}"><span class="note">${st[f.k]}</span></div>`;
      else if (f.t === 'font') html += `<select id="${id}" style="font-family:'${st[f.k]}';font-size:16px">${fontOptions(st[f.k])}</select>`;
      else if (f.t === 'file') html += `<label class="drop" id="${id}"><span style="font-size:28px">📄</span><div><b>${st[f.k] ? esc(st[f.k].name) : 'Elegir archivo'}</b>${st[f.k] ? 'Clic para cambiarlo' : 'Si no subes uno se usa un ejemplo'}</div><input type="file" accept="${f.accept || ''}" hidden></label>`;
      else if (f.t === 'img') html += `<label class="drop" id="${id}"><span class="thumb"></span><div><b>Arrastra o elige una imagen</b>JPG, PNG o WebP. ${f.sample ? 'Mostrando ejemplo.' : ''}</div><input type="file" accept="image/*" hidden></label>${st[f.k] ? `<button class="btn ghost sm" data-edimg="${i}" style="margin-top:6px">✏️ Editar imagen · recortar, rotar, texto</button>` : ''}`;
    }
    html += '</div>';
  });
  box.innerHTML = html;
  S._vis = t.params.map(g => !g.if || g.if(st)).join();
  if (keep) { const el = box.querySelector(`.fld[data-i="${keep.i}"] ${keep.tag === 'TEXTAREA' ? 'textarea' : keep.type === 'number' ? 'input[type=number]' : keep.type === 'range' ? 'input[type=range]' : keep.tag === 'SELECT' ? 'select' : 'input[type=text]'}`); if (el) { el.focus({ preventScroll: true }); try { if (keep.a != null) el.setSelectionRange(keep.a, keep.b); } catch (e) { } } }
  t.params.forEach((f, i) => {
    if (!shown.has(i)) return;
    if (f.t === 'file' && (!f.if || f.if(st))) { const el = $('#f' + i), inp = el.querySelector('input'); inp.addEventListener('change', async () => { const fl = inp.files[0]; if (!fl) return; const v = f.bin ? { name: fl.name, buf: await fl.arrayBuffer() } : { name: fl.name, text: await fl.text() }; S.images[t.id + '.' + f.k] = v; st[f.k] = v; renderParams(); rebuild(true); }); return; }
    if (f.t !== 'img' || (f.if && !f.if(st))) return;
    const el = $('#f' + i), im = st[f.k], th = el.querySelector('.thumb');
    if (im) { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); const s = Math.max(64 / im.width, 64 / im.height); x.drawImage(im, (64 - im.width * s) / 2, (64 - im.height * s) / 2, im.width * s, im.height * s); th.replaceWith(c); }
    const inp = el.querySelector('input');
    const take = async file => { if (!file) return; try { const img = await loadImageFile(file); delete origImages[t.id + '.' + f.k]; delete ieSaved[t.id + '.' + f.k]; S.images[t.id + '.' + f.k] = img; st[f.k] = img; renderParams(); rebuild(true); } catch (e) { toast(e.message, true); } };
    inp.addEventListener('change', () => take(inp.files[0]));
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); take(e.dataTransfer.files[0]); });
  });
}
function setParam(i, v, rerender) {
  const f = S.tool.params[i]; S.state[f.k] = v;
  const save = {}; for (const g of S.tool.params) if (g.k && g.t !== 'img') save[g.k] = S.state[g.k]; store.set('tool.' + S.tool.id, save);
  const vis = S.tool.params.map(g => !g.if || g.if(S.state)).join();
  if (rerender || vis !== S._vis) renderParams(); S._vis = vis;
  histPush(); rebuild();
}
$('#params').addEventListener('input', e => {
  const fld = e.target.closest('.fld'); if (!fld) return; const i = +fld.dataset.i, f = S.tool.params[i];
  if (f.t === 'num') { const v = clamp(+e.target.value, f.min, f.max); if (isNaN(v)) return; fld.querySelectorAll('input').forEach(x => { if (x !== e.target) x.value = v; }); setParam(i, v); }
  else if (f.t === 'text' || f.t === 'area') setParam(i, e.target.value);
  else if (f.t === 'color') { fld.querySelector('.note').textContent = e.target.value; setParam(i, e.target.value); }
});
$('#params').addEventListener('change', async e => {
  const fld = e.target.closest('.fld'); if (!fld) return; const i = +fld.dataset.i, f = S.tool.params[i];
  if (f.t === 'num') { fld.querySelectorAll('input').forEach(x => { x.value = S.state[f.k]; }); return; }
  if (f.t === 'chk') setParam(i, e.target.checked);
  else if (f.t === 'sel') setParam(i, e.target.value);
  else if (f.t === 'font') {
    if (e.target.value === '__upload') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ttf,.otf,.woff,.woff2';
      inp.onchange = async () => { const file = inp.files[0]; if (!file) return renderParams(); try { const name = file.name.replace(/\.[^.]+$/, ''); const ff = new FontFace(name, await file.arrayBuffer()); await ff.load(); document.fonts.add(ff); customFonts.push([name, 400]); setParam(i, name, true); toast('Fuente añadida: ' + name); } catch (er) { toast('No se pudo cargar la fuente', true); renderParams(); } };
      inp.click(); return;
    }
    e.target.style.fontFamily = `'${e.target.value}'`; setParam(i, e.target.value);
  }
});
$('#params').addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; const i = +b.closest('.fld').dataset.i; setParam(i, b.dataset.v, true); });

/* ---------- Generación ---------- */
let rbTimer = 0;
function rebuild(now = false) { clearTimeout(rbTimer); rbTimer = setTimeout(doBuild, now ? 10 : 380); }
async function doBuild() {
  const t = S.tool, seq = ++S.seq; const busyT = setTimeout(() => $('#busy').classList.remove('hidden'), 120);
  await nextFrame();
  try {
    setTextStyle(S.state); TS.adImg = S.state.adImg ? silCanvas(S.state.adImg) : null; R._bevel = +S.state.bisel || 0; R._rec = [];
    R._chk = []; let out, recs; try { out = await t.build({ ...S.state }); } finally { S.thinChk = R._chk; R._chk = null; recs = R._rec; R._rec = null; R._bevel = 0; setTextStyle({}); }
    out.parts = [...out.parts.filter(Boolean), ...enhance(S.state, recs)]; applyFinish(out.parts, S.state);
    if (seq !== S.seq) return;
    const parts = out.parts.filter(Boolean).filter(p => p.geo && p.geo.attributes.position.count);
    const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
    if (!box.isEmpty()) { const c = box.getCenter(new THREE.Vector3()); for (const p of parts) { p.geo.translate(-c.x, -c.y, -box.min.z); p.geo.computeBoundingBox(); } box.translate(new THREE.Vector3(-c.x, -c.y, -box.min.z)); }
    for (const old of S.parts) if (!parts.includes(old)) old.geo.dispose?.();
    S.parts = parts; S.out = out; Viewer.setParts(parts);
    const sz = box.getSize(new THREE.Vector3()); const mag = sz.length();
    if (!S.lastSize || Math.abs(mag - S.lastSize) / S.lastSize > 0.35) Viewer.fit(); S.lastSize = mag;
    updateHud(sz); $('#empty').classList.add('hidden');
  } catch (e) {
    if (seq !== S.seq) return; console.error(e);
    Viewer.setParts([]); S.parts = []; updateHud(null);
    $('#empty').textContent = e.message || 'Error'; $('#empty').classList.remove('hidden');
  } finally { clearTimeout(busyT); if (seq === S.seq) $('#busy').classList.add('hidden'); }
}
function partVolume(g) { return Math.abs(signedVolume(g)) / 1000; }
function updateHud(sz) {
  const parts = S.parts;
  if (!sz || !parts.length) { $('#dims').innerHTML = '—'; $('#parts').innerHTML = ''; $('#warn').classList.add('hidden'); $('#extra').classList.add('hidden'); $('#btnZip').classList.add('hidden'); return; }
  let vol = 0, tris = 0; for (const p of parts) { vol += partVolume(p.geo); tris += triCount(p.geo); }
  S.vol = vol;
  $('#dims').innerHTML = `<b>${sz.x.toFixed(1)} × ${sz.y.toFixed(1)} × ${sz.z.toFixed(1)} mm</b> &nbsp;·&nbsp; ${vol.toFixed(1)} cm³ &nbsp;·&nbsp; ≈ ${Math.round(vol * Settings.density)} g sólido &nbsp;·&nbsp; ${(tris / 1000).toFixed(0)}k triángulos`;
  const PR = printer(), [BX, BY, BZ] = PR.bed, over = !((sz.x <= BX && sz.y <= BY) || (sz.x <= BY && sz.y <= BX)) || sz.z > BZ;
  $('#warn').classList.toggle('hidden', !over && !S.out.note);
  $('#warn').classList.toggle('over-bed', !!over);
  $('#warn').innerHTML = over ? `⚠️ No cabe en la ${PR.name} (${BX} × ${BY} × ${BZ} mm). Reduce el tamaño o gíralo.` : (S.out.note ? 'ℹ️ ' + S.out.note : '');
  $('#warn').style.cssText = over ? '' : 'border-color:var(--line);background:rgba(255,255,255,.94);color:var(--ink);max-width:520px';
  assignSlots();
  const multi = PR.colors > 1, many = parts.length > 1;
  $('#parts').innerHTML = `<div class="hdr" style="margin:0 0 4px">Piezas${multi && many ? ' · ' + PR.slot : ''}</div>` + parts.map((p, i) => `<div class="pt"><span class="sw" style="background:${p.geo.attributes.color ? 'linear-gradient(135deg,#222,#fff)' : p.color}"></span>${p.name}${multi && many ? `<select data-slot="${i}">${Array.from({ length: Math.max(slotCount(), ...S.slots) }, (_, k) => `<option value="${k + 1}"${S.slots[i] === k + 1 ? ' selected' : ''}>${PR.short}${k + 1}${loadedInfo() && loadedInfo().names[k] ? ' · ' + loadedInfo().names[k] : ''}</option>`).join('')}</select>` : ''}<a data-dl="${i}" title="Descargar esta pieza">STL</a></div>`).join('');
  const usados = new Set(S.slots).size, b3 = $('#btn3mf'), bs = $('#btnStl'), m3 = many && multi;
  b3.textContent = m3 ? '⬇ 3MF multicolor' : '⬇ 3MF'; b3.classList.toggle('acc', m3); b3.classList.toggle('ghost', !m3); bs.classList.toggle('acc', !m3); bs.classList.toggle('ghost', m3);
  let extra = S.out.html || '';
  if (m3 && usados > slotCount()) extra = `<b style="color:#c2341a">Este diseño usa ${usados} colores y la ${PR.name} carga ${slotCount()} a la vez.</b> Repite números (${PR.short}1–${PR.short}${PR.colors}) para que varias piezas compartan filamento.<br>` + extra;
  if (many && !multi) extra = pauseGuide(parts) + extra;
  $('#btnZip').classList.toggle('hidden', parts.length < 2 && !S.out.zip);
  $('#extra').classList.toggle('hidden', !extra); $('#extra').innerHTML = extra; $('#btnSvg').classList.toggle('hidden', !S.out.svg);
  applyRealColors(); updateEstimate(); renderLoadedSwatches(); renderChecks(sz); applyClip(); renderCfgPill();
}
const fname = (extra = '') => `${slug(Settings.brand)}_${S.tool.id}${extra ? '_' + slug(extra) : ''}_${ymdLocal()}`;
$('#parts').addEventListener('click', e => { const a = e.target.closest('[data-dl]'); if (!a) return; const p = S.parts[+a.dataset.dl]; download(new Blob([stlBuffer([p.geo])], { type: 'model/stl' }), fname(p.name) + '.stl'); });
/* Asigna a cada pieza un cabezal/ranura: mismo color → mismo filamento. El usuario puede cambiarlo. */
function slotKey() { return S.tool.id + ':' + S.parts.map(p => p.name).join('|'); }
function assignSlots() {
  const saved = (store.get('slots') || {})[slotKey()];
  if (saved && saved.length === S.parts.length) { S.slots = saved; return; }
  const L = loadedInfo(); if (L) { S.slots = S.parts.map(p => p.geo.attributes.color ? 1 : nearestSlot(String(p.color), L.cols)); return; }
  const cols = []; S.slots = S.parts.map(p => { const c = (p.geo.attributes.color ? '#vc' : String(p.color)).toLowerCase(); let k = cols.indexOf(c); if (k < 0) { cols.push(c); k = cols.length - 1; } return k + 1; });
}
const hudSize = () => new THREE.Box3().setFromObject(Viewer.group).getSize(new THREE.Vector3());
$('#parts').addEventListener('change', e => { const s = e.target.closest('[data-slot]'); if (!s) return; S.slots[+s.dataset.slot] = +s.value; const all = store.get('slots') || {}; all[slotKey()] = S.slots; store.set('slots', all); updateHud(hudSize()); });
/* Guía de pausas para impresoras de un color: cambia el filamento cuando empieza cada pieza superior */
function pauseGuide(parts) {
  const lay = 0.2, C = p => String(p.color).toLowerCase();
  const rows = parts.map(p => { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; return { p, z0: b.min.z, z1: b.max.z }; });
  const groups = {}; for (const r of rows) (groups[Math.round(r.z0 * 20)] ||= []).push(r);
  const ev = []; let conflict = false;
  for (const g of Object.values(groups)) {
    g.sort((a, b) => a.z1 - b.z1); ev.push({ z: g[0].z0, p: g[0].p });
    for (let k = 1; k < g.length; k++) { if (C(g[k].p) === C(g[k - 1].p)) continue; if (g[k].z1 - g[k - 1].z1 < 0.15) conflict = true; ev.push({ z: g[k - 1].z1, p: g[k].p }); }
  }
  if (conflict) return '<b>Impresora de un color:</b> algunas piezas de distinto color ocupan la misma altura, así que una pausa no alcanza. Imprime cada pieza por separado (enlace STL de cada una) o hazlo de un solo color.<br>';
  ev.sort((a, b) => a.z - b.z);
  let h = `<b>Cómo imprimirlo en un color con pausas</b> (${printer().slicer}: clic derecho en la barra de capas → “Añadir pausa”)<table><tr><td>Inicio</td><td><span class="dot" style="background:${ev[0].p.color}"></span> ${ev[0].p.name}</td></tr>`;
  let last = C(ev[0].p), n = 0;
  for (const e of ev.slice(1)) { if (C(e.p) === last) continue; h += `<tr><td>Pausa a ${e.z.toFixed(2)} mm · capa ${Math.round(e.z / lay) + 1} (con capa de 0.2 mm)</td><td><span class="dot" style="background:${e.p.color}"></span> ${e.p.name}</td></tr>`; last = C(e.p); n++; }
  return n ? h + '</table>Descarga el STL completo (todas las piezas juntas).<br>' : '';
}
function fillPrinterSelects() { const o = Object.entries(PRINTERS).map(([k, p]) => `<option value="${k}"${k === Settings.printer ? ' selected' : ''}>${p.name}</option>`).join(''); $('#hudPrinter').innerHTML = o; $('#setPrinter').innerHTML = o; }
$('#hudPrinter').addEventListener('change', e => { Settings.printer = e.target.value; saveSettings(); fillPrinterSelects(); Viewer.buildPlate(); if (S.parts.length) updateHud(hudSize()); renderLoadedSwatches(); toast(printer().name + ' · ' + printer().note); });
$('#btn3mf').addEventListener('click', () => {
  if (!S.parts.length) return toast('No hay modelo para descargar', true);
  download(new Blob([threeMF(S.parts, S.slots, S.tool.name, printCfg())], { type: 'model/3mf' }), fname() + '.3mf');
  toast(`3MF descargado ✔ Ábrelo en ${printer().slicer}`);
});
$('#btnStl').addEventListener('click', () => { if (!S.parts.length) return toast('No hay modelo para descargar', true); download(new Blob([stlBuffer(S.parts.map(p => p.geo))], { type: 'model/stl' }), fname() + '.stl'); toast('STL descargado ✔'); });
$('#btnZip').addEventListener('click', () => { const files = {}; if (S.out.zip) for (const [k, g] of Object.entries(S.out.zip)) files[k] = new Uint8Array(stlBuffer([g])); else S.parts.forEach((p, i) => files[`${String(i + 1).padStart(2, '0')}_${slug(p.name)}.stl`] = new Uint8Array(stlBuffer([p.geo]))); files['configuracion_recomendada.txt'] = strToU8(cfgText(printCfg())); download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), fname() + '_piezas.zip'); toast('ZIP con piezas descargado ✔'); });
$('#btnFit').addEventListener('click', () => Viewer.fit());
$('#btnShot').addEventListener('click', () => openPhoto());
$('#btnQuote').addEventListener('click', () => { const e = estimate(); if (e) { const q = Object.assign(quoteDefaults(), store.get('quote') || {}), pp = printProfile(); q.grams = Math.max(1, Math.round(e.grams)); q.hours = Math.floor(e.hours); q.mins = Math.round((e.hours % 1) * 60); q.watts = pp.watts; q.name = S.tool.name; store.set('quote', q); } location.hash = '#/quote'; });

/* ---------- Ajustes ---------- */
function applyBrand() { $('#brandName').textContent = Settings.brand; document.title = Settings.brand + ' · Estudio de modelos'; }
$('#btnSettings').addEventListener('click', () => { $('#setWa').value = Settings.wa || ''; $('#setIg').value = Settings.ig || ''; $('#setLogoImg').src = Settings.logo || ''; $('#setBrand').value = Settings.brand; fillPrinterSelects(); $('#setDensity').value = Settings.density; $('#setCur').value = Settings.currency; $('#settingsDlg').showModal(); });
$('#setCancel').addEventListener('click', () => $('#settingsDlg').close());
$('#setSave').addEventListener('click', () => {
  Settings.brand = $('#setBrand').value.trim() || 'El taller de Almix'; Settings.printer = $('#setPrinter').value; fillPrinterSelects(); Settings.density = +$('#setDensity').value; Settings.currency = $('#setCur').value || '$'; Settings.wa = $('#setWa').value.replace(/\D/g, ''); Settings.ig = $('#setIg').value.trim(); if ($('#setLogoImg').dataset.new) { Settings.logo = $('#setLogoImg').src; delete $('#setLogoImg').dataset.new; }
  saveSettings(); applyBrand(); if (Viewer.renderer) Viewer.buildPlate(); $('#settingsDlg').close(); toast('Ajustes guardados');
  if (!$('#tool').classList.contains('hidden') && S.parts.length) updateHud(new THREE.Box3().setFromObject(Viewer.group).getSize(new THREE.Vector3()));
  if (!$('#quote').classList.contains('hidden')) renderQuote();
});

/* ============================== COTIZADOR ============================== */
// Promedios de referencia en pesos argentinos (diciembre 2026). Se usan si no cargaste los tuyos en «Mis costos».
//  kgPrice: PLA Grilon3 1 kg en tiendas (Joled, Austral 3D: $22.000–25.000) · kwh: Edesur residencial sin subsidio $185,64/kWh + impuestos (~27%)
//  printer: Snapmaker U1 en 7 tiendas ($2.190.000–2.698.000) · rate: empleado de comercio cat. A ($1.396.165 / 240 h)
//  designRate: diseño local junior/semi ($10.000–15.000/h) · pack: caja kraft con visor en packs de 50 ($206–338 c/u)
const PESOS_REF = { kgPrice: 23000, kwh: 235, printer: 2400000, rate: 6000, designRate: 12000, pack: 300, post: 0, roundTo: 100 };
const PESOS_REF_INFO = [
  ['kgPrice', 'Filamento PLA Grilon3', '/kg', 'promedio en tiendas: $ 22.000 a $ 25.000 el kilo'],
  ['kwh', 'Electricidad (Edesur, Guernica)', '/kWh', 'tarifa residencial sin subsidio $ 185,64 + impuestos'],
  ['printer', 'Snapmaker U1', '', 'promedio de 7 tiendas: $ 2.190.000 a $ 2.698.000'],
  ['rate', 'Tu tarifa', '/hora', 'hora de empleado de comercio (cat. A, dic. 2026)'],
  ['designRate', 'Diseño a medida', '/hora', 'diseño independiente junior a semi senior'],
  ['pack', 'Empaque', ' por pieza', 'caja kraft con visor comprada por 50'],
];
function quoteDefaults() { return { name: 'Pedido', grams: 50, hours: 3, mins: 0, qty: 1, kgPrice: PESOS_REF.kgPrice, watts: 150, kwh: PESOS_REF.kwh, printer: PESOS_REF.printer, life: 5000, maint: 5, fail: 10, labor: 15, rate: PESOS_REF.rate, post: 0, pack: PESOS_REF.pack, margin: 60, tax: 0, fill: 45, gph: 18 }; }
function renderQuote() {
  const q = Object.assign(quoteDefaults(), store.get('quote') || {}), cur = Settings.currency;
  const pp = printProfile(), PF = (k, label, step, suf) => `<div class="fld"><label class="l">${label} <em>${suf}</em></label><input type="number" data-pp="${k}" step="${step}" value="${pp[k]}"></div>`;
  const F = (k, label, step = 1, suf = '') => `<div class="fld"><label class="l">${label}${suf ? ` <em>${suf}</em>` : ''}</label><input type="number" data-q="${k}" step="${step}" value="${q[k]}"></div>`;
  $('#quote').innerHTML = `
  <div class="hero"><div><h1>Cotizador de impresión</h1><p>Calcula el costo real de cada pieza y un precio de venta sugerido. Tus valores se guardan en este navegador.</p></div></div>
  <div class="qgrid">
    <div>
      <div class="box"><h3>Pedido</h3><p class="sub">Copia gramos y tiempo de tu laminador para mayor precisión.</p>
        <div class="fld"><label class="l">Nombre del pedido / cliente</label><input type="text" data-q="name" value="${String(q.name).replace(/"/g, '&quot;')}"></div>
        <div class="three">${F('grams', 'Filamento', 1, 'g')}${F('hours', 'Tiempo', 1, 'horas')}${F('mins', '&nbsp;', 1, 'minutos')}</div>
        <div class="two">${F('qty', 'Cantidad de unidades', 1)}${F('post', 'Postprocesado / insumos extra', 0.1, cur + ' por unidad')}</div>
        <details style="margin-top:6px"><summary class="note" style="cursor:pointer;font-weight:700">Estimar desde un archivo STL</summary>
          <div class="two" style="margin-top:8px">${F('fill', 'Material efectivo', 1, '% del volumen')}${F('gph', 'Velocidad de tu impresora', 1, 'g/hora')}</div>
          <label class="drop" id="qstl"><span>📐</span><div><b>Elegir STL</b>Calcula volumen, gramos y tiempo aproximados</div><input type="file" accept=".stl" hidden></label>
          <p class="note" id="qstlInfo"></p>
        </details>
      </div>
      <div class="box" style="margin-top:18px"><h3>Perfil de tu impresora · ${esc(printer().name)}</h3><p class="sub">Se usa para estimar tiempo, purga y precio en cada herramienta. Valores aproximados: ajústalos con lo que ves en tu laminador.</p>
        <div class="two">${PF('gph', 'Velocidad media', 1, 'g/hora')}${PF('watts', 'Consumo medio', 5, 'W')}</div>
        ${printer().colors > 1 ? `<div class="two">${PF('swap', 'Tiempo por cambio de color', 1, 'segundos')}${PF('purge', 'Purga por cambio', 0.05, 'g')}</div>` : ''}
      </div>
      <div class="box" style="margin-top:18px"><h3>Costos de tu taller</h3><p class="sub">Configúralos una vez.</p>
        <div class="three">${F('kgPrice', 'Filamento', 0.5, cur + '/kg')}${F('watts', 'Consumo impresora', 5, 'W')}${F('kwh', 'Electricidad', 0.01, cur + '/kWh')}</div>
        <div class="three">${F('printer', 'Precio impresora', 10, cur)}${F('life', 'Vida útil', 100, 'horas')}${F('maint', 'Mantenimiento', 1, '% extra')}</div>
        <div class="three">${F('fail', 'Tasa de fallos', 1, '%')}${F('labor', 'Mano de obra', 1, 'min/unidad')}${F('rate', 'Tu tarifa', 0.5, cur + '/hora')}</div>
        <div class="three">${F('pack', 'Empaque', 0.1, cur + '/unidad')}${F('margin', 'Margen de ganancia', 1, '%')}${F('tax', 'Impuestos', 1, '%')}</div>
      </div>
    </div>
    <div class="box" id="qres" style="position:sticky;top:76px"></div>
  </div>`;
  const calc = () => {
    const v = k => +q[k] || 0, h = v('hours') + v('mins') / 60, n = Math.max(1, v('qty'));
    const mat = v('grams') / 1000 * v('kgPrice'), elec = v('watts') / 1000 * h * v('kwh'), dep = (v('printer') / Math.max(1, v('life'))) * h * (1 + v('maint') / 100);
    const machine = (mat + elec + dep) * (1 + v('fail') / 100), labor = v('labor') / 60 * v('rate'), extra = v('post') + v('pack');
    const cost = machine + labor + extra, price = cost * (1 + v('margin') / 100), final = price * (1 + v('tax') / 100);
    const m = x => cur + ' ' + fmtPesos(x);
    $('#qres').innerHTML = `<h3>${String(q.name).replace(/</g, '&lt;') || 'Pedido'}</h3><p class="sub">Precio sugerido por unidad</p>
      <div class="price-big">${m(final)}</div><p class="note">${n > 1 ? `Total ${n} unidades: <b>${m(final * n)}</b>` : '&nbsp;'}</p>
      <div class="res-row"><span>Filamento (${v('grams')} g)</span><span>${m(mat)}</span></div>
      <div class="res-row"><span>Electricidad (${h.toFixed(1)} h)</span><span>${m(elec)}</span></div>
      <div class="res-row"><span>Desgaste y mantenimiento</span><span>${m(dep)}</span></div>
      <div class="res-row"><span>Margen por fallos (${v('fail')}%)</span><span>${m((mat + elec + dep) * v('fail') / 100)}</span></div>
      <div class="res-row"><span>Mano de obra</span><span>${m(labor)}</span></div>
      <div class="res-row"><span>Insumos y empaque</span><span>${m(extra)}</span></div>
      <div class="res-row"><b>Costo total</b><b>${m(cost)}</b></div>
      <div class="res-row"><span>Ganancia (${v('margin')}%)</span><span>${m(price - cost)}</span></div>
      ${v('tax') ? `<div class="res-row"><span>Impuestos (${v('tax')}%)</span><span>${m(final - price)}</span></div>` : ''}
      <div class="res-row tot"><span>Precio</span><span>${m(final)}</span></div>
      <button class="btn acc" id="qpdf" style="width:100%;justify-content:center;margin-top:10px">📄 Presupuesto en PDF</button>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn ghost" id="qorder" style="flex:1;justify-content:center">📋 Guardar como pedido</button><button class="btn ghost" id="qcopy" style="flex:1;justify-content:center">Copiar texto</button></div>`;
    $('#qpdf').onclick = () => quotePDF(q, n, final);
    $('#qorder').onclick = () => { addOrderFromQuote(q, n, final, cost, h); };
    $('#qcopy').onclick = () => { navigator.clipboard.writeText(`${Settings.brand} — Presupuesto\n${q.name}\nCantidad: ${n}\nPrecio por unidad: ${m(final)}\nTotal: ${m(final * n)}`).then(() => toast('Presupuesto copiado')); };
  };
  $('#quote').oninput = (e => { const kp = e.target.dataset.pp; if (kp) { const all = store.get('printProf') || {}; all[Settings.printer] = { ...(all[Settings.printer] || {}), [kp]: +e.target.value }; store.set('printProf', all); return; } const k = e.target.dataset.q; if (!k) return; q[k] = e.target.type === 'number' ? +e.target.value : e.target.value; store.set('quote', q); calc(); });
  const qs = $('#qstl'), qi = qs.querySelector('input');
  qi.addEventListener('change', async () => {
    const f = qi.files[0]; if (!f) return; const g = parseSTL(await f.arrayBuffer()); const vol = Math.abs(signedVolume(g)) / 1000;
    q.grams = Math.max(1, Math.round(vol * Settings.density * q.fill / 100)); const hh = q.grams / Math.max(1, q.gph); q.hours = Math.floor(hh); q.mins = Math.round((hh % 1) * 60); q.name = f.name.replace(/\.stl$/i, '');
    store.set('quote', q); renderQuote(); $('#qstlInfo').textContent = `Volumen sólido: ${vol.toFixed(1)} cm³. Estimación aproximada; tu laminador da el dato exacto.`;
  });
  calc();
}

