// Local +Z runs from the threshold to the equipment wall.
async function buildAnnex(g,side,wall,monitor,bay){
  const east=side>0,scene=g.scene,root=new B.TransformNode(east?"Telemetry":"Transformer",scene);
  const depth=15,doorX=side*(depth-.14),center=0;
  const travel=1.93,halfWidth=east ? .975 : .947;
  root.position.set(side*depth,-.34,-27);
  root.rotation.y=side*Math.PI/2;
  const batches=new Map(),parts=[];
  function mount(mesh,mat,parent=root){
    mesh.parent=parent;
    mesh.material=mat;
    mesh.layerMask=1;
    mesh.isPickable=false;
    parts.push(mesh);
    return mesh;
  }
  function batch(mesh,mat){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(mesh);
  }
  function box(mat,x,y,z,w,h,d,solid=false){
    const uv=(a,b)=>new B.Vector4(0,0,a/TEX.formwork,b/TEX.formwork);
    const front=uv(w,h),edge=uv(d,h),cap=uv(w,d);
    const mesh=B.MeshBuilder.CreateBox("annex",{width:w,height:h,depth:d,
      faceUV:[front,front,edge,edge,cap,cap]},scene);
    mesh.position.set(x,y,z);
    batch(mesh,mat);
    if(solid)collider(x,y,z,w,h,d);
    return mesh;
  }
  function collider(x,y,z,w,h,d){
    const X=side*(depth+z),Z=-27-side*x;
    g.bounds.solid.push([X-d/2,Z-w/2,y-h/2-.34,X+d/2,Z+w/2,y+h/2-.34]);
  }
  function flush(){
    for(const [mat,list] of batches){
      const mesh=list.length===1?list[0]:B.Mesh.MergeMeshes(list,true);
      if(list[0].hasVertexAlpha)mesh.hasVertexAlpha=true;
      mount(mesh,mat);
    }
    batches.clear();
  }
  function panel(parent,mat,x,y,z,width,height){
    const m=mount(B.MeshBuilder.CreatePlane(mat.name,{width,height},scene),mat);
    m.parent=parent;m.position.set(x,y,z);
    return m;
  }
  function luminous(name,r,g,b){
    const mat=new B.StandardMaterial(name,scene);
    mat.disableLighting=true;
    mat.diffuseColor.setAll(0);
    mat.specularColor.setAll(0);
    mat.emissiveColor.set(r,g,b);
    return mat;
  }
  const paint=bayFinishes(scene,luminous,east);
  const iron=paint.metal,leaves=[];
  for(const mat of Object.values(paint))mat.customShaderNameResolve=wall.customShaderNameResolve;
  for(const dir of [-1,1])collider(dir*2.175,1.85,-.14,2.45,3.7,.28);
  panel(root,paint.route,center,3.32,-.29,2.72,.34);
  box(iron,center,3.54,-.43,1.43,.08,.32);
  box(luminous("Pilot tube",.33,.23,.13),center,3.489,-.54,1.26,.032,.06);
  flush();
  const outside=parts.slice();
  g.bounds.walk.push(east?[15,-30,-.65,21,-24,-.34]:[-21,-30,-.65,-15,-24,-.34]);
  const portal=wall.clone(root.name+" portal");
  portal.customShaderNameResolve=()=>({vertex:"default",fragment:"stone"});
  let lever,needle,contactLight,zinc,spill,concrete;
  const pilots=[];
  {
    const curbX=east?13.34:-15;
    for(const z of [-31.12,-24.14])g.bounds.walk.push([curbX,z,-.96,curbX+1.66,z+1.26,-.34]);
    collider(0,1.85,6.2,6.8,3.7,.4);
    for(const s of [-1,1]){
      collider(s*3.2,1.85,3,.4,3.7,6);
      // Stop the rib shoes at the wall face, |x| = 3.
      for(const z of [1,3,5])collider(s*2.8675,1.85,z,.265,3.7,.41);
      // Split the exterior return around the front and side walls.
      collider(s*3.415,1.55,-.605,.83,4.6,.65);
      collider(s*3.615,1.55,.125,.43,4.6,.81);
      collider(s*5.12,1.18,3.14,3.44,4.12,5.22);
    }
    if(east){
      collider(-.04,1.1,5.06,3.4,2.2,1.03);
    }else{
      collider(-1.92,1.61,5.88,.55,.56,.24);
      collider(.74,.11,5.51,1.72,.22,.96);
      collider(.74,1.3,5.51,1.82,2.28,.94);
      collider(.4,1.33,4.97,.34,.61,.12);
      collider(-.87,1.13,5.39,1.29,.11,1.14);
    }
    bay.addAllToScene();
    const [shell,...pieces]=bay.meshes;
    shell.parent=root;
    shell.rotationQuaternion=B.Quaternion.Identity();
    shell.scaling.set(1,1,-1);
    if(!east){
      lever=bay.transformNodes.find(node=>node.name==="BreakerLever");
      if(!lever)throw Error("Missing West breaker spindle");
      lever.rotationQuaternion=null;
    }
    // Share the matching courtyard wing’s moonlight tint and texture level.

    const inner=wall.clone("Annex interior formwork");
    inner.customShaderNameResolve=portal.customShaderNameResolve;
    inner.emissiveColor.setAll(0);
    inner.diffuseTexture.level=1.45;
    inner.diffuseColor.setAll(east ? .69 : 1);
    concrete=inner;
    const lenses={PilotGreen:[.14,1.55,.39],PilotAmber:[1.65,.78,.09],PilotRed:[1.64,.12,.055]};
    for(const piece of pieces){
      // Retain the room envelope and conduits, clearing the integrated desk
      // in memory only. The new floor has an open service trench below grade.
      if(east){
        if(["Slab","Slate","Trace","Meter","Standby","Record"].includes(piece.name)){
          piece.setEnabled(false);
          continue;
        }
        if(["Black","Iron","Zinc","Ochre"].includes(piece.name)){
          const xyz=piece.getVerticesData(B.VertexBuffer.PositionKind),idx=piece.getIndices(),keep=[];
          for(let i=0;i<idx.length;i+=3){
            const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
            if(Math.abs(xyz[a]+xyz[b]+xyz[c])<5.22&&xyz[a+1]+xyz[b+1]+xyz[c+1]<7.45&&
               xyz[a+2]+xyz[b+2]+xyz[c+2]<-13.68)continue;
            keep.push(idx[i],idx[i+1],idx[i+2]);
          }
          piece.setIndices(keep);
        }
      }
      // Share the tower finish and four-metre UV projection. The GLB
      // supplies contact shade through vertex colors on both sides.
      if(["Portal","Stone","Slab"].includes(piece.name)){
        mount(piece,piece.name==="Portal"?portal:inner,piece.parent);
        if(piece.name==="Portal")outside.push(piece);
        continue;
      }
      if(piece.name==="RoofSnow"){
        const snow=g.streetMeshes.find(mesh=>mesh.name==="approach_drift").material;
        outside.push(mount(piece,snow,piece.parent));
        continue;
      }
      if(piece.name==="Diffuser"){
        const opal=east?[.82,.95,.92]:[1.48,1.30,1.03];
        mount(piece,luminous("Opal glass",...opal),piece.parent);
        continue;
      }
      if(piece.name==="Needle"){
        needle=mount(piece,luminous("Voltmeter hand",.56,.049,.018),piece.parent);
        needle.rotationQuaternion=null;
        needle.rotation.z=.98;
        continue;
      }
      const rgb=lenses[piece.name];
      if(rgb){
        const lens=luminous(piece.name,0,0,0);
        pilots.push({lens,rgb,amber:piece.name==="PilotAmber"});
        mount(piece,lens,piece.parent);
        continue;
      }
      if(piece.name==="PocketDoor"){
        // The GLB vertices already span the closed opening in shell space.
        piece.position.set(0,0,0);
        piece.setEnabled(true);
        piece.isVisible=true;
        piece.visibility=1;
        piece.useVertexColors=false;
        outside.push(mount(piece,portal,shell));
        const bounds=[doorX-.08,-27-halfWidth,-.34,doorX+.08,-27+halfWidth,2.16];
        g.bounds.solid.push(bounds);
        leaves.push({dir:1,pivot:piece,bounds});
        continue;
      }
      const source=piece.material;
      const mat=new B.StandardMaterial(root.name+" "+piece.name,scene);
      mat.customShaderNameResolve=wall.customShaderNameResolve;
      mat.diffuseTexture=source.albedoTexture;
      mat.diffuseTexture.updateSamplingMode(B.Texture.NEAREST_NEAREST_MIPLINEAR);
      mat.maxSimultaneousLights=6;
      mat.diffuseColor.set(...(source.metadata?.gltf?.extras?.tint||source.albedoColor.toGammaSpace().asArray()));
      mat.emissiveColor.set(.013,.016,.022);
      if(piece.name==="Trace"){
        mat.emissiveTexture=mat.diffuseTexture;
        mat.emissiveColor.setAll(0);
      }
      mat.specularColor.setAll(.075);
      mat.specularPower=26;
      if(piece.name==="Zinc")zinc=mat;
      mount(piece,mat,piece.parent);
    }
    if(leaves.length!==1)throw Error("Expected one PocketDoor");
    if(!east&&(!needle||pilots.length!==3))throw Error("Incomplete West switchboard");
  }
  // Props use the same reflected glTF frame as the room shell. Their
  // painted fronts face the door at yaw zero.
  async function furnish(name,x,y,z,yaw,w,d,depthOffset=0){
    const asset=await loadCourtModel("models/props/prop_"+name+".glb",scene);
    asset.addAllToScene();
    const [base,...details]=asset.meshes;
    base.parent=root;
    base.position.set(x,y,z);
    base.rotationQuaternion=null;
    base.rotation.y=yaw;
    base.scaling.set(1,1,-1);
    for(const part of details){
      if(!part.getTotalVertices())continue;
      const source=part.material;
      const mat=new B.StandardMaterial(name+" "+source.name,scene);
      mat.diffuseTexture=source.albedoTexture;
      mat.diffuseTexture.updateSamplingMode(B.Texture.NEAREST_NEAREST_MIPLINEAR);
      mat.diffuseColor.copyFrom(source.albedoColor.toGammaSpace());
      mat.specularColor.setAll(.08);
      mat.emissiveColor.set(.185,.19,.205);
      mat.customShaderNameResolve=wall.customShaderNameResolve;
      mount(part,mat,part.parent);
    }
    collider(x-depthOffset*Math.sin(yaw),y+.6,z-depthOffset*Math.cos(yaw),w,1.2,d);
  }
  let glass;
  if(east){
    await furnish("filing_cabinet",-2.31,0,5.42,.09,.74,1.06,.145);
    // The second drawer of the cabinet is already extended.
    const fileMat=luminous("Controlled copy",0,0,0);
    const fileTex=fileMat.emissiveTexture=new B.DynamicTexture("File jacket",128,scene,false,B.Texture.NEAREST_SAMPLINGMODE);
    const ink=fileTex.getContext();
    ink.fillStyle="#d7c89f";ink.fillRect(0,0,128,128);
    ink.fillStyle="#233834";ink.fillRect(0,0,11,128);
    ink.font="bold 20px monospace";ink.fillText("MC / 04",18,27);
    ink.fillStyle="#993721";ink.fillRect(17,35,110,5);
    ink.font="bold 16px monospace";ink.fillText("OPERATIONS",17,58);
    fileTex.update(true);
    const file=panel(root,fileMat,-2.35,1.215,4.91,.30,.31);
    file.rotation.set(.07,.09,-.08);
    g.manualTarget=V.TransformCoordinates(file.position,root.computeWorldMatrix(true));
    await furnish("operator_chair",2.28,0,3.91,2.39,.86,.86);
    glass=await continuityReader(g,root,mount,wall);
    // Subtle contact shade underneath the feet complements the pendant shadow.
    const shade=luminous("Equipment contact",0,0,0);
    shade.alpha=.46;
    function footprint(x,z,w,d){
      const quad=B.MeshBuilder.CreateGround("Contact",{width:w+.42,height:d+.42,subdivisions:3},scene);
      const xyz=quad.getVerticesData(B.VertexBuffer.PositionKind),colors=[];
      for(let i=0;i<xyz.length;i+=3){
        const edge=Math.abs(xyz[i])>w/2||Math.abs(xyz[i+2])>d/2;
        xyz[i]=Math.sign(xyz[i])*(Math.abs(xyz[i])>w/2?w/2+.21:w/2);
        xyz[i+2]=Math.sign(xyz[i+2])*(Math.abs(xyz[i+2])>d/2?d/2+.21:d/2);
        colors.push(1,1,1,edge?0:1);
      }
      quad.setVerticesData(B.VertexBuffer.PositionKind,xyz);
      quad.setVerticesData(B.VertexBuffer.ColorKind,colors);
      quad.hasVertexAlpha=true;
      quad.position.set(x,.005,z);
      batch(quad,shade);
    }
    footprint(-1.24,5.08,.9,.8);
    footprint(.475,5.1,1.98,1.02);
    footprint(-2.31,5.27,.76,.99);
    footprint(2.28,3.91,.51,.51);
    // East feeder leaves at local -1.35, aligned with the courtyard drain.
    const bars=new B.StandardMaterial("Rusted bearing bars",scene);
    bars.diffuseTexture=iron.diffuseTexture;
    bars.emissiveColor.set(.61,.49,.38);
    bars.specularColor.setAll(.08);
    bars.customShaderNameResolve=wall.customShaderNameResolve;
    // Project all four pours from the same room origin, including the narrow
    // strip behind the trench. Point sample within each mip at grazing angles.
    const floor=concrete.clone("Telemetry screed");
    floor.customShaderNameResolve=wall.customShaderNameResolve;
    floor.bumpTexture=floor.specularTexture=null;
    floor.specularColor.setAll(.016);
    const tex=floor.diffuseTexture=new B.DynamicTexture("Honed concrete",256,scene,true,B.Texture.NEAREST_NEAREST_MIPLINEAR);
    const ctx=tex.getContext(),pixels=ctx.createImageData(256,256),rand=TEX.rng(4006);
    const cloud=TEX.fbm(256,rand,3,6),stone=TEX.noise(256,78,78,rand);
    for(let i=0;i<cloud.length;i++){
      const grain=rand(),v=124+60*(cloud[i]-.5)+26*(stone[i]-.5)+19*(grain-.5)-(grain<.022?28:0);
      pixels.data.set([v-5,v,v+1,255],4*i);
    }
    ctx.putImageData(pixels,0,0);
    tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel=1;
    tex.level=1.45;
    tex.update(false);
    function pad(l,r,a,b){
      const mesh=box(floor,(l+r)/2,-.159,(a+b)/2,r-l,.318,b-a);
      const pos=mesh.getVerticesData(B.VertexBuffer.PositionKind);
      const uv=mesh.getVerticesData(B.VertexBuffer.UVKind);
      const normals=mesh.getVerticesData(B.VertexBuffer.NormalKind);
      for(let i=0,j=0;i<pos.length;i+=3,j+=2){
        if(normals[i+1]<.99)continue;
        uv[j]=(pos[i]+mesh.position.x)/2;
        uv[j+1]=(pos[i+2]+mesh.position.z)/2;
      }
      mesh.setVerticesData(B.VertexBuffer.UVKind,uv);
    }
    pad(-3.4,-1.51,0,4.32);
    pad(-1.19,3.4,0,3.98);
    pad(.94,3.4,3.98,4.32);
    pad(-3.4,3.4,4.32,6);
    box(iron,-.285,-.175,4.15,2.45,.05,.34);
    box(iron,-1.35,-.175,1.99,.32,.05,3.98);
    for(const side of [-1,1]){
      box(zinc,-.285,-.018,4.15+side*.16,2.45,.034,.027);
      box(zinc,-1.35+side*.148,-.018,1.99,.025,.034,3.98);
    }
    for(let x=-1.47;x<.94;x+=.071){
      if([-1.1,-1.02,.47,.55].some(f=>Math.abs(f-x)<.046))continue;
      box(bars,x,-.024,4.15,.031,.046,.32);
    }
    for(let z=.04;z<3.98;z+=.081)box(bars,-1.35,-.024,z,.30,.046,.036);
    // A shielded strip grazes the concrete behind the equipment.
    box(iron,-.23,2.69,5.72,2.96,.23,.10);
    box(luminous("East service tube",.69,.95,1.02),-.23,2.563,5.73,2.81,.041,.068);
    flush();
  }else{
    await furnish("battery_bank",-2.3,0,3.03,-Math.PI/2,.74,1.28);
    await furnish("lockout_cabinet",-2.98,1.05,3.04,-Math.PI/2,.36,.86,.18);
    // A hooded inspection lamp rakes the contact diagram and cell caps.
    box(iron,-2.69,2.24,3.04,.56,.09,.89);
    box(luminous("Battery strip",1.21,.92,.58),-2.54,2.184,3.04,.12,.027,.74);
    for(const s of [-1,1]){
      const path=[];
      for(let i=0;i<=16;i++){
        const t=i/16;
        path.push(new V(-2.82+.54*t,1.05-.26*t-(.12+.035*s)*Math.sin(Math.PI*t),
          3.04+s*(.18+.15*t)));
      }
      batch(B.MeshBuilder.CreateTube("Battery lead",{path,tessellation:7,radius:.032},scene),iron);
    }
    flush();
  }
  let housing;
  if(!east){
    monitor.addAllToScene();
    const [cabinet,...pieces]=monitor.meshes;
    cabinet.parent=root;
    cabinet.rotationQuaternion=B.Quaternion.Identity();
    cabinet.scaling.set(1,1,-1);
    cabinet.position.set(-.87,1.71,4.87);
    for(const piece of pieces){
      piece.layerMask=1;
      piece.isPickable=false;
      parts.push(piece);
    }
    housing=pieces.find(m=>m.name==="Housing");
    if(!housing)throw Error("Missing West CRT housing");
    glass=pieces.find(m=>m.name==="CRTScreen");
  }
  const width=east?336:192,height=east?256:144;
  // StandardMaterial adds emissiveColor to emissiveTexture. Keep black at zero.
  const screen=glass.material=luminous(root.name+" phosphor",0,0,0);
  screen.customShaderNameResolve=wall.customShaderNameResolve;
  const {ctx,texture,upload}=TEX.raster(scene,root.name+" phosphor",width,height);
  screen.emissiveTexture=texture;
  texture.level=.85;
  const frame=east?null:ctx.createImageData(width,height);
  for(let y=0;y<height;y++){
    ctx.fillStyle=y%2?"#090f14":"#16232a";
    ctx.fillRect(0,y,width,1);
  }
  upload();


  const interior=parts.filter(piece=>!outside.includes(piece));
  function light(name,x,y,z,rgb,range,intensity,meshes){
    const l=new B.PointLight(name,new V(side*(depth+z),y-.34,-side*x-27),scene);
    l.diffuse.set(...rgb);l.specular.setAll(.03);
    l.range=range;l.intensity=intensity;l.includedOnlyMeshes=meshes;
    return l;
  }
  let bayDepth;
  light("Lintel",0,2.8,-1.65,[1,.98,.95],5.8,.28,outside);
  g.sideLights.push(light(root.name+" skylight",0,1.9,-3,[1,1,1],8,.33,outside));
  {
    // Local bulb (.12, 2.89, 2.53), tilted toward the equipment apron.
    const bulb=new V(side*(depth+2.53),2.89-.34,-27-side*.12);
    const cone=new B.SpotLight("Enamel pendant",bulb,
      new V(side*1.88,east?-1.54:-2.02,east ? .36:-side*.08).normalize(),east ? 2.45 : 2.08,east ? 5.1 : 3.6,scene);
    cone.includedOnlyMeshes=interior;
    const opaque=interior.filter(m=>m.material&&!m.material.disableLighting&&m.material.alpha===1);
    for(const mesh of opaque)mesh.receiveShadows=true;
    bayDepth=roomShadows(cone,opaque,6.5,768);
    if(east)bayDepth.getCustomRenderList=(pass,list)=>g.inspecting?
      list.filter(m=>!m.name.startsWith("MO_")&&m.name!=="Key06"):list;
    if(east){
      cone.innerAngle=.71;
      cone.diffuse.set(.68,.92,1);
      cone.specular.set(.085,.11,.105);
      cone.range=5.95;
      cone.intensity=2.84;
      light("Service strip",-.23,2.54,5.53,[.48,.82,.92],2.24,1.33,
        interior.filter(m=>m.material===concrete||m.name==="Link"));
      // The lamp sits just in front of the copper contacts.
      spill=light("Contact lamp",.475,1.51,4.47,[1,.61,.29],1.54,.36,interior);
    }else{
      light("Cell inspection",-2.32,2.09,3.04,[1,.76,.49],2.35,1.06,interior);
      cone.innerAngle=.78;
      cone.diffuse.set(1,.937,.839);
      cone.specular.set(.17,.156,.135);
      cone.range=5.35;
      cone.intensity=2.78;
      contactLight=light("Relay flash",1.18,1.8,4.69,[1,.51,.18],1.05,0,interior);
    }
  }
  const bounce=new B.HemisphericLight("Bay fill",V.Up(),scene);
  bounce.groundColor.set(.65,.7,.78);bounce.diffuse.set(.81,.89,1);
  if(!east){
    bounce.groundColor.set(.689,.724,.78);
    bounce.diffuse.set(.867,.923,1);
  }
  bounce.intensity=east ? .30 : .285;bounce.specular.setAll(0);bounce.includedOnlyMeshes=interior;
  const glow=east
    ? light("Raster spill",-1.24,1.47,4.39,[1,.66,.32],1.45,0,interior.filter(m=>m.material!==concrete))
    : light("Raster spill",-.87,1.66,4.5,[.48,.8,1],2.9,0,interior);
  let lastPose;
  let open=false,start=-Infinity,last=-1,previousGap=0,previousPhase=0;
  return {root,outside,doorX,zinc,breaker:{x:side*(depth+4.89),z:-26.6},
    get gap(){return previousGap},
    update(age){
      const p=g.player.position;
      // Keep the sensor active throughout the visit. The wider exit zone
      // prevents cycling when the player hesitates at the edge of the path.
      const approach=side*(doorX-p.x);
      const across=Math.abs(p.z+27);
      const near=approach<4.65&&across<1.7;
      const clear=approach>5.5||(approach>.8&&across>2.5);
      if(open?clear:near){
        open=!open;
        start=g.time-1.25*(open?previousPhase:1-previousPhase);
        SOUND.play("rail");
      }
      const phase=clamp((g.time-start)/1.25,0,1),t=ease(phase);
      const gap=travel*(open?t:1-t);
      const dx=Math.max(0,Math.abs(p.x-doorX)-.08);
      const u=-side*(p.z+27)-center;
      // Each door opens to local +X. Test the entire proposed leaf rectangle.
      const clearance=Math.abs(u-gap)-halfWidth;
      if(gap<previousGap&&dx*dx+Math.max(0,clearance)**2<.235**2){
        open=true;
        // Reverse from the last clear position, including on a long frame.
        start=g.time-1.25*previousPhase;
      }else{
        previousPhase=open ? phase : 1-phase;
        previousGap=gap;
      }
      for(const {dir,pivot,bounds} of leaves){
        pivot.position.x=center+dir*previousGap;
        const z=-27-side*pivot.position.x;
        bounds[1]=z-halfWidth;
        bounds[4]=z+halfWidth;
      }
      // The reflected glTF root reverses the spindle rotation.
      if(lever){
        lever.rotation.x=1.88*ease(age/.16)-.94;
        // Contact closes halfway through the throw. Damp the pointer at the red ticks.
        const t=age-.08;
        if(t>=0){
          const settle=Math.max(0,t-.12);
          const overshoot=.16*Math.exp(-12*settle)*Math.cos(39*settle);
          needle.rotation.z=.98-(1.91+overshoot)*ease(t/.12);
          const flash=Math.exp(-18*t);
          contactLight.intensity=.16+.68*flash;
          housing.material.emissiveColor.set(.27,.53,.38);
          for(const {lens,rgb,amber} of pilots){
            const level=amber ? .44+1.18*g.circulation.sample(0) : 1;
            lens.emissiveColor.set(...rgb).scaleInPlace(level+.42*flash);
          }
        }
      }
      if(east){
        const pulse=returnPulse(age);
        spill.diffuse.set(1,.61+.36*pulse,.29+.62*pulse);
        spill.intensity=g.online ? .46+1.78*ease((age-8)/2)*ease((cycle.stop+1-age)/2)+3*pulse : .03;
      }
      // Cache the depth pass between mechanical movements. Inventory meshes
      // follow the camera, so omit them while the player examines an item.
      const moving=east?g.playback:age>=0&&age<.8;
      const pose=[moving?Math.floor(g.time*24):"idle",g.online,g.inspecting,g.keyItems.size,previousGap].join("/");
      if(lastPose!==pose){
        lastPose=pose;
        bayDepth.resetRefreshCounter();
      }
      const tick=Math.floor(east?g.time*12:age*24);
      if(tick===last)return;
      if(east){
        if(!g.online||p.x<10)return;
        interlockDisplay(g,ctx);
      }else{
        if(age<0||-p.x<10)return;
        westSnow(frame,age);

      }
      last=tick;
      upload(frame||undefined);
      glow.intensity=east ? (g.online===2 ? .49 : .67) : .28+Math.random()*.09;
    }};
}

function bayFinishes(scene,luminous,east){
  const random=TEX.rng(4871);
  function finish(name,w,h,color,draw,lit=false){
    const mat=lit?luminous(name,.86,.82,.73):new B.StandardMaterial(name,scene);
    mat.specularColor.setAll(.025);
    const tex=new B.DynamicTexture(name,{width:w,height:h},scene,false,B.Texture.NEAREST_SAMPLINGMODE);
    mat.diffuseTexture=tex;
    const c=tex.getContext();
    function rect(x,y,a,b,tint){c.fillStyle=tint;c.fillRect(x,y,a,b)}
    function text(str,x,y,size,tint){
      c.fillStyle=tint;c.textAlign="center";c.font="bold "+size+"px monospace";
      c.fillText(str,x,y);
    }
    function bolts(x,y,a,b){
      for(const i of [x,x+a])for(const j of [y,y+b]){
        rect(i-4,j-3,9,9,"#252421");rect(i-3,j-3,7,6,"#98917c");rect(i-2,j,5,1,"#46443c");
      }
    }
    rect(0,0,w,h,color);
    draw?.(rect,text,bolts,c);
    for(let i=0;i<w*h/9;i++){
      rect(random()*w,random()*h,1+random()*3,1+random()*2,random()<.5?"#130e0a26":"#e8dbc41b");
    }
    tex.update();
    return mat;
  }
  function rust(r,w,h){
    for(let i=0;i<w*.55;i++){
      const x=random()*w,y=random()**3*h;
      r(x,y,2+random()*9,random()*6,"#5b301e65");
      r(x,y,1+random()*3,random()*h*.24,"#72361532");
    }
  }
  const metal=finish("Mill scale",128,128,"#45423d",r=>rust(r,128,128));
  const routeSign=()=>finish("Bay route",512,64,"#171d20",(_r,_t,_b,c)=>{
    hospitalSign(c,512,east?"Telemetry booth":"Transformer bay");
  },true);
  return {metal,route:routeSign()};
}

function westSnow({data,width,height},age){
  const burst=1-ease((age-.65)/.55);
  for(let y=0;y<height;y++){
    const roll=(y+Math.floor(age*91))%height;
    const band=roll<15?1-roll/15:0;
    const shift=Math.round(2*Math.sin(y*.31+age*41)+band*29*Math.sin(age*39)+(Math.random()<.07?Math.random()*32-16:0));
    for(let x=0;x<width;x++){
      const u=x+shift,i=4*(y*width+x);
      const snow=Math.random();
      const v=u<0||u>=width?18:Math.min(244,14+snow**1.55*(200+50*burst)+band*95+11*Math.sin(u*.21+age*57));
      const l=v*(y%2?.78:1);
      data[i]=l*.9;data[i+1]=l;data[i+2]=Math.min(255,l*1.06);data[i+3]=255;
    }
  }
}

// Indoor spots have their own short depth range, independent of the courtyard.
function roomShadows(light,casters,range,size){
  light.shadowMinZ=.12;
  light.shadowMaxZ=range;
  const shadows=new B.ShadowGenerator(size,light);
  shadows.bias=.0006;
  shadows.normalBias=.012;
  shadows.setDarkness(.13);
  shadows.usePercentageCloserFiltering=true;
  shadows.filteringQuality=B.ShadowGenerator.QUALITY_LOW;
  const map=shadows.getShadowMap();
  map.renderList=casters;
  map.refreshRate=0;
  return map;
}

// Router-cut alphabet on a six by ten jig. The broad corners and open
// counters have to survive the last mip before the lettering turns to bars.
const routeCuts={
  A:"M0 10V2L2 0H4L6 2V10M0 6H6", B:"M0 10V0H5L6 1V4L5 5H0M5 5L6 6V9L5 10H0",
  C:"M6 2V1L5 0H1L0 1V9L1 10H5L6 9V8",D:"M0 0H4L6 2V8L4 10H0Z",
  E:"M6 0H0V10H6M0 5H5",F:"M6 0H0V10M0 5H5",
  G:"M6 2V1L5 0H1L0 1V9L1 10H6V5H3",H:"M0 0V10M6 0V10M0 5H6",
  I:"M1 0H5M3 0V10M1 10H5",J:"M6 0V8L4 10H1L0 9V7",
  K:"M0 0V10M6 0L0 6M3 3L6 10",L:"M0 0V10H6",
  M:"M0 10V0L3 5L6 0V10",N:"M0 10V0L6 10V0",
  O:"M1 0H5L6 1V9L5 10H1L0 9V1Z",P:"M0 10V0H5L6 1V5L5 6H0",
  R:"M0 10V0H5L6 1V4L5 5H0M3 5L6 10",S:"M6 2V1L5 0H1L0 1V4L1 5H5L6 6V9L5 10H1L0 9V8",
  T:"M0 0H6M3 0V10",U:"M0 0V9L1 10H5L6 9V0",V:"M0 0V3L3 10L6 3V0",
  W:"M0 0V10L3 5L6 10V0",X:"M0 0L6 10M6 0L0 10",Y:"M0 0V2L3 5L6 2V0M3 5V10",
  0:"M1 0H5L6 1V9L5 10H1L0 9V1Z",1:"M0 2L3 0V10M0 10H6",
  2:"M0 2V1L1 0H5L6 1V4L0 8V10H6",5:"M6 0H0V5H5L6 6V9L5 10H0",
  4:"M3 0L0 6V7H6M5 3V10",6:"M6 0H2L0 2V9L1 10H5L6 9V6L5 5H0"
};
function routeType(c,title,x,y,w,h,ink="#c3c6b9",weight=1.55){
  c.save();
  c.translate(x,y);c.scale(w/(title.length*10-2),h/12);
  c.translate(1,1);c.strokeStyle=ink;c.lineWidth=weight;c.lineCap="square";
  for(const ch of title.toUpperCase()){
    if(routeCuts[ch])c.stroke(new Path2D(routeCuts[ch]));
    c.translate(10,0);
  }
  c.restore();
}
function hospitalSign(c,w,title,travel=0){
  const steel=c.createLinearGradient(0,0,0,64);
  steel.addColorStop(0,"#090d10");steel.addColorStop(.15,"#31383b");steel.addColorStop(1,"#101619");
  c.fillStyle=steel;c.fillRect(0,0,w,64);
  c.fillStyle="#617070";c.fillRect(0,3,w,2);
  c.fillStyle="#05090a";c.fillRect(0,59,w,5);
  const span=Math.min(w-(travel?78:38),title.length*30);
  routeType(c,title,travel?18:(w-span)/2,13,span,38);
  if(travel){
    c.save();c.translate(w-35,32);c.scale(1,travel);
    c.fillStyle="#f1a34b";
    c.fill(new Path2D("M-18 2L0 -18L18 2V13L5 0V18H-5V0L-18 13Z"));c.restore();
  }
  for(const x of [6,w-10]){
    c.fillStyle="#747369";c.fillRect(x,30,5,6);
    c.fillStyle="#090d0f";c.fillRect(x,30,5,4);
  }
  const worn=TEX.rng(w+title.length);
  for(let i=0;i<w*2;i++){
    c.fillStyle=i%3?"#12141144":"#fff7cb24";
    c.fillRect(worn()*w,worn()*64,1+worn()*4,1);
  }
}
