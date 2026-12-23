// Mapa del sitio para Google: la portada y una página por producto publicado.
const { SITIO, leer } = require('./_comun.js');
module.exports = async (req, res) => {
  let l = [];
  try { l = await leer('tienda_productos?select=id,actualizado&activo=eq.true&order=creado.desc&limit=1000'); }
  catch (e) { res.statusCode = 503; res.setHeader('Cache-Control', 'no-store'); return res.end('No disponible'); }
  const dia = d => { const t = new Date(d); return isNaN(t) ? '' : `<lastmod>${t.toISOString().slice(0, 10)}</lastmod>`; };
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${SITIO}/tienda/</loc></url>\n${l.map(p => `<url><loc>${SITIO}/p/${p.id}</loc>${dia(p.actualizado)}</url>`).join('\n')}\n</urlset>`);
};
