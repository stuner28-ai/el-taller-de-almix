const el=id=>document.getElementById(id),modelo=el('modelo'),estado=el('estado');let puntos=[];
function opcion(valor,texto){return new Option(texto,valor);}
for(let i=0;i<lista.length;i++)if(window.categoria===undefined||Math.floor(i/3)===window.categoria)modelo.add(opcion(i,lista[i][1]));
if(window.categoria===undefined)for(let j=0;j<eventos.length;j++)for(const [t,n] of formatos)modelo.add(opcion('e:'+j+':'+t,eventos[j][1]+' · '+n));
function actualizar(){const v=modelo.value;const item=lista[Number(v)];el('nombre').value=item?item[2]:eventos[v.split(':')[1]][3];el('detalle').value=item?item[3]:'';for(const [id,k] of [['dim','sellos'],['tantos','truco'],['silueta','orejas'],['motivo','nacimiento'],['insignia','mesa']])el(id).hidden=item?.[0]!==k;estado.textContent='';}
modelo.onchange=actualizar;actualizar();
const lienzo=el('lienzo');
function trazar(){const c=lienzo.getContext('2d');c.clearRect(0,0,180,140);c.beginPath();for(const [x,y] of puntos)c.lineTo(90+9*x,70-7*y);c.closePath();c.fillStyle='#ad7556';c.fill();}
lienzo.onclick=e=>{const r=lienzo.getBoundingClientRect();puntos.push([((e.clientX-r.left)/r.width-.5)*20,(.5-(e.clientY-r.top)/r.height)*20]);trazar();};
el('borrar').onclick=()=>{puntos=[];trazar();};
function piezas(n,d){if(!n.trim())throw Error('Falta el nombre.');const v=modelo.value;
 if(v.startsWith('e:')){const [,j,t]=v.split(':');return armar(eventos[j],t,[n,d].filter(Boolean).join(' '));}
 if(puntos.length>0&&puntos.length<3&&lista[+v][0]==='mesa')throw Error('El escudo necesita al menos tres puntos.');
 return producto(+v,n,d,{medida:+el('medida').value,meta:+el('meta').value,orejas:el('orejas').value,motivo:el('icono').value?eventos[+el('icono').value][6]:null,escudo:puntos.length>=3?puntos:null});}
function pal(){return [el('base').value,el('acento').value,el('detallecolor').value,'#7d9972'];}
function bajar(blob,n){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
async function ejecutar(lote){const buttons=[el('uno'),el('lote')];buttons.forEach(b=>b.disabled=true);
 try{const rows=lote?leerCSV(await el('csv').files[0]?.text()||''):[[el('nombre').value,el('detalle').value]];const errores=[];const pack=new JSZip();
 for(const [i,[n,d]] of rows.entries()){estado.textContent='Procesando '+(i+1)+' de '+rows.length;
 try{const zip=await write3mf(piezas(n,d),pal());const bytes=await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});if(lote)pack.file(archivoFila(i,n),bytes);else bajar(new Blob([bytes]),archivoFila(i,n));}
 catch(e){errores.push('Fila '+(i+2)+' ('+n+'): '+e.message);}await new Promise(r=>setTimeout(r,0));}
 if(errores.length)throw Error('Corregí antes de descargar:\n'+errores.join('\n'));
 if(lote)bajar(await pack.generateAsync({type:'blob'}),'Almix-lote-'+rows.length+'.zip');estado.textContent='Generados '+rows.length+' archivos.';
 }catch(e){estado.textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
el('uno').onclick=()=>ejecutar(false);el('lote').onclick=()=>ejecutar(true);

// Dentro del Estudio «Personalizar en 3D»: manda el diseño al editor 3D
const enEstudio=(()=>{try{return window.parent!==window&&!!window.parent.document.getElementById('editorArea');}catch{return false;}})();
el('editar3d').hidden=!enEstudio;
el('editar3d').onclick=async()=>{
 try{const zip=await write3mf(piezas(el('nombre').value,el('detalle').value),pal());
 const buffer=await zip.generateAsync({type:'arraybuffer',compression:'DEFLATE'});
 window.parent.postMessage({type:'almix:editar',buffer},location.origin==='null'?'*':location.origin,[buffer]);}
 catch(e){estado.textContent=e.message;}
};
