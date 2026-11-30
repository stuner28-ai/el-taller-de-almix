
/* ============================== FAVORITAS Y RECIENTES ============================== */
const favs = () => store.get('favs') || [], recents = () => store.get('recent') || [];
document.querySelector('#grid').addEventListener('click', e => {
  const b = e.target.closest('[data-fav]'); if (!b) return; e.stopPropagation(); e.preventDefault();
  const id = b.dataset.fav, f = favs(), i = f.indexOf(id); if (i < 0) f.push(id); else f.splice(i, 1); store.set('favs', f); renderHub();
  toast(i < 0 ? 'Agregada a favoritas ★' : 'Quitada de favoritas');
}, true);
function pushRecent(id) { const r = recents().filter(x => x !== id); r.unshift(id); store.set('recent', r.slice(0, 8)); }

/* ============================== STICKERS Y ETIQUETAS PARA PACKAGING ============================== */
tool({ id: 'stickers', name: 'Stickers y etiquetas', cat: 'negocio', emo: '🏷️', grad: ['#ffe9a8', '#e76f51'], tags: ['Nuevo'], desc: 'Hojas A4 de stickers con tu logo, tus imágenes y tu marca para cerrar bolsas, cajas y packaging. Se imprimen en papel adhesivo.', link: 'stickers' });
const STK_DEF = { forma: 'circulo', tam: 50, t1: '', t2: '¡Gracias por tu compra!', fondo: '#ffffff', tinta: '#1d1f2b', acento: '#ff6a3d', borde: true, corte: true, imgSrc: 'logo', img: '', imgLayout: 'arriba', imgTam: 40, cant: 0 };
const STK = (() => { const o = store.get('stickers') || {}; if (o.designs) return o; return { designs: [Object.assign({}, STK_DEF, o)], active: 0 }; })();
const stkSize = s => [s.tam, s.forma === 'rect' ? s.tam * 0.62 : s.forma === 'ovalo' ? s.tam * 0.7 : s.tam];
function stickerHTML(s) {
  const [w, h] = stkSize(s), r = s.forma === 'circulo' ? '50%' : s.forma === 'ovalo' ? '50% / 40%' : '14%';
  const t1 = esc(s.t1 || Settings.brand), t2 = esc(s.t2), src = s.imgSrc === 'logo' ? Settings.logo : s.imgSrc === 'propia' ? s.img : '', k = (s.imgTam || 40) / 100;
  const bg = src && s.imgLayout === 'fondo' ? `background-image:url(${src});background-size:cover;background-position:center;` : '';
  const img = src && s.imgLayout !== 'fondo' ? `<img src="${src}" style="max-height:${h * (s.imgLayout === 'solo' ? Math.min(0.9, k * 2) : k)}mm;max-width:${w * (s.imgLayout === 'solo' ? 0.85 : 0.7)}mm;display:block;margin:0 auto ${s.imgLayout === 'solo' ? 0 : h * 0.03}mm">` : '';
  const txt = s.imgLayout === 'solo' && src ? '' : `<div style="font-weight:800;font-size:${Math.min(w * 0.13, h * 0.17)}mm${bg ? ';text-shadow:0 0 1.2mm ' + s.fondo + ',0 0 2mm ' + s.fondo : ''}">${t1}</div>${t2 ? `<div style="font-size:${Math.min(w * 0.075, h * 0.1)}mm;margin-top:${h * 0.03}mm;color:${s.acento};font-weight:700${bg ? ';text-shadow:0 0 1.2mm ' + s.fondo : ''}">${t2}</div>` : ''}`;
  return `<div class="stk" style="width:${w}mm;height:${h}mm;border-radius:${r};background-color:${s.fondo};${bg}color:${s.tinta};${s.borde ? `box-shadow:inset 0 0 0 ${w * 0.035}mm ${s.acento};` : ''}${s.corte ? 'outline:0.2mm dashed #bbb;outline-offset:0.8mm;' : ''}">
    <div style="padding:${w * 0.1}mm;text-align:center;line-height:1.1">${img}${txt}</div></div>`;
}
/* Reparte la hoja A4 entre los diseños: cantidad fija o automática en partes iguales */
function sheetPlan() {
  const D = STK.designs, area = s => { const [w, h] = stkSize(s); return (w + 4) * (h + 4); }, capArea = 194 * 281 * 0.88;
  const fixed = D.reduce((a, s) => a + (s.cant > 0 ? s.cant * area(s) : 0), 0), autos = D.filter(s => !(s.cant > 0));
  const per = autos.length ? Math.max(0, Math.floor((capArea - fixed) / autos.reduce((a, s) => a + area(s), 0))) : 0;
  return D.map(s => s.cant > 0 ? s.cant : per);
}
function renderStickers() {
  const F = (label, html) => `<div class="fld"><label class="l">${label}</label>${html}</div>`, s = STK.designs[STK.active] || STK.designs[0];
  $('#stickers').innerHTML = `<div class="hero"><div><h1>Stickers y etiquetas</h1><p>Diseña tus stickers para packaging e imprímelos en una hoja A4 de papel adhesivo. Puedes combinar hasta 6 diseños en la misma hoja.</p></div>
    <div style="display:flex;gap:8px"><button class="btn acc" id="stPrint">🖨 Imprimir hoja A4</button></div></div>
  <div class="toolbar"><div class="chips" style="margin:0">${STK.designs.map((d, i) => `<button class="chip${i === STK.active ? ' on' : ''}" data-sd="${i}">Diseño ${i + 1}</button>`).join('')}${STK.designs.length < 6 ? '<button class="chip" id="stAdd">＋ Agregar diseño</button>' : ''}</div>${STK.designs.length > 1 ? '<button class="btn ghost sm" id="stDel" style="margin-left:auto">🗑 Quitar este diseño</button>' : ''}</div>
  <div class="qgrid" style="grid-template-columns:340px 1fr">
    <div class="box">
      <div class="hdr" style="margin-top:0">Imagen</div>
      ${F('Imagen del sticker', `<select id="st_imgSrc">${[['logo', 'Mi logo (de Ajustes)'], ['propia', 'Subir otra imagen'], ['ninguna', 'Sin imagen']].map(([v, l]) => `<option value="${v}"${s.imgSrc === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
      <div id="stImgBox" class="${s.imgSrc === 'propia' ? '' : 'hidden'}"><label class="drop" id="stDrop">${s.img ? `<img src="${s.img}" alt="">` : '<span>🖼️</span>'}<div><b>${s.img ? 'Cambiar imagen' : 'Elegir imagen'}</b>PNG, JPG o WebP · arrastra aquí</div><input type="file" accept="image/*" hidden></label></div>
      ${s.imgSrc === 'logo' && !Settings.logo ? '<p class="note">Todavía no cargaste tu logo: hazlo en Ajustes o elige "Subir otra imagen".</p>' : ''}
      <div class="${s.imgSrc === 'ninguna' ? 'hidden' : ''}">${F('Ubicación de la imagen', `<select id="st_imgLayout">${[['arriba', 'Arriba del texto'], ['fondo', 'De fondo (cubre todo)'], ['solo', 'Solo la imagen (sin texto)']].map(([v, l]) => `<option value="${v}"${s.imgLayout === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
      ${s.imgLayout === 'fondo' ? '' : F('Tamaño de la imagen (%)', `<div class="rng"><input type="range" id="st_imgTam" min="10" max="90" value="${s.imgTam}"><span class="note">${s.imgTam} %</span></div>`)}</div>
      <div class="hdr">Forma y textos</div>
      ${F('Forma', `<select id="st_forma">${[['circulo', 'Círculo'], ['cuadrado', 'Cuadrado redondeado'], ['rect', 'Rectángulo (etiqueta)'], ['ovalo', 'Óvalo']].map(([v, l]) => `<option value="${v}"${s.forma === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
      <div class="two">${F('Tamaño (mm)', `<input type="number" id="st_tam" value="${s.tam}" min="20" max="120">`)}${F('Cantidad (0 = auto)', `<input type="number" id="st_cant" value="${s.cant || 0}" min="0" max="200">`)}</div>
      ${F('Texto principal (vacío = tu marca)', `<input type="text" id="st_t1" value="${esc(s.t1)}">`)}
      ${F('Texto secundario', `<input type="text" id="st_t2" value="${esc(s.t2)}">`)}
      <div class="three">${F('Fondo', `<input type="color" id="st_fondo" value="${s.fondo}">`)}${F('Texto', `<input type="color" id="st_tinta" value="${s.tinta}">`)}${F('Acento', `<input type="color" id="st_acento" value="${s.acento}">`)}</div>
      <label class="chk"><input type="checkbox" id="st_borde"${s.borde ? ' checked' : ''}> Borde de color</label>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="st_corte"${s.corte ? ' checked' : ''}> Línea guía de corte</label>
      <p class="note" id="stCount"></p>
    </div>
    <div class="box"><div class="hdr" style="margin-top:0">Vista previa de la hoja</div><div id="stPrev" style="display:flex;flex-wrap:wrap;gap:5mm;justify-content:center;align-items:center;min-height:60mm"></div></div>
  </div>`;
  const save = () => { try { store.set('stickers', STK); } catch (e) { toast('La imagen es muy pesada para guardarla: usa una más chica', true); } };
  const preview = () => { const plan = sheetPlan(); $('#stPrev').innerHTML = STK.designs.map((d, i) => stickerHTML(d).repeat(Math.min(plan[i], 4))).join(''); $('#stCount').textContent = `En la hoja A4: ${plan.map((n, i) => `${n} del diseño ${i + 1}`).join(' · ')}.`; };
  const upd = e => {
    const id = e && e.target && e.target.id; if (!id || !id.startsWith('st_')) return;
    const k = id.slice(3), el = e.target; s[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? clamp(+el.value || 0, k === 'tam' ? 20 : 0, k === 'tam' ? 120 : 200) : el.type === 'range' ? +el.value : el.value;
    save(); if (['imgSrc', 'imgLayout'].includes(k)) renderStickers(); else { if (k === 'imgTam') el.nextElementSibling.textContent = el.value + ' %'; preview(); }
  };
  $('#stickers').oninput = upd; $('#stickers').onchange = upd;
  $('#stickers').querySelectorAll('[data-sd]').forEach(b => b.onclick = () => { STK.active = +b.dataset.sd; save(); renderStickers(); });
  const add = $('#stAdd'); if (add) add.onclick = () => { STK.designs.push(Object.assign({}, s, { img: s.img, cant: 0 })); STK.active = STK.designs.length - 1; save(); renderStickers(); };
  const del = $('#stDel'); if (del) del.onclick = () => { STK.designs.splice(STK.active, 1); STK.active = Math.max(0, STK.active - 1); save(); renderStickers(); };
  const drop = $('#stDrop'); if (drop) {
    const take = async f => { if (!f) return; s.img = await resizeImage(await loadImageFile(f), 600, 'image/png'); s.imgSrc = 'propia'; save(); renderStickers(); };
    drop.querySelector('input').onchange = e => take(e.target.files[0]);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); }); drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); });
  }
  preview();
  $('#stPrint').onclick = () => { const plan = sheetPlan(); printDoc('Stickers', 'A4', '.sheet{width:210mm;min-height:297mm;padding:8mm;display:flex;flex-wrap:wrap;gap:4mm;align-content:flex-start;justify-content:center}.stk{display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;font-family:"Plus Jakarta Sans",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}', `<div class="sheet">${STK.designs.map((d, i) => stickerHTML(d).repeat(plan[i])).join('')}</div>`); };
}
