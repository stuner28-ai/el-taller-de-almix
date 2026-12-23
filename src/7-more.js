
/* ============================== COMPARTIR DISEÑOS POR ENLACE ============================== */
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const packJSON = o => b64u(deflateSync(strToU8(JSON.stringify(o)), { level: 9 }));
const unpackJSON = s => JSON.parse(strFromU8(inflateSync(unb64u(s))));
function designState() { const o = {}; for (const f of S.tool.params) if (f.k && f.t !== 'img' && f.t !== 'file') o[f.k] = S.state[f.k]; return o; }
function shareLink() { return location.origin + location.pathname + location.search + '#/d/' + S.tool.id + '/' + packJSON(designState()); }
$('#bShare').addEventListener('click', async () => {
  const url = shareLink(), hasImg = S.tool.params.some(f => (f.t === 'img' || f.t === 'file') && S.images[S.tool.id + '.' + f.k]);
  try { await navigator.clipboard.writeText(url); toast('Enlace copiado ✔' + (hasImg ? ' (la imagen no viaja en el enlace: envíala aparte)' : '')); } catch (e) { prompt('Copia este enlace:', url); }
});
function openSharedDesign(h) {
  const [, id, data] = h.split('/'); const t = TOOLS.find(x => x.id === id); if (!t) return false;
  try { store.set('tool.' + id, Object.assign(store.get('tool.' + id) || {}, unpackJSON(data))); } catch (e) { toast('El enlace del diseño está incompleto', true); }
  history.replaceState(null, '', location.pathname + location.search + '#/tool/' + id); openTool(t); return true;
}

/* ============================== MODO CLIENTE (PERSONALIZADOR) ============================== */
let CUSTOMER = null;
(function initCustomer() {
  const c = new URLSearchParams(location.search).get('c'); if (!c) return;
  try { CUSTOMER = unpackJSON(c); if (!CUSTOMER || typeof CUSTOMER !== 'object') throw 0; } catch (e) { CUSTOMER = null; window.almixEnlaceMalo = true; window.almixEntrada(); return; }
  Object.assign(Settings, { brand: CUSTOMER.b || Settings.brand, wa: CUSTOMER.wa || '', ig: CUSTOMER.ig || '', printer: CUSTOMER.pr || Settings.printer, density: CUSTOMER.d || Settings.density, currency: CUSTOMER.cur || Settings.currency });
  /* En modo cliente los costos y el perfil de impresora se leen del enlace, sin pisar los datos guardados del dueño en este navegador */
  const _sget = store.get; store.get = k => k === 'quote' && CUSTOMER.q ? CUSTOMER.q : k === 'printProf' && CUSTOMER.pp ? { [Settings.printer]: CUSTOMER.pp } : _sget(k);
  document.body.classList.add('cliente');
  $('.hero h1').textContent = 'Diseña tu producto personalizado'; $('.hero p').textContent = `Elige un producto, personalízalo y mira el precio al instante. Cuando te guste, súmalo al carrito.`;
})();
const customerTools = () => TOOLS.filter(t => !t.link && (!CUSTOMER.t || CUSTOMER.t.includes(t.id)));
function clientPrice(e) { const fp = CUSTOMER && CUSTOMER.fp && S.tool ? CUSTOMER.fp[S.tool.id] : 0; if (fp) return fp; if (!e) return 0; const r = CUSTOMER.r || 1; return Math.max(CUSTOMER.min || 0, Math.ceil(e.price / r) * r); }
$('#btnOrder').addEventListener('click', async () => {
  if (!S.parts.length) return toast('Tu diseño todavía no está listo', true);
  const info = await clientInfo(); if (!info) return; let sent = false;
  try { sent = await sendToInbox(info); } catch (er) { console.warn(er); }
  const sz = new THREE.Box3().setFromObject(Viewer.group).getSize(new THREE.Vector3()), e = estimate();
  const det = S.tool.params.filter(f => (f.t === 'text' || f.t === 'area') && (!f.if || f.if(S.state)) && String(S.state[f.k]).trim()).map(f => `• ${f.label}: ${String(S.state[f.k]).replace(/\n/g, ' / ')}`);
  const font = S.tool.params.find(f => f.t === 'font' && (!f.if || f.if(S.state))); if (font) det.push(`• Tipografía: ${S.state[font.k]}`);
  const img = S.tool.params.some(f => f.t === 'img' && (!f.if || f.if(S.state)) && S.images[S.tool.id + '.' + f.k]);
  const msg = `¡Hola ${Settings.brand}! Soy ${info.nombre}. Quiero pedir:\n*${S.tool.name}*\n${det.join('\n')}${info.notas ? '\n• Comentarios: ' + info.notas : ''}\n• Medidas: ${sz.x.toFixed(0)} × ${sz.y.toFixed(0)} × ${sz.z.toFixed(0)} mm\n• Precio estimado: ${money(clientPrice(e))}\n\nMi diseño: ${location.origin + location.pathname + '#/d/' + S.tool.id + '/' + packJSON(designState())}${sent ? '\n\n(Ya te llegó el pedido completo, con la imagen, a tu sección Pedidos online)' : img ? '\n\n(Te envío la imagen que usé por acá)' : ''}`;
  if (!Settings.wa) return toast('Este enlace no tiene WhatsApp configurado', true);
  window.open(`https://wa.me/${Settings.wa}?text=${encodeURIComponent(msg)}`, '_blank');
});
const CLIENT_DEFAULT = ['letrero', 'llavero', 'sello', 'cortador', 'qr', 'bebe', 'topper', 'mascota', 'mascotaqr', 'nfc', 'iman', 'medalla', 'camiseta', 'cancion', 'estrellas', 'senal', 'marco', 'caja', 'litofania', 'lampara', 'letras', 'dados'];
$('#bClientLink').addEventListener('click', async () => {
  if (!Settings.wa) toast('Primero carga tu WhatsApp en Ajustes para recibir los pedidos', true);
  const sel = store.get('clientTools') || CLIENT_DEFAULT, d = $('#formDlg');
  $('#formTitle').textContent = 'Enlace para clientes';
  $('#formBody').innerHTML = `<p class="note">Tus clientes eligen y personalizan estos productos, ven el precio y te lo piden por WhatsApp. No ven tus costos ni las funciones del taller.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;max-height:38vh;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px">${TOOLS.filter(t => !t.link).map(t => `<label class="chk" style="font-weight:600"><input type="checkbox" value="${t.id}"${sel.includes(t.id) ? ' checked' : ''}> ${t.emo} ${t.name}</label>`).join('')}</div>
    <div class="two" style="margin-top:8px"><div class="fld"><label class="l">Redondear precios a</label><select name="r">${[1, 10, 50, 100, 500, 1000].map(v => `<option${(store.get('clientRound') || 10) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div><div class="fld"><label class="l">Precio mínimo</label><input type="number" name="min" value="${store.get('clientMin') || 0}"></div></div>
    <div class="two"><div class="fld"><label class="l">Descuento por cantidad <em>unidades:% · ej. 10:5, 20:10</em></label><input name="dq" value="${esc(store.get('clientDq') ?? '10:5, 20:10')}"></div><div class="fld"><label class="l">Descuento por monto <em>monto:% · ej. 30000:10</em></label><input name="dm" value="${esc(store.get('clientDm') ?? '')}"></div></div>
    <div class="two"><div class="fld"><label class="l">Tiempo del carrito <em>minutos · 0 = sin límite</em></label><input type="number" name="ct" min="0" value="${store.get('clientCt') ?? 60}"></div><div class="fld"><label class="l">Kit escolar</label><label class="chk"><input type="checkbox" name="kit"${store.get('clientKit') !== false ? ' checked' : ''}> Ofrecer los kits (escolar, identificación y NFC)</label></div></div>
    <p class="note">Tus clientes ven solo el precio final: el enlace no lleva tus costos ni tu ganancia. ${store.get('gmailUrl') ? '📧 Los pedidos te llegan por mail.' : 'Para recibir los pedidos por mail, configura “📧 Mails por Gmail” en Ajustes.'}</p>
    <div id="clOut"></div>`;
  d.returnValue = ''; d.showModal();
  d.onclose = async () => {
    if (d.returnValue !== 'ok') return;
    const ib = await sha32(ensureSyncCode()), sv = sync();
    const t = [...$('#formBody').querySelectorAll('input[type=checkbox]:checked')].map(i => i.value), r = +$('#formBody [name=r]').value, min = +$('#formBody [name=min]').value || 0;
    store.set('clientTools', t); store.set('clientRound', r); store.set('clientMin', min);
    const dq = $('#formBody [name=dq]').value.trim(), dm = $('#formBody [name=dm]').value.trim(), ct = Math.max(0, +$('#formBody [name=ct]').value || 0), kit = $('#formBody [name=kit]').checked;
    store.set('clientDq', dq); store.set('clientDm', dm); store.set('clientCt', ct); store.set('clientKit', kit); const cbx = store.get('contactBtn');
    const cfg = { b: Settings.brand, wa: Settings.wa, ig: Settings.ig, pr: Settings.printer, d: Settings.density, cur: Settings.currency, q: { fill: Object.assign(quoteDefaults(), store.get('quote') || {}).fill }, k: priceCoef(), dq, dm, ct, kit, gm: store.get('gmailUrl') || '', em: store.get('ownerMail') || '', cb: cbx && cbx.on ? cbx : null, sh: shopForLink(), nc: +store.get('nfcChip') || 0, aid: aidOk(), rv: resenasForLink(), pp: printProfile(), t, r, min, fp: store.get('fixedPrices') || {}, ib, ...(sv.url && sv.url !== SYNC_DEFAULT.url ? { su: sv.url, sk: sv.key } : {}) };
    delete cfg.q.name; const url = location.origin + location.pathname + '?c=' + packJSON(cfg);
    navigator.clipboard.writeText(url).catch(() => { }); store.set('clientUrl', url);
    const d2 = $('#formDlg'); $('#formTitle').textContent = 'Tu enlace para clientes';
    $('#formBody').innerHTML = `<p class="note">Copiado al portapapeles. Pégalo en tu biografía de Instagram, estados de WhatsApp o mándalo a cada cliente.</p><textarea rows="4" style="width:100%;font-size:11px" readonly>${esc(url)}</textarea><div style="text-align:center;margin-top:8px"><img src="${qrData(url, 4)}" style="width:180px;image-rendering:pixelated"><p class="note">QR para imprimir en tu local o tarjetas</p></div><p class="note">Si cambias tus costos, genera el enlace de nuevo: el precio viaja dentro del enlace.</p>`;
    d2.returnValue = ''; d2.onclose = null; d2.showModal();
  };
});

/* ============================== ESTADÍSTICAS ============================== */
tool({ id: 'estadisticas', name: 'Estadísticas de ventas', cat: 'negocio', emo: '📊', grad: ['#a8c0ff', '#3f2b96'], tags: ['Nuevo'], desc: 'Ventas y ganancia por mes, productos más vendidos y mejores clientes.', link: 'stats' });
tool({ id: 'planificador', name: 'Planificador de impresiones', cat: 'negocio', emo: '🗓️', grad: ['#ffecd2', '#e07a5f'], tags: ['Nuevo'], desc: 'Cola de trabajos por impresora con tiempo estimado y aviso de entregas en riesgo.', link: 'plan' });
function barChart(data, { h = 180, color = '#ff6a3d', fmt = v => v } = {}) {
  const max = Math.max(1, ...data.map(d => d.v)), bw = 100 / data.length;
  return `<svg viewBox="0 0 100 ${h / 3}" preserveAspectRatio="none" style="width:100%;height:${h}px;overflow:visible">${data.map((d, i) => { const bh = d.v / max * (h / 3 - 8); return `<rect x="${i * bw + bw * 0.18}" y="${h / 3 - bh - 6}" width="${bw * 0.64}" height="${Math.max(0.3, bh)}" rx="0.8" fill="${color}"><title>${d.l}: ${fmt(d.v)}</title></rect>`; }).join('')}</svg>
  <div style="display:flex">${data.map(d => `<div style="flex:1;text-align:center;font-size:10px;color:var(--muted)">${d.l}</div>`).join('')}</div>`;
}
function renderStats() {
  const list = (store.get('orders') || []).filter(o => o.estado !== 'cancelado'), now = new Date(), months = [];
  for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: ymdLocal(d).slice(0, 7), l: d.toLocaleDateString('es', { month: 'short' }).replace('.', ''), v: 0, g: 0, n: 0 }); }
  const dateOf = o => o.entregado || o.entrega || o.creado || '';
  for (const o of list) { const m = months.find(x => dateOf(o).startsWith(x.key)); if (m) { m.v += +o.precio || 0; m.g += (+o.precio || 0) - (+o.costo || 0); m.n++; } }
  const total = list.reduce((a, o) => a + (+o.precio || 0), 0), withCost = list.filter(o => +o.costo > 0), gan = withCost.reduce((a, o) => a + o.precio - o.costo, 0);
  const by = (f) => { const m = {}; for (const o of list) { const k = f(o) || '—'; m[k] = m[k] || { n: 0, v: 0 }; m[k].n += +o.cant || 1; m[k].v += +o.precio || 0; } return Object.entries(m).sort((a, b) => b[1].v - a[1].v).slice(0, 6); };
  const top = by(o => o.producto), cli = by(o => o.cliente), mes = months[11];
  const spools = store.get('spools') || [], stock = spools.reduce((a, s) => a + (s.precio || 0) * (s.resto / (s.total || 1)), 0);
  $('#stats').innerHTML = `<div class="hero"><div><h1>Estadísticas</h1><p>Calculadas con tus pedidos (sin contar los cancelados). La ganancia usa el costo guardado desde el Cotizador.</p></div></div>
  <div class="cards4"><div class="stat"><small>Ventas este mes</small><b>${money(mes.v)}</b></div><div class="stat"><small>Pedidos este mes</small><b>${mes.n}</b></div><div class="stat"><small>Ticket promedio</small><b>${money(list.length ? total / list.length : 0)}</b></div><div class="stat"><small>Ganancia registrada</small><b>${withCost.length ? money(gan) : '—'}</b></div></div>
  <div class="qgrid" style="grid-template-columns:1.4fr 1fr">
    <div class="box"><h3>Ventas por mes</h3><p class="sub">Últimos 12 meses</p>${barChart(months, { fmt: money })}${withCost.length ? `<h3 style="margin-top:18px">Ganancia por mes</h3>${barChart(months.map(m => ({ ...m, v: Math.max(0, m.g) })), { color: '#2a9d8f', fmt: money })}` : ''}</div>
    <div><div class="box"><h3>Productos más vendidos</h3>${top.length ? `<table class="tbl" style="box-shadow:none">${top.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.n} u.</td><td style="text-align:right">${money(v.v)}</td></tr>`).join('')}</table>` : '<p class="note">Sin datos todavía.</p>'}</div>
    <div class="box" style="margin-top:18px"><h3>Mejores clientes</h3>${cli.length ? `<table class="tbl" style="box-shadow:none">${cli.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.n} u.</td><td style="text-align:right">${money(v.v)}</td></tr>`).join('')}</table>` : '<p class="note">Sin datos todavía.</p>'}</div>
    <div class="box" style="margin-top:18px"><h3>Filamento en stock</h3><p class="price-big" style="font-size:24px">${money(stock)}</p><p class="note">${spools.length} carretes en tu inventario.</p></div></div>
  </div>`;
}

/* ============================== PLANIFICADOR + CALENDARIO ============================== */
const gcalLink = o => { const d = (o.entrega || today()).replace(/-/g, ''), d2 = new Date(new Date(o.entrega || today()).getTime() + 864e5 * 1.5).toISOString().slice(0, 10).replace(/-/g, ''); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Entregar: ' + o.producto + ' — ' + o.cliente)}&dates=${d}/${d2}&details=${encodeURIComponent(`${Settings.brand}\nCliente: ${o.cliente} ${o.contacto || ''}\nCantidad: ${o.cant || 1}\nSaldo: ${money(o.precio - (o.sena || 0))}\n${o.notas || ''}`)}`; };
function icsFor(list) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//El taller de Almix//ES'];
  for (const o of list) if (o.entrega) { const d = o.entrega.replace(/-/g, ''); lines.push('BEGIN:VEVENT', `UID:${o.id}@almix`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:Entregar: ${(o.producto + ' — ' + o.cliente).replace(/[,;]/g, ' ')}`, `DESCRIPTION:Cantidad ${o.cant || 1}. Saldo ${money(o.precio - (o.sena || 0))}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Entrega mañana', 'END:VALARM', 'END:VEVENT'); }
  lines.push('END:VCALENDAR'); return lines.join('\r\n');
}
function renderPlan() {
  const all = store.get('orders') || [], act = all.filter(o => ['pendiente', 'imprimiendo'].includes(o.estado)).sort((a, b) => (a.entrega || '9999').localeCompare(b.entrega || '9999'));
  const fleet = store.get('fleet') || [printer().name], hpd = store.get('planHours') || 10;
  const q = {}; fleet.forEach(f => q[f] = []); for (const o of act) { const f = fleet.includes(o.impresora) ? o.impresora : fleet[0]; q[f].push(o); }
  const day = 864e5, start = Date.now();
  const cols = fleet.map(f => { let acc = 0; return `<div class="box" style="min-width:260px;flex:1"><h3>🖨 ${esc(f)}</h3><p class="sub">${q[f].reduce((a, o) => a + (+o.horas || 0), 0).toFixed(1)} h en cola</p>${q[f].map(o => { acc += +o.horas || 0; const fin = new Date(start + Math.ceil(acc / hpd) * day), late = o.entrega && ymdLocal(fin) > o.entrega; return `<div style="border:1px solid ${late ? '#e63946' : 'var(--line)'};border-radius:10px;padding:8px 10px;margin:8px 0">
      <b>${esc(o.producto)}</b> <small style="color:var(--muted)">× ${o.cant || 1}</small><br><small>${esc(o.cliente)} · entrega ${o.entrega ? o.entrega.split('-').reverse().join('/') : '—'}</small>
      <div style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="number" step="0.5" data-ph="${o.id}" value="${o.horas || ''}" placeholder="horas" style="width:70px;border:1px solid var(--line);border-radius:8px;padding:4px"><select data-pf="${o.id}" style="flex:1;border:1px solid var(--line);border-radius:8px;padding:4px">${fleet.map(x => `<option${x === f ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <small style="color:${late ? '#e63946' : 'var(--muted)'};font-weight:700">${o.horas ? (late ? '⚠ No llega: termina ' : 'Listo aprox. ') + fin.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Carga las horas de impresión'}</small></div>`; }).join('') || '<p class="note">Sin trabajos.</p>'}</div>`; }).join('');
  $('#plan').innerHTML = `<div class="hero"><div><h1>Planificador</h1><p>Pedidos pendientes y en impresión, ordenados por fecha de entrega. Las horas vienen del Cotizador o las cargas acá.</p></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="note">Horas de impresión por día <input type="number" id="plH" value="${hpd}" style="width:60px;border:1px solid var(--line);border-radius:8px;padding:5px"></label><button class="btn ghost" id="plFleet">🖨 Mis impresoras</button><button class="btn ghost" id="plIcs">📅 Exportar calendario</button></div></div>
  <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start">${cols}</div>`;
  const save = () => { saveList('orders', all); renderPlan(); };
  $('#plH').onchange = e => { store.set('planHours', +e.target.value || 10); renderPlan(); };
  $('#plan').querySelectorAll('[data-ph]').forEach(i => i.onchange = () => { all.find(o => o.id === i.dataset.ph).horas = +i.value || 0; save(); });
  $('#plan').querySelectorAll('[data-pf]').forEach(s => s.onchange = () => { all.find(o => o.id === s.dataset.pf).impresora = s.value; save(); });
  $('#plFleet').onclick = async () => { const r = await formDialog('Mis impresoras', [{ k: 'f', label: 'Una por línea (ej: U1, K1 con CFS, K1 Max)', t: 'area', v: fleet.join('\n') }]); if (r) { store.set('fleet', r.f.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 8)); renderPlan(); } };
  $('#plIcs').onclick = () => download(new Blob([icsFor(all.filter(o => !['entregado', 'cancelado'].includes(o.estado)))], { type: 'text/calendar' }), `entregas_${slug(Settings.brand)}.ics`);
}

/* ============================== SINCRONIZACIÓN EN LA NUBE (Supabase) ============================== */
const SYNC_SQL = `create table if not exists almix_sync (code text primary key, data jsonb not null, updated_at timestamptz not null default now());
alter table almix_sync enable row level security;
create or replace function almix_get(p_code text) returns table(data jsonb, updated_at timestamptz) language sql security definer set search_path = public as $$ select data, updated_at from almix_sync where code = p_code and length(p_code) >= 24 $$;
create or replace function almix_put(p_code text, p_data jsonb) returns timestamptz language plpgsql security definer set search_path = public as $$ declare t timestamptz := now(); begin if length(p_code) < 24 then raise exception 'codigo corto'; end if; insert into almix_sync(code, data, updated_at) values (p_code, p_data, t) on conflict (code) do update set data = excluded.data, updated_at = t; return t; end $$;
revoke all on function almix_get(text), almix_put(text, jsonb) from public;
grant execute on function almix_get(text), almix_put(text, jsonb) to anon;`;
/* Proyecto de Supabase del taller (clave pública: solo permite llamar a almix_get/almix_put con el código secreto) */
const SYNC_DEFAULT = { url: 'https://rzdqytiepiaekhidtocq.supabase.co', key: 'sb_publishable_zoQRM3614BfHSau7S8aWjw_7X1Z5apf' };
const sync = () => store.get('sync') || {};
async function syncCall(fn, body) {
  const s = sync(); if (!s.url || !s.key || !s.code) throw new Error('Configura la sincronización en Ajustes');
  const r = await fetch(s.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: s.key, Authorization: 'Bearer ' + s.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('La nube respondió ' + r.status); return r.json();
}
async function snapshot() { const local = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('t3d.') && !['t3d.settings', 't3d.sync', 't3d.localStamp'].includes(k)) local[k] = localStorage.getItem(k); } return { settings: { ...Settings }, local, designs: (await IDB.get('designs')) || [] }; }
async function syncUp(quiet) { try { const t = await syncCall('almix_put', { p_code: sync().code, p_data: await snapshot() }); store.set('sync', { ...sync(), last: t }); if (!quiet) toast('Datos subidos a la nube ✔'); } catch (e) { if (!quiet) toast(e.message, true); } }
async function syncDown(quiet) {
  try { const rows = await syncCall('almix_get', { p_code: sync().code }); if (!rows.length) { if (!quiet) toast('Todavía no hay datos en la nube con ese código'); return false; }
    const { data, updated_at } = rows[0]; if (quiet && sync().last && updated_at <= sync().last) return false;
    for (const [k, v] of Object.entries(data.local || {})) localStorage.setItem(k, v); Object.assign(Settings, data.settings || {}); saveSettings(); await IDB.set('designs', data.designs || []);
    store.set('sync', { ...sync(), last: updated_at }); toast('Datos bajados de la nube ✔'); return true;
  } catch (e) { if (!quiet) toast(e.message, true); return false; }
}
let syncT = 0; const _saveList = saveList; saveList = function (k, v) { const ok = _saveList(k, v); if (ok && sync().auto && !CUSTOMER) { clearTimeout(syncT); syncT = setTimeout(() => syncUp(true), 4000); } return ok; };
$('#bSync').addEventListener('click', async () => {
  const s = sync(); const r = await formDialog('Sincronización en la nube', [
    { k: 'url', label: 'URL del proyecto Supabase (ya configurado)', v: s.url || SYNC_DEFAULT.url, t: 'text' }, { k: 'key', label: 'Clave pública (ya configurada)', v: s.key || SYNC_DEFAULT.key },
    { k: 'code', label: 'Código secreto del taller: guárdalo y pégalo igual en tus otros dispositivos', v: s.code || (uid() + uid() + uid()).slice(0, 30) },
    { k: 'auto', label: 'Subir automáticamente al guardar y bajar al abrir', t: 'sel', opts: [['si', 'Sí'], ['no', 'No']], v: s.auto === false ? 'no' : 'si' },
  ]); if (!r) return;
  if (r.code.length < 24) return toast('El código debe tener al menos 24 caracteres', true);
  store.set('sync', { ...s, url: r.url.trim(), key: r.key.trim(), code: r.code.trim(), auto: r.auto === 'si' });
  const ask = await formDialog('¿Qué hacemos ahora?', [{ k: 'a', label: 'Acción', t: 'sel', opts: [['up', 'Subir los datos de este dispositivo'], ['down', 'Bajar los datos de la nube a este dispositivo'], ['nada', 'Nada por ahora']], v: 'up' }]);
  if (ask?.a === 'up') syncUp(); else if (ask?.a === 'down' && await syncDown()) setTimeout(() => location.reload(), 800);
});
$('#bSyncSql').addEventListener('click', () => { navigator.clipboard.writeText(SYNC_SQL).then(() => toast('SQL copiado: pégalo en Supabase → SQL Editor → Run')); });
if (sync().auto && !CUSTOMER) syncDown(true).then(ch => { if (ch) setTimeout(() => location.reload(), 600); });

/* ============================== REVISIÓN DE IMPRIMIBILIDAD ============================== */
R.thin = (f, w, h, pxmm) => {
  if (w * h > 4e6) return null; const o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = f[k] > 0.5 ? 0 : 1;
  const d = R.edt(o, w, h); let tot = 0, thin = 0; const lim = 0.8 * pxmm / 2;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, v = d[k]; if (v <= 0) continue; if (v >= d[k - 1] && v >= d[k + 1] && v >= d[k - w] && v >= d[k + w] && v >= d[k - w - 1] && v >= d[k - w + 1] && v >= d[k + w - 1] && v >= d[k + w + 1]) { tot++; if (v < lim) thin++; } }
  return { tot, thin };
};
const _rgeo = R.geo; R.geo = function (f, w, h, pxmm, z0, depth, opt) { if (R._chk && !R._inner) { const t = R.thin(f, w, h, pxmm); if (t) R._chk.push(t); } return _rgeo.call(R, f, w, h, pxmm, z0, depth, opt); };
function printChecks(sz) {
  const PR = printer(), [BX, BY, BZ] = PR.bed, out = [], parts = S.parts;
  const fits = ((sz.x <= BX && sz.y <= BY) || (sz.x <= BY && sz.y <= BX)) && sz.z <= BZ;
  out.push([fits, fits ? `Entra en la cama de la ${PR.name}` : `No entra en la ${PR.name} (${BX}×${BY}×${BZ} mm)`]);
  const ch = S.thinChk || []; const tot = ch.reduce((a, c) => a + c.tot, 0), thin = ch.reduce((a, c) => a + c.thin, 0), pct = tot ? thin / tot * 100 : 0;
  if (tot) out.push([pct < 4, pct < 4 ? 'Detalles con buen grosor para boquilla 0.4' : `Hay detalles de menos de 0.8 mm (≈${pct.toFixed(0)} % de los trazos): agranda el texto o súbele el grosor`]);
  const walls = S.tool.params.filter(f => f.t === 'num' && /pared|grosor de pared|ancho de la línea/i.test(f.label) && S.state[f.k] < 0.8);
  if (walls.length) out.push([false, `${walls.map(f => f.label).join(', ')} menor a 0.8 mm: puede quedar débil o no imprimirse`]);
  const boxes = parts.map(p => { p.geo.computeBoundingBox(); return p.geo.boundingBox; });
  const floating = parts.filter((p, i) => { const b = boxes[i]; if (b.min.z < 0.05) return false; return !boxes.some((o, j) => j !== i && o.max.z >= b.min.z - 0.05 && o.min.z < b.min.z && o.max.x > b.min.x && o.min.x < b.max.x && o.max.y > b.min.y && o.min.y < b.max.y); });
  out.push([!floating.length, floating.length ? `Piezas flotando sin apoyo: ${floating.map(p => p.name).join(', ')}` : 'Todas las piezas apoyan en la cama u otra pieza']);
  if (PR.colors > 1 && parts.length > 1) { const u = new Set(S.slots).size; out.push([u <= slotCount(), u <= slotCount() ? `${u} color${u > 1 ? 'es' : ''}: entra en tus ${slotCount()} ranuras` : `Usa ${u} colores y cargas ${slotCount()}`]); }
  const tris = parts.reduce((a, p) => a + triCount(p.geo), 0); out.push([tris < 2.5e6, tris < 2.5e6 ? 'Archivo de tamaño razonable' : `Archivo muy pesado (${(tris / 1e6).toFixed(1)} M triángulos): baja el detalle`]);
  return out;
}
function renderChecks(sz) {
  const c = printChecks(sz), bad = c.filter(x => !x[0]).length, el = $('#chkPill');
  el.innerHTML = bad ? `⚠️ ${bad} aviso${bad > 1 ? 's' : ''}` : '✅ Listo para imprimir'; el.classList.toggle('warn', !!bad); el.classList.remove('hidden');
  el.title = c.map(x => (x[0] ? '✓ ' : '⚠ ') + x[1]).join('\n'); el._list = c;
}
$('#chkPill').addEventListener('click', () => { const c = $('#chkPill')._list || []; const ex = $('#extra'); ex.innerHTML = '<b>Revisión antes de imprimir</b><table>' + c.map(x => `<tr><td>${x[0] ? '✅' : '⚠️'}</td><td>${esc(x[1])}</td></tr>`).join('') + '</table>' + ex.innerHTML; ex.classList.remove('hidden'); });

/* ============================== SIMULADOR DE CAPAS ============================== */
Viewer.clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);
function applyClip() {
  const v = +$('#layerRange').value, box = new THREE.Box3().setFromObject(Viewer.group); if (box.isEmpty()) return;
  const top = box.max.z, on = v < 1000, z = top * v / 1000; Viewer.renderer.localClippingEnabled = on; Viewer.clip.constant = on ? z : 1e6;
  Viewer.group.children.forEach(m => { m.material.clippingPlanes = on ? [Viewer.clip] : null; m.material.side = on ? THREE.DoubleSide : THREE.FrontSide; m.material.needsUpdate = true; });
  const lay = Math.max(1, Math.round(z / 0.2)), here = S.parts.map((p, i) => ({ p, i, b: p.geo.boundingBox })).filter(r => r.b && r.b.min.z <= z && r.b.max.z >= z - 0.1);
  $('#layerInfo').innerHTML = on ? `Capa ${lay} · ${z.toFixed(2)} mm<br>${here.map(r => `<span class="swc" style="background:${r.p.geo.attributes.color ? '#ccc' : r.p.color}"></span>`).join('')}` : 'Capas';
}
$('#layerRange').addEventListener('input', applyClip);

/* ============================== MODO OSCURO ============================== */
function applyTheme() { const dark = (store.get('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'; document.body.classList.toggle('dark', dark); $('#btnTheme').textContent = dark ? '☀️' : '🌙'; if (Viewer.scene) Viewer.scene.background.set(dark ? 0x1a1d27 : 0xeef1f6); }
$('#btnTheme').addEventListener('click', () => { store.set('theme', document.body.classList.contains('dark') ? 'light' : 'dark'); applyTheme(); });

/* ============================== IDIOMAS (ES / EN / PT) ============================== */
const I18N_TOOLS = {
  posavasos: ['Custom coasters', 'Coasters with text, ornament or logo, raised rim, background pattern and a recess underneath for cork or rubber.', 'Porta-copos personalizados', 'Porta-copos com texto, enfeite ou logo, borda elevada, padrão de fundo e encaixe para cortiça.'],
  senalador: ['Bookmarks', 'Bookmarks with a name or quote, ornament, ribbon tips and a hole for a tassel. Great as souvenirs.', 'Marcadores de livro', 'Marcadores com nome ou frase, enfeite, pontas de fita e furo para cordão. Ótimos como lembrancinha.'],
  equipaje: ['Luggage tags', 'Tags for suitcases, backpacks and bags with name, phone and a QR to your WhatsApp in case they get lost. With a strap slot.', 'Etiquetas de mala', 'Etiquetas para malas, mochilas e bolsas com nome, telefone e um QR para o seu WhatsApp caso se percam. Com abertura para a alça.'],
  braille: ['Braille signs', 'Signs for restrooms, offices, clinics and shops with raised text and real braille (grade 1, Spanish). High contrast and standard dot sizes.', 'Sinalização em braille', 'Placas para banheiros, escritórios, consultórios e lojas com texto em relevo e braille real (grau 1). Alto contraste e pontos no tamanho padrão.'],
  colgante: ['Door hangers', 'Signs that hang on the door handle: “Do not disturb”, kids room names, offices, hotels or clinics.', 'Plaquinhas de porta', 'Plaquinhas para pendurar na maçaneta: “Não perturbe”, nome do quarto das crianças, escritórios, hotéis ou consultórios.'],
  copa: ['Wine glass charms', 'Name rings that clip onto the stem so nobody mixes up their glass. Great favours for weddings and birthdays.', 'Marcadores de taça', 'Anéis com nome que se prendem no pé da taça para ninguém trocar a sua. Lembrancinha ideal para casamentos e aniversários.'],
  servilletero: ['Napkin holders', 'Napkin holders with a name, phrase or ornament, raised or cut out, for home, events or restaurants. One piece, no supports.', 'Porta-guardanapos', 'Porta-guardanapos com nome, frase ou enfeite em relevo ou vazado, para casa, eventos ou restaurantes. Uma peça só, sem suportes.'],
  centromesa: ['Table centerpieces', 'Centerpieces for weddings, birthdays and events: table number, initials or name standing on a base with room for tea lights.', 'Centros de mesa', 'Centros de mesa para casamentos, aniversários e eventos: número da mesa, iniciais ou nome em pé sobre uma base com espaço para velinhas.'],
  regla: ['Custom rulers', 'School ruler with a name and an icon, half-centimetre marks and numbers.', 'Réguas personalizadas', 'Régua escolar com nome e ícone, marcas a cada meio centímetro e números.'],
  tope: ['Pencil toppers with initial', 'Cap for the back end of the pencil with the initial inlaid in another color. Part of the school kit.', 'Ponteiras de lápis com inicial', 'Ponteira para a parte de trás do lápis com a inicial incrustada em outra cor. Parte do kit escolar.'],
  lapiz: ['Pencil flags', 'Name flag that slides onto a pencil so it does not get lost.', 'Bandeirinhas para lápis', 'Bandeirinha com nome que se encaixa no lápis para não perder.'],
  etiqueta: ['Name labels', 'Thin name plates with an icon to stick on notebooks, pencil cases, lunch boxes or bottles.', 'Etiquetas com nome', 'Plaquinhas finas com nome e ícone para colar em cadernos, estojos, lancheiras ou garrafas.'],
  medallaid: ['ID tag for older people', 'Tag or medal for older people or people with Alzheimer who may get lost. The QR opens a page with their details and a button to alert the family with the location.', 'Medalha de identificação para idosos', 'Medalha ou plaquinha para idosos ou pessoas com Alzheimer que podem se perder. O QR abre uma ficha com os dados e um botão para avisar a família com a localização.'],
  portalapiz: ['Pencil name holder', 'Plate with the name and an icon on each side that slides along the pencil, with the name inlaid in another color.', 'Porta-nombre para lápiz', 'Placa com o nome e um ícone de cada lado que se encaixa ao longo do lápis.'],
  nombrelapiz: ['Sliding pencil name', 'The letters of the name joined together, with a hole along them to slide the pencil through.', 'Nombre deslizable para lápiz', 'As letras do nome unidas, com um furo ao longo para passar o lápis.'],
  idescolar: ['Backpack ID tags', 'Backpack-shaped tag, tag or keychain with the name and, optionally, a QR and/or NFC chip that open a card to alert the family.', 'Identificador para mochilas', 'Identificador em forma de mochila, plaquinha ou chaveiro com o nome e, se quiser, QR e/ou chip NFC.'],
  kitnfc: ['NFC kit for businesses', 'Cards, keychains, round tags and a counter sign with an NFC chip, all with the same brand: tapping the phone opens your WhatsApp, Instagram or reviews.', 'Kit NFC para negócios', 'Cartões, chaveiros, fichas redondas e uma placa de balcão com chip NFC, todos com a mesma marca.'],
  kitcuidado: ['ID kit for people who may get lost', 'Tag, medal, bracelet plate and wallet card with the same details and the same QR that opens a card with a button to alert the family with the location.', 'Kit de identificação para pessoas que podem se perder', 'Plaquinha, medalha, placa para pulseira e cartão para a carteira com os mesmos dados e o mesmo QR.'],
  nfcstand: ['NFC counter sign', 'Standing sign for the counter or table with a hidden NFC chip: customers tap their phone to open your Instagram, WhatsApp, menu or reviews.', 'Placa de balcão NFC', 'Placa em pé para o balcão ou a mesa com um chip NFC escondido.'],
  kitescolar: ['Complete school kit', 'Labels, pencil flags, ruler, keychain, bookmark and stamp with the same name, font and colours in one step.', 'Kit escolar completo', 'Etiquetas, bandeirinhas, régua, chaveiro, marcador e carimbo com o mesmo nome, letra e cores em um passo.'],
  tarjeta: ['3D business cards', 'Raised business cards with your name, contact details, logo and a QR code to your WhatsApp, Instagram or website. Great to hand out with every order.', 'Cartões de visita 3D', 'Cartões de visita em relevo com seu nome, contatos, logo e um QR para seu WhatsApp, Instagram ou site. Ótimos para entregar com cada pedido.'],
  pin: ['Pins and badges', 'Pins for backpacks, jackets and souvenirs with text, an ornament or your logo. They have a recess on the back for a pin clasp or a magnet.', 'Pins e broches', 'Pins para mochilas, jaquetas e lembrancinhas com texto, enfeite ou seu logo. Têm um rebaixo atrás para o fecho de alfinete ou um ímã.'],
  estaca: ['Plant stakes', 'Signs on a stake for pots and gardens: plant name, icon and a second line with care tips. Use “Batch” for the whole garden.', 'Estacas para plantas', 'Plaquinhas com estaca para vasos e hortas: nome da planta, ícone e uma segunda linha com cuidados. Use “Lote” para a horta inteira.'],
  stencil: ['Painting stencils', 'Thin stencils for spray paint, brush or sponge: text, logos or drawings. Automatic bridges keep the middle of letters like O from falling out.', 'Moldes vazados (stencil)', 'Moldes finos para pintar com spray, pincel ou esponja: textos, logos ou desenhos. Pontes automáticas evitam que o miolo de letras como O caia.'],
  finanzas: ['Cash and expenses', 'Log your expenses and see the real net profit of the month.', 'Caixa e despesas', 'Anote suas despesas e veja o lucro líquido do mês.'],
  clientes: ['Customers', 'Your customer list built from orders: totals, balances, notes and WhatsApp messages.', 'Clientes', 'Sua lista de clientes montada com os pedidos: totais, saldos, notas e mensagens no WhatsApp.'],
  trofeo: ['Custom trophies', 'Trophy with stepped base, column and cup, star or ornament on top, and a front plate.', 'Troféus personalizados', 'Troféu com base escalonada, coluna e taça, estrela ou enfeite, e placa na frente.'],
  soporte: ['Phone or tablet stand', 'Custom tilted stand sized to your device, with cable gap and front name.', 'Suporte para celular ou tablet', 'Suporte inclinado sob medida, com espaço para cabo e nome.'],
  neon: ['LED light sign', 'Channel letters with walls and diffuser cap for an LED strip inside.', 'Letreiro com luz LED', 'Letras tipo canal com paredes e tampa difusora para fita LED.'],
  reloj: ['Wall clock', 'Custom clock face with numbers, marks, text and a hole for a standard clock movement.', 'Relógio de parede', 'Mostrador personalizado com números, marcas, texto e furo para o mecanismo.'],
  fotopuzzle: ['Photo puzzle', 'Your photo as interlocking puzzle pieces, as a lithophane or relief.', 'Quebra-cabeça de foto', 'Sua foto em peças de quebra-cabeça, como litofania ou relevo.'],
  litobox: ['Light-up photo frame', 'A lithophane of your photo that slots onto a box for an LED light.', 'Porta-retrato com luz', 'Litofania da sua foto encaixada numa caixa com luz LED.'],
  recuerdos: ['Event souvenirs', 'Batch souvenirs for weddings, birthdays and baptisms: one name per piece plus the event line.', 'Lembrancinhas de eventos', 'Lembrancinhas em lote para casamentos e aniversários: um nome por peça.'],
  medidor: ['Photo measuring tool', 'Measure any distance in millimeters using a card or coin as reference.', 'Medidor com foto', 'Meça qualquer distância em milímetros usando um cartão ou moeda como referência.'],
  foto3d: ['Photo to 3D relief (AI)', 'AI estimates the real depth of your photo and turns it into a relief. Free, in your browser.', 'Foto para relevo 3D (IA)', 'A IA calcula a profundidade real da sua foto e cria um relevo. Grátis, no navegador.'],
  vector: ['Vectorize image (SVG)', 'Turn a drawing, logo or photo into SVG paths for laser, vinyl or engraving, plus 3D layers.', 'Vetorizar imagem (SVG)', 'Transforme um desenho, logo ou foto em SVG para laser, vinil ou gravação, e em 3D.'],
  stickers: ['Stickers and labels', 'A4 sticker sheets with your logo and brand for bags, boxes and packaging.', 'Adesivos e etiquetas', 'Folhas A4 de adesivos com seu logo e marca para embalagens.'],
  litofania: ['Make your lithophane', 'Turn a photo into a flat, curved or cylinder lamp lithophane.', 'Faça sua litofania', 'Transforme uma foto em litofania plana, curva ou luminária cilíndrica.'],
  lampara: ['Pattern lamp', 'Cylindrical shade with light-letting patterns. Great with an LED candle.', 'Luminária de padrões', 'Cúpula cilíndrica com padrões que deixam a luz passar.'],
  letrero: ['Name sign', '3D name with outline or plate base, including big initial + name style.', 'Placa com nome', 'Nome em 3D com base de contorno ou placa, inclusive inicial grande + nome.'],
  llavero: ['Custom keychain', 'Keychain with a name or your image/logo, border and ring.', 'Chaveiro personalizado', 'Chaveiro com nome ou sua imagem/logo, borda e argola.'],
  sello: ['Stamp maker', 'Stamp with text, logo or drawing (already mirrored) and a separate handle.', 'Criador de carimbos', 'Carimbo com texto, logo ou desenho (já espelhado) e cabo separado.'],
  cortador: ['Cookie cutter', 'Turn a silhouette or text into a cutter with a reinforcing rim.', 'Cortador de biscoito', 'Transforme uma silhueta ou texto em cortador com aba de reforço.'],
  relieve: ['Relief plaque', 'Turn any image into a relief plaque for wall decor.', 'Placa em relevo', 'Transforme qualquer imagem em placa em relevo para decorar.'],
  croma: ['Color canvas', 'Filament painting by layers: change color at set heights and light creates the tones.', 'Tela de cor', 'Pintura com filamento por camadas: troque a cor em certas alturas.'],
  qr: ['QR code plate', 'QR for your Instagram, WhatsApp, WiFi or menu, with text and optional keyring hole.', 'Placa com QR', 'QR para Instagram, WhatsApp, WiFi ou cardápio, com texto e furo opcional.'],
  bento: ['Bento organizer tray', 'Parametric tray for drawers and desks. Split each row as you like.', 'Bandeja organizadora Bento', 'Bandeja paramétrica para gavetas e mesas.'],
  caja: ['Box with lid', 'Custom box with snap, outer, sliding or magnetic lid, custom compartments and inlaid text.', 'Caixa com tampa', 'Caixa sob medida com tampa de encaixe, externa, deslizante ou com ímãs, divisórias e texto embutido.'],
  hexorg: ['Desk organizer', 'Honeycomb hexagon cups for pens, brushes and tools.', 'Organizador de mesa', 'Copos hexagonais em colmeia para canetas e ferramentas.'],
  jarron: ['Make your vase', 'Parametric vase with twist, waves and sides. Perfect for vase mode.', 'Faça seu vaso', 'Vaso paramétrico com torção, ondas e lados.'],
  marco: ['Photo frame', 'Custom frame (incl. Polaroid and trading cards) with top slot and text.', 'Porta-retrato', 'Moldura sob medida (inclui Polaroid e cartas) com fenda superior e texto.'],
  dados: ['Dice studio', '6-sided dice with pips, numbers or your own texts and symbols.', 'Estúdio de dados', 'Dados de 6 lados com pontos, números ou seus textos.'],
  pixel: ['Pixel art & puzzle', 'Pixelate an image into a multicolor mosaic or a tile puzzle with tray.', 'Pixel art e quebra-cabeça', 'Pixelize uma imagem em mosaico multicolor ou quebra-cabeça.'],
  shadowbox: ['Layered shadowbox', 'Split an image into cut layers that create depth when stacked.', 'Shadowbox em camadas', 'Divida uma imagem em camadas recortadas que criam profundidade.'],
  terreno: ['3D terrain & mountains', 'Real relief of any place on Earth, ready to print.', 'Terreno e montanhas 3D', 'Relevo real de qualquer lugar do mundo, pronto para imprimir.'],
  cotizador: ['Print price calculator', 'Cost and selling price: filament, power, wear, labor and margin.', 'Calculadora de preço', 'Custo e preço de venda: filamento, energia, desgaste, mão de obra e margem.'],
  estrellas: ['Star map', 'The exact sky of a special date and place.', 'Mapa estelar', 'O céu exato de uma data e lugar especiais.'],
  cancion: ['Song card', 'Player-style plaque with title, artist, controls and a QR to the song.', 'Cartão de música', 'Placa estilo player com título, artista e QR para a música.'],
  bebe: ['Birth plaque', 'Keepsake with name, date, time, weight and length.', 'Placa de nascimento', 'Lembrança com nome, data, hora, peso e altura.'],
  topper: ['Cake topper', 'Text topper with sticks for cakes: birthdays, weddings, showers.', 'Topo de bolo', 'Topo de texto com palitos para bolos.'],
  mascota: ['Pet bowl', 'Bowl for dogs and cats with raised name and optional stand.', 'Tigela para pet', 'Tigela para cães e gatos com nome em relevo.'],
  senal: ['Business signs', 'Open, WiFi, Restroom, tables, hours or anything you need, with icon.', 'Sinalização para negócios', 'Placas de Aberto, WiFi, Banheiro, mesas ou horários.'],
  horizonte: ['City skyline', 'Real buildings of any neighborhood (OpenStreetMap) on a framed base.', 'Skyline da cidade', 'Prédios reais de qualquer bairro (OpenStreetMap) sobre base.'],
  terrapuzzle: ['Terrain puzzle', 'Real relief of a place cut into interlocking puzzle pieces.', 'Quebra-cabeça de terreno', 'Relevo real cortado em peças de quebra-cabeça.'],
  abanico: ['Lithophane fan', 'Your photo split into blades that open like a fan.', 'Leque de litofania', 'Sua foto dividida em lâminas que abrem como leque.'],
  lightbox: ['Make my lightbox', 'Light box with cut layers of your image and room for an LED strip.', 'Faça sua lightbox', 'Caixa de luz com camadas da sua imagem e espaço para LED.'],
  lote: ['Batch keychains', 'Paste a list of names and get all keychains laid out, plus a ZIP per name.', 'Chaveiros em lote', 'Cole uma lista de nomes e gere todos os chaveiros.'],
  camiseta: ['Custom jersey', 'Mini sports jersey with name and number. Great for fans and gifts.', 'Camisa personalizada', 'Camisa esportiva em miniatura com nome e número.'],
  pedidos: ['Order manager', 'Customers, deliveries, statuses and payments for each order.', 'Gestor de pedidos', 'Clientes, entregas, status e pagamentos de cada pedido.'],
  catalogo: ['Customer catalog', 'Build your catalog with photos and prices and share it with WhatsApp ordering.', 'Catálogo para clientes', 'Monte seu catálogo com fotos e preços e compartilhe.'],
  filamentos: ['Filament inventory', 'Track how much is left on each spool and get reorder alerts.', 'Inventário de filamentos', 'Controle quanto resta em cada carretel.'],
  nfc: ['NFC card & keychain', 'Business card or keychain with a hidden NFC chip that opens your WhatsApp or Instagram.', 'Cartão e chaveiro NFC', 'Cartão ou chaveiro com chip NFC escondido.'],
  gridfinity: ['Gridfinity organizers', 'Bins and baseplates for the modular Gridfinity system (42 mm).', 'Organizadores Gridfinity', 'Caixas e bases do sistema modular Gridfinity (42 mm).'],
  gpx: ['GPX route in 3D', 'Upload your hike, marathon or bike ride (GPX) raised over real mountains.', 'Rota GPX em 3D', 'Envie seu percurso (GPX) em relevo sobre as montanhas reais.'],
  mascotaqr: ['Pet tag with QR', 'Tag with name, phone and a QR that opens WhatsApp if someone finds your pet.', 'Plaquinha pet com QR', 'Plaquinha com nome, telefone e QR para WhatsApp.'],
  maceta: ['Planters & pen holders', 'Planters with drainage and saucer, or pen holders, with shapes and curved name.', 'Vasos e porta-lápis', 'Vasos com drenagem e prato, ou porta-lápis, com nome curvado.'],
  medalla: ['Custom medals', 'Medals for tournaments, schools and events with curved text and ribbon slot.', 'Medalhas personalizadas', 'Medalhas para torneios e eventos com texto curvo.'],
  iman: ['Fridge magnets', 'Magnets with your text, ornament or logo and a pocket for a neodymium magnet.', 'Ímãs de geladeira', 'Ímãs com seu texto ou logo e encaixe para ímã.'],
  letras: ['Standing 3D letters', 'Thick self-standing letters for events and displays.', 'Letras 3D em pé', 'Letras grossas que ficam em pé para eventos e vitrines.'],
  estadisticas: ['Sales statistics', 'Monthly sales and profit, best sellers and top customers.', 'Estatísticas de vendas', 'Vendas e lucro por mês, mais vendidos e melhores clientes.'],
  planificador: ['Print planner', 'Job queue per printer with time estimates and at-risk deliveries.', 'Planejador de impressões', 'Fila de trabalhos por impressora com prazos em risco.'],
};
const I18N = {
  "Tamaño del texto (mm)": ["Text size (mm)", "Tamanho do texto (mm)"],
  "Agujero de llavero": ["Keyring hole", "Furo de chaveiro"],
  "Código": ["Code", "Código"],
  "Ancho exterior (mm)": ["Outer width (mm)", "Largura externa (mm)"],
  "Largo exterior (mm)": ["Outer length (mm)", "Comprimento externo (mm)"],
  "Divisiones por fila (ej: 3, 2, 4)": ["Dividers per row (e.g. 3, 2, 4)", "Divisões por linha (ex: 3, 2, 4)"],
  "Alto de divisores (%)": ["Divider height (%)", "Altura dos divisores (%)"],
  "Pared exterior (mm)": ["Outer wall (mm)", "Parede externa (mm)"],
  "Grosor divisores (mm)": ["Divider thickness (mm)", "Espessura dos divisores (mm)"],
  "Ancho interior (mm)": ["Inner width (mm)", "Largura interna (mm)"],
  "Fondo interior (mm)": ["Inner depth (mm)", "Profundidade interna (mm)"],
  "Alto interior (mm)": ["Inner height (mm)", "Altura interna (mm)"],
  "Holgura de la tapa (mm)": ["Lid clearance (mm)", "Folga da tampa (mm)"],
  "Alto del labio de la tapa (mm)": ["Lid lip height (mm)", "Altura da borda da tampa (mm)"],
  "Caja y tapa": ["Box and lid", "Caixa e tampa"],
  "Columnas": ["Columns", "Colunas"],
  "Ancho de cada vaso (mm)": ["Cup width (mm)", "Largura de cada copo (mm)"],
  "Altura mínima (mm)": ["Minimum height (mm)", "Altura mínima (mm)"],
  "Distribución de alturas": ["Height distribution", "Distribuição de alturas"],
  "Radio base (mm)": ["Base radius (mm)", "Raio da base (mm)"],
  "Radio panza / máximo (mm)": ["Belly / max radius (mm)", "Raio da barriga / máximo (mm)"],
  "Radio cuello (mm)": ["Neck radius (mm)", "Raio do gargalo (mm)"],
  "Radio boca (mm)": ["Mouth radius (mm)", "Raio da boca (mm)"],
  "Lados (0 = redondo)": ["Sides (0 = round)", "Lados (0 = redondo)"],
  "Tamaño de foto": ["Photo size", "Tamanho da foto"],
  "Ancho foto (mm)": ["Photo width (mm)", "Largura da foto (mm)"],
  "Alto foto (mm)": ["Photo height (mm)", "Altura da foto (mm)"],
  "Orientación": ["Orientation", "Orientação"],
  "Ancho del borde (mm)": ["Border width (mm)", "Largura da borda (mm)"],
  "Solapa que cubre la foto (mm)": ["Lip over the photo (mm)", "Aba sobre a foto (mm)"],
  "Grosor frontal (mm)": ["Front thickness (mm)", "Espessura frontal (mm)"],
  "Espacio para foto (mm)": ["Photo slot (mm)", "Espaço para a foto (mm)"],
  "Pie de apoyo": ["Stand foot", "Pé de apoio"],
  "Texto en el borde inferior": ["Text on bottom border", "Texto na borda inferior"],
  "Redondeo (mm)": ["Rounding (mm)", "Arredondamento (mm)"],
  "Caras": ["Faces", "Faces"],
  "Textos de las 6 caras (separados por coma)": ["Texts for the 6 faces (comma separated)", "Textos das 6 faces (separados por vírgula)"],
  "Relieve de símbolos (mm)": ["Symbol relief (mm)", "Relevo dos símbolos (mm)"],
  "Dado": ["Die", "Dado"],
  "Símbolos": ["Symbols", "Símbolos"],
  "Modo": ["Mode", "Modo"],
  "Píxeles de ancho": ["Pixels wide", "Pixels de largura"],
  "Tamaño de píxel (mm)": ["Pixel size (mm)", "Tamanho do pixel (mm)"],
  "Alto de píxeles (mm)": ["Pixel height (mm)", "Altura dos pixels (mm)"],
  "Holgura de fichas (mm)": ["Tile clearance (mm)", "Folga das peças (mm)"],
  "Color de base/bandeja": ["Base/tray color", "Cor da base/bandeja"],
  "Número de capas": ["Number of layers", "Número de camadas"],
  "Separación entre capas (mm)": ["Layer spacing (mm)", "Separação entre camadas (mm)"],
  "Invertir (claro al frente)": ["Invert (light in front)", "Inverter (claro na frente)"],
  "Incluir marcos separadores": ["Include spacer frames", "Incluir molduras separadoras"],
  "Color capa trasera": ["Back layer color", "Cor da camada traseira"],
  "Color capa frontal": ["Front layer color", "Cor da camada frontal"],
  "Buscar lugar (vacío = usar coordenadas)": ["Search place (empty = use coordinates)", "Buscar lugar (vazio = usar coordenadas)"],
  "Vista con colores de altura": ["Height color view", "Visualização com cores de altura"],
  "Fecha (AAAA-MM-DD)": ["Date (YYYY-MM-DD)", "Data (AAAA-MM-DD)"],
  "Hora local (HH:MM)": ["Local time (HH:MM)", "Hora local (HH:MM)"],
  "Zona horaria (UTC ±)": ["Time zone (UTC ±)", "Fuso horário (UTC ±)"],
  "Diámetro del cielo (mm)": ["Sky diameter (mm)", "Diâmetro do céu (mm)"],
  "Estrellas visibles (magnitud)": ["Visible stars (magnitude)", "Estrelas visíveis (magnitude)"],
  "Dibujar constelaciones": ["Draw constellations", "Desenhar constelações"],
  "Agregar lugar y fecha": ["Add place and date", "Adicionar lugar e data"],
  "Fondo": ["Background", "Fundo"],
  "Estrellas y texto": ["Stars and text", "Estrelas e texto"],
  "Canción": ["Song", "Música"],
  "Artista": ["Artist", "Artista"],
  "Enlace (Spotify, YouTube…)": ["Link (Spotify, YouTube…)", "Link (Spotify, YouTube…)"],
  "Tiempo actual": ["Current time", "Tempo atual"],
  "Duración": ["Duration", "Duração"],
  "Incluir soporte": ["Include stand", "Incluir suporte"],
  "Detalles": ["Details", "Detalhes"],
  "Tipografía del nombre": ["Name font", "Fonte do nome"],
  "Fecha": ["Date", "Data"],
  "Hora": ["Time", "Hora"],
  "Peso": ["Weight", "Peso"],
  "Talla": ["Length", "Altura"],
  "Tipografía de los datos": ["Details font", "Fonte dos dados"],
  "Agujero para colgar": ["Hanging hole", "Furo para pendurar"],
  "Engrosado para unir letras (mm)": ["Thickening to join letters (mm)", "Engrossamento para unir letras (mm)"],
  "Cantidad de palitos": ["Number of sticks", "Quantidade de palitos"],
  "Largo de palitos (mm)": ["Stick length (mm)", "Comprimento dos palitos (mm)"],
  "Ancho de palitos (mm)": ["Stick width (mm)", "Largura dos palitos (mm)"],
  "Texto en relieve de otro color": ["Raised text in another color", "Texto em relevo de outra cor"],
  "Topper": ["Topper", "Topo"],
  "Huellitas a los lados": ["Paw prints on the sides", "Patinhas nos lados"],
  "Diámetro exterior (mm)": ["Outer diameter (mm)", "Diâmetro externo (mm)"],
  "Pared en el borde (mm)": ["Rim wall (mm)", "Parede na borda (mm)"],
  "Relieve del nombre (mm)": ["Name relief (mm)", "Relevo do nome (mm)"],
  "Base elevada": ["Raised stand", "Base elevada"],
  "Cuenco": ["Bowl", "Tigela"],
  "Ícono": ["Icon", "Ícone"],
  "Texto principal": ["Main text", "Texto principal"],
  "Texto secundario": ["Secondary text", "Texto secundário"],
  "Borde decorativo": ["Decorative border", "Borda decorativa"],
  "Fijación": ["Mounting", "Fixação"],
  "Texto e ícono": ["Text and icon", "Texto e ícone"],
  "Radio del área (m)": ["Area radius (m)", "Raio da área (m)"],
  "Tamaño del modelo (mm)": ["Model size (mm)", "Tamanho do modelo (mm)"],
  "Exageración de altura": ["Height exaggeration", "Exagero de altura"],
  "Altura por defecto (m)": ["Default height (m)", "Altura padrão (m)"],
  "Edificios": ["Buildings", "Prédios"],
  "Buscar lugar": ["Search place", "Buscar lugar"],
  "Piezas por lado (columnas)": ["Pieces per side (columns)", "Peças por lado (colunas)"],
  "Variación de cortes": ["Cut variation", "Variação dos cortes"],
  "Mostrar piezas separadas": ["Show pieces apart", "Mostrar peças separadas"],
  "Piezas A": ["Pieces A", "Peças A"],
  "Piezas B": ["Pieces B", "Peças B"],
  "Cantidad de hojas": ["Number of blades", "Quantidade de lâminas"],
  "Apertura (°)": ["Opening (°)", "Abertura (°)"],
  "Radio (mm)": ["Radius (mm)", "Raio (mm)"],
  "Inicio de la imagen (mm)": ["Image start (mm)", "Início da imagem (mm)"],
  "Separación (mm)": ["Spacing (mm)", "Separação (mm)"],
  "Marco de capa (mm)": ["Layer frame (mm)", "Moldura da camada (mm)"],
  "Espacio para LED (mm)": ["LED space (mm)", "Espaço para LED (mm)"],
  "Pared de la caja (mm)": ["Box wall (mm)", "Parede da caixa (mm)"],
  "Capa trasera": ["Back layer", "Camada traseira"],
  "Capa frontal": ["Front layer", "Camada frontal"],
  "Caja": ["Box", "Caixa"],
  "Nombres (uno por línea)": ["Names (one per line)", "Nomes (um por linha)"],
  "Separación entre llaveros (mm)": ["Spacing between keychains (mm)", "Separação entre chaveiros (mm)"],
  "Número": ["Number", "Número"],
  "Cuello y mangas de otro color": ["Collar and sleeves in another color", "Gola e mangas de outra cor"],
  "Montar sobre placa": ["Mount on a plate", "Montar sobre placa"],
  "Texto en la placa": ["Plate text", "Texto na placa"],
  "Camiseta": ["Jersey", "Camisa"],
  "Nombre y número": ["Name and number", "Nome e número"],
  "Ribete": ["Trim", "Debrum"],
  "Formato": ["Format", "Formato"],
  "Subtítulo": ["Subtitle", "Subtítulo"],
  "Ícono \"acerca tu celular\"": ["\"Tap your phone\" icon", "Ícone \"aproxime o celular\""],
  "Chip NFC (sticker)": ["NFC chip (sticker)", "Chip NFC (adesivo)"],
  "Hueco para el chip (mm)": ["Chip pocket (mm)", "Encaixe do chip (mm)"],
  "Grosor bajo el chip (mm)": ["Thickness under the chip (mm)", "Espessura sob o chip (mm)"],
  "Grosor total (mm)": ["Total thickness (mm)", "Espessura total (mm)"],
  "Relieve del texto (mm)": ["Text relief (mm)", "Relevo do texto (mm)"],
  "Tarjeta": ["Card", "Cartão"],
  "Pieza": ["Piece", "Peça"],
  "Ancho (unidades de 42 mm)": ["Width (42 mm units)", "Largura (unidades de 42 mm)"],
  "Fondo (unidades)": ["Depth (units)", "Profundidade (unidades)"],
  "Alto (unidades de 7 mm)": ["Height (7 mm units)", "Altura (unidades de 7 mm)"],
  "Pestaña para etiqueta": ["Label tab", "Aba para etiqueta"],
  "Si no subes un GPX: lugar para la ruta de ejemplo": ["Without a GPX: place for the sample route", "Sem GPX: lugar para a rota de exemplo"],
  "Margen alrededor de la ruta (%)": ["Margin around the route (%)", "Margem ao redor da rota (%)"],
  "Ancho de la línea (mm)": ["Line width (mm)", "Largura da linha (mm)"],
  "Alto de la línea (mm)": ["Line height (mm)", "Altura da linha (mm)"],
  "Terreno": ["Terrain", "Terreno"],
  "Ruta": ["Route", "Rota"],
  "Nombre de la mascota": ["Pet name", "Nome do pet"],
  "Teléfono (con código de país)": ["Phone (with country code)", "Telefone (com código do país)"],
  "Incluir QR de WhatsApp": ["Include WhatsApp QR", "Incluir QR do WhatsApp"],
  "Radio de la boca (mm)": ["Top radius (mm)", "Raio da boca (mm)"],
  "Radio de la base (mm)": ["Base radius (mm)", "Raio da base (mm)"],
  "Lados (0 = redonda)": ["Sides (0 = round)", "Lados (0 = redondo)"],
  "Agujeros de drenaje": ["Drainage holes", "Furos de drenagem"],
  "Incluir plato": ["Include saucer", "Incluir prato"],
  "Nombre (opcional, mejor con forma redonda sin ondas)": ["Name (optional, best with round shape and no waves)", "Nome (opcional, melhor com forma redonda sem ondas)"],
  "Texto central": ["Center text", "Texto central"],
  "O un adorno en el centro": ["Or a center ornament", "Ou um enfeite no centro"],
  "Texto curvo superior": ["Top curved text", "Texto curvo superior"],
  "Texto curvo inferior": ["Bottom curved text", "Texto curvo inferior"],
  "Sujeción": ["Attachment", "Fixação"],
  "Medalla": ["Medal", "Medalha"],
  "Imán": ["Magnet", "Ímã"],
  "Cantidad de imanes": ["Number of magnets", "Quantidade de ímãs"],
  "Profundidad (mm)": ["Depth (mm)", "Profundidade (mm)"],
  "Base para que no se caigan": ["Base so they stand", "Base para não caírem"],
  "Figura de arriba": ["Top figure", "Figura de cima"],
  "Número o texto de arriba": ["Top number or text", "Número ou texto de cima"],
  "Texto de la placa": ["Plate text", "Texto da placa"],
  "Alto total (mm)": ["Total height (mm)", "Altura total (mm)"],
  "Ancho de la base (mm)": ["Base width (mm)", "Largura da base (mm)"],
  "Columna": ["Column", "Coluna"],
  "Columna y figura": ["Column and figure", "Coluna e figura"],
  "Equipo": ["Device", "Aparelho"],
  "Inclinación (°)": ["Tilt (°)", "Inclinação (°)"],
  "Grosor del equipo con funda (mm)": ["Device thickness with case (mm)", "Espessura do aparelho com capa (mm)"],
  "Hueco para el cable de carga": ["Charging cable gap", "Espaço para o cabo de carga"],
  "Texto al frente": ["Front text", "Texto na frente"],
  "Soporte": ["Stand", "Suporte"],
  "Engrosar letras para la tira (mm)": ["Thicken letters for the strip (mm)", "Engrossar letras para a fita (mm)"],
  "Profundidad del canal (mm)": ["Channel depth (mm)", "Profundidade do canal (mm)"],
  "Margen de la placa (mm)": ["Plate margin (mm)", "Margem da placa (mm)"],
  "Paredes": ["Walls", "Paredes"],
  "Tapa difusora (blanco o natural)": ["Diffuser cap (white or natural)", "Tampa difusora (branco ou natural)"],
  "Placa trasera": ["Back plate", "Placa traseira"],
  "Marcas de las horas": ["Hour marks", "Marcas das horas"],
  "Marcas de minutos": ["Minute marks", "Marcas dos minutos"],
  "Agujero para el eje (mm)": ["Shaft hole (mm)", "Furo para o eixo (mm)"],
  "Esfera": ["Dial", "Mostrador"],
  "Números y marcas": ["Numbers and marks", "Números e marcas"],
  "Ancho de la foto (mm)": ["Photo width (mm)", "Largura da foto (mm)"],
  "Alto de la caja (mm)": ["Box height (mm)", "Altura da caixa (mm)"],
  "Texto en la caja": ["Box text", "Texto na caixa"],
  "Invitados (uno por línea)": ["Guests (one per line)", "Convidados (um por linha)"],
  "Frase del evento": ["Event phrase", "Frase do evento"],
  "Tipografía de la frase": ["Phrase font", "Fonte da frase"],
  "Uso": ["Use", "Uso"],
  "Ajuste del recorte": ["Cutout adjustment", "Ajuste do recorte"],
  "Realce de volumen": ["Volume boost", "Realce de volume"],
  "Detalle de la foto (%)": ["Photo detail (%)", "Detalhe da foto (%)"],
  "Invertir (hundido, tipo molde)": ["Invert (recessed, mold style)", "Inverter (rebaixado, tipo molde)"],
  "Detalle de malla": ["Mesh detail", "Detalhe da malha"],
  "Cómo recortar": ["How to cut out", "Como recortar"],
  "Cantidad de tonos": ["Number of tones", "Quantidade de tons"],
  "Rellenar huecos interiores": ["Fill inner holes", "Preencher buracos internos"],
  "Suavizado de bordes": ["Edge smoothing", "Suavização das bordas"],
  "Simplificar trazos": ["Simplify paths", "Simplificar traços"],
  "Alto extra por tono (mm)": ["Extra height per tone (mm)", "Altura extra por tom (mm)"],
  "Color (o tono más oscuro)": ["Color (or darkest tone)", "Cor (ou tom mais escuro)"],
  "Tono más claro": ["Lightest tone", "Tom mais claro"],
  "Texto en la tapa": ["Lid text", "Texto na tampa"],
  "Versión 3D": ["3D version", "Versão 3D"],
  "Archivo GPX (Strava, Garmin, Wikiloc…)": ["GPX file (Strava, Garmin, Wikiloc…)", "Arquivo GPX (Strava, Garmin, Wikiloc…)"],
  "Diseños listos": ["Ready-made designs", "Designs prontos"],
  "★ Favoritas": ["★ Favorites", "★ Favoritas"],
  "🕘 Recientes": ["🕘 Recent", "🕘 Recentes"],
  "📦 Lote": ["📦 Batch", "📦 Lote"],
  "📋 Pedido": ["📋 Order", "📋 Pedido"],
  "Suavizado": ["Smoothing", "Suavização"],
  "Base (mm)": ["Base (mm)", "Base (mm)"],
  "Contraste": ["Contrast", "Contraste"],
  "Radio esquinas (mm)": ["Corner radius (mm)", "Raio dos cantos (mm)"],
  "Marco (mm)": ["Frame (mm)", "Moldura (mm)"],
  "Tamaño (mm)": ["Size (mm)", "Tamanho (mm)"],
  "Vista": ["View", "Visualização"],
  "Ancho del modelo (mm)": ["Model width (mm)", "Largura do modelo (mm)"],
  "Exageración vertical": ["Vertical exaggeration", "Exagero vertical"],
  "Ancho de la imagen (mm)": ["Image width (mm)", "Largura da imagem (mm)"],
  "Grosor mínimo (mm)": ["Minimum thickness (mm)", "Espessura mínima (mm)"],
  "Grosor máximo (mm)": ["Maximum thickness (mm)", "Espessura máxima (mm)"],
  "Detalle": ["Detail", "Detalhe"],
  "Hueco de la base (mm)": ["Base opening (mm)", "Abertura da base (mm)"],
  "Variación": ["Variation", "Variação"],
  "Vista con luz": ["Backlit view", "Visualização com luz"],
  "Alto de las letras (mm)": ["Letter height (mm)", "Altura das letras (mm)"],
  "Diámetro agujero (mm)": ["Hole diameter (mm)", "Diâmetro do furo (mm)"],
  "Altura (mm)": ["Height (mm)", "Altura (mm)"],
  "Altura máxima (mm)": ["Maximum height (mm)", "Altura máxima (mm)"],
  "Invertir": ["Invert", "Inverter"],
  "Filas": ["Rows", "Linhas"],
  "Profundidad de ondas (mm)": ["Wave depth (mm)", "Profundidade das ondas (mm)"],
  "Torsión (°)": ["Twist (°)", "Torção (°)"],
  "Tipo": ["Type", "Tipo"],
  "Marco": ["Frame", "Moldura"],
  "Grosor de capa (mm)": ["Layer thickness (mm)", "Espessura da camada (mm)"],
  "Latitud": ["Latitude", "Latitude"],
  "Longitud": ["Longitude", "Longitude"],
  "Tamaño del área (km)": ["Area size (km)", "Tamanho da área (km)"],
  "Lugar": ["Place", "Lugar"],
  "Tamaño del nombre (mm)": ["Name size (mm)", "Tamanho do nome (mm)"],
  "Alto de la base (mm)": ["Base height (mm)", "Altura da base (mm)"],
  "Cómo recortar la imagen": ["How to cut out the image", "Como recortar a imagem"],
  "Umbral": ["Threshold", "Limiar"],
  "Curvatura (°)": ["Curvature (°)", "Curvatura (°)"],
  "Base para vela/luz LED": ["Base for LED candle/light", "Base para vela/luz LED"],
  "Brillo": ["Brightness", "Brilho"],
  "Invertir (negativo)": ["Invert (negative)", "Inverter (negativo)"],
  "Vista con luz de fondo": ["Backlit view", "Visualização com luz de fundo"],
  "Patrón": ["Pattern", "Padrão"],
  "Repeticiones alrededor": ["Repeats around", "Repetições ao redor"],
  "Grosor fino (mm)": ["Thin thickness (mm)", "Espessura fina (mm)"],
  "Grosor grueso (mm)": ["Thick thickness (mm)", "Espessura grossa (mm)"],
  "Aro superior/inferior (mm)": ["Top/bottom rim (mm)", "Aro superior/inferior (mm)"],
  "Invertir patrón": ["Invert pattern", "Inverter padrão"],
  "Base para vela LED": ["Base for LED candle", "Base para vela LED"],
  "Inicial (vacío = primera letra)": ["Initial (empty = first letter)", "Inicial (vazio = primeira letra)"],
  "Tipografía de la inicial": ["Initial font", "Fonte da inicial"],
  "Tamaño de la inicial (mm)": ["Initial size (mm)", "Tamanho da inicial (mm)"],
  "Margen de la base (mm)": ["Base margin (mm)", "Margem da base (mm)"],
  "Grosor de la base (mm)": ["Base thickness (mm)", "Espessura da base (mm)"],
  "Radio de esquinas (mm)": ["Corner radius (mm)", "Raio dos cantos (mm)"],
  "Agujeros para colgar": ["Hanging holes", "Furos para pendurar"],
  "Resaltar partes oscuras en relieve": ["Raise dark parts", "Destacar partes escuras em relevo"],
  "Incluir mango": ["Include handle", "Incluir cabo"],
  "Base y mango": ["Base and handle", "Base e cabo"],
  "Grosor de pared (mm)": ["Wall thickness (mm)", "Espessura da parede (mm)"],
  "Ancho de pestaña (mm)": ["Rim width (mm)", "Largura da aba (mm)"],
  "Grosor de pestaña (mm)": ["Rim thickness (mm)", "Espessura da aba (mm)"],
  "Profundidad del relieve (mm)": ["Relief depth (mm)", "Profundidade do relevo (mm)"],
  "Oscuro = más alto": ["Dark = higher", "Escuro = mais alto"],
  "Alto del marco sobre la base (mm)": ["Frame height above base (mm)", "Altura da moldura sobre a base (mm)"],
  "Altura de capa (mm)": ["Layer height (mm)", "Altura da camada (mm)"],
  "Número de colores": ["Number of colors", "Número de cores"],
  "Color 1 (base, más oscuro)": ["Color 1 (base, darkest)", "Cor 1 (base, mais escura)"],
  "Color 2": ["Color 2", "Cor 2"],
  "Color 3": ["Color 3", "Cor 3"],
  "Color 4": ["Color 4", "Cor 4"],
  "Color 5": ["Color 5", "Cor 5"],
  "Color 6": ["Color 6", "Cor 6"],
  "Tipo de QR": ["QR type", "Tipo de QR"],
  "Enlace": ["Link", "Link"],
  "Número (con código de país)": ["Number (with country code)", "Número (com código do país)"],
  "Mensaje inicial": ["Initial message", "Mensagem inicial"],
  "Nombre de la red": ["Network name", "Nome da rede"],
  "Contraseña": ["Password", "Senha"],
  "Tamaño del QR (mm)": ["QR size (mm)", "Tamanho do QR (mm)"],
  "Margen (módulos)": ["Margin (modules)", "Margem (módulos)"],
  "Texto debajo": ["Text below", "Texto abaixo"],
  "Relieve y base": ["Relief and base", "Relevo e base"],
  "Grosor y luz": ["Thickness and light", "Espessura e luz"],
  "Sello": ["Stamp", "Carimbo"],
  "Cortador": ["Cutter", "Cortador"],
  "Acabado": ["Finish", "Acabamento"],
  "Escala general (%)": ["Overall scale (%)", "Escala geral (%)"],
  "Altura (%)": ["Height (%)", "Altura (%)"],
  "Rotación (°)": ["Rotation (°)", "Rotação (°)"],
  "Espejo (invertir izquierda/derecha)": ["Mirror (flip left/right)", "Espelhar (inverter esquerda/direita)"],
  "Estilo del texto": ["Text style", "Estilo do texto"],
  "Espaciado entre letras (%)": ["Letter spacing (%)", "Espaçamento entre letras (%)"],
  "Interlineado": ["Line spacing", "Entrelinha"],
  "Alineación": ["Alignment", "Alinhamento"],
  "Centro": ["Center", "Centro"],
  "Grosor extra de letra (%)": ["Extra letter weight (%)", "Espessura extra da letra (%)"],
  "Inclinación / itálica (°)": ["Slant / italic (°)", "Inclinação / itálico (°)"],
  "Curvar texto en arco (°)": ["Curve text in an arc (°)", "Curvar texto em arco (°)"],
  "Estilo del relieve": ["Relief style", "Estilo do relevo"],
  "Bisel en los bordes del relieve (mm)": ["Relief edge bevel (mm)", "Chanfro nas bordas do relevo (mm)"],
  "Contorno de color alrededor del relieve (mm)": ["Colored outline around relief (mm)", "Contorno colorido ao redor do relevo (mm)"],
  "Color del contorno": ["Outline color", "Cor do contorno"],
  "Decoración de fondo": ["Background decoration", "Decoração de fundo"],
  "Patrón sobre la base": ["Pattern on the base", "Padrão sobre a base"],
  "Tamaño del patrón (mm)": ["Pattern size (mm)", "Tamanho do padrão (mm)"],
  "Alto del patrón (mm)": ["Pattern height (mm)", "Altura do padrão (mm)"],
  "Separación del borde (mm)": ["Distance from edge (mm)", "Distância da borda (mm)"],
  "Color del patrón": ["Pattern color", "Cor do padrão"],
  "Sin patrón": ["No pattern", "Sem padrão"],
  "Puntos": ["Dots", "Pontos"],
  "Lunares": ["Polka dots", "Bolinhas"],
  "Rayas diagonales": ["Diagonal stripes", "Listras diagonais"],
  "Cuadrícula": ["Grid", "Grade"],
  "Ondas": ["Waves", "Ondas"],
  "Panal": ["Honeycomb", "Colmeia"],
  "Estrellitas": ["Little stars", "Estrelinhas"],
  "Corazones": ["Hearts", "Corações"],
  "Confeti": ["Confetti", "Confete"],
  "Contorno del texto": ["Text outline", "Contorno do texto"],
  "Rectángulo redondeado": ["Rounded rectangle", "Retângulo arredondado"],
  "Óvalo": ["Oval", "Oval"],
  "Hexágono": ["Hexagon", "Hexágono"],
  "Escudo": ["Shield", "Escudo"],
  "Nube": ["Cloud", "Nuvem"],
  "Insignia ondulada": ["Scalloped badge", "Insígnia ondulada"],
  "Etiqueta": ["Tag", "Etiqueta"],
  "Forma de la base": ["Base shape", "Forma da base"],
  "Forma de la placa": ["Plate shape", "Forma da placa"],
  "Subtítulo (opcional)": ["Subtitle (optional)", "Subtítulo (opcional)"],
  "Tipografía del subtítulo": ["Subtitle font", "Fonte do subtítulo"],
  "Tamaño del subtítulo (mm)": ["Subtitle size (mm)", "Tamanho do subtítulo (mm)"],
  "Imagen del adorno (silueta oscura o PNG)": ["Ornament image (dark silhouette or PNG)", "Imagem do enfeite (silhueta escura ou PNG)"],
  "Imagen propia": ["Your own image", "Imagem própria"],
  "Tamaño del adorno (× letra)": ["Ornament size (× letter)", "Tamanho do enfeite (× letra)"],
  "Estilo de los cuadritos": ["Module style", "Estilo dos módulos"],
  "Cuadrados": ["Squares", "Quadrados"],
  "Redondeados": ["Rounded", "Arredondados"],
  "Ícono en el centro": ["Center icon", "Ícone no centro"],
  "Tipo de dado": ["Die type", "Tipo de dado"],
  "Paleta": ["Palette", "Paleta"],
  "Automática": ["Automatic", "Automática"],
  "Mis filamentos cargados": ["My loaded filaments", "Meus filamentos carregados"],
  "Forma del píxel": ["Pixel shape", "Forma do pixel"],
  "Cuadrado": ["Square", "Quadrado"],
  "Redondo": ["Round", "Redondo"],
  "Soporte para pararla": ["Stand to display it", "Suporte para ficar em pé"],
  "Boca superior (% del diámetro)": ["Top opening (% of diameter)", "Abertura superior (% do diâmetro)"],
  "Perfil": ["Profile", "Perfil"],
  "Personalizado": ["Custom", "Personalizado"],
  "Botella": ["Bottle", "Garrafa"],
  "Copa": ["Goblet", "Taça"],
  "Bol / cuenco": ["Bowl", "Tigela"],
  "Cilindro": ["Cylinder", "Cilindro"],
  "Tulipán": ["Tulip", "Tulipa"],
  "Ánfora": ["Amphora", "Ânfora"],
  "Textura": ["Texture", "Textura"],
  "Espiral": ["Spiral", "Espiral"],
  "Burbujas": ["Bubbles", "Bolhas"],
  "Anillos": ["Rings", "Anéis"],
  "Escamas": ["Scales", "Escamas"],
  "Diamantes": ["Diamonds", "Diamantes"],
  "Relieve de la textura (mm)": ["Texture depth (mm)", "Relevo da textura (mm)"],
  "Tamaño de la textura (mm)": ["Texture size (mm)", "Tamanho da textura (mm)"],
  "Sello marcador interior (marca el dibujo en la masa)": ["Inner embosser (marks the design in the dough)", "Carimbo interno (marca o desenho na massa)"],
  "Alto de las líneas del marcador (mm)": ["Embosser line height (mm)", "Altura das linhas do carimbo (mm)"],
  "Cuello": ["Collar", "Gola"],
  "En V": ["V-neck", "Em V"],
  "Diseño de la camiseta": ["Jersey design", "Design da camisa"],
  "Liso": ["Plain", "Liso"],
  "Rayas verticales": ["Vertical stripes", "Listras verticais"],
  "Rayas horizontales": ["Horizontal stripes", "Listras horizontais"],
  "Banda diagonal": ["Diagonal band", "Faixa diagonal"],
  "Mitad y mitad": ["Half and half", "Metade e metade"],
  "Franja en el pecho": ["Chest band", "Faixa no peito"],
  "Ancho de las rayas (mm)": ["Stripe width (mm)", "Largura das listras (mm)"],
  "Color del diseño": ["Design color", "Cor do design"],
  "Forma del cielo": ["Sky shape", "Forma do céu"],
  "Cuadrícula de coordenadas": ["Coordinate grid", "Grade de coordenadas"],
  "Ramas de laurel": ["Laurel branches", "Ramos de louro"],
  "Divisiones a lo ancho": ["Width dividers", "Divisões na largura"],
  "Divisiones a lo largo": ["Length dividers", "Divisões no comprimento"],
  "Contorno de color": ["Colored outline", "Contorno colorido"],
  "Decoración": ["Decoration", "Decoração"],
  "Diseño": ["Design", "Design"],
  'Elige una herramienta, personaliza en vivo y descarga el STL para tu laminador (Bambu Studio, Orca, Prusa, Cura…). Todo se genera en tu navegador.': ['Pick a tool, customize it live and download the file for your slicer (Bambu Studio, Orca, Prusa, Cura…). Everything runs in your browser.', 'Escolha uma ferramenta, personalize ao vivo e baixe o arquivo para seu fatiador (Bambu Studio, Orca, Prusa, Cura…). Tudo roda no navegador.'],
  'Negocio ▾': ['Business ▾', 'Negócio ▾'], '💲 Cotizador': ['💲 Pricing', '💲 Orçamento'], '📋 Pedidos': ['📋 Orders', '📋 Pedidos'], '🗓️ Planificador': ['🗓️ Planner', '🗓️ Planejador'], '📊 Estadísticas': ['📊 Stats', '📊 Estatísticas'], '🛍️ Catálogo y tienda': ['🛍️ Catalog & shop', '🛍️ Catálogo e loja'], '🧵 Filamentos': ['🧵 Filaments', '🧵 Filamentos'],
  'Herramientas': ['Tools', 'Ferramentas'], 'Cotizador': ['Pricing', 'Orçamento'], 'Pedidos': ['Orders', 'Pedidos'], 'Catálogo': ['Catalog', 'Catálogo'], 'Filamentos': ['Filaments', 'Filamentos'], 'Ajustes': ['Settings', 'Ajustes'], 'Estadísticas': ['Stats', 'Estatísticas'], 'Planificador': ['Planner', 'Planejador'],
  'Crea modelos listos para imprimir': ['Create print-ready models', 'Crie modelos prontos para imprimir'], 'Diseña tu producto personalizado': ['Design your custom product', 'Crie seu produto personalizado'],
  'Todas': ['All', 'Todas'], 'Litofanías y luz': ['Lithophanes & light', 'Litofanias e luz'], 'Nombres y texto': ['Names & text', 'Nomes e texto'], 'De imagen a 3D': ['Image to 3D', 'Imagem para 3D'], 'Organización': ['Organization', 'Organização'], 'Hogar y deco': ['Home & decor', 'Casa e decoração'], 'Juegos': ['Games', 'Jogos'], 'Negocio': ['Business', 'Negócio'],
  'Nuevo': ['New', 'Novo'], 'Popular': ['Popular', 'Popular'], '🎨 Multicolor': ['🎨 Multicolor', '🎨 Multicor'],
  '⬇ STL': ['⬇ STL', '⬇ STL'], '⬇ 3MF multicolor': ['⬇ Multicolor 3MF', '⬇ 3MF multicor'], '💲 Cotizar': ['💲 Price', '💲 Orçar'], '＋ Catálogo': ['＋ Catalog', '＋ Catálogo'], '🗂 Piezas (ZIP)': ['🗂 Parts (ZIP)', '🗂 Peças (ZIP)'], '⤢ Centrar': ['⤢ Fit', '⤢ Centralizar'], '📷 Foto': ['📷 Photo', '📷 Foto'],
  '💬 Pedir por WhatsApp': ['💬 Order on WhatsApp', '💬 Pedir pelo WhatsApp'], '🔗 Compartir': ['🔗 Share', '🔗 Compartilhar'], 'Restablecer': ['Reset', 'Restaurar'], '💾 Guardar': ['💾 Save', '💾 Salvar'], '📂 Mis diseños': ['📂 My designs', '📂 Meus designs'],
  'Piezas': ['Parts', 'Peças'], 'Generando…': ['Generating…', 'Gerando…'], 'Capas': ['Layers', 'Camadas'], '✅ Listo para imprimir': ['✅ Ready to print', '✅ Pronto para imprimir'],
  'Contenido': ['Content', 'Conteúdo'], 'Texto': ['Text', 'Texto'], 'Imagen': ['Image', 'Imagem'], 'Foto': ['Photo', 'Foto'], 'Tipografía': ['Font', 'Fonte'], 'Colores': ['Colors', 'Cores'], 'Color': ['Color', 'Cor'], 'Base': ['Base', 'Base'], 'Relieve': ['Relief', 'Relevo'], 'Forma': ['Shape', 'Forma'], 'Adorno': ['Ornament', 'Enfeite'], 'Posición del adorno': ['Ornament position', 'Posição do enfeite'],
  'Tamaño de letra (mm)': ['Letter size (mm)', 'Tamanho da letra (mm)'], 'Ancho (mm)': ['Width (mm)', 'Largura (mm)'], 'Alto (mm)': ['Height (mm)', 'Altura (mm)'], 'Grosor (mm)': ['Thickness (mm)', 'Espessura (mm)'], 'Grosor base (mm)': ['Base thickness (mm)', 'Espessura da base (mm)'], 'Relieve (mm)': ['Relief (mm)', 'Relevo (mm)'], 'Diámetro (mm)': ['Diameter (mm)', 'Diâmetro (mm)'], 'Borde (mm)': ['Border (mm)', 'Borda (mm)'], 'Margen (mm)': ['Margin (mm)', 'Margem (mm)'], 'Pared (mm)': ['Wall (mm)', 'Parede (mm)'], 'Piso (mm)': ['Floor (mm)', 'Piso (mm)'],
  'Izquierda': ['Left', 'Esquerda'], 'Derecha': ['Right', 'Direita'], 'Ambos lados': ['Both sides', 'Ambos os lados'], 'Arriba': ['Top', 'Acima'], 'Sin adorno': ['No ornament', 'Sem enfeite'], 'Corazón': ['Heart', 'Coração'], 'Estrella': ['Star', 'Estrela'], 'Círculo': ['Circle', 'Círculo'], 'Rectángulo': ['Rectangle', 'Retângulo'], 'Contorno': ['Outline', 'Contorno'], 'Placa': ['Plate', 'Placa'], 'Ninguna': ['None', 'Nenhuma'],
  'Argolla': ['Ring', 'Argola'], 'Sin argolla': ['No ring', 'Sem argola'], 'Letras': ['Letters', 'Letras'], 'Nombre': ['Name', 'Nome'], 'Inicial': ['Initial', 'Inicial'], 'Estilo': ['Style', 'Estilo'], 'Solo nombre': ['Name only', 'Só nome'], 'Inicial + nombre': ['Initial + name', 'Inicial + nome'],
  'Arrastra o elige una imagen': ['Drag or choose an image', 'Arraste ou escolha uma imagem'], 'Sube una imagen para empezar': ['Upload an image to start', 'Envie uma imagem para começar'],
  'Buscar herramienta…': ['Search tool…', 'Buscar ferramenta…'], 'Elige un producto, personalízalo y mira el precio al instante.': ['Pick a product, customize it and see the price instantly.', 'Escolha um produto, personalize e veja o preço na hora.'],
};
function langIdx() { return { en: 0, pt: 1 }[Settings.lang] ?? -1; }
const origText = new WeakMap();
function trNode(n, li) {
  if (n.nodeType === 3) { const raw = origText.has(n) ? origText.get(n) : n.nodeValue, k = raw.trim(); if (!k) return; const t = I18N[k] || I18N_DICT[k]; if (!origText.has(n) && t) origText.set(n, raw); if (origText.has(n)) n.nodeValue = li < 0 || !t ? raw : raw.replace(k, t[li]); return; }
  if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|CANVAS|SVG)$/.test(n.nodeName)) return;
  if (n.placeholder && (I18N[n.dataset.ph0 || n.placeholder])) { n.dataset.ph0 = n.dataset.ph0 || n.placeholder; n.placeholder = li < 0 ? n.dataset.ph0 : I18N[n.dataset.ph0][li]; }
  for (const c of n.childNodes) trNode(c, li);
}
const I18N_DICT = {}; for (const t of TOOLS) { const v = I18N_TOOLS[t.id]; if (v) { I18N_DICT[t.name] = [v[0], v[2]]; I18N_DICT[t.desc] = [v[1], v[3]]; } }
let trBusy = false; function translateAll() { if (trBusy) return; trBusy = true; trNode(document.body, langIdx()); document.documentElement.lang = Settings.lang || 'es'; trBusy = false; }
new MutationObserver(() => { if (Settings.lang && Settings.lang !== 'es') { clearTimeout(translateAll._t); translateAll._t = setTimeout(translateAll, 30); } }).observe(document.body, { childList: true, subtree: true });
$('#langSel').addEventListener('change', e => { Settings.lang = e.target.value; if (!CUSTOMER) saveSettings(); translateAll(); });
