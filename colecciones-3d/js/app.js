"use strict";
const elem=id=>document.getElementById(id);
const controls=elem("parameters");
const colors=["#277d75","#fff0d7","#ef8053","#74cdba"];
let model,groupFilter="",params,parts=[],palette=colors.slice(),shown=[],renderer,rendererControls,framePending=false;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(38,1,.05,4000);
camera.up.set(0,0,1);
scene.background=new THREE.Color("#eef0f5");
scene.add(new THREE.HemisphereLight("#fff9e8","#bad6ce",1.05));
const light=new THREE.DirectionalLight("#fff6eb",.84);light.position.set(-40,-70,110);scene.add(light);
const host=elem("preview");
try{
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
  renderer.outputEncoding=THREE.sRGBEncoding;
  host.append(renderer.domElement);elem("fallback").hidden=true;
  rendererControls=new THREE.OrbitControls(camera,renderer.domElement);
  rendererControls.addEventListener("change",draw);
  new ResizeObserver(()=>{
    camera.aspect=host.clientWidth/Math.max(host.clientHeight,1);camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight,false);draw();
  }).observe(host);
}catch{
  elem("view-top").hidden=elem("view-fit").hidden=true;
}
const message=text=>{elem("status").textContent=text;};
function draw(){if(renderer)renderer.render(scene,camera);}
function frame(top=false){
  if(!renderer||!parts.length)return;
  const box=boundsOf(parts),ctr=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3());
  const distance=(s.length()*.67)/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect));
  camera.position.copy(ctr).addScaledVector(xyz(top?[0,-.0001,1]:[.6,-.9,model.tipo==="vase"?.62:1.0]).normalize(),distance);
  rendererControls.target.copy(ctr);rendererControls.update();draw();
}
elem("view-fit").onclick=()=>frame();
elem("view-top").onclick=()=>frame(true);
function updatePreview(){
  try{
    const next=makeModel(model,params);
    const s=boundsOf(next).getSize(new THREE.Vector3());
    if(Math.max(s.x,s.y,s.z)>270)throw Error("El modelo supera 270 mm en uno de sus ejes.");
    parts=next;
    elem("dimensions").textContent=s.toArray().map(n=>n.toFixed(1)).join(" × ")+" mm";
    message(renderer?"":"El navegador muestra la imagen del modelo base. El 3MF se genera con tus cambios.");
    elem("controls").querySelector("button[type=submit]").disabled=false;
    if(renderer){
      shown.forEach(m=>{scene.remove(m);m.geometry.dispose();m.material.dispose();});
      shown=parts.map(p=>{
        const g=new THREE.BufferGeometry();
        g.setAttribute("position",new THREE.Float32BufferAttribute(p.f.flatMap(t=>t.i.flatMap(i=>p.v[i])),3));
        g.computeVertexNormals();
        const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:new THREE.Color(palette[p.color]).convertSRGBToLinear(),roughness:.7}));
        scene.add(mesh);return mesh;
      });
      if(framePending){framePending=false;frame();}
      else draw();
    }
  }catch(e){
    parts=[];elem("dimensions").textContent="Medidas sin validar";message(e.message);
    elem("controls").querySelector("button[type=submit]").disabled=true;
  }
}
const fields={
 tamano:["Medida base (mm)",.8,1.35,1],
 espesor:["Espesor (mm)",2.1,8,.1],
 texto:["Texto en relieve",0,0,0],
 relieve:["Altura del relieve (mm)",.6,1.6,.2],
 ojal:["Incluir ojal",0,0,0],
 agujero:["Diámetro del ojal (mm)",3.5,6,.1],
 ranura:["Ranura para celular (mm)",9,21,.5],
 ancho:["Relación ancho / alto",.48,.85,.01],
 ondas:["Cantidad de ondas",6,24,1],
 alto:["Altura (mm)",15,42,1]
};
function field(key){
  const [text,min,max,step]=fields[key],isText=key==="texto",check=key==="ojal";
  const label=document.createElement("label"), input=document.createElement("input");
  label.textContent=key==="tamano"&&model.tipo==="vase"?"Altura (mm)":text;
  input.id="param-"+key;
  if(isText){
    label.className="wide";input.type="text";input.maxLength=16;input.value=params[key];input.placeholder="Escribí un nombre o fecha";
  }else if(check){
    label.className="check";input.type="checkbox";input.checked=params[key];
  }else {
    input.type="number";input.required=true;
    input.min=key==="tamano"?Math.ceil(model.tamano*min):min;
    input.max=key==="tamano"?Math.floor(model.tamano*max):max;
    input.step=step;input.value=params[key];
  }
  input.oninput=()=>{
    params[key]=isText?input.value:check?input.checked:input.valueAsNumber;
    if(check)elem("param-agujero").parentElement.hidden=!input.checked;
    if(!input.validity.valid){parts=[];message("Ingresá una medida dentro del rango indicado.");elem("controls").querySelector("button[type=submit]").disabled=true;return;}
    if([...controls.querySelectorAll("input")].every(x=>x.validity.valid))updatePreview();
  };
  if(check)label.prepend(input);else label.append(input);
  return label;
}
function form(){
  const fieldsFor=["tamano","espesor"];
  if(model.texto){fieldsFor.push("texto","relieve");}
  if(formasConOjal.has(model.forma)){fieldsFor.push("ojal","agujero");}
  if(model.tipo==="stand")fieldsFor.push("ranura");
  if(model.tipo==="vase")fieldsFor.push("ancho");
  if(model.forma==="bruma"||model.forma==="onda")fieldsFor.push("ondas");
  if(model.tipo==="dish")fieldsFor.push("alto");
  if(model.tipo==="game")fieldsFor.push("relieve");
  controls.replaceChildren(...fieldsFor.map(field));
  if(elem("param-agujero"))elem("param-agujero").parentElement.hidden=!params.ojal;
  const labels=model.tipo==="game"?(model.forma==="gato"?["Base","Marcas","Fichas X","Fichas O"]:["Base","Marcas"]):model.texto?["Base","Texto"]:["Base"];
  elem("swatches").replaceChildren(...labels.map((text,i)=>{
    const label=document.createElement("label"),input=document.createElement("input");
    input.type="color";input.value=palette[i];input.oninput=()=>{palette[i]=input.value;updatePreview();};
    label.append(input,text);return label;
  }));
}
function select(m,focus=false){
  model=m;params=defaults(m);palette=colors.slice();framePending=true;
  elem("model-name").textContent=m.nombre;elem("description").textContent=m.detalle+(m.tipo==="vase"?" Para decoración en seco.":"");
  elem("fallback").src="./imagenes/"+m.id+".jpg";elem("fallback").alt=m.nombre;
  form();updatePreview();gallery();
  if(focus){elem("model-name").scrollIntoView({block:"center"});}
}
elem("reset").onclick=()=>select(model);
function button(value,name){
  const b=document.createElement("button");b.type="button";b.textContent=name;
  b.setAttribute("aria-pressed",value===groupFilter);b.onclick=()=>{groupFilter=value;gallery();};return b;
}
function gallery(){
  elem("filters").replaceChildren(button("","Todos"),...colecciones.map(g=>button(g.id,g.nombre)));
  elem("models").replaceChildren(...modelos.filter(m=>!groupFilter||m.coleccion===groupFilter).map(m=>{
    const b=document.createElement("button"),img=document.createElement("img"),div=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small");
    b.type="button";b.className="card";b.setAttribute("aria-pressed",m.id===model?.id);b.onclick=()=>select(m,true);
    img.loading="lazy";img.src="./imagenes/"+m.id+".jpg";img.alt="";
    name.textContent=m.nombre;detail.textContent=m.detalle;div.append(name,detail);b.append(img,div);return b;
  }));
}
elem("controls").onsubmit=async event=>{
  event.preventDefault();if(!parts.length)return;
  const b=event.submitter,built=parts,filaments=palette.slice(),name=model.id;
  b.disabled=true;message("Generando 3MF…");
  try{
    const z=await write3mf(built,filaments);
    const blob=await z.generateAsync({type:"blob",compression:"DEFLATE",mimeType:"model/3mf"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="Almix_"+name+".3mf";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
    message("3MF descargado. Revisá la placa y el mapa de filamentos antes de imprimir.");
  }catch(e){message(e.message);}
  finally{b.disabled=!parts.length;}
};
select(modelos.find(m=>m.id===new URLSearchParams(location.search).get("modelo"))??modelos[0]);
