/* ============================== INICIO DEL TALLER ==============================
   Portada del dueño al abrir el taller: saludo, lo pendiente del día, accesos rápidos,
   las 4 etapas del recorrido con sus secciones y lo último que se movió (pedidos y presupuestos). */
function renderInicio() {
  const P = $('#inicio'); if (!P) return;
  const hr = new Date().getHours(), saludo = hr < 6 ? 'Buenas noches' : hr < 13 ? 'Buen día' : hr < 20 ? 'Buenas tardes' : 'Buenas noches';
  const all = ordersAll(), act = all.filter(o => !['entregado', 'cancelado'].includes(o.estado)), t = today(), man = ymdLocal(new Date(Date.now() + 864e5));
  const toPrint = act.filter(o => ['pendiente', 'imprimiendo'].includes(o.estado) && !stepDone(o, 'impreso')), imprimiendo = act.filter(o => printing(o));
  const listos = act.filter(o => o.estado === 'listo' || (stepDone(o, 'impreso') && stepDone(o, 'empaque')));
  const late = act.filter(o => o.entrega && o.entrega < t), pronto = act.filter(o => o.entrega && o.entrega >= t && o.entrega <= man);
  const saldo = act.reduce((a, o) => a + Math.max(0, (+o.precio || 0) - (+o.sena || 0)), 0);
  const cots = store.get('cotizaciones') || [], enviados = cots.filter(c => c.estado === 'enviado');
  const lowSp = (store.get('spools') || []).filter(s => s.resto <= (store.get('spoolAlert') ?? 150));
  const fecha = d => d ? d.split('-').reverse().slice(0, 2).join('/') : '';
  const stat = (n, label, href, warn) => `<a class="in-stat${warn ? ' warn' : ''}" href="${href}"><b>${n}</b><small>${label}</small></a>`;
  const avisos = [
    late.length && `⚠ <b>${late.length} pedido${late.length > 1 ? 's' : ''} atrasado${late.length > 1 ? 's' : ''}</b>: ${late.slice(0, 4).map(o => esc(o.cliente || 'Cliente')).join(', ')}`,
    pronto.length && `📅 Para entregar hoy o mañana: ${pronto.slice(0, 4).map(o => esc(o.cliente || 'Cliente')).join(', ')}`,
    enviados.length && `📤 ${enviados.length} presupuesto${enviados.length > 1 ? 's' : ''} enviado${enviados.length > 1 ? 's' : ''} esperando respuesta`,
    lowSp.length && `🧵 Queda poco filamento: ${lowSp.slice(0, 3).map(s => esc(`${s.material || ''} ${s.nombre || s.color || ''}`.trim())).join(', ')}`,
  ].filter(Boolean);
  // secciones de cada etapa, con el texto del botón del menú (así quedan iguales al menú)
  const boton = k => document.querySelector(`#dd .ddm [data-go="${k}"]`) || document.querySelector('#dd .ddm #' + k);
  const sub = k => { const b = boton(k); return b ? `<button type="button" class="in-link" data-in="${esc(k)}">${esc(b.textContent.trim())}</button>` : ''; };
  const etapas = FLUJO_ETAPAS.filter(e => e.n).map(e => {
    const extra = e.id === 'vender' ? FLUJO_ETAPAS.find(x => x.id === 'listos') : null;
    const cuenta = { producir: toPrint.length + imprimiendo.length ? `${toPrint.length} para imprimir` : '', vender: enviados.length ? `${enviados.length} presupuesto${enviados.length > 1 ? 's' : ''} enviado${enviados.length > 1 ? 's' : ''}` : '', cobrar: saldo ? `${money(saldo)} por cobrar` : '' }[e.id] || '';
    return `<div class="in-et"><a class="in-eth" href="#/${e.ir}"><span class="in-n">${e.n}</span><span><b>${e.nombre}</b><small>${e.desc}${cuenta ? ` · <em>${cuenta}</em>` : ''}</small></span><span class="in-go">→</span></a>
      <div class="in-links">${e.items.map(sub).join('')}${extra ? `<span class="in-sep">Productos listos</span>${extra.items.map(sub).join('')}` : ''}</div></div>`;
  }).join('');
  const ultimos = [...all].sort((a, b) => String(b.creado || b.fecha || '').localeCompare(String(a.creado || a.fecha || ''))).slice(0, 4);
  const ESTC = { borrador: '📝', enviado: '📤', aceptado: '✅', rechazado: '❌' };
  P.innerHTML = `<div class="in-hero"><div><p class="in-kick">${esc(Settings.brand)}</p><h1>${hr >= 6 && hr < 20 ? '☀' : '🌙'} ${saludo}</h1><p>${new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}${imprimiendo.length ? ` · 🖨 imprimiendo: ${imprimiendo.map(o => esc(o.producto || 'pedido')).join(', ')}` : ''}</p></div>
      <div class="in-acc"><a class="btn acc" href="#/quote" data-in-cot>＋ Nuevo presupuesto</a><a class="btn ghost" href="#/kit">🎒 Kit escolar</a><a class="btn ghost" href="#/buscar3d">🔎 Buscar modelo</a><a class="btn ghost" href="#/orders">📋 Pedidos</a><a class="btn ghost" href="#/">🛠 Herramientas de diseño</a></div></div>
    <div class="in-stats">${stat(toPrint.length, 'Para imprimir', '#/hoy')}${stat(late.length, 'Atrasados', '#/hoy', late.length)}${stat(listos.length, 'Listos para entregar', '#/hoy')}${stat(money(saldo), 'Por cobrar', '#/orders')}</div>
    ${avisos.length ? `<div class="box in-avisos">${avisos.map(a => `<div>${a}</div>`).join('')}<a href="#/hoy">Ver el día completo →</a></div>` : `<div class="box in-avisos ok">✔ Nada urgente. <a href="#/hoy">Ver el día completo →</a></div>`}
    <h2 class="in-h2">Recorrido del taller</h2><div class="in-etapas">${etapas}</div>
    <div class="in-ult">
      <div class="box"><h3>📋 Últimos pedidos</h3>${ultimos.map(o => `<a class="in-row" href="#/orders"><span><b>${esc(o.cliente || 'Cliente')}</b> · ${esc(o.producto || '')}</span><small>${esc(o.estado || '')}${o.entrega ? ' · entrega ' + fecha(o.entrega) : ''}</small></a>`).join('') || '<p class="note">Todavía no hay pedidos.</p>'}</div>
      <div class="box"><h3>💲 Últimos presupuestos</h3>${cots.slice(0, 4).map(c => `<a class="in-row" href="#/quote" data-in-hist><span>${ESTC[c.estado] || '📝'} <b>${esc(c.num || '')}</b> · ${esc(c.cliente || 'Sin cliente')}</span><small>${money(c.total)}</small></a>`).join('') || '<p class="note">Todavía no guardaste presupuestos.</p>'}</div>
    </div>`;
  P.querySelectorAll('[data-in]').forEach(b => b.onclick = () => { const x = boton(b.dataset.in); if (x) x.click(); });
  const cot = P.querySelector('[data-in-cot]'); if (cot) cot.onclick = () => { cotTab = 'nuevo'; };
  P.querySelectorAll('[data-in-hist]').forEach(a => a.onclick = () => { cotTab = 'historial'; });
}

/* El taller abre en Inicio (solo el dueño; Herramientas sigue en su botón) */
document.querySelector('main').insertAdjacentHTML('beforeend', '<section id="inicio" class="page hidden"></section>');
$('header.top nav').insertAdjacentHTML('afterbegin', '<button class="navbtn owner" id="navInicio">Inicio</button>');
$('#navInicio').onclick = () => { location.hash = '#/inicio'; };
$('#brand').addEventListener('click', e => { if (!CUSTOMER) { e.stopImmediatePropagation(); location.hash = '#/inicio'; } }, true);
if (!CUSTOMER && /^#?\/?$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/inicio');
window.addEventListener('hashchange', () => $('#navInicio').classList.toggle('on', /^#\/inicio/.test(location.hash)));
$('#navInicio').classList.toggle('on', /^#\/inicio/.test(location.hash));

document.head.insertAdjacentHTML('beforeend', `<style>
#inicio .in-hero{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between;margin:6px 0 16px}
#inicio .in-hero h1{margin:0;font-size:clamp(28px,4vw,40px)}#inicio .in-hero p{margin:4px 0 0;color:var(--muted)}#inicio .in-kick{font-weight:800;color:var(--accent)!important;text-transform:uppercase;letter-spacing:.06em;font-size:12.5px}
#inicio .in-acc{display:flex;flex-wrap:wrap;gap:8px}
#inicio .in-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:14px}
#inicio .in-stat{display:flex;flex-direction:column;gap:2px;padding:14px 16px;background:var(--card);border:1px solid var(--line);border-radius:14px;color:var(--ink);text-decoration:none}
#inicio .in-stat b{font-size:26px}#inicio .in-stat small{color:var(--muted);font-weight:700}#inicio .in-stat:hover{border-color:var(--accent)}#inicio .in-stat.warn b{color:#e63946}
#inicio .in-avisos{display:flex;flex-direction:column;gap:4px;border-left:5px solid #f4a261}#inicio .in-avisos.ok{border-left-color:#2a9d8f;flex-direction:row;gap:8px}#inicio .in-avisos a{font-weight:700;color:var(--accent)}
#inicio .in-h2{margin:22px 0 10px}
#inicio .in-etapas{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
#inicio .in-et{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px}
#inicio .in-eth{display:flex;gap:12px;align-items:center;padding:10px;border-radius:12px;color:var(--ink);text-decoration:none}#inicio .in-eth:hover{background:var(--bg)}
#inicio .in-eth small{display:block;color:var(--muted)}#inicio .in-eth em{font-style:normal;color:#e76f51;font-weight:700}
#inicio .in-n{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:50%;background:var(--accent);color:#fff;font-weight:800;font-size:18px}
#inicio .in-go{margin-left:auto;color:var(--accent);font-weight:800;font-size:18px}
#inicio .in-links{display:flex;flex-wrap:wrap;gap:6px;padding:4px 10px 10px}
#inicio .in-link{border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:6px 11px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}#inicio .in-link:hover{border-color:var(--accent)}
#inicio .in-sep{flex:1 1 100%;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin-top:4px}
#inicio .in-ult{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}
#inicio .in-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px dashed var(--line);color:var(--ink);text-decoration:none}#inicio .in-row small{color:var(--muted);white-space:nowrap}
@media (max-width:860px){ #navInicio{display:none} } /* en el celular, el logo lleva a Inicio */
@media (max-width:860px){ #inicio .in-stats{grid-template-columns:repeat(2,1fr)} #inicio .in-etapas,#inicio .in-ult{grid-template-columns:1fr} #inicio .in-acc .btn{flex:1 1 45%;justify-content:center} #inicio .in-stat b{font-size:22px} }
</style>`);
