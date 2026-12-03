/* ============================== VENTAS DE MERCADO LIBRE → PEDIDOS ==============================
   Conectás tu cuenta de Mercado Libre una vez (te pide permiso en la página de ML) y con «Traer ventas» cada venta
   entra como pedido, sin duplicarse, con el canal (Clásica/Premium) y la comisión real que cobró ML.
   La conexión queda guardada en tu Supabase con una clave al azar de este taller (se guarda solo su huella). */

function mlClave() {
  let c = store.get('mlClave');
  if (!c || c.length < 24) { const a = new Uint8Array(20); crypto.getRandomValues(a); c = [...a].map(x => x.toString(16).padStart(2, '0')).join(''); store.set('mlClave', c); }
  return c;
}
async function mlPost(modo, body = {}) {
  const r = await fetch(ML_URL + '?modo=' + modo, { method: 'POST', headers: { apikey: SYNC_DEFAULT.key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ ok: false, error: 'Respuesta inválida (' + r.status + ')' }));
}
const mlVentasCfg = () => store.get('mlVentas') || {};

async function mlConectar() {
  const a = new Uint8Array(12); crypto.getRandomValues(a); const st = [...a].map(x => x.toString(16).padStart(2, '0')).join('');
  store.set('mlState', st);
  // PKCE: el verificador queda solo en este navegador; a ML va su huella
  const v = new Uint8Array(32); crypto.getRandomValues(v); const ver = btoa(String.fromCharCode(...v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hh = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver))), challenge = btoa(String.fromCharCode(...hh)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  localStorage.setItem('almixMlVer', ver);
  const d = await mlPost('authurl', { state: st, challenge });
  if (!d.ok) return toast(d.error || 'No pude abrir Mercado Libre', true);
  location.href = d.url;
}

// a la vuelta de Mercado Libre: ?code=...&state=...
(async function mlVuelta() {
  if (typeof CUSTOMER !== 'undefined' && CUSTOMER) return;
  const p = new URLSearchParams(location.search), code = p.get('code'), st = p.get('state'), err = p.get('error');
  if (err && st) { history.replaceState(null, '', location.pathname + '?taller=1#/orders'); return toast('Mercado Libre no dio permiso: ' + (p.get('error_description') || err), true); }
  if (!code) return;
  history.replaceState(null, '', location.pathname + '?taller=1#/orders');
  if (!st || st !== store.get('mlState')) return toast('La conexión con Mercado Libre no coincide: probá de nuevo desde Pedidos', true);
  store.set('mlState', '');
  toast('Conectando Mercado Libre…');
  const d = await mlPost('conectar', { clave: mlClave(), code, verifier: localStorage.getItem('almixMlVer') || '' });
  localStorage.removeItem('almixMlVer');
  if (!d.ok) return toast('Mercado Libre: ' + (d.error || 'no se pudo conectar'), true);
  store.set('mlVentas', { ...mlVentasCfg(), conectado: true, usuario: d.usuario || '', renovable: !!d.renovable });
  toast(`Mercado Libre conectado${d.usuario ? ' (' + d.usuario + ')' : ''} ✔`);
  mlTraerVentas();
})();

function mlVentaAPedido(v) {
  const items = v.items || [], cant = items.reduce((a, i) => a + (+i.cant || 0), 0) || 1;
  const com = Math.round(items.reduce((a, i) => a + (+i.cargo || 0) * (+i.cant || 1), 0));
  const entregado = (v.tags || []).includes('delivered');
  return {
    id: uid(), mlId: String(v.id), creado: String(v.fecha || today()).slice(0, 10),
    cliente: v.comprador ? 'ML · ' + v.comprador : 'Comprador de Mercado Libre', contacto: '',
    producto: items.map(i => i.titulo + (i.variacion ? ' (' + i.variacion + ')' : '') + (items.length > 1 ? ' ×' + i.cant : '')).join(' + ') || 'Venta de Mercado Libre',
    cant, precio: Math.round(+v.total || 0), sena: Math.round(+v.total || 0), // en ML ya está cobrado
    canal: items.some(i => i.tipo === 'gold_pro') ? 'ml_premium' : 'ml_clasica', comML: com,
    estado: entregado ? 'entregado' : 'pendiente', entregado: entregado ? String(v.cerrada || v.fecha).slice(0, 10) : undefined,
    entrega: '', notas: 'Mercado Libre #' + v.id + (v.pack ? ' · carrito ' + v.pack : ''),
  };
}

async function mlTraerVentas(btn) {
  const c = mlVentasCfg(), hace = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const desde = c.ultima && c.ultima > hace(60) ? new Date(new Date(c.ultima).getTime() - 3 * 864e5).toISOString().slice(0, 10) : hace(30);
  if (btn) { btn.disabled = true; btn.textContent = 'Trayendo…'; }
  try {
    const d = await mlPost('ventas', { clave: mlClave(), desde });
    if (!d.ok) { if (d.conectado === false) store.set('mlVentas', { ...c, conectado: false }); toast('Mercado Libre: ' + (d.error || 'no respondió'), true); return; }
    const orders = store.get('orders') || [], porId = new Map(orders.filter(o => o.mlId).map(o => [o.mlId, o]));
    let nuevas = 0, cambios = 0;
    for (const v of d.ventas || []) {
      const ya = porId.get(String(v.id));
      if (ya) {
        if (['entregado', 'cancelado'].includes(ya.estado)) continue;
        if (v.estado === 'cancelled') { ya.estado = 'cancelado'; cambios++; }
        else if ((v.tags || []).includes('delivered')) { ya.estado = 'entregado'; ya.entregado = String(v.cerrada || today()).slice(0, 10); cambios++; }
        continue;
      }
      if (v.estado === 'cancelled' || v.estado === 'invalid') continue;
      orders.push(mlVentaAPedido(v)); nuevas++;
    }
    if ((nuevas || cambios) && !saveList('orders', orders)) return;
    store.set('mlVentas', { ...c, conectado: true, usuario: d.usuario || c.usuario || '', ultima: today() });
    toast(nuevas || cambios ? `${nuevas ? nuevas + ' venta' + (nuevas > 1 ? 's' : '') + ' nueva' + (nuevas > 1 ? 's' : '') : ''}${nuevas && cambios ? ' y ' : ''}${cambios ? cambios + ' actualizada' + (cambios > 1 ? 's' : '') : ''} de Mercado Libre ✔` : 'No hay ventas nuevas en Mercado Libre ✔');
    if (location.hash.startsWith('#/orders')) renderOrders();
  } catch (e) { toast('No pude hablar con Mercado Libre: ' + e.message, true); }
  finally { if (btn) { btn.disabled = false; btn.textContent = '🛒 Ventas ML'; } }
}

function mlVentasDlg() {
  let d = $('#mlvDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="mlvDlg" class="b3dlg mldlg"></dialog>'); d = $('#mlvDlg'); }
  const c = mlVentasCfg();
  d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 6px">🛒 Ventas de Mercado Libre</h3>
    ${c.conectado ? `<p style="margin:0 0 8px">Conectado${c.usuario ? ' como <b>' + esc(c.usuario) + '</b>' : ''}.${c.ultima ? ' Última vez: ' + c.ultima.split('-').reverse().join('/') + '.' : ''}</p>
      <p class="note" style="margin:0 0 10px">Cada venta entra como pedido (una sola vez), con el canal y la comisión real que te cobró ML. Si después se entrega o se cancela en ML, se actualiza acá.</p>
      <div class="b3cbtn"><button type="button" class="btn ghost sm" data-mlvx>Desconectar</button><button type="button" class="btn acc sm" data-mlvt>Traer ventas ahora</button></div>`
    : `<p class="note" style="margin:0 0 10px">Conectá tu cuenta una sola vez: te lleva a Mercado Libre para que des permiso y volvés solo. Después, con un toque, tus ventas aparecen en Pedidos.</p>
      <p class="note" style="margin:0 0 10px">Si Mercado Libre dice «la aplicación no puede conectarse a tu cuenta»: entrá con tu <b>cuenta principal</b> (no un colaborador) y revisá que en tu app la <b>URL de redirección</b> sea exactamente <code>https://stuner28-ai.github.io/el-taller-de-almix/</code> (con la barra final, sin nada más).</p>
      <p class="note" style="margin:0 0 10px">En tu app de developers.mercadolibre.com.ar tienen que estar tildados los permisos de <b>Ventas (lectura)</b> y <b>acceso offline</b> (para que no tengas que volver a conectar cada 6 horas).</p>
      <div class="b3cbtn"><button class="btn ghost sm">Ahora no</button><button type="button" class="btn acc sm" data-mlvc>Conectar Mercado Libre</button></div>`}</form>`;
  d.onclick = async e => {
    if (e.target.closest('[data-mlvc]')) { e.target.disabled = true; mlConectar(); }
    else if (e.target.closest('[data-mlvt]')) { d.close(); mlTraerVentas($('#oML')); }
    else if (e.target.closest('[data-mlvx]')) { if (!confirm('¿Desconectar Mercado Libre? Los pedidos ya traídos quedan.')) return; await mlPost('desconectar', { clave: mlClave() }); store.set('mlVentas', { ...mlVentasCfg(), conectado: false }); d.close(); toast('Mercado Libre desconectado'); }
  };
  if (!d.open) d.showModal();
}

const _mlvOrders = renderOrders;
renderOrders = function () {
  _mlvOrders(); const h = $('#orders .hero > div:last-child'); if (!h || $('#oML')) return;
  h.insertAdjacentHTML('afterbegin', '<button class="btn ghost" id="oML" title="Traer tus ventas de Mercado Libre">🛒 Ventas ML</button>');
  $('#oML').onclick = mlVentasDlg;
};
