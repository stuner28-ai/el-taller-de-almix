
/* ---------- Personalizar en 3D (estudio-3d/): catálogo con vista en vivo + editor 3D con inscripciones ---------- */
const ESTUDIO_PAGE = 'estudio-3d/index.html';
function renderEstudio3D() {
  const P = $('#estudio3d');
  if (P.dataset.ready) return;
  P.dataset.ready = '1';
  P.innerHTML = `<div class="hero"><div><h1>🧊 Personalizar en 3D</h1><p>Elegí un producto en el catálogo, escribí el nombre y mirá el modelo en vivo. Abrilo en el editor 3D para girarlo, sumarle texto en relieve, pintar los cuatro filamentos y descargar el 3MF.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${ESTUDIO_PAGE}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/personalizar">✍️ Personalizar y lotes</a><a class="btn ghost" href="#/editor3d">🛠 Editor 3D</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a></div></div>
    <iframe id="es3dFrame" src="${ESTUDIO_PAGE}" title="Personalizar en 3D" style="width:100%;min-height:760px;border:0;display:block;background:transparent"></iframe>`;
  const f = $('#es3dFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="tagsqr"]').insertAdjacentHTML('beforebegin', '<button class="navbtn" data-go="estudio3d">🧊 Personalizar en 3D</button>');
document.querySelector('.navbtn[data-go="estudio3d"]').addEventListener('click', () => location.hash = '#/estudio3d');
tool({ id: 'estudio3d', name: 'Personalizar en 3D', cat: 'negocio', emo: '🧊', grad: ['#89f7fe', '#66a6ff'], tags: ['Nuevo', 'Multicolor'], desc: 'Elegí un producto, escribí el nombre y miralo en 3D en vivo. Después giralo, sumale texto, pintalo y bajá el 3MF.', link: 'estudio3d' });
