/* ============================== RECORRIDO DEL TALLER ==============================
   Ordena el menú Negocio por etapas del trabajo (crear → vender → producir → cobrar) y muestra,
   arriba de cada sección del negocio, la barra del recorrido con la etapa actual y el paso siguiente.
   Los botones del menú se mueven (no se copian), así conservan lo que hace cada uno. */
const FLUJO_ETAPAS = [
  { n: '1', id: 'crear', nombre: 'Buscar y crear', ir: 'buscar3d', desc: 'Ideas, modelos y diseños', items: ['buscar3d', 'biblioteca', 'asistente', 'navDesigns', 'estudio3d', 'personalizar', 'tagsqr'], vistas: ['buscar3d', 'biblioteca', 'asistente', 'estudio3d', 'personalizar', 'tagsqr'] },
  { n: '', id: 'listos', nombre: 'Productos listos', items: ['colecciones', 'nuevas', 'hogar', 'celebraciones', 'regalos', 'mixos'] },
  { n: '2', id: 'vender', nombre: 'Vender', ir: 'vender', desc: 'Presupuesto, clientes, tienda y productos listos', items: ['vender', 'quote', 'calculador', 'clientes', 'catalog', 'portada', 'navGift'], vistas: ['vender', 'quote', 'calculador', 'clientes', 'catalog', 'portada', 'colecciones', 'nuevas', 'hogar', 'celebraciones', 'regalos', 'mixos'] },
  { n: '3', id: 'producir', nombre: 'Producir', ir: 'orders', desc: 'Pedidos, agenda e impresión', items: ['orders', 'navAgenda', 'plan', 'spools'], vistas: ['orders', 'agenda', 'plan', 'spools'] },
  { n: '4', id: 'cobrar', nombre: 'Cobrar y controlar', ir: 'caja', desc: 'Caja, números y administración', items: ['caja', 'stats', 'admin'], vistas: ['caja', 'stats', 'admin'] },
];
const FLUJO_PASOS = FLUJO_ETAPAS.filter(e => e.n);

(function ordenarMenu() {
  const m = $('#ddBiz').closest('.dd').querySelector('.ddm'), btn = k => m.querySelector(`[data-go="${k}"]`) || m.querySelector('#' + k);
  const usados = new Set(), col = (titulo, keys, cls = '') => {
    const bs = keys.map(btn).filter(Boolean); bs.forEach(b => usados.add(b)); if (!bs.length) return null;
    const g = document.createElement('div'); g.className = 'ddg ' + cls; g.innerHTML = `<div class="ddh">${titulo}</div>`; bs.forEach(b => g.appendChild(b)); return g;
  };
  const cols = [col('☀ Para empezar el día', ['hoy'], 'inicio'), ...FLUJO_ETAPAS.map(e => col(e.n ? `<b>${e.n}</b> ${e.nombre}` : e.nombre, e.items, e.n ? '' : 'sub'))];
  const resto = [...m.children].filter(b => b.matches('button') && !usados.has(b) && b.id !== 'navTour');
  cols.push(col('Más', resto.map(b => b.dataset.go || b.id)), col('Ayuda', ['navTour'], 'ayuda'));
  m.innerHTML = ''; m.classList.add('flujo-menu');
  // en la compu: columnas Hoy + Crear · Vender (+ productos listos) · Producir · Cobrar
  const grupo = (...gs) => { const d = document.createElement('div'); d.className = 'ddcol'; gs.filter(Boolean).forEach(g => d.appendChild(g)); return d.children.length ? d : null; };
  const [hoy, crear, listos, vender, producir, cobrar, mas, ayuda] = cols;
  [grupo(hoy, crear), grupo(vender, listos), grupo(producir, mas), grupo(cobrar, ayuda)].filter(Boolean).forEach(d => m.appendChild(d));
})();

/* Barra del recorrido (solo el taller, no clientes) */
document.querySelector('main').insertAdjacentHTML('afterbegin', '<nav id="flujo" class="flujo owner hidden" aria-label="Recorrido del taller"></nav>');
function flujoPintar() {
  const el = $('#flujo'); if (!el) return;
  const v = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'hub', et = FLUJO_PASOS.find(e => e.vistas.includes(v));
  if (CUSTOMER || (!et && v !== 'hoy')) { el.classList.add('hidden'); return; }
  const i = et ? FLUJO_PASOS.indexOf(et) : -1, sig = FLUJO_PASOS[i + 1];
  const pend = (store.get('orders') || []).filter(o => ['pendiente', 'imprimiendo'].includes(o.estado)).length;
  const extra = { producir: pend ? `<em>${pend}</em>` : '' };
  el.innerHTML = `<a class="fl-hoy${v === 'hoy' ? ' on' : ''}" href="#/hoy" title="Resumen del día">☀ Hoy</a>
    <ol>${FLUJO_PASOS.map((e, k) => `<li class="${k === i ? 'on' : k < i ? 'ya' : ''}"><a href="#/${e.ir}" title="${esc(e.desc)}"><b>${e.n}</b><span>${e.nombre}</span>${extra[e.id] || ''}</a></li>`).join('')}</ol>
    ${sig ? `<a class="fl-sig" href="#/${sig.ir}">Siguiente: ${sig.nombre} →</a>` : v === 'hoy' ? '<a class="fl-sig" href="#/buscar3d">Empezar: Buscar y crear →</a>' : ''}`;
  el.classList.remove('hidden');
}
window.addEventListener('hashchange', flujoPintar); flujoPintar();
// marca «Negocio» como activo en cualquier sección del negocio
window.addEventListener('hashchange', () => { const v = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]; if (v && v !== 'tool' && FLUJO_ETAPAS.some(e => (e.vistas || e.items).includes(v)) || v === 'hoy') $('#ddBiz').classList.add('on'); });

document.head.insertAdjacentHTML('beforeend', `<style>
.ddm.flujo-menu{min-width:0}
.ddm.flujo-menu .ddcol{display:flex;flex-direction:column;gap:2px;min-width:0}
.ddm.flujo-menu .ddg{display:flex;flex-direction:column;padding:4px 2px 6px}
.ddm.flujo-menu .ddh{font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);padding:6px 10px 4px;display:flex;gap:6px;align-items:center}
.ddm.flujo-menu .ddh b{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--accent);color:#fff;font-size:11px}
.ddm.flujo-menu .ddg.sub .ddh{padding-top:2px}
.ddm.flujo-menu .ddg.inicio .navbtn{font-weight:800}
.ddm.flujo-menu .navbtn{white-space:nowrap}
@media (min-width:861px){
  .dd.open .ddm.flujo-menu{display:grid;position:fixed;top:58px;right:16px;left:auto;grid-template-columns:repeat(4,minmax(170px,1fr));gap:4px 8px;width:min(860px,calc(100vw - 40px));padding:10px}
  .ddm.flujo-menu .ddcol+.ddcol{border-left:1px solid var(--line);padding-left:6px}
}
@media (max-width:860px){ .ddm.flujo-menu .ddg{border-top:1px solid var(--line)} .ddm.flujo-menu .ddcol:first-child .ddg:first-child{border-top:0} }
#flujo{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;padding:8px 10px;background:var(--card);border:1px solid var(--line);border-radius:14px}
#flujo.hidden{display:none}
#flujo ol{display:flex;gap:4px;list-style:none;margin:0;padding:0;flex:1 1 auto;min-width:0;overflow-x:auto}
#flujo li{flex:1 1 0;min-width:0}
#flujo a{display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:10px;color:var(--ink);text-decoration:none;font-weight:700;font-size:13.5px;white-space:nowrap}
#flujo li a b{display:inline-grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--line);font-size:12px}
#flujo li a span{overflow:hidden;text-overflow:ellipsis}
#flujo li a em{font-style:normal;background:#f4a261;color:#fff;border-radius:99px;padding:0 7px;font-size:12px}
#flujo li.ya a b{border-color:var(--accent);color:var(--accent)}
#flujo li.on a{background:var(--dark);color:#fff}#flujo li.on a b{background:var(--accent);border-color:var(--accent);color:#fff}
#flujo a:hover{background:var(--bg)}#flujo li.on a:hover{background:var(--dark)}
#flujo .fl-hoy.on{background:var(--dark);color:#fff}
#flujo .fl-sig{color:var(--accent);flex:none}
@media (max-width:860px){ #flujo{margin:0 0 10px;padding:6px;gap:6px} #flujo li{flex:none} #flujo li a span{display:none} #flujo li.on a span{display:inline} #flujo .fl-sig{flex:1 1 100%;justify-content:center;padding:4px} }
</style>`);
