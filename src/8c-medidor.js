
/* ============================== MEDIDOR CON OBJETO DE REFERENCIA ============================== */
tool({ id: 'medidor', name: 'Medidor con foto', cat: 'negocio', emo: '📏', grad: ['#e0f7fa', '#26838f'], tags: ['Nuevo'], desc: 'Saca una foto del objeto con una moneda o tarjeta al lado y mide cualquier distancia en milímetros. Ideal para repuestos y encastres.', link: 'medir' });
const REFS = [['85.6', 'Tarjeta de crédito/débito (85,6 mm de ancho)'], ['23.25', 'Moneda de 1 euro (23,25 mm)'], ['24.26', 'Moneda de 25 centavos USA (24,26 mm)'], ['210', 'Hoja A4 (210 mm de ancho)'], ['custom', 'Otro (escribir medida)']];
const MD = { img: null, ref: [], pts: [], scale: 0, refMM: 85.6 };
function renderMedir() {
  $('#medir').innerHTML = `<div class="hero"><div><h1>Medidor con foto</h1><p>1) Sube una foto tomada desde arriba con una tarjeta o moneda al lado del objeto. 2) Toca los dos extremos de la referencia. 3) Toca pares de puntos para medir.</p></div></div>
  <div class="qgrid" style="grid-template-columns:1fr 300px">
    <div class="box" style="padding:10px"><canvas id="mdCv" style="width:100%;border-radius:10px;background:#eef1f6;touch-action:none;cursor:crosshair"></canvas></div>
    <div class="box"><label class="drop" id="mdDrop"><span>📷</span><div><b>Elegir foto</b>Desde arriba, sin ángulo</div><input type="file" accept="image/*" hidden></label>
      <div class="fld"><label class="l">Referencia</label><select id="mdRef">${REFS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      <div class="fld hidden" id="mdCustomW"><label class="l">Medida real de la referencia (mm)</label><input type="number" id="mdCustom" value="50" step="0.1"></div>
      <p class="note" id="mdStep"></p><div id="mdList"></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn ghost sm" id="mdUndo">↶ Deshacer</button><button class="btn ghost sm" id="mdClear">Borrar todo</button></div></div>
  </div>`;
  const cv = $('#mdCv'), x = cv.getContext('2d');
  const draw = () => {
    if (!MD.img) { cv.width = 800; cv.height = 500; x.fillStyle = '#9aa0b4'; x.font = '600 20px sans-serif'; x.textAlign = 'center'; x.fillText('Sube una foto para empezar', 400, 250); }
    else { const s = Math.min(1, 1400 / Math.max(MD.img.width, MD.img.height)); cv.width = Math.round(MD.img.width * s); cv.height = Math.round(MD.img.height * s); MD.k = s; x.drawImage(MD.img, 0, 0, cv.width, cv.height); }
    const lw = Math.max(2, cv.width / 400), seg = (a, b, col, label) => { x.strokeStyle = col; x.fillStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(a[0] * MD.k, a[1] * MD.k); x.lineTo(b[0] * MD.k, b[1] * MD.k); x.stroke(); for (const q of [a, b]) { x.beginPath(); x.arc(q[0] * MD.k, q[1] * MD.k, lw * 2.5, 0, 7); x.fill(); } if (label) { const mx = (a[0] + b[0]) / 2 * MD.k, my = (a[1] + b[1]) / 2 * MD.k; x.font = `800 ${lw * 9}px sans-serif`; x.textAlign = 'center'; x.lineWidth = lw * 2.5; x.strokeStyle = '#fff'; x.strokeText(label, mx, my - lw * 4); x.fillText(label, mx, my - lw * 4); } };
    const dot = (q, col) => { x.fillStyle = col; x.beginPath(); x.arc(q[0] * MD.k, q[1] * MD.k, lw * 2.5, 0, 7); x.fill(); };
    if (MD.ref.length === 2) seg(MD.ref[0], MD.ref[1], '#ff6a3d', 'referencia'); else if (MD.ref.length === 1) dot(MD.ref[0], '#ff6a3d');
    const ref = MD.ref.length === 2 ? Math.hypot(MD.ref[1][0] - MD.ref[0][0], MD.ref[1][1] - MD.ref[0][1]) : 0; MD.scale = ref ? MD.refMM / ref : 0;
    const list = [];
    for (let i = 0; i + 1 < MD.pts.length; i += 2) { const a = MD.pts[i], b = MD.pts[i + 1], mm = Math.hypot(b[0] - a[0], b[1] - a[1]) * MD.scale; seg(a, b, '#3a86ff', mm.toFixed(1) + ' mm'); list.push(mm); }
    if (MD.pts.length % 2) dot(MD.pts[MD.pts.length - 1], '#3a86ff');
    $('#mdStep').innerHTML = !MD.img ? '' : MD.ref.length < 2 ? `<b>Paso 2:</b> toca los dos extremos de la referencia (${MD.refMM} mm).` : '<b>Paso 3:</b> toca dos puntos para medir. Puedes medir varias veces.';
    $('#mdList').innerHTML = list.length ? '<table class="tbl" style="box-shadow:none">' + list.map((v, i) => `<tr><td>Medida ${i + 1}</td><td style="text-align:right"><b>${v.toFixed(1)} mm</b></td></tr>`).join('') + '</table><p class="note">Precisión aproximada: depende de que la foto esté tomada de frente y la referencia esté a la misma altura que el objeto.</p>' : '';
  };
  cv.addEventListener('pointerdown', e => { if (!MD.img) return; const r = cv.getBoundingClientRect(), q = [(e.clientX - r.left) / r.width * cv.width / MD.k, (e.clientY - r.top) / r.height * cv.height / MD.k]; if (MD.ref.length < 2) MD.ref.push(q); else MD.pts.push(q); draw(); });
  const inp = $('#mdDrop input'); inp.onchange = async () => { const f = inp.files[0]; if (!f) return; MD.img = await loadImageFile(f); MD.ref = []; MD.pts = []; draw(); };
  $('#mdRef').onchange = e => { const v = e.target.value; $('#mdCustomW').classList.toggle('hidden', v !== 'custom'); MD.refMM = v === 'custom' ? +$('#mdCustom').value || 50 : +v; draw(); };
  $('#mdCustom').oninput = e => { MD.refMM = +e.target.value || 50; draw(); };
  $('#mdUndo').onclick = () => { if (MD.pts.length) MD.pts.pop(); else MD.ref.pop(); draw(); };
  $('#mdClear').onclick = () => { MD.ref = []; MD.pts = []; draw(); };
  draw();
}
