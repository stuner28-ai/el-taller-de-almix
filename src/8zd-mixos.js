
/* ---------- Universo Mixos (universo-mixos/): llaveros, imanes y figuras de 90 mm ---------- */
const MIXOS_PAGE = 'universo-mixos/index.html';
function renderMixos(sub) {
  const P = $('#mixos'), src = sub === 'casa' ? 'la-casa-de-los-mixos/index.html' : MIXOS_PAGE;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL(sub === 'casa' ? 'la-casa-de-los-mixos/' : 'universo-mixos/', location.href.split('#')[0]).href;
  P.innerHTML = `<div class="hero"><div><h1>🐾 Universo Mixos</h1><p>Mixo, Mora, Uma, Nilo y Tilo en llaveros e imanes, y las figuras de 90 mm. Cada ficha descarga su 3MF para la U1.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a>${sub === 'casa' ? '<a class="btn ghost" href="#/mixos">🐾 Toda la familia</a>' : '<a class="btn ghost" href="#/mixos/casa">🏠 La casa de los Mixos</a>'}<button class="btn ghost" id="mxCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="mxFrame" src="${src}" title="Universo Mixos" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#mxCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#mxFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="colecciones"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="mixos">🐾 Universo Mixos</button>');
document.querySelector('.navbtn[data-go="mixos"]').addEventListener('click', () => location.hash = '#/mixos');
tool({ id: 'universomixos', name: 'Universo Mixos', cat: 'negocio', emo: '🐾', grad: ['#ffb199', '#ff0844'], tags: ['Nuevo', 'Multicolor'], desc: 'Mixo y la familia de pandas rojos: llaveros, imanes y figuras de 90 mm listos para imprimir y vender.', link: 'mixos' });
