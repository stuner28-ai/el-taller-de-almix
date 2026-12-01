const modelPath="3D/3dmodel.model";
async function customizeProject(template,choice,data,thumbnail){
    const z=await JSZip.loadAsync(template);
    const {white,dark}=AlmixQR.capMeshes(data);
    const parts={"01 QR oscuro":dark,"02 Fondo QR claro":white};
    const ids={};
    const base=await z.file(modelPath).async("string");
    let count=0;
    const xml=base.replace(/(<object\b[^>]*\bid="(\d+)"[^>]*\bname="(01 QR oscuro|02 Fondo QR claro)"[^>]*>)<mesh>[\s\S]*?<\/mesh>/g,(_match,open,id,name)=>{
      count++;ids[id]=parts[name].f.length;return open+parts[name].xml();
    });
    if(count!==(choice==="placa"?14:2))throw Error("No se encontraron las piezas de la tapa.");
    z.file(modelPath,xml);
    const mp="Metadata/model_settings.config";
    const config=await z.file(mp).async("string");
    z.file(mp,config.replace(/(<part id="(\d+)"[^>]*>[\s\S]*?<mesh_stat face_count=")\d+("?)/g,(full,before,id,end)=>ids[id]?before+ids[id]+end:full));
    if(thumbnail)z.file("Metadata/thumbnail.png",thumbnail,{base64:true});
    return z;
}
