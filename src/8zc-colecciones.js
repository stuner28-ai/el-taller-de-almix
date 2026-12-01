
/* ---------- Colecciones 3D (colecciones-3d/): 21 modelos paramétricos en 7 colecciones ---------- */
const COL3D_PAGE = 'colecciones-3d/index.html';
function renderColecciones(id) {
  const P = $('#colecciones'), src = COL3D_PAGE + (id ? '?modelo=' + encodeURIComponent(id) : '');
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('colecciones-3d/', location.href.split('#')[0]).href;
  P.innerHTML = `<div class="hero"><div><h1>🧩 Colecciones 3D</h1><p>Soportes de celular, jarrones, centros de mesa, adornos, juegos, souvenirs y llaveros. Elegí un diseño, ajustá medidas, texto y colores, y descargá el 3MF para la U1.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><button class="btn ghost" id="colCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a></div></div>
    <iframe id="colFrame" src="${src}" title="Colecciones 3D" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#colCopy').onclick = async () => { const u = pub + (id ? '?modelo=' + encodeURIComponent(id) : ''); try { await navigator.clipboard.writeText(u); toast('Enlace copiado: ' + u); } catch { prompt('Copiá el enlace', u); } };
  const f = $('#colFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="tagsqr"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="colecciones">🧩 Colecciones 3D</button>');
document.querySelector('.navbtn[data-go="colecciones"]').addEventListener('click', () => location.hash = '#/colecciones');
tool({ id: 'colecciones3d', name: 'Colecciones 3D', cat: 'negocio', emo: '🧩', grad: ['#fddb92', '#d1fdff'], tags: ['Nuevo', 'Multicolor'], desc: '21 diseños listos para vender: soportes, jarrones, centros de mesa, adornos, juegos, souvenirs y llaveros, con medidas y texto a medida.', link: 'colecciones' });
