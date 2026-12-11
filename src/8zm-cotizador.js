
/* ============================== COTIZADOR COMPLETO ==============================
   Presupuestos con varias líneas (manual, catálogo, archivo STL/3MF o el diseño abierto),
   costos reales por carrete, impresora e insumos, condiciones del pedido, entrega estimada,
   PDF / WhatsApp, guardar, convertir en pedidos, precio al catálogo e historial. */
const COT_DEF = { hoursDay: 10, designRate: PESOS_REF.designRate, payFee: 0, roundTo: PESOS_REF.roundTo, validez: 15, senaPct: 50, purgePct: 0 };
const cotCfg = () => Object.assign(quoteDefaults(), COT_DEF, store.get('quote') || {});
const cotMargenPropio = (c = COT) => c && c.margen !== undefined && c.margen !== null && c.margen !== '' && isFinite(+c.margen);
const cotCfgDe = (c = COT) => { const q = cotCfg(); if (c && c.costos) for (const [k, v] of Object.entries(c.costos)) if (v !== '' && isFinite(+v)) q[k] = +v; if (cotMargenPropio(c)) q.margin = +c.margen; return q; }; // costos y ganancia de este presupuesto, o los de Mis costos
const COT_EDIT = [['kgPrice', 'Filamento', '/kg', 100], ['kwh', 'Luz', '/kWh', 1], ['printer', 'Impresora', '', 10000], ['rate', 'Tu tarifa', '/hora', 100], ['labor', 'Mano de obra', 'min por pieza', 1], ['pack', 'Empaque', 'por pieza', 10], ['fail', 'Fallos', '%', 1]];
const cotNueva = () => ({ num: '', cliente: '', contacto: '', notas: '', desc: 0, envio: 0, pago: 'efectivo', lineas: [], creado: today() });
let COT = store.get('cotizacion') || cotNueva();
let cotTab = 'nuevo';
const cotGuardarBorrador = () => store.set('cotizacion', COT);
const cotLinea = o => ({ id: uid(), tipo: 'manual', nombre: 'Pieza', cant: 1, gramos: 0, horas: 0, mins: 0, medido: false, spool: '', impresora: '', cambios: 0, insumos: [], postMin: 0, diseno: 0, precioFijo: 0, notas: '', ...o });

function cotSpool(id) { return (store.get('spools') || []).find(s => s.id === id) || null; }
function cotImpresoras() { return (store.get('impresoras') || []).filter(p => p.estado !== 'baja'); }
function cotKg(l, q) { const s = cotSpool(l.spool); return s && +s.precio > 0 && +s.total > 0 ? s.precio / (s.total / 1000) : q.kgPrice; }

const b3dHorasTxt = h => { const t = Math.round(h * 60); return t < 60 ? t + ' min' : Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + (t % 60) + ' min' : ''); };
/* --- cálculo de una línea (por unidad) --- */
function cotCalcLinea(l, q) {
  const pp = printProfile(), v = x => +x || 0, n = Math.max(1, Math.round(v(l.cant))), div = l.total ? n : 1; // «total»: gramos y tiempo de toda la tanda
  const g0 = v(l.gramos) / div, h0 = (v(l.horas) + v(l.mins) / 60) / div;
  const purga = v(l.cambios) * v(pp.purge) + g0 * v(q.purgePct) / 100;
  const g = g0 + purga, h = h0 + v(l.cambios) * v(pp.swap) / 3600;
  const imp = cotImpresoras().find(p => p.id === l.impresora), precioImp = imp && +imp.precio > 0 ? +imp.precio : v(q.printer);
  const mat = g / 1000 * cotKg(l, q), elec = v(pp.watts) / 1000 * h * v(q.kwh), dep = precioImp / Math.max(1, v(q.life)) * h * (1 + v(q.maint) / 100);
  const fallos = (mat + elec + dep) * v(q.fail) / 100;
  const insumos = (l.insumos || []).reduce((a, x) => { const i = (store.get('insumos') || []).find(y => y.id === x.id); return a + (i ? v(i.costo) * v(x.cant) : 0); }, 0);
  const labor = (v(q.labor) + v(l.postMin)) / 60 * v(q.rate), empaque = v(q.pack) + v(q.post);
  const costo = mat + elec + dep + fallos + labor + insumos + empaque;
  const calculado = costo * (1 + v(q.margin) / 100), unit = v(l.precioFijo) > 0 ? v(l.precioFijo) : calculado;
  const diseno = v(l.diseno) * v(q.designRate);
  return { n, g, h, mat, elec, dep, fallos, labor, insumos, empaque, costo, calculado, unit, diseno, total: unit * n + diseno, costoTotal: costo * n, fijo: v(l.precioFijo) > 0 };
}
/* --- cálculo del presupuesto --- */
function cotCalc(c = COT) {
  const q = cotCfgDe(c), L = c.lineas.map(l => ({ l, r: cotCalcLinea(l, q) }));
  const unidades = L.reduce((a, x) => a + x.r.n, 0), sub = L.reduce((a, x) => a + x.r.total, 0);
  const tiers = (store.get('catalogTiers') || '').split(',').map(t => t.split(':').map(Number)).filter(t => t[0] > 0 && t[1] > 0);
  let pctCant = 0; for (const t of tiers) if (unidades >= t[0]) pctCant = Math.max(pctCant, t[1]);
  const pctDesc = Math.max(pctCant, +c.desc || 0), desc = sub * pctDesc / 100, base = sub - desc + (+c.envio || 0);
  const fee = c.pago === 'tarjeta' || c.pago === 'mercadopago' ? base * (+q.payFee || 0) / 100 : 0;
  const imp = (base + fee) * (+q.tax || 0) / 100;
  let total = base + fee + imp; const r = +q.roundTo || 0; if (r > 0) total = Math.ceil(total / r) * r;
  const costo = L.reduce((a, x) => a + x.r.costoTotal, 0), horas = L.reduce((a, x) => a + x.r.h * x.r.n, 0), gramos = L.reduce((a, x) => a + x.r.g * x.r.n, 0);
  const ganancia = total - imp - fee - (+c.envio || 0) - costo, sena = Math.round(total * (+q.senaPct || 0) / 100);
  return { q, L, unidades, sub, pctDesc, pctCant, desc, fee, imp, total, costo, horas, gramos, ganancia, margen: total ? ganancia / total * 100 : 0, porHora: horas ? ganancia / horas : 0, sena };
}
/* --- entrega estimada: cola actual + este trabajo, repartido entre impresoras activas --- */
function cotEntrega(horas) {
  const q = cotCfg(), activas = Math.max(1, cotImpresoras().filter(p => p.estado === 'activa').length || 1);
  const cola = (store.get('orders') || []).filter(o => ['pendiente', 'imprimiendo'].includes(o.estado)).reduce((a, o) => a + (+o.horas || 0), 0);
  const dias = Math.max(1, Math.ceil((cola + horas) / (activas * Math.max(1, +q.hoursDay || 8))) + 1); // +1 día de terminación y empaque
  const d = new Date(); let k = 0; while (k < dias) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) k++; } // sin domingos
  return { dias, cola, fecha: ymdLocal(d) };
}
/* --- filamento por carrete vs stock --- */
function cotFilamento(L) {
  const m = new Map();
  for (const { l, r } of L) { const k = l.spool || '_'; m.set(k, (m.get(k) || 0) + r.g * r.n); }
  return [...m].map(([id, g]) => { const s = cotSpool(id); return { nombre: s ? `${s.material} ${s.marca || ''} ${s.nombre || ''}`.replace(/\s+/g, ' ').trim() : 'Filamento genérico', g, resto: s ? +s.resto || 0 : null, color: s ? s.color : '#999' }; });
}

/* --- interfaz --- */
renderQuote = function () {
  const P = $('#quote'), guardados = store.get('cotizaciones') || [];
  P.innerHTML = `<div class="hero"><div><h1>💲 Cotizador</h1><p>Armá presupuestos con varios productos, costos reales de tus carretes, impresoras e insumos, y convertilos en pedidos.</p></div>
    <div class="cot-tabs"><button class="chip${cotTab === 'nuevo' ? ' on' : ''}" data-ctab="nuevo">🧾 Presupuesto</button><button class="chip${cotTab === 'historial' ? ' on' : ''}" data-ctab="historial">📚 Guardados (${guardados.length})</button><button class="chip${cotTab === 'costos' ? ' on' : ''}" data-ctab="costos">⚙️ Mis costos</button></div></div>
    <div id="cotBody"></div>`;
  P.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => { cotTab = b.dataset.ctab; renderQuote(); });
  if (cotTab === 'historial') return cotHistorial();
  if (cotTab === 'costos') return cotCostos();
  cotEditor();
};

function cotEditor() {
  const B = $('#cotBody'), spools = store.get('spools') || [], ins = store.get('insumos') || [], prn = cotImpresoras(), q = cotCfg();
  const clientes = [...new Set((store.get('orders') || []).map(o => o.cliente).filter(Boolean))].sort();
  const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  const N = (l, k, label, step = 1, suf = '') => `<div class="fld"><label class="l">${label}${suf ? ` <em>${suf}</em>` : ''}</label><input type="number" min="0" step="${step}" data-lid="${l.id}" data-lk="${k}" value="${+l[k] || 0}"></div>`;
  const linea = (l, i) => `<div class="box cot-l" data-l="${l.id}">
      <div class="cot-lh"><b>${i + 1}.</b><input class="cot-nom" data-lid="${l.id}" data-lk="nombre" value="${esc(l.nombre)}"><small class="cot-tipo">${{ manual: '✏️ manual', catalogo: '🛍 catálogo', archivo: '📐 archivo', diseno: '🧩 diseño' }[l.tipo] || ''}</small>
        <button class="ibtn" data-lpub="${l.id}" title="Publicación para Mercado Libre">📝</button><button class="ibtn" data-ldup="${l.id}" title="Duplicar">⧉</button><button class="ibtn" data-ldel="${l.id}" title="Quitar">🗑</button></div>
      <div class="cot-modo"><span>Gramos y tiempo de impresión:</span><label><input type="radio" name="cm_${l.id}" data-lmodo="${l.id}" value=""${l.total ? '' : ' checked'}> de cada pieza</label><label><input type="radio" name="cm_${l.id}" data-lmodo="${l.id}" value="1"${l.total ? ' checked' : ''}> total de la impresión <small>(todas las piezas, como lo da el laminador)</small></label></div>
      <div class="cot-g4">${N(l, 'cant', 'Cantidad')}${N(l, 'gramos', 'Filamento', 1, l.total ? 'g en total' : 'g c/u')}${N(l, 'horas', 'Tiempo', 1, l.total ? 'h en total' : 'h c/u')}${N(l, 'mins', '&nbsp;', 1, 'min')}</div>
      <div class="cot-g3"><div class="fld"><label class="l">Carrete</label><select data-lid="${l.id}" data-lk="spool">${opt('', 'Genérico (precio de 🧮 Costos)', !l.spool)}${spools.map(s => opt(s.id, `${s.material} ${s.marca || ''} ${s.nombre || ''} · ${Math.round(+s.resto || 0)} g`.replace(/\s+/g, ' '), s.id === l.spool)).join('')}</select></div>
        <div class="fld"><label class="l">Impresora</label><select data-lid="${l.id}" data-lk="impresora">${opt('', 'Según mis costos', !l.impresora)}${prn.map(p => opt(p.id, p.nombre + (+p.precio ? '' : ' (sin precio)'), p.id === l.impresora)).join('')}</select></div>
        ${N(l, 'cambios', 'Cambios de color', 1, 'por pieza')}</div>
      <details class="cot-mas"${(l.insumos || []).length || +l.postMin || +l.diseno || +l.precioFijo ? ' open' : ''}><summary>Insumos, terminación, diseño y precio fijo</summary>
        <div class="cot-ins">${(l.insumos || []).map((x, k) => `<div class="cot-insr"><select data-ins="${l.id}" data-k="${k}">${ins.map(i => opt(i.id, `${i.nombre} (${money(i.costo)})`, i.id === x.id)).join('')}</select><input type="number" min="0" step="1" data-insc="${l.id}" data-k="${k}" value="${+x.cant || 1}" title="Por pieza"><button class="ibtn" data-insd="${l.id}" data-k="${k}">✕</button></div>`).join('')}
          ${ins.length ? `<button class="btn ghost sm" data-insa="${l.id}">＋ Insumo por pieza</button>` : '<p class="note">Cargá tus insumos (argollas, imanes, NFC, cajas) en <a href="#/admin/insumos">Administración → Insumos</a> para sumarlos acá.</p>'}</div>
        <div class="cot-g3">${N(l, 'postMin', 'Terminación extra', 1, 'min por pieza')}${N(l, 'diseno', 'Diseño a medida', 0.25, 'h, una vez')}${N(l, 'precioFijo', 'Precio fijo por unidad', 1, Settings.currency)}</div>
        ${l.origen ? `<p class="note">Producto del catálogo. ${+l.precioFijo ? 'Usa su precio de catálogo.' : 'Sin precio en el catálogo: se calcula con los costos.'}</p>` : ''}</details>
      <div class="cot-lr" id="lr_${l.id}"></div></div>`;
  B.innerHTML = `<div class="qgrid cot">
    <div>
      <div class="box"><h3>Cliente y condiciones</h3>
        <div class="two"><div class="fld"><label class="l">Cliente</label><input data-ck="cliente" list="cotCli" value="${esc(COT.cliente)}" placeholder="Nombre"><datalist id="cotCli">${clientes.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
          <div class="fld"><label class="l">WhatsApp / contacto</label><input data-ck="contacto" value="${esc(COT.contacto)}" placeholder="11 2345 6789"></div></div>
        <div class="three"><div class="fld"><label class="l">Descuento <em>%</em></label><input type="number" min="0" max="90" data-ck="desc" value="${+COT.desc || 0}"></div>
          <div class="fld"><label class="l">Envío <em>${esc(Settings.currency)}</em></label><input type="number" min="0" data-ck="envio" value="${+COT.envio || 0}"></div>
          <div class="fld"><label class="l">Forma de pago</label><select data-ck="pago">${[['efectivo', 'Efectivo / transferencia'], ['mercadopago', 'Mercado Pago'], ['tarjeta', 'Tarjeta']].map(([v, t]) => opt(v, t, COT.pago === v)).join('')}</select></div></div>
        <div class="cot-gan"><div class="fld"><label class="l">Ganancia de este presupuesto <em>%</em></label><input type="number" min="0" max="1000" step="1" data-ck="margen" value="${cotMargenPropio() ? +COT.margen : ''}" placeholder="${+q.margin || 0}"></div>
          <div class="cot-ganb">${[30, 50, 80, 100, 150].map(p => `<button type="button" class="chip${cotMargenPropio() && +COT.margen === p ? ' on' : ''}" data-cgan="${p}">${p}%</button>`).join('')}<button type="button" class="chip${cotMargenPropio() ? '' : ' on'}" data-cgan="">La de Mis costos (${+q.margin || 0}%)</button></div></div>
        <div class="fld"><label class="l">Notas para el cliente</label><textarea data-ck="notas" rows="2" placeholder="Colores, fecha del evento, aclaraciones…">${esc(COT.notas)}</textarea></div>
      </div>
      <details class="box cot-cst"${COT.costos && Object.keys(COT.costos).length ? ' open' : ''}><summary><b>🧮 Costos de este presupuesto</b> <small>${COT.costos && Object.keys(COT.costos).length ? 'cambiados acá' : 'los de Mis costos'} · tocá para editarlos</small></summary>
        <p class="sub">Cambialos y el precio se recalcula al instante. Solo afectan este presupuesto, salvo que los guardes como Mis costos.</p>
        <div class="cot-cstg">${COT_EDIT.map(([k, n, u, st]) => { const own = COT.costos && COT.costos[k] !== undefined; return `<div class="fld${own ? ' own' : ''}"><label class="l">${n} <em>${u.startsWith('/') || u === '' ? esc(Settings.currency) + u : u}</em></label><input type="number" min="0" step="${st}" data-cst="${k}" value="${own ? +COT.costos[k] : +q[k] || 0}"></div>`; }).join('')}</div>
        <div class="cot-cstb"><button type="button" class="btn ghost sm" data-cstsave>💾 Guardar como Mis costos</button><button type="button" class="btn ghost sm" data-cstreset>↺ Volver a Mis costos</button></div></details>
      <div class="cot-add">
        <button class="btn" id="cotAddM">＋ Pieza manual</button><button class="btn ghost" id="cotAddC">🛍 Del catálogo</button>
        <label class="btn ghost" style="cursor:pointer">📐 Desde STL / 3MF / OBJ / G-code<input type="file" id="cotAddF" accept=".stl,.3mf,.obj,.gcode,.gco,.g,.bgcode" multiple hidden></label>
        ${S.tool && S.parts && S.parts.length ? `<button class="btn ghost" id="cotAddD">🧩 Lo que estás diseñando</button>` : ''}
      </div>
      ${COT.lineas.length ? COT.lineas.map(linea).join('') : '<div class="box" style="text-align:center;color:var(--muted)">Sumá productos con los botones de arriba: una pieza manual, algo de tu catálogo o un archivo STL/3MF.</div>'}
    </div>
    <div class="box cot-res" id="cotRes"></div></div>`;
  const redraw = () => { cotGuardarBorrador(); cotResumen(); };
  B.oninput = B.onchange = e => {
    const t = e.target;
    if (t.dataset.cst) { COT.costos = COT.costos || {}; if (t.value === '') delete COT.costos[t.dataset.cst]; else COT.costos[t.dataset.cst] = +t.value; t.closest('.fld').classList.add('own'); const sm = B.querySelector('.cot-cst summary small'); if (sm) sm.textContent = 'cambiados acá · tocá para editarlos'; return redraw(); }
    if (t.dataset.ck === 'margen') { if (t.value === '') delete COT.margen; else COT.margen = +t.value; B.querySelectorAll('[data-cgan]').forEach(b => b.classList.toggle('on', b.dataset.cgan === (t.value === '' ? '' : String(+t.value)))); return redraw(); }
    if (t.dataset.ck) { COT[t.dataset.ck] = t.type === 'number' ? +t.value : t.value; if (t.dataset.ck === 'cliente' && !COT.contacto) { const o = (store.get('orders') || []).filter(x => x.cliente === t.value && x.contacto).pop(); if (o) { COT.contacto = o.contacto; const c = B.querySelector('[data-ck=contacto]'); if (c) c.value = o.contacto; } } return redraw(); }
    if (t.dataset.lid) { const l = COT.lineas.find(x => x.id === t.dataset.lid); if (!l) return; l[t.dataset.lk] = t.type === 'number' ? +t.value : t.value; if (['gramos', 'horas', 'mins'].includes(t.dataset.lk) && (+l.gramos > 0) && (+l.horas > 0 || +l.mins > 0)) l.medido = true; return redraw(); }
    if (t.dataset.lmodo) { const l = COT.lineas.find(x => x.id === t.dataset.lmodo); if (!l) return; l.total = !!t.value; cotGuardarBorrador(); return cotEditor(); }
    if (t.dataset.ins) { const l = COT.lineas.find(x => x.id === t.dataset.ins); l.insumos[+t.dataset.k].id = t.value; return redraw(); }
    if (t.dataset.insc) { const l = COT.lineas.find(x => x.id === t.dataset.insc); l.insumos[+t.dataset.k].cant = +t.value; return redraw(); }
  };
  B.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.cstsave !== undefined) { if (!COT.costos || !Object.keys(COT.costos).length) return toast('No cambiaste ningún costo en este presupuesto'); const cur = Object.assign({}, store.get('quote') || {}, COT.costos); store.set('quote', cur); delete COT.costos; cotGuardarBorrador(); toast('💾 Guardados en Mis costos: se usan en los presupuestos nuevos'); return cotEditor(); }
    if (d.cstreset !== undefined) { delete COT.costos; cotGuardarBorrador(); toast('↺ Volvió a usar Mis costos'); return cotEditor(); }
    if (d.cgan !== undefined) { if (d.cgan === '') delete COT.margen; else COT.margen = +d.cgan; const i = B.querySelector('[data-ck=margen]'); if (i) i.value = d.cgan; B.querySelectorAll('[data-cgan]').forEach(b => b.classList.toggle('on', b === t)); return redraw(); }
    if (d.ldel) { COT.lineas = COT.lineas.filter(x => x.id !== d.ldel); cotGuardarBorrador(); return cotEditor(); }
    if (d.ldup) { const i = COT.lineas.findIndex(x => x.id === d.ldup); COT.lineas.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(COT.lineas[i])), id: uid() }); cotGuardarBorrador(); return cotEditor(); }
    if (d.insa) { const l = COT.lineas.find(x => x.id === d.insa); const i0 = (store.get('insumos') || [])[0]; if (i0) (l.insumos = l.insumos || []).push({ id: i0.id, cant: 1 }); cotGuardarBorrador(); return cotEditor(); }
    if (d.insd) { const l = COT.lineas.find(x => x.id === d.insd); l.insumos.splice(+d.k, 1); cotGuardarBorrador(); return cotEditor(); }
  };
  $('#cotAddM').onclick = () => { COT.lineas.push(cotLinea({ nombre: 'Pieza ' + (COT.lineas.length + 1) })); cotGuardarBorrador(); cotEditor(); };
  $('#cotAddC').onclick = cotDesdeCatalogo;
  $('#cotAddF').onchange = async e => { for (const f of e.target.files) { try { COT.lineas.push(await cotDesdeArchivo(f)); } catch (er) { toast(f.name + ': ' + er.message, true); } } cotGuardarBorrador(); cotEditor(); };
  if ($('#cotAddD')) $('#cotAddD').onclick = () => { const est = estimate(); if (!est) return; const h = est.hours; COT.lineas.push(cotLinea({ tipo: 'diseno', medido: true, nombre: S.tool.name, gramos: Math.round(est.grams), horas: Math.floor(h), mins: Math.round((h % 1) * 60), cambios: est.changes || 0, notas: shareLink ? shareLink() : '' })); cotGuardarBorrador(); cotEditor(); };
  cotResumen();
  orcaListo().then(ok => { const i = $('#cotAddF'); if (ok && i && i.parentElement.firstChild.nodeType === 3) i.parentElement.firstChild.textContent = '📐 STL / 3MF · laminar con Orca'; });
}

function cotResumen() {
  const R = $('#cotRes'); if (!R) return; const c = cotCalc(), q = c.q, ent = cotEntrega(c.horas), fil = cotFilamento(c.L);
  for (const { l, r } of c.L) { const el = $('#lr_' + l.id); if (el) el.innerHTML = `<span>${r.n} × <b>${money(r.unit)}</b>${r.fijo ? ' <small>(precio fijo)</small>' : ''}${r.diseno ? ` + diseño ${money(r.diseno)}` : ''}</span><span>Costo ${money(r.costo)} c/u · <b>${money(r.total)}</b></span><span class="cot-cu">Por pieza: filamento ${money(r.mat)} · luz ${money(r.elec)} · máquina ${money(r.dep)} · fallos ${money(r.fallos)} · mano de obra ${money(r.labor)}${r.insumos ? ' · insumos ' + money(r.insumos) : ''} · empaque ${money(r.empaque)}</span>${l.total && r.n > 1 ? `<span class="cot-cu">≈ ${Math.round(r.g)} g y ${b3dHorasTxt(r.h)} por pieza</span>` : ''}${!l.medido ? `<span class="cot-alerta">⚠ Completá gramos y tiempo (los da tu laminador) para que ${r.fijo ? 'el costo sea real' : 'el costo y el precio sean reales'}</span>` : r.fijo && r.calculado > r.unit ? `<span class="cot-alerta">⚠ El precio fijo está por debajo del calculado (${money(r.calculado)})</span>` : ''}`; }
  const fila = (a, b, cls = '') => `<div class="res-row ${cls}"><span>${a}</span><span>${b}</span></div>`;
  R.innerHTML = `<h3>${esc(COT.cliente || 'Presupuesto')}</h3><p class="sub">${c.unidades} pieza${c.unidades === 1 ? '' : 's'} · ${COT.lineas.length} producto${COT.lineas.length === 1 ? '' : 's'} · ganancia ${+q.margin || 0}%${cotMargenPropio() ? ' (de este presupuesto)' : ''}</p>
    <div class="price-big">${money(c.total)}</div>
    ${fila('Subtotal', money(c.sub))}
    ${c.desc ? fila(`Descuento ${c.pctDesc}%${c.pctCant && c.pctCant >= (+COT.desc || 0) ? ' (por cantidad)' : ''}`, '− ' + money(c.desc)) : ''}
    ${+COT.envio ? fila('Envío', money(COT.envio)) : ''}
    ${c.fee ? fila(`Recargo ${COT.pago === 'tarjeta' ? 'tarjeta' : 'Mercado Pago'} (${q.payFee}%)`, money(c.fee)) : ''}
    ${c.imp ? fila(`Impuestos (${q.tax}%)`, money(c.imp)) : ''}
    ${fila('<b>Total</b>', `<b>${money(c.total)}</b>`, 'tot')}
    ${c.total ? fila(`Seña (${q.senaPct}%)`, money(c.sena)) + fila('Saldo a la entrega', money(c.total - c.sena)) : ''}
    <div class="cot-kpis"><div><small>Costo</small><b>${money(c.costo)}</b></div><div><small>Ganancia</small><b style="color:${c.ganancia >= 0 ? 'var(--ok)' : '#c0392b'}">${money(c.ganancia)}</b></div><div><small>Margen real</small><b>${c.margen.toFixed(0)}%</b></div><div><small>Por hora de máquina</small><b>${money(c.porHora)}</b></div></div>
    <p class="note">🖨 ${c.horas.toFixed(1).replace('.', ',')} h de máquina · 🧵 ${Math.round(c.gramos)} g · 📅 entrega estimada <b>${new Date(ent.fecha + 'T12:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}</b> (${ent.dias} días hábiles, con ${ent.cola.toFixed(0)} h en cola)</p>
    ${fil.map(f => `<div class="cot-fil"><i style="background:${esc(f.color || '#999')}"></i><span>${esc(f.nombre)}</span><b>${Math.round(f.g)} g</b>${f.resto !== null && f.g > f.resto ? `<em>⚠ quedan ${Math.round(f.resto)} g</em>` : ''}</div>`).join('')}
    <button class="btn acc cot-w" id="cotPdf">📄 Presupuesto en PDF</button>
    <div class="cot-acc"><button class="btn ghost" id="cotWa">💬 WhatsApp</button><button class="btn ghost" id="cotCopy">📋 Copiar</button><button class="btn ghost" id="cotSave">💾 Guardar</button><button class="btn ghost" id="cotOrd">✅ Pasar a pedidos</button></div>
    ${c.L.some(x => x.l.origen) ? '<button class="btn ghost cot-w" id="cotCat">🛍 Poner estos precios en el catálogo</button>' : ''}
    <button class="btn ghost cot-w" id="cotNew" style="margin-top:6px">🧾 Empezar uno nuevo</button>`;
  const vacio = () => { if (!COT.lineas.length) { toast('Sumá al menos un producto', true); return true; } };
  $('#cotPdf').onclick = () => { if (!vacio()) cotPDF(); };
  $('#cotCopy').onclick = () => { if (!vacio()) navigator.clipboard.writeText(cotTexto()).then(() => toast('Presupuesto copiado ✔')); };
  $('#cotWa').onclick = () => { if (vacio()) return; const tel = String(COT.contacto || '').replace(/\D/g, ''); window.open('https://wa.me/' + (tel ? (tel.length <= 10 ? '549' + tel : tel) : '') + '?text=' + encodeURIComponent(cotTexto()), '_blank'); cotGuardar('enviado'); };
  $('#cotSave').onclick = () => { if (!vacio()) { cotGuardar(); toast('Presupuesto guardado ✔'); renderQuote(); } };
  $('#cotOrd').onclick = () => { if (!vacio()) cotAPedidos(); };
  if ($('#cotCat')) $('#cotCat').onclick = cotAlCatalogo;
  $('#cotNew').onclick = () => { if (COT.lineas.length && !confirm('¿Empezar un presupuesto nuevo? El actual se guarda en «Guardados».')) return; if (COT.lineas.length) cotGuardar(); COT = cotNueva(); cotGuardarBorrador(); renderQuote(); };
}

/* --- fuentes de líneas --- */
function cotDesdeCatalogo() {
  const cat = store.get('catalog') || [];
  if (!cat.length) return toast('Tu catálogo está vacío: importá los productos en Catálogo y tienda', true);
  const d = $('#formDlg'); $('#formTitle').textContent = '🛍 Del catálogo'; d.returnValue = ''; d.onclose = null;
  $('#formBody').innerHTML = `<input id="cbq" placeholder="Buscar producto…" style="width:100%;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px"><div id="cbl" style="max-height:55vh;overflow:auto;display:grid;gap:6px"></div>`;
  const pinta = () => { const t = $('#cbq').value.trim().toLowerCase(); $('#cbl').innerHTML = cat.filter(p => !t || (p.nombre + ' ' + p.cat).toLowerCase().includes(t)).slice(0, 80).map(p => `<button type="button" class="cot-pick" data-pid="${p.id}">${p.img ? `<img src="${esc(p.img)}" alt="">` : '<span>🛍</span>'}<span><b>${esc(p.nombre)}</b><small>${esc(p.cat || '')}</small></span><em>${+p.precio ? money(p.precio) : 'sin precio'}</em></button>`).join('') || '<p class="note">Sin resultados.</p>'; };
  pinta(); $('#cbq').oninput = pinta; d.showModal(); $('#cbq').focus();
  $('#cbl').onclick = e => { const b = e.target.closest('[data-pid]'); if (!b) return; const p = cat.find(x => x.id === b.dataset.pid); COT.lineas.push(cotLinea({ tipo: 'catalogo', nombre: p.nombre, origen: p.id, precioFijo: +p.precio || 0, gramos: +p.gramos || 0, horas: Math.floor(+p.horas || 0), mins: Math.round(((+p.horas || 0) % 1) * 60), medido: !!(+p.gramos) })); cotGuardarBorrador(); d.close(); cotEditor(); toast('Sumado: ' + p.nombre + (+p.precio ? '' : ' · completá gramos y tiempo')); };
}
function cotUnzip(buf) { // lector mínimo de ZIP (3MF) con inflateSync
  const u = new Uint8Array(buf), dv = new DataView(buf), out = {}; let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('No es un 3MF válido');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) { const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true), name = strFromU8(u.subarray(p + 46, p + 46 + nl));
    const ln = dv.getUint16(off + 26, true), le = dv.getUint16(off + 28, true), data = u.subarray(off + 30 + ln + le, off + 30 + ln + le + csz); out[name] = meth === 0 ? data : inflateSync(data); p += 46 + nl + el + cl; }
  return out;
}
/* G-code laminado: lee los comentarios que dejan Orca, Creality Print, Bambu Studio, PrusaSlicer y Cura */
function cotLeerGcode(txt) {
  const num = s => String(s).split(/[,;]/).reduce((a, v) => a + (parseFloat(v) || 0), 0);
  const dur = s => { let t = 0; for (const m of String(s).matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/gi)) t += +m[1] * { d: 86400, h: 3600, m: 60, s: 1 }[m[2].toLowerCase()]; return t; };
  let g = 0, seg = 0, m;
  if ((m = txt.match(/;\s*total filament weight \[g\]\s*[:=]\s*([^\n]+)/i)) || (m = txt.match(/;\s*filament used \[g\]\s*[:=]\s*([^\n]+)/i))) g = num(m[1]);
  else if ((m = txt.match(/;\s*filament used \[mm\]\s*[:=]\s*([^\n]+)/i))) g = num(m[1]) * 2.405 / 1000 * Settings.density;
  else if ((m = txt.match(/;\s*Filament used:\s*([\d.,\s]+)m/i))) g = num(m[1]) * 2.405 * Settings.density;
  if ((m = txt.match(/;\s*total estimated time\s*[:=]\s*([^;\n]+)/i)) || (m = txt.match(/;\s*estimated printing time[^=:\n]*[:=]\s*([^\n]+)/i)) || (m = txt.match(/;\s*model printing time\s*[:=]\s*([^;\n]+)/i))) seg = dur(m[1]);
  else if ((m = txt.match(/;\s*TIME:\s*(\d+)/))) seg = +m[1];
  let cambios = 0; if ((m = txt.match(/total filament change[^\d\n]*(\d+)/i))) cambios = +m[1];
  else { let prev = null; for (const t of txt.matchAll(/^T(\d+)\b/gm)) { if (prev !== null && t[1] !== prev) cambios++; prev = t[1]; } }
  return { g, seg, cambios };
}
async function cotDesdeGcode(f, txt) {
  const d = cotLeerGcode(txt); if (!(d.g > 0)) throw new Error('El G-code no trae los gramos: laminalo con Orca, Creality Print, Bambu, Prusa o Cura');
  const min = Math.round((d.seg || d.g / Math.max(1, printProfile().gph) * 3600) / 60);
  return cotLinea({ tipo: 'archivo', medido: true, nombre: f.name.replace(/(\.gcode)?\.(gcode|gco|g|bgcode|3mf)$/i, ''), gramos: Math.max(1, Math.round(d.g)), horas: Math.floor(min / 60), mins: min % 60, cambios: d.cambios, notas: `Leído del G-code${d.seg ? '' : ' (tiempo estimado)'}${d.cambios ? ` · ${d.cambios} cambios de color` : ''}` });
}
async function cotDesdeArchivo(f) {
  if (/\.(gcode|gco|g|bgcode)$/i.test(f.name)) { const big = f.size > 2e6, txt = big ? await f.slice(0, 1e6).text() + '\n' + await f.slice(f.size - 1e6).text() : await f.text(); return cotDesdeGcode(f, txt); }
  if (/\.3mf$/i.test(f.name)) { const z = cotUnzip(await f.arrayBuffer()), gk = Object.keys(z).find(k => /\.gcode$/i.test(k)); if (gk) return cotDesdeGcode(f, strFromU8(z[gk])); }
  if (await orcaListo()) { // Snapmaker Orca en esta PC: gramos y tiempo exactos del laminado real
    toast('Laminando ' + f.name + ' con Orca…');
    try { const d = await orcaLaminar(f); if (d.aviso) toast(d.aviso, true); return cotLinea({ tipo: 'archivo', medido: true, nombre: d.nombre, gramos: d.gramos, horas: Math.floor(d.minutos / 60), mins: d.minutos % 60, cambios: d.cambios || 0, notas: `Laminado con Orca · ${d.perfil}${d.colores > 1 ? ` · ${d.colores} colores` : ''}` }); }
    catch (e) { toast(`Orca no pudo con ${f.name}: uso la estimación por volumen`, true); }
  }
  const q = cotCfg(), pp = printProfile(), buf = await f.arrayBuffer(); let cm3 = 0, colores = 1;
  if (/\.stl$/i.test(f.name)) cm3 = Math.abs(signedVolume(parseSTL(buf))) / 1000;
  else if (/\.obj$/i.test(f.name)) { const v = [], txt = new TextDecoder().decode(buf); let vol = 0;
    for (const l of txt.split('\n')) { const t = l.trim().split(/\s+/); if (t[0] === 'v') v.push([+t[1], +t[2], +t[3]]); else if (t[0] === 'f') { const ix = t.slice(1).map(s => { const i = parseInt(s); return i < 0 ? v.length + i : i - 1; }); for (let k = 1; k + 1 < ix.length; k++) { const a = v[ix[0]], b = v[ix[k]], c = v[ix[k + 1]]; if (a && b && c) vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } } }
    cm3 = Math.abs(vol) / 1000; }
  else {
    const z = cotUnzip(buf), model = Object.keys(z).find(k => /\.model$/i.test(k)); if (!model) throw new Error('No encontré el modelo dentro del 3MF');
    const xml = strFromU8(z[model]); const objs = [...xml.matchAll(/<object\b[^>]*>([\s\S]*?)<\/object>/g)]; const ext = new Set(); let pint = false;
    for (const o of objs) { const vs = [...o[1].matchAll(/<vertex x="([-\d.e]+)" y="([-\d.e]+)" z="([-\d.e]+)"/g)].map(m => [+m[1], +m[2], +m[3]]); if (!vs.length) continue;
      let vol = 0; for (const t of o[1].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"[^>]*?(?:paint_color="([^"]*)")?/g)) { const a = vs[+t[1]], b = vs[+t[2]], c = vs[+t[3]]; vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; if (t[4]) pint = true; }
      cm3 += Math.abs(vol) / 1000; }
    const cfg = Object.keys(z).find(k => /model_settings\.config$/i.test(k)); if (cfg) for (const m of strFromU8(z[cfg]).matchAll(/key="extruder" value="(\d+)"/g)) ext.add('e' + m[1]);
    const ps = Object.keys(z).find(k => /project_settings\.config$/i.test(k)); let cols = []; try { cols = ps ? JSON.parse(strFromU8(z[ps])).filament_colour || [] : []; } catch { } // lo pintado guarda códigos, no colores
    colores = Math.max(1, pint && cols.length ? new Set(cols.map(c => String(c).toUpperCase())).size : ext.size);
  }
  if (!(cm3 > 0)) throw new Error('No pude calcular el volumen');
  const g = Math.max(1, Math.round(cm3 * Settings.density * q.fill / 100)), h = g / Math.max(1, pp.gph);
  return cotLinea({ tipo: 'archivo', medido: true, nombre: f.name.replace(/\.(stl|3mf|obj)$/i, ''), gramos: g, horas: Math.floor(h), mins: Math.round((h % 1) * 60), cambios: colores > 1 ? (colores - 1) * 20 : 0, notas: `${cm3.toFixed(1)} cm³${colores > 1 ? ` · ${colores} colores` : ''}` });
}

/* --- salidas --- */
function cotNumero() { if (!COT.num) { const n = (+store.get('cotSeq') || 0) + 1; store.set('cotSeq', n); COT.num = 'P-' + String(n).padStart(4, '0'); cotGuardarBorrador(); } return COT.num; }
function cotTexto() {
  const c = cotCalc(), ent = cotEntrega(c.horas);
  return `*${Settings.brand} · Presupuesto ${cotNumero()}*${COT.cliente ? '\nPara: ' + COT.cliente : ''}\n\n` + c.L.map(({ l, r }) => `• ${r.n} × ${l.nombre} — ${money(r.unit)}${r.diseno ? ` (+ diseño ${money(r.diseno)})` : ''}`).join('\n') +
    (c.desc ? `\nDescuento ${c.pctDesc}%: − ${money(c.desc)}` : '') + (+COT.envio ? `\nEnvío: ${money(COT.envio)}` : '') + (c.fee ? `\nRecargo por forma de pago: ${money(c.fee)}` : '') + (c.imp ? `\nImpuestos: ${money(c.imp)}` : '') +
    `\n*Total: ${money(c.total)}*\nSeña para empezar: ${money(c.sena)}\nEntrega estimada: ${new Date(ent.fecha + 'T12:00').toLocaleDateString('es', { day: 'numeric', month: 'long' })}` + (COT.notas ? `\n\n${COT.notas}` : '') + `\n\nVálido por ${c.q.validez} días.`;
}
function cotPDF() {
  const c = cotCalc(), ent = cotEntrega(c.horas), num = cotNumero(), hoy = new Date(), venc = new Date(Date.now() + c.q.validez * 864e5), f = x => x.toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' });
  printDoc('Presupuesto ' + num, 'A4', `.pg{padding:46px 50px}.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #ff6a3d;padding-bottom:16px}.hd img{max-height:64px}.hd h1{margin:0;font-size:26px}.mut{color:#6b7080;font-size:13px}
    table{width:100%;border-collapse:collapse;margin:22px 0}th{text-align:left;font-size:12px;color:#6b7080;border-bottom:1px solid #ddd;padding:8px 6px}td{padding:10px 6px;border-bottom:1px solid #eee;font-size:14px}td.n{text-align:right;white-space:nowrap}
    .tot{margin-left:auto;width:300px}.tot div{display:flex;justify-content:space-between;padding:5px 0;font-size:14px}.tot .big{font-size:20px;font-weight:800;border-top:2px solid #1d1f2b;margin-top:6px;padding-top:10px}.box{background:#f6f7fa;border-radius:12px;padding:14px 16px;margin-top:20px;font-size:13px;line-height:1.6}`,
    `<div class="pg"><div class="hd"><div>${Settings.logo ? `<img src="${Settings.logo}"><br>` : ''}<b style="font-size:18px">${esc(Settings.brand)}</b><div class="mut">${Settings.wa ? 'WhatsApp ' + esc(Settings.wa) : ''}${Settings.ig ? ' · ' + esc(Settings.ig) : ''}</div></div>
      <div style="text-align:right"><h1>Presupuesto</h1><div class="mut">N.º ${num}<br>Fecha: ${f(hoy)}<br>Válido hasta: ${f(venc)}</div></div></div>
      ${COT.cliente ? `<p style="margin:18px 0 0"><b>Cliente:</b> ${esc(COT.cliente)}${COT.contacto ? ' · ' + esc(COT.contacto) : ''}</p>` : ''}
      <table><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio unitario</th><th class="n">Importe</th></tr>${c.L.map(({ l, r }) => `<tr><td>${esc(l.nombre)}${r.diseno ? `<div class="mut">Incluye diseño a medida: ${money(r.diseno)}</div>` : ''}</td><td class="n">${r.n}</td><td class="n">${money(r.unit)}</td><td class="n">${money(r.total)}</td></tr>`).join('')}</table>
      <div class="tot"><div><span>Subtotal</span><span>${money(c.sub)}</span></div>${c.desc ? `<div><span>Descuento ${c.pctDesc}%</span><span>− ${money(c.desc)}</span></div>` : ''}${+COT.envio ? `<div><span>Envío</span><span>${money(COT.envio)}</span></div>` : ''}${c.fee ? `<div><span>Recargo forma de pago</span><span>${money(c.fee)}</span></div>` : ''}${c.imp ? `<div><span>Impuestos</span><span>${money(c.imp)}</span></div>` : ''}
        <div class="big"><span>Total</span><span>${money(c.total)}</span></div><div><span>Seña para empezar (${c.q.senaPct}%)</span><span>${money(c.sena)}</span></div><div><span>Saldo a la entrega</span><span>${money(c.total - c.sena)}</span></div></div>
      <div class="box"><b>Entrega estimada:</b> ${f(new Date(ent.fecha + 'T12:00'))}, desde la confirmación y la seña.<br>${COT.notas ? esc(COT.notas).replace(/\n/g, '<br>') + '<br>' : ''}Productos impresos en 3D a pedido. Los colores pueden variar levemente según el filamento.</div></div>`);
}
function cotGuardar(estado) {
  const list = store.get('cotizaciones') || [], c = cotCalc(); cotNumero();
  const reg = { ...JSON.parse(JSON.stringify(COT)), total: c.total, costo: c.costo, ganancia: c.ganancia, actualizado: today(), estado: estado || COT.estado || 'borrador' };
  COT.estado = reg.estado; const i = list.findIndex(x => x.num === reg.num); if (i >= 0) list[i] = reg; else list.unshift(reg);
  saveList('cotizaciones', list.slice(0, 300)); cotGuardarBorrador();
}
async function cotAPedidos() {
  const c = cotCalc(), ent = cotEntrega(c.horas);
  if (!COT.cliente) { const r = await formDialog('¿Para quién es?', [{ k: 'cliente', label: 'Cliente', req: true }, { k: 'contacto', label: 'WhatsApp' }], { cliente: '', contacto: COT.contacto }); if (!r) return; COT.cliente = r.cliente; COT.contacto = r.contacto || COT.contacto; }
  if (!confirm(`Se crean ${c.L.length} pedido${c.L.length > 1 ? 's' : ''} para ${COT.cliente} por un total de ${money(c.total)}, con entrega estimada ${ent.fecha}. ¿Seguimos?`)) return;
  const orders = store.get('orders') || [], f = c.sub ? c.total / c.sub : 1;
  let acum = 0;
  c.L.forEach(({ l, r }, k) => {
    const precio = k === c.L.length - 1 ? Math.round((c.total - acum) * 100) / 100 : Math.round(r.total * f * 100) / 100; acum += precio;
    orders.push({ id: uid(), creado: today(), cliente: COT.cliente, contacto: COT.contacto || '', producto: l.nombre, cant: r.n, precio, sena: k === 0 ? c.sena : 0, costo: Math.round(r.costoTotal * 100) / 100, horas: Math.round(r.h * r.n * 10) / 10, gramos: Math.round(r.g * r.n), estado: 'pendiente', entrega: ent.fecha, notas: [`Presupuesto ${cotNumero()}`, l.notas, COT.notas].filter(Boolean).join(' · ') });
  });
  if (!saveList('orders', orders)) return; cotGuardar('aceptado'); toast(`${c.L.length} pedido${c.L.length > 1 ? 's' : ''} creado${c.L.length > 1 ? 's' : ''} ✔`); location.hash = '#/orders';
}
function cotAlCatalogo() {
  const cat = store.get('catalog') || [], q = cotCfgDe(); let n = 0;
  const faltan = []; for (const l of COT.lineas) { if (!l.origen) continue; const p = cat.find(x => x.id === l.origen); if (!p) continue; if (!l.medido) { faltan.push(p.nombre); continue; } const r = cotCalcLinea({ ...l, precioFijo: 0 }, q), dv = l.total ? Math.max(1, Math.round(+l.cant || 1)) : 1; let precio = r.calculado; const red = +q.roundTo || 0; if (red > 0) precio = Math.ceil(precio / red) * red; else precio = Math.round(precio); if (!confirm(`«${p.nombre}»: ${+p.precio ? money(p.precio) + ' → ' : ''}${money(precio)} por unidad. ¿Lo pongo en el catálogo?`)) continue; p.precio = precio; p.gramos = Math.round((+l.gramos || 0) / dv); p.horas = Math.round(((+l.horas || 0) + (+l.mins || 0) / 60) / dv * 100) / 100; l.precioFijo = precio; n++; }
  if (faltan.length) toast('Sin gramos ni tiempo, no cambié: ' + faltan.join(', '), true);
  if (n && saveList('catalog', cat)) { cotGuardarBorrador(); toast(`${n} precio${n > 1 ? 's' : ''} actualizado${n > 1 ? 's' : ''} en el catálogo ✔`); cotEditor(); }
}

/* --- historial --- */
function cotHistorial() {
  const B = $('#cotBody'), list = store.get('cotizaciones') || [], EST = [['borrador', '📝 Borrador'], ['enviado', '📤 Enviado'], ['aceptado', '✅ Aceptado'], ['rechazado', '❌ Rechazado']];
  const q = cotCfg(), vencido = x => x.estado === 'enviado' && (Date.now() - new Date((x.actualizado || x.creado) + 'T12:00')) / 864e5 > q.validez;
  const cerr = list.filter(x => ['aceptado', 'rechazado'].includes(x.estado)), acep = list.filter(x => x.estado === 'aceptado');
  B.innerHTML = `<div class="cot-kpis box" style="margin-bottom:14px"><div><small>Presupuestos</small><b>${list.length}</b></div><div><small>Aceptados</small><b>${acep.length}</b></div><div><small>Tasa de aceptación</small><b>${cerr.length ? Math.round(acep.length / cerr.length * 100) + '%' : '—'}</b></div><div><small>Vendido por presupuesto</small><b>${money(acep.reduce((a, x) => a + (+x.total || 0), 0))}</b></div></div>
    <input id="chq" placeholder="Buscar por cliente o número…" style="width:100%;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:10px">
    <div id="chl">${list.length ? '' : '<div class="box" style="text-align:center;color:var(--muted)">Todavía no guardaste presupuestos.</div>'}</div>`;
  const hoy = x => { try { return cotCalc({ ...x, lineas: x.lineas || [] }); } catch { return null; } };
  const cambia = x => { if (!['borrador', 'enviado'].includes(x.estado || 'borrador')) return null; const c = hoy(x); return c && Math.abs(c.total - (+x.total || 0)) >= 1 ? c : null; };
  const actualizar = x => { const c = hoy(x); x.total = c.total; x.costo = c.costo; x.ganancia = c.ganancia; x.actualizado = today(); };
  const nCambian = list.filter(cambia).length;
  if (nCambian) $('#chl').insertAdjacentHTML('beforebegin', `<div class="box cot-upd"><span>↻ ${nCambian} presupuesto${nCambian > 1 ? 's' : ''} sin cerrar ${nCambian > 1 ? 'tienen' : 'tiene'} otro precio con tus costos de hoy.</span><button class="btn acc sm" data-hupall>Actualizar ${nCambian > 1 ? 'todos' : ''}</button></div>`);
  const pinta = () => { const t = $('#chq').value.trim().toLowerCase(); $('#chl').innerHTML = list.filter(x => !t || `${x.num} ${x.cliente}`.toLowerCase().includes(t)).map(x => { const c = cambia(x); return `<div class="box cot-h"><div><b>${esc(x.num)}</b> · ${esc(x.cliente || 'Sin cliente')}<br><small class="note">${(x.lineas || []).length} producto(s) · ${esc(x.actualizado || x.creado || '')}${vencido(x) ? ' · <b style="color:#c0392b">vencido</b>' : ''}</small>${c ? `<br><small class="cot-hoy">Con tus costos de hoy: <b>${money(c.total)}</b> <button class="btn ghost sm" data-hup="${esc(x.num)}">↻ Actualizar</button></small>` : ''}</div>
      <b>${money(x.total)}</b><select data-hest="${esc(x.num)}">${EST.map(([v, t]) => `<option value="${v}"${x.estado === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <div class="cot-hb"><button class="btn ghost sm" data-hab="${esc(x.num)}">Abrir</button><button class="btn ghost sm" data-hdu="${esc(x.num)}">Duplicar</button><button class="ibtn" data-hdel="${esc(x.num)}">🗑</button></div></div>`; }).join(''); };
  if (list.length) pinta(); $('#chq').oninput = pinta;
  B.onchange = e => { const s = e.target.closest('[data-hest]'); if (!s) return; const x = list.find(y => y.num === s.dataset.hest); x.estado = s.value; x.actualizado = today(); saveList('cotizaciones', list); };
  B.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.hab || d.hdu) { const x = list.find(y => y.num === (d.hab || d.hdu)); COT = JSON.parse(JSON.stringify(x)); delete COT.total; delete COT.costo; delete COT.ganancia; if (d.hdu) { COT.num = ''; COT.estado = 'borrador'; COT.creado = today(); COT.lineas.forEach(l => l.id = uid()); } cotGuardarBorrador(); cotTab = 'nuevo'; renderQuote(); }
    if (d.hup) { const x = list.find(y => y.num === d.hup); actualizar(x); saveList('cotizaciones', list); toast(`↻ ${x.num}: ahora ${money(x.total)}`); return renderQuote(); }
    if (d.hupall !== undefined) { const xs = list.filter(cambia); xs.forEach(actualizar); saveList('cotizaciones', list); toast(`↻ ${xs.length} presupuesto${xs.length > 1 ? 's' : ''} actualizado${xs.length > 1 ? 's' : ''}`); return renderQuote(); }
    if (d.hdel && confirm('¿Borrar este presupuesto guardado?')) { saveList('cotizaciones', list.filter(y => y.num !== d.hdel)); renderQuote(); } };
}

/* --- costos del taller (los de siempre + los nuevos) --- */
function cotCostos() {
  const B = $('#cotBody'), q = cotCfg(), pp = printProfile(), cur = esc(Settings.currency);
  const F = (k, label, step = 1, suf = '') => `<div class="fld"><label class="l">${label}${suf ? ` <em>${suf}</em>` : ''}</label><input type="number" min="0" data-q="${k}" step="${step}" value="${q[k]}"></div>`;
  const PF = (k, label, step, suf) => `<div class="fld"><label class="l">${label} <em>${suf}</em></label><input type="number" min="0" data-pp="${k}" step="${step}" value="${pp[k]}"></div>`;
  B.innerHTML = `${cotAvisoPesos(true)}<div class="box cot-ej" id="cotEj"></div><div class="box cot-prom"><h3>📍 Promedios de referencia · diciembre 2026</h3><p class="sub">Precios promedio en Argentina, para Guernica (Buenos Aires). Cargalos y después ajustá lo que pagás vos.</p>
      <div class="cot-promg">${PESOS_REF_INFO.map(([k, n, u, d]) => `<div><b>${n}</b><span>${money(PESOS_REF[k])}${u}</span><small>${d}${+q[k] === PESOS_REF[k] ? ' · <em>✓ cargado</em>' : ` · tenés ${money(q[k])}`}</small></div>`).join('')}</div>
      <button class="btn acc sm" id="cotPromBtn">Cargar estos promedios</button></div>
    <div class="box" style="margin-top:14px"><h3>Material, máquina y energía</h3><p class="sub">Si elegís un carrete o una impresora en el presupuesto, se usan su precio real (Administración). Si no, estos valores.</p>
      <div class="three">${F('kgPrice', 'Filamento genérico', 100, cur + '/kg')}${F('kwh', 'Electricidad', 1, cur + '/kWh')}${F('fill', 'Material efectivo al estimar archivos', 1, '% del volumen')}</div>
      <div class="three">${F('printer', 'Precio impresora genérica', 1000, cur)}${F('life', 'Vida útil', 100, 'horas')}${F('maint', 'Mantenimiento', 1, '% extra')}</div>
      <div class="three">${F('fail', 'Tasa de fallos', 1, '%')}${F('purgePct', 'Purga extra fija', 1, '% del filamento')}${F('hoursDay', 'Horas de impresión por día', 1, 'por impresora')}</div></div>
    <div class="box" style="margin-top:14px"><h3>Perfil de tu impresora · ${esc(printer().name)}</h3><p class="sub">Tiempo y purga por cada cambio de color.</p>
      <div class="two">${PF('gph', 'Velocidad media', 1, 'g/hora')}${PF('watts', 'Consumo medio', 5, 'W')}</div>
      ${printer().colors > 1 ? `<div class="two">${PF('swap', 'Tiempo por cambio de color', 1, 'segundos')}${PF('purge', 'Purga por cambio', 0.05, 'g')}</div>` : ''}</div>
    <div class="box" style="margin-top:14px"><h3>Tu trabajo y tu ganancia</h3>
      <div class="three">${F('labor', 'Mano de obra', 1, 'min por pieza')}${F('rate', 'Tu tarifa', 100, cur + '/hora')}${F('designRate', 'Diseño a medida', 100, cur + '/hora')}</div>
      <div class="three">${F('pack', 'Empaque', 10, cur + ' por pieza')}${F('post', 'Otros insumos fijos', 10, cur + ' por pieza')}${F('margin', 'Margen de ganancia', 1, '%')}</div></div>
    <div class="box" style="margin-top:14px"><h3>Cobro y presentación</h3>
      <div class="three">${F('payFee', 'Recargo Mercado Pago / tarjeta', 0.1, '%')}${F('tax', 'Impuestos', 1, '%')}${F('roundTo', 'Redondear el total a', 1, cur + ' (0 = no)')}</div>
      <div class="three">${F('senaPct', 'Seña', 1, '%')}${F('validez', 'Validez del presupuesto', 1, 'días')}<div class="fld"><label class="l">Chip NFC <em>${cur} que cobrás por sticker</em></label><input type="number" min="0" step="any" id="cotNfc" value="${+(store.get('nfcChip') || 0)}"></div></div>
      <p class="note">Descuentos por cantidad: se usan los de Catálogo y tienda (ahora: ${esc(store.get('catalogTiers') || '5:10, 10:15')}).</p></div>
    <div class="cot-savebar"><span id="cotSaveSt">Cambiá lo que necesites y tocá Guardar.</span><button class="btn acc" id="cotSaveBtn">💾 Guardar costos</button></div>`;
  B.oninput = e => { const t = e.target;
    if (t.dataset.pp) { const all = store.get('printProf') || {}; all[Settings.printer] = { ...(all[Settings.printer] || {}), [t.dataset.pp]: +t.value }; store.set('printProf', all); return; }
    if (t.dataset.q) { const cur = Object.assign({}, store.get('quote') || {}); cur[t.dataset.q] = +t.value; store.set('quote', cur); }
    if (t.id === 'cotNfc') store.set('nfcChip', Math.max(0, +t.value || 0));
    ej(true); const st = $('#cotSaveSt'); if (st) { st.textContent = '✓ Guardado al escribir'; st.className = 'ok'; } };
  $('#cotSaveBtn').onclick = () => { // guarda todo lo que está en pantalla (por si algún cambio no se registró)
    const cur = Object.assign({}, store.get('quote') || {}), all = store.get('printProf') || {}, pr = { ...(all[Settings.printer] || {}) };
    B.querySelectorAll('[data-q]').forEach(i => { if (i.value !== '') cur[i.dataset.q] = +i.value; });
    B.querySelectorAll('[data-pp]').forEach(i => { if (i.value !== '') pr[i.dataset.pp] = +i.value; });
    store.set('quote', cur); all[Settings.printer] = pr; store.set('printProf', all); const n = $('#cotNfc'); if (n) store.set('nfcChip', Math.max(0, +n.value || 0));
    const vivos = (store.get('cotizaciones') || []).filter(x => ['borrador', 'enviado'].includes(x.estado || 'borrador')).filter(x => { try { return Math.abs(cotCalc({ ...x, lineas: x.lineas || [] }).total - (+x.total || 0)) >= 1; } catch { return false; } }).length;
    ej(true); const st = $('#cotSaveSt'); if (st) { st.textContent = '✓ Costos guardados'; st.className = 'ok'; }
    toast('💾 Costos guardados' + (vivos ? ` · ${vivos} presupuesto${vivos > 1 ? 's' : ''} guardado${vivos > 1 ? 's' : ''} para actualizar en «Guardados»` : ''));
  };
  const ej = guardado => { const el = $('#cotEj'); if (!el) return; const q2 = cotCfg(), r = cotCalcLinea(cotLinea({ gramos: 50, horas: 2, medido: true }), q2), red = +q2.roundTo || 0, pv = red > 0 ? Math.ceil(r.calculado / red) * red : Math.round(r.calculado);
    el.innerHTML = `<b>🧮 Así quedan tus costos</b>${guardado ? ' <span class="cot-ok">✓ guardado</span>' : ''}<p>Una pieza de <b>50 g</b> y <b>2 h</b>: costo <b>${money(r.costo)}</b> → precio <b>${money(pv)}</b> (ganancia ${+q2.margin || 0}%)</p><small>Filamento ${money(r.mat)} · luz ${money(r.elec)} · máquina ${money(r.dep)} · fallos ${money(r.fallos)} · mano de obra ${money(r.labor)} · empaque ${money(r.empaque)}. Se actualiza al cambiar cualquier valor, y los presupuestos abiertos usan estos costos.</small>`; };
  ej(false);
  cotAvisoPesosEventos(B);
}

/* --- Los valores de ejemplo viejos (en dólares) se pasan solos a los promedios en pesos.
   La pantalla vieja del cotizador guardaba todos los valores juntos, así que un 20 en el kilo de filamento
   (o 0,15 la luz, 600 la impresora…) es el ejemplo de antes, no un precio cargado a propósito. --- */
function cotCargarPromedios() { const cur = Object.assign({}, store.get('quote') || {}); for (const k of Object.keys(PESOS_REF)) cur[k] = PESOS_REF[k]; store.set('quote', cur); }
(function cotMigrarEjemplosViejos() {
  const VIEJOS = { kgPrice: 20, kwh: 0.15, printer: 600, rate: 10, pack: 0.5, designRate: 15 }, cur = store.get('quote'); if (!cur || CUSTOMER) return;
  let n = 0; for (const [k, v] of Object.entries(VIEJOS)) if (k in cur && +cur[k] === v) { cur[k] = PESOS_REF[k]; n++; }
  if (!n) return; if (!(+cur.roundTo > 0)) cur.roundTo = PESOS_REF.roundTo; store.set('quote', cur);
  setTimeout(() => toast(`💱 Mis costos: pasé a pesos ${n === 1 ? '1 valor de ejemplo' : n + ' valores de ejemplo'} que estaban en dólares`), 1500);
})();
/* --- ¿Los costos están en dólares? (precio del kilo de filamento por debajo de $ 1.000) --- */
const cotEnDolares = () => { const q = cotCfg(); return +q.kgPrice > 0 && +q.kgPrice < 1000; };
function cotAvisoPesos(conBotones) {
  if (!cotEnDolares()) return '';
  const q = cotCfg();
  return `<div class="box cot-usd"><b>⚠ Tus costos parecen estar en dólares</b> (filamento a ${esc(Settings.currency)} ${fmtPesos(q.kgPrice)} el kilo). Los precios se muestran en pesos, así que conviene pasarlos.
    ${conBotones ? `<div class="cot-usdb"><button class="btn acc sm" id="cotUsdConv">💱 Convertir con el valor del dólar</button><button class="btn ghost sm" id="cotUsdRef">Usar valores de referencia en pesos</button></div>` : '<div class="cot-usdb"><button type="button" class="btn acc sm" data-cot-prom>📍 Cargar promedios en pesos</button><a href="#/quote" data-cot-costos>Revisar Mis costos →</a></div>'}</div>`;
}
function cotAvisoPesosEventos(B) {
  const prom = B.querySelector('#cotPromBtn'), cargarRef = () => { cotCargarPromedios(); toast('📍 Promedios cargados en Mis costos'); renderQuote(); };
  const txtRef = PESOS_REF_INFO.map(([k, n, u]) => `• ${n}: ${money(PESOS_REF[k])}${u}`).join('\n');
  if (prom) prom.onclick = () => { if (confirm(`Se reemplazan estos valores de Mis costos:
${txtRef}
• Redondeo del total: ${money(PESOS_REF.roundTo)}

Lo demás (margen, fallos, vida útil…) queda como está.`)) cargarRef(); };
  const conv = B.querySelector('#cotUsdConv'), ref = B.querySelector('#cotUsdRef'); if (!conv) return;
  const campos = ['kgPrice', 'kwh', 'printer', 'rate', 'designRate', 'pack', 'post'];
  conv.onclick = () => {
    const r = prompt('¿A cuántos pesos está el dólar? (el que uses para comprar filamento y repuestos)', ''); if (r == null) return;
    const tc = +String(r).replace(/\./g, '').replace(',', '.'); if (!(tc > 1)) return toast('Poné un valor válido, por ejemplo 1450', true);
    const sp = (store.get('spools') || []), im = (store.get('impresoras') || []), ins = (store.get('insumos') || []);
    const nSp = sp.filter(s => +s.precio > 0 && +s.precio < 1000).length, nIm = im.filter(p => +p.precio > 0 && +p.precio < 20000).length, nIn = ins.filter(i => +i.costo > 0 && +i.costo < 100).length;
    if (!confirm(`Se van a multiplicar por ${fmtPesos(tc)}:\n• Mis costos (filamento, luz, impresora, tarifas, empaque)${nSp ? `\n• ${nSp} carrete(s) con precio en dólares` : ''}${nIm ? `\n• ${nIm} impresora(s)` : ''}${nIn ? `\n• ${nIn} insumo(s)` : ''}\n\nLos precios del catálogo y los presupuestos guardados no se tocan.`)) return;
    const q = cotCfg(), cur = Object.assign({}, store.get('quote') || {}); for (const k of campos) cur[k] = Math.round((+q[k] || 0) * tc); if (!(+cur.roundTo > 0)) cur.roundTo = PESOS_REF.roundTo; store.set('quote', cur);
    store.set('spools', sp.map(s => +s.precio > 0 && +s.precio < 1000 ? { ...s, precio: Math.round(s.precio * tc) } : s));
    store.set('impresoras', im.map(p => +p.precio > 0 && +p.precio < 20000 ? { ...p, precio: Math.round(p.precio * tc) } : p));
    store.set('insumos', ins.map(i => +i.costo > 0 && +i.costo < 100 ? { ...i, costo: Math.round(i.costo * tc) } : i));
    toast('💱 Costos pasados a pesos'); renderQuote();
  };
  ref.onclick = () => { if (confirm(`Se cargan los promedios de referencia en pesos (dic. 2026):
${txtRef}

Después ajustalos con tus precios reales.`)) cargarRef(); };
}
document.addEventListener('click', e => { if (e.target.closest('[data-cot-costos]')) { cotTab = 'costos'; } }, true);

/* --- estilos del cotizador --- */
document.head.insertAdjacentHTML('beforeend', `<style>
.cot-tabs{display:flex;gap:6px;flex-wrap:wrap;align-self:flex-end}
.cot-usd{border-left:5px solid #f4a261;margin-bottom:14px}.cot-usd a{color:var(--accent);font-weight:700}.cot-usdb{align-items:center}
.cot-promg{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin:10px 0 12px}.cot-promg>div{display:flex;flex-direction:column;padding:8px 10px;border:1px solid var(--line);border-radius:10px}.cot-promg span{font-weight:800;font-size:16px}.cot-promg small{color:var(--muted);font-size:12px}.cot-promg em{color:#1a8f5a;font-style:normal;font-weight:700}.cot-usdb{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.qgrid.cot{grid-template-columns:minmax(0,1fr) 360px;align-items:start}
.cot-res{position:sticky;top:76px}
.cot-modo{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;font-size:13px;margin:0 0 6px}.cot-modo>span{font-weight:700;color:var(--muted)}.cot-modo label{display:flex;gap:5px;align-items:center;cursor:pointer}.cot-modo small{color:var(--muted)}
.cot-cu{flex-basis:100%;color:var(--muted);font-size:12px}
.cot-gan{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-end}.cot-gan .fld{flex:0 0 190px}.cot-ganb{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:10px}
.cot-cst summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline}.cot-cst summary small{color:var(--muted)}.cot-cstg{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:4px 10px}.cot-cst .fld.own input{border-color:var(--accent);background:rgba(255,106,61,.06)}.cot-cstb{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
.cot-savebar{position:sticky;bottom:10px;z-index:5;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;margin-top:14px;padding:10px 12px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.18)}.cot-savebar span{color:var(--muted);font-size:13.5px}.cot-savebar span.ok{color:#1a8f5a;font-weight:700}body.dark .cot-savebar span.ok{color:#5fd39a}@media (max-width:860px){.cot-savebar .btn{flex:1 1 100%;justify-content:center}}
.cot-ej{border-left:5px solid #2a9d8f;margin-bottom:14px}.cot-ej p{margin:6px 0 4px}.cot-ej small{color:var(--muted)}.cot-ok{color:#1a8f5a;font-weight:700;font-size:13px}
.cot-upd{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;border-left:5px solid #f4a261;margin-bottom:10px}.cot-hoy{color:var(--muted)}.cot-hoy .btn{padding:2px 8px;margin-left:4px}
.cot-add{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
.cot-l{margin-bottom:12px}
.cot-lh{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.cot-nom{flex:1;min-width:0;font:inherit;font-weight:800;font-size:15px;border:1px solid transparent;border-radius:8px;padding:6px 8px;background:#f6f7fa}
.cot-nom:focus{border-color:var(--accent);background:#fff;outline:none}
.cot-tipo{color:var(--muted);white-space:nowrap}
.cot-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.cot-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.cot-mas{margin-top:6px}.cot-mas summary{cursor:pointer;font-weight:700;color:var(--muted);font-size:13px;margin:4px 0}
.cot-ins{display:grid;gap:6px;margin:8px 0}.cot-insr{display:grid;grid-template-columns:1fr 70px 32px;gap:6px}
.cot-lr{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;border-top:1px dashed var(--line);margin-top:8px;padding-top:8px;font-size:13px}
.cot-alerta{color:#b45309;font-weight:700;width:100%}
.cot-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.cot-kpis div{background:#f6f7fa;border-radius:10px;padding:8px}.cot-kpis small{display:block;color:var(--muted);font-size:11px}.cot-kpis b{font-size:14px}
.cot-res .cot-kpis{grid-template-columns:1fr 1fr}
.cot-fil{display:flex;gap:6px;align-items:center;font-size:13px;margin:3px 0}.cot-fil i{width:12px;height:12px;border-radius:50%;flex:none;border:1px solid rgba(0,0,0,.15)}.cot-fil span{flex:1}.cot-fil em{color:#c0392b;font-style:normal;font-weight:700}
.cot-w{width:100%;justify-content:center;margin-top:10px}
.cot-acc{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}.cot-acc .btn{justify-content:center}
.cot-pick{display:grid;grid-template-columns:46px 1fr auto;gap:10px;align-items:center;text-align:left;border:1px solid var(--line);background:#fff;border-radius:12px;padding:6px 10px;cursor:pointer;font:inherit}
.cot-pick:hover{border-color:var(--accent)}.cot-pick img,.cot-pick>span:first-child{width:46px;height:46px;border-radius:8px;object-fit:cover;display:grid;place-items:center;background:#f6f7fa}.cot-pick small{display:block;color:var(--muted)}.cot-pick em{font-style:normal;font-weight:800;color:var(--accent)}
.cot-h{display:grid;grid-template-columns:1fr auto auto auto;gap:10px;align-items:center;margin-bottom:8px}.cot-hb{display:flex;gap:6px}
#quote .qgrid.cot>*,#quote .two>*,#quote .three>*,#quote .cot-g3>*,#quote .cot-g4>*{min-width:0}
#quote .fld input,#quote .fld select,#quote .fld textarea{width:100%;box-sizing:border-box;max-width:100%}
#quote .res-row span:last-child{white-space:nowrap}
@media(max-width:900px){#quote .three{grid-template-columns:1fr 1fr}#quote .two{grid-template-columns:1fr 1fr}.qgrid.cot{grid-template-columns:1fr}.cot-res{position:static}.cot-g4{grid-template-columns:repeat(2,minmax(0,1fr))}.cot-g3{grid-template-columns:1fr 1fr}.cot-h{grid-template-columns:1fr auto}.cot-kpis{grid-template-columns:1fr 1fr}}
</style>`);
