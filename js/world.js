async function loadCourtModel(path,scene){
  let bytes;
  if(location.protocol==="file:"){
    const encoded=ASSETS.models[path];
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
    else{
      const binary=atob(encoded);
      bytes=new Uint8Array(binary.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    }
  }else{
    const response=await fetch(path);
    if(!response.ok)throw Error("Could not load "+path);
    bytes=new Uint8Array(await response.arrayBuffer());
  }
  return B.SceneLoader.LoadAssetContainerAsync("",bytes,scene,undefined,".glb");
}

// Blender arrays stay in one common coordinate frame. The exported GLB is
// right handed (+Y up, north -Z). Reflect Z once at the loader's root.
async function hospital(g){
  // StandardMaterial applies fog before conversion to linear HDR. The sky
  // clear colour is already linear, so match it at the far limit of the fog.
  const shaders=B.Effect.ShadersStore;
  shaders.courtPixelShader=shaders.defaultPixelShader.replace("#include<fogFragment>",
    `#ifdef FOG
       color.rgb=mix(toGammaSpace(vFogColor),color.rgb,CalcFogFactor());
     #endif`);
  // The cross is the first light created and only reaches shear and weep.
  // Babylon's standard point falloff is linear. Raise just its contribution
  // to the selected power before accumulating the remaining lights.
  shaders.spillPixelShader=shaders.courtPixelShader
    .replace(/void\s+main\s*\(/,"uniform vec4 crossSpill;\nuniform float crossRange;\n$&")
    .replace(
    /#include<lightFragment>\[0\.\.maxSimultaneousLights\]/,
    `#include<lightFragment>[0..1]
     #ifdef POINTLIGHT0
       float spill=max(0.00001,1.0-distance(vPositionW,crossSpill.xyz)/crossRange);
       diffuseBase*=pow(spill,crossSpill.w-1.0);
     #endif
     #include<lightFragment>[1..maxSimultaneousLights]`);
  // Preserve the board joints at four metres per tile. Up close, soften
  // only their texel boundaries and reuse the same stone at aggregate scale.
  // Both layers follow the moving slab UVs so the grain stays put.
  const withStone=source=>source
    .replace(/void\s+main\s*\(/,`
      vec4 entryStone(sampler2D stone,vec2 uv,float dist){
        vec4 base=texture2D(stone,uv);
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        float footprint=length((abs(dx)+abs(dy))*460.);
        if(dist>=3.6)return base;
        vec2 size=vec2(textureSize(stone,0));
        vec2 cell=uv*size-.5;
        vec2 st=(floor(cell)+.5)/size;
        vec2 f=smoothstep(.08,.92,fract(cell)),stepUV=1./size;
        vec4 board=mix(
          mix(textureLod(stone,st,0.),textureLod(stone,st+vec2(stepUV.x,0.),0.),f.x),
          mix(textureLod(stone,st+vec2(0.,stepUV.y),0.),textureLod(stone,st+stepUV,0.),f.x),f.y);
        mat2 weave=mat2(5.6,2.3,-2.3,5.6);
        vec4 grit=textureGrad(stone,weave*uv,weave*dx,weave*dy);
        // Sparse aggregate pores in material space. Suppress subpixel pits
        // on oblique surfaces instead of letting them shimmer in motion.
        vec2 cellUV=uv*460.;
        vec3 h=fract(floor(cellUV).xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        float seed=fract((h.x+h.y)*h.z);
        vec2 p=fract(cellUV)-.5;
        float pore=(1.-smoothstep(.14,.4,length(p)))*step(.89,seed);
        float relief=.92+.16*seed-pore*(.42+p.y);
        // Fade the magnification pass before the base map minifies.
        vec4 stoneColor=mix(board,grit,.18);
        stoneColor.rgb*=mix(1.,relief,1.-smoothstep(.37,.95,footprint));
        return mix(base,stoneColor,(1.-smoothstep(1.2,3.6,dist))*(1.-smoothstep(.8,1.8,footprint)));
      }
      $&`)
    .replace("texture2D(diffuseSampler,vDiffuseUV+uvOffset)",
      "entryStone(diffuseSampler,vDiffuseUV+uvOffset,distance(vEyePosition.xyz,vPositionW))");
  shaders.entryStonePixelShader=withStone(shaders.spillPixelShader);
  shaders.interiorStonePixelShader=withStone(shaders.defaultPixelShader);
  shaders.stonePixelShader=withStone(shaders.courtPixelShader);
  // Share one nearest sampler between broad drifts and rotated fine grain.
  shaders.windpackPixelShader=shaders.courtPixelShader.replace("texture2D(diffuseSampler,vDiffuseUV+uvOffset)",
    `mix(texture2D(diffuseSampler,.41*vDiffuseUV),
         texture2D(diffuseSampler,mat2(3.32,1.69,-1.69,3.32)*vDiffuseUV),.46)`);
  const scene=g.scene;
  g.inks={};
  g.streetMeshes=[];
  g.slabs=[];
  g.slabGap=0;
  // Write large opaque walls and floors first. Depth testing then rejects
  // hidden detail before running the more expensive fragment shaders.
  scene.setRenderingOrder(0,(a,b)=>a.getMesh().alphaIndex-b.getMesh().alphaIndex);
  const emit={lamp:[1.12,1.46,1.6],amber:[1.34,.35,.074],
    beacon:[2.4,2.6,2.45]};
  function surface(key){
    if(g.inks[key])return g.inks[key];
    const m=g.inks[key]=new B.StandardMaterial(key,scene);
    m.maxSimultaneousLights=6;
    function map(channel){
      const tex=new B.Texture(ASSETS.textures[key+"_"+channel],scene,false,false,
        B.Texture.NEAREST_NEAREST_MIPLINEAR,null,()=>BOOT.fail(Error(key+" "+channel)));
      tex.anisotropicFilteringLevel=1;
      tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
      tex.gammaSpace=channel==="albedo";
      return tex;
    }
    if(emit[key]){
      m.disableLighting=true;
      m.useEmissiveAsIllumination=true;
      m.emissiveColor=new B.Color3(...emit[key]);
      if(key==="beacon")m.fogEnabled=false;
      m.backFaceCulling=false;
    }else{
      m.diffuseTexture=map("albedo");
      m.bumpTexture=map("normal");
      m.bumpTexture.level=.82;
      m.specularTexture=map("gloss");
      m.specularColor.setAll(key==="steel"?.22:.045);
      m.specularPower=key==="steel"?28:52;
      // StandardMaterial modulates this small fill by albedo too.
      m.emissiveColor.set(.025,.032,.051);
      m.diffuseColor.set(.77,.81,.9);
      if(["shear","weep","recess"].includes(key)){
        m.specularColor.setAll(.05);
        m.specularPower=16;
        m.diffuseColor.setAll(1);
      }
      if(key==="screed"){
        m.diffuseColor.set(.87,.89,.9);
        m.specularColor.setAll(0);
        m.bumpTexture.level=.36;
      }
      if(key==="drift"){
        m.emissiveColor.set(.16,.19,.22);
        m.specularColor.setAll(.08);
      }
    }
    return m;
  }
  g.bounds={};
  for(const kind of ["walk","ramp","solid"]){
    g.bounds[kind]=data.world[kind].slice(...data.world.bounds.approach[kind]);
  }
  // The original round posts share the iron and steel batches. Their
  // footprints also identify the buried pair inside the new snow beds.
  const posts=g.bounds.solid.filter(([x,z,,X,Z])=>
    Math.abs(x+X)===13.2 && [-48,-58,-68].includes(z+Z));
  g.bounds.solid=g.bounds.solid.filter(box=>!posts.includes(box));
  const path="models/w_approach.glb",keys=data.world.parts[path];
  const container=await loadCourtModel(path,scene);
  const [root,...meshes]=container.meshes;
  root.rotationQuaternion=B.Quaternion.Identity();
  root.scaling.set(1,1,-1);
  container.addAllToScene();
  // Both curbs and their snow caps span Z -42 to -28 in world space.
  // Pull each near end past its bay's outer side wall before splitting shear.
  for(const mesh of meshes){
    if(!["approach_shear","approach_drift"].includes(mesh.name))continue;
    const kind=B.VertexBuffer.PositionKind,positions=mesh.getVerticesData(kind,true);
    for(let i=0;i<positions.length;i+=3){
      const x=Math.abs(positions[i]),y=positions[i+1],z=positions[i+2];
      if(x>=14.999&&x<=15.501&&y>=-.866&&y<=.039&&Math.abs(z-28)<.001)
        positions[i+2]=30.5;
    }
    mesh.setVerticesData(kind,positions);
  }
  // Partition before UV expansion. Each wing needs only five local spots
  // alongside the four shared lights. Keep every triangle and its winding.
  const east=meshes.find(m=>m.name==="approach_shear");
  const west=east.clone("approach_west_shear",root,true);
  west.makeGeometryUnique();
  const xyz=east.getVerticesData(B.VertexBuffer.PositionKind),indices=east.getIndices();
  const wings=[[],[]];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    wings[xyz[3*a]+xyz[3*b]+xyz[3*c]<0?0:1].push(a,b,c);
  }
  west.setIndices(wings[0]);
  east.setIndices(wings[1]);
  meshes.push(west);
  g.facadeWings=[west,east];
  for(const mesh of meshes){
    if(mesh.name==="approach_pulse_beacon"||mesh.name.startsWith("approach_district_")){mesh.dispose();continue}
    const key=mesh.name.split("_").pop();
    if(!keys.includes(key))throw Error("Unmapped finish "+mesh.name);
    // The shared export includes inner doors and walls beyond the sealed airlock.
    if(/^approach_(lobby|entry[EW])_/.test(mesh.name)&&key!=="screed"){
      mesh.dispose();
      continue;
    }
    mesh.material=surface(key);
    if(["shear","weep","plinth","recess","screed"].includes(key))TEX.concreteUV(mesh);
    // Only the street batch gets moonlight tint.
    if(g.facadeWings.includes(mesh)||mesh.name==="approach_weep"){
      mesh.material=mesh.material.clone(key);
      mesh.material.diffuseTexture.level=2.1;
      mesh.material.diffuseColor.set(.58,.60,.65);
      mesh.material.emissiveColor.set(.16,.18,.2);
    }
    mesh.alphaIndex=["shear","recess","screed","plinth"].includes(key)?0:1;
    mesh.computeWorldMatrix(true);
    mesh.layerMask=1;
    const section=mesh.name.split("_")[1];
    if(mesh.name==="approach_iron"||mesh.name==="approach_steel"){
      const xyz=mesh.getVerticesData(B.VertexBuffer.PositionKind);
      mesh.setIndices(mesh.getIndices().filter(i=>{
        const x=xyz[3*i],z=-xyz[3*i+2];
        return !posts.some(([l,b,,r,t])=>x>=l-.001&&x<=r+.001&&z>=b-.001&&z<=t+.001);
      }));
    }
    if(mesh.name==="approach_rubber"){
      // This batch combines the old emblem backing (above 8 m) with
      // portico seals below 5 m. They share no triangles.
      const xyz=mesh.getVerticesData(B.VertexBuffer.PositionKind);
      mesh.setIndices(mesh.getIndices().filter(i=>xyz[3*i+1]<8));
    }
    const slab=section==="slabW"||section==="slabE";
    g.streetMeshes.push(mesh);
    mesh.receiveShadows=true;
    if(slab){
      const mat=mesh.material=mesh.material.clone(section+" "+key);
      if(key==="shear")mat.diffuseTexture.level=1.88;
    }
    if(!mesh.material.disableLighting){
      if(mesh.material===g.inks[key])mesh.material=mesh.material.clone(key);
      mesh.material.bumpTexture=null;
      mesh.material.specularTexture=null;
      mesh.material.specularColor.setAll(0);
      if(key==="drift"){
        mesh.alphaIndex=0;
        mesh.material.emissiveColor.set(.13,.17,.19);
      }
    }
    const fragment=key==="drift"?"windpack":"court";
    mesh.material.customShaderNameResolve=()=>({vertex:"default",fragment});
    if(slab)g.slabs.push([section==="slabW"?-1:1,mesh]);
    else mesh.freezeWorldMatrix();
    mesh.isPickable=false;
  }
  await buildDistrict(g);
  // The district copies the street shader for painted equipment as well.
  // Assign aggregate only after those props have inherited plain court fog.
  for(const mesh of g.streetMeshes){
    if(TEX.isStone(mesh.name.split("_").pop()))
      mesh.material.customShaderNameResolve=()=>({vertex:"default",fragment:"stone"});
  }
  for(const mesh of g.halo.includedOnlyMeshes){
    // The district shares the original shear material but receives no spill.
    const mat=mesh.material=mesh.material.clone(mesh.name+" spill");
    mat.customShaderNameResolve=(name,uniforms)=>{
      uniforms.push("crossSpill","crossRange");
      return {vertex:"default",fragment:g.facadeWings.includes(mesh)?"entryStone":"spill"};
    };
    mat.onBindObservable.add(()=>{
      const p=g.halo.position,effect=mat.getEffect();
      effect.setFloat4("crossSpill",p.x,p.y,p.z,g.outdoor.decay);
      effect.setFloat("crossRange",g.halo.range);
    });
  }
  // The booth keeps its original finish. Only replace the court castings
  // after both annexes have cloned the moving leaves and centre gasket.
  for(const [side,leaf] of g.slabs){
    if(!leaf.name.endsWith("_shear"))continue;
    // Include each leaf in its wing's floodlights and cross spill.
    const wing=g.facadeWings[side<0?0:1];
    const doorMat = wing.material.clone(leaf.name + "_door");
    doorMat.customShaderNameResolve=(name,uniforms)=>{
      uniforms.push("crossSpill","crossRange");
      return {vertex:"default",fragment:"entryStone"};
    };
    if (doorMat.albedoColor) doorMat.albedoColor.scaleInPlace(0.75);
    if (doorMat.diffuseColor) doorMat.diffuseColor.scaleInPlace(0.75);
    doorMat.onBindObservable.add(() => {
    const p = g.halo.position, effect = doorMat.getEffect();
    effect.setFloat4("crossSpill", p.x, p.y, p.z, g.outdoor.decay);
    effect.setFloat("crossRange", g.halo.range);
    });
    leaf.material = doorMat;
    for(const light of scene.lights){
      if(light.includedOnlyMeshes.includes(wing))light.includedOnlyMeshes.push(leaf);
    }
    // Keep the booth clones independent. Both closed leaves share one
    // wall-scale projection in the original, unscaled portico frame.
    leaf.makeGeometryUnique();
    const xyz=leaf.getVerticesData(B.VertexBuffer.PositionKind);
    const normals=leaf.getVerticesData(B.VertexBuffer.NormalKind);
    const uv=new Float32Array(xyz.length/3*2);
    for(let i=0,j=0;i<xyz.length;i+=3,j+=2){
      const depth=xyz[i+2]-12.84;
      const u=Math.abs(normals[i])>.9 ? depth : xyz[i];
      const v=Math.abs(normals[i+1])>.9 ? depth : xyz[i+1]-2.08;
      uv[j]=.5+u/TEX.formwork;
      uv[j+1]=.5-v/TEX.formwork;
    }
    leaf.setVerticesData(B.VertexBuffer.UVKind,uv);
  }
  for(const mat of container.materials)mat.dispose();
}

// Game time drives both displays. Only the sound engine needs an AudioContext.
function circulation(g,distances,atlas){
  const waves=[],ctx=atlas.getContext();
  const pixels=ctx.createImageData(distances.length,1);
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=255;
  function swell(t,center,width){
    const u=(t-center)/width;
    return Math.exp(-u*u);
  }
  let next=Infinity,echoes=0,pattern=[],index=0,locked=false,lastFrame=-1;
  function rhythm(){
    const h=g.stepHistory||[],intervals=[];
    for(let i=1;i<h.length;i++){
      const dt=h[i].timeSeconds-h[i-1].timeSeconds;
      if(dt>.11&&dt<1.35)intervals.push(dt);
    }
    return intervals.length?intervals.slice(-8):[.32];
  }
  function beat(at,power,reverse=false){
    waves.push({at,power,reverse});
  }
  function sample(delay){
    let peak=0;
    for(const w of waves){
      const age=g.time-w.at;
      const t=age-(w.reverse?1.2-delay:delay);
      const envelope=t<0?0:Math.max(0,1-t/.19)**2;
      peak=Math.max(peak,w.power*envelope);
    }
    return peak;
  }
  return {
    sample,
    contact(step){
      beat(step.timeSeconds,.58+.42*step.intensity);
      pattern=rhythm();
      next=g.time+pattern.at(-1);
      echoes=2;
      lastFrame=-1;
    },
    update(){
      if(!g.online)return;
      if(g.online===2&&!locked){
        locked=true;
        pattern=rhythm();
        if(!echoes||next<g.time)next=g.time;
      }
      // Resume in phase without replaying missed beats after an indoor visit.
      if(locked&&g.time-next>1.35){
        const cycle=pattern.reduce((sum,t)=>sum+t,0);
        const skipped=Math.floor((g.time-next)/cycle);
        index+=skipped*pattern.length;
        next+=skipped*cycle;
      }
      if((locked||echoes)&&g.time>=next){
        if(locked){
          beat(next,.93);
          if(index%7===5)beat(next+.08,.36,true);
          next+=pattern[index++%pattern.length];
        }else if(g.travelSpeed<.24){
          beat(g.time,echoes===2?.72:.44);
          echoes--;
          next=g.time+pattern.at(-1);
        }
      }
      const frame=Math.floor(g.time*30);
      if(frame===lastFrame)return;
      lastFrame=frame;
      while(waves.length&&g.time-waves[0].at>1.45)waves.shift();
      // A contraction followed by a weaker one. Both travel from the
      // West equipment wall even when the player stands still.
      const age=g.time-g.feedTime-.08;
      distances.forEach((distance,i)=>{
        const t=age-distance/4.6;
        const phase=t%4.8;
        const v=t<0?0:swell(phase,.65,.36)+.47*swell(phase,1.38,.27)+.09*swell(phase,1.8,.72);
        pixels.data[4*i]=132*v;
        pixels.data[4*i+1]=81*v;
        pixels.data[4*i+2]=41*v;
      });
      ctx.putImageData(pixels,0,0);
      atlas.update(false);
    }
  };
}
