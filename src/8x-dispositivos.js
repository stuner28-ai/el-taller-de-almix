
/* ============================== MIS DISPOSITIVOS: EL MISMO TALLER EN TODOS ============================== */
/* Todos los dispositivos vinculados comparten el código secreto del taller y sus datos en la nube (tabla almix_sync).
   Al guardar se sube (a los 4 s); al abrir, al volver a la pestaña y cada minuto se revisa si otro dispositivo cambió algo.
   Si dos dispositivos cambiaron a la vez se combinan: las listas (pedidos, catálogo…) se unen por id y gana lo último que se tocó acá. */
const SYNC_KEEP = /^t3d\.(settings|sync|syncDirty|localStamp|driveSt|driveNag)$/;
const SYNC_QUIET = /^t3d\.(sync|syncDirty|localStamp|driveSt|driveNag|tourDone|tool\..*|photoPrefs|myInbox)$/;
const multi = () => !!sync().multi && !CUSTOMER;
const _lsSet = Storage.prototype.setItem;
let dirtyKeys = new Set(JSON.parse(localStorage.getItem('t3d.syncDirty') || '[]')), pushT = 0, syncing = false, applying = false;
function markDirty(k) {
  if (!multi() || applying || SYNC_QUIET.test(k)) return;
  dirtyKeys.add(k); _lsSet.call(localStorage, 't3d.syncDirty', JSON.stringify([...dirtyKeys]));
  clearTimeout(pushT); pushT = setTimeout(() => devPush().catch(() => { }), 4000);
}
Storage.prototype.setItem = function (k, v) { _lsSet.call(this, k, v); if (this === localStorage && String(k).startsWith('t3d.')) markDirty(String(k)); };
const _idbSet = IDB.set; IDB.set = async function (k, v) { const r = await _idbSet.call(IDB, k, v); if (k === 'designs') markDirty('designs'); return r; };
const syncRpc = (fn, body) => inboxCall(fn, body, SYNC_DEFAULT.url, SYNC_DEFAULT.key);
async function devSnap() {
  const local = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('t3d.') && !SYNC_KEEP.test(k)) local[k] = localStorage.getItem(k); }
  return { settings: { ...Settings }, local, designs: (await IDB.get('designs')) || [] };
}
function mergeVal(mine, theirs) {
  let a, b; try { a = JSON.parse(mine); b = JSON.parse(theirs); } catch (e) { return mine; }
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every(x => x && typeof x === 'object' && (x.id != null || x.code != null))) {
    const id = x => x.id != null ? 'i' + x.id : 'c' + x.code, seen = new Set(a.map(id));
    return JSON.stringify([...a, ...b.filter(x => !seen.has(id(x)))]);
  }
  return mine;
}
/* Aplica los datos de la nube. Con "mine" (lo que cambió acá) combina en vez de reemplazar. */
async function devApply(data, mine) {
  applying = true;
  try {
    const remote = data.local || {}, localNow = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('t3d.')) localNow[k] = localStorage.getItem(k); }
    if (!remote['t3d.driveUrl'] && localNow['t3d.driveUrl']) { remote['t3d.driveUrl'] = localNow['t3d.driveUrl']; remote['t3d.driveKey'] = localNow['t3d.driveKey']; }
    for (const k of Object.keys(localNow)) if (!SYNC_KEEP.test(k) && !(k in remote) && !(mine && mine.has(k))) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(remote)) { if (SYNC_KEEP.test(k)) continue; localStorage.setItem(k, mine && mine.has(k) && localNow[k] != null ? mergeVal(localNow[k], v) : v); }
    if (!(mine && mine.has('t3d.settings'))) { Object.assign(Settings, data.settings || {}); localStorage.setItem('t3d.settings', JSON.stringify(Settings)); }
    if (mine && mine.has('designs')) { const l = (await IDB.get('designs')) || [], ids = new Set(l.map(d => d.id)); await _idbSet.call(IDB, 'designs', [...l, ...(data.designs || []).filter(d => !ids.has(d.id))]); }
    else await _idbSet.call(IDB, 'designs', data.designs || []);
  } finally { applying = false; }
}
async function devPush() {
  if (!multi() || syncing) return; syncing = true; const code = sync().code;
  try {
    let pulled = false; const st = await syncRpc('almix_stamp', { p_code: code });
    if (st && (!sync().last || st > sync().last)) { const rows = await syncRpc('almix_get', { p_code: code }); if (rows?.length) { await devApply(rows[0].data, dirtyKeys); pulled = true; } }
    const sent = new Set(dirtyKeys), t = await syncRpc('almix_put', { p_code: code, p_data: await devSnap() });
    store.set('sync', { ...sync(), last: t, pushed: Date.now() }); sent.forEach(k => dirtyKeys.delete(k)); _lsSet.call(localStorage, 't3d.syncDirty', JSON.stringify([...dirtyKeys]));
    if (pulled) { toast('Se sumaron cambios de tu otro dispositivo ✔'); safeReload(1200); }
  } finally { syncing = false; }
}
async function devPull() {
  if (!multi() || syncing) return false;
  if (dirtyKeys.size) { await devPush(); return false; }
  syncing = true;
  try {
    const st = await syncRpc('almix_stamp', { p_code: sync().code }); if (!st || (sync().last && st <= sync().last)) return false;
    const rows = await syncRpc('almix_get', { p_code: sync().code }); if (!rows?.length) return false;
    await devApply(rows[0].data); store.set('sync', { ...sync(), last: rows[0].updated_at }); return true;
  } finally { syncing = false; }
}
/* Recarga para mostrar lo nuevo, pero nunca con una ventana abierta (esperaría a que la cierres) */
function safeReload(ms = 900) { setTimeout(function w() { if (document.querySelector('dialog[open]')) return setTimeout(w, 2000); location.reload(); }, ms); }
const devLink = code => `${location.origin}${location.pathname}#/vincular/${code}`;
const hasData = () => ['orders', 'catalog', 'almixIds', 'clients'].some(k => (store.get(k) || []).length);
/* Suma lo de este dispositivo a lo que ya hay en la nube, sin borrar nada de ninguno de los dos: las listas se unen por id y el resto queda
   como en la nube. Un producto cargado en los dos lados (mismo nombre y precio) queda una sola vez, con el id de la nube y los datos más nuevos. */
function sumarTaller(nube, aca) {
  const lista = v => { try { const l = JSON.parse(v); return Array.isArray(l) && l.every(x => x && typeof x === 'object' && (x.id != null || x.code != null)) ? l : null; } catch (e) { return null; } };
  const nombre = p => String(p.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const creado = p => parseInt(String(p.id).slice(0, 8), 36) || 0, lleno = p => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v != null));
  const local = { ...(nube.local || {}) }, ids = [], mias = { ...aca.local };
  const cn = lista(local['t3d.catalog']), ca = lista(mias['t3d.catalog']);
  if (cn && ca) {
    const usados = new Set(cn.map(p => p.id)), nuevos = [];
    for (const p of ca) {
      if (cn.some(x => x.id === p.id)) continue;
      const i = cn.findIndex(x => usados.has(x.id) && nombre(x) && nombre(x) === nombre(p) && (+x.precio || 0) === (+p.precio || 0));
      if (i < 0) { nuevos.push(p); continue; }
      const n = cn[i]; usados.delete(n.id); ids.push([p.id, n.id]);
      cn[i] = { ...(creado(p) >= creado(n) ? { ...n, ...lleno(p) } : { ...p, ...lleno(n) }), id: n.id }; if (n.origen) cn[i].origen = n.origen;
    }
    local['t3d.catalog'] = JSON.stringify([...cn, ...nuevos]); delete mias['t3d.catalog'];
  }
  for (let [k, v] of Object.entries(mias)) {
    for (const [a, b] of ids) v = v.split(JSON.stringify(a)).join(JSON.stringify(b)); // lo que apuntaba al producto repetido
    if (!(k in local)) local[k] = v; else if (!SYNC_QUIET.test(k) && lista(v) && lista(local[k])) local[k] = mergeVal(local[k], v);
  }
  const dn = nube.designs || [], hay = new Set(dn.map(d => d.id));
  return { ...nube, local, designs: [...dn, ...(aca.designs || []).filter(d => !hay.has(d.id))] };
}
/* Vincular este dispositivo a un taller existente */
async function devJoin(code) {
  code = String(code || '').trim().replace(/^.*#\/vincular\//, '');
  if (!/^[\w-]{24,64}$/.test(code)) return toast('Ese código o enlace no es válido', true);
  const mine = sync().code;
  if (mine === code) { if (!multi()) store.set('sync', { ...sync(), ...SYNC_DEFAULT, multi: true, auto: false }); return toast('Este dispositivo ya está vinculado ✔'); }
  if (mine && await syncRpc('almix_is_main', { p_secret: mine }).catch(() => false)) return toast('Este es tu dispositivo principal (el conectado a Almix ID): vincula los otros desde acá con el QR, no al revés.', true);
  const rows = await syncRpc('almix_get', { p_code: code }); if (!rows?.length) return toast('Ese taller todavía no subió datos. En el dispositivo principal abre 📱 Mis dispositivos y toca “Activar”.', true);
  // con el taller principal se suman los datos de los dos; con cualquier otro código se reemplazan, para no subir tus datos a un taller ajeno
  const sumar = hasData() && await syncRpc('almix_is_main', { p_secret: code }).catch(() => false) === true;
  if (hasData() && !confirm(sumar ? 'Este dispositivo tiene productos o pedidos que todavía no están en tu taller compartido. Se van a sumar, sin borrar nada. Antes se descarga una copia por las dudas. ¿Los sumamos?' : 'Este dispositivo ya tiene datos y se van a reemplazar por los de tu taller. Antes se descarga una copia por las dudas. ¿Continuar?')) return;
  if (hasData()) { $('#bkExport').click(); await new Promise(r => setTimeout(r, 800)); }
  store.set('sync', { ...SYNC_DEFAULT, code, multi: true, auto: false });
  const junto = sumar ? sumarTaller(rows[0].data, await devSnap()) : rows[0].data;
  dirtyKeys = new Set(); await devApply(junto); store.set('sync', { ...sync(), last: rows[0].updated_at }); _lsSet.call(localStorage, 't3d.syncDirty', '[]');
  // si la subida falla queda anotada en syncDirty y se reintenta sola al volver a abrir
  if (sumar) { dirtyKeys = new Set([...Object.keys(junto.local), 'designs']); _lsSet.call(localStorage, 't3d.syncDirty', JSON.stringify([...dirtyKeys])); await devPush().catch(e => console.warn('sumar', e)); }
  toast(sumar ? 'Listo: tus productos quedaron sumados a tu taller ✔' : 'Dispositivo vinculado: ya tienes tu taller acá ✔'); setTimeout(() => location.reload(), 1000);
}
/* Sube este taller a la nube y lo deja sincronizando */
async function devActivar() {
  const code = ensureSyncCode(), antes = sync(); store.set('sync', { ...antes, ...SYNC_DEFAULT, code, multi: true, auto: false });
  try { const snap = await devSnap(); dirtyKeys = new Set([...Object.keys(snap.local), 't3d.settings', 'designs']); await devPush(); if (!sync().pushed) throw new Error('No se pudo subir tu taller a la nube'); }
  catch (e) { store.set('sync', antes); throw e; }
}
async function openDevices() {
  const d = $('#formDlg'); $('#formTitle').textContent = '📱 Mis dispositivos'; const on = multi(), s = sync();
  const main = s.code ? await syncRpc('almix_is_main', { p_secret: s.code }).catch(() => false) : false;
  $('#formBody').innerHTML = on ? `<p><b style="color:#2a9d8f">✔ Este dispositivo está sincronizado.</b>${main ? ' ⭐ Es el principal (conectado a Almix ID).' : ''}<br><span class="note">Último envío: ${s.pushed ? agoText(s.pushed) : 'todavía ninguno'}${dirtyKeys.size ? ' · hay cambios por subir' : ''}</span></p>
      <p>Para usar el taller en <b>otro celular o computadora</b>, abre este enlace allí o escanea el QR con su cámara:</p>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><img src="${qrData(devLink(s.code), 4)}" style="width:150px;height:150px;image-rendering:pixelated;border-radius:8px;background:#fff;padding:4px"><div style="flex:1;min-width:200px"><input readonly value="${esc(devLink(s.code))}" style="width:100%;font-size:12px"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn ghost sm" id="dvCopy">📋 Copiar enlace</button><button type="button" class="btn acc sm" id="dvNow">↻ Sincronizar ahora</button></div></div></div>
      <p class="note">⚠ Ese enlace da acceso a todos los datos de tu taller: ábrelo solo en tus dispositivos y no lo compartas.</p>
      <div style="text-align:right"><button type="button" class="btn ghost sm" id="dvOff">Dejar de sincronizar este dispositivo</button></div>`
    : `<p>Usa el mismo taller (pedidos, clientes, catálogo, diseños, códigos Almix ID y ajustes) en tu celular y tu computadora. Los cambios pasan solos de uno a otro.</p>
      ${main || hasData() ? `<div class="box" style="padding:10px"><b>${main ? '⭐ Este es tu dispositivo principal (conectado a Almix ID).' : 'Este dispositivo tiene datos del taller.'}</b><p style="margin:6px 0">Actívalo acá primero: sube tus datos a la nube y te da el QR para los otros dispositivos.</p><button type="button" class="btn acc" id="dvOn">☁ Activar en este dispositivo</button></div>` : ''}
      <div class="box" style="padding:10px;margin-top:10px"><b>¿Tus datos están en otro dispositivo?</b><p style="margin:6px 0">En ese dispositivo abre Ajustes → 📱 Mis dispositivos y escanea el QR con la cámara de este. O pega acá el enlace. Si sos administrador, también podés <a href="tienda/admin.html"><b>entrar con tu correo</b></a> y tocar «Entrar a Mi taller».</p>
      <input id="dvCode" placeholder="https://…#/vincular/…" style="width:100%"><button type="button" class="btn ${main || hasData() ? 'ghost' : 'acc'}" id="dvJoin" style="margin-top:8px">🔗 Vincular este dispositivo</button></div>`;
  if ($('#dvCopy')) $('#dvCopy').onclick = () => navigator.clipboard.writeText(devLink(s.code)).then(() => toast('Enlace copiado ✔'), () => toast('Selecciona el enlace y cópialo', true));
  if ($('#dvNow')) $('#dvNow').onclick = async () => { $('#dvNow').disabled = true; try { dirtyKeys.add('t3d.settings'); await devPush(); toast('Sincronizado ✔'); openDevices(); } catch (e) { toast(e.message, true); $('#dvNow').disabled = false; } };
  if ($('#dvOff')) $('#dvOff').onclick = () => { if (!confirm('Este dispositivo deja de recibir y enviar cambios. Los datos que tiene quedan acá. ¿Continuar?')) return; store.set('sync', { ...sync(), multi: false }); toast('Sincronización desactivada en este dispositivo'); openDevices(); };
  if ($('#dvOn')) $('#dvOn').onclick = async () => {
    $('#dvOn').disabled = true;
    try { await devActivar(); toast('Listo: tu taller ya está en la nube ✔'); openDevices(); }
    catch (e) { toast(e.message, true); $('#dvOn').disabled = false; }
  };
  if ($('#dvJoin')) $('#dvJoin').onclick = () => devJoin($('#dvCode').value).catch(e => toast(e.message, true));
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
if (!CUSTOMER) {
  /* Reemplaza el viejo botón de Supabase por “Mis dispositivos” */
  const old = $('#bSync').closest('.fld'); old.insertAdjacentHTML('beforebegin', '<div class="fld"><label class="l">Usar en varios dispositivos <em>celular, computadora…</em></label><button type="button" class="btn acc sm" id="bDevices">📱 Mis dispositivos</button></div>'); old.style.display = 'none';
  $('#bDevices').addEventListener('click', openDevices);
  if (sync().multi) $('#bDevices').textContent = '📱 Mis dispositivos ✔';
  const pullReload = () => document.querySelector('dialog[open]') ? Promise.resolve() : devPull().then(ch => { if (ch) { toast('Se trajeron los cambios de tu otro dispositivo ✔'); safeReload(); } }).catch(() => { });
  if (location.hash.startsWith('#/vincular/')) {
    const code = location.hash.slice(11); history.replaceState(null, '', location.pathname + location.search + '#/');
    setTimeout(() => { if (hasData() || confirm('¿Vincular este dispositivo con tu taller? Vas a ver acá los mismos pedidos, catálogo y diseños que en tus otros dispositivos.')) devJoin(code).catch(e => toast(e.message, true)); }, 600);
  } else if (multi()) setTimeout(pullReload, 1200);
  /* El dispositivo principal sube solo el taller la primera vez, para que los otros administradores entren con su cuenta desde
     tienda/admin.html → «Entrar a Mi taller». Si después se desactiva a mano (multi: false) no se vuelve a activar. */
  else if (sync().code && sync().multi === undefined && hasData()) setTimeout(async () => {
    try { if (await syncRpc('almix_is_main', { p_secret: sync().code }) !== true || sync().multi !== undefined) return;
      if (await syncRpc('almix_stamp', { p_code: sync().code })) return; // ya hay datos en la nube: que se vincule a mano, sin mezclar
      await devActivar(); toast('Tu taller quedó guardado en la nube ✔'); } catch (e) { console.warn('activar', e); }
  }, 6000);
  document.addEventListener('visibilitychange', () => { if (!multi()) return; if (document.visibilityState === 'visible') pullReload(); else if (dirtyKeys.size) { clearTimeout(pushT); devPush().catch(() => { }); } });
  setInterval(() => { if (multi() && document.visibilityState === 'visible') pullReload(); }, 60e3);
}
