// Edge Function "tienda-sync" (Supabase, proyecto rzdqytiepiaekhidtocq). Copia de respaldo.
// Pasa el catálogo de Mi taller a la tienda pública (tabla tienda_productos, fotos en el bucket "tienda").
// Solo acepta el código secreto del taller dueño (almix_is_main); el código vive en el navegador del dueño.
// POST { secret, items: [{ clave, ...campos }], ocultar: [clave] } → { ok, hechos: [clave], faltan: [clave], ocultos: n, errores: [{clave, error}] }
//   campos: nombre, categoria, descripcion, precio, stock (null = a pedido), foto (data:image/... o ruta/URL), activo,
//   medidas (texto), colores ("Rojo, Azul"), variantes (una por línea: "Sin frasco: 26900"). "ficha": true en la respuesta = estos tres se guardaron.
//   De un producto que ya está en la tienda se tocan solo los campos que vienen: lo editado en el panel (precio por
//   cantidad, destacado, orden, más fotos) se conserva. "faltan": no está en la tienda y no vino completo, hay que mandarlo entero.
//   Nunca borra productos: "ocultar" los saca de la vista.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const BASE = Deno.env.get('SUPABASE_URL') || '', SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const H = { apikey: SRK, authorization: 'Bearer ' + SRK };
const CLAVE = /^[\w:.\-]{1,120}$/;
const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function db(path: string, method = 'GET', body?: unknown) {
  const r = await fetch(BASE + '/rest/v1/' + path, { method, headers: { ...H, 'content-type': 'application/json', prefer: 'return=representation' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(), d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error((d && d.message) || 'La base respondió ' + r.status);
  return d;
}
async function subirFoto(id: string, data: string) {
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m || !TIPOS[m[1]]) throw new Error('la foto tiene que ser JPG, PNG o WebP');
  const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
  if (bytes.length > 5 * 1024 * 1024) throw new Error('la foto pesa más de 5 MB');
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
  const ruta = `${id}/taller-${h}.${TIPOS[m[1]]}`;
  const r = await fetch(`${BASE}/storage/v1/object/tienda/${ruta}`, { method: 'POST', headers: { ...H, 'content-type': m[1], 'cache-control': 'max-age=31536000', 'x-upsert': 'true' }, body: bytes });
  if (!r.ok) throw new Error('no se pudo guardar la foto (' + r.status + ')');
  return ruta;
}
const delTaller = (f: string) => /^[0-9a-f-]{36}\/taller-/.test(f);

const numero = (s: string) => { const t = s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); return Math.max(0, Math.round((+t || 0) * 100) / 100); };
const listaColores = (s: string) => [...new Set(s.split(/[,;\n]/).map(x => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
function listaVariantes(s: string) {
  const l: { nombre: string; precio: number | null }[] = [];
  for (const r of s.split('\n').map(x => x.trim()).filter(Boolean)) {
    const m = /^(.+?)\s*[:=]\s*\$?\s*(\d[\d.,]*)$/.exec(r), nombre = (m ? m[1] : r.replace(/\s*[:=]\s*$/, '')).trim().slice(0, 60);
    if (nombre && !l.some(v => v.nombre === nombre)) l.push({ nombre, precio: (m && numero(m[2])) || null });
  }
  return l.slice(0, 20);
}

// deno-lint-ignore no-explicit-any
async function uno(it: any, ficha: boolean) {
  const clave = String(it.clave || ''); if (!CLAVE.test(clave)) throw new Error('clave inválida');
  const fila = (await db(`tienda_productos?clave=eq.${encodeURIComponent(clave)}&select=id,fotos,escalas`))[0] || null;
  if (!fila && (it.nombre === undefined || it.activo === undefined)) return false;
  // deno-lint-ignore no-explicit-any
  const c: any = {};
  if (it.nombre !== undefined) { c.nombre = String(it.nombre).trim().slice(0, 120); if (!c.nombre) throw new Error('falta el nombre'); }
  if (it.categoria !== undefined) c.categoria = String(it.categoria).trim().slice(0, 60) || 'Otros';
  if (it.descripcion !== undefined) c.descripcion = String(it.descripcion).trim().slice(0, 3000);
  if (it.precio !== undefined) {
    c.precio = Math.max(0, Math.round((+it.precio || 0) * 100) / 100);
    // un precio por cantidad que quedó igual o más caro que el unitario ya no tiene sentido
    const esc = fila && Array.isArray(fila.escalas) ? fila.escalas : [], ok = esc.filter((e: { precio: number }) => +e.precio < c.precio);
    if (ok.length !== esc.length) c.escalas = ok;
  }
  if (it.stock !== undefined) c.stock = it.stock === null ? null : Math.max(0, Math.min(1e6, Math.floor(+it.stock || 0)));
  if (it.activo !== undefined) c.activo = !!it.activo;
  if (ficha) {
    if (it.medidas !== undefined) c.medidas = String(it.medidas).trim().slice(0, 300);
    if (it.colores !== undefined) c.colores = listaColores(String(it.colores));
    if (it.variantes !== undefined) c.variantes = listaVariantes(String(it.variantes));
  }
  const id = fila ? fila.id : crypto.randomUUID();
  let sobran: string[] = [];
  if (it.foto !== undefined) {
    const antes: string[] = (fila && fila.fotos) || [], foto = String(it.foto || ''), otras = antes.filter(f => !delTaller(f));
    if (foto.startsWith('data:')) c.fotos = [await subirFoto(id, foto), ...otras].slice(0, 10);
    else if (/^(\/(?!\/)|https:\/\/)/.test(foto) && foto.length < 500) c.fotos = otras.includes(foto) ? antes : [foto, ...otras].slice(0, 10);
    if (c.fotos) sobran = antes.filter(f => delTaller(f) && !c.fotos.includes(f));
  }
  if (fila) await db(`tienda_productos?id=eq.${id}`, 'PATCH', c); else await db('tienda_productos', 'POST', { id, clave, ...c });
  if (sobran.length) await fetch(BASE + '/storage/v1/object/tienda', { method: 'DELETE', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: sobran }) }).catch(() => null);
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } });
  if (req.method !== 'POST') return json({ ok: false, error: 'Usá POST' }, 405);
  try {
    const b = await req.json().catch(() => ({})), secret = String(b.secret || '');
    if (secret.length < 24 || secret.length > 200 || (await db('rpc/almix_is_main', 'POST', { p_secret: secret })) !== true) return json({ ok: false, error: 'NO_DUENO' }, 403);
    const items = Array.isArray(b.items) ? b.items.slice(0, 20) : [], ocultar = (Array.isArray(b.ocultar) ? b.ocultar : []).map(String).filter((c: string) => CLAVE.test(c)).slice(0, 200);
    // las columnas de la ficha pueden no estar todavía: en ese caso se guarda todo lo demás
    const ficha = await db('tienda_productos?select=medidas,colores,variantes&limit=1').then(() => true, () => false);
    const hechos: string[] = [], faltan: string[] = [], errores: { clave: string; error: string }[] = [];
    for (const it of items) {
      const clave = String((it && it.clave) || '');
      try { (await uno(it || {}, ficha) ? hechos : faltan).push(clave); } catch (e) { errores.push({ clave, error: (e as Error).message }); }
    }
    let ocultos = 0;
    for (const c of ocultar) ocultos += (await db(`tienda_productos?clave=eq.${encodeURIComponent(c)}`, 'PATCH', { activo: false })).length;
    return json({ ok: true, ficha, hechos, faltan, ocultos, errores });
  } catch (e) { return json({ ok: false, error: (e as Error).message }, 500); }
});
