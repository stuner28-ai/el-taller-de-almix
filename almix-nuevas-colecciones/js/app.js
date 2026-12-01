"use strict";
const $=id=>document.getElementById(id);
const models=groups.flatMap(g=>g.modelos.map(m=>({...m,group:g.id})));
let model,parts=[],palette=[],shown=[],renderer,orbit,currentGroup="";
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.05,4000),host=$("preview");
camera.up.set(0,0,1);scene.background=new THREE.Color("#eef0f5");
scene.add(new THREE.HemisphereLight("#fff9e8","#bad6ce",1.12));
const key=new THREE.DirectionalLight("#fff6eb",.83);key.position.set(-40,-70,110);scene.add(key);
function draw(){if(renderer)renderer.render(scene,camera);}
try{
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.outputEncoding=THREE.sRGBEncoding;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));host.append(renderer.domElement);$("fallback").hidden=true;
 orbit=new THREE.OrbitControls(camera,renderer.domElement);orbit.addEventListener("change",draw);
 new ResizeObserver(()=>{camera.aspect=host.clientWidth/Math.max(1,host.clientHeight);camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight,false);draw();}).observe(host);
}catch{$("view-top").hidden=$("view-fit").hidden=true;}
function frame(top=false){
 if(!renderer||!parts.length)return;
 const box=boundsOf(parts),c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const dist=size.length()*.69/(Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect));
 camera.position.copy(c).addScaledVector(xyz(top?[0,-.001,1]:[.6,-.9,1.02]).normalize(),dist);
 orbit.target.copy(c);orbit.update();draw();
}
$("view-top").onclick=()=>frame(true);$("view-fit").onclick=()=>frame();
const submit=$("controls").querySelector("button[type=submit]");
function update(refit=false){
 if(!$("controls").checkValidity()){parts=[];submit.disabled=true;$("status").textContent="Revisá el rango de las medidas.";return;}
 try{
  const next=design(model,{fit:["sx","sy","sz"].map(q=>$(q).valueAsNumber/100),label:$("label").value.trim()});
  const size=boundsOf(next).getSize(new THREE.Vector3());
  if(Math.max(size.x,size.y,size.z)>270)throw Error("El conjunto supera 270 mm. Reducí la escala.");
  parts=next;submit.disabled=false;$("dimensions").textContent="Conjunto en placa · "+size.toArray().map(n=>n.toFixed(1)).join(" × ")+" mm";
  $("status").textContent=renderer?"":"Imagen del diseño base. La descarga conserva tus cambios.";
  if(!renderer)return;
  shown.forEach(m=>{scene.remove(m);m.geometry.dispose();m.material.dispose();});
  shown=parts.map(p=>{
   const g=new THREE.BufferGeometry();
   g.setAttribute("position",new THREE.Float32BufferAttribute(p.f.flatMap(t=>t.i.flatMap(i=>p.v[i])),3));g.computeVertexNormals();
   const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:new THREE.Color(palette[p.color]).convertSRGBToLinear(),roughness:.7}));
   scene.add(m);return m;
  });
  if(refit)frame();else draw();
 }catch(e){parts=[];submit.disabled=true;$("dimensions").textContent="Medidas sin validar";$("status").textContent=e.message;}
}
function select(m,scroll=false){
 model=m;palette=paletteFor(m.id);
 for(const k of ["sx","sy","sz"])$(k).value=100;
 $("label").value="";$("model-name").textContent=m.nombre;$("description").textContent=m.descripcion;
 $("label-title").textContent=["etiquetas-huerta","cartel-mostrador","numero-mesa"].includes(m.id)?"Personalizar texto":"Placa de nombre opcional";
 $("fallback").src="./imagenes/"+m.id+".jpg";$("fallback").alt=m.nombre;
 $("original").href="./modelos/"+m.id+".3mf";$("original").download="";
 $("swatches").replaceChildren(...palette.map((c,i)=>{
  const label=document.createElement("label"),input=document.createElement("input");
  input.type="color";input.value=c;input.oninput=()=>{palette[i]=input.value;update();};
  label.append(input,"Filamento "+(i+1));return label;
 }));
 update(true);gallery();if(scroll)$("model-name").scrollIntoView({block:"center"});
}
function gallery(){
 const nav=$("filters");nav.hidden=groups.length===1;
 if(groups.length>1)nav.replaceChildren(...[{id:"",nombre:"Todas"},...groups].map(g=>{
  const b=document.createElement("button");b.textContent=g.nombre;b.setAttribute("aria-pressed",currentGroup===g.id);
  b.onclick=()=>{currentGroup=g.id;gallery();};return b;
 }));
 $("models").replaceChildren(...models.filter(m=>!currentGroup||m.group===currentGroup).map(m=>{
  const b=document.createElement("button"),im=document.createElement("img"),div=document.createElement("div"),name=document.createElement("strong"),desc=document.createElement("small");
  b.className="card";b.setAttribute("aria-pressed",model.id===m.id);b.onclick=()=>select(m,true);
  im.src="./imagenes/"+m.id+".jpg";im.alt="";im.loading="lazy";name.textContent=m.nombre;desc.textContent=m.descripcion;
  div.append(name,desc);b.append(im,div);return b;
 }));
}
$("controls").oninput=()=>update();
$("reset").onclick=()=>select(model);
$("controls").onsubmit=async e=>{
 e.preventDefault();if(!parts.length)return;
 const toSave=parts,colors=[...palette],id=model.id;submit.disabled=true;$("status").textContent="Generando 3MF…";
 try{
  const file=await write3mf(toSave,colors),blob=await file.generateAsync({type:"blob",compression:"DEFLATE",mimeType:"model/3mf"});
  const a=document.createElement("a"),url=URL.createObjectURL(blob);
  a.href=url;a.download="Almix_"+id+".3mf";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  $("status").textContent="3MF generado. Revisá las medidas, las piezas y los filamentos en Snapmaker Orca.";
 }catch(e){$("status").textContent=e.message;}
 finally{submit.disabled=!parts.length;}
};
select(models.find(m=>m.id===new URLSearchParams(location.search).get("modelo"))??models[0]);
