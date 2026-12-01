
/* ---------- Souvenirs y eventos (celebraciones/): 12 eventos, 4 formatos y texto a medida ---------- */
const CELEB_PAGE = 'celebraciones/index.html';
function renderCelebraciones(id) {
  const P = $('#celebraciones'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = CELEB_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('celebraciones/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>🎉 Souvenirs y eventos</h1><p>Cumpleaños, quince, casamientos, bautismos, egresos y más: 12 eventos en llavero medalla, llavero entrada, señalador y cartel de mesa. Con nombre o frase en relieve.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><a class="btn ghost" href="#/personalizar">✍️ Personalizar y lotes</a><button class="btn ghost" id="ceCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="#/regalos">🎁 Regalos de evento</a><a class="btn ghost" href="#/hogar">🏡 Hogar</a><a class="btn ghost" href="#/nuevas">🗃 Nuevas colecciones</a><a class="btn ghost" href="#/colecciones">🧩 Colecciones 3D</a><a class="btn ghost" href="#/mixos">🐾 Universo Mixos</a><a class="btn ghost" href="#/estudio3d">🧊 Personalizar en 3D</a><a class="btn ghost" href="#/tagsqr">🏷 Tags NFC + QR</a></div></div>
    <iframe id="ceFrame" src="${src}" title="Souvenirs y eventos" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#ceCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#ceFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="hogar"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="celebraciones">🎉 Souvenirs y eventos</button>');
document.querySelector('.navbtn[data-go="celebraciones"]').addEventListener('click', () => location.hash = '#/celebraciones');
tool({ id: 'celebraciones', name: 'Souvenirs y eventos', cat: 'negocio', emo: '🎉', grad: ['#fbc2eb', '#a6c1ee'], tags: ['Nuevo'], desc: '48 diseños para 12 eventos: medallas, entradas, señaladores y carteles de mesa con nombre o frase en relieve.', link: 'celebraciones' });
