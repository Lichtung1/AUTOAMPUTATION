// Both sides of the theatre doors use the same stock. Project in metres
// so grout and floor joints stay square across panels of different lengths.
function surgicalFinishes(scene){
  function stock(name,colour,power,paint){
    const mat=new B.StandardMaterial(name,scene);
    const map=TEX.raster(scene,name,256,256,true);
    paint(map.ctx,TEX.rng(602+name.length));
    map.upload();
    map.texture.wrapU=map.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
    mat.diffuseTexture=map.texture;mat.maxSimultaneousLights=6;
    mat.emissiveColor.setAll(colour);mat.specularColor.setAll(power);
    return mat;
  }
  function flecks(c,rand,count){
    for(let i=0;i<count;i++){
      c.fillStyle=rand()<.5?"#17170f28":"#ffefce25";
      c.fillRect(rand()*256,rand()*256,i%8?1:3,1);
    }
  }
  const tile=stock("Fired celadon",.21,.3,(c,r)=>{
    c.fillStyle="#253639";c.fillRect(0,0,256,256);
    for(let y=0;y<256;y+=32)for(let x=0;x<256;x+=32){
      const v=Math.floor(r()*14);
      c.fillStyle="rgb("+(72+v)+","+(104+v)+","+(101+v)+")";
      c.fillRect(x,y,30,30);
      c.fillStyle="#c9eadb59";c.fillRect(x+1,y,28,1);c.fillRect(x,y+1,1,28);
      c.fillStyle="#14272566";c.fillRect(x+1,y+29,29,1);c.fillRect(x+29,y+1,1,28);
      for(let i=0;i<3;i++)c.fillRect(x+r()*29,y+29,1+r()*2,2);
    }
    flecks(c,r,8400);
  });
  TEX.polish(tile,"tile",.36,46);
  const linoleum=stock("Conductive floor",.205,.18,(c,r)=>{
    const grain=TEX.fbm(256,r,9,5),image=c.createImageData(256,256);
    for(let i=0;i<grain.length;i++){
      const x=i%256,y=i>>8;
      const v=(70+grain[i]*46+r()*16)*(x%64===0||y%64===0?.59:1);
      image.data.set([.9*v,v,.98*v,255],i*4);
    }
    c.putImageData(image,0,0);flecks(c,r,13900);
    for(let j=0;j<22;j++){
      c.strokeStyle=j%4?"#10191623":"#f7eaca26";c.lineWidth=r()*1.7+.4;
      const a=r()*6;
      c.beginPath();c.arc(r()*256,r()*256,42+r()*80,a,a+r()*.57);c.stroke();
    }
  });
  TEX.polish(linoleum,"vinyl",.16,23);
  const porcelain=stock("Surgical enamel",.26,.2,(c,r)=>{
    c.fillStyle="#acb7a9";c.fillRect(0,0,256,256);
    flecks(c,r,6400);
    for(let i=0;i<180;i++){
      c.fillStyle=i%3?"#49433348":"#f8edd359";
      c.fillRect(r()*256,r()*256,1+r()*7,1);
    }
  });
  TEX.polish(porcelain,"enamel",.23,44);
  function project(mesh,pitch){
    const p=mesh.getVerticesData("position"),n=mesh.getVerticesData("normal"),uv=mesh.getVerticesData("uv");
    for(let i=0,j=0;i<p.length;i+=3,j+=2){
      uv[j]=.5+p[Math.abs(n[i])>.5?i+2:i]/pitch;
      uv[j+1]=.5+p[Math.abs(n[i+1])>.5?i+2:i+1]/pitch;
    }
    mesh.setVerticesData("uv",uv);
    return mesh;
  }
  return {tile,linoleum,porcelain,project};
}

// B2. All heights are relative to the operating floor, including moving assemblies.
function buildTheatre(g,bounds,floor,{finish,glow,print,drive,frosted,porcelain,base,tile,linoleum,project}){
  const scene=g.scene,pi=Math.PI;
  const root=new B.TransformNode("Theatre 06",scene);
  root.position.y=floor;
  const groups=new Map();
  function node(name,x,y,z){
    const n=new B.TransformNode(name,scene);
    n.parent=root;n.position.set(x,y,z);return n;
  }
  function add(m,mat,x,y,z,parent=root){
    m.position.set(x,y,z);
    if(!groups.has(parent))groups.set(parent,new Map());
    const group=groups.get(parent);
    if(!group.has(mat))group.set(mat,[]);
    group.get(mat).push(m);return m;
  }
  const block=(mat,x,y,z,width,height,depth,parent)=>
    add(B.MeshBuilder.CreateBox("Casting",{width,height,depth},scene),mat,x,y,z,parent);
  function dial(mat,x,y,z,r,length,parent,axis="x"){
    const m=add(B.MeshBuilder.CreateCylinder("Spindle",{diameter:2*r,height:length,tessellation:24},scene),mat,x,y,z,parent);
    if(axis==="x")m.rotation.z=pi/2;
    if(axis==="z")m.rotation.x=pi/2;
    return m;
  }
  function face(mat,x,y,z,width,height,parent){
    const m=add(B.MeshBuilder.CreatePlane("Plate",{width,height},scene),mat,x,y,z,parent);
    m.rotation.y=-pi/2;return m;
  }
  function tube(mat,r,path,parent){
    add(B.MeshBuilder.CreateTube("Conduit",{radius:r,path,tessellation:10},scene),mat,0,0,0,parent);
  }
  function flex(mat,r,...points){
    tube(mat,r,B.Curve3.CreateCatmullRomSpline(points.map(p=>new V(...p)),6,false).getPoints());
  }
  function coat(style,r,g,b){
    const m=finish(style);m.emissiveColor.set(r,g,b);
    return m;
  }
  const iron=coat("iron",.075,.105,.11),silver=coat("steel",.26,.32,.31);
  const rubber=coat("rubber",.038,.049,.052),green=coat("steel",.095,.165,.15);
  green.diffuseColor.set(.33,.62,.55);
  const copper=coat("steel",.38,.156,.045);
  copper.diffuseColor.set(1,.42,.14);copper.specularColor.set(.7,.36,.14);
  const glowStrip=glow("Theatre strip",.8,1.17,1.14),live=glow("Transport lamp",1.45,.52,.106);
  const wall=coat("shear",.104,.133,.13);
  function solid(x,z,w,d){
    bounds.solid.push([x-w/2,z-d/2,floor,x+w/2,z+d/2,floor+2.6]);
  }
  bounds.walk.push([-15.07,13.74,floor,-5.58,24.26,floor]);
  const gate=[-5.64,17.77,floor,-5.24,20.23,floor+2.5];
  bounds.solid.push(gate);
  const doors=[];
  for(const s of [-1,1]){
    solid(-5.63,19+s*3.38,.34,4.36);
    const door=node("Theatre leaf",0,0,19+s*.60);
    doors.push({s,door});
    block(base,-5.36,1.26,0,.126,2.52,1.20,door);
    project(block(porcelain,-5.27,1.23,0,.056,2.46,1.17,door),1.4);
    for(const h of [.85,1.18])block(silver,-5.233,h,0,.023,.03,1.16,door);
    block(iron,-5.21,1.65,-s*.10,.07,.78,.50,door);
    face(frosted,-5.17,1.65,-s*.10,.38,.65,door);
    block(iron,-5.21,.39,0,.071,.67,1.16,door);
    block(iron,-5.17,1.06,-s*.44,.09,.38,.043,door);
    block(wall,-5.58,2.4,19+s*3.38,.25,4.8,4.36);
    block(iron,-5.51,1.25,19+s*1.22,.40,2.5,.055);
  }
  block(wall,-5.58,3.65,19,.25,2.30,2.41);
  project(block(linoleum,-10.48,-.1,19,10.04,.2,11.1),2.4);
  project(block(porcelain,-10.48,4.85,19,10.04,.18,11.1),2);
  block(wall,-15.52,2.4,19,.30,4.8,11.1);
  for(const s of [-1,1]){
    block(wall,-10.49,2.4,19+s*5.59,10,4.8,.26);
    project(block(tile,-10.47,1,19+5.41*s,9.8,2,.11),1.96);
    for(const h of [.13,2.04,3.81])block(iron,-10.49,h,19+5.32*s,10,.14,.17);
    for(let i=0;i<4;i++){
      const x=-7.15-i*2.16;
      block(iron,x,3.22,19+s*5.32,2.08,.9,.18);
      block(green,x,3.22,19+s*5.21,1.96,.79,.08);
      block(glowStrip,x,3.51,19+s*5.15,1.66,.026,.06);
      block(iron,x,4.51,19+s*3.44,1.84,.21,.51);
      block(glowStrip,x,4.39,19+s*3.44,1.67,.036,.31);
    }
    for(let j=0;j<3;j++)block(iron,-10,4.43,19+s*(2.17+j*.22),10,.115,.127);
    block(iron,-10.54,.002,19+s*2.16,8,.004,.065);
  }
  project(block(tile,-15.31,.98,19,.12,1.96,10.8),1.96);
  for(const h of [.12,2,3.9])block(iron,-15.21,h,19,.18,.14,10.9);
  const number=print("Theatre stencil",128,128,c=>{
    c.fillStyle="#18282b";c.fillRect(0,0,128,128);routeType(c,"06",12,12,104,99);
  });
  face(number,-15.29,2.95,18.7,1.68,1.68);
  // A continuous recording left in the wall recorder. The trace becomes
  // the same six-way circuit as the final exposure, printed in one ink.
  const record=TEX.raster(scene,"Recovery strip",128,256,true);
  const paper=record.ctx;
  paper.fillStyle="#e8dbb9";paper.fillRect(0,0,128,256);
  for(let i=0;i<256;i+=5){
    paper.fillStyle=i%25?"#ab53312a":"#ab53316b";
    paper.fillRect(6,i,116,1);paper.fillRect(i,0,1,256);
    if(i%10===0)for(const x of [2,122]){
      paper.fillStyle="#383731";paper.fillRect(x,i,4,5);
    }
  }
  paper.fillStyle="#413b31";paper.font="bold 13px monospace";
  paper.fillText("006 / POST OP",13,17);
  paper.strokeStyle="#422320";paper.lineWidth=2.4;
  const trace=new Path2D("M64 23V29");
  for(let y=29;y<115;y+=32){
    trace.lineTo(67,y+4);trace.lineTo(61,y+7);trace.lineTo(94,y+10);
    trace.lineTo(48,y+13);trace.lineTo(64,y+16);trace.quadraticCurveTo(78,y+22,64,y+27);
    trace.lineTo(64,y+32);
  }
  trace.lineTo(64,144);trace.lineTo(46,144);trace.lineTo(46,215);
  trace.lineTo(82,215);trace.lineTo(82,144);trace.lineTo(64,144);
  trace.moveTo(64,215);trace.lineTo(64,242);
  for(const y of [159,179,199])for(const s of [-1,1]){
    trace.moveTo(64+s*18,y);trace.lineTo(64+s*33,y);
    trace.rect(64+s*33,y-4,s*14,8);
  }
  paper.stroke(trace);record.upload();
  const chart=new B.StandardMaterial("Recorder paper",scene);
  chart.diffuseTexture=record.texture;chart.specularColor.setAll(.015);
  chart.maxSimultaneousLights=6;
  chart.emissiveColor.setAll(.49);
  block(iron,-15.18,1.7,18.7,.16,.39,.78);
  block(green,-15.083,1.72,18.7,.05,.29,.718);
  block(rubber,-15.05,1.65,18.7,.04,.064,.603);
  face(chart,-15.022,1.134,18.7,.516,1.032);
  block(silver,-15.014,1.67,18.7,.045,.022,.62);
  // The wash missed the edge of the grate. Break the tide line with
  // parallel mop strokes and a few isolated drops under the table.
  const wash=TEX.raster(scene,"Theatre wash",256,256,true),rag=wash.ctx,rng=TEX.rng(610);
  function spot(x,y,w,h,colour){
    rag.fillStyle=colour;rag.beginPath();rag.ellipse(x,y,w,h,-.48,0,2*pi);rag.fill();
  }
  for(let i=0;i<380;i++){
    const t=rng(),x=42+136*t,y=158-58*t+11*Math.sin(t*6);
    spot(x+(rng()-.5)*26,y+(rng()+rng()-1)*42,3+rng()*16,1+rng()*7,"#58241114");
  }
  for(let i=0;i<92;i++)spot(38+rng()*160,82+rng()*112,1+rng()*2,1+rng(),"#44190686");
  rag.globalCompositeOperation="destination-out";
  for(let i=0;i<37;i++){
    rag.strokeStyle="rgba(0,0,0,"+rng()*.83+")";
    rag.beginPath();rag.arc(36,32,88+i,-.11,1.14+rng()*.35);rag.stroke();
  }
  wash.upload();wash.texture.hasAlpha=true;
  const stain=new B.StandardMaterial("Dried rinse",scene);
  stain.diffuseTexture=wash.texture;stain.useAlphaFromDiffuseTexture=true;
  stain.specularColor.setAll(0);stain.emissiveColor.set(.071,.018,.006);
  add(B.MeshBuilder.CreateGround("Rinse",{width:2.56,height:2.56},scene),stain,-8.36,.009,18.3);
  block(iron,-7.86,.006,18.58,.34,.014,.34);
  block(rubber,-7.86,.014,18.58,.29,.004,.29);
  for(let i=-3;i<=3;i++)block(silver,-7.86,.017,18.58+i*.04,.292,.006,.016);
  // Pool the contact shadows beneath the heavy fixed equipment.
  const shade=TEX.raster(scene,"Table contact",128,128,true);
  const shadeInk=shade.ctx,falloff=shadeInk.createRadialGradient(64,64,6,64,64,64);
  falloff.addColorStop(0,"#000e");falloff.addColorStop(.55,"#0008");falloff.addColorStop(1,"#0000");
  shadeInk.fillStyle=falloff;shadeInk.fillRect(0,0,128,128);shade.upload();
  const shadow=glow("Contact",0,0,0);
  shadow.diffuseTexture=shade.texture;shade.texture.hasAlpha=true;shadow.useAlphaFromDiffuseTexture=true;
  for(const [x,d,width,height] of [[-10.4,18.2,6.3,2.85],[-10.34,21.56,2.85,5.18],[-9.45,18.21,2.8,2.08]])
    add(B.MeshBuilder.CreateGround("Contact",{width,height},scene),shadow,x,.006,d);
  // Rail, trolley, telescoping column and trunnion behind the C-shaped gantry.
  const cx=-10.8,cz=18.21;
  for(const s of [-1,1]){
    block(iron,cx+s*.44,4.53,18.2,.29,.48,8.12);
    block(silver,cx+s*.44,4.28,18.2,.36,.075,8.12);
  }
  g.props("surgical_c_arm/column",(m,mat)=>add(m,mat,cx,0,cz));
  const scale=print("Gantry bearing",128,128,c=>{
    c.fillStyle="#212928";c.fillRect(0,0,128,128);c.translate(64,64);
    for(let i=0;i<60;i++){
      c.fillStyle=i%5?"#adab9b":"#fcd99b";c.fillRect(-1,-58,2,i%5?6:13);c.rotate(pi/30);
    }
    c.fillStyle="#efe4bf";c.font="bold 32px monospace";c.fillText("06",-19,11);
  });
  const cover=add(B.MeshBuilder.CreateDisc("Axle scale",{radius:.216,tessellation:32},scene),scale,cx+.65,1.77,16.89);
  cover.rotation.y=-pi/2;
  const needle=node("Bearing index",cx+.66,1.77,16.89);
  block(copper,0,.153,0,.015,.091,.018,needle);
  const arm=node("Angiography arc",cx,1.62,cz);
  g.props("surgical_c_arm/arm",(m,mat)=>add(m,mat,0,0,0,arm));
  for(const s of [-1,1])dial(s>0?glowStrip:rubber,0,s*.904,0,.195,.038,arm,"y");
  for(let i=0;i<3;i++)flex(i===1?copper:rubber,.048,
    [cx+.18*i,4.41,15],[cx+.19*i,3.15-.16*i,15.26],
    [cx+.16*i,2.86-.21*i,16.25],[cx+.09*i,3.2,16.92]);
  // Empty segmented table with a narrow cantilever through the detector gap.
  solid(-10.34,18.14,3.94,1.25);solid(cx,16.89,1.2,1.12);
  const carriage=node("Table rails",0,0,0);
  const vinyl=new B.StandardMaterial("Theatre upholstery",scene);
  const grain=TEX.raster(scene,"Pressed vinyl",128,128,true),seed=TEX.rng(176);
  const pixels=grain.ctx.createImageData(128,128);
  for(let i=0;i<pixels.data.length;i+=4){
    const q=.72+.28*seed();
    pixels.data.set([47*q,78*q,76*q,255],i);
  }
  grain.upload(pixels);
  grain.texture.wrapU=grain.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  vinyl.diffuseTexture=grain.texture;vinyl._dwNoWarp=true;
  TEX.polish(vinyl,"vinyl",.34,20);
  vinyl.emissiveColor.set(.09,.13,.13);
  g.props("surgical_c_arm/pedestal",(m,mat)=>add(m,mat,cx,0,cz));
  g.props("surgical_c_arm/carriage",(m,mat)=>add(m,mat,cx,0,cz,carriage),{glaze:vinyl});
  // Fixed engraved strips and moving brass indices on the table pedestal.
  const slideIndex=node("Slide index",0,0,0),liftIndex=node("Lift index",0,0,0);
  block(silver,-9.44,.58,cz+.404,.62,.38,.026);
  for(let i=-3;i<=3;i++){
    block(i?iron:copper,-9.53+i*.05,.58,cz+.42,.008,i ? .035 : .06,.012);
    block(i?iron:copper,-9.22,.58+i*.04,cz+.42,i ? .052 : .086,.008,.012);
  }
  block(copper,-9.53,.58,cz+.432,.018,.07,.014,slideIndex);
  block(copper,-9.22,.58,cz+.432,.09,.014,.015,liftIndex);
  // Twin viewing boxes. Keep the intake exposure fixed while the right strip advances.
  const z=21.56;
  solid(-10.28,z,1.12,3.25);
  const hoodGlass=glow("Viewer hood",.78,.95,.98);
  const lampGlass=glow("Reflector glass",.78,.944,.925);
  function equipment(key,x,d,footprint){
    g.props("theatre_station/"+key,(m,mat)=>add(m,mat,x,0,d),{light:key==="lamp"?lampGlass:hoodGlass});
    if(footprint){
      const [w,h]=footprint;
      solid(x,d,w,h);
      add(B.MeshBuilder.CreateGround("Caster shade",{width:w*1.68,height:h*1.76}),shadow,x,.007,d);
    }
  }
  equipment("console",-10.36,z);
  equipment("lamp",-8.28,15.17);
  equipment("instruments",-8.93,15.74,[1.18,.68]);
  equipment("aspirator",-13.5,16.4,[.73,1.21]);
  // Match the small vacuum gauges to the film transport scale.
  const gauge=print("Vacuum dial",128,128,c=>{
    c.translate(64,64);c.fillStyle="#182123";c.fillRect(-64,-64,128,128);
    c.fillStyle="#bab59a";c.beginPath();c.arc(0,0,60,0,pi*2);c.fill();
    for(let i=-12;i<=12;i++){
      c.save();c.rotate(i*.185);c.fillStyle=i>8?"#9c301a":"#162428";
      c.fillRect(-1,-55,3,i%3?6:12);c.restore();
    }
    c.rotate(-.93);c.fillStyle="#121b1e";c.fillRect(-2,-44,4,54);
  });
  gauge.emissiveTexture.level=.64;
  for(const side of [-1,1])face(gauge,-13.395,1.493,16.4+side*.216,.124,.124);
  // Channels A/B/C on the archival strip feed the lift, bearing and slide.
  const axes=["Angle","Slide","Lift"],channels=[2,0,1],target=[2,-2,1];
  const viewer=filmStrip(scene,axes,channels,target);
  for(const [offset,m,size] of [[-.927,viewer.reference,.85],[.206,viewer.current,1.27]]){
    face(m,-9.874,1.66,z+offset,size,size);
  }
  const legend=print("Film controls",256,32,c=>{
    c.fillStyle="#141d1e";c.fillRect(0,0,256,32);
    c.fillStyle="#efc784";c.font="bold 21px monospace";c.fillText("MO-06   /   SERIES",12,24);
  });
  face(legend,-9.911,2.225,z-.93,.83,.104);

  for(const s of [-1,1]){
    block(iron,-10.48,3.56,z+s*.82,.11,2.48,.18);
    flex(s<0?rubber:copper,.039,[-10.36,2.32,z+s*1.22],[-10.55,3.18,z+s*1.47],
      [-10.81,3.15,z+s*.92],[-10.6,4.73,z+s*.82]);
  }
  // The same 204 mm cartridge and roller clearance as Records.
  const slot=drive(-9.716,floor+1.11,z-.93,-pi/2,(part,mat)=>{
    add(part,mat,part.position.x,part.position.y-floor,part.position.z);
  });

  block(live,-9.9,1.128,z-1.24,.043,.046,.083);
  const dialPrint=print("Feed scale",128,128,c=>{
    c.translate(64,64);c.fillStyle="#111818";c.fillRect(-64,-64,128,128);
    for(let i=0;i<48;i++){
      c.fillStyle=i%4?"#9d967d":"#f4d9ad";c.fillRect(-1,-62,2,i%4?5:10);
      c.rotate(pi/24);
    }
  });
  face(dialPrint,-9.75,1.625,z+1.158,.388,.388);
  const wheel=node("Film handwheel",-9.694,1.625,z+1.158);
  g.props("theatre_station/wheel",(m,mat)=>add(m,mat,0,0,0,wheel));
  const caption=print("Transport",128,32,c=>{
    c.fillStyle="#d6c9a8";c.fillRect(0,0,128,32);
    c.fillStyle="#242218";c.font="bold 22px monospace";c.fillText("FEED",35,24);
    c.fill(new Path2D("M7 16L20 7V25ZM121 16L108 7V25Z"));
  });
  face(caption,-9.791,1.23,z+1.158,.44,.11);
  const indicators=[];
  for(let i=0;i<viewer.count;i++){
    const relay=glow("Exposure "+(i+1),.095,.105,.09);
    indicators.push(relay);
    block(relay,-9.778,2.174,z+.924+.117*i,.02,.063,.065);
  }
  // Merge within each moving part, keeping all of Theatre 06 off other layers.
  for(const [parent,materials] of groups)for(const [mat,parts] of materials){
    const mesh=B.Mesh.MergeMeshes(parts,true,true);
    if(!mesh)throw Error("Theatre mesh merge failed for "+mat.name);
    mesh.parent=parent;mesh.layerMask=8;mesh.isPickable=false;mesh.material=mat;
  }
  const lights=[[-9.23,3.42,18.44,2.65],[-8.16,2.95,z,1.48],[-13.12,3.1,17,1.48],
    [-9.45,2.709,16.3,1.14,2.72]].map(([x,h,d,power,range=6])=>{
    const lamp=new B.PointLight("Theatre 06",new V(x,floor+h,d),scene);
    // Shared lift meshes also carry the upper floor masks and sit beyond lamp range.
    lamp.includeOnlyWithLayerMask=8;lamp.excludeWithLayerMask=2|4;
    if(x< -12)lamp.diffuse.set(1,.79,.54);
    else lamp.diffuse.set(.76,.93,1);
    lamp.range=range;lamp.intensity=power;lamp.setEnabled(false);
    return lamp;
  });
  let opened=null,prepared=false,index=0,previous=0,turned=-Infinity,exposed=false;
  const dialog=$("#films"),back=$("#rewindFilm"),next=$("#advanceFilm");
  function action(){
    const p=g.player.position;
    if(p.y!==floor)return;
    if(opened===null&&p.x< -2.85&&Math.sin(g.yaw)<-.58)return "openTheatre";
    const dx=-9.88-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(opened!==null&&p.x> -9.88&&d<2.65&&
       dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.57*d&&g.keyItems.has("MO-06"))return "films";
  }
  let alignedAt=null;
  const panel=$("#gantry"),setting=[0,0,0];
  let positioning=false,shotAt=-Infinity,miss=false,dirty=false;
  const units=["°"," cm"," cm"],pitch=[6,5,4];
  const readouts=axes.map((name,i)=>{
    const row=document.createElement("div"),value=document.createElement("output");
    panel.append(row);
    for(const step of [-1,1]){
      const key=document.createElement("button");
      key.textContent=step<0?"−":"+";
      key.setAttribute("aria-label",name+(step<0?" decrease":" increase"));
      key.onclick=()=>{
        if(!positioning||g.time-shotAt<.65)return;
        setting[i]=clamp(setting[i]+step,-3,3);
        miss=false;dirty=true;controls();SOUND.play("catch");
      };
      if(step>0)row.append(value);
      row.append(key);
    }
    return value;
  });
  function controls(){
    panel.hidden=!positioning;
    back.textContent=positioning?"◀ Films":"◀ Previous";
    if(positioning){
      next.textContent="Expose";
      readouts.forEach((value,i)=>{
        value.innerText=axes[i]+"\n"+setting[i]*pitch[i]+units[i];
        value.previousSibling.disabled=setting[i]===-3;
        value.nextSibling.disabled=setting[i]===3;
      });
      $("#filmStatus").textContent=miss?"Registration failed. Check film "+(channels.findIndex(i=>setting[i]!==target[i])+1):"Repeat exposure. Restore the settings recorded on films 1 to 3 using the routing on film 4.";
      return;
    }
    next.textContent=index===3&&alignedAt===null?"Align C-arm":"Next ▶";
    back.disabled=index===0;next.disabled=index===viewer.count-1;
    $("#filmStatus").textContent=viewer.names[index]+", "+(index+1)+" of "+(alignedAt===null?4:viewer.count)+viewer.note(index);
  }
  function operate(which){
    if(which==="openTheatre"){
      opened=g.time;SOUND.play("unseal");return;
    }
    release();g.velocity.setAll(0);g.terminal=true;
    controls();dialog.showModal();SOUND.play("catch");
  }
  function turnFrame(step){
    if(!dialog.open||!exposed||g.time-turned<.33)return;
    if(positioning){
      if(step<0){
        positioning=false;viewer.reset();controls();return;
      }
      if(g.time-shotAt<.65)return;
      shotAt=g.time;
      miss=setting.some((n,i)=>n!==target[i]);
      if(miss){
        dirty=true;controls();SOUND.play("latch");return;
      }
      positioning=false;viewer.reset();
      alignedAt=g.time;SOUND.play("unseal");
    }
    const dest=clamp(index+step,0,viewer.count-1);
    if(dest===index)return;
    if(dest===4&&alignedAt===null){
      positioning=true;dirty=true;miss=false;controls();SOUND.play("catch");return;
    }
    previous=index;index=dest;turned=g.time;
    if(options.motion&&turned===alignedAt)turned+=2.15;
    controls();SOUND.play("catch");
  }
  back.onclick=()=>turnFrame(-1);
  next.onclick=()=>turnFrame(1);
  $("#ejectFilm").onclick=()=>dialog.close();
  dialog.onclose=()=>{g.terminal=false;release()};
  dialog.onkeydown=e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();turnFrame(e.key==="ArrowRight"?1:-1);
    }
  };
  let drag=null;
  dialog.onpointerdown=e=>{
    if(e.target!==dialog)return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    dialog.setPointerCapture(e.pointerId);
  };
  dialog.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    const delta=Math.abs(dx)>Math.abs(dy)?-dx:dy;
    if(Math.abs(delta)>32){turnFrame(Math.sign(delta));drag.x=e.clientX;drag.y=e.clientY}
  };
  dialog.onlostpointercapture=()=>{drag=null};
  function focus(age,near,out){
    const c=g.camera;
    const k=options.motion?ease(age/.38)*(1-out):1;
    const dist=Math.max(1.78,3.32/g.engine.getAspectRatio(c))/(2*Math.tan(c.fov/2));
    const view=V.Lerp(new V(-9.874+dist,floor+1.463,z),new V(-9.06,floor+1.39,z-.93),near);
    if(positioning){
      view.z+=.206*(1-near);
      view.y+=.197*(1-near);
      view.x+=(Math.max(1.98,2.5/g.engine.getAspectRatio(c))/(2*Math.tan(c.fov/2))-dist)*(1-near);
    }
    if(options.motion&&alignedAt!==null){
      const a=g.time-alignedAt;
      const pan=ease(a/.72)*(1-ease((a-1.44)/.71))*(1-out);
      view.z+=(cz-view.z)*pan;
      view.x+=(-7.65-view.x)*pan;
    }
    c.position.copyFrom(V.Lerp(c.position,view,k));
    c.rotation.x+=(near*.406-c.rotation.x)*k;
    c.rotation.y+=Math.atan2(-Math.cos(c.rotation.y),-Math.sin(c.rotation.y))*k;
    if(age>.79&&!exposed){
      exposed=true;viewer.load();SOUND.play("latch");
    }
  }
  function prepare(){
    if(prepared)return;
    prepared=true;
    for(const l of lights)l.setEnabled(true);
  }
  function update(inside){
    if(!inside)return;
    prepare();
    if(opened===null)return;
    const gap=ease((g.time-opened)/1.35);
    for(const {door,s} of doors)door.position.z=19+s*(.60+gap*1.24);
    gate[5]=gap>.93?floor:floor+2.5;
    const t=options.motion?ease((g.time-turned)/.36):1;
    const frame=previous+(index-previous)*t;
    wheel.rotation.x=frame*pi*.67;
    arm.rotation.x=setting[0]*pitch[0]*pi/180;
    needle.rotation.x=arm.rotation.x;
    slideIndex.position.x=carriage.position.x=setting[1]*pitch[1]/100;
    liftIndex.position.y=carriage.position.y=setting[2]*pitch[2]/100;
    const age=g.time-shotAt;
    lights[0].intensity=options.motion&&age<.42?1.15:2.65;
    if(positioning&&dirty){
      viewer.sight(setting,miss);
      dirty=false;
    }
    if(exposed&&!positioning)viewer.draw(previous,index,t);
    indicators.forEach((m,i)=>{
      if(exposed&&Math.round(frame)===i)m.emissiveColor.set(1.55,.71,.14);
      else m.emissiveColor.set(.095,.105,.09);
    });
  }
  return {action,operate,prepare,update,focus,slot,get postoperative(){return alignedAt!==null&&g.time>=turned},get reading(){return dialog.open}};
}

// Fictional paired projections. The same arterial tree registers across exposures.
function filmStrip(scene,axes,channels,target){
  const letters="ABC";
  function note(stage){
    if(stage<3)return ". Channel "+letters[stage]+", "+target[channels[stage]]+" divisions from zero.";
    if(stage===3)return ". "+channels.map((axis,i)=>letters[i]+" feeds "+axes[axis]).join(", ");
    return "";
  }
  // The same seven detents appear on the film edges and the equipment display.
  function scale(c,y,value){
    c.fillStyle="#acc4bd";c.fillRect(105,y,126,2);
    for(let i=-3;i<=3;i++){
      const x=168+21*i;
      c.fillStyle="#d5e5db";c.fillRect(x-1,y-(i?6:12),3,i?12:24);
      if(i===value){
        c.fillStyle="#ffb351";c.fillRect(x-5,y-10,11,21);
        c.fillStyle="#663714";c.fillRect(x-1,y-7,3,15);
      }
    }
    c.fillStyle="#f4ead3";c.font="bold 18px monospace";
    c.fillText("−",85,y+6);c.fillText("+",238,y+6);
  }
  function marks(c,stage){
    c.save();
    if(stage<3){
      c.fillStyle="#071418ed";c.fillRect(10,184,246,38);
      c.fillStyle="#f2e1bf";c.font="bold 22px monospace";
      c.fillText("CH "+letters[stage],17,211);
      scale(c,203,target[channels[stage]]);
    }else if(stage===3){
      c.fillStyle="#071418eb";c.fillRect(10,52,145,139);
      c.font="bold 18px monospace";c.fillStyle="#ffbf70";c.fillText("06 / RELAY",22,75);
      channels.forEach((axis,i)=>{
        const y=99+i*36,end=99+axis*36;
        c.fillStyle="#e8eee2";c.fillText(letters[i],19,y+6);c.fillText(axes[axis].toUpperCase(),87,end+6);
        const path=new Path2D("M35 "+y+"H"+(46+i*11)+"V"+end+"H81");
        c.strokeStyle="#071418";c.lineWidth=8;c.stroke(path);
        c.strokeStyle="#ffaf55";c.lineWidth=3;c.stroke(path);
      });
    }
    c.restore();
  }
  const names=["INTAKE","NARROWING","COLLATERALS","COPPER BYPASS","POSTOPERATIVE"];
  function exposure(stage){
    const film=TEX.canvas(256,256),c=film.getContext("2d"),rand=TEX.rng(611);
    const field=c.createRadialGradient(128,121,8,128,121,120);
    field.addColorStop(0,"#496570");field.addColorStop(.78,"#20363f");field.addColorStop(1,"#091419");
    c.fillStyle=field;c.fillRect(0,0,256,256);
    c.strokeStyle="#aec7c514";c.lineWidth=1;
    for(let i=0;i<256;i+=16){c.strokeRect(i,0,1,256);c.strokeRect(0,i,256,1)}
    c.save();c.beginPath();c.rect(14,28,228,194);c.clip();
    c.lineJoin=c.lineCap="round";
    function stroke(path,width,color="#dbfaf2"){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
    }
    function branch(x,y,a,len,w,n){
      c.beginPath();c.moveTo(x,y);
      for(let i=0;i<7;i++){
        a+=(rand()-.5)*.57;
        x+=len*Math.cos(a)/7;y+=len*Math.sin(a)/7;c.lineTo(x,y);
      }
      c.strokeStyle=n>1?"#d8fff5":"#beebe0ae";c.lineWidth=w;c.stroke();
      if(n){
        branch(x,y,a-.18-rand()*.38,len*.77,w*.72,n-1);
        branch(x,y,a+.38+rand()*.44,len*.65,w*.72,n-1);
      }
    }
    if(stage===4){
      admissionsCircuit(c);
      c.font="bold 16px monospace";c.fillStyle="#ffe6a4";
      c.fillText("BED LIFT",167,48);c.fillText("ADMISSIONS",78,213);
    }else for(const side of [-1,1]){
      c.save();c.translate(128,0);c.scale(side,1);
      stroke("M26 231 C29 198 17 194 31 175 Q39 164 28 157 L25 152",5.1);
      stroke("M25 152 Q18 142 27 134 L34 126",side>0?[5,1.65,.72,.53][stage]:4.2);
      stroke("M34 126 C22 116 7 131 6 112 L9 91",2.7);
      branch(9,91,-1.51,28,1.95,4);
      branch(34,126,-.21,30,3.1,5);
      branch(34,126,-1.27,35,2.44,5);
      branch(33,175,-.43,23,1.36,4);
      c.restore();
    }
    if(stage===2||stage===3){
      c.globalCompositeOperation="screen";
      for(let i=0;i<26;i++){
        const x=150+rand()*14,y=162+rand()*9;
        branch(x,y,-1.93+rand()*1.34,12+rand()*11,.7+rand()*.48,3);
      }
      c.globalCompositeOperation="source-over";
    }
    if(stage===3){
      for(const path of ["M155 190H182L198 174V139L187 128H166","M182 190H207L219 178V117L210 108H189","M198 151H226L232 145V95"]){
        stroke(path,6,"#37271d");stroke(path,3.2,"#f59a42");stroke(path,1,"#ffe6a4");
      }
      for(const [x,y] of [[155,190],[166,128],[189,108],[232,95],[198,151]]){
        c.fillStyle="#ffbf61";c.fillRect(x-4,y-4,8,8);c.fillStyle="#60331c";c.fillRect(x-2,y-2,4,4);
      }
    }
    c.restore();
    for(let i=0;i<8400;i++){
      c.fillStyle=rand()<.5?"#e8fdec17":"#070e1426";c.fillRect(rand()*256,rand()*256,1,1);
    }
    c.fillStyle="#0a1418";c.fillRect(0,0,256,27);c.fillRect(0,222,256,34);
    c.fillStyle="#cfe5df";c.font="bold 16px monospace";c.fillText("006   /   AP",17,20);
    c.fillText("0"+(stage+1)+(stage===4?" / 05":" / 04"),165,20);
    c.fillStyle=stage>=3?"#ffbf70":"#d1e8dc";c.font="bold 20px monospace";c.fillText(names[stage],17,246);
    for(let y=4;y<256;y+=16)for(const x of [3,247])c.fillRect(x,y,6,8);
    marks(c,stage);
    return film;
  }
  const frames=names.map((_,i)=>exposure(i));
  function screen(name){
    const map=TEX.raster(scene,name,256,256,true);
    const mat=new B.StandardMaterial(name,scene);
    mat.disableLighting=true;mat.emissiveTexture=map.texture;
    mat.emissiveColor.setAll(0);
    const c=map.ctx;
    c.fillStyle="#142124";c.fillRect(0,0,256,256);
    c.fillStyle="#fbc37d";c.font="bold 25px monospace";c.textAlign="center";
    c.fillText(name,128,120);
    c.fillStyle="#cadfd6";c.font="bold 21px monospace";c.fillText("LOAD MO-06",128,157);
    map.upload();
    return {mat,map};
  }
  const ref=screen("INTAKE"),film=screen("ANGIOGRAPHY");
  let last=-1;
  function draw(from,to,t){
    const y=Math.round((to-from)*256*t);
    const position=from*256+y;
    if(position===last)return;
    last=position;
    const ctx=film.map.ctx;
    ctx.drawImage(frames[from],0,-y);
    if(from!==to)ctx.drawImage(frames[to],0,(to-from)*256-y);
    film.map.upload();
  }
  function load(){
    ref.map.ctx.drawImage(frames[0],0,0);ref.map.upload();
    draw(0,0,1);
  }
  function sight(setting,miss){
    const c=film.map.ctx;
    c.save();c.textAlign="left";
    c.fillStyle="#0b1a20";c.fillRect(0,0,256,256);
    c.fillStyle="#ffbf70";c.font="bold 20px monospace";
    c.fillText("REPEAT EXPOSURE",37,26);
    c.font="bold 16px monospace";c.fillStyle="#cee1d9";
    c.fillText("RESTORE 06 / RELAY",40,50);
    axes.forEach((axis,i)=>{
      const y=84+i*49;
      c.fillStyle="#23383b";c.fillRect(5,y-21,246,42);
      c.fillStyle="#e0e6da";c.font="bold 21px monospace";c.fillText(axis.toUpperCase(),11,y+7);
      scale(c,y,setting[i]);
    });
    const fault=channels.findIndex(i=>setting[i]!==target[i]);
    c.fillStyle="#ffbf70";c.font="bold 18px monospace";
    c.fillText(miss?"CH "+letters[fault]+" / OFF REGISTER":"REF. FILMS 01 — 04",24,238);
    c.restore();film.map.upload();
  }
  return {names,count:names.length,reference:ref.mat,current:film.mat,load,draw,sight,note,reset(){last=-1}};
}

// The same six drops, lift spur and central register appear on both displays.
function admissionsCircuit(c){
  c.save();
  c.lineJoin="round";
  const bus=new Path2D("M128 225V188H164V62H262 M128 188H92V62H164 M128 62V24");
  for(const y of [84,118,152]){
    bus.moveTo(92,y);bus.lineTo(52,y);bus.moveTo(164,y);bus.lineTo(204,y);
  }
  for(const [width,color] of [[7,"#502d18"],[4,"#f59a42"],[1,"#ffe6a4"]]){
    c.lineWidth=width;c.strokeStyle=color;c.stroke(bus);
  }
  c.lineWidth=3;c.strokeStyle="#ffbe64";c.fillStyle="#201d18";
  for(const x of [34,188])for(const y of [84,118,152]){
    c.fillRect(x,y-8,34,16);c.strokeRect(x,y-8,34,16);
    c.fillStyle="#ffbe64";c.fillRect(x+8,y-3,18,6);c.fillStyle="#201d18";
  }
  c.fillRect(109,175,38,17);c.strokeRect(109,175,38,17);
  c.fillStyle="#fff1aa";c.fillRect(123,179,10,9);
  c.restore();
}
