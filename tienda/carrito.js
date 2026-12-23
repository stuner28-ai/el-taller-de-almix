/* Almix · carrito y datos de contacto: lo comparten la portada y la ficha de producto.
   Los productos viven en localStorage (AlmixCarrito, en almix-modo.js); los precios se leen siempre de la base. */
window.ALMIX_CARRITO = (function () {
  'use strict';
  const A = window.ALMIX, C = window.AlmixCarrito, $ = id => document.getElementById(id);
  const prods = new Map(); let conf = {};
  document.body.insertAdjacentHTML('beforeend', `<dialog class="lateral" id="carrito" aria-labelledby="cTitulo"><div class="lateral-in">
    <div class="lateral-cab"><h2 id="cTitulo">Tu pedido</h2><button class="chico" data-cerrar>Cerrar</button></div>
    <div class="lateral-cuerpo" id="lineas"></div>
    <div class="lateral-pie" id="pieCarrito"><div class="sumas" id="sumas"></div>
      <form id="pedido">
        <label for="pNombre">Tu nombre</label><input id="pNombre" name="nombre" required maxlength="80" autocomplete="name">
        <label for="pTel">Tu WhatsApp</label><input id="pTel" name="tel" type="tel" required maxlength="40" autocomplete="tel" placeholder="11 2345 6789">
        <label for="pNotas">Notas · opcional</label><textarea id="pNotas" name="notas" maxlength="600" style="min-height:64px" placeholder="Colores, fecha, retiro o envío…"></textarea>
        <button class="primario" style="width:100%;margin-top:12px">Enviar pedido</button>
        <button type="button" class="wa oculto" id="pWa" style="width:100%;margin-top:8px">Pedir por WhatsApp</button>
        <output aria-live="polite"></output>
      </form></div></div></dialog><div class="toast" id="toast" role="status"></div>`);
  document.addEventListener('click', e => { const b = e.target.closest('[data-cerrar]'); if (b) b.closest('dialog').close(); });
  $('carrito').addEventListener('click', e => { if (e.target === $('carrito')) $('carrito').close(); });
  const top = $('top'); if (top) window.addEventListener('scroll', () => top.classList.toggle('sombra', scrollY > 8), { passive: true });

  /* ---------- productos y precios ---------- */
  function sumar(lista) { for (const p of lista || []) prods.set(p.id, p); }
  async function traerFaltantes() {
    const ids = [...new Set(C.items().map(i => i.pid).filter(id => id && /^[0-9a-f-]{36}$/i.test(id) && !prods.has(id)))];
    if (ids.length) sumar(await A.rest(`tienda_productos?select=*&activo=eq.true&id=in.(${ids.join(',')})`).catch(() => []));
  }
  function linea(it) {
    const p = it.pid ? prods.get(it.pid) : null, n = +it.cant || 1;
    // un modelo que ya no existe no se cobra al precio de otro: queda a cotizar
    const unit = p && (!it.variante || A.variante(p, it.variante)) ? A.unitario(p, n, it.variante) : 0;
    return unit > 0 ? { p, n, unit, total: unit * n, cotizar: false } : { p, n, unit: 0, total: 0, cotizar: true };
  }
  const enCarrito = pid => C.items().filter(i => i.pid === pid).reduce((s, i) => s + (+i.cant || 0), 0);

  /* ---------- dibujo ---------- */
  function pintar() {
    const items = C.items(), n = C.count();
    for (const id of ['cuenta', 'cuenta2']) if ($(id)) $(id).textContent = n;
    if (!$('carrito').open) return;
    const L = $('lineas');
    if (!items.length) { L.innerHTML = '<div class="vacio" style="margin-top:12px">Tu carrito está vacío.<br><br><a class="btn primario" href="/tienda/#catalogo" data-cerrar>Ver catálogo</a></div>'; $('pieCarrito').classList.add('oculto'); return; }
    $('pieCarrito').classList.remove('oculto');
    let sub = 0, cot = 0;
    L.replaceChildren(...items.map(it => {
      const x = linea(it); sub += x.total; if (x.cotizar) cot++;
      const d = document.createElement('div'); d.className = 'linea';
      d.innerHTML = `${it.thumb ? `<img src="${A.esc(it.thumb)}" alt="">` : '<span class="ph">🛍</span>'}
        <div><strong></strong><small></small>
          <div style="display:flex;gap:10px;align-items:center;margin-top:6px"><div class="cantidad"><button type="button" aria-label="Restar">−</button><span></span><button type="button" aria-label="Sumar">+</button></div><button type="button" class="quitar">Quitar</button></div></div>
        <div class="monto">${x.cotizar ? '—' : A.plata(x.total)}</div>`;
      d.querySelector('strong').textContent = it.nombre;
      d.querySelector('small').textContent = [it.detalle, x.cotizar ? 'A cotizar' : A.plata(x.unit) + ' c/u'].filter(Boolean).join(' · ');
      d.querySelector('.cantidad span').textContent = it.cant;
      const [menos, mas] = d.querySelectorAll('.cantidad button');
      menos.onclick = () => C.set(it.id, (+it.cant || 1) - 1);
      mas.onclick = () => x.p && x.p.stock != null && enCarrito(x.p.id) >= x.p.stock ? A.toast(`Hay ${x.p.stock} en stock`) : C.set(it.id, (+it.cant || 1) + 1);
      d.querySelector('.quitar').onclick = () => C.set(it.id, 0);
      return d;
    }));
    $('sumas').innerHTML = (cot ? `<div class="nota"><span>${cot === items.length ? 'Te pasamos el precio por WhatsApp' : cot + ' producto' + (cot > 1 ? 's' : '') + ' a cotizar'}</span></div>` : '') +
      (sub ? `<div class="tot"><span>Total${cot ? ' parcial' : ''}</span><span>${A.plata(sub)}</span></div>` : '');
  }
  window.addEventListener('almix-carrito', pintar);
  window.addEventListener('storage', e => { if (e.key === 'almix-carrito-v2') traerFaltantes().then(pintar); });
  async function abrir() { if (!$('carrito').open) $('carrito').showModal(); $('pedido').querySelector('output').textContent = ''; await traerFaltantes(); pintar(); }
  for (const id of ['abrirCarrito', 'abrirCarrito2']) if ($(id)) $(id).onclick = abrir;
  window.addEventListener('hashchange', () => { if (location.hash === '#carrito') abrir(); });
  $('carrito').addEventListener('close', () => { if (location.hash === '#carrito') history.replaceState(null, '', location.pathname + location.search); });

  /* ---------- enviar el pedido ---------- */
  function texto(nombre, notas) {
    let tot = 0; const l = C.items().map(it => { const x = linea(it); tot += x.total; return `• ${x.n} × ${it.nombre}${it.detalle ? ' (' + it.detalle + ')' : ''}${x.cotizar ? ' — a cotizar' : ' — ' + A.plata(x.total)}`; });
    return `¡Hola, Almix! ${nombre ? 'Soy ' + nombre + '. ' : ''}Quiero hacer este pedido:\n${l.join('\n')}${tot ? '\nTotal: ' + A.plata(tot) : ''}${notas ? '\nNotas: ' + notas : ''}`;
  }
  $('pWa').onclick = () => { const f = $('pedido'); window.open(A.waLink(conf.whatsapp, texto(f.nombre.value.trim(), f.notas.value.trim())), '_blank', 'noopener'); };
  $('pedido').onsubmit = async e => {
    e.preventDefault(); const f = e.target, out = f.querySelector('output'), btn = f.querySelector('button.primario');
    const items = C.items(); if (!items.length) return;
    btn.disabled = true; out.textContent = 'Enviando…';
    try {
      let sub = 0;
      const lista = items.map(it => { const x = linea(it); sub += x.total; return { producto: it.nombre + (it.detalle ? ' · ' + it.detalle : ''), cant: x.n, unit: x.unit, total: x.total, thumb: null, diseno: it.url || '', archivo: it.archivo || null, archivoNombre: it.archivoNombre || '', categoria: it.categoria || '', pid: it.pid || null }; });
      const peso = () => JSON.stringify(lista).length;
      for (const it of [...lista].sort((a, b) => (b.archivo || '').length - (a.archivo || '').length)) { if (peso() < 2400000) break; if (it.archivo) { it.archivo = null; it.producto += ' (archivo muy pesado: pedíselo al cliente)'; } }
      const nombre = f.nombre.value.trim(), tel = f.tel.value.trim(), notas = f.notas.value.trim();
      const data = { tipo: 'carrito', nro: 'T' + Date.now().toString(36).slice(-5).toUpperCase(), cliente: nombre, contacto: tel, email: '', entrega: 'A coordinar', notas: ['Pedido desde la tienda', notas].filter(Boolean).join(' · '), subtotal: sub, total: sub, envio: 0, sena: 0, producto: lista.length + (lista.length > 1 ? ' productos: ' : ' producto: ') + lista.map(i => i.cant + '× ' + i.producto.split(' · ')[0]).join(' / ').slice(0, 200), thumb: null, items: lista, fecha: new Date().toISOString() };
      const msg = texto(nombre, notas);
      await enviar(data);
      C.clear();
      $('lineas').innerHTML = `<div class="vacio" style="margin-top:12px"><strong style="font-size:18px;color:var(--tinta)">¡Recibimos tu pedido ${A.esc(data.nro)}!</strong><br>Te escribimos al ${A.esc(tel)} para confirmar colores, pago y entrega.</div>`;
      $('pieCarrito').classList.add('oculto');
      if (conf.whatsapp) { const b = document.createElement('a'); b.className = 'btn wa'; b.style.marginTop = '14px'; b.target = '_blank'; b.rel = 'noopener'; b.href = A.waLink(conf.whatsapp, msg + `\n(Pedido ${data.nro})`); b.textContent = 'Avisar por WhatsApp'; $('lineas').firstElementChild.append(document.createElement('br'), b); }
      f.reset(); out.textContent = '';
    } catch (err) { out.textContent = err.message || 'No se pudo enviar.'; }
    finally { btn.disabled = false; }
  };
  /* El pedido o la consulta llegan a «📥 Pedidos online» del taller */
  async function enviar(data) {
    let r; try { r = await fetch(A.SB.url + '/rest/v1/rpc/almix_tienda_enviar', { method: 'POST', headers: { apikey: A.SB.key, Authorization: 'Bearer ' + A.SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_data: data }) }); }
    catch (e) { throw new Error('No hay conexión. Revisá tu internet y probá de nuevo.'); }
    const alt = conf.whatsapp ? ' o escribinos por WhatsApp.' : '.';
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) { } throw new Error(/demasiados/.test(m) ? 'Recibimos muchas consultas en la última hora. Probá más tarde' + alt : 'No se pudo enviar. Probá de nuevo' + alt); }
    const ack = +(await r.text()); if (!(ack > 0)) throw new Error('No se confirmó la recepción.');
    return ack;
  }

  /* ---------- contacto, envíos y aviso (se cargan en el panel) ---------- */
  function aplicarConfig(c) {
    conf = c || {};
    const av = $('aviso');
    if (av && conf.aviso) {
      av.textContent = conf.aviso + ' ';
      if (/^https?:\/\//.test(conf.aviso_link || '')) { const l = document.createElement('a'); l.href = conf.aviso_link; l.textContent = 'Ver más →'; av.append(l); }
      av.classList.remove('oculto');
    }
    const ig = String(conf.instagram || '').replace(/^@/, '');
    for (const el of document.querySelectorAll('[data-wa]')) if (conf.whatsapp) { el.href = A.waLink(conf.whatsapp, el.dataset.wa); el.target = '_blank'; el.rel = 'noopener'; el.classList.remove('oculto'); }
    for (const el of document.querySelectorAll('[data-sin-wa]')) el.classList.toggle('oculto', !!conf.whatsapp);
    for (const el of document.querySelectorAll('[data-ig]')) if (ig) { el.href = 'https://instagram.com/' + encodeURIComponent(ig); el.target = '_blank'; el.rel = 'noopener'; if (el.dataset.ig) el.textContent = '@' + ig; el.classList.remove('oculto'); }
    for (const el of document.querySelectorAll('[data-mail]')) if (conf.email) { el.href = 'mailto:' + conf.email; el.textContent = conf.email; el.classList.remove('oculto'); }
    for (const el of document.querySelectorAll('[data-conf]')) { const v = conf[el.dataset.conf]; if (v) { el.textContent = v; const caja = el.closest('[data-si]'); if (caja) caja.classList.remove('oculto'); } }
    $('pWa').classList.toggle('oculto', !conf.whatsapp);
  }
  const listo = A.rest('tienda_config?select=*&id=eq.1').then(r => r && r[0]).catch(() => null).then(c => { aplicarConfig(c); return conf; });
  pintar(); if (location.hash === '#carrito') abrir();
  return { sumar, abrir, enviar, enCarrito, listo, conf: () => conf };
})();
