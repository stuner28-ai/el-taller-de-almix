/* Almix · modo cliente / modo taller y carrito compartido
   - Modo taller: dispositivos del dueño (abrieron el taller) o páginas dentro del taller. Ve todo.
   - Modo cliente: cualquier otra visita. No descarga archivos: «Agregar al carrito».
     Lo que genera la página (3MF, lote) viaja con el pedido para que el taller lo imprima tal cual.
   Forzar vista cliente en esta pestaña: ?cliente=1 (volver: ?cliente=0). */
(function () {
  'use strict';
  const ROOT = (document.currentScript && document.currentScript.src || '').replace(/almix-modo\.js.*$/, '');
  const KEY = 'almix-carrito-v2';
  const qs = new URLSearchParams(location.search);
  try { if (qs.get('cliente') === '1') sessionStorage.setItem('almixVista', 'cliente'); if (qs.get('cliente') === '0') sessionStorage.removeItem('almixVista'); } catch (e) { }
  function dentroDelTaller() { try { return window.top !== window && !!window.top.document.getElementById('ddBiz'); } catch (e) { return false; } }
  function esDueno() {
    try { if (sessionStorage.getItem('almixVista') === 'cliente') return false; } catch (e) { }
    if (dentroDelTaller()) return true;
    try { return localStorage.getItem('t3d.dueno') === '1'; } catch (e) { return false; }
  }
  const DUENO = esDueno(), html = document.documentElement;
  html.classList.add(DUENO ? 'modo-taller' : 'modo-cliente');
  const css = document.createElement('style');
  css.textContent = `html.modo-cliente .solo-taller,html.modo-cliente a[href$=".md"],html.modo-cliente a[href$=".pdf"],html.modo-cliente a[download$=".zip"],html.modo-cliente a[href$=".zip"][download]{display:none!important}
html.modo-taller .solo-cliente{display:none!important}
.almix-fab{position:fixed;right:14px;bottom:14px;z-index:9999;background:#873d29;color:#fff;border-radius:999px;padding:12px 18px;font:600 15px/1.2 system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(60,30,20,.3)}
.almix-fab[hidden]{display:none}
.almix-toast{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:9999;background:#283e34;color:#fff;border-radius:14px;padding:10px 16px;font:15px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:92vw}
.almix-toast a{color:#ffd9a8;font-weight:700;margin-left:8px}
.almix-dueno{position:sticky;top:0;z-index:9998;background:#23263a;color:#fff;font:13px/1.4 system-ui,sans-serif;padding:7px 14px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:center}
.almix-dueno a{color:#ffd9a8;font-weight:700}`;
  (document.head || html).append(css);

  /* ---------- Carrito compartido ---------- */
  function leer() { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function guardar(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); }
    catch (e) { // sin espacio: se guarda sin los archivos más pesados
      list.forEach(i => { if (i.archivo) { delete i.archivo; i.sinArchivo = true; } });
      try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e2) { }
    }
    window.dispatchEvent(new CustomEvent('almix-carrito'));
  }
  const Carrito = {
    items: leer,
    count: () => leer().reduce((a, i) => a + (+i.cant || 1), 0),
    add(it) {
      const list = leer(), clave = it.clave || [it.nombre, it.detalle || '', it.url || ''].join('|');
      const igual = !it.archivo && list.find(x => x.clave === clave && !x.archivo);
      if (igual) igual.cant = Math.min(999, (+igual.cant || 1) + (+it.cant || 1));
      else list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), clave, cant: 1, ...it });
      guardar(list);
    },
    set(id, cant) { const list = leer(), x = list.find(i => i.id === id); if (!x) return; if (cant <= 0) list.splice(list.indexOf(x), 1); else x.cant = Math.min(999, cant); guardar(list); },
    clear() { guardar([]); },
    url: ROOT + 'tienda/#carrito'
  };
  window.AlmixCarrito = Carrito;
  window.AlmixModo = { dueno: DUENO, root: ROOT };

  if (DUENO) {
    document.addEventListener('DOMContentLoaded', () => {
      if (dentroDelTaller() || !/\/tienda\/?$/.test(location.pathname.replace(/index\.html$/, ''))) return;
      const b = document.createElement('div'); b.className = 'almix-dueno';
      b.innerHTML = `<span>👋 Estás viendo la tienda como dueño (ves descargas y guías).</span><a href="?cliente=1">Ver como cliente</a><a href="${ROOT}#/orders">📥 Pedidos online</a>`;
      document.body.prepend(b);
    });
    return;
  }

  /* ---------- Modo cliente ---------- */
  let ultimo = null; // último botón o enlace tocado: da el contexto (formulario) del pedido
  document.addEventListener('click', e => { const t = e.target.closest('button,a,input[type=submit]'); if (t) ultimo = t; }, true);
  document.addEventListener('submit', e => { ultimo = e.submitter || e.target; }, true);

  function toast(msg) {
    let t = document.querySelector('.almix-toast'); if (!t) { t = document.createElement('div'); t.className = 'almix-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.innerHTML = ''; t.append(msg); const a = document.createElement('a'); a.href = Carrito.url; a.textContent = 'Ver carrito →'; a.target = '_top'; t.append(a);
    clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 4200);
  }
  function categoria() { return (document.title.split('·')[0] || 'Almix').trim(); }
  function textoLabel(el) {
    const l = el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]')); let s = '';
    if (l) for (const n of l.childNodes) { if (n.nodeType === 3) s += n.textContent; else if (n.nodeType === 1 && !/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)) s += n.textContent; }
    s = (s || el.getAttribute('aria-label') || el.placeholder || el.name || el.id || '').replace(/\s+/g, ' ').trim();
    return s.slice(0, 40);
  }
  function nombreProducto() {
    const mn = document.getElementById('model-name'); if (mn && mn.textContent.trim()) return mn.textContent.trim();
    const ev = document.querySelector('select[name=evento]'), fo = document.querySelector('select[name=formato]');
    if (ev && fo) return ev.selectedOptions[0].text + ' · ' + fo.selectedOptions[0].text;
    const s = document.querySelector('select#modelo, select[name=modelo], select#type');
    if (s && s.selectedOptions[0]) return (s.id === 'type' ? 'Tag NFC + QR · ' : '') + s.selectedOptions[0].text;
    if (document.getElementById('editorArea')) return 'Diseño editado en 3D';
    const h = document.querySelector('main h1, h1'); return (h ? h.textContent : categoria()).trim();
  }
  function detalle() {
    const ctx = (ultimo && (ultimo.closest('form') || ultimo.closest('.box,.panel,.options,section,main'))) || document;
    const out = [];
    for (const el of ctx.querySelectorAll('input,select,textarea')) {
      if (el.type === 'file' || el.type === 'hidden' || el.type === 'submit' || el.type === 'button' || el.disabled || el.readOnly) continue;
      if (el.closest('[hidden]') || el.offsetParent === null && el.type !== 'color') continue;
      if (el.type === 'checkbox') { if (el.checked) out.push(textoLabel(el)); continue; }
      const v = el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).text : el.value; if (!v || !String(v).trim()) continue;
      out.push(textoLabel(el) + ': ' + String(v).trim().slice(0, 120));
    }
    return out.join(' · ').slice(0, 700);
  }
  function miniatura(cerca) {
    const img = cerca && cerca.closest('article,.card,section') && cerca.closest('article,.card,section').querySelector('img');
    if (img && img.src) return img.src;
    const cvs = [...document.querySelectorAll('canvas')].filter(c => c.width > 60 && c.offsetParent !== null).sort((a, b) => b.width * b.height - a.width * a.height);
    for (const c of cvs) {
      try {
        const t = document.createElement('canvas'), s = 160 / Math.max(c.width, c.height); t.width = Math.max(1, Math.round(c.width * s)); t.height = Math.max(1, Math.round(c.height * s));
        const g = t.getContext('2d'); g.drawImage(c, 0, 0, t.width, t.height);
        const px = g.getImageData(0, 0, t.width, t.height).data; let vivo = 0; for (let i = 0; i < px.length; i += 16) if (px[i + 3] > 0 && px[i] + px[i + 1] + px[i + 2] > 60) vivo++;
        if (vivo > px.length / 16 * .25) return t.toDataURL('image/jpeg', .8); // descarta capturas negras o vacías del visor 3D
      } catch (e) { }
    }
    return '';
  }
  const aDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });

  // Lo que la página iba a descargar entra al carrito con el archivo generado
  const clickOriginal = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const n = this.download || '';
    if (!/\.(3mf|stl|zip)$/i.test(n)) return clickOriginal.call(this);
    (async () => {
      const it = { nombre: nombreProducto(), categoria: categoria(), detalle: detalle(), thumb: miniatura(ultimo), archivoNombre: n };
      if (/^blob:|^data:/.test(this.href)) {
        try { const b = await (await fetch(this.href)).blob(); if (b.size < 1500000) it.archivo = await aDataURL(b); else it.sinArchivo = true; } catch (e) { it.sinArchivo = true; }
      } else it.url = this.href;
      const h1 = ((document.querySelector('main h1, h1') || {}).textContent || '').trim();
      if (it.nombre === h1 && !/almix|modelo|lote/i.test(n)) { const p = n.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim(); it.nombre = h1 + ' · ' + p.charAt(0).toUpperCase() + p.slice(1); }
      if (/\.zip$/i.test(n)) it.nombre = 'Lote · ' + it.nombre;
      Carrito.add(it); toast('🛒 «' + it.nombre + '» agregado al carrito.');
    })();
  };

  const MSJ = /3MF (generado|descargado)|Generados? \d+ archivos?|Archivo generado|Pizarra generada|Revisá (la placa|las medidas|los filamentos)/i;
  function mensajes(raiz) {
    const els = raiz.matches && raiz.matches('output,[role=status],#status,#estado,.status') ? [raiz] : [...raiz.querySelectorAll('output,[role=status],#status,#estado,.status')];
    for (const el of els) if (MSJ.test(el.textContent) && !el.querySelector('*')) el.textContent = '🛒 Listo: lo sumamos a tu carrito.';
  }
  function escenaCompleta() {
    const files = [...document.querySelectorAll('.files a[download][href$=".3mf"]')];
    if (files.length < 2 || document.querySelector('.almix-escena')) return;
    const titulo = (document.querySelector('main h1, h1') || {}).textContent || categoria();
    const piezas = files.map(a => ((a.querySelector('b') || a).textContent || '').replace(/\s+/g, ' ').trim());
    const urls = files.map(a => new URL(a.getAttribute('href'), location.href).href);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'button almix-escena'; b.textContent = '🛒 Agregar la escena completa';
    b.style.cssText = 'cursor:pointer;border:0;font:inherit;font-weight:800;margin:0 0 14px';
    b.onclick = () => { Carrito.add({ nombre: 'Escena completa · ' + titulo.trim(), categoria: categoria(), detalle: piezas.join(' + '), url: urls.join(' '), thumb: (document.querySelector('.hero img') || {}).src || '' }); toast('🛒 Escena completa agregada al carrito.'); };
    const sec = files[0].closest('section'); const h = sec && sec.querySelector('h2'); (h || files[0].closest('ul')).after(b);
  }
  function convertir(raiz) {
    mensajes(raiz);
    for (const a of raiz.querySelectorAll('a[download]')) {
      if (a.dataset.almix) continue; a.dataset.almix = '1';
      if (a.id || a.closest('.solo-taller')) continue; // la página lo usa por id o ya está oculto
      const href = a.getAttribute('href') || '';
      if (!/\.3mf$/i.test(href)) continue; // .zip/.pdf/.md se ocultan por CSS; .csv (plantilla) queda
      const card = a.closest('li,article,.card,section');
      let nombre = (a.querySelector('b') || {}).textContent || a.textContent;
      nombre = nombre.replace(/⬇|·\s*3MF|3MF|Descargar( la)?( figura de 90 mm)?/gi, '').replace(/\s+/g, ' ').trim();
      if (!nombre || nombre.length < 3) { const h = card && card.querySelector('h2,h3'); nombre = h ? h.textContent.trim() : categoria(); }
      const b = document.createElement('button'); b.type = 'button'; b.className = a.className || ''; b.textContent = '🛒 Agregar al carrito';
      b.style.cssText = 'cursor:pointer;font:inherit;font-weight:700';
      if (a.closest('ul.files,.files')) { b.textContent = '🛒 ' + nombre; b.title = 'Agregar al carrito'; b.style.cssText += ';display:block;width:100%;text-align:left;border:1px solid #e3e5ec;border-radius:12px;padding:10px 12px;background:#fff;color:inherit'; }
      const url = new URL(href, location.href).href;
      b.onclick = () => { Carrito.add({ nombre, categoria: categoria(), url, thumb: miniatura(b), archivoNombre: href.split('/').pop() }); toast('🛒 «' + nombre + '» agregado al carrito.'); };
      a.replaceWith(b);
    }
    for (const a of raiz.querySelectorAll('a[href="#descargas"]')) if (/descargas/i.test(a.textContent)) a.textContent = a.textContent.replace(/las descargas/i, 'las piezas').replace(/^Descargas$/i, 'Piezas');
    for (const el of raiz.querySelectorAll('[data-cliente]')) { if (el.dataset.almixT) continue; el.dataset.almixT = '1'; el.textContent = el.dataset.cliente; }
    for (const a of raiz.querySelectorAll('a[href="../"],a[href="../../"],a[href="../#/orders"]')) {
      if (a.dataset.almixH) continue; a.dataset.almixH = '1';
      if (/taller de almix|almix/i.test(a.textContent) || a.closest('header,.mast')) a.href = ROOT + 'tienda/';
      if (/mi taller/i.test(a.textContent)) a.classList.add('solo-taller');
    }
    for (const b of raiz.querySelectorAll('button')) {
      if (b.dataset.almixB) continue; const t = b.textContent;
      if (/Descargar( mi)? 3MF|Crear mi 3MF|Descargar mi pizarra|Descargar 3MF|Descargar mi 3MF/i.test(t)) { b.dataset.almixB = '1'; b.textContent = '🛒 Agregar al carrito'; }
      else if (/Procesar y descargar lote/i.test(t)) { b.dataset.almixB = '1'; b.textContent = '🛒 Agregar el lote al carrito'; }
      else if (/STL sin color|Copiar URL para el NFC|Descargar modelo base/i.test(t)) { b.dataset.almixB = '1'; b.classList.add('solo-taller'); }
    }
  }
  function fab() {
    if (/^\/p\/|\/tienda\/?$/.test(location.pathname.replace(/index\.html$/, '')) || window.top !== window) return;
    let f = document.querySelector('.almix-fab'); if (!f) { f = document.createElement('a'); f.className = 'almix-fab'; f.href = Carrito.url; document.body.append(f); }
    const n = Carrito.count(); f.textContent = '🛒 Carrito (' + n + ')'; f.hidden = !n;
  }
  window.addEventListener('almix-carrito', fab); window.addEventListener('storage', e => { if (e.key === KEY) fab(); });
  document.addEventListener('DOMContentLoaded', () => {
    escenaCompleta(); convertir(document); fab();
    new MutationObserver(ms => { for (const m of ms) { if (m.target.nodeType === 1) mensajes(m.target); for (const n of m.addedNodes) if (n.nodeType === 1) convertir(n.parentNode || n); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
