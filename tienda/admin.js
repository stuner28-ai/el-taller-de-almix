/* Almix · panel de la tienda: productos (fotos, descripción, stock, precio y precio por cantidad) y contacto */
(function () {
  'use strict';
  const A = window.ALMIX, $ = id => document.getElementById(id);
  /* Pedido de entrar al taller (botón «Mi taller» de la tienda o la entrada de index.html). Sobrevive al link del correo, que abre otra pestaña. */
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const vieneDelCorreo = /access_token=|error_description=/.test(location.hash) || /[?&]code=/.test(location.search);
  if (/[?&]taller=1/.test(location.search)) { const v = leer('almix-ir'); if (!v || Date.now() - v.t > 15e3) localStorage.setItem('almix-ir', JSON.stringify({ t: Date.now(), boton: true })); }
  else if (!vieneDelCorreo) localStorage.removeItem('almix-ir');
  const irPendiente = () => { const v = leer('almix-ir'); return v && Date.now() - v.t < 36e5 ? v : null; };
  const sb = window.supabase.createClient(A.SB.url, A.SB.key, { auth: { persistSession: true, detectSessionInUrl: true } });
  let productos = [], ed = null, iniciado = false;
  const conFicha = () => !productos.length || 'medidas' in productos[0]; // la base ya tiene medidas, colores y modelos

  let tt;
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('ver'), 2600); }
  const ver = id => { for (const v of ['vLogin', 'vNo', 'vPanel']) $(v).classList.toggle('oculto', v !== id); };
  const esArchivo = f => f && !/^(https?:)?\//.test(f);
  document.addEventListener('click', e => { const b = e.target.closest('[data-cerrar]'); if (b) b.closest('dialog').close(); });

  /* ---------- sesión ---------- */
  async function arrancar() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { localStorage.removeItem('almix-acceso'); if (irPendiente()) { $('lTitulo').textContent = 'Entrar a Mi taller'; $('lNota').textContent = 'Solo para los administradores. Te mandamos un link a tu correo: abrilo en este mismo dispositivo.'; } ver('vLogin'); $('salir').classList.add('oculto'); return; }
    $('salir').classList.remove('oculto');
    if (iniciado) return; iniciado = true;
    const { data: ok, error } = await sb.rpc('es_admin_tienda');
    if (error) { iniciado = false; ver('vLogin'); $('fLogin').querySelector('output').textContent = 'No pudimos comprobar tu permiso. Revisá la conexión y recargá la página.'; return; }
    if (!ok) { for (const k of ['almix-acceso', 'almix-ir', 't3d.dueno']) localStorage.removeItem(k); $('noMail').textContent = session.user.email; ver('vNo'); return; }
    localStorage.setItem('almix-acceso', JSON.stringify({ uid: session.user.id, t: Date.now() }));
    $('irTaller').classList.remove('oculto');
    const ir = irPendiente(); localStorage.removeItem('almix-ir');
    if (ir && await entrarTaller(ir)) return;
    ver('vPanel'); await Promise.all([cargar(), cargarConf(), cargarPedidos()]);
  }
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN') arrancar(); if (ev === 'SIGNED_OUT') { iniciado = false; ver('vLogin'); } });
  /* Mi taller con la misma cuenta: vincula este dispositivo a los datos compartidos (si ya está vinculado, solo lo abre) */
  async function entrarTaller(ir) {
    const { data: code, error } = await sb.rpc('taller_codigo');
    if (error) { toast('No se pudo: ' + error.message); return false; }
    const s = leer('t3d.sync') || {}, conDatos = ['orders', 'catalog', 'almixIds', 'clients'].some(k => (leer('t3d.' + k) || []).length);
    const volver = '../index.html' + (ir.q || '?taller=1') + (ir.h || '#/');
    if (code) {
      // Si ya está vinculado vuelve a donde estaba; si no, se vincula (el taller pregunta antes y suma los datos de este dispositivo)
      const listo = s.code === code && (s.multi || !ir.boton);
      location.href = listo ? volver : '../index.html?taller=1#/vincular/' + code; return true;
    }
    if (ir.unir) { toast('Primero abrí Mi taller en el dispositivo donde lo usás siempre, así se guarda en la nube.'); return false; }
    if (conDatos || confirm('Tus productos todavía no están en la nube: abrí Mi taller primero en el dispositivo donde los cargaste. ¿Entrar igual, con el taller vacío?')) { location.href = volver; return true; }
    return false;
  }
  $('irTaller').onclick = async () => { const b = $('irTaller'); b.disabled = true; await entrarTaller({ boton: true }); b.disabled = false; };
  $('salir').onclick = async () => { localStorage.removeItem('almix-acceso'); await sb.auth.signOut({ scope: 'local' }); location.reload(); };
  $('fLogin').onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector('output'), b = e.target.querySelector('button'); b.disabled = true; out.textContent = 'Enviando…';
    const { error } = await sb.auth.signInWithOtp({ email: $('lMail').value.trim(), options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } });
    b.disabled = false;
    out.textContent = error ? 'No se pudo enviar: ' + error.message : '📩 Listo. Abrí el link que te llegó al correo desde este mismo dispositivo.';
  };

  /* ---------- pestañas ---------- */
  for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => {
    for (const o of document.querySelectorAll('[data-tab]')) { o.setAttribute('aria-selected', String(o === t)); $(o.dataset.tab).classList.toggle('oculto', o !== t); }
  };

  /* ---------- lista ---------- */
  async function cargar() {
    const { data, error } = await sb.from('tienda_productos').select('*').order('orden').order('nombre');
    if (error) { $('lista').innerHTML = '<p>Error cargando productos: ' + A.esc(error.message) + '</p>'; return; }
    productos = data || [];
    const cats = [...new Set(productos.map(p => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
    const sel = $('aCat'), prev = sel.value;
    sel.replaceChildren(new Option('Todas las categorías', ''), ...cats.map(c => new Option(c, c))); sel.value = cats.includes(prev) ? prev : '';
    $('cats').replaceChildren(...cats.map(c => new Option(c)));
    pintar();
  }
  function pintar() {
    const q = $('aBuscar').value.trim().toLowerCase(), f = $('aFiltro').value, c = $('aCat').value;
    const vis = productos.filter(p => p.activo).length, sp = productos.filter(p => !(+p.precio > 0)).length;
    $('resumen').innerHTML = `<span>${productos.length} productos</span><span>${vis} visibles</span><span>${productos.length - vis} ocultos</span><span>${sp} sin precio</span>`;
    const l = productos.filter(p => (!c || p.categoria === c) && (!q || (p.nombre + ' ' + p.categoria).toLowerCase().includes(q)) &&
      (f === 'todos' || (f === 'visibles' && p.activo) || (f === 'ocultos' && !p.activo) || (f === 'sinprecio' && !(+p.precio > 0)) || (f === 'sinstock' && p.stock === 0) || (f === 'incompletos' && A.faltantes(p).length)));
    if (!l.length) { $('lista').innerHTML = '<p class="nota">No hay productos con ese filtro.</p>'; return; }
    $('lista').replaceChildren(...l.map(p => {
      const d = document.createElement('div'); d.className = 'item' + (p.activo ? '' : ' apagado');
      const img = A.foto((p.fotos || [])[0]), esc = A.escalas(p);
      const falta = A.faltantes(p), mod = A.variantes(p).length, precio = +p.precio > 0 ? A.plata(p.precio) + (esc.length ? ` · ${esc.length} precio${esc.length > 1 ? 's' : ''} x cantidad` : '') : '<span class="pill warn">sin precio</span>';
      const stock = p.stock == null ? 'a pedido' : p.stock === 0 ? '<span class="pill warn">sin stock</span>' : 'stock ' + p.stock;
      d.innerHTML = `${img ? `<img loading="lazy" src="${A.esc(img)}" alt="">` : '<span class="ph">🧩</span>'}
        <div><strong>${A.esc(p.nombre)} <span class="pill ${p.activo ? 'si' : 'no'}">${p.activo ? 'visible' : 'oculto'}</span>${p.destacado ? '<span class="pill si">★</span>' : ''}</strong>
        <small>${A.esc(p.categoria)} · ${precio}${mod ? ` · ${mod} modelo${mod > 1 ? 's' : ''}` : ''} · ${stock}</small>${falta.length ? `<small class="falta">Le falta: ${falta.join(', ')}</small>` : ''}</div>
        <div class="acc"><button class="chico" data-a="vis">${p.activo ? 'Ocultar' : 'Mostrar'}</button><button class="chico primario" data-a="ed">Editar</button></div>`;
      d.querySelector('[data-a=ed]').onclick = () => abrir(p);
      d.querySelector('[data-a=vis]').onclick = async ev => {
        const nuevo = !p.activo;
        if (nuevo && !(+p.precio > 0) && !confirm('Este producto no tiene precio: en la tienda va a decir "Consultar precio". ¿Mostrarlo igual?')) return;
        ev.target.disabled = true;
        const { error } = await sb.from('tienda_productos').update({ activo: nuevo }).eq('id', p.id);
        if (error) { ev.target.disabled = false; return toast('No se pudo: ' + error.message); }
        p.activo = nuevo; pintar(); toast(nuevo ? 'Visible en la tienda' : 'Oculto');
      };
      return d;
    }));
  }
  $('aBuscar').oninput = pintar; $('aFiltro').onchange = pintar; $('aCat').onchange = pintar;
  $('nuevo').onclick = () => abrir(null);

  /* ---------- editor ---------- */
  function abrir(p) {
    ed = { nuevo: !p, id: p ? p.id : crypto.randomUUID(), fotos: [...((p && p.fotos) || [])], borrar: [], subidas: [], escalas: p ? A.escalas(p) : [], variantes: p ? A.variantes(p) : [], guardado: false };
    $('eTitulo').textContent = p ? 'Editar producto' : 'Nuevo producto';
    $('eNombre').value = p ? p.nombre : ''; $('eCat').value = p ? p.categoria : ($('aCat').value || '');
    $('eDesc').value = p ? p.descripcion || '' : '';
    $('eDeTaller').classList.toggle('oculto', !p || !/^taller:/.test(p.clave || ''));
    $('eFicha').classList.toggle('oculto', !conFicha());
    $('eMedidas').value = (p && p.medidas) || ''; $('eColores').value = ((p && p.colores) || []).join(', ');
    $('ePrecio').value = p && +p.precio > 0 ? +p.precio : ''; $('eStock').value = p && p.stock != null ? p.stock : '';
    $('eOrden').value = p ? p.orden : 0;
    $('eActivo').checked = p ? p.activo : true; $('eDest').checked = p ? p.destacado : false; $('ePerso').checked = p ? p.personalizable : false;
    $('eBorrar').classList.toggle('oculto', !p); $('eOut').textContent = ''; $('eSubiendo').textContent = '';
    pintarFotos(); pintarEscalas(); pintarVariantes();
    $('editor').showModal(); $('fProd').scrollTop = 0;
  }
  $('editor').addEventListener('close', () => {
    if ($('editor').open) return; // aviso atrasado de la vez anterior: ya se abrió otro producto
    // fotos subidas en un producto que no se guardó: se borran para no dejar basura
    if (ed && !ed.guardado && ed.subidas.length) sb.storage.from('tienda').remove(ed.subidas);
    ed = null;
  });

  function pintarFotos() {
    const box = $('eFotos');
    box.replaceChildren(...ed.fotos.map((f, i) => {
      const d = document.createElement('div'); d.className = 'f' + (i === 0 ? ' portada' : '');
      d.innerHTML = `<img src="${A.esc(A.foto(f))}" alt="Foto ${i + 1}">${i === 0 ? '<span class="tag">Portada</span>' : ''}<div class="bts">${i ? '<button type="button" data-a="p">Portada</button>' : '<span></span>'}<button type="button" data-a="x" aria-label="Quitar foto">✕</button></div>`;
      const p = d.querySelector('[data-a=p]'); if (p) p.onclick = () => { ed.fotos.unshift(...ed.fotos.splice(i, 1)); pintarFotos(); };
      d.querySelector('[data-a=x]').onclick = () => { const [q] = ed.fotos.splice(i, 1); if (esArchivo(q)) ed.borrar.push(q); pintarFotos(); };
      return d;
    }));
    if (ed.fotos.length < 10) {
      const l = document.createElement('label'); l.className = 'subir';
      l.innerHTML = '<span>📷<br>Agregar fotos</span><input type="file" accept="image/*" multiple>';
      l.querySelector('input').onchange = e => subir([...e.target.files]);
      box.append(l);
    }
  }
  async function achicar(file, max = 1600) {
    let bmp;
    try { bmp = await createImageBitmap(file); }
    catch (e) { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer ' + file.name + '. Probá con JPG o PNG.')); i.src = URL.createObjectURL(file); }); }
    // Las tarjetas del catálogo son cuadradas: una foto alta o ancha se completa hasta el cuadrado estirando
    // el borde del fondo, así no se recorta el producto ni la marca de agua de la esquina.
    const w = bmp.width, h = bmp.height, s = Math.min(1, max / Math.max(w, h));
    const fw = Math.round(w * s), fh = Math.round(h * s), lado = Math.max(fw, fh), cuadrar = Math.abs(fw - fh) > 2;
    const c = document.createElement('canvas'); c.width = cuadrar ? lado : fw; c.height = cuadrar ? lado : fh;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    const x = (c.width - fw) / 2, y = (c.height - fh) / 2;
    if (cuadrar && fh > fw) { g.drawImage(bmp, 0, 0, 1, h, 0, 0, Math.ceil(x) + 1, lado); g.drawImage(bmp, w - 1, 0, 1, h, Math.floor(x + fw) - 1, 0, lado - Math.floor(x + fw) + 1, lado); }
    if (cuadrar && fw > fh) { g.drawImage(bmp, 0, 0, w, 1, 0, 0, lado, Math.ceil(y) + 1); g.drawImage(bmp, 0, h - 1, w, 1, 0, Math.floor(y + fh) - 1, lado, lado - Math.floor(y + fh) + 1); }
    g.drawImage(bmp, x, y, fw, fh);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
  }
  async function subir(files) {
    const lugar = 10 - ed.fotos.length; if (files.length > lugar) toast(`Solo entran ${lugar} foto${lugar === 1 ? '' : 's'} más`);
    files = files.slice(0, lugar); if (!files.length) return;
    $('eGuardar').disabled = true;
    try {
      for (const [i, f] of files.entries()) {
        $('eSubiendo').textContent = `Subiendo foto ${i + 1} de ${files.length}…`;
        const blob = await achicar(f);
        const ruta = ed.id + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
        const { error } = await sb.storage.from('tienda').upload(ruta, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
        if (error) throw new Error(error.message);
        ed.fotos.push(ruta); ed.subidas.push(ruta); pintarFotos();
      }
      $('eSubiendo').textContent = '';
    } catch (e) { $('eSubiendo').textContent = 'No se pudo subir: ' + (e.message || e); }
    finally { $('eGuardar').disabled = false; }
  }

  function pintarEscalas() {
    const cab = document.createElement('div'); cab.className = 'esc-fila nota'; cab.innerHTML = '<span>Desde (unidades)</span><span>Precio c/u ($)</span><span></span>';
    $('eEscalas').replaceChildren(...(ed.escalas.length ? [cab] : []), ...ed.escalas.map((e, i) => {
      const d = document.createElement('div'); d.className = 'esc-fila';
      d.innerHTML = `<input type="number" min="2" step="1" inputmode="numeric" aria-label="Desde cuántas unidades" placeholder="Ej.: 10" value="${e.desde || ''}"><input type="number" min="0" step="1" inputmode="decimal" aria-label="Precio por unidad" placeholder="Ej.: 900" value="${e.precio || ''}"><button type="button" class="chico" aria-label="Quitar">✕</button>`;
      const [a, b] = d.querySelectorAll('input');
      a.oninput = () => { e.desde = +a.value; }; b.oninput = () => { e.precio = +b.value; };
      d.querySelector('button').onclick = () => { ed.escalas.splice(i, 1); pintarEscalas(); };
      return d;
    }));
  }
  $('eAddEsc').onclick = () => { const u = ed.escalas[ed.escalas.length - 1]; ed.escalas.push({ desde: u ? u.desde * 2 || '' : 10, precio: '' }); pintarEscalas(); };

  function pintarVariantes() {
    $('eVariantes').replaceChildren(...ed.variantes.map((v, i) => {
      const d = document.createElement('div'); d.className = 'esc-fila';
      d.innerHTML = `<input maxlength="60" aria-label="Nombre del modelo" placeholder="Ej.: Sin frasco" value="${A.esc(v.nombre)}"><input type="number" min="0" step="1" inputmode="decimal" aria-label="Precio del modelo" placeholder="Precio" value="${v.precio || ''}"><button type="button" class="chico" aria-label="Quitar">✕</button>`;
      const [a, b] = d.querySelectorAll('input');
      a.oninput = () => { v.nombre = a.value.trim(); }; b.oninput = () => { v.precio = +b.value || null; };
      d.querySelector('button').onclick = () => { ed.variantes.splice(i, 1); pintarVariantes(); };
      return d;
    }));
  }
  $('eAddVar').onclick = () => { ed.variantes.push({ nombre: '', precio: null }); pintarVariantes(); $('eVariantes').lastElementChild.querySelector('input').focus(); };

  $('fProd').onsubmit = async e => {
    e.preventDefault(); const out = $('eOut');
    const nombre = $('eNombre').value.trim(), categoria = $('eCat').value.trim();
    const precio = +$('ePrecio').value || 0, stockV = $('eStock').value.trim();
    if (!nombre) return ($('eNombre').focus(), out.textContent = 'Falta el nombre.');
    if (!categoria) return ($('eCat').focus(), out.textContent = 'Falta la categoría.');
    const esc = ed.escalas.filter(x => x.desde || x.precio);
    for (const x of esc) {
      if (!(Math.floor(x.desde) >= 2) || !(+x.precio > 0)) return out.textContent = 'Revisá los precios por cantidad: "desde" tiene que ser 2 o más y el precio mayor a 0.';
      if (precio > 0 && +x.precio >= precio) return out.textContent = `El precio desde ${x.desde} unidades (${A.plata(x.precio)}) tendría que ser menor al precio por unidad (${A.plata(precio)}).`;
    }
    if (new Set(esc.map(x => Math.floor(x.desde))).size !== esc.length) return out.textContent = 'Hay dos precios por cantidad con el mismo "desde".';
    if (esc.length && !(precio > 0)) return out.textContent = 'Para usar precio por cantidad, cargá primero el precio por unidad.';
    const vars = ed.variantes.filter(v => v.nombre || v.precio);
    if (vars.some(v => !v.nombre)) return out.textContent = 'A un modelo le falta el nombre.';
    if (new Set(vars.map(v => v.nombre)).size !== vars.length) return out.textContent = 'Hay dos modelos con el mismo nombre.';
    const activo = $('eActivo').checked;
    if (activo && !(precio > 0) && !confirm('Sin precio: en la tienda va a decir "Consultar precio". ¿Guardar igual?')) return;
    const fila = {
      nombre, categoria, descripcion: $('eDesc').value.trim(), precio,
      escalas: esc.map(x => ({ desde: Math.floor(x.desde), precio: +x.precio })).sort((a, b) => a.desde - b.desde),
      stock: stockV === '' ? null : Math.max(0, Math.floor(+stockV)), fotos: ed.fotos, activo,
      destacado: $('eDest').checked, personalizable: $('ePerso').checked, orden: Math.floor(+$('eOrden').value || 0)
    };
    if (conFicha()) Object.assign(fila, { medidas: $('eMedidas').value.trim(), colores: [...new Set($('eColores').value.split(/[,;]/).map(c => c.trim()).filter(Boolean))], variantes: vars });
    $('eGuardar').disabled = true; out.textContent = 'Guardando…';
    const q = ed.nuevo ? sb.from('tienda_productos').insert({ id: ed.id, ...fila }) : sb.from('tienda_productos').update(fila).eq('id', ed.id);
    const { error } = await q;
    $('eGuardar').disabled = false;
    if (error) return out.textContent = 'No se pudo guardar: ' + error.message;
    if (ed.borrar.length) await sb.storage.from('tienda').remove(ed.borrar);
    ed.guardado = true; $('editor').close(); toast('Guardado ✔'); cargar();
  };
  $('eBorrar').onclick = async () => {
    const p = productos.find(x => x.id === ed.id); if (!p) return;
    if (!confirm(`¿Borrar "${p.nombre}"? No se puede deshacer. Si solo querés sacarlo de la tienda, usá "Ocultar".`)) return;
    const { error } = await sb.from('tienda_productos').delete().eq('id', p.id);
    if (error) return toast('No se pudo borrar: ' + error.message);
    const archivos = [...(p.fotos || []), ...ed.subidas, ...ed.borrar].filter(esArchivo);
    if (archivos.length) await sb.storage.from('tienda').remove([...new Set(archivos)]);
    ed.guardado = true; $('editor').close(); toast('Borrado'); cargar();
  };

  /* ---------- pedidos ---------- */
  let pedidos = [];
  const EST = { nuevo: 'Nuevo', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' };
  async function cargarPedidos() {
    const { data, error } = await sb.from('tienda_pedidos').select('*').order('creado', { ascending: false }).limit(300);
    if (error) { $('pLista').innerHTML = '<p>Error cargando pedidos: ' + A.esc(error.message) + '</p>'; return; }
    pedidos = data || []; pintarPedidos();
  }
  function pintarPedidos() {
    const n = pedidos.filter(p => p.estado === 'nuevo').length;
    $('nNuevos').textContent = n; $('nNuevos').classList.toggle('oculto', !n);
    const f = $('pFiltro').value;
    const l = pedidos.filter(p => f === 'todos' || (f === 'activos' ? (p.estado === 'nuevo' || p.estado === 'confirmado') : p.estado === f));
    if (!l.length) { $('pLista').innerHTML = '<p class="nota">' + (pedidos.length ? 'No hay pedidos con ese filtro.' : 'Todavía no entraron pedidos desde la tienda. Cuando alguien envíe su carrito, aparece acá.') + '</p>'; return; }
    $('pLista').replaceChildren(...l.map(p => {
      const d = document.createElement('div'); d.className = 'pedido';
      const fecha = new Date(p.creado).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const its = (p.items || []).map(i => `<li>${i.cant} × ${A.esc(i.producto)}${i.total ? ' — ' + A.plata(i.total) : ' — a cotizar'}${i.pid ? '' : ' <small class="nota">(sin stock asociado)</small>'}</li>`).join('');
      const tel = A.soloDigitos(p.contacto), wa = tel.length >= 8 ? A.waLink(tel.length === 10 ? '549' + tel : tel, `Hola ${p.cliente}! Te escribimos de Almix por tu pedido ${p.nro || ''}.`) : '';
      d.innerHTML = `<div class="cab"><strong>${A.esc(p.nro || '#' + p.id)} · ${A.esc(p.cliente)} <span class="pill est-${p.estado}">${EST[p.estado]}</span></strong><small class="nota">${fecha}</small></div>
        <ul>${its}</ul>
        ${p.notas ? `<p class="nota">${A.esc(p.notas)}</p>` : ''}
        <div class="cab"><span>📞 ${A.esc(p.contacto)}</span>${+p.total ? `<strong>${A.plata(p.total)}</strong>` : ''}</div>
        <div class="acc"><label class="sr" for="e${p.id}">Estado</label><select id="e${p.id}">${Object.entries(EST).map(([k, v]) => `<option value="${k}"${k === p.estado ? ' selected' : ''}>${v}</option>`).join('')}</select>
        ${wa ? `<a class="btn wa chico" target="_blank" rel="noopener" href="${A.esc(wa)}">WhatsApp</a>` : ''}
        ${p.stock_descontado ? '<small class="nota">Stock descontado</small>' : ''}</div>`;
      d.querySelector('select').onchange = async ev => {
        const s = ev.target; s.disabled = true;
        const { data, error } = await sb.rpc('tienda_pedido_estado', { p_id: p.id, p_estado: s.value });
        s.disabled = false;
        if (error) { s.value = p.estado; return toast('No se pudo: ' + error.message); }
        Object.assign(p, data); pintarPedidos(); cargar();
        toast(data.stock_descontado ? 'Listo: stock descontado' : 'Estado actualizado');
      };
      return d;
    }));
  }
  $('pFiltro').onchange = pintarPedidos; $('pRecargar').onclick = cargarPedidos;

  /* ---------- contacto y aviso ---------- */
  let confFicha = false;
  async function cargarConf() {
    const { data } = await sb.from('tienda_config').select('*').eq('id', 1).maybeSingle();
    const c = data || {};
    $('cWa').value = c.whatsapp || ''; $('cIg').value = c.instagram || ''; $('cMail').value = c.email || ''; $('cAviso').value = c.aviso || ''; $('cAvisoLink').value = c.aviso_link || '';
    confFicha = 'envios' in c; $('cFicha').classList.toggle('oculto', !confFicha);
    $('cEnvios').value = c.envios || ''; $('cPagos').value = c.pagos || ''; $('cHorarios').value = c.horarios || '';
  }
  $('fConf').onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector('output');
    let wa = A.soloDigitos($('cWa').value).replace(/^0+/, '');
    if (wa.length === 10) wa = '549' + wa; // número argentino sin código de país (ej. 11 2233 4455)
    if (wa && (wa.length < 11 || wa.length > 15)) return out.textContent = 'Revisá el número: código de área + número, sin 0 ni 15. Ej.: 11 2345 6789';
    $('cWa').value = wa;
    const { error } = await sb.from('tienda_config').update({ whatsapp: wa || null, instagram: $('cIg').value.trim().replace(/^@/, '') || null, aviso: $('cAviso').value.trim() || null, aviso_link: $('cAvisoLink').value.trim() || null, email: $('cMail').value.trim() || null, ...(confFicha ? { envios: $('cEnvios').value.trim() || null, pagos: $('cPagos').value.trim() || null, horarios: $('cHorarios').value.trim() || null } : {}), actualizado: new Date().toISOString() }).eq('id', 1);
    out.textContent = error ? 'No se pudo guardar: ' + error.message : 'Guardado ✔ Ya se ve en la tienda.';
  };

  arrancar();
})();
