// One service vessel drops out of the instance batch. The ceramic leaves split
// around a bypass that grafts the surviving circuit into the building.
function buildFaultPod(g,datum,profile,shell,metal,steel,rubber,lamp,mains,castings){
  const scene=g.scene,root=new B.TransformNode("Primary 006",scene);
  root.position.set(-4.2,datum-.65,21.27);
  const wear=TEX.rng(149);
  function fit(m,mat,parent=root,x=0,y=0,z=0){
    m.material=mat;m.parent=parent;m.position.set(x,y,z);
    m.layerMask=4;m.isPickable=false;
    return m;
  }
  const copper=steel.clone("Heat stained contacts");
  copper.diffuseColor.set(1,.48,.23);
  copper.emissiveColor.set(.42,.125,.025);
  const core=new B.StandardMaterial("Induction gap",scene);
  core.disableLighting=true;
  const jacket=rubber.clone("006 cable braid");
  jacket.emissiveColor.set(.09,.095,.1);
  jacket.specularColor.set(.28,.28,.24);
  jacket.specularPower=22;
  const glaze=shell.clone("006 ceramic");
  // The two open surfaces must stay visible on both sides of the split.
  glaze.backFaceCulling=false;
  const liner=metal.clone("006 interior");
  liner.backFaceCulling=false;
  // A single painted network conforms to the two moving porcelain skins.
  // Expose it from the seal outwards as the secondary line disconnects.
  const stainMap=TEX.raster(scene,"Subsurface circulation",128,256,true);
  const pen=stainMap.ctx,branch=TEX.rng(605);
  function trace(x,y,a,length,width,depth){
    pen.beginPath();pen.moveTo(x,y);
    for(let i=0;i<6;i++){
      a+=(branch()-.5)*.56;
      x+=Math.cos(a)*length/6;y+=Math.sin(a)*length/6;
      pen.lineTo(x,y);
    }
    pen.lineCap="round";
    pen.lineWidth=width+3;pen.strokeStyle="#ac3b1244";pen.stroke();
    pen.lineWidth=width;pen.strokeStyle=depth>1?"#ffc778":"#dc793b";pen.stroke();
    if(depth){
      trace(x,y,a-.22,length*.77,width*.8,depth-1);
      trace(x,y,a+.67,length*.62,width*.69,depth-1);
    }
  }
  for(let i=0;i<6;i++)trace(1,39+i*32,-.56+branch()*.44,29+branch()*14,2.7,4);
  stainMap.upload();stainMap.texture.hasAlpha=true;
  const leaves=[];
  for(const side of [-1,1]){
    const hinge=new B.TransformNode("006 split seal",scene);
    hinge.parent=root;
    const ink=new B.StandardMaterial("006 capillaries",scene);
    ink.disableLighting=true;ink.backFaceCulling=false;
    ink.diffuseTexture=stainMap.texture;ink.useAlphaFromDiffuseTexture=true;
    ink.emissiveTexture=stainMap.texture;
    const paths=profile.slice(1,-1).map(([r,y])=>Array.from({length:13},(_,i)=>{
      const a=i*Math.PI/24;
      return new V(side*(r+.004)*Math.sin(a),y,-(r+.004)*Math.cos(a));
    }));
    const skin=fit(B.MeshBuilder.CreateRibbon("Glaze traces",{pathArray:paths},scene),ink,hinge);
    skin.setEnabled(false);
    leaves.push({hinge,side,skin,ink});
    g.props("egg_006/"+(side<0?"left":"right"),(m,mat)=>fit(m,mat,hinge),{glaze,iron:liner});
    fit(B.MeshBuilder.CreateBox("006 indicator",{width:.096,height:.064,depth:.02},scene),
      lamp,hinge,side*.056,1.7,-.516);
    fit(B.MeshBuilder.CreateBox("006 crown",{width:.075,height:.084,depth:.14},scene),
      lamp,hinge,side*.04,2.119,0);
  }

  // A recessed socket remains visible after the blackout.
  for(const [r,y,mat] of [[.44,.19,steel],[.412,.22,copper],[.295,.246,rubber]]){
    fit(B.MeshBuilder.CreateCylinder("Pickup flange",{diameter:r*2,height:.064,tessellation:20},scene),mat,root,0,y);
  }
  // The backplane masks the next row through the open leaves. Reuse the
  // entry socket's three contact pattern, now with nothing seated in it.
  const back=TEX.raster(scene,"Vacant 006 receptacle",128,256,true);
  const c=back.ctx;
  c.fillStyle="#191e20";c.fillRect(0,0,128,256);
  for(let i=0;i<85;i++){
    c.fillStyle=i%2?"#9b92781b":"#00000042";
    c.fillRect(wear()*128,wear()*256,1,wear()*44);
  }
  for(const edge of [6,118]){
    c.fillStyle="#615746";c.fillRect(edge,14,4,223);
    for(let y=17;y<240;y+=11){
      c.fillStyle="#100f0d";c.fillRect(edge,y,4,5);
    }
  }
  for(const [r,color] of [[51,"#070808"],[48,"#766759"],[45,"#323937"],[38,"#111311"],[33,"#603c28"],[30,"#040606"]]){
    c.fillStyle=color;c.beginPath();c.arc(64,110,r,0,Math.PI*2);c.fill();
  }
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    for(const [r,color] of [[9,"#ac7947"],[6,"#1c1410"]]){
      c.fillStyle=color;c.beginPath();c.arc(64+Math.sin(a)*19,110-Math.cos(a)*19,r,0,Math.PI*2);c.fill();
    }
  }
  for(let i=0;i<7;i++){
    c.fillStyle="#070909";c.fillRect(27,180+7*i,74,4);
    c.fillStyle="#47473e";c.fillRect(27,184+7*i,74,1);
  }
  back.upload();
  const socket=new B.StandardMaterial("006 contact bed",scene);
  socket.disableLighting=true;socket.emissiveTexture=back.texture;
  fit(B.MeshBuilder.CreateBox("006 rail",{width:.84,height:1.68,depth:.093},scene),
    metal,root,0,1.11,.67);
  fit(B.MeshBuilder.CreatePlane("006 contacts",{width:.806,height:1.61},scene),
    socket,root,0,1.11,.618);
  // A two-way bypass. Each feeder takes four supply and four return lines.
  // Sample the real feeder curves so every terminal seats against a pipe.
  function tap(n,x){
    const pipe=mains[n],worldX=x+root.position.x;
    const i=pipe.findIndex(p=>p.x>=worldX),a=pipe[i-1],b=pipe[i];
    const p=V.Lerp(a,b,(worldX-a.x)/(b.x-a.x));
    return new V(x,p.y+.65,p.z-root.position.z);
  }
  const pump=new B.TransformNode("006 bypass pump",scene);
  pump.parent=root;pump.position.y=.31;
  const bellows=fit(B.MeshBuilder.CreateLathe("Pressure bellows",{
    shape:Array.from({length:21},(_,i)=>new V(.235+(i%2)*.075,i*.045,0)),tessellation:18
  },scene),jacket,pump,0,.38);
  const ferrules=[];
  function band(mat,x,y,z,r,h){
    const part=B.MeshBuilder.CreateCylinder("Union",{diameter:r*2,height:h,tessellation:16},scene);
    part.position.set(x,y,z);
    ferrules.push({part,mat});
  }
  for(const y of [.17,.31,1.33,1.48]){
    band(copper,0,y,0,.36,.115);
    band(core,0,y+.063,0,.338,.016);
  }
  band(steel,0,.78,0,.215,1.55);
  for(const x of [-.29,.29])band(metal,x,.83,-.18,.046,1.05);
  for(const mat of [metal,steel,copper,core]){
    fit(B.Mesh.MergeMeshes(ferrules.filter(f=>f.mat===mat).map(f=>f.part),true,true),mat,pump);
  }

  // Reveal the tubes in hydraulic order, without rebuilding their buffers each
  // frame. A second UV set carries the systolic wave up one side and back.
  const flow=TEX.raster(scene,"006 perfusion",128,1);
  const ramp=flow.ctx.createLinearGradient(0,0,128,0);
  for(const [t,col] of [[0,"#000"],[.29,"#000"],[.48,"#ac390b"],[.53,"#ffda85"],[.58,"#000"],[1,"#000"]])
    ramp.addColorStop(t,col);
  flow.ctx.fillStyle=ramp;flow.ctx.fillRect(0,0,128,1);flow.upload();
  flow.texture.coordinatesIndex=1;
  flow.texture.wrapU=B.Texture.WRAP_ADDRESSMODE;
  // The cable is measured in metres, rather than stretching one texture
  // over every spline. Reserve the second UV channel for the moving signal.
  const braid=TEX.raster(scene,"006 tinned braid",128,256,true),fabric=braid.ctx;
  const strand=TEX.rng(370);
  const pixels=fabric.createImageData(128,256);
  for(let y=0;y<256;y++)for(let x=0;x<128;x++){
    const twist=((x+y)&15)<8?(x-y)&7:(x+y)&7;
    const sheen=18*Math.cos(x*Math.PI/32)+9*Math.sin(x*Math.PI/16);
    const crimp=y<12||y>242;
    const faded=(x%64<4&&y>41&&y<203)||y===18||y===19;
    const base=81+sheen+twist*4+strand()*15;
    const value=crimp?(y%4?124:56)+sheen:base;
    pixels.data.set(faded?[152,109,61,255]:[value*.89,value*.96,value,255],(y*128+x)*4);
  }
  fabric.putImageData(pixels,0,0);
  fabric.fillStyle="#d5c8a2";fabric.font="bold 11px monospace";fabric.fillText("06   /   72",41,77);
  braid.upload();braid.texture.wrapV=braid.texture.wrapU=B.Texture.WRAP_ADDRESSMODE;
  const sheathing=copper.clone("Enamelled bypass");
  sheathing.diffuseTexture=braid.texture;
  sheathing.bumpTexture=sheathing.specularTexture=null;
  sheathing.specularColor.set(.095,.084,.074);
  sheathing.specularPower=24;
  sheathing.diffuseColor.set(.59,.49,.42);
  sheathing.emissiveTexture=flow.texture;sheathing.useEmissiveAsIllumination=true;
  sheathing.emissiveColor.set(.065,.043,.026);
  const pipes=[],joints=[],contacts=[];
  // Shared spline knots carry arrival time through forks, including dips.
  const arrival=new Map(),runs=[],times=[],jointTimes=[],contactTimes=[];
  let finish=0;
  function sleeve(from,to,r,at){
    const v=to.subtract(from).normalize();
    const band=B.MeshBuilder.CreateCylinder("Crimp",{diameter:r*2.25,height:r*1.12,tessellation:12,cap:B.Mesh.NO_CAP},scene);
    band.position.copyFrom(from).addInPlace(v.scale(at));
    band.rotationQuaternion=B.Quaternion.FromUnitVectorsToRef(V.Up(),v,B.Quaternion.Identity());
    contacts.push(band);
  }
  function union(p,r,yOffset=0){
    jointTimes.push(arrival.get(p));
    const pieces=[];
    for(const [y,width,h] of [[0,1.23,1.75],[-.87,1.48,.28],[.87,1.48,.28]]){
      const ring=B.MeshBuilder.CreateCylinder("Compression sleeve",{
        diameter:2*r*width,height:h*r,tessellation:8},scene);
      ring.position.set(p.x,p.y+yOffset+y*r,p.z);
      pieces.push(ring);
    }
    joints.push(B.Mesh.MergeMeshes(pieces,true,true));
  }
  function pipe(side,r,...knots){
    const path=B.Curve3.CreateCatmullRomSpline(knots,knots.at(-1).z < -3.6 ? 10 : 6,false).getPoints();
    const start=arrival.get(knots[0])??0;
    let length=0;
    for(let i=0;i<path.length;i++){
      if(i)length+=V.Distance(path[i-1],path[i]);
      if(i%((path.length-1)/(knots.length-1))===0)
        arrival.set(knots[Math.round(i*(knots.length-1)/(path.length-1))],start+length);
    }
    const end=start+length;
    finish=Math.max(finish,end);
    if(r>=.054){
      contactTimes.push(start,end);
      sleeve(path[0],path[2],r,r*1.85);
      sleeve(path.at(-1),path.at(-3),r,r*1.52);
    }
    // The branch tips and the overhead mains share the same phase at each tap.
    const split=knots[0],tip=knots.at(-1);
    const phaseAt=y=>-side*(y-1.68)/14;
    const tapPhase=.5+tip.x/16-(side>0?1:0);
    const crossing=tip.z < -3.6;
    const correction=tip.y>6?tapPhase-phaseAt(tip.y):0;
    const m=B.MeshBuilder.CreateTube("Collateral",{path,radius:r,tessellation:r>.065?12:7},scene);
    const uv=new Float32Array(m.getTotalVertices()*2),stride=m.getTotalVertices()/path.length;
    runs.push({next:times.length+stride,limit:times.length+m.getTotalVertices(),stride});
    const cloth=new Float32Array(uv.length);
    let distance=0;
    path.forEach((p,i)=>{
      if(i)distance+=V.Distance(p,path[i-1]);
      for(let j=0;j<stride;j++){
        const k=(i*stride+j)*2;
        times.push(start+distance);
        cloth[k]=j/(stride-1);
        cloth[k+1]=distance/(r>.065?1.14:.72);
        uv[k]=crossing ? phaseAt(split.y)-side*distance/9 :
          phaseAt(p.y)+distance/length*correction;
        uv[k+1]=.5;
      }
    });
    m.setVerticesData("uv",cloth);
    m.setVerticesData("uv2",uv);
    pipes.push(m);
  }
  for(const side of [-1,1]){
    const v=(x,y,z)=>new V(side*x,y,z);
    const fork=v(.693,2.42,-.19);
    const base=v(.68+branch()*.28,3.38,-.62);
    pipe(side,.092,fork,v(.79,2.84,-.44),base);
    union(fork,.107);
    for(let n=0;n<3;n++){
      const elbow=v(.54+branch()*.86,3.78+branch()*.66,-.94+branch()*.86);
      const bend=v(.79+branch()*.66,3.59+branch()*.22,elbow.z-.17);
      pipe(side,.067,base,bend,elbow);
      const split=v(.32+n*.9+branch()*.48,4.8+branch()*.63,elbow.z+.2);
      pipe(side,.05,elbow,v(.48+n*.68+branch()*.53,4.58,elbow.z-.24),split);
      for(let k=0;k<3;k++){
        const x=Math.abs(split.x)+(k-1)*(.36+branch()*.35);
        const tip=tap(n,side*x);
        pipe(side,.021+branch()*.018,split,v(x,split.y+.32,split.z-.24*branch()),
          v(x+.22*branch(),5.84,tip.z-.18),tip);
        union(tip,.043,-.119);
      }
      // Slack returns cross the aisle to the mirrored header. The hanging
      // loops stay above head height even at the lowest point of the sag.
      if(n===1&&side<0)continue;
      const x=.72+n*1.36+branch()*.9;
      const tip=tap(n,side*x);
      tip.z=-4.54-tip.z;
      const low=v(x*.59,3.32+branch()*.73,-2.63-branch()*.46);
      const shoulder=v(x*.4,low.y+.41,-1.85);
      const returnBend=v(x*.92,4.74+branch()*.48,tip.z+.29);
      pipe(side,.044+branch()*.018,elbow,shoulder,low,returnBend,tip);
      union(tip,.057,-.11);
      pipe(side,.018,shoulder,v(x*.54+.29,low.y-.31,-2.43),
        v(x*.74+.19,low.y+.23,-3.32),returnBend.clone());
    }
  }
  const ceramic=glaze.clone("Glazed compression fittings");
  ceramic.emissiveColor.set(.23,.24,.215);
  // The three contacts on the entrance key reappear here as pressure rollers.
  // The stationary plate carries the etched scale, lock washers and service marks.
  const drive=new B.TransformNode("006 perfusion head",scene);
  drive.parent=root;drive.position.set(0,2.56,-.63);
  const carriage=new B.TransformNode("006 lift carriage",scene);
  carriage.parent=root;
  for(const [part,mat] of [[castings.frame,metal],[castings.shoe,steel],[castings.winding,copper]]){
    fit(part,mat,carriage);
  }
  const leads=[];
  for(const side of [-1,1]){
    const path=B.Curve3.CreateCatmullRomSpline([new V(side*.13,-.04,.45),
      new V(side*.23,-.11,.58),new V(side*.332,-.36,.59),
      new V(side*.25,-.71,.5),new V(side*.19,-.74,.38)],4,false).getPoints();
    leads.push(B.MeshBuilder.CreateTube("Ram oil line",{path,radius:.032,tessellation:8},scene));
  }
  fit(B.Mesh.MergeMeshes(leads,true,true),jacket,carriage);
  const rotor=new B.TransformNode("006 roller spider",scene);
  rotor.parent=drive;
  const plate=TEX.raster(scene,"006 service dial",256,256,true),dial=plate.ctx;
  dial.translate(128,128);
  function disc(r,col){
    dial.fillStyle=col;dial.beginPath();dial.arc(0,0,r,0,Math.PI*2);dial.fill();
  }
  for(const [r,col] of [[126,"#171916"],[123,"#958c74"],[120,"#393d37"],[118,"#77786b"],
    [116,"#272d2c"],[96,"#0e1213"],[93,"#65523e"],[91,"#171c1e"],[67,"#101413"]])disc(r,col);
  for(let i=0;i<120;i++){
    dial.save();dial.rotate(i*Math.PI/60);
    if(i%40<5||i%40>12){
      dial.fillStyle=i%40>34?"#db6634":"#c9bfa3";
      dial.fillRect(-1,-113,i%5?1:3,i%5?5:11);
    }
    if(i%20===15){
      dial.translate(0,-105);disc(8,"#080a0a");disc(6,"#969584");disc(4,"#484b44");
      dial.fillStyle="#121413";dial.fillRect(-4,-1,8,2);
    }
    dial.restore();
  }
  for(let i=0;i<3;i++){
    dial.save();dial.rotate((8+i*40)*Math.PI/60);
    dial.fillStyle=i?"#d6c6a6":"#ff9950";dial.font="bold 13px monospace";
    dial.textAlign="center";dial.fillText(["006","OUT","IN"][i],0,-101);dial.restore();
  }
  for(let i=0;i<4600;i++){
    const x=wear()*256-128,y=wear()*256-128;
    if(x*x+y*y<120*120){
      dial.fillStyle=i%3?"#05040650":"#e3dfbf38";
      dial.fillRect(x,y,1,i%43?1:6);
    }
  }
  plate.upload();plate.texture.hasAlpha=true;
  const enamel=new B.StandardMaterial("B1 flow index",scene);
  enamel.diffuseTexture=plate.texture;enamel.emissiveTexture=plate.texture;
  enamel.emissiveColor.set(.42,.43,.39);enamel.specularColor.setAll(.04);
  fit(B.MeshBuilder.CreatePlane("Pump scale",{size:1.14},scene),enamel,drive,0,0,-.112);
  const fixedParts=new Map(),turningParts=new Map();
  function batch(group,m,mat,x,y,z){
    m.position.set(x,y,z);
    if(!group.has(mat))group.set(mat,[]);
    group.get(mat).push(m);
    return m;
  }
  function drum(group,mat,r,h,x,y,z){
    const m=B.MeshBuilder.CreateCylinder("Bearing",{diameter:2*r,height:h,tessellation:r>.4?32:16},scene);
    batch(group,m,mat,x,y,z).rotation.x=Math.PI/2;
  }
  drum(fixedParts,metal,.566,.215,0,0,0);
  drum(fixedParts,copper,.581,.043,0,0,-.076);
  drum(fixedParts,jacket,.49,.095,0,0,.146);
  const race=[];
  for(let i=0;i<=72;i++){
    const a=Math.PI*(-.25+1.5*i/72);
    race.push(new V(.365*Math.cos(a),.365*Math.sin(a),-.18));
  }
  const sight=TEX.raster(scene,"Pressure line inlay",128,128,true);
  const strip=sight.ctx;
  strip.fillStyle="#000";strip.fillRect(0,0,128,128);
  for(const [w,col] of [[45,"#331406"],[28,"#773108"],[18,"#de6819"],[7,"#ffc77a"]]){
    strip.fillStyle=col;strip.fillRect(64-w/2,0,w,128);
  }
  for(let y=0;y<128;y+=16){
    strip.fillStyle="#180d0699";strip.fillRect(42,y,44,2);
  }
  sight.upload();sight.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  const hose=jacket.clone("006 pressure line");
  hose.emissiveTexture=sight.texture;hose.useEmissiveAsIllumination=true;
  hose.bumpTexture=null;
  const turn=12;
  for(const side of [-1,1]){
    const join=side<0?race.at(-1):race[0];
    const lead=B.Curve3.CreateCatmullRomSpline([join,
      new V(side*.39,-.326,-.19),new V(side*.612,-.236,-.184),
      new V(side*.693,-.14,-.07),new V(side*.693,-.14,.219)],turn/4,false).getPoints().slice(1);
    if(side<0)race.push(...lead);else race.unshift(...lead.reverse());
    drum(fixedParts,steel,.094,.17,side*.693,-.14,.37);
  }
  const loop=fit(B.MeshBuilder.CreateTube("Return loop",{
    path:race,radius:.043,tessellation:12,updatable:true},scene),hose,drive);
  // Pinch the inner wall against each roller. Leave the outer wall fixed
  // against the race. The bent leads at either end remain rigid.
  const rest=loop.getVerticesData("position").slice(),pinched=rest.slice();
  const stride=loop.getTotalVertices()/race.length;
  // Keep the inspection strip facing out even as the hose bends into its gland.
  const windowUV=new Float32Array(loop.getTotalVertices()*2);
  let run=0;
  race.forEach((point,i)=>{
    if(i)run+=V.Distance(point,race[i-1]);
    for(let j=0;j<stride;j++){
      const k=i*stride+j;
      const radial=new V(rest[k*3]-point.x,rest[k*3+1]-point.y,rest[k*3+2]-point.z);
      const v=V.Dot(radial,new V(point.x,point.y,0).normalize());
      windowUV[2*k]=.5+Math.atan2(v,-radial.z)/(2*Math.PI);
      windowUV[2*k+1]=run/.62;
    }
  });
  loop.setVerticesData("uv",windowUV);
  let lastAngle;
  function compress(angle){
    if(angle===lastAngle)return;
    lastAngle=angle;
    for(let i=turn;i<race.length-turn;i++){
      const p=race[i],a=Math.atan2(p.y,p.x);
      const contact=Math.max(0,1-6*(1-Math.cos(3*(a-angle-Math.PI/2))));
      const k=.26*contact;
      for(let j=0;j<stride;j++){
        const idx=3*(i*stride+j);
        const dr=.408-(rest[idx]*p.x+rest[idx+1]*p.y)/.365;
        pinched[idx]=rest[idx]+dr*k*p.x/.365;
        pinched[idx+1]=rest[idx+1]+dr*k*p.y/.365;
      }
    }
    loop.updateVerticesData("position",pinched);
  }
  drum(turningParts,jacket,.163,.09,0,0,-.185);
  drum(turningParts,copper,.127,.06,0,0,-.252);
  drum(turningParts,steel,.085,.02,0,0,-.29);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,x=Math.sin(a),y=Math.cos(a);
    batch(turningParts,B.MeshBuilder.CreateBox("Yoke",{width:.098,height:.26,depth:.052},scene),
      metal,x*.146,y*.146,-.235).rotation.z=-a;
    drum(turningParts,steel,.092,.103,x*.251,y*.251,-.182);
    drum(turningParts,ceramic,.077,.036,x*.251,y*.251,-.266);
    drum(turningParts,jacket,.043,.02,x*.251,y*.251,-.295);
    drum(turningParts,copper,.024,.014,x*.251,y*.251,-.31);
  }
  for(const [parts,parent] of [[fixedParts,drive],[turningParts,rotor]]){
    for(const [mat,meshes] of parts)fit(B.Mesh.MergeMeshes(meshes,true,true),mat,parent);
  }
  // A sliding crosshead carries the rollers up the face of the pump.
  const slide=fit(B.MeshBuilder.CreateCylinder("006 drawbar",{diameter:.088,height:1,tessellation:12},scene),steel,drive);
  const pin=fit(B.MeshBuilder.CreateCylinder("006 axle",{diameter:.1,height:1,tessellation:12},scene),steel,drive);
  pin.rotation.x=Math.PI/2;
  drive.setEnabled(false);
  carriage.setEnabled(false);
  let latched=0;
  function stroke(age,phase,beat){
    if(age<.12)return;
    carriage.setEnabled(true);
    const launch=ease((age-.12)/.51);
    carriage.position.set(0,.89+1.67*launch,-.63*launch);
    if(age<1.24)return;
    // The stator travels up the open front of the cradle. The narrower
    // roller pack follows on a separate stroke, then retracts onto the axle.
    drive.setEnabled(true);
    const lift=ease((age-1.24)/.88),lock=ease((age-2.12)/.23);
    drive.position.set(0,1.04+1.52*lift,-.46-.45*lift+.28*lock);
    const pull=ease((age-2.24)/.73),dock=ease((age-2.97)/.23);
    rotor.position.set(0,-1.48*(1-pull),-.16-.16*pull+.32*dock);
    rotor.setEnabled(age>=2.24);
    slide.setEnabled(age>=2.24&&pull<1);
    slide.scaling.y=Math.max(.001,-rotor.position.y);
    slide.position.set(0,rotor.position.y*.5,-.255);
    pin.setEnabled(age>=2.24);
    pin.scaling.y=.14-rotor.position.z;
    pin.position.set(0,rotor.position.y,-.16+rotor.position.z*.5);
    if(age>=2.35&&latched===0){latched++;SOUND.play("catch")}
    if(age>=3.2&&latched===1){latched++;SOUND.play("catch")}
    if(age<3.2)return;
    if(options.motion){
      const t=phase%1;
      rotor.rotation.z=-(Math.floor(phase)+.23*t+.77*ease((t-.42)/.58))*Math.PI*2/3;
    }
    compress(rotor.rotation.z);
    sight.texture.level=.61+.69*beat;
  }
  // The base shoe rests on the pump, with a short offset to the clear strip
  // of concrete beside the light trough. All positions are local to 006.
  const foot=new V(0,3.1,-.63),seatAt=new V(-.38,6.885,-1.17);
  const axis=seatAt.subtract(foot),travel=axis.length()*(1-.065/axis.y)-.065;
  const ram=new B.TransformNode("006 column",scene);
  ram.parent=root;ram.position.copyFrom(foot);
  ram.rotationQuaternion=B.Quaternion.FromUnitVectorsToRef(V.Up(),axis.normalize(),B.Quaternion.Identity());
  const platen=fit(B.MeshBuilder.CreateBox("006 girder shoe",{width:.37,height:.13,depth:.608},scene),metal);
  fit(B.MeshBuilder.CreateCylinder("006 return distributor",{height:.19,diameter:.45,tessellation:16},scene),steel,platen,0,-.149,0);
  const stages=[];
  for(let i=0;i<3;i++){
    const stage=new B.TransformNode("006 sleeve "+i,scene);
    stage.parent=ram;stages.push(stage);
    const shell=new Map();
    const shaft=i===0?metal:i===1?steel:jacket;
    const r=.183-i*.035;
    const tube=(mat,x,y,z,r,h)=>batch(shell,B.MeshBuilder.CreateCylinder("Piston",{
      diameter:2*r,height:h,tessellation:16},scene),mat,x,y,z);
    tube(shaft,0,.69,0,r,1.38);
    for(const s of [-1,1])tube(i===0?steel:copper,s*r,.67,0,.018,1.3);
    tube(jacket,0,1.21,0,r+.037,.22);
    tube(copper,0,1.17,0,r+.045,.047);
    tube(steel,0,1.32,0,r+.052,.056);
    if(i===0)for(let j=0;j<6;j++)tube(ceramic,0,.25+.117*j,0,.26-j*.009,.054);
    for(const [mat,parts] of shell)fit(B.Mesh.MergeMeshes(parts,true,true),mat,stage);
  }
  // The clamp plugs into the nearest header. Fluid then crosses the three
  // supply lines through a manifold, before running down to the rotary pump.
  const bridge=fit(B.MeshBuilder.CreateTube("006 feed bridge",{
    path:B.Curve3.CreateCatmullRomSpline([new V(0,-.17,0),new V(0,-.26,.27),
      new V(0,-.47,.54),new V(0,-.47,1.2)],5,false).getPoints(),
    radius:.067,tessellation:10},scene),copper,platen);
  ram.setEnabled(false);platen.setEnabled(false);
  let struck=false;
  function brace(age){
    if(age<.12)return;
    if(!ram.isEnabled()){ram.setEnabled(true);platen.setEnabled(true)}
    ram.position.copyFrom(carriage.position);ram.position.y+=.54;
    const span=(travel-1.34)/2;
    stages[1].position.y=span*ease((age-.38)/.33);
    stages[2].position.y=stages[1].position.y+span*ease((age-.59)/.31);
    platen.position.copyFrom(ram.position).addInPlace(axis.scale(stages[2].position.y+1.405));
    bridge.scaling.z=.01+.99*ease((age-.9)/.48);
    if(age>=.9&&!struck){
      struck=true;
      SOUND.play("catch");SOUND.play("006-vent");
    }
    fall(age-.9);
  }
  const grit=steel.clone("Spalled concrete");
  grit.emissiveColor.set(.31,.29,.24);
  const debris=Array.from({length:48},(_,i)=>{
    const chip=fit(B.MeshBuilder.CreateBox("006 grit",{size:.012+wear()*.04},scene),grit);
    chip.setEnabled(false);
    return {chip,delay:wear()*.61,vx:(wear()-.5)*3,vz:(wear()-.65)*3};
  });
  const dust=TEX.raster(scene,"Concrete flour",64,64,true);
  const cloud=dust.ctx.createRadialGradient(32,32,1,32,32,31);
  cloud.addColorStop(0,"#fff");cloud.addColorStop(1,"#ffffff00");
  dust.ctx.fillStyle=cloud;dust.ctx.fillRect(0,0,64,64);
  dust.ctx.globalCompositeOperation="destination-out";
  for(let i=0;i<950;i++)dust.ctx.fillRect(wear()*64,wear()*64,2,2);
  dust.upload();
  const haze=new B.StandardMaterial("006 concrete dust",scene);
  haze.disableLighting=true;haze.emissiveColor.set(.87,.79,.65);
  haze.diffuseTexture=dust.texture;dust.texture.hasAlpha=true;haze.useAlphaFromDiffuseTexture=true;
  const clouds=Array.from({length:9},(_,i)=>{
    const m=fit(B.MeshBuilder.CreatePlane("006 plume",{size:1},scene),haze);
    m.billboardMode=B.Mesh.BILLBOARDMODE_ALL;m.setEnabled(false);
    return m;
  });
  function fall(elapsed){
    if(elapsed<0||elapsed>2.4)return;
    clouds.forEach((m,i)=>{
      const t=elapsed-i*.036;
      m.setEnabled(t>=0&&t<1.68);
      if(!m.isEnabled())return;
      m.position.set(seatAt.x+Math.cos(i*2.4)*(.21+t),6.78-.65*t*t,seatAt.z+Math.sin(i*2.4)*(.19+t));
      m.scaling.setAll(.54+t*1.18);
      m.visibility=.46*(1-ease(t/1.68));
    });
    for(const {chip,delay,vx,vz} of debris){
      const t=elapsed-delay;
      chip.setEnabled(t>=0&&t<1.1);
      if(t<0||t>=1.1)continue;
      chip.position.set(seatAt.x+vx*(.17+t),6.82-4.91*t*t,seatAt.z+vz*(.22+t));
      chip.rotation.set(t*vz*8,0,t*vx*6);
      chip.scaling.setAll(1-ease((t-.78)/.32));
    }
  }
  function fittingTimes(parts,marks){
    return parts.flatMap((part,i)=>Array(part.getTotalVertices()).fill(marks[i]));
  }
  const crimpAt=fittingTimes(contacts,contactTimes),seatAtTime=fittingTimes(joints,jointTimes);
  const crimps=fit(B.Mesh.MergeMeshes(contacts,true,true),copper);
  const sleeves=fit(B.Mesh.MergeMeshes(joints,true,true),ceramic);
  const tree=fit(B.Mesh.MergeMeshes(pipes,true,true),sheathing);
  tree.name="006 collateral circuit";
  // Draw the current span from its first ring. Move the far ring forward
  // continuously, carrying the braid and pulse with it. Restore every ring
  // from immutable data, even when a slow frame skips several spans.
  const channels=["position","normal","uv","uv2"].map(kind=>{
    const rest=tree.getVerticesData(kind),live=rest.slice();
    tree.setVerticesData(kind,live,true);
    return {kind,rest,live,width:rest.length/times.length};
  });
  function advanceTips(reach){
    if(reach<=0||!runs.length)return;
    for(const {kind,rest,live,width} of channels){
      live.set(rest);
      for(const run of runs){
        const {limit,stride}=run;
        while(run.next<limit&&times[run.next]<=reach)run.next+=stride;
        const b=run.next,a=b-stride;
        if(b>=limit||times[a]>reach)continue;
        const t=(reach-times[a])/(times[b]-times[a]);
        for(let j=b*width,k=a*width;j<(b+stride)*width;j++,k++){
          live[j]=rest[k]+t*(rest[j]-rest[k]);
        }
      }
      tree.updateVerticesData(kind,live);
    }
    if(reach>=finish){runs.length=0;channels.length=0}
  }
  function growth(mesh,at,edge=Math.max){
    const indices=mesh.getIndices();
    const faces=[];
    for(let i=0;i<indices.length;i+=3){
      const distance=edge(at[indices[i]],at[indices[i+1]],at[indices[i+2]]);
      faces.push({distance,i});
    }
    faces.sort((a,b)=>a.distance-b.distance);
    const ordered=new Uint16Array(indices.length);
    faces.forEach(({i},j)=>ordered.set(indices.slice(i,i+3),3*j));
    mesh.setIndices(ordered);
    mesh.setEnabled(false);
    let count=0;
    return reach=>{
      if(count===faces.length)return;
      while(count<faces.length&&faces[count].distance<=reach)count++;
      if(count&&!mesh.isEnabled())mesh.setEnabled(true);
      mesh.subMeshes[0].indexCount=count*3;
    };
  }
  const grow=growth(tree,times,Math.min),seat=growth(sleeves,seatAtTime),crimp=growth(crimps,crimpAt);
  function bypass(age,beat,phase){
    bellows.scaling.x=bellows.scaling.z=1+(age>=3.2?.14*beat:0);
    const reach=age>=7.1?Infinity:finish*(age-3.32)/3.78;
    advanceTips(reach);
    grow(reach);seat(reach);crimp(reach);
    flow.texture.uOffset=options.motion?.53-phase%1:0;
    flow.texture.level=options.motion?.59:.28;
  }
  const light=new B.PointLight("006 inspection fault",new V(-5.41,datum+1.78,19.21),scene);
  light.includeOnlyWithLayerMask=4;light.excludeWithLayerMask=2;light.range=4.4;light.renderPriority=9;
  light.diffuse.set(1,.61,.34);light.specular.set(.86,.64,.4);light.setEnabled(false);
  const stain=TEX.raster(scene,"006 occlusion",64,64,true);
  const grad=stain.ctx.createRadialGradient(32,32,1,32,32,31);
  grad.addColorStop(0,"#000c");grad.addColorStop(1,"#0000");
  stain.ctx.fillStyle=grad;stain.ctx.fillRect(0,0,64,64);stain.upload();
  const shade=new B.StandardMaterial("006 shadow",scene);
  shade.disableLighting=true;shade.diffuseTexture=stain.texture;
  shade.diffuseTexture.hasAlpha=true;shade.useAlphaFromDiffuseTexture=true;
  fit(B.MeshBuilder.CreateGround("006 contact shadow",{width:2.2,height:1.36},scene),
    shade,root,0,.655,-1.93);
  // Viscous packing gel bridges the gasket, draws thin and breaks unevenly.
  const gel=new B.StandardMaterial("Preservation gel",scene);
  gel.diffuseColor.set(.58,.65,.48);gel.emissiveColor.set(.32,.36,.26);
  gel.specularColor.set(1,1,.87);gel.specularPower=26;gel.alpha=.69;
  const threads=profile.slice(3,8).map(([r,y],i)=>{
    const path=Array.from({length:11},()=>new V());
    const radiusFunction=j=>(.011+.042*Math.pow(Math.abs(j/5-1),4))*(i%2?.65:1);
    const mesh=fit(B.MeshBuilder.CreateTube("Seal gel",{path,radiusFunction,tessellation:6,updatable:true},scene),gel);
    mesh.setEnabled(false);
    return {mesh,path,radiusFunction,r,y,limit:1.44+(i*3%5)*.28};
  });
  function stretch(age,spread){
    for(const {mesh,path,radiusFunction,r,y,limit} of threads){
      const visible=age>.13&&age<limit;
      mesh.setEnabled(visible);
      if(!visible)continue;
      const reach=.105*spread+y*Math.sin(.29*spread);
      const sag=.24*(age/limit)**3;
      path.forEach((v,j)=>{
        const u=j/5-1;
        v.set(u*reach,y*Math.cos(.29*spread)-sag*(1-u*u),-r-.022);
      });
      B.MeshBuilder.CreateTube("Seal gel",{path,radiusFunction,instance:mesh},scene);
      mesh.visibility=1-ease((age-limit+.22)/.22);
    }
  }
  // Coolant stretches from the breaking seal and from the bleed ports.
  // A bead detaches at the end of the thread and falls under gravity.
  const coolant=gel.clone("Dielectric coolant");
  coolant.emissiveColor.set(.52,.81,.74);coolant.alpha=.78;
  const drains=[];
  for(let i=0;i<10;i++){
    const side=i%2?1:-1;
    const upper=i>=4;
    const anchor=upper?new V(seatAt.x+side*.152,seatAt.y-.135,seatAt.z-.22+((i-4)>>1)*.19):
      new V(side*.52,2.03,-.233);
    const drip=fit(B.MeshBuilder.CreateSphere("006 coolant bead",{diameter:1,segments:6},scene),coolant);
    const thread=fit(B.MeshBuilder.CreateCylinder("006 coolant filament",{
      height:1,diameterTop:.043,diameterBottom:.016,tessellation:6},scene),coolant);
    drip.setEnabled(false);thread.setEnabled(false);
    drains.push({anchor,drip,thread,side,delay:upper?1+wear()*.86:1.89+wear()*.6,length:.32+wear()*.51});
  }
  function drain(age){
    for(const {anchor,drip,thread,side,delay,length} of drains){
      const t=age-delay-(age>=delay+2.15?2.15:0);
      if(t<0||t>1.93){
        if(drip.isEnabled())drip.setEnabled(false);
        if(thread.isEnabled())thread.setEnabled(false);
        continue;
      }
      const pull=ease(t/.57),release=Math.max(0,t-.57);
      const len=length*pull*(1-ease(release/.26));
      thread.setEnabled(len>.002);
      thread.position.set(anchor.x,anchor.y-len/2,anchor.z);
      thread.scaling.y=Math.max(.001,len);
      const height=anchor.y-length*pull-4.905*release*release;
      drip.setEnabled(height>.28);
      drip.position.set(anchor.x+side*release*.12,height,anchor.z-.18*release);
      drip.scaling.set(.064,.079+.102*pull,.064);
    }
  }
  function openShell(doors,age){
    const spread=ease(age/.38)+.105*ease((age-.25)/.16)*(1-ease((age-.41)/.26));
    for(const {hinge,side} of doors){
      hinge.position.x=side*spread*.105;
      hinge.rotation.z=-side*.29*spread;
    }
    return spread;
  }
  // The neighbours are already on the main. Share the mechanical parts,
  // leaving the graft, discharge, oil and extra light on the initiating pod.
  function bankMechanism(x,z){
    const mount=new B.TransformNode("Bank mount",scene);
    mount.position.set(x,datum-.65,z);
    if(z<19)mount.rotation.y=Math.PI;
    function copyParts(source,parent,omit){
      for(const mesh of source.getChildMeshes(true)){
        if(mesh===omit||mesh===pin)continue;
        const part=mesh.createInstance("Bank "+mesh.name);
        part.parent=parent;part.layerMask=4;part.isPickable=false;
      }
    }
    const stains=[];
    const doors=leaves.map(({side,hinge,skin})=>{
      const pivot=new B.TransformNode("Bank hinge",scene);
      pivot.parent=mount;
      copyParts(hinge,pivot,skin);
      const stain=skin.createInstance("Bank traces");
      stain.parent=pivot;stain.layerMask=4;stain.isPickable=false;
      stain.setEnabled(false);stains.push(stain);
      return {side,hinge:pivot};
    });
    const head=new B.TransformNode("Bank head",scene);
    const wheel=new B.TransformNode("Bank wheel",scene);
    head.parent=mount;wheel.parent=head;
    copyParts(drive,head,slide);
    copyParts(rotor,wheel);
    head.setEnabled(false);
    return age=>{
      if(age<1.16){
        for(const stain of stains)stain.setEnabled(true);
        openShell(doors,age);
        if(age<.26)return;
      }
      if(!head.isEnabled())head.setEnabled(true);
      const lift=ease((age-.26)/.78);
      head.position.set(0,1.02+1.54*lift,-.63*lift);
      head.scaling.setAll(.38+.62*lift);
      wheel.rotation.z=rotor.rotation.z;
    };
  }
  function prepare(){
    // Keep the inspection lamp in the shader as 006 opens. Reserve a slot
    // for it without evicting the fourth bay light on the distant shells.
    for(const m of scene.meshes){
      if(m.layerMask===4&&m.material&&!m.material.disableLighting)
        m.material.maxSimultaneousLights=Math.max(5,m.material.maxSimultaneousLights);
    }
    light.intensity=0;
    light.setEnabled(true);
  }
  function update(inside,armed,age,beat,phase,surge){
    if(!inside)return;
    const spread=openShell(leaves,age);
    if(armed&&age<3)stretch(age,spread);
    for(const {side,skin,ink} of leaves){
      const flush=ease((surge-2.9)/.83);
      if(flush&&!skin.isEnabled())skin.setEnabled(true);
      const wave=options.motion?Math.pow(.5+.5*Math.cos((phase+side*.12)*2*Math.PI),4):.45;
      ink.alpha=flush*(.48+.37*wave);
      ink.emissiveColor.set(.35+wave,.3+wave,.23+wave);
    }
    const warmth=armed?.72+.54*beat:.07;
    glaze.emissiveColor.set(.116+warmth*.31,.145+warmth*.055,.154);
    light.position.y=datum+1.78+2.55*ease((age-.19)/.71)*(1-ease((age-1.16)/.64))+.94*ease((age-3.2)/2);
    light.intensity=armed?1.96+beat*.52+1.27*spread+3.6*Math.exp(-Math.abs(age-.9)*9):0;
    core.emissiveColor.set(1.8,.74,.18).scaleInPlace(.55+beat);
    bypass(age,beat,phase);
    stroke(age,phase,beat);
    brace(age);
    drain(age);
  }
  // Share the cassette with Ward 04, but keep its motion and power independent.
  function wardPump(x,y,z){
    const head=new B.TransformNode("Ward pump",scene);
    head.position.set(x,y,z);head.rotation.y=-Math.PI/2;head.scaling.setAll(.56);
    const wheel=new B.TransformNode("Ward rollers",scene);
    wheel.parent=head;
    for(const [source,parent] of [[drive,head],[rotor,wheel]]){
      for(const mesh of source.getChildMeshes(true)){
        if(mesh===slide||mesh===pin)continue;
        const part=mesh.clone("Ward "+mesh.name,parent,true);
        part.layerMask=2;part.wardInterior=true;part.receiveShadows=true;
        if(mesh===loop)part.makeGeometryUnique();
      }
    }
    return age=>{
      const phase=Math.max(0,age)*1.2,t=phase%1;
      wheel.rotation.z=options.motion?-(Math.floor(phase)+.23*t+.77*ease((t-.42)/.58))*Math.PI*2/3:0;
    };
  }
  return {prepare,update,bankMechanism,wardPump,sheathing,flow:flow.texture,connectedAt:7.1};
}
