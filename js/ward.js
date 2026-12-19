// Admissions, ground floor. Beds face the centre aisle, with a service wall at each head.
function buildWard(g,bounds,kit,room){
  const scene=g.scene,pi=Math.PI,number="041706";
  const {finish,print,glow,steel,metal,cable,bronze}=kit;
  // Keep bed dimensions in their original local axes. The ward runs west.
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
    const mat=new B.StandardMaterial(name,scene),size=bake||pillow?256:128;
    const map=TEX.raster(scene,name,size,size,true),rand=TEX.rng(417);
    const pixels=map.ctx.createImageData(size,size);
    function shadeAt(u,v){
      const {nx,ny,shade}=bake,x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y);
      const k=j*(nx+1)+i,dx=x-i,dy=y-j;
      const mix=n=>shade[n]*(1-dx)+shade[n+1]*dx;
      return (mix(k)*(1-dy)+mix(k+nx+1)*dy)/255;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=(x+.5)/size,v=(y+.5)/size;
      const weave=.95+.08*rand()+.04*((x+y)%2)+.025*Math.sin((x-y)*Math.PI/4);
      const stripe=bake&&((x>=221&&x<229)||x===215||x===234);
      const rgb=stripe?[201,182,133]:bake?[82,139,130]:[209,202,176];
      const hem=bake&&(x===4||x===251||y===4||y===251);
      const edge=Math.max(Math.abs(u-.5),Math.abs(v-.5))*2;
      const roll=1-.49*ease((edge-.68)/.32);
      // Follow the flat pattern on both pillow panels, including the folded hem.
      const fold=Math.min(u,1-u,v,1-v);
      const crease=pillow?.031*Math.sin(27*v+4*u)+.025*Math.sin(39*u-7*v)
        +.064*Math.cos(76*v+15*u)*Math.exp(-fold*19):0;
      const seam=pillow&&fold<.045;
      const stitch=seam&&Math.abs(fold-.033)<.002&&(x+y)%6<4;
      const value=weave*(bake?shadeAt(u,v):roll+crease)*(hem?.66:stitch?.62:seam?.86:1);
      const n=(y*size+x)*4;
      for(let j=0;j<3;j++)pixels.data[n+j]=rgb[j]*value;
      pixels.data[n+3]=255;
    }
    map.upload(pixels);

    mat._dwNoWarp=true;
    mat.maxSimultaneousLights=6;mat.specularColor.setAll(.018);
    mat.diffuseTexture=map.texture;
    mat.emissiveTexture=map.texture.clone();
    mat.emissiveTexture.level=bake ? .43 : .39;
    mat.diffuseColor.setAll(.72);
    mat.backFaceCulling=false;mat.twoSidedLighting=true;
    return mat;
  }
  const linen=fabric("Cotton ticking"),pillowcase=fabric("Pillowcase",null,true);
  const wool=fabric("Striped wool",cloth.made);
  const looseWool=fabric("Bunched wool",cloth.loose);
  // Powder coat, with a few worn spots along the service raceway.
  const coat=TEX.raster(scene,"Headwall powder coat",256,256,true),wear=TEX.rng(116);
  const paintMap=coat.ctx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const n=4*(256*y+x),q=215+wear()*20+6*Math.sin(x*.24+y*.07);
    paintMap.data.set([q-3,q,q-1,255],n);
  }
  coat.ctx.putImageData(paintMap,0,0);
  for(let i=0;i<170;i++){
    coat.ctx.fillStyle=i%4?"#22343447":"#ffffdc88";
    coat.ctx.fillRect(wear()*256,wear()*256,1+wear()*4,1);
  }
  coat.upload();
  coat.texture.wrapU=coat.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  paint.diffuseTexture=coat.texture;paint.bumpTexture=null;
  TEX.polish(paint,"enamel",.28,44);
  paint._dwNoWarp=true;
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
  const flowScale=print("Flow tube scale",64,256,c=>{
    const glass=c.createLinearGradient(0,0,64,0);
    for(const [stop,col] of [[0,"#1b2929"],[.19,"#98aca3"],[.32,"#43595a"],[.62,"#283535"],[.89,"#71827b"],[1,"#172021"]])glass.addColorStop(stop,col);
    c.fillStyle=glass;c.fillRect(0,0,64,256);
    c.fillStyle="#e0d8b8";
    for(let i=0;i<=20;i++)c.fillRect(3,11+i*11,i%5?13:31,i%5?2:4);
    c.fillStyle="#141818";c.fillRect(22,201,20,13);
    c.fillStyle="#eaae53";c.fillRect(22,203,20,6);
  });
  flowScale.emissiveTexture.level=.74;
  const caution=print("Exam control plate",128,128,c=>{
    c.fillStyle="#282c28";c.fillRect(0,0,128,128);
    c.strokeStyle="#979479";c.strokeRect(4,4,120,120);
    c.font="bold 22px monospace";c.fillStyle="#e8dcb2";c.fillText("EXAM",37,32);
    c.fillStyle="#dd9e53";c.fillRect(12,43,104,3);
    c.fillStyle="#ffcb69";c.fill(new Path2D("M58 53H70V70H82L64 87L46 70H58Z"));
    c.font="bold 13px monospace";c.fillText("MO INPUT",32,110);
  });
  const idle=glow("Dormant tubes",.31,.39,.35),lamp=glow("Exam diffuser",.13,.15,.14);
  function waveform(c){
    c.fillStyle="#091c19";c.fillRect(0,0,256,128);
    c.fillStyle="#1c3930";
    for(let x=8;x<256;x+=12)for(let y=8;y<126;y+=12)c.fillRect(x,y,2,2);
    c.fillStyle="#87b798";c.font="bold 14px monospace";c.fillText("ECG  II",9,19);
    c.fillText("1 mV",9,118);c.fillText("25 mm/s",174,118);
    c.fillStyle="#ace9ae";c.font="bold 46px monospace";c.fillText("72",188,46);
    const trace=new Path2D("M0 76H28L36 69L42 76H52L58 86L64 27L71 104L78 76H105Q126 45 145 76H256");
    c.strokeStyle="#63eb962d";c.lineWidth=10;c.stroke(trace);
    c.strokeStyle="#abffc3";c.lineWidth=4;c.stroke(trace);
  }
  const screen=print("ECG 06",256,128,waveform),others=print("Relay echo",256,128,waveform);
  // The footboard and the inspection view use the same printed slip.
  const tagCanvas=$("#chart canvas"),tag=tagCanvas.getContext("2d");
  const records=[
    ["040281","04/02","04/05"],["040493","04/04","04/08"],
    ["040725","04/07","04/10"],["041142","04/11","04/14"],
    ["041358","04/13","04/16"],[number,"04/17","04/17"]
  ];
  const labels=[];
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
    mat.emissiveTexture.level=0;
    return {mat,paper,label:"Bed "+bed+". Patient "+patient+". Admitted "+admit+". Discharged "+discharge+"."};
  });
  function tube(mat,r,points){
    const path=points.map(p=>new V(...p));
    batch(B.MeshBuilder.CreateTube("Ward tubing",{path,radius:r,tessellation:8},scene),mat);
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const bed=i+1+(s>0?3:0),last=bed===6,z=10+2.65*i,yaw=s*pi/2;
    const part=(mat,x,y,d,w,h,l)=>box(mat,s*x,y,z+d,w,h,l);
    const [center,height,across]=data.ward04["bed"+bed];
    bank=new B.TransformNode("Bed bay "+bed,scene);
    bank.rotation.y=-pi/2;
    bank.position.set(center+z,height,across-s*4.85);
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
    for(const offset of [.31,.467]){
      // The cast ticks project to .938 m from the bay centre. Seat the
      // printed gauge 4 mm forward and between the two chrome collars.
      face(flowScale,s*5.784,1.565,z-offset,.052,.236,yaw);
      for(const h of [1.435,1.696])disc(chrome,5.824,h,-offset,.04,.022,"y");
    }
    part(paint,5.86,2.12,0,.49,.13,1.45);
    part(metal,5.83,2.049,0,.44,.032,1.41);
    for(const x of [5.72,5.91])disc(last?lamp:idle,x,2.018,0,.043,1.32,"z");
    for(const d of [-.68,.68])part(chrome,5.83,2.046,d,.45,.13,.06);
    for(let j=0;j<12;j++)part(cable,5.61,2.121,-.38+j*.068,.016,.046,.018);
    const place=(mesh,mat)=>{
      mesh.position.set(s*4.85,0,z);
      mesh.rotation.y=s>0?0:pi;
      batch(mesh,mat);
    };
    for(const group of ["frame","guard","mattress",last?"iv":"removable",last?"loose":"made"]){
      g.props("hospital_bed/"+group,place,{linen:group==="mattress"?linen:pillowcase,wool:last?looseWool:wool});
    }
    g.props("bedside_monitor/body",(mesh,mat)=>{
      mesh.position.set(s*5.82,1.57,z+.48);
      mesh.rotation.y=s>0?0:pi;
      batch(mesh,mat);
    });
    face(last?screen:others,s*5.604,1.59,z+.48,.48,.268,yaw);
    pipe(cable,.014,[[5.88,1.47,.81],[5.76,1.19,.89],[5.77,1.11,.98],[5.86,1.15,1.06],[5.94,1.38,1.06]]);
    const id=print("Ward bed "+bed,128,64,c=>{
      c.fillStyle="#172223";c.fillRect(0,0,128,64);
      c.fillStyle="#f7d89e";c.font="bold 52px monospace";c.fillText("0"+bed,33,51);
    });
    labels.push(id);id.emissiveTexture.level=0;
    face(id,s*5.924,1.39,z-.044,.272,.136,yaw);
    const slip=cards[bed-1];
    slip.x=center;slip.z=across-s*1.115;
    face(slip.mat,s*3.724,.86,z,.45,.338,yaw);
    if(last){
      const lead=[[5.59,1.4,.52],[5.31,1.16,.54],[5.1,.855,.28],[5.06,.832,-.21],
        [4.94,.858,-.338],[4.84,.931,-.21],[4.89,.954,.05],[5.01,.894,.19],[5.17,.834,.22]];
      const loop=B.Curve3.CreateCatmullRomSpline(lead.map(([x,y,d])=>new V(x,y,z+d)),6,false);
      tube(cable,.015,loop.getPoints().map(p=>p.asArray()));
      disc(steel,5.17,.834,.22,.037,.018,"y");
    }
  }
  // The last bay uses the same transport and the same physical disc as Admissions.
  const panelZ=14.36;
  box(metal,5.92,1.407,panelZ,.06,.274,.39);
  box(bronze,5.899,1.407,panelZ,.04,.232,.358);
  box(cable,5.797,1.347,panelZ,.24,.06,.333);
  box(steel,5.79,1.307,panelZ,.255,.024,.356);
  face(caution,5.95,1.767,panelZ,.208,.208,pi/2);
  for(const y of [1.316,1.498])for(const z of [panelZ-.16,panelZ+.16]){
    box(chrome,5.87,y,z,.02,.026,.026);
    box(cable,5.858,y,z,.006,.005,.022);
  }
  const slot=kit.drive(bank.position.x-panelZ,1.442,bank.position.z+5.68,0);
  const indicator=glow("Exam pilot",1.6,.72,.13);
  box(indicator,5.93,1.617,panelZ,.035,.021,.15);
  const light=new B.PointLight("Bed 06",bank.position.add(new V(-15.25,1.96,5.16)),scene);
  light.renderPriority=4;light.includeOnlyWithLayerMask=2;light.range=3.4;light.diffuse.set(.82,.97,1);
  light.setEnabled(false);
  let reading=false,on=null,heard=-1,verified=false;
  function action(){
    const p=g.player.position;
    if(p.y!==0)return;
    if(room.canOpen())return "wardDoors";
    if(p.x> -12)return;
    function near(x,z,r){
      const dx=bank.position.x-z-p.x,dz=bank.position.z+x-p.z,d=Math.hypot(dx,dz);
      return d<r&&(d<.45||dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.43*d);
    }
    if(!g.discSlot&&!reading&&on===null&&g.keyItems.has("MO-06")&&near(5.68,panelZ,2.02))return "examLamp";
    const slip=facingCard();
    if(slip)return on!==null?"readCard":slip===cards[5]?"darkCard":"unlitCard";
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
      if(reading||on!==null||g.discSlot||!g.keyItems.has("MO-06"))return;
      slot.origin=g.player.position.clone();
      reading=true;SOUND.play("latch");return;
    }
    const slip=facingCard();
    if(!slip||on===null)return;
    tag.drawImage(slip.paper,0,0);tagCanvas.setAttribute("aria-label",slip.label);
    release();g.velocity.setAll(0);g.terminal=true;chart.showModal();
  }
  function update(complete){
    const age=on===null?-1:g.time-on;
    room.update(age,complete);
    const k=age<0?0:options.motion&&age>.08&&age<.22?.16:1;
    lamp.emissiveColor.setAll(.12+k*1.42);

    indicator.emissiveColor.set(1.45,.68,.14).scaleInPlace(k?.12:1);
    screen.emissiveTexture.level=!complete&&age>.23 ? .84+.21*Math.cos(age*2.4*pi) : 0;
    others.emissiveTexture.level=age>.12&&age<.62 ? .85 : 0;
    for(let i=0;i<6;i++){
      const f=age<0?0:k*ease((age-.04*(5-i))/.14);
      labels[i].emissiveTexture.level=f;
      cards[i].mat.emissiveTexture.level=f*(i===5?.86:.54);
    }
    light.intensity=.78*k*ease((-g.player.position.x-9)/2);
    looseWool.emissiveTexture.level=.43+.22*k;
    const p=g.player.position;
    light.setEnabled(k>0&&p.y===0&&p.x< -9);
    const beat=Math.floor((age-.38)*1.2);
    if(beat>=0&&heard!==beat){
      heard=beat;
      if(!complete&&p.y===0&&Math.hypot(p.x-bank.position.x+15.3,p.z-bank.position.z-5.6)<5.5)SOUND.play("monitor");
    }
  }
  function transport(age){
    if(on===null&&age>=.81){
      on=g.time;
      SOUND.play("ballast");
      g.triage.register(null);
    }
    if(age>=1.43)reading=false;
  }
  return {action,operate,update,light,slot,transport,get reading(){return reading},get lit(){return on!==null},get verified(){return verified},
    verify(code){return verified=on!==null&&code===number}};
}

// The west counter was removed to give the ward its own threshold.
function buildWardRoom(g,bounds,{box,batch,face,finish,print,glow,steel,metal,cable,wall,placard,wardPump}){
  const {scene}=g,pi=Math.PI,axis=10.6;
  const enamel=finish("steel"),rail=finish("steel");
  enamel.emissiveColor.set(.115,.18,.165);
  rail.emissiveColor.set(.27,.3,.29);
  const rand=TEX.rng(404);
  bounds.walk.push([-22.6,6.8,0,-11.96,14.4,0]);
  const layout=data.ward04;
  bounds.solid.push(...layout.solid);
  // Scuffed linoleum, fluorescent spill and soft contact shadows under the frames.
  const lino=print("Ward floor",256,192,c=>{
    const image=c.createImageData(256,192),grain=TEX.rng(745);
    const beds=Array.from({length:6},(_,i)=>layout["bed"+(i+1)]);
    const lamps=[layout.light0,layout.light1,layout.light2];
    for(let j=0;j<192;j++)for(let i=0;i<256;i++){
      const x=-12-(i+.5)*10.6/256,z=6.8+(j+.5)*7.6/192;
      let light=.49+.08*grain();
      for(const lamp of lamps){
        const dx=x-lamp[0],dz=z-lamp[2];
        light+=(lamp===layout.light1?.39:1.06)*Math.exp(-.71*dx*dx-.62*dz*dz);
        light+=.21*Math.exp(-2*dx*dx-7*dz*dz);
      }
      for(const bed of beds){
        light*=1-.84*ease((1.55-Math.abs(z-bed[2]))/.8)*ease((.97-Math.abs(x-bed[0]))/.65);
      }
      const [rx,,rz]=layout.recorder;
      light*=1-.87*Math.exp(-7*(rx-x)**2-5*(rz-z)**2);
      for(const bed of beds){
        const dx=Math.abs(bed[0]-x)-.48,dz=Math.abs(bed[2]-z)-1.025;
        if(Math.abs(dx)<.34&&Math.abs(dz)<.34)light*=1-.85*Math.exp(-68*(dx*dx+dz*dz));
      }
      if(i%16===0||j%16===0)light*=.72;
      const n=(j*256+i)*4;
      image.data.set([57*light,72*light,71*light,255],n);
    }
    c.putImageData(image,0,0);
  });
  // A shallow concrete entrance bay with a warm, permanently lit lintel.
  const reveal=print("Ward shuttering",128,256,c=>{
    const wash=c.createLinearGradient(0,0,0,256);
    for(const [y,col] of [[0,"#333938"],[.19,"#76766a"],[.58,"#444a46"],[.61,"#263938"],[1,"#101a1c"]])wash.addColorStop(y,col);
    c.fillStyle=wash;c.fillRect(0,0,128,256);
    for(let i=0;i<3700;i++){
      c.fillStyle=i%3?"#151f2023":"#ddd2b91c";c.fillRect(rand()*128,rand()*256,1,rand()*5);
    }
    c.fillStyle="#111b1e";c.fillRect(0,150,128,3);
    for(const x of [12,63,113])for(const y of [24,132,232]){
      c.fillStyle="#888677";c.fillRect(x,y+1,3,3);
      c.fillStyle="#191e20";c.fillRect(x,y,3,3);
    }
    for(const x of [1,126])c.fillRect(x,0,1,256);
  });
  reveal.emissiveTexture.level=.43;
  for(const s of [-1,1]){
    const z=axis+s*2.014;
    box(wall,-11.96,1.866,z,.22,3.732,1.55);
    face(reveal,-11.842,1.866,z,1.55,3.732,-pi/2);
    box(steel,-11.776,.889,z,.145,.115,1.54);
    box(metal,-11.78,.106,z,.162,.212,1.54);
    box(rail,-11.812,1.67,axis+s*1.274,.166,3.34,.076);
  }
  box(wall,-11.93,3.525,axis,.26,.427,2.58);
  box(metal,-11.665,3.755,axis,.8,.166,5.64);
  box(glow("Ward canopy",.44,.51,.49),-11.64,3.655,axis,.095,.023,1.84);
  box(rail,-11.62,.013,axis,1.04,.026,2.38);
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

  // Bake the two-tone enamel, perimeter wear and brushed push plates once.
  const leafcoat=print("Ward enamel and brass",256,256,c=>{
    const wash=c.createLinearGradient(0,0,0,256);
    for(const [y,tone] of [[0,"#2b3b39"],[.14,"#88988a"],[.42,"#697f75"],[.56,"#4b655f"],[.57,"#264342"],[1,"#101f23"]])wash.addColorStop(y,tone);
    c.fillStyle=wash;c.fillRect(0,0,128,256);
    c.fillStyle="#dfce97";c.fillRect(0,142,128,2);
    for(let i=0;i<1900;i++){
      c.fillStyle=i%2?"#18232617":"#f0eecf12";
      c.fillRect(rand()*128,rand()*256,1,rand()*6);
    }
    for(let n=0;n<6;n++){
      c.strokeStyle=["#101b1c","#96a095","#233332","#0b191940","#0b191920","#0b191915"][n];
      c.strokeRect(n+.5,n+.5,127-2*n,255-2*n);
    }
    c.fillStyle="#00000072";c.fillRect(0,0,128,256);
    // Allow a gutter on either side of the brass for distant mip levels.
    c.translate(144,0);c.scale(2,2);
    const brass=c.createLinearGradient(0,0,48,15);
    for(const [x,color] of [[0,"#674e33"],[.28,"#d0b27c"],[.72,"#a58a5f"],[1,"#554128"]])brass.addColorStop(x,color);
    c.fillStyle=brass;c.fillRect(-8,0,64,128);
    for(let y=0;y<128;y++){
      c.fillStyle=y%2?"#140b0024":"#ffffce23";c.fillRect(rand()*24,y,rand()*48,1);
    }
    c.fillStyle="#292a24";c.font="bold 22px monospace";c.textAlign="center";
    [..."PUSH"].forEach((ch,i)=>c.fillText(ch,24,36+i*23));
  });
  leafcoat.emissiveTexture._dwKeep=true;
  const glass=print("Wired glass",128,256,c=>{
    const image=c.createImageData(128,256);
    for(let y=0;y<256;y++)for(let x=0;x<128;x++){
      const i=(128*y+x)*4;
      const k=((x+y)%26===0||(x-y)%26===0)?.43:1;
      const a=k*(.58+rand()*.24-.23*y/256+.08*Math.cos(x*.15)+.32*Math.exp(-((y-55)**2)/180));
      image.data.set([140*a,177*a,165*a,255],i);
    }
    c.putImageData(image,0,0);
  });
  glass.emissiveTexture.level=.59;
  const gate=[-12.42,9.4,0,-11.94,11.8,2.5],doors=[];
  bounds.solid.push(gate);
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
  const fixture=glow("Ward tubes",.68,.81,.76),weak=glow("Dying starter",.85,.92,.85);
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
  // Retain a little printed fill but let the surfaces take light and shade.
  for(const surface of [curtains,tile,lino,leafcoat]){
    surface.disableLighting=false;
    surface.maxSimultaneousLights=6;
    surface.diffuseTexture=surface.emissiveTexture.clone();
    surface.useEmissiveAsIllumination=true;
    surface.emissiveTexture.level=surface===lino?.59:surface===leafcoat?.76:.62;
    surface.diffuseColor.setAll(surface===lino?.39:surface===leafcoat?.38:.62);
    surface.specularColor.setAll(surface===leafcoat?.15:.02);
    surface.specularPower=22;
    surface.twoSidedLighting=true;
  }
  TEX.polish(lino,"vinyl",.17,21);
  TEX.polish(leafcoat,"enamel",.25,46);
  curtains.backFaceCulling=false;
  const pilot=glow("Recorder contacts",1.36,.59,.15);
  let moveDrapes;
  const casters=[];
  const surfaces={pilot,leafcoat,pushplate:leafcoat,enamel,rail,iron:metal,rubber:cable,steel,wall,lino,tile,fixture,weak,curtains,glass};
  for(const mat of [lino,tile,fixture,weak,glass,leafcoat])mat.backFaceCulling=false;
  function assembly(key,parent=null){
    const leafParts=[];
    g.props("ward04/"+key,source=>{
      // Use the same vertex layout and winding as the batched fittings.
      // Bake before attaching the hinge so the pivot stays in leaf space.
      const name=source.name,mat=source.material;
      // Keep each solid plate in the same draw and bounding box as its door.
      // The leaf extends 51.5 mm from centre, the plates start at 70 mm.
      if(mat===leafcoat){
        leafParts.push(source);
        if(leafParts.length<2)return;
      }
      const mesh=B.Mesh.MergeMeshes(mat===leafcoat?leafParts:[source],true,true);
      if(mat===leafcoat){
        const xyz=mesh.getVerticesData("position"),uv=mesh.getVerticesData("uv");
        for(let i=0;i<mesh.getTotalVertices();i++){
          const x=xyz[i*3],u=uv[i*2];
          uv[i*2]=Math.abs(x)>.06?(144+96*(x<0?1-u:u))/256:.5*u;
        }
        mesh.setVerticesData("uv",uv);
      }
      mesh.name=mat===leafcoat?"ward04/"+key+"/leafcoat":name;
      mesh.material=mat;mesh.isPickable=false;
      mesh.layerMask=2;
      if(key==="bays"||key==="meters"||key==="recorder")mesh.wardInterior=true;
      if(key==="recorder"&&/\/(enamel|steel)$/.test(name)){
        // Leave the patina in the shared prop texture. The recessed motor
        // housing needs a little reflected light under the overhanging tray.
        const casing=new B.StandardMaterial("Recorder "+mat.name,scene);
        casing.diffuseTexture=mat.diffuseTexture;
        casing.specularTexture=mat.specularTexture;
        casing.specularPower=mat.specularPower;
        casing.useGlossinessFromSpecularMapAlpha=mat.useGlossinessFromSpecularMapAlpha;
        casing.maxSimultaneousLights=mat.maxSimultaneousLights;
        casing.emissiveColor.set(.21,.27,.25);
        casing.diffuseColor.set(.34,.44,.41);
        casing.specularColor.setAll(.21);
        mesh.material=casing;
      }
      if(mesh.material===curtains)moveDrapes=wardDrapes(mesh);
      if(!mesh.material.disableLighting)mesh.receiveShadows=true;
      if(key==="recorder"||key==="meters"){
        mesh.receiveShadows=true;casters.push(mesh);
      }
      if(parent)mesh.parent=parent;
      else mesh.freezeWorldMatrix();
    },key==="recorder"||key==="meters"?{pilot}:surfaces);
  }
  assembly("room");
  assembly("bays");
  assembly("meters");
  assembly("recorder");
  const [rx,ry,rz]=layout.recorder;
  const plate=print("Recorder legend",256,32,c=>{
    c.fillStyle="#122322";c.fillRect(0,0,256,32);
    c.fillStyle="#eed6a8";c.font="bold 22px monospace";c.fillText("CIRCULATION / 04",18,24);
  });
  face(plate,rx+.08,ry+2.003,rz,.61,.077,-pi/2);
  const pump=wardPump(rx+.285,ry+1.55,rz);
  for(const [side,key] of [[-1,"south"],[1,"north"]]){
    const hinge=new B.TransformNode("Ward hinge",scene);
    hinge.position.set(...layout[key]);
    doors.push({hinge,side});
    assembly(key,hinge);
    // The flexible meeting strip covers the sightline between the two leaves.
    if(side<0){
      const seal=B.MeshBuilder.CreateBox("Ward door seal",{width:.04,height:2.46,depth:.026},scene);
      seal.parent=hinge;seal.position.set(0,1.25,1.125);
      seal.material=cable;seal.layerMask=2;seal.isPickable=false;
    }
  }
  const [sx,sy,sz]=layout.sink;
  bounds.solid.push([sx-.34,sz-.58,0,sx+.33,sz+.58,.98]);
  // Fine isotropic glaze keeps the curved lip and bevels free of brush lines.
  const ceramic=new B.StandardMaterial("Ward porcelain",scene);
  const glaze=TEX.raster(scene,"Vitreous china",128,128,true),grain=TEX.rng(723);
  const pixels=glaze.ctx.createImageData(128,128);
  for(let i=0;i<pixels.data.length;i+=4){
    const q=232+12*grain()-(grain()<.006?26:0);
    pixels.data.set([q,q,q-3,255],i);
  }
  glaze.upload(pixels);
  glaze.texture.wrapU=glaze.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  ceramic.diffuseTexture=glaze.texture;
  ceramic._dwNoWarp=true;
  ceramic.maxSimultaneousLights=6;
  ceramic.diffuseColor.set(.49,.53,.5);
  ceramic.emissiveColor.set(.15,.18,.17);
  ceramic.specularColor.setAll(.52);ceramic.specularPower=64;
  g.props("washbasin/body",(mesh,mat)=>{
    mesh.position.set(sx,sy,sz);batch(mesh,mat);
  },{porcelain:ceramic});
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
  face(mirror,sx-.346,sy+1.794,sz,1,.8,-pi/2);
  placard("Ward 04",-22.47,2.49,axis,1.86,.46,-pi/2);
  const pools=[0,2].map(i=>{
    const light=new B.SpotLight("Ward fluorescent",new V(...layout["light"+i]),
      new V(i===2?-.22:0,-1,0).normalize(),2.47,1.24,scene);
    light.innerAngle=1.48;
    light.range=5.6;light.intensity=1.85;light.renderPriority=3;
    light.specular.setAll(.11);
    if(i===2)light.diffuse.set(.66,.91,1);
    else light.diffuse.set(1,.85,.61);
    light.includeOnlyWithLayerMask=2;light.setEnabled(false);
    return light;
  });
  // The light reflected off the aisle reaches under the headwall shelves.
  const bounce=new B.PointLight("Ward fill",new V(-17.5,1.42,axis),scene);
  bounce.diffuse.set(.72,.83,.86);bounce.specular.setAll(.075);
  bounce.intensity=.45;bounce.range=7.6;bounce.renderPriority=2;
  bounce.includeOnlyWithLayerMask=2;bounce.setEnabled(false);
  const task=new B.PointLight("Recorder lamp",new V(rx+1.26,ry+1.85,rz-.54),scene);
  task.includedOnlyMeshes=casters.filter(m=>m.name.startsWith("ward04/recorder/"));
  task.range=3.2;task.intensity=1.05;task.diffuse.set(.87,.98,1);task.specular.setAll(.28);
  task.renderPriority=4;task.setEnabled(false);
  let opened=null,inside=false;
  // Keep the same shader variants throughout the approach. Only the
  // brightness changes as the player moves through the public hall.
  function activate(enabled){
    for(const lamp of [...pools,bounce,task])lamp.setEnabled(enabled);
  }
  function canOpen(){
    const p=g.player.position;
    return opened===null&&p.x< -9.92&&Math.abs(p.z-axis)<1.55&&Math.sin(g.yaw)<-.48;
  }
  function open(){opened=g.time;SOUND.play("unseal")}
  function update(age,complete){
    pump(complete?-1:age);
    moveDrapes(g.time,g.player.position);
    pilot.emissiveColor.set(1.36,.59,.15).scaleInPlace(age<0||complete?.04:options.motion?.74+.26*Math.cos(age*2*pi*1.2):1);
    const amount=opened!==null?1:ease((-g.player.position.x-3)/6);

    for(const light of pools)light.intensity=1.85*amount;
    bounce.intensity=.45*amount;task.intensity=1.05*amount;
    if(opened===null)return;
    const t=ease((g.time-opened)/1.04);
    for(const {hinge,side} of doors)hinge.rotation.y=side*t*1.56;
    if(t>.94&&gate[5]){
      gate[5]=0;
      for(const {hinge:{position:p}} of doors)bounds.solid.push([p.x-1.14,p.z-.07,0,p.x,p.z+.07,2.48]);
    }
    const here=g.player.position.x< -12&&g.player.position.y===0;
    if(here!==inside){
      inside=here;
      SOUND.enter(here?{...g.room,acoustics:{hum:60,band:150,wet:.055}}:g.room);
    }
    const f=options.motion&&g.time%7.3<.13?.09:.29;
    weak.emissiveColor.set(.88*f,1.03*f,.92*f);
  }
  function shade(staticParts){
    const opaque=casters.concat(staticParts.filter(m=>m.getBoundingInfo().boundingBox.minimumWorld.x< -12));
    // Limit the ward lights to nearby batches and keep them off the lift.
    const receivers=scene.meshes.filter(m=>m.layerMask===2&&m.isEnabled()&&
      (m.wardInterior||m.name.startsWith("ward04/")||m.name==="Ward door seal"||
       m.getBoundingInfo().boundingBox.minimumWorld.x< -10));
    for(const lamp of [...pools,bounce])lamp.includedOnlyMeshes=receivers;
    for(const lamp of pools)roomShadows(lamp,opaque,lamp.range,512);
  }

  function visible(){
    if(g.camera.position.x< -11.6)return true;
    return opened!==null;
  }
  function hallBehindCamera(){
    const c=g.camera;
    if(c.position.x>=-13.4)return false;
    const tangent=Math.tan(c.fov/2),yaw=c.rotation.y,pitch=c.rotation.x;
    const farthestX=Math.sin(yaw)*Math.cos(pitch)+tangent*(
      Math.abs(Math.cos(yaw))*g.engine.getAspectRatio(c)+Math.abs(Math.sin(yaw)*Math.sin(pitch)));
    return farthestX<0;
  }
  return {open,canOpen,update,shade,activate,visible,hallBehindCamera};
}

// The exported pleats ride on a coarse spring lattice. The top row stays
// clipped to the carriers. Only displacement normal to the curtain is free.
function wardDrapes(mesh){
  mesh.makeGeometryUnique();
  const rest=mesh.getVerticesData("position").slice(),points=rest.slice();
  mesh.setVerticesData("position",points,true);
  const cols=9,rows=7,count=cols*rows;
  // The rest pose is narrower than the swept folds. Include their full travel.
  const bounds=mesh.getBoundingInfo().boundingBox;
  mesh.setBoundingInfo(new B.BoundingInfo(bounds.minimum.subtract(new V(0,0,.27)),
    bounds.maximum.add(new V(0,.14,.27))));
  const sheets=Array.from({length:6},(_,i)=>{
    const [x,,z]=data.ward04["bed"+(i+1)],side=i<3?-1:1;
    const end=x+(i===5?.94:1.23),width=i===5?.56:.36;
    return {end,width,side,z:z-side*1.38,offset:new Float32Array(count),
      speed:new Float32Array(count),vertices:[]};
  });
  for(let i=0;i<rest.length;i+=3){
    const sheet=sheets.find(s=>Math.abs(rest[i+2]-s.z)<.16&&
      rest[i]<=s.end+.01&&rest[i]>=s.end-s.width-.08);
    if(!sheet)continue;
    const h=clamp((2.578-rest[i+1])/2.23,0,1);
    const u=clamp((sheet.end-rest[i])/(sheet.width+h*.065),0,1);
    const a=u*(cols-1),b=h*(rows-1),c=Math.min(cols-2,Math.floor(a)),r=Math.min(rows-2,Math.floor(b));
    sheet.vertices.push([i,r*cols+c,a-c,b-r,h]);
  }
  let time=0,active=false;
  return (now,p)=>{
    const dt=Math.min(.075,Math.max(0,now-time));time=now;
    const steps=Math.ceil(dt*90);
    if(!steps)return;
    let moving=false;
    for(const {end,width,side,z,offset:d,speed:v,vertices} of sheets){
      const near=options.motion&&p.y===0&&Math.abs(p.z-z)<.62&&p.x>end-width-.55&&p.x<end+.55;
      if(!near&&!active)continue;
      for(let n=0;n<steps;n++){
        const t=dt/steps;
        for(let i=cols;i<count;i++){
          const col=i%cols,row=Math.floor(i/cols);
          const x=end-width*col/(cols-1),y=2.578-2.23*row/(rows-1);
          const gap=near?.55-Math.hypot(x-p.x,z+d[i]-p.z,Math.max(0,y-1.54)):0;
          const push=gap>0?gap*(p.z>z?-1:1)*165:0;
          const shear=(col?d[i-1]-d[i]:0)+(col<cols-1?d[i+1]-d[i]:0);
          const tension=d[i-cols]-d[i]+(row<rows-1?d[i+cols]-d[i]:0);
          v[i]+=t*(push+65*shear+110*tension-24*d[i]-4.4*v[i]);
        }
        // Keep the fabric clear of the footboard when pushed inward.
        for(let i=cols;i<count;i++){
          const limit=width>.5&&i%cols>=5?.115:.26;
          d[i]=side*clamp(side*(d[i]+v[i]*t),-.26,limit);
        }
      }
      const awake=d.some((x,i)=>Math.abs(x)+Math.abs(v[i])>.001);
      moving ||= awake;
      if(!awake){v.fill(0);d.fill(0)}
      for(const [i,k,u,h,drop] of vertices){
        const dz=(1-h)*((1-u)*d[k]+u*d[k+1])+h*((1-u)*d[k+cols]+u*d[k+cols+1]);
        points[i+2]=rest[i+2]+dz;
        points[i+1]=rest[i+1]+dz*dz/(.5+drop*4);
      }
    }
    if(moving||active)mesh.updateVerticesData("position",points);
    active=moving;
  };
}
