document.querySelector('form').addEventListener('submit',async event=>{
 event.preventDefault();
 const estado=document.querySelector('output');
 try{
  const piezas=pizarraFeria(document.querySelector('input').value);
  const zip=await write3mf(piezas,coloresFeria);
  const url=URL.createObjectURL(await zip.generateAsync({type:'blob'}));
  const a=document.createElement('a');a.href=url;a.download='pizarra-personalizada.3mf';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);estado.textContent='Pizarra generada.';
 }catch(error){estado.textContent=error.message;}
});
