// MO-06 moves from the desk to key items and temporarily into the reader.
// The heads run on the same clock as the cartridge.
const cycle={close:8.5,formed:10.75,open:11.2,present:13.3,end:16};

async function continuityReader(g,root,mount,wall){
  const scene=g.scene,asset=await loadCourtModel("models/props/prop_continuity.glb",scene);
  asset.addAllToScene();
  const [deck,...parts]=asset.meshes;
  deck.parent=root;
  deck.rotationQuaternion=B.Quaternion.Identity();
  deck.scaling.set(1,1,-1);
  deck.position.set(0,1.72,4.77);
  const keyBody=new B.TransformNode("Entry interlock",scene);
  keyBody.parent=root;
  keyBody.scaling.z=-1;
  keyBody.position.set(0,2.97,4.71);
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
  const socket=new V(.21,1.72,4.60);
  const desk=new V(-.224,1.247,4.49),deskTilt=B.Quaternion.FromEulerAngles(.71,0,0);
  grip.position.copyFrom(desk);
  grip.rotationQuaternion=deskTilt.clone();
  const slides={},media=[],keyParts=[];
  let memo;
  let optical,tube,rotor;
  const wheel=new B.TransformNode("Jog spindle",scene);
  wheel.parent=deck;
  wheel.position.set(.99,.053,0);
  const index=new B.TransformNode("Return index",scene);
  index.parent=deck;
  index.position.copyFrom(wheel.position);
  for(const piece of parts){
    const name=piece.name,loose=name.startsWith("MO_");
    if(name==="Deck_Tube"){
      tube=mount(piece,piece.material,deck);
      continue;
    }
    const mat=new B.StandardMaterial(name,scene);
    mat.customShaderNameResolve=wall.customShaderNameResolve;
    mat.diffuseTexture=piece.material.albedoTexture;
    mat.diffuseTexture.updateSamplingMode(B.Texture.NEAREST_SAMPLINGMODE);
    mat.diffuseTexture.anisotropicFilteringLevel=1;
    mat.specularColor.setAll(/Steel|Aluminium/.test(name) ? .22 : .045);
    mat.specularPower=32;
    mat.maxSimultaneousLights=6;
    mat.emissiveColor.setAll(/Legend|Trace|Rotor|Slot|Scale|Stages|Bone|Register|Braid/.test(name) ? .67 : .28);
    if(name.startsWith("Key_")){
      piece.position.setAll(0);
      mat.emissiveColor.setAll(name==="Key_Face" ? .95 : .63);
      keyParts.push(mount(piece,mat,keyBody));
      continue;
    }
    if(loose){
      piece.position.setAll(0);
      media.push(piece);
      if(name==="MO_Memo")memo=piece;
      if(name==="MO_Optical")optical=mat.diffuseTexture;
    }
    if(name.startsWith("Slide_"))slides[name.slice(6)]=piece;
    if(name==="Wheel_Rotor")rotor=mat;
    if(name.startsWith("Wheel_")||name.startsWith("Index_")){
      const pivot=name.startsWith("Wheel_")?wheel:index;
      piece.position.subtractInPlace(pivot.position);
      mount(piece,mat,pivot);
      if(name==="Index_Lamp")slides.Lamp=piece;
      continue;
    }
    mount(piece,mat,loose?cartridge:deck);
    if(loose)piece.layerMask=3;
  }
  // Reveal the comparison trace left to right without uploading a changing texture.
  const blank=new B.StandardMaterial("Return channel blank",scene);
  blank.disableLighting=true;
  blank.emissiveColor.set(.056,.112,.12);
  const mask=mount(B.MeshBuilder.CreatePlane("Return channel",{width:.431,height:.104,sideOrientation:B.Mesh.DOUBLESIDE},scene),blank,deck);
  mask.position.set(.21,.266,.138);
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
    if(g.inspecting||g.menu||g.transition||g.terminal)return;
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
    keep.hidden=inventory||!showKey;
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
    if(!read||inventory||!holding)return;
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
    if(e.code==="KeyE"&&!inventory){
      if(read)collect();
      else turnOver();
    }
    if(e.code==="Escape"||e.code==="KeyI"||(inventory&&e.code==="KeyE"))putAway();
  },true);

  g.updateReader=age=>{
    const loaded=age>=0&&age<cycle.end;
    const fitting=g.time-(g.fitTime??Infinity);
    g.playback=loaded||(fitting>=0&&fitting<2.65);
    const count=key+"KEY ITEMS  /  "+(hasKey()?"02":"01");
    if(inspect.textContent!==count)inspect.textContent=count;
    if(loaded){
      frameReader(g,age);
      lockPrompt.hidden=true;
    }
    // Reveal the rigid part behind the closed heads, then present it on the tray.
    const reveal=ease((age-cycle.open)/(cycle.present-cycle.open));
    const examining=g.inspecting&&showKey;
    const installed=fitting>=0;
    keyBody.setEnabled(examining||installed||(!hasKey()&&age>=cycle.formed));
    keyBody.parent=examining?grip:installed?door:root;
    if(examining){
      keyBody.position.setAll(0);
      keyBody.rotation.setAll(0);
    }else if(installed){
      door.position.x=.47+g.slabGap;
      const seat=ease((fitting-.46)/.86);
      keyBody.position.set(0,-.5*(1-seat),-.06-.47*(1-seat));
      keyBody.rotation.set(0,0,Math.PI/2*ease((fitting-1.32)/.6));
      if(fitting<2.65){
        const t=ease(fitting/.45)*ease((2.65-fitting)/.7);
        const cam=g.camera;
        cam.position.copyFrom(V.Lerp(cam.position,new V(.32,1.55,-14.53),t));
        const delta=.11-cam.rotation.y;
        cam.rotation.y+=t*Math.atan2(Math.sin(delta),Math.cos(delta));
        cam.rotation.x*=1-t;
      }
    }else{
      keyBody.position.set(0,2.93-.05*reveal,4.81-.19*reveal);
      keyBody.rotation.set(-.25-.55*reveal,0,0);
    }
    for(const mesh of keyParts)mesh.renderingGroupId=examining?1:0;
    inspect.hidden=!hasDisc()||g.inspecting||g.menu||g.transition||g.terminal||g.playback;
    const dt=Math.min(.1,g.time-last);
    last=g.time;
    // The two traces coincide at registration. The reservoir drops once,
    // leaving a physical reading after the operator walks away.
    const scan=ease((age-.88)/2.34)*ease((cycle.end-age)/1.1);
    slides.Bridge.position.y=slides.Lens.position.y=-.215*scan;
    slides.Float.position.y=-.198*ease((age-cycle.close)/2.6);
    slides.Stage.position.x=.112*(age>=cycle.present?3:age>=cycle.close?2:age>=3.2?1:0);
    const match=ease((age-cycle.formed)/2.1);
    mask.setEnabled(match<1);
    mask.scaling.x=1-match;
    mask.position.x=.21+.2155*match;
    slides.Trace.position.x=.392*(age>=cycle.formed?match:g.online?(g.time*.38)%1:0);
    for(const light of [slides.Stage,slides.Lamp,slides.Lens,slides.Trace]){
      light.material.emissiveColor.setAll(!g.online ? .12:loaded?1.5:.72);
    }
    index.rotation.z=-Math.PI*1.5*ease((age-.95)/2.3)+Math.PI*.5*ease((age-8)/2.5);
    const rate=1-Math.exp(-dt*16);
    yaw+=(target-yaw)*rate;
    pitch+=(tilt-pitch)*rate;
    raised=clamp(raised+dt*(holding?2.1:-2.65),0,1);
    const t=ease(raised);
    const owned=hasDisc();
    grip.setEnabled(g.inspecting||loaded||(!owned&&g.id==="exterior"));
    cartridge.setEnabled(!examining);
    memo.setEnabled(!owned||g.inspecting);
    if(g.inspecting){
      const c=g.camera,rot=B.Quaternion.FromEulerAngles(c.rotation.x,c.rotation.y-Math.PI/2,0);
      const local=new V(-c.position.z-27,c.position.y+.34,c.position.x-15);
      const reach=(showKey ? .36 : .136)/Math.tan(c.fov/2);
      const eye=local.add(new V(0,.002,reach).applyRotationQuaternion(rot));
      const stowed=inventory||(showKey?hasKey():owned);
      const start=stowed?eye.add(new V(0,showKey?-.76:-.36,0).applyRotationQuaternion(rot)):
        showKey?new V(0,2.88,4.62):desk;
      grip.position.copyFrom(V.Lerp(start,eye,t));
      const orientation=rot.multiply(B.Quaternion.FromEulerAngles(pitch,yaw,0));
      grip.rotationQuaternion.copyFrom(B.Quaternion.Slerp(stowed?rot:showKey?B.Quaternion.FromEulerAngles(-.8,0,0):deskTilt,orientation,t));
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
      const travel=ease(age/.76)*ease((cycle.end-age)/.8);
      grip.position.copyFrom(socket);
      grip.position.z-=.19*(1-travel);
      grip.position.y-=.61*(1-travel);
      grip.rotationQuaternion.set(0,0,0,1);
    }else if(!owned){
      grip.position.copyFrom(desk);
      grip.rotationQuaternion.copyFrom(deskTilt);
    }
    for(const piece of media){
      piece.renderingGroupId=g.inspecting?1:0;
      const mat=piece.material;
      const print=/Index|Service|Memo/.test(mat.name);
      const lift=/Resin|Steel|Optical/.test(mat.name) ? .29 : 0;
      mat.emissiveColor.setAll((print ? .68 : .29)+t*((print ? .15 : .43)+lift));
    }
    const spin=clamp(age,0,cycle.end);

    rotor.emissiveColor.setAll((g.online ? .84 : .21)+.64*Math.sin(Math.PI*spin/cycle.end));
    wheel.rotation.z=-Math.PI*10*ease((spin-.6)/10.2);
    optical.wAng=spin*Math.PI*2+.42*Math.sin(yaw)+.5*pitch;
  };
  return tube;
}

// Give the record and its physical result separate beats in the same room.
function frameReader(g,age){
  const c=g.camera;
  const enter=ease(age/.85)*ease((cycle.end-age)/.95);
  const read=ease((age-3.04)/1.22),lift=ease((age-7.95)/1.35);
  const reader=V.Lerp(new V(18.45,1.40,-27.62),new V(18.51,1.425,-26.335),read);
  const eye=V.Lerp(reader,new V(18.36,1.63,-27),lift);
  c.position.copyFrom(V.Lerp(c.position,eye,enter));
  const yaw=Math.PI/2-c.rotation.y;
  c.rotation.y+=enter*Math.atan2(Math.sin(yaw),Math.cos(yaw));
  c.rotation.x+=enter*(-.005-.65*lift-c.rotation.x);
}

// Axial sections advance from the rear spindle through the contact face.
function interlockDisplay(g,c){
  const age=g.time-g.syncTime,ready=age>=cycle.present;
  const installed=g.fitTime!==undefined,carried=g.keyItems.has("Key06");
  const slice=age<0?1:ease((age-2.5)/4.2);
  const blue="#95d0ca",white="#e0ecd9",dark="#10272b";
  const field=c.createRadialGradient(164,114,14,164,114,198);
  field.addColorStop(0,"#28474b");field.addColorStop(1,"#06141b");
  c.fillStyle=field;c.fillRect(0,0,336,256);
  // The data plate stays with the record across all phases.
  c.fillStyle="#081c20";c.fillRect(248,0,88,256);
  c.textAlign="left";c.font="17px 'Service Narrow',sans-serif";
  for(const [i,line] of ["ARCHIVE","A–381","01 / 01","EDGE",ready?"MATCH":"CHIPPED","MASS","1.84 KG","STATE",ready?"SOLID":"STORED"].entries()){
    c.fillStyle=[1,4,6,8].includes(i)?"#ffd08a":blue;
    c.fillText(line,255,22+i*26,78);
  }
  c.strokeStyle="#8caeae29";c.lineWidth=1;
  for(let i=8;i<256;i+=16){
    c.beginPath();c.moveTo(i,36);c.lineTo(i,191);
    c.moveTo(7,i);c.lineTo(249,i);c.stroke();
  }
  c.textAlign="center";c.font="23px 'Service Narrow',sans-serif";
  c.fillStyle=white;c.fillText("MAIN DOOR KEY   /   06",128,25,230);
  c.save();c.translate(128,112);
  function ring(r,w,col){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  ring(73,1,blue);
  for(let i=0;i<48;i++){
    c.fillStyle=i%4?"#5a8383":white;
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
    c.fillText("ORIGINAL DIGITIZED",126,214);
    c.fillStyle="#ffce82";c.fillText("STORED ON MO–06",126,240);
  }else{
    c.fillText(installed?"KEY INSTALLED":carried?"KEY COLLECTED":ready?"KEY MATERIALIZED":age>=0?"MATERIALIZING KEY":"DIGITAL RECORD",128,214);
    c.fillStyle="#ffce82";
    c.fillText(installed?"ENTRY RELEASED":carried?"FIT AT MAIN DOOR":ready?"TAKE FROM TRAY":
      age>=0?"FROM DIGITAL RECORD":g.keyItems.has("MO-06")?"LOAD  MO–06":"MO–06 ON DESK",128,240);
  }
  c.fillStyle="#04142130";
  for(let y=1;y<256;y+=3)c.fillRect(0,y,336,1);
}

// A single porcelain socket on the right concrete leaf. The keyed contact
// pattern matches the cartridge drawing and the manufactured part.
function entrySocket(g){
  const socket=new B.TransformNode("Main entry socket",g.scene);
  socket.position.set(.47,1.55,-13.128);
  const mat=new B.StandardMaterial("Interlock seat",g.scene);
  mat.disableLighting=true;
  const tex=mat.emissiveTexture=new B.DynamicTexture("Socket plate",256,g.scene,false,B.Texture.NEAREST_SAMPLINGMODE);
  const c=tex.getContext();
  function disc(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  for(const [r,color] of [[128,"#12191a"],[121,"#727674"],[115,"#414c51"],[97,"#b7ac90"],[90,"#191f22"],[76,"#080e10"]]){
    disc(128,128,r,color);
  }
  for(const [x,y] of [[128,81],[87,152],[169,152]]){
    disc(x,y,16,"#4b4335");disc(x,y,10,"#d7a357");disc(x,y,6,"#282523");
  }
  c.fillStyle="#e6dfc9";c.textAlign="center";c.font="bold 24px monospace";c.fillText("06",128,30);
  c.fillStyle="#15191a";c.fillRect(180,47,24,33);
  tex.update(false); // Disc UVs have their origin at the top.
  const seat=B.MeshBuilder.CreateDisc("Entry keyway",{radius:.31,tessellation:40},g.scene);
  seat.material=mat;seat.parent=socket;seat.layerMask=1;seat.isPickable=false;
  g.streetMeshes.push(seat);
  return socket;
}
