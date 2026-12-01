# Pedido para Claude
Integrá este módulo en la web existente de Almix y agregá «Personalizar en 3D» al menú del taller. Copiá la carpeta completa en una ruta estática propia y enlazá su index.html. Si el sitio usa React, Vue u otro enrutador, conservá el editor como documento independiente o embebelo en un iframe con título y altura adaptable. Conservá las licencias y las rutas relativas. El catálogo interno genera un 3MF en memoria y se lo entrega al visor local. Conservá ambos documentos en el mismo origen y habilitá WebGL y descargas.
 
Probá desde la web integrada:
1. Abrí Catálogo y pedidos por lista, seleccioná el identificador de valija, cambiá nombre y colores, y pulsá Abrir diseño en el editor 3D.
2. Seleccioná la base, ubicá una inscripción en una cara horizontal y agregala. Probá deshacer y rehacer.
3. Importá un STL propio, cortá con un cilindro y exportá. Para conservar piezas y colores descargá 3MF.
4. Cargá ejemplo.csv en el catálogo y verificá el ZIP con las tres piezas numeradas.
5. Revisá el flujo en Android y escritorio. Verificá escala, contacto entre piezas y filamentos en Snapmaker Orca.

Los primeros 21 productos tienen archivos de muestra. Los 48 formatos de Celebraciones se generan con el formulario. Las figuras de otras tandas se pueden abrir desde un archivo 3MF. La inscripción se incorpora como pieza del mismo grupo. Para modelado booleano y límites de importación consultá PARA_CLAUDE.md.
