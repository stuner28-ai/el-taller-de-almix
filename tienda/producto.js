/* Almix · ficha de producto: galería, modelo, color, cantidad y consulta. El HTML lo arma api/p.js. */
(function () {
  'use strict';
  const A = window.ALMIX, K = window.ALMIX_CARRITO, C = window.AlmixCarrito, $ = id => document.getElementById(id);
  const p = JSON.parse($('datos').textContent), f = $('compra'), grande = $('grande');
  K.sumar([p]);

  /* ---------- fotos ---------- */
  const sinFoto = im => () => im.replaceWith(Object.assign(document.createElement('span'), { className: 'sinfoto', textContent: 'Sin foto' }));
  function mostrar(im, ruta, ancho) { A.reparar(im, A.foto(ruta), im === grande ? null : sinFoto(im)); const u = A.chica(ruta, ancho); if (im.getAttribute('src') !== u) im.src = u; }
  if (grande && A.foto(p.fotos[0]) !== A.chica(p.fotos[0], 1080)) mostrar(grande, p.fotos[0], 1080);
  for (const im of document.querySelectorAll('.miniaturas img')) mostrar(im, im.dataset.foto, 320);
  for (const im of document.querySelectorAll('.tarjeta img')) mostrar(im, im.dataset.foto, 640);
  const minis = [...document.querySelectorAll('#minis button')]; let actual = 0;
  function ver(i) { actual = (i + minis.length) % minis.length; minis.forEach((b, j) => b.setAttribute('aria-current', String(j === actual))); mostrar(grande, p.fotos[actual], 1080); minis[actual].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  minis.forEach((b, i) => b.onclick = () => ver(i));
  if (minis.length) { let x0 = null; const caja = grande.parentElement; caja.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true }); caja.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) ver(actual + (d < 0 ? 1 : -1)); }, { passive: true }); }

  /* ---------- modelo, color y cantidad ---------- */
  const elegido = n => { const r = f.querySelector(`input[name=${n}]:checked`); return r ? r.value : ''; };
  const tope = p.stock > 0 ? p.stock : 999, cantidad = () => Math.max(1, Math.min(tope, Math.floor(+$('cant').value) || 1));
  const detalle = () => [elegido('variante'), elegido('color') && 'Color: ' + elegido('color'), $('texto').value.trim()].filter(Boolean).join(' · ');
  function calcular() {
    const n = cantidad(), v = elegido('variante'), u = A.unitario(p, n, v), vv = A.variante(p, v);
    $('precio').innerHTML = u ? A.plata(u) + (n > 1 ? ' <small>c/u</small>' : '') : 'Consultanos el precio';
    $('precio').classList.toggle('consultar', !u);
    $('total').textContent = u && n > 1 ? 'Total ' + A.plata(u * n) : '';
    const prox = vv && vv.precio ? null : A.escalas(p).find(e => e.desde > n && e.desde <= tope);
    $('pista').classList.toggle('oculto', !prox || !u);
    if (prox && u) $('pista').textContent = `Desde ${prox.desde} unidades, cada una te queda en ${A.plata(prox.precio)}.`;
    if ($('escalas')) { const filas = [...$('escalas').tBodies[0].rows]; filas.forEach(r => r.classList.remove('activa')); const ok = filas.filter(r => n >= +r.dataset.desde).pop(); if (ok && !(vv && vv.precio)) ok.classList.add('activa'); }
    const c = K.conf(), d = detalle();
    if (c.whatsapp) $('consultar').href = A.waLink(c.whatsapp, `¡Hola, Almix! Quiero consultar por «${p.nombre}»${d ? ' (' + d + ')' : ''}${n > 1 ? ', ' + n + ' unidades' : ''}.\nhttps://almix.com.ar/p/${p.id}`);
  }
  $('menos').onclick = () => { $('cant').value = Math.max(1, cantidad() - 1); calcular(); };
  $('mas').onclick = () => { if (cantidad() >= tope && p.stock > 0) A.toast(`Hay ${p.stock} en stock`); $('cant').value = Math.min(tope, cantidad() + 1); calcular(); };
  $('cant').onchange = () => { $('cant').value = cantidad(); calcular(); };
  f.addEventListener('input', calcular);
  f.onsubmit = e => {
    e.preventDefault(); const n = cantidad(), det = detalle();
    if (p.stock === 0) return;
    if (p.stock != null && K.enCarrito(p.id) + n > p.stock) { A.toast(`Hay ${p.stock} en stock y ya tenés ${K.enCarrito(p.id)} en el carrito`); return; }
    C.add({ nombre: p.nombre, categoria: p.categoria, detalle: det, variante: elegido('variante') || undefined, cant: n, pid: p.id, thumb: A.chica(p.fotos[0], 320), clave: 'prod:' + p.id + '|' + det });
    K.abrir();
  };
  $('compartir').onclick = async () => {
    const url = 'https://almix.com.ar/p/' + p.id;
    if (navigator.share) { try { await navigator.share({ title: p.nombre, url }); } catch (e) { } return; }
    try { await navigator.clipboard.writeText(url); A.toast('Link copiado'); } catch (e) { prompt('Copiá el link', url); }
  };
  calcular();
  K.listo.then(c => { $(c.whatsapp ? 'consultar' : 'consultarForm').classList.remove('oculto'); calcular(); });
})();
