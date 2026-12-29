// Ficha de producto: /p/<id>. La arma el servidor para que Google la lea y para que, al compartirla
// por WhatsApp, Instagram o Facebook, se vean la foto, el nombre y el precio.
const { SITIO, esc, plata, leer, foto, absoluta, escalas: leerEscalas, variantes: leerVariantes, precios, cabeza, pie } = require('./_comun.js');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const corto = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '');
  let p = null, lista = [], caido = false;
  if (UUID.test(id)) {
    try { p = (await leer(`tienda_productos?select=*&id=eq.${id}&activo=eq.true`))[0] || null; } catch (e) { caido = true; }
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!p) {
    res.statusCode = caido ? 503 : 404;
    res.setHeader('Cache-Control', caido ? 'no-store' : 'public, s-maxage=20');
    const t = caido ? 'No pudimos cargar el producto' : 'Este producto ya no está en la tienda';
    return res.end(cabeza(`<title>${t} · Almix</title><meta name="robots" content="noindex">`) +
      `<main class="wrap" style="padding:60px 0;max-width:640px"><h1>${t}</h1><p>${caido ? 'Probá de nuevo en un momento.' : 'Puede que lo hayamos pausado. Mirá el catálogo o contanos qué buscabas y te pasamos una propuesta.'}</p><p><a class="btn primario" href="/tienda/#catalogo">Ver catálogo</a> <a class="btn" href="/tienda/#personalizados">Pedir algo a medida</a></p></main>` + pie());
  }
  try { lista = await leer('tienda_productos?select=*&activo=eq.true&order=destacado.desc,orden.asc,creado.desc&limit=200'); } catch (e) { }
  const cat = String(p.categoria || '').trim() || 'Otros', k = s => String(s || '').trim().toLowerCase();
  const otros = lista.filter(x => x.id !== p.id), rel = [...otros.filter(x => k(x.categoria) === k(cat)), ...otros.filter(x => k(x.categoria) !== k(cat))].slice(0, 4);

  const base = +p.precio || 0;
  const escalas = leerEscalas(p), variantes = leerVariantes(p);
  const colores = (Array.isArray(p.colores) ? p.colores : []).map(c => String(c).trim()).filter(Boolean);
  const fotos = (p.fotos || []).filter(Boolean);
  const todos = precios(p), hay = todos.length > 0, min = Math.min(...todos), varios = new Set(todos).size > 1;
  const precioTxt = !hay ? 'Consultá el precio' : (varios ? 'Desde ' : '') + plata(min);
  const url = `${SITIO}/p/${p.id}`, img = fotos[0] ? absoluta(foto(fotos[0])) : `${SITIO}/tienda/img/og.jpg?v=2`;
  const titulo = `${p.nombre} · Almix`, desc = [precioTxt, corto(p.descripcion, 140) || 'Impreso en 3D por Almix, en Guernica, Buenos Aires.'].join(' · ');

  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nombre, url, category: cat, brand: { '@type': 'Brand', name: 'Almix' }, image: fotos.length ? fotos.map(f => absoluta(foto(f))) : undefined, description: p.descripcion || undefined, color: colores.length ? colores.join(', ') : undefined };
  if (hay) {
    const disp = 'https://schema.org/' + (p.stock == null ? 'MadeToOrder' : p.stock > 0 ? 'InStock' : 'OutOfStock');
    // por una unidad (los precios por cantidad no son una oferta aparte)
    const uno = (variantes.length ? variantes.map(v => v.precio || base) : [base]).filter(n => n > 0), a = Math.min(...uno), z = Math.max(...uno);
    ld.offers = a < z ? { '@type': 'AggregateOffer', lowPrice: a, highPrice: z, offerCount: uno.length, priceCurrency: 'ARS', availability: disp, url } : { '@type': 'Offer', price: a, priceCurrency: 'ARS', availability: disp, url };
  }
  const migas = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Tienda', item: SITIO + '/tienda/' }, { '@type': 'ListItem', position: 2, name: cat, item: `${SITIO}/tienda/?cat=${encodeURIComponent(cat)}` }, { '@type': 'ListItem', position: 3, name: p.nombre }] };
  const datos = { id: p.id, nombre: p.nombre, categoria: cat, precio: base, escalas, variantes, colores, fotos, stock: p.stock, personalizable: !!p.personalizable, descripcion: p.descripcion || '' };

  const aConvenir = !escalas.length && /llavero|souvenir/i.test(cat + ' ' + p.nombre); // sin precios por cantidad cargados: se conversan
  const stock = p.stock == null ? ['', 'Lo hacemos a pedido'] : p.stock === 0 ? ['sin', 'Sin stock por ahora'] : p.stock <= 3 ? ['poco', p.stock === 1 ? '¡Queda 1!' : `¡Quedan ${p.stock}!`] : ['ok', `${p.stock} en stock`];
  const tarjeta = x => {
    const pr = precios(x), m = Math.min(...pr), f = (x.fotos || [])[0];
    return `<a class="tarjeta" href="/p/${esc(x.id)}"><div class="foto">${f ? `<img loading="lazy" data-foto="${esc(f)}" src="${esc(foto(f))}" alt="${esc(x.nombre)}">` : '<span class="sinfoto">Sin foto</span>'}</div><div class="info"><h3>${esc(x.nombre)}</h3><span class="cat">${esc(x.categoria)}</span>${pr.length ? `<div class="precio">${new Set(pr).size > 1 ? '<small>desde</small> ' : ''}${plata(m)}</div>` : '<div class="precio consultar">Consultar precio</div>'}</div></a>`;
  };

  res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=40');
  res.end(cabeza(`<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:site_name" content="Almix"><meta property="og:locale" content="es_AR">
<meta property="og:title" content="${esc(p.nombre + (hay ? ' · ' + precioTxt : ''))}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${esc(img)}"><meta property="og:image:alt" content="${esc(p.nombre)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(img)}">
<script type="application/ld+json">${json(ld)}</script>
<script type="application/ld+json">${json(migas)}</script>`) + `
<main class="wrap">
  <nav class="migas" aria-label="Estás en"><a href="/tienda/">Tienda</a> › <a href="/tienda/?cat=${encodeURIComponent(cat)}#catalogo">${esc(cat)}</a> › ${esc(p.nombre)}</nav>
  <article class="producto">
    <div class="galeria">
      <div class="grande">${fotos.length ? `<img id="grande" src="${esc(foto(fotos[0]))}" data-foto="${esc(fotos[0])}" fetchpriority="high" alt="${esc(p.nombre)}">` : '<span class="sinfoto">Todavía no cargamos la foto</span>'}</div>
      ${fotos.length > 1 ? `<div class="miniaturas" id="minis">${fotos.map((f, i) => `<button type="button" aria-label="Foto ${i + 1}" aria-current="${i === 0}"><img loading="lazy" src="${esc(foto(f))}" data-foto="${esc(f)}" alt=""></button>`).join('')}</div>` : ''}
    </div>
    <div class="detalle">
      <h1>${esc(p.nombre)}</h1>
      <div class="precio${hay ? '' : ' consultar'}" id="precio" aria-live="polite">${hay ? (varios ? '<small>desde</small> ' : '') + plata(min) : 'Consultanos el precio'}</div>
      <div class="stock-linea ${stock[0]}">${stock[1]}</div>
      ${hay ? '<div class="sello-precio chico">Precio de tienda: más bajo que en Mercado Libre</div>' : ''}
      ${p.descripcion ? `<p class="desc">${esc(p.descripcion)}</p>` : ''}
      <form id="compra" class="detalle">
        ${variantes.length ? `<fieldset><legend>Modelo</legend><div class="opciones">${variantes.map((v, i) => `<label><input type="radio" name="variante" value="${esc(v.nombre)}"${i ? '' : ' checked'}><span>${esc(v.nombre)}${v.precio || base ? `<small>${plata(v.precio || base)}</small>` : ''}</span></label>`).join('')}</div></fieldset>` : ''}
        ${colores.length ? `<fieldset><legend>Color</legend><div class="opciones">${colores.map((c, i) => `<label><input type="radio" name="color" value="${esc(c)}"${i ? '' : ' checked'}><span>${esc(c)}</span></label>`).join('')}</div></fieldset>` : ''}
        ${escalas.length ? `<table class="escalas" id="escalas"><thead><tr><th>Cantidad</th><th>Precio c/u</th></tr></thead><tbody>${[...(base ? [{ desde: 1, precio: base }] : []), ...escalas].map(e => `<tr data-desde="${e.desde}"><td>${e.desde === 1 ? 'Por unidad' : 'Desde ' + e.desde}</td><td>${plata(e.precio)}</td></tr>`).join('')}</tbody></table>` : ''}
        <div><label for="texto">${p.personalizable ? 'Nombre o texto para personalizar' : colores.length ? 'Aclaraciones · opcional' : 'Colores o detalles · opcional'}</label><input id="texto" name="texto" maxlength="160" autocomplete="off" placeholder="${p.personalizable ? 'Ej.: Emma, en letra cursiva' : colores.length ? 'Ej.: es para regalo' : 'Ej.: en azul'}"></div>
        <div class="total-linea"><div><label for="cant">Cantidad</label><div class="cantidad"><button type="button" id="menos" aria-label="Una menos">−</button><input id="cant" type="number" inputmode="numeric" min="1" max="${p.stock > 0 ? p.stock : 999}" value="1"><button type="button" id="mas" aria-label="Una más">+</button></div></div><div aria-live="polite"><strong id="total"></strong></div></div>
        <div class="pista oculto" id="pista"></div>
        ${aConvenir ? '<div class="pista">¿Llevás varios? El precio por cantidad lo convenimos con vos.</div>' : ''}
        <div class="comprar">
          <button class="primario" id="agregar"${p.stock === 0 ? ' disabled' : ''}>${p.stock === 0 ? 'Sin stock por ahora' : 'Agregar al carrito'}</button>
          <a class="btn wa oculto" id="consultar" target="_blank" rel="noopener">Consultar por WhatsApp</a>
          <a class="btn oculto" id="consultarForm" href="/tienda/?consulta=${encodeURIComponent(p.nombre)}#personalizados">Consultar por este producto</a>
          <button type="button" class="chico" id="compartir">Compartir</button>
          <button type="button" class="chico" id="fichaPdf">Ficha PDF</button>
        </div>
      </form>
      <dl class="especif">${p.medidas ? `<dt>Medidas</dt><dd>${esc(p.medidas)}</dd>` : ''}<dt>Entrega</dt><dd data-conf="envios">En Guernica. Plazo y envío a convenir.</dd><dt>Pago</dt><dd data-conf="pagos">Se acuerda al confirmar el pedido.</dd></dl>
    </div>
  </article>
  ${rel.length ? `<section class="bloque"><div class="titulo-bloque"><h2>También te puede gustar</h2></div><div class="grilla">${rel.map(tarjeta).join('')}</div></section>` : ''}
</main>
<script type="application/json" id="datos">${json(datos)}</script>` + pie('<script src="/tienda/compartir.js"></script><script src="/tienda/producto.js"></script>'));
};
