/* ============================== MEJORAS DEL TALLER (2) ==============================
   1) Seguimiento de presupuestos enviados: a los N días sin respuesta, recordatorio por WhatsApp desde el Inicio.
   2) Monotributo: ventas de los últimos 12 meses contra el tope de tu categoría (en Caja y aviso en el Inicio).
   3) Resumen de la semana en el Inicio (abierto los lunes). */

const diasDesde = f => f ? Math.floor((Date.now() - new Date(f + 'T12:00')) / 864e5) : 0;
const waNum = t => { t = String(t || '').replace(/\D/g, ''); return t ? (t.length <= 10 ? '549' + t : t) : ''; };

/* ---------- 1) Seguimiento de presupuestos ---------- */
const segCfg = () => ({ dias: 3, ...(store.get('cotSeguir') || {}) });
function presupuestosASeguir() {
  const n = segCfg().dias; return (store.get('cotizaciones') || []).filter(x => x.estado === 'enviado' && !x.noSeguir && diasDesde(x.actualizado || x.creado) >= n && (!x.recordado || diasDesde(x.recordado) >= 7) && (+x.recordatorios || 0) < 2);
}
const segTexto = x => `¡Hola${x.cliente ? ' ' + x.cliente : ''}! ¿Pudiste ver el presupuesto ${x.num || ''} por ${money(+x.total || 0)}? Si querés cambiamos algo (colores, cantidad, medidas) o lo ajustamos a tu fecha. ¡Quedo atento! — ${Settings.brand}`;
function segMarcar(num, campo) {
  const l = store.get('cotizaciones') || [], x = l.find(y => y.num === num); if (!x) return;
  if (campo === 'recordado') { x.recordado = today(); x.recordatorios = (+x.recordatorios || 0) + 1; } else x.noSeguir = 1;
  saveList('cotizaciones', l);
}

/* ---------- 2) Monotributo ---------- */
const MONO_CATS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
const monoCfg = () => ({ cat: '', tope: 0, extra: 0, ...(store.get('monotributo') || {}) });
function monoEstado() {
  const c = monoCfg(), desde = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const ventas = (store.get('orders') || []).filter(o => o.estado !== 'cancelado' && orderDate(o) >= desde && orderDate(o) <= today()).reduce((a, o) => a + (+o.precio || 0), 0);
  const total = ventas + (+c.extra || 0), pct = +c.tope > 0 ? total / c.tope * 100 : 0;
  return { ...c, ventas, total, pct, falta: Math.max(0, (+c.tope || 0) - total), nivel: !(+c.tope > 0) ? '' : pct >= 100 ? 'pasado' : pct >= 80 ? 'cerca' : 'ok' };
}
function monoBox() {
  const m = monoEstado(), color = m.nivel === 'pasado' ? '#e63946' : m.nivel === 'cerca' ? '#e9a23b' : '#2a9d8f';
  return `<div class="box mono-box"><h3>🧾 Monotributo <small class="note">ventas de los últimos 12 meses</small></h3>
    <div class="mono-cfg"><div class="fld"><label class="l">Tu categoría</label><select data-mono="cat"><option value="">—</option>${MONO_CATS.map(k => `<option${k === m.cat ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="fld"><label class="l">Tope anual de tu categoría <em>${esc(Settings.currency)}</em></label><input type="number" min="0" step="100000" data-mono="tope" value="${+m.tope || ''}" placeholder="ej. 10000000"></div>
      <div class="fld"><label class="l">Ventas fuera del taller <em>últimos 12 meses</em></label><input type="number" min="0" step="1000" data-mono="extra" value="${+m.extra || ''}" placeholder="0"></div></div>
    ${+m.tope > 0 ? `<div class="mono-bar"><span style="width:${Math.min(100, m.pct).toFixed(1)}%;background:${color}"></span></div>
      <p style="margin:6px 0 0"><b>${money(m.total)}</b> de ${money(m.tope)} · <b style="color:${color}">${Math.round(m.pct)}%</b> ${m.nivel === 'pasado' ? '⚠ Te pasaste del tope: consultá a tu contador para recategorizarte.' : m.nivel === 'cerca' ? `⚠ Te quedan ${money(m.falta)} antes del tope.` : `· te quedan ${money(m.falta)}.`}</p>` : '<p class="note" style="margin:6px 0 0">Cargá el tope anual de tu categoría y te aviso cuando te acerques.</p>'}
    <p class="note" style="margin:6px 0 0">Suma los pedidos no cancelados de los últimos 12 meses (hasta hoy, a la fecha de entrega) más lo que cargues aparte. Los topes cambian dos veces por año: <a href="https://www.afip.gob.ar/monotributo/categorias.asp" target="_blank" rel="noopener">ver los de ARCA ↗</a>. Es una guía: lo que vale es lo que facturaste.</p></div>`;
}
const _msCaja = renderCaja;
renderCaja = function () {
  _msCaja(); const C = $('#caja'), h = C && C.querySelector('.hero'); if (!h) return;
  h.insertAdjacentHTML('afterend', monoBox());
  C.querySelector('.mono-box').addEventListener('change', e => { const k = e.target.dataset.mono; if (!k) return; const c = monoCfg(); c[k] = k === 'cat' ? e.target.value : Math.max(0, +e.target.value || 0); store.set('monotributo', c); renderCaja(); });
};

/* ---------- 3) Resumen de la semana ---------- */
function resumenSemana() {
  const hoy = today(), d7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), d14 = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const os = (store.get('orders') || []).filter(o => o.estado !== 'cancelado'), en = (a, b) => os.filter(o => { const f = orderDate(o); return f > a && f <= b; });
  const sem = en(d7, hoy), ant = en(d14, d7), suma = l => l.reduce((a, o) => a + (+o.precio || 0), 0);
  const q = cotCfg(), porH = typeof mjPorHora === 'function' ? mjPorHora(q) : 0;
  const gan = sem.reduce((a, o) => { const g = typeof gananciaReal === 'function' ? gananciaReal(o, q, porH) : null; return a + (g ? g.gReal : (+o.precio || 0) - (+o.costo || 0)); }, 0);
  const act = os.filter(o => o.estado !== 'entregado'), porCobrar = act.reduce((a, o) => a + Math.max(0, (+o.precio || 0) - (+o.sena || 0)), 0);
  const enviados = (store.get('cotizaciones') || []).filter(c => c.estado === 'enviado'), compras = typeof shoppingList === 'function' ? shoppingList() : [];
  return { ventas: suma(sem), antes: suma(ant), n: sem.length, gan, porCobrar, deben: act.filter(o => (+o.precio || 0) > (+o.sena || 0)).length, enviados: enviados.length, compras, mono: monoEstado() };
}
function resumenHTML() {
  const r = resumenSemana(), dif = r.antes ? Math.round((r.ventas - r.antes) / r.antes * 100) : null, lunes = new Date().getDay() === 1;
  return `<details class="box in-sem"${lunes ? ' open' : ''}><summary>📅 Resumen de la semana <small class="note">últimos 7 días${lunes ? ' · ¡buen lunes!' : ''}</small></summary>
    <div class="cards4" style="margin-top:10px"><div class="stat"><small>Vendiste</small><b>${money(r.ventas)}</b><small>${r.n} pedido${r.n === 1 ? '' : 's'}${dif !== null ? ` · ${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif)}% vs. la anterior` : ''}</small></div>
      <div class="stat"><small>Ganaste</small><b>${money(r.gan)}</b><small>con fallas, envíos y comisiones</small></div>
      <div class="stat"><small>Te deben</small><b>${money(r.porCobrar)}</b><small>${r.deben} pedido${r.deben === 1 ? '' : 's'}</small></div>
      <div class="stat"><small>Presupuestos sin respuesta</small><b>${r.enviados}</b><small><a href="#/quote" data-in-hist>ver</a></small></div></div>
    <p style="margin:10px 0 0">${r.compras.length ? `🛒 Para comprar: ${r.compras.slice(0, 5).map(c => esc(c.txt)).join(', ')}${r.compras.length > 5 ? '…' : ''} · <a href="#/admin/compras">lista de compras</a>` : '🛒 No hace falta comprar nada.'}
    ${r.mono.nivel ? `<br>🧾 Monotributo: ${Math.round(r.mono.pct)}% del tope${r.mono.nivel !== 'ok' ? ' ⚠' : ''} · <a href="#/caja">ver</a>` : ''}</p></details>`;
}

/* ---------- Inicio: seguimiento y resumen ---------- */
const _msInicio = renderInicio;
renderInicio = function () {
  _msInicio();
  const P = $('#inicio'), A = P && P.querySelector('.in-avisos'); if (!A) return;
  const seg = presupuestosASeguir(), m = monoEstado(), extra = [];
  if (m.nivel === 'pasado' || m.nivel === 'cerca') extra.push(`🧾 Monotributo: llevás el <b>${Math.round(m.pct)}%</b> del tope de tu categoría${m.nivel === 'pasado' ? ' (te pasaste)' : ''}: <a href="#/caja">ver</a>`);
  if (extra.length) { if (A.classList.contains('ok')) { A.classList.remove('ok'); A.innerHTML = '<a href="#/hoy">Ver el día completo →</a>'; } A.insertAdjacentHTML('afterbegin', extra.map(x => `<div>${x}</div>`).join('')); }
  if (seg.length) A.insertAdjacentHTML('afterend', `<div class="box in-seg"><h3>💬 Presupuestos para recordar <small class="note">enviados hace ${segCfg().dias} días o más, sin respuesta</small></h3>
    ${seg.slice(0, 6).map(x => `<div class="in-segit"><span><b>${esc(x.cliente || 'Sin nombre')}</b> · ${esc(x.num || '')} · ${money(+x.total || 0)} <small class="note">hace ${diasDesde(x.actualizado || x.creado)} días${x.recordatorios ? ' · ya le recordaste 1 vez' : ''}</small></span>
      <span>${waNum(x.contacto) ? `<a class="btn acc sm" href="https://wa.me/${waNum(x.contacto)}?text=${encodeURIComponent(segTexto(x))}" target="_blank" rel="noopener" data-segr="${esc(x.num)}">💬 Recordar</a>` : `<button type="button" class="btn ghost sm" data-segc="${esc(x.num)}">📋 Copiar mensaje</button>`} <button type="button" class="btn ghost sm" data-segn="${esc(x.num)}" title="No volver a mostrarlo">No insistir</button></span></div>`).join('')}
    <p class="note" style="margin:6px 0 0">Si te respondió, cambiá el estado en el historial de presupuestos. Días para recordar: <input type="number" min="1" max="30" value="${segCfg().dias}" data-segd style="width:52px;border:1px solid var(--line);border-radius:8px;padding:3px;background:var(--bg);color:var(--ink)"></p></div>`);
  const S = P.querySelector('.in-seg');
  if (S) S.addEventListener('click', e => { const t = e.target.closest('[data-segr],[data-segc],[data-segn]'); if (!t) return;
    if (t.dataset.segr) { segMarcar(t.dataset.segr, 'recordado'); setTimeout(renderInicio, 400); }
    if (t.dataset.segc) { const x = seg.find(y => y.num === t.dataset.segc); navigator.clipboard?.writeText(segTexto(x)).then(() => toast('Mensaje copiado ✔')); segMarcar(t.dataset.segc, 'recordado'); renderInicio(); }
    if (t.dataset.segn) { segMarcar(t.dataset.segn, 'no'); renderInicio(); } });
  if (S) S.querySelector('[data-segd]').onchange = e => { store.set('cotSeguir', { ...segCfg(), dias: Math.max(1, Math.min(30, +e.target.value || 3)) }); renderInicio(); };
  const ult = P.querySelector('.in-ult'); if (ult) ult.insertAdjacentHTML('beforebegin', resumenHTML());
  const det = P.querySelector('.in-sem [data-in-hist]'); if (det) det.onclick = () => setTimeout(() => { const b = document.querySelector('[data-ctab="historial"]'); if (b) b.click(); }, 120);
};

document.head.insertAdjacentHTML('beforeend', `<style>
.mono-box{margin:14px 0}.mono-box h3{margin:0 0 8px}.mono-cfg{display:grid;grid-template-columns:110px 1fr 1fr;gap:8px}@media (max-width:700px){.mono-cfg{grid-template-columns:1fr}}
.mono-cfg select,.mono-cfg input{width:100%;box-sizing:border-box;padding:8px 9px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit}
.mono-bar{height:12px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:10px}.mono-bar span{display:block;height:100%;border-radius:99px}
.in-seg{margin-top:12px}.in-seg h3{margin:0 0 6px}.in-segit{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)}
.in-sem{margin:16px 0}.in-sem summary{cursor:pointer;font-weight:800;font-size:16px}.in-sem .stat small{display:block}
</style>`);
