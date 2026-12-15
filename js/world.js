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
      // Basalt is the district shell. Reuse the four pour bands of the
      // hospital concrete with a separate mip chain for distant facades.
      const districtWall=key==="basalt"&&channel==="albedo";
      const source=(districtWall?"shear":key)+"_"+channel;
      const tex=new B.Texture(ASSETS.textures[source],scene,!districtWall,false,
        districtWall?B.Texture.TRILINEAR_SAMPLINGMODE:B.Texture.NEAREST_SAMPLINGMODE,
        null,()=>BOOT.fail(Error(source)));
      // Most district faces span 2.3 m per UV repeat. Aim for 1 m per pour.
      if(districtWall)tex.uScale=tex.vScale=2.3/4;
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
  const path="models/w_approach.glb",keys=data.world.parts[path];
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
  const container=await B.SceneLoader.LoadAssetContainerAsync("",bytes,scene,undefined,".glb");
  const [root,...meshes]=container.meshes;
  root.rotationQuaternion=B.Quaternion.Identity();
  root.scaling.set(1,1,-1);
  container.addAllToScene();
  for(const mesh of meshes){
    const key=mesh.name.split("_").pop();
    if(!keys.includes(key))throw Error("Unmapped finish "+mesh.name);
    // The shared export includes inner doors and walls beyond the sealed airlock.
    if(/^approach_(lobby|entry[EW])_/.test(mesh.name)&&key!=="screed"){
      mesh.dispose();
      continue;
    }
    mesh.material=surface(key);
    // Keep the cast-concrete maps and UVs. Only the street batch gets moonlight tint.
    if(["approach_shear","approach_weep"].includes(mesh.name)){
      mesh.material=mesh.material.clone(key);
      mesh.material.diffuseTexture.level=2.1;
      mesh.material.diffuseColor.set(.58,.60,.65);
      mesh.material.emissiveColor.set(.16,.18,.2);
    }
    mesh.alphaIndex=["shear","recess","screed","plinth"].includes(key)?0:1;
    mesh.computeWorldMatrix(true);
    mesh.layerMask=1;
    const section=mesh.name.split("_")[1];
    const district=section==="district",pulse=section==="pulse";
    const slab=section==="slabW"||section==="slabE";
    g.streetMeshes.push(mesh);
    mesh.receiveShadows=!district&&!pulse;
    if(pulse||district||slab){
      const mat=mesh.material=mesh.material.clone(section+" "+key);
      if(slab){
        if(key==="shear")mat.diffuseTexture.level=1.88;
      }else if(pulse){
        g.circuit=mat;
        mat.fogEnabled=true;
      }else if(key==="lamp"){
        mat.emissiveColor.set(.74,.84,.86);
      }else if(key==="amber"){
        // Keep these few sub-metre markers legible after five-bit quantization.
        mat.fogEnabled=true;
        mat.emissiveColor.set(.47,.065,.028);
      }else{
        // Cool the warmer cast concrete and leave more form to the moon.
        mat.diffuseColor.set(.63,.74,.91);
        mat.emissiveColor.set(.39,.49,.63);
        mat.specularColor.setAll(0);
      }
    }
    if(!pulse&&!mesh.material.disableLighting){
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
  for(const mat of container.materials)mat.dispose();
}
