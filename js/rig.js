// Share the filtered GLB bytes across room changes.
let visitorSource;
function selectClips(names,overrides){
  const selected={};
  for(const state of ["idle","walk","jog"]){
    const exact=overrides[state];
    const match=state==="jog"?/jog|run/i:new RegExp(state,"i");
    const candidates=names.filter(n=>match.test(n));
    // Prefer a plain loop over prop, posture or gesture variants.
    const rank=n=>n.length+(match.test(n.split(/[_ .-]/)[0])?0:1000)+
      (/^[a-z]+[_ .-](fwd[_ .-])?loop$/i.test(n)?0:50);
    selected[state]=exact?names.find(n=>n.toLowerCase()===exact.toLowerCase()):
      candidates.sort((a,b)=>rank(a)-rank(b))[0];
    if(!selected[state])throw Error("Missing "+state+" clip "+(exact||""));
  }
  return selected;
}
let localCast,guestSource;
async function sourceRig(guest){
  const url=guest?.url??PLAYER_RIG.url;
  let src;
  if(location.protocol==="file:"){
    await (localCast??=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="js/rig-data.js";
      script.onload=resolve;
      script.onerror=()=>reject(Error("Missing embedded cast"));
      document.body.appendChild(script);
    }));
    src=Uint8Array.from(atob(window.LOCAL_CAST[url]),c=>c.charCodeAt(0));
  }else{
    const response=await fetch(url);
    if(!response.ok)throw Error(url+" HTTP "+response.status);
    src=new Uint8Array(await response.arrayBuffer());
  }
  const view=new DataView(src.buffer);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(8,true)!==src.length)throw Error("Invalid "+url);
  const length=view.getUint32(12,true),header=src.subarray(20,20+length);
  const asset=JSON.parse(new TextDecoder().decode(header));
  const names=asset.animations.map(a=>a.name);
  const clips=guest?{sit:guest.clip}:selectClips(names,PLAYER_RIG.clips);
  console.info(url,names,clips);
  // Preserve the original GLB on disk. Only import the selected tracks and
  // the hand-painted colour map, without the pack's metal and normal maps.
  const texture=asset.materials[0].pbrMetallicRoughness.baseColorTexture.index;
  const image=asset.images[asset.textures[texture].source];
  const data=asset.bufferViews[image.bufferView],start=28+length+(data.byteOffset||0);
  let raw="";
  for(let i=0;i<data.byteLength;i+=16384){
    raw+=String.fromCharCode(...src.subarray(start+i,start+Math.min(data.byteLength,i+16384)));
  }
  const albedo="data:"+image.mimeType+";base64,"+btoa(raw);
  asset.animations=asset.animations.filter(a=>Object.values(clips).includes(a.name));
  asset.materials=[{}];
  delete asset.images;delete asset.textures;delete asset.samplers;
  header.fill(32);
  header.set(new TextEncoder().encode(JSON.stringify(asset)));
  return {src,albedo,clips};
}

async function instantiate(scene,source,parent,height,material){
  const {src,clips,albedo}=await source;
  if(scene.isDisposed)return;
  const container=await B.SceneLoader.LoadAssetContainerAsync("",src,scene,undefined,".glb");
  if(scene.isDisposed){container.dispose();return}
  try{
    for(const group of container.animationGroups)group.stop();
    const root=container.meshes[0],parts=container.meshes.filter(m=>m.getTotalVertices());
    if(!parts.length||!parts.every(m=>m.skeleton))throw Error("Missing skinned geometry");
    const {min,max}=root.getHierarchyBoundingVectors(true);
    const scale=height/(max.y-min.y);
    if(!(scale>0&&Number.isFinite(scale)))throw Error("Invalid bounds");
    const map=new B.Texture(albedo,scene,true,false,B.Texture.NEAREST_SAMPLINGMODE);
    map.anisotropicFilteringLevel=1;
    map._dwKeep=true; // Preserve nearest sampling through the PS1 scene hook.
    map.updateSamplingMode(B.Texture.NEAREST_SAMPLINGMODE);
    material.diffuseTexture=map;
    material.ambientColor=B.Color3.Black();
    material.specularColor=B.Color3.Black();
    material.backFaceCulling=false;
    for(const part of parts){
      part.material=material;
      const tint=new Float32Array(part.getTotalVertices()*4);
      for(let i=0;i<tint.length;i+=4)tint.set([.84,.91,.96,1],i);
      part.setVerticesData("color",tint);
      part.receiveShadows=true;
      part.isPickable=false;
    }
    container.addAllToScene();
    const mount=new B.TransformNode("castMount",scene);
    mount.parent=parent;
    mount.scaling.setAll(scale);
    mount.position.y=-min.y*scale;
    mount.rotation.y=Math.PI;
    root.parent=mount;
    return {container,mount,clips,parts};
  }catch(error){container.dispose();throw error}
}

// Track the actual shoes in local bone space for grounding and shadows.
function shoePoints(mesh){
  const vertices=mesh.getVerticesData("position");
  const joints=mesh.getVerticesData("matricesIndices"),weights=mesh.getVerticesData("matricesWeights");
  const bones=new Map(mesh.skeleton.bones.map(b=>[b.getIndex(),b]));
  const soles=[];
  for(let i=0;i<vertices.length/3;i++){
    if(vertices[3*i+1]>.095)continue;
    const links=[];
    for(let k=4*i;k<4*i+4;k++){
      if(!weights[k])continue;
      const bone=bones.get(joints[k]);
      const point=V.TransformCoordinates(V.FromArray(vertices,3*i),bone.getAbsoluteInverseBindMatrix());
      links.push({node:bone.getTransformNode(),point,weight:weights[k]});
    }
    soles.push({side:vertices[3*i]>0?1:0,links});
  }
  if(!soles.length)throw Error("Missing sole geometry");
  return soles;
}
function controller(g,groups,clips,mount,soles){
  const states=["idle","walk","jog"];
  const loops=states.map(state=>groups.find(a=>a.name===clips[state]));
  // Sample Babylon's imported tracks on a shared distance clock. Don't run
  // scene-time playback in parallel, especially while paused or turning.
  const tracks=[];
  for(const {target,animation} of loops[0].targetedAnimations){
    const key=animation.targetProperty;
    const curves=loops.map(loop=>loop.targetedAnimations.find(t=>
      t.target===target&&t.animation.targetProperty===key)?.animation);
    if(curves.some(a=>!a))throw Error("Incompatible track "+target.name+"."+key);
    tracks.push({value:target[key],curves,rotation:key==="rotationQuaternion"});
  }
  const matrices=new Map();
  const counts=[0,0];
  for(const {side,links} of soles){
    counts[side]++;
    for(const link of links)matrices.set(link.node,null);
  }
  let cycle=-.25,idle=0;
  const weights=[1,0,0];
  const contacts=[new V(),new V()];
  function pose(){
    const phases=[idle,cycle+PLAYER_RIG.walk.contact,cycle+PLAYER_RIG.jog.contact];
    const frames=loops.map((loop,i)=>{
      const phase=phases[i];
      return loop.from+(phase-Math.floor(phase))*(loop.to-loop.from);
    });
    for(const {value,curves,rotation} of tracks){
      let total=0;
      for(let i=0;i<3;i++){
        const w=weights[i];
        if(w<=0)continue;
        const sample=curves[i].evaluate(frames[i]);
        total+=w;
        if(total===w)value.copyFrom(sample);
        else if(rotation)B.Quaternion.SlerpToRef(value,sample,w/total,value);
        else V.LerpToRef(value,sample,w/total,value);
      }
    }
    let low=Infinity;
    for(const node of matrices.keys())matrices.set(node,node.computeWorldMatrix(true).m);
    for(const p of contacts)p.set(0,Infinity,0);
    for(const {side,links} of soles){
      const p=contacts[side];
      let y=0;
      for(const {node,point,weight} of links){
        const m=matrices.get(node);
        p.x+=(point.x*m[0]+point.y*m[4]+point.z*m[8]+m[12]-g.player.position.x)*weight/counts[side];
        p.z+=(point.x*m[2]+point.y*m[6]+point.z*m[10]+m[14]-g.player.position.z)*weight/counts[side];
        y+=(point.x*m[1]+point.y*m[5]+point.z*m[9]+m[13])*weight;
      }
      p.y=Math.min(p.y,y);
      low=Math.min(low,y);
    }
    const flight=Math.max(0,-Math.cos((cycle-.15)*4*Math.PI));
    const offset=.039*weights[2]*flight*flight-low;
    mount.position.y+=offset;
    for(const p of contacts)p.y+=offset;
  }
  pose();
  function smooth(v){
    const t=Math.max(0,Math.min(1,v));
    return t*t*(3-2*t);
  }
  return {weights,clips,contacts,get state(){
    return states[weights.indexOf(Math.max(...weights))];
  },advance(dt,distance,speed,jogHeld){
    // Blend by actual travel, including short thumb drags, wall slides
    // and braking. State labels only report the dominant track.
    const moving=smooth((speed-.025)/.82);
    const running=jogHeld?smooth((speed-1.36)/1.13):0;
    const factor=1-Math.exp(-4*dt/PLAYER_RIG.fade);
    weights[0]+=(1-moving-weights[0])*factor;
    weights[2]+=(moving*running-weights[2])*factor;
    weights[1]=Math.max(0,1-weights[0]-weights[2]);
    const metres=PLAYER_RIG.walk.metres*(1-weights[2])+PLAYER_RIG.jog.metres*weights[2];
    const before=Math.floor(cycle*2);
    cycle+=distance/metres;
    idle+=dt*loops[0].targetedAnimations[0].animation.framePerSecond/(loops[0].to-loops[0].from);
    if(Math.floor(cycle*2)!==before&&speed>.2)SOUND.step(g.room.step);
    g.stride=Math.cos(cycle*Math.PI*2)*g.swing*metres*.23;
    pose();
  }};
}
async function loadVisitor(g,scene,fallback){
  let model;
  const matte=new B.StandardMaterial("half zip",scene);
  try{
    model=await instantiate(scene,visitorSource??=sourceRig(),g.player,PLAYER_RIG.height,matte);
    if(!model)return;
    const {container,mount,clips,parts}=model;
    g.rig=controller(g,container.animationGroups,clips,mount,shoePoints(parts[0]));
    g.inks.person=matte;
    fallback.dispose();
    g.pose=null;
  }catch(error){
    model?.container.dispose();
    model?.mount.dispose();
    matte.dispose();
    if(!scene.isDisposed)console.warn("Visitor GLB failed, retaining procedural visitor:",String(error).slice(-180));
  }
}
async function loadGuest(g,scene){
  const guest=g.room.guest;
  if(!guest)return;
  const seat=new B.TransformNode("waiting",scene);
  seat.position.set(guest.at[0],0,guest.at[1]);
  const matte=new B.StandardMaterial("cardigan",scene);
  matte.diffuseColor.set(.57,.59,.60);
  matte.emissiveColor.setAll(.105);
  try{
    const model=await instantiate(scene,guestSource??=sourceRig(guest),seat,guest.height,matte);
    if(!model)return;
    const loop=model.container.animationGroups[0];
    const fps=loop.targetedAnimations[0].animation.framePerSecond;
    g.guest=time=>{
      const frame=loop.from+(options.motion?time*fps%(loop.to-loop.from):0);
      for(const {target,animation} of loop.targetedAnimations){
        target[animation.targetProperty].copyFrom(animation.evaluate(frame));
      }
    };
    g.guest(0);
  }catch(error){
    seat.dispose();matte.dispose();
    if(!scene.isDisposed)console.warn("Waiting room figure unavailable",String(error).slice(-180));
  }
}
