
/* ---------- Tags NFC + QR (personalizador en tags-nfc-qr/) ---------- */
const TAGSQR_PAGE = 'tags-nfc-qr/index.html';
function renderTagsQR() {
  const P = $('#tagsqr');
  if (P.dataset.ready) return;
  P.dataset.ready = '1';
  const pub = new URL('tags-nfc-qr/', location.href.split('#')[0]).href;
  P.innerHTML = `<div class="hero"><div><h1>🏷 Tags NFC + QR</h1><p>Una sola URL para el QR de la tapa y el sticker NFC de 25 mm. Elegí uno de los siete diseños, la tapa sola, la prueba de encastre o la placa completa, y descargá el 3MF multicolor para la Snapmaker U1.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${TAGSQR_PAGE}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><button class="btn ghost" id="tqCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a></div></div>
    <iframe id="tqFrame" src="${TAGSQR_PAGE}" title="Personalizador de tags NFC + QR" style="width:100%;min-height:900px;border:0;display:block;background:transparent" loading="lazy"></iframe>`;
  $('#tqCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#tqFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="admin"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="tagsqr">🏷 Tags NFC + QR</button>');
document.querySelector('.navbtn[data-go="tagsqr"]').addEventListener('click', () => location.hash = '#/tagsqr');
tool({ id: 'tagsnfcqr', name: 'Tags NFC + QR', cat: 'negocio', emo: '🏷', grad: ['#ffd3a5', '#fd6585'], tags: ['Nuevo', 'Multicolor'], desc: 'Siete tags con sticker NFC de 25 mm y QR físico en la tapa. Pegás una URL, elegís el diseño y bajás el 3MF para la U1.', link: 'tagsqr' });
