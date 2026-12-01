"use strict";
const TAU=2*Math.PI;
const formasConOjal=new Set(["estrella","luna","fiesta","corazon","ruta","hito","club"]);
const spts = (p,s)=>p.map(([x,y])=>[x*s,y*s]);
const radPts=(n,f,phase=0)=>Array.from({length:n},(_,i)=>{
  const a=TAU*i/n+phase,r=f(i,a);return [r*Math.cos(a),r*Math.sin(a)];
});
function roundedShape(points,round=.13){
  const contour = new THREE.Shape();
  const approach=(a,b)=>[a[0]+(b[0]-a[0])*round,a[1]+(b[1]-a[1])*round];
  points.forEach((p,i)=>{
    const before=approach(p,points.at(i-1)),after=approach(p,points[(i+1)%points.length]);
    if(i===0)contour.moveTo(...before);else contour.lineTo(...before);
    if(round)contour.quadraticCurveTo(...p,...after);
  });
  contour.closePath();
  return contour;
}
function circlePath(shape,x,y,r){shape.absarc(x,y,r,0,TAU,!(shape instanceof THREE.Path) || shape instanceof THREE.Shape);return shape;}
function extrusion(shape,depth,name,color,z=0,transform){
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12,steps:1});
  if(transform)transform(g);
  if(z)g.translate(0,0,z);
  const p=fromGeometry(g);g.dispose();
  return {...p,name,color};
}
function pill(w,h,r){
  const shape=new THREE.Shape(),x=-w/2,y=-h/2;
  shape.moveTo(x+r,y);
  shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);
  shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);
  shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);shape.closePath();
  return shape;
}
function boxPart(w,d,h,x,y,z,name,color){
  const g=new THREE.BoxGeometry(w,d,h).translate(x,y,z+h/2),p=fromGeometry(g);g.dispose();return {...p,name,color};
}
function ring(w,h,inner,name,color,x,y,z){
  const shape=circlePath(new THREE.Shape(),0,0,w/2);
  if(inner)shape.holes.push(circlePath(new THREE.Path(),0,0,inner/2));
  return extrusion(shape,h,name,color,z,g=>g.translate(x,y,0));
}
function textPart(input, maxWidth, maxHeight, x,y,z,depth,color=1){
  const raw=input.trim().toUpperCase().normalize("NFC");
  if(!raw)return null;
  const fontData=collectionFont.data.glyphs;
  const unsupported=[...raw].find(c=>!Object.hasOwn(fontData,c));
  if(unsupported)throw Error("Esta fuente no admite «"+unsupported+"».");
  const g=new THREE.TextGeometry(raw,{font:collectionFont,size:10,height:1,curveSegments:8,bevelEnabled:false});
  g.computeBoundingBox();
  const b=g.boundingBox,s=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
  const scale=Math.min(maxWidth/s.x,maxHeight/s.y,1.2);
  if(scale<.30){g.dispose();throw Error("El texto no entra con un tamaño legible. Acortalo.");}
  g.translate(-center.x,-center.y,-b.min.z).scale(scale,scale,depth).translate(x,y,z);
  const part=fromGeometry(g);g.dispose();return {...part,name:"Texto "+raw,color};
}
function token(m,p){
  const n=p.tamano,t=p.espesor,r=n/2;
  const photo={
    estrella:()=>roundedShape(radPts(10,i=>r*(i%2?.65:1),Math.PI/2),.18),
    arco:()=>roundedShape(spts([[-.46,-.37],[.46,-.37],[.46,.04],[.40,.29],[.24,.44],[0,.49],[-.24,.44],[-.40,.29],[-.46,.04]],n),.35),
    luna:()=>roundedShape(radPts(64,(_,a)=>r*(1-.055*Math.cos(a*2))),0),
    cohete:()=>roundedShape(spts([[0,.55],[.2,.29],[.22,-.08],[.39,-.35],[.31,-.49],[.16,-.43],[-.16,-.43],[-.31,-.49],[-.39,-.35],[-.22,-.08],[-.2,.29]],n),.22),
    fiesta:()=>roundedShape(radPts(100,(_,a)=>r*(.93+.07*Math.cos(10*a))),0),
    brindis:()=>pill(.98*n,.58*n,.085*n),
    corazon:()=>roundedShape(spts([[0,.31],[.13,.44],[.35,.46],[.51,.29],[.48,.08],[.34,-.13],[0,-.47],[-.34,-.13],[-.48,.08],[-.51,.29],[-.35,.46],[-.13,.44]],n),.30),
    ruta:()=>pill(n,.59*n,.095*n),
    hito:()=>roundedShape(radPts(6,()=>r,0),.10),
    club:()=>roundedShape(spts([[-.43,.44],[.43,.44],[.41,-.10],[.30,-.29],[0,-.53],[-.30,-.29],[-.41,-.10]],n),.16)
  }[m.forma]();
  if(p.ojal&&formasConOjal.has(m.forma)){
    const side=m.forma==="ruta"||m.forma==="corazon";
    const x=side?(m.forma==="ruta"?-.37:-.25)*n:0;
    const y=side?(m.forma==="corazon"?.28*n:0):n*(m.forma==="estrella"?.35:m.forma==="club"?.30:.32);
    photo.holes.push(circlePath(new THREE.Path(),x,y,p.agujero/2));
  }
  const result=[extrusion(photo,t,m.nombre,0)];
  const max={estrella:.49,arco:.64,luna:.67,cohete:.32,fiesta:.65,brindis:.74,corazon:.53,ruta:.65,hito:.65,club:.60}[m.forma]*n;
  const text=textPart(p.texto,max,n*.16,m.forma==="ruta"&&p.ojal?n*.08:0,-n*.085,t,p.relieve);
  if(text)result.push(text);
  return result;
}
function phone(m,p){
  const w=p.tamano,gap=p.ranura,back={muelle:32,angulo:24,atril:46}[m.forma]*w/78;
  const foot=26+gap+back*.49,wall=p.espesor;
  const side=[[-15,0],[foot,0],[foot,wall],[26+gap+back*.29,back+wall],
    [22+gap+back*.22,back+wall],[8+gap,wall],[8,wall],[8,wall+11],[3,wall+11],[3,wall],[-15,wall]];
  const baseShape=roundedShape(side,0);
  if(m.forma==="angulo"){
    // The cable enters through the front lip only. The rest of the cradle stays solid.
    const left=extrusion(baseShape,(w-12)/2,"Apoyo izquierdo",0,0,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(-w/2,0,0));
    const right=extrusion(baseShape,(w-12)/2,"Apoyo derecho",0,0,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(6,0,0));
    const center=extrusion(roundedShape([[-15,0],[foot,0],[foot,wall],[26+gap+back*.29,back+wall],[22+gap+back*.22,back+wall],[8+gap,wall],[-15,wall]],0),12,"Paso para cable",0,0,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(-6,0,0));
    const t=textPart(p.texto,w*.78,8,0,-7,wall,p.relieve);
    return [left,right,center,...(t?[t]:[])];
  }
  const b=extrusion(baseShape,w,m.nombre,0,0,g=>g.rotateX(Math.PI/2).rotateZ(Math.PI/2).translate(-w/2,0,0));
  const t=textPart(p.texto,w*.78,8,0,-7,wall,p.relieve);
  return [b,...(t?[t]:[])];
}
function revolve(profile,ripple,name,color){
  const steps=120;
  const row=(j,i)=>{
    const [radius,z]=profile[j],a=i*TAU/steps;
    const r=radius?ripple(radius,z,a):0;
    return [r*Math.cos(a),r*Math.sin(a),z];
  };
  const soup=[];
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<steps;i++){
    const [a,b,c,d]=[row(j,i),row(j,i+1),row(j+1,i+1),row(j+1,i)];
    if(profile[j][0])soup.push([a,b,c]);
    if(profile[j+1][0])soup.push([a,c,d]);
  }
  return {...indexed(soup),name,color};
}
function vase(m,p){
  const h=p.tamano,r=h*p.ancho/2,t=p.espesor;
  const shape={
    duna:[[.58,0],[.67,.035],[.84,.12],[.97,.25],[1,.42],[.89,.62],[.67,.80],[.64,1]],
    bruma:[[.80,0],[.86,.04],[.91,.16],[.94,.32],[.87,.55],[.79,.76],[.84,1]],
    orbita:[[.56,0],[.61,.05],[.82,.15],[1,.32],[.97,.49],[.79,.63],[.53,.80],[.53,1]]
  }[m.forma];
  const outer=shape.map(([a,z])=>[a*r,z*h]);
  const inner=outer.slice().reverse().map(([a,z],i)=>[a-t,i===outer.length-1?t:Math.max(z,t+.6)]);
  const ribs=m.forma==="bruma"?p.ondas:0;
  return [revolve([[0,0],...outer,...inner,[0,t]],(r,z,a)=>r*(1+(ribs?.065*Math.cos(ribs*a):0)),m.nombre,0)];
}
function dish(m,p){
  const r=p.tamano/2,h=p.alto,t=p.espesor;
  const profile=[[0,0],[.80*r,0],[.92*r,.20*h],[r,.90*h],[.995*r,h],
    [.995*r-t,h],[r-t,.89*h],[.90*r-t,.34*h],[.76*r,t],[0,t]];
  const lobes=m.forma==="flor"?5:m.forma==="onda"?p.ondas:0;
  return [revolve(profile,(r,z,a)=>r*(1+(lobes?.095*Math.cos(lobes*a):0)),m.nombre,0)];
}
function symbol(which,x,y,diameter,h,z,color){
  if(which==="O")return ring(diameter,h,diameter*.56,"Ficha O",color,x,y,z);
  const vertices=which==="X"?[[-.45,-.25],[-.25,-.45],[0,-.20],[.25,-.45],[.45,-.25],[.20,0],[.45,.25],[.25,.45],[0,.20],[-.25,.45],[-.45,.25],[-.20,0]]:
    radPts(10,i=>i%2?.23:.48,Math.PI/2);
  return extrusion(roundedShape(spts(vertices,diameter),.07),h,"Símbolo "+which,color,z,g=>g.translate(x,y,0));
}
function game(m,p){
  const w=p.tamano,t=p.espesor,r=[];
  if(m.forma==="gato"){
    const b=.60*w,d=.121*w,bx=-.20*w;
    r.push(extrusion(pill(b,b,4),t,"Tablero",0,0,g=>g.translate(bx,0,0)));
    for(const a of [-b/6,b/6]){
      r.push(boxPart(b*.86,1.8,1.2,bx,a,t,"Línea horizontal",1));
      // Three independent vertical strips keep the grid free of overlapping solids.
      for(const [y,hh] of [[-(b*.43+b/6+.9)/2,b*.43-b/6-.9],[0,b/3-1.8],[(b*.43+b/6+.9)/2,b*.43-b/6-.9]]){
        r.push(boxPart(1.8,hh,1.2,bx+a,y,t,"Línea vertical",1));
      }
    }
    for(let i=0;i<10;i++){
      const x=w*(.205+(i%2)*.215),y=((i>>1)-2)*w*.151;
      const tile=ring(d,t,null,"Ficha "+(i%2?"O":"X"),i%2?3:2,x,y,0);
      tile.set=i+2;r.push(tile);
      const mark=symbol(i%2?"O":"X",x,y,d*.70,p.relieve,t,1);
      mark.set=i+2;r.push(mark);
    }
  }else{
    const d=w*.245;
    for(let i=0;i<6;i++){
      const x=w*.31*((i%3)-1),y=w*.31*(i<3?-.5:.5);
      const tile=ring(d,t,null,"Ficha de memoria",0,x,y,0);
      const mark=symbol(["O","X","★"][i%3],x,y,d*.68,p.relieve,t,1);
      tile.set=mark.set=i+2;r.push(tile,mark);
    }
  }
  return r;
}
function defaults(m){
  return {tamano:m.tamano,espesor:m.espesor,texto:m.texto??"",ojal:formasConOjal.has(m.forma),
    agujero:4.8,relieve:.8,ranura:15,ancho:.62,ondas:m.forma==="bruma"?16:8,alto:20};
}
function makeModel(m,p){
  const parts={token,stand:phone,vase,dish,game}[m.tipo](m,p);
  parts.forEach(part=>{
    part.group=part.set??1;part.groupName=part.group===1?m.nombre:part.name;
    const v=closedVolume(part);
    if(!v)throw Error("La malla de «"+part.name+"» quedó abierta. Probá otra medida o texto.");
    if(v<0)part.f.forEach(t=>t.i.reverse());
  });
  return parts;
}
