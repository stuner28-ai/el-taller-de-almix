"use strict";
const form=document.getElementById("maker"), input=document.getElementById("url"), select=document.getElementById("type");
const status=document.getElementById("status"), copy=document.getElementById("copy"), download=document.getElementById("download");
for (const [id, model] of Object.entries(ALMIX_CATALOGO)) {
  select.add(new Option(model.nombre, id));
}
// Galería: los siete diseños se pueden elegir tocándolos
const models=document.getElementById("models");
if(models){
  for(const [id,model] of Object.entries(ALMIX_CATALOGO)){
    if(id==="tapa"||id==="prueba"||id==="placa")continue;
    const [name,use]=model.nombre.split(" · ");
    const b=document.createElement("button");b.type="button";b.dataset.id=id;
    b.innerHTML="<b></b><small></small>";b.firstChild.textContent=name;b.lastChild.textContent=use||"";
    b.onclick=()=>{select.value=id;mark();form.scrollIntoView({behavior:"smooth",block:"start"});input.focus({preventScroll:true});};
    models.append(b);
  }
}
function mark(){if(models)for(const b of models.children)b.classList.toggle("on",b.dataset.id===select.value);}
select.addEventListener("change",mark);
const canvas=document.getElementById("qr"), ctx=canvas.getContext("2d"), detail=document.getElementById("detail");
function draw(data){
  ctx.fillStyle="#fff0d7";ctx.fillRect(0,0,328,328);
  if(!data)return;
  const n=data.matrix.length, step=Math.floor(318/(n+8)), off=Math.floor((328-n*step)/2);
  ctx.fillStyle="#112830";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(data.matrix[y][x])ctx.fillRect(off+x*step,off+y*step,step,step);
}
function inspect(){
  try {const data=AlmixQR.encodeLink(input.value);draw(data);detail.textContent=data.matrix.length+" × "+data.matrix.length+" módulos · "+data.bytes+" bytes";copy.disabled=false;status.textContent=data.url==="https://example.org"?"Vista de prueba con example.org.":"El QR está listo para exportar.";return data;}
  catch(error){draw(null);copy.disabled=true;detail.textContent="El QR aparece al pegar el enlace.";status.textContent=input.value.trim()?error.message:"";return null;}
}
input.addEventListener("input",inspect);
document.getElementById("sample").onclick=()=>{input.value="https://example.org";inspect();};
copy.onclick=async()=>{
  const data=inspect();if(!data)return;
  try{await navigator.clipboard.writeText(data.url);status.textContent="URL copiada para grabar el NFC.";}
  catch{input.select();status.textContent=document.execCommand("copy")?"URL copiada para grabar el NFC.":"La URL está seleccionada para copiarla.";}
};
form.addEventListener("submit",async event=>{
  event.preventDefault();const data=inspect();if(!data)return;
  const choice=select.value;download.disabled=true;
  try{
    const response=await fetch(ALMIX_CATALOGO[choice].archivo);
    if(!response.ok)throw Error("No se pudo cargar la plantilla 3MF.");
    const z=await customizeProject(await response.arrayBuffer(),choice,data,choice==="tapa"?canvas.toDataURL("image/png").split(",")[1]:null);
    const blob=await z.generateAsync({type:"blob",compression:"DEFLATE",mimeType:"model/3mf"});
    const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="Almix_NFC_QR_"+choice+".3mf";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    status.textContent="3MF descargado. Usá la misma URL para grabar el NFC.";
  }catch(e){status.textContent="Ocurrió un problema al generar el archivo. "+e.message;}
  finally{download.disabled=false;}
});
inspect();mark();
