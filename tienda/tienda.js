/* Almix · tienda pública: catálogo con precios por cantidad, carrito y personalizados */
(function () {
  'use strict';
  const A = window.ALMIX, C = window.AlmixCarrito, $ = id => document.getElementById(id);
  let productos = [], porId = new Map(), conf = {}, filtroCat = 'Todas', actual = null, fotoIdea = null;

  /* ---------- utilidades ---------- */
  let tt;
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('ver'), 2400); }
  const portada = p => A.foto((p.fotos || [])[0]);
  const stockTxt = p => p.stock == null ? null : p.stock === 0 ? ['sin', 'Sin stock por ahora'] : p.stock <= 3 ? ['poco', p.stock === 1 ? '¡Queda 1!' : `¡Quedan ${p.stock}!`] : ['ok', `${p.stock} en stock`];
  const maxCant = p => p && p.stock != null ? p.stock : 999;
  window.addEventListener('scroll', () => $('top').classList.toggle('sombra', scrollY > 8), { passive: true });
  document.addEventListener('click', e => { const b = e.target.closest('[data-cerrar]'); if (b) b.closest('dialog').close(); });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

  /* ---------- carga ---------- */
  async function cargar() {
    try {
      const [ps, cf] = await Promise.all([
        A.rest('tienda_productos?select=id,nombre,categoria,descripcion,precio,escalas,stock,fotos,personalizable,destacado,orden&activo=eq.true&order=destacado.desc,orden.asc,nombre.asc'),
        A.rest('tienda_config?select=whatsapp,instagram,aviso,aviso_link&id=eq.1').catch(() => [])
      ]);
      productos = ps || []; conf = (cf && cf[0]) || {};
      porId = new Map(productos.map(p => [p.id, p]));
    } catch (e) {
      $('grilla').classList.remove('cargando');
      $('grilla').innerHTML = '<div class="vacio" style="grid-column:1/-1">No pudimos cargar el catálogo. Revisá tu conexión y volvé a intentar.<br><br><button onclick="location.reload()">Reintentar</button></div>';
      return;
    }
    aplicarConfig(); armarChips(); pintar(); actualizarCarrito();
    const pid = new URLSearchParams(location.search).get('p');
    if (pid && porId.has(pid)) abrirFicha(porId.get(pid));
    if (location.hash === '#carrito') abrirCarrito();
  }

  function aplicarConfig() {
    if (conf.aviso) {
      const a = $('aviso'); a.textContent = conf.aviso + ' ';
      if (conf.aviso_link) { const l = document.createElement('a'); l.href = conf.aviso_link; l.textContent = 'Ver más →'; a.append(l); }
      a.classList.remove('oculto');
    }
    if (conf.whatsapp) {
      for (const id of ['waPerso', 'waPie']) { $(id).href = A.waLink(conf.whatsapp, 'Hola Almix! Quiero consultar por algo personalizado.'); $(id).classList.remove('oculto'); }
      $('pWa').classList.remove('oculto');
    }
    if (conf.instagram) {
      const u = 'https://instagram.com/' + conf.instagram.replace(/^@/, '');
      $('igPie').href = u; $('igPie').classList.remove('oculto');
      $('igPerso').innerHTML = 'Mirá más trabajos en <a target="_blank" rel="noopener" href="' + A.esc(u) + '">@' + A.esc(conf.instagram.replace(/^@/, '')) + '</a>';
      $('igPerso').classList.remove('oculto');
    }
  }

  /* ---------- catálogo ---------- */
  function armarChips() {
    const cuenta = {};
    for (const p of productos) cuenta[p.categoria] = (cuenta[p.categoria] || 0) + 1;
    const cats = ['Todas', ...Object.keys(cuenta).sort((a, b) => a.localeCompare(b, 'es'))];
    $('chips').replaceChildren(...cats.map(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = c === 'Todas' ? `Todas (${productos.length})` : `${c} (${cuenta[c]})`;
      b.setAttribute('aria-pressed', String(c === filtroCat));
      b.onclick = () => { filtroCat = c; armarChips(); pintar(); };
      return b;
    }));
    $('chips').classList.toggle('oculto', cats.length <= 2);
  }

  function pintar() {
    const q = $('buscar').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let lista = productos.filter(p => (filtroCat === 'Todas' || p.categoria === filtroCat) && (!q || norm(p.nombre + ' ' + p.categoria + ' ' + p.descripcion).includes(q)));
    const o = $('orden').value, pr = p => (+p.precio > 0 ? +p.precio : Infinity);
    if (o === 'menor') lista.sort((a, b) => pr(a) - pr(b));
    if (o === 'mayor') lista.sort((a, b) => (+b.precio || 0) - (+a.precio || 0));
    if (o === 'az') lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const g = $('grilla'); g.classList.remove('cargando');
    if (!productos.length) { g.innerHTML = '<div class="vacio" style="grid-column:1/-1">Estamos cargando el catálogo. Mientras tanto, <a href="#personalizados">contanos qué necesitás</a> y te pasamos precio.</div>'; return; }
    if (!lista.length) { g.innerHTML = '<div class="vacio" style="grid-column:1/-1">No encontramos productos con esa búsqueda.</div>'; return; }
    g.replaceChildren(...lista.map(tarjeta));
  }
  $('buscar').addEventListener('input', pintar);
  $('orden').addEventListener('change', pintar);

  function tarjeta(p) {
    const a = document.createElement('article'); a.className = 'tarjeta'; a.tabIndex = 0; a.setAttribute('role', 'button');
    a.setAttribute('aria-label', p.nombre);
    const st = stockTxt(p), esc = A.escalas(p), etq = [];
    if (esc.length && +p.precio > 0) etq.push('<span class="etq oferta">Precio por cantidad</span>');
    if (st && st[0] !== 'ok') etq.push(`<span class="etq ${st[0]}">${st[1]}</span>`);
    if (p.personalizable) etq.push('<span class="etq">Personalizable</span>');
    const img = portada(p);
    const precio = +p.precio > 0
      ? `<div class="precio">${A.plata(p.precio)}${esc.length ? `<small>desde ${A.plata(A.minimo(p))} c/u llevando ${esc[0].desde}+</small>` : ''}</div>`
      : '<div class="precio consultar">Consultar precio</div>';
    a.innerHTML = `<div class="foto">${img ? `<img loading="lazy" src="${A.esc(img)}" alt="">` : '<span class="sinfoto">🧩</span>'}<div class="etiquetas">${etq.join('')}</div></div>
      <div class="info"><span class="cat">${A.esc(p.categoria)}</span><h3>${A.esc(p.nombre)}</h3>${precio}</div>`;
    const abrir = () => abrirFicha(p);
    a.onclick = abrir; a.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } };
    const im = a.querySelector('img'); if (im) im.onerror = () => { im.replaceWith(Object.assign(document.createElement('span'), { className: 'sinfoto', textContent: '🧩' })); };
    return a;
  }

  /* ---------- ficha de producto ---------- */
  function abrirFicha(p) {
    actual = p;
    const fotos = (p.fotos || []).map(A.foto).filter(Boolean);
    $('fCat').textContent = p.categoria; $('fNombre').textContent = p.nombre;
    $('fDesc').textContent = p.descripcion || '';
    const verFoto = i => { $('fFoto').src = fotos[i] || ''; $('fFoto').alt = p.nombre; for (const [j, b] of [...$('fMinis').children].entries()) b.setAttribute('aria-current', String(j === i)); };
    $('fMinis').replaceChildren(...(fotos.length > 1 ? fotos.map((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Foto ' + (i + 1)); b.innerHTML = `<img src="${A.esc(f)}" alt="">`; b.onclick = () => verFoto(i); return b; }) : []));
    $('fFoto').parentElement.classList.toggle('oculto', !fotos.length);
    verFoto(0);
    const st = stockTxt(p);
    $('fStock').className = 'stock-linea' + (st ? ' ' + st[0] : '');
    $('fStock').textContent = st ? st[1] : 'Hecho a pedido';
    const esc = A.escalas(p);
    if (+p.precio > 0) $('fPrecio').innerHTML = A.plata(p.precio) + '<small>por unidad</small>'; else $('fPrecio').innerHTML = '<span class="consultar">Consultar precio</span><small>Agregalo al pedido y te pasamos el valor.</small>';
    $('fEscalas').classList.toggle('oculto', !(esc.length && +p.precio > 0));
    if (esc.length) {
      const filas = [{ desde: 1, hasta: esc[0].desde - 1, precio: +p.precio }, ...esc.map((e, i) => ({ desde: e.desde, hasta: esc[i + 1] ? esc[i + 1].desde - 1 : null, precio: e.precio }))];
      $('fEscalas').tBodies[0].replaceChildren(...filas.map(f => { const tr = document.createElement('tr'); tr.dataset.desde = f.desde; tr.innerHTML = `<td>${f.hasta == null ? f.desde + ' o más' : f.desde === f.hasta ? f.desde : f.desde + ' a ' + f.hasta}</td><td>${A.plata(f.precio)}</td>`; return tr; }));
    }
    $('fPersoBox').classList.toggle('oculto', !p.personalizable); $('fPerso').value = '';
    $('fCant').value = 1; $('fCant').max = maxCant(p);
    recalcular();
    const ag = $('fAgregar');
    ag.disabled = p.stock === 0; ag.textContent = p.stock === 0 ? 'Sin stock por ahora' : 'Agregar al carrito';
    const u = new URL(location.href); u.search = '?p=' + p.id; u.hash = ''; history.replaceState(null, '', u);
    if (!$('ficha').open) $('ficha').showModal();
  }
  $('ficha').addEventListener('close', () => { const u = new URL(location.href); u.search = ''; history.replaceState(null, '', u); actual = null; });

  function cantFicha() { const p = actual; let n = Math.floor(+$('fCant').value || 1); n = Math.max(1, Math.min(maxCant(p) || 1, n)); return n; }
  function recalcular() {
    const p = actual; if (!p) return;
    const n = cantFicha(), u = A.unitario(p, n), base = +p.precio || 0, esc = A.escalas(p);
    if (base > 0) {
      $('fUnit').textContent = `${n} × ${A.plata(u)}`;
      $('fTotal').textContent = A.plata(u * n);
      $('fAhorro').textContent = u < base ? `Ahorrás ${A.plata((base - u) * n)} por llevar ${n}` : '';
      const prox = esc.find(e => e.desde > n && e.desde <= maxCant(p));
      $('fPista').classList.toggle('oculto', !prox);
      if (prox) $('fPista').textContent = `Llevando ${prox.desde} o más pagás ${A.plata(prox.precio)} cada uno (te faltan ${prox.desde - n}).`;
    } else { $('fUnit').textContent = ''; $('fTotal').textContent = ''; $('fAhorro').textContent = ''; $('fPista').classList.add('oculto'); }
    for (const tr of $('fEscalas').tBodies[0].rows) tr.classList.remove('activa');
    const filas = [...$('fEscalas').tBodies[0].rows].filter(tr => n >= +tr.dataset.desde); if (filas.length) filas[filas.length - 1].classList.add('activa');
  }
  $('fCant').addEventListener('input', recalcular);
  $('fCant').addEventListener('change', () => { $('fCant').value = cantFicha(); recalcular(); });
  $('fMenos').onclick = () => { $('fCant').value = Math.max(1, cantFicha() - 1); recalcular(); };
  $('fMas').onclick = () => { const m = maxCant(actual); if (cantFicha() >= m) return toast(m === 1 ? 'Queda solo 1 en stock' : `Hay ${m} en stock`); $('fCant').value = cantFicha() + 1; recalcular(); };
  $('fAgregar').onclick = () => {
    const p = actual; if (!p || p.stock === 0) return;
    const n = cantFicha(), det = p.personalizable ? $('fPerso').value.trim() : '';
    const ya = C.items().filter(i => i.pid === p.id).reduce((s, i) => s + (+i.cant || 0), 0);
    if (p.stock != null && ya + n > p.stock) return toast(`Hay ${p.stock} en stock y ya tenés ${ya} en el carrito`);
    C.add({ nombre: p.nombre, categoria: p.categoria, detalle: det, cant: n, pid: p.id, thumb: portada(p), clave: 'prod:' + p.id + '|' + det });
    $('ficha').close(); toast(`Agregaste ${n} × ${p.nombre}`);
  };
  $('fCompartir').onclick = async () => {
    const p = actual; if (!p) return; const url = location.origin + (/^(localhost|127\.)/.test(location.hostname) ? location.pathname + '?p=' : '/p/') + p.id;
    const data = { title: p.nombre + ' · Almix', text: p.nombre + (+p.precio > 0 ? ' · ' + A.plata(p.precio) : ''), url };
    try { if (navigator.share) return await navigator.share(data); await navigator.clipboard.writeText(url); toast('Link copiado'); } catch (e) { if (e && e.name !== 'AbortError') prompt('Copiá el link:', url); }
  };

  /* ---------- carrito ---------- */
  function lineaPrecio(it) {
    const p = it.pid ? porId.get(it.pid) : null, n = +it.cant || 1;
    if (!p || !(+p.precio > 0)) return { p, n, unit: 0, total: 0, cotizar: true };
    const unit = A.unitario(p, n); return { p, n, unit, total: unit * n, cotizar: false };
  }
  function actualizarCarrito() {
    const items = C.items(), n = C.count();
    $('cuenta').textContent = n; $('cuenta2').textContent = n;
    if (!$('carrito').open) return;
    const L = $('lineas');
    if (!items.length) { L.innerHTML = '<div class="vacio" style="margin-top:12px">Tu carrito está vacío.<br><br><button data-cerrar class="primario" onclick="location.hash=\'catalogo\'">Ver catálogo</button></div>'; $('pieCarrito').classList.add('oculto'); return; }
    $('pieCarrito').classList.remove('oculto');
    let sub = 0, cot = 0;
    L.replaceChildren(...items.map(it => {
      const x = lineaPrecio(it); sub += x.total; if (x.cotizar) cot++;
      const d = document.createElement('div'); d.className = 'linea';
      const sub2 = [it.detalle, x.cotizar ? 'A cotizar' : `${A.plata(x.unit)} c/u`].filter(Boolean).join(' · ');
      d.innerHTML = `${it.thumb ? `<img src="${A.esc(it.thumb)}" alt="">` : '<span class="ph">🛍</span>'}
        <div><strong></strong><small></small>
          <div style="display:flex;gap:10px;align-items:center;margin-top:6px"><div class="cantidad"><button type="button" aria-label="Restar">−</button><span></span><button type="button" aria-label="Sumar">+</button></div><button type="button" class="quitar">Quitar</button></div></div>
        <div class="monto">${x.cotizar ? '—' : A.plata(x.total)}</div>`;
      d.querySelector('strong').textContent = it.nombre; d.querySelector('small').textContent = sub2;
      d.querySelector('.cantidad span').textContent = it.cant;
      const [menos, mas] = d.querySelectorAll('.cantidad button');
      menos.onclick = () => C.set(it.id, (+it.cant || 1) - 1);
      mas.onclick = () => {
        if (x.p && x.p.stock != null) { const ya = items.filter(i => i.pid === x.p.id).reduce((s, i) => s + (+i.cant || 0), 0); if (ya >= x.p.stock) return toast(`Hay ${x.p.stock} en stock`); }
        C.set(it.id, (+it.cant || 1) + 1);
      };
      d.querySelector('.quitar').onclick = () => C.set(it.id, 0);
      return d;
    }));
    $('sumas').innerHTML = (cot ? `<div class="nota"><span>${cot === items.length ? 'Te pasamos el precio por WhatsApp' : cot + ' producto' + (cot > 1 ? 's' : '') + ' a cotizar'}</span></div>` : '') +
      (sub ? `<div class="tot"><span>Total${cot ? ' parcial' : ''}</span><span>${A.plata(sub)}</span></div>` : '');
  }
  window.addEventListener('almix-carrito', actualizarCarrito);
  window.addEventListener('storage', e => { if (e.key === 'almix-carrito-v2') actualizarCarrito(); });
  function abrirCarrito() { if (!$('carrito').open) $('carrito').showModal(); $('pedido').querySelector('output').textContent = ''; actualizarCarrito(); }
  $('abrirCarrito').onclick = abrirCarrito; $('abrirCarrito2').onclick = abrirCarrito;
  window.addEventListener('hashchange', () => { if (location.hash === '#carrito') abrirCarrito(); });
  $('carrito').addEventListener('close', () => { if (location.hash === '#carrito') history.replaceState(null, '', location.pathname + location.search); });

  function textoPedido(nombre, notas) {
    let tot = 0; const l = C.items().map(it => { const x = lineaPrecio(it); tot += x.total; return `• ${x.n} × ${it.nombre}${it.detalle ? ' (' + it.detalle + ')' : ''}${x.cotizar ? ' — a cotizar' : ' — ' + A.plata(x.total)}`; });
    return `Hola Almix! Soy ${nombre || ''}. Quiero hacer este pedido:\n${l.join('\n')}${tot ? '\nTotal: ' + A.plata(tot) : ''}${notas ? '\nNotas: ' + notas : ''}`;
  }
  $('pWa').onclick = () => { const f = $('pedido'); window.open(A.waLink(conf.whatsapp, textoPedido(f.nombre.value.trim(), f.notas.value.trim())), '_blank', 'noopener'); };
  $('pedido').onsubmit = async e => {
    e.preventDefault(); const f = e.target, out = f.querySelector('output'), btn = f.querySelector('button.primario');
    const items = C.items(); if (!items.length) return;
    btn.disabled = true; out.textContent = 'Enviando…';
    try {
      let sub = 0;
      const lista = items.map(it => { const x = lineaPrecio(it); sub += x.total; return { producto: it.nombre + (it.detalle ? ' · ' + it.detalle : ''), cant: x.n, unit: x.unit, total: x.total, thumb: null, diseno: it.url || '', archivo: it.archivo || null, archivoNombre: it.archivoNombre || '', categoria: it.categoria || '', pid: it.pid || null }; });
      const peso = () => JSON.stringify(lista).length;
      for (const it of [...lista].sort((a, b) => (b.archivo || '').length - (a.archivo || '').length)) { if (peso() < 2400000) break; if (it.archivo) { it.archivo = null; it.producto += ' (archivo muy pesado: pedíselo al cliente)'; } }
      const nombre = f.nombre.value.trim(), tel = f.tel.value.trim(), notas = f.notas.value.trim();
      const data = { tipo: 'carrito', nro: 'T' + Date.now().toString(36).slice(-5).toUpperCase(), cliente: nombre, contacto: tel, email: '', entrega: 'A coordinar', notas: ['Pedido desde la tienda', notas].filter(Boolean).join(' · '), subtotal: sub, total: sub, envio: 0, sena: 0, producto: lista.length + (lista.length > 1 ? ' productos: ' : ' producto: ') + lista.map(i => i.cant + '× ' + i.producto.split(' · ')[0]).join(' / ').slice(0, 200), thumb: null, items: lista, fecha: new Date().toISOString() };
      const msg = textoPedido(nombre, notas);
      await enviar(data);
      C.clear();
      $('lineas').innerHTML = `<div class="vacio" style="margin-top:12px"><strong style="font-size:18px;color:var(--tinta)">¡Recibimos tu pedido ${A.esc(data.nro)}!</strong><br>Te escribimos al ${A.esc(tel)} para confirmar colores, pago y entrega.</div>`;
      $('pieCarrito').classList.add('oculto');
      if (conf.whatsapp) { const b = document.createElement('a'); b.className = 'btn wa'; b.style.marginTop = '14px'; b.target = '_blank'; b.rel = 'noopener'; b.href = A.waLink(conf.whatsapp, msg + `\n(Pedido ${data.nro})`); b.textContent = 'Avisar por WhatsApp'; $('lineas').firstElementChild.append(document.createElement('br'), b); }
      f.reset(); out.textContent = '';
    } catch (err) { out.textContent = err.message || 'No se pudo enviar.'; }
    finally { btn.disabled = false; }
  };

  /* ---------- personalizados ---------- */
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
      await enviar({ tipo: 'especial', cliente: f.nombre.value.trim(), contacto: f.tel.value.trim(), email: f.correo.value.trim(), texto: msg.slice(0, 3000), fotos: img ? [img] : [], thumb: img ? await achicar(img, 240) : null, producto: 'A medida: ' + msg.slice(0, 80), precio: 0, fecha: new Date().toISOString() });
      out.textContent = '¡Listo! Recibimos tu idea. Te escribimos por WhatsApp con una propuesta.';
      f.reset(); ifoto.onchange();
    } catch (err) { out.textContent = err.message || 'No se pudo enviar.'; }
    finally { btn.disabled = false; }
  };
  const leer = fl => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(fl); });
  function achicar(src, max) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => { const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; i.onerror = () => rej(new Error('No se pudo leer la imagen.')); i.src = src; });
  }

  /* El pedido o la consulta llegan a «📥 Pedidos online» del taller */
  async function enviar(data) {
    const r = await fetch(A.SB.url + '/rest/v1/rpc/almix_tienda_enviar', { method: 'POST', headers: { apikey: A.SB.key, Authorization: 'Bearer ' + A.SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_data: data }) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) { } throw new Error(/demasiados/.test(m) ? 'Recibimos muchas consultas en la última hora. Probá de nuevo más tarde o escribinos por WhatsApp.' : /sin activar/.test(m) ? 'La tienda todavía no recibe pedidos. Escribinos por WhatsApp.' : 'No se pudo enviar. Probá de nuevo o escribinos por WhatsApp.'); }
    const ack = +(await r.text()); if (!(ack > 0)) throw new Error('No se confirmó la recepción.');
    return ack;
  }

  cargar();
})();
