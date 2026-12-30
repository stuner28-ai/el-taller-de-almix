/* Almix · portada de la tienda: destacados, categorías, buscador, filtros y pedidos personalizados.
   Cada producto tiene su propia página (/p/<id>, la arma api/p.js). */
(function () {
  'use strict';
  const A = window.ALMIX, K = window.ALMIX_CARRITO, $ = id => document.getElementById(id);
  const POR_PAGINA = 24, qs = new URLSearchParams(location.search);
  // Links viejos: /tienda/?p=<id> abría la ficha acá mismo
  if (/^[0-9a-f-]{36}$/i.test(qs.get('p') || '')) { location.replace(A.urlProducto(qs.get('p'))); return; }
  let productos = [], cats = [], cat = qs.get('cat') || '', limite = POR_PAGINA, fotoIdea = null;
  const claveCat = c => A.norm(c) || 'otros';

  async function cargar() {
    try { productos = await A.rest('tienda_productos?select=*&activo=eq.true&order=destacado.desc,orden.asc,creado.desc') || []; }
    catch (e) {
      $('grilla').classList.remove('cargando');
      $('grilla').innerHTML = '<div class="vacio todo">No pudimos cargar el catálogo. Revisá tu conexión y volvé a intentar.<br><br><button type="button" onclick="location.reload()">Reintentar</button></div>';
      return;
    }
    K.sumar(productos);
    // "Juguetes" y "juguetes " son la misma categoría; "Otros" va al final
    const m = new Map();
    for (const p of productos) { const k = claveCat(p.categoria), t = String(p.categoria || '').trim() || 'Otros', c = m.get(k) || { k, nombre: t[0].toUpperCase() + t.slice(1), n: 0, foto: '' }; c.n++; if (!c.foto) c.foto = (p.fotos || [])[0] || ''; m.set(k, c); }
    cats = [...m.values()].sort((a, b) => (a.k === 'otros') - (b.k === 'otros') || a.nombre.localeCompare(b.nombre, 'es'));
    cat = cats.some(c => c.k === claveCat(cat)) && cat ? claveCat(cat) : '';
    $('buscar').value = qs.get('q') || '';
    if ([...$('orden').options].some(o => o.value === qs.get('orden'))) $('orden').value = qs.get('orden');
    $('boxStock').classList.toggle('oculto', !productos.some(p => p.stock > 0));
    $('boxPerso').classList.toggle('oculto', !productos.some(p => p.personalizable));
    portada(); pintar();
    // el catálogo se cargó después: si el link apuntaba a una sección, se vuelve a acomodar
    if (/^#[\w-]+$/.test(location.hash) && location.hash !== '#carrito') { const s = document.querySelector(location.hash); if (s) s.scrollIntoView({ behavior: 'instant' }); }
  }

  function portada() {
    const marcados = productos.filter(p => p.destacado).slice(0, 8);
    const dest = marcados.length ? marcados : productos.length > 8 ? [...productos].sort((a, b) => String(b.creado).localeCompare(String(a.creado))).slice(0, 4) : [];
    $('destTitulo').textContent = marcados.length ? 'Destacados' : 'Lo último que sumamos';
    $('destGrilla').replaceChildren(...dest.map(tarjeta)); $('destacados').classList.toggle('oculto', !dest.length);
    const conFoto = cats.filter(c => c.foto);
    $('catsGrilla').replaceChildren(...conFoto.map(c => {
      const a = document.createElement('a'); a.href = '?cat=' + encodeURIComponent(c.nombre) + '#catalogo';
      a.innerHTML = `<img loading="lazy" alt="" src="${A.esc(A.chica(c.foto, 320))}"><span><strong>${A.esc(c.nombre)}</strong><small>${c.n} producto${c.n === 1 ? '' : 's'}</small></span>`;
      A.reparar(a.querySelector('img'), A.foto(c.foto));
      a.onclick = e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); elegirCat(c.k); $('catalogo').scrollIntoView(); };
      return a;
    }));
    $('categorias').classList.toggle('oculto', conFoto.length < 3 || productos.length < 9);
  }

  /* ---------- catálogo ---------- */
  function elegirCat(k) { cat = k; limite = POR_PAGINA; pintar(); }
  function chips() {
    $('chips').replaceChildren(...[{ k: '', nombre: 'Todo', n: productos.length }, ...cats].map(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = `${c.nombre} (${c.n})`;
      b.setAttribute('aria-pressed', String(c.k === cat)); b.onclick = () => elegirCat(c.k); return b;
    }));
    $('chips').classList.toggle('oculto', cats.length < 2);
  }
  function filtrar() {
    const palabras = A.norm($('buscar').value).split(/\s+/).filter(Boolean), desde = +$('fDesde').value || 0, hasta = +$('fHasta').value || Infinity;
    const st = $('fStockOk').checked, pe = $('fPersoOk').checked, pr = p => { const m = A.unidad(p); return m < Infinity ? m : null; };
    const l = productos.filter(p => {
      if (cat && claveCat(p.categoria) !== cat) return false;
      if (st && !(p.stock > 0) || pe && !p.personalizable) return false;
      if ((desde || hasta < Infinity) && (pr(p) == null || pr(p) < desde || pr(p) > hasta)) return false;
      const t = A.norm([p.nombre, p.categoria, p.descripcion, (p.colores || []).join(' '), A.variantes(p).map(v => v.nombre).join(' ')].join(' '));
      return palabras.every(w => t.includes(w));
    });
    const o = $('orden').value;
    // sin precio, siempre al final
    if (o === 'menor' || o === 'mayor') l.sort((a, b) => (pr(a) == null) - (pr(b) == null) || (o === 'menor' ? 1 : -1) * ((pr(a) || 0) - (pr(b) || 0)));
    if (o === 'nuevo') l.sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    if (o === 'az') l.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return l;
  }
  function pintar() {
    chips();
    const l = filtrar(), g = $('grilla'), c = cats.find(x => x.k === cat);
    const activos = [$('fDesde').value, $('fHasta').value, $('fStockOk').checked, $('fPersoOk').checked].filter(Boolean).length;
    $('abrirFiltros').textContent = activos ? `Filtros (${activos})` : 'Filtros';
    $('catTitulo').textContent = c ? c.nombre : 'Catálogo';
    $('catCuenta').textContent = productos.length ? `${l.length} producto${l.length === 1 ? '' : 's'}` : '';
    g.classList.remove('cargando');
    if (!productos.length) g.innerHTML = '<div class="vacio todo">Estamos cargando el catálogo. Mientras tanto, <a href="#personalizados">contanos qué necesitás</a> y te pasamos precio.</div>';
    else if (!l.length) { g.innerHTML = '<div class="vacio todo">No encontramos productos con esa búsqueda.<br><br><button type="button">Ver todo el catálogo</button></div>'; g.querySelector('button').onclick = limpiar; }
    else g.replaceChildren(...l.slice(0, limite).map(tarjeta));
    $('verMas').classList.toggle('oculto', l.length <= limite); $('verMas').textContent = `Ver más productos (${l.length - limite})`;
    const u = new URLSearchParams(location.search);
    for (const [k, v] of [['q', $('buscar').value.trim()], ['cat', c ? c.nombre : ''], ['orden', $('orden').value === 'dest' ? '' : $('orden').value]]) v ? u.set(k, v) : u.delete(k);
    history.replaceState(history.state, '', location.pathname + (u.size ? '?' + u : '') + location.hash);
  }
  function limpiar() { $('filtros').reset(); $('buscar').value = ''; $('orden').value = 'dest'; elegirCat(''); }
  const refiltrar = () => { limite = POR_PAGINA; pintar(); };
  $('buscar').addEventListener('input', refiltrar); $('orden').addEventListener('change', refiltrar); $('filtros').addEventListener('input', refiltrar);
  $('filtros').onsubmit = e => e.preventDefault(); $('limpiar').onclick = limpiar;
  $('abrirFiltros').onclick = () => { const cerrado = $('filtros').classList.toggle('oculto'); $('abrirFiltros').setAttribute('aria-expanded', String(!cerrado)); };
  $('verMas').onclick = () => { limite += POR_PAGINA; pintar(); };
  $('pdfCatalogo').onclick = e => { const c = cats.find(x => x.k === cat); window.AlmixCompartir.catalogo(filtrar(), c ? 'Catálogo · ' + c.nombre : 'Catálogo', e.currentTarget); };

  function tarjeta(p) {
    const a = document.createElement('a'); a.className = 'tarjeta'; a.href = A.urlProducto(p.id);
    const st = A.stockTxt(p), min = A.unidad(p), f = (p.fotos || [])[0], etq = [];
    if (st && st[0] !== 'ok') etq.push(`<span class="etq ${st[0]}">${st[1]}</span>`);
    if (p.personalizable) etq.push('<span class="etq">Personalizable</span>');
    const precio = min === Infinity ? '<div class="precio consultar">Consultar precio</div>'
      : `<div class="precio">${A.plata(min)}</div>${A.escalas(p).length ? '<div class="por-cantidad">Más barato llevando varios</div>' : ''}`;
    a.innerHTML = `<div class="foto">${f ? `<img loading="lazy" decoding="async" width="640" height="640" src="${A.esc(A.chica(f, 640))}" alt="${A.esc(p.nombre)}">` : '<span class="sinfoto">Sin foto</span>'}<div class="etiquetas">${etq.join('')}</div></div>
      <div class="info"><h3>${A.esc(p.nombre)}</h3><span class="cat">${A.esc(p.categoria)}</span>${precio}</div>`;
    const comp = document.createElement('button'); comp.type = 'button'; comp.className = 'compartir-tarjeta'; comp.setAttribute('aria-label', 'Compartir ' + p.nombre); comp.title = 'Compartir';
    comp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/></svg>';
    comp.onclick = e => { e.preventDefault(); e.stopPropagation(); window.AlmixCompartir.producto(p); };
    a.querySelector('.foto').append(comp);
    const im = a.querySelector('img'); if (im) A.reparar(im, A.foto(f), () => im.replaceWith(Object.assign(document.createElement('span'), { className: 'sinfoto', textContent: 'Sin foto' })));
    return a;
  }

  /* ---------- personalizados y consultas ---------- */
  const consulta = (qs.get('consulta') || '').slice(0, 160);
  if (consulta) $('iMsg').value = `Quiero consultar por: ${consulta}. `;
  const ifoto = $('iFoto');
  ifoto.onchange = () => {
    if (fotoIdea) URL.revokeObjectURL(fotoIdea);
    const fl = ifoto.files[0], mal = fl && (fl.size > 5242880 || !['image/jpeg', 'image/png', 'image/webp'].includes(fl.type));
    ifoto.setCustomValidity(mal ? 'Elegí una imagen JPG, PNG o WebP de hasta 5 MB.' : '');
    $('prevIdea').hidden = !fl || mal; if (fl && !mal) $('prevIdea').src = fotoIdea = URL.createObjectURL(fl);
    if (mal) ifoto.reportValidity();
  };
  $('idea').onsubmit = async e => {
    e.preventDefault(); const f = e.target, out = f.querySelector('output'), btn = f.querySelector('button');
    btn.disabled = true; out.textContent = 'Enviando…';
    try {
      const img = ifoto.files[0] ? await achicar(await leer(ifoto.files[0]), 1400) : null;
      const msg = f.mensaje.value.trim();
      await K.enviar({ tipo: 'especial', cliente: f.nombre.value.trim(), contacto: f.tel.value.trim(), email: f.correo.value.trim(), texto: msg.slice(0, 3000), fotos: img ? [img] : [], thumb: img ? await achicar(img, 240) : null, producto: 'A medida: ' + msg.slice(0, 80), precio: 0, fecha: new Date().toISOString() });
      out.textContent = '¡Listo! Recibimos tu consulta. Te respondemos por WhatsApp.';
      f.reset(); ifoto.onchange();
    } catch (err) { out.textContent = err.message || 'No se pudo enviar.'; }
    finally { btn.disabled = false; }
  };
  const leer = fl => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(fl); });
  function achicar(src, max) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => { const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; i.onerror = () => rej(new Error('No se pudo leer la imagen.')); i.src = src; });
  }

  cargar();
})();
