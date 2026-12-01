"use strict";
const $=id=>document.getElementById(id);
let parts=[], palette=[...paletteDefault], selected=0, mode='orbit', undo=[],redo=[],display=[],ghost=null, renderer,loading=false;
let activeColor=0;
const host=$('view'),scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,.03,12000);
scene.background=new THREE.Color('#eef0f5');camera.up.set(0,0,1);
camera.position.set(78,-100,90);
const say=s=>{$('status').textContent=s;};
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch{say('El visor 3D necesita WebGL. Abrilo en un navegador con aceleración gráfica.');}
if(renderer){
  renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.outputEncoding=THREE.sRGBEncoding;
  host.append(renderer.domElement);
  start();
}
function start(){
  const orbit=new THREE.OrbitControls(camera,renderer.domElement);
  orbit.target.set(0,0,10);orbit.update();orbit.addEventListener('change',draw);
  const light=new THREE.HemisphereLight('#fff7e5','#c3dad3',1.13);
  scene.add(light);
  const sun=new THREE.DirectionalLight('#fff5ec',.65);
  sun.position.set(80,-50,120);scene.add(sun);
  const grid=new THREE.GridHelper(270,27,'#9aa0b4','#cfd3df');grid.rotateX(Math.PI/2);
  grid.position.z=-.025;scene.add(grid);
  new ResizeObserver(()=>{
    camera.aspect=host.clientWidth/Math.max(1,host.clientHeight);camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight,false);draw();
  }).observe(host);
  const pointer=new THREE.Vector2(),ray=new THREE.Raycaster();let down=null;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6||loading)return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const b=renderer.domElement.getBoundingClientRect();
    pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(display)[0];if(!hit)return;
    selected=hit.object.userData.index;
    if(mode==='ubicar'){setCenter(hit.point);say('Forma ubicada. Ajustá las medidas y elegí Agregar, Fusionar o Cortar.');}
    if(mode==='pintar'){
      record();
      const p=parts[selected], ids=$('patch').checked?surfacePatch(p,hit.faceIndex):[hit.faceIndex];
      ids.forEach(i=>{p.f[i].c=activeColor;delete p.f[i].paint;});
      say('Caras pintadas: '+ids.length+'.');
    }
    refresh();
  });
  function frame(top=false){
    const box=parts.length?boundsOf(parts):new THREE.Box3(xyz([-26,-26,0]),xyz([26,26,16]));
    const ctr=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const far=Math.max(20,size.length())/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect))* .82;
    orbit.target.copy(ctr);
    camera.position.copy(ctr).addScaledVector(xyz(top?[0,-.0001,1]:[.52,-.74,.65]).normalize(),far);
    grid.position.set(ctr.x,ctr.y,Math.min(-.025,box.min.z-.025));orbit.update();draw();
  }
  $('frame').onclick=()=>frame();$('top').onclick=()=>frame(true);
  async function load(buffer,name){
    loading=true;say('Abriendo '+name+'…');updateButtons();
    try{
      const job=/\.3mf$/i.test(name)?await open3mf(buffer):openSTL(buffer,name.replace(/\.stl$/i,''));
      parts=job.parts;palette=job.palette;selected=0;undo=[];redo=[];setMode('orbit');
      const b=boundsOf(parts),p=b.getCenter(new THREE.Vector3());p.z=b.max.z;setCenter(p);
      say(parts.length+' piezas cargadas · '+name);refresh();frame();
    }catch(e){say(e.message);}
    finally{loading=false;updateButtons();}
  }
  async function fileLoad(file){
    if(!file)return;
    if(!/\.(stl|3mf)$/i.test(file.name)){say('Elegí un archivo STL o 3MF.');return;}
    if(file.size>40*1024*1024){say('El límite por archivo es de 40 MB.');return;}
    await load(await file.arrayBuffer(),file.name);
  }
  window.addEventListener('message',async e=>{
    if(e.source!==$('catalogFrame').contentWindow||e.data?.type!=='almix:editar'||!(e.data.buffer instanceof ArrayBuffer))return;
    if(loading||e.data.buffer.byteLength>40*1024*1024)return;
    if(parts.length&&!confirm('¿Reemplazar el modelo abierto por el diseño del catálogo?'))return;
    cambiarVista(false);await load(e.data.buffer,'Diseño personalizado.3mf');
  });
  $('file').onchange=e=>{fileLoad(e.target.files[0]);e.target.value='';};
  host.addEventListener('dragover',e=>e.preventDefault());
  host.addEventListener('drop',e=>{e.preventDefault();fileLoad(e.dataTransfer.files[0]);});
  $('demo').onclick=()=>load(Uint8Array.from(atob(DEMO_3MF),c=>c.charCodeAt(0)).buffer,'Prueba_Almix.3mf');
  refresh();frame();
}
function draw(){if(renderer)renderer.render(scene,camera);}
function mesh(p,n){
  const values=[], colors=[];
  for(const t of p.f){
    const color=new THREE.Color(palette[t.c??p.color]);
    for(const i of t.i){values.push(...p.v[i]);colors.push(color.r,color.g,color.b);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.74}));
  m.userData.index=n;return m;
}
function dispose(m){scene.remove(m);m.geometry.dispose();m.material.dispose();}
function snapshot(){return {parts:cloneParts(parts),palette:palette.slice(),selected};}
function record(){undo.push(snapshot());if(undo.length>8)undo.shift();redo=[];updateButtons();}
function restore(from,to){
  if(!from.length)return;
  to.push(snapshot());const old=from.pop();parts=old.parts;palette=old.palette;selected=old.selected;refresh();
}
function setCenter(p){['x','y','z'].forEach(k=>{$(k).value=Number(p[k].toFixed(3));});}
function formNumber(id){const v=$(id).value;return v.trim()===''?NaN:Number(v);}
function currentTool(){
  const dims=['w','d','h'].map(formNumber),point=['x','y','z'].map(formNumber),r=formNumber('rot');
  if(dims.some(d=>!(d>=.1&&d<=270))||[...point,r].some(n=>!Number.isFinite(n)))throw Error('Completá la posición, la rotación y las medidas de 0,1 a 270 mm.');
  return toolSolid($('shape').value,dims,point,r,activeColor);
}
function updateGhost(){
  if(!renderer)return;
  if(ghost){dispose(ghost);ghost=null;}
  if(mode==='ubicar'){
    try {
      ghost=mesh(currentTool(),-1);ghost.material.transparent=true;ghost.material.opacity=.34;
      ghost.material.depthWrite=false;scene.add(ghost);
    }catch{/* Wait for valid numeric input */}
  }
  draw();
}
function updateButtons(){
  for(const id of ['cut','merge','paint','paintAll','remove','save3mf','savestl'])$(id).disabled=loading||!parts.length;
  $('add').disabled=loading;
  $('undo').disabled=loading||!undo.length;$('redo').disabled=loading||!redo.length;
}
function refresh(){
  if(!renderer)return;
  display.forEach(dispose);display=parts.map(mesh);display.forEach(m=>scene.add(m));
  const select=$('parts');select.replaceChildren(...parts.map((p,i)=>new Option((p.groupName&&p.name!==p.groupName?p.groupName+' · ':'')+p.name,i)));
  select.value=selected;select.disabled=!parts.length;
  const p=parts[selected];
  $('size').textContent=p?boundsOf([p]).getSize(new THREE.Vector3()).toArray().map(x=>x.toFixed(1)).join(' × ')+' mm · '+p.f.length.toLocaleString('es-AR')+' caras':'Sin pieza activa';
  $('palette').replaceChildren(...palette.map((color,i)=>{
    const d=document.createElement('div'),b=document.createElement('button'),c=document.createElement('input');
    d.className='slot';b.textContent=i+1;b.classList.toggle('active',i===activeColor);b.setAttribute('aria-label','Elegir filamento '+(i+1));
    b.onclick=()=>{activeColor=i;refresh();};
    c.type='color';c.value=color;c.setAttribute('aria-label','Color del filamento '+(i+1));
    c.onchange=()=>{record();palette[i]=c.value;activeColor=i;refresh();};
    d.append(b,c);return d;
  }));
  updateButtons();updateGhost();
}
function setMode(next){
  mode=next;
  for(const [id,state] of [['place','ubicar'],['paint','pintar']]){
    $(id).classList.toggle('active',mode===state);$(id).setAttribute('aria-pressed',mode===state);
  }
  updateGhost();
}
$('parts').onchange=e=>{selected=Number(e.target.value);refresh();};
$('place').onclick=()=>{setMode(mode==='ubicar'?'orbit':'ubicar');if(mode==='ubicar')say('Tocá la superficie donde querés ubicar la forma.');};
$('paint').onclick=()=>{setMode(mode==='pintar'?'orbit':'pintar');if(mode==='pintar')say('Tocá una cara para aplicar el filamento '+(activeColor+1)+'.');};
for(const id of ['w','d','h','x','y','z','rot','shape'])$(id).oninput=updateGhost;
$('undo').onclick=()=>{restore(undo,redo);say('Cambio deshecho.');};
$('redo').onclick=()=>{restore(redo,undo);say('Cambio rehecho.');};
$('paintAll').onclick=()=>{
  record();const p=parts[selected];p.color=activeColor;p.f.forEach(t=>{t.c=null;delete t.paint;});
  refresh();say('Se aplicó el filamento '+(activeColor+1)+' a toda la pieza.');
};
$('remove').onclick=()=>{
  record();parts.splice(selected,1);selected=Math.max(0,Math.min(selected,parts.length-1));refresh();say('Pieza quitada. Podés deshacer el cambio.');
};
async function apply(op){
  if(loading)return;
  try{
    const tool=currentTool();
    if(op==='add'){
      record();const p=parts[selected],name=$('shape').selectedOptions[0].textContent;
      const group=p?.group??1;
      parts.push({...tool,name,group,groupName:p?.groupName||name,color:activeColor});
      selected=parts.length-1;say('Forma agregada como pieza independiente.');
    }else{
      loading=true;updateButtons();say(op==='cortar'?'Calculando corte…':'Calculando fusión…');
      await new Promise(r=>setTimeout(r,25));
      const p=parts[selected],b=boundsOf([p]),t=boundsOf([tool]);
      if(!b.intersectsBox(t))throw Error('La forma tiene que cruzar la pieza activa.');
      const result=booleanEdit(p,tool,op);
      record();parts[selected]=result;say(op==='cortar'?'Corte aplicado.':'Forma fusionada.');
    }
    setMode('orbit');refresh();
  }catch(e){say(e.message);}
  finally{loading=false;updateButtons();}
}
$('add').onclick=()=>apply('add');$('merge').onclick=()=>apply('fusionar');$('cut').onclick=()=>apply('cortar');
function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
$('save3mf').onclick=async()=>{
  loading=true;updateButtons();
  try{
    const z=await write3mf(parts,palette);
    download(await z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'model/3mf'}),'Almix_Modelo_Editado.3mf');say('3MF generado. Revisá los filamentos en la vista previa de Snapmaker Orca.');
  }catch(e){say(e.message);}
  finally{loading=false;updateButtons();}
};
$('savestl').onclick=()=>{
  try{download(new Blob([writeSTL(parts)],{type:'model/stl'}),'Almix_Modelo_Editado.stl');say('STL generado con la geometría.');}catch(e){say(e.message);}
};

function cambiarVista(catalogo){
 $('catalogFrame').hidden=!catalogo;$('editorArea').hidden=catalogo;
 $('catalogTab').setAttribute('aria-pressed',String(catalogo));$('editorTab').setAttribute('aria-pressed',String(!catalogo));
}
$('catalogTab').onclick=()=>cambiarVista(true);$('editorTab').onclick=()=>cambiarVista(false);
$('letras').onclick=()=>{
 try{
  if(!renderer||loading||!parts.length)throw Error('Abrí un modelo primero.');
  const value=$('inscripcion').value.trim().normalize('NFC'),width=formNumber('anchoTexto'),height=formNumber('relieve');
  const point=['x','y','z'].map(formNumber);
  if(!value||[...value].some(c=>!Object.hasOwn(collectionFont.data.glyphs,c)))throw Error('Escribí un texto con caracteres de la fuente.');
  if(!(width>=3&&width<=200&&height>=.4&&height<=8&&point.every(Number.isFinite)))throw Error('Revisá las medidas y la posición.');
  const geom=new THREE.TextGeometry(value,{font:collectionFont,size:8,height:1,curveSegments:6,bevelEnabled:false});
  geom.computeBoundingBox();const center=geom.boundingBox.getCenter(new THREE.Vector3()),scale=Math.min(1,width/(geom.boundingBox.max.x-geom.boundingBox.min.x));
  if(scale<.32){geom.dispose();throw Error('Acortá el texto o aumentá el ancho.');}
  geom.translate(-center.x,-center.y,-geom.boundingBox.min.z).scale(scale,scale,height).rotateZ(THREE.MathUtils.degToRad(formNumber('rot')||0)).translate(...point);
  const piece=fromGeometry(geom);geom.dispose();if(!closedVolume(piece))throw Error('La inscripción generó una malla abierta.');
  record();parts.push({...piece,name:value,color:activeColor,group:parts[selected].group,groupName:parts[selected].groupName});selected=parts.length-1;setMode('orbit');refresh();say('Inscripción agregada. Revisá el contacto en la vista lateral antes de imprimir.');
 }catch(e){say(e.message);}
};
