const eventos=[
 ['cumple','Cumpleaños infantil','Corona','MI CUMPLE','#69468a','#f9c45e',[[-11,-6],[11,-6],[12,6],[6,1],[0,9],[-6,1],[-12,6]]],
 ['quince','Fiesta de quince','Diamante','MIS 15','#733d64','#ffcdde',[[-12,3],[-7,8],[7,8],[12,3],[0,-9]]],
 ['boda','Casamiento','Corazón','SI QUIERO','#7d424a','#fce4ce',[[-12,4],[-9,8],[-5,9],[0,6],[5,9],[9,8],[12,4],[11,0],[0,-10],[-11,0]]],
 ['aniversario','Aniversario','Tulipán','25 JUNTOS','#7e514c','#ffd6aa',[[-10,8],[-5,4],[0,9],[5,4],[10,8],[9,-1],[4,-6],[1,-6],[1,-10],[-1,-10],[-1,-6],[-5,-6],[-9,-1]]],
 ['baby','Baby shower','Nube','HOLA BEBE','#397576','#f4e2bb',[[-12,-5],[-13,0],[-10,4],[-6,4],[-4,8],[1,9],[5,5],[9,5],[13,1],[12,-4],[9,-6],[-9,-6]]],
 ['bautismo','Bautismo','Gota','MI BAUTISMO','#49698a','#e2f4ed',[[0,11],[7,2],[9,-3],[7,-8],[2,-10],[-3,-10],[-8,-7],[-9,-3],[-7,2]]],
 ['comunion','Primera comunión','Cáliz','COMUNION','#726344','#fff0bb',[[-10,9],[10,9],[8,3],[5,0],[1.5,-2],[1.5,-6],[6,-8],[6,-10],[-6,-10],[-6,-8],[-1.5,-6],[-1.5,-2],[-5,0],[-8,3]]],
 ['egreso','Egresados','Birrete','PROMO 2027','#314e72','#f9c866',[[0,9],[14,3],[9,1],[9,-6],[6,-6],[6,0],[0,-3],[-13,3]]],
 ['deporte','Fiesta del club','Copa','MI CLUB','#37654e','#f1cc73',[[-11,9],[11,9],[9,3],[5,-2],[2,-3],[2,-6],[7,-8],[7,-10],[-7,-10],[-7,-8],[-2,-6],[-2,-3],[-5,-2],[-9,3]]],
 ['musica','Fiesta de música','Corchea','MI FIESTA','#47335e','#efb2e0',[[-2,8],[9,10],[9,5],[1,3],[1,-5],[-1,-9],[-6,-10],[-10,-8],[-10,-4],[-7,-1],[-2,-1]]],
 ['empresa','Encuentro de empresa','Cohete','EQUIPO','#345660','#f2d3a4',[[0,11],[5,5],[6,0],[9,-4],[9,-8],[4,-6],[2,-9],[-2,-9],[-4,-6],[-9,-8],[-9,-4],[-6,0],[-5,5]]],
 ['navidad','Fiesta de fin de año','Pino','FIESTAS','#35594b','#faf0ce',[[0,11],[7,3],[4,3],[10,-2],[6,-2],[12,-7],[2,-7],[2,-10],[-2,-10],[-2,-7],[-12,-7],[-6,-2],[-10,-2],[-4,3],[-7,3]]]
];
const formatos=[['medalla','Llavero medalla'],['ticket','Llavero entrada'],['marcador','Señalador'],['mesa','Cartel de mesa con pie']];
function armar(e,t,leyenda){
 const datos={medalla:[51,48,15,3.2],ticket:[66,29,3,3.2],marcador:[34,105,5,2],mesa:[78,46,5,3.2]};
 const [w,h,r,z]=datos[t], shape=pill(w,h,r);
 if(t==='medalla'||t==='ticket')shape.holes.push(circlePath(new THREE.Path(),t==='medalla'?0:-w/2+7,t==='medalla'?h/2-5.5:0,2.4));
 const base=extrusion(shape,z,'Cuerpo',0);
 const tag=t==='ticket',bookmark=t==='marcador';
 const scale=tag?.64:bookmark?.90:1;
 const x=tag?-12:0,y=tag?0:bookmark?34:t==='mesa'?8:3;
 const icon=extrusion(roundedShape(e[6].map(([a,b])=>[a*scale+x,b*scale+y]),.10),.8,e[2],1,z);
 const parts=[base,icon];
 const label=textPart(leyenda,tag?29:bookmark?29:w-9,tag?6:7,tag?13:0,tag?0:bookmark?15:-10,z,.8,1);
 if(label)parts.push(label);
 if(t==='mesa'){
  // Print the slotted foot beside the plaque. Slot is open along its length.
  const foot=[boxPart(53,20,3,0,41,0,'Pie',0)];
  for(const side of [-1,1])foot.push(boxPart(53,7.55,6,0,41+side*5.575,3,'Guía',0));
  foot.forEach(p=>p.group=2);parts.push(...foot);
 }
 for(const p of parts){p.group=p.group||1;p.groupName=p.group===2?'Pie ranurado':formatos.find(f=>f[0]===t)[1];const v=closedVolume(p);if(!v)throw Error('La geometría requiere otro texto.');if(v<0)p.f.forEach(f=>f.i.reverse());}
 return parts;
}
function paleta(e){return [e[4],e[5],'#ffffff','#222222'];}
