const familias=[
 ['foto','Foto y recuerdos',[['camara','Cámara Retro'],['marco','Marco Heladera'],['arco','Arco de Mesa']]],
 ['plantas','Plantas',[['maceta','Minimaceta y platito'],['cubremaceta','Cubremaceta con inicial'],['marcador','Marcador de planta']]],
 ['invitados','Regalos para invitados',[['espejo','Espejito con tapa'],['cable','Carrete para auriculares'],['soporte','Soporte plegable']]],
 ['juegos','Juegos de bolsillo',[['tateti','Ta-te-ti con tapa tablero'],['puzzle','Rompecabezas con nombre'],['memoria','Memoria de seis pares']]],
 ['mesa','Mesa y decoración',[['servilleta','Servilletero'],['numero','Número de mesa portafoto'],['posavasos','Posavasos']]],
 ['premios','Reconocimientos',[['medalla','Medalla con pasacinta'],['trofeo','Trofeo con placa'],['exhibidor','Exhibidor de medalla']]],
 ['digital','Recuerdos digitales',[['iman','Imán con QR y NFC'],['portafoto','Portafoto con QR y NFC']]]
];
function regalo(id,nombre,url,tema='naturaleza',forma='recta'){
 const partes=[]; let grupo=1;
 const add=p=>{if(p){p.group=grupo;p.groupName=p.name;partes.push(p);}return p;};
 const rect=(w,h,r,z,d,x=0,y=0,c=0,n='Cuerpo')=>add(extrusion(pill(w,h,r),d,n,c,z,g=>g.translate(x,y,0)));
 const caja=(w,h,d,x,y,z,c=0,n='Pieza')=>add(boxPart(w,h,d,x,y,z,n,c));
 const poly=(pts,z,d,c=0,n='Perfil')=>add(extrusion(roundedShape(pts,0),d,n,c,z));
 const txt=(s,w,h,x,y,z,color=1)=>add(textPart(s,w,h,x,y,z,.8,color));
 const disco=(x,y,r,z,d,c=0)=>add(extrusion(circlePath(new THREE.Shape(),0,0,r),d,'Disco',c,z,g=>g.translate(x,y,0)));
 const anillo=(x,y,R,r,z,d,c=0)=>add(ring(2*R,d,2*r,'Aro',c,x,y,z));
 const perfil=(pts,c=0)=>add(revolve(pts,r=>r,'Recipiente',c));
 const ranura=(w,d,h,x,y,z,gap=1.6)=>{for(const s of [-1,1])caja(w,(d-gap)/2,h,x,y+s*(d+gap)/4,z);};
 const placa=(x,y,w=50)=>{grupo++;rect(w,12,forma==='capsula'?5.9:2,0,2,x,y,1,'Placa para adherir');txt(nombre,w-4,7,x,y,2,0);};
 const marco=()=>{let sh=pill(84,103,5);sh.holes.push(new THREE.Path(pill(62,76,2).getPoints(12)));add(extrusion(sh,3,'Marco frontal',0));for(const x of [-37,37])caja(3,88,1,x,0,3);caja(71,3,1,0,-43,3);grupo++;rect(78,93,3,0,2,86,0,0,'Dorso para pegar');};
 if(id==='camara'){rect(76,29,5,0,3);ranura(68,23,19,0,0,3);const lens=disco(0,0,8,0,2,1);lens.v=lens.v.map(([x,y,z])=>[x,-11.5-z,12+y]);rect(11,6,1,22,2,-23,-7,1);placa(0,34);}
 if(id==='marco'){marco();for(const x of [61,111])anillo(x,0,7,5.2,2,2);placa(0,66);}
 if(id==='arco'||id==='numero'||id==='portafoto'){
 const w=id==='portafoto'?88:70; rect(w,32,5,0,4);ranura(w-8,24,16,0,0,4);
 if(id==='arco'){const outline=[[-30,-4],[-30,8],[-25,19],[-15,26],[0,29],[15,26],[25,19],[30,8],[30,-4]];grupo++;poly(outline,0,3,1,'Arco para adherir');partes.at(-1).v.forEach(v=>v[1]+=42);placa(0,84);}
 else if(id==='numero'){grupo++;rect(62,40,5,0,1.2,0,45,1,'Tarjeta reversible');txt(nombre,56,15,0,45,1.2,0);}
 else {grupo++;rect(82,70,4,0,1.2,0,61,0,'Respaldo QR para la ranura');placa(85,35);}
 }
 if(id==='maceta'||id==='cubremaceta'){
 const sh=circlePath(new THREE.Shape(),0,0,26);if(id==='maceta')sh.holes.push(circlePath(new THREE.Path(),0,0,3));
 add(extrusion(sh,3,'Fondo',0));perfil([[24,3],[26,3],[31,52],[28.5,52],[24,3]]);
 if(id==='maceta'){grupo++;const saucer=perfil([[0,0],[31,0],[34,5],[34,8],[31,8],[29,3],[0,3]],1);saucer.v.forEach(v=>v[0]+=72);}
 placa(0,50,34);}
 if(id==='marcador'){poly([[-17,40],[17,40],[17,16],[4,16],[3,-23],[0,-38],[-3,-23],[-4,16],[-17,16]],0,2.4);txt(nombre,30,10,0,28,2.4);}
 if(id==='espejo'){disco(0,0,28,0,2.4);anillo(0,0,28,25.3,2.4,3);grupo++;disco(62,0,30.7,0,2);anillo(62,0,30.7,28.4,2,4);placa(0,42,35);}
 if(id==='cable'){poly([[-26,-14],[-16,-14],[-12,-7],[12,-7],[16,-14],[26,-14],[26,14],[16,14],[12,7],[-12,7],[-16,14],[-26,14]],0,3.5);txt(nombre,33,8,0,0,3.5);}
 if(id==='soporte'){
 // Two plates linked by a textile hinge, with two adjustable stops.
 rect(68,92,4,0,4);for(const y of [-34,-12,1])caja(58,3,4,0,y,4,1,'Tope');
 grupo++;rect(60,74,4,0,3,76,0);grupo++;rect(46,53,3,0,3,138,0);txt(nombre,41,9,138,0,3);}
 if(id==='tateti'){rect(67,67,4,0,3);for(const x of [-31,31])caja(3,64,7,x,0,3);for(const y of [-31,31])caja(59,3,7,0,y,3);
 grupo++;rect(70,70,4,0,3,77,0,1,'Tapa tablero');for(const x of [-10,10])caja(1,58,.6,77+x,0,3);for(const y of [-10,10])for(const [xx,ww] of [[-19.75,18.5],[0,19],[19.75,18.5]])caja(ww,1,.6,77+xx,y,3);
  // Guides for underside are supplied as separate glue-on rails.
 for(let i=0;i<2;i++){grupo++;caja(2,55,2,119+i*5,0,0,0,'Guía para pegar');}
 for(let i=0;i<9;i++){grupo++;const x=(i%5)*18,y=50+Math.floor(i/5)*19;disco(x,y,8,0,2.5,i<5?0:1);txt(i<5?'X':'O',10,9,x,y,2.5,i<5?1:0);}
 placa(0,-48);}
 if(id==='puzzle'){
 const edge=[[0,-14],[0,-4],[3,-4],[5,-6],[8,-4],[8,4],[5,6],[3,4],[0,4],[0,14]];
 for(let i=0;i<3;i++){if(i)grupo++;const left=i?edge.map(([x,y])=>[x+.35,y]):[[0,-14],[0,14]];
 const right=i===2?[[28,-14],[28,14]]:edge.map(([x,y])=>[x+28,y]);
 const part=poly([...left,...right.reverse()],0,3.5,i%2);part.v.forEach(v=>v[0]+=i*38);
 const words=Array.from(nombre.trim());const start=Math.floor(i*words.length/3),end=Math.floor((i+1)*words.length/3);
 txt(words.slice(start,end).join(''),18,8,i*38+17,0,3.5,i%2?0:1);}
 }
 if(id==='memoria'){for(let i=0;i<12;i++){if(i)grupo++;const x=(i%4)*30,y=Math.floor(i/4)*31;rect(27,27,3,0,3,x,y);txt((tema==='fiesta'?['LUZ','DJ','POP','BAILE','RISA','CENA']:['SOL','MAR','LUZ','FLOR','RIO','LUNA'])[i%6],23,7,x,y+4,3);txt(nombre,23,4,x,y-6,3);}}
 if(id==='servilleta'){const sh=pill(55,34,10);sh.holes.push(new THREE.Path(pill(47,26,8).getPoints(12)));add(extrusion(sh,20,'Aro servilletero',0));placa(0,31,38);}
 if(id==='posavasos'){disco(0,0,45,0,3);anillo(0,0,45,42.5,3,1.2,1);txt(nombre,71,10,0,0,3);}
 if(id==='medalla'){const sh=circlePath(new THREE.Shape(),0,0,27);sh.holes.push(new THREE.Path(pill(16,4,1).getPoints(12).map(v=>new THREE.Vector2(v.x,v.y+18))));add(extrusion(sh,3.5,'Medalla',0));txt(nombre,45,12,0,-2,3.5);}
 if(id==='trofeo'){perfil([[0,0],[27,0],[27,10],[17,14],[9,20],[6,30],[12,38],[23,48],[27,62],[24,62],[20,50],[9,41],[0,38]]);placa(0,42,35);}
 if(id==='exhibidor'){rect(77,36,4,0,5);ranura(70,18,9,0,0,5,3.8);grupo++;rect(64,78,5,0,3.2,0,65);disco(0,90,3.6,3.2,8);disco(0,90,5,11.2,1.5,1);placa(67,65,45);}
 if(id==='iman'){rect(86,62,5,0,3);txt(nombre,73,15,0,0,3);grupo++;rect(86,62,5,0,2,95,0,0,'Dorso');for(const x of [67,123]){disco(x,0,7,2,3.2);anillo(x,0,7,5.2,5.2,1.8);}}
 if(id==='iman'||id==='portafoto'){
 const urlOk=new URL(url);if(!['http:','https:'].includes(urlOk.protocol))throw Error('Ingresá un enlace web completo.');
 const qr=qrcodegen.QrCode.encodeText(url,qrcodegen.QrCode.Ecc.MEDIUM),n=qr.size,side=45,mod=side/(n+8);
 if(mod<.8)throw Error('Usá un enlace más corto para mantener el QR legible.');
 grupo++;const x=0,y=-65;rect(side,side,1,0,2,x,y,2,'Etiqueta posterior QR');
 for(let row=0;row<n;row++){for(let col=0;col<n;){if(!qr.getModule(col,row)){col++;continue;}let end=col+1;while(end<n&&qr.getModule(end,row))end++;caja((end-col)*mod,mod,.4,x+(col+(end-col)/2-n/2)*mod,y+(n/2-row-.5)*mod,2,3,'QR');col=end;}}
 grupo++;anillo(61,-65,17,13,0,2,0); // Spacer for a 25 mm NFC sticker.
 }
 for(const p of partes){const vol=closedVolume(p);if(!vol)throw Error('Malla abierta. Probá otra leyenda.');if(vol<0)p.f.forEach(f=>f.i.reverse());}
 return partes;
}
