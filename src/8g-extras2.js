
/* ============================== FAVORITAS Y RECIENTES ============================== */
const favs = () => store.get('favs') || [], recents = () => store.get('recent') || [];
document.querySelector('#grid').addEventListener('click', e => {
  const b = e.target.closest('[data-fav]'); if (!b) return; e.stopPropagation(); e.preventDefault();
  const id = b.dataset.fav, f = favs(), i = f.indexOf(id); if (i < 0) f.push(id); else f.splice(i, 1); store.set('favs', f); renderHub();
  toast(i < 0 ? 'Agregada a favoritas ★' : 'Quitada de favoritas');
}, true);
function pushRecent(id) { const r = recents().filter(x => x !== id); r.unshift(id); store.set('recent', r.slice(0, 8)); }

/* ============================== STICKERS Y ETIQUETAS PARA PACKAGING ============================== */
tool({ id: 'stickers', name: 'Stickers y etiquetas', cat: 'negocio', emo: '🏷️', grad: ['#ffe9a8', '#e76f51'], tags: ['Nuevo'], desc: 'Hojas A4 de stickers con tu logo y marca para cerrar bolsas, cajas y packaging. Se imprimen en papel adhesivo.', link: 'stickers' });
const STK = Object.assign({ forma: 'circulo', tam: 50, t1: '', t2: '¡Gracias por tu compra!', fondo: '#ffffff', tinta: '#1d1f2b', acento: '#ff6a3d', borde: true, logo: true, corte: true }, store.get('stickers') || {});
function stickerHTML(s) {
  const r = s.forma === 'circulo' ? '50%' : s.forma === 'ovalo' ? '50% / 40%' : '14%', w = s.tam, h = s.forma === 'rect' ? s.tam * 0.62 : s.forma === 'ovalo' ? s.tam * 0.7 : s.tam;
  const t1 = esc(s.t1 || Settings.brand), t2 = esc(s.t2), logo = s.logo && Settings.logo ? `<img src="${Settings.logo}" style="max-height:${h * 0.38}mm;max-width:${w * 0.55}mm;display:block;margin:0 auto ${h * 0.03}mm">` : '';
  return `<div class="stk" style="width:${w}mm;height:${h}mm;border-radius:${r};background:${s.fondo};color:${s.tinta};${s.borde ? `box-shadow:inset 0 0 0 ${w * 0.035}mm ${s.acento};` : ''}${s.corte ? 'outline:0.2mm dashed #bbb;outline-offset:0.8mm;' : ''}">
    <div style="padding:${w * 0.1}mm;text-align:center;line-height:1.1">${logo}<div style="font-weight:800;font-size:${Math.min(w * 0.13, h * 0.17)}mm">${t1}</div>${t2 ? `<div style="font-size:${Math.min(w * 0.075, h * 0.1)}mm;margin-top:${h * 0.03}mm;color:${s.acento};font-weight:700">${t2}</div>` : ''}</div></div>`;
}
function renderStickers() {
  const s = STK, F = (k, label, html) => `<div class="fld"><label class="l">${label}</label>${html}</div>`;
  $('#stickers').innerHTML = `<div class="hero"><div><h1>Stickers y etiquetas</h1><p>Diseña tus stickers para packaging e imprímelos en una hoja A4 de papel adhesivo (mate o brillante). Usa tu logo y tu marca de Ajustes.</p></div>
    <div style="display:flex;gap:8px"><button class="btn acc" id="stPrint">🖨 Imprimir hoja A4</button></div></div>
  <div class="qgrid" style="grid-template-columns:340px 1fr">
    <div class="box">
      ${F('', 'Forma', `<select id="st_forma">${[['circulo', 'Círculo'], ['cuadrado', 'Cuadrado redondeado'], ['rect', 'Rectángulo (etiqueta)'], ['ovalo', 'Óvalo']].map(([v, l]) => `<option value="${v}"${s.forma === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
      ${F('', 'Tamaño (mm)', `<input type="number" id="st_tam" value="${s.tam}" min="20" max="120">`)}
      ${F('', 'Texto principal (vacío = nombre de tu marca)', `<input type="text" id="st_t1" value="${esc(s.t1)}">`)}
      ${F('', 'Texto secundario', `<input type="text" id="st_t2" value="${esc(s.t2)}">`)}
      <div class="three">${F('', 'Fondo', `<input type="color" id="st_fondo" value="${s.fondo}">`)}${F('', 'Texto', `<input type="color" id="st_tinta" value="${s.tinta}">`)}${F('', 'Acento', `<input type="color" id="st_acento" value="${s.acento}">`)}</div>
      <label class="chk"><input type="checkbox" id="st_logo"${s.logo ? ' checked' : ''}> Usar mi logo${Settings.logo ? '' : ' (cárgalo en Ajustes)'}</label>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="st_borde"${s.borde ? ' checked' : ''}> Borde de color</label>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="st_corte"${s.corte ? ' checked' : ''}> Línea guía de corte</label>
      <p class="note" id="stCount"></p>
    </div>
    <div class="box"><div id="stPrev" style="display:flex;flex-wrap:wrap;gap:6mm;justify-content:center;align-items:center;min-height:60mm"></div></div>
  </div>`;
  const upd = () => {
    for (const k of ['forma', 'tam', 't1', 't2', 'fondo', 'tinta', 'acento']) { const el = $('#st_' + k); STK[k] = el.type === 'number' ? clamp(+el.value || 50, 20, 120) : el.value; }
    for (const k of ['logo', 'borde', 'corte']) STK[k] = $('#st_' + k).checked;
    store.set('stickers', STK);
    $('#stPrev').innerHTML = stickerHTML(STK).repeat(3);
    const h = STK.forma === 'rect' ? STK.tam * 0.62 : STK.forma === 'ovalo' ? STK.tam * 0.7 : STK.tam, per = Math.floor(194 / (STK.tam + 4)) * Math.floor(281 / (h + 4));
    $('#stCount').textContent = `Entran ${per} stickers por hoja A4.`;
  };
  $('#stickers').oninput = upd; $('#stickers').onchange = upd; upd();
  $('#stPrint').onclick = () => {
    const h = STK.forma === 'rect' ? STK.tam * 0.62 : STK.forma === 'ovalo' ? STK.tam * 0.7 : STK.tam, per = Math.max(1, Math.floor(194 / (STK.tam + 4)) * Math.floor(281 / (h + 4)));
    printDoc('Stickers', 'A4', '.sheet{width:210mm;height:297mm;padding:8mm;display:flex;flex-wrap:wrap;gap:4mm;align-content:flex-start;justify-content:center}.stk{display:flex;align-items:center;justify-content:center;overflow:hidden;font-family:"Plus Jakarta Sans",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}', `<div class="sheet">${stickerHTML(STK).repeat(per)}</div>`);
  };
}
