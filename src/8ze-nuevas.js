
/* ---------- Nuevas colecciones (almix-nuevas-colecciones/): 37 diseños editables en 9 paquetes ---------- */
const NUEVAS_PAGE = 'almix-nuevas-colecciones/index.html';
function renderNuevas(id) {
  const P = $('#nuevas'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = NUEVAS_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('almix-nuevas-colecciones/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>🗃 Nuevas colecciones</h1><p>37 diseños en nueve paquetes: escritorio, gamer, mate y café, plantas, taller, viajes y auto, juegos para adultos, comercios y eventos, y Universo Mixos. Ajustá medidas, colores y texto, y descargá el 3MF.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><button class="btn ghost" id="nvCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/hogar">🏡 Hogar</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="nvFrame" src="${src}" title="Nuevas colecciones" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#nvCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#nvFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="colecciones"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="nuevas">🗃 Nuevas colecciones</button>');
document.querySelector('.navbtn[data-go="nuevas"]').addEventListener('click', () => location.hash = '#/nuevas');
tool({ id: 'nuevascolecciones', name: 'Nuevas colecciones', cat: 'negocio', emo: '🗃', grad: ['#d4fc79', '#96e6a1'], tags: ['Nuevo', 'Multicolor'], desc: '37 diseños editables: escritorio, gamer, mate y café, plantas, taller, viajes, juegos, comercios y Universo Mixos.', link: 'nuevas' });
