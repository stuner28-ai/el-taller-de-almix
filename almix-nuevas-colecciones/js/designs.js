"use strict";
const stockPalette=["#267368","#fff0d7","#ed8658","#9ec8be"];
function design(m, options={}){
 const p=[], d=m.id;
 const rectShape=(w,h,r=2)=>pill(w,h,Math.min(w/2-.1,h/2-.1,r));
 const move=(x,y)=>g=>g.translate(x,y,0);
 const add=(part,group=1)=>{part.group=group;part.groupName=group===1?m.nombre:part.name;p.push(part);return part;};
 const block=(w,h,t,x,y,z,name='Cuerpo',color=0,group=1)=>add(boxPart(w,h,t,x,y,z,name,color),group);
 function surface(w,h,t,x,y,z,{name='Base',color=0,group=1,r=3,holes=[]}={}){
  const shape=rectShape(w,h,r);
  for(const [hx,hy,radius] of holes)shape.holes.push(circlePath(new THREE.Path(),hx,hy,radius));
  return add(extrusion(shape,t,name,color,z,move(x,y)),group);
 }
 function tray(w,h,t,{x=0,y=0,z=0,wall=2.8,bottom=2.4,r=6,group=1,color=0,drains=[],name='Bandeja'}={}){
  surface(w,h,bottom,x,y,z,{r,holes:drains,color,group,name:name+' · piso'});
  const shell=rectShape(w,h,r),opening=rectShape(w-2*wall,h-2*wall,Math.max(.7,r-wall));
  shell.holes.push(new THREE.Path(opening.getPoints(12)));
  add(extrusion(shell,t-bottom,name+' · borde',color,z+bottom,move(x,y)),group);
 }
 function walls(w,h,dividers,x=0,y=0,z=2.4,t=10,color=0){
  for(const dx of dividers)block(2.4,h-5.6,t,x+dx,y,z,'Divisor',color);
 }
 function tube(diam,t,inside,x,y,z,group=1,color=0,name='Aro'){
  return add(ring(diam,t,inside,name,color,x,y,z),group);
 }
 function polyPart(pts,depth,z,x,y,name,color=0,group=1,round=0){
  return add(extrusion(roundedShape(pts,round),depth,name,color,z,move(x,y)),group);
 }
 function incline(w,depth,h,x=0,y=0,color=0,group=1){
  const shape=roundedShape([[-depth/2,0],[depth/2,0],[depth/2,h],[depth/2-5,h],[-depth/2,4]],0);
  add(extrusion(shape,w,'Respaldo inclinado',color,0,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(x-w/2,y,0)),group);
 }
 function cradle(x,y,w,group=1){
  incline(w,44,31,x,y,0,group);
  surface(w,21,4,x,y-32.5,0,{group,r:3,name:'Piso delantero'});
  surface(w,5,9,x,y-39,4,{group,r:1,name:'Tope delantero'});
 }
 function label(text,w,x,y,z,color=1,group=1){
  const l=textPart(text,w,10,x,y,z,.8,color);if(l)add(l,group);
 }
 function markGrid(x,y,w,step,depth){
  const size=w*step;
  for(let i=1;i<w;i++){
   block(size,1,1,x,y-size/2+i*step,depth,'Línea horizontal',1);
   for(let j=0;j<w;j++)block(1,step-1,1,x-size/2+i*step,y-size/2+(j+.5)*step,depth,'Línea vertical',1);
  }
 }
 function flatParts(ids, portrait,x,y,z,scale=.75,angle=0,group=1){
   const set=RETRATOS[portrait];
   if(!set)throw Error('Falta el retrato de '+portrait);
   for(const i of ids){
    const source=set[i],part={name:'Retrato '+portrait+' · '+(i+1),color:i,v:source.v.map(([a,b,c])=>{
     // Original portrait prints face down. Here rotate to show the artwork on top.
     let u=-a*scale,v=b*scale;
     return [x+u*Math.cos(angle)-v*Math.sin(angle),y+u*Math.sin(angle)+v*Math.cos(angle),z+(3.4-c)*scale];
    }),f:source.f.map(f=>({i:[f[0],f[2],f[1]],c:null}))};
    add(part,group);
   }
 }
 function herb(w,depth,x,y,group){
  polyPart([[-w/2,-depth/2+14],[-w/2-3,-2],[-w/2-3,depth/2],[w/2+3,depth/2],[w/2+3,-2],[w/2,-depth/2+14],[0,-depth/2]],3,0,x,y,'Estaca',0,group,0);
 }
 switch(d){
 case 'estacion-edc':
  tray(155,92,18);walls(155,92,[-24,32]);block(48,2.4,9,-51,10,2.4,'Zona de llaves');break;
 case 'bandejas-modulares':
  for(let i=0;i<3;i++)tray(53,72,15+i*3,{x:(i-1)*59,group:i+1,color:i===1?3:0,r:5});break;
 case 'portatarjetas':
  incline(88,36,36,0,14);surface(88,20,4,0,-14.5,0,{r:3});surface(88,5,12,0,-21,4,{r:1,name:'Tope'});break;
 case 'peine-cables':{
  const shape=roundedShape([[-43,-13],[43,-13],[43,13],[30,13],[30,0],[23,0],[23,13],[10,13],[10,0],[3,0],[3,13],[-10,13],[-10,0],[-17,0],[-17,13],[-30,13],[-30,0],[-37,0],[-37,13],[-43,13]],.085);
  add(extrusion(shape,10,'Peine de cuatro canales',0));break;}
 case 'soporte-gamer':
  cradle(-17,-5,85);surface(48,52,5,49.5,12,0);block(18,22,66,52,15,5,'Columna de auricular');
  surface(31,47,8,52,9,71,{name:'Silla de auricular',r:4});surface(31,5,4,52,-11,79,{name:'Retén',r:1});break;
 case 'doble-mando':
  cradle(-46,0,83,1);cradle(46,0,83,2);break;
 case 'cartuchos':
  for(let i=0;i<3;i++){
   const y=(i-1)*29;
   surface(105,28,4,0,y,0,{group:i+1});
   block(103,5,13+i*6,0,y+10.5,4,'Respaldo',0,i+1);
   block(103,3,7,0,y-10,4,'Tope',0,i+1);
  }break;
 case 'riel-cables':
  surface(145,46,4,0,0,0,{holes:[[-57,-17,2.3],[57,-17,2.3],[-57,17,2.3],[57,17,2.3]]});
  for(const y of [-11,11])block(136,2.8,19,0,y,4,'Lado del canal');
  block(136,7,3,0,11.4,23,'Pestaña');break;
 case 'estacion-matera':
 case 'mixo-estacion':
  tray(179,99,13);tube(76,5,70,-43,-2,2.4,1,1,'Guía de termo');tube(58,5,52,41,-2,2.4,1,1,'Guía de mate');
  if(d==='mixo-estacion')flatParts([0,1,2,3],'mixo',0,70,0,.70,0,2);
  break;
 case 'secador-mate':
  tray(92,92,10,{x:-46,group:1});tube(71,8,61,52,0,0,2,0,'Soporte de ventilación');
  for(const [x,y] of [[52,-28],[28,15],[76,15]])tube(13,19,null,x,y,8,2,0,'Apoyo');
  break;
 case 'capsulas':
  surface(126,89,4,0,0,0);
  for(const x of [-40,0,40])for(const y of [-21,21])tube(34,12,28.8,x,y,4,1,1,'Alojamiento de cápsula');break;
 case 'portafiltros':
  surface(108,57,5,0,0,0);
  polyPart([[-49,-2],[-43,-19],[43,-19],[49,-2],[35,20],[-35,20]],5,0,0,83,'Frente abanico',1,2,.16);
  block(103,4,31,0,22,5,'Respaldo');block(103,4,18,0,-22,5,'Contención frontal');break;
 case 'maceta-plato':
 case 'tilo-maceta':{
  const mini=d==='tilo-maceta', x=mini?-36:-52,ad=mini?64:87;
  tray(ad,ad,mini?48:71,{x,wall:3,bottom:3.2,r:ad*.30,drains:[[0,0,3.4],[-12,0,2.6],[12,0,2.6]],name:'Maceta'});
  tray(ad+10,ad+10,9,{x:-x+4,group:2,r:ad*.33,color:3,name:'Plato'});
  if(mini)flatParts([0,1,2,3],'tilo',0,57,0,.66,0,3);
  break;}
 case 'propagador':
  surface(102,43,7,0,68,0,{holes:[[-32,0,9.2],[0,0,9.2],[32,0,9.2]],name:'Puente perforado',group:2});
  surface(106,49,5,0,0,0,{name:'Base del propagador'});
  for(const x of [-44,44])surface(11,39,90,x,0,5,{r:2,name:'Columna'});
  break;
 case 'trepador':{
  const shape=roundedShape([[-26,48],[26,48],[26,-24],[17,-24],[13,-49],[6,-24],[-6,-24],[-13,-49],[-17,-24],[-26,-24]],.06);
  for(const x of [-23,23])for(const y of [-14,30])shape.holes.push(circlePath(new THREE.Path(),x,y,1.6));
  for(const x of [-11,11])for(const y of [-12,8,28])shape.holes.push(new THREE.Path(rectShape(15,14,2).getPoints(12).map(v=>new THREE.Vector2(v.x+x,v.y+y))));
  for(let i=0;i<2;i++)add(extrusion(shape,4,'Panel de celosía '+(i+1),i,0,move((i-.5)*64,0)),i+1);
  for(const y of [-14,30])surface(29,10,4,65,y,0,{holes:[[-8,0,2.2],[8,0,2.2]],group:3,r:2,name:'Unión para atar'});
  break;}
 case 'etiquetas-huerta':
  ['MENTA','TOMATE','ALBAHACA'].forEach((t,i)=>{const x=(i-1)*36;herb(25,82,x,0,i+1);label(options.label||t,24,x,16,3,1,i+1);});break;
 case 'soporte-herramientas':
  surface(125,48,8,0,0,0,{holes:[[-32,0,9],[0,0,7],[33,0,10],[-50,16,2.35],[50,16,2.35]],name:'Soporte perforado'});break;
 case 'bandejas-tornillos':
  for(let i=0;i<3;i++){
   const x=(i-1)*63,h=61,yy=40;
   tray(56,h,19,{x,y:yy,z:3,bottom:2.4,wall:3,group:i+1,color:i===1?3:0,r:4});
   for(const dx of [-19,19])for(const dy of [-20,20])surface(7,7,3,x+dx,yy+dy,0,{group:i+1,r:1,name:'Pata'});
   // The interior opening accepts the feet of the upper tray.
  }break;
 case 'separadores-cajon':
  for(let i=0;i<2;i++){
   const n=i===0?144:102;
   polyPart([[-n/2,-14],[n/2,-14],[n/2,14],[1.65,14],[1.65,0],[-1.65,0],[-1.65,14],[-n/2,14]],3,0,0,(i-.5)*39,'Divisor ranurado',i,i+1,0);
  }break;
 case 'modulo-panel':
  tray(93,66,29);surface(93,23,4,0,57,0,{holes:[[-25.4,0,2.7],[25.4,0,2.7]],group:2,name:'Respaldo para fijar'});
  break;
 case 'consola':
  tray(172,79,23,{r:15});walls(172,79,[-35,31],0,0,2.4,15);break;
 case 'guantera':
  tray(190,116,28,{r:7});walls(190,116,[-52,28],0,0,2.4,23);break;
 case 'estuche-viaje':
 case 'nilo-tesoros':{
  const w=d==='nilo-tesoros'?93:112,h=d==='nilo-tesoros'?69:61;
  tray(w,h,24,{x:-w/2-7,r:9,name:'Caja'});surface(w,h,3.1,w/2+7,0,0,{group:2,r:9,name:'Tapa',color:1});
  surface(w-6.4,h-6.4,2,w/2+7,0,3.1,{group:2,r:5.8,name:'Encastre de tapa',color:1});
  if(d==='nilo-tesoros')flatParts([0,1,2,3],'nilo',w/2+7,63,0,.67,0,3);break;}
 case 'bandeja-viaje':
  tray(131,81,19,{r:15,wall:3.2});break;
 case 'truquera':
  tray(100,73,23,{x:-65,r:7,name:'Caja para cartas de hasta 89 × 64 mm'});
  surface(100,73,3,-65,81,0,{r:7,group:2,name:'Tapa',color:1});surface(93.8,66.8,2,-65,81,3,{r:4.5,group:2,name:'Encastre',color:1});
  surface(93,52,4,51,15,0,{group:3,name:'Anotador de dos filas'});
  for(const y of [2,25])for(let i=0;i<5;i++)tube(11,3,7.2,25+i*13,y,4,3,1,'Casillero');
  for(let i=0;i<4;i++)tube(6.5,3,null,28+i*13,-28,0,4,i<2?2:3,'Ficha de anotador');break;
 case 'torre-dados':
  tray(60,78,14,{x:-49,y:-37,group:1,name:'Bandeja de salida de dados'});
  surface(55,50,4,-49,35,0,{group:2,name:'Base de torre'});
  for(const x of [-73,-25])block(3,50,91,x,35,4,'Lateral de torre',0,2);
  block(45,3,90,-49,59,4,'Espalda',0,2);
  for(const [y,z,k] of [[46,60,1],[24,40,-1],[46,24,1]]){
   const shape=roundedShape([[-12,-1],[12,11*k-1],[12,11*k+2],[-12,2]],0);
   add(extrusion(shape,45,'Rampa para dados',0,z,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(-71.5,y,0)),2);
  }
  surface(52,83,3,49,30,0,{group:3,name:'Frente de torre para montar'});break;
 case 'bandeja-fichas':
  tray(138,91,19);walls(138,91,[-22,22],0,0,2.4,14);break;
 case 'tablero-viaje':
  tray(88,88,12,{x:-53,r:5,name:'Tablero'});
  markGrid(-53,0,4,17,2.4);
  surface(88,88,3,47,0,0,{r:5,group:2,name:'Tapa',color:1});
  surface(82,82,2,47,0,3,{r:2,group:2,name:'Encastre',color:1});
  for(let i=0;i<8;i++)tube(11,3,i<4?5.2:null,(i-3.5)*15,-63,0,3,i<4?2:3,'Ficha');break;
 case 'atril-qr':
  incline(85,52,58);
  surface(77,77,2.8,0,73,0,{group:2,r:4,name:'Placa lisa para etiqueta QR',color:1});
  break;
 case 'cartel-mostrador':
 case 'numero-mesa':{
  const n=d==='numero-mesa',w=n?66:122;
  incline(w,41,35,0,-39);
  surface(w,46,3.2,0,20,0,{group:2,r:5,name:'Panel de cartel'});
  label(options.label||(n?'08':'ALMIX'),w-13,0,20,3.2,1,2);
  break;}
 case 'exhibidor-precios':
  surface(108,42,6,0,0,0,{r:5});
  block(103,6,15,0,4.9,6,'Carril posterior');
  block(103,4,8,0,-3,6,'Carril frontal');break;
 case 'uma-portalapices':
  tray(78,70,74,{r:28,wall:3.0,bottom:4,name:'Cuerpo de jarrita'});
  tube(35,7,23,67,22,0,2,1,'Asa para adherir a la jarrita');
  flatParts([0,1,2,3],'uma',3,62,0,.80,0,3);
  break;
 case 'mora-notas':
  tray(93,91,15,{r:10,name:'Organizador de notas'});
  flatParts([0,1,2,3],'mora',0,70,0,.75,0,2);
  break;
 default:throw Error('Diseño desconocido.');
 }
 if(options.label&&options.extra!==false&&!['etiquetas-huerta','cartel-mostrador','numero-mesa'].includes(d)){
   const b=boundsOf(p),wide=67, group=Math.max(...p.map(x=>x.group))+1;
   const x=(b.min.x+b.max.x)/2,y=b.min.y-20;
   surface(wide,25,3,x,y,0,{group,r:5,name:'Placa de nombre'});
   label(options.label,wide-9,x,y,3,1,group);
 }
 const fit=options.fit??[1,1,1];
 if(fit.some(n=>!Number.isFinite(n)||n<.76||n>1.25))throw Error("Ajustá las dimensiones entre 76 % y 125 %.");
 for(const part of p){
   const volume=closedVolume(part);
   if(!volume)throw Error('Malla abierta en '+part.name);
   if(volume<0)part.f.forEach(f=>f.i.reverse());
   part.v=part.v.map(v=>v.map((n,i)=>n*fit[i]));
 }
 return p;
}
function paletteFor(id){
  const specials={'uma-portalapices':'#d76899','mora-notas':'#8150a5','tilo-maceta':'#829c57','nilo-tesoros':'#3d927c','mixo-estacion':'#2451ad'};
  return specials[id]?['#5a3327','#ffefd4','#d9572e',specials[id]]:[...stockPalette];
}
