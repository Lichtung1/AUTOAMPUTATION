// MO-06 moves from the desk to key items and temporarily into the reader.
// The heads run on the same clock as the cartridge.
const cycle={formed:10.75,brake:11,stop:14.5,present:18.45,end:20};

async function continuityReader(g,root,mount,wall){
  const scene=g.scene,asset=await loadCourtModel("models/props/prop_continuity.glb",scene);
  asset.addAllToScene();
  const [deck,...parts]=asset.meshes;
  deck.parent=root;
  deck.rotationQuaternion=B.Quaternion.Identity();
  deck.scaling.set(1,1,-1);
  const front=4.62;
  deck.position.set(0,0,front);
  // One synchronized Blender action. The player owns the loose key after release.
  const [clip]=asset.animationGroups;
  clip.stop();
  for(const track of [...clip.targetedAnimations]){
    if(track.target.name==="Key06")clip.removeTargetedAnimation(track.animation);
  }
  clip.start(false);
  clip.pause();
  const tray=scene.getMeshByName("U2_Tray");
  const finalFrame=clip.to;
  let lastFrame=-1;
  const keyBody=new B.TransformNode("Entry interlock",scene);
  keyBody.parent=root;
  keyBody.scaling.z=-1;
  keyBody.rotationQuaternion=B.Quaternion.Identity();
  keyBody.setEnabled(false);
  const grip=new B.TransformNode("MO-06",scene);
  // Keep the cartridge available when the courtyard is disabled in triage.
  const anchor=new B.TransformNode("Media origin",scene);
  anchor.position.copyFrom(root.position);
  anchor.rotation.copyFrom(root.rotation);
  grip.parent=anchor;
  const cartridge=new B.TransformNode("Cartridge shell",scene);
  cartridge.parent=grip;
  cartridge.scaling.z=-1;
  const slotAngle=-.14; // Matches the sloped casting in blender/continuity.py
  let updateMeter;
  // Rest the lower rear edge on the first keypad row, leaning into the switch bank.
  const desk=new V(-.98,1.118,front+.077);
  const roomPoint=p=>V.TransformCoordinates(p,root.computeWorldMatrix(true));
  g.cardTarget=roomPoint(desk);
  g.keyTarget=roomPoint(new V(.475,1.28,front-.028));
  const deskTilt=B.Quaternion.FromEulerAngles(.78,0,0);
  grip.position.copyFrom(desk);
  grip.rotationQuaternion=deskTilt.clone();
  const media=[],keyParts=[],lamps=[];
  let memo,optical,tube,contacts;
  // Blend after the texture lookup so even black knurling goes white.
  // Restrict the effect to the restored object, preserving fog and dithering.
  let heat=0;
  const shaders=B.Effect.ShadersStore;
  // Keep the darkest powder coat above the film pass's black threshold.
  const fogStart="#ifdef FOG\n       color.rgb=mix";
  shaders.instrumentPixelShader=shaders.courtPixelShader.replace(fogStart,
    "color.rgb=sqrt(color.rgb*color.rgb+vec3(.007,.009,.011));\n"+fogStart);
  shaders.interlockPixelShader=shaders.instrumentPixelShader
    .replace(/void\s+main\s*\(/,"uniform float returnHeat;\n$&")
    .replace(fogStart,`color.rgb=mix(color.rgb,
        mix(vec3(1.35,.72,.29),vec3(1.6),smoothstep(.25,.93,returnHeat)),returnHeat);
     #ifdef FOG
       color.rgb=mix`);
  const body=new B.StandardMaterial("Satin enamel",scene);
  body.customShaderNameResolve=wall.customShaderNameResolve;
  body.specularColor.setAll(.075);
  body.specularPower=28;
  body.maxSimultaneousLights=6;
  body.emissiveColor.set(.16,.19,.21);
  for(const piece of parts){
    const name=piece.name,loose=name.startsWith("MO_");
    if(name==="U1_CRT"){
      // The live raster occupies the entire texture. The master uses atlas tile 10.
      const uv=piece.getVerticesData(B.VertexBuffer.UVKind);
      for(let i=0;i<uv.length;i++)uv[i]=(uv[i]*4-2.006)/.988;
      piece.setVerticesData(B.VertexBuffer.UVKind,uv);
      tube=mount(piece,piece.material,deck);
      continue;
    }
    if(name==="U1_Meter"){
      const uv=piece.getVerticesData(B.VertexBuffer.UVKind);
      for(let i=0;i<uv.length;i++)uv[i]=(uv[i]*4-(i%2?3.006:.006))/.988;
      piece.setVerticesData(B.VertexBuffer.UVKind,uv);
      updateMeter=readMeter(scene,mount(piece,new B.StandardMaterial("Read level",scene),deck));
      updateMeter(-1);
      continue;
    }
    if(name==="U2_Hatch"||name==="U1_Smoke"){
      const pane=new B.StandardMaterial(name,scene);
      pane.diffuseColor.set(.14,.18,.19);
      pane.specularColor.setAll(.22);
      pane.alpha=.115;
      mount(piece,pane,deck);
      continue;
    }
    const keyPiece=name==="Key06";
    const lit=/Contacts|Jaw|Register|Index|Guides|Play/.test(name);
    const mat=loose||keyPiece||lit?new B.StandardMaterial(name,scene):body;
    mat.customShaderNameResolve=loose?wall.customShaderNameResolve:()=>({vertex:"default",fragment:"instrument"});
    mat.diffuseTexture=piece.material.albedoTexture;
    // Retain crisp close-ups and blend neighbouring mip levels at a distance.
    mat.diffuseTexture.updateSamplingMode(loose?B.Texture.NEAREST_SAMPLINGMODE:B.Texture.NEAREST_NEAREST_MIPLINEAR);
    mat.diffuseTexture.anisotropicFilteringLevel=1;
    if(!loose)mat.diffuseTexture.level=1.32;
    mat.specularColor.setAll(keyPiece ? .19:.075);
    mat.specularPower=28;
    mat.maxSimultaneousLights=6;
    if(name==="U2_Contacts")contacts=mat;
    else if(lit)lamps.push(mat);
    if(keyPiece){
      piece.position.setAll(0);
      mat.customShaderNameResolve=(name,uniforms)=>{
        uniforms.push("returnHeat");
        return {vertex:"default",fragment:"interlock"};
      };
      mat.onBindObservable.add(()=>mat.getEffect().setFloat("returnHeat",heat));
      keyParts.push(mount(piece,mat,keyBody));
      continue;
    }
    if(loose){
      piece.position.setAll(0);
      piece.rotationQuaternion=B.Quaternion.Identity();
      if(!/Index|Service|Memo/.test(name))mat.diffuseTexture.level=name==="MO_Optical"?1.12:1.24;
      media.push(piece);
      if(name==="MO_Memo")memo=piece;
      if(name==="MO_Optical")optical=mat.diffuseTexture;
    }
    mount(piece,mat,loose?cartridge:deck);
    if(loose)piece.layerMask=15;
  }
  // The desk task lamp also follows the held item in the inventory view.
  const task=new B.PointLight("MO inspection",g.cardTarget.clone(),scene);
  task.includedOnlyMeshes=media;
  task.diffuse.set(.96,1,.98);
  task.specular.set(.36,.41,.43);
  task.range=1.18;
  const inspect=$("#inspectMO"),viewer=$("#mediaView"),flip=$("#flipMO");
  const keep=$("#keepMO"),close=$("#dockMO"),status=$("#itemStatus");
  const door=entrySocket(g);
  const next=$("#nextItem");
  const hasKey=()=>g.keyItems.has("Key06");
  const hasDisc=()=>g.keyItems.has("MO-06");
  const key=touchPrompt.matches?"":"[I] ";
  inspect.textContent=key+"KEY ITEMS  /  01";
  if(!touchPrompt.matches){
    flip.textContent="[F] FLIP";
    keep.textContent="[E] KEEP";
  }
  let drag,yaw=0,pitch=0,target=0,tilt=0,raised=0,holding=false,last=g.time;
  let inventory=false,read=false,showKey=false;
  function describe(){
    $("#itemName").textContent=showKey?"KEY 06":"MO–06";
    $("#itemDesc").textContent=showKey?"Main door key · A-381":"Key record · A-381";
    $("#itemType").textContent=inventory?"KEY ITEMS  "+(showKey?"02":"01"):showKey?"EAST TRAY":"DESK  /  01";
    status.textContent=showKey?"Chip matches record. Fit at main entrance.":!inventory?"Check the back":
      g.fitTime!==undefined?"Key installed":hasKey()?"Key in inventory":g.online===2?"Key in East tray":g.online?"Use at East reader":"Power on at West";
    viewer.setAttribute("aria-label",showKey?"Inspect main door key":"Inspect MO–06");
    next.hidden=!inventory||!hasKey();
    next.textContent=key.replace("I","N")+(showKey?"VIEW DISC":"VIEW KEY");
  }
  function changeItem(){
    if(next.hidden||!holding)return;
    showKey=!showKey;
    yaw=target=pitch=tilt=0;
    describe();
  }
  next.onclick=changeItem;
  function open(take=false){
    if(g.inspecting||g.menu||g.transition||g.terminal||g.discSlot)return;
    inventory=hasDisc()&&!take;
    showKey=take||hasKey();
    if(!inventory&&interaction(g)!==(take?"take":"pickup"))return;
    release();
    g.velocity.setAll(0);
    g.inspecting=holding=true;
    read=inventory||showKey;
    target=-.12;tilt=.045;
    inspect.hidden=lockPrompt.hidden=true;
    viewer.hidden=false;
    keep.hidden=inventory;
    close.textContent=inventory?"CLOSE":"PUT DOWN";
    describe();
    flip.focus({preventScroll:true});
  }
  g.inspectDisc=open;
  inspect.onclick=()=>open();
  function turnOver(){
    if(!holding)return;
    target=(Math.round(target/Math.PI)+1)*Math.PI;
    tilt=0;
  }
  function putAway(){
    if(!holding)return;
    drag=null;
    target=Math.round(yaw/(2*Math.PI))*2*Math.PI;
    tilt=0;
    holding=false;
    viewer.hidden=true;
    release();
  }
  function collect(){
    if(inventory||!holding)return;
    g.keyItems.add(showKey?"Key06":"MO-06");
    putAway();
  }
  flip.onclick=turnOver;
  keep.onclick=collect;
  close.onclick=putAway;
  viewer.onpointerdown=e=>{
    if(e.target!==viewer||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    viewer.setPointerCapture(e.pointerId);
  };
  viewer.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    target=drag.yaw+(e.clientX-drag.x)*5/innerHeight;
    tilt=clamp(drag.pitch-(e.clientY-drag.y)*3/innerHeight,-1.42,1.42);
  };
  viewer.onlostpointercapture=viewer.onpointerup=viewer.onpointercancel=()=>{drag=null};
  addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||g.menu)return;
    if(!g.inspecting){
      if(e.code==="KeyI"&&!inspect.hidden&&!e.repeat)open();
      return;
    }
    if(e.code==="Tab"||e.code==="Enter"||e.code==="Space")return;
    e.stopImmediatePropagation();e.preventDefault();
    if(!holding)return;
    if(e.code==="ArrowLeft")target-=.20;
    if(e.code==="ArrowRight")target+=.20;
    if(e.code==="ArrowUp")tilt=clamp(tilt-.16,-1.42,1.42);
    if(e.code==="ArrowDown")tilt=clamp(tilt+.16,-1.42,1.42);
    if(e.repeat)return;
    if(e.code==="KeyN")changeItem();
    if(e.code==="KeyF")turnOver();
    if(e.code==="KeyE"&&!inventory)collect();
    if(e.code==="Escape"||e.code==="KeyI"||(inventory&&e.code==="KeyE"))putAway();
  },true);

  g.updateReader=age=>{
    const loaded=age>=0&&age<cycle.end;
    const fitting=g.time-(g.fitTime??Infinity);
    g.playback=loaded||(fitting>=0&&fitting<4.4);
    updateMeter(loaded&&age>=2.25&&age<7 ? age-2.25 : -1);
    const count=key+"KEY ITEMS  /  "+(hasKey()?"02":"01");
    if(inspect.textContent!==count)inspect.textContent=count;
    if(loaded){
      frameReader(g,age);
      lockPrompt.hidden=true;
    }
    // Reveal the rigid part behind the closed heads, then present it on the tray.
    const frame=finalFrame*clamp(age/cycle.end,0,1);
    if(frame!==lastFrame){
      clip.goToFrame(frame);
      lastFrame=frame;
    }
    const trayZ=front-tray.position.z;
    const examining=g.inspecting&&showKey;
    const installed=fitting>=0;
    keyBody.setEnabled(examining||installed||(!hasKey()&&age>=cycle.formed));
    keyBody.parent=examining?grip:installed?door.mount:root;
    if(examining){
      keyBody.position.setAll(0);
      keyBody.rotationQuaternion.copyFrom(B.Quaternion.FromEulerAngles(.09,-.56,0));
    }else if(installed){
      const lift=ease((fitting-.18)/.66),seat=ease((fitting-.91)/.92);
      const turn=ease((fitting-1.87)/.62),lock=ease((fitting-2.49)/.22);

      keyBody.position.set(-.08*(1-lift),-.78*(1-lift),-.46+.49*seat+.064*lock);
      door.update(keyBody.position.z,turn,lock);
      keyBody.rotationQuaternion.copyFrom(B.Quaternion.RotationAxis(new V(0,0,1),Math.PI/2*turn)
        .multiply(B.Quaternion.FromEulerAngles(.24*(1-lift),-Math.PI/2,0)));
      if(fitting<4.4){
        const t=ease(fitting/.61)*ease((4.4-fitting)/.65);
        const cam=g.camera;
        const close=ease((fitting-.68)/1.1);
        // Pull back far enough to see both leaves pass behind the fixed pier.
        const wide=ease((fitting-2.54)/1.05);
        const detail=new V(door.mount.position.x-.46+.29*close,1.68,door.mount.position.z-1.25+.31*close);
        const eye=V.Lerp(detail,new V(1.18,1.77,-16.25),wide);
        cam.position.copyFrom(V.Lerp(cam.position,eye,t));
        const delta=(.47-.27*close)*(1-wide)-cam.rotation.y;
        cam.rotation.y+=t*Math.atan2(Math.sin(delta),Math.cos(delta));
        cam.rotation.x+=t*(.15-.13*wide-cam.rotation.x);
      }
    }else{
      keyBody.position.set(.475,1.28,trayZ);
      keyBody.rotationQuaternion.set(0,0,0,1);
    }
    for(const mesh of keyParts)mesh.renderingGroupId=examining?1:0;
    inspect.hidden=!!g.discSlot||!hasDisc()||g.inspecting||g.menu||g.transition||g.terminal||g.playback;
    const dt=Math.min(.1,g.time-last);
    last=g.time;
    const power=ease((age-7)/2)*ease((cycle.stop+1-age)/2);
    for(const mat of lamps)mat.emissiveColor.set(.37+.46*power,.33+.19*power,.29+.03*power).scaleInPlace(g.online?1:.45);
    // The engraved record lights first. At alignment the charge transfers
    // to the whole interlock. Heat follows the rotor speed until it stops.
    const transfer=returnPulse(age);
    heat=loaded&&age>=cycle.formed?clamp((cycle.stop-age)/(cycle.stop-cycle.brake),0,1):0;
    contacts.emissiveColor.set(1,.85,.64).scaleInPlace(g.online ? .37+.58*power+1.55*transfer:.09);
    for(const mesh of keyParts)mesh.material.emissiveColor.set(.48+2*transfer,.44+1.44*transfer,.39+.73*transfer);
    const rate=1-Math.exp(-dt*16);
    yaw+=(target-yaw)*rate;
    pitch+=(tilt-pitch)*rate;
    raised=clamp(raised+dt*(holding?2.1:-2.65),0,1);
    const t=ease(raised);
    const owned=hasDisc();
    grip.parent=g.discSlot||anchor;
    grip.setEnabled(!!g.discSlot||g.inspecting||loaded||(!owned&&g.id==="exterior"));
    cartridge.setEnabled(!examining);
    memo.setEnabled(!owned||g.inspecting);
    if(g.discSlot){
      const t=ease((g.time-g.discSlot.loadedAt-.24)/.57);
      // Spring release, roller stop, then withdraw clear of the rails before tilting.
      const age=g.discSlot.ejectAt===null?-1:g.time-g.discSlot.ejectAt;
      const kick=ease((age-.21)/.085),feed=ease((age-.295)/.265);
      const pull=ease((age-.68)/.29),stow=ease((age-.835)/.26);
      grip.position.set(.05*stow,.01*(1-t)+.018*pull-.45*stow,
        -.226+.293*t-.032*kick-.113*feed-.252*pull);
      const tiltIn=.29*(1-ease(t/.32));
      grip.rotationQuaternion.copyFrom(B.Quaternion.FromEulerAngles(
        Math.PI/2-tiltIn-.32*stow,.12*stow,-.08*stow));
      grip.setEnabled(age<1.095);
    }else if(g.inspecting){
      const c=g.camera,rot=B.Quaternion.FromEulerAngles(c.rotation.x,c.rotation.y-Math.PI/2,0);
      const local=new V(-c.position.z-27,c.position.y+.34,c.position.x-15);
      const reach=(showKey ? .36 : .151)/Math.tan(c.fov/2);
      const eye=local.add(new V(0,.002,reach).applyRotationQuaternion(rot));
      const stowed=inventory||(showKey?hasKey():owned);
      const start=stowed?eye.add(new V(0,showKey?-.76:-.36,0).applyRotationQuaternion(rot)):
        showKey?new V(.475,1.28,front-.028):desk;
      grip.position.copyFrom(V.Lerp(start,eye,t));
      if(!stowed&&!showKey)grip.position.y+=.14*Math.sin(Math.PI*t);
      const orientation=rot.multiply(B.Quaternion.FromEulerAngles(pitch,yaw,0));
      grip.rotationQuaternion.copyFrom(B.Quaternion.Slerp(stowed?rot:showKey?B.Quaternion.Identity():deskTilt,orientation,t));
      if(!read&&holding&&raised>.95&&Math.cos(yaw)*Math.cos(pitch)<-.78){
        read=true;
        keep.hidden=false;
        status.textContent="Keep for East reader";
      }
      if(!holding&&raised===0){
        g.inspecting=false;
        target=tilt=yaw=pitch=0;
      }
    }else if(loaded){
      // Level off outside the lip, then follow the inclined bed under the glass.
      const phase=Math.min(age,(cycle.end-age)*1.24);
      const raise=ease((phase-.54)/.52),seat=ease((phase-1.08)/.81);
      const travel=.264*(1-seat);
      grip.position.set(-1.44,.969+travel*Math.sin(slotAngle)-.39*(1-raise),
        front-travel*Math.cos(slotAngle)-.06*(1-raise));
      grip.rotationQuaternion.copyFrom(B.Quaternion.FromEulerAngles(Math.PI/2+slotAngle-.33*(1-raise),0,0));
      grip.setEnabled(phase>.54);
    }else if(!owned){
      grip.position.copyFrom(desk);
      grip.rotationQuaternion.copyFrom(deskTilt);
    }
    task.position.copyFrom(g.cardTarget);
    task.position.y+=.41;
    task.position.x-=.32;
    task.position.z+=.12;
    if(loaded)task.position.z+=.46;
    if(g.inspecting)task.position.copyFrom(V.Lerp(task.position,g.camera.position,t));
    task.intensity=g.inspecting?1.45:loaded?1.35:1.12;
    for(const piece of media){
      piece.renderingGroupId=g.inspecting?1:0;
      const mat=piece.material;
      const print=/Index|Service|Memo/.test(mat.name);
      const lift=/Resin|Steel|Optical/.test(mat.name) ? .29 : 0;
      mat.emissiveColor.setAll((print ? .68 : .29)+t*((print ? .15 : .43)+lift));
    }
    const spin=g.online&&loaded?clamp(age-1.89,0,16.61):0;
    optical.wAng=spin*.83+.32*Math.sin(yaw)+.35*pitch;
  };
  return tube;
}

// Two segmented read channels, updated at meter speed only during transfer.
function readMeter(scene,mesh){
  const tex=new B.DynamicTexture("MO tracks",{width:64,height:256},scene,false,B.Texture.NEAREST_SAMPLINGMODE);
  const c=tex.getContext(),mat=mesh.material;
  mat.emissiveTexture=tex;
  mat.disableLighting=true;
  let last;
  return age=>{
    const frame=Math.floor(age*14);
    if(frame===last)return;
    last=frame;
    c.fillStyle="#10181a";c.fillRect(0,0,64,256);
    for(let k=0;k<2;k++){
      const level=age<0?0:Math.round((11+4*Math.sin(13*age+k)+3*Math.sin(21*age+3*k))*ease(age/.24)*ease((4.75-age)/.48));
      for(let j=0;j<18;j++){
        c.fillStyle=j>=level?"#343e3e":j>=16?"#cf5330":j>=12?"#ffb954":"#9cd7c2";
        c.fillRect(6+k*29,218-j*12,22,8);
      }
    }
    c.fillStyle="#c0bfa4";c.font="bold 20px monospace";c.fillText("A",11,249);c.fillText("B",40,249);
    tex.update(false);
  };
}

function returnPulse(age){
  return ease((age-cycle.formed+.32)/.32)*ease((cycle.formed+.72-age)/.72);
}

// Give the record and its physical result separate beats in the same room.
function frameReader(g,age){
  const c=g.camera;
  const enter=ease(age/.85)*ease((cycle.end-age)/.95);
  const read=ease((age-3.04)/1.22),lift=ease((age-7.95)/1.35);
  // Follow the exposed label as the platter travels under the glass.
  const feed=ease((age-1.42)/.86);
  const inlet=V.Lerp(new V(19.03,1.29,-25.59),new V(19.17,1.38,-25.65),feed);
  const reader=V.Lerp(inlet,new V(19.08,1.17,-25.76),read);
  const rotor=V.Lerp(new V(16.99,1.13,-27.475),new V(18.81,1.03,-27.475),ease((age-9.12)/1.43));
  const release=ease((age-15.4)/2.6);
  rotor.x-=.22*release;
  rotor.y+=.18*release;
  const eye=V.Lerp(reader,rotor,lift);
  c.position.copyFrom(V.Lerp(c.position,eye,enter));
  const yaw=Math.PI/2-c.rotation.y;
  c.rotation.y+=enter*Math.atan2(Math.sin(yaw),Math.cos(yaw));
  c.rotation.x+=enter*(.84+.155*feed-.945*read+.042*lift+.19*release-c.rotation.x);
}

// Axial sections advance from the rear spindle through the contact face.
function interlockDisplay(g,c){
  const age=g.time-g.syncTime,ready=age>=cycle.present;
  const installed=g.fitTime!==undefined,carried=g.keyItems.has("Key06");
  const slice=age<0?1:ease((age-2.5)/4.2);
  const blue="#eda447",white="#ffe0a0",dark="#322310";
  const field=c.createRadialGradient(164,114,14,164,114,198);
  field.addColorStop(0,"#513819");field.addColorStop(1,"#120f09");
  c.fillStyle=field;c.fillRect(0,0,336,256);
  // The data plate stays with the record across all phases.
  c.fillStyle="#20190d";c.fillRect(248,0,88,256);
  c.textAlign="left";c.font="17px 'Service Narrow',sans-serif";
  for(const [i,line] of ["ARCHIVE","A–381","VAR 0.000","EDGE",ready?"MATCH":"CHIPPED","MASS","1.84 KG","STATE",ready?"SOLID":"STORED"].entries()){
    c.fillStyle=[1,4,6,8].includes(i)?"#ffd08a":blue;
    c.fillText(line,255,22+i*26,78);
  }
  c.strokeStyle="#e8bb712a";c.lineWidth=1;
  for(let i=8;i<256;i+=16){
    c.beginPath();c.moveTo(i,36);c.lineTo(i,191);
    c.moveTo(7,i);c.lineTo(249,i);c.stroke();
  }
  c.textAlign="center";c.font="16px 'Service Narrow',sans-serif";
  c.fillStyle=blue;c.fillText("SERIES 4 MATERIAL CONTINUITY SYSTEM",124,15,225);
  c.font="20px 'Service Narrow',sans-serif";
  c.fillStyle=white;c.fillText("MO-06 // ENTRY INTERLOCK",128,35,230);
  c.save();c.translate(128,116);
  function ring(r,w,col){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  ring(73,1,blue);
  for(let i=0;i<48;i++){
    c.fillStyle=i%4?"#946235":white;
    c.fillRect(76,-1,i%4?3:8,2);c.rotate(Math.PI/24);
  }
  const radius=41+23*ease((slice-.25)/.32);
  ring(radius,5,blue);ring(radius-6,2,white);
  if(slice>.46){
    c.save();c.rotate(-.9);c.fillStyle=white;c.fillRect(54,-9,21,18);c.restore();
  }
  ring(15,2,blue);
  for(let i=0;i<3;i++){
    c.save();c.translate(0,-17-18*slice);
    ring(10,6,dark);ring(10,3,white);ring(5,4,blue);
    c.restore();c.rotate(Math.PI*2/3);
  }
  c.strokeStyle="#f6c985";c.lineWidth=2;
  c.beginPath();c.moveTo(-radius,-10);c.lineTo(-44,-6);c.lineTo(-39,-10);
  c.lineTo(-31,0);c.lineTo(-22,1);c.lineTo(-19,7);c.stroke();
  c.restore();
  if(age>=0&&!ready){
    c.fillStyle="#f6dfaa";c.fillRect(22,41+slice*141,212,2);
  }
  c.fillStyle=white;
  if(age>=0&&age<5.85){
    c.fillText("MAIN DOOR KEY DIGITIZED",126,214);
    c.fillStyle="#ffce82";c.fillText("STORED ON MO–06",126,240);
  }else{
    c.fillText(installed?"KEY INSTALLED":carried?"KEY COLLECTED":ready?"KEY RESTORED":age>=0?"ALIGNING CONTACTS":"DIGITAL RECORD",128,214);
    c.fillStyle="#ffce82";
    c.fillText(installed?"ENTRY RELEASED":carried?"FIT AT MAIN DOOR":ready?"TAKE FROM TRAY":
      age>=0?"MAIN DOOR KEY":g.keyItems.has("MO-06")?"LOAD  MO–06":"MO–06 ON DESK",128,240);
  }
  c.fillStyle="#190c0730";
  for(let y=1;y<256;y+=3)c.fillRect(0,y,336,1);
}

// Nested machined rings leave a deep bore open at the fixed right pier.
// The key and the inner collar share a quarter-turn and final axial detent.
function entrySocket(g){
  const scene=g.scene,mount=new B.TransformNode("Main entry socket",scene);
  mount.position.set(2.83,1.55,-13.31);
  function fit(mesh,mat){
    mesh.material=mat;mesh.receiveShadows=true;
    mesh.parent=mount;
    mesh.layerMask=1;
    mesh.isPickable=false;
    g.streetMeshes.push(mesh);
    return mesh;
  }
  function finish(name,tint){
    const m=new B.StandardMaterial(name,scene);
    m.diffuseColor=B.Color3.FromHexString(tint);
    m.emissiveColor=m.diffuseColor.scale(.15);
    m.specularColor.setAll(.16);
    return m;
  }
  const steel=finish("Keyway steel","#869590"),dark=finish("Insulator","#384145");
  const copper=finish("Bus contact","#bf7441");
  function bezel(mat,profile){
    const shape=profile.map(([r,d])=>new V(r,d,0));
    const m=fit(B.MeshBuilder.CreateLathe("Keyway lip",{shape,tessellation:32,
      cap:B.Mesh.NO_CAP,sideOrientation:B.Mesh.DOUBLESIDE},scene),mat);
    m.rotation.x=-Math.PI/2;
    return m;
  }
  bezel(dark,[[.31,0],[.31,.03],[.29,.053],[.122,.053],[.122,0]]);
  bezel(steel,[[.287,.048],[.286,.06],[.278,.071],[.258,.071]]);
  bezel(copper,[[.21,.06],[.207,.084],[.193,.085]]);
  bezel(steel,[[.191,.061],[.19,.113],[.18,.13],[.132,.13],[.123,.115],[.123,.018]]);
  function plate(name,radius,hole,depth,paint){
    const mat=finish(name,"#ffffff");
    mat.emissiveColor.setAll(.21);
    const map=new B.DynamicTexture(name,256,scene,false,B.Texture.NEAREST_SAMPLINGMODE);
    const c=map.getContext();
    c.translate(128,128);
    paint(c);
    map.update(false);
    // These are engraved rings, lit by the same recessed lamp as the door.
    mat.diffuseTexture=map;
    mat.specularColor.setAll(.035);
    // Model both bores explicitly so a transparent texel cannot seal the socket.
    const face=fit(new B.Mesh(name,scene),mat);
    const v=new B.VertexData();
    v.positions=[];v.normals=[];v.uvs=[];v.indices=[];
    for(let i=0;i<=40;i++){
      const a=i*Math.PI/20;
      for(const r of [hole,radius]){
        const x=r*Math.cos(a),y=r*Math.sin(a);
        v.positions.push(x,y,0);v.normals.push(0,0,-1);
        v.uvs.push(.5+.49*x/radius,.5-.49*y/radius);
      }
      const j=2*i;
      if(i)v.indices.push(j-2,j-1,j+1,j-2,j+1,j);
    }
    v.applyToMesh(face);
    face.position.z=-depth;
    return face;
  }
  function spot(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  const piston=bezel(copper,[[.119,0],[.119,.093],[.116,.106],[.109,.106]]);
  const contacts=plate("Socket contacts",.111,0,.105,c=>{
    spot(c,0,0,128,"#2f3c41");
    for(let i=0;i<3;i++){
      for(let j=-4;j<=4;j++){
        c.strokeStyle="#945b35";c.lineWidth=2;
        c.beginPath();c.moveTo(0,-55);c.lineTo(j*10,-92);c.lineTo(j*12,-119);c.stroke();
      }
      for(const [r,col] of [[22,"#141719"],[18,"#e69f50"],[12,"#593f2c"],[7,"#f8cb7a"]])spot(c,0,-55,r,col);
      c.rotate(Math.PI*2/3);
    }
  });
  plate("Entry index",.279,.207,.073,c=>{
    spot(c,0,0,128,"#475354");
    for(let r=95;r<128;r+=3){
      c.strokeStyle=r%2?"#3a4649":"#586262";c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
    }
    c.clearRect(-2,-128,4,18);
    for(let i=0;i<48;i++){
      c.fillStyle=i%4?"#829391":"#e8c793";
      c.fillRect(-1,-124,2,i%4?4:9);
      if(i%8===4){
        spot(c,0,-109,6,"#161e21");spot(c,0,-109,4,"#899795");
        c.fillStyle="#21282b";c.fillRect(-1,-112,2,6);
      }
      c.rotate(Math.PI/24);
    }
    c.fillStyle="#e6dfc9";c.textAlign="center";c.font="bold 14px monospace";
    c.fillText("06",0,-100);c.fillText("ENTRY",0,112);

  });
  const clutch=plate("Clutch",.18,.123,.132,c=>{
    spot(c,0,0,128,"#445351");
    for(let i=0;i<3;i++){
      c.fillStyle="#e39951";c.fillRect(-17,-126,34,31);
      c.fillStyle="#1b2627";c.fillRect(-8,-120,16,22);
      c.rotate(Math.PI*2/3);
    }

  });
  const dust=lintelDust(g);
  return {mount,update(keyZ,turn,lock){
    // Follow the nose of the 520 mm key from first contact into the leaf.
    const stroke=Math.max(0,keyZ+.253+.105);
    contacts.position.z=stroke-.105;
    piston.position.z=stroke;
    clutch.position.z=-.132-.018*lock;
    clutch.rotation.z=turn*Math.PI/2;
    copper.emissiveColor.set(.11+.83*lock,.065+.43*lock,.033+.15*lock);
    dust(g.time-(g.slabStart??Infinity));
  }};
}

// One short-lived, seeded batch of chips and fine dust along the moving seam.
function lintelDust(g){
  const mesh=new B.Mesh("Lintel grit",g.scene);
  mesh.layerMask=1;
  mesh.isPickable=false;
  mesh.isVisible=false;
  mesh.alwaysSelectAsActiveMesh=true;
  g.streetMeshes.push(mesh);
  const mat=mesh.material=new B.StandardMaterial("Concrete powder",g.scene);
  mat.disableLighting=true;
  mat.backFaceCulling=false;
  mat.emissiveColor.set(.75,.71,.6);
  mat.alpha=.72;
  // Fine powder and harder aggregate share one alpha sheet and draw call.
  const alpha=mat.opacityTexture=new B.DynamicTexture("Dust falloff",{width:128,height:64},g.scene,false);
  const ctx=alpha.getContext();
  const haze=ctx.createRadialGradient(32,22,0,32,22,16);
  haze.addColorStop(0,"rgba(255,255,255,.16)");
  haze.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=haze;ctx.fillRect(0,0,64,64);
  ctx.fillStyle="white";ctx.fillRect(64,0,64,64);
  alpha.hasAlpha=true;alpha.update(false);
  let seed=381;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const grains=Array.from({length:300},(_,i)=>({
    x:(rand()-.5)*2.6,z:-13.24-rand()*.17,start:rand()*.88,
    dx:(rand()-.5)*.54,fall:i%7?2+rand()*2:.7+rand(),
    size:i%7?.005+rand()**3*.013:.27+rand()*.15
  }));
  const data=new B.VertexData();
  const xyz=data.positions=new Float32Array(grains.length*9);
  data.indices=Array.from({length:grains.length*3},(_,i)=>i);
  data.uvs=grains.flatMap((_,i)=>i%7?[.6,.1,.9,.1,.75,.9]:[.01,.01,.49,.01,.25,.99]);
  data.applyToMesh(mesh,true);
  return age=>{
    mesh.isVisible=age>=0&&age<2.85;
    if(!mesh.isVisible)return;
    grains.forEach((p,i)=>{
      const t=Math.max(0,age-p.start),x=p.x+p.dx*t,z=p.z-.18*t;
      const y=3.34-p.fall*t*t,r=p.size*ease(t*12)*ease(y*2);
      const j=9*i;
      xyz[j]=x-r;xyz[j+1]=y;xyz[j+2]=z;
      xyz[j+3]=x+r;xyz[j+4]=y+r;xyz[j+5]=z;
      xyz[j+6]=x;xyz[j+7]=y-1.6*r;xyz[j+8]=z;
    });
    mesh.updateVerticesData(B.VertexBuffer.PositionKind,xyz);
  };
}
