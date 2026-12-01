"use strict";
const colecciones = [
 {id:"soportes", nombre:"Soportes de celular", modelos:[
  ["muelle","Muelle","Apoyo inclinado y base ancha.","stand","muelle",76,6,"ALMIX"],
  ["angulo","Ángulo","Perfil bajo con espacio para cable.","stand","angulo",78,6,"HOLA"],
  ["atril","Atril","Respaldo alto para escritorio.","stand","atril",83,7,"MI MESA"]
 ]},
 {id:"jarrones", nombre:"Jarrones decorativos", modelos:[
  ["duna","Duna","Silueta redondeada para flores secas.","vase","duna",135,2.4],
  ["bruma","Bruma","Cuerpo estriado y boca ancha.","vase","bruma",128,2.4],
  ["orbita","Órbita","Jarrón de hombros marcados.","vase","orbita",142,2.6]
 ]},
 {id:"centros", nombre:"Centros de mesa", modelos:[
  ["agua","Onda","Bandeja ondulada para objetos secos.","dish","onda",132,2.8],
  ["flor","Flor Abierta","Centro con cinco pétalos redondeados.","dish","flor",145,3.0],
  ["cuenco","Cuenco Luna","Cuenco bajo de borde suave.","dish","luna",126,3.0]
 ]},
 {id:"adornos", nombre:"Adornos", modelos:[
  ["estrella","Estrella Polar","Adorno colgante con texto en relieve.","token","estrella",81,4,"ALMIX"],
  ["arco","Arco","Placa decorativa de hombros redondeados.","token","arco",75,4,"CASA"],
  ["luna","Luna Serena","Medallón lunar con inscripción.","token","luna",72,4,"PAZ"]
 ]},
 {id:"juguetes", nombre:"Juegos y piezas lúdicas", modelos:[
  ["gato","Tres en línea","Tres en línea con tablero y fichas.","game","gato",105,4],
  ["memoria","Memoria","Seis fichas grandes en tres pares.","game","memoria",132,4],
  ["cohete","Cohete","Pieza lúdica plana con silueta de cohete.","token","cohete",85,4.5,"LUNA"]
 ]},
 {id:"eventos", nombre:"Souvenirs de cumpleaños y eventos", modelos:[
  ["fiesta","Fiesta","Medallón festivo con nombre o edad.","token","fiesta",60,3.4,"SOFI 8"],
  ["brindis","Brindis","Placa para mesa de eventos con iniciales.","token","brindis",74,3.6,"A & M"],
  ["huella","Huella","Recuerdo con forma de corazón.","token","corazon",66,3.6,"GRACIAS"]
 ]},
 {id:"llaveros", nombre:"Llaveros conmemorativos", modelos:[
  ["ruta","Ruta","Llavero rectangular con lugar y año.","token","ruta",62,3.8,"RUTA 40"],
  ["hito","Hito","Llavero hexagonal con texto corto.","token","hito",59,3.8,"2027"],
  ["club","Club","Escudo compacto con iniciales.","token","club",56,3.8,"ALMIX"]
 ]}
].map(grupo=>({...grupo,modelos:grupo.modelos.map(([id,nombre,detalle,tipo,forma,tamano,espesor,texto])=>({id,nombre,detalle,tipo,forma,tamano,espesor,texto}))}));
const modelos = colecciones.flatMap(g=>g.modelos.map(m=>({...m,coleccion:g.id})));
