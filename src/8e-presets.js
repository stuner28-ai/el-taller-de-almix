
/* ============================== DISEÑOS LISTOS ============================== */
const PRESETS = {
  letrero: [['👶 Bebé', { modo: 'inicial', texto: 'Mila', font: 'Pacifico', fontI: 'Fredoka', c1: '#ff8fab', c3: '#ffe5ec', c2: '#ffffff', adorno: 'estrella', adPos: 'derecha', base: 'contorno', sub: '' }],
    ['💍 Boda', { modo: 'nombre', texto: 'Ana & Luis', font: 'Great Vibes', tam: 45, sub: '12 · 10 · 2026', fontS: 'Poppins', tamS: 9, base: 'placa', formaPlaca: 'ovalo', c1: '#c9a227', c2: '#ffffff', adorno: 'corazon', adPos: 'arriba' }],
    ['🎮 Gamer', { modo: 'nombre', texto: 'PLAYER 1', font: 'Bangers', tam: 40, base: 'contorno', c1: '#00f5d4', c2: '#1a1a2e', cont: 1.5, cCont: '#f15bb5', adorno: 'rayo', adPos: 'ambos', tsInc: 8, sub: '' }],
    ['🧸 Infantil', { modo: 'nombre', texto: 'Tomás', font: 'Luckiest Guy', tam: 40, base: 'placa', formaPlaca: 'nube', c1: '#4cc9f0', c2: '#ffffff', fondo: 'estrellas', cFondo: '#ffd166', adorno: 'sol', adPos: 'derecha', sub: '' }],
    ['◻️ Minimalista', { modo: 'nombre', texto: 'Hogar', font: 'Montserrat', tam: 40, base: 'ninguna', c1: '#222222', adorno: 'ninguno', sub: '' }]],
  llavero: [['❤️ Corazón', { fuente: 'texto', texto: 'Sofía', font: 'Pacifico', adorno: 'corazon', adPos: 'derecha', formaBase: 'contorno', c1: '#ffffff', c2: '#ff6b8a' }],
    ['⚽ Fútbol', { fuente: 'texto', texto: 'Mateo 10', font: 'Bebas Neue', adorno: 'pelota', adPos: 'izquierda', formaBase: 'contorno', c1: '#111111', c2: '#ffffff' }],
    ['🐾 Mascota', { fuente: 'texto', texto: 'Toby', font: 'Fredoka', adorno: 'huella', adPos: 'derecha', formaBase: 'redondeado', c1: '#5c4033', c2: '#ffd166' }],
    ['💎 Elegante', { fuente: 'texto', texto: 'Valentina', font: 'Great Vibes', tam: 16, adorno: 'diamante', adPos: 'izquierda', formaBase: 'etiqueta', c1: '#c9a227', c2: '#1d1f2b' }],
    ['⚡ Gamer', { fuente: 'texto', texto: 'GG', font: 'Bangers', tam: 18, adorno: 'rayo', adPos: 'ambos', formaBase: 'hexagono', c1: '#00f5d4', c2: '#1a1a2e' }]],
  qr: [['📸 Instagram', { tipo: 'url', url: 'https://instagram.com/eltallerdealmix', etiqueta: 'Síguenos', icono: 'corazon', modulo: 'redondo', c1: '#833ab4', c2: '#ffffff', agujero: false, lado: 60 }],
    ['💬 WhatsApp', { tipo: 'wa', etiqueta: 'Pedidos por WhatsApp', icono: 'ninguno', modulo: 'cuadrado', c1: '#128c4b', c2: '#ffffff', agujero: false, lado: 60 }],
    ['📶 WiFi', { tipo: 'wifi', etiqueta: 'WiFi gratis', icono: 'ninguno', modulo: 'puntos', c1: '#1d3557', c2: '#ffffff', agujero: false, lado: 60 }],
    ['🍽️ Menú', { tipo: 'url', url: 'https://tu-menu.com', etiqueta: 'Ver menú', icono: 'estrella', modulo: 'redondo', c1: '#2b2d42', c2: '#f1faee', lado: 70, agujero: false }],
    ['🔑 Llavero QR', { tipo: 'url', lado: 30, etiqueta: '', agujero: true, quiet: 1, modulo: 'cuadrado', icono: 'ninguno' }]],
  senal: [['🟢 Abierto', { icono: 'ninguno', texto: 'ABIERTO', texto2: 'Lun a Sáb · 9 a 19 h', font: 'Montserrat', c1: '#1d3557', c2: '#f1faee' }],
    ['📶 WiFi', { icono: 'wifi', texto: 'WiFi', texto2: 'Red: MiLocal\nClave: 12345678', font: 'Montserrat', c1: '#264653', c2: '#e9c46a' }],
    ['🚻 Baño', { icono: 'bano', texto: 'BAÑO', texto2: '', font: 'Montserrat', ancho: 150, alto: 90, c1: '#222222', c2: '#ffffff' }],
    ['☕ Café', { icono: 'cafe', texto: 'Café', texto2: 'Recién hecho', font: 'Pacifico', c1: '#6f4518', c2: '#ffe8d6' }]],
  bebe: [['☁️ Nube rosa', { forma: 'nube', c1: '#ffd6e0', c2: '#ffffff', deco: 'estrellas', font: 'Pacifico' }], ['⭐ Estrella celeste', { forma: 'estrella', c1: '#a8dadc', c2: '#ffffff', deco: 'ninguna', font: 'Fredoka' }],
    ['💗 Corazón', { forma: 'corazon', c1: '#ffb4a2', c2: '#ffffff', deco: 'corazones', font: 'Pacifico' }], ['📜 Clásica', { forma: 'rect', c1: '#f1e3d3', c2: '#6d597a', deco: 'ninguna', font: 'Dancing Script' }]],
  topper: [['🎂 Cumple', { texto: 'Feliz\nCumple', font: 'Pacifico', adorno: 'estrella', adPos: 'arriba', c1: '#f4c430' }], ['💍 Boda', { texto: 'Mr & Mrs', font: 'Great Vibes', adorno: 'corazon', adPos: 'arriba', c1: '#c9a227' }],
    ['🍼 Baby shower', { texto: 'Oh Baby', font: 'Pacifico', adorno: 'luna', adPos: 'arriba', c1: '#a8dadc' }], ['👑 15 años', { texto: 'Mis 15', font: 'Great Vibes', adorno: 'corona', adPos: 'arriba', c1: '#e0aaff' }]],
  medalla: [['🥇 Oro', { centro: '1°', adorno: 'ninguno', c1: '#d4a017', c2: '#fff3c4', laureles: true }], ['🥈 Plata', { centro: '2°', adorno: 'ninguno', c1: '#b8c0c8', c2: '#ffffff', laureles: true }], ['🥉 Bronce', { centro: '3°', adorno: 'ninguno', c1: '#b06c3a', c2: '#ffe0c2', laureles: true }],
    ['⚽ Fútbol', { adorno: 'pelota', arriba: 'TORNEO DE FÚTBOL', abajo: '2026', formaM: 'escudo' }], ['🎒 Escolar', { adorno: 'estrella', arriba: 'MEJOR COMPAÑERO', abajo: '5° GRADO', formaM: 'insignia' }]],
  camiseta: [['🇦🇷 Albiceleste', { diseno: 'vertical', c1: '#75aadb', c5: '#ffffff', c2: '#1d3557', ribete: true, c3: '#1d3557' }], ['🔴 Roja', { diseno: 'liso', c1: '#d62828', c2: '#ffffff', c3: '#003049' }],
    ['⚪ Banda', { diseno: 'banda', c1: '#ffffff', c5: '#d62828', c2: '#111111', c3: '#d62828' }], ['🌗 Mitades', { diseno: 'mitades', c1: '#1d3557', c5: '#f4c430', c2: '#ffffff', c3: '#f4c430' }]],
  jarron: [['🌀 Espiral', { perfil: 'botella', textura: 'espiral', ondas: 0, amp: 0, torsion: 0, lados: 0 }], ['🌷 Tulipán', { perfil: 'tulipan', ondas: 12, amp: 2.5, torsion: 60, textura: 'ninguna', lados: 0 }],
    ['⬡ Moderno', { perfil: 'cilindro', lados: 6, torsion: 120, ondas: 0, amp: 0, textura: 'ninguna' }], ['🫧 Burbujas', { perfil: 'anfora', textura: 'puntos', ondas: 0, amp: 0, torsion: 0, lados: 0 }]],
  lampara: [['⭐ Estrellas', { patron: 'estrellas', rep: 8, cono: 100 }], ['🐝 Panal', { patron: 'panal', rep: 10, cono: 100 }], ['💗 Corazones', { patron: 'corazones', rep: 7, cono: 100 }], ['🌿 Cono orgánico', { patron: 'voronoi', cono: 70 }]],
  reloj: [['🏛️ Romano', { marcas: 'romanos', forma: 'circulo', font: 'Roboto Slab', c1: '#f5f0e6', c2: '#2b2d42' }], ['⚫ Moderno', { marcas: 'puntos', forma: 'circulo', texto: '', c1: '#1d1f2b', c2: '#ffffff' }], ['🎈 Infantil', { marcas: 'arabes', forma: 'insignia', font: 'Fredoka', c1: '#ffd166', c2: '#118ab2' }]],
  recuerdos: [['💍 Boda', { evento: 'Boda Ana & Luis · 12.10.26', font: 'Great Vibes', adorno: 'corazon', c1: '#ffffff', c2: '#c9a227' }], ['👑 15 años', { evento: 'Mis 15 · Valentina', font: 'Pacifico', adorno: 'corona', c1: '#ffffff', c2: '#b05c8a' }],
    ['🕊️ Bautismo', { evento: 'Mi bautismo · Tomás', font: 'Dancing Script', adorno: 'estrella', c1: '#ffffff', c2: '#4cc9f0' }], ['🎉 Cumple', { evento: 'Gracias por venir · 6 años', font: 'Luckiest Guy', adorno: 'estrella', c1: '#ffffff', c2: '#f72585' }]],
  neon: [['🍸 Bar', { texto: 'Bar', font: 'Pacifico', tam: 60 }], ['💗 Love', { texto: 'Love', font: 'Great Vibes', tam: 60 }], ['🎮 Game', { texto: 'GAME', font: 'Bangers', tam: 50 }]],
  posavasos: [['☕ Café', { modo: 'texto', texto: 'Café\ncon amor', font: 'Pacifico', forma: 'circulo', borde: true, fondo: 'ninguno', c1: '#3d2b1f', c2: '#f4a261', c3: '#ffffff' }], ['🌿 Hogar', { modo: 'adorno', adorno: 'flor', forma: 'hexagono', borde: true, fondo: 'puntos', c1: '#f1faee', c2: '#2a9d8f', c3: '#2a9d8f', cFondo: '#a8dadc' }], ['🍺 Bar', { modo: 'texto', texto: 'SALUD!', font: 'Bebas Neue', forma: 'insignia', borde: false, fondo: 'rayas', c1: '#1d1f2b', c3: '#ffd166', cFondo: '#444a5e' }], ['❤️ Pareja', { modo: 'adorno', adorno: 'corazon', forma: 'cuadrado', borde: true, fondo: 'corazones', fondoTam: 8, c1: '#ffffff', c2: '#e63946', c3: '#e63946', cFondo: '#ffc2c7' }]],
  tarjeta: [['🖤 Clásica', { nombre: 'El taller de Almix', cargo: 'Impresiones 3D', datos: 'WhatsApp 11 5555-5555\n@eltallerdealmix', font: 'Righteous', c1: '#1d1f2b', c2: '#ffffff' }], ['🌸 Pastel', { nombre: 'Sofía Díaz', cargo: 'Diseño y regalos', datos: 'sofia@correo.com\n@sofi.regalos', font: 'Dancing Script', font2: 'Poppins', c1: '#ffd6e0', c2: '#c9184a', radio: 8 }], ['🧡 Sin QR', { nombre: 'Mateo López', cargo: 'Electricista', datos: 'Tel. 11 4444-4444\nZona norte', font: 'Bebas Neue', qr: false, c1: '#ff6a3d', c2: '#1d1f2b' }]],
  pin: [['💖 Amo el 3D', { modo: 'texto', texto: 'Amo\nel 3D', font: 'Luckiest Guy', forma: 'circulo', c1: '#fc6c85', c2: '#ffffff', c3: '#ffffff' }], ['⭐ Estrella', { modo: 'adorno', adorno: 'rayo', forma: 'estrella', c1: '#ffd166', c2: '#1d1f2b', c3: '#1d1f2b' }], ['🐾 Huellita', { modo: 'adorno', adorno: 'huella', forma: 'corazon', c1: '#8ecae6', c2: '#ffffff', c3: '#023047' }], ['✍️ Nombre', { modo: 'texto', texto: 'Lola', font: 'Pacifico', forma: 'contorno', c1: '#7b2cbf', c3: '#ffffff' }]],
  estaca: [['🌿 Albahaca', { texto: 'Albahaca', font: 'Baloo 2', adorno: 'hoja', forma: 'rect', c1: '#2e8b57', c2: '#ffffff' }], ['🍅 Tomate', { texto: 'Tomate\nRiego diario', font: 'Fredoka', adorno: 'sol', forma: 'bandera', c1: '#c0392b', c2: '#ffffff' }], ['🌸 Flores', { texto: 'Mis flores', font: 'Dancing Script', adorno: 'flor', forma: 'nube', c1: '#ffffff', c2: '#e75480' }], ['🦋 Jardín', { texto: 'Jardín de Ana', font: 'Pacifico', adorno: 'mariposa', forma: 'ovalo', anchoC: 90, altoC: 32, c1: '#264653', c2: '#e9c46a' }]],
  stencil: [['🔠 Letras', { fuente: 'texto', texto: 'HOLA', font: 'Allerta Stencil', ancho: 160, alto: 80, puentes: true }], ['📦 Cajas', { fuente: 'texto', texto: 'FRÁGIL', font: 'Big Shoulders Stencil Display', ancho: 200, alto: 70, puentes: true }], ['🏷️ Nombre', { fuente: 'texto', texto: 'Mateo', font: 'Fredoka', ancho: 150, alto: 70, puentes: true, dirP: 'v' }], ['⭐ Dibujo', { fuente: 'imagen', ancho: 120, alto: 120, puentes: true }]],
  senalador: [['🌟 Nombre', { texto: 'Valentina', font: 'Dancing Script', adorno: 'estrella', forma: 'recta', c1: '#6a5acd', c2: '#ffffff' }], ['📚 Lector', { texto: 'Un capítulo más', font: 'Pacifico', adorno: 'corazon', forma: 'cinta', c1: '#264653', c2: '#e9c46a' }], ['🎓 Egresados', { texto: 'Promo 2026', font: 'Bebas Neue', adorno: 'ninguno', forma: 'punta', fondo: 'estrellas', c1: '#1d3557', c2: '#f1faee', cFondo: '#457b9d' }]],
  iman: [['👋 Hola', { fuente: 'texto', texto: 'Hola', font: 'Pacifico', forma: 'contorno', adorno: 'corazon', adPos: 'derecha', fondo: 'ninguno' }], ['🏔️ Recuerdo', { fuente: 'texto', texto: 'Bariloche', font: 'Bebas Neue', forma: 'escudo', adorno: 'ninguno', fondo: 'puntos' }],
    ['🏠 Familia', { fuente: 'texto', texto: 'Familia', font: 'Dancing Script', forma: 'corazon', adorno: 'ninguno', fondo: 'ninguno' }]],
};
for (const [id, list] of Object.entries(PRESETS)) { const t = TOOLS.find(x => x.id === id); if (t) t.presets = list; }
function applyPreset(i) {
  const t = S.tool, pr = t.presets[i][1], d = defaults(t);
  for (const f of t.params) if (f.t === 'img' || f.t === 'file') delete d[f.k];
  Object.assign(S.state, d, pr);
  const save = {}; for (const g of t.params) if (g.k && g.t !== 'img' && g.t !== 'file') save[g.k] = S.state[g.k]; store.set('tool.' + t.id, save);
  renderParams(); histPush(); rebuild(true); toast('Diseño aplicado: ' + t.presets[i][0] + ' · cámbialo como quieras');
}
$('#params').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (b) applyPreset(+b.dataset.preset); });

/* ============================== PRECIO FIJO POR PRODUCTO ============================== */
const fixedPrices = () => store.get('fixedPrices') || {};
$('#estPill').addEventListener('click', async () => {
  if (CUSTOMER || !S.tool) return; const cur = fixedPrices()[S.tool.id] || 0, e = estimate();
  const r = await formDialog('Precio de venta de este producto', [{ k: 'p', label: `Precio fijo (0 = usar el calculado: ${money(e ? e.calc ?? e.price : 0)})`, t: 'num', v: cur }]); if (!r) return;
  const all = fixedPrices(); if (+r.p > 0) all[S.tool.id] = +r.p; else delete all[S.tool.id]; store.set('fixedPrices', all); updateEstimate(); toast(+r.p > 0 ? 'Precio fijo guardado ✔ (también va en el enlace para clientes)' : 'Se usa el precio calculado');
});
$('#ddBiz').closest('.dd').querySelector('.ddm').insertAdjacentHTML('beforeend', '<button class="navbtn" id="navDesigns">📂 Mis diseños</button>');
$('#navDesigns').addEventListener('click', () => { $('#dd').classList.remove('open'); openDesigns(null); });
