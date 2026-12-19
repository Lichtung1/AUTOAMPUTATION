(function () {
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Tileable value noise with separate x / y cell counts.
  function noise(size, cx, cy, r) {
    const g = new Float32Array(cx * cy);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cy, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      const y0 = iy % cy, y1 = (iy + 1) % cy;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cx, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const x0 = ix % cx, x1 = (ix + 1) % cx;
        const a = g[y0 * cx + x0], b = g[y0 * cx + x1], c = g[y1 * cx + x0], d = g[y1 * cx + x1];
        out[y * size + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
      }
    }
    return out;
  }

  function fbm(size, r, base, oct) {
    const out = new Float32Array(size * size);
    let amp = 0.5, c = base, tot = 0;
    for (let o = 0; o < oct; o++) {
      const n = noise(size, c, c, r);
      for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5; c *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }

  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h || w;
    return c;
  }

  function cross(g){
    // One cutout quad. Sample the baked RGB565 sheet at texel centers
    // and add only the luminous ink to the linear HDR courtyard pass.
    const mat=g.circuit=new B.ShaderMaterial("DNA processor",g.scene,{
      vertexSource:`
        precision highp float;
        attribute vec3 position;
        attribute vec2 uv;
        uniform mat4 worldView, projection;
        varying vec2 atlasUV;
        varying vec3 eye;
        void main(){
          atlasUV=uv;
          eye=(worldView*vec4(position,1.)).xyz;
          gl_Position=projection*vec4(eye,1.);
        }`,
      fragmentSource:`
        precision highp float;
        uniform sampler2D casting, emission;
        uniform float pulse;
        uniform vec3 fogTint;
        uniform vec2 fogRange;
        varying vec2 atlasUV;
        varying vec3 eye;
        void main(){
          vec2 st=(floor(atlasUV*256.)+.5)/256.;
          vec4 paint=texture2D(casting,st);
          if(paint.a<.5) discard;
          vec3 concrete=pow(paint.rgb,vec3(2.2))*.46;
          float ink=texture2D(emission,st).r;
          vec3 color=concrete+vec3(1.09,1.36,1.46)*pulse*ink;
          float fog=clamp((length(eye)-fogRange.x)/(fogRange.y-fogRange.x),0.,1.);
          gl_FragColor=vec4(mix(color,fogTint,fog),1.);
        }`
    },{attributes:["position","uv"],samplers:["casting","emission"],
       uniforms:["worldView","projection","pulse","fogTint","fogRange"]});
    function map(key){
      const tex=new B.Texture(crossMaps[key],g.scene,true,true,B.Texture.NEAREST_SAMPLINGMODE,
        null,()=>BOOT.fail(Error("Cross "+key)));
      tex.wrapU=tex.wrapV=B.Texture.CLAMP_ADDRESSMODE;
      tex.anisotropicFilteringLevel=1;
      return tex;
    }
    mat.setTexture("casting",map("color"));
    mat.setTexture("emission",map("light"));
    mat.setFloat("pulse",1);
    return mat;
  }

  // Share the finished street materials, including their court fog shaders.
  function districtFinishes(g){
    const street=key=>g.streetMeshes.find(m=>m.name==="approach_"+key)?.material ||
      g.streetMeshes.find(m=>m.name.endsWith("_"+key)).material;
    const concrete=street("shear"), metal=street("iron");
    const rust=metal.clone("Oxidized bollard bands");
    rust.customShaderNameResolve=metal.customShaderNameResolve;
    rust.diffuseColor.set(.85,.39,.18);
    rust.emissiveColor.set(.12,.046,.019);
    const lamp=new B.StandardMaterial("Service light",g.scene);
    lamp.disableLighting=true;
    lamp.emissiveColor.set(1.12,1.46,1.6);
    return {lamp,near:concrete,far:concrete,snow:street("drift"),iron:rust,recess:street("recess")};
  }

  // Use the same metre-based projection for imported and generated concrete.
  const formwork=4;
  const isStone=key=>["shear","weep","recess","plinth","screed"].includes(key);
  // RGB controls highlight strength, alpha controls the specular exponent.
  // One mipmapped sample for both, shared by all meshes of the same finish.
  const finishMaps=new WeakMap();
  function polish(mat,kind,strength,power){
    const scene=mat.getScene();
    let cache=finishMaps.get(scene);
    if(!cache)finishMaps.set(scene,cache=new Map());
    if(!cache.has(kind)){
      const size=128,tile=kind==="tile",metal=kind==="brushed";
      const rand=rng(254+kind.length);
      const wear=fbm(size,rand,5,4),grain=noise(size,metal?6:48,metal?128:48,rand);
      function map(label,paint){
        const panel=raster(scene,kind+" "+label,size,size,true);
        const pixels=panel.ctx.createImageData(size,size);
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
          const i=y*size+x;
          paint(pixels.data,i*4,x%16,y%16,wear[i],grain[i]);
        }
        panel.upload(pixels);
        const t=panel.texture;
        t.gammaSpace=false;t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;
        return t;
      }
      const gloss=map("gloss",(p,i,x,y,w,g)=>{
        const grout=tile&&(x===15||y===15);
        const shine=metal?.26+.46*g+.43*w:kind==="vinyl"?.16+.37*g+.62*w:.24+.19*g+.76*w;
        p[i]=p[i+1]=p[i+2]=grout?7:255*shine;
        p[i+3]=grout?48:255*(.18+.8*shine);
      });
      // The last texel of each 16px cell is the painted grout joint.
      const normal=tile?map("bevel",(p,i,x,y,w)=>{
        p[i]=128+(x===0?-32:x===14?32:0)+9*(w-.5);
        p[i+1]=128+(y===0?32:y===14?-32:0)+8*(w-.5);
        p[i+2]=252;p[i+3]=255;
      }):null;
      cache.set(kind,{gloss,normal});
    }
    const {gloss,normal}=cache.get(kind);
    mat.specularTexture=gloss;mat.useGlossinessFromSpecularMapAlpha=true;
    mat.specularColor.setAll(strength);mat.specularPower=power;
    if(normal)mat.bumpTexture=normal;
  }

  function interiorFinish(mat,key){
    if(isStone(key))return interiorStone(mat);
    if(key==="steel"){mat.specularColor.set(.56,.61,.66);mat.specularPower=56}
    if(key==="iron"){mat.specularColor.setAll(.24);mat.specularPower=20}
    if(key==="rubber"){mat.specularColor.setAll(.39);mat.specularPower=15}
    return mat;
  }

  function interiorStone(mat){
    mat.customShaderNameResolve=()=>({vertex:"default",fragment:"interiorStone"});
    if(mat.bumpTexture)mat.bumpTexture.level=.49;
    mat.specularColor.setAll(.012);mat.specularPower=10;
    return mat;
  }

  // Smaller shuttering sheets for the car. Keep bolt recesses and seams
  // in the colour map so the edges survive the low-resolution print pass.
  function liftWall(scene){
    const tile=raster(scene,"Lift shuttering",256,256,true);
    const r=rng(618),cloud=fbm(256,r,3,6),grain=noise(256,109,5,r);
    const frame=tile.ctx.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=y*256+x,pit=r();
      const joint=x%128;
      const v=119+43*(cloud[i]-.5)+16*(grain[i]-.5)+14*(pit-.5)
        -(pit<.022?32:0)-(joint===0||y===0?42:0)+(joint===1||y===1?13:0);
      frame.data.set([v-2,v,v+2,255],4*i);
    }
    tile.ctx.putImageData(frame,0,0);
    for(const x of [22,106,150,234])for(const y of [42,214]){
      for(const [dy,fill] of [[1,"#b5b4a9"],[0,"#403e36"]]){
        tile.ctx.fillStyle=fill;tile.ctx.beginPath();
        tile.ctx.arc(x,y+dy,2.6,0,Math.PI*2);tile.ctx.fill();
      }
    }
    tile.upload();
    tile.texture.wrapU=tile.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
    tile.texture.uScale=tile.texture.vScale=formwork/1.6;
    return tile.texture;
  }

  // One continuous cast lift pan. Paint the runner tracks along the travel
  // axis in local metres so the wear stays registered as the car moves.
  function liftPan(scene){
    const tile=raster(scene,"Lift aggregate",256,256,true);
    const r=rng(614),cloud=fbm(256,r,5,5),chips=noise(256,143,143,r);
    const frame=tile.ctx.createImageData(256,256);
    const band=(x,w)=>Math.exp(-x*x/(w*w));
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=y*256+x,u=(x+.5)/256,v=(y+.5)/256;
      const side=Math.abs(v-.5)*2.6,edge=Math.min(u*2.3,(1-u)*2.3,1.3-side);
      const track=band(side-.39+.008*Math.sin(17*u),.062);
      const grit=r(),chip=chips[i];
      const value=113+50*(cloud[i]-.5)+29*(chip-.5)+17*(grit-.5)
        +(chip>.82?23:chip<.14?-20:0)+(grit<.028?-26:0)
        +track*(14+7*Math.sin(y*5))-39*band(edge,.12)-24*band(edge-.125,.009);
      frame.data.set([value+2,value,value-6,255],4*i);
    }
    tile.upload(frame);
    return tile.texture;
  }
  function faceAxes(n){
    const u=Math.abs(n.y)<.99 ? V.Cross(V.Up(),n).normalize()
      : new V(1,0,0).subtract(n.scale(n.x)).normalize();
    return {u,v:V.Cross(n,u)};
  }
  function concreteUV(mesh){
    // A shared GLB vertex can border different planes. Split only the runtime
    // buffers so each triangle can have its own UVs, including the door header.
    mesh.convertToUnIndexedMesh();
    const xyz=mesh.getVerticesData(B.VertexBuffer.PositionKind);
    const uv=new Float32Array(xyz.length/3*2);
    for(let i=0,j=0;i<xyz.length;i+=9){
      const a=V.FromArray(xyz,i),b=V.FromArray(xyz,i+3),c=V.FromArray(xyz,i+6);
      const n=V.Cross(b.subtract(a),c.subtract(a)).normalize();
      const {u,v}=faceAxes(n);
      for(const p of [a,b,c]){
        uv[j++]=V.Dot(p,u)/formwork;
        uv[j++]=-V.Dot(p,v)/formwork;
      }
    }
    mesh.setVerticesData(B.VertexBuffer.UVKind,uv);
  }

  // Unrolled 1.6 m section of vulcanized jacket. The longitudinal tooling
  // ridges, worn tape and service stencil follow the sweep through bends.
  function cableJacket(scene){
    const tex=new B.DynamicTexture("West feed jacket",{width:256,height:128},
      scene,false,B.Texture.NEAREST_SAMPLINGMODE);
    tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
    const c=tex.getContext(),r=rng(2066);
    function mark(color,x,y,w,h){
      c.fillStyle=color;
      c.fillRect(x,y,w,h);
    }
    mark("#454444",0,0,256,128);
    for(let y=0;y<128;y++){
      mark(r()<.5?"#19191444":"#8e9caf27",0,y,256,1);
      for(let j=0;j<7;j++)mark(r()<.5?"#14161955":"#9eadae38",r()*256,y,2+r()*32,1);
    }
    for(let y=0;y<128;y+=32){
      mark("#1c1e22",0,y,256,2);
      mark("#808585",0,y+2,256,1);
    }
    for(const x of [19,25]){
      mark("#a17d43",x,0,4,128);
      mark("#cea762",x,0,1,128);
    }
    for(let x=178;x<205;x+=6){
      mark("#232326",x,0,6,128);
      mark("#585759",x,0,2,128);
      mark("#111518",x+5,0,1,128);
    }
    c.font="bold 10px monospace";
    c.fillStyle="#b9ae8d";
    for(let y=20;y<128;y+=64)c.fillText("06  /  CU   600 V",46,y);
    for(let i=0;i<2300;i++)mark(r()<.6?"#1d181650":"#cfcec12c",r()*256,r()*128,1+r()*3,1);
    tex.update(false);
    return tex;
  }

  // Bypass platform canvas-to-GPU channel conversion. Canvas ImageData
  // is explicitly RGBA. Babylon planes and glTF displays have opposite V.
  function raster(scene,name,w,h,plane=false){
    const ctx=canvas(w,h).getContext("2d",{willReadFrequently:true});
    const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(w*h*4),w,h,scene,
      plane,plane,plane?B.Texture.NEAREST_NEAREST_MIPLINEAR:B.Texture.NEAREST_SAMPLINGMODE);
    texture.name=name;
    texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
    function upload(frame=ctx.getImageData(0,0,w,h)){
      texture.update(new Uint8Array(frame.data.buffer,frame.data.byteOffset,frame.data.byteLength));
    }
    return {ctx,texture,upload};
  }
  window.TEX={polish,interiorFinish,isStone,interiorStone,liftPan,liftWall,raster,cableJacket,faceAxes,concreteUV,rng,noise,fbm,canvas,cross,formwork,districtFinishes};
})();
