
/* ============================== FLUJO DE TRABAJO DEL TALLER ============================== */
/* Archivos de cada pedido en un clic, pasos por pedido, remito, pantalla “Hoy” y cola por impresora. */
const AID_TPL_OF = { idescolar: 'escolar', medallaid: 'asistencia', equipaje: 'pertenencias' };
/* Diseño guardado en el pedido (enlace #/d/herramienta/estado) */
function orderDesign(o) {
  const m = /#\/d\/([\w-]+)\/([^?#]+)$/.exec(o.diseno || ''); if (!m) return null;
  const t = TOOLS.find(x => x.id === m[1]); if (!t) return null;
  let raw; try { raw = unpackJSON(m[2]); } catch (e) { return null; }
  return { t, raw, packed: m[2], st: Object.assign(defaults(t), raw) };
}
function orderFlags(o) {
  const d = orderDesign(o), txt = (o.producto + ' ' + (o.notas || '')).toLowerCase(); if (!d) return { nfc: /\bnfc\b/.test(txt), aid: /almix id/.test(txt), tpl: null, code: '' };
  const { t, st } = d, tpl = AID_TPL_OF[t.id] || null;
  const aid = !!tpl && (t.id === 'idescolar' ? !!(st.qr || st.nfc) : st.qrModo === 'almixid');
  return { nfc: ['nfc', 'nfcstand'].includes(t.id) || (t.id === 'idescolar' && !!st.nfc), aid, tpl, code: aid ? String(st.idCode || '').toUpperCase() : '' };
}
function orderSteps(o) {
  const f = orderFlags(o), s = [['impreso', '🖨 Impreso'], ['post', '🧽 Post-proceso y control de calidad']];
  if (f.nfc) s.push(['nfc', '📶 Chip NFC colocado y grabado']); if (f.aid) s.push(['tarjeta', '🪪 Tarjeta de activación Almix ID impresa']);
  s.push(['empaque', '📦 Empaquetado (con remito)'], ['avisado', '💬 Cliente avisado'], ['cobrado', '💰 Cobrado'], ['entregado', '✅ Entregado']);
  return s;
}
const stepDone = (o, k) => k === 'entregado' ? o.estado === 'entregado' : k === 'cobrado' ? (+o.sena || 0) >= (+o.precio || 0) && +o.precio > 0 || !!(o.pasos || {}).cobrado : !!(o.pasos || {})[k];
const stepProgress = o => { const s = orderSteps(o); return [s.filter(([k]) => stepDone(o, k)).length, s.length]; };
const ordersAll = () => store.get('orders') || [];
function saveOrder(o) { const l = ordersAll(), i = l.findIndex(x => x.id === o.id); if (i < 0) return; l[i] = o; saveList('orders', l); refreshWork(); }
function refreshWork() { const h = location.hash; if (h === '#/orders') renderOrders(); else if (h === '#/hoy') renderHoy(); else if (h === '#/plan') renderPlan(); }

/* ---------- Construir las piezas de un pedido ---------- */
const imgFromData = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
/* Pedido con archivos: diseño del taller, 3MF que mandó el cliente o modelo de la tienda */
function tieneArchivos(o) { return !!(orderDesign(o) || o.archivo || /\.3mf(\s|$)/i.test(o.diseno || '')); }
async function buildOrder(o) {
  const d = orderDesign(o); if (!d) return null; const { t } = d, st = { ...d.st }, warn = [];
  for (const f of t.params.filter(f => f.t === 'img')) { const url = o.hasImg ? await IDB.get('img:' + o.id) : null; if (url) st[f.k] = await imgFromData(url); else if (o.hasImg) warn.push('No encontré la imagen del cliente en este dispositivo: ábrelo con 🔗 y cárgala a mano.'); }
  setTextStyle(st); TS.adImg = st.adImg ? silCanvas(st.adImg) : null; R._bevel = +st.bisel || 0; R._rec = [];
  let out, recs; try { out = await t.build({ ...st }); } finally { recs = R._rec; R._rec = null; R._bevel = 0; setTextStyle({}); }
  const parts = [...out.parts.filter(Boolean), ...enhance(st, recs)].filter(p => p.geo && p.geo.attributes.position.count); applyFinish(parts, st);
  const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  const c = box.getCenter(new THREE.Vector3()); for (const p of parts) p.geo.translate(-c.x, -c.y, -box.min.z);
  const size = box.getSize(new THREE.Vector3()), slots = slotsFor(parts), sv = [S.tool, S.parts, S.slots];
  S.tool = t; S.parts = parts; S.slots = slots; let e; try { e = estimate(); } finally { [S.tool, S.parts, S.slots] = sv; }
  const note = String(out.note || '').replace(/<[^>]+>/g, '');
  return { t, st, parts, slots, cfg: printCfg(t.id, st), size, est: e, note, warn, chip: parts.some(p => p.chip) };
}
async function orderZip(list, name) {
  const archivoDelCliente = o => o.archivo || /\.3mf(\s|$)/i.test(o.diseno || '');
  list = list.filter(o => orderDesign(o) || archivoDelCliente(o)); if (!list.length) return toast('Estos pedidos no tienen un diseño guardado para generar (se cargaron a mano).', true);
  toast(`Generando ${list.length} pedido${list.length > 1 ? 's' : ''}… puede tardar unos segundos`); $('#busy').classList.remove('hidden'); const files = {}, rows = [], all = ordersAll();
  try {
    for (const o of list) {
      await nextFrame();
      if (!orderDesign(o) && archivoDelCliente(o)) { // pedido de la tienda: va el archivo tal cual
        try {
          const base = `${slug(o.cliente)}_${slug(o.producto).slice(0, 30)}_x${o.cant || 1}`;
          const libre = n => { let k = 2, m = n; while (files[m]) m = n.replace(/(\.\w+)$/, '_' + (k++) + '$1'); return m; };
          if (o.archivo) { const f = await IDB.get('archivo:' + o.id); if (!f) throw new Error('El archivo del cliente no está en este dispositivo'); files[libre(base + '.' + (f.n.split('.').pop() || '3mf'))] = new Uint8Array(await (await fetch(f.d)).arrayBuffer()); }
          else { const urls = String(o.diseno).split(' ').filter(u => /\.3mf$/i.test(u)); for (const [k, u] of urls.entries()) files[libre(base + (urls.length > 1 ? '_' + (k + 1) : '') + '.3mf')] = new Uint8Array(await (await fetch(u)).arrayBuffer()); }
          rows.push({ o, err: 'Archivo de la tienda incluido tal cual: revisá colores y piezas en el laminador' });
        } catch (e) { rows.push({ o, err: e.message }); }
        continue;
      }
      let b; try { b = await buildOrder(o); } catch (e) { rows.push({ o, err: e.message }); continue; }
      const fn = `${slug(o.cliente)}_${slug(o.producto).slice(0, 30)}_x${o.cant || 1}.3mf`; files[fn] = threeMF(b.parts, b.slots, `${o.producto} · ${o.cliente}`, b.cfg); rows.push({ o, b, fn });
      const x = all.find(y => y.id === o.id); if (x && b.est) { x.gramos = Math.round(b.est.grams * (x.cant || 1)); if (!+x.horas) x.horas = Math.max(0.1, Math.round(b.est.hours * (x.cant || 1) * 10) / 10); }
    }
    saveList('orders', all);
    files['hoja_de_trabajo.html'] = strToU8(workSheet(rows));
    download(new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }), name || `pedidos_${today()}.zip`);
    const bad = rows.filter(r => r.err).length; toast(bad ? `Listo, pero ${bad} no se pudo generar: mira la hoja de trabajo` : 'Archivos listos ✔ Abre hoja_de_trabajo.html para ver colores, pausas y configuración');
  } finally { $('#busy').classList.add('hidden'); }
}
function workSheet(rows) {
  const col = c => `<i style="display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid #0003;background:${c};vertical-align:-2px"></i>`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Hoja de trabajo · ${esc(Settings.brand)}</title><style>body{font-family:system-ui,sans-serif;color:#1d1f2b;max-width:980px;margin:24px auto;padding:0 16px}h1{margin:0 0 4px}.o{border:1px solid #dde;border-radius:12px;padding:12px 14px;margin:12px 0;display:grid;grid-template-columns:90px 1fr;gap:14px;page-break-inside:avoid}.o img{width:90px;height:90px;object-fit:cover;border-radius:10px;background:#f3f4f8}.k{color:#6b7080;font-size:13px}.w{background:#fff4e6;border-radius:8px;padding:6px 10px;margin-top:6px;font-size:14px}.e{background:#ffe3e3}.ck{float:right;font-size:13px;color:#6b7080}code{background:#f3f4f8;padding:1px 5px;border-radius:5px}@media print{button{display:none}}</style></head><body>
  <h1>Hoja de trabajo</h1><p class="k">${esc(Settings.brand)} · ${new Date().toLocaleString('es-AR')} · ${rows.length} pedido${rows.length > 1 ? 's' : ''} · impresora configurada: ${esc(printer().name)} <button onclick="print()">🖨 Imprimir</button></p>
  ${rows.map(({ o, b, fn, err }) => `<div class="o"><div>${o.thumb ? `<img src="${o.thumb}">` : ''}</div><div><span class="ck">☐ impreso ☐ revisado ☐ empaquetado</span><b style="font-size:17px">${esc(o.producto)}</b> × <b>${o.cant || 1}</b><div class="k">${esc(o.cliente)}${o.entrega ? ' · entrega ' + o.entrega.split('-').reverse().join('/') : ''}${o.impresora ? ' · 🖨 ' + esc(o.impresora) : ''}</div>
    ${err ? `<div class="w e">No se pudo generar: ${esc(err)}. Ábrelo desde el pedido con 🔗.</div>` : `<div style="margin-top:6px">Archivo: <code>${esc(fn)}</code> · ${b.size.x.toFixed(0)} × ${b.size.y.toFixed(0)} × ${b.size.z.toFixed(0)} mm${b.est ? ` · ≈ ${Math.max(1, Math.round(b.est.grams))} g y ${b.est.hours < 1 ? Math.max(1, Math.round(b.est.hours * 60)) + ' min' : b.est.hours.toFixed(1) + ' h'} por unidad` : ''}</div>
    <div style="margin-top:4px">Colores: ${[...new Set(b.parts.map(p => String(p.color).toLowerCase()))].map((c, i) => `${col(c)} ${i + 1}`).join(' &nbsp; ')}</div>
    <div class="k" style="margin-top:4px">Capa ${b.cfg.layer.toFixed(2)} mm · ${b.cfg.walls} paredes · relleno ${b.cfg.infill} % · ${esc(b.cfg.material)}${b.cfg.support ? ' · con soportes' : ''}${b.cfg.brim ? ' · brim ' + b.cfg.brim + ' mm' : ''}</div>
    ${b.note ? `<div class="w">${esc(b.note)}</div>` : ''}${b.warn.map(w => `<div class="w e">${esc(w)}</div>`).join('')}${orderFlags(o).aid ? `<div class="w">🪪 Almix ID ${esc(orderFlags(o).code || '⚠ sin código asignado')}: incluye la tarjeta de activación en el paquete.</div>` : ''}`}
    ${o.notas ? `<div class="k" style="margin-top:6px">Notas: ${esc(o.notas)}</div>` : ''}</div></div>`).join('')}</body></html>`;
}

/* ---------- Filamento, insumos e impresoras al avanzar ---------- */
async function askFilament(o) {
  const sp = (store.get('spools') || []).filter(s => +s.resto > 0); if (!sp.length) return;
  const r = await formDialog(`Filamento usado · ${o.producto}`, [{ k: 's', label: 'Carrete', t: 'sel', opts: [['', '— No descontar —'], ...sp.map(s => [s.id, `${s.material} ${s.marca || ''} ${s.nombre || ''} · quedan ${Math.round(s.resto)} g`.replace(/\s+/g, ' ')])], v: o.spool || sp[0].id }, { k: 'g', label: 'Gramos usados (total del pedido)', t: 'num', v: o.gramos || 0 }]);
  if (!r || !r.s || !(r.g > 0)) return; const all = store.get('spools') || [], s = all.find(x => x.id === r.s); if (!s) return;
  s.resto = Math.max(0, s.resto - r.g); saveList('spools', all); o.spool = s.id; o.gramosUsados = r.g;
  const alert = store.get('spoolAlert') ?? 150; if (s.resto <= alert) toast(`⚠ Queda poco de ${s.nombre || s.material} (${Math.round(s.resto)} g): está en la lista de compras`, true); else toast(`Descontados ${r.g} g de ${s.nombre || s.material} ✔`);
}
function useSupplies(o, when) {
  const l = store.get('insumos') || []; let used = [];
  for (const it of l) { const n = when === 'nfc' && it.cat === 'nfc' ? (+o.cant || 1) : when === 'empaque' && it.porPedido === 'si' ? 1 : 0; if (!n) continue; if (when === 'nfc' && used.some(u => u.cat === 'nfc')) continue; it.stock = Math.max(0, (+it.stock || 0) - n); used.push(it); }
  if (used.length) { saveList('insumos', l); toast('Insumos descontados: ' + used.map(u => u.nombre).join(', ')); const low = used.filter(u => +u.stock <= +u.minimo); if (low.length) toast('⚠ Reponer: ' + low.map(u => u.nombre).join(', '), true); }
}
function addPrinterHours(name, h) { const l = store.get('impresoras') || [], p = l.find(x => x.nombre === name); if (!p || !(+h > 0)) return; p.horas = Math.round(((+p.horas || 0) + +h) * 10) / 10; saveList('impresoras', l); if (p.cada && (+p.horas - (+p.mantHoras || 0)) >= +p.cada) toast(`🔧 ${p.nombre} necesita mantenimiento (${Math.round(p.horas - (+p.mantHoras || 0))} h desde el último)`, true); }
async function markPrinted(o) {
  o.pasos = { ...(o.pasos || {}), impreso: today() }; o.inicio = 0; if (o.estado === 'pendiente') o.estado = 'imprimiendo';
  addPrinterHours(o.impresora || printerNames()[0], o.horas); await askFilament(o); saveOrder(o);
}

/* ---------- Pasos del pedido ---------- */
function openSteps(id) {
  const o = ordersAll().find(x => x.id === id); if (!o) return; const d = $('#formDlg'), f = orderFlags(o), dz = orderDesign(o), [n, tot] = stepProgress(o);
  $('#formTitle').textContent = `☑ ${o.producto} · ${o.cliente}`;
  const aidC = f.code ? aidCodes().find(c => c.code === f.code) : null;
  $('#formBody').innerHTML = `<p class="note" style="margin-top:0">${n} de ${tot} pasos hechos${o.entrega ? ' · entrega ' + o.entrega.split('-').reverse().join('/') : ''} · ${o.cant || 1} unidad${(o.cant || 1) > 1 ? 'es' : ''}</p>
    ${orderSteps(o).map(([k, l]) => { const on = stepDone(o, k), dt = (o.pasos || {})[k]; let extra = '';
      if (k === 'impreso' && dz) extra = `<button type="button" class="btn ghost sm" data-sx="zip">⬇ Archivos</button>`;
      if (k === 'nfc' && f.aid) extra = f.code ? `<button type="button" class="btn ghost sm" data-sx="url">📋 Copiar enlace para el chip</button>` : '<small style="color:#e63946">Primero asigna el código Almix ID</small>';
      if (k === 'tarjeta') extra = f.code ? `<b style="font-family:monospace">${esc(f.code)}</b> ${aidC ? '<button type="button" class="btn ghost sm" data-sx="card">🖨 Tarjeta</button>' : '<small>(código de otro dispositivo)</small>'}` : `<button type="button" class="btn acc sm" data-sx="assign">🎟 Asignar código</button>`;
      if (k === 'empaque') extra = `<button type="button" class="btn ghost sm" data-sx="remito">🧾 Remito</button>`;
      if (k === 'avisado') extra = `<button type="button" class="btn ghost sm" data-sx="wa">💬 Avisar</button>`;
      return `<label class="agrow" style="cursor:pointer;gap:10px"><span style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-step="${k}"${on ? ' checked' : ''} style="width:20px;height:20px"> <span style="${on ? 'text-decoration:line-through;color:var(--muted)' : ''}">${l}</span>${dt && dt !== true ? `<small style="color:var(--muted)">${String(dt).split('-').reverse().join('/')}</small>` : ''}</span><span style="display:flex;gap:6px;align-items:center" onclick="event.preventDefault()">${extra}</span></label>`; }).join('')}`;
  const body = $('#formBody');
  body.querySelectorAll('[data-step]').forEach(cb => cb.onchange = async () => {
    const k = cb.dataset.step, on = cb.checked, x = ordersAll().find(y => y.id === id); x.pasos = { ...(x.pasos || {}) };
    if (k === 'entregado') { x.estado = on ? 'entregado' : 'listo'; if (on) x.entregado = today(); }
    else if (k === 'cobrado') { x.pasos.cobrado = on ? today() : false; if (on) x.sena = +x.precio || 0; }
    else x.pasos[k] = on ? today() : false;
    if (on && k === 'nfc') useSupplies(x, 'nfc');
    if (on && k === 'empaque') { useSupplies(x, 'empaque'); if (['pendiente', 'imprimiendo'].includes(x.estado)) x.estado = 'listo'; }
    if (on && k === 'impreso') { d.close(); x.pasos.impreso = false; await markPrinted(x); return openSteps(id); }
    saveOrder(x); if (on && k === 'empaque' && !stepDone(x, 'avisado')) { toast('Listo para avisar al cliente 💬'); }
    openSteps(id);
  });
  body.querySelectorAll('[data-sx]').forEach(b => b.onclick = async e => {
    e.preventDefault(); e.stopPropagation(); const a = b.dataset.sx, x = ordersAll().find(y => y.id === id);
    if (a === 'zip') { d.close(); await orderZip([x], `${slug(x.cliente)}_${slug(x.producto).slice(0, 24)}.zip`); }
    if (a === 'url') navigator.clipboard.writeText(aidURL(f.code)).then(() => toast('Enlace copiado: pégalo en NFC Tools → Escribir → URL ✔'));
    if (a === 'card') { window.open(URL.createObjectURL(new Blob([aidCards([aidC])], { type: 'text/html' })), '_blank'); const l = aidCodes(); const c = l.find(y => y.code === f.code); if (c) { c.impreso = true; store.set('almixIds', l); } x.pasos = { ...(x.pasos || {}), tarjeta: today() }; saveOrder(x); openSteps(id); }
    if (a === 'assign') {
      if (!aidOk()) return toast('Primero conecta el taller en Ajustes → 🔗 Almix ID', true);
      const code = aidNext(f.tpl); if (!code) return toast(`No quedan códigos ${f.tpl} libres: genera más en Ajustes → 🔗 Almix ID`, true);
      const l = aidCodes(), c = l.find(y => y.code === code); if (c) { c.para = x.cliente; store.set('almixIds', l); }
      x.diseno = x.diseno.replace(dz.packed, packJSON({ ...dz.raw, idCode: code })); saveOrder(x); toast(`Código ${code} asignado ✔ Vuelve a bajar los archivos: el QR ya apunta a ese código.`); openSteps(id);
    }
    if (a === 'remito') printRemito(x);
    if (a === 'wa') { x.pasos = { ...(x.pasos || {}), avisado: today() }; saveOrder(x); openWaMsg(x); }
  });
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}

/* ---------- Remito para el paquete ---------- */
function printRemito(o) {
  const nro = (/Pedido (P-\w+)/.exec(o.notas || '') || [])[1], all = ordersAll();
  const items = nro ? all.filter(x => x.cliente === o.cliente && (x.notas || '').includes('Pedido ' + nro)) : [o];
  const tot = items.reduce((a, x) => a + (+x.precio || 0), 0), pag = items.reduce((a, x) => a + (+x.sena || 0), 0), aid = items.filter(x => orderFlags(x).aid);
  const trk = items.find(x => x.trk)?.trk;
  printDoc('Remito ' + (nro || o.id.slice(-5).toUpperCase()), 'A5', `.p{padding:12mm 12mm 10mm;width:148mm;min-height:210mm;display:flex;flex-direction:column;gap:5mm}.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1mm solid #1d1f2b;padding-bottom:4mm}.hd img{max-height:16mm;max-width:40mm}.k{font-size:2.7mm;font-weight:800;letter-spacing:.1em;color:#6b7080;text-transform:uppercase}table{width:100%;border-collapse:collapse;font-size:3.6mm}td,th{padding:2mm 1mm;border-bottom:.3mm solid #dde;text-align:left}th{font-size:2.6mm;color:#6b7080;text-transform:uppercase}.r{text-align:right}.t td{border:0;font-size:4.2mm}.bx{background:#f3f4f8;border-radius:3mm;padding:3mm 4mm;font-size:3.3mm;line-height:1.45}.ft{margin-top:auto;display:flex;gap:4mm;align-items:center;font-size:3.1mm;color:#444}.ft img{width:22mm;height:22mm}`,
    `<div class="p"><div class="hd"><div>${Settings.logo ? `<img src="${Settings.logo}"><br>` : ''}<b style="font-size:5.5mm">${esc(Settings.brand)}</b><br><span style="font-size:3mm;color:#6b7080">${Settings.wa ? 'WhatsApp +' + esc(Settings.wa) : ''} ${esc(Settings.ig || '')}</span></div><div style="text-align:right"><div class="k">Remito</div><b style="font-size:5mm">${esc(nro || '#' + o.id.slice(-5).toUpperCase())}</b><br><span style="font-size:3.2mm">${new Date().toLocaleDateString('es-AR')}</span></div></div>
    <div><div class="k">Para</div><b style="font-size:5mm">${esc(o.cliente)}</b><div style="font-size:3.4mm">${[o.direccion, o.localidad, o.contacto].filter(Boolean).map(esc).join(' · ')}</div></div>
    <table><tr><th>Producto</th><th class="r">Cant.</th><th class="r">Importe</th></tr>${items.map(x => `<tr><td>${esc(x.producto)}</td><td class="r">${x.cant || 1}</td><td class="r">${money(x.precio)}</td></tr>`).join('')}
    <tr class="t"><td colspan="2" class="r">Total</td><td class="r"><b>${money(tot)}</b></td></tr><tr class="t"><td colspan="2" class="r">Pagado</td><td class="r">${money(pag)}</td></tr><tr class="t"><td colspan="2" class="r"><b>Saldo</b></td><td class="r"><b>${money(Math.max(0, tot - pag))}</b></td></tr></table>
    ${aid.length ? `<div class="bx">🪪 <b>Tu identificador Almix ID</b>: actívalo con la tarjeta (código y PIN) que viene en el paquete. Paso a paso: <b>almix-id.vercel.app/como-activar</b></div>` : ''}
    <div class="bx">Revisa tu pedido al recibirlo. Si algo no está bien, escríbenos dentro de las 48 h y lo solucionamos. ¡Gracias por elegir ${esc(Settings.brand)}!</div>
    <div class="ft">${trk ? `<img src="${qrData(trkLink(trk))}"><div>Escanea para ver el estado de tu pedido.</div>` : brandLink() ? `<img src="${qrData(brandLink())}"><div>Seguinos y vuelve a pedir.</div>` : ''}</div></div>`);
  const x = all.find(y => y.id === o.id); if (x) { x.pasos = { ...(x.pasos || {}), remito: today() }; saveList('orders', all); }
}

/* ---------- Impresoras y cola ---------- */
function printerNames() { const adm = (store.get('impresoras') || []).filter(p => p.estado !== 'baja').map(p => p.nombre); return adm.length ? adm : (store.get('fleet') || [printer().name]); }
const printing = o => o.inicio && !stepDone(o, 'impreso');
const endTime = o => o.inicio + (+o.horas || 0) * 3600e3;
function hm(ms) { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; }
function startPrint(id, pr) { const o = ordersAll().find(x => x.id === id); if (!o) return; const busyO = ordersAll().find(x => x.id !== id && printing(x) && x.impresora === pr); if (busyO && !confirm(`${pr} está imprimiendo “${busyO.producto}”. ¿Empezar igual?`)) return; o.impresora = pr; o.inicio = Date.now(); o.estado = 'imprimiendo'; if (!+o.horas) toast('Carga las horas estimadas para saber cuándo termina (o genera los archivos: se calculan solas).'); saveOrder(o); }
/* Aviso cuando termina una impresión (según las horas estimadas) */
setInterval(() => {
  if (CUSTOMER) return; const done = store.get('printDone') || {};
  for (const o of ordersAll()) if (printing(o) && +o.horas && Date.now() >= endTime(o) && !done[o.id + o.inicio]) {
    done[o.id + o.inicio] = 1; store.set('printDone', done); toast(`🖨 ${o.impresora || 'La impresora'} debería haber terminado “${o.producto}”. Márcalo como impreso en Hoy.`);
    if ('Notification' in window && Notification.permission === 'granted') try { new Notification('Impresión terminada', { body: `${o.producto} · ${o.cliente}` }); } catch (e) { }
    if (location.hash === '#/hoy') renderHoy();
  }
}, 60e3);

/* ---------- Pantalla “Hoy” ---------- */
function renderHoy() {
  const all = ordersAll(), act = all.filter(o => !['entregado', 'cancelado'].includes(o.estado)), t = today(), man = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const byDate = (a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999'), fmt = d => d ? d.split('-').reverse().slice(0, 2).join('/') : '—';
  const toPrint = act.filter(o => ['pendiente', 'imprimiendo'].includes(o.estado) && !stepDone(o, 'impreso') && !printing(o)).sort(byDate), listos = act.filter(o => o.estado === 'listo' || (stepDone(o, 'impreso') && stepDone(o, 'empaque'))).sort(byDate);
  const enProceso = act.filter(o => stepDone(o, 'impreso') && !listos.includes(o)).sort(byDate);
  const late = act.filter(o => o.entrega && o.entrega < t), dueSoon = act.filter(o => o.entrega && o.entrega >= t && o.entrega <= man);
  const sinSena = act.filter(o => !(+o.sena > 0) && +o.precio > 0), saldo = act.reduce((a, o) => a + Math.max(0, (+o.precio || 0) - (+o.sena || 0)), 0);
  const sinAvisar = listos.filter(o => !stepDone(o, 'avisado')), lowSp = (store.get('spools') || []).filter(s => s.resto <= (store.get('spoolAlert') ?? 150)), lowIn = (store.get('insumos') || []).filter(i => +i.stock <= +i.minimo);
  const mant = (store.get('impresoras') || []).filter(p => p.cada && (+p.horas || 0) - (+p.mantHoras || 0) >= +p.cada);
  const prs = printerNames(), card = (o, extra = '') => { const [n, tot] = stepProgress(o), lt = o.entrega && o.entrega < t; return `<div style="border:1px solid ${lt ? '#e63946' : 'var(--line)'};border-radius:12px;padding:8px 10px;margin:8px 0;display:flex;gap:10px;align-items:center">${o.thumb ? `<img src="${o.thumb}" style="width:46px;height:46px;border-radius:8px;object-fit:cover">` : ''}<div style="flex:1;min-width:0"><b>${esc(o.producto)}</b> <small>× ${o.cant || 1}</small><br><small style="color:var(--muted)">${esc(o.cliente)} · entrega <b style="color:${lt ? '#e63946' : 'inherit'}">${fmt(o.entrega)}</b>${+o.horas ? ` · ${o.horas} h` : ''}</small>${extra}</div><button class="ibtn" data-hs="${o.id}" title="Pasos del pedido">☑ ${n}/${tot}</button></div>`; };
  $('#hoy').innerHTML = `<div class="hero"><div><h1>☀ Hoy</h1><p>${new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} · lo que hay que imprimir, entregar, cobrar y avisar.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="hNotif">🔔 Avisos de impresión</button><button class="btn acc" id="hZip">⬇ Archivos de todo lo pendiente</button></div></div>
    <div class="cards4"><div class="stat"><small>Para imprimir</small><b>${toPrint.length}</b></div><div class="stat"><small>Atrasados</small><b style="color:${late.length ? '#e63946' : 'inherit'}">${late.length}</b></div><div class="stat"><small>Listos para entregar</small><b>${listos.length}</b></div><div class="stat"><small>Por cobrar</small><b>${money(saldo)}</b></div></div>
    ${[late.length && `⚠ <b>${late.length} atrasado${late.length > 1 ? 's' : ''}</b>: ${late.map(o => esc(o.cliente)).join(', ')}`, dueSoon.length && `📅 Entregar hoy o mañana: ${dueSoon.map(o => esc(o.cliente) + ' (' + esc(o.producto) + ')').join(', ')}`, sinAvisar.length && `💬 Listos sin avisar: ${sinAvisar.map(o => esc(o.cliente)).join(', ')}`, sinSena.length && `💰 Sin seña: ${sinSena.map(o => esc(o.cliente)).join(', ')}`, (lowSp.length || lowIn.length) && `🧵 Reponer: ${[...lowSp.map(s => esc(s.nombre || s.material)), ...lowIn.map(i => esc(i.nombre))].join(', ')} <a href="#/admin">ver lista de compras</a>`, mant.length && `🔧 Mantenimiento pendiente: ${mant.map(p => esc(p.nombre)).join(', ')}`].filter(Boolean).map(x => `<div class="box" style="padding:10px 14px;margin-bottom:8px">${x}</div>`).join('')}
    <h2 style="margin:18px 0 6px">🖨 Impresoras</h2><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start">${prs.map(p => { const cur = act.find(o => printing(o) && o.impresora === p), q = toPrint.filter(o => o.impresora === p);
      return `<div class="box" style="flex:1;min-width:260px"><h3 style="margin:0">${esc(p)}</h3>${cur ? (() => { const end = endTime(cur), left = end - Date.now(), pc = +cur.horas ? clamp((Date.now() - cur.inicio) / (end - cur.inicio), 0, 1) : 0; return `<div style="margin:8px 0"><b>Imprimiendo:</b> ${esc(cur.producto)} <small>(${esc(cur.cliente)})</small><div class="bar"><i style="width:${pc * 100}%;background:#3a86ff"></i></div><small>${+cur.horas ? (left > 0 ? `Termina a las ${new Date(end).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })} · faltan ${hm(left)}` : '<b style="color:#2a9d8f">Ya debería haber terminado</b>') : 'Sin horas estimadas'}</small><div style="margin-top:6px"><button class="btn acc sm" data-hdone="${cur.id}">✔ Terminó</button> <button class="btn ghost sm" data-hstop="${cur.id}">✖ Falló / cancelar</button></div></div>`; })() : '<p class="note">Libre.</p>'}
        ${q.length ? `<small style="color:var(--muted);font-weight:700">En cola para esta impresora</small>${q.map(o => card(o, `<div style="margin-top:4px"><button class="btn ghost sm" data-hgo="${o.id}" data-pr="${esc(p)}">▶ Empezar</button></div>`)).join('')}` : ''}</div>`; }).join('')}</div>
    <div class="qgrid" style="grid-template-columns:1fr 1fr;margin-top:18px">
      <div class="box"><h3>Para imprimir (${toPrint.length})</h3><p class="sub">Ordenado por fecha de entrega. Elige la impresora y toca ▶.</p>${toPrint.map(o => card(o, `<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><select data-hpr="${o.id}" style="border:1px solid var(--line);border-radius:8px;padding:3px">${prs.map(p => `<option${p === (o.impresora || prs[0]) ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select><input type="number" step="0.5" data-hh="${o.id}" value="${o.horas || ''}" placeholder="horas" style="width:64px;border:1px solid var(--line);border-radius:8px;padding:3px"><button class="btn ghost sm" data-hgo="${o.id}">▶ Empezar</button>${tieneArchivos(o) ? `<button class="btn ghost sm" data-hzip="${o.id}">⬇</button>` : ''}</div>`)).join('') || '<p class="note">Nada pendiente de imprimir 🎉</p>'}</div>
      <div class="box"><h3>Terminando (${enProceso.length})</h3><p class="sub">Impresos: falta post-proceso, chip, tarjeta o empaque.</p>${enProceso.map(o => card(o)).join('') || '<p class="note">Nada en esta etapa.</p>'}
        <h3 style="margin-top:16px">Listos para entregar (${listos.length})</h3>${listos.map(o => card(o, `<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap">${!stepDone(o, 'avisado') ? `<button class="btn acc sm" data-hwa="${o.id}">💬 Avisar</button>` : '<small>✔ avisado</small>'}<button class="btn ghost sm" data-hrem="${o.id}">🧾 Remito</button><button class="btn ghost sm" data-hdel="${o.id}">✅ Entregado</button></div>`)).join('') || '<p class="note">Nada listo todavía.</p>'}</div></div>`;
  const H = $('#hoy'), find = id => ordersAll().find(o => o.id === id);
  H.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => openSteps(b.dataset.hs));
  H.querySelectorAll('[data-hpr]').forEach(s => s.onchange = () => { const o = find(s.dataset.hpr); o.impresora = s.value; saveOrder(o); });
  H.querySelectorAll('[data-hh]').forEach(i => i.onchange = () => { const o = find(i.dataset.hh); o.horas = +i.value || 0; saveOrder(o); });
  H.querySelectorAll('[data-hgo]').forEach(b => b.onclick = () => { const o = find(b.dataset.hgo); startPrint(o.id, b.dataset.pr || H.querySelector(`[data-hpr="${o.id}"]`)?.value || o.impresora || prs[0]); });
  H.querySelectorAll('[data-hdone]').forEach(b => b.onclick = () => markPrinted(find(b.dataset.hdone)));
  H.querySelectorAll('[data-hstop]').forEach(b => b.onclick = async () => { const o = find(b.dataset.hstop); const r = await formDialog('Impresión fallida o cancelada', [{ k: 'g', label: 'Gramos desperdiciados (se descuentan del carrete que elijas después; 0 = nada)', t: 'num', v: 0 }, { k: 'nota', label: 'Qué pasó (queda en las notas)' }]); if (!r) return; o.inicio = 0; o.estado = 'pendiente'; o.fallas = (+o.fallas || 0) + 1; if (r.nota) o.notas = [o.notas, '⚠ Falla: ' + r.nota].filter(Boolean).join(' · '); if (r.g > 0) { const og = o.gramos; o.gramos = r.g; await askFilament(o); o.gramos = og; o.spool = undefined; } saveOrder(o); });
  H.querySelectorAll('[data-hzip]').forEach(b => b.onclick = () => { const o = find(b.dataset.hzip); orderZip([o], `${slug(o.cliente)}_${slug(o.producto).slice(0, 24)}.zip`); });
  H.querySelectorAll('[data-hwa]').forEach(b => b.onclick = () => { const o = find(b.dataset.hwa); o.pasos = { ...(o.pasos || {}), avisado: today() }; saveOrder(o); openWaMsg(o); });
  H.querySelectorAll('[data-hrem]').forEach(b => b.onclick = () => printRemito(find(b.dataset.hrem)));
  H.querySelectorAll('[data-hdel]').forEach(b => b.onclick = () => { const o = find(b.dataset.hdel); if (!confirm(`¿Marcar como entregado el pedido de ${o.cliente}?${(+o.precio || 0) > (+o.sena || 0) ? ` Saldo pendiente: ${money(o.precio - (o.sena || 0))}.` : ''}`)) return; o.estado = 'entregado'; o.entregado = today(); saveOrder(o); });
  $('#hZip').onclick = () => orderZip(toPrint, `para_imprimir_${today()}.zip`);
  $('#hNotif').onclick = async () => { if (!('Notification' in window)) return toast('Este navegador no permite avisos', true); const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Te aviso cuando termine cada impresión ✔ (con el taller abierto)' : 'No diste permiso para los avisos', p !== 'granted'); };
}

/* ---------- Integración con Pedidos, menú y rutas ---------- */
const _renderOrdersW = renderOrders;
renderOrders = function () {
  _renderOrdersW(); const list = ordersAll();
  $('#orders').querySelectorAll('[data-ed]').forEach(b => { const o = list.find(x => x.id === b.dataset.ed); if (!o) return; const [n, tot] = stepProgress(o);
    b.insertAdjacentHTML('beforebegin', `<button class="ibtn" data-ws="${o.id}" title="Pasos del pedido" style="width:auto;padding:0 6px;font-size:12px;font-weight:800;${n === tot ? 'color:#2a9d8f' : ''}">☑ ${n}/${tot}</button>${tieneArchivos(o) ? `<button class="ibtn" data-wz="${o.id}" title="Archivos para imprimir (3MF + hoja de trabajo)">⬇</button>` : ''}<button class="ibtn" data-wr="${o.id}" title="Remito para el paquete">🧾</button>`); });
  $('#orders').querySelectorAll('[data-ws]').forEach(b => b.onclick = () => openSteps(b.dataset.ws));
  $('#orders').querySelectorAll('[data-wz]').forEach(b => b.onclick = () => { const o = list.find(x => x.id === b.dataset.wz); orderZip([o], `${slug(o.cliente)}_${slug(o.producto).slice(0, 24)}.zip`); });
  $('#orders').querySelectorAll('[data-wr]').forEach(b => b.onclick = () => printRemito(list.find(x => x.id === b.dataset.wr)));
  const act = list.filter(o => !['entregado', 'cancelado'].includes(o.estado) && tieneArchivos(o) && !stepDone(o, 'impreso'));
  if (act.length) $('#oNew').insertAdjacentHTML('beforebegin', `<button class="btn ghost" id="oZipAll" title="Un ZIP con los 3MF de todos los pedidos sin imprimir y la hoja de trabajo">⬇ Archivos pendientes (${act.length})</button>`);
  if ($('#oZipAll')) $('#oZipAll').onclick = () => orderZip(act, `para_imprimir_${today()}.zip`);
};
document.querySelector('[data-go="quote"]').insertAdjacentHTML('beforebegin', '<button class="navbtn" data-go="hoy">☀ Hoy</button>');
document.querySelector('[data-go="hoy"]').addEventListener('click', () => location.hash = '#/hoy');
