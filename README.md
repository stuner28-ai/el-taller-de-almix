# El taller de Almix

Estudio web para crear modelos listos para imprimir en 3D y gestionar un emprendimiento de impresiones.
Todo funciona en el navegador: no necesita servidor ni cuentas.

## Qué incluye

- **30 generadores 3D**: litofanías y lámparas, letreros, llaveros (también en lote), sellos, cortadores,
  relieves, lienzo de color, QR, bandejas, cajas, organizadores, jarrones, marcos, dados, pixel art,
  shadowbox, lightbox, terreno 3D y rompecabezas de terreno, mapa estelar, tarjeta de canción,
  placa de nacimiento, topper de torta, cuenco para mascota, señalética, horizonte de ciudad,
  abanico de litofanía y camiseta personalizada.
- **Negocio**: cotizador con presupuesto en PDF, gestor de pedidos, catálogo para clientes con pedido
  por WhatsApp e inventario de filamentos.
- **Perfiles de impresora**: Snapmaker U1, Creality K1 / K1C / K1 SE (con y sin CFS), K1 Max (con y sin CFS),
  Bambu Lab con AMS y genérica. Ajustan la cama, avisan si el modelo no cabe y cuántos colores carga la impresora.
- Descarga en **3MF multicolor** (cada pieza ya asignada a su cabezal o ranura para Snapmaker Orca, Creality Print,
  Bambu Studio u Orca), **STL** completo o por piezas en ZIP.
- En impresoras de un color, **guía de pausas** con la altura y la capa exactas para cambiar el filamento.
- **Filamentos cargados**: indicas qué color hay en cada ranura del CFS o cabezal de la U1 y las piezas se asignan
  solas al color más parecido; la vista previa puede mostrarse con tus colores reales.
- **Estimación en vivo** de precio, gramos, tiempo, cambios de color y purga según la impresora elegida.
- **Mis diseños**, deshacer/rehacer (Ctrl+Z / Ctrl+Y) y restablecer.
- **Copia de seguridad**: exporta e importa pedidos, catálogo, filamentos, diseños y ajustes en un archivo.
- **Adornos** (corazón, estrella, corona, huellita, gato, flor, luna, rayo, nota y más) para llaveros, sellos,
  cortadores, letreros y llaveros en lote.
- **Fotos de producto** para Instagram o el catálogo: fondos, ángulos, formatos 1:1, 4:5 y 9:16, precio y marca de agua.
- **Etiquetas de envío** (10 × 15 cm) y **tarjetas de agradecimiento** (A6 o 4 por A4) con logo y QR.
- **Personalizador para clientes**: un enlace (con QR) donde el cliente diseña, ve el precio y te pide por WhatsApp
  con un enlace a su diseño exacto. No ve tus costos ni las funciones del taller.
- **Compartir diseños por enlace** para que el cliente los apruebe.
- **Tienda con carrito** exportable: cantidades, descuentos por volumen y pedido completo por WhatsApp.
- **Estadísticas** de ventas y ganancia, **planificador** de impresiones por impresora y **calendario** (Google Calendar o .ics).
- **Sincronización en la nube** opcional con Supabase (ver abajo).
- **Revisión antes de imprimir**, **simulador de capas**, **modo oscuro** e **idiomas** (español, inglés y portugués en la interfaz principal).
- **App instalable** (PWA) en computadora y celular; las herramientas sin mapas funcionan sin conexión.

## Cómo usarla

Abre `index.html` en Chrome o Edge (necesita internet para cargar el motor 3D y las tipografías),
o entra a la versión publicada en GitHub Pages.

Los pedidos, el catálogo y los filamentos se guardan solo en el navegador donde los cargues.

## La tienda (almix.com.ar)

| Dirección | Archivo | Qué es |
|---|---|---|
| `/tienda/` | `tienda/index.html`, `tienda.js`, `tienda.css` | Portada: destacados, categorías, buscador, filtros, cómo comprar, envíos y contacto |
| `/p/<id>` | `api/p.js` y `tienda/producto.js` | Ficha de cada producto. La arma el servidor para que la lean Google y la vista previa de WhatsApp |
| `/tienda/admin.html` | `tienda/admin.js` | Panel de los dos administradores: productos, pedidos, contacto, envíos y pagos |
| `/sitemap.xml`, `/robots.txt` | `api/sitemap.js`, `robots.txt` | Lo que ve Google |

- `tienda/comun.js` y `tienda/carrito.js` los comparten la portada y la ficha. `api/_comun.js` es la versión para el servidor:
  si cambia cómo se calcula un precio, hay que cambiarlo en los dos.
- El catálogo de Mi taller se publica solo en la tabla `tienda_productos` por la función `tienda-sync` (`src/8t-mejoras.js`).
  Manda solo lo que cambió, así no pisa lo editado en el panel. Al quitar un producto del taller, en la tienda se oculta, no se borra.
- «Mi taller» (candado de la tienda) lleva a `tienda/admin.html?taller=1`: pide el correo, la base confirma que es administrador
  (`es_admin_tienda()`) y recién ahí abre `index.html`. Sin ese pase, `index.html` manda a la tienda o al inicio de sesión; solo quedan
  abiertas las vistas de clientes (`#/d`, `#/seguir`, `#/id`, `#/kit`, `#/resena`, `#/tienda` y `?c=`). El control está al principio de `src/1-head.html`.
- Costos, gramos y horas nunca salen del taller. Quién puede modificar la tienda lo decide la base (`es_admin_tienda()`), no la pantalla.
- `supabase/migrations/tienda_ficha_completa.sql` agrega medidas, colores, modelos y los textos de envíos y pagos. Hasta que se
  aplique, la tienda, el panel y el taller andan igual, sin esos campos. Después hay que publicar `supabase/functions/tienda-sync`.
- `supabase/propuestas/descripciones.sql` mejora las descripciones de los productos precargados, sin tocar las que ya se editaron.

## Cómo editarla

El código está separado en `src/`. Después de editar, regenera la página:

```sh
sh build.sh
```

| Archivo | Contenido |
|---|---|
| `src/1-head.html` | Estructura y estilos |
| `src/2-core.js` | Motor 3D: visor, geometría, contornos, texto, exportar STL |
| `src/3-tools.js`, `src/3b-tools2.js` | Generadores |
| `src/4-ui.js` | Interfaz, parámetros y cotizador |
| `src/5-business.js` | Pedidos, catálogo, filamentos y PDF |
| `src/6-extras.js` | Filamentos cargados, diseños, historial, estimación, copia de seguridad y PWA |
| `sw.js`, `manifest.json`, `icon*` | App instalable y caché sin conexión |

## IA local (gratis)

- **Foto a relieve 3D**: estima la profundidad de la foto con *Depth Anything V2 Small* (licencia Apache-2.0)
  usando *transformers.js*. Corre en el navegador; el modelo (~27 MB) se descarga la primera vez y queda en caché.
- **Quitar fondo con IA** en llaveros, imanes, sellos, cortadores y el vectorizador (usa el mismo modelo).
- **Vectorizar imagen** a SVG (silueta o por tonos) para corte láser, vinilo o grabado, con versión 3D por capas.

## Sincronización en la nube (opcional)

Ya viene configurada con el proyecto Supabase del taller. En *Ajustes → ☁ Configurar*, guarda y elige
**Subir**. Copia el **código secreto** que aparece y pégalo igual en tus otros dispositivos (ahí eliges **Bajar**).

Para usar otro proyecto Supabase: ejecuta en su *SQL Editor* el SQL que copia *Ajustes → Copiar SQL de instalación*
y cambia la URL y la clave pública en el mismo diálogo.

Los datos solo se leen o escriben con ese código secreto (funciones `almix_get` / `almix_put`); la tabla no es accesible directamente.

## Créditos de datos

- Elevación: Mapzen Terrain Tiles (AWS Open Data)
- Mapas y edificios: © colaboradores de OpenStreetMap (Nominatim, Overpass)
- Estrellas y constelaciones: d3-celestial (Yale Bright Star Catalog)
