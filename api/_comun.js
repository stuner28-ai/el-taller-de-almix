// Cosas compartidas por las páginas que arma el servidor (ficha de producto y mapa del sitio).
const SB = 'https://rzdqytiepiaekhidtocq.supabase.co';
const KEY = 'sb_publishable_zoQRM3614BfHSau7S8aWjw_7X1Z5apf'; // clave pública: solo ve lo que ve cualquier visitante
const SITIO = 'https://almix.com.ar';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plata = n => '$ ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(Math.round((+n || 0) * 100) / 100);
async function leer(path) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const foto = f => !f ? '' : /^(https?:)?\//.test(f) ? f : `${SB}/storage/v1/object/public/tienda/${f.split('/').map(encodeURIComponent).join('/')}`;
const absoluta = u => /^https?:/.test(u) ? u : u.startsWith('//') ? 'https:' + u : SITIO + u;

// Igual que en tienda/comun.js
const escalas = p => (Array.isArray(p.escalas) ? p.escalas : []).map(e => ({ desde: Math.floor(+e.desde), precio: +e.precio })).filter(e => e.desde > 1 && e.precio > 0).sort((a, b) => a.desde - b.desde);
const variantes = p => (Array.isArray(p.variantes) ? p.variantes : []).map(v => ({ nombre: String((v && v.nombre) || '').trim(), precio: v && +v.precio > 0 ? +v.precio : null })).filter(v => v.nombre);
// Precio por unidad que se muestra en tarjetas y fichas (sin "desde"): el del producto, o el modelo más barato si no tiene
function unidad(p) { const b = +p.precio || 0; if (b > 0) return b; const v = variantes(p).map(x => x.precio).filter(n => n > 0); return v.length ? Math.min(...v) : 0; }
function precios(p) {
  const base = +p.precio || 0, vs = variantes(p), usaBase = !vs.length || vs.some(v => !v.precio);
  return [...(vs.length ? vs.map(v => v.precio || base) : [base]), ...(usaBase && base ? escalas(p).map(e => e.precio) : [])].filter(n => n > 0);
}

const cabeza = extra => `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fff9ef">
${extra}
<script src="/almix-modo.js"></script>
<link rel="icon" href="/tienda/img/marca.png" type="image/png"><link rel="apple-touch-icon" href="/tienda/img/logo-almix.png">
<link rel="preconnect" href="${SB}" crossorigin>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tienda/tienda.css">
</head>
<body>
<div class="aviso oculto" id="aviso"></div>
<header class="top" id="top"><div class="wrap">
  <a class="logo" href="/tienda/"><img src="/tienda/img/logo.webp" width="144" height="50" alt="Almix, Mi taller 3D"></a>
  <nav class="menu" aria-label="Secciones">
    <a class="ocultable" href="/tienda/#catalogo">Catálogo</a>
    <a class="ocultable" href="/tienda/#como-comprar">Cómo comprar</a>
    <a class="ocultable" href="/tienda/#envios">Envíos</a>
    <a class="ocultable" href="/tienda/#personalizados">Personalizados</a>
    <a class="ocultable" href="/tienda/#contacto">Contacto</a>
    <a class="taller-btn" href="/tienda/admin.html?taller=1" rel="nofollow" title="Entrar a Mi taller (solo administradores)" aria-label="Entrar a Mi taller"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Taller</span></a>
    <button class="carrito-btn" id="abrirCarrito" aria-label="Abrir carrito">Carrito <span class="burbuja" id="cuenta">0</span></button>
  </nav>
</div></header>`;

const pie = scripts => `<footer class="pie"><div class="wrap">
  <div><strong>Almix</strong> · Objetos impresos en 3D · Guernica, Buenos Aires</div>
  <nav aria-label="Enlaces"><a href="/tienda/#catalogo">Catálogo</a><a href="/tienda/#como-comprar">Cómo comprar</a><a href="/tienda/#envios">Envíos y pagos</a><a href="/tienda/#contacto">Contacto</a><a class="oculto" data-ig="">Instagram</a></nav>
</div></footer>
<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
<script src="/tienda/comun.js"></script>
<script src="/tienda/carrito.js"></script>
${scripts || ''}
</body>
</html>`;

module.exports = { SITIO, SB, esc, plata, leer, foto, absoluta, escalas, variantes, precios, unidad, cabeza, pie };
