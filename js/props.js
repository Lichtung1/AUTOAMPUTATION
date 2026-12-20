// The prop library is shared across the ward, exchange, vault and surgical levels.
// Static parts go through each room's normal batches. Moving parts keep their pivots.
// The GLB loader can reuse an accessor across multiple parts. Baking a
// reflection reverses the index winding in place. Isolate each part first.
function bakeInteriorMesh(mesh){
  mesh.parent=null;
  mesh.rotationQuaternion=null;
  mesh.setIndices(mesh.getIndices().slice());
  mesh.bakeTransformIntoVertices(B.Matrix.Scaling(1,1,-1));
  mesh.refreshBoundingInfo();
  mesh.computeWorldMatrix(true);
}
async function loadProps(scene,pause){
  const names=["hospital_bed","bedside_monitor","washbasin","admission_terminal","mo_reader","egg_006","surgical_c_arm","theatre_station","ward04","lift_keys","bed_hoist"];
  const sets=new Map(),finishes=new Map();
  function finish(key,source){
    if(finishes.has(key))return finishes.get(key);
    const mat=new B.StandardMaterial("Clinic "+key,scene);
    const base=source.albedoColor;
    const metal=key==="steel"||key==="brass";
    const painted=key==="enamel"||key==="putty"||key==="porcelain";
    const surface=TEX.raster(scene,"Worn "+key,128,128,true);
    const c=surface.ctx,image=c.createImageData(128,128),rand=TEX.rng(301+key.length);
    // A brushed sheet has long variations along the rolling direction.
    // Cast paint clouds at a larger scale. Both survive the distant mip levels.
    const patina=TEX.noise(128,metal?3:6,metal?18:6,rand);
    for(let y=0;y<128;y++){
      const grain=metal?.21*rand():.03*rand();
      for(let x=0;x<128;x++){
        const i=128*y+x,n=i*4;
        const v=(metal?.65:.81)+grain+.13*rand()
          +(metal?.37:painted?.19:.07)*(patina[i]-.5);
        image.data[n]=image.data[n+1]=image.data[n+2]=255*v;
        image.data[n+3]=255;
      }
    }
    c.putImageData(image,0,0);
    // Brushed stock, chipped paint and soft rubber have different wear.
    if(metal)for(let i=0;i<136;i++){
      c.fillStyle=i%2?"#fff6de42":"#06192133";
      c.fillRect(rand()*128,rand()*128,6+rand()*38,1);
    }
    for(let i=0;i<(painted?34:metal?54:14);i++){
      c.fillStyle=i%3?"#21150848":"#fff8ce69";
      c.fillRect(rand()*128,rand()*128,1+rand()*(metal?9:3),1);
    }
    surface.upload();
    surface.texture.wrapU=surface.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
    surface.texture.anisotropicFilteringLevel=4;
    mat.diffuseTexture=surface.texture;
    mat.diffuseColor.copyFrom(base);
    mat.emissiveColor.copyFrom(base).scaleInPlace(metal?.41:painted?.38:.43);
    if(metal){
      TEX.polish(mat,"brushed",.74,67);
      if(key==="brass")mat.specularColor.set(.88,.53,.22);
      mat.diffuseColor.scaleInPlace(1.22);
      mat.emissiveColor.scaleInPlace(.87);
    }else if(painted)TEX.polish(mat,"enamel",key==="porcelain"?.46:.29,48);
    else{
      mat.specularColor.setAll(key==="iron"?.16:key==="rubber"?.146:.019);
      mat.specularPower=key==="rubber"?21:11;
      if(key==="rubber")mat.diffuseColor.set(.051,.063,.069);
    }
    mat.maxSimultaneousLights=6;
    if(key==="wool"){
      mat.backFaceCulling=false;mat.twoSidedLighting=true;
    }
    finishes.set(key,mat);
    return mat;
  }
  async function load(name){
    const kit=await loadCourtModel("models/props/prop_"+name+".glb",scene);
    kit.addAllToScene();
    for(const mesh of kit.meshes.slice(1)){
      const [assembly,key]=mesh.name.split("__"),id=name+"/"+assembly;
      if(!key)throw Error("Missing prop finish on "+mesh.name);
      bakeInteriorMesh(mesh);
      mesh.setEnabled(false);
      if(!sets.has(id))sets.set(id,[]);
      sets.get(id).push({mesh,key});
    }
    kit.meshes[0].dispose();
  }
  if(pause){
    for(let i=0;i<names.length;i+=2){
      await Promise.all(names.slice(i,i+2).map(load));
      await pause();
    }
  }else await Promise.all(names.map(load));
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
