/* Almix · compartir: catálogo en PDF con fecha y cada producto (link, o su ficha en PDF).
   Lo usan la tienda (tienda.js) y la ficha de producto (producto.js). El PDF se arma en el navegador con jsPDF. */
window.AlmixCompartir = (function () {
  'use strict';
  const A = window.ALMIX, SITIO = 'https://almix.com.ar';
  const JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const MARRON = [92, 46, 30], NARANJA = [233, 91, 38], SUAVE = [120, 104, 92], LINEA = [230, 220, 205];

  const hoy = () => new Date();
  const fechaTxt = (d = hoy()) => d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fechaArchivo = (d = hoy()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const urlDe = p => SITIO + '/p/' + p.id;
  const precioTxt = p => { const m = A.minimo(p); return m === Infinity ? 'Consultar precio' : (A.varios(p) ? 'Desde ' : '') + A.plata(m); };
  // Las fuentes estándar del PDF solo tienen caracteres latinos: el resto (ej. kanji) se quita
  const latino = s => String(s || '').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '').replace(/\(\s*"?\s*"?\s*\)|\s{2,}/g, ' ').trim();
  const nombreArchivo = s => A.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'almix';

  let cargando = null;
  function jsPDF() {
    if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
    return cargando || (cargando = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = JSPDF; s.async = true;
      s.onload = () => window.jspdf ? res(window.jspdf.jsPDF) : rej(new Error('No se pudo cargar el generador de PDF'));
      s.onerror = () => { cargando = null; rej(new Error('No se pudo cargar el generador de PDF. Revisá tu conexión.')); };
      document.head.append(s);
    }));
  }

  // Foto → JPEG cuadrado (recorte centrado, igual que en la tienda) para el PDF
  async function imagen(ruta, lado = 600) {
    if (!ruta) return null;
    for (const u of [A.chica(ruta, 640), A.foto(ruta)]) {
      try {
        const r = await fetch(u, { mode: 'cors' }); if (!r.ok) continue;
        const bmp = await createImageBitmap(await r.blob());
        const c = document.createElement('canvas'); c.width = c.height = lado;
        const g = c.getContext('2d'), s = Math.max(lado / bmp.width, lado / bmp.height), w = bmp.width * s, h = bmp.height * s;
        g.fillStyle = '#fff'; g.fillRect(0, 0, lado, lado); g.drawImage(bmp, (lado - w) / 2, (lado - h) / 2, w, h);
        return c.toDataURL('image/jpeg', 0.82);
      } catch (e) { }
    }
    return null;
  }
  async function logo() {
    try {
      const r = await fetch('/tienda/img/logo-almix.png'); if (!r.ok) return null;
      const bmp = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0); return { src: c.toDataURL('image/png'), r: bmp.width / bmp.height };
    } catch (e) { return null; }
  }

  function cabecera(doc, lg, titulo, fecha) {
    const W = doc.internal.pageSize.getWidth();
    if (lg) { const w = Math.min(40, 15 * lg.r); doc.addImage(lg.src, 'PNG', 14, 9, w, w / lg.r); }
    doc.setTextColor(...MARRON); doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text(latino(titulo), W - 14, 17, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...NARANJA);
    doc.text('Precios al ' + fecha, W - 14, 23, { align: 'right' });
    doc.setDrawColor(...LINEA); doc.setLineWidth(0.4); doc.line(14, 30, W - 14, 30);
  }
  function pies(doc, conf, fecha) {
    const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const ig = String(conf.instagram || 'almix.3d').replace(/^@/, '');
    const contacto = ['almix.com.ar/tienda', conf.whatsapp ? 'WhatsApp +' + A.soloDigitos(conf.whatsapp) : '', '@' + ig].filter(Boolean).join('  ·  ');
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setDrawColor(...LINEA); doc.line(14, H - 16, W - 14, H - 16);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...SUAVE);
      doc.text(`Almix · Taller 3D · Guernica, Buenos Aires  ·  ${contacto}`, 14, H - 10);
      doc.text(`Precios vigentes al ${fecha}, sujetos a cambios  ·  ${i}/${n}`, W - 14, H - 10, { align: 'right' });
    }
  }

  async function catalogoPDF(productos, titulo, avance) {
    const PDF = await jsPDF(), conf = await window.ALMIX_CARRITO.listo.catch(() => ({})) || {};
    const fecha = fechaTxt(), doc = new PDF({ unit: 'mm', format: 'a4' }), lg = await logo();
    const W = doc.internal.pageSize.getWidth(), COLS = 3, FILAS = 3, M = 14, G = 6;
    const cw = (W - 2 * M - (COLS - 1) * G) / COLS, ch = 78, y0 = 36;
    const fotos = new Array(productos.length); let listas = 0;
    // de a 4 a la vez para no saturar el celular
    for (let i = 0; i < productos.length; i += 4) {
      await Promise.all(productos.slice(i, i + 4).map(async (p, j) => { fotos[i + j] = await imagen((p.fotos || [])[0]); avance && avance(++listas, productos.length); }));
    }
    productos.forEach((p, i) => {
      const k = i % (COLS * FILAS);
      if (k === 0) { if (i) doc.addPage(); cabecera(doc, lg, titulo, fecha); }
      const x = M + (k % COLS) * (cw + G), y = y0 + Math.floor(k / COLS) * (ch + G);
      doc.setDrawColor(...LINEA); doc.setFillColor(255, 255, 255); doc.roundedRect(x, y, cw, ch, 3, 3, 'FD');
      if (fotos[i]) doc.addImage(fotos[i], 'JPEG', x + 2, y + 2, cw - 4, cw - 4);
      else { doc.setFillColor(245, 238, 228); doc.rect(x + 2, y + 2, cw - 4, cw - 4, 'F'); }
      doc.link(x, y, cw, ch, { url: urlDe(p) });
      let ty = y + cw + 3;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...MARRON);
      const nom = doc.splitTextToSize(latino(p.nombre), cw - 6).slice(0, 2); doc.text(nom, x + 3, ty); ty += nom.length * 4;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...SUAVE); doc.text(latino(p.categoria), x + 3, ty);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...NARANJA); doc.text(precioTxt(p), x + 3, y + ch - 3);
    });
    pies(doc, conf, fecha);
    return { blob: doc.output('blob'), archivo: ['Catalogo-Almix', nombreArchivo(titulo).replace(/^catalogo-?/, ''), fechaArchivo()].filter(Boolean).join('-') + '.pdf', fecha };
  }

  async function fichaPDF(p) {
    const PDF = await jsPDF(), conf = await window.ALMIX_CARRITO.listo.catch(() => ({})) || {};
    const fecha = fechaTxt(), doc = new PDF({ unit: 'mm', format: 'a4' }), lg = await logo(), W = doc.internal.pageSize.getWidth();
    cabecera(doc, lg, 'Ficha de producto', fecha);
    const fotos = await Promise.all((p.fotos || []).slice(0, 3).map(f => imagen(f, 900)));
    const lado = 110, x = (W - lado) / 2; let y = 38;
    if (fotos[0]) { doc.addImage(fotos[0], 'JPEG', x, y, lado, lado); doc.link(x, y, lado, lado, { url: urlDe(p) }); y += lado + 4; }
    const extra = fotos.slice(1).filter(Boolean);
    if (extra.length) { const l = 40; extra.forEach((f, i) => doc.addImage(f, 'JPEG', W / 2 - (extra.length * (l + 4) - 4) / 2 + i * (l + 4), y, l, l)); y += l + 4; }
    y += 6; doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...MARRON);
    const t = doc.splitTextToSize(latino(p.nombre), W - 28); doc.text(t, 14, y); y += t.length * 8;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...SUAVE); doc.text(latino(p.categoria), 14, y); y += 9;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...NARANJA); doc.text(precioTxt(p), 14, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...SUAVE); doc.text('Precio al ' + fecha, 14, y + 5); y += 14;
    if (p.descripcion) { doc.setFontSize(11); doc.setTextColor(60, 50, 45); const d = doc.splitTextToSize(latino(p.descripcion), W - 28).slice(0, 10); doc.text(d, 14, y); y += d.length * 5.2 + 4; }
    doc.setFontSize(10); doc.setTextColor(...NARANJA); doc.textWithLink('Ver y pedir en ' + urlDe(p).replace('https://', ''), 14, y, { url: urlDe(p) });
    pies(doc, conf, fecha);
    return { blob: doc.output('blob'), archivo: `Almix-${nombreArchivo(p.nombre)}-${fechaArchivo()}.pdf`, fecha };
  }

  // Comparte el archivo (WhatsApp, Instagram, etc. desde el celular); si el navegador no puede, lo descarga
  async function compartirArchivo({ blob, archivo }, titulo, texto) {
    const file = new File([blob], archivo, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: titulo, text: texto }); return 'compartido'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = archivo;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    return 'descargado';
  }

  async function catalogo(productos, titulo, boton) {
    if (!productos.length) return A.toast('No hay productos para armar el catálogo');
    const txt = boton && boton.textContent; if (boton) boton.disabled = true;
    try {
      const r = await catalogoPDF(productos, titulo, (i, n) => { if (boton) boton.textContent = `Armando PDF… ${i}/${n}`; });
      const res = await compartirArchivo(r, `${titulo} · Almix`, `${titulo} de Almix con precios al ${r.fecha}. Mirá todo y pedí en ${SITIO}/tienda/`);
      if (res === 'descargado') A.toast('Catálogo descargado en PDF');
    } catch (e) { A.toast(e.message || 'No se pudo armar el PDF'); }
    finally { if (boton) { boton.disabled = false; boton.textContent = txt; } }
  }
  async function ficha(p, boton) {
    const txt = boton && boton.textContent; if (boton) { boton.disabled = true; boton.textContent = 'Armando PDF…'; }
    try {
      const r = await fichaPDF(p);
      const res = await compartirArchivo(r, `${p.nombre} · Almix`, `${p.nombre} · ${precioTxt(p)} (precio al ${r.fecha})\n${urlDe(p)}`);
      if (res === 'descargado') A.toast('Ficha descargada en PDF');
    } catch (e) { A.toast(e.message || 'No se pudo armar el PDF'); }
    finally { if (boton) { boton.disabled = false; boton.textContent = txt; } }
  }
  // Link del producto con nombre, precio y fecha
  async function producto(p) {
    const url = urlDe(p), text = `${p.nombre} · ${precioTxt(p)} (precio al ${fechaTxt()})`;
    if (navigator.share) { try { await navigator.share({ title: p.nombre + ' · Almix', text, url }); } catch (e) { } return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); A.toast('Link copiado'); } catch (e) { prompt('Copiá el link', url); }
  }

  return { catalogo, ficha, producto, catalogoPDF, fichaPDF, fechaTxt };
})();
