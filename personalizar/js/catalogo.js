const grupos=['Mi primer año','Mascotas','Lectores','Música','Viajes','Oficios','Fiestas argentinas'];
const lista=[
 ['nacimiento','Disco de nacimiento','EMMA','3 KG - 50 CM'],
 ['meses','Doce hitos mensuales','EMMA',''],
 ['jardin','Mi primer día de jardín','EMMA','SALA VERDE'],
 ['correa','Portacorrea de pared','LUNA',''],
 ['orejas','Marco con orejas','LUNA',''],
 ['huella','Medallón conmemorativo','LUNA','SIEMPRE'],
 ['sello','Sello para arcilla','AB',''],
 ['libro','Atril de lectura','LECTURAS',''],
 ['cuenta','Contador de lecturas','MI CLUB',''],
 ['puas','Estuche para púas','SUR',''],
 ['entrada','Exhibidor de entrada','EN VIVO',''],
 ['repertorio','Placa de repertorio','EN VIVO','TEMA UNO / TEMA DOS'],
 ['mapa','Mapa encastrable de Argentina','MIS VIAJES',''],
 ['destino','Identificador de valija','MENDOZA','RUTA 40'],
 ['monedas','Exhibidor de monedas','MI VIAJE',''],
 ['estado','Cartel de consultorio','DRA. PAZ','MP 1234'],
 ['nombre','Identificador de escritorio','ANA PAZ','ARQUITECTA'],
 ['sellos','Organizador de sellos','ESTUDIO',''],
 ['vaso','Identificador para vaso','ALAN',''],
 ['truco','Fichero y contador de truco','NOSOTROS','ELLOS'],
 ['mesa','Distintivo de mesa','ASADO','MESA 3']];
const colores=['#395b61','#f4d59f','#c57557','#7d9972'];
function producto(i,n,d,opt={}){
 const parts=[];let g=1;
 function add(p){if(p){p.group=g;parts.push(p);}return p;}
 const shape=(s,x,y,z,h,c=0)=>add(extrusion(s,h,'Pieza '+g,c,z,a=>a.translate(x,y,0)));
 const rect=(w,h,x,y,z,th,c=0)=>shape(pill(w,h,Math.min(2,w/3,h/3)),x,y,z,th,c);
 const disc=(r,x,y,z,th,c=0)=>shape(circlePath(new THREE.Shape(),0,0,r),x,y,z,th,c);
 const txt=(s,w,h,x,y,z,c=1)=>add(textPart(s,w,h,x,y,z,.8,c));
 const hole=(s,x,y,r)=>s.holes.push(circlePath(new THREE.Path(),x,y,r));
 const plate=(w,h,holes=[])=>{let s=pill(w,h,4);holes.forEach(a=>hole(s,...a));return shape(s,0,0,0,3.2);};
 const stand=(w,y)=>{g++;rect(w,21,0,y,0,3);for(const a of [-1,1])rect(w,8,0,y+a*6,3,7);};
 const lines=()=>{txt(n,75,10,0,6,3.2);txt(d,75,6,0,-8,3.2);};
 const paw=(x,y)=>{disc(5,x,y,3.2,.8,2);for(const [a,b] of [[-6,5],[-2,8],[3,8],[7,4]])disc(2,x+a,y+b,3.2,.8,2);};
 const k=lista[i][0];
 if(k==='nacimiento'){disc(45,0,0,0,3.2);lines();txt('NACI',42,7,0,23,3.2);if(opt.motivo)shape(roundedShape(opt.motivo,.08),0,-24,3.2,.8,2);}
 if(k==='meses')for(let j=0;j<12;j++){g=j+1;let x=(j%4-1.5)*55,y=(Math.floor(j/4)-1)*55;disc(25,x,y,0,3);txt(n,40,6,x,y+6,3);txt((j+1)+(j?' MESES':' MES'),40,7,x,y-6,3);}
 if(k==='jardin'){plate(100,58);txt('MI PRIMER DIA',84,8,0,17,3.2);txt(n,80,8,0,3,3.2);
 for(let x of [-35,35])rect(3,13,x,-14,3.2,2);rect(73,3,0,-21,3.2,2);
 for(let x of [-34,34])rect(5,13,x,-14,5.2,1.4);
 g++;rect(66,12,0,42,0,1.6);txt(d||'JARDIN',54,5,0,42,1.6);}
 if(k==='correa'){plate(82,40,[[-32,12,2.4],[32,12,2.4]]);txt(n,58,8,0,9,3.2);disc(8,0,-7,3.2,14);add(revolve([[0,0],[8,0],[12,4],[12,6],[0,6]],r=>r,'Tope',2));const last=parts.at(-1);last.v=last.v.map(([x,y,z])=>[x,y-7,z+17.2]);}
 if(k==='orejas'){let s=roundedShape([[-46,-42],[46,-42],[46,36],[opt.orejas==='redondas'?42:34,opt.orejas==='redondas'?47:55],[20,39],[-20,39],[-(opt.orejas==='redondas'?42:34),opt.orejas==='redondas'?47:55],[-46,36]],.08);s.holes.push(new THREE.Path(pill(72,55,2).getPoints(12)));shape(s,0,0,0,3.2);txt(n,70,7,0,-34,3.2);stand(60,75);}
 if(k==='huella'){plate(64,46,[[0,17,2.5]]);paw(0,0);txt(n,55,5,0,-11,3.2);txt(d,50,4,0,-18,3.2);}
 if(k==='sello'){disc(22,0,0,0,6);const t=txt(n,34,13,0,0,6);if(t){t.v=t.v.map(([x,y,z])=>[-x,y,z]);t.f.forEach(f=>f.i.reverse());}}
 if(k==='libro'){plate(116,60);for(const y of [-16,10])rect(105,5,0,y,3.2,y>0?32:12);txt(n,92,6,0,-24,3.2);}
 if(k==='cuenta'){plate(106,64);txt(n,86,7,0,22,3.2);for(let j=0;j<2;j++){const x=j?23:-23;disc(2.3,x,-4,3.2,5);txt('V',8,4,x,15,3.2);g++;let s=circlePath(new THREE.Shape(),0,0,18);hole(s,0,0,2.65);shape(s,x,60,0,3);for(let a=0;a<10;a++){let t=a*Math.PI/5;txt(String(a),4,4,x+13*Math.sin(t),60+13*Math.cos(t),3);}g=1;}}
 if(k==='puas'){let s=pill(44,48,5);s.holes.push(new THREE.Path(pill(38,42,4).getPoints(12)));rect(44,48,0,0,0,2);shape(s,0,0,2,8);g++;rect(44,48,56,0,0,3);rect(37.4,41.4,56,0,3,2);g++;rect(34,12,0,34,0,1.6);txt(n,29,6,0,34,1.6);}
 if(k==='entrada'){rect(108,35,0,0,0,4);for(const y of [0,4])rect(98,3,0,y,4,10);txt(n,90,7,0,-10,4);}
 if(k==='repertorio'){plate(100,85,[[-41,34,2],[41,34,2]]);txt(n,72,10,0,29,3.2);let canciones=d.split('/').filter(x=>x.trim());if(canciones.length>6)throw Error('Hasta seis canciones por placa.');canciones.forEach((s,j)=>txt(s,84,6,0,15-9*j,3.2));}
 if(k==='mapa'){const rows=[['JU','SA','FO'],['CA','TU','CH','MI'],['LR','SE','SF','CO'],['SJ','CB','ER'],['MZ','SL','BA'],['NQ','LP'],['RN'],['CT'],['SC'],['TF']];
 const hex=r=>roundedShape(radPts(6,()=>r,Math.PI/6),0);const board=pill(91,190,4);rect(91,190,0,0,0,2);
 let seq=0;for(let j=0;j<rows.length;j++)for(let l=0;l<rows[j].length;l++){let x=-19+l*16+(j%2)*8,y=70-j*15;const px=x+99;
 board.holes.push(new THREE.Path(hex(8.8).getPoints(2).map(p=>new THREE.Vector2(p.x+x,p.y+y))));
 g=++seq+1;shape(hex(8.4),px,y,0,3,2);txt(rows[j][l],10,4,px,y,3);}
 g=1;shape(board,0,0,2,2);txt(n,78,6,0,-84,4);}
 if(k==='destino'){plate(83,38,[[-34,0,3]]);txt(n,54,9,5,6,3.2);txt(d,54,6,5,-8,3.2);}
 if(k==='monedas'){rect(100,57,0,0,0,4);for(const y of [-4,13])for(const a of [0,6])rect(90,3,0,y+a,4,8);txt(n,85,7,0,-19,4);}
 if(k==='estado'){plate(125,62,[[-54,24,2.4],[54,24,2.4]]);txt(n,95,9,0,18,3.2);txt(d,85,5,0,7,3.2);txt('LIBRE',44,6,-25,-13,3.2);txt('OCUPADO',46,6,25,-13,3.2);
 for(const y of [-23,-3]){rect(105,3,0,y,3.2,2.8);rect(105,6,0,y,6,1.5);}g++;rect(51,16,0,47,0,2);}
 if(k==='nombre'){plate(115,46);lines();stand(78,44);}
 if(k==='sellos'){let w=opt.medida||28;let s=pill(3*(w+5)+5,w+24,3);for(let j=-1;j<=1;j++){const holePath=pill(w,w,2).getPoints(12).map(p=>new THREE.Vector2(p.x+j*(w+5),p.y+6));s.holes.push(new THREE.Path(holePath));}rect(3*(w+5)+5,w+24,0,0,0,2);shape(s,0,0,2,16);txt(n,72,6,0,-w/2-4,18);}
 if(k==='vaso'){let s=pill(50,21,4);hole(s,-18,0,2);shape(s,0,0,0,2.2);txt(n,31,6,4,0,2.2);}
 if(k==='truco'){const max=opt.meta||30;const dx=5.6,span=dx*max;plate(span+24,68);
 for(let side of [-1,1]){const y=side*13;rect(span+14,3,0,y,3.2,3);for(let j=0;j<=max;j++){let x=(j-max/2)*dx;rect(.95,j%5?2:3,x,y+side*4.6,3.2,.8,1);if(j%5===0)txt(String(j),8,3.8,x,y+side*10,3.2);}
 g++;rect(4.6,8,side*8,49,0,2,2);for(const a of [-1,1])rect(4.6,2,side*8,49+a*2.9,2,3.4,2);g=1;}
 for(let j=0;j<2;j++){g=4+j;rect(70,10,(j-.5)*78,-48,0,2);txt(j?d:n,62,5,(j-.5)*78,-48,2);}
 g=1;for(let j=0;j<2;j++){const x=(j-.5)*76;for(let side of [-1,1])rect(2,11,x+side*36,0,3.2,2);rect(72,1.6,x,-6,3.2,2);}for(let j=0;j<6;j++){g=6+j;disc(6,(j-2.5)*15,65,0,2.6,2);}
 }
 if(k==='mesa'){plate(86,48);if(opt.escudo){shape(roundedShape(opt.escudo,0),-30,0,3.2,.8,2);txt(n,52,8,7,6,3.2);txt(d,52,6,7,-8,3.2);}else lines();stand(59,44);}
 for(const p of parts){p.groupName=lista[i][1]+' '+p.group;const v=closedVolume(p);if(!v)throw Error('Malla abierta.');if(v<0)p.f.forEach(t=>t.i.reverse());}return parts;
}
