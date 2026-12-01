# Editor 3D de Almix

Integrá el editor en la web del taller. El punto de entrada es `index.html`. Copiá `vendor/` y `src/` junto a ese archivo y conservá las rutas de los scripts. Si el taller tiene su propio enrutador, incorporá la vista y mantené los identificadores del formulario en sincronía con `src/app.js`. La lógica de edición está en `src/geometry.js` y la importación y exportación de 3MF y STL en `src/formats.js`. El demo de Almix está incluido.

## Uso

1. Abrí un STL, un 3MF o el tag de ejemplo. En un 3MF con varias piezas, elegí la pieza activa.
2. Elegí caja, cilindro o esfera. Ajustá sus dimensiones y posición en milímetros. «Ubicar» usa el punto que tocás en la pieza. «Cortar» retira la intersección y «Fusionar» une la forma a la pieza activa. «Agregar pieza» crea un objeto independiente dentro del mismo grupo.
3. Elegí uno de los cuatro filamentos, activá «Pintar» y tocá una cara. La casilla permite elegir una superficie conectada con un ángulo similar. «Pintar pieza» cambia todas las caras de la pieza activa.
4. Descargá el 3MF y verificá en Snapmaker Orca el perfil, los cabezales y la vista previa antes de laminar. El STL guarda la geometría sin color. La versión de escritorio HTML autocontenida se abre localmente con un navegador con WebGL.

## Límites

- Las operaciones de corte y fusión requieren una pieza cerrada y admiten hasta 9.000 caras en la pieza activa. El editor conserva el estado anterior si el resultado queda abierto. Para un cuerpo multicolor armado como varias partes, el corte incide en la pieza activa.
- La importación trata el 3MF como un conjunto de mallas y colores. Al exportar, se genera un proyecto nuevo para la U1 con boquilla de 0,4 mm y cuatro cabezales. Ajustes de laminado originales, como soportes pintados, trayectorias y modificadores, requieren revisión en el laminador.
- La pintura se guarda por triángulo. El detalle depende de la triangulación del modelo. La importación conserva el código de pintura subdividida existente si no se repinta la cara, y el visor muestra los colores uniformes por cara.
- Para modelos que reciben un QR físico, editá la pieza con cuidado para no alterar la cara del QR. La URL se genera con el personalizador NFC + QR del taller.
- El archivo se procesa localmente en el navegador. La herramienta funciona sin cuenta ni servidor de procesamiento.

Probá en el sitio que el visor cargue en escritorio y móvil. Probá un STL con un agujero cilíndrico y un 3MF con dos filamentos. Comprobá que la vista previa de Snapmaker Orca muestre el agujero y las asignaciones de color.
