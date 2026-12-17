// Layer 2 shares the camera and print pass. Room coordinates run north from the exit.
function buildTriage(g){
  const scene=g.scene,bounds={walk:[[-12,0,-.3,12,34,0]],solid:[],ramp:[]};
  const room={step:data.rooms.exterior.step,acoustics:{hum:60,band:235,wet:.34}};
  const fog=new B.Color3(.084,.115,.116);
  const batches=new Map();
  function finish(key){
    const mat=g.inks[key].clone("Triage "+key);
    mat.emissiveColor.set(.114,.135,.14);
    mat.maxSimultaneousLights=6;
    return mat;
  }
  const wall=finish("shear"),floor=finish("screed"),metal=finish("iron"),steel=finish("steel");
  const cable=finish("rubber");
  cable.diffuseColor.set(.18,.22,.23);
  function glow(name,red,green,blue){
    const mat=new B.StandardMaterial(name,scene);
    mat.disableLighting=true;
    mat.emissiveColor.set(red,green,blue);
    return mat;
  }
  const cold=glow("Milk glass",1.06,1.43,1.5),pilot=glow("Pulse",1,.5,.14);
  const bronze=finish("steel"),seat=finish("rubber");
  bronze.diffuseColor.set(1,.49,.21);
  bronze.emissiveColor.set(.35,.135,.055);
  seat.diffuseColor.set(.85,.27,.105);
  seat.emissiveColor.set(.52,.17,.055);
  function batch(mesh,mat){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(mesh);
  }
  // Use the same east/north/height convention as ground() for every solid.
  function box(mat,x,y,z,w,h,d,solid=false){
    const uv=(a,b)=>new B.Vector4(0,0,a/TEX.formwork,b/TEX.formwork);
    const front=uv(w,h),side=uv(d,h),top=uv(w,d);
    const mesh=B.MeshBuilder.CreateBox("form",{width:w,height:h,depth:d,
      faceUV:[front,front,side,side,top,top]},scene);
    mesh.position.set(x,y,z);
    batch(mesh,mat);
    if(solid)bounds.solid.push([x-w/2,z-d/2,y-h/2,x+w/2,z+d/2,y+h/2]);
  }
  // Bake the diffusers, blinds and enamel signs once. Repeated bays share a draw.
  function print(name,w,h,draw){
    const m=glow(name,0,0,0);
    const panel=TEX.raster(scene,name,w,h,true);
    m.emissiveTexture=panel.texture;
    draw(panel.ctx,w,h);
    panel.upload();
    return m;
  }
  function face(mat,x,y,z,w,h,yaw=0){
    const m=B.MeshBuilder.CreatePlane("inlay",{width:w,height:h},scene);
    m.position.set(x,y,z);m.rotation.y=yaw;
    batch(m,mat);
  }
  function placard(title,sub,x,y,z,w,h,yaw=0){
    const m=print(title,256,64,c=>{
      c.fillStyle="#132327";c.fillRect(0,0,256,64);
      c.fillStyle="#cc6931";c.fillRect(0,0,9,64);
      c.fillStyle="#d9e1cf";c.font="bold 30px 'Service Narrow',sans-serif";
      c.fillText(title,19,34,225);
      c.fillStyle="#92a6a1";c.font="bold 13px monospace";c.fillText(sub,20,54,223);
    });
    face(m,x,y,z,w,h,yaw);
  }
  function pipe(mat,r,...points){
    const path=B.Curve3.CreateCatmullRomSpline(points.map(p=>new V(...p)),5,false).getPoints();
    batch(B.MeshBuilder.CreateTube("line",{path,radius:r,tessellation:8},scene),mat);
  }
  function drum(mat,x,y,z,r,h){
    const m=B.MeshBuilder.CreateCylinder("coupler",{diameter:2*r,height:h,tessellation:24},scene);
    m.position.set(x,y,z);batch(m,mat);
  }
  const rng=TEX.rng(406);

  const shell=print("Seat moulding",128,128,(c,w,h)=>{
    c.fillStyle="#251c1a";c.fillRect(0,0,w,h);
    const paint=c.createLinearGradient(0,0,0,h);
    paint.addColorStop(0,"#91503a");paint.addColorStop(.28,"#663323");paint.addColorStop(1,"#261918");
    c.fillStyle=paint;c.fillRect(3,3,122,122);
    for(let x=21;x<115;x+=12){
      c.fillStyle="#201611";c.fillRect(x,25,4,43);
      c.fillStyle="#975338";c.fillRect(x+4,25,2,43);
    }
    for(const x of [9,114]){c.fillStyle="#857363";c.fillRect(x,99,5,5)}
  });
  const windows=[0,1,2].map(i=>print("Ward glazing "+i,256,128,(c,w,h)=>{
    c.fillStyle="#111c20";c.fillRect(0,0,w,h);
    for(let j=0;j<5;j++){
      const x=51*j+2,lit=rng()>.68;
      const gradient=c.createLinearGradient(0,0,0,128);
      gradient.addColorStop(0,lit?"#fcd894":"#293334");
      gradient.addColorStop(1,lit?"#80421f":"#121819");
      c.fillStyle=gradient;c.fillRect(x,5,47,117);
      c.fillStyle="#261d19a0";
      for(let k=7,end=14+rng()*103;k<end;k+=5)c.fillRect(x,k,47,2);
      c.fillStyle="#121b1f";c.fillRect(x,90,47,4);
      if(rng()>.45)c.fillRect(x+6,97,21,26);
      // Oxidised frames, uneven putty and condensation above the sill.
      c.fillStyle="#05090787";c.fillRect(x,5,4,117);c.fillRect(x,5,47,6);
      c.fillStyle="#b4b09a48";c.fillRect(x,119,47,2);
      for(let n=0;n<23;n++){
        c.fillStyle=n%3?"#171a191f":"#eff5cf19";
        c.fillRect(x+Math.floor(rng()*46),8,1,Math.floor(10+rng()*108));
      }
    }
  }));
  const glass=print("Frosted light well",128,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,"#dbf3ec");grad.addColorStop(.58,"#86b4bf");grad.addColorStop(1,"#324951");
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=4){
      c.fillStyle="rgba(13,38,48,"+(.09+rng()*.26)+")";
      c.fillRect(x,0,2,h);
    }
    c.fillStyle="#243138";
    for(let y=0;y<h;y+=64)c.fillRect(0,y,w,3);
  });
  // Diffuse terrazzo keeps the aggregate and joints but receives real shadows.
  const stains=TEX.fbm(512,rng,11,5);
  const slab=TEX.raster(scene,"Worn terrazzo",512,512,true);
  const pixels=slab.ctx.createImageData(512,512);
  for(let v=0;v<512;v++)for(let u=0;u<512;u++){
    const n=v*512+u;
    const q=(57+63*stains[n]+(rng()-.5)*31)*(u%32===0||v%24===0 ? .64 : 1);
    pixels.data.set([q*.92,q,q*.99,255],n*4);
  }
  slab.upload(pixels);
  floor.diffuseTexture=slab.texture;
  floor.bumpTexture=floor.specularTexture=null;
  floor.emissiveColor.set(.19,.225,.24);
  const ground=B.MeshBuilder.CreateGround("Triage floor",{width:24,height:34},scene);
  ground.position.z=17;batch(ground,floor);
  box(wall,0,21,17,25,1,34);
  const enamel=finish("iron"),opal=glow("Sodium opal",1.45,.97,.52);
  enamel.diffuseColor.set(.31,.4,.39);
  // Pressed enamel shade, rolled rim and wire guard on a single drop.
  function pendant(x,y,z,anchor){
    const shade=B.MeshBuilder.CreateLathe("Pendant",{
      shape:[[.055,.55],[.14,.54],[.15,.39],[.36,.27],[.48,.09],[.49,.04],[.44,.035],[.41,.09],[.28,.21],[.08,.26]]
        .map(([r,h])=>new V(r,h,0)),tessellation:16,sideOrientation:B.Mesh.DOUBLESIDE
    },scene);
    shade.position.set(x,y,z);batch(shade,enamel);
    drum(cable,x,(y+.54+anchor)/2,z,.024,anchor-y-.54);
    drum(steel,x,y+.52,z,.16,.055);
    drum(bronze,x,y+.044,z,.496,.045);
    drum(opal,x,y-.006,z,.425,.055);
    const globe=B.MeshBuilder.CreateSphere("Opal",{
      segments:6,diameterX:.49,diameterZ:.49,diameterY:.31
    },scene);
    globe.position.set(x,y-.015,z);batch(globe,opal);
    drum(enamel,x,y-.17,z,.135,.033);
    for(const s of [-1,1])pipe(enamel,.011,[x+s*.34,y,z],[x+s*.23,y-.139,z],[x,y-.18,z]);
  }
  pendant(-1.05,3.52,5.72,20.5);
  pendant(1.9,6.1,22.65,20.5);
  pendant(0,7.8,14,20.5);
  for(const z of [-.4,34.4])box(wall,0,10,z,24,21,.8,true);
  for(const s of [-1,1]){
    box(wall,12.4*s,10,17,.8,21,34,true);
    // Deep side galleries and suspended administrative bridges.
    for(const y of [4.4,10.6,16.8]){
      box(wall,10*s,y,17,4,.64,34);
      box(metal,8.2*s,y+1.28,17,.08,.09,34);
      box(metal,8.2*s,y+.78,17,.05,.06,34);
      for(let j=0;j<21;j++)box(metal,8.2*s,y+.79,.8+1.62*j,.07,1,.06);
      for(let j=0;j<5;j++){
        const z=3.5+j*6.7;
        box(metal,10.87*s,y+1.95,z,.62,3.3,5.9);
        face(windows[(j+Math.floor(y)+(s+1))%3],10.54*s,y+2.36,z,5.7,2.13,s*Math.PI/2);
        box(metal,10.39*s,y+1.24,z,.34,.13,5.88);
      }
    }
    for(let i=0;i<6;i++){
      const z=1+i*6.4;
      box(wall,s*9,10,z,1.32,21,1.28,true);
      box(wall,s*8.26,9.6,z,.38,20,.67,true);
      box(wall,s*6.7,18.96,z,5.3,1.25,1.3);
      box(wall,s*4.51,19.72,z,.79,1.65,1.4);
      for(let k=0;k<3;k++)box(cable,s*(7.62-k*.19),10.2,z,.14,20,.21);
    }
    for(const z of [5,12,19,26]){
      box(wall,s*11.7,1.65,z,.62,3.3,5.4,true);
      face(windows[Math.floor(z/7)%3],s*11.37,2.09,z,4.4,1.61,s*Math.PI/2);
      box(steel,s*11.17,1.19,z,.57,.16,4.7,true);
      pendant(s*9.83,3.27,z,4.08);
    }
    // Rows of bolted moulded seats, facing the centre aisle.
    for(const z of (s<0?[9,19]:[14])){
      box(metal,s*5.4,.31,z,.23,.16,3.5);

      pendant(s*4.79,3.61,z,z===9?11.7:z===19?9.6:20.5);
      for(const offset of [-1.39,1.39])box(steel,s*5.4,.15,z+offset,.55,.3,.12);
      for(let j=-2;j<=2;j++){
        const a=z+j*.71;
        box(seat,s*5.4,.45,a,.56,.12,.64,true);
        box(seat,s*5.66,.76,a,.103,.61,.64,true);
        face(shell,s*5.605,.799,a,.634,.52,s*Math.PI/2);
        box(steel,s*5.39,.66,a+.334,.56,.06,.045);
      }
    }
    box(metal,s*3.72,.004,15,.11,.007,27);
    for(const x of [1.2,3.55])box(wall,s*x,20.1,17,.61,.93,34);
  }
  // Old pneumatic records lines have taken over the closed service bays.
  // A bank of blind counters continues well above the reach of a visitor.
  const shutter=print("Rolled steel",128,128,c=>{
    c.fillStyle="#222b2b";c.fillRect(0,0,128,128);
    for(let y=0;y<128;y+=7){
      c.fillStyle="#47514e";c.fillRect(0,y,128,1);
      c.fillStyle="#0e1618";c.fillRect(0,y+4,128,2);
    }
    for(let n=0;n<95;n++){
      c.fillStyle="#11120f37";c.fillRect(rng()*128,0,2,rng()*128);
    }
    c.fillStyle="#11181a";c.fillRect(37,51,54,26);
    c.fillStyle="#c8b888";c.font="bold 12px monospace";c.fillText("CLOSED",42,69);
  });
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=5+7*j;
      if((j===2)===(s>0))continue;
      face(shutter,s*11.34,2.09,z,4.41,1.62,s*Math.PI/2);
      box(wall,s*7.92,7.29,z-1,1.83,4.87,4.4);
      box(wall,s*7.47,5.14,z-1,2.9,.71,4.78);
      face(shutter,6.99*s,6.83,z-1,3.41,1.7,s*Math.PI/2);
      box(steel,s*6.65,5.89,z-1,.8,.15,3.96);
      placard("0"+(j+2)+"   /   RECORDS","TRANSFER   "+(s<0?"B":"A")+"    –    "+(j+10),s*6,5.12,z-1,2.3,.53,s*Math.PI/2);
    }
    for(let i=0;i<3;i++){
      const x=s*(6.17+i*.52),z=10.7+i*.57;
      pipe(i===1?bronze:metal,.204,[x,20.5,z],[x,10,z],[x,5,z],
        [x,3.62,z+1.3],[x,3.72,18+i],[s*6.02,4.21,23+i*.58],[s*4,6,25.4]);
      for(const y of [4.8,6.5,8.2,9.9,11.6,13.3,15])drum(cable,x,y,z,.255,.16);
    }
    for(let j=0;j<4;j++){
      const z=9.5+j*.28;
      pipe(cable,.047,[s*7.8,9,z],[s*6.6,6,z+1.3],[s*5.8,4.6,z+4.6],
        [s*5.5,5.3,z+7],[s*6.1,9.8,19]);
    }
  }
  for(const [y,z] of [[12,9],[9.9,19],[14.7,28]]){
    box(wall,0,y,z,17,.48,1.92);
    box(metal,0,y-.28,z,16.3,.15,1.56);
    for(const side of [-1,1]){
      for(const h of [.63,1.26])box(steel,0,y+h,z+side*.89,16,.072,.076);
      for(let x=-8;x<=8;x+=1)box(metal,x,y+.74,z+side*.89,.063,1.08,.06);
      for(const x of [-6,-4,4,6])box(metal,x,(y+21)/2,z+side*.89,.087,21-y,.087);
    }

  }
  // Ward 04. The feed descends from the risers into one suspended ceramic stack.
  for(let j=-4;j<=4;j++){
    face(glass,j*1.74,10.9,33.91,1.7,18.8);
    for(const s of [-1,1]){
      const x=j*1.74+s*.86;
      box(metal,x,11,33.7,.09,19,.32);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const x=s*(3.35+j*1.57);
      box(wall,x,10,32.2-j*.45,.89,21,2.9,true);
      box(steel,x,8.9,30.68-j*.45,.32,15,.22);
    }
    for(let i=0;i<7;i++){
      const x=s*(3.1+i*.74),z=25.1+i*.38;
      pipe(i%3===1?bronze:cable,.12+i*.014,
        [x,20.6,z+2],[x,14+i*.68,z+1.4],[x*.93,10.4+i*.72,z],
        [x*.55,9+i*.18,25.5],[s*.74,7.8,25.7]);
    }
    for(let j=0;j<3;j++){
      const z=24.4+j*.62;
      pipe(cable,.103,[s*8.6,16,z],[s*7.15,8,z],[s*4.8,5.6+j*.6,z],
        [s*2.2,5.65+j*.53,z],[s*.69,6.4+j*.3,25.7]);
    }
    box(wall,s*4.22,2.58,27.6,4.85,5.16,2.2,true);
    box(metal,s*4.25,2.45,26.46,3.13,4.46,.12);
    const numeral=print("Ward "+s,128,128,c=>{
      c.fillStyle="#17252a";c.fillRect(0,0,128,128);
      c.fillStyle="#95aaa4";c.textAlign="center";c.font="bold 110px 'Service Narrow',sans-serif";
      c.fillText(s<0?"0":"4",64,103);
      c.fillStyle="#a45030";c.fillRect(10,113,108,4);
    });
    face(numeral,s*4.25,2.61,26.38,3.06,3.76);

  }
  for(const s of [-1,1]){
    box(wall,s*9.3,2.5,28.7,5.4,5,.52,true);
    for(let j=0;j<3;j++){
      box(metal,s*(7.32+j*1.66),1.68,28.32,1.54,3.36,.24,true);
      face(windows[j],s*(7.32+j*1.66),2.4,28.18,1.32,1.35);
    }
  }
  box(wall,0,4.48,27.5,4.2,1.42,2.12);
  box(metal,0,1.91,27.2,3.67,3.82,.54,true);
  for(const s of [-1,1]){
    box(steel,s*.87,1.73,26.86,1.69,3.46,.16);
    box(cable,s*.87,1.97,26.76,.5,1.19,.08);
    box(pilot,s*1.82,1.87,26.35,.048,3.72,.08);
    box(metal,s*.86,.34,26.765,1.61,.53,.027);
    box(bronze,s*.86,1.19,26.72,1.61,.073,.06);
    box(steel,s*.43,1.46,26.68,.085,.49,.12);
  }
  placard("ISOLATION","04    /    ACCESS SEALED",0,4.05,26.42,3.12,.7);
  // Four tension rods and two bolted end caps hold the live rings together.
  for(let j=0;j<4;j++){
    const a=Math.PI/4+j*Math.PI/2;
    drum(metal,1.09*Math.cos(a),6.53,25.7+1.09*Math.sin(a),.069,3.26);
  }
  drum(metal,0,6.65,25.7,.69,3.8);
  for(let j=0;j<12;j++){
    const y=5.1+j*.26;
    drum(j===1||j===10?bronze:steel,0,y,25.7,1.06,.15);
    drum(pilot,0,y+.135,25.7,1.01,.085);
  }
  for(const y of [4.88,8.18]){
    drum(metal,0,y,25.7,1.2,.26);
    drum(bronze,0,y-.14,25.7,1.14,.06);
  }
  // Entry portal and clerestory above the courtyard return.
  for(const s of [-1,1]){
    box(steel,.93*s,1.55,.09,1.84,3.1,.18,true);
    box(wall,s*2.23,1.7,.28,.7,3.4,.56,true);
    box(metal,s*.83,1.43,.21,1.46,.14,.1);
    box(cold,s*1.84,1.52,.2,.045,2.86,.054);
    for(let j=0;j<3;j++){
      box(wall,6*s,5+5*j,.4,12,.62,.89);
      face(windows[j],s*5,7.42+5*j,.04,8,2.75,Math.PI);
    }
  }
  box(wall,0,3.54,.25,5.21,.84,.6);
  placard("COURTYARD","01     /     EXIT",0,3.53,.57,2.48,.61,Math.PI);
  // Records pier. Each ring is a chamfered octagon in the horizontal plane.
  // Offset sections let the reading hood cantilever out over a narrow foot.
  function casting(mat,x,z,sections){
    const xyz=[],indices=[];
    for(const [y,w,d,offset,cut] of sections){
      const n=xyz.length/3,a=w/2,b=d/2;
      for(const [u,v] of [[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],
        [a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]])xyz.push(x+u,y,z+v+offset);
      if(n)for(let i=0;i<8;i++){
        const j=n+i,k=n+(i+1)%8;
        indices.push(j-8,k-8,j,j,k-8,k);
      }
    }
    const end=xyz.length/3-8;
    for(let i=1;i<7;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
    const mesh=new B.Mesh("Cast stone",scene),normals=[];
    B.VertexData.ComputeNormals(xyz,indices,normals);
    mesh.setVerticesData("position",xyz);
    mesh.setVerticesData("normal",normals);
    mesh.setIndices(indices);
    mesh.convertToFlatShadedMesh();
    TEX.concreteUV(mesh);
    batch(mesh,mat);
  }
  const pier=finish("weep"),rim=finish("steel");
  rim.diffuseColor.set(.42,.46,.44);
  bounds.solid.push([-2.86,6.84,0,1.03,8.78,2.9]);
  casting(pier,-1.93,7.87,[[0,1.86,1.8,0,.17],[.24,1.86,1.8,0,.17],
    [.68,1.58,1.53,0,.12],[2.65,1.58,1.53,0,.12],[2.94,1.58,1.2,.165,.12]]);
  casting(wall,-.08,7.84,[[0,2.14,1.75,0,.21],[.18,2.14,1.75,0,.21],
    [.74,1.78,1.28,.04,.14],[1.02,2.2,1.96,0,.14],[1.12,2.2,1.96,0,.14]]);
  casting(rim,-.08,7.84,[[1.12,2.21,1.97,0,.14],[1.16,2.21,1.97,0,.14]]);
  casting(pier,-.08,7.95,[[1.16,2.15,1.39,.025,.14],[1.99,2.15,1.39,.025,.14],
    [2.32,2.15,1.82,-.19,.14],[2.46,2.15,1.82,-.19,.14]]);
  // Recessed directory and an old intercom grille on the spine.
  const directory=print("Station 01",128,256,(c,w,h)=>{
    c.fillStyle="#192325";c.fillRect(0,0,w,h);
    c.fillStyle="#d5cdb0";c.font="bold 106px 'Service Narrow',sans-serif";c.fillText("01",10,103,108);
    c.fillStyle="#aa4c25";c.fillRect(0,116,w,28);
    c.fillStyle="#f2dec0";c.font="bold 16px monospace";c.fillText("ADMISSIONS",12,136,103);
    for(let j=0;j<10;j++){
      c.fillStyle="#59605a";c.fillRect(12,165+j*8,104,4);
      c.fillStyle="#070f10";c.fillRect(12,164+j*8,104,4);
    }
    for(let j=0;j<570;j++){
      c.fillStyle=j%3?"#00000041":"#fff4ca35";c.fillRect(rng()*w,rng()*h,rng()*4,1);
    }
  });
  box(enamel,-1.93,1.72,7.08,1.01,1.89,.1);
  face(directory,-1.93,1.72,7.023,.94,1.8);
  for(const x of [-2.39,-2.17,-1.95]){
    pipe(cable,.071,[x,2.94,7.94],[x,3.46,7.94],[x-.48,4.4,8.41],[x-.48,11.8,8.58]);
    drum(rim,x,2.98,7.94,.113,.085);
  }
  for(const x of [-.81,.66]){
    box(enamel,x,1.57,7.26,.23,.79,.11);
    for(let i=0;i<9;i++)box(rim,x,1.28+i*.07,7.19,.176,.023,.044);
  }
  box(bronze,-.08,1.025,6.852,1.86,.038,.021);
  placard("VITAL RECORDS","LOCAL    /    CHANNEL 03",-.08,2.386,6.844,.87,.135);
  const samples=[[0,0],[16,0],[22,7],[28,-31],[35,16],[42,0],[56,-8],[68,0],[80,0]];
  const monitor=print("Intake trace",256,128,c=>{
    c.fillStyle="#0c191b";c.fillRect(0,0,256,128);
    c.fillStyle="#97cfc2";c.font="bold 20px monospace";c.fillText("CH 03   /   VITALS",11,23);
    c.strokeStyle="#e4ad53";c.lineWidth=3;
    c.beginPath();c.moveTo(8,67);
    for(let x=10;x<250;x+=80)for(const [u,v] of samples)c.lineTo(x+u,67+v);
    c.stroke();c.fillText("04   06      72 BPM",11,113);
  });
  // Move one bright sample along the trace without redrawing the CRT.
  const trace=B.MeshBuilder.CreatePlane("Bed 06 sample",{width:.021,height:.017},scene);
  trace.material=pilot;trace.layerMask=2;trace.isPickable=false;
  trace.position.set(0,1.56,7.081);
  box(enamel,0,1.56,7.22,1.02,.72,.21);
  box(cable,0,1.57,7.108,.84,.5,.03);
  face(monitor,0,1.57,7.087,.73,.39);
  box(pilot,.31,1.26,7.108,.054,.02,.02);
  box(enamel,0,1.185,6.997,.88,.05,.31);
  // One worn legend sheet for the three rows of porcelain caps.
  const legends=TEX.raster(scene,"Clerk keys",256,128,true);
  const keys=finish("steel"),ink=legends.ctx;
  keys.diffuseTexture=legends.texture;
  keys.bumpTexture=keys.specularTexture=null;
  keys.emissiveColor.set(.22,.23,.2);
  ink.textAlign="center";ink.font="bold 22px monospace";
  const rows=["123456789","ABCDEFGH0","JKLMNPQRS"];
  for(let i=0;i<3;i++)for(let j=0;j<9;j++){
    const x=(j-4)*.089,z=7.084-i*.084;
    const u=2+j*28,v=1+i*42;
    ink.fillStyle=j===8&&i===2?"#b94e23":"#bdb69e";
    ink.fillRect(u,v,28,42);
    ink.fillStyle="#eee3c2";ink.fillRect(u,v,28,3);
    ink.fillStyle="#282f2c";ink.fillText(rows[i][j],u+14,v+29);
    box(rim,x,1.22,z,.081,.024,.066);
    const key=B.MeshBuilder.CreateGround("Legend",{width:.081,height:.066},scene);
    key.position.set(x,1.2325,z);
    const uv=key.getVerticesData("uv");
    for(let n=0;n<uv.length;n+=2){
      uv[n]=(u+1+26*uv[n])/256;
      uv[n+1]=1-(v+41-40*uv[n+1])/128;
    }
    key.setVerticesData("uv",uv);
    batch(key,keys);
  }
  legends.upload();
  const lights=[];
  function light(name,x,y,z,r,power,rgb){
    const l=new B.PointLight(name,new V(x,y,z),scene);
    l.diffuse.set(...rgb);l.specular.setAll(.05);
    l.range=r;l.intensity=power;l.includeOnlyWithLayerMask=2;
    l.setEnabled(false);lights.push(l);
    return l;
  }
  const spots=[];
  function pool(x,y,z,range,power,aim){
    const lamp=new B.SpotLight("Pendant",new V(x,y-.24,z),new V(0,-1,aim).normalize(),2.18,1.65,scene);
    lamp.innerAngle=.6;lamp.range=range;lamp.intensity=power;
    lamp.diffuse.set(1,.804,.552);lamp.specular.setAll(.12);
    lamp.includeOnlyWithLayerMask=2;lamp.setEnabled(false);
    lights.push(lamp);spots.push(lamp);
  }
  pool(-1.05,3.52,5.72,7,3.8,.38);
  pool(1.9,6.1,22.65,11,3.24,.48);
  light("Gallery bounce",0,10,14,18,1.52,[.52,.71,.79]);
  for(const s of [-1,1])pool(s*4.79,3.61,s<0?9:14,6.8,1.65,0);
  light("Return",0,3.46,2.45,5,.87,[.6,.78,.82]);
  const casters=[];
  for(const [mat,parts] of batches){
    const mesh=parts.length===1?parts[0]:B.Mesh.MergeMeshes(parts,true,true);
    mesh.name=mat.name;
    mesh.material=mat;
    mesh.layerMask=2;
    mesh.isPickable=false;
    if(!mat.disableLighting){
      mesh.receiveShadows=true;
      if(mat!==floor)casters.push(mesh);
    }
    mesh.freezeWorldMatrix();
  }
  for(const lamp of spots)roomShadows(lamp,casters,lamp.range,lamp.range<7?384:768);
  function pulse(time){
    const cycle=options.motion?time*72/60:.5;
    const phase=cycle%1,beat=Math.pow(.5+.5*Math.cos((phase-.35)*2*Math.PI),6);
    const x=phase*80;
    const i=samples.findIndex(p=>p[0]>x);
    const [a,b]=samples[i-1],[c,d]=samples[i];
    trace.position.x=((10+80*(cycle%3))/256-.5)*.73;
    trace.position.y=1.57-(3+b+(d-b)*(x-a)/(c-a))*.39/128;
    pilot.emissiveColor.set(1+.56*beat,.32+.42*beat,.055+.22*beat);
  }
  function activate(inside){
    for(const l of lights)l.setEnabled(inside);
  }
  return {bounds,room,fog,pulse,activate};
}
