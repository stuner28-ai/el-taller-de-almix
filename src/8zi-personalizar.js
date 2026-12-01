
/* ---------- Colecciones para personalizar (personalizar/): 21 productos, 7 colecciones y pedidos por CSV ---------- */
const PERSO_PAGE = 'personalizar/index.html';
function renderPersonalizar(id) {
  const P = $('#personalizar'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = PERSO_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('personalizar/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>✍️ Personalizar y lotes</h1><p>21 productos en siete colecciones (primer año, mascotas, lectores, música, viajes, oficios y fiestas argentinas) más los 48 formatos de Souvenirs. Una pieza o un pedido entero desde una planilla CSV.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><button class="btn ghost" id="psCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/regalos">🎁 Regalos de evento</a><a class="btn ghost" href="#/celebraciones">🎉 Souvenirs y eventos</a><a class="btn ghost" href="#/hogar">🏡 Hogar</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="psFrame" src="${src}" title="Colecciones para personalizar" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#psCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#psFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="regalos"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="personalizar">✍️ Personalizar y lotes</button>');
document.querySelector('.navbtn[data-go="personalizar"]').addEventListener('click', () => location.hash = '#/personalizar');
tool({ id: 'personalizarlotes', name: 'Personalizar y lotes', cat: 'negocio', emo: '✍️', grad: ['#a8edea', '#fed6e3'], tags: ['Nuevo', 'Multicolor'], desc: '21 productos en 7 colecciones y los 48 souvenirs, con pedidos por planilla CSV: un 3MF numerado por fila.', link: 'personalizar' });
