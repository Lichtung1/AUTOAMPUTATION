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
  g.processingMeshes=[];
  // Write large opaque walls and floors first. Depth testing then rejects
  // hidden detail before running the more expensive fragment shaders.
  scene.setRenderingOrder(0,(a,b)=>a.getMesh().alphaIndex-b.getMesh().alphaIndex);
  g.building=[];g.pages=[];g.machines=[];
  const emit={lamp:[1.12,1.46,1.6],amber:[1.34,.35,.074],
    beacon:[2.4,2.6,2.45],port:[1.57,.52,.21],moon:[.27,.43,.66]};
  function surface(key){
    if(g.inks[key])return g.inks[key];
    const m=g.inks[key]=new B.StandardMaterial(key,scene);
    m.maxSimultaneousLights=6;
    function map(channel){
      const tex=new B.Texture(ASSETS.textures[key+"_"+channel],scene,true,false,
        B.Texture.NEAREST_SAMPLINGMODE,null,()=>BOOT.fail(Error(key+" "+channel)));
      tex.anisotropicFilteringLevel=1;
      tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
      tex.gammaSpace=channel==="albedo";
      return tex;
    }
    if(key==="clear"){
      m.alpha=.064;m.diffuseColor.set(.39,.69,.74);m.specularColor.setAll(.24);
      return m;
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
      if(["shear","splash","weep","recess"].includes(key)){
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
      if(key==="salt"){
        m.emissiveColor.set(.47,.53,.54);
        m.fogEnabled=false;
      }
      if(key==="board"){
        m.emissiveColor.set(.27,.62,.73);
        m.useEmissiveAsIllumination=true;
        m.emissiveTexture=m.diffuseTexture;
        m.emissiveTexture.level=.75;
        m.alpha=.79;
      }
    }
    return m;
  }
  g.zones={};
  for(const name of Object.keys(zoneParts)){
    const root=new B.TransformNode(name,scene);
    root.setEnabled(false);
    g.zones[name]={root,ready:false};
  }
  g.procedure=new B.TransformNode("Procedure",scene);
  g.procedure.parent=g.zones.Zone1_Intake.root;
  g.procedure.setEnabled(false);
  g.bounds={};
  async function load(part,parent){
    const path="models/w_"+part+".glb",keys=data.world.parts[path];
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
    root.parent=parent;
    for(const mesh of meshes){
      const key=mesh.name.split("_").pop();
      if(!keys.includes(key))throw Error("Unmapped finish "+mesh.name);
      const airlock=mesh.name.startsWith("approach_airlock_");
      const inside=/^approach_(lobby|entry[EW])_/.test(mesh.name);
      if((airlock&&!g.opening)||(inside&&g.opening&&key!=="screed")){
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
      if(mesh.name==="theatre_moon")mesh.material=g.lenses=mesh.material.clone("procedure");
      mesh.receiveShadows=["form","shear","screed","steel","basalt","iron"].includes(key);
      mesh.alphaIndex=["shear","form","recess","screed","plinth"].includes(key)?0:1;
      mesh.computeWorldMatrix(true);
      mesh.layerMask=({pit:2,core:4,horizon:8})[mesh.name.split("_")[0]]||1;
      const page=mesh.name.match(/_page(\d+)_/);
      const part=mesh.name.split("_");
      const section=part[1];
      const vestibule=airlock||(inside&&g.opening);
      const district=section==="district",pulse=section==="pulse";
      const slab=section==="slabW"||section==="slabE";
      if(part[0]==="approach"&&(part.length===2||vestibule||district||pulse||slab)){
        g.streetMeshes.push(mesh);
        mesh.receiveShadows=!district&&!pulse;
      }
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
          mat.diffuseColor.set(.62,.68,.76);
          mat.emissiveColor.set(.48,.55,.6);
          mat.specularColor.setAll(0);
        }
      }
      // Opaque courtyard concrete uses geometric normals. Keep the indoor maps intact.
      if(part[0]==="approach"&&(part.length===2||vestibule||district||slab)&&!mesh.material.disableLighting){
        if(mesh.material===g.inks[key])mesh.material=mesh.material.clone(key);
        mesh.material.bumpTexture=null;
        mesh.material.specularTexture=null;
        mesh.material.specularColor.setAll(0);
        if(key==="drift"){
          mesh.alphaIndex=0;
          mesh.material.emissiveColor.set(.13,.17,.19);
        }
      }
      if(g.opening){
        const fragment=key==="drift"?"windpack":"court";
        mesh.material.customShaderNameResolve=()=>({vertex:"default",fragment});
      }else if(key==="drift"){
        mesh.material.customShaderNameResolve=()=>({vertex:"default",fragment:"windpack"});
      }
      if(slab)g.slabs.push([section==="slabW"?-1:1,mesh]);
      if(section==="processing")g.processingMeshes.push(mesh);
      if(part.length===3&&!airlock&&!page&&!pulse&&!district&&section!=="lobby"&&section!=="processing"){
        const name=part[1];
        g.machines.push([name,mesh]);
        if(name==="alarm"||name==="specimen")mesh.setEnabled(false);
        if(name==="lift"&&key==="caution"){
          const trim=mesh.material=mesh.material.clone("crane edge");
          trim.emissiveColor.set(.32,.27,.16);
        }
        if(name==="east"||name==="west"){
          // Blender north becomes negative local Z under the reflected GLB root.
          mesh.rotationQuaternion=null;
          mesh.setPivotPoint(new V(name==="east"?1.18:-1.18,-21.55,-77));
        }
      }else if(page)g.pages.push([mesh,Number(page[1])]);
      else mesh.freezeWorldMatrix();
      mesh.isPickable=false;
      g.building.push(mesh);
      if(mesh.layerMask===1)for(const camera of g.feeds||[])camera.renderList.push(mesh);
    }
    for(const mat of container.materials)mat.dispose();
  }

  g.activate=name=>{
    const zone=g.zones[name];
    if(!zone.loading)zone.loading=Promise.all(zoneParts[name].map(part=>load(part,zone.root))).then(()=>{
      zone.ready=true;
      g.shadowZone=null;
      syncZones(g,true);
    }).catch(error=>{BOOT.fail(error);throw error});
    return zone.loading;
  };
  g.loadProcedure=()=>g.procedureLoad??=Promise.all(["transit","theatre"].map(part=>
    load(part,g.procedure))).then(()=>{
      g.procedure.setEnabled(true);
      g.procedureReady=true;
      g.shadowZone=null;
      syncZones(g,true);
    }).catch(error=>{BOOT.fail(error);throw error});
  await g.activate("Zone1_Exterior");
  if(g.access.unlocked){
    await g.activate("Zone1_Intake");
    await g.loadProcedure();
    if(g.camera.layerMask>=2)await g.activate("Zone2");
    if(g.camera.layerMask>=4)await g.activate("Zone3");
    if(g.camera.layerMask>=8)await g.activate("Zone4");
  }
}
