
/* ---------- Editor 3D (editor-3d/): editar STL/3MF, cortar, fusionar y pintar 4 filamentos ---------- */
const ED3D_PAGE = 'editor-3d/index.html';
function renderEditor3D() {
  const P = $('#editor3d');
  if (P.dataset.ready) return;
  P.dataset.ready = '1';
  P.innerHTML = `<div class="hero"><div><h1>🛠 Editor 3D</h1><p>Abrí un STL o 3MF, agregale o restale cajas, cilindros y esferas en milímetros, pintá caras con los cuatro filamentos de la U1 y descargá el 3MF listo para Snapmaker Orca.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${ED3D_PAGE}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a></div></div>
    <iframe id="ed3dFrame" src="${ED3D_PAGE}" title="Editor 3D" style="width:100%;min-height:760px;border:0;display:block;background:transparent"></iframe>`;
  const f = $('#ed3dFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="tagsqr"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="editor3d">🛠 Editor 3D</button>');
document.querySelector('.navbtn[data-go="editor3d"]').addEventListener('click', () => location.hash = '#/editor3d');
tool({ id: 'editor3d', name: 'Editor 3D', cat: 'negocio', emo: '🛠', grad: ['#c2ffd8', '#465efb'], tags: ['Nuevo', 'Multicolor'], desc: 'Abrí un STL o 3MF, agujereá, fusioná o agregá formas en mm y pintá caras para los cuatro cabezales de la U1.', link: 'editor3d' });
