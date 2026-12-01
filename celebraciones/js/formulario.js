const formulario=document.querySelector('form');
const evento=formulario.elements.evento, formato=formulario.elements.formato, leyenda=formulario.elements.leyenda;
function actualizar(){leyenda.value=eventos[evento.selectedIndex][3];}
evento.addEventListener('change',actualizar);
actualizar();
formulario.addEventListener('submit',async ev=>{
 ev.preventDefault();const estado=formulario.querySelector('output');const boton=formulario.querySelector('button');boton.disabled=true;
 try{
  const e=eventos[evento.selectedIndex],t=formato.value;
  const archivo=await write3mf(armar(e,t,leyenda.value),paleta(e));
  const url=URL.createObjectURL(await archivo.generateAsync({type:'blob'}));
  const a=document.createElement('a');a.href=url;a.download=e[0]+'-'+t+'-personalizado.3mf';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);estado.textContent='Archivo generado.';
 }catch(error){estado.textContent=error.message;}finally{boton.disabled=false;}
});
