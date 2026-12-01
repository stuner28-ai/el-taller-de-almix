
/* ---------- Tienda pública (tienda/): portada para clientes; las consultas llegan a 📥 Pedidos online ---------- */
const PORTADA_PAGE = 'tienda/index.html';
function renderPortada(id) {
  const P = $('#portada'), q = id ? '?modelo=' + encodeURIComponent(id) : '', src = PORTADA_PAGE + q;
  if (P.dataset.src === src) return;
  P.dataset.src = src;
  const pub = new URL('tienda/', location.href.split('#')[0]).href + q;
  P.innerHTML = `<div class="hero"><div><h1>🏪 Tienda pública</h1><p>La portada para tus clientes: eligen modelos, arman el carrito y te piden cotización, o te mandan su idea con una foto. Todo llega a <b>Pedidos → 📥 Pedidos online</b>, que solo se ve en tu taller.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${src}" target="_blank" rel="noopener">↗ Abrir en otra pestaña</a><button class="btn ghost" id="ptCopy">🔗 Copiar enlace para clientes</button><a class="btn ghost" href="${PORTADA_PAGE}?cliente=1" target="_blank" rel="noopener">👀 Ver como cliente</a><a class="btn ghost" href="#/orders">📥 Ver pedidos online</a></div></div>
    <iframe id="ptFrame" src="${src}" title="Tienda pública" style="width:100%;min-height:900px;border:0;display:block;background:transparent"></iframe>`;
  $('#ptCopy').onclick = async () => { try { await navigator.clipboard.writeText(pub); toast('Enlace copiado: ' + pub); } catch { prompt('Copiá el enlace', pub); } };
  const f = $('#ptFrame');
  const fit = () => { try { const d = f.contentDocument; if (d && d.body) f.style.height = Math.max(600, Math.ceil(d.documentElement.getBoundingClientRect().height)) + 'px'; } catch {} };
  f.addEventListener('load', () => { fit(); try { new ResizeObserver(fit).observe(f.contentDocument.body); } catch {} });
}
$('#ddBiz').closest('.dd').querySelector('.ddm [data-go="catalog"]').insertAdjacentHTML('afterend', '<button class="navbtn" data-go="portada">🏪 Tienda pública</button>');
document.querySelector('.navbtn[data-go="portada"]').addEventListener('click', () => location.hash = '#/portada');
tool({ id: 'tiendapublica', name: 'Tienda pública', cat: 'negocio', emo: '🏪', grad: ['#f6d365', '#fda085'], tags: ['Nuevo'], desc: 'Portada para clientes con carrito de cotización y formulario de ideas con foto. Las consultas llegan a tus pedidos online.', link: 'portada' });
