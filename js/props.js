// The prop library is shared across the ward, exchange, vault and surgical levels.
// Static parts go through each room's normal batches. Moving parts keep their pivots.
async function loadProps(scene){
  const names=["hospital_bed","bedside_monitor","washbasin","admission_terminal","mo_reader","egg_006","surgical_c_arm"];
  const sets=new Map(),finishes=new Map();
  function finish(key,source){
    if(finishes.has(key))return finishes.get(key);
    const mat=new B.StandardMaterial("Clinic "+key,scene);
    const base=source.albedoColor;
    const metal=key==="steel"||key==="brass";
    const surface=TEX.raster(scene,"Worn "+key,128,128,true);
    const c=surface.ctx,image=c.createImageData(128,128),rand=TEX.rng(301+key.length);
    for(let y=0;y<128;y++){
      const grain=metal?.12*rand():.03*rand();
      for(let x=0;x<128;x++){
        const v=.81+grain+.13*rand(),n=(128*y+x)*4;
        image.data[n]=image.data[n+1]=image.data[n+2]=255*v;
        image.data[n+3]=255;
      }
    }
    c.putImageData(image,0,0);
    for(let i=0;i<68;i++){
      c.fillStyle=i%3?"#21150848":"#fff8ce69";
      c.fillRect(rand()*128,rand()*128,1+rand()*(metal?9:3),1);
    }
    surface.upload();
    surface.texture.wrapU=surface.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
    mat.diffuseTexture=surface.texture;
    mat.diffuseColor.copyFrom(base);
    mat.emissiveColor.copyFrom(base).scaleInPlace(metal?.74:.63);
    mat.specularColor.setAll(metal?.62:key==="rubber"?.05:.28);
    mat.specularPower=metal?43:24;
    mat.maxSimultaneousLights=6;
    finishes.set(key,mat);
    return mat;
  }
  await Promise.all(names.map(async name=>{
    const kit=await loadCourtModel("models/props/prop_"+name+".glb",scene);
    kit.addAllToScene();
    for(const mesh of kit.meshes.slice(1)){
      const [assembly,key]=mesh.name.split("__"),id=name+"/"+assembly;
      if(!key)throw Error("Missing prop finish on "+mesh.name);
      mesh.parent=null;mesh.rotationQuaternion=null;
      mesh.bakeTransformIntoVertices(B.Matrix.Scaling(1,1,-1));
      mesh.setEnabled(false);
      if(!sets.has(id))sets.set(id,[]);
      sets.get(id).push({mesh,key});
    }
    kit.meshes[0].dispose();
  }));
  return function parts(id,place,overrides={}){
    if(!sets.has(id))throw Error("Missing prop assembly "+id);
    for(const {mesh,key} of sets.get(id)){
      const copy=mesh.clone(id+"/"+key,null,true);
      copy.material=overrides[key]||finish(key,mesh.material);
      copy.isPickable=false;copy.setEnabled(true);
      place(copy,copy.material);
    }
  };
}
