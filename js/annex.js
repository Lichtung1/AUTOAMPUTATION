// Local +Z runs from the threshold to the equipment wall.
function buildAnnex(g,side,wall,monitor,bay){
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
  }
  function collider(x,y,z,w,h,d){
    const X=side*(depth+z),Z=-27-side*x;
    g.bounds.solid.push([X-d/2,Z-w/2,y-h/2-.34,X+d/2,Z+w/2,y+h/2-.34]);
  }
  function flush(){
    for(const [mat,list] of batches)mount(list.length===1?list[0]:B.Mesh.MergeMeshes(list,true),mat);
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
  let lever,needle,contactLight;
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
      collider(0,1.06,5.29,3.36,.14,1.4);
      for(const x of [-1.48,1.48])collider(x,.5,5.3,.29,1,1.16);
      collider(.64,1.54,5.41,1.53,.82,.93);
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
    const exterior=g.facadeWings[east?1:0].material;
    const inner=wall.clone("Annex interior formwork");
    inner.customShaderNameResolve=wall.customShaderNameResolve;
    inner.emissiveColor.setAll(0);
    inner.diffuseTexture.level=1.45;
    inner.diffuseColor.setAll(1);
    const lenses={PilotGreen:[.14,1.55,.39],PilotAmber:[1.65,.78,.09],PilotRed:[1.64,.12,.055]};
    for(const piece of pieces){
      // Share the tower finish and four-metre UV projection. The GLB
      // supplies contact shade through vertex colors on both sides.
      if(["Portal","Stone","Slab"].includes(piece.name)){
        mount(piece,piece.name==="Portal"?exterior:inner,piece.parent);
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
      if(east&&["Standby","Record"].includes(piece.name)){
        const color=piece.name==="Standby"?[.22,.72,.46]:[.88,.49,.14];
        mount(piece,luminous(piece.name,...color),piece.parent);
        continue;
      }
      const rgb=lenses[piece.name];
      if(rgb){
        const lens=luminous(piece.name,0,0,0);
        pilots.push({lens,rgb});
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
        outside.push(mount(piece,wall,shell));
        const bounds=[doorX-.08,-27-halfWidth,-.34,doorX+.08,-27+halfWidth,2.16];
        g.bounds.solid.push(bounds);
        leaves.push({dir:1,pivot:piece,bounds});
        continue;
      }
      const source=piece.material;
      const mat=new B.StandardMaterial(root.name+" "+piece.name,scene);
      mat.customShaderNameResolve=wall.customShaderNameResolve;
      mat.diffuseTexture=source.albedoTexture;
      mat.diffuseTexture.updateSamplingMode(B.Texture.NEAREST_SAMPLINGMODE);
      mat.maxSimultaneousLights=6;
      mat.diffuseColor.set(...(source.metadata?.gltf?.extras?.tint||source.albedoColor.toGammaSpace().asArray()));
      mat.emissiveColor.set(.013,.016,.022);
      if(piece.name==="Trace"){
        mat.emissiveTexture=mat.diffuseTexture;
        mat.emissiveColor.setAll(0);
      }
      mat.specularColor.setAll(.075);
      mat.specularPower=26;
      mount(piece,mat,piece.parent);
    }
    if(leaves.length!==1)throw Error("Expected one PocketDoor");
    if(!east&&(!needle||pilots.length!==3))throw Error("Incomplete West switchboard");
  }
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
  const housing=pieces.find(m=>m.name==="Housing");
  if(!east&&!housing)throw Error("Missing West CRT housing");
  const glass=pieces.find(m=>m.name==="CRTScreen");
  const bulge=glass.morphTargetManager.getTarget(0);
  if(bulge.name!=="VideodromeBulge")throw Error("Missing CRT relief");
  // StandardMaterial adds emissiveColor to emissiveTexture. Keep black at zero.
  const screen=glass.material=luminous(root.name+" phosphor",0,0,0);
  screen.customShaderNameResolve=wall.customShaderNameResolve;
  const tex=screen.emissiveTexture=new B.DynamicTexture(root.name+" snow",{width:192,height:144},scene,false,B.Texture.NEAREST_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  tex.level=.85;
  const ctx=tex.getContext(),frame=ctx.createImageData(192,144);
  for(let y=0;y<144;y++){
    ctx.fillStyle=y%2?"#090f14":"#16232a";
    ctx.fillRect(0,y,192,1);
  }
  tex.update(false); // glTF UV origin is top left.
  const animate=east?telemetryScreen(screen,bulge,frame):null;

  const interior=parts.filter(piece=>!outside.includes(piece));
  function light(name,x,y,z,rgb,range,intensity,meshes){
    const l=new B.PointLight(name,new V(side*(depth+z),y-.34,-side*x-27),scene);
    l.diffuse.set(...rgb);l.specular.setAll(.03);
    l.range=range;l.intensity=intensity;l.includedOnlyMeshes=meshes;
    return l;
  }
  light("Lintel",0,2.8,-1.65,[1,.98,.95],5.8,.28,outside);
  g.sideLights.push(light(root.name+" skylight",0,1.9,-3,[1,1,1],8,.33,outside));
  {
    // Local bulb (.12, 2.89, 2.53), tilted toward the equipment apron.
    const bulb=new V(side*(depth+2.53),2.89-.34,-27-side*.12);
    const cone=new B.SpotLight("Enamel pendant",bulb,
      new V(side*1.88,-2.02,-side*.08).normalize(),east ? 1.52 : 2.08,east ? 5.5 : 3.6,scene);
    cone.includedOnlyMeshes=interior;
    if(east){
      cone.innerAngle=.46;
      cone.diffuse.set(184/255,212/255,207/255);
      cone.specular.set(.085,.11,.105);
      cone.range=4.45;
      cone.intensity=1.55;
      // Confine the steady phosphor spill to the desk and rack face.
      light("Rack phosphor",.26,1.68,4.26,[.35,.82,.69],2.85,.55,interior);
    }else{
      cone.innerAngle=.78;
      cone.diffuse.set(1,.937,.839);
      cone.specular.set(.17,.156,.135);
      cone.range=5.35;
      cone.intensity=2.4;
      contactLight=light("Relay flash",1.18,1.8,4.69,[1,.51,.18],1.05,0,interior);
    }
  }
  const bounce=new B.HemisphericLight("Bay fill",V.Up(),scene);
  bounce.groundColor.set(.65,.7,.78);bounce.diffuse.set(.81,.89,1);
  if(!east){
    bounce.groundColor.set(.689,.724,.78);
    bounce.diffuse.set(.867,.923,1);
  }
  bounce.intensity=east ? .205 : .22;bounce.specular.setAll(0);bounce.includedOnlyMeshes=interior;
  const glow=light("Raster spill",-.87,1.66,4.5,[.48,.8,1],2.9,0,interior);
  let open=false,start=-Infinity,last=-1,previousGap=0,previousPhase=0;
  return {root,outside,doorX,breaker:{x:side*(depth+4.89),z:-26.6},
    action(){if(g.time-start>=1.25)return (open?"close":"open")+(east?"Booth":"Bay")},
    toggle(){open=!open;start=g.time;SOUND.play("rail")},
    update(age){
      const phase=clamp((g.time-start)/1.25,0,1),t=ease(phase),p=g.player.position;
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
          housing.material.emissiveColor.set(.08,1.15,.29);
          for(const {lens,rgb} of pilots)lens.emissiveColor.set(...rgb).scaleInPlace(1+.42*flash);
        }
      }
      const tick=Math.floor(age*24);
      if(age<0||tick===last||side*p.x<10)return;
      last=tick;
      if(east)animate(age);else westSnow(frame,age);
      ctx.putImageData(frame,0,0);tex.update(false);
      glow.intensity=.28+Math.random()*.09;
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
  const routeSign=()=>finish("Bay route",512,64,"#202729",(r,t,b)=>{
    r(0,0,73,64,"#cfac56");t(east?"02":"01",36,46,40,"#282821");
    t(east?"TELEMETRY BOOTH":"TRANSFORMER BAY",290,45,41,"#e5d7ab");b(9,8,493,47);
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

// Coordinates run from -1 to 1 with the raster origin at top left.
function maskDepth(x,y){
  const a=Math.abs(x);
  const hill=(cx,cy,w,h)=>Math.exp(-(((a-cx)/w)**2+((y-cy)/h)**2));
  const mouth=Math.hypot(x/.205,(y-.46)/.31);
  const skull=.36*hill(0,-.29,.57,.61)+.24*hill(0,.38,.42,.52);
  const brow=.27*hill(.235,-.39+.3*a,.19,.084);
  const socket=.47*hill(.245,-.186,.15,.113);
  const cheek=.29*hill(.373,.045,.116,.19);
  const nose=.32*hill(0,-.12,.083,.27)+.31*hill(0,.06,.116,.08)-.19*hill(.072,.102,.035,.034);
  const lips=.265*Math.exp(-(((mouth-1)/.21)**2))-.44*Math.exp(-(mouth**4)*3);
  return Math.max(0,skull+brow-socket+cheek+nose+lips+.13*hill(0,.81,.21,.09))*
    ease((1-a)*5)*ease((1-Math.abs(y))*6);
}

function telemetryScreen(mat,bulge,frame){
  const {width:w,height:h,data}=frame;
  const depth=new Float32Array(w*h),tone=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)depth[y*w+x]=maskDepth(2*x/(w-1)-1,2*y/(h-1)-1);
  for(let i=w;i<depth.length-w;i++){
    const slope=depth[i+1]-depth[i-1]+depth[i+w]-depth[i-w];
    tone[i]=clamp(10+depth[i]*205+slope*325,8,181);
  }

  mat.disableLighting=false;
  mat.diffuseColor.set(.055,.078,.085);
  mat.specularColor.set(.035,.055,.06);
  mat.specularPower=18;
  return t=>{
    const rise=ease((t-.8)/1.4),lock=ease((t-2.2)/1);
    const pulse=1+.065*Math.sin(t*8)*lock;
    bulge.influence=rise;
    const tear=Math.floor(t*325)%h;
    for(let y=0;y<h;y++){
      const band=(y-tear+h)%h<12;
      const shift=Math.round((1-rise)*(band?49:5)*Math.sin(y*.29+t*46)+(Math.random()-.5)*2);
      const line=(y%2?.78:1)*(band?1.14:1);
      for(let x=0;x<w;x++){
        const i=y*w+x,j=y*w+(x+w+shift)%w;
        const snow=Math.random()*178+37*Math.sin(j*.08+t*32)+(band?65:0);
        const face=tone[j]*pulse+((x^y)&1?7:-7)+Math.random()*12;
        const value=clamp(line*(snow+(face-snow)*rise),3,204);
        data[4*i]=value*.72;data[4*i+1]=value*.95;data[4*i+2]=value;data[4*i+3]=255;
      }
    }
  };
}
