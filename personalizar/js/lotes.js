function leerCSV(texto){
 texto=texto.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const cab=texto.split('\n')[0],sep=cab.includes(';')?';':cab.includes('\t')?'\t':',';
 const filas=[];let fila=[],campo='',citado=false;
 for(let i=0;i<texto.length;i++){const c=texto[i];if(c==='"'){if(citado&&texto[i+1]==='"'){campo+='"';i++;}else citado=!citado;}
 else if(!citado&&(c===sep||c==='\n')){fila.push(campo.trim());campo='';if(c==='\n'){if(fila.some(Boolean))filas.push(fila);fila=[];}}
 else campo+=c;}
 if(citado)throw Error('Hay comillas sin cerrar en la planilla.');
 fila.push(campo.trim());if(fila.some(Boolean))filas.push(fila);
 const header=(filas.shift()||[]).map(x=>x.toLowerCase());const n=header.indexOf('nombre'),d=header.indexOf('detalle');
 if(n<0||!filas.length)throw Error('Usá una columna nombre y al menos una fila.');
 return filas.map((v,i)=>{if(v.length!==header.length)throw Error('Revisá las columnas en la fila '+(i+2));return [v[n],d<0?'':v[d]];});
}
function archivoFila(i,n){return String(i+1).padStart(3,'0')+'-'+(n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').slice(0,45)||'pieza')+'.3mf';}
