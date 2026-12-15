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

  window.TEX={faceAxes,concreteUV,rng,noise,fbm,canvas,cross,formwork,districtFinishes};
})();
