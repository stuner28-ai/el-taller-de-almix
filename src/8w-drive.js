
/* ============================== RESPALDO AUTOMÁTICO EN GOOGLE DRIVE ============================== */
/* Un Apps Script en la cuenta de Google del dueño guarda copias en una carpeta de su Drive.
   El taller sube una copia cuando hay cambios (como mucho cada 10 minutos) y una por día aunque no haya cambios.
   Guarda las últimas 60 copias. Desde el taller se puede ver la lista y restaurar cualquiera. */
const DRIVE_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
function driveKey() { let k = store.get('driveKey'); if (!k) { const a = new Uint8Array(18); crypto.getRandomValues(a); k = [...a].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 28); store.set('driveKey', k); } return k; }
const driveScript = () => `// El taller de Almix · respaldo automático en Google Drive
// Pega este código en script.google.com, guarda y publícalo como "Aplicación web"
// (Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario).
// La clave de abajo es solo de tu taller: no compartas este código.
const CLAVE = '${driveKey()}';
const CARPETA = 'Respaldos El taller de Almix';
const GUARDAR = 60; // cuántas copias conservar
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.clave !== CLAVE) return res({ ok: false, error: 'Clave incorrecta: vuelve a copiar el código desde el taller' });
    const c = carpeta();
    if (d.accion === 'guardar') {
      const f = c.createFile(Utilities.newBlob(String(d.datos || ''), 'application/json', String(d.nombre || 'copia.json').replace(/[^\\w.\\-]/g, '_')));
      const todas = lista(c); todas.slice(GUARDAR).forEach(function (x) { DriveApp.getFileById(x.id).setTrashed(true); });
      return res({ ok: true, id: f.getId(), carpeta: c.getUrl() });
    }
    if (d.accion === 'listar') return res({ ok: true, copias: lista(c).slice(0, GUARDAR), carpeta: c.getUrl() });
    if (d.accion === 'leer') { const f = DriveApp.getFileById(String(d.id)); if (!enCarpeta(f, c)) return res({ ok: false, error: 'No es una copia del taller' }); return res({ ok: true, datos: f.getBlob().getDataAsString() }); }
    if (d.accion === 'prueba') return res({ ok: true, carpeta: c.getUrl() });
    return res({ ok: false, error: 'Acción desconocida' });
  } catch (err) { return res({ ok: false, error: String(err) }); }
}
function carpeta() { const it = DriveApp.getFoldersByName(CARPETA); return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA); }
function lista(c) { const out = [], it = c.getFiles(); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) out.push({ id: f.getId(), nombre: f.getName(), fecha: f.getDateCreated().toISOString(), kb: Math.round(f.getSize() / 1024) }); } return out.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }); }
function enCarpeta(f, c) { const p = f.getParents(); while (p.hasNext()) if (p.next().getId() === c.getId()) return true; return false; }
function res(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }`;
async function backupData() {
  const data = { app: 'el-taller-de-almix', version: 1, fecha: new Date().toISOString(), settings: Settings, local: {}, designs: (await IDB.get('designs')) || [] };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('t3d.') && k !== 't3d.settings' && !/^t3d\.drive(St|Key)$/.test(k)) data.local[k] = localStorage.getItem(k); }
  return data;
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
async function driveCall(body, url = store.get('driveUrl')) {
  if (!url) throw new Error('Falta configurar el respaldo en Drive');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ clave: driveKey(), ...body }) });
  let j; try { j = await r.json(); } catch (e) { throw new Error('Google no respondió bien: revisa que la aplicación web tenga acceso “Cualquier usuario”'); }
  if (!j.ok) throw new Error(j.error || 'Error en Drive'); return j;
}
const driveSt = () => store.get('driveSt') || {};
let driveBusy = false;
async function driveBackup(force) {
  if (!store.get('driveUrl') || driveBusy || CUSTOMER) return false;
  const st = driveSt(), now = Date.now();
  if (!force && st.ok && now - st.ok < 10 * 60e3) return false;
  const data = await backupData(), json = JSON.stringify(data), h = hashStr(json.replace(/"fecha":"[^"]*"/, ''));
  if (!force && h === st.h && now - (st.ok || 0) < 24 * 3600e3) return false;
  driveBusy = true;
  try {
    const r = await driveCall({ accion: 'guardar', nombre: `copia_${slug(Settings.brand)}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, datos: json });
    store.set('driveSt', { ok: Date.now(), h, kb: Math.round(json.length / 1024), carpeta: r.carpeta || st.carpeta, err: '' }); driveBadge(); return true;
  } catch (e) { store.set('driveSt', { ...st, err: e.message, errAt: Date.now() }); driveBadge(); throw e; } finally { driveBusy = false; }
}
function agoText(t) { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; }
function driveBadge() {
  const b = $('#bDrive'); if (!b) return; const st = driveSt();
  b.textContent = !store.get('driveUrl') ? '📁 Respaldo automático en Drive' : st.err && (!st.ok || st.errAt > st.ok) ? '⚠ Drive: falló el último respaldo' : st.ok ? `✔ Drive: ${agoText(st.ok)}` : '📁 Drive: esperando el primer respaldo';
}
async function restoreData(data) {
  if (data.app !== 'el-taller-de-almix') throw new Error('Esa copia no es del taller');
  const keep = /^t3d\.(settings|drive(Url|Key|St|Nag))$/;
  Object.keys(localStorage).filter(k => k.startsWith('t3d.') && !keep.test(k) && !(k in (data.local || {}))).forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(data.local || {})) if (!keep.test(k)) localStorage.setItem(k, v);
  Object.assign(Settings, data.settings || {}); saveSettings(); await IDB.set('designs', data.designs || []);
}
function openDrive() {
  const d = $('#formDlg'); $('#formTitle').textContent = '📁 Respaldo automático en Google Drive'; const st = driveSt(), on = !!store.get('driveUrl');
  $('#formBody').innerHTML = `<p>Guarda una copia de <b>todo el taller</b> (pedidos, clientes, catálogo, filamentos, diseños, ajustes y los códigos y PIN de Almix ID) en una carpeta de <b>tu Google Drive</b>. Se hace solo: cuando hay cambios (como mucho cada 10 minutos) y una vez por día. Se conservan las últimas 60 copias.</p>
    ${on ? `<div class="box" style="padding:10px"><b>${st.ok ? '✔ Último respaldo ' + agoText(st.ok) + (st.kb ? ` (${st.kb} KB)` : '') : 'Todavía no se hizo ningún respaldo'}</b>${st.err && (!st.ok || st.errAt > st.ok) ? `<br><span style="color:#e63946">Último error: ${esc(st.err)}</span>` : ''}${st.carpeta ? `<br><a href="${esc(st.carpeta)}" target="_blank" rel="noopener">Abrir la carpeta en Drive</a>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn acc sm" id="drNow">☁ Respaldar ahora</button><button type="button" class="btn ghost sm" id="drList">↺ Ver copias y restaurar</button></div><div id="drCopias"></div></div>` : ''}
    <details ${on ? '' : 'open'} style="margin-top:10px"><summary><b>${on ? 'Cambiar la configuración' : 'Configurar (una sola vez, 3 minutos)'}</b></summary>
    <ol style="padding-left:18px;line-height:1.7;margin:6px 0 0"><li>Entra a <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> con la cuenta de Google donde quieres las copias (se abre un proyecto nuevo).</li>
    <li>Borra lo que haya y pega este código: <button type="button" class="btn ghost sm" id="drCopy">📋 Copiar código</button></li>
    <li>Toca <b>Implementar → Nueva implementación</b>, elige <b>Aplicación web</b>, en “Ejecutar como” deja <b>Yo</b> y en “Quién tiene acceso” elige <b>Cualquier usuario</b>.</li>
    <li>Toca <b>Implementar</b> y dale permiso a tu cuenta. Si aparece “Google no verificó esta app”, toca <b>Configuración avanzada → Ir a … (no seguro)</b>: es tu propio script.</li>
    <li>Copia la <b>URL de la aplicación web</b> (termina en <code>/exec</code>), pégala acá y toca <b>Conectar</b>.</li></ol>
    <textarea readonly rows="4" style="width:100%;font-size:11px;margin-top:6px">${esc(driveScript())}</textarea>
    <div class="fld"><label class="l">Clave de tu respaldo <em>anótala: en otra computadora la pegas acá antes de conectar</em></label><input id="drKey" style="font-family:monospace" value="${esc(driveKey())}"></div>
    <div class="fld"><label class="l">URL de la aplicación web</label><input id="drUrl" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(store.get('driveUrl') || '')}"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">${on ? '<button type="button" class="btn ghost sm" id="drOff">Desactivar</button>' : '<span></span>'}<button type="button" class="btn acc" id="drSave">🔗 Conectar y hacer el primer respaldo</button></div></details>
    <p class="note">La copia queda en tu Drive, no en servidores del taller. Usa el mismo navegador para trabajar: si cambias de computadora, abre el taller, configura Drive con la misma URL y restaura la última copia.</p>`;
  $('#drKey').onchange = () => { const k = $('#drKey').value.trim(); if (/^[a-z0-9]{16,40}$/i.test(k)) { store.set('driveKey', k); $('#formBody textarea').value = driveScript(); } };
  $('#drCopy').onclick = () => navigator.clipboard.writeText(driveScript()).then(() => toast('Código copiado ✔'), () => toast('Selecciona el código del cuadro y cópialo', true));
  $('#drSave').onclick = async () => {
    const u = $('#drUrl').value.trim(); if (!DRIVE_RE.test(u)) return toast('La URL tiene que ser la de la aplicación web y terminar en /exec', true);
    const k = $('#drKey').value.trim(); if (!/^[a-z0-9]{16,40}$/i.test(k)) return toast('La clave no es válida', true); store.set('driveKey', k);
    const b = $('#drSave'); b.disabled = true; b.textContent = 'Conectando…';
    try { const r = await driveCall({ accion: 'prueba' }, u); store.set('driveUrl', u); store.set('driveSt', { ...driveSt(), carpeta: r.carpeta, err: '' });
      let hay = 0; try { hay = (await driveCall({ accion: 'listar' })).copias.length; } catch (e) { }
      if (hay && !aidCodes().length && !(store.get('orders') || []).length && confirm(`Encontré ${hay} copia${hay > 1 ? 's' : ''} en tu Drive y este taller está vacío. ¿Quieres ver las copias para restaurar una?`)) { openDrive(); $('#drList').click(); return; }
      await driveBackup(true); toast('Drive conectado y primer respaldo hecho ✔'); openDrive();
    } catch (e) { toast(e.message, true); b.disabled = false; b.textContent = '🔗 Conectar y hacer el primer respaldo'; }
  };
  if ($('#drOff')) $('#drOff').onclick = () => { if (!confirm('¿Dejar de respaldar en Drive? Las copias que ya están en tu Drive no se borran.')) return; store.set('driveUrl', ''); driveBadge(); openDrive(); };
  if ($('#drNow')) $('#drNow').onclick = async () => { $('#drNow').disabled = true; try { await driveBackup(true); toast('Respaldo guardado en Drive ✔'); openDrive(); } catch (e) { toast(e.message, true); $('#drNow').disabled = false; } };
  if ($('#drList')) $('#drList').onclick = async () => {
    const box = $('#drCopias'); box.innerHTML = '<p class="note">Buscando copias…</p>';
    try { const { copias } = await driveCall({ accion: 'listar' });
      box.innerHTML = copias.length ? `<div style="max-height:220px;overflow:auto;margin-top:8px">${copias.map(c => `<div class="agrow" style="cursor:default"><span>${new Date(c.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · ${c.kb} KB</span><button type="button" class="btn ghost sm" data-drr="${esc(c.id)}">Restaurar</button></div>`).join('')}</div>` : '<p class="note">Todavía no hay copias.</p>';
      box.querySelectorAll('[data-drr]').forEach(b => b.onclick = async () => {
        const c = copias.find(x => x.id === b.dataset.drr);
        if (!confirm(`Esto reemplaza todo lo de este navegador (pedidos, catálogo, diseños, ajustes y códigos Almix ID) por la copia del ${new Date(c.fecha).toLocaleString('es-AR')}. ¿Continuar?`)) return;
        b.disabled = true; b.textContent = 'Restaurando…';
        try { const url = store.get('driveUrl'), key = driveKey(), { datos } = await driveCall({ accion: 'leer', id: c.id }); await restoreData(JSON.parse(datos)); store.set('driveUrl', url); store.set('driveKey', key); store.set('driveSt', { ...driveSt(), h: '' }); toast('Copia restaurada ✔'); setTimeout(() => location.reload(), 900); }
        catch (e) { toast('No se pudo restaurar: ' + e.message, true); b.disabled = false; b.textContent = 'Restaurar'; }
      });
    } catch (e) { box.innerHTML = `<p class="note" style="color:#e63946">${esc(e.message)}</p>`; }
  };
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); if (!d.open) d.showModal();
}
if (!CUSTOMER) {
  $('#bkExport').parentElement.insertAdjacentHTML('afterend', '<div style="margin-top:8px"><button type="button" class="btn acc sm" id="bDrive"></button></div>');
  $('#bDrive').addEventListener('click', openDrive); driveBadge();
  const tick = () => driveBackup(false).catch(() => { });
  setTimeout(tick, 20e3); setInterval(() => { tick(); driveBadge(); }, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') tick(); });
  /* Aviso si nunca se configuró o si hace días que no se respalda */
  setTimeout(() => {
    const st = driveSt(), hay = aidCodes().length || (store.get('orders') || []).length;
    if (!hay) return;
    if (!store.get('driveUrl')) { if (!store.get('driveNag') || Date.now() - store.get('driveNag') > 3 * 86400e3) { store.set('driveNag', Date.now()); toast('💾 Tus datos viven solo en este navegador. Activa el respaldo automático en Drive: Ajustes → 📁 Respaldo automático en Drive', true); } }
    else if (st.ok && Date.now() - st.ok > 3 * 86400e3) toast('⚠ Hace más de 3 días que no se respalda en Drive. Revisa Ajustes → Drive', true);
  }, 8e3);
}
