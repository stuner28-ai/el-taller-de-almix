
/* ============================== EDITOR DE IMÁGENES ============================== */
/* Recortar, rotar, espejar, ajustar color y agregar texto a cualquier imagen de una herramienta */
document.body.insertAdjacentHTML('beforeend', `<dialog id="imgEd" style="width:min(980px,96vw)"><div class="dh">Editar imagen</div>
  <div class="db" style="display:grid;grid-template-columns:1fr 260px;gap:14px;max-height:78vh;overflow:auto">
    <div><canvas id="ieCv" style="width:100%;border-radius:10px;background:#20222c;touch-action:none;cursor:crosshair"></canvas><p class="note">Arrastra sobre la imagen para recortar. Toca fuera del recuadro y arrastra de nuevo para cambiarlo.</p></div>
    <div>
      <div class="hdr" style="margin-top:0">Recorte</div>
      <div class="seg" id="ieAsp">${[['0', 'Libre'], ['1', '1:1'], ['1.333', '4:3'], ['0.75', '3:4'], ['1.778', '16:9']].map(([v, l]) => `<button data-a="${v}">${l}</button>`).join('')}</div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn ghost sm" id="ieRl">⟲ Rotar</button><button class="btn ghost sm" id="ieRr">⟳ Rotar</button><button class="btn ghost sm" id="ieFh">⇋ Espejo</button><button class="btn ghost sm" id="ieFv">⇵ Voltear</button><button class="btn ghost sm" id="ieNoCrop">Sin recorte</button></div>
      <div class="hdr">Color</div>
      <div class="fld"><label class="l">Brillo <em id="ieBv">0</em></label><input type="range" id="ieB" min="-60" max="60" value="0" style="width:100%"></div>
      <div class="fld"><label class="l">Contraste <em id="ieCv2">0</em></label><input type="range" id="ieC" min="-60" max="80" value="0" style="width:100%"></div>
      <div class="fld"><label class="l">Saturación <em id="ieSv">0</em></label><input type="range" id="ieS" min="-100" max="100" value="0" style="width:100%"></div>
      <label class="chk"><input type="checkbox" id="ieBw"> Blanco y negro</label>
      <div class="hdr">Texto sobre la imagen</div>
      <div class="fld"><input type="text" id="ieT" placeholder="Ej: Siempre juntos" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:8px"></div>
      <div class="fld"><select id="ieF" style="width:100%"></select></div>
      <div class="two"><div class="fld"><label class="l">Tamaño</label><input type="range" id="ieTs" min="3" max="30" value="10" style="width:100%"></div><div class="fld"><label class="l">Color</label><input type="color" id="ieTc" value="#ffffff"></div></div>
      <div class="seg" id="iePos">${[['arriba', 'Arriba'], ['centro', 'Centro'], ['abajo', 'Abajo']].map(([v, l]) => `<button data-p="${v}">${l}</button>`).join('')}</div>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="ieTo" checked> Contorno para que se lea</label>
    </div>
  </div>
  <div class="df"><button class="btn ghost" id="ieReset">Restaurar original</button><span style="flex:1"></span><button class="btn ghost" id="ieCancel">Cancelar</button><button class="btn acc" id="ieOk">Aplicar</button></div></dialog>`);
const IE = { key: null, idx: null, src: null, rot: 0, fh: false, fv: false, crop: null, asp: 0, b: 0, c: 0, s: 0, bw: false, t: '', font: 'Poppins', ts: 10, tc: '#ffffff', pos: 'abajo', to: true, base: null, drag: null };
const origImages = {}, ieSaved = {};
const IE_KEYS = ['rot', 'fh', 'fv', 'crop', 'asp', 'b', 'c', 's', 'bw', 't', 'font', 'ts', 'tc', 'pos', 'to'];
function ieBase() {
  const im = IE.src, s = Math.min(1, 1600 / Math.max(im.width, im.height)), w = Math.round(im.width * s), h = Math.round(im.height * s), r = IE.rot % 2, c = document.createElement('canvas');
  c.width = r ? h : w; c.height = r ? w : h; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(IE.rot * Math.PI / 2); x.scale(IE.fh ? -1 : 1, IE.fv ? -1 : 1); x.drawImage(im, -w / 2, -h / 2, w, h); return c;
}
function ieOutput() {
  const b = IE.base, cr = IE.crop || { x: 0, y: 0, w: 1, h: 1 }, sx = Math.round(cr.x * b.width), sy = Math.round(cr.y * b.height), sw = Math.max(2, Math.round(cr.w * b.width)), sh = Math.max(2, Math.round(cr.h * b.height));
  const c = document.createElement('canvas'); c.width = sw; c.height = sh; const x = c.getContext('2d');
  x.filter = `brightness(${100 + IE.b}%) contrast(${100 + IE.c}%) saturate(${IE.bw ? 0 : 100 + IE.s}%)`; x.drawImage(b, sx, sy, sw, sh, 0, 0, sw, sh); x.filter = 'none';
  if (IE.t.trim()) {
    const px = sh * IE.ts / 100; x.font = fontCss(IE.font, px); x.textAlign = 'center'; x.textBaseline = 'middle';
    const y = IE.pos === 'arriba' ? px * 0.9 : IE.pos === 'centro' ? sh / 2 : sh - px * 0.9;
    if (IE.to) { x.lineJoin = 'round'; x.lineWidth = px * 0.14; x.strokeStyle = IE.tc.toLowerCase() === '#ffffff' ? '#000' : '#fff'; x.strokeText(IE.t, sw / 2, y, sw * 0.94); }
    x.fillStyle = IE.tc; x.fillText(IE.t, sw / 2, y, sw * 0.94);
  }
  return c;
}
function ieDraw() {
  const cv = $('#ieCv'), b = IE.base, maxW = 1100, k = Math.min(1, maxW / b.width); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k);
  const x = cv.getContext('2d'); x.filter = `brightness(${100 + IE.b}%) contrast(${100 + IE.c}%) saturate(${IE.bw ? 0 : 100 + IE.s}%)`; x.drawImage(b, 0, 0, cv.width, cv.height); x.filter = 'none';
  const cr = IE.crop;
  if (cr) { x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.rect(cr.x * cv.width, cr.y * cv.height, cr.w * cv.width, cr.h * cv.height); x.fill('evenodd'); x.strokeStyle = '#ff6a3d'; x.lineWidth = 2; x.strokeRect(cr.x * cv.width, cr.y * cv.height, cr.w * cv.width, cr.h * cv.height); }
  if (IE.t.trim()) { const o = ieOutput(), c0 = cr || { x: 0, y: 0, w: 1, h: 1 }; x.globalAlpha = 0.95; x.drawImage(o, c0.x * cv.width, c0.y * cv.height, c0.w * cv.width, c0.h * cv.height); x.globalAlpha = 1; if (cr) { x.strokeStyle = '#ff6a3d'; x.strokeRect(cr.x * cv.width, cr.y * cv.height, cr.w * cv.width, cr.h * cv.height); } }
  document.querySelectorAll('#ieAsp button').forEach(bt => bt.classList.toggle('on', +bt.dataset.a === IE.asp));
  document.querySelectorAll('#iePos button').forEach(bt => bt.classList.toggle('on', bt.dataset.p === IE.pos));
  $('#ieBv').textContent = IE.b; $('#ieCv2').textContent = IE.c; $('#ieSv').textContent = IE.s;
}
function ieAspectCrop() { if (!IE.asp) return; const b = IE.base, A = IE.asp * b.height / b.width; let w = 1, h = w / A; if (h > 1) { h = 1; w = A; } IE.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h }; }
function openImgEditor(i) {
  const f = S.tool.params[i], key = S.tool.id + '.' + f.k, cur = S.state[f.k]; if (!cur) return;
  if (!origImages[key]) origImages[key] = cur;
  Object.assign(IE, { key, idx: i, src: origImages[key], rot: 0, fh: false, fv: false, crop: null, asp: 0, b: 0, c: 0, s: 0, bw: false, t: '', drag: null }, ieSaved[key] || {});
  IE.base = ieBase();
  $('#ieF').innerHTML = [...FONTS, ...customFonts].map(([n]) => `<option${n === IE.font ? ' selected' : ''}>${n}</option>`).join('');
  $('#ieB').value = IE.b; $('#ieC').value = IE.c; $('#ieS').value = IE.s; $('#ieBw').checked = IE.bw; $('#ieT').value = IE.t; $('#ieTs').value = IE.ts; $('#ieTc').value = IE.tc; $('#ieTo').checked = IE.to;
  $('#imgEd').showModal(); requestAnimationFrame(ieDraw);
}
$('#params').addEventListener('click', e => { const b = e.target.closest('[data-edimg]'); if (!b) return; e.preventDefault(); openImgEditor(+b.dataset.edimg); });
const ieCv = () => $('#ieCv');
$('#imgEd').addEventListener('pointerdown', e => { if (e.target.id !== 'ieCv') return; const r = ieCv().getBoundingClientRect(); IE.drag = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; e.target.setPointerCapture(e.pointerId); });
$('#imgEd').addEventListener('pointermove', e => {
  if (!IE.drag || e.target.id !== 'ieCv') return; const r = ieCv().getBoundingClientRect(); let x1 = clamp((e.clientX - r.left) / r.width, 0, 1), y1 = clamp((e.clientY - r.top) / r.height, 0, 1); const [x0, y0] = IE.drag;
  if (IE.asp) { const b = IE.base, A = IE.asp * b.height / b.width, w = Math.abs(x1 - x0), h = w / A; y1 = clamp(y0 + Math.sign(y1 - y0 || 1) * h, 0, 1); }
  const cr = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }; if (cr.w > 0.02 && cr.h > 0.02) { IE.crop = cr; ieDraw(); }
});
$('#imgEd').addEventListener('pointerup', () => { IE.drag = null; });
$('#ieAsp').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; IE.asp = +b.dataset.a; IE.asp ? ieAspectCrop() : null; ieDraw(); });
$('#iePos').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; IE.pos = b.dataset.p; ieDraw(); });
const ieRe = () => { IE.base = ieBase(); IE.crop = null; if (IE.asp) ieAspectCrop(); ieDraw(); };
$('#ieRl').onclick = () => { IE.rot = (IE.rot + 3) % 4; ieRe(); }; $('#ieRr').onclick = () => { IE.rot = (IE.rot + 1) % 4; ieRe(); };
$('#ieFh').onclick = () => { IE.fh = !IE.fh; ieRe(); }; $('#ieFv').onclick = () => { IE.fv = !IE.fv; ieRe(); }; $('#ieNoCrop').onclick = () => { IE.crop = null; IE.asp = 0; ieDraw(); };
$('#imgEd').addEventListener('input', e => { const id = e.target.id; if (id === 'ieB') IE.b = +e.target.value; else if (id === 'ieC') IE.c = +e.target.value; else if (id === 'ieS') IE.s = +e.target.value; else if (id === 'ieT') IE.t = e.target.value; else if (id === 'ieTs') IE.ts = +e.target.value; else if (id === 'ieTc') IE.tc = e.target.value; else return; ieDraw(); });
$('#imgEd').addEventListener('change', async e => { const id = e.target.id; if (id === 'ieBw') IE.bw = e.target.checked; else if (id === 'ieTo') IE.to = e.target.checked; else if (id === 'ieF') { IE.font = e.target.value; await ensureFont(IE.font); } else return; ieDraw(); });
$('#ieCancel').onclick = () => $('#imgEd').close();
$('#ieReset').onclick = () => { const f = S.tool.params[IE.idx]; S.images[IE.key] = origImages[IE.key]; S.state[f.k] = origImages[IE.key]; delete origImages[IE.key]; delete ieSaved[IE.key]; $('#imgEd').close(); renderParams(); rebuild(true); toast('Imagen original restaurada'); };
$('#ieOk').onclick = async () => { if (IE.t.trim()) await ensureFont(IE.font); const out = ieOutput(), f = S.tool.params[IE.idx]; ieSaved[IE.key] = Object.fromEntries(IE_KEYS.map(k => [k, IE[k]])); S.images[IE.key] = out; S.state[f.k] = out; $('#imgEd').close(); renderParams(); rebuild(true); toast('Imagen editada ✔'); };
