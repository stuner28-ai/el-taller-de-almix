const form=document.querySelector('form');
const f=form.elements;
const activos=familias.filter(([id])=>Array.from(f.modelo.options).some(o=>o.dataset.familia===id));
const conPlaca=['camara','marco','arco','maceta','cubremaceta','espejo','tateti','servilleta','trofeo','exhibidor','portafoto'];
function ajustar(){
 const id=f.modelo.value,digital=['iman','portafoto'].includes(id);
 for(const key of ['url','nfc'])f[key].closest('label').hidden=!digital;
 f.url.required=digital;f.tema.closest('label').hidden=id!=='memoria';
 for(const key of ['forma','modo'])f[key].closest('label').hidden=!conPlaca.includes(id);
 f.nfc.value=f.url.value.trim();
}
f.modelo.addEventListener('change',ajustar);f.url.addEventListener('input',ajustar);ajustar();
form.addEventListener('submit',async ev=>{
 ev.preventDefault();const b=form.querySelector('button'),out=form.querySelector('output');b.disabled=true;
 try{
 const id=f.modelo.value,url=f.url.value.trim();
 if(['iman','portafoto'].includes(id)){let h='';try{h=new URL(url).hostname;}catch{throw Error('Pegá el enlace completo del álbum o la playlist, con https://.');}if(/(^|\.)example\.(org|com|net)$/i.test(h))throw Error('Usá el enlace propio del evento: example.org es solo para las muestras.');}
 let ps=regalo(id,f.texto.value.trim(),url,f.tema.value,f.forma.value);
 if(conPlaca.includes(id)&&f.modo.value!=='todo'){
 const grupo=ps.find(p=>p.name==='Placa para adherir').group;
 ps=ps.filter(p=>f.modo.value==='placa'?p.group===grupo:p.group!==grupo);
 }
 const z=await write3mf(ps,[f.base.value,f.acento.value,'#ffffff','#101010']);
 const href=URL.createObjectURL(await z.generateAsync({type:'blob'}));
 const a=document.createElement('a');a.href=href;a.download=id+'-personalizado.3mf';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(href),60000);out.textContent='3MF generado.';
 }catch(err){out.textContent=err.message+(f.modelo.value==='memoria'&&/[ÁÉÍÓÚÑÜ]/i.test(f.texto.value)?' En las fichas de memoria las letras miden 4 mm: probá sin tildes (por ejemplo SOFIA en vez de SOFÍA).':'');}finally{b.disabled=false;}
});
