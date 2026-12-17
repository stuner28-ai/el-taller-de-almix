// Link para compartir un producto: muestra su foto, nombre y precio en WhatsApp, Instagram y Facebook,
// y lleva a la persona a la ficha del producto en la tienda.
const SB = 'https://rzdqytiepiaekhidtocq.supabase.co';
const KEY = 'sb_publishable_zoQRM3614BfHSau7S8aWjw_7X1Z5apf';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plata = n => '$ ' + Math.round(+n).toLocaleString('es-AR');

module.exports = async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'almix.com.ar';
  const base = 'https://' + host;
  const id = String((req.query && req.query.id) || '');
  let p = null;
  if (UUID.test(id)) {
    try {
      const r = await fetch(`${SB}/rest/v1/tienda_productos?id=eq.${id}&activo=eq.true&select=id,nombre,categoria,descripcion,precio,escalas,fotos`, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
      if (r.ok) p = (await r.json())[0] || null;
    } catch (e) { p = null; }
  }
  const destino = p ? `${base}/tienda/?p=${p.id}` : `${base}/tienda/`;
  if (!p) { res.statusCode = 302; res.setHeader('Location', destino); return res.end(); }

  const f = (p.fotos || [])[0];
  const foto = !f ? `${base}/tienda/img/og.jpg` : /^https?:/.test(f) ? f : f.startsWith('/') ? base + f : `${SB}/storage/v1/object/public/tienda/${f}`;
  const precios = [+p.precio || 0, ...((p.escalas || []).map(e => +e.precio || 0))].filter(n => n > 0);
  const precio = precios.length ? (precios.length > 1 ? 'Desde ' + plata(Math.min(...precios)) + ' c/u' : plata(precios[0])) : 'Consultá el precio';
  const desc = [precio, (p.descripcion || '').replace(/\s+/g, ' ').trim().slice(0, 150)].filter(Boolean).join(' · ');
  const titulo = `${p.nombre} · Almix`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.end(`<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(destino)}">
<meta property="og:type" content="product"><meta property="og:site_name" content="Almix"><meta property="og:locale" content="es_AR">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(base + '/p/' + p.id)}"><meta property="og:image" content="${esc(foto)}"><meta property="og:image:alt" content="${esc(p.nombre)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(foto)}">
<meta http-equiv="refresh" content="0;url=${esc(destino)}">
</head><body><p><a href="${esc(destino)}">Ver ${esc(p.nombre)} en la tienda de Almix</a></p>
<script>location.replace(${JSON.stringify(destino)})</script></body></html>`);
};
