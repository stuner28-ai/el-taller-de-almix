
/* ---------- Regalos de evento (regalos/): 20 regalos personalizables en 7 familias ---------- */
const REGALOS_PAGE = 'regalos/index.html';
function renderRegalos(id) {
  const P = $('#regalos'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = REGALOS_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('regalos/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>🎁 Regalos de evento</h1><p>Cámara portafoto, marco de heladera, minimacetas, juegos de bolsillo, servilleteros, trofeos y recuerdos con QR y NFC: 20 regalos con nombre, colores y placa a medida.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/personalizar">✍️ Personalizar y lotes</a><button class="btn ghost" id="rgCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/celebraciones">🎉 Souvenirs y eventos</a><a class="btn ghost" href="#/hogar">🏡 Hogar</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="rgFrame" src="${src}" title="Regalos de evento" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#rgCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#rgFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="celebraciones"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="regalos">🎁 Regalos de evento</button>');
document.querySelector('.navbtn[data-go="regalos"]').addEventListener('click', () => location.hash = '#/regalos');
tool({ id: 'regalosevento', name: 'Regalos de evento', cat: 'negocio', emo: '🎁', grad: ['#ffecd2', '#fcb69f'], tags: ['Nuevo', 'Multicolor'], desc: '20 regalos personalizables: portafotos, macetas, juegos, servilleteros, trofeos e imanes con QR y NFC.', link: 'regalos' });
