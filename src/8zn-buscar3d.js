
/* ---------- Capa 3D: buscador de modelos imprimibles + Mi biblioteca (favoritos y listas) ----------
   Solo del dueño: vive en el menú Negocio (oculto para clientes) y la ruta se atiende después del control de CUSTOMER.
   Proveedor principal: función "buscar3d" de Supabase (APIs de MakerWorld, Printables, Snapmaker Space y Sketchfab).
   Segundo proveedor: la misma función en modo índice web (Brave / DuckDuckGo), de a un repositorio.
   Si los dos fallan: coincidencias del catálogo local y enlaces para seguir buscando. */
const B3D_URL = SYNC_DEFAULT.url + '/functions/v1/buscar3d';
const B3D_REPOS = {
  makerworld: ['MakerWorld', 'https://makerworld.com/es/search/models?keyword='], printables: ['Printables', 'https://www.printables.com/search/models?q='],
  thingiverse: ['Thingiverse', 'https://www.thingiverse.com/search?q='], cults3d: ['Cults3D', 'https://cults3d.com/es/b%C3%BAsqueda?q='],
  myminifactory: ['MyMiniFactory', 'https://www.myminifactory.com/search/?query='], thangs: ['Thangs', 'https://thangs.com/search/'],
  crealitycloud: ['Creality Cloud', 'https://www.crealitycloud.com/search?keyword='], pinshape: ['Pinshape', 'https://pinshape.com/search?q='],
  makeronline: ['MakerOnline', 'https://www.makeronline.com/search?keyword='], shapekit: ['Shapekit', 'https://www.google.com/search?q=site%3Ashapekit.com+'],
  snapmaker: ['Snapmaker Space', 'https://space.snapmaker.com/en/search/models?keyword='],
  sketchfab: ['Sketchfab', 'https://sketchfab.com/search?type=models&features=downloadable&q='], cgtrader: ['CGTrader', 'https://www.cgtrader.com/3d-print-models?keywords='],
};
const B3D_API = ['makerworld', 'printables', 'snapmaker', 'sketchfab'];
/* Español → inglés para los términos comunes del taller (los repositorios indexan sobre todo en inglés) */
const B3D_DIC = {
  'maceta': ['planter', 'flower pot'], 'macetero': ['planter', 'flower pot'], 'florero': ['vase'], 'jarron': ['vase'], 'llavero': ['keychain', 'keyring'],
  'soporte celular': ['phone stand', 'phone holder'], 'soporte de celular': ['phone stand'], 'soporte auriculares': ['headphone stand'], 'soporte': ['stand', 'holder', 'mount'],
  'porta lapices': ['pencil holder'], 'portalapices': ['pencil holder'], 'lapicero': ['pen holder'], 'organizador': ['organizer'], 'caja': ['box'], 'caja con tapa': ['box with lid'],
  'cartel': ['sign'], 'letrero': ['sign'], 'lampara': ['lamp'], 'velador': ['lamp'], 'figura': ['figure', 'figurine'], 'muñeco': ['figure', 'toy'], 'juguete': ['toy'],
  'dinosaurio': ['dinosaur'], 'gato': ['cat'], 'perro': ['dog'], 'dragon': ['dragon'], 'articulado': ['articulated', 'flexi'], 'flexible': ['flexi', 'articulated'],
  'colgante': ['pendant'], 'gancho': ['hook'], 'percha': ['hanger', 'hook'], 'imán': ['magnet'], 'iman': ['magnet'], 'posavasos': ['coaster'], 'portarretrato': ['photo frame'],
  'marco': ['frame'], 'reloj': ['clock'], 'engranaje': ['gear'], 'tornillo': ['screw', 'bolt'], 'tuerca': ['nut'], 'bisagra': ['hinge'], 'repuesto': ['replacement part', 'spare part'],
  'cortante': ['cookie cutter'], 'cortante de galletitas': ['cookie cutter'], 'molde': ['mold'], 'adorno': ['ornament', 'decoration'], 'navidad': ['christmas'], 'arbol': ['tree'],
  'pesebre': ['nativity'], 'calavera': ['skull'], 'mascara': ['mask'], 'casco': ['helmet'], 'espada': ['sword'], 'escudo': ['shield'], 'anillo': ['ring'], 'pulsera': ['bracelet'],
  'aros': ['earrings'], 'collar': ['necklace'], 'mate': ['mate gourd'], 'bombilla': ['straw'], 'termo': ['thermos'], 'taza': ['mug', 'cup'], 'vaso': ['cup'], 'plato': ['plate'],
  'bandeja': ['tray'], 'cuenco': ['bowl'], 'canasto': ['basket'], 'cesto': ['basket'], 'estante': ['shelf'], 'repisa': ['shelf'], 'perchero': ['coat rack'], 'cable': ['cable organizer'],
  'auto': ['car'], 'avion': ['airplane'], 'barco': ['boat'], 'robot': ['robot'], 'cohete': ['rocket'], 'trofeo': ['trophy'], 'medalla': ['medal'], 'insignia': ['badge'],
  'herramienta': ['tool'], 'pinza': ['clip', 'clamp'], 'clip': ['clip'], 'tapa': ['lid', 'cap'], 'rueda': ['wheel'], 'manija': ['handle'], 'perilla': ['knob'], 'bebe': ['baby'],
  'cumpleaños': ['birthday'], 'boda': ['wedding'], 'souvenir': ['souvenir', 'gift'], 'regalo': ['gift'], 'decoracion': ['decor', 'decoration'], 'pared': ['wall'],
  'escritorio': ['desk'], 'cocina': ['kitchen'], 'baño': ['bathroom'], 'jardin': ['garden'], 'planta': ['plant'], 'cactus': ['cactus'], 'suculenta': ['succulent'], 'pajaro': ['bird'],
  'comedero': ['feeder'], 'alcancia': ['piggy bank', 'coin bank'], 'rompecabezas': ['puzzle'], 'ajedrez': ['chess'], 'dado': ['dice'], 'cubo': ['cube'], 'esfera': ['sphere'],
};
const b3dNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const B3D_DICN = Object.fromEntries(Object.entries(B3D_DIC).map(([k, v]) => [b3dNorm(k), v]));
/* Devuelve [original, ...equivalentes en inglés]. Primero frases de varias palabras, después palabra por palabra. */
function b3dTerminos(q) {
  const n = b3dNorm(q); if (!n) return [];
  if (B3D_DICN[n]) return [q.trim(), ...B3D_DICN[n]];
  let resto = ' ' + n + ' '; const trad = [];
  for (const k of Object.keys(B3D_DICN).sort((a, b) => b.length - a.length)) if (resto.includes(' ' + k + ' ')) { trad.push(B3D_DICN[k][0]); resto = resto.replace(' ' + k + ' ', ' '); }
  if (!trad.length) return [q.trim()];
  const quedan = resto.trim(), en = (trad.join(' ') + (quedan ? ' ' + quedan : '')).trim();
  const alt = Object.keys(B3D_DICN).filter(k => n === k || (' ' + n + ' ').includes(' ' + k + ' ')).flatMap(k => B3D_DICN[k].slice(1));
  return [...new Set([q.trim(), en, ...(trad.length === 1 && alt.length ? alt.map(a => (a + (quedan ? ' ' + quedan : '')).trim()) : [])])].slice(0, 4);
}

/* ---------- Mi biblioteca (en el navegador, se conserva al recargar) ----------
   favs: los favoritos. listas: las carpetas con nombre propio; un favorito puede estar en varias carpetas o en ninguna. */
function b3dLib() {
  const l = Object.assign({ favs: {}, listas: [] }, store.get('b3d') || {});
  for (const x of l.listas) for (const [k, m] of Object.entries(x.items)) if (!l.favs[k]) l.favs[k] = { ...m }; // lo que está en una carpeta es favorito
  return l;
}
const b3dSave = l => store.set('b3d', l);
const b3dKey = m => m.repo + '|' + m.id;
const b3dLimpio = m => ({ repo: m.repo, id: m.id, titulo: m.titulo, url: m.url, img: m.img || '', formatos: m.formatos || [], formatoSeguro: !!m.formatoSeguro, gratis: m.gratis ?? null, local: !!m.local });
const B3D_SUGERIDAS = ['Hogar y deco', 'Regalos', 'Souvenirs', 'Para vender', 'Navidad', 'Llaveros', 'Repuestos', 'Ideas'];
function b3dToggleFav(m) {
  const l = b3dLib(), k = b3dKey(m);
  if (l.favs[k]) {
    delete l.favs[k]; let n = 0; for (const x of l.listas) if (x.items[k]) { delete x.items[k]; n++; }
    toast(n ? `Quitado de favoritos y de ${n === 1 ? '1 carpeta' : n + ' carpetas'}` : 'Quitado de favoritos');
  } else { l.favs[k] = { ...b3dLimpio(m), guardado: Date.now() }; toast('⭐ Guardado en favoritos. Tocá 📁 para ponerlo en una carpeta'); }
  b3dSave(l); return !!l.favs[k];
}
/* Crea una carpeta (sin repetir nombre). Si se pasa un modelo, lo guarda adentro. Devuelve la carpeta o null. */
function b3dCrearCarpeta(nombre, m) {
  nombre = String(nombre || '').trim().slice(0, 60); if (!nombre) { toast('Poné un nombre para la carpeta', true); return null; }
  const L = b3dLib(); if (L.listas.some(x => b3dNorm(x.nombre) === b3dNorm(nombre))) { toast('Ya tenés una carpeta con ese nombre', true); return null; }
  const c = { id: uid(), nombre, creada: Date.now(), items: {} };
  if (m) { const k = b3dKey(m); c.items[k] = { ...b3dLimpio(m), guardado: Date.now() }; if (!L.favs[k]) L.favs[k] = { ...c.items[k] }; }
  L.listas.push(c); b3dSave(L); toast(m ? `📁 Carpeta «${nombre}» creada con este modelo` : `📁 Carpeta «${nombre}» creada`); return c;
}
const b3dOrden = l => [...l.listas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));

/* ---------- Estado de la pantalla ---------- */
const B3D = { tab: 'buscar', sub: 'favoritos', q: '', terms: [], repo: 'all', formato: 'ambos', gratis: false, colores: store.get('b3dCol') || 'todos', cab: +store.get('b3dCab') || 4, colSin: false, res: [], estado: [], local: false, busy: false, token: 0, lista: null };
const b3dIdx = new Map(); // modelos mostrados, para los botones de las tarjetas

function b3dFormato(m) { return m.formatos && m.formatos.length ? ['STL', '3MF'].filter(f => m.formatos.includes(f)).join(' · ') : 'Formato a confirmar'; }
/* ---- Colores: cuántos colores usa cada perfil publicado (MakerWorld y Snapmaker Space lo informan; Printables no) ----
   Sirve para buscar modelos multicolor que entren en los cabezales de tu impresora (la U1 tiene 4). */
function b3dColInfo(m) {
  if (m.local || !B3D_FICHA.includes(m.repo) || m.repo === 'printables' || !b3dIdFicha(m)) return { e: 'sin' };
  const f = b3dFichas.get(b3dKey(m)); if (!f) return { e: 'pend' }; if (!f.p.length) return { e: 'sin' };
  const cs = [...new Set(f.p.map(p => +p.colores || 1))].sort((a, b) => a - b), entra = cs.filter(c => c <= B3D.cab);
  return { e: 'ok', cs, mejor: entra.length ? entra[entra.length - 1] : 0, min: cs[0], max: cs[cs.length - 1] };
}
const b3dTermColor = t => t.length > 1 ? [...new Set([t[0], t[1] + ' multicolor', ...t.slice(1)])].slice(0, 4) : [t[0], t[0] + ' multicolor'];
function b3dColTag(m) {
  const c = b3dColInfo(m); if (c.e !== 'ok') return c.e === 'pend' && B3D.colores !== 'todos' ? '<span class="b3col q">🎨 …</span>' : '';
  if (c.mejor >= 2) return `<span class="b3col si" title="Tiene un perfil de ${c.mejor} colores: entra en tus ${B3D.cab} cabezales">🎨 ${c.mejor} colores${c.max > c.mejor ? ' (o ' + c.max + ')' : ''}</span>`;
  if (c.max > B3D.cab) return `<span class="b3col no" title="Sus perfiles usan más colores que tus ${B3D.cab} cabezales">🎨 ${c.min} colores · más que tus ${B3D.cab}</span>`;
  return '<span class="b3col">1 color</span>';
}
function b3dPasa(m) {
  if (B3D.colores !== 'todos') { const c = b3dColInfo(m);
    if (c.e === 'pend') return false; if (c.e === 'sin') { if (!B3D.colSin) return false; }
    else if (B3D.colores === 'multi' ? c.mejor < 2 : !c.cs.includes(1)) return false; }
  if (B3D.gratis && m.gratis !== true) return false;
  if (B3D.formato !== 'ambos' && m.formatos && m.formatos.length && !m.formatos.includes(B3D.formato)) return false;
  return true;
}
function b3dCard(m) {
  const k = b3dKey(m), l = b3dLib(), fav = !!l.favs[k], enCarpetas = l.listas.filter(x => x.items[k]).length; b3dIdx.set(k, m);
  const rn = m.local ? 'Mi catálogo' : (B3D_REPOS[m.repo] || [m.repo])[0], enCarpeta = B3D.tab === 'biblioteca' && B3D.sub === 'carpeta' && B3D.lista;
  return `<article class="b3c" data-k="${esc(k)}">
    <a class="b3img" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${m.img ? `<img src="${esc(m.img)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span>🧊</span></a>
    <div class="b3b"><b class="b3t" title="${esc(m.titulo)}">${esc(m.titulo)}</b>
      <div class="b3tags">${b3dColTag(m)}<span class="b3r">${esc(rn)}</span><span class="b3f${m.formatos && m.formatos.length ? '' : ' q'}">${esc(b3dFormato(m))}</span>${m.gratis === true ? '<span class="b3g">Gratis</span>' : m.gratis === false ? '<span class="b3p">De pago</span>' : ''}</div>
      ${b3dCostoHTML(m)}
      <div class="b3a"><a class="btn acc sm" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Ver ficha y descargar ↗</a>
        <button class="btn ghost sm b3fav${fav ? ' on' : ''}" data-b3="fav" title="${fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}">${fav ? '★' : '☆'}</button>
        <button class="btn ghost sm" data-b3="lista" title="Guardar en carpetas">📁${enCarpetas ? ' ' + enCarpetas : ''}</button>${enCarpeta ? '<button class="btn ghost sm" data-b3="quitar" title="Quitar de esta carpeta">✕</button>' : ''}</div></div></article>`;
}

function renderBuscar3D(sub) {
  const P = $('#buscar3d');
  if (sub) { const [t, s, id] = sub.split('/'); if (t === 'biblioteca') { B3D.tab = 'biblioteca'; if (s === 'carpeta' && id) { B3D.sub = 'carpeta'; B3D.lista = id; } else if (s) B3D.sub = s === 'sin' ? 'sin' : 'favoritos'; } else B3D.tab = 'buscar'; }
  const l = b3dLib(), nf = Object.keys(l.favs).length;
  P.innerHTML = `<div class="hero"><div><h1>🔎 Capa 3D · Modelos para imprimir</h1><p>Buscá STL y 3MF en MakerWorld, Printables, Snapmaker Space, Thingiverse, Cults3D y más, desde un solo campo y en español. Guardá lo que te guste en <b>Mi biblioteca</b>. Solo lo ves vos, en tu taller.</p></div></div>
    <div class="chips b3tabs"><button class="chip${B3D.tab === 'buscar' ? ' on' : ''}" data-b3tab="buscar">🔎 Buscar</button><button class="chip${B3D.tab === 'biblioteca' ? ' on' : ''}" data-b3tab="biblioteca">📚 Mi biblioteca <small>(${nf} ⭐ · ${l.listas.length} 📁)</small></button></div>
    <div id="b3body"></div>`;
  P.querySelectorAll('[data-b3tab]').forEach(b => b.onclick = () => { location.hash = b.dataset.b3tab === 'buscar' ? '#/buscar3d' : '#/biblioteca/' + (B3D.sub === 'carpeta' && B3D.lista ? 'carpeta/' + B3D.lista : B3D.sub); });
  if (B3D.tab === 'buscar') b3dRenderBuscar(); else b3dRenderBiblioteca();
}

function b3dRenderBuscar() {
  const repos = Object.entries(B3D_REPOS).map(([k, [n]]) => `<option value="${k}"${B3D.repo === k ? ' selected' : ''}>${n}</option>`).join('');
  $('#b3body').innerHTML = `<form class="box b3form" id="b3form" autocomplete="off">
      <label class="search b3q">🔎<input id="b3q" name="q" placeholder="¿Qué querés imprimir? Ej.: maceta, llavero, soporte celular…" value="${esc(B3D.q)}" maxlength="80" enterkeyhint="search"></label>
      <button class="btn acc" type="submit">Buscar</button>
      <div class="b3fil">
        <span class="b3seg" role="group" aria-label="Formato">${['ambos', 'STL', '3MF'].map(f => `<button type="button" class="${B3D.formato === f ? 'on' : ''}" data-b3fmt="${f}">${f === 'ambos' ? 'STL y 3MF' : f}</button>`).join('')}</span>
        <select id="b3repo" title="Repositorio"><option value="all">Todos los repositorios</option>${repos}</select>
        <label class="chk"><input type="checkbox" id="b3gratis"${B3D.gratis ? ' checked' : ''}> Solo gratis</label>
      </div>
      <div class="b3fil b3colf">
        <span class="b3seg" role="group" aria-label="Colores">${[['todos', '🎨 Cualquier color'], ['multi', B3D.cab > 2 ? `Multicolor (2 a ${B3D.cab})` : 'Multicolor (2)'], ['uno', '1 color']].map(([v, n]) => `<button type="button" class="${B3D.colores === v ? 'on' : ''}" data-b3col="${v}">${n}</button>`).join('')}</span>
        <label class="b3cab" title="Cuántos colores imprime tu impresora a la vez">Cabezales <select id="b3cab">${[2, 3, 4, 5, 6, 8].map(n => `<option${n === B3D.cab ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        ${B3D.colores !== 'todos' ? `<small class="note">Se fija en los perfiles publicados en <b>MakerWorld</b> y <b>Snapmaker Space</b> (estos ya vienen armados para la U1). Los demás sitios no informan colores.</small>` : ''}
      </div>
      <p class="note" id="b3terms" style="margin:4px 0 0">${B3D.terms.length > 1 ? 'También buscamos: <b>' + B3D.terms.slice(1).map(esc).join('</b>, <b>') + '</b>' : 'Escribí en español: los términos comunes se buscan también en inglés (maceta → planter, flower pot).'}</p>
    </form>
    <div id="b3estado"></div><div class="b3grid" id="b3res"></div><div id="b3mas"></div>`;
  $('#b3form').onsubmit = e => { e.preventDefault(); b3dBuscar($('#b3q').value); };
  $('#b3body').querySelectorAll('[data-b3fmt]').forEach(b => b.onclick = () => { B3D.formato = b.dataset.b3fmt; $('#b3body').querySelectorAll('[data-b3fmt]').forEach(x => x.classList.toggle('on', x === b)); b3dPintar(); });
  $('#b3gratis').onchange = e => { B3D.gratis = e.target.checked; b3dPintar(); };
  $('#b3body').querySelectorAll('[data-b3col]').forEach(b => b.onclick = () => { const antes = B3D.colores; B3D.colores = b.dataset.b3col; store.set('b3dCol', B3D.colores); B3D.colSin = false; b3dRenderBuscar(); if (B3D.q && (antes === 'multi') !== (B3D.colores === 'multi')) b3dBuscar(B3D.q); });
  $('#b3cab').onchange = e => { B3D.cab = +e.target.value; store.set('b3dCab', B3D.cab); b3dRenderBuscar(); };
  $('#b3repo').onchange = e => { B3D.repo = e.target.value; if (B3D.q) b3dBuscar(B3D.q); };
  b3dPintar();
  if (!B3D.q) setTimeout(() => { const i = $('#b3q'); if (i && matchMedia('(min-width:861px)').matches) i.focus(); });
}

function b3dPintar() {
  const box = $('#b3res'); if (!box) return;
  const vis = B3D.res.filter(b3dPasa).sort((a, b) => (b.formatos.length ? 1 : 0) - (a.formatos.length ? 1 : 0));
  if (B3D.colores === 'multi') vis.sort((a, b) => (b3dColInfo(b).mejor || 0) - (b3dColInfo(a).mejor || 0) || (b.repo === 'snapmaker') - (a.repo === 'snapmaker')); // primero los que aprovechan más cabezales
  let colTxt = '';
  if (B3D.colores !== 'todos' && B3D.res.length) {
    const inf = B3D.res.map(b3dColInfo), pend = inf.filter(c => c.e === 'pend').length, sin = inf.filter(c => c.e === 'sin').length;
    colTxt = `${pend ? `<span class="b3spin"></span> Revisando colores de ${pend} modelo${pend > 1 ? 's' : ''}… ` : ''}${sin ? `<button type="button" class="btn ghost sm" data-b3colsin>${B3D.colSin ? 'Ocultar' : 'Mostrar'} ${sin} sin datos de color</button>` : ''}`;
  }
  const est = $('#b3estado');
  if (est) {
    const fuentes = B3D.estado.map(([n, ok, t]) => `<span class="b3src ${ok ? 'ok' : 'ko'}" title="${esc(t)}">${ok ? '✓' : '✕'} ${esc(n)}</span>`).join('');
    est.innerHTML = !B3D.q ? '' : `${B3D.local ? `<div class="box b3aviso"><b>⚠ No pudimos consultar los repositorios ahora.</b> Te mostramos coincidencias de <b>tu catálogo local</b>. Probá de nuevo en un rato o seguí la búsqueda con los enlaces de abajo.</div>` : ''}
      <p class="note b3meta">${B3D.busy ? '<span class="b3spin"></span> Buscando… ' : ''}${colTxt}${B3D.res.length ? `<b>${vis.length}</b> de ${B3D.res.length} modelos con estos filtros` : B3D.busy ? '' : 'Sin resultados con estos filtros.'} ${fuentes}</p>`;
  }
  b3dIdx.clear();
  box.innerHTML = vis.map(b3dCard).join('') || (B3D.q && !B3D.busy && B3D.res.length ? '<div class="box">Ningún modelo pasa los filtros. Probá con <b>STL y 3MF</b> o sin <b>Solo gratis</b>.</div>' : '');
  const bs = est && est.querySelector('[data-b3colsin]'); if (bs) bs.onclick = () => { B3D.colSin = !B3D.colSin; b3dPintar(); };
  const mas = $('#b3mas');
  if (mas) mas.innerHTML = B3D.q ? b3dSeguir() : '';
  b3dCostos();
}
function b3dSeguir() {
  const en = encodeURIComponent(B3D.terms[1] || B3D.q), es = encodeURIComponent(B3D.q), slug = (B3D.terms[1] || B3D.q).toLowerCase().trim().replace(/\s+/g, '-');
  const rep = B3D.repo === 'all' ? Object.keys(B3D_REPOS) : [B3D.repo];
  return `<div class="box b3seguir"><b>Seguir buscando</b>
    <div class="b3links"><a class="btn acc sm" target="_blank" rel="noopener" href="https://www.yeggi.com/q/${encodeURIComponent(slug)}/">Yeggi ↗</a><a class="btn acc sm" target="_blank" rel="noopener" href="https://www.stlfinder.com/3dmodels/${encodeURIComponent(slug)}/">STLFinder ↗</a>
    ${rep.map(k => `<a class="btn ghost sm" target="_blank" rel="noopener" href="${B3D_REPOS[k][1]}${k === 'thangs' ? encodeURIComponent(B3D.terms[1] || B3D.q) : en}">${B3D_REPOS[k][0]} ↗</a>`).join('')}</div>
    <p class="note" style="margin:6px 0 0">La descarga, el precio y la licencia se gestionan en la página original de cada modelo.${es !== en ? '' : ''}</p></div>`;
}

async function b3dLlamar(terms, repo, modo) {
  const u = new URL(B3D_URL); terms.forEach(t => u.searchParams.append('t', t)); u.searchParams.set('repo', repo); u.searchParams.set('modo', modo);
  const c = new AbortController(), to = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(u, { headers: { apikey: SYNC_DEFAULT.key }, signal: c.signal }), d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.error || Object.values(d.fuentes || {}).join(' · ') || 'Error ' + r.status);
    return d;
  } finally { clearTimeout(to); }
}
function b3dSumar(lista) {
  const v = new Set(B3D.res.map(b3dKey));
  for (const m of lista) { const k = b3dKey(m); if (!v.has(k)) { v.add(k); B3D.res.push(m); } }
}
async function b3dLocal(terms) {
  const ns = terms.map(b3dNorm).filter(Boolean), out = [];
  let prod = []; try { prod = await catalogoColecciones(); } catch {}
  const propios = (store.get('catalog') || []).map(p => ({ clave: 'cat:' + p.id, nombre: p.nombre, desc: p.desc, img: p.img, link: p.link || '#/catalog', cat: p.cat }));
  for (const p of [...propios, ...prod]) {
    const txt = b3dNorm([p.nombre, p.desc, p.cat].join(' ')); if (!ns.some(n => n.split(' ').every(w => txt.includes(w)))) continue;
    out.push({ repo: 'local', id: p.clave, titulo: p.nombre, url: p.link || '#/catalog', img: p.img || '', formatos: [], formatoSeguro: false, gratis: null, local: true });
  }
  const v = new Set(); return out.filter(m => !v.has(m.titulo) && v.add(m.titulo));
}

async function b3dBuscar(q) {
  q = String(q || '').trim(); if (!q) { toast('Escribí qué querés buscar', true); return; }
  const tok = ++B3D.token; Object.assign(B3D, { q, terms: b3dTerminos(q), res: [], estado: [], local: false, busy: true }); if (B3D.colores === 'multi') B3D.terms = b3dTermColor(B3D.terms);
  const qi = $('#b3q'); if (qi && qi.value !== q) qi.value = q; // si vino de otro lado (tendencias de ML), que se vea qué se buscó
  const tt = $('#b3terms'); if (tt) tt.innerHTML = B3D.terms.length > 1 ? 'También buscamos: <b>' + B3D.terms.slice(1).map(esc).join('</b>, <b>') + '</b>' : 'Sin equivalentes en inglés para esta búsqueda: se busca tal cual.';
  b3dPintar();
  const vivo = () => tok === B3D.token;
  // 1) proveedor principal
  let principalOk = false;
  if (B3D.repo === 'all' || B3D_API.includes(B3D.repo)) {
    try {
      const d = await b3dLlamar(B3D.terms, B3D.repo, 'principal'); if (!vivo()) return;
      principalOk = true; b3dSumar(d.resultados);
      for (const [n, s] of Object.entries(d.fuentes || {})) B3D.estado.push([(B3D_REPOS[n.replace(/\.com$/, '').replace(/^space\./, '')] || [n])[0], !/^falló/.test(s), s]);
    } catch (e) { if (!vivo()) return; B3D.estado.push(['Buscador principal', false, e.message]); }
    b3dPintar();
  }
  // 2) segundo proveedor (índice web), de a un repositorio: si el principal falló, trajo pocos, o para los repositorios sin búsqueda directa
  // con filtro de colores no se usa el índice web: esos resultados no informan colores (y así no gasta el cupo del mes)
  const pocos = B3D.res.length < 8, webRepos = B3D.colores !== 'todos' ? [] : (B3D.repo !== 'all' ? (B3D_API.includes(B3D.repo) && !pocos && principalOk ? [] : [B3D.repo])
    : (pocos || !principalOk ? Object.keys(B3D_REPOS) : Object.keys(B3D_REPOS).filter(k => !B3D_API.includes(k)))).filter(k => !(k === 'snapmaker' && principalOk)); // Snapmaker ya tiene su API: no gasta cupo del índice web
  let webOk = 0, webFallas = 0;
  for (const r of webRepos) {
    if (!vivo()) return;
    try {
      const d = await b3dLlamar(B3D.terms, r, 'web'); if (!vivo()) return;
      webOk++; b3dSumar(d.resultados); B3D.estado.push([B3D_REPOS[r][0] + ' (índice web)', true, d.resultados.length + ' resultados']);
    } catch (e) {
      if (!vivo()) return; webFallas++; B3D.estado.push([B3D_REPOS[r][0] + ' (índice web)', false, e.message]);
      if (webFallas >= 2 && !webOk) { B3D.estado.push([/límite del mes/i.test(e.message) ? 'Índice web: se usó el cupo del mes (vuelve el 1.º)' : /429|verificaci/i.test(e.message) ? 'Índice web saturado: probá en un rato' : 'Índice web sin respuesta', false, e.message]); break; }
    }
    b3dPintar();
  }
  // 3) los dos proveedores fallaron: catálogo local
  if (!principalOk && !webOk) { B3D.local = true; b3dSumar(await b3dLocal(B3D.terms)); }
  if (!vivo()) return;
  B3D.busy = false; b3dPintar();
}

/* ---------- Mi biblioteca: favoritos y carpetas ---------- */
function b3dRenderBiblioteca() {
  const l = b3dLib(), porFecha = (a, b) => (b.guardado || 0) - (a.guardado || 0), favs = Object.values(l.favs).sort(porFecha);
  if (B3D.sub === 'carpeta' && !l.listas.some(x => x.id === B3D.lista)) { B3D.sub = 'favoritos'; B3D.lista = null; }
  const car = B3D.sub === 'carpeta' ? l.listas.find(x => x.id === B3D.lista) : null;
  const sin = favs.filter(m => !l.listas.some(x => x.items[b3dKey(m)]));
  const items = car ? Object.values(car.items).sort(porFecha) : B3D.sub === 'sin' ? sin : favs;
  const libres = B3D_SUGERIDAS.filter(n => !l.listas.some(x => b3dNorm(x.nombre) === b3dNorm(n)));
  $('#b3body').innerHTML = `<div class="b3carpetas">
      <button class="b3cp${B3D.sub === 'favoritos' ? ' on' : ''}" data-b3go="favoritos">⭐ Todos <small>${favs.length}</small></button>
      <button class="b3cp${B3D.sub === 'sin' ? ' on' : ''}" data-b3go="sin">📂 Sin carpeta <small>${sin.length}</small></button>
      ${b3dOrden(l).map(x => `<button class="b3cp${car && car.id === x.id ? ' on' : ''}" data-b3go="carpeta/${x.id}">📁 ${esc(x.nombre)} <small>${Object.keys(x.items).length}</small></button>`).join('')}
      <button class="b3cp nueva" id="b3nuevaBtn">＋ Nueva carpeta</button>
    </div>
    <form id="b3nueva" class="box b3nueva hidden" autocomplete="off"><input id="b3nn" placeholder="Nombre de la carpeta (ej.: Macetas, Regalos de 15, Para vender)" maxlength="60"><button class="btn acc sm">Crear carpeta</button>
      ${libres.length ? `<div class="b3sug">Ideas: ${libres.map(n => `<button type="button" class="chip" data-b3sug="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}</form>
    ${car ? `<div class="b3cabecera"><h3>📁 ${esc(car.nombre)}</h3><span><button class="btn ghost sm" id="b3ren">✏️ Cambiar nombre</button><button class="btn ghost sm" id="b3del">🗑 Eliminar carpeta</button></span></div>` : ''}
    ${items.length ? `<div class="b3grid">${items.map(b3dCard).join('')}</div>`
      : `<div class="box">${car ? 'Esta carpeta está vacía. En una tarjeta tocá <b>📁</b> y marcá esta carpeta.' : B3D.sub === 'sin' ? 'Todos tus favoritos están en alguna carpeta. 👌' : 'Todavía no guardaste favoritos. Buscá un modelo y tocá <b>☆</b> en su tarjeta; con <b>📁</b> lo ponés en una carpeta.'}</div>`}`;
  $('#b3body').querySelectorAll('[data-b3go]').forEach(b => b.onclick = () => location.hash = '#/biblioteca/' + b.dataset.b3go);
  b3dCostos();
  const f = $('#b3nueva');
  $('#b3nuevaBtn').onclick = () => { f.classList.toggle('hidden'); if (!f.classList.contains('hidden')) $('#b3nn').focus(); };
  const crear = n => { const c = b3dCrearCarpeta(n); if (c) location.hash = '#/biblioteca/carpeta/' + c.id; };
  f.onsubmit = e => { e.preventDefault(); crear($('#b3nn').value); };
  f.querySelectorAll('[data-b3sug]').forEach(b => b.onclick = () => crear(b.dataset.b3sug));
  if (car) {
    $('#b3ren').onclick = () => { const n = prompt('Nuevo nombre de la carpeta', car.nombre); if (n == null) return; const v = n.trim().slice(0, 60); if (!v) return toast('El nombre no puede quedar vacío', true); const L = b3dLib(); if (L.listas.some(x => x.id !== car.id && b3dNorm(x.nombre) === b3dNorm(v))) return toast('Ya tenés una carpeta con ese nombre', true); L.listas.find(x => x.id === car.id).nombre = v; b3dSave(L); toast('Carpeta renombrada'); renderBuscar3D(); };
    $('#b3del').onclick = () => { if (!confirm(`¿Eliminar la carpeta «${car.nombre}»? Los modelos siguen en tus favoritos.`)) return; const L = b3dLib(); L.listas = L.listas.filter(x => x.id !== car.id); b3dSave(L); toast('Carpeta eliminada'); location.hash = '#/biblioteca/favoritos'; };
  }
}

/* Diálogo: elegir en qué carpetas va un modelo (o crear una nueva). Guardarlo en una carpeta también lo marca como favorito. */
function b3dDialogoListas(m) {
  let d = $('#b3dlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="b3dlg" class="b3dlg"></dialog>'); d = $('#b3dlg'); }
  const k = b3dKey(m), pintar = () => {
    const l = b3dLib(), libres = B3D_SUGERIDAS.filter(n => !l.listas.some(x => b3dNorm(x.nombre) === b3dNorm(n))).slice(0, 5);
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 4px">📁 Guardar en carpetas</h3><p class="note" style="margin:0 0 10px">${esc(m.titulo)}</p>
      <div class="b3chk">${b3dOrden(l).map(x => `<label class="chk"><input type="checkbox" data-b3in="${x.id}"${x.items[k] ? ' checked' : ''}> 📁 ${esc(x.nombre)} <small>(${Object.keys(x.items).length})</small></label>`).join('') || '<p class="note" style="margin:0">Todavía no tenés carpetas. Creá la primera:</p>'}</div>
      <div class="b3nueva" style="margin-top:10px"><input id="b3dn" placeholder="Carpeta nueva…" maxlength="60"><button type="button" class="btn ghost sm" id="b3dnb">＋ Crear y guardar</button></div>
      ${libres.length ? `<div class="b3sug">${libres.map(n => `<button type="button" class="chip" data-b3dsug="${esc(n)}">＋ ${esc(n)}</button>`).join('')}</div>` : ''}
      <div style="text-align:right;margin-top:12px"><button class="btn acc">Listo</button></div></form>`;
    d.querySelectorAll('[data-b3in]').forEach(i => i.onchange = () => {
      const L = b3dLib(), x = L.listas.find(y => y.id === i.dataset.b3in); if (!x) return;
      if (i.checked) { x.items[k] = { ...b3dLimpio(m), guardado: Date.now() }; if (!L.favs[k]) L.favs[k] = { ...x.items[k] }; } else delete x.items[k];
      b3dSave(L); toast(i.checked ? `📁 Guardado en «${x.nombre}»` : `Quitado de «${x.nombre}» (sigue en favoritos)`);
    });
    const crear = n => { if (b3dCrearCarpeta(n, m)) pintar(); };
    $('#b3dnb').onclick = () => crear($('#b3dn').value);
    $('#b3dn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); crear($('#b3dn').value); } };
    d.querySelectorAll('[data-b3dsug]').forEach(b => b.onclick = () => crear(b.dataset.b3dsug));
    d.querySelector('form').onsubmit = e => { e.preventDefault(); d.close(); renderBuscar3D(); };
  };
  pintar(); d.onclose = () => renderBuscar3D(); d.showModal();
}

/* ---------- Costo de impresión de cada modelo ----------
   MakerWorld, Printables y Snapmaker Space publican gramos y tiempo de cada perfil: se piden a la función (no usa el cupo del índice web)
   y se guardan 7 días en el navegador. Los costos salen de «Mis costos» del cotizador (kg, luz, máquina, mano de obra, margen). */
const B3D_FICHA = ['makerworld', 'printables', 'snapmaker'];
const B3D_TAM = () => { const gph = Math.max(1, +printProfile().gph || 20); return [['Chico', 20], ['Mediano', 80], ['Grande', 250]].map(([n, g]) => [n, g, Math.round(g / gph * 10) / 10]); }; // sitios sin datos: horas según los g/h de tu impresora
/* ---- Adaptar los perfiles publicados a tu impresora (la U1) ----
   Cada perfil viene armado para la impresora del autor. Se detecta cuál es por el nombre y se estima cuánto tardaría en la U1
   (CoreXY rápida, 4 cabezales: el multicolor casi no purga ni pierde tiempo en cambios, a diferencia del AMS). */
const B3D_ORIGEN = [ // [patrón, nombre, factor de tiempo en la U1, puntaje para elegir perfil, multicolor sin purga]
  [/\bu1\b|snapmaker/i, 'Snapmaker U1', 1, 100, true],
  [/\bh2[ds]\b|\bx1\s*(c|e|carbon)?\b|\bp1[ps]\b|\bp2s\b/i, 'Bambu CoreXY', 1, 60],
  [/\ba1\s*-?\s*mini\b/i, 'Bambu A1 mini', 1, 10],
  [/\ba1\b/i, 'Bambu A1', 1, 50],
  [/core\s*one|mk4s|\bxl\b/i, 'Prusa MK4S / Core One', 1, 45],
  [/mk4/i, 'Prusa MK4', 0.85, 35],
  [/\bmini\b/i, 'Prusa MINI', 0.6, 5],
  [/mk3|ender|cr-?10|neptune|kobra|anycubic|artillery/i, 'Impresora de cama lenta', 0.6, 20],
];
const b3dEsU1 = () => Settings.printer === 'u1';
function b3dOrigen(p, repo) {
  if (repo === 'snapmaker') return { nombre: 'Snapmaker U1', f: 1, pts: 100, sinPurga: true }; // Snapmaker Space publica perfiles hechos para la U1
  const t = p.titulo || '', o = B3D_ORIGEN.find(x => x[0].test(t));
  if (o) return { nombre: o[1], f: o[2], pts: o[3], sinPurga: !!o[4] };
  return repo === 'printables' ? { nombre: 'Prusa', f: 0.85, pts: 30 } : { nombre: 'Bambu', f: 1, pts: 55 };
}
/* gramos y horas estimados en tu impresora; si no es la U1, se usan tal cual */
function b3dAdaptar(p, repo) {
  const o = b3dOrigen(p, repo); if (!b3dEsU1() || o.sinPurga) return { gramos: p.gramos, horas: p.horas, origen: o, cambio: false, notas: [] };
  let g = p.gramos, h = p.horas * o.f; const notas = [];
  if (o.f !== 1) notas.push(`la ${printer().name} es más rápida que una ${o.nombre} (≈ ${Math.round((1 - o.f) * 100)}% menos tiempo)`);
  if (p.colores > 1) { g *= 0.8; h *= 0.8; notas.push(`${p.colores} colores: con los 4 cabezales casi no hay purga ni cambios de filamento (≈ 20% menos filamento y tiempo)`); }
  g = Math.round(g); h = Math.round(h * 100) / 100;
  return { gramos: g, horas: h, origen: o, cambio: g !== p.gramos || h !== p.horas, notas };
}
const b3dU1Id = () => (cotImpresoras().find(x => /\bu1\b|snapmaker/i.test((x.nombre || '') + ' ' + (x.modelo || ''))) || {}).id || '';
const b3dFichas = (() => { const o = store.get('b3dFichas') || {}, m = new Map(), lim = Date.now() - 7 * 864e5; for (const [k, v] of Object.entries(o)) if (v.t > lim) m.set(k, v); return m; })();
const b3dPend = new Map(); let b3dCola = [], b3dActivas = 0;
const b3dHoras = h => { const t = Math.round(h * 60); return t < 60 ? t + ' min' : Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + (t % 60) + ' min' : ''); };
const b3dIdFicha = m => /^\d+$/.test(m.id) ? m.id : /^(printables|snapmaker)$/.test(m.repo) ? (String(m.url).match(/model\/(\d+)/) || [])[1] || '' : m.repo === 'makerworld' ? (String(m.url).match(/models\/(\d+)/) || [])[1] || '' : '';
function b3dCalc(g, h, cant = 1) {
  const q = cotCfg(), r = cotCalcLinea(cotLinea({ gramos: g, horas: Math.floor(h), mins: Math.round((h % 1) * 60), cant, medido: true, impresora: b3dEsU1() ? b3dU1Id() : '' }), q);
  return { ...r, margen: +q.margin || 0 };
}
function b3dPerfilIdx(f, repo) {
  if (!f || !f.p || !f.p.length) return -1; let mejor = 0, pts = -1;
  f.p.forEach((p, i) => { const s = b3dOrigen(p, repo).pts + (p.defecto ? 3 : 0); if (s > pts) { pts = s; mejor = i; } });
  return mejor;
}
function b3dCostoHTML(m) {
  if (m.local) return '';
  const k = b3dKey(m), f = b3dFichas.get(k), i = b3dPerfilIdx(f, m.repo);
  if (i >= 0) { const a = b3dAdaptar(f.p[i], m.repo), r = b3dCalc(a.gramos, a.horas); return `<button class="b3cost" data-b3="costo" title="Ver el detalle del costo y elegir otro perfil"><span>💲 Costo <b>${money(r.costo)}</b> · venta <b>${money(r.unit)}</b></span><small>${b3dEsU1() ? 'En tu U1 ≈ ' : ''}${a.gramos} g · ${b3dHoras(a.horas)}${f.p.length > 1 ? ` · ${f.p.length} perfiles` : ''}</small></button>`; }
  if (B3D_FICHA.includes(m.repo) && b3dIdFicha(m) && !f) return `<button class="b3cost q" data-b3="costo" data-auto="1"><span>💲 Calculando costo…</span></button>`;
  return `<button class="b3cost q" data-b3="costo"><span>💲 Calcular costo</span><small>${B3D_FICHA.includes(m.repo) ? 'sin perfil publicado' : 'con tus gramos y tiempo'}</small></button>`;
}
async function b3dFicha(m) {
  const k = b3dKey(m); if (b3dFichas.has(k)) return b3dFichas.get(k); if (b3dPend.has(k)) return b3dPend.get(k);
  const pr = (async () => {
    const u = new URL(B3D_URL); u.searchParams.set('modo', 'ficha'); u.searchParams.set('repo', m.repo); u.searchParams.set('id', b3dIdFicha(m));
    try {
      const d = await (await fetch(u, { headers: { apikey: SYNC_DEFAULT.key }, signal: AbortSignal.timeout(20000) })).json();
      if (!d.ok) return null;
      const v = { t: Date.now(), p: d.perfiles || [] }; b3dFichas.set(k, v);
      store.set('b3dFichas', Object.fromEntries([...b3dFichas].filter(x => !x[1].fallo).sort((a, b) => b[1].t - a[1].t).slice(0, 400))); return v;
    } catch { return null; } finally { b3dPend.delete(k); }
  })();
  b3dPend.set(k, pr); return pr;
}
let b3dRepinta = 0;
function b3dCostos() {
  if (B3D.colores !== 'todos' && B3D.tab === 'buscar') for (const m of B3D.res) if (b3dColInfo(m).e === 'pend') { const k = b3dKey(m); b3dIdx.set(k, m); if (!b3dCola.includes(k) && !b3dPend.has(k)) b3dCola.push(k); }
  document.querySelectorAll('#buscar3d .b3c [data-auto]').forEach(el => { const k = el.closest('.b3c').dataset.k; if (!b3dCola.includes(k) && !b3dPend.has(k)) b3dCola.push(k); });
  const sig = () => {
    while (b3dActivas < 3 && b3dCola.length) {
      const k = b3dCola.shift(), m = b3dIdx.get(k) || b3dLib().favs[k]; if (!m) continue; b3dActivas++;
      b3dFicha(m).then(f => { if (!f) b3dFichas.set(k, { t: Date.now(), p: [], fallo: true }); document.querySelectorAll(`#buscar3d .b3c[data-k="${CSS.escape(k)}"] .b3cost`).forEach(el => el.outerHTML = b3dCostoHTML(m));
        document.querySelectorAll(`#buscar3d .b3c[data-k="${CSS.escape(k)}"] .b3col`).forEach(el => el.remove());
        document.querySelectorAll(`#buscar3d .b3c[data-k="${CSS.escape(k)}"] .b3tags`).forEach(el => el.insertAdjacentHTML('afterbegin', b3dColTag(m)));
        if (B3D.colores !== 'todos') { clearTimeout(b3dRepinta); b3dRepinta = setTimeout(b3dPintar, 500); } }).finally(() => { b3dActivas--; sig(); });
    }
  };
  sig();
}
function b3dDialogoCosto(m) {
  let d = $('#b3cdlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="b3cdlg" class="b3dlg b3cdlg"></dialog>'); d = $('#b3cdlg'); }
  const rn = (B3D_REPOS[m.repo] || [m.repo])[0], st = { sel: 0, g: 0, h: 0, cant: 1, perfiles: [], cargando: false, ajustar: b3dEsU1(), a: null };
  const usar = i => { const p = st.perfiles[i]; if (p) { st.sel = i; st.a = b3dAdaptar(p, m.repo); st.g = st.ajustar ? st.a.gramos : p.gramos; st.h = st.ajustar ? st.a.horas : p.horas; } };
  const pintar = () => {
    const r = st.g > 0 && st.h > 0 ? b3dCalc(st.g, st.h, st.cant) : null, fila = (a, b, c = '') => `<div class="res-row ${c}"><span>${a}</span><span>${b}</span></div>`;
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 2px">💲 Costo de impresión</h3><p class="note" style="margin:0 0 10px">${esc(m.titulo)} · ${esc(rn)}</p>${cotAvisoPesos(false)}
      ${st.cargando ? '<p class="note"><span class="b3spin"></span> Buscando los perfiles publicados…</p>' : ''}
      ${st.perfiles.length ? `<div class="b3perf"><b>Perfil publicado en ${esc(rn)}</b>${st.perfiles.map((p, i) => { const a = b3dAdaptar(p, m.repo); return `<label class="chk"><input type="radio" name="b3pf" value="${i}"${i === st.sel ? ' checked' : ''}> <span>${esc(p.titulo)}<small>${esc(a.origen.nombre)} · ${p.gramos} g · ${b3dHoras(p.horas)}${p.colores > 1 ? ` · ${p.colores} colores` : ''}${a.cambio ? ` → <b>U1 ≈ ${a.gramos} g · ${b3dHoras(a.horas)}</b>` : ''}</small></span></label>`; }).join('')}</div>
        ${b3dEsU1() ? `<label class="chk b3aj"><input type="checkbox" id="b3caj"${st.ajustar ? ' checked' : ''}> Ajustar a mi U1${st.a && st.a.notas.length ? `<small>${st.a.notas.map(esc).join(' · ')}</small>` : `<small>${st.a && st.a.origen.sinPurga ? 'Este perfil ya es para la U1.' : 'Este perfil es para una impresora parecida: se usa casi igual.'}</small>`}</label>` : ''}`
        : st.cargando ? '' : `<p class="note" style="margin:0 0 8px">${B3D_FICHA.includes(m.repo) ? 'Este modelo no tiene perfiles con gramos y tiempo publicados.' : esc(rn) + ' no publica gramos ni tiempo.'} Poné los datos de tu laminador o elegí un tamaño aproximado:</p>
          <div class="b3sug">${B3D_TAM().map(([n, g, h]) => `<button type="button" class="chip" data-b3tam="${g},${h}">${n} ≈ ${g} g · ${b3dHoras(h)}</button>`).join('')}</div>`}
      <div class="b3cin"><label>Gramos<input type="number" id="b3cg" min="0" step="1" value="${st.g || ''}"></label><label>Horas<input type="number" id="b3ch" min="0" step="0.1" value="${st.h || ''}"></label><label>Cantidad<input type="number" id="b3cn" min="1" step="1" value="${st.cant}"></label></div>
      ${r ? `<div class="b3cres">${fila('Filamento (' + Math.round(r.g) + ' g)', money(r.mat))}${fila('Luz', money(r.elec))}${fila('Desgaste de la impresora', money(r.dep))}${fila('Fallos', money(r.fallos))}${fila('Mano de obra', money(r.labor))}${r.empaque ? fila('Empaque', money(r.empaque)) : ''}
        ${fila('<b>Costo por unidad</b>', '<b>' + money(r.costo) + '</b>', 'tot')}${fila(`Precio sugerido (margen ${r.margen}%)`, '<b>' + money(r.unit) + '</b>', 'ok')}${fila('Ganancia por unidad', money(r.unit - r.costo))}${typeof mlFilaPrecios === 'function' ? mlFilaPrecios(r.unit, true) : ''}
        ${st.cant > 1 ? fila(`<b>Total × ${r.n}</b>`, `<b>${money(r.unit * r.n)}</b> <small>(costo ${money(r.costoTotal)})</small>`, 'tot') : ''}</div>` : '<p class="note">Completá gramos y horas para ver el costo.</p>'}
      <p class="note" style="margin:8px 0 0">Calculado con <b>Mis costos</b> del cotizador${b3dEsU1() ? ` y tu ${esc(printer().name)}${b3dU1Id() ? ' (precio de Administración → Impresoras)' : ''}` : ''}. ${st.perfiles.length ? (st.ajustar ? `Es una estimación: para el dato exacto, abrí el archivo en ${esc(printer().slicer || 'tu laminador')}.` : 'Gramos y tiempo tal como se publicaron, para la impresora del autor.') : `Para el dato exacto, laminalo en ${esc(printer().slicer || 'tu laminador')}.`}</p>
      <div class="b3cbtn"><a class="btn ghost sm" href="#/quote" id="b3cmis">⚙ Mis costos</a><span><button type="button" class="btn ghost sm" id="b3cpub"${r ? '' : ' disabled'}>📝 Publicación ML</button> <button type="button" class="btn ghost sm" id="b3cadd"${r ? '' : ' disabled'}>➕ Agregar al presupuesto</button> <button class="btn acc sm">Listo</button></span></div></form>`;
    d.querySelectorAll('[name="b3pf"]').forEach(i => i.onchange = () => { usar(+i.value); pintar(); });
    if ($('#b3caj')) $('#b3caj').onchange = e => { st.ajustar = e.target.checked; usar(st.sel); pintar(); };
    d.querySelectorAll('[data-b3tam]').forEach(b => b.onclick = () => { [st.g, st.h] = b.dataset.b3tam.split(',').map(Number); pintar(); });
    const num = (id, k, min) => { const el = $(id); el.onchange = () => { st[k] = Math.max(min, +el.value || 0); pintar(); const n = $(id); n.focus(); }; };
    num('#b3cg', 'g', 0); num('#b3ch', 'h', 0); num('#b3cn', 'cant', 1);
    $('#b3cmis').onclick = () => { cotTab = 'costos'; d.close(); };
    d.querySelectorAll('[data-cot-prom]').forEach(b => b.onclick = () => { cotCargarPromedios(); toast('📍 Promedios en pesos cargados en Mis costos'); usar(st.sel); pintar(); });
    d.querySelectorAll('[data-cot-costos]').forEach(a => a.onclick = () => d.close());
    $('#b3cpub').onclick = () => { const r = b3dCalc(st.g, st.h, st.cant), p = st.perfiles[st.sel]; mlPublicacion({ nombre: m.titulo, traducir: true, neto: r.unit, gramos: st.g, horas: st.h, colores: p ? p.colores : 1, url: m.url }); };
    $('#b3cadd').onclick = () => {
      COT.lineas.push(cotLinea({ nombre: m.titulo.slice(0, 80), cant: st.cant, gramos: Math.round(st.g), horas: Math.floor(st.h), mins: Math.round((st.h % 1) * 60), medido: true, impresora: b3dEsU1() ? b3dU1Id() : '', notas: m.url }));
      cotGuardarBorrador(); d.close(); toast('➕ Agregado al presupuesto del cotizador'); location.hash = '#/quote';
    };
    d.querySelector('form').onsubmit = e => { e.preventDefault(); d.close(); };
  };
  const f = b3dFichas.get(b3dKey(m));
  if (f && f.p.length) { st.perfiles = f.p; usar(b3dPerfilIdx(f, m.repo)); }
  else if (B3D_FICHA.includes(m.repo) && b3dIdFicha(m) && !f) { st.cargando = true; b3dFicha(m).then(v => { st.cargando = false; if (v && v.p.length) { st.perfiles = v.p; usar(b3dPerfilIdx(v, m.repo)); } if (d.open) pintar(); }); }
  pintar(); d.showModal();
}

document.addEventListener('click', e => {
  const b = e.target.closest('#buscar3d [data-b3]'); if (!b) return;
  const card = b.closest('.b3c'), k = card && card.dataset.k, l = b3dLib();
  const m = b3dIdx.get(k) || l.favs[k] || l.listas.map(x => x.items[k]).find(Boolean); if (!m) return;
  if (b.dataset.b3 === 'fav') {
    const on = b3dToggleFav(m); if (B3D.tab === 'biblioteca') return renderBuscar3D();
    b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.title = on ? 'Quitar de favoritos' : 'Guardar en favoritos';
    const L = b3dLib(), c = card.querySelector('[data-b3="lista"]'), n = L.listas.filter(x => x.items[k]).length; if (c) c.textContent = '📁' + (n ? ' ' + n : '');
    const t = $('#buscar3d .b3tabs small'); if (t) t.textContent = `(${Object.keys(L.favs).length} ⭐ · ${L.listas.length} 📁)`;
  }
  if (b.dataset.b3 === 'lista') b3dDialogoListas(m);
  if (b.dataset.b3 === 'costo') b3dDialogoCosto(m);
  if (b.dataset.b3 === 'quitar') { const L = b3dLib(), x = L.listas.find(y => y.id === B3D.lista); if (x) { delete x.items[k]; b3dSave(L); toast(`Quitado de «${x.nombre}» (sigue en favoritos)`); renderBuscar3D(); } }
});

/* Menú Negocio (solo dueño) */
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="catalog"]').insertAdjacentHTML('beforebegin', '<button class="navbtn" data-go="buscar3d">🔎 Buscar modelos 3D</button><button class="navbtn" data-go="biblioteca">📚 Mi biblioteca</button>');
document.querySelectorAll('.navbtn[data-go="buscar3d"],.navbtn[data-go="biblioteca"]').forEach(b => b.addEventListener('click', () => location.hash = '#/' + (b.dataset.go === 'biblioteca' ? 'biblioteca/favoritos' : 'buscar3d')));
tool({ id: 'capa3d', name: 'Buscar modelos 3D', cat: 'negocio', emo: '🔎', grad: ['#4facfe', '#00c6a7'], tags: ['Nuevo'], desc: 'Buscá STL y 3MF en MakerWorld, Printables, Thingiverse y más, en español. Guardá favoritos y listas en Mi biblioteca.', link: 'buscar3d' });

document.head.insertAdjacentHTML('beforeend', `<style>
#buscar3d .b3form{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
#buscar3d .b3q{flex:1 1 320px;min-width:0}#buscar3d .b3q input{width:100%}
#buscar3d .b3fil{display:flex;flex-wrap:wrap;gap:10px;align-items:center;width:100%}
#buscar3d .b3fil select{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;background:var(--card);color:var(--ink);max-width:100%}
#buscar3d .b3seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}
#buscar3d .b3seg button{border:0;background:var(--card);color:var(--muted);font:inherit;font-weight:700;padding:8px 12px;cursor:pointer}
#buscar3d .b3seg button.on{background:var(--dark);color:#fff}
#buscar3d .b3meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px}
#buscar3d .b3src{font-size:12px;border-radius:99px;padding:2px 9px;background:#e7f8ee;color:#1a7f45;font-weight:700}#buscar3d .b3src.ko{background:#fdecea;color:#b3261e}
#buscar3d .b3aviso{border-left:5px solid #f4a261;margin-bottom:10px}
#buscar3d .b3spin{display:inline-block;width:12px;height:12px;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:b3s .8s linear infinite;vertical-align:-2px}@keyframes b3s{to{transform:rotate(360deg)}}
#buscar3d .b3grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
#buscar3d .b3c{background:var(--card);border-radius:var(--radius);box-shadow:var(--shadow);overflow:hidden;display:flex;flex-direction:column;min-width:0}
#buscar3d .b3img{position:relative;display:block;aspect-ratio:4/3;background:linear-gradient(135deg,#eef1f7,#dfe5ef)}
#buscar3d .b3img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}
#buscar3d .b3img span{position:absolute;inset:0;display:grid;place-items:center;font-size:40px;opacity:.5}
#buscar3d .b3b{padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px;flex:1}
#buscar3d .b3t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.25;min-height:2.5em}
#buscar3d .b3tags{display:flex;flex-wrap:wrap;gap:5px}#buscar3d .b3tags span{font-size:11.5px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--bg);color:var(--muted)}
#buscar3d .b3tags .b3f{background:#e8f1ff;color:#1f5fbf}#buscar3d .b3tags .b3f.q{background:#fff3e6;color:#b85c00}#buscar3d .b3tags .b3g{background:#e7f8ee;color:#1a7f45}#buscar3d .b3tags .b3p{background:#fdecea;color:#b3261e}
#buscar3d .b3a{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}#buscar3d .b3a .btn{flex:none;padding:8px 10px}#buscar3d .b3a .btn.acc{flex:1 1 150px;min-width:0;justify-content:center;white-space:nowrap}
#buscar3d .b3fav.on{color:#e9a400;font-weight:900}
#buscar3d .b3colf{margin-top:8px}#buscar3d .b3cab{display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:13.5px}#buscar3d .b3cab select{padding:6px 8px}
#buscar3d .b3tags .b3col{background:#f2ecff;color:#5b3fb3}#buscar3d .b3tags .b3col.si{background:linear-gradient(90deg,#ffe0e0,#fff4cc,#dff7e6,#dfeaff);color:#333}#buscar3d .b3tags .b3col.no{background:#fff3e6;color:#b85c00}#buscar3d .b3tags .b3col.q{opacity:.6}
#buscar3d .b3seguir{margin-top:16px}#buscar3d .b3links{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#buscar3d .b3nueva,.b3dlg .b3nueva{display:flex;gap:8px;flex-wrap:wrap}#buscar3d .b3nueva input,.b3dlg .b3nueva input{flex:1 1 200px;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;background:var(--card);color:var(--ink)}
#buscar3d .b3cost{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;margin:2px 0 8px;padding:7px 10px;border:1px solid #bfe8cf;background:#effaf3;color:#145c36;border-radius:10px;font:inherit;font-size:13px;text-align:left;cursor:pointer}
#buscar3d .b3cost small{color:#3b7a56;font-size:11.5px}#buscar3d .b3cost.q{border-style:dashed;border-color:var(--line);background:transparent;color:var(--muted)}#buscar3d .b3cost:hover{filter:brightness(.97)}
.b3cdlg{max-width:520px}.b3cdlg .b3perf{display:flex;flex-direction:column;gap:6px;max-height:210px;overflow:auto;margin:0 0 10px}.b3cdlg .b3perf label{display:flex;gap:8px;align-items:flex-start}.b3cdlg .b3perf small{display:block;color:var(--muted)}
.b3cdlg .b3cin{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}.b3cdlg .b3cin label{display:flex;flex-direction:column;font-size:12.5px;font-weight:700;color:var(--muted);gap:3px}.b3cdlg .b3cin input{width:100%}
.b3cdlg .b3cres .res-row{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px dashed var(--line);font-size:14px}.b3cdlg .b3cres .tot{border-bottom:1px solid var(--line)}.b3cdlg .b3cres .ok span:last-child{color:#1a8f5a}
.b3cdlg .b3aj{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px;padding:8px 10px;border-radius:10px;background:#effaf3;font-weight:700}.b3cdlg .b3aj small{flex:1 1 100%;font-weight:400;color:var(--muted)}
body.dark #buscar3d .b3cost{background:rgba(42,157,143,.14);border-color:rgba(42,157,143,.45);color:#a8e6c4}body.dark #buscar3d .b3cost small{color:#86c9a4}body.dark #buscar3d .b3cost.q{background:transparent;border-color:var(--line);color:var(--muted)}
body.dark .b3cdlg .b3aj{background:rgba(42,157,143,.16);color:var(--ink)}body.dark .b3cdlg .b3cres .ok span:last-child{color:#5fd39a}
.b3cdlg .b3cbtn{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-top:12px}
#buscar3d .b3carpetas{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
#buscar3d .b3cp{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:8px 12px;font:inherit;font-weight:700;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
#buscar3d .b3cp small{background:var(--bg);color:var(--muted);border-radius:99px;padding:1px 7px;font-weight:800}
#buscar3d .b3cp.on{background:var(--dark);border-color:var(--dark);color:#fff}#buscar3d .b3cp.on small{background:rgba(255,255,255,.18);color:#fff}
#buscar3d .b3cp.nueva{border-style:dashed;color:var(--accent)}
#buscar3d #b3nueva{margin:0 0 14px}#buscar3d .b3sug,.b3dlg .b3sug{display:flex;flex-wrap:wrap;gap:6px;align-items:center;width:100%;margin-top:8px;font-size:13px;color:var(--muted)}
#buscar3d .b3sug .chip,.b3dlg .b3sug .chip{padding:4px 10px;font-size:12.5px}
#buscar3d .b3cabecera{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;margin:0 0 10px}#buscar3d .b3cabecera h3{margin:0}#buscar3d .b3cabecera span{display:flex;gap:6px}
@media (max-width:860px){#buscar3d .b3carpetas{flex-wrap:nowrap;overflow-x:auto;margin:0 -12px 12px;padding:0 12px 4px}#buscar3d .b3cp{white-space:nowrap}}
#buscar3d .b3ll{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#buscar3d .b3li{display:inline-flex;border:1px solid var(--line);border-radius:99px;overflow:hidden}#buscar3d .b3li button{border:0;background:var(--card);color:var(--ink);font:inherit;font-weight:700;padding:6px 12px;cursor:pointer}#buscar3d .b3li button+button{padding:6px 10px;border-left:1px solid var(--line)}
#buscar3d .b3li.on button:first-child{background:var(--dark);color:#fff}
.b3dlg{border:0;border-radius:16px;padding:18px;width:min(420px,92vw);background:var(--card);color:var(--ink)}.b3dlg::backdrop{background:rgba(0,0,0,.4)}.b3dlg .b3chk{display:grid;gap:6px;max-height:40vh;overflow:auto}
@media (max-width:860px){#buscar3d .b3grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}#buscar3d .b3a{flex-wrap:wrap}#buscar3d .b3a .btn{font-size:12.5px;padding:8px 9px;flex:1 1 auto;justify-content:center}#buscar3d .b3a .btn.acc{flex:1 1 100%;white-space:normal;text-align:center}#buscar3d .b3form .btn.acc{flex:1 1 100%;justify-content:center}}
</style>`);
