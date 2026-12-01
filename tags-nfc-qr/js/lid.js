/* Physical QR lid for Almix. All distances in millimetres. */
(function (root) {
  "use strict";
  const r5 = v => Math.round(v * 100000) / 100000;
  const xmlNS = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";

  function encodeLink(raw) {
    const url = raw.trim();
    if (!url) throw new Error("Pegá el enlace que querés abrir.");
    if (!/^https?:\/\//i.test(url)) throw new Error("Ingresá el enlace completo, incluido https:// o http://.");
    if (/\s/.test(url)) throw new Error("El enlace contiene un espacio. Revisá que esté completo.");
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error("Revisá el formato del enlace."); }
    if (!parsed.hostname) throw new Error("El enlace necesita una dirección web.");
    const bytes = Array.from(new TextEncoder().encode(url));
    const Q = qrcodegen.QrCode, S = qrcodegen.QrSegment;
    let qr;
    try { qr = Q.encodeSegments([S.makeBytes(bytes)], Q.Ecc.MEDIUM, 1, 4, -1, false); }
    catch { throw new Error("El enlace supera los 62 bytes que entran en esta tapa. Usá una dirección más corta que controles."); }
    const prefix = url.startsWith("https://") ? 4 : url.startsWith("http://") ? 3 : 0;
    const remainder = url.slice(prefix === 4 ? 8 : prefix === 3 ? 7 : 0);
    const rest = Array.from(new TextEncoder().encode(remainder));
    const ndef = new Uint8Array([0xd1,0x01,1+rest.length,0x55,prefix,...rest]);
    const matrix = Array.from({length:qr.size},(_,y)=>Array.from({length:qr.size},(_,x)=>qr.getModule(x,y)));
    return {url,bytes:bytes.length,version:qr.version,qr,matrix,pitch:31/(qr.size+8),ndef};
  }
  class Mesh {
    constructor() { this.v=[]; this.f=[]; this.ids=new Map(); }
    point(x,y,z) {
      const p=[r5(x),r5(y),r5(z)], k=p.join(",");
      if (!this.ids.has(k)) { this.ids.set(k,this.v.length); this.v.push(p); }
      return this.ids.get(k);
    }
    tri(a,b,c) {
      const f=[this.point(...a),this.point(...b),this.point(...c)];
      if (new Set(f).size!==3) throw Error("Degenerate cap triangle");
      this.f.push(f);
    }
    quad(a,b,c,d) { this.tri(a,b,c);this.tri(a,c,d); }
    xml() {
      return "<mesh><vertices>"+this.v.map(p=>'<vertex x="'+p[0]+'" y="'+p[1]+'" z="'+p[2]+'"/>').join("")+
             "</vertices><triangles>"+this.f.map(f=>'<triangle v1="'+f[0]+'" v2="'+f[1]+'" v3="'+f[2]+'"/>').join("")+"</triangles></mesh>";
    }
  }
  function capMeshes(link) {
    const data=typeof link==="string" ? encodeLink(link) : link, n=data.matrix.length, s=data.pitch;
    // Both X and Y indices in the physical STL plane increase from bottom-left.
    // The designed face is laid down by a 180° Y rotation, so X is mirrored.
    const black=(i,j)=>i>=0 && j>=0 && i<n && j<n && data.matrix[n-1-j][n-1-i];
    const d=.05, half=n*s/2, z0=.6, z1=1.2, eps=1e-9, white=new Mesh(),dark=new Mesh();
    const index=(gx,gy)=>gx+":"+gy;
    const junctions=new Map(), cutSpec=new Set();
    for(let gx=1;gx<n;gx++) for(let gy=1;gy<n;gy++){
      const sw=black(gx-1,gy-1),se=black(gx,gy-1),nw=black(gx-1,gy),ne=black(gx,gy);
      if(sw===ne && nw===se && sw!==nw){
        junctions.set(index(gx,gy),true);
        if(sw){cutSpec.add((gx-1)+","+(gy-1)+",2");cutSpec.add(gx+","+gy+",0");}
        else{cutSpec.add(gx+","+(gy-1)+",3");cutSpec.add((gx-1)+","+gy+",1");}
      }
    }
    // One CCW polygon per cell. At diagonal dark contacts a tiny chamfer avoids
    // two touching solids. Small infill triangles close the light corner.
    const pos=(i,j)=>[r5(i*s-half),r5(j*s-half)];
    const edge=(a,b)=>{
      const ak=a.join(","),bk=b.join(",");return ak<bk?ak+"|"+bk:bk+"|"+ak;
    };
    const borders=[new Map(),new Map()];
    function register(group,a,b){
      const m=borders[group],k=edge(a,b);
      if(m.has(k))m.delete(k);else m.set(k,[a,b]);
    }
    function fan(mesh,poly,z,up){
      const center=poly.reduce((p,q)=>[p[0]+q[0]/poly.length,p[1]+q[1]/poly.length],[0,0]);
      for(let k=0;k<poly.length;k++){
        let a=poly[k],b=poly[(k+1)%poly.length];if(!up)[a,b]=[b,a];
        mesh.tri([...center,z],[...a,z],[...b,z]);
      }
    }
    function fill(poly,group) {
      const mesh=group?dark:white;fan(mesh,poly,0,false);
      if(group){fan(dark,poly,z0,true);fan(white,poly,z0,false);}
      for(let k=0;k<poly.length;k++)register(group,poly[k],poly[(k+1)%poly.length]);
    }
    // Mark trim points on every side of affected diagonal corners; light neighbours
    // share those same vertices so the exported solids have no T-junctions.
    for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const group=black(i,j)?1:0;
      const gc=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]], quad=gc.map(([x,y])=>pos(x,y)), pp=[];
      for(let k=0;k<4;k++){
        const a=quad[k], prev=quad[(k+3)%4],next=quad[(k+1)%4];
        if(!junctions.has(index(...gc[k]))){pp.push(a);continue;}
        const move=q=>[r5(a[0]+Math.sign(q[0]-a[0])*d),r5(a[1]+Math.sign(q[1]-a[1])*d)];
        const before=move(prev),after=move(next), trimmed=cutSpec.has(i+","+j+","+k);
        pp.push(before);if(!trimmed)pp.push(a);pp.push(after);
        if(trimmed)fill([before,a,after],0);
      }
      fill(pp,group);
    }
    const square=[];
    for(let k=0;k<n;k++)square.push(pos(k,0));
    for(let k=0;k<n;k++)square.push(pos(n,k));
    for(let k=n;k>0;k--)square.push(pos(k,n));
    for(let k=n;k>0;k--)square.push(pos(0,k));
    // Radial sampling of rounded square. Include all square grid vertices,
    // straight-edge/corner transitions, axes, and fine arc samples.
    let angles=[];
    const angle=(x,y)=>{const a=Math.atan2(y,x);return a<0?a+2*Math.PI:a;};
    for(let [x,y] of square)angles.push(angle(x,y));
    const radius=4.7, side=16.1, ctr=side-radius;
    for(let sx of [-1,1])for(let sy of [-1,1]){
      for(let k=0;k<=20;k++){const a=k*Math.PI/40;angles.push(angle(sx*(ctr+radius*Math.cos(a)),sy*(ctr+radius*Math.sin(a))));}
    }
    for(let k=0;k<8;k++)angles.push(k*Math.PI/4);
    angles=angles.sort((a,b)=>a-b).filter((a,i,aa)=>!i||a-aa[i-1]>1e-8);
    const rq=(a,side,rad)=>{
      const c=Math.cos(a),s=Math.sin(a);let t=side/Math.max(Math.abs(c),Math.abs(s));
      let u=Math.abs(c)*t,v=Math.abs(s)*t;
      if(rad && u>side-rad+eps && v>side-rad+eps){
        const cc=side-rad,dot=cc*(Math.abs(c)+Math.abs(s));
        t=dot+Math.sqrt(Math.max(0,dot*dot-2*cc*cc+rad*rad));
      }
      return [r5(c*t),r5(s*t)];
    };
    // Bridge the quiet zone with unequal loops. Each inner original grid edge
    // must remain unsplit for a closed contact boundary against the QR cells.
    const outer=angles.map(a=>rq(a,side,radius));
    const leftAngle=(p)=>angle(...p);
    const sq=square.slice().sort((p,q)=>leftAngle(p)-leftAngle(q));
    const start=sq[0], a0=leftAngle(start), turn=2*Math.PI;
    const ord=(a)=>((a-a0+turn)%turn);
    const sq2=sq.slice().sort((p,q)=>ord(leftAngle(p))-ord(leftAngle(q)));
    const out2=outer.slice().sort((p,q)=>ord(leftAngle(p))-ord(leftAngle(q)));
    // Roundoff in atan2 can send a radial pair to opposite ends. Rotate outer
    // loop to a physical point aligned with the first inner vertex.
    const ai=leftAngle(sq2[0]);const err=(a)=>Math.abs(Math.atan2(Math.sin(a-ai),Math.cos(a-ai)));
    let oi=0;for(let k=1;k<out2.length;k++)if(err(leftAngle(out2[k]))<err(leftAngle(out2[oi])))oi=k;
    const outLoop=out2.slice(oi).concat(out2.slice(0,oi));
    function positiveAngle(p){const a=leftAngle(p)-ai;return a< -1e-7?a+turn:Math.max(0,a);}
    let ii=0,jj=0;
    const face0=(a,b,c)=>{
      const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(Math.abs(cross)<1e-8)throw Error("Thin border triangle");
      if(cross>0)white.tri([...a,0],[...c,0],[...b,0]);else white.tri([...a,0],[...b,0],[...c,0]);
    };
    while(ii<sq2.length||jj<outLoop.length){
      const A=sq2[ii%sq2.length],B=outLoop[jj%outLoop.length];
      const an=ii<sq2.length-1?positiveAngle(sq2[ii+1]):ii===sq2.length-1?turn:Infinity;
      const bn=jj<outLoop.length-1?positiveAngle(outLoop[jj+1]):jj===outLoop.length-1?turn:Infinity;
      if(an<bn){const q=sq2[(ii+1)%sq2.length];face0(A,q,B);ii++;}
      else{const q=outLoop[(jj+1)%outLoop.length];face0(A,q,B);jj++;}
    }
    for(let k=0;k<square.length;k++)register(0,square[(k+1)%square.length],square[k]);
    for(let group=0;group<=1;group++){
      const mesh=group?dark:white;
      for(const [a,b] of borders[group].values())mesh.quad([...a,0],[...b,0],[...b,z0],[...a,z0]);
    }
    const top=angles.map(a=>rq(a,side-.20,radius-.20));
    for(let k=0;k<outer.length;k++){
      const a=outer[k],b=outer[(k+1)%outer.length],p=top[k],q=top[(k+1)%top.length];
      white.quad([...a,0],[...b,0],[...b,1.0],[...a,1.0]);
      white.quad([...a,1.0],[...b,1.0],[...q,z1],[...p,z1]);
      white.tri([0,0,z1],[...p,z1],[...q,z1]);
    }
    return {dark,white};
  }
  root.AlmixQR={encodeLink,capMeshes,xmlNS};
})(globalThis);
