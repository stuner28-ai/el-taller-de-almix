"use strict";
const CORE3MF='http://schemas.microsoft.com/3dmanufacturing/core/2015/02';
const MAT3MF='http://schemas.microsoft.com/3dmanufacturing/material/2015/02';
const REL3MF='http://schemas.openxmlformats.org/package/2006/relationships';
const get=(node,name)=>[...node.children].filter(x=>x.localName===name);
const one=(node,name)=>get(node,name)[0];
const escapeXML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const paintCode=['4','8','0C','1C'];
function xmlRead(s){
  const d=new DOMParser().parseFromString(s,'application/xml');
  if(d.querySelector('parsererror'))throw Error("El archivo contiene XML inválido.");
  return d.documentElement;
}
const getColor=s=>/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(s??'')?s.slice(0,7).toLowerCase():null;
function mat3mf(s){
  if(!s)return new THREE.Matrix4();
  const a=s.trim().split(/\s+/).map(Number);
  if(a.length!==12||a.some(x=>!Number.isFinite(x)))throw Error("La transformación del 3MF es inválida.");
  return new THREE.Matrix4().set(a[0],a[3],a[6],a[9],a[1],a[4],a[7],a[10],a[2],a[5],a[8],a[11],0,0,0,1);
}
async function open3mf(buffer){
  const z=await JSZip.loadAsync(buffer);
  const fileName=Object.keys(z.files).find(n=>n.toLowerCase()==='3d/3dmodel.model')??Object.keys(z.files).find(n=>n.endsWith('.model'));
  if(!fileName)throw Error("El 3MF no contiene un modelo.");
  const read=async p=>xmlRead(await z.file(p).async('string'));
  const root=await read(fileName), files=new Map([[fileName,root]]);
  const cfgFile=z.file('Metadata/project_settings.config');
  let cfg={};
  if(cfgFile)try{cfg=JSON.parse(await cfgFile.async('string'));}catch{/* Geometry-only import */}
  const used=(cfg.filament_colour??[]).map(getColor);
  if(used.length>4)throw Error("Este proyecto trae más de cuatro filamentos. Reducí la paleta a cuatro para usarlo en la U1.");
  const mcFile=z.file('Metadata/model_settings.config'), partsmap=new Map();
  if(mcFile){
    for(const ob of get(xmlRead(await mcFile.async('string')),'object')){
      const value=(n,k)=>get(n,'metadata').find(x=>x.getAttribute('key')===k)?.getAttribute('value');
      partsmap.set(ob.getAttribute('id'),{name:value(ob,'name'),slot:Number(value(ob,'extruder'))-1,parts:new Map(get(ob,'part').map(n=>[n.getAttribute('id'),{name:value(n,'name'),slot:Number(value(n,'extruder'))-1}]))});
    }
  }
  const colors=used.filter(Boolean), parts=[];
  const slotOf=hex=>{
    if(!hex)return null;
    let n=colors.indexOf(hex);
    if(n<0){n=colors.length;if(n>=4)throw Error("El 3MF usa más de cuatro colores.");colors.push(hex);}
    return n;
  };
  const unit={micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000}[root.getAttribute('unit')||'millimeter'];
  if(!unit)throw Error("Unidad de medida del 3MF desconocida.");
  let total=0;
  async function readObj(path,id,matrix,group,info,seen,groupName){
    const key=path+'#'+id;
    if(seen.has(key)||seen.size>32)throw Error("El 3MF contiene referencias inválidas.");
    if(!files.has(path)){
      if(!z.file(path))throw Error("Falta una pieza referenciada en el 3MF.");
      files.set(path,await read(path));
    }
    const resources=one(files.get(path),'resources');
    const ob=get(resources,'object').find(x=>x.getAttribute('id')===id);
    if(!ob)throw Error("Falta un objeto 3MF.");
    const components=one(ob,'components');
    if(components){
      const next=new Set(seen).add(key);
      for(const child of get(components,'component')){
        const ext=[...child.attributes].find(x=>x.localName==='path')?.value;
        const cid=child.getAttribute('objectid');
        const location=ext?(ext.startsWith('/')?ext.slice(1):path.slice(0,path.lastIndexOf('/')+1)+ext):path;
        await readObj(location,cid,matrix.clone().multiply(mat3mf(child.getAttribute('transform'))),group,info,next,groupName);
      }
      return;
    }
    const mesh=one(ob,'mesh');
    if(!mesh)return;
    const mats=(pid,index)=>{
      const n=[...resources.children].find(x=>x.getAttribute('id')===pid);
      if(!n)return null;
      const item=n.children[Number(index)||0];
      return getColor(item?.getAttribute('color')||item?.getAttribute('displaycolor'));
    };
    const declared=info?.parts.get(id);
    const defaultSlot=declared?.slot>=0?declared.slot:slotOf(mats(ob.getAttribute('pid'),ob.getAttribute('pindex')))??(info?.slot>=0?info.slot:0);
    if(defaultSlot>3)throw Error("El archivo usa un cabezal fuera de los cuatro de la U1.");
    const v=get(one(mesh,'vertices'),'vertex').map(n=>xyz(['x','y','z'].map(k=>Number(n.getAttribute(k)))).applyMatrix4(matrix).multiplyScalar(unit).toArray());
    if(v.some(p=>p.some(x=>!Number.isFinite(x))))throw Error("El 3MF contiene vértices inválidos.");
    const flipped=matrix.determinant()<0;
    const f=get(one(mesh,'triangles'),'triangle').map(t=>{
      const i=['v1','v2','v3'].map(a=>Number(t.getAttribute(a)));
      if(i.some(n=>!Number.isInteger(n)||n<0||n>=v.length))throw Error("El 3MF contiene caras inválidas.");
      if(flipped)i.reverse();
      const code=t.getAttribute('paint_color');
      const uniform=paintCode.indexOf(code), pid=t.getAttribute('pid');
      const indices=['p1','p2','p3'].map(k=>t.getAttribute(k));
      const c=uniform>=0?uniform:pid?slotOf(mats(pid,indices[0])):null;
      return {i,c,paint:code&&/^[A-F0-9]+$/.test(code)?code:undefined};
    });
    total+=f.length;
    if(total>600000)throw Error("El archivo tiene más de 600.000 caras.");
    if(f.length)parts.push({v,f,color:defaultSlot,group,groupName,name:declared?.name||ob.getAttribute('name')||'Pieza '+(parts.length+1)});
  }
  let n=0;
  for(const item of get(one(root,'build'),'item')){
    const id=item.getAttribute('objectid'),g=++n,info=partsmap.get(id);
    const obj=get(one(root,'resources'),'object').find(x=>x.getAttribute('id')===id);
    await readObj(fileName,id,mat3mf(item.getAttribute('transform')),g,info,new Set(),info?.name||obj?.getAttribute('name')||'Modelo '+g);
  }
  if(!parts.length)throw Error("El 3MF no contiene piezas imprimibles.");
  return {parts,palette:paletteDefault.map((c,i)=>colors[i]||c)};
}
function openSTL(buffer,name){
  const geo=new THREE.STLLoader().parse(buffer);
  const part=fromGeometry(geo);geo.dispose();
  if(!part.f.length||part.f.length>600000)throw Error("El STL debe tener entre 1 y 600.000 caras.");
  return {parts:[{...part,name,group:1,groupName:name,color:0}],palette:[...paletteDefault]};
}
function boundsOf(parts){
  const b=new THREE.Box3();
  parts.forEach(p=>p.v.forEach(v=>b.expandByPoint(xyz(v))));
  return b;
}
function exportOffset(parts){
  const b=boundsOf(parts),size=b.getSize(new THREE.Vector3());
  // Keep original layout if already printable. Recenter only axes outside the bed.
  return [b.min.x<.5||b.max.x>270.5?135.5-(b.min.x+size.x/2):0,
          b.min.y<1||b.max.y>271?136-(b.min.y+size.y/2):0,-b.min.z];
}
async function write3mf(parts,palette){
  const z=new JSZip(), offset=exportOffset(parts), dim=boundsOf(parts).getSize(new THREE.Vector3());
  if(dim.x>270||dim.y>270||dim.z>270)throw Error("El conjunto supera los 270 × 270 × 270 mm de la U1.");
  const groups=new Map();
  for(const p of parts){if(!groups.has(p.group))groups.set(p.group,[]);groups.get(p.group).push(p);}
  const f=n=>Number(n.toFixed(6));
  const meta=(key,value)=>'<metadata key="'+key+'" value="'+escapeXML(value)+'"/>';
  const transform='1 0 0 0 1 0 0 0 1 '+offset.map(f).join(' ');
  const matrix='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1';
  let resources='<m:colorgroup id="1">'+palette.map(c=>'<m:color color="'+c+'FF"/>').join('')+'</m:colorgroup>';
  let ids=10,build='',settings='',instances='';
  for(const group of groups.values()){
    let members='',sub='';
    for(const p of group){
      const id=ids++;
      resources+='<object id="'+id+'" name="'+escapeXML(p.name)+'" type="model" pid="1" pindex="'+p.color+'"><mesh><vertices>'+p.v.map(v=>'<vertex x="'+f(v[0])+'" y="'+f(v[1])+'" z="'+f(v[2])+'"/>').join('')+'</vertices><triangles>'+p.f.map(({i,c,paint})=>'<triangle v1="'+i[0]+'" v2="'+i[1]+'" v3="'+i[2]+'"'+(c===null?'':' pid="1" p1="'+c+'"')+(paint||c!==null?' paint_color="'+(paint||paintCode[c])+'"':'')+'/>').join('')+'</triangles></mesh></object>';
      members+='<component objectid="'+id+'"/>';
      sub+='<part id="'+id+'" subtype="normal_part">'+meta('name',p.name)+meta('matrix',matrix)+meta('extruder',p.color+1)+'<mesh_stat face_count="'+p.f.length+'" edges_fixed="0" facets_removed="0" facets_added="0" facets_reversed="0" backwards_edges="0"/></part>';
    }
    const id=ids++,name=group[0].groupName||group[0].name;
    resources+='<object id="'+id+'" type="model" name="'+escapeXML(name)+'"><components>'+members+'</components></object>';
    build+='<item objectid="'+id+'" transform="'+transform+'"/>';
    settings+='<object id="'+id+'">'+meta('name',name)+meta('extruder',1)+sub+'</object>';
    instances+='<model_instance>'+meta('object_id',id)+meta('instance_id',0)+'</model_instance>';
  }
  z.file('3D/3dmodel.model','<?xml version="1.0" encoding="utf-8"?><model unit="millimeter" xml:lang="es-AR" xmlns="'+CORE3MF+'" xmlns:m="'+MAT3MF+'" xmlns:Snapmaker_Orca="http://schemas.snapmaker.com/package/2026"><metadata name="Title">Almix · Editor 3D</metadata><metadata name="Application">Snapmaker_Orca-2.3.0+AlmixWriter</metadata><metadata name="Snapmaker_Orca:3mfVersion">1</metadata><resources>'+resources+'</resources><build>'+build+'</build></model>');
  z.file('_rels/.rels','<Relationships xmlns="'+REL3MF+'"><Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>');
  z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="application/octet-stream"/></Types>');
  z.file('Metadata/model_settings.config','<?xml version="1.0" encoding="utf-8"?><config>'+settings+'<plate>'+meta('plater_id',1)+meta('plater_name','Almix')+instances+'</plate></config>');
  z.file('Metadata/project_settings.config',JSON.stringify({...U1_PROFILE,filament_colour:palette,default_filament_colour:palette,extruder_colour:palette}));
  return z;
}
function writeSTL(parts){
  const offset=exportOffset(parts), count=parts.reduce((sum,p)=>sum+p.f.length,0), buffer=new ArrayBuffer(84+50*count), view=new DataView(buffer);
  view.setUint32(80,count,true);
  let at=84;
  for(const p of parts)for(const {i} of p.f){
    const [a,b,c]=i.map(k=>xyz(p.v[k]).add(xyz(offset)));
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for(const value of [...n.toArray(),...a.toArray(),...b.toArray(),...c.toArray()]){
      view.setFloat32(at,value,true);at+=4;
    }
    at+=2;
  }
  return buffer;
}
