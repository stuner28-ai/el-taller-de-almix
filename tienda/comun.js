/* Almix · cosas compartidas por la tienda y el panel */
window.ALMIX = (function () {
  const SB = { url: 'https://rzdqytiepiaekhidtocq.supabase.co', key: 'sb_publishable_zoQRM3614BfHSau7S8aWjw_7X1Z5apf' };
  const fmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
  const plata = n => '$ ' + fmt.format(Math.round((+n || 0) * 100) / 100);
  // Foto: ruta del sitio ("/regalos/...") o archivo subido al panel ("<id>/<nombre>.jpg")
  const foto = f => !f ? '' : /^(https?:)?\//.test(f) ? f : SB.url + '/storage/v1/object/public/tienda/' + f.split('/').map(encodeURIComponent).join('/');
  // Escalas ordenadas por cantidad; cada una dice "desde N unidades, $X cada una"
  const escalas = p => (Array.isArray(p.escalas) ? p.escalas : [])
    .map(e => ({ desde: Math.floor(+e.desde), precio: +e.precio }))
    .filter(e => e.desde > 1 && e.precio > 0).sort((a, b) => a.desde - b.desde);
  function unitario(p, cant) {
    let u = +p.precio || 0;
    for (const e of escalas(p)) if (cant >= e.desde) u = e.precio;
    return u;
  }
  const minimo = p => Math.min(+p.precio || Infinity, ...escalas(p).map(e => e.precio));
  const soloDigitos = s => String(s || '').replace(/\D/g, '');
  const waLink = (num, texto) => 'https://wa.me/' + soloDigitos(num) + (texto ? '?text=' + encodeURIComponent(texto) : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function rest(path, opt = {}) {
    const r = await fetch(SB.url + '/rest/v1/' + path, { ...opt, headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  return { SB, plata, foto, escalas, unitario, minimo, waLink, soloDigitos, esc, rest };
})();
