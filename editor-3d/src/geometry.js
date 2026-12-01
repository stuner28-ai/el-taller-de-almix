"use strict";
const xyz = p => new THREE.Vector3(...p);
const vertexKey = p => p.map(x => Math.round(x * 100000)).join(',');
const cloneParts = parts => parts.map(p => ({...p, v:p.v.map(q=>q.slice()), f:p.f.map(t=>({...t,i:t.i.slice()}))}));
const paletteDefault = ['#173743','#fff0d7','#ef8053','#74cdba'];

function indexed(soup){
  const v=[],f=[],lookup=new Map();
  for(const points of soup){
    const i=points.map(p=>{
      if(p.some(n=>!Number.isFinite(n)))throw Error("El modelo tiene coordenadas inválidas.");
      const key=vertexKey(p);
      if(!lookup.has(key)){lookup.set(key,v.length);v.push(p);}
      return lookup.get(key);
    });
    if(new Set(i).size===3)f.push({i,c:null});
  }
  return {v,f};
}
function fromGeometry(g){
  const pos=g.getAttribute('position'), idx=g.getIndex();
  const soup=[];
  for(let i=0;i<(idx?idx.count:pos.count);i+=3){
    soup.push([0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).toArray()));
  }
  return indexed(soup);
}
function toolSolid(shape, dims, point, rotation, color){
  const [w,d,h]=dims;
  const g=shape==='caja'?new THREE.BoxGeometry(w,d,h):shape==='cilindro'?new THREE.CylinderGeometry(w/2,w/2,h,48).rotateX(Math.PI/2).scale(1,d/w,1):new THREE.SphereGeometry(1,24,16).scale(w/2,d/2,h/2);
  g.rotateZ(rotation*Math.PI/180).translate(...point);
  const p=fromGeometry(g);g.dispose();
  p.f.forEach(t=>t.c=color);
  return p;
}
function closedVolume(p){
  const edges=new Map();let volume=0;
  for(const {i} of p.f){
    const [a,b,c]=i.map(k=>xyz(p.v[k]));volume+=a.dot(b.cross(c))/6;
    for(let j=0;j<3;j++){
      const start=i[j],end=i[(j+1)%3],key=start<end?start+':'+end:end+':'+start;
      const [count,direction]=edges.get(key)??[0,0];
      edges.set(key,[count+1,direction+(start<end?1:-1)]);
    }
  }
  return p.f.length&&[...edges.values()].every(([n,d])=>n===2&&d===0)?volume:null;
}
function booleanEdit(a,b,mode){
  if(a.f.length>9000)throw Error("Esta pieza supera el límite de 9.000 caras para cortes y fusiones. Podés pintarla o agregar piezas independientes.");
  const volumeA=closedVolume(a),volumeB=closedVolume(b);
  if(!volumeA||!volumeB)throw Error("Para cortar o fusionar, la pieza debe ser una malla cerrada y bien orientada.");
  function solid(p,volume){
    return CSG.fromPolygons(p.f.map(t=>{
      const i=volume<0?t.i.slice().reverse():t.i;
      const [x,y,z]=i.map(k=>xyz(p.v[k]));
      const normal=y.clone().sub(x).cross(z.clone().sub(x)).normalize().toArray();
      return new CSG.Polygon(i.map(k=>new CSG.Vertex(p.v[k],normal)),{c:t.c,paint:t.paint});
    }));
  }
  let polygons;
  try{polygons=solid(a,volumeA)[mode==='cortar'?'subtract':'union'](solid(b,volumeB)).toPolygons();}
  catch{throw Error("La operación es demasiado compleja para esta malla.");}
  if(!polygons.length)throw Error("El corte eliminaría toda la pieza.");
  // Split matching polygon edges at every intersection vertex before triangulation.
  const ring=p=>p.vertices.map(({pos})=>[pos.x,pos.y,pos.z]);
  const points=[...new Map(polygons.flatMap(ring).map(p=>[vertexKey(p),p])).values()].sort((a,b)=>a[0]-b[0]);
  if(points.length>25000)throw Error("El resultado supera el límite de complejidad del editor.");
  const soup=[],colors=[];
  function begin(x){
    let lo=0,hi=points.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(points[mid][0]<x)lo=mid+1;else hi=mid;}
    return lo;
  }
  for(const polygon of polygons){
    const border=ring(polygon),split=[];
    for(let j=0;j<border.length;j++){
      const a=xyz(border[j]),b=xyz(border[(j+1)%border.length]),d=b.clone().sub(a),len=d.lengthSq();
      if(len<1e-12)continue;
      split.push(a.toArray());
      const extra=[], max=Math.max(a.x,b.x)+.000012;
      for(let k=begin(Math.min(a.x,b.x)-.000012);k<points.length&&points[k][0]<=max;k++){
        const p=points[k],delta=xyz(p).sub(a),t=delta.dot(d)/len;
        if(t>1e-5&&t<1-1e-5&&delta.addScaledVector(d,-t).lengthSq()<1e-10)extra.push({p,t});
      }
      split.push(...extra.sort((a,b)=>a.t-b.t).map(v=>v.p));
    }
    const center=split.reduce((a,p)=>a.add(xyz(p)),new THREE.Vector3()).divideScalar(split.length).toArray();
    for(let j=0;j<split.length;j++){
      const p=split[j],q=split[(j+1)%split.length];
      if(new Set([vertexKey(p),vertexKey(q),vertexKey(center)]).size!==3)continue;
      soup.push([center,p,q]);colors.push(polygon.shared);
    }
  }
  const result=indexed(soup);
  if(result.f.length!==colors.length||!closedVolume(result))throw Error("La operación no produjo una malla cerrada. Probá con otra posición o dimensión.");
  result.f.forEach((t,i)=>Object.assign(t,colors[i]));
  return {...a,...result};
}

function surfacePatch(p,seed,maxAngle=12){
  const normals=p.f.map(t=>{
    const [a,b,c]=t.i.map(i=>xyz(p.v[i]));
    return b.sub(a).cross(c.sub(a)).normalize();
  });
  const edges=new Map(), adjacency=p.f.map(()=>[]);
  p.f.forEach(({i},k)=>{
    for(let j=0;j<3;j++){
      const key=[i[j],i[(j+1)%3]].sort((a,b)=>a-b).join(',');
      const prev=edges.get(key);
      if(prev===undefined)edges.set(key,k);
      else if(normals[prev].dot(normals[k])>.98){adjacency[prev].push(k);adjacency[k].push(prev);}
    }
  });
  const visited=new Set([seed]),queue=[seed],threshold=Math.cos(maxAngle*Math.PI/180);
  for(let n=0;n<queue.length;n++){
    for(const i of adjacency[queue[n]])if(!visited.has(i)&&normals[i].dot(normals[seed])>=threshold){
      visited.add(i);queue.push(i);
    }
  }
  return queue;
}
