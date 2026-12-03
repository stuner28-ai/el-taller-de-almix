/* ============================== SECCIÓN VENDER (estilo STL Seller) ==============================
   Todo lo de vender impresiones 3D en un solo lugar (#/vender):
   1) Top 10 más vendidos de Mercado Libre por nicho de impresión 3D (llaveros, macetas, figuras…).
      ML solo los da con tu cuenta conectada; sin conexión, abre la página pública de más vendidos de ese nicho.
   2) Tus 10 impresiones más vendidas (de tus pedidos), con un toque para armar la publicación.
   3) Las herramientas de venta: precio para ML, publicación, qué se busca, ventas, preguntas, subir precios. */

const VND_NICHOS = [
  ['llavero', '🔑 Llaveros'], ['maceta', '🪴 Macetas'], ['figura de accion', '🦸 Figuras'], ['lampara velador', '💡 Lámparas'],
  ['organizador escritorio', '🗂 Organizadores'], ['soporte celular', '📱 Soportes de celu'], ['porta auriculares', '🎧 Porta auriculares'],
  ['mate', '🧉 Mates'], ['cortante galletas', '🍪 Cortantes'], ['dados rol', '🎲 Dados y juegos'], ['adorno navidad', '🎄 Navidad'], ['portalapices', '✏️ Portalápices'],
];
const VND = { nicho: store.get('vndNicho') || 'llavero', cache: {}, cargando: false, dias: store.get('vndDias') ?? 0 };

function vndTusTop(dias) {
  const desde = dias ? new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10) : '';
  const m = new Map();
  for (const o of store.get('orders') || []) {
    if (o.estado === 'cancelado' || !o.producto) continue;
    const f = String(o.creado || '').slice(0, 10); if (desde && f && f < desde) continue;
    const nom = String(o.producto).replace(/\s*×\d+$/, '').trim(), k = nom.toLowerCase().replace(/\s+/g, ' ');
    const x = m.get(k) || { nombre: nom, unidades: 0, pedidos: 0, total: 0, ml: 0 };
    const c = Math.max(1, +o.cant || 1); x.unidades += c; x.pedidos++; x.total += +o.precio || 0; if (o.mlId) x.ml++;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.unidades - a.unidades || b.total - a.total).slice(0, 10);
}

function vndTopHTML() {
  const r = VND.cache[VND.nicho], nom = (VND_NICHOS.find(n => n[0] === VND.nicho) || [, VND.nicho])[1];
  const chips = VND_NICHOS.map(([k, n]) => `<button type="button" class="chip${k === VND.nicho ? ' on' : ''}" data-vnich="${esc(k)}">${n}</button>`).join('');
  const linkML = r && r.cat ? `<a class="btn ghost sm" href="https://www.mercadolibre.com.ar/mas-vendidos/${encodeURIComponent(r.cat)}" target="_blank" rel="noopener">🏆 Ver el top de «${esc(r.catNombre || nom)}» en Mercado Libre ↗</a>` : '';
  const buscar = `<button type="button" class="btn ghost sm" data-vb3d="${esc(VND.nicho)}">🔎 Buscar modelos 3D de ${esc(nom.replace(/^\S+\s/, '').toLowerCase())}</button>`;
  let cuerpo = '';
  if (VND.cargando && !r) cuerpo = '<p class="note"><span class="b3spin"></span> Consultando Mercado Libre…</p>';
  else if (!r) cuerpo = '';
  else if (r.ok && r.top?.length) cuerpo = `<ol class="vnd-top">${r.top.map(x => `<li><b class="vnd-pos">${x.pos}</b>${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : '<span class="vnd-noimg">🛒</span>'}
      <div><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>${x.precio ? `<small>${money(x.precio)}</small>` : ''}</div>
      <button type="button" class="btn ghost sm" data-vb3d="${esc(String(x.titulo).split(/\s+/).slice(0, 4).join(' '))}" title="Buscar un modelo 3D parecido">🔎 3D</button></li>`).join('')}</ol>
      <p class="note">Los más vendidos de «${esc(r.catNombre || nom)}» en Mercado Libre${r.fecha ? ' (' + r.fecha.split('-').reverse().join('/') + ')' : ''}. No todos son impresos en 3D: fijate cuáles podés imprimir y a qué precio se venden.</p><div class="vnd-acc">${buscar}${linkML}</div>`;
  else if (r.configurado === false) cuerpo = '<p class="note">Falta la app de Mercado Libre en Supabase (ML_CLIENT_ID y ML_CLIENT_SECRET).</p>';
  else if (r.sinPermiso && !r.conVendedor) cuerpo = `<div class="box vnd-con"><b>Para ver el top 10 acá, conectá tu cuenta de Mercado Libre</b> (una sola vez). Mercado Libre solo comparte los más vendidos con cuentas de vendedor.
      <div class="vnd-acc"><button type="button" class="btn acc sm" data-vcon>Conectar Mercado Libre</button>${linkML}${buscar}</div></div>`;
  else if (r.sinPermiso) cuerpo = `<p class="note">Mercado Libre todavía no le da a tu app permiso para ver los más vendidos. Mientras tanto, miralos en su página:</p><div class="vnd-acc">${linkML}${buscar}</div>`;
  else if (r.ok) cuerpo = `<p class="note">Mercado Libre no tiene ranking para este nicho.</p><div class="vnd-acc">${buscar}${linkML}</div>`;
  else cuerpo = `<p class="note" style="color:#c0392b">⚠ ${esc(r.error || 'Mercado Libre no respondió')}</p><div class="vnd-acc"><button type="button" class="btn ghost sm" data-vre>Probar de nuevo</button>${buscar}</div>`;
  return `<div class="box vnd-box" id="vndTop"><h3>🏆 Top 10 más vendidos en Mercado Libre</h3><p class="note" style="margin:0 0 8px">Elegí un nicho de impresión 3D:</p>
    <div class="vnd-chips">${chips}<span class="vnd-otro"><input data-votro placeholder="Otro: porta sahumerio…"><button type="button" class="btn ghost sm" data-votrob>Ver</button></span></div>${cuerpo}</div>`;
}

function vndTusHTML() {
  const l = vndTusTop(VND.dias), sel = `<select data-vdias>${[[0, 'Desde siempre'], [30, 'Últimos 30 días'], [90, 'Últimos 90 días'], [365, 'Último año']].map(([v, n]) => `<option value="${v}"${+VND.dias === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  return `<div class="box vnd-box"><h3>⭐ Tus 10 impresiones más vendidas ${sel}</h3>
    ${l.length ? `<div class="vnd-tus"><div class="vnd-cab"><span>#</span><span>Producto</span><span>Unid.</span><span>Facturado</span><span></span></div>
      ${l.map((x, i) => `<div class="vnd-fila"><span class="vnd-pos">${i + 1}</span><span>${esc(x.nombre)}${x.ml ? ' <small class="vnd-ml">ML</small>' : ''}</span><span>${x.unidades}</span><span>${money(x.total)}</span>
        <button type="button" class="btn ghost sm" data-vpub="${i}" title="Armar la publicación de Mercado Libre">📝</button></div>`).join('')}</div>
      <p class="note">Sale de tus pedidos (sin los cancelados). Lo que más vendés es lo que conviene tener en stock y publicado.</p>`
    : '<p class="note">Todavía no hay pedidos en este período.</p>'}</div>`;
}

function vndHerrHTML() {
  const h = [
    ['#/quote', '🧮', 'Precio para Mercado Libre', 'En el presupuesto: a cuánto publicar para que te quede tu precio'],
    ['pub', '📝', 'Armar publicación', 'Títulos, descripción, ficha y palabras clave para copiar'],
    ['tend', '🔥', 'Qué se busca en ML', 'Lo más buscado por categoría, para buscar modelos'],
    ['ventas', '🛒', 'Ventas de ML', 'Traé tus ventas a Pedidos'],
    ['preg', '💬', 'Preguntas de ML', 'Respondé con respuestas rápidas'],
    ['precios', '📈', 'Subir precios', 'Actualizá todo el catálogo de una'],
    ['#/catalog', '📦', 'Catálogo', 'Tus productos, costos y stock'],
    ['#/portada', '🏪', 'Tienda pública', 'Tu catálogo para compartir por WhatsApp'],
  ];
  return `<div class="box vnd-box"><h3>🧰 Herramientas para vender</h3><div class="vnd-herr">${h.map(([k, e, n, d]) => k.startsWith('#') ? `<a class="vnd-h" href="${k}"><b>${e}</b><span>${n}<small>${d}</small></span></a>` : `<button type="button" class="vnd-h" data-vh="${k}"><b>${e}</b><span>${n}<small>${d}</small></span></button>`).join('')}</div></div>`;
}

async function vndCargar(nicho, forzar) {
  VND.nicho = nicho; store.set('vndNicho', nicho);
  if (VND.cache[nicho] && !forzar) return vndPintar();
  VND.cargando = true; vndPintar();
  let r; try { r = await mlPost('masvendidos', { clave: mlClave(), q: nicho + ' impreso 3d' }); } catch (e) { r = { ok: false, error: 'Sin conexión con el servidor' }; }
  VND.cargando = false; VND.cache[nicho] = r;
  if (VND.nicho === nicho) vndPintar();
}
function vndPintar() { const b = $('#vndTop'); if (b && location.hash.startsWith('#/vender')) b.outerHTML = vndTopHTML(); }

function renderVender() {
  const S = $('#vender'); if (!S) return;
  S.innerHTML = `<div class="hero"><div><h2>💰 Vender</h2><p class="note">Todo para vender tus impresiones 3D: qué se vende más, qué vendés vos y las herramientas para publicar.</p></div></div>
    <div class="vnd-grid">${vndTopHTML()}${vndTusHTML()}</div>${vndHerrHTML()}`;
  if (!VND.cache[VND.nicho] && !VND.cargando) vndCargar(VND.nicho);
}

(function vndIniciar() {
  document.querySelector('main').insertAdjacentHTML('beforeend', '<section id="vender" class="page hidden"></section>');
  const q = $('#ddBiz') && $('#ddBiz').closest('.dd').querySelector('.ddm [data-go="quote"]');
  if (q && !document.querySelector('.navbtn[data-go="vender"]')) {
    q.insertAdjacentHTML('beforebegin', '<button class="navbtn" data-go="vender">💰 Vender (top 10 y herramientas)</button>');
    document.querySelector('.navbtn[data-go="vender"]').addEventListener('click', () => location.hash = '#/vender');
  }
  const S = $('#vender');
  S.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.vnich) vndCargar(b.dataset.vnich);
    else if (b.hasAttribute('data-vre')) vndCargar(VND.nicho, true);
    else if (b.hasAttribute('data-votrob')) { const v = (S.querySelector('[data-votro]').value || '').trim().toLowerCase(); if (v) vndCargar(v.slice(0, 40)); }
    else if (b.hasAttribute('data-vcon')) { b.disabled = true; mlConectar(); }
    else if (b.dataset.vb3d) { B3D.tab = 'buscar'; location.hash = '#/buscar3d'; setTimeout(() => b3dBuscar(b.dataset.vb3d), 60); }
    else if (b.dataset.vpub !== undefined) { const x = vndTusTop(VND.dias)[+b.dataset.vpub]; if (x) mlPublicacion({ nombre: x.nombre, neto: Math.round(x.total / Math.max(1, x.unidades)) }); }
    else if (b.dataset.vh) ({ pub: () => mlPublicacion({ nombre: '' }), tend: mlQueSeVende, ventas: mlVentasDlg, preg: mlPreguntasDlg, precios: preciosDlg })[b.dataset.vh]?.();
  });
  S.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-votro]')) { e.preventDefault(); S.querySelector('[data-votrob]').click(); } });
  S.addEventListener('change', e => { if (e.target.matches('[data-vdias]')) { VND.dias = +e.target.value; store.set('vndDias', VND.dias); renderVender(); } });
})();

document.head.insertAdjacentHTML('beforeend', `<style>
.vnd-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;align-items:start}@media (max-width:900px){.vnd-grid{grid-template-columns:1fr}}
.vnd-box h3{margin:0 0 6px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.vnd-box h3 select{font:inherit;font-size:13px;font-weight:600;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
.vnd-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.vnd-chips .chip.on{background:var(--accent);color:#fff;border-color:var(--accent)}
.vnd-otro{display:flex;gap:6px}.vnd-otro input{width:170px;padding:6px 9px;border:1px solid var(--line);border-radius:99px;background:var(--bg);color:var(--ink);font:inherit;font-size:13px}
.vnd-top{list-style:none;margin:0;padding:0;display:grid;gap:6px}.vnd-top li{display:grid;grid-template-columns:26px 52px 1fr auto;gap:10px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line)}
.vnd-top img,.vnd-noimg{width:52px;height:52px;object-fit:contain;border-radius:8px;background:#fff;display:grid;place-items:center}.vnd-top a{color:var(--ink);font-weight:600;font-size:13.5px}.vnd-top small{display:block;color:var(--muted);font-weight:700}
.vnd-pos{font-weight:800;color:var(--accent);text-align:center}
.vnd-acc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.vnd-con{margin-top:6px;font-size:14px}
.vnd-tus{display:grid}.vnd-fila,.vnd-cab{display:grid;grid-template-columns:24px 1fr 50px 96px 40px;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line);font-size:13.5px}.vnd-fila span:nth-child(3),.vnd-fila span:nth-child(4),.vnd-cab span:nth-child(3),.vnd-cab span:nth-child(4){text-align:right}.vnd-fila span:nth-child(4){font-weight:700}
.vnd-cab{font-size:11.5px;color:var(--muted);text-transform:uppercase;font-weight:800}.vnd-ml{background:#ffe600;color:#333;border-radius:6px;padding:0 5px;font-size:10.5px;font-weight:800}
.vnd-herr{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.vnd-h{display:flex;gap:10px;align-items:flex-start;text-align:left;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:inherit;cursor:pointer;text-decoration:none}.vnd-h:hover{border-color:var(--accent)}.vnd-h b{font-size:22px}.vnd-h span{font-weight:700;font-size:14px}.vnd-h small{display:block;color:var(--muted);font-weight:500;font-size:12.5px;margin-top:2px}
#vender>.box{margin-top:16px}
</style>`);
