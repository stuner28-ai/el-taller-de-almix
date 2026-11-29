
/* ============================== GENERAR EN LOTE (cualquier herramienta con texto) ============================== */
const BATCH_KEYS = ['texto', 'nombre', 'titulo', 'centro'];
const batchKey = t => { const f = t.params.find(f => BATCH_KEYS.includes(f.k) && (f.t === 'text' || f.t === 'area')); return f ? f.k : null; };
/* Construye una herramienta con un estado dado, igual que el visor (estilo de texto, bisel, capas extra, acabado y centrado) */
async function buildFor(t, state) {
  setTextStyle(state); TS.adImg = state.adImg ? silCanvas(state.adImg) : null; R._bevel = +state.bisel || 0; R._rec = [];
  let out, recs; try { out = await t.build({ ...state }); } finally { recs = R._rec; R._rec = null; R._bevel = 0; setTextStyle({}); }
  const parts = [...out.parts.filter(Boolean), ...enhance(state, recs)].filter(p => p.geo && p.geo.attributes.position.count); applyFinish(parts, state);
  const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  const c = box.getCenter(new THREE.Vector3()); for (const p of parts) p.geo.translate(-c.x, -c.y, -box.min.z);
  return parts;
}
function slotsFor(parts) { const cols = []; return parts.map(p => { const c = String(p.color).toLowerCase(); let k = cols.indexOf(c); if (k < 0) { cols.push(c); k = cols.length - 1; } return k + 1; }); }
$('#bBatch').addEventListener('click', async () => {
  const t = S.tool, key = batchKey(t); if (!key) return;
  const f = t.params.find(x => x.k === key);
  const r = await formDialog(`Generar en lote · ${t.name}`, [
    { k: 'lista', label: `Un "${f.label}" por línea (se usan las demás opciones tal como están)`, t: 'area', v: store.get('batchList') || 'Sofía\nMateo\nValentina' },
    { k: 'fmt', label: 'Archivos', t: 'sel', opts: [['3mf', '3MF por nombre (multicolor y con configuración)'], ['stl', 'STL por pieza'], ['ambos', 'Ambos']], v: store.get('batchFmt') || '3mf' },
  ]); if (!r) return;
  const names = r.lista.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 100); if (!names.length) return toast('La lista está vacía', true);
  store.set('batchList', r.lista); store.set('batchFmt', r.fmt);
  const files = {}, cfg = printCfg(t.id, S.state); $('#busy').classList.remove('hidden');
  try {
    for (let i = 0; i < names.length; i++) {
      $('#busy div').lastChild.textContent = `Generando ${i + 1} de ${names.length}…`;
      await nextFrame();
      const parts = await buildFor(t, { ...S.state, [key]: names[i] }), base = `${String(i + 1).padStart(2, '0')}_${slug(names[i])}`;
      if (r.fmt !== 'stl') files[base + '.3mf'] = threeMF(parts, slotsFor(parts), `${t.name} · ${names[i]}`, cfg);
      if (r.fmt !== '3mf') parts.forEach(p => files[`${base}_${slug(p.name)}.stl`] = new Uint8Array(stlBuffer([p.geo])));
    }
    files['configuracion_recomendada.txt'] = strToU8(cfgText(cfg));
    download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), fname('lote') + '.zip');
    toast(`Lote listo ✔ ${names.length} diseños`);
  } catch (e) { console.error(e); toast('No se pudo generar el lote: ' + e.message, true); }
  finally { $('#busy div').lastChild.textContent = 'Generando…'; $('#busy').classList.add('hidden'); }
});
function updateBatchBtn() { $('#bBatch').classList.toggle('hidden', !S.tool || !batchKey(S.tool) || S.tool.id === 'lote' || S.tool.id === 'recuerdos'); }

/* ============================== DEL DISEÑO AL PEDIDO ============================== */
$('#btnOrderAdd').addEventListener('click', async () => {
  if (!S.parts.length) return toast('No hay modelo', true);
  const e = estimate(), key = batchKey(S.tool), detail = key && String(S.state[key] || '').trim() ? ' · ' + String(S.state[key]).replace(/\n/g, ' ') : '';
  const o = await formDialog('Crear pedido con este diseño', ORDER_FIELDS, { producto: S.tool.name + detail, cant: 1, precio: e ? Math.round(e.price * 100) / 100 : 0, costo: e && !e.fixed ? 0 : 0, horas: e ? Math.round(e.hours * 10) / 10 : 0, estado: 'pendiente', sena: 0, entrega: '' });
  if (!o) return;
  const list = store.get('orders') || []; list.push({ ...o, id: uid(), creado: today(), diseno: shareLink(), thumb: await resizeImage(Viewer.shot(), 160) });
  if (saveList('orders', list)) toast('Pedido creado ✔ Ábrelo desde Negocio → Pedidos');
});
