
/* ============================== CONFIGURACIÓN DE IMPRESIÓN RECOMENDADA ============================== */
/* Perfiles base: capa (mm), paredes, relleno (%), patrón, capas superiores/inferiores, soportes, borde (mm), planchado, modo jarrón */
const CFG_BASE = {
  texto: { name: 'Piezas planas con relieve', layer: 0.16, walls: 3, infill: 20, pattern: 'gyroid', top: 6, bottom: 4, support: false, brim: 0, ironing: true, seam: 'back', material: 'PLA', tips: ['Planchado en la cara superior para un acabado liso.', 'Cambio de color por capa o 3MF multicolor.'] },
  lito: { name: 'Litofanía', layer: 0.12, walls: 4, infill: 100, pattern: 'zig-zag', top: 6, bottom: 4, support: false, brim: 5, ironing: false, seam: 'back', material: 'PLA blanco o natural', tips: ['100 % de relleno para que la luz pase pareja.', 'Velocidad de pared exterior baja (≈ 60 mm/s).', 'Si está de pie, usa borde para que no se despegue.'] },
  relieve: { name: 'Relieve', layer: 0.12, walls: 3, infill: 15, pattern: 'gyroid', top: 5, bottom: 4, support: false, brim: 0, ironing: false, seam: 'back', material: 'PLA mate', tips: ['Capa fina para ver más detalle.', 'PLA mate resalta mejor las sombras.'] },
  org: { name: 'Organizador', layer: 0.2, walls: 3, infill: 15, pattern: 'grid', top: 4, bottom: 4, support: false, brim: 0, ironing: false, seam: 'aligned', material: 'PLA o PETG', tips: ['Paredes de 3 líneas para que sea rígido.'] },
  deco: { name: 'Decoración', layer: 0.16, walls: 3, infill: 12, pattern: 'gyroid', top: 5, bottom: 4, support: false, brim: 0, ironing: false, seam: 'aligned', material: 'PLA', tips: [] },
  terreno: { name: 'Terreno', layer: 0.12, walls: 2, infill: 10, pattern: 'gyroid', top: 6, bottom: 3, support: false, brim: 0, ironing: false, seam: 'aligned', material: 'PLA mate', tips: ['Capa fina para que las curvas de nivel se vean suaves.'] },
  pieza: { name: 'Pieza funcional', layer: 0.2, walls: 4, infill: 25, pattern: 'gyroid', top: 5, bottom: 4, support: false, brim: 0, ironing: false, seam: 'aligned', material: 'PETG', tips: [] },
};
const CFG_TOOL = {
  litofania: ['lito'], lampara: ['lito', { brim: 0 }], abanico: ['lito', { brim: 0, tips: ['Imprime cada hoja plana sobre la cama.'] }], fotopuzzle: ['lito', { brim: 0 }], litobox: ['lito'], lightbox: ['texto', { ironing: false, layer: 0.16 }], shadowbox: ['texto', { ironing: false, layer: 0.16 }],
  letrero: ['texto'], llavero: ['texto', { walls: 4 }], lote: ['texto', { walls: 4 }], recuerdos: ['texto', { walls: 4 }], sello: ['texto', { ironing: false, layer: 0.12, tips: ['Capa 0.12 para que el relieve del sello salga nítido.'] }],
  equipaje: ['texto', { walls: 3, infill: 40, material: 'PETG o TPU' }],
  portalapiz: ['texto', { walls: 3, infill: 100, tips: ['La placa va apoyada en la cama y el tubo arriba: no hacen falta soportes.'] }],
  nombrelapiz: ['texto', { walls: 3, infill: 100, tips: ['Imprímelo acostado, con las letras apoyadas en la cama: el agujero sale sin soportes.'] }],
  idescolar: ['texto', { walls: 3, infill: 100, material: 'PETG', tips: ['Si lleva chip NFC, agrega la pausa a la altura indicada.'] }],
  nfcstand: ['pieza', { walls: 3, infill: 20, support: false, tips: ['Se imprime parado: no necesita soportes.', 'Mete el sticker NFC por la ranura de arriba al terminar.'] }],
  braille: ['texto', { layer: 0.12, walls: 3, infill: 30, ironing: false, tips: ['Capa de 0.12 mm: los puntos de braille salen redondos.', 'Sin planchado, para no aplastar los puntos.', 'Pide que una persona que lea braille revise el cartel.'] }],
  colgante: ['texto', { walls: 3, infill: 25 }], copa: ['texto', { walls: 3, infill: 100, material: 'PETG o TPU', tips: ['PETG o TPU: el anillo se abre sin quebrarse.'] }],
  servilletero: ['pieza', { walls: 3, infill: 20, support: false, tips: ['Se imprime parado, como sale en pantalla: no necesita soportes.', 'Para gastronomía usa PETG.'] }], centromesa: ['pieza', { walls: 3, infill: 15, support: false, tips: ['Usa velitas LED: una vela encendida derrite el plástico.', 'Si el cartel es muy alto, elige “Cartel aparte” e imprímelo acostado.'] }],
  regla: ['texto', { walls: 3, infill: 100, tips: ['100 % de relleno para que la regla no se doble.'] }], lapiz: ['texto', { walls: 3, infill: 100 }], tope: ['texto', { walls: 3, infill: 100, ironing: false, tips: ['Escudo apoyado en la cama y tubo hacia arriba: no necesita soportes.', 'Cambio de color en las primeras capas para la inicial, o usa el 3MF multicolor.'] }], etiqueta: ['texto', { walls: 2, infill: 100 }], medallaid: ['texto', { walls: 3, infill: 100, material: 'PETG o TPU', tips: ['Medalla clara y QR oscuro: se escanea mejor.', 'PETG o TPU aguantan el uso diario y el agua.'] }],
  tarjeta: ['texto', { layer: 0.12, walls: 2, infill: 100, tips: ['Capa de 0.12 mm para que las letras chicas salgan nítidas.', 'Cambia de filamento en la primera capa del relieve o usa el 3MF multicolor.'] }], pin: ['texto', { walls: 3, infill: 40, tips: ['Imprime con el rebaje hacia abajo: queda oculto y la cara de adelante sale lisa.'] }],
  estaca: ['texto', { walls: 4, infill: 30, material: 'PETG o ASA (exterior)', tips: ['Imprímela acostada: la estaca queda más fuerte.', 'PETG o ASA aguantan sol y riego mejor que el PLA.'] }], stencil: ['texto', { walls: 2, infill: 100, ironing: false, layer: 0.2, top: 3, bottom: 3, tips: ['Primera capa bien pegada: las partes finas se levantan fácil.', 'Despega la plantilla despacio, con la cama fría.'] }],
  iman: ['texto'], posavasos: ['texto', { walls: 3, tips: ['Para tazas calientes imprime en PETG.'] }], senalador: ['texto', { walls: 3, infill: 100, ironing: false, tips: ['100 % de relleno: queda flexible y no se quiebra.'] }], qr: ['texto', { tips: ['Planchado para un QR más fácil de escanear.', 'Colores con mucho contraste.'] }], senal: ['texto'], medalla: ['texto'], nfc: ['texto', { tips: ['Agrega la pausa para insertar el chip.'] }], bebe: ['texto'], cancion: ['texto'], camiseta: ['texto'], mascotaqr: ['texto', { walls: 4 }], topper: ['texto', { walls: 4, infill: 100, ironing: false, tips: ['100 % de relleno: los palitos quedan firmes.', 'Usa PLA nuevo y limpio si tocará la torta.'] }], estrellas: ['texto', { layer: 0.12 }], marco: ['texto', { ironing: false, layer: 0.2 }],
  cortador: ['pieza', { walls: 2, infill: 100, layer: 0.2, material: 'PLA o PETG apto alimentos', tips: ['Pared de 2 líneas: corta bien y es fuerte.'] }],
  relieve: ['relieve'], foto3d: ['relieve'], croma: ['relieve', { walls: 2, infill: 100, tips: ['Usa la altura de capa indicada en la tabla de colores.', 'Primera capa igual a la altura de capa o el doble.'] }], vector: ['deco'], pixel: ['deco', { layer: 0.2 }],
  bento: ['org'], caja: ['org'], hexorg: ['org', { walls: 2, infill: 10 }], gridfinity: ['org', { tips: ['Altura de capa 0.2 mantiene las medidas estándar.'] }],
  jarron: ['deco', { layer: 0.24, walls: 1, infill: 0, top: 0, bottom: 4, spiral: true, tips: ['Modo jarrón (espiral) activado: una sola pared continua.', 'Boquilla de 0.6 mm da jarrones más firmes.'] }],
  maceta: ['org', { material: 'PETG', tips: ['PETG aguanta mejor la humedad.'] }], mascota: ['pieza', { tips: ['PETG y lavado a mano para agua y comida.'] }],
  dados: ['deco', { layer: 0.12, infill: 25, walls: 4 }], letras: ['deco', { layer: 0.2, infill: 10, walls: 3 }], reloj: ['texto', { layer: 0.2 }], neon: ['org', { tips: ['Tapa difusora en PLA blanco o natural (2 capas).'] }],
  trofeo: ['deco', { support: true, tips: ['Soportes en árbol para las asas de la copa.'] }], soporte: ['pieza', { walls: 4, infill: 20 }],
  terreno: ['terreno'], terrapuzzle: ['terreno', { walls: 3 }], gpx: ['terreno'], horizonte: ['terreno', { layer: 0.16 }],
};
function printCfg(id = S.tool?.id, p = S.state) {
  const [b, o] = CFG_TOOL[id] || ['deco'], base = CFG_BASE[b], c = { ...base, ...(o || {}), tips: [...base.tips, ...((o && o.tips) || [])] };
  if (id === 'croma' && p && p.capa) c.layer = +p.capa;
  if (id === 'jarron' && p && p.modo === 'hueco') Object.assign(c, { spiral: false, walls: 2, infill: 0, top: 0, tips: c.tips.filter(t => !t.includes('jarrón')) });
  if (id === 'dados' && p && p.tipo && p.tipo !== 'd6') c.support = true;
  if (id === 'litofania' && p && p.forma !== 'plana') c.brim = 0;
  const PR = printer();
  if (PR.colors > 1 && S.parts && new Set(S.slots || []).size > 1) c.tips = [...c.tips, PR.slot === 'Cabezal' ? 'Multicolor con cabezales: casi sin purga, deja la torre de limpieza chica.' : 'Multicolor: activa "Purgar en el relleno" para ahorrar filamento.'];
  return c;
}
/* Claves de OrcaSlicer (Creality Print, Snapmaker Orca, Bambu Studio y Orca usan los mismos nombres) */
function cfgToOrca(c) {
  const m = { layer_height: c.layer.toFixed(2), wall_loops: String(c.walls), sparse_infill_density: c.infill + '%', top_shell_layers: String(c.top), bottom_shell_layers: String(c.bottom), enable_support: c.support ? '1' : '0', brim_type: c.brim ? 'outer_only' : 'no_brim', ironing_type: c.ironing ? 'top' : 'no ironing', seam_position: c.seam };
  if (c.infill > 0 && c.infill < 100) m.sparse_infill_pattern = c.pattern;
  if (c.support) { m.support_type = 'tree(auto)'; m.support_on_build_plate_only = '1'; }
  if (c.brim) m.brim_width = String(c.brim);
  if (c.spiral) m.spiral_mode = '1';
  return m;
}
function cfgText(c) {
  return [`Configuración recomendada · ${S.tool.name} · ${printer().name}`, '',
    `Altura de capa: ${c.layer.toFixed(2)} mm`, `Paredes: ${c.walls}`, `Relleno: ${c.infill} %${c.infill > 0 && c.infill < 100 ? ' (' + c.pattern + ')' : ''}`, `Capas superiores / inferiores: ${c.top} / ${c.bottom}`,
    `Soportes: ${c.support ? 'sí, en árbol, solo desde la cama' : 'no'}`, `Borde (brim): ${c.brim ? c.brim + ' mm' : 'no'}`, `Planchado: ${c.ironing ? 'sí, cara superior' : 'no'}`, `Modo jarrón: ${c.spiral ? 'sí' : 'no'}`, `Material: ${c.material}`,
    ...(c.tips.length ? ['', 'Consejos:', ...c.tips.map(t => '• ' + t)] : [])].join('\n');
}
function renderCfgPill() {
  const el = $('#cfgPill'); if (!S.parts.length) return el.classList.add('hidden');
  const c = printCfg(); el.innerHTML = `⚙ ${c.layer.toFixed(2)} mm · ${c.infill} %${c.support ? ' · soportes' : ''}${c.spiral ? ' · jarrón' : ''}`; el.classList.remove('hidden'); el.title = cfgText(c);
}
$('#cfgPill').addEventListener('click', () => { const c = printCfg(), ex = $('#extra'); ex.innerHTML = `<b>⚙ Configuración recomendada</b> <span class="note">(ya va dentro del 3MF)</span><table>${[['Altura de capa', c.layer.toFixed(2) + ' mm'], ['Paredes', c.walls], ['Relleno', c.infill + ' %' + (c.infill > 0 && c.infill < 100 ? ' · ' + c.pattern : '')], ['Capas sup. / inf.', c.top + ' / ' + c.bottom], ['Soportes', c.support ? 'Sí (árbol)' : 'No'], ['Borde', c.brim ? c.brim + ' mm' : 'No'], ['Planchado', c.ironing ? 'Sí' : 'No'], ['Modo jarrón', c.spiral ? 'Sí' : 'No'], ['Material', c.material]].map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</table>${c.tips.length ? '<div class="note" style="margin-top:6px">' + c.tips.map(t => '• ' + esc(t)).join('<br>') + '</div>' : ''}` + ex.innerHTML; ex.classList.remove('hidden'); });
