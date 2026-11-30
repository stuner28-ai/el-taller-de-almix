
/* ============================== FICHA ONLINE DE LA MEDALLA DE IDENTIFICACIÓN ============================== */
/* La ficha se guarda en Supabase con un token (va en el QR) y una clave que queda en este navegador para poder editarla. */
function fichaContacts(s) {
  return String(s || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/(\+?[\d][\d\s().-]{6,})\s*$/); return m ? { n: l.slice(0, m.index).replace(/[:\-–]\s*$/, '').trim(), t: m[1].replace(/\D/g, '') } : { n: l, t: '' }; });
}
async function fichaData(st) {
  let foto = null; const img = st.fFoto; if (img) { try { foto = await resizeImage(img.toDataURL ? img.toDataURL('image/jpeg', 0.85) : imgToData(img), 220); } catch (e) { } }
  return { n: st.fNombre || st.nombre || '', notas: st.fNotas || '', c: fichaContacts(st.fContactos).slice(0, 5), dir: st.fDir || '', med: st.fMed || '', foto, marca: Settings.brand, v: 1 };
}
async function fichaInbox() { if (CUSTOMER) { if (!CUSTOMER.ib) throw new Error('Este enlace no permite publicar fichas: pide uno nuevo al taller'); return CUSTOMER.ib; } return sha32(ensureSyncCode()); }
async function fichaPublish() {
  const c = fichaCur(), data = await fichaData(S.state); if (!data.c.some(x => x.t)) throw new Error('Carga al menos un familiar con teléfono');
  await inboxCall('almix_ficha_put', { p_inbox: await fichaInbox(), p_token: c.token, p_key: c.key, p_data: data }, CUSTOMER?.su, CUSTOMER?.sk);
  const pub = store.get('fichaPub') || {}; pub[c.token] = JSON.stringify({ ...data, foto: !!data.foto }); store.set('fichaPub', pub);
}
async function fichaStatus() {
  const el = $('#fichaSt'); if (!el || !S.tool || S.tool.id !== 'medallaid') return; const c = fichaCur(), pub = (store.get('fichaPub') || {})[c.token];
  if (!pub) { el.innerHTML = '<b style="color:#e63946">Ficha sin publicar.</b>'; return; }
  const d = await fichaData(S.state); el.innerHTML = pub === JSON.stringify({ ...d, foto: !!d.foto }) ? '<b style="color:#2a9d8f">✔ Ficha publicada y al día.</b>' : '<b style="color:#e9a23b">Hay cambios sin publicar.</b>';
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ficha]'); if (!b) return; e.preventDefault(); const a = b.dataset.ficha;
  if (a === 'ver') { window.open(fichaURL(fichaCur().token), '_blank'); return; }
  if (a === 'nueva') { if (!confirm('¿Empezar una ficha nueva? La anterior sigue funcionando con su medalla ya impresa.')) return; store.set('fichaCur', null); fichaCur(); rebuild(true); setTimeout(fichaStatus, 600); toast('Ficha nueva creada: el QR cambió'); return; }
  if (a === 'pub') { b.disabled = true; try { await fichaPublish(); toast('Ficha publicada ✔'); } catch (er) { toast(er.message, true); } finally { b.disabled = false; fichaStatus(); } }
});
const _rebuildFicha = rebuild; rebuild = function (now) { _rebuildFicha(now); if (S.tool && S.tool.id === 'medallaid') setTimeout(fichaStatus, 700); };

/* ---- Página pública que se abre al escanear ---- */
async function renderFicha(token) {
  document.body.classList.add('trkview'); const el = $('#ficha');
  el.innerHTML = '<div class="box" style="max-width:560px;margin:30px auto;text-align:center"><p class="note">Cargando…</p></div>';
  let r = null; try { r = await inboxCall('almix_ficha_get', { p_token: token }); } catch (e) { }
  if (!r || !r.data) { el.innerHTML = '<div class="box" style="max-width:560px;margin:30px auto;text-align:center"><h2>Ficha no encontrada</h2><p class="note">Esta ficha todavía no se publicó o fue dada de baja.</p></div>'; return; }
  const d = r.data, first = (d.c || []).find(c => c.t), nombre = esc(d.n || 'esta persona');
  const waMsg = loc => `Hola, encontré a ${d.n || 'tu familiar'}${loc ? '. Estamos acá: ' + loc : '.'} Te escribo desde su medalla.`;
  el.innerHTML = `<div style="max-width:560px;margin:18px auto;padding:0 12px">
    <div class="box" style="text-align:center;border:3px solid #e63946">
      ${d.foto ? `<img src="${d.foto}" alt="" style="width:120px;height:120px;object-fit:cover;border-radius:50%;margin:4px auto 8px;display:block">` : ''}
      <p style="margin:0;font-size:15px;color:var(--muted)">Hola, me llamo</p><h1 style="margin:2px 0 10px;font-size:32px">${nombre}</h1>
      ${d.notas ? `<p style="font-size:18px;line-height:1.5;margin:0 0 6px">${esc(d.notas)}</p>` : ''}
    </div>
    ${first ? `<button type="button" class="btn acc" id="fLoc" style="width:100%;font-size:18px;padding:16px;margin:12px 0 4px;background:#25d366;border-color:#25d366">📍 Avisar a la familia con mi ubicación</button><p class="note" style="text-align:center;margin:0 0 10px">Se abre WhatsApp con un mensaje y el lugar donde estamos.</p>` : ''}
    <div class="box"><h3 style="margin-top:0">Por favor, avisá a mi familia</h3>${(d.c || []).map(c => `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:10px 0"><b style="flex:1;min-width:140px;font-size:16px">${esc(c.n || 'Familiar')}</b>${c.t ? `<a class="btn acc sm" href="tel:+${c.t}">📞 Llamar</a><a class="btn ghost sm" target="_blank" href="https://wa.me/${c.t}?text=${encodeURIComponent(waMsg(''))}">💬 WhatsApp</a>` : ''}</div>`).join('')}</div>
    ${d.dir ? `<div class="box"><h3 style="margin-top:0">🏠 Vivo en</h3><p style="font-size:16px;margin:0">${esc(d.dir)}</p></div>` : ''}
    ${d.med ? `<div class="box"><h3 style="margin-top:0">🩺 Salud</h3><p style="font-size:16px;margin:0;white-space:pre-line">${esc(d.med)}</p></div>` : ''}
    <p class="note" style="text-align:center">Si la persona está en peligro, llamá al 911. · Ficha creada con ${esc(d.marca || 'El taller de Almix')}</p></div>`;
  if (first) $('#fLoc').onclick = () => {
    const go = loc => { location.href = `https://wa.me/${first.t}?text=${encodeURIComponent(waMsg(loc))}`; };
    if (!navigator.geolocation) return go('');
    $('#fLoc').textContent = 'Buscando la ubicación…';
    navigator.geolocation.getCurrentPosition(pos => go(`https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`), () => go(''), { enableHighAccuracy: true, timeout: 9000 });
  };
}
