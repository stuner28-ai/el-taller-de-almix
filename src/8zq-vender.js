/* ============================== VENDER EN MERCADO LIBRE ==============================
   1) Precio de publicación: el precio que cubre la comisión de ML (Clásica / Premium), el costo fijo por venta,
      el envío a tu cargo y retenciones, para que te quede el precio que calculó el cotizador.
   2) Armar la publicación: título (hasta 60 letras), descripción, ficha técnica y palabras clave, con plantillas.
   3) Qué se vende: tendencias y publicaciones de ML (función «mlvende» de Supabase, con la app gratis del dueño). */
// valores reales de ML (Hogar, medidos con la app el 3/12/2026); «Traer de Mercado Libre» en Mis costos los actualiza por categoría
const ML_DEF = { clasica: 14, premium: 26.9, ret: 0, envio: 0, envioDesde: 33000, fijos: [[15000, 1330], [24000, 2740], [33000, 3320]], cat: 'MLA1574', fecha: '' };
(() => { const s = store.get('mlCfg'); if (s && +s.clasica === 12 && +s.premium === 16) { delete s.clasica; delete s.premium; if (JSON.stringify(s.fijos) === '[[15000,1115],[25000,2300],[33000,2810]]') delete s.fijos; store.set('mlCfg', s); } })(); // los de referencia viejos
const mlCfg = () => { const c = Object.assign({}, ML_DEF, store.get('mlCfg') || {}); c.fijos = (c.fijos || []).filter(f => +f[0] > 0).sort((a, b) => a[0] - b[0]); return c; };
/* de los puntos medidos por la función (precio → comisión y costo fijo) a la config: tramos «hasta X cobra F» */
function mlDeTarifas(d) {
  const P = (d.puntos || []).filter(x => x && x.clasica != null).sort((a, b) => a.p - b.p); if (!P.length) return null;
  const ref = P.find(x => x.p >= 15000) || P[P.length - 1], fijos = []; let prev = P[0].fijo;
  for (const x of P.slice(1)) if (x.fijo !== prev) { if (prev > 0) fijos.push([x.p, prev]); prev = x.fijo; }
  if (prev > 0) fijos.push([1e12, prev]);
  return { clasica: +ref.clasica, premium: +(ref.premium ?? ref.clasica), fijos };
}
const ML_URL = SYNC_DEFAULT.url + '/functions/v1/mlvende';

/* cargos de ML para un precio de publicación P */
function mlCargos(P, tipo, c = mlCfg()) {
  const com = P * (+c[tipo] || 0) / 100, ret = P * (+c.ret || 0) / 100;
  let fijo = 0; for (const [hasta, f] of c.fijos) if (P < +hasta) { fijo = +f; break; }
  const envio = P >= (+c.envioDesde || Infinity) ? +c.envio || 0 : 0;
  return { com, ret, fijo, envio, total: com + ret + fijo + envio, neto: P - com - ret - fijo - envio };
}
/* precio de publicación más bajo con el que te queda «neto» (lo que pediría el cotizador) */
function mlPrecio(neto, tipo, c = mlCfg()) {
  if (!(neto > 0)) return null;
  const pct = ((+c[tipo] || 0) + (+c.ret || 0)) / 100; if (pct >= 0.95) return null;
  const cortes = [...new Set([0, ...c.fijos.map(f => +f[0]), +c.envioDesde || 0].filter(x => x >= 0 && isFinite(x)))].sort((a, b) => a - b);
  let mejor = Infinity;
  cortes.forEach((desde, i) => { // en cada tramo los cargos fijos no cambian
    const hasta = cortes[i + 1] ?? Infinity, F = mlCargos(desde, tipo, c), fijos = F.fijo + F.envio;
    let P = (neto + fijos) / (1 - pct); if (P < desde) P = desde; if (P < hasta && mlCargos(P, tipo, c).neto >= neto - 0.5) mejor = Math.min(mejor, P);
  });
  if (!isFinite(mejor)) return null;
  const red = +cotCfg().roundTo || 0; let P = red > 0 ? Math.ceil(mejor / red) * red : Math.ceil(mejor);
  for (let k = 0; k < 400 && mlCargos(P, tipo, c).neto < neto - 0.5; k++) P += red > 0 ? red : 10; // por si el redondeo cruzó un tramo
  return { precio: P, ...mlCargos(P, tipo, c) };
}
const mlFilaPrecios = (neto, chico) => { const a = mlPrecio(neto, 'clasica'), b = mlPrecio(neto, 'premium'); if (!a || !b) return '';
  return `<div class="ml-pr${chico ? ' chico' : ''}"><span class="ml-logo">🛒 Mercado Libre</span><span>Clásica <b>${money(a.precio)}</b></span><span>Premium <b>${money(b.precio)}</b></span><small>Te quedan ${money(neto)}: ML se lleva ${money(a.total)} (Clásica) o ${money(b.total)} (Premium)</small></div>`; };

/* ---- 1a) en el presupuesto: precio para publicar cada producto ---- */
const _mlResumen = cotResumen;
cotResumen = function () {
  _mlResumen();
  const R = $('#cotRes'); if (!R || !COT.lineas.length) return;
  const c = cotCalc(), filas = c.L.filter(x => x.r.unit > 0).map(({ l, r }) => { const a = mlPrecio(r.unit, 'clasica'), b = mlPrecio(r.unit, 'premium'); return a && b ? `<div class="ml-fila"><span>${esc(l.nombre)}</span><span>${money(a.precio)}</span><span>${money(b.precio)}</span><button class="ibtn" data-mlpub="${l.id}" title="Armar la publicación">📝</button></div>` : ''; }).join('');
  if (!filas) return;
  R.insertAdjacentHTML('beforeend', `<details class="ml-box"${store.get('mlAbierto') ? ' open' : ''}><summary>🛒 Precio para Mercado Libre <small>por unidad</small></summary>
    <div class="ml-fila ml-cab"><span>Producto</span><span>Clásica</span><span>Premium</span><span></span></div>${filas}
    <p class="note">Ya incluye la comisión (${mlCfg().clasica}% / ${mlCfg().premium}%), el costo fijo por venta y el envío a tu cargo, para que te quede el precio del presupuesto. Ajustalo en ⚙️ Mis costos → Mercado Libre.</p></details>`);
  const box = R.querySelector('.ml-box'); box.ontoggle = () => store.set('mlAbierto', box.open);
  box.querySelectorAll('[data-mlpub]').forEach(b => b.onclick = () => { const x = c.L.find(y => y.l.id === b.dataset.mlpub); if (x) mlPublicacion({ nombre: x.l.nombre, neto: x.r.unit, gramos: x.r.g, horas: x.r.h, colores: (+x.l.cambios || 0) > 0 ? 2 : 1, notas: x.l.notas }); });
};

/* ---- 1b) en Mis costos: los valores de Mercado Libre ---- */
const _mlCostos = cotCostos;
cotCostos = function () {
  _mlCostos();
  const B = $('#cotBody'), c = mlCfg(), cur = esc(Settings.currency), bar = B.querySelector('.cot-savebar');
  const F = (k, n, u, st = 0.1) => `<div class="fld"><label class="l">${n} <em>${u}</em></label><input type="number" min="0" step="${st}" data-ml="${k}" value="${+c[k] || 0}"></div>`;
  const catN = c.cat ? (ML_CATS.find(x => x[0] === c.cat) || ["", "tu categoría"])[1] : "otras categorías (comisión general)";
  const html = `<div class="box ml-cfg" style="margin-top:14px"><h3>🛒 Mercado Libre</h3><p class="sub">Para calcular el precio de publicación. ${c.fecha ? `Comisiones reales de <b>${esc(catN)}</b>, traídas de Mercado Libre el ${esc(c.fecha.split('-').reverse().join('/'))}.` : 'Elegí la categoría donde publicás y tocá «Traer de Mercado Libre» para usar las comisiones reales.'}</p>
      <div class="ml-trae"><select data-mlcatc>${ML_CATS.map(([v, n]) => `<option value="${v}"${v === c.cat ? ' selected' : ''}>${v ? n : 'Otra (comisión general)'}</option>`).join('')}</select><button type="button" class="btn ghost sm" data-mltrae>⬇️ Traer de Mercado Libre</button><span class="note" id="mlTraeSt"></span></div>
      <div class="three">${F('clasica', 'Comisión Clásica', '%')}${F('premium', 'Comisión Premium', '% (con cuotas)')}${F('ret', 'Retenciones / impuestos', '% del precio')}</div>
      <div class="two">${F('envio', 'Envío gratis a tu cargo', cur + ' por venta', 100)}${F('envioDesde', 'Desde un precio de', cur, 1000)}</div>
      <p class="l" style="margin:6px 0 4px"><b>Costo fijo por venta</b> <small class="note">(lo cobra ML en ventas baratas)</small></p>
      <div class="ml-fijos">${[...Array(Math.max(3, c.fijos.length)).keys()].map(i => `<div class="fld"><label class="l">Menos de <em>${cur}</em></label><input type="number" min="0" step="1000" data-mlf="${i}" data-mlk="0" value="${+(c.fijos[i] || [])[0] >= 1e12 ? '' : +(c.fijos[i] || [])[0] || 0}" placeholder="sin tope"></div><div class="fld"><label class="l">Cobra <em>${cur}</em></label><input type="number" min="0" step="10" data-mlf="${i}" data-mlk="1" value="${+(c.fijos[i] || [])[1] || 0}"></div>`).join('')}</div>
      <div id="mlEj"></div></div>`;
  if (bar) bar.insertAdjacentHTML('beforebegin', html); else B.insertAdjacentHTML('beforeend', html);
  const box = B.querySelector('.ml-cfg');
  box.querySelector('[data-mlcatc]').onchange = e => { const cfg = Object.assign({}, store.get('mlCfg') || {}); cfg.cat = e.target.value; store.set('mlCfg', cfg); };
  box.querySelector('[data-mltrae]').onclick = async e => {
    const b = e.target, st = $('#mlTraeSt'), cat = box.querySelector('[data-mlcatc]').value; b.disabled = true; st.textContent = 'Consultando Mercado Libre…';
    try {
      const d = await mlLlamar('modo=tarifas&cat=' + cat), t = d.ok && mlDeTarifas(d);
      if (d.configurado === false) st.textContent = '⚠ Primero conectá la app de Mercado Libre (🔥 Qué se vende, en el buscador).';
      else if (!t) st.textContent = '⚠ ' + (d.error || 'Mercado Libre no respondió');
      else { store.set('mlCfg', { ...(store.get('mlCfg') || {}), ...t, cat, fecha: d.fecha || today() }); cotCostos(); toast(`Comisiones de Mercado Libre: Clásica ${t.clasica}% · Premium ${t.premium}% ✔`); return; }
    } catch { st.textContent = '⚠ Sin conexión con el servidor'; }
    b.disabled = false;
  };
  const ej = () => { const r = cotCalcLinea(cotLinea({ gramos: 50, horas: 2, medido: true }), cotCfg()); $('#mlEj').innerHTML = `<p class="note">Ejemplo, la pieza de 50 g y 2 h (${money(r.calculado)}):</p>` + mlFilaPrecios(r.calculado); };
  B.querySelector('.ml-cfg').addEventListener('input', e => {
    const t = e.target, cfg = Object.assign({}, ML_DEF, store.get('mlCfg') || {}); cfg.fijos = JSON.parse(JSON.stringify(cfg.fijos || ML_DEF.fijos));
    if (t.dataset.ml) cfg[t.dataset.ml] = +t.value;
    if (t.dataset.mlf) { const i = +t.dataset.mlf; cfg.fijos[i] = cfg.fijos[i] || [0, 0]; cfg.fijos[i][+t.dataset.mlk] = +t.dataset.mlk === 0 && t.value === '' && +cfg.fijos[i][1] > 0 ? 1e12 : +t.value; }
    store.set('mlCfg', cfg); ej(); const st = $('#cotSaveSt'); if (st) { st.textContent = '✓ Guardado al escribir'; st.className = 'ok'; }
  });
  ej();
};

/* ---- 2) Armar la publicación ---- */
const ML_EN = (() => { // inglés → español, al revés del diccionario del buscador (los repositorios titulan en inglés)
  const m = new Map(); for (const [es, ens] of Object.entries(B3D_DIC)) for (const en of ens) if (!m.has(en)) m.set(en, es);
  Object.entries({ 'self watering': 'autorregante', 'flower pot': 'maceta', planter: 'maceta', pot: 'maceta', vase: 'florero', holder: 'soporte', stand: 'soporte', wall: 'de pared', hanging: 'colgante', desk: 'escritorio', organizer: 'organizador', lamp: 'lámpara', light: 'luz', mini: 'mini', small: 'chico', large: 'grande', set: 'set', kit: 'kit', cute: '', modern: 'moderno', geometric: 'geométrico', minimalist: 'minimalista', twisted: 'retorcido', low: '', poly: 'low poly', multicolor: 'multicolor', with: 'con', and: 'y', for: 'para', 'drip tray': 'plato', tray: 'bandeja', lid: 'tapa', bracket: 'soporte', plant: 'planta', plants: 'plantas' }).forEach(([en, es]) => m.set(en, es));
  return [...m].sort((a, b) => b[0].length - a[0].length);
})();
function mlTraducir(t) {
  let s = ' ' + String(t || '').split(/\s[|–—-]\s|\|/)[0].toLowerCase().replace(/\(?v\d+(\.\d+)?\)?|\b3d\s*print(ed|able)?\b|\bstl\b|\b3mf\b|\bfree\b|\bremix\b|[|_•·]/gi, ' ').replace(/\s+/g, ' ') + ' ';
  for (const [en, es] of ML_EN) s = s.replace(new RegExp(`(?<=\\s)${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'gi'), es);
  s = s.replace(/\s+/g, ' ').trim();
  // en inglés el sustantivo va al final («self watering planter»): se pasa adelante («maceta autorregante»)
  const nombres = new Set(Object.keys(B3D_DIC).filter(k => !k.includes(' '))), w = [...new Set(s.split(' '))];
  let fin = w.findIndex(x => /^(con|para|y|de)$/.test(x)); if (fin < 0) fin = w.length; // el sustantivo principal está antes de «con / para»
  for (let i = fin - 1; i > 0; i--) if (nombres.has(w[i])) { w.unshift(w.splice(i, 1)[0]); break; }
  s = w.join(' '); return s ? s[0].toUpperCase() + s.slice(1) : '';
}
const mlCorta = (s, n = 60) => { s = s.replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n + 1); return c.slice(0, c.lastIndexOf(' ') > 30 ? c.lastIndexOf(' ') : n).trim(); };
function mlPublicacion(o) {
  let d = $('#mldlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="mldlg" class="b3dlg mldlg"></dialog>'); d = $('#mldlg'); }
  const prev = store.get('mlPub') || {}; // recuerda material, envío y demora de la última vez
  const st = { nombre: o.traducir ? mlTraducir(o.nombre) || o.nombre : o.nombre || 'Producto', material: prev.material || 'PLA', colores: o.colores > 1 ? 'Multicolor' : '', medidas: '', uso: '', pack: 1, personalizable: !!prev.personalizable, demora: prev.demora || 3, tipo: prev.tipo || 'premium', cat: null };
  const neto = +o.neto || 0;
  const titulos = () => { const n = st.nombre.trim(), m = st.material, med = st.medidas ? ` ${st.medidas}` : '', col = st.colores ? ` ${st.colores}` : '', pk = +st.pack > 1 ? `Pack x${st.pack} ` : '';
    return [...new Set([mlCorta(`${pk}${n} Impresión 3D ${m}${col}${med}`), mlCorta(`${pk}${n}${col} ${m} Impreso En 3D${st.uso ? ' ' + st.uso : ''}`), mlCorta(`${pk}${n} 3D${st.personalizable ? ' Personalizado' : ''}${med} Decoración Regalo`)])].filter(Boolean); };
  const descripcion = () => [
    `${st.nombre.toUpperCase()}${+st.pack > 1 ? ` · PACK x${st.pack}` : ''}`, '',
    `✅ Fabricado en impresión 3D con ${st.material} de primera calidad${st.colores ? `, en ${st.colores.toLowerCase()}` : ''}.`,
    st.uso ? `✅ Ideal para ${st.uso}.` : '', st.medidas ? `✅ Medidas aproximadas: ${st.medidas}.` : '',
    o.gramos ? `✅ Pieza resistente y liviana (aprox. ${Math.round(o.gramos)} g).` : '',
    st.personalizable ? '✅ Se puede personalizar con nombre, texto o color: consultanos antes de comprar.' : '', '',
    '📦 CARACTERÍSTICAS', `• Material: ${st.material}${st.material === 'PLA' ? ' (biodegradable, de origen vegetal)' : ''}`, `• Fabricación: impresión 3D FDM`, st.colores ? `• Color: ${st.colores}` : '', st.medidas ? `• Medidas: ${st.medidas}` : '', `• Unidades: ${st.pack}`, '',
    '⏱ FABRICACIÓN Y ENVÍO', `Lo fabricamos a pedido: se despacha en ${st.demora} día${+st.demora === 1 ? '' : 's'} hábil${+st.demora === 1 ? '' : 'es'}. Las piezas impresas en 3D pueden tener líneas de capa leves: es parte del proceso.`, '',
    '🧼 CUIDADOS', '• Limpiar con paño húmedo. • Evitar el sol directo intenso y el calor (auto, horno, lavavajillas).', '',
    '❓ Ante cualquier duda, preguntanos antes de comprar. ¡Gracias por elegirnos!'].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0)).join('\n');
  const ficha = () => [['Material', st.material], ['Color', st.colores || 'A elección'], ['Medidas', st.medidas || '—'], ['Unidades por pack', st.pack], ['Peso aproximado', o.gramos ? Math.round(o.gramos) + ' g' : '—'], ['Personalizable', st.personalizable ? 'Sí' : 'No'], ['Disponibilidad de stock', st.demora + ' días (fabricación a pedido)']];
  const claves = () => [...new Set([st.nombre.toLowerCase(), `${st.nombre.toLowerCase()} 3d`, 'impresión 3d', 'impreso en 3d', st.material.toLowerCase(), st.uso.toLowerCase(), st.colores.toLowerCase(), 'regalo', 'decoración'].filter(Boolean))];
  const pintar = () => {
    const ts = titulos(), p = neto ? mlPrecio(neto, st.tipo) : null;
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 2px">📝 Publicación para Mercado Libre</h3><p class="note" style="margin:0 0 10px">Completá lo que sepas y copiá cada parte en Mercado Libre → Vender.</p>
      <div class="two"><div class="fld"><label class="l">Producto <em>en español</em></label><input data-mp="nombre" value="${esc(st.nombre)}" maxlength="50"></div><div class="fld"><label class="l">Material</label><select data-mp="material">${['PLA', 'PLA Silk', 'PETG', 'TPU', 'ABS', 'Resina'].map(m => `<option${m === st.material ? ' selected' : ''}>${m}</option>`).join('')}</select></div></div>
      <div class="two"><div class="fld"><label class="l">Color</label><input data-mp="colores" value="${esc(st.colores)}" placeholder="Blanco, a elección, multicolor…"></div><div class="fld"><label class="l">Medidas</label><input data-mp="medidas" value="${esc(st.medidas)}" placeholder="10 x 8 cm"></div></div>
      <div class="three"><div class="fld"><label class="l">Para qué sirve</label><input data-mp="uso" value="${esc(st.uso)}" placeholder="suculentas, escritorio…"></div><div class="fld"><label class="l">Unidades <em>pack</em></label><input type="number" min="1" data-mp="pack" value="${st.pack}"></div><div class="fld"><label class="l">Despacho <em>días</em></label><input type="number" min="1" data-mp="demora" value="${st.demora}"></div></div>
      <label class="chk"><input type="checkbox" data-mp="personalizable"${st.personalizable ? ' checked' : ''}> Se puede personalizar</label>
      <div class="ml-sec"><b>Título</b> <small>(hasta 60 letras; elegí uno)</small>${ts.map(t => `<div class="ml-copy"><span>${esc(t)}</span><small>${t.length}/60</small><button type="button" class="btn ghost sm" data-cp="${esc(t)}">Copiar</button></div>`).join('')}</div>
      ${st.cat ? `<div class="ml-sec"><b>Categoría sugerida</b><div class="ml-copy"><span>${esc(st.cat)}</span></div></div>` : ''}
      <div class="ml-sec"><b>Descripción</b> <button type="button" class="btn ghost sm" data-cpdesc>Copiar</button><textarea id="mlDesc" rows="9">${esc(descripcion())}</textarea></div>
      <div class="ml-sec"><b>Ficha técnica</b><div class="ml-ficha">${ficha().map(([k, v]) => `<span>${esc(k)}</span><b>${esc(String(v))}</b>`).join('')}</div></div>
      <div class="ml-sec"><b>Palabras clave</b> <small>(para el título, las preguntas y la ficha)</small><div class="ml-tags">${claves().map(k => `<span>${esc(k)}</span>`).join('')}</div></div>
      ${neto ? `<div class="ml-sec"><b>Precio</b> <label class="chk" style="display:inline-flex"><input type="radio" name="mltp" value="clasica"${st.tipo === 'clasica' ? ' checked' : ''}> Clásica</label> <label class="chk" style="display:inline-flex"><input type="radio" name="mltp" value="premium"${st.tipo === 'premium' ? ' checked' : ''}> Premium (cuotas)</label>
        ${p ? `<div class="ml-copy"><span>Publicalo a <b>${money(p.precio * Math.max(1, +st.pack || 1))}</b>${+st.pack > 1 ? ` (pack x${st.pack})` : ''}</span><small>te quedan ${money(p.neto * Math.max(1, +st.pack || 1))}</small></div>` : ''}</div>` : ''}
      <p class="note">📸 Fotos: subí entre 5 y 10, con fondo blanco o liso para la primera, una con algo de referencia para el tamaño y otra en uso. <button type="button" class="btn ghost sm" data-fondob>✨ Preparar foto con fondo blanco</button>${o.url ? ` Modelo: <a href="${esc(o.url)}" target="_blank" rel="noopener">ver ficha ↗</a> (revisá que la licencia permita vender impresiones).` : ''}</p>
      <div class="b3cbtn"><a class="btn ghost sm" href="https://www.mercadolibre.com.ar/publicar" target="_blank" rel="noopener">Ir a Mercado Libre ↗</a><span><button type="button" class="btn ghost sm" data-cpall>📋 Copiar todo</button> <button class="btn acc sm">Listo</button></span></div></form>`;
  };
  const copiar = (t, msg) => navigator.clipboard.writeText(t).then(() => toast(msg || 'Copiado ✔'), () => toast('No se pudo copiar', true));
  let cat0 = '';
  const buscarCat = () => { const n = st.nombre.trim(); if (!n || n === cat0) return; cat0 = n;
    fetch('https://api.mercadolibre.com/sites/MLA/domain_discovery/search?limit=1&q=' + encodeURIComponent(n + ' impreso 3d')).then(r => r.json()).then(a => { if (Array.isArray(a) && a[0] && cat0 === n) { st.cat = a[0].category_name + (a[0].domain_name && a[0].domain_name !== a[0].category_name ? ' · ' + a[0].domain_name : ''); pintar(); } }).catch(() => {}); };
  d.oninput = d.onchange = e => { const t = e.target;
    if (t.name === 'mltp') { st.tipo = t.value; store.set('mlPub', { ...(store.get('mlPub') || {}), tipo: st.tipo }); return pintar(); }
    if (!t.dataset.mp) return; const k = t.dataset.mp; st[k] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Math.max(1, +t.value || 1) : t.value;
    store.set('mlPub', { material: st.material, personalizable: st.personalizable, demora: st.demora, tipo: st.tipo });
    if (e.type === 'change') { if (k === 'nombre') buscarCat(); const foco = k; pintar(); const i = d.querySelector(`[data-mp="${foco}"]`); if (i && i.type !== 'checkbox' && i.tagName !== 'SELECT') { i.focus(); const L = String(i.value).length; try { i.setSelectionRange(L, L); } catch { } } } };
  d.onclick = e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cp) copiar(b.dataset.cp, 'Título copiado ✔');
    if (b.hasAttribute('data-cpdesc')) copiar($('#mlDesc').value, 'Descripción copiada ✔');
    if (b.hasAttribute('data-cpall')) { const p = neto ? mlPrecio(neto, st.tipo) : null; copiar([`TÍTULO: ${titulos()[0]}`, st.cat ? `CATEGORÍA: ${st.cat}` : '', p ? `PRECIO: ${money(p.precio * Math.max(1, +st.pack || 1))} (${st.tipo === 'premium' ? 'Premium' : 'Clásica'})` : '', '', $('#mlDesc').value, '', 'FICHA TÉCNICA', ...ficha().map(([k, v]) => `${k}: ${v}`)].filter((x, i) => x !== '' || i > 2).join('\n'), 'Publicación copiada ✔'); } };
  pintar(); d.showModal(); buscarCat();
}
// botón 📝 en cada producto del presupuesto (lo agrega cotEditor) y en el 💲 del buscador
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lpub]'); if (!b) return; e.preventDefault();
  const l = COT.lineas.find(x => x.id === b.dataset.lpub); if (!l) return; const r = cotCalcLinea(l, cotCfgDe());
  mlPublicacion({ nombre: l.nombre, neto: r.unit, gramos: r.g, horas: r.h, colores: (+l.cambios || 0) > 0 ? 2 : 1 });
});

/* ---- 3) Qué se vende en Mercado Libre ---- */
const ML_CATS = [['', 'Todo Mercado Libre'], ['MLA1574', 'Hogar, muebles y jardín'], ['MLA1132', 'Juegos y juguetes'], ['MLA1430', 'Ropa y accesorios'], ['MLA1039', 'Cámaras y accesorios'], ['MLA1051', 'Celulares y teléfonos'], ['MLA1648', 'Computación'], ['MLA3937', 'Joyas y relojes'], ['MLA1953', 'Otras categorías']];
async function mlLlamar(qs) { const r = await fetch(ML_URL + '?' + qs, { headers: { apikey: SYNC_DEFAULT.key } }); return r.json(); }
function mlQueSeVende() {
  let d = $('#mlvdlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="mlvdlg" class="b3dlg mldlg"></dialog>'); d = $('#mlvdlg'); }
  const st = { cat: store.get('mlCat') || 'MLA1574', q: '', estado: 'cargando', tend: [], res: [], error: '' };
  const buscarModelos = t => { d.close(); B3D.tab = 'buscar'; location.hash = '#/buscar3d'; setTimeout(() => b3dBuscar(t), 60); };
  const pintar = () => {
    const sinConf = st.estado === 'sinconf';
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 2px">🔥 Qué se vende en Mercado Libre</h3><p class="note" style="margin:0 0 10px">Lo más buscado en Mercado Libre Argentina. Tocá una idea para buscar modelos 3D que la resuelvan.</p>
      ${sinConf ? `<div class="box ml-conf"><b>Falta conectar Mercado Libre (una sola vez, gratis)</b><ol>
          <li>Entrá a <a href="https://developers.mercadolibre.com.ar/devcenter" target="_blank" rel="noopener">developers.mercadolibre.com.ar ↗</a> con tu cuenta de Mercado Libre y tocá <b>Crear aplicación</b>.</li>
          <li>Nombre: «El taller de Almix». URL de redirección: <code>https://stuner28-ai.github.io/el-taller-de-almix/</code>. En permisos dejá solo lectura.</li>
          <li>Copiá el <b>App ID</b> y la <b>Clave secreta</b>.</li>
          <li>En Supabase → tu proyecto → Edge Functions → <b>Secrets</b>, agregá <code>ML_CLIENT_ID</code> (el App ID) y <code>ML_CLIENT_SECRET</code> (la clave). No me las pases por el chat.</li>
          <li>Volvé acá y tocá «Probar de nuevo».</li></ol><button type="button" class="btn acc sm" data-mlre>Probar de nuevo</button></div>` : `
      <div class="two"><div class="fld"><label class="l">Categoría</label><select data-mlcat>${ML_CATS.map(([v, n]) => `<option value="${v}"${v === st.cat ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="fld"><label class="l">O buscá en ML</label><div class="ml-q"><input data-mlq value="${esc(st.q)}" placeholder="llavero, maceta 3d…"><button type="button" class="btn ghost sm" data-mlbus>Ver</button></div></div></div>
      ${st.estado === 'cargando' ? '<p class="note"><span class="b3spin"></span> Consultando Mercado Libre…</p>' : ''}${st.error ? `<p class="note" style="color:#c0392b">⚠ ${esc(st.error)}</p>` : ''}
      ${st.res.length ? `<div class="ml-resbar"><button type="button" class="btn acc sm" data-mlt="${esc(st.q)}">🔎 Buscar modelos 3D de «${esc(st.q)}»</button><a class="btn ghost sm" href="https://listado.mercadolibre.com.ar/${encodeURIComponent(st.q.trim().replace(/\s+/g, '-'))}" target="_blank" rel="noopener">Ver precios en ML ↗</a> <button type="button" class="btn ghost sm" data-mlvolver>← Tendencias</button></div>
        <div class="ml-res">${st.res.map(x => `<div class="ml-it">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : '<span></span>'}<div><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titulo)}</a></div></div>`).join('')}</div>
        <p class="note">Productos del catálogo de Mercado Libre: sirven para ver qué existe y cómo lo titulan. Los precios y las ventas no los comparte con esta app; miralos con «Ver precios en ML».</p>` : ''}
      ${st.tend.length && !st.res.length ? `<div class="ml-tend">${st.tend.map((t, i) => `<button type="button" class="chip" data-mlt="${esc(t.texto)}"><b>${i + 1}</b> ${esc(t.texto)}</button>`).join('')}</div><p class="note">Tocá una para buscar modelos 3D; no todo se puede imprimir, elegí lo que sí.</p>` : ''}`}
      <div class="b3cbtn"><span></span><button class="btn acc sm">Cerrar</button></div></form>`;
  };
  const cargar = async () => { st.estado = 'cargando'; st.error = ''; st.res = []; pintar();
    try { const d2 = await mlLlamar('modo=tendencias' + (st.cat ? '&cat=' + st.cat : '')); if (d2.configurado === false) st.estado = 'sinconf'; else if (!d2.ok) { st.estado = 'error'; st.error = d2.error || 'No respondió'; } else { st.estado = 'ok'; st.tend = d2.tendencias || []; } }
    catch (e) { st.estado = 'error'; st.error = 'Sin conexión con el servidor'; } pintar(); };
  const buscar = async () => { if (!st.q.trim()) return; st.estado = 'cargando'; st.error = ''; pintar();
    try { const d2 = await mlLlamar('modo=buscar&q=' + encodeURIComponent(st.q)); if (!d2.ok) { st.error = d2.error || 'Mercado Libre no respondió'; st.res = []; } else { st.res = d2.resultados || []; if (!st.res.length) st.error = 'No hay productos de catálogo con esa búsqueda.'; } }
    catch { st.error = 'Sin conexión con el servidor'; } st.estado = 'ok'; pintar(); };
  d.onchange = e => { if (e.target.dataset.mlcat !== undefined) { st.cat = e.target.value; store.set('mlCat', st.cat); cargar(); } };
  d.oninput = e => { if (e.target.dataset.mlq !== undefined) st.q = e.target.value; };
  d.onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.mlq !== undefined) { e.preventDefault(); buscar(); } };
  d.onclick = e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mlt) buscarModelos(b.dataset.mlt);
    if (b.hasAttribute('data-mlre')) cargar();
    if (b.hasAttribute('data-mlvolver')) { st.res = []; st.error = ''; pintar(); }
    if (b.hasAttribute('data-mlbus')) buscar(); };
  pintar(); d.showModal(); cargar();
}
// botón en el buscador de modelos
const _mlRenderBuscar = renderBuscar3D;
renderBuscar3D = function () {
  _mlRenderBuscar.apply(this, arguments);
  const h = $('#buscar3d .hero'); if (!h || h.querySelector('.ml-hbtn')) return;
  h.insertAdjacentHTML('beforeend', '<div class="ml-hbtn"><button type="button" class="btn ghost" id="mlVende">🔥 Qué se vende en Mercado Libre</button></div>');
  $('#mlVende').onclick = mlQueSeVende;
};

document.head.insertAdjacentHTML('beforeend', `<style>
.ml-pr{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;margin:8px 0 0;padding:8px 10px;border-radius:10px;background:rgba(255,230,0,.16);border:1px solid rgba(230,190,0,.45);font-size:13.5px}.ml-pr small{flex-basis:100%;color:var(--muted);font-size:12px}.ml-logo{font-weight:800}
body.dark .ml-pr{background:rgba(255,230,0,.08)}
.ml-box{margin-top:12px;border-top:1px dashed var(--line);padding-top:8px}.ml-box summary{cursor:pointer;font-weight:800}.ml-box summary small{color:var(--muted);font-weight:600}
.ml-fila{display:grid;grid-template-columns:1fr auto auto 30px;gap:8px;align-items:center;font-size:13.5px;padding:4px 0;border-bottom:1px solid var(--line)}.ml-fila span:nth-child(2),.ml-fila span:nth-child(3){text-align:right;font-weight:700;min-width:76px}.ml-cab{font-size:11.5px;color:var(--muted);text-transform:uppercase;font-weight:800}.ml-cab span{font-weight:800!important}
.ml-fijos{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px 8px}@media (max-width:860px){.ml-fijos{grid-template-columns:1fr 1fr}}
.mldlg{width:min(620px,94vw)}.mldlg .fld input:not([type=checkbox]):not([type=radio]),.mldlg .fld select{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit}.mldlg textarea{width:100%;font:inherit;font-size:13px;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--bg);color:var(--ink);margin-top:6px}
.ml-sec{margin:12px 0 0}.ml-sec>small{color:var(--muted)}
.ml-copy{display:flex;gap:8px;align-items:center;padding:6px 8px;margin-top:6px;border:1px solid var(--line);border-radius:10px}.ml-copy span{flex:1;font-size:14px}.ml-copy small{color:var(--muted);white-space:nowrap}
.ml-ficha{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:13px;margin-top:6px}.ml-ficha span{color:var(--muted)}
.ml-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.ml-tags span{border:1px solid var(--line);border-radius:99px;padding:3px 10px;font-size:12.5px}
.ml-hbtn{flex-basis:100%;margin-top:6px}
.ml-trae{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}.ml-trae select{padding:7px 9px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px}
.ml-resbar{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.ml-q{display:flex;gap:6px}.ml-q input{flex:1;min-width:0}
.ml-tend{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.ml-tend .chip b{color:var(--accent);margin-right:2px}
.ml-res{display:grid;gap:6px;margin-top:10px;max-height:50vh;overflow:auto}.ml-it{display:grid;grid-template-columns:48px 1fr;gap:10px;align-items:center}.ml-it img{width:48px;height:48px;object-fit:cover;border-radius:8px}.ml-it a{color:var(--ink);font-weight:600;font-size:13.5px}.ml-it small{display:block;color:var(--muted)}
.ml-conf ol{margin:8px 0 10px;padding-left:20px;font-size:13.5px;line-height:1.55}.ml-conf code{font-size:12px;background:var(--bg);padding:1px 5px;border-radius:6px;word-break:break-all}
</style>`);
