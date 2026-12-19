// Admissions, ground floor. Beds face the centre aisle, with a service wall at each head.
function buildWard(g,bounds,kit,room){
  const scene=g.scene,pi=Math.PI,number="041706";
  const {finish,print,glow,steel,metal,cable,bronze}=kit;
  // Keep bed dimensions in their original local axes. The ward runs west.
  const banks=[-1,1].map(side=>{
    const root=new B.TransformNode("Ward bank "+side,scene);
    root.rotation.y=-pi/2;root.position.set(-4.5,0,10.6-side*2.45);
    return root;
  });
  let bank;
  function batch(mesh,mat){mesh.parent=bank;kit.batch(mesh,mat)}
  function box(...args){kit.box(...args).parent=bank}
  function face(...args){kit.face(...args).parent=bank}
  const paint=finish("steel"),chrome=finish("steel");
  paint.diffuseColor.set(.49,.57,.5);paint.emissiveColor.set(.16,.21,.19);
  chrome.emissiveColor.set(.34,.38,.37);chrome.specularColor.set(.58,.62,.61);
  // Keep the loom coordinates of the undeformed sheet. The two bakes are
  // shared by the whole ward and need no runtime cloth solver.
  const cloth=data.ward_cloth;
  function fabric(name,bake,pillow=false){
    const mat=new B.StandardMaterial(name,scene),size=bake?256:128;
    const map=TEX.raster(scene,name,size,size,true),rand=TEX.rng(417);
    const pixels=map.ctx.createImageData(size,size);
    function shadeAt(u,v){
      const {nx,ny,shade}=bake,x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y);
      const k=j*(nx+1)+i,dx=x-i,dy=y-j;
      const mix=n=>shade[n]*(1-dx)+shade[n+1]*dx;
      return (mix(k)*(1-dy)+mix(k+nx+1)*dy)/255;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=(x+.5)/size,v=1-(y+.5)/size;
      const weave=.95+.08*rand()+.04*((x+y)%2)+.025*Math.sin((x-y)*Math.PI/4);
      const stripe=bake&&((x>=221&&x<229)||x===215||x===234);
      const rgb=stripe?[201,182,133]:bake?[82,139,130]:[209,202,176];
      const hem=bake&&(x===4||x===251||y===4||y===251);
      const edge=Math.max(Math.abs(u-.5),Math.abs(v-.5))*2;
      const roll=1-.49*ease((edge-.68)/.32);
      const crease=pillow?.055*Math.sin(u*33+Math.sin(v*7))+.045*Math.sin(v*26+u*12):0;
      const value=weave*(bake?shadeAt(u,v):roll+crease)*(hem?.66:1);
      const n=(y*size+x)*4;
      for(let j=0;j<3;j++)pixels.data[n+j]=rgb[j]*value;
      pixels.data[n+3]=255;
    }
    map.upload(pixels);

    mat.maxSimultaneousLights=6;mat.specularColor.setAll(.018);
    mat.emissiveTexture=map.texture;map.texture.level=bake ? .66 : .54;
    mat.diffuseColor.setAll(0);
    mat.backFaceCulling=false;
    return mat;
  }
  const linen=fabric("Cotton ticking"),pillowcase=fabric("Pillowcase",null,true);
  const wool=fabric("Striped wool",cloth.made);
  const looseWool=fabric("Bunched wool",cloth.loose);
  const fittings=print("Wall services",256,64,c=>{
    c.fillStyle="#283331";c.fillRect(0,0,256,64);
    for(let i=0;i<3;i++){
      const x=7+82*i;
      c.fillStyle="#788278";c.fillRect(x,4,77,55);
      c.fillStyle="#17201e";c.fillRect(x+2,6,73,51);
      c.fillStyle="#b6baa4";c.font="bold 11px monospace";
      c.fillText(["VAC","OXYGEN","AIR"][i],x+8,20);
      for(let j=0;j<5;j++)c.fillRect(x+49,28+j*5,19,2);
    }
  });
  const caution=print("Exam control plate",128,128,c=>{
    c.fillStyle="#282c28";c.fillRect(0,0,128,128);
    c.strokeStyle="#979479";c.strokeRect(4,4,120,120);
    c.font="bold 21px monospace";c.fillStyle="#e8dcb2";c.fillText("EXAM",37,32);
    c.fillStyle="#dd9e53";c.fillRect(12,43,104,3);
    c.font="bold 32px monospace";c.fillText("06",45,84);
    c.font="bold 13px monospace";c.fillText("LIGHTING",32,110);
  });
  const lamp=glow("Exam diffuser",.13,.15,.14);
  function waveform(c){
    c.fillStyle="#0d211c";c.fillRect(0,0,128,64);
    c.fillStyle="#ace9ae";c.font="bold 26px monospace";c.fillText("72",88,26);
    c.strokeStyle="#abffc3";c.lineWidth=3;
    c.stroke(new Path2D("M0 39H13L18 33L24 43L29 9L35 54L43 39H55Q63 24 71 39H128"));
  }
  const screen=print("ECG 06",128,64,waveform),others=print("Relay echo",128,64,waveform);
  // The footboard and the inspection view use the same printed slip.
  const tagCanvas=$("#chart canvas"),tag=tagCanvas.getContext("2d");
  const records=[
    ["040281","04/02","04/05"],["040493","04/04","04/08"],
    ["040725","04/07","04/10"],["041142","04/11","04/14"],
    ["041358","04/13","04/16"],[number,"04/17","04/17"]
  ];
  const cards=records.map(([patient,admit,discharge],i)=>{
    const bed="0"+(i+1),paper=TEX.canvas(256,192),c=paper.getContext("2d"),rand=TEX.rng(400+i);
    const wash=c.createLinearGradient(0,0,42,192);
    wash.addColorStop(0,"#a79875");wash.addColorStop(.14,"#e0d6b6");wash.addColorStop(.86,"#d7cba8");wash.addColorStop(1,"#baac87");
    c.fillStyle=wash;c.fillRect(0,0,256,192);
    c.fillStyle="#39463f";c.fillRect(9,11,238,30);
    c.fillStyle="#ede4ca";c.font="bold 17px monospace";c.fillText("WARD 04",17,32);
    c.fillText("BED "+bed,175,32);
    c.fillStyle="#73634e";c.fillRect(10,48,1,130);c.fillRect(245,48,1,130);
    for(const y of [111,142,175])c.fillRect(10,y,235,1);
    c.fillStyle="#2d3733";c.font="bold 14px monospace";c.fillText("PATIENT NO.",19,61);
    c.font="bold 42px monospace";c.fillText(patient,16,101);
    for(let x=181;x<234;x+=2+Math.floor(rand()*4))c.fillRect(x,69,1+Math.floor(rand()*3),30);
    c.font="bold 17px monospace";c.fillText("ADMITTED",19,133);c.fillText(admit,181,133);
    c.save();c.translate(17,166);c.rotate((rand()-.5)*.034);
    c.fillStyle="#893b29";c.fillText("DISCHARGED",3,0);c.fillText(discharge,164,0);
    c.strokeStyle="#893b29";c.strokeRect(0,-16,108,20);c.restore();
    for(let n=0;n<4600;n++){
      c.fillStyle=rand()<.5?"#5a38181c":"#fffada25";
      c.fillRect(rand()*256,rand()*192,rand()*2+1,1);
    }
    const mat=print("Admission slip "+bed,256,192,ctx=>ctx.drawImage(paper,0,0));
    mat.emissiveTexture.level=.52;
    return {mat,paper,label:"Bed "+bed+". Patient "+patient+". Admitted "+admit+". Discharged "+discharge+"."};
  });
  function tube(mat,r,points){
    const path=points.map(p=>new V(...p));
    batch(B.MeshBuilder.CreateTube("Ward tubing",{path,radius:r,tessellation:8},scene),mat);
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const bed=i+1+(s>0?3:0),last=bed===6,z=10+2.65*i,yaw=s*pi/2;
    const part=(mat,x,y,d,w,h,l)=>box(mat,s*x,y,z+d,w,h,l);
    bank=banks[s>0?1:0];
    const center=-4.5-z,across=10.6+s*2.4;
    bounds.solid.push([center-.54,across-1.14,0,center+.54,across+1.14,1.12]);
    box(paint,s*6.09,1.18,z,.16,2.36,2.36);
    const pipe=(mat,r,points)=>tube(mat,r,points.map(([x,y,d])=>[s*x,y,z+d]));
    function disc(mat,x,y,d,r,len,axis="x"){
      const m=B.MeshBuilder.CreateCylinder("Machined fitting",{diameter:r*2,height:len,tessellation:16},scene);
      if(axis==="x")m.rotation.z=pi/2;
      if(axis==="z")m.rotation.x=pi/2;
      m.position.set(s*x,y,z+d);batch(m,mat);
    }
    // Recessed headwall, distribution trunk and keyed gas sockets.
    for(const d of [-1.13,-.84,.07,1.13])part(metal,5.989,1.15,d,.05,2.29,.024);
    for(const h of [.16,1.15,1.98,2.31])part(steel,5.985,h,0,.058,.036,2.34);
    part(metal,5.975,1.38,0,.08,.34,2.32);
    for(const h of [1.22,1.54])part(chrome,5.924,h,0,.036,.022,2.32);
    face(fittings,s*6.001,1.78,z-.39,.79,.2,yaw);
    for(let j=0;j<3;j++){
      const d=-.69+j*.254;
      disc(chrome,5.965,1.751,d,.05,.085);
      disc(j===1?bronze:cable,5.91,1.751,d,.036,.036);
      disc(metal,5.886,1.751,d,.018,.02);
    }
    part(paint,5.86,2.12,0,.49,.13,1.45);
    part(metal,5.83,2.049,0,.44,.032,1.41);
    for(const x of [5.72,5.91])disc(last?lamp:linen,x,2.018,0,.043,1.32,"z");
    for(const d of [-.68,.68])part(chrome,5.83,2.046,d,.45,.13,.06);
    for(let j=0;j<12;j++)part(cable,5.61,2.121,-.38+j*.068,.016,.046,.018);
    part(metal,4.85,.54,0,2.13,.13,.96);
    part(paint,4.85,.31,0,1.92,.085,.53);
    for(const d of [-.48,.48]){
      part(chrome,4.85,.61,d,2.17,.045,.041);
      part(steel,4.85,.32,d*.54,1.9,.055,.056);
      pipe(steel,.033,[[4,.31,d*.54],[4.72,.525,d*.54],[5.68,.32,d*.54]]);
      for(const x of [3.82,5.87]){
        disc(paint,x,.54,d,.036,.7,"y");
        disc(chrome,x,.29,d,.047,.095,"y");
        disc(cable,x,.117,d,.107,.068,"z");
        disc(steel,x,.117,d,.074,.078,"z");
        disc(bronze,x,.117,d,.029,.114,"z");
        for(const off of [-.047,.047])part(paint,x,.193,d+off,.046,.16,.016);
      }
      if(!last||d>0){
        pipe(chrome,.018,[[4.82,.61,d],[4.82,.89,d],[4.86,.93,d],[5.69,.93,d],[5.73,.89,d],[5.73,.61,d]]);
        for(let j=1;j<=4;j++)part(steel,4.82+j*.18,.76,d,.018,.31,.025);
      }
    }
    for(const x of [3.82,5.87]){
      pipe(chrome,.034,[[x,.81,-.48],[x,1,-.48],[x,1.054,-.459],[x,1.08,-.405],
        [x,1.08,.405],[x,1.054,.459],[x,1,.48],[x,.81,.48]]);
      for(let j=-3;j<=3;j++)disc(paint,x,.852,j*.115,.016,.41,"y");
      for(const d of [-.48,.48])disc(bronze,x,.875,d,.041,.047,"y");
    }
    // Rounded stitched rings taper into the pillow crown and mattress piping.
    function cushion(x,y,d,w,h,l,angle,soft){
      const rings=[],power=soft?.43:.17;
      const curve=t=>Math.sign(t)*Math.pow(Math.abs(t),power);
      for(let j=-6;j<=6;j++){
        const ring=[],v=j/6,rad=Math.pow(1-Math.abs(v)**(soft?2:5),soft?.54:.2);
        for(let k=0;k<=40;k++){
          const a=k*pi/20,u=curve(Math.cos(a)),q=curve(Math.sin(a));
          const dx=w*u*rad,dz=l*q*rad;
          const crease=soft?rad*(.012*Math.sin(11*q+2*u)*u*u+.016*u*q+.007*Math.cos(17*u)*q*q):0;
          const point=new V(s*(x+dx*Math.cos(angle)-dz*Math.sin(angle)),y+h*v+crease,z+d+dx*Math.sin(angle)+dz*Math.cos(angle));
          ring.push(k===40?ring[0].clone():point);
        }
        rings.push(ring);
      }
      const cushionMesh=B.MeshBuilder.CreateRibbon("Cotton ticking",{pathArray:rings},scene);
      const uv=[];
      // Project across the fabric, avoiding radial pinching at the crown.
      for(const ring of rings)for(const p of ring){
        const dx=p.x*s-x,dz=p.z-z-d;
        uv.push(.5+(dx*Math.cos(angle)+dz*Math.sin(angle))/(2*w),
          .5+(dz*Math.cos(angle)-dx*Math.sin(angle))/(2*l));
      }
      cushionMesh.setVerticesData("uv",uv);
      batch(cushionMesh,soft?pillowcase:linen);
      for(const j of soft?[6]:[2,10])tube(soft?linen:paint,.007,rings[j].map(p=>p.asArray()));
    }
    cushion(4.85,.704,0,1.005,.102,.459,0,false);
    cushion(last?5.46:5.57,.88,last?.1:0,.242,.108,.39,last?.44:0,true);
    const {nx,ny,xyz}=last?cloth.loose:cloth.made;
    const rows=[],uv=[];
    for(let j=0;j<=ny;j++){
      const row=[];
      for(let i=0;i<=nx;i++){
        const k=(j*(nx+1)+i)*3;
        row.push(new V(s*xyz[k]/1000,xyz[k+2]/1000,z+xyz[k+1]/1000));
        uv.push(i/nx,j/ny);
      }
      rows.push(row);
    }
    const cover=B.MeshBuilder.CreateRibbon("Wool cover",{pathArray:rows},scene);
    cover.setVerticesData("uv",uv);
    batch(cover,last?looseWool:wool);
    tube(paint,.007,rows.map(row=>row[nx].asArray()));
    for(const row of [rows[0],rows[ny]])tube(paint,.006,row.map(p=>p.asArray()));
    part(paint,5.82,1.57,.48,.36,.46,.65);
    part(steel,5.625,1.57,.48,.04,.405,.584);
    part(cable,5.598,1.59,.48,.043,.326,.535);
    face(last?screen:others,s*5.574,1.59,z+.48,.48,.268,yaw);
    for(let j=0;j<7;j++)part(metal,5.59,1.394,.298+j*.026,.033,.031,.013);
    for(const d of [.57,.675]){
      disc(metal,5.585,1.395,d,.042,.057);
      disc(chrome,5.55,1.395,d,.03,.021);
      part(cable,5.537,1.406,d,.01,.018,.006);
    }
    pipe(cable,.014,[[5.88,1.47,.81],[5.76,1.19,.89],[5.77,1.11,.98],[5.86,1.15,1.06],[5.94,1.38,1.06]]);
    const id=print("Ward bed "+bed,128,64,c=>{
      c.fillStyle="#172223";c.fillRect(0,0,128,64);
      c.fillStyle="#f7d89e";c.font="bold 52px monospace";c.fillText("0"+bed,33,51);
    });
    face(id,s*5.931,1.39,z-.28,.36,.18,yaw);
    part(metal,3.764,.868,0,.05,.408,.49);
    const slip=cards[bed-1];
    slip.x=center;slip.z=10.6+s*1.285;
    part(paint,3.734,.863,0,.012,.373,.469);
    face(slip.mat,s*3.724,.86,z,.45,.338,yaw);
    for(const d of [-.221,.221])disc(chrome,3.721,.683,d,.009,.02);
    part(bronze,3.715,1.046,0,.046,.053,.18);
    part(chrome,3.687,1.024,0,.017,.019,.196);
    for(const d of [-.067,.067])disc(metal,3.684,1.049,d,.012,.021);
    pipe(steel,.019,[[3.8,.52,0],[3.669,.52,0],[3.669,.392,0],[3.59,.392,0]]);
    disc(cable,3.57,.392,0,.028,.12);
    for(const d of [-.37,.37])part(bronze,3.779,.614,d,.04,.053,.109);
    if(last){
      const lead=[[5.59,1.4,.52],[5.31,1.16,.54],[5.1,.855,.28],[5.06,.832,-.21],
        [4.94,.858,-.338],[4.84,.931,-.21],[4.89,.954,.05],[5.01,.894,.19],[5.17,.834,.22]];
      const loop=B.Curve3.CreateCatmullRomSpline(lead.map(([x,y,d])=>new V(x,y,z+d)),6,false);
      tube(cable,.015,loop.getPoints().map(p=>p.asArray()));
      disc(steel,5.17,.834,.22,.037,.018,"y");
      tube(steel,.02,[[5.63,.54,z+.51],[5.63,2.01,z+.51],[5.63,2.01,z+.78],[5.63,1.94,z+.78]]);
    }
  }
  box(cable,5.874,1.44,14.46,.13,.41,.28);
  box(bronze,5.797,1.44,14.46,.035,.346,.223);
  face(caution,5.93,1.77,14.46,.234,.234,pi/2);
  for(const y of [1.305,1.571])for(const z of [14.375,14.545]){
    box(chrome,5.774,y,z,.017,.026,.026);
    box(cable,5.764,y,z,.006,.005,.022);
  }
  box(metal,5.776,1.438,14.46,.047,.243,.16);
  const rocker=B.MeshBuilder.CreateBox("Exam switch",{width:.097,height:.205,depth:.126},scene);
  rocker.parent=bank;rocker.position.set(5.753,1.44,14.46);rocker.material=cable;rocker.layerMask=2;rocker.isPickable=false;
  const indicator=glow("Exam switch pilot",1.6,.72,.13);
  box(indicator,5.772,1.58,14.46,.025,.028,.076);
  const light=new B.PointLight("Bed 06",new V(-19.75,1.96,13.31),scene);
  light.includeOnlyWithLayerMask=2;light.range=3.4;light.diffuse.set(.82,.97,1);
  light.setEnabled(false);
  let on=null,heard=-1,verified=false;
  function action(){
    const p=g.player.position;
    if(p.y!==0)return;
    if(room.canOpen())return "wardDoors";
    if(p.x> -12)return;
    function near(x,z,r){
      const dx=-4.5-z-p.x,dz=8.15+x-p.z,d=Math.hypot(dx,dz);
      return d<r&&(d<.45||dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.43*d);
    }
    if(on===null&&near(5.75,14.46,2.02))return "examLamp";
    const slip=facingCard();
    if(slip)return slip===cards[5]&&on===null?"darkCard":"readCard";
  }
  function facingCard(){
    const p=g.player.position;
    if(Math.abs(p.z-10.6)>1.12)return;
    return cards.find(({x,z})=>{
      const dx=x-p.x,dz=z-p.z;
      return Math.abs(dx)<1.06&&dz*Math.cos(g.yaw)>0&&
        dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.68*Math.hypot(dx,dz);
    });
  }
  const chart=$("#chart");
  chart.querySelector("button").onclick=()=>chart.close();
  chart.onclose=()=>{g.terminal=false;release()};
  function operate(which){
    if(which==="wardDoors")return room.open();
    if(which==="examLamp"){
      on=g.time;SOUND.play("latch");SOUND.play("ballast");return;
    }
    const slip=facingCard();
    if(!slip)return;
    tag.drawImage(slip.paper,0,0);tagCanvas.setAttribute("aria-label",slip.label);
    release();g.velocity.setAll(0);g.terminal=true;chart.showModal();
  }
  function update(complete){
    room.update();
    const age=on===null?-1:g.time-on;
    const k=age<0?0:options.motion&&age>.08&&age<.22?.16:1;
    lamp.emissiveColor.setAll(.12+k*1.42);
    rocker.rotation.z=k?.37:-.37;
    indicator.emissiveColor.setAll(k?.14:1.4);
    screen.emissiveTexture.level=!complete&&age>.23 ? .84+.21*Math.cos(age*2.4*pi) : 0;
    others.emissiveTexture.level=age>.12&&age<.62 ? .85 : 0;
    cards[5].mat.emissiveTexture.level=k ? .86 : .012;
    light.intensity=1.06*k;
    looseWool.emissiveTexture.level=.66+.27*k;
    const p=g.player.position;
    light.setEnabled(k>0&&p.y===0&&p.x< -10);
    const beat=Math.floor((age-.38)*1.2);
    if(beat>=0&&heard!==beat){
      heard=beat;
      if(!complete&&p.y===0&&Math.hypot(p.x+19.8,p.z-13.75)<5.5)SOUND.play("monitor");
    }
  }
  return {action,operate,update,light,get lit(){return on!==null},get verified(){return verified},
    verify(code){return verified=on!==null&&code===number}};
}

// The west counter was removed to give the ward its own threshold.
function buildWardRoom(g,bounds,{box,batch,face,finish,print,glow,steel,metal,cable,wall,floor,placard}){
  const {scene}=g,pi=Math.PI,axis=10.6;
  const enamel=finish("steel"),ceramic=finish("screed"),rail=finish("steel");
  enamel.emissiveColor.set(.115,.18,.165);
  ceramic.emissiveColor.set(.62,.64,.57);
  rail.emissiveColor.set(.27,.3,.29);
  const rand=TEX.rng(404);
  bounds.walk.push([-22.6,6.8,0,-11.96,14.4,0]);
  box(floor,-17.3,-.095,axis,10.6,.18,7.6);
  // Scuffed linoleum, fluorescent spill and soft contact shadows under the frames.
  const lino=print("Ward floor",256,192,c=>{
    const image=c.createImageData(256,192),grain=TEX.rng(745);
    for(let j=0;j<192;j++)for(let i=0;i<256;i++){
      const x=12+(i+.5)*10.6/256,z=Math.abs((j+.5-96)*7.6/192);
      let light=.25+.08*grain();
      for(const lamp of [14.4,17.2,20]){
        const dx=x-lamp;
        light+=(lamp===17.2?.27:.79)*Math.exp(-.71*dx*dx-.62*z*z);
        light+=.21*Math.exp(-2*dx*dx-7*z*z);
      }
      const under=Math.min(...[14.5,17.15,19.8].map(bed=>Math.abs(bed-x)));
      light*=1-.84*ease((z-.85)/.8)*ease((.97-under)/.65);
      if(i%16===0||j%16===0)light*=.72;
      const n=(j*256+i)*4;
      image.data.set([57*light,72*light,71*light,255],n);
    }
    c.putImageData(image,0,0);
  });
  const tiles=B.MeshBuilder.CreateGround("Ward floor",{width:10.6,height:7.6},scene);
  tiles.position.set(-17.3,-.002,axis);tiles.rotation.y=pi;batch(tiles,lino);
  box(wall,-22.7,1.52,axis,.22,3.1,7.8,true);
  for(const side of [-1,1]){
    box(wall,-17.65,1.51,axis+side*3.88,9.9,3.1,.24,true);
    box(enamel,-17.65,.68,axis+side*3.74,9.9,1.36,.05);
    box(metal,-17.65,.11,axis+side*3.7,9.9,.22,.08);
    box(rail,-17.7,.002,axis+side*.86,9.8,.006,.044);
    box(metal,-12.4,1.33,axis+side*1.185,.93,2.66,.115);
    box(rail,-11.93,1.33,axis+side*1.18,.09,2.66,.14);
  }
  box(rail,-12.39,.004,axis,.82,.014,2.31);
  box(metal,-12.41,2.59,axis,.94,.2,2.4);
  box(metal,-11.92,2.96,axis,.24,.7,2.89);
  placard("Ward 04",-11.78,2.96,axis,2.68,.66,-pi/2);
  // Suspend the direction sign above the left aisle, clear of foot traffic.
  const way=print("Ward direction",256,64,c=>{
    hospitalSign(c,256,"Ward 04",1);
    c.fillStyle="#171d1e";c.fillRect(190,7,60,50);
    c.fillStyle="#ffb958";c.fill(new Path2D("M196 32L215 13H230L217 26H242V38H217L230 51H215Z"));
  });
  box(metal,-3.92,2.25,8.65,1.95,.56,.13);
  face(way,-3.92,2.25,8.573,1.92,.48);
  for(const x of [-4.72,-3.12])box(steel,x,11.5,8.65,.047,18.03,.047);

  const glass=print("Wired glass",128,256,c=>{
    const image=c.createImageData(128,256);
    for(let y=0;y<256;y++)for(let x=0;x<128;x++){
      const i=(128*y+x)*4;
      const k=((x+3)%13===0||y%13===0)?.56:1;
      const a=k*(.68+rand()*.31-.24*y/256+.09*Math.sin(x*.1));
      image.data.set([140*a,177*a,165*a,255],i);
    }
    c.putImageData(image,0,0);
  });
  const gate=[-12.42,9.4,0,-11.94,11.8,2.5],doors=[];
  bounds.solid.push(gate);
  for(const side of [-1,1]){
    const hinge=new B.TransformNode("Ward hinge",scene);
    hinge.position.set(-12.15,0,axis+side*1.126);
    doors.push({hinge,side});
    function leaf(mat,x,y,d,w,h,l){
      const m=B.MeshBuilder.CreateBox("Ward door",{width:w,height:h,depth:l},scene);
      m.position.set(x,y,-side*d);m.parent=hinge;m.layerMask=2;m.material=mat;m.isPickable=false;
    }
    leaf(enamel,0,1.25,.562,.103,2.47,1.118);
    leaf(steel,0,.22,.56,.121,.38,1.08);
    leaf(metal,0,1.68,.56,.126,1.12,.73);
    leaf(glass,0,1.68,.56,.134,1.015,.635);
    leaf(rail,0,1,.57,.17,.115,.96);
    leaf(cable,0,1.23,1.105,.119,2.4,.033);
    leaf(rail,0,1.11,.958,.148,.62,.108);
  }
  // Dropped ceiling, stained tiles and fluorescent trays.
  const tile=print("Acoustic tile",128,128,c=>{
    c.fillStyle="#555950";c.fillRect(0,0,128,128);
    for(let i=0;i<1600;i++){
      c.fillStyle=rand()<.5?"#b0b19532":"#17191463";c.fillRect(128*rand(),128*rand(),2,1);
    }
    for(let i=0;i<12;i++){
      c.fillStyle="#4f321312";c.beginPath();c.arc(rand()*32,rand()*25,rand()*24,0,pi*2);c.fill();
    }
    c.strokeStyle="#191f1d";c.lineWidth=4;c.strokeRect(0,0,128,128);
  });
  box(metal,-17.7,3.085,axis,10,.12,7.8);
  for(let j=0;j<10;j++)for(let i=0;i<8;i++){
    const m=B.MeshBuilder.CreatePlane("Tile",{width:1,height:.96,sideOrientation:B.Mesh.DOUBLESIDE},scene);
    m.position.set(-13.25-j,3.01,axis+(i-3.5)*.96);m.rotation.x=pi/2;
    if(rand()<.5)m.rotation.z=pi;
    batch(m,tile);
  }
  const fixture=glow("Ward tubes",.95,1.09,1),weak=glow("Dying starter",.85,.92,.85);
  for(const x of [-14.4,-17.2,-20]){
    box(steel,x,2.954,axis,1.88,.09,.7);
    box(cable,x,2.9,axis,1.78,.03,.61);
    for(const d of [-.18,0,.18])box(x===-17.2?weak:fixture,x,2.87,axis+d,1.68,.04,.094);
  }
  const curtains=print("Privacy pleats",128,256,c=>{
    for(let x=0;x<128;x++){
      const v=.61+.24*Math.cos(x*pi/8)+.075*Math.sin(x*.28);
      c.fillStyle="rgb("+[66,105,90].map(n=>Math.round(n*v)).join(",")+")";c.fillRect(x,0,1,256);
    }
    for(let n=0;n<6500;n++){
      c.fillStyle=rand()<.5?"#dbedcb14":"#06191221";c.fillRect(rand()*128,rand()*256,1,2);
    }
    for(let x=0;x<128;x+=3){
      c.fillStyle="#b3c5a575";c.fillRect(x,14,2,1);c.fillRect(x,247,2,1);
    }
    c.fillStyle="#13241b88";for(const y of [12,229,233,249])c.fillRect(0,y,128,2);
    for(let x=4;x<128;x+=16)c.fillRect(x,4,5,4);
  });
  curtains.backFaceCulling=false;
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const x=-14.5-j*2.65,z=axis+side*1.02;
    const screened=side>0&&j===2;
    const length=screened ? .56 : .36,edge=x+(screened ? .94 : 1.23);
    box(rail,x,2.674,z,2.6,.043,.05);
    for(const d of [-1.18,1.18])box(steel,x+d,2.84,z,.023,.33,.026);
    const rows=[];
    for(const h of [0,.06,.24,.47,.71,.95,1]){
      const row=[];
      for(let n=0;n<=48;n++){
        const u=n/48,fold=Math.sin(n*pi/3+.55*h*Math.sin(13*u+j));
        row.push(new V(edge-u*(length+h*.065),2.578-h*(2.23+.024*fold),z+(.044+.037*h)*fold));
      }
      rows.push(row);
    }
    const drape=B.MeshBuilder.CreateRibbon("Curtain",{pathArray:rows},scene);
    const curtainUV=[];
    for(const row of rows)row.forEach((p,i)=>curtainUV.push(i/48,clamp(1-(2.578-p.y)/2.23,0,1)));
    drape.setVerticesData("uv",curtainUV);
    batch(drape,curtains);
    for(let n=0;n<9;n++)box(rail,edge-n*length/8,2.619,z,.021,.12,.026);
    bounds.solid.push([edge-.06-length,z-.072,0,edge+.01,z+.072,2.55]);
  }
  // Wall-hung washbasin with an exposed trap and swan-neck tap.
  box(ceramic,-22.5,1.03,axis,.125,.61,1.34);
  // A rolled lip, sloping bowl and underside share one continuous profile.
  bounds.solid.push([-22.47,axis-.58,0,-21.8,axis+.58,.98]);
  const bowl=[],rimCurve=n=>Math.sign(n)*Math.pow(Math.abs(n),.56);
  for(const [w,d,y] of [[.04,.04,.69],[.21,.38,.73],[.31,.55,.844],[.328,.58,.934],
      [.32,.57,.969],[.298,.55,.98],[.244,.444,.976],[.228,.42,.955],[.207,.375,.86],
      [.16,.282,.815],[.04,.04,.782]]){
    const ring=[];
    for(let i=0;i<40;i++){
      const a=i*pi/20;
      ring.push(new V(-22.13+w*rimCurve(Math.cos(a)),y,axis+d*rimCurve(Math.sin(a))));
    }
    ring.push(ring[0].clone());bowl.push(ring);
  }
  const glaze=print("Glazed porcelain",128,128,c=>{
    const ramp=c.createLinearGradient(0,0,0,128);
    // Profile runs from the underside over the rolled lip to the drain.
    ["#302e24","#4a493f","#737668","#918f7a","#b5b39e","#cdcdbd",
      "#bdbda9","#828774","#51594f","#767966","#403e30"].forEach((color,i)=>ramp.addColorStop(i/10,color));
    c.fillStyle=ramp;c.fillRect(0,0,128,128);
    for(let i=0;i<1800;i++){
      c.fillStyle=rand()<.5?"#211a1021":"#fffde916";c.fillRect(rand()*128,rand()*128,1,1);
    }
  });
  glaze.backFaceCulling=false;
  const basin=B.MeshBuilder.CreateRibbon("Washbasin",{pathArray:bowl},scene),uv=[];
  for(let j=0;j<bowl.length;j++)for(let k=0;k<bowl[j].length;k++)uv.push(k/40,1-j/10);
  basin.setVerticesData("uv",uv);batch(basin,glaze);
  function spindle(mat,x,y,z,r,h){
    const m=B.MeshBuilder.CreateCylinder("Basin fitting",{height:h,diameter:2*r,tessellation:20},scene);
    m.position.set(x,y,z);batch(m,mat);
  }
  spindle(rail,-22.13,.78,axis,.058,.013);
  for(let j=0;j<6;j++)spindle(cable,-22.13+.03*Math.cos(j*pi/3),.787,axis+.03*Math.sin(j*pi/3),.007,.004);
  box(ceramic,-22.409,.955,axis,.134,.055,.95);
  for(const side of [-1,1]){
    const z=axis+side*.29;
    spindle(rail,-22.38,.995,z,.057,.032);
    spindle(metal,-22.38,1.035,z,.029,.07);
    spindle(rail,-22.38,1.078,z,.039,.035);
    box(rail,-22.38,1.078,z,.039,.025,.169);
    box(rail,-22.38,1.078,z,.169,.025,.039);
    spindle(side<0?enamel:cable,-22.38,1.101,z,.021,.012);
  }
  function tap(r,points){
    const path=B.Curve3.CreateCatmullRomSpline(points.map(([x,y])=>new V(x,y,axis)),5,false).getPoints();
    batch(B.MeshBuilder.CreateTube("Basin",{path,radius:r,tessellation:10},scene),rail);
  }
  tap(.027,[[-22.39,.965],[-22.39,1.21],[-22.29,1.27],[-22.14,1.22],[-22.14,1.135]]);
  tap(.052,[[-22.15,.75],[-22.15,.39],[-22.32,.34],[-22.43,.49],[-22.6,.49]]);
  box(metal,-22.54,1.794,axis,.11,.88,1.08);
  const mirror=print("Silvered glass",192,160,c=>{
    const haze=c.createLinearGradient(0,0,62,160);
    for(const [stop,tint] of [[0,"#526463"],[.35,"#2c3939"],[.83,"#151f21"],[1,"#33403f"]])haze.addColorStop(stop,tint);
    c.fillStyle=haze;c.fillRect(0,0,192,160);
    for(let i=0;i<1800;i++){
      const edge=rand()**4*24;
      c.fillStyle=rand()<.5?"#8d7f5a77":"#0d1312b0";
      if(i%2)c.fillRect(rand()*192,rand()<.5?edge:159-edge,2,2);
      else c.fillRect(rand()<.5?edge:191-edge,rand()*160,2,2);
    }
  });
  face(mirror,-22.476,1.794,axis,1,.8,-pi/2);
  box(rail,-22.434,1.361,axis,.16,.026,1.087);
  placard("Ward 04",-22.47,2.49,axis,1.86,.46,-pi/2);
  const pools=[-14.4,-20].map(x=>{
    const light=new B.PointLight("Ward fluorescent",new V(x,2.62,axis),scene);
    light.range=4.65;light.intensity=1.68;
    if(x===-20)light.diffuse.set(.66,.91,1);
    else light.diffuse.set(1,.85,.61);
    light.includeOnlyWithLayerMask=2;light.setEnabled(false);
    return light;
  });
  let opened=null,inside=false,lit=false;
  function canOpen(){
    const p=g.player.position;
    return opened===null&&p.x< -9.92&&Math.abs(p.z-axis)<1.55&&Math.sin(g.yaw)<-.48;
  }
  function open(){opened=g.time;SOUND.play("unseal")}
  function update(){
    if(opened===null)return;
    const t=ease((g.time-opened)/1.04);
    for(const {hinge,side} of doors)hinge.rotation.y=side*t*1.56;
    if(t>.94&&gate[5]){
      gate[5]=0;
      for(const side of [-1,1])bounds.solid.push([-13.29,axis+side*1.126-.07,0,-12.15,axis+side*1.126+.07,2.48]);
    }
    const nearby=g.player.position.x< -7&&g.player.position.y===0;
    if(nearby!==lit){
      lit=nearby;
      for(const light of pools)light.setEnabled(lit);
    }
    const here=g.player.position.x< -12&&g.player.position.y===0;
    if(here!==inside){
      inside=here;
      SOUND.enter(here?{...g.room,acoustics:{hum:60,band:150,wet:.055}}:g.room);
    }
    const f=options.motion&&g.time%7.3<.13?.26:.86;
    weak.emissiveColor.set(.88*f,1.03*f,.92*f);
  }
  return {open,canOpen,update};
}
