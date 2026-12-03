/* ============================== ORDEN DEL TALLER ==============================
   1) Filamentos en un solo lugar: «🧵 Filamentos» abre Administración → Filamentos (con el aviso de poco stock y si alcanza).
   2) Menú a tu medida: elegís qué secciones del menú Negocio se ven (también en el Inicio).
   3) Espacio del navegador: cuánto ocupan los datos y las fotos del catálogo, y «Optimizar fotos» para achicarlas. */

/* ---------- 1) Filamentos ---------- */
renderSpools = function () { location.replace('#/admin/filamentos'); };
const _ordAdmin = renderAdmin;
renderAdmin = function (tab) {
  _ordAdmin(tab);
  if (tab !== 'filamentos') return; const B = $('#admBody'); if (!B) return;
  const al = store.get('spoolAlert') ?? 150;
  B.insertAdjacentHTML('afterbegin', `${typeof mjFilBox === 'function' ? mjFilBox() : ''}<div class="ord-al note">Avisarme cuando a un carrete le queden menos de <input type="number" min="0" step="10" value="${al}" id="ordAl"> g (pasa a la lista de compras).</div>`);
  $('#ordAl').onchange = e => { store.set('spoolAlert', Math.max(0, +e.target.value || 0)); renderAdmin('filamentos'); };
};

/* ---------- 2) Menú a tu medida ---------- */
const menuOculto = () => new Set(store.get('menuOculto') || []);
const menuClave = b => b.dataset.go || b.id;
function menuAplicar() {
  const oc = menuOculto();
  document.querySelectorAll('#dd .ddm .navbtn').forEach(b => { const k = menuClave(b); if (k && k !== 'ordMenu') b.classList.toggle('ord-oc', oc.has(k)); });
  // grupos del menú (etapas del recorrido) que quedaron sin nada visible
  document.querySelectorAll('#dd .ddm .ddg').forEach(g => g.classList.toggle('ord-oc', ![...g.querySelectorAll('.navbtn')].some(b => !b.classList.contains('ord-oc'))));
}
function menuElegir() {
  let d = $('#ordMenuDlg'); if (!d) { document.body.insertAdjacentHTML('beforeend', '<dialog id="ordMenuDlg" class="b3dlg mldlg"></dialog>'); d = $('#ordMenuDlg'); }
  const oc = menuOculto(), items = [...document.querySelectorAll('#dd .ddm .navbtn')].filter(b => menuClave(b) && b.id !== 'ordMenu');
  d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 2px">☰ Mi menú</h3><p class="note" style="margin:0 0 10px">Destildá lo que no usás: deja de verse en el menú Negocio y en el Inicio. No se borra nada y lo volvés a mostrar cuando quieras.</p>
    <div class="ord-list">${items.map(b => `<label class="chk"><input type="checkbox" data-mk="${esc(menuClave(b))}"${oc.has(menuClave(b)) ? '' : ' checked'}> ${esc(b.textContent.trim())}</label>`).join('')}</div>
    <div class="b3cbtn"><button type="button" class="btn ghost sm" data-mtodo>Mostrar todo</button><button class="btn acc sm">Listo</button></div></form>`;
  d.onchange = e => { const k = e.target.dataset.mk; if (!k) return; const s = menuOculto(); if (e.target.checked) s.delete(k); else s.add(k); store.set('menuOculto', [...s]); menuAplicar(); };
  d.onclick = e => { if (e.target.closest('[data-mtodo]')) { store.set('menuOculto', []); menuAplicar(); menuElegir(); } };
  d.onclose = () => { if (location.hash === '#/inicio') renderInicio(); };
  if (!d.open) d.showModal();
}
(function menuIniciar() {
  const m = document.querySelector('#dd .ddm'); if (!m) return;
  if (!$('#ordMenu')) m.insertAdjacentHTML('beforeend', '<button class="navbtn" id="ordMenu" type="button">☰ Elegir qué se ve</button>');
  $('#ordMenu').onclick = e => { e.stopPropagation(); $('#dd').classList.remove('open'); menuElegir(); };
  menuAplicar(); setTimeout(menuAplicar, 0); // después de que el recorrido ordene el menú
})();
const _ordInicio = renderInicio;
renderInicio = function () {
  _ordInicio(); const oc = menuOculto(); if (!oc.size) return;
  document.querySelectorAll('#inicio .in-link[data-in]').forEach(a => { if (oc.has(a.dataset.in)) a.remove(); });
};

/* ---------- 3) Espacio del navegador y fotos ---------- */
const LS_TOPE = 5 * 1024 * 1024; // los navegadores dan unos 5 millones de letras por sitio
function espacioUso() {
  let tot = 0; const por = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), n = k.length + (localStorage.getItem(k) || '').length; tot += n; por[k] = n; }
  const fotos = (store.get('catalog') || []).reduce((a, p) => a + (p.img ? p.img.length : 0), 0);
  return { tot, pct: tot / LS_TOPE * 100, fotos, mayores: Object.entries(por).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}
const mb = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' MB';
async function optimizarFotos(max = 560, cal = 0.72) {
  const l = store.get('catalog') || []; let antes = 0, despues = 0, n = 0;
  for (const p of l) {
    if (!p.img || !/^data:image\//.test(p.img)) continue; antes += p.img.length;
    try {
      const im = await fbCargarImg(p.img), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
      cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
      const c = cv.toDataURL('image/jpeg', cal); if (c.length < p.img.length * 0.95) { p.img = c; n++; } // solo si achica de verdad
    } catch { }
    despues += p.img.length;
  }
  if (n) saveList('catalog', l); return { n, antes, despues };
}
const _ordCatalog = renderCatalog;
renderCatalog = function () {
  _ordCatalog(); const C = $('#catalog'), h = C && C.querySelector('.hero'); if (!h) return;
  const e = espacioUso(); if (e.pct < 40 && !e.fotos) return;
  const nivel = e.pct >= 85 ? 'mal' : e.pct >= 65 ? 'cerca' : '';
  C.insertAdjacentHTML('beforeend', `<div class="box ord-esp ${nivel}"><b>💾 Espacio del navegador:</b> ${mb(e.tot)} de unos ${mb(LS_TOPE)} (${Math.round(e.pct)}%)${e.fotos ? ` · fotos del catálogo ${mb(e.fotos)}` : ''}.
    ${nivel ? `<b>${nivel === 'mal' ? '⚠ Casi lleno: si se llena no se guardan cambios.' : 'Se está llenando.'}</b>` : ''} ${e.fotos ? '<button class="btn ghost sm" id="ordOpt">🗜 Optimizar fotos</button>' : ''}
    <small class="note" style="display:block;margin-top:4px">Achica las fotos del catálogo (560 px, buena calidad para la tienda) sin perder las que ya están chicas. Tu respaldo en la nube y Drive no cambia.</small></div>`);
  const b = $('#ordOpt'); if (b) b.onclick = async () => { b.disabled = true; b.textContent = 'Optimizando…'; const r = await optimizarFotos(); toast(r.n ? `${r.n} foto${r.n > 1 ? 's' : ''} optimizada${r.n > 1 ? 's' : ''}: ${mb(r.antes)} → ${mb(r.despues)} ✔` : 'Las fotos ya estaban livianas ✔'); renderCatalog(); };
};
// aviso general si se está llenando (una vez por día)
setTimeout(() => { if (typeof CUSTOMER !== 'undefined' && CUSTOMER) return; const e = espacioUso(); if (e.pct >= 85 && store.get('espAviso') !== today()) { store.set('espAviso', today()); toast(`⚠ El espacio del navegador está al ${Math.round(e.pct)}%: entrá a Catálogo → «Optimizar fotos»`, true); } }, 4000);

document.head.insertAdjacentHTML('beforeend', `<style>
.ord-oc{display:none!important}
.ord-al{margin:0 0 12px}.ord-al input{width:70px;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--bg);color:var(--ink)}
.ord-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:4px 12px;max-height:55vh;overflow:auto}
.ord-esp{margin-top:16px;font-size:14px}.ord-esp.cerca{border-color:#e9a23b}.ord-esp.mal{border-color:#e63946;background:rgba(230,57,70,.06)}
</style>`);
