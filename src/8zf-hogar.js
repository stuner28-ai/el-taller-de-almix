
/* ---------- Hogar (hogar/): decoración para la casa, por tandas ---------- */
const HOGAR_PAGE = 'hogar/index.html';
function renderHogar(id) {
  const P = $('#hogar'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = HOGAR_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('hogar/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>🏡 Hogar</h1><p>Decoración para la casa por tandas: soliflor, centro de mesa, alhajero y lo que venga. Cada pieza con sus medidas y su 3MF.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><button class="btn ghost" id="hgCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/celebraciones">🎉 Souvenirs y eventos</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="hgFrame" src="${src}" title="Hogar" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#hgCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#hgFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="nuevas"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="hogar">🏡 Hogar</button>');
document.querySelector('.navbtn[data-go="hogar"]').addEventListener('click', () => location.hash = '#/hogar');
tool({ id: 'hogar', name: 'Hogar', cat: 'negocio', emo: '🏡', grad: ['#f6d365', '#fda085'], tags: ['Nuevo'], desc: 'Decoración para la casa por tandas: soliflor Hélice, centro Marea y alhajero Faro, con medidas y 3MF.', link: 'hogar' });
