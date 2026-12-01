const coloresFeria=['#324e48','#fff0c8','#aa7652','#db684f'];
function pizarraFeria(nombre){
 const partes=[extrusion(pill(65,22,2),4,'Pizarra',0),textPart(nombre,59,13,0,0,4,.8,1)];
 if(!partes[1])throw Error('Escribí un nombre para el puesto.');
 for(const p of partes){
  p.group=1;p.groupName='Pizarra de feria';
  const volumen=closedVolume(p);
  if(!volumen)throw Error('Probá con otro texto.');
  if(volumen<0)p.f.forEach(t=>t.i.reverse());
 }
 return partes;
}
