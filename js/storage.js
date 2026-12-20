// B1 shares the bed lift. Draw the vault only below the shaft shutter.
// All construction heights here are relative to its service walk.
async function buildStorage(g,bounds,datum,car,pause){
  const scene=g.scene,groups=new Map(),sources=[];
  // Bake the same Blender-to-Babylon reflection used by the registry.
  const kit=await loadCourtModel("models/props/prop_b1.glb",scene);
  kit.addAllToScene();
  const castings={};
  for(const part of kit.meshes.slice(1)){
    const key=part.material.name;
    bakeInteriorMesh(part);
    part.layerMask=4;part.isPickable=false;
    castings[key]=part;
  }
  kit.meshes[0].dispose();
  const rng=TEX.rng(256);
  function finish(key,ambient){
    const m=g.inks[key].clone("B1 "+key);
    m.emissiveColor.set(ambient*.81,ambient*.94,ambient);
    m.specularColor.setAll(.06);
    return TEX.interiorFinish(m,key);
  }
  function lit(name,r,g,b){
    const m=new B.StandardMaterial(name,scene);
    m.disableLighting=true;m.emissiveColor.set(r,g,b);
    return m;
  }
  const wall=finish("shear",.17),soffit=finish("weep",.13),metal=finish("iron",.2);
  const steel=finish("steel",.24),rubber=finish("rubber",.084);
  const opal=lit("Caged lamp",1.18,1.29,1.16),amber=lit("Live line",1.23,.66,.17);
  const pair=lit("Primary 006",1,.58,.2),secondary=lit("Secondary 006",1,.58,.2);
  const faultLead=lit("006 pickup",.031,.026,.02);
  faultLead.fogEnabled=false;
  const bank=lit("Storage contacts",.41,.27,.12);
  const discharge=TEX.raster(scene,"Storage bus",128,1);
  const band=discharge.ctx.createLinearGradient(0,0,128,0);
  for(const [u,color] of [[0,"#000"],[.18,"#401509"],[.42,"#f58329"],[.56,"#ffedb7"],[.82,"#8d3006"],[1,"#000"]])
    band.addColorStop(u,color);
  discharge.ctx.fillStyle=band;discharge.ctx.fillRect(0,0,128,1);discharge.upload();
  // Roll stock along the length of the run. The animation travels on UV2,
  // so a pulse never moves the painted bands or the marks left by the clamps.
  const wear=TEX.rng(824);
  function scuff(c,w,h,n){
    for(let i=0;i<n;i++){
      c.fillStyle=wear()<.62?"#110e0b52":"#ffebbd47";
      c.fillRect(wear()*w,wear()*h,wear()<.09?2+wear()*9:1,1);
    }
  }
  function stock(name,ambient,paint){
    const m=new B.StandardMaterial(name,scene),map=TEX.raster(scene,name,256,128,true);
    paint(map.ctx);scuff(map.ctx,256,128,3200);map.upload();
    m.diffuseTexture=map.texture;
    map.texture.wrapU=map.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
    m.emissiveColor.setAll(ambient);m.specularColor.setAll(.13);
    m.maxSimultaneousLights=6;
    return m;
  }
  const jacket=stock("B1 armoured cable",.29,c=>{
    c.fillStyle="#242d31";c.fillRect(0,0,256,128);
    for(let i=0;i<256;i+=8){
      c.fillStyle="#0f171b";c.fillRect(i,0,2,128);
      c.fillStyle="#485157";c.fillRect(i+2,0,1,128);
    }
    for(let y=0;y<128;y+=64){
      c.fillStyle="#724026";c.fillRect(0,y,256,13);
      c.fillStyle="#d18845";c.fillRect(0,y,256,2);
      c.fillStyle="#e3c899";c.font="bold 10px monospace";c.fillText("CU  /  B1   600 V",76,y+11);
    }
    for(const x of [18,29,49]){
      c.fillStyle="#141618";c.fillRect(x-2,0,10,128);
      c.fillStyle=x===49?"#83928c":"#c17636";c.fillRect(x,0,6,128);
    }
  });
  const rail=stock("Worn handrail",.26,c=>{
    c.fillStyle="#455e60";c.fillRect(0,0,256,128);
    for(let i=0;i<560;i++){
      c.fillStyle=wear()<.5?"#19252555":"#96a9a466";
      c.fillRect(wear()*256,wear()*128,wear()*35,1);
    }
    for(const x of [9,19]){
      c.fillStyle="#322b20";c.fillRect(x-1,0,8,128);
      c.fillStyle="#c88837";c.fillRect(x,0,6,128);
    }
    for(let i=0;i<120;i++){
      c.fillStyle=i%3?"#b3b8a8":"#312b21";
      c.fillRect(7+wear()*17,wear()*128,wear()*5,1);
    }
  });
  rail.specularColor.setAll(.43);rail.specularPower=34;
  function run(name,path,r,pitch){
    const mesh=B.MeshBuilder.CreateTube(name,{path,radius:r,tessellation:8},scene);
    const stride=mesh.getTotalVertices()/path.length,uv=mesh.getVerticesData("uv");
    let d=0;
    for(let i=0;i<path.length;i++){
      if(i)d+=V.Distance(path[i-1],path[i]);
      for(let j=0;j<stride;j++){
        const k=2*(i*stride+j);
        uv[k]=d/pitch;uv[k+1]=j/(stride-1);
      }
    }
    mesh.setVerticesData("uv",uv);
    return mesh;
  }
  function collar(mat,x,y,z,r,h,horizontal=false){
    const ring=B.MeshBuilder.CreateCylinder("Ferrule",{diameter:r*2,height:h,tessellation:10},scene);
    if(horizontal)ring.rotation.z=Math.PI/2;
    add(mat,ring,x,y,z);
  }
  const bus=jacket.clone("Storage discharge");
  bus.diffuseTexture=jacket.diffuseTexture;
  bus.emissiveColor.set(.045,.055,.06);
  bus.emissiveTexture=discharge.texture;
  bus.useEmissiveAsIllumination=true;
  discharge.texture.coordinatesIndex=1;discharge.texture.level=0;
  const bypassBus=bus.clone("006 return main");
  bypassBus.diffuseTexture=jacket.diffuseTexture;
  bypassBus.emissiveTexture=discharge.texture;
  discharge.texture.wrapU=B.Texture.WRAP_ADDRESSMODE;
  function feed(path,r,delay,connected=false){
    const tube=run("B1 feeder",path,r,2.8);
    const uv=new Float32Array(tube.getTotalVertices()*2);
    const stride=tube.getTotalVertices()/path.length;
    let distance=delay;
    for(let i=0;i<path.length;i++){
      if(i)distance+=V.Distance(path[i-1],path[i]);
      for(let j=0;j<stride;j++){
        const k=2*(i*stride+j);
        uv[k]=connected?.5+(path[i].x+4.2)/16:distance/7;uv[k+1]=.5;
      }
    }
    tube.setVerticesData("uv2",uv);
    add(connected?bypassBus:bus,tube,0,0,0);
  }
  function add(m,part,x,y,z){
    part.position.set(x,datum+y,z);
    if(!groups.has(m))groups.set(m,[]);
    groups.get(m).push(part);
    return part;
  }
  function box(m,x,y,z,width,height,depth){
    const part=B.MeshBuilder.CreateBox("Vault",{width,height,depth},scene);
    TEX.concreteUV(part);
    return add(m,part,x,y,z);
  }
  function cable(r,...pts){
    const path=B.Curve3.CreateCatmullRomSpline(pts.map(p=>new V(...p)),4,false).getPoints();
    add(rubber,B.MeshBuilder.CreateTube("Return",{path,radius:r,tessellation:7},scene),0,0,0);
  }
  function light(x,y,z,power,reach){
    const l=new B.PointLight("Storage bay",new V(x,datum+y,z),scene);
    l.includeOnlyWithLayerMask=4;
    // Only the first bay can reach the shared lift and shaft.
    if(x<0)l.excludeWithLayerMask=2;
    l.range=reach;l.intensity=power;l.metadata={power};
    l.diffuse.set(.73,.87,.89);l.specular.setAll(.07);l.setEnabled(false);sources.push(l);
  }
  // Shaft and one long, guarded inspection aisle.
  bounds.walk.push([-34.3,17.98,datum,3.82,20.02,datum],[3.82,18.06,datum,5.74,19.94,datum]);
  const mains=[];
  for(const s of [-1,1]){
    box(wall,5,5.5,19+s*1.56,2.68,11,.44);
    box(steel,5.7,5.5,19+s*1.29,.18,11,.09);
    box(wall,-16,3,19+s*19,44,14,.82);
    const axis=19+s*1.31;
    add(rail,run("Handrail",[new V(3.45,.944,axis),new V(-34.04,.944,axis)],.052,2.2),0,0,0);
    box(metal,-15.35,.13,19+s*1.31,38.3,.26,.11);
    for(let i=0;i<18;i++){
      const x=3.45-i*2.2;
      box(metal,x,.46,axis,.078,.92,.08);
      collar(steel,x,.944,axis,.065,.126,true);
      box(steel,x,.847,axis,.096,.043,.098);
    }
    for(let n=0;n<3;n++){
      const z=19+s*(1.67+n*.31);
      const branch=new V(-4.2,5.77,z);
      const sweep=pts=>B.Curve3.CreateCatmullRomSpline(pts,6,false).getPoints();
      // Continue the live bus all the way into the gland. Monotonic X
      // keeps the girder and pod takeoff samples on the same curve.
      const port=19+s*(1.27+.29*n);
      const west=sweep([new V(-34.27,3.91,port),new V(-34.25,4.19,port),
        new V(-34,4.51,(port+z)/2),new V(-33.37,4.89,z),
        new V(-30,5.9,z),new V(-21,5.3,z),new V(-12,5.92,z),branch]);
      const east=sweep([branch,new V(-3,5.65,z),new V(4,5.97,z)]);
      feed(west,.092,n,s>0);feed(east,.092,31+n,s>0);
      if(s>0)mains.push([...west,...east.slice(1)]);
      if(!n){
        const drop=sweep([branch,new V(-4.46,4.9,19+s*2.26),
          new V(-4.3,2.5,19+s*2.53),new V(-4.2,1.46,19+s*2.36)]);
        feed(drop,.068,31);
        if(s>0){
          // A narrow tracer in the jacket remains visible above the closed bank.
          const path=drop.map(p=>p.add(new V(-.052,0,-.03)));
          add(faultLead,B.MeshBuilder.CreateTube("006 tracer",{path,radius:.035,tessellation:6},scene),0,0,0);
        }
      }
    }
  }
  box(wall,6.38,5.5,19,.44,11,3.2);
  // The car leaves a sightline beneath the landing. Continue the shaft
  // down to B2 on the vault layer, outside the entire moving car envelope.
  const lining=finish("iron",.064);
  lining.name="Lower shaft lining";
  lining.diffuseColor.set(.3,.34,.36);
  box(lining,6.38,-5.25,19,.44,10.5,3.2);
  box(lining,3.72,-5.49,19,.18,10.02,2.68);
  for(const side of [-1,1]){
    box(lining,5,-5.25,19+side*1.56,2.68,10.5,.44);
    box(metal,5.7,-5.25,19+side*1.29,.18,10.5,.09);
  }
  box(lining,5,-10.6,19,2.74,.2,3.12);
  // The shaft is open to the aisle. Guide piers frame the car in motion.
  for(const side of [-1,1]){
    box(wall,3.56,5.5,19+side*1.61,.55,11,.52);
    box(steel,3.31,5.5,19+side*1.35,.12,11,.1);
  }
  box(wall,-35.17,3,19,1.36,14,38);
  box(wall,4.35,3,9.05,1.08,14,16.6);
  box(wall,4.35,3,28.95,1.08,14,16.6);
  box(soffit,-15.8,9.63,19,39.02,.85,38);
  box(soffit,-15.75,-2.08,19,39.12,.9,38);
  box(metal,-15.35,-.24,19,38.4,.48,2.77);
  // Recessed joints between catwalk plates and continuous edge channels.
  for(const s of [-1,1]){
    box(steel,-15.35,.005,19+s*1.09,38.3,.01,.047);
    box(rubber,-15.35,.004,19+s*1.16,38.3,.008,.076);
  }
  for(let i=0;i<17;i++)box(rubber,3.45-i*2.2,.003,19,.017,.006,2.12);
  box(wall,-34.53,.59,19,.23,1.18,2.8);
  const pierBases=[];
  const aisle=[],fixtures=[];
  for(let i=0;i<6;i++){
    const inset=lit("Aisle "+i,.33,.23,.11);
    aisle.push(inset);
    const x=1.6-i*6.6;
    box(wall,x,7.72,19,1.26,2.97,37.2);
    // Strap each run to its girder. The bay over 006 carries the takeoffs,
    // so put its support against the edge of the beam.
    const sx=i===1?x+.235:x;
    const path=mains[0],at=path.findIndex(p=>p.x>=sx);
    const a=path[at-1],b=path[at];
    const line=a.y+(b.y-a.y)*(sx-a.x)/(b.x-a.x);
    for(const side of [-1,1]){
      const axis=19+side*1.98;
      box(steel,sx,line-.126,axis,.078,.068,1.076);
      for(const offset of [-.49,.49]){
        box(metal,sx,(6.235+line-.092)/2,axis+offset,.089,6.235-line+.092,.052);
      }
    }
    for(const s of [-1,1]){
      for(const d of [5.35,12]){
        pierBases.push(...B.Matrix.Translation(x,datum,19+s*d).asArray());
      }
      box(amber,x,.28,19+s*1.26,.28,.048,.07);
      box(inset,x,.81,19+s*1.276,1.05,.044,.052);
    }
    box(metal,x,6.08,19,.48,.32,2.56);
    const lens=lit("Bay light "+i,1.18,1.29,1.16);
    fixtures.push(lens);
    box(lens,x,5.89,19,.22,.065,2.3);
  }
  for(const [part,mat] of [[castings.pier,wall],[castings.relief,soffit]]){
    const form=mat.clone(part.name);
    // Contact darkening under the flared head and down at the service trench.
    const xyz=part.getVerticesData("position"),tone=[];
    for(let i=0;i<xyz.length;i+=3){
      const h=xyz[i+1];
      const v=(part===castings.relief?.44:1)*(.48+.52*ease((h+1.5)/2.8))*(1-.6*ease((h-4.1)/2.14));
      tone.push(v,v,v,1);
    }
    part.setVerticesData("color",tone);
    part.material=form;
    part.thinInstanceSetBuffer("matrix",new Float32Array(pierBases),16,true);
  }
  light(1.5,4.25,19,3.5,10);light(-6,4.2,19,3,9);
  light(-17.8,5,20,3.5,13);light(-31,4,18,3,11);

  // A single lathed, UV-wrapped pressure shell repeated across 16 banks.
  // Broad ceramic glaze, seams, retaining bands and vent slots share a map.
  const paint=TEX.raster(scene,"Porcelain",256,256,true);
  const c=paint.ctx;
  for(let y=0;y<256;y++){
    const shade=Math.floor(75+110*Math.sin(Math.PI*y/256)**.48);
    c.fillStyle='rgb('+shade+','+shade+','+(shade-13)+')';c.fillRect(0,y,256,1);
  }
  for(let i=0;i<1650;i++){
    c.fillStyle=i%2?"#16181713":"#f0e2bf18";c.fillRect(rng()*256,rng()*256,1,1+rng()*13);
  }
  for(const y of [28,154,209,217]){
    c.fillStyle="#292f32";c.fillRect(0,y,256,5);
    c.fillStyle="#c7b08b";c.fillRect(0,y+5,256,1);
  }
  for(let x=0;x<256;x+=32){
    c.fillStyle="#353a3866";c.fillRect(x,0,1,256);
    for(let j=0;j<5;j++){
      c.fillStyle="#c8c6aa";c.fillRect(x+j*5+3,35,3,11);
      c.fillStyle="#393d39";c.fillRect(x+j*5+3,34,3,11);
    }
    for(const y of [30,156,211]){
      c.fillStyle="#aaa591";c.fillRect(x+5,y,4,3);
      c.fillStyle="#161c1d";c.fillRect(x+6,y,2,2);
    }
  }
  paint.upload();
  const shell=new B.StandardMaterial("Fired ceramic",scene);
  shell.diffuseTexture=paint.texture;shell.emissiveColor.set(.116,.145,.154);
  shell.specularColor.set(.14,.13,.11);
  const profile=[[.35,0],[.51,.2],[.59,.62],[.59,1.02],[.54,1.45],[.43,1.79],[.29,2.01],[.14,2.1],[0,2.1]];
  if(pause)await pause();
  const pod=buildFaultPod(g,datum,profile,shell,metal,steel,rubber,pair,mains,castings);
  // Only the two banks along the walk can be approached. Behind them
  // retain the shoulder and crown, with a shared eight-sided shell.
  // Share the moving parts across the banks. Only 006 needs the full drive.
  const wave=[],parts=new Map();
  function moving(name,mat,make,x,y,z){
    let mesh=parts.get(name);
    if(mesh)mesh=mesh.createInstance(name);
    else{
      mesh=make();mesh.name=name;mesh.material=mat;parts.set(name,mesh);
    }
    mesh.layerMask=4;mesh.isPickable=false;
    mesh.position.set(x,datum+y,z);
    return mesh;
  }
  // Grow from the two pump outlets to the existing overhead supply runs.
  // The same second UV channel as 006 carries the moving pulse.
  function branches(x,z){
    const side=Math.sign(z-19),hoses=[];
    for(const hand of [-1,1]){
      const main=mains[hand<0?0:2],end=x+hand*.94;
      const next=main.findIndex(p=>p.x>=end);
      const a=main[next-1],b=main[next];
      const y=a.y+(end-a.x)*(b.y-a.y)/(b.x-a.x);
      const path=B.Curve3.CreateCatmullRomSpline([
        new V(x+hand*.693,1.77,z-side*.19),
        new V(x+hand*.72,1.99,z+side*.22),
        new V(x+hand*.51,2.54,z+side*.39),
        new V(x+hand*.74,3.15,z+side*.19),
        new V(x+hand*(hand<0?.49:.67),4.13,z),
        new V(end,y-.5,19+side*(a.z-19)),
        new V(end,y,19+side*(a.z-19))
      ],5,false).getPoints();
      const tube=B.MeshBuilder.CreateTube("Bank graft",{path,radius:.067,tessellation:7},scene);
      const stride=tube.getTotalVertices()/path.length;
      const uv=new Float32Array(tube.getTotalVertices()*2);
      for(let i=0;i<path.length;i++)for(let j=0;j<stride;j++){
        const k=2*(i*stride+j);
        uv[k]=hand*i/(path.length-1);uv[k+1]=.5;
      }
      tube.setVerticesData("uv2",uv);
      tube.position.y=datum;tube.layerMask=4;tube.isPickable=false;
      tube.material=pod.sheathing;tube.setEnabled(false);
      hoses.push(tube);
    }
    return age=>{
      for(let i=0;i<hoses.length;i++){
        const tube=hoses[i],k=ease((age-1.04-i*.23)/1.85);
        const rings=Math.floor(k*30);
        if(!rings)continue;
        tube.setEnabled(true);
        tube.subMeshes[0].indexCount=tube.getTotalIndices()*rings/30;
      }
    };
  }
  function follower(x,z,delay){
    // A steel corbel carries the foot back to the nearest girder.
    const girder=1.6-6.6*Math.round((1.6-x)/6.6);
    const reach=Math.abs(x-girder);
    box(steel,(x+girder)/2,6.32,z,reach+.66,.17,.66);
    box(metal,(x+girder)/2,6.55,z,reach+.23,.31,.19);
    const mechanism=pod.bankMechanism(x,z);
    const piston=(name,mat,d,y,h)=>moving(name,mat,()=>B.MeshBuilder.CreateCylinder(name,
      {diameter:d,height:h,tessellation:10},scene),x,y,z);
    const rod=piston("Bank ram",steel,.19,.66,1);
    const shoe=piston("Bank foot",metal,.51,1.27,.14);
    const ring=piston("Bank contact",pair,.36,1.15,.068);
    const seal=piston("Bank seal",pair,.33,1.06,.07);
    piston("Bank sleeve",metal,.53,.36,1.35);
    for(const h of [.24,.71,.97])piston("Bank collar",steel,.61,h,.083);
    wave.push({delay,mechanism,grow:branches(x,z),rod,shoe,ring,seal,hit:false});
  }
  function cascade(t){
    for(const part of wave){
      const {delay,mechanism,rod,shoe,ring,seal}=part;
      const age=t-delay;
      if(age<0)continue;
      mechanism(age);
      if(age<3.3)part.grow(age);
      if(part.hit)continue;
      const lift=4.895*ease((age-.28)/.87);
      rod.scaling.y=1+lift;rod.position.y=datum+.66+lift/2;
      shoe.position.y=datum+1.27+lift;
      ring.position.y=datum+1.15+lift;
      seal.position.y=datum+1.06+lift*.29;
      seal.scaling.y=1+lift*.88;
      if(age>=1.15){part.hit=true;SOUND.play("impact")}
    }
  }
  // Each bay shares a pair of instanced shells and one small vascular map.
  // Advance the front through the banks without updating individual vessels.
  const bays=Array.from({length:5},(_,index)=>{
    const mat=shell.clone("Bank glaze "+index);
    const veins=TEX.raster(scene,"Collateral "+index,128,128,true);
    const ctx=veins.ctx,random=TEX.rng(72+index);
    ctx.fillStyle="black";ctx.fillRect(0,0,128,128);
    function twig(x,y,angle,len,depth){
      ctx.beginPath();ctx.moveTo(x,y);
      for(let k=0;k<6;k++){
        angle+=.38*(random()-.5);
        x+=Math.cos(angle)*len/6;y+=Math.sin(angle)*len/6;ctx.lineTo(x,y);
      }
      ctx.lineWidth=.7+depth*.31;
      ctx.strokeStyle=depth>1?"#ffad51":"#de5b19";ctx.stroke();
      if(depth){
        twig(x,y,angle-.22,len*.8,depth-1);
        twig(x,y,angle+.7,len*.64,depth-1);
      }
    }
    for(let k=0;k<7;k++)twig(18*k,126,-1.8,30+random()*14,4);
    veins.upload();mat.emissiveTexture=veins.texture;
    mat.emissiveTexture.level=0;mat.useEmissiveAsIllumination=true;
    return {mat,front:[],rear:[]};
  });
  const addresses=TEX.raster(scene,"Storage addresses",256,256,true);
  const labels=lit("Data plates",0,0,0);
  labels.emissiveTexture=addresses.texture;
  const ink=addresses.ctx;
  ink.fillStyle="#171e20";ink.fillRect(0,0,256,256);ink.fillStyle="#e3d9bb";
  ink.textAlign="center";ink.font="bold 19px monospace";
  // Leave the two cradles beside the keyboard closed. The first pair
  // must be in front of a player who has just turned away from the CRT.
  const openingOrder=[13,11,9,6,3];
  for(let row=0;row<16;row++){
    const side=row<8?-1:1,z=19+side*(2.27+2.07*(row%8));
    box(soffit,-16.1,-1.29,z,36,.76,1.67);
    for(let i=0;i<16;i++){
      const x=.2-i*2.2;
      const front=row===0||row===8;
      const duplicate=front&&i===2;
      const open=row===0&&i===0,primary=row===8&&i===2;
      const address=duplicate?"006":String(row===0 ? (i===6 ? 2 : i) : 16+i).padStart(3,"0");
      if(front){
        const socket=B.MeshBuilder.CreateCylinder("Cradle",{diameter:1.23,height:.29,tessellation:12},scene);
        add(metal,socket,x,-.8,z);
      }
      const order=openingOrder.indexOf(i),follows=front&&order>=0;
      const bay=bays[Math.max(0,openingOrder.findLastIndex(slot=>slot>=i))];
      if(follows)follower(x,z,.3+order*1.25+(row?.32:0));
      else if(!open&&!primary)(front?bay.front:bay.rear).push(...B.Matrix.Translation(x,datum-.65,z).asArray());
      else if(open){
        const hollow=B.MeshBuilder.CreateLathe("Vacant sleeve",{
          shape:[[.55,0],[.67,.38],[.67,.58],[.61,.61],[.58,.55],[.52,.12],[.1,.09]].map(([r,h])=>new V(r,h,0)),
          tessellation:20,sideOrientation:B.Mesh.DOUBLESIDE},scene);
        add(steel,hollow,x,-.65,z);
        for(const d of [-1,1])box(steel,x+d*.59,.09,z,.1,.58,.14);
        cable(.058,[x,-.43,z],[x,.23,z-.08],[x+.44,.42,z],[x+.95,-.9,z]);
      }
      if(front){
        const slot=(row?16:0)+i,u=slot%4*64,v=Math.floor(slot/4)*32;
        ink.fillText(address,u+32,v+23);
        const plate=B.MeshBuilder.CreatePlane("Serial",{width:.47,height:.235},scene);
        plate.rotation.y=side<0?Math.PI:0;
        const uv=plate.getVerticesData("uv");
        for(let k=0;k<uv.length;k+=2){
          uv[k]=(u+1+62*uv[k])/256;uv[k+1]=1-(v+1+30*(1-uv[k+1]))/256;
        }
        plate.setVerticesData("uv",uv);
        // The vacant socket has no shell to carry its number.
        if(open||primary||follows)box(metal,x,.76,19+side*1.31,.53,.27,.093);
        const onRail=open||primary||follows;
        add(labels,plate,x,onRail ? .76 : .26,onRail ? 19+side*1.26 : z-side*.598);
        cable(.052,[x+.31,-.51,z-side*.45],[x+.71,.26,z-side*.29],
          [x+.89,.13,z],[x+.91,-.93,z+.21]);
      }
      if(!open&&!primary&&!follows){
        const lamp=duplicate?secondary:bank;
        box(lamp,x,1.47,z,.147,.082,.147);
        if(front){
          box(metal,x,1.05,z-side*.455,.248,.108,.107);
          box(lamp,x,1.05,z-side*.515,.196,.066,.022);
        }
      }
    }
  }
  if(pause)await pause();
  // The terminal closes the axis of the vault, facing the entire walk.
  bounds.solid.push([-34.5,18.24,datum,-32.74,19.76,datum+2.34]);
  const trim=stock("Oxide safety band",.56,c=>{
    c.fillStyle="#cc5821";c.fillRect(0,0,256,128);
    for(let i=0;i<180;i++){
      c.fillStyle=i%4?"#56271985":"#c1af88";
      c.fillRect(wear()*256,wear()*128,1+wear()*4,1);
    }
  });
  const enamel=stock("Return station enamel",.41,c=>{
    c.fillStyle="#718784";c.fillRect(0,0,256,128);
    for(let i=0;i<128;i++){
      c.fillStyle=wear()<.5?"#1e34341a":"#cfd5b91a";c.fillRect(0,i,256,1);
    }
  });
  const bezel=stock("Recessed CRT mask",.44,c=>{
    c.fillStyle="#233038";c.fillRect(0,0,256,128);
    for(let i=0;i<128;i+=4){
      c.fillStyle="#10171c";c.fillRect(0,i,256,1);
      c.fillStyle="#54605f";c.fillRect(0,i+1,256,1);
    }
  });
  // Project the stipple in local metres. Preserve the original baked normals.
  for(const [part,mat] of [[castings.cabinet,enamel],[castings.fascia,bezel],[castings.stripe,trim]]){
    const xyz=part.getVerticesData("position"),norm=part.getVerticesData("normal");
    const coords=[],tint=[];
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      const side=Math.abs(norm[i])>.72,top=Math.abs(norm[i+1])>.72;
      coords.push((side?z:x)*1.5,(top?z:y)*3);
      const edge=part===castings.fascia&&y>1.16?.51+.49*ease((-z-.005)/.073):1;
      tint.push(edge,edge,edge,1);
    }
    part.setVerticesData("uv",coords);part.setVerticesData("color",tint);
    part.rotationQuaternion=null;
    part.rotation.y=-Math.PI/2;
    part.material=mat;part.position.set(-33.552,datum,19);
  }
  box(opal,-33.462,2.174,19,.014,.018,.905);
  // Louvered line bays share a face print. The two pilots inherit the same
  // beat and cutover as the actual primary and secondary cradles.
  const grille=stock("Line cabinet",.32,c=>{
    c.fillStyle="#253534";c.fillRect(0,0,256,128);
    for(let i=0;i<128;i+=16){
      c.fillStyle="#0c1517";c.fillRect(8,i+4,240,8);
      c.fillStyle="#485955";c.fillRect(8,i+12,240,3);
      c.fillStyle="#829087";c.fillRect(8,i+12,240,1);
    }
  });
  const bankTag=TEX.raster(scene,"Line legends",256,32,true),legend=bankTag.ctx;
  legend.fillStyle="#0d191c";legend.fillRect(0,0,256,32);
  legend.fillStyle="#e1d4b9";legend.font="bold 20px monospace";legend.textAlign="center";
  legend.fillText("PRIMARY",64,23);legend.fillText("SECONDARY",192,23);
  scuff(legend,256,32,400);bankTag.upload();
  const legends=lit("Line designation",0,0,0);
  legends.emissiveTexture=bankTag.texture;bankTag.texture.level=.56;
  for(const side of [-1,1]){
    const z=19+side*1.57;
    box(metal,-34.32,2.1,z,.36,3.62,1.06);
    box(steel,-34.124,2.05,z,.056,3.42,.96);
    const panel=B.MeshBuilder.CreatePlane("Louvres",{width:.89,height:3.26},scene);
    panel.rotation.y=-Math.PI/2;
    const slots=panel.getVerticesData("uv").map((n,i)=>i%2?n*7:n);
    panel.setVerticesData("uv",slots);add(grille,panel,-34.09,2.05,z);
    box(metal,-34.03,1.68,z,.135,.392,.94);
    box(side<0?pair:secondary,-33.95,1.785,z,.04,.033,.55);
    const strip=B.MeshBuilder.CreatePlane("Line ID",{width:.68,height:.17},scene);
    strip.rotation.y=-Math.PI/2;
    strip.setVerticesData("uv",strip.getVerticesData("uv").map((v,i)=>i%2?v:(v+(side>0?1:0))*.5));
    add(legends,strip,-33.954,1.62,z);
    // Recessed slotted studs in the orange band.
    for(const y of [1.27,1.99]){
      collar(rubber,-33.45,y,19+side*.663,.015,.008,true);
      collar(steel,-33.444,y,19+side*.663,.011,.006,true);
      box(metal,-33.44,y,19+side*.663,.003,.003,.019).rotation.x=side*.65;
    }
    box(metal,-34.049,.944,19+side*1.31,.09,.226,.23);
    collar(steel,-33.993,.944,19+side*1.31,.094,.067,true);
    for(let i=0;i<3;i++){
      const port=19+side*(1.27+.29*i);
      collar(steel,-34.27,3.932,port,.109,.095);
      collar(trim,-34.27,4.003,port,.101,.044);
    }
    for(let i=0;i<2;i++){
      const x=-33.84-i*.26,d=19+side*(.51-.17*i);
      const path=B.Curve3.CreateCatmullRomSpline([
        new V(-34.18,3.28-i*.23,19+side*1.16),new V(x,3.18-i*.23,19+side*.88),
        new V(x,2.72-i*.13,d),new V(x,2.26,d)],5,false).getPoints();
      add(jacket,run("Console lead",path,i?.041:.058,1.32),0,0,0);
      collar(metal,x,2.274,d,.086,.092);
      collar(trim,x,2.326,d,.071,.028);
      collar(steel,x,2.372,d,.063,.064);
    }
  }
  // Recessed convex tube with chamfered corners, a fixed printed surround
  // and a separate live phosphor raster.
  const screen=TEX.raster(scene,"B1 operator CRT",256,192,true);
  const phosphor=lit("Vault monitor",0,0,0);
  phosphor.emissiveTexture=screen.texture;
  const tube=new B.Mesh("Service CRT",scene),data=new B.VertexData();
  const positions=[],uv=[],indices=[];
  for(let j=0;j<=8;j++)for(let i=0;i<=12;i++){
    const u=i/6-1,v=j/4-1,corner=Math.abs(u*v);
    positions.push(.038*(1-u*u)*(1-v*v),.44*v*(1-.057*corner**6),.584*u*(1-.04*corner**6));
    uv.push(i/12,j/8);
    const k=j*13+i;
    if(i&&j)indices.push(k-14,k-1,k,k-14,k,k-13);
  }
  data.positions=positions;data.uvs=uv;data.indices=indices;data.normals=[];
  B.VertexData.ComputeNormals(positions,indices,data.normals);
  data.applyToMesh(tube);
  phosphor.backFaceCulling=false;
  add(phosphor,tube,-33.552,1.63,19);
  // The deep operator shelf keeps the whole CRT within the vertical FOV.

  // A stamped strip on the deck nose, at the same pitch as the B1 keys.
  const label=TEX.raster(scene,"B1 equipment tag",256,32,true);
  const tag=label.ctx;
  tag.fillStyle="#191f1e";tag.fillRect(0,0,256,32);
  tag.fillStyle="#8f351a";tag.fillRect(0,0,49,32);
  tag.fillStyle="#ded7bf";tag.font="bold 20px monospace";tag.fillText("B1",11,23);
  tag.font="bold 13px monospace";tag.fillText("MC / 04",60,15);
  tag.font="10px monospace";tag.fillText("RETURN CONTROL",60,27);
  for(let j=0;j<38;j++)tag.fillRect(165+2*j,6,1+(j%3===1),j%4?16:20);
  label.upload();
  const decal=lit("Station identification",0,0,0);
  decal.emissiveTexture=label.texture;label.texture.level=.69;
  const badge=B.MeshBuilder.CreatePlane("Station plate",{width:.417,height:.052},scene);
  badge.rotation.y=-Math.PI/2;
  add(decal,badge,-32.759,.92,18.67);
  const caps=[];
  const board=TEX.raster(scene,"Storage keyboard",256,64,true);
  const inkboard=board.ctx;
  inkboard.fillStyle="#151c1b";inkboard.fillRect(0,0,256,64);
  inkboard.font="bold 9px monospace";inkboard.textAlign="center";
  ["1234567890-","QWERTYUIOP","ASDFGHJKL","ZXCVBNM"].forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      const x=7+j*5+i*17,y=2+j*15;
      caps.push([x,y,15,14]);
      inkboard.fillStyle="#827d65";inkboard.fillRect(x,y,15,14);
      inkboard.fillStyle="#d0c7ad";inkboard.fillRect(x,y,15,11);
      inkboard.fillStyle="#252625";inkboard.fillText(row[i],x+7,y+9);
    }
  });
  for(const [x,y,w,legend] of [[144,47,43,"CLR"],[202,6,21,"<"],[226,6,22,">"]]){
    caps.push([x,y,w,14]);
    inkboard.fillStyle="#495251";inkboard.fillRect(x,y,w,14);
    inkboard.fillStyle="#7e8c85";inkboard.fillRect(x,y,w,11);
    inkboard.fillStyle="#171913";inkboard.fillText(legend,x+w/2,y+9);
  }
  caps.push([202,29,46,29]);
  inkboard.fillStyle="#be522a";inkboard.fillRect(202,29,46,29);
  inkboard.fillStyle="#f5d8a4";inkboard.fillText("EXEC",225,47);

  board.upload();
  const keyboard=lit("Service keys",0,0,0);
  keyboard.emissiveTexture=board.texture;
  const slope=-Math.atan(1/6);
  const keywell=box(metal,-33.134,1.076,19,.372,.018,1.247);
  keywell.rotation.z=slope;
  for(const [x,y,w,h] of caps){
    const offset=(y+h/2-32)*.0051;
    const cap=box(keyboard,-33.131+offset*Math.cos(slope),1.096+offset*Math.sin(slope),
      19+((x+w/2)/256-.5)*1.21,h*.0051,.027,w*1.21/256);
    cap.rotation.z=slope;
    const positions=cap.getVerticesData("position"),uv=cap.getVerticesData("uv");
    for(let i=0;i<uv.length/2;i++){
      uv[i*2]=(x+(positions[i*3+2]<0?.5:w-.5))/256;
      uv[i*2+1]=1-(y+(positions[i*3+1]<0||positions[i*3]>0?h-.5:.5))/64;
    }
    cap.setVerticesData("uv",uv);
  }
  const space=box(steel,-32.897,1.043,18.84,.056,.029,.434);
  space.rotation.z=slope;
  const speaker=box(metal,-33.36,1.114,19, .113,.009,1.15);
  speaker.rotation.z=-Math.atan(1/6);
  for(let i=-16;i<=16;i++){
    const slot=box(rubber,-33.358,1.12,19+.018*i,.076,.006,.009);
    slot.rotation.z=-Math.atan(1/6);
  }
  box(trim,-33.358,1.121,19+.458,.043,.008,.123).rotation.z=-Math.atan(1/6);
  function reading(state){
    const c=screen.ctx;
    c.fillStyle="#091716";c.fillRect(0,0,256,192);
    c.save();
    // Keep the bottom scanlines clear at the closest standing position.
    c.scale(1,.89);
    c.fillStyle="#aec5ab";c.fillRect(5,5,246,23);
    c.textAlign="center";c.font="bold 15px monospace";
    c.fillStyle="#132521";c.fillText("B1   PATIENT STORAGE",128,22);
    c.fillStyle="#ffc579";c.font="bold 21px monospace";
    if(state>=2){
      c.fillText("CIRCULATION",128,61);
      c.fillText("RESTORED",128,86);
      c.fillStyle="#d6e6c9";c.font="bold 16px monospace";
      c.fillText("006   72 BPM",128,120);
      c.fillText(state===2?"CALL BED LIFT":"B2  SURGICAL SERVICES",128,154);
      c.restore();screen.upload();return;
    }
    c.fillText(state?"LINE ISOLATED":"DUPLICATE ADDRESS",128,56);
    c.textAlign="left";c.font="bold 16px monospace";c.fillStyle="#d6e6c9";
    c.fillText("006  PRIMARY   "+(state?"144":" 72")+" BPM",12,88);
    c.fillText("006  SECONDARY "+(state?" OPEN":" 72 BPM"),12,111);
    c.fillStyle="#698878";c.fillRect(10,125,236,2);
    c.textAlign="center";c.fillStyle="#ffd18b";c.font="bold 16px monospace";
    c.fillText(state?"CHECK CIRCULATION":"ISOLATE SECONDARY",128,151);
    c.fillText(state?"AT PRIMARY 006":"OCCUPANT",128,173);
    c.restore();
    c.fillStyle="#061b1428";
    for(let y=0;y<192;y+=3)c.fillRect(0,y,256,1);
    screen.upload();
  }
  reading(0);

  // Carry the indicator and safety lamps down the open shaft with the car.
  // These small emitters must read from the far end through the vault fog.
  const running=lit("Car running lights",1.72,1.33,.71);
  running.fogEnabled=false;
  function carPart(mat,x,y,z,w,h,d){
    const part=B.MeshBuilder.CreateBox("B1 car",{width:w,height:h,depth:d},scene);
    part.material=mat;part.parent=car;part.layerMask=4;part.isPickable=false;
    part.position.set(x,y,z);
  }
  for(const side of [-1,1])carPart(running,3.871,1.34,19+side*1.23,.028,2.59,.065);
  carPart(running,3.838,-.09,19,.03,.094,2.29);
  carPart(running,3.838,2.67,19,.03,.07,2.29);
  addresses.upload();
  for(const [index,bay] of bays.entries()){
    // Babylon stores the thin-instance matrix attributes on the geometry.
    // A clone shares those attributes and the last bay overwrites earlier rows.
    for(const front of [true,false]){
      const name=front?"Continuity vessels":"Rear storage rows";
      const transforms=front?bay.front:bay.rear;
      g.props("egg_006/"+(front?"front":"rear"),mesh=>{
        mesh.makeGeometryUnique();
        mesh.name=name+" "+index;mesh.layerMask=4;
        mesh.thinInstanceSetBuffer("matrix",new Float32Array(transforms),16,true);
      },{glaze:bay.mat});
    }
  }
  const callLight=lit("Lift call available",0,0,0);
  callLight.fogEnabled=false;
  box(callLight,-33.44,2.28,19,.12,.115,1.05);
  if(pause)await pause();
  for(const [mat,parts] of groups){
    const mesh=B.Mesh.MergeMeshes(parts,true,true);
    mesh.material=mat;mesh.layerMask=4;mesh.isPickable=false;mesh.freezeWorldMatrix();
  }
  let prepared=false,start=null,lastBeat=-1,disconnected=false;
  let turnAt=null,openedAt=null,restoredAt=null,called=false,waveAt=null;
  function atStation(){
    const p=g.player.position,dx=-33.55-p.x,dz=19-p.z,d=Math.hypot(dx,dz);
    return p.y===datum&&d<2.25&&
      dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.74*d;
  }
  function canIsolate(){return start===null&&atStation()}
  function recallAction(){
    if(restoredAt===null||called||g.player.position.y!==datum)return;
    if(atStation())return "callBedLift";
    if(g.player.position.x> -7)return "checkStation";
  }
  function callBedLift(){
    if(recallAction()!=="callBedLift")return;
    called=true;reading(3);SOUND.play("latch");
  }
  // B1 has sixteen rows of sixteen sockets. Address the duplicate on the
  // secondary line before the transfer relay can join the two pulses.
  const panel=$("#isolation"),keys=[...panel.querySelectorAll("[data-relay]")];
  const target=6,weights=keys.map((_,i)=>1<<(7-i));
  let address=0,failures=0,commitRoute=null;
  function previewRoute(rejected=false){
    const c=screen.ctx;
    const hint=[
      ["SECONDARY LINE","SET 8 ADDRESS BITS"],
      ["SERVICE / BIT WEIGHTS","FROM RIGHT: 1  2  4  8 ..."],
      ["ADD THE LIT VALUES","EXAMPLE: 005 = 4 + 1"]
    ][failures];
    c.save();
    c.fillStyle="#091716";c.fillRect(0,0,256,192);
    c.textAlign="center";c.font="bold 16px monospace";
    c.fillStyle="#b7d2b6";c.fillRect(5,5,246,23);
    c.fillStyle="#10231e";c.fillText("B1 / 256 ADDRESSES",128,22);
    c.fillStyle="#ffcb83";c.font="bold 20px monospace";
    c.fillText("ISOLATE 006",128,53);
    c.font="bold 14px monospace";c.fillStyle="#bdd5bf";
    c.fillText(rejected?"ADDRESS REJECTED":"SECONDARY / 0x06",128,74);
    keys.forEach((key,i)=>{
      const on=!!(address&weights[i]),x=25+i*29+(i>=4?3:0);
      key.setAttribute("aria-pressed",String(on));
      key.textContent=on?"1":"0";
      key.dataset.label=failures?String(weights[i]):"D"+(7-i);
      key.setAttribute("aria-label","Bit "+(7-i)+(failures?", value "+weights[i]:""));
      c.fillStyle=on?"#ffca79":"#243e36";c.fillRect(x-12,82,24,28);
      c.font="bold 21px monospace";c.fillStyle=on?"#132621":"#d0e3cd";
      c.fillText(key.textContent,x,104);
      c.font="bold 13px monospace";c.fillStyle=on?"#ffca79":"#a2bdae";
      c.fillText(failures?weights[i]:"D"+(7-i),x,126);
    });
    c.fillStyle="#6d897b";c.fillRect(10,134,236,1);
    c.font="bold 15px monospace";c.fillStyle="#b7d2b6";c.fillText(hint[0],128,155);
    c.fillStyle="#ffce86";c.fillText(hint[1],128,177);
    c.restore();screen.upload();
    $("#relayStatus").textContent="Isolate secondary address 006. "+
      (rejected?"Address rejected. ":"")+address.toString(2).padStart(8,"0")+". "+hint.join(". ");
  }
  keys.forEach((key,i)=>key.onclick=()=>{
    address^=weights[i];SOUND.play("catch");previewRoute();
  });
  $("#leaveRoute").onclick=()=>panel.close();
  $("#applyRoute").onclick=()=>{
    if(address!==target){
      failures=Math.min(2,failures+1);
      previewRoute(true);SOUND.play("catch");return;
    }
    panel.close();
    start=g.time;reading(1);SOUND.play("latch");commitRoute();
  };
  panel.onclose=()=>{
    if(start===null)reading(0);
    g.terminal=false;release();
  };
  function isolate(done){
    wearControls(panel);
    commitRoute=done;
    release();g.velocity.setAll(0);g.terminal=true;
    previewRoute();panel.showModal();
  }
  function prepare(){
    if(prepared)return;
    prepared=true;
    for(const l of sources)l.setEnabled(true);
    pod.prepare();
  }
  function update(inside){
    if(!inside){pod.update(false);return}
    prepare();
    if(panel.open){
      const cam=g.camera;
      // Frame the phosphor above the two touch banks, even on short screens.
      const height=innerHeight,strip=touchPrompt.matches?Math.min(80,Math.max(62,height*.19)):0;
      const scale=height/(height-strip);
      const dist=Math.max(1.21*scale,1.4/g.engine.getAspectRatio(cam))/(2*Math.tan(cam.fov/2));
      cam.position.set(-33.515+dist,datum+1.58-.605*(scale-1),19);
      cam.rotation.set(0,-Math.PI/2,0);
    }
    const elapsed=start===null?0:g.time-start;
    const cut=elapsed>.48;
    if(cut&&!disconnected){
      disconnected=true;reading(1);SOUND.play("catch");
    }
    if(turnAt===null&&elapsed>2.75&&(Math.sin(g.yaw)>.91||g.player.position.x> -28))turnAt=g.time;
    const reveal=turnAt===null?0:g.time-turnAt;
    // Let the player approach at their own pace. Keep the aisle and view free.
    const p=g.player.position,dx=-4.2-p.x,dz=21.27-p.z;
    if(openedAt===null&&reveal>=3.4&&Math.hypot(dx,dz)<6.6&&
        (dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>1||p.x>=-5)){
      openedAt=g.time;
      SOUND.play("unseal");
    }
    const age=openedAt===null?0:g.time-openedAt;
    if(age>=pod.connectedAt&&restoredAt===null){
      bypassBus.emissiveTexture=pod.flow;
      restoredAt=g.time;reading(2);SOUND.play("overload");
    }
    // Hold the first stroke until the player can see the aisle.
    if(called&&waveAt===null&&Math.sin(g.yaw)>.82){
      waveAt=g.time;SOUND.play("unseal");
    }
    const elapsedWave=waveAt===null?-1:g.time-waveAt;
    const phase=1.2*(g.time+Math.max(0,elapsed-.48)-Math.max(0,age-pod.connectedAt));
    const beat=options.motion?Math.pow(.5+.5*Math.cos(phase*2*Math.PI),4):.55;
    const skipped=options.motion&&!cut&&Math.floor(phase+.5)%7===4;
    secondary.emissiveColor.set(1.2,.72,.29).scaleInPlace(cut?.016:.19+beat*2);
    pair.emissiveColor.set(1.2,.72,.29).scaleInPlace(skipped?.02:.19+beat*2);
    if(Math.floor(phase)!==lastBeat){
      lastBeat=Math.floor(phase);
      if(Math.abs(g.player.position.x+4.2)<4.5&&!skipped&&openedAt===null)SOUND.play("monitor");
    }
    const armed=age>0;
    pod.update(true,armed,age,beat,phase,reveal);
    if(elapsedWave>=0)cascade(elapsedWave);
    if(turnAt===null)return;
    const guiding=restoredAt!==null&&!called;
    callLight.emissiveColor.set(1,.51,.12).scaleInPlace(guiding?1.35+.55*beat:0);
    const recover=ease((age-pod.connectedAt)/1.4)*(.31+.32*beat);
    faultLead.emissiveColor.set(1,.46,.12).scaleInPlace(armed?.64+beat:.04);
    for(let i=0;i<aisle.length;i++){
      const t=reveal-.35-(5-i)*.63;
      const k=1-.98*ease(t/.32)+recover;
      fixtures[i].emissiveColor.set(1.18,1.29,1.16).scaleInPlace(k);
      const lead=guiding?(g.time-restoredAt)%4.4-i*.55:-1;
      const chase=lead<0?0:options.motion?ease(lead/.2)*(1-ease((lead-.5)/.9)):1;
      aisle[i].emissiveColor.set(.33,.23,.11).scaleInPlace(k+chase*5);
    }
    discharge.texture.uOffset=1-reveal*1.49;
    discharge.texture.level=options.motion&&reveal<4.7?2.2:0;
    for(const l of sources){
      const t=reveal-.45-(l.position.x+31)*.103;
      l.intensity=l.metadata.power*(1-.92*ease(t/.7)+recover);
    }
    const dark=ease((reveal-.55)/3.4);
    bank.emissiveColor.set(.41,.27,.12).scaleInPlace(1-dark);
    shell.emissiveColor.set(.116,.145,.154).scaleInPlace(1-.74*dark+.24*recover);
    for(let i=0;i<bays.length;i++){
      const mat=bays[i].mat;
      mat.emissiveColor.copyFrom(shell.emissiveColor);
      mat.emissiveTexture.level=ease((elapsedWave-i*1.25)/.55)*(.36+.73*beat);
    }
  }
  return {wardPump:pod.wardPump,prepare,update,canIsolate,isolate,recallAction,callBedLift,get returning(){return waveAt!==null}};
}
