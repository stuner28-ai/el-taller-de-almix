/* Almix · cosas compartidas por la tienda, la ficha de producto y el panel */
window.ALMIX = (function () {
  const SB = { url: 'https://rzdqytiepiaekhidtocq.supabase.co', key: 'sb_publishable_zoQRM3614BfHSau7S8aWjw_7X1Z5apf' };
  const fmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
  const plata = n => '$ ' + fmt.format(Math.round((+n || 0) * 100) / 100);
  // Foto: ruta del sitio ("/regalos/...") o archivo subido al panel ("<id>/<nombre>.jpg")
  const foto = f => !f ? '' : /^(https?:)?\//.test(f) ? f : SB.url + '/storage/v1/object/public/tienda/' + f.split('/').map(encodeURIComponent).join('/');
  // Foto achicada por Vercel para que la página cargue rápido. Los anchos posibles están en vercel.json (images.sizes).
  // Si no se puede achicar, reparar() deja la original.
  const VERCEL = /(^|\.)almix\.com\.ar$|\.vercel\.app$/.test(location.hostname);
  const chica = (f, w) => { const u = foto(f); return !u || !VERCEL || (/^https?:/.test(u) && !u.startsWith(SB.url)) ? u : '/_vercel/image?url=' + encodeURIComponent(u) + '&w=' + w + '&q=75'; };
  function reparar(img, original, alFallar) {
    img.onerror = () => { if (original && img.getAttribute('src') !== original) { img.removeAttribute('srcset'); img.src = original; } else { img.onerror = null; if (alFallar) alFallar(); } };
  }
  // Escalas ordenadas por cantidad; cada una dice "desde N unidades, $X cada una"
  const escalas = p => (Array.isArray(p.escalas) ? p.escalas : [])
    .map(e => ({ desde: Math.floor(+e.desde), precio: +e.precio }))
    .filter(e => e.desde > 1 && e.precio > 0).sort((a, b) => a.desde - b.desde);
  // Modelos del producto: [{ nombre, precio }]. Precio null = el mismo del producto.
  const variantes = p => (Array.isArray(p.variantes) ? p.variantes : [])
    .map(v => ({ nombre: String((v && v.nombre) || '').trim(), precio: v && +v.precio > 0 ? +v.precio : null })).filter(v => v.nombre);
  const variante = (p, nombre) => nombre ? variantes(p).find(v => v.nombre === nombre) || null : null;
  function unitario(p, cant, nombreVariante) {
    const v = variante(p, nombreVariante); if (v && v.precio) return v.precio;
    let u = +p.precio || 0;
    for (const e of escalas(p)) if (cant >= e.desde) u = e.precio;
    return u;
  }
  // Precios que el cliente puede pagar por unidad. Si hay modelos, valen los de los modelos (el que no tiene precio usa el del producto).
  function precios(p) {
    const base = +p.precio || 0, vs = variantes(p), usaBase = !vs.length || vs.some(v => !v.precio);
    return [...(vs.length ? vs.map(v => v.precio || base) : [base]), ...(usaBase && base ? escalas(p).map(e => e.precio) : [])].filter(n => n > 0);
  }
  const minimo = p => Math.min(...precios(p));
  // Precio por unidad para mostrar (sin "desde"): el del producto, o el modelo más barato si no tiene
  const unidad = p => { const b = +p.precio || 0; if (b > 0) return b; const v = variantes(p).map(x => x.precio).filter(n => n > 0); return v.length ? Math.min(...v) : Infinity; };
  const varios = p => new Set(precios(p)).size > 1;
  const soloDigitos = s => String(s || '').replace(/\D/g, '');
  const waLink = (num, texto) => 'https://wa.me/' + soloDigitos(num) + (texto ? '?text=' + encodeURIComponent(texto) : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const urlProducto = id => (/github\.io$/.test(location.hostname) ? 'https://almix.com.ar' : '') + '/p/' + id;
  const stockTxt = p => p.stock == null ? null : p.stock === 0 ? ['sin', 'Sin stock por ahora'] : p.stock <= 3 ? ['poco', p.stock === 1 ? '¡Queda 1!' : `¡Quedan ${p.stock}!`] : ['ok', `${p.stock} en stock`];
  // Qué le falta a un producto para verse completo en la tienda (lo usa el panel)
  function faltantes(p) {
    const f = [], n = (p.fotos || []).length;
    if (!n) f.push('foto'); else if (n === 1) f.push('más fotos');
    if (!(+p.precio > 0)) f.push('precio');
    if (norm(p.descripcion).length < 60) f.push('descripción');
    if (!p.categoria || norm(p.categoria) === 'otros') f.push('categoría');
    if ('medidas' in p && !p.medidas) f.push('medidas');
    if ('colores' in p && !(p.colores || []).length) f.push('colores');
    return f;
  }
  async function rest(path, opt = {}) {
    const r = await fetch(SB.url + '/rest/v1/' + path, { ...opt, headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  let tt;
  function toast(t) { const el = document.getElementById('toast'), caja = document.querySelector('dialog[open]') || document.body; if (el.parentElement !== caja) caja.append(el); el.textContent = t; el.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('ver'), 2600); }
  return { SB, plata, foto, chica, reparar, escalas, variantes, variante, unitario, precios, minimo, unidad, varios, waLink, soloDigitos, esc, norm, urlProducto, stockTxt, faltantes, rest, toast };
})();
