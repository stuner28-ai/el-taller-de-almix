
/* ============================== PEDIDOS ONLINE (buzón en Supabase) ============================== */
/* El cliente envía su pedido (datos, diseño, foto del modelo e imagen) al buzón del taller.
   El buzón público es el hash del código secreto: solo quien tiene el código puede leerlo. */
async function sha32(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); }
function ensureSyncCode() { const s = sync(); if (s.code && s.code.length >= 24) return s.code; const code = (uid() + uid() + uid() + uid()).slice(0, 32); store.set('sync', { ...s, code }); return code; }
async function inboxCall(fn, body, url, key) {
  const s = sync(), U = url || s.url || SYNC_DEFAULT.url, K = key || s.key || SYNC_DEFAULT.key;
  const r = await fetch(U.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { let m = r.status; try { m = (await r.json()).message || m; } catch (e) { } throw new Error('Buzón: ' + m); } const t = await r.text(); return t ? JSON.parse(t) : null;
}
/* ---- Cliente ---- */
async function clientInfo() {
  const saved = store.get('clienteDatos') || {};
  const r = await formDialog('Tus datos para el pedido', [{ k: 'nombre', label: 'Tu nombre', req: true, v: saved.nombre || '' }, { k: 'tel', label: 'Tu WhatsApp', v: saved.tel || '' }, { k: 'notas', label: 'Comentarios (colores, fecha, cantidad…)', t: 'area', v: '' }]);
  if (r) store.set('clienteDatos', { nombre: r.nombre, tel: r.tel }); return r;
}
async function sendToInbox(info) {
  if (!CUSTOMER || !CUSTOMER.ib) return false;
  const sz = new THREE.Box3().setFromObject(Viewer.group).getSize(new THREE.Vector3()), e = estimate(), imgF = S.tool.params.find(f => f.t === 'img' && (!f.if || f.if(S.state)) && S.images[S.tool.id + '.' + f.k]);
  const key = batchKey(S.tool), det = key ? String(S.state[key] || '').replace(/\n/g, ' ') : '';
  const data = { cliente: info.nombre, contacto: info.tel, notas: info.notas, tool: S.tool.id, producto: S.tool.name + (det ? ' · ' + det : ''), precio: clientPrice(e), medidas: `${sz.x.toFixed(0)} × ${sz.y.toFixed(0)} × ${sz.z.toFixed(0)} mm`,
    diseno: location.origin + location.pathname + '#/d/' + S.tool.id + '/' + packJSON(designState()), thumb: await resizeImage(Viewer.shot(), 320), img: imgF ? await resizeImage(S.state[imgF.k].toDataURL ? S.state[imgF.k].toDataURL('image/png') : imgToData(S.state[imgF.k]), 1000) : null, fecha: new Date().toISOString() };
  await inboxCall('almix_inbox_send', { p_inbox: CUSTOMER.ib, p_data: data }, CUSTOMER.su, CUSTOMER.sk); return true;
}
/* ---- Dueño ---- */
async function inboxList() { const code = sync().code; if (!code) return []; return (await inboxCall('almix_inbox_list', { p_secret: code })) || []; }
async function refreshInboxBadge() { const b = $('#oInbox'); if (!b) return; try { const l = await inboxList(); b.textContent = `📥 Pedidos online${l.length ? ' (' + l.length + ')' : ''}`; b.classList.toggle('acc', l.length > 0); b.classList.toggle('ghost', !l.length); } catch (e) { b.textContent = '📥 Pedidos online'; } }
async function openInbox() {
  const d = $('#formDlg'); $('#formTitle').textContent = 'Pedidos online'; $('#formBody').innerHTML = '<p class="note">Cargando…</p>'; d.returnValue = ''; d.onclose = null; d.showModal();
  let list = []; try { list = await inboxList(); } catch (e) { $('#formBody').innerHTML = `<p class="note">${esc(e.message)}</p>`; return; }
  const code = sync().code;
  $('#formBody').innerHTML = !list.length ? '<p class="note">Todavía no llegaron pedidos desde tu enlace para clientes. Cuando un cliente pida, aparece acá con su diseño y su imagen.</p>' :
    list.map(r => { const o = r.data || {}; if (o.tipo === 'resena') return resenaCard(r); if (o.tipo === 'especial') return especialCard(r); return `<div class="box" style="margin:8px 0;padding:10px;display:flex;gap:10px;align-items:flex-start">${o.thumb ? `<img src="${o.thumb}" style="width:72px;height:72px;object-fit:cover;border-radius:10px;flex:none">` : ''}
      <div style="flex:1;min-width:0"><b>${esc(o.cliente || 'Cliente')}</b> <small style="color:var(--muted)">${new Date(r.created_at).toLocaleString('es')}</small><br><small>${esc(o.producto || '')} · ${esc(o.medidas || '')}</small><br><b style="color:var(--accent)">${money(o.precio)}</b>${o.contacto ? ` · <small>${esc(o.contacto)}</small>` : ''}${o.notas ? `<br><small style="color:var(--muted)">${esc(o.notas)}</small>` : ''}${o.items ? `<div style="margin-top:6px">${o.nro ? `<small><b>Pedido ${esc(o.nro)}</b>${o.email ? ' · ' + esc(o.email) : ''}${o.entrega ? ' · ' + esc(o.entrega) : ''}${o.pct ? ` · descuento ${o.pct} %` : ''}${o.cupon ? ` · código ${esc(o.cupon)}` : ''}${o.envio ? ` · envío ${money(o.envio)}` : ''}${o.sena ? ` · seña ${money(o.sena)}` : ''}</small>` : ''}${o.items.map(i => `<div style="display:flex;gap:6px;align-items:center;margin-top:4px">${i.thumb ? `<img src="${i.thumb}" style="width:34px;height:34px;border-radius:6px;object-fit:cover">` : ''}<small style="flex:1">${i.cant} × ${esc(i.producto)}</small><small><b>${money(i.total)}</b></small>${i.archivo ? `<a href="${i.archivo}" download="${esc(i.archivoNombre || 'pieza.3mf')}" style="font-size:12px" title="Archivo que armó el cliente">⬇ 3MF</a>` : i.diseno ? `<a href="${esc(i.diseno.split(' ')[0])}" target="_blank" style="font-size:12px">🔗</a>` : ''}</div>`).join('')}</div>` : ''}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn acc sm" data-iadd="${r.id}">✅ Aceptar pedido</button>${o.diseno ? `<a class="btn ghost sm" href="${esc(o.diseno)}" target="_blank">🔗 Ver diseño</a>` : ''}${o.img ? `<button type="button" class="btn ghost sm" data-iimg="${r.id}">⬇ Imagen del cliente</button>` : ''}<button type="button" class="btn ghost sm" data-idel="${r.id}">🗑</button></div></div></div>`; }).join('');
  $('#formBody').onclick = async e => {
    if (await resenaClick(e, list, code, d)) return;
    if (await especialClick(e, list, code, d)) return;
    const add = e.target.closest('[data-iadd]'), img = e.target.closest('[data-iimg]'), del = e.target.closest('[data-idel]'); if (!add && !img && !del) return; e.preventDefault();
    const id = +(add || img || del).dataset[add ? 'iadd' : img ? 'iimg' : 'idel'], row = list.find(x => x.id === id), o = row.data || {};
    if (img) { const a = document.createElement('a'); a.href = o.img; a.download = `imagen_${slug(o.cliente || 'cliente')}.jpg`; a.click(); return; }
    const added = [];
    if (add && o.items) { const orders = store.get('orders') || [], f = o.subtotal ? ((+o.total || 0) - (+o.envio || 0)) / o.subtotal : 1 - (+o.pct || 0) / 100; for (const it of o.items) { const oid = uid(); added.push(oid); if (it.img) await IDB.set('img:' + oid, it.img); if (it.archivo) await IDB.set('archivo:' + oid, { n: it.archivoNombre || 'pieza.3mf', d: it.archivo }); orders.push({ archivo: it.archivo ? (it.archivoNombre || 'pieza.3mf') : '', id: oid, hasImg: !!it.img, creado: today(), cliente: o.cliente || 'Cliente', contacto: o.contacto || '', producto: it.producto || '', cant: it.cant || 1, precio: Math.round((+it.total || 0) * f), sena: 0, estado: 'pendiente', entrega: '', notas: [o.nro ? 'Pedido ' + o.nro : '', o.email, o.entrega, o.envio ? 'Envío ' + money(o.envio) : '', o.cupon ? 'Código ' + o.cupon : '', o.sena ? 'Seña ' + money(o.sena) : '', o.notas].filter(Boolean).join(' · '), diseno: it.diseno || '', thumb: it.thumb || '' }); } if (!saveList('orders', orders)) return;  gcRedeem(o); logOnline(o); }
    else if (add) { const orders = store.get('orders') || [], oid = uid(); added.push(oid); if (o.img) await IDB.set('img:' + oid, o.img); orders.push({ id: oid, hasImg: !!o.img, creado: today(), cliente: o.cliente || 'Cliente', contacto: o.contacto || '', producto: o.producto || '', cant: 1, precio: +o.precio || 0, sena: 0, estado: 'pendiente', entrega: '', notas: o.notas || '', diseno: o.diseno || '', thumb: o.thumb || '' }); if (!saveList('orders', orders)) return; logOnline(o); }
    if (add || del) { if (del && !confirm('¿Borrar este pedido online?')) return; try { await inboxCall('almix_inbox_delete', { p_secret: code, p_id: id }); } catch (er) { } toast(add ? 'Agregado a tus pedidos ✔' : 'Pedido online borrado'); d.close(); if (location.hash === '#/orders') renderOrders(); if (add && added.length) setTimeout(() => acceptOrder(added, o), 150); }
  };
}

/* ============================== AYUDA ============================== */
const TOUR = [
  ['👋 ¡Bienvenido a tu taller!', 'Acá creas modelos listos para imprimir y manejas tu emprendimiento. Te muestro lo básico en 4 pasos.'],
  ['1 · Elige una herramienta', 'Toca cualquier tarjeta del inicio: llaveros, letreros, litofanías, QR, organizadores y más. Marca con ☆ las que más uses.'],
  ['2 · Personaliza y mira en 3D', 'Cambia textos, tipografías, colores y medidas a la izquierda. Arriba tienes "Diseños listos" para arrancar en un clic. El modelo se actualiza al instante.'],
  ['3 · Descarga para imprimir', 'Elige tu impresora arriba del visor. "⬇ 3MF" trae las piezas con sus colores y la configuración de impresión recomendada. Revisa el ✅ antes de imprimir.'],
  ['4 · Tu negocio', 'En "Negocio" tienes cotizador, pedidos, catálogo, filamentos, estadísticas y el enlace para que tus clientes diseñen y te pidan solos.'],
];
function openTour(i = 0) {
  const d = $('#formDlg'); $('#formTitle').textContent = TOUR[i][0];
  $('#formBody').innerHTML = `<p style="font-size:15px;line-height:1.6">${TOUR[i][1]}</p><div style="display:flex;gap:6px;justify-content:center;margin:10px 0">${TOUR.map((_, k) => `<span style="width:8px;height:8px;border-radius:50%;background:${k === i ? 'var(--accent)' : 'var(--line)'}"></span>`).join('')}</div>
    <div style="display:flex;gap:8px;justify-content:space-between"><button type="button" class="btn ghost" id="tSkip">Saltar</button><button type="button" class="btn acc" id="tNext">${i < TOUR.length - 1 ? 'Siguiente →' : '¡Empezar!'}</button></div>`;
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => { d.querySelector('.df').classList.remove('hidden'); store.set('tourDone', true); };
  if (!d.open) d.showModal();
  const end = () => { d.querySelector('.df').classList.remove('hidden'); store.set('tourDone', true); d.close(); };
  $('#tSkip').onclick = end; $('#tNext').onclick = () => { if (i < TOUR.length - 1) openTour(i + 1); else end(); };
}
function openToolHelp() {
  const t = S.tool, c = printCfg(), d = $('#formDlg'); $('#formTitle').textContent = '❓ ' + t.name;
  $('#formBody').innerHTML = `<p>${esc(t.desc)}</p><div class="hdr">Cómo usarla</div><ol style="padding-left:18px;line-height:1.7;margin:0">
    ${t.presets ? '<li>Elige un <b>diseño listo</b> o empieza desde cero.</li>' : ''}<li>Cambia las opciones de la izquierda; las secciones con ▸ se abren con un toque.</li>
    ${t.params.some(f => f.t === 'img') ? '<li>Sube tu imagen y usa <b>✏️ Editar imagen</b> para recortarla o agregarle texto.</li>' : ''}<li>Revisa el <b>✅</b> de arriba del visor y la barra <b>Capas</b> para ver cómo se imprime.</li>
    <li>Descarga el <b>3MF</b> (colores y configuración incluidos) o el <b>STL</b>.</li>${batchKey(t) ? '<li>¿Muchos nombres? Usa <b>📦 Lote</b>.</li>' : ''}</ol>
    <div class="hdr">Para imprimir</div><p class="note" style="font-size:13px">Capa ${c.layer.toFixed(2)} mm · ${c.walls} paredes · relleno ${c.infill} %${c.support ? ' · soportes en árbol' : ''}${c.spiral ? ' · modo jarrón' : ''} · ${esc(c.material)}</p>
    ${c.tips.length ? `<ul style="padding-left:18px;margin:0;line-height:1.6">${c.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${S.out?.note ? `<p class="note" style="margin-top:8px">💡 ${esc(S.out.note)}</p>` : ''}`;
  d.querySelector('.df').classList.add('hidden'); d.returnValue = ''; d.onclose = () => d.querySelector('.df').classList.remove('hidden'); d.showModal();
  $('#formBody').insertAdjacentHTML('beforeend', '<div style="text-align:right;margin-top:10px"><button type="button" class="btn acc" id="hOk">Entendido</button></div>'); $('#hOk').onclick = () => { d.querySelector('.df').classList.remove('hidden'); d.close(); };
}
$('#bHelp').addEventListener('click', openToolHelp);
$('#ddBiz').closest('.dd').querySelector('.ddm').insertAdjacentHTML('beforeend', '<button class="navbtn" id="navTour">❓ Cómo usar</button>');
$('#navTour').addEventListener('click', () => { $('#dd').classList.remove('open'); openTour(0); });
