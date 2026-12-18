// B1 shares the bed lift. Draw the vault only below the shaft shutter.
// All construction heights here are relative to its service walk.
function buildStorage(g,bounds,datum,car){
  const scene=g.scene,groups=new Map(),sources=[];
  const rng=TEX.rng(256);
  function finish(key,ambient){
    const m=g.inks[key].clone("B1 "+key);
    m.emissiveColor.set(ambient*.81,ambient*.94,ambient);
    m.specularColor.setAll(.06);
    return TEX.isStone(key)?TEX.interiorStone(m):m;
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
  const bus=rubber.clone("Storage discharge");
  bus.emissiveTexture=discharge.texture;
  bus.useEmissiveAsIllumination=true;
  discharge.texture.coordinatesIndex=1;discharge.texture.level=0;
  function feed(path,r,delay){
    const tube=B.MeshBuilder.CreateTube("B1 feeder",{path,radius:r,tessellation:8},scene);
    const uv=new Float32Array(tube.getTotalVertices()*2);
    const stride=tube.getTotalVertices()/path.length;
    let distance=delay;
    for(let i=0;i<path.length;i++){
      if(i)distance+=V.Distance(path[i-1],path[i]);
      for(let j=0;j<stride;j++){
        const k=2*(i*stride+j);
        uv[k]=distance/7;uv[k+1]=.5;
      }
    }
    tube.setVerticesData("uv2",uv);
    add(bus,tube,0,0,0);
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
    l.includeOnlyWithLayerMask=4;l.range=reach;l.intensity=power;l.metadata={power};
    l.diffuse.set(.73,.87,.89);l.specular.setAll(.07);l.setEnabled(false);sources.push(l);
  }
  // Shaft and one long, guarded inspection aisle.
  bounds.walk.push([-34.3,17.98,datum,3.82,20.02,datum],[3.82,18.06,datum,5.74,19.94,datum]);
  const mains=[];
  for(const s of [-1,1]){
    box(wall,5,5.5,19+s*1.56,2.68,11,.44);
    box(steel,5.7,5.5,19+s*1.29,.18,11,.09);
    box(wall,-16,3,19+s*19,44,14,.82);
    box(steel,-15.35,.86,19+s*1.31,38.3,.075,.075);
    box(metal,-15.35,.13,19+s*1.31,38.3,.26,.11);
    for(let i=0;i<18;i++)box(metal,3.45-i*2.2,.47,19+s*1.31,.078,.94,.08);
    for(let n=0;n<3;n++){
      const z=19+s*(1.67+n*.31);
      const branch=new V(-4.2,5.77,z);
      const sweep=pts=>B.Curve3.CreateCatmullRomSpline(pts,6,false).getPoints();
      const west=sweep([new V(-34.5,4.54,z),new V(-30,6.9,z),new V(-21,5.3,z),new V(-12,6.9,z),branch]);
      const east=sweep([branch,new V(-3,5.65,z),new V(4,6.72,z)]);
      feed(west,.092,n);feed(east,.092,31+n);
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
  box(wall,-34.53,.59,19,.23,1.18,2.8);
  const aisle=[],fixtures=[];
  for(let i=0;i<6;i++){
    const inset=lit("Aisle "+i,.33,.23,.11);
    aisle.push(inset);
    const x=1.6-i*6.6;
    box(wall,x,7.72,19,1.26,2.97,37.2);
    for(const s of [-1,1]){
      for(const d of [5.35,12]){
        box(wall,x,2.43,19+s*d,1.06,8.2,.86);
        box(soffit,x,5.71,19+s*d,1.55,1.32,2.48);
      }
      box(amber,x,.28,19+s*1.26,.28,.048,.07);
      box(inset,x,.81,19+s*1.276,1.05,.044,.052);
    }
    box(metal,x,6.08,19,.48,.32,2.56);
    const lens=lit("Bay light "+i,1.18,1.29,1.16);
    fixtures.push(lens);
    box(lens,x,5.89,19,.22,.065,2.3);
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
    for(let j=0;j<5;j++)c.fillRect(x+j*5+3,34,3,11);
  }
  paint.upload();
  const shell=new B.StandardMaterial("Fired ceramic",scene);
  shell.diffuseTexture=paint.texture;shell.emissiveColor.set(.116,.145,.154);
  shell.specularColor.set(.14,.13,.11);
  const profile=[[.35,0],[.51,.2],[.59,.62],[.59,1.02],[.54,1.45],[.43,1.79],[.29,2.01],[.14,2.1],[0,2.1]];
  const template=B.MeshBuilder.CreateLathe("Continuity vessels",{
    shape:profile.map(([x,y])=>new V(x,y,0)),tessellation:12
  },scene);
  template.material=shell;template.layerMask=4;template.isPickable=false;
  const pod=buildFaultPod(g,datum,profile,shell,metal,steel,rubber,pair,mains);
  // Only the two banks along the walk can be approached. Behind them
  // retain the shoulder and crown, with a shared eight-sided shell.
  const distant=B.MeshBuilder.CreateLathe("Rear storage rows",{
    shape:[0,2,4,6,8].map(i=>new V(...profile[i],0)),tessellation:8
  },scene);
  distant.material=shell;distant.layerMask=4;distant.isPickable=false;
  const rear=[],instances=[],addresses=TEX.raster(scene,"Storage addresses",256,256,true);
  const labels=lit("Data plates",0,0,0);
  labels.emissiveTexture=addresses.texture;
  const ink=addresses.ctx;
  ink.fillStyle="#171e20";ink.fillRect(0,0,256,256);ink.fillStyle="#e3d9bb";
  ink.textAlign="center";ink.font="bold 19px monospace";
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
      if(!open&&!primary)(front?instances:rear).push(...B.Matrix.Translation(x,datum-.65,z).asArray());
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
          uv[k]=(u+64*uv[k])/256;uv[k+1]=1-(v+32*(1-uv[k+1]))/256;
        }
        plate.setVerticesData("uv",uv);
        // The vacant socket has no shell to carry its number.
        if(open||primary)box(metal,x,.76,19+side*1.31,.53,.27,.093);
        const onRail=open||primary;
        add(labels,plate,x,onRail ? .76 : .26,onRail ? 19+side*1.26 : z-side*.598);
        cable(.052,[x+.31,-.51,z-side*.45],[x+.71,.26,z-side*.29],
          [x+.89,.13,z],[x+.91,-.93,z+.21]);
      }
      if(!open&&!primary){
        const lamp=duplicate?secondary:bank;
        box(lamp,x,1.47,z,.147,.082,.147);
        if(front){
          box(metal,x,1.05,z-side*.455,.248,.108,.107);
          box(lamp,x,1.05,z-side*.515,.196,.066,.022);
        }
      }
    }
  }
  // The terminal closes the axis of the vault, facing the entire walk.
  bounds.solid.push([-34.5,18.24,datum,-32.74,19.76,datum+2.34]);
  const trim=finish("steel",.32);
  trim.diffuseColor.set(.95,.36,.13);
  const enamel=finish("iron",.49);
  enamel.diffuseColor.set(.65,.76,.7);
  box(metal,-34.05,.53,19,.83,1.06,1.22);
  box(enamel,-34.07,1.62,19,.74,1.23,1.46);
  box(trim,-33.68,1.62,19,.08,1.11,1.32);
  box(rubber,-33.61,1.62,19,.092,1.064,1.27);
  box(metal,-33.95,2.255,19,1.01,.082,1.51);
  box(opal,-33.49,2.201,19,.063,.026,1.12);
  for(const side of [-1,1]){
    box(enamel,-33.73,1.61,19+side*.702,.42,1.18,.102);
    box(metal,-33.78,.5,19+side*.515,.59,1,.11);
    cable(.049,[-34,2.28,19+side*.54],[-34.1,2.98,19+side*.47],
      [-34.24,3.81,19+side*1.41],[-34.48,4.54,19+side*1.7]);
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
  box(metal,-33.48,1.012,19,1.46,.133,1.46);
  box(trim,-32.747,1.023,19,.036,.048,1.36);
  box(rubber,-32.87,1.084,19,.15,.024,1.22);
  const board=TEX.raster(scene,"Storage keyboard",256,64,true);
  const inkboard=board.ctx;
  inkboard.fillStyle="#151c1b";inkboard.fillRect(0,0,256,64);
  inkboard.font="bold 9px monospace";inkboard.textAlign="center";
  ["1234567890-","QWERTYUIOP","ASDFGHJKL","ZXCVBNM"].forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      const x=7+j*5+i*17,y=2+j*15;
      inkboard.fillStyle="#827d65";inkboard.fillRect(x,y,15,14);
      inkboard.fillStyle="#d0c7ad";inkboard.fillRect(x,y,15,11);
      inkboard.fillStyle="#252625";inkboard.fillText(row[i],x+7,y+9);
    }
  });
  inkboard.fillStyle="#be522a";inkboard.fillRect(202,29,46,29);
  inkboard.fillStyle="#f5d8a4";inkboard.fillText("EXEC",225,47);
  for(let i=0;i<11;i++)inkboard.fillRect(202+i*4,5,1,15);
  board.upload();
  const keyboard=lit("Service keys",0,0,0);
  keyboard.emissiveTexture=board.texture;
  const deck=B.MeshBuilder.CreateGround("Operator keys",{width:1.21,height:.303},scene);
  deck.rotation.y=-Math.PI/2;
  add(keyboard,deck,-33.134,1.081,19);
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
    if(state===2){
      c.fillText("CIRCULATION",128,61);
      c.fillText("RESTORED",128,86);
      c.fillStyle="#d6e6c9";c.font="bold 16px monospace";
      c.fillText("006   72 BPM",128,120);
      c.fillText("RETURN VIA B1 MAINS",128,154);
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
  distant.thinInstanceSetBuffer("matrix",new Float32Array(rear),16,true);
  template.thinInstanceSetBuffer("matrix",new Float32Array(instances),16,true);
  for(const [mat,parts] of groups){
    const mesh=B.Mesh.MergeMeshes(parts,true,true);
    mesh.material=mat;mesh.layerMask=4;mesh.isPickable=false;mesh.freezeWorldMatrix();
  }
  let active=false,start=null,lastBeat=-1,disconnected=false;
  let turnAt=null,openedAt=null,dispatch=false;
  function canIsolate(){
    const p=g.player.position,dx=-33.55-p.x,dz=19-p.z,d=Math.hypot(dx,dz);
    return start===null&&p.y===datum&&d<2.25&&
      dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.74*d;
  }
  function isolate(){
    start=g.time;
    SOUND.play("latch");
  }
  function update(inside){
    if(active!==inside){
      active=inside;
      for(const l of sources)l.setEnabled(active);
    }
    if(!active){pod.update(false);return}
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
    if(age>=4.47&&!dispatch){
      dispatch=true;reading(2);SOUND.play("overload");
    }
    const phase=1.2*(g.time+Math.max(0,elapsed-.48)-Math.max(0,age-4.47));
    const beat=options.motion?Math.pow(.5+.5*Math.cos(phase*2*Math.PI),4):.55;
    const skipped=options.motion&&!cut&&Math.floor(phase+.5)%7===4;
    secondary.emissiveColor.set(1.2,.72,.29).scaleInPlace(cut?.016:.19+beat*2);
    pair.emissiveColor.set(1.2,.72,.29).scaleInPlace(skipped?.02:.19+beat*2);
    if(Math.floor(phase)!==lastBeat){
      lastBeat=Math.floor(phase);
      if(Math.abs(g.player.position.x+4.2)<4.5&&!skipped&&openedAt===null)SOUND.play("monitor");
    }
    const armed=age>0;
    pod.update(true,armed,age,beat);
    if(turnAt===null)return;
    const recover=ease((age-4.47)/1.4)*(.31+.32*beat);
    faultLead.emissiveColor.set(1,.46,.12).scaleInPlace(armed?.64+beat:.04);
    for(let i=0;i<aisle.length;i++){
      const t=reveal-.35-(5-i)*.63;
      const k=1-.98*ease(t/.32)+recover;
      fixtures[i].emissiveColor.set(1.18,1.29,1.16).scaleInPlace(k);
      aisle[i].emissiveColor.set(.33,.23,.11).scaleInPlace(k);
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
  }
  return {update,canIsolate,isolate,get returning(){return dispatch}};
}
