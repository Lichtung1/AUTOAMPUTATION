// Layer 2 shares the camera and print pass. Room coordinates run north from the exit.
async function buildTriage(g){
  // Let the Admissions status paint between batches during the first entry.
  const pause=BOOT.waiting?null:()=>new Promise(resolve=>requestAnimationFrame(resolve));
  g.props=await loadProps(g.scene,pause);
  const scene=g.scene,bounds={walk:[[-12,0,-.3,12,34,0]],solid:[],ramp:[]};
  const room={step:data.rooms.exterior.step,acoustics:{hum:60,band:235,wet:.34}};
  const fog=new B.Color3(.084,.115,.116);
  const batches=new Map(),bedBatches=new Map();
  let buildingBeds=false,buildingRoom=false;
  function finish(key){
    const mat=g.inks[key].clone("Triage "+key);
    mat.emissiveColor.set(.113,.124,.127);
    mat.maxSimultaneousLights=6;
    return TEX.interiorFinish(mat,key);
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
  seat.diffuseColor.set(.76,.245,.123);
  seat.emissiveColor.set(.44,.144,.075);
  function batch(mesh,mat){
    const group=buildingBeds||(buildingRoom&&mesh.position.x< -13.4)?bedBatches:batches;
    if(!group.has(mat))group.set(mat,[]);
    group.get(mat).push(mesh);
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
    return mesh;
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
    batch(m,mat);return m;
  }
  // Folded steel channels cast a lip over the recessed letter strips.
  function placard(title,x,y,z,w,h,yaw=0){
    const m=print(title,256,64,c=>hospitalSign(c,256,title));
    const side=Math.abs(Math.sin(yaw))>.5;
    for(const sign of [-1,1])
      box(metal,x,y+sign*h*.49,z,side?.14:w+.06,.055,side?w+.06:.14);
    face(m,x,y,z,w,h,yaw);
  }
  function pipe(mat,r,...points){
    const path=B.Curve3.CreateCatmullRomSpline(points.map(p=>new V(...p)),5,false).getPoints();
    batch(B.MeshBuilder.CreateTube("line",{path,radius:r,tessellation:8},scene),mat);
  }
  // A single moving band on UV2 leaves the cable jacket's UVs intact.
  // Black ends clamp the signal off before ignition and after it passes.
  const surge=TEX.raster(scene,"Transformer inrush",128,1);
  const heat=surge.ctx.createLinearGradient(0,0,128,0);
  for(const [stop,color] of [[0,"#000"],[.14,"#210b02"],[.48,"#bd541c"],
    [.68,"#ffd483"],[.78,"#eb8739"],[.92,"#000"],[1,"#000"]])heat.addColorStop(stop,color);
  surge.ctx.fillStyle=heat;surge.ctx.fillRect(0,0,128,1);surge.upload();
  surge.texture.coordinatesIndex=1;
  const windings=[cable,bronze,metal].map(m=>{
    const mat=m.clone("Feed "+m.name);
    mat.emissiveTexture=surge.texture;
    mat.useEmissiveAsIllumination=true;
    return mat;
  });
  function feeder(finishIndex,r,delay,...points){
    conduit(windings[finishIndex],r,delay,1/8.36,points);
  }
  function conduit(material,r,delay,rate,points){
    // Measure from the transformer, including slack in the spline.
    const path=B.Curve3.CreateCatmullRomSpline(points.map(p=>new V(...p)),5,false).getPoints();
    const tube=B.MeshBuilder.CreateTube("Feeder",{path,radius:r,tessellation:8},scene);
    const uv=new Float32Array(tube.getTotalVertices()*2);
    const stride=tube.getTotalVertices()/path.length;
    let distance=0;
    for(let i=0;i<path.length;i++){
      if(i)distance+=V.Distance(path[i],path[i-1]);
      for(let j=0;j<stride;j++){
        const index=2*(i*stride+j);
        uv[index]=delay/.76+distance*rate;
        uv[index+1]=.5;
      }
    }
    tube.setVerticesData("uv2",uv);
    batch(tube,material);
  }
  function drum(mat,x,y,z,r,h){
    const m=B.MeshBuilder.CreateCylinder("coupler",{diameter:2*r,height:h,tessellation:24},scene);
    m.position.set(x,y,z);batch(m,mat);
  }
  const rng=TEX.rng(406);

  // Cast end fins and seat shells share a chamfered, folded profile.
  const precast=finish("shear");
  precast.emissiveColor.set(.24,.24,.22);
  function benchCasting(mat,s,z,width,outline){
    const mesh=new B.Mesh("Waiting bench",scene),data=new B.VertexData();
    const xyz=[],uv=[],indices=[],normals=[];
    function polygon(vertices,cap){
      const start=xyz.length/3;
      for(const [x,y,d] of vertices){
        xyz.push(s*(5.4+x),y,z+d);
        uv.push(cap?x:d,cap?y:x+y);
      }
      for(let i=2;i<vertices.length;i++){
        if(s<0)indices.push(start,start+i-1,start+i);
        else indices.push(start,start+i,start+i-1);
      }
    }
    const h=width/2;
    for(const side of [-1,1]){
      const cap=outline.map(([x,y])=>[x,y,h*side]);
      polygon(side>0?cap.reverse():cap,true);
    }
    outline.forEach(([x,y],i)=>{
      const [u,v]=outline[(i+1)%outline.length];
      polygon([[x,y,-h],[u,v,-h],[u,v,h],[x,y,h]],false);
    });
    B.VertexData.ComputeNormals(xyz,indices,normals);
    data.positions=xyz;data.indices=indices;data.normals=normals;data.uvs=uv;
    data.applyToMesh(mesh);batch(mesh,mat);
  }
  const underSeat=glow("Bench contact",0,0,0);
  const benchShade=TEX.raster(scene,"Bench shade",64,128,true);
  for(let i=0;i<24;i++){
    benchShade.ctx.fillStyle="#00000011";
    benchShade.ctx.fillRect(i,i*.72,64-i*2,128-i*1.44);
  }
  benchShade.upload();underSeat.diffuseTexture=benchShade.texture;
  benchShade.texture.hasAlpha=true;underSeat.useAlphaFromDiffuseTexture=true;
  // Recessed service slots. The recess stays dark after the relay passes.
  const recess=finish("weep");
  recess.diffuseColor.set(.26,.29,.31);
  const relays=Array.from({length:5},(_,i)=>glow("Gallery relay "+i,0,0,0));
  function bay(s,y,z){
    const x=10.53*s;
    box(recess,x,y,z,.34,2.64,5.85);
    for(const edge of [-1,1]){
      box(wall,9.98*s,y+edge*.96,z,1.09,.8,5.84);
      box(wall,9.98*s,y,z+edge*2.68,1.09,1.2,.48);
    }
    box(metal,9.51*s,y-.57,z,.46,.09,5.05);
  }
  // Inspection fittings on the exposed pier noses. The live contact
  // travels from Isolation back toward Admissions, then releases.
  for(const side of [-1,1])for(let j=0;j<5;j++){
    const z=26.6-6.4*j;
    box(metal,side*6.62,5.65,z,.31,1.48,.42);
    box(relays[j],side*6.43,5.65,z,.12,1.27,.32);
    box(relays[j],side*6.58,5.65,z-.22,.31,1.27,.054);
  }
  const glass=print("Frosted light well",128,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,"#677882");grad.addColorStop(.58,"#394b54");grad.addColorStop(1,"#19292e");
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=4){
      c.fillStyle="rgba(13,38,48,"+(.09+rng()*.26)+")";
      c.fillRect(x,0,2,h);
    }
    c.fillStyle="#243138";
    for(let y=0;y<h;y+=64)c.fillRect(0,y,w,3);
  });
  // Four 1.5 m slabs per repeat. The light spill still spans the entire
  // hall and uses the corresponding floor texel for its reflectance.
  const stains=TEX.fbm(512,rng,11,5);
  const slab=TEX.raster(scene,"Worn terrazzo",512,512,true);
  const pixels=slab.ctx.createImageData(512,512);
  for(let v=0;v<512;v++)for(let u=0;u<512;u++){
    const n=v*512+u;
    const chip=rng(),joint=Math.min(u%128,v%128);
    const q=(67+42*stains[n]+(chip-.5)*20+(chip<.046?-20:chip>.958?23:0))
      *(joint===0?.56:joint===1?1.1:1);
    pixels.data.set([q*.92,q,q*.99,255],n*4);
  }
  slab.upload(pixels);
  slab.texture.wrapU=slab.texture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  floor.diffuseTexture=slab.texture;
  // The joints are painted, so don't resample them as rotated grit.
  floor.customShaderNameResolve=null;
  floor.bumpTexture=floor.specularTexture=null;
  floor.emissiveColor.set(.169,.19,.192);
  // Static tungsten falloff for the lamps outside the six live light slots.
  // Modulate the actual aggregate so that dark joints survive the spill.
  const pools=TEX.raster(scene,"Service counters / spill",512,512,true);
  const poolMap=pools.ctx.createImageData(512,512);
  const emitters=[];
  function spillPool(x,z,r,level){
    for(let v=0;v<512;v++){
      const dz=34-(v+.5)*34/512-z;
      if(Math.abs(dz)>r)continue;
      for(let u=0;u<512;u++){
        const dx=(u+.5)*24/512-12-x;
        const falloff=1-(dx*dx+dz*dz)/(r*r);
        if(falloff<=0)continue;
        const n=(v*512+u)*4;
        const tx=Math.floor((u+.5)*4)%512,ty=Math.floor((v+.5)*34/6)%512;
        const k=level*falloff**2*pixels.data[(ty*512+tx)*4+1];
        poolMap.data[n]+=k;poolMap.data[n+1]+=k*.74;poolMap.data[n+2]+=k*.43;
        poolMap.data[n+3]=255;
      }
    }
  }
  // Anchor both UV grids at the same corner through all four pieces.
  function landing(mat,height){
    for(const [a,b,l,r] of [[0,17.67,-12,12],[20.33,34,-12,12],
      [17.67,20.33,-12,3.83],[17.67,20.33,6.155,12]]){
      const part=B.MeshBuilder.CreateGround("Landing",{width:r-l,height:b-a},scene);
      part.position.set((l+r)/2,height,(a+b)/2);
      const uv=part.getVerticesData("uv");
      for(let i=0;i<uv.length;i+=2){
        uv[i]=(12+l+uv[i]*(r-l))/(mat===floor?6:24);
        const z=a+uv[i+1]*(b-a);
        uv[i+1]=mat===floor?1-(34-z)/6:z/34;
      }
      part.setVerticesData("uv",uv);batch(part,mat);
    }
  }
  landing(floor,0);
  box(wall,0,21,17,25,1,34);
  const enamel=finish("iron"),opal=glow("Sodium opal",1.45,.97,.52);
  enamel.diffuseColor.set(.31,.4,.39);
  // Pressed enamel shade, rolled rim and wire guard on a single drop.
  const pendantBanks=[opal,glow("Nave glass",1,.87,.62),glow("Counter glass",1,.85,.62)];
  function pendant(x,y,z,anchor){
    const bulb=pendantBanks[Math.abs(x)>3?2:z<8?0:1];
    emitters.push([x,y,z]);
    if(Math.abs(x)>9)spillPool(x,z,2.36,.94);
    if(x===-4.79&&z===19)spillPool(x,z,2.2,.64);
    if(y===7.8)spillPool(x,z,4.8,.49);
    const shade=B.MeshBuilder.CreateLathe("Pendant",{
      shape:[[.055,.55],[.14,.54],[.15,.39],[.36,.27],[.48,.09],[.49,.04],[.44,.035],[.41,.09],[.28,.21],[.08,.26]]
        .map(([r,h])=>new V(r,h,0)),tessellation:16,sideOrientation:B.Mesh.DOUBLESIDE
    },scene);
    shade.position.set(x,y,z);batch(shade,enamel);
    drum(cable,x,(y+.54+anchor)/2,z,.024,anchor-y-.54);
    drum(steel,x,y+.52,z,.16,.055);
    drum(bronze,x,y+.044,z,.496,.045);
    drum(bulb,x,y-.006,z,.425,.055);
    const globe=B.MeshBuilder.CreateSphere("Opal",{
      segments:6,diameterX:.49,diameterZ:.49,diameterY:.31
    },scene);
    globe.position.set(x,y-.015,z);batch(globe,bulb);
    drum(enamel,x,y-.17,z,.135,.033);
    for(const s of [-1,1])pipe(enamel,.011,[x+s*.34,y,z],[x+s*.23,y-.139,z],[x,y-.18,z]);
  }
  pendant(-1.05,3.52,5.72,20.5);
  pendant(1.9,6.1,22.65,20.5);
  pendant(-1.1,7.8,14,20.5);
  for(const z of [-.4,34.4])box(wall,0,10,z,24,21,.8,true);
  for(const s of [-1,1]){
    if(s>0)box(wall,12.4,10,17,.8,21,34,true);
    else{
      // The west service bay opens through the shear wall below the first gallery.
      box(wall,-12.4,10,4.7,.8,21,9.4,true);
      box(wall,-12.4,10,22.9,.8,21,22.2,true);
      box(wall,-12.4,11.6,10.6,.8,17.8,2.4,true);
    }
    // Deep side galleries and suspended administrative bridges.
    for(const y of [4.4,10.6,16.8]){
      box(wall,10*s,y,17,4,.64,34);
      // Terminate tubular rails in the concrete uprights.
      for(let k=0;k<5;k++){
        const start=1.32+6.4*k,end=start+5.76;
        for(const h of [.78,1.28])pipe(h>1?steel:metal,h>1?.048:.029,
          [8.2*s,y+h,start],[8.2*s,y+h,end]);
        for(let j=0;j<4;j++){
          const z=start+.72+j*1.44;
          drum(metal,s*8.2,y+.79,z,.036,.94);
          drum(steel,s*8.2,y+.38,z,.064,.12);
        }
      }
      for(let j=0;j<5;j++){
        const z=3.5+j*6.7;
        bay(s,y+2.36,z);
      }
    }
    for(let i=0;i<6;i++){
      const z=1+i*6.4;
      box(wall,s*9,10,z,1.32,21,1.28,true);
      box(wall,s*8.26,9.6,z,.38,20,.67,true);
      for(let k=0;k<3;k++)box(cable,s*(7.62-k*.19),10.2,z,.14,20,.21);
    }
    for(const z of [5,12,19,26]){
      if(s<0&&z===12)continue;
      box(wall,s*11.7,1.65,z,.62,3.3,5.4,true);
      face(recess,s*11.37,2.09,z,4.4,1.61,s*Math.PI/2);
      box(steel,s*11.17,1.19,z,.57,.16,4.7,true);
      pendant(s*9.83,3.27,z,4.08);
    }
    // One continuous load beam, with separate oxblood pads and sloped backs.
    for(const z of (s<0?[6,19]:[6])){
      pendant(s*4.79,3.61,z,z===19?9.6:4);
      bounds.solid.push([s*5.4-.36,z-1.84,0,s*5.4+.36,z+1.84,1.16]);
      box(metal,s*5.4,.31,z,.39,.15,3.55);
      box(steel,s*5.705,.82,z,.058,.087,3.46);
      const shade=B.MeshBuilder.CreateGround("Bench contact",{width:1.55,height:4.23},scene);
      shade.position.set(s*5.4,.009,z);batch(shade,underSeat);
      for(const d of [-1.77,1.77]){
        benchCasting(precast,s,z+d,.14,[[-.35,.01],[.35,.01],[.35,1.09],[.28,1.16],[.16,1.16],[-.35,.58]]);
        box(steel,s*5.039,.49,z+d,.028,.08,.092);
      }
      for(let j=-2;j<=2;j++){
        const a=z+j*.68;
        benchCasting(seat,s,a,.644,[[-.32,.415],[-.285,.37],[.24,.37],[.24,.475],[-.278,.51],[-.32,.478]]);
        benchCasting(seat,s,a,.644,[[.135,.5],[.23,.5],[.352,1.054],[.32,1.105],[.225,1.105]]);
        box(metal,s*5.665,.59,a,.057,.395,.14);
        if(j<2)pipe(steel,.025,[s*5.51,.38,a+.34],[s*5.51,.645,a+.34],
          [s*5.47,.69,a+.34],[s*5.18,.69,a+.34],[s*5.14,.645,a+.34],[s*5.14,.4,a+.34]);
      }
    }
    pendant(s*4.79,3.61,s<0?10:14,8);
    box(metal,s*3.72,.004,15,.11,.007,27);
  }
  // Old pneumatic records lines have taken over the closed service bays.
  // A bank of blind counters continues well above the reach of a visitor.
  const shutters=[false,true].map(lit=>print("Rolled steel",128,128,c=>{
    c.fillStyle="#222b2b";c.fillRect(0,0,128,128);
    for(let y=0;y<128;y+=7){
      c.fillStyle="#47514e";c.fillRect(0,y,128,1);
      c.fillStyle="#0e1618";c.fillRect(0,y+4,128,2);
    }
    for(let n=0;n<95;n++){
      c.fillStyle="#11120f37";c.fillRect(rng()*128,0,2,rng()*128);
    }
    const pool=c.createRadialGradient(64,24,0,64,24,66);
    pool.addColorStop(0,lit?"#f6c88383":"#00000000");pool.addColorStop(1,"#edb57000");
    c.fillStyle=pool;c.fillRect(0,0,128,128);
    c.fillStyle="#232522";c.fillRect(44,110,40,5);
  }));
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=5+7*j;
      if((j===2)===(s>0))continue;
      if(s>0||j!==1)face(shutters[1],s*11.34,2.09,z,4.41,1.62,s*Math.PI/2);
      box(wall,s*7.92,7.29,z-1,1.83,4.87,4.4);
      box(wall,s*7.47,5.14,z-1,2.9,.71,4.78);
      face(shutters[0],6.99*s,6.83,z-1,3.41,1.7,s*Math.PI/2);
      box(steel,s*6.65,5.89,z-1,.8,.15,3.96);
      placard("Records",s*6,5.12,z-1,2.3,.53,s*Math.PI/2);
    }
    for(let i=0;i<3;i++){
      const x=s*(6.17+i*.52),z=10.7+i*.57;
      // The low run shares the shoulder of the transformer harness, then
      // passes below the bridge before climbing the admissions risers.
      // The east bundle skirts the outside of the shaft back (x=6.505).
      const route=s>0?[[6.88+i*.52,4.21,23+i*.58],[6.91+i*.52,3.72,18+i],
        [6.88+i*.52,3.58,16]]:[[-6.02,4.21,23+i*.58],[x,3.72,18+i]];
      feeder(i===1?1:2,.204,.41+i*.095+(s>0?.045:0),
        [s*4,6,25.4],...route,
        [x,3.62,z+1.3],[x,5,z],[x,10,z],[x,20.5,z]);
      for(const y of [4.8,6.5,8.2,9.9,11.6,13.3,15])drum(cable,x,y,z,.255,.16);
    }
    for(let j=0;j<4;j++){
      const z=9.5+j*.28;
      // Land in the next pier, clear of the lift and records fascia.
      pipe(cable,.047,[s*7.8,9,z],[s*6.6,6,z+1.3],[s*5.8,4.6,13.38+j*.18],
        [s*5.57,5.38,13.88+j*.17],[s*6.1,9.8,14.23+j*.15]);
    }
  }
  for(const [y,z] of [[12,9],[14.7,28]]){
    box(wall,0,y,z,17,.48,1.92);
    box(metal,0,y-.28,z,16.3,.15,1.56);
    for(const side of [-1,1]){
      for(const h of [.63,1.26])box(steel,0,y+h,z+side*.89,16,.072,.076);
      for(let x=-8;x<=8;x+=1)box(metal,x,y+.74,z+side*.89,.063,1.08,.06);
      for(const x of [-6,-4,4,6])box(metal,x,(y+21)/2,z+side*.89,.087,21-y,.087);
    }

  }
  // The registry shell and bridge share the hospital formwork maps.
  // Coordinates are metres. Only the middle crossing is public.
  const basement=-11,top=10.14,soffit=finish("weep");
  soffit.emissiveColor.set(.14,.17,.185);
  BOOT.set(.42,"preparing admissions");
  const registry=await loadCourtModel("models/props/prop_registry.glb",scene);
  registry.addAllToScene();
  const [shellRoot,...castings]=registry.meshes;
  shellRoot.rotationQuaternion=B.Quaternion.Identity();
  shellRoot.scaling.set(1,1,-1);
  // Merge in Blender space before applying the glTF handedness conversion.
  const structure=[];
  for(const [key,mat] of [["shear",finish("shear")],["weep",soffit]]){
    if(key==="shear")mat.emissiveColor.set(.17,.205,.225);
    const pieces=castings.filter(m=>m.material?.name===key);
    for(const mesh of pieces)mesh.parent=null;
    const part=B.Mesh.MergeMeshes(pieces,true,true);
    part.parent=shellRoot;part.material=mat;part.layerMask=2;
    part.isPickable=false;part.receiveShadows=true;
    part.freezeWorldMatrix();
    structure.push(part);
  }
  for(const side of [-1,1]){
    const z=19+side*1.67;
    bounds.solid.push([3.81,z-.345,0,6.47,z+.345,20.5],
      [3.81,z+side*.49-.145,0,4.61,z+side*.49+.145,20.5]);
    box(steel,5.76,9,z-side*.356,.14,18,.02);
    // Deep solid spandrels, with a slim cap rail.
    const edge=19+side*.98;
    pipe(steel,.04,[-6.04,10.76,edge],[-6.04,11,edge],[-5.97,11.07,edge],
      ...Array.from({length:11},(_,i)=>[-5.88+i*.94,11.07,edge]),
      [3.63,11.07,edge],[3.7,11,edge],[3.7,10.76,edge]);
    for(let x=-6;x<=3;x+=1.5)if(x> -6){
      drum(metal,x,10.88,edge,.024,.36);
      drum(steel,x,10.74,edge,.049,.057);
    }
  }
  bounds.solid.push([6.155,17.6,0,6.505,20.4,20.5]);
  for(const y of [0,top]){
    placard(y?"Records":"Bed lift",3.437,y+3.53,19,2.27,.54,Math.PI/2);
  }
  // Gate collision only closes when the car is absent. In transit the
  // rider can look around but cannot step out into the shaft.
  const gate=[3.8,17.62,0,4,20.38,3];
  bounds.solid.push(gate);
  bounds.walk.push([-4.96,18.4,top,4,19.6,top],[3.82,18.05,top,5.8,19.95,top]);
  const lowerGate=[3.79,17.62,basement,4,20.38,basement+2];
  bounds.solid.push(lowerGate);
  const barrier=B.MeshBuilder.CreateBox("Shaft guard",{width:.1,height:.14,depth:2.63},scene);
  barrier.position.set(3.76,basement-.08,19);
  barrier.layerMask=4;barrier.material=steel;barrier.receiveShadows=true;barrier.isPickable=false;
  const car=new B.TransformNode("Bed lift",scene);
  BOOT.set(.51,"preparing storage");
  const vault=await buildStorage(g,bounds,basement,car,pause);
  if(pause)await pause();
  BOOT.set(.56,"preparing surgery");
  function movable(mat,x,y,z,w,h,d,parent=car){
    const m=B.MeshBuilder.CreateBox("Lift",{width:w,height:h,depth:d},scene);
    if(!mat.metadata?.cabFinish)TEX.concreteUV(m);
    m.receiveShadows=!mat.disableLighting;
    m.parent=parent;m.position.set(x,y,z);
    m.material=mat;m.layerMask=parent===car?6:2;m.isPickable=false;
    return m;
  }
  // A continuous shaft return hides the space above the B1 soffit. Keep
  // the face behind the retracting landing doors and outside the car sweep.
  const header=basement+6.235;
  const liner=TEX.raster(scene,"Shaft shuttering",256,512,true);
  const faceInk=liner.ctx,seed=TEX.rng(782);
  const concrete=faceInk.createLinearGradient(0,0,256,0);
  for(const [at,col] of [[0,"#101417"],[.18,"#454843"],[.62,"#565955"],[.89,"#373e3d"],[1,"#121518"]])
    concrete.addColorStop(at,col);
  faceInk.fillStyle=concrete;faceInk.fillRect(0,0,256,512);
  for(let i=0;i<900;i++){
    faceInk.fillStyle=i%3?"#0b110e09":"#e1e5d610";
    faceInk.fillRect(seed()*256,seed()*512,1+seed()*3,seed()*130);
  }
  for(let i=0;i<18000;i++){
    faceInk.fillStyle=i%3?"#12131135":"#c7c7bc32";
    faceInk.fillRect(seed()*256,seed()*512,1,1+seed()*2);
  }
  for(let y=0;y<512;y+=128){
    faceInk.fillStyle="#181c19";faceInk.fillRect(0,y,256,3);
    faceInk.fillStyle="#858881";faceInk.fillRect(0,y+3,256,1);
    for(const x of [44,111,145,212]){
      faceInk.fillStyle="#929385";faceInk.fillRect(x,y+20,4,5);
      faceInk.fillStyle="#161a1a";faceInk.fillRect(x,y+20,4,4);
      faceInk.fillRect(x,y+104,4,4);
    }
  }
  for(const x of [25,128,231]){
    faceInk.fillStyle="#171d1c";faceInk.fillRect(x-2,0,4,512);
    faceInk.fillStyle="#777c73";faceInk.fillRect(x+2,0,1,512);
  }
  for(const y of [0,128,256,384,508]){
    const shade=faceInk.createLinearGradient(0,y,0,y+55);
    shade.addColorStop(0,"#030605ba");shade.addColorStop(1,"#06090a00");
    faceInk.fillStyle=shade;faceInk.fillRect(0,y,256,55);
  }
  liner.upload();
  const shaftWall=glow("Shaft return",.62,.67,.65);
  shaftWall.diffuseTexture=liner.texture;
  const shaftPanel=B.MeshBuilder.CreatePlane("B1 lintel",{width:2.76,height:-header},scene);
  shaftPanel.position.set(3.74,header/2,19);
  shaftPanel.rotation.y=-Math.PI/2;
  shaftPanel.layerMask=6;shaftPanel.material=shaftWall;shaftPanel.isPickable=false;
  const guide=glow("Guide iron",.048,.057,.058),marks=glow("Shaft markers",.85,.59,.28);
  const guides=[],studsB1=[];
  for(const s of [-1,1]){
    const z=19+s*1.065;
    guides.push(movable(guide,3.743,header/2,z,.005,-header,.105,null));
    for(const y of [-.28,-1.48,-2.68,-3.88]){
      guides.push(movable(guide,3.747,y,z,.003,.19,.224,null));
      studsB1.push(movable(marks,3.7495,y,z,.002,.018,.135,null));
    }
  }
  for(const set of [guides,studsB1]){
    const part=B.Mesh.MergeMeshes(set,true,true);
    part.layerMask=6;part.isPickable=false;part.freezeWorldMatrix();
  }
  // Denser shuttering for the close quarters inside the lift.
  const cabWear=TEX.rng(1974);
  const cast=TEX.interiorStone(wall.clone("Lift formwork"));
  cast.diffuseTexture=TEX.liftWall(scene);
  cast.bumpTexture=cast.specularTexture=null;
  cast.specularColor.set(0,0,0);
  cast.diffuseColor.set(.72,.74,.73);
  const bumper=cable.clone("Stretcher rubber");
  bumper.specularColor.set(0,0,0);
  bumper.emissiveColor.set(.045,.045,.04);
  const pan=new B.StandardMaterial("Lift pan",scene);
  pan.diffuseTexture=TEX.liftPan(scene);
  pan.metadata={cabFinish:true};
  pan.specularColor.setAll(.012);
  pan.maxSimultaneousLights=6;
  pan.emissiveColor.setAll(.085);
  pan.diffuseColor.set(.83,.85,.87);
  const deckPlate=movable(pan,5,-.18,19,2.3,.36,2.6);
  deckPlate.receiveShadows=true;
  // The aggregate belongs on the tread. Keep the skirting and underside
  // dark even while the cabin lamp is on above them.
  const faces=deckPlate.getVerticesData("normal"),deckTint=[];
  for(let i=1;i<faces.length;i+=3){
    const q=faces[i]>.5?1:faces[i]<-.5?.13:.32;
    deckTint.push(q,q,q,1);
  }
  deckPlate.setVerticesData("color",deckTint);
  // Orient the tracks along X regardless of the box builder's cap rotation.
  const deckUV=deckPlate.getVerticesData("uv"),xyz=deckPlate.getVerticesData("position");
  for(let i=0;i<xyz.length/3;i++){
    deckUV[2*i]=.5+xyz[3*i]/2.3;
    deckUV[2*i+1]=.5+xyz[3*i+2]/2.6;
  }
  deckPlate.setVerticesData("uv",deckUV);
  movable(cast,5,2.74,19,2.3,.17,2.6);
  movable(bumper,4.93,2.626,19,.63,.056,1.94);
  const diffuser=print("Acrylic diffuser",128,256,c=>{
    c.fillStyle="#fff0bd";c.fillRect(0,0,128,256);
    c.fillStyle="#92633045";
    for(let i=0;i<256;i+=6)c.fillRect(0,i,128,1);
    c.strokeStyle="#ac9161";c.lineWidth=7;c.strokeRect(0,0,128,256);
  });
  diffuser.metadata={cabFinish:true};
  movable(diffuser,4.93,2.59,19,.575,.02,1.88);
  movable(cast,6,1.33,19,.13,2.66,2.6);
  for(const s of [-1,1]){
    movable(cast,5,.55,19+s*1.24,2.28,1.1,.08);
    movable(cast,5,1.88,19+s*1.24,2.28,1.56,.08);
    movable(bumper,3.94,1.35,19+s*1.23,.12,2.7,.12);
  }
  for(const h of [.32,1.08]){
    movable(bumper,5.89,h,19,.09,.123,2.4);
    for(const s of [-1,1])movable(bumper,4.92,h,19+s*1.155,1.84,.123,.09);
  }
  // The glazed leaves retract behind the jambs. Only draw the exposed
  // width so an open leaf never protrudes into the atrium.
  const tint=glow("Lift safety glass",.34,.51,.54);
  tint.alpha=.14;
  const leaves=[-1,1].map(side=>({
    side,
    pane:movable(tint,3.94,1.33,19,.024,2.54,1),
    edge:movable(bumper,3.94,1.33,19,.052,2.55,.034),
    stripe:movable(opal,3.94,1.03,19,.029,.014,1),
    shoe:movable(metal,3.94,.105,19,.048,.14,1)
  }));
  function closeGlass(amount){
    for(const {side,pane,edge,stripe,shoe} of leaves){
      const width=1.17*amount;
      edge.position.z=19+side*(1.187-width);
      for(const part of [pane,stripe,shoe]){
        part.scaling.z=Math.max(.001,width);
        part.position.z=19+side*(1.17-width/2);
      }
    }
  }
  closeGlass(0);
  // Fictional inspection card. A little handwritten nod to the lift permits.
  const capacity=print("Bed lift permit",256,128,c=>{
    c.fillStyle="#c0b490";c.fillRect(0,0,256,128);
    c.strokeStyle="#373028";c.strokeRect(5,5,246,118);
    c.fillStyle="#312c23";c.font="bold 18px monospace";
    c.fillText("BED LIFT    NO. 2",14,26);
    c.fillText("1600 kg    21 PERSONS",14,48);
    c.fillRect(13,56,230,1);
    c.font="12px monospace";c.fillText("INSPECTED",14,73);
    // Cheryl Lashek, lettered in blue pencil rather than a system font.
    c.save();c.translate(27,108);c.transform(1.06,-.045,-.17,.94,0,0);
    c.strokeStyle="#202f4a";c.lineWidth=2.3;c.lineCap="round";c.lineJoin="round";
    c.stroke(new Path2D(
      "M21 -18 C37 -42 4 -34 2 -10 S22 -2 28 -21 Q34 -43 26 -24 L19 0 "+
      "Q33 -20 30 -8 T44 -8 Q47 -16 40 -11 C29 2 47 4 51 -12 L47 0 Q54 -16 59 -11 "+
      "M61 -12 Q54 10 71 -11 C65 11 57 20 56 12 C55 7 78 -3 84 -24 Q86 -36 80 -25 Q67 5 83 -2 "+
      "M103 -16 C127 -48 97 -38 97 -7 Q95 5 87 1 Q91 -6 105 0 L119 -3 "+
      "M126 -11 C116 -16 108 11 125 -8 Q119 8 137 -11 C136 -7 144 -2 134 0 Q124 0 143 -8 "+
      "Q160 -39 151 -28 L141 0 Q157 -20 153 -6 Q151 5 166 -8 Q169 -15 162 -10 C153 4 174 5 181 -23 "+
      "Q184 -37 179 -24 L170 1 M184 -13 L174 -6 Q177 2 194 -3 M187 -1 Q169 4 44 7"));
    c.restore();
    for(let i=0;i<850;i++)c.fillRect(cabWear()*256,cabWear()*128,1,1);
  });
  function directoryPanel(mat,z,y,width,height){
    const panel=B.MeshBuilder.CreatePlane(mat.name,{width,height},scene);
    panel.parent=car;panel.layerMask=6;panel.isPickable=false;
    panel.position.set(5.912,y,z);panel.rotation.y=Math.PI/2;panel.material=mat;
    return panel;
  }
  directoryPanel(capacity,19,2.119,.61,.303);
  // The mechanism is hard-wired by the exchange. Only the live key takes a call.
  const keyX=5.934,keyY=1.376;
  function mountKey(mesh,parent){
    mesh.parent=parent;mesh.layerMask=6;mesh.isPickable=false;
  }
  g.props("lift_keys/frame",m=>{
    mountKey(m,car);m.position.set(keyX,keyY,19);
  });
  const floorKeys=["R","G","B1","B2"].map((legend,i)=>{
    const z=19-(i-1.5)*.24;
    const stem=new B.TransformNode("Lift key "+legend,scene);
    stem.parent=car;stem.position.set(keyX,keyY,z);
    g.props("lift_keys/plunger",m=>mountKey(m,stem));
    const cap=print("Floor "+legend,64,64,c=>{
      const ivory=c.createRadialGradient(26,14,2,32,32,32);
      ivory.addColorStop(0,"#fff3cb");ivory.addColorStop(.86,"#d0ba8e");ivory.addColorStop(1,"#816749");
      c.fillStyle=ivory;c.beginPath();c.arc(32,32,32,0,2*Math.PI);c.fill();
      c.textAlign="center";c.font="bold 35px monospace";c.fillStyle="#1d231f";c.fillText(legend,32,44);
    });
    const faceplate=B.MeshBuilder.CreateDisc("Lift cap "+legend,{radius:.063,tessellation:32},scene);
    mountKey(faceplate,stem);faceplate.material=cap;
    // Disc UVs run bottom to top, while the printed signs use plane UVs.
    const uv=faceplate.getVerticesData("uv");
    for(let j=1;j<uv.length;j+=2)uv[j]=1-uv[j];
    faceplate.setVerticesData("uv",uv);
    faceplate.rotation.y=Math.PI/2;faceplate.position.x=-.135;
    const lamp=glow("Key relay "+legend,.08,.05,.02);
    movable(lamp,keyX-.071,keyY+.127,z,.006,.014,.088);
    return {stem,cap,lamp};
  });
  const relay=print("Car relay",256,32,c=>{
    c.fillStyle="#111a19";c.fillRect(0,0,256,32);
    c.fillStyle="#ffb45a";c.font="bold 22px monospace";c.textAlign="center";
    c.fillText("BED 06   TRANSFER",128,24);
  });
  const transferCue=print("Crossing",256,64,c=>{
    c.fillStyle="#141b19";c.fillRect(0,0,256,64);
    routeType(c,"BED 06",13,10,149,44,"#f8e4af");
    c.strokeStyle="#ffb348";c.lineWidth=8;c.beginPath();
    c.moveTo(233,52);c.lineTo(233,30);c.arc(212,30,21,0,-Math.PI,true);
    c.lineTo(191,46);c.stroke();
    c.fillStyle="#ffb348";c.fill(new Path2D("M174 36H208L191 56Z"));
  });
  const relayPanel=directoryPanel(relay,19,2.37,.94,.118);
  relayPanel.setEnabled(false);
  const emergency=glow("Emergency cell",.12,.055,.018);
  for(const side of [-1,1]){
    movable(bumper,5.916,1.76,19+side*.829,.035,.41,.073);
    movable(emergency,5.891,1.76,19+side*.829,.019,.34,.036);
  }
  const cabin=new B.PointLight("Bed lift diffuser",new V(4.87,2.31,19),scene);
  cabin.parent=car;
  cabin.includedOnlyMeshes=car.getChildMeshes();
  cabin.renderPriority=10;
  cabin.diffuse.set(1,.91,.73);
  cabin.specular.set(.12,.13,.12);
  cabin.range=4.6;
  cabin.intensity=3.42;
  cabin.setEnabled(false);
  const liftLamp=movable(opal,3.715,3.07,19,.06,.055,2.46,null);
  const direction=print("Lift destination",256,64,c=>hospitalSign(c,256,"Records",1));
  const downstairs=print("Lower landing",256,64,c=>hospitalSign(c,256,"Admissions",-1));
  const storage=print("Storage landing",256,64,c=>hospitalSign(c,256,"B1 Storage",-1));
  const upstairs=print("Return lift",256,64,c=>hospitalSign(c,256,"Admissions",1));
  const notice=B.MeshBuilder.CreatePlane("Car directory",{width:1.43,height:.338},scene);
  notice.parent=car;notice.position.set(5.92,1.757,19);notice.rotation.y=Math.PI/2;
  notice.layerMask=6;notice.material=direction;notice.isPickable=false;
  // A guard across the end of the bridge keeps the entire record in view.
  for(const side of [-1,1])box(metal,-3.98,top+.5,19+side*.84,.09,1,.09);
  box(steel,-3.98,top+.98,19,.09,.09,1.78,true);
  // The address station sits on the bridge guard rail. MO-06 supplies
  // the digits automatically so the same two actions work on touch.
  const pad=TEX.raster(scene,"Address station",128,256,true);
  const keypad=glow("Exchange railKeys",0,0,0);
  keypad.emissiveTexture=pad.texture;
  const tilt=.72;
  box(metal,-4.11,11.14,19.1,.25,.096,.17);
  const reader=B.MeshBuilder.CreateBox("Rail reader",{width:.09,height:.38,depth:.234},scene);
  reader.position.set(-4.10,11.32,19.1);
  reader.rotation.z=tilt;
  batch(reader,steel);
  const railKeys=B.MeshBuilder.CreatePlane("Line selector",{width:.19,height:.35},scene);
  railKeys.position.set(-4.10+.047*Math.cos(tilt),11.32+.047*Math.sin(tilt),19.1);
  railKeys.rotationQuaternion=B.Quaternion.RotationAxis(B.Axis.Z,tilt)
    .multiply(B.Quaternion.RotationAxis(B.Axis.Y,-Math.PI/2));
  batch(railKeys,keypad);
  // All three desks accept the same cartridge. Local +Z runs into the drive.
  const driveStrip=print("MO transport legend",256,32,c=>{
    c.fillStyle="#212425";c.fillRect(0,0,256,32);
    c.fillStyle="#b34b20";c.fillRect(0,0,55,32);
    c.fillStyle="#f0dfb4";c.font="bold 22px monospace";
    c.fillText("MO",13,24);c.fillText("06",65,24);
    for(let x=107;x<212;x+=8){
      c.fillStyle="#596064";c.fillRect(x,7,5,19);
      c.fillStyle="#090f12";c.fillRect(x,7,4,17);
    }
    c.fillStyle="#edb867";c.fill(new Path2D("M219 23L231 7L243 23Z"));
  });
  function drive(x,y,z,yaw,collect=batch){
    const slot=new B.TransformNode("MO drive",scene);
    slot.position.set(x,y,z);slot.rotation.y=yaw;
    slot.lamp=glow("MO activity",.38,.13,.03);
    function fitDrive(part,mat,u,v,w){
      part.position.set(x+u*Math.cos(yaw)+w*Math.sin(yaw),y+v,z+w*Math.cos(yaw)-u*Math.sin(yaw));
      part.rotation.y=yaw;collect(part,mat);
    }
    function housing(mat,u,v,w,a,b,d){
      fitDrive(B.MeshBuilder.CreateBox("Drive",{width:a,height:b,depth:d},scene),mat,u,v,w);
    }
    g.props("mo_reader/body",(part,mat)=>fitDrive(part,mat,0,0,0));
    fitDrive(B.MeshBuilder.CreatePlane("MO legend",{width:.232,height:.029},scene),driveStrip,0,.046,-.007);
    housing(slot.lamp,-.137,.019,-.022,.017,.029,.009);
    return slot;
  }
  const censusSlot=drive(.694,1.243,6.826,0);
  box(metal,.694,1.168,6.932,.303,.018,.193);
  const lineSlot=drive(-3.91,11.44,18.81,-Math.PI/2);
  box(metal,-4.04,11.263,18.81,.11,.31,.103);
  function updateMedia(){
    const requested=ward.reading?ward.slot:theatre.reading?theatre.slot:$("#terminal").open?censusSlot:opened!==null&&transfer===null?lineSlot:null;
    if(requested&&!g.discSlot){
      g.discSlot=requested;
      requested.loadedAt=g.time;
      requested.ejectAt=null;
      requested.released=false;
    }
    const slot=g.discSlot;
    if(!slot)return;
    // Even a quick Escape must finish seating before reversing the rollers.
    if(!requested&&slot.ejectAt===null)slot.ejectAt=Math.max(g.time,slot.loadedAt+.81);
    const age=g.time-slot.loadedAt;
    if(slot===censusSlot&&returnLit&&age>=.81&&$("#releaseIsolation").disabled)$("#releaseIsolation").disabled=false;
    const eject=slot.ejectAt===null?-1:g.time-slot.ejectAt;
    if(eject>=.21&&!slot.released){
      slot.released=true;
      SOUND.play("latch");
    }
    slot.lamp.emissiveColor.set(1,.52,.09).scaleInPlace(eject>=.54?.27:1.6);
    const c=g.camera;
    const returning=ease(eject/.27),out=ease((eject-.92)/.32);
    const focus=Math.max(1-ease((age-.8)/.33),returning);
    if(slot===ward.slot){
      ward.transport(age);
      if(options.motion){
        // Walking away releases the view while the transport finishes.
        const moved=V.Distance(g.player.position,slot.origin);
        const k=ease(age/.32)*(1-out)*(1-ease((moved-.12)/.5));
        const eye=slot.position.add(new V(.14,.208,-.64));
        c.position.copyFrom(V.Lerp(c.position,eye,k));
        c.rotation.y+=k*Math.atan2(Math.sin(-.21-c.rotation.y),Math.cos(-.21-c.rotation.y));
        c.rotation.x+=k*(.26-c.rotation.x);
      }
    }else if(slot===theatre.slot){
      theatre.focus(age,focus,out);
    }else if(slot===censusSlot){
      const distance=Math.max(.48,.68/g.engine.getAspectRatio(c))/Math.tan(c.fov/2);
      const view=V.Lerp(new V(0,1.574,7.087-distance),new V(.665,1.49,6.237),focus);
      const pad=terminal.classList.contains("keypad")&&eject<0?ease((age-.84)/.41):0;
      if(pad>.86&&!terminal.classList.contains("ready")){
        terminal.classList.add("ready");
        terminal.focus({preventScroll:true});
      }else if(pad<=.86)terminal.classList.remove("ready");
      if(pad)view.copyFrom(V.Lerp(view,new V(0,1.66,6.805),pad));
      const k=options.motion?ease(age/.45)*(1-out):1;
      c.position.copyFrom(V.Lerp(c.position,view,k));
      c.rotation.y+=k*Math.atan2(-Math.sin(c.rotation.y),Math.cos(c.rotation.y));
      c.rotation.x+=k*(.416*focus+1.13*pad-c.rotation.x);
    }else if(options.motion&&opened!==null){
      const k=ease(age/.29)*focus*(1-out);
      c.position.copyFrom(V.Lerp(c.position,new V(-3.29,11.68,18.91),k));
      c.rotation.x+=(.38-c.rotation.x)*k;
      c.rotation.y+=Math.atan2(-Math.cos(c.rotation.y),-Math.sin(c.rotation.y))*k;
    }
    if(eject>=1.24)g.discSlot=null;
  }
  // A short discharge from the relay banks reaches the reader before
  // the longer reverse pulse runs back through the transformer.
  const arc=TEX.raster(scene,"Exchange discharge",128,1);
  arc.upload(surge.ctx.getImageData(0,0,128,1));
  arc.texture.coordinatesIndex=1;
  arc.texture.level=0;
  const leads=cable.clone("Exchange leads");
  leads.emissiveTexture=arc.texture;
  leads.useEmissiveAsIllumination=true;
  for(const side of [-1,1]){
    for(const j of [0,1]){
      const z=19+side*(1.49+j*.095);
      conduit(leads,.036,j*.22,.57,[
        [-5.85,12.91,z],[-5.78,12.74,z],[-5.78,11.56,z],
        [-5.63,11.23,z-side*.18],[-5.36,11.16,19+side*(.93-j*.09)],
        [-4.48,11.14,19+side*(.93-j*.09)],[-4.22,11.12,19+side*.68],
        [-4.19,11.12,19.1+side*.24],[-4.14,11.29,19.1+side*.055]]);
    }
    box(metal,-5.82,12.91,19+side*1.54,.15,.14,.24);
  }
  function addressPad(value,active=""){
    const c=pad.ctx;
    c.fillStyle="#292f2e";c.fillRect(0,0,128,256);
    c.textAlign="center";c.font="bold 16px monospace";
    c.fillStyle="#c8c6a9";c.fillText("BED LINE",64,20);
    c.fillStyle="#0f110e";c.fillRect(8,28,112,46);
    c.font="bold 36px monospace";c.fillStyle="#ffbf63";c.fillText(value,64,64);
    c.font="bold 22px monospace";
    Array.from("123456789C0↵").forEach((key,i)=>{
      const x=9+i%3*38,y=84+Math.floor(i/3)*41;
      c.fillStyle="#0a100f";c.fillRect(x-1,y-1,36,39);
      c.fillStyle=key===active?"#ffbc51":i===11?"#c05b32":"#bfbba4";
      c.fillRect(x+1,y+1,31,31);
      c.fillStyle="#191d1b";c.fillText(key,x+16,y+24);
    });
    pad.upload();
  }
  addressPad("---");
  const matrix=TEX.raster(scene,"Exchange",256,256,true);
  const lamps=glow("Subscriber relays",0,0,0);
  lamps.emissiveTexture=matrix.texture;
  box(metal,-6.09,11.71,19,.36,3.38,3.24);
  face(lamps,-5.895,11.73,19,2.93,2.93,-Math.PI/2);
  // Sixteen removable relay cassettes. Reset only the tally and contacts
  // during playback, leaving the housings and service markings intact.
  const cassettes=matrix.ctx;
  cassettes.fillStyle="#111619";cassettes.fillRect(0,0,256,256);
  routeType(cassettes,"Exchange",9,5,100,16,"#a4aea7");
  for(let i=0;i<256;i++){
    const x=17+(i%16)*14+Math.floor(i%16/4)*4,y=31+(i>>4)*14+Math.floor(i/64)*2;
    cassettes.fillStyle="#394145";cassettes.fillRect(x-7,y-7,14,14);
    cassettes.fillStyle="#22292a";cassettes.fillRect(x-7,y-6,14,13);
    cassettes.fillStyle="#080c0d";cassettes.fillRect(x-6,y-5,12,11);
  }
  const baseRelays=cassettes.getImageData(0,0,256,256);
  // Corruption spreads out from address zero with a ragged leading edge.
  const jitter=TEX.rng(256);
  const faults=Array.from({length:256},(_,i)=>i===0?0:
    Math.hypot(i%16,i>>4)*.108+.16+jitter()*.84);
  function exchange(full,signal=-1,record=null,faultAge=null){
    const c=matrix.ctx;
    c.putImageData(baseRelays,0,0);
    routeType(c,faultAge!==null?"000":full?"256":"255",160,4,36,17,full?"#fffce0":"#ffc166");
    c.fillStyle="#737673";c.fillRect(200,6,2,13);
    routeType(c,"256",207,4,36,17,"#a0a297");
    for(let i=0;i<256;i++){
      const x=17+(i%16)*14+Math.floor(i%16/4)*4,y=31+(i>>4)*14+Math.floor(i/64)*2;
      if(!full&&i===119)continue;
      if(faultAge!==null&&faultAge<faults[i])continue;
      const hot=faultAge===null?i===119||i===signal:i===0||faultAge-faults[i]<.2;
      c.fillStyle=hot?"#ffcd77":"#9b5423";c.fillRect(x-5,y-4,10,8);
      c.fillStyle=hot?"#fffde4":"#ffc46a";c.fillRect(x-4,y-2,8,4);
      if(hot){c.fillStyle="#ffc36947";c.fillRect(x-10,y-9,20,18)}
    }
    if(faultAge!==null&&faultAge>=3.2){
      c.fillStyle="#100f0c";c.fillRect(6,93,244,68);
      c.textAlign="center";c.fillStyle="#ffca76";c.font="bold 19px monospace";
      c.fillText("ADDRESS 000",128,119);
      c.font="bold 16px monospace";
      c.fillText("B1  PATIENT STORAGE",128,145);
    }
    if(record){
      // The centre rows switch from individual indicators to the line record.
      c.fillStyle="#15100a";c.fillRect(6,63,244,102);
      c.fillStyle="#ffc26b";c.fillRect(8,65,240,21);
      c.textAlign="center";c.font="bold 15px monospace";
      c.fillStyle="#1e120a";c.fillText("MO-06   TRANSFER RECORD",128,81);
      c.fillStyle="#ffce86";c.font="bold 17px monospace";
      c.fillText("BED 06    DISCHARGED",128,106);
      c.fillText(record,128,130);
      c.fillStyle="#ce8946";c.font="bold 14px monospace";
      c.fillText("1 LINE FREE",128,149);
      c.fillStyle="#08030033";
      for(let y=65;y<165;y+=3)c.fillRect(6,y,244,1);
    }
    matrix.upload();
  }
  exchange(false);
  // Only the newly assigned contact inherits the ward's pulse.
  const liveLine=glow("Bed 06",1,.8,.44);
  const contactFace=B.MeshBuilder.CreatePlane("Line 06",{width:.1,height:.078},scene);
  contactFace.material=liveLine;contactFace.layerMask=2;contactFace.isPickable=false;
  contactFace.position.set(-5.89,11.73-3*2.93/256,19-9*2.93/256);
  contactFace.rotation.y=-Math.PI/2;
  contactFace.setEnabled(false);
  let opened=null,transfer=null,contact=-1,complete=false;
  function exchangeAction(){
    const p=g.player.position;
    if(p.y!==top||p.x> -3.06||Math.sin(g.yaw)>-.6||!g.keyItems.has("MO-06"))return;
    if(complete)return faultStart===null?"connected":"storageFault";
    if(transfer!==null)return "routing";
    if(opened===null)return "readLine";
    if(g.time-opened>1.13)return "connectLine";
  }
  function operateExchange(){
    if(opened===null){
      opened=g.time;
      addressPad("006","6");
      exchange(false,-1,"PULSE HELD    72 BPM");
    }else if(transfer===null){
      transfer=g.time;
      addressPad("006","↵");
      exchange(false,-1,"CONNECTING PULSE");
    }
    SOUND.play("catch");
  }
  function advanceTransfer(){
    if(transfer===null||complete)return;
    const age=g.time-transfer;
    if(age<1.35)return;
    const index=127-Math.floor((age-1.35)/.28);
    if(index===contact)return;
    contact=index;
    if(index>119){exchange(false,index);return}
    complete=true;
    filledAt=g.time;
    exchange(true);
    contactFace.setEnabled(true);
    register(null);
    SOUND.play("catch");
  }
  let filledAt=null,faultStart=null,lastFrame=-1,rerouted=false;
  // A row of inspection lights along the bridge doubles as a travelling
  // blackout. Each bay loses power in turn, leaving the car illuminated.
  const inspection=Array.from({length:9},(_,i)=>{
    const mat=glow("Inspection "+i,.33,.39,.38);
    for(const s of [-1,1]){
      const x=-4.4+i*.96;
      box(metal,x,10.94,19+s*.91,.7,.14,.085);
      box(mat,x,10.95,19+s*.858,.62,.065,.036);
    }
    return mat;
  });
  function disturbance(age){
    const frame=Math.min(40,Math.floor(age*12));
    if(frame!==lastFrame){
      lastFrame=frame;
      exchange(true,-1,null,frame/12);
    }
    arc.texture.uOffset=1-age*1.55;
    arc.texture.level=options.motion&&age<2.7?2.9:0;
    // Discharge towards the coils, then the relay bank goes quiet.
    const reverse=age-1.1;
    surge.texture.uOffset=-3.95+reverse*1.72;
    surge.texture.level=options.motion&&reverse>=0&&reverse<3?2.35:0;
    const surgePeak=ease((age-3.4)/.45)*(1-ease((age-3.85)/.72));
    for(const mat of banks)mat.emissiveColor.set(1.6,.99,.46).scaleInPlace(.06+surgePeak);
    for(let i=0;i<inspection.length;i++){
      const k=ease((age-3.6)/.55)*(1-ease((age-4.7-i*.26)/.28));
      inspection[i].emissiveColor.set(.32+k,.37+k,.36+k).scaleInPlace(1-ease((age-4.8-i*.26)/.32));
    }
    for(let i=0;i<relays.length;i++){
      const d=age-3.8-i*.45;
      relays[i].emissiveColor.set(.7,.86,.83).scaleInPlace(ease(d/.25)*(1-ease((d-.85)/.4)));
    }
    lights.forEach((l,i)=>l.intensity=initialPower[i]*(1-.76*ease((age-4.6-i*.31)/.65)));
    wash.alpha=.96-.79*ease((age-5.4)/.65);
    if(age>=7.25&&!rerouted){
      rerouted=true;
      SOUND.play("latch");
      register(null);
    }
  }
  function advanceFault(){
    if(filledAt===null||rerouted)return;
    if(faultStart===null){
      if(g.time-filledAt<3)return;
      faultStart=g.time;
      addressPad("000");
      contactFace.setEnabled(false);
      SOUND.play("impact");
    }
    disturbance(g.time-faultStart);
  }
  // Surgical Services, one stop below storage. Keep the landing on its own
  // layer so the B1 hall and its lights can sleep while the player is here.
  const surgery=-21;
  const surgeryMaterials=new Set();
  function buildLanding(){
    function surface(m){surgeryMaterials.add(m);return m}
    const base=surface(finish("iron"));
    const stock=surgicalFinishes(scene),{tile,porcelain,linoleum}=stock;
    for(const m of [tile,porcelain,linoleum])surface(m);
    const tubes=surface(glow("Strip lighting",1.32,1.58,1.51));
    const frosted=surface(print("Wired glass",128,128,c=>{
      const random=TEX.rng(68),wash=c.createLinearGradient(0,0,0,128);
      for(const [y,tint] of [[0,"#436768"],[.09,"#89b4a9"],[.45,"#c3dcd0"],[.92,"#789b94"],[1,"#416063"]])
        wash.addColorStop(y,tint);
      c.fillStyle=wash;c.fillRect(0,0,128,128);
      for(let i=0;i<128;i++){
        c.fillStyle="rgba(12,36,38,"+random()*.14+")";c.fillRect(i,0,1,128);
      }
      c.strokeStyle="#10232342";c.lineWidth=.7;c.beginPath();
      for(let x=-128;x<256;x+=16){
        c.moveTo(x,0);c.lineTo(x+128,128);c.moveTo(x,0);c.lineTo(x-128,128);
      }
      c.stroke();
      // Shadow where the wired panes seat in the rubber channel.
      for(let n=0;n<6;n++){
        c.strokeStyle="rgba(9,26,25,"+(.36-.055*n)+")";
        c.strokeRect(n,n,128-2*n,128-2*n);
      }
    }));
    const amberLamp=surface(glow("Theatre pilot",1.45,.58,.11));
    function slab(mat,x,h,z,w,y,d){
      const mesh=box(mat,x,surgery+h,19+z,w,y,d);
      if(mat!==base&&mat!==tubes&&mat!==amberLamp)
        stock.project(mesh,mat===linoleum?2.4:mat===tile?1.96:1.4);
    }
    frosted.emissiveTexture.level=.75;
    bounds.walk.push([-5.6,17.35,surgery,3.55,20.65,surgery],[3.5,18.06,surgery,5.74,19.94,surgery]);
    slab(linoleum,-.8,-.1,0,9.34,.2,4.2);
    slab(porcelain,-.8,3.29,0,9.34,.2,4.2);
    slab(tile,-5.55,2.86,0,.2,.68,4.2);
    for(const s of [-1,1]){
      slab(tile,3.78,1.6,s*1.68,.24,3.2,.86);
      slab(tile,-.8,1.6,s*2.06,9.34,3.2,.14);
      slab(base,-.8,.1,s*1.98,9.34,.2,.045);
      slab(base,-.8,1,s*1.95,9.34,.17,.1);
      slab(porcelain,-.8,1.07,s*1.89,9.34,.038,.055);
      slab(base,-.8,.003,s*1.33,9.34,.006,.064);
      for(let i=0;i<4;i++){
        const x=2.6-i*2.32;
        slab(base,x,1.88,s*1.975,1.98,1.12,.06);
        face(frosted,x,surgery+1.88,19+s*1.932,1.86,.99,s<0?Math.PI:0);
        slab(base,x,1.88,s*1.9,.034,1,.035);
        for(const end of [-1,1]){
          slab(base,x+end*.89,1.18,s*1.91,.054,.22,.1);
          slab(porcelain,x+end*.79,3.06,s*.86,.048,.09,.29);
        }
        slab(porcelain,x,1.31,s*1.89,2.04,.072,.18);
        slab(base,x,3.15,s*.86,1.85,.09,.32);
        slab(tubes,x,3.096,s*.86,1.7,.025,.19);
      }
      slab(tile,-5.55,1.26,s*1.65,.2,2.52,.9);
    }
    const theatre=surface(print("Operating theatre",256,64,c=>hospitalSign(c,256,"Theatre 06")));
    face(theatre,-5.18,surgery+2.79,19,2.28,.57,-Math.PI/2);
    slab(base,-5.32,2.3,1.5,.22,.17,.34);
    slab(amberLamp,-5.19,2.3,1.5,.06,.083,.24);
    slab(base,-5.32,2.79,0,.24,.61,2.32);
    const sign=surface(print("Surgical entrance",256,64,c=>hospitalSign(c,256,"Surgical Services")));
    slab(base,1.04,2.76,0,.17,.75,3.23);
    face(sign,1.132,surgery+2.76,19,3.06,.69,-Math.PI/2);
    const landingLights=[1,-3.6].map(x=>{
      const light=new B.PointLight("Surgery",new V(x,surgery+2.87,19),scene);
      light.includeOnlyWithLayerMask=8;
      if(x<0)light.excludeWithLayerMask=2|4;
      light.range=5;light.diffuse.set(.78,.96,.92);
      light.setEnabled(false);return light;
    });
    return {landingLights,theatre:buildTheatre(g,bounds,surgery,{finish,glow,print,drive,frosted,base,...stock})};
  }
  const {landingLights,theatre}=buildLanding();
  const surgicalSign=print("Surgical lift",256,64,c=>hospitalSign(c,256,"Surgery",-1));
  const shutter=movable(bumper,3.895,1.33,19,.03,2.68,2.56);
  shutter.setEnabled(false);
  for(const part of car.getChildMeshes())part.layerMask|=8;
  let level=top,depart=null,target=top,riding=false;
  // A stationary overhead track runs below the records bridge. The carrier
  // clears the pendant at the south end and never crosses the lift sweep.
  const truck=new B.TransformNode("Ward transfer trolley",scene);
  truck.position.set(.48,8.86,12);
  truck.setEnabled(false);
  const sling=new B.TransformNode("Bed 06 sling",scene);
  sling.parent=truck;sling.rotation.y=Math.PI/2;
  const inspectionTube=glow("Hoist inspection tube",1.04,1.12,1);
  const loadMeshes=[];
  function hang(parent){
    return m=>{
      m.parent=parent;m.layerMask=2;
      if(!m.material.disableLighting){
        m.receiveShadows=true;
        loadMeshes.push(m);
      }
    };
  }
  const beacon=glow("Trolley beacon",1.44,.57,.13);
  box(metal,.48,9.16,19,.26,.28,16);
  box(steel,.48,9.003,19,.44,.044,16);
  for(const z of [11.3,15.8,22.2,26.7])box(metal,.48,14.87,z,.1,11.18,.13);
  g.props("bed_hoist/bogie",hang(truck),{light:beacon,glaze:inspectionTube});
  g.props("bed_hoist/cradle",hang(sling),{light:beacon});
  const carrier=new B.TransformNode("Suspended cot",scene);
  carrier.parent=sling;carrier.position.y=-2.96;
  for(const group of ["frame","guard","mattress","made","removable"]){
    g.props("hospital_bed/"+group,hang(carrier));
  }
  // Narrow light on the load. Refresh the depth map only while the hoist runs.
  const service=new B.SpotLight("Carrier inspection",new V(0,-.24,0),new V(0,-1,0),1.54,1.2,scene);
  service.parent=truck;service.innerAngle=.94;service.range=10.4;
  service.diffuse.set(.83,.94,1);service.specular.setAll(.21);
  service.intensity=1.86;service.renderPriority=3;service.setEnabled(false);
  const movingShadow=roomShadows(service,loadMeshes,service.range,384);
  const fill=new B.HemisphericLight("Atrium reflection",new V(.6,-.7,.1),scene);
  fill.diffuse.set(.78,.88,.92);fill.groundColor.set(.41,.48,.53);
  fill.specular.setAll(0);fill.intensity=1.14;fill.includedOnlyMeshes=loadMeshes;
  fill.renderPriority=2;fill.setEnabled(false);
  const tag=print("Sling stencil",128,64,c=>{
    c.fillStyle="#211b14";c.fillRect(0,0,128,64);routeType(c,"06",25,6,78,52,"#ffbe61");
  });
  const transferTag=directoryPanel(tag,0,0,.57,.285);
  transferTag.parent=carrier;transferTag.position.set(.61,.58,.586);transferTag.rotation.y=Math.PI;
  let crossing=null,passCue=0,nextShadow=0;
  function runTransfer(){
    if(crossing===null||passCue===3)return;
    const age=g.time-crossing;
    if(!truck.isEnabled())truck.setEnabled(true);
    // The spotlight and bed travel together. Only their relative swing
    // changes this depth map, and it ends in the original resting pose.
    if(options.motion&&age>=.84&&(age>=nextShadow||age>=7.14)){
      movingShadow.resetRefreshCounter();
      nextShadow=age+1/15;
    }
    // Start, coast past the glazed doors, then brake at the far stop.
    const u=ease((age-.84)/6.3);
    truck.position.z=12+14*u;
    const swing=options.motion?.054*Math.sin(2*Math.PI*u):0;
    sling.rotation.z=swing;
    beacon.emissiveColor.set(1.6,.62,.12).scaleInPlace(.65+.35*Math.cos(age*6));
    if(age>=1.04&&passCue===0){passCue++;SOUND.play("liftBell")}
    if(age>=2.65&&passCue===1){passCue++;SOUND.play("trolley")}
    if(age>=7.14){
      passCue=3;
      SOUND.play("catch");
      truck.position.z=26;sling.rotation.z=0;
    }
  }
  let lastRelay=-1;
  function operateKeys(to){
    const age=depart===null?0:g.time-depart;
    const down=riding&&level===top&&target===basement;
    const intercepted=down&&age>=4.05&&age<5.42;
    const releaseAt=Math.abs(target-level)>15?10.75:6.75;
    const requested=intercepted?0:to;
    const key=requested===top?0:requested===0?1:requested===basement?2:3;
    const press=age-(intercepted?4.05:down&&age>=5.42?5.42:0);
    const drop=down?ease((age-4.68)/.28)*(1-ease((age-5.76)/.75)):0;
    const power=1-.89*drop;
    diffuser.emissiveTexture.level=power;
    cabin.intensity=3.42*power;
    // Local reflected light follows the diffuser through the blackout.
    pan.emissiveColor.set(.31,.297,.271).scaleInPlace(power);
    emergency.emissiveColor.set(1.65,.46,.09).scaleInPlace(.08+.92*drop);
    relayPanel.setEnabled(riding&&((level===0&&to===top&&age>.58&&age<5.2)||down&&age>4.66&&age<7.25));
    if(riding&&key!==lastRelay){
      SOUND.play("floorKey");
      if(down&&age>=5.42&&key===2)SOUND.play("impact");
      lastRelay=key;
    }
    for(let i=0;i<4;i++){
      const {stem,cap,lamp}=floorKeys[i];
      const live=i===key;
      const held=live&&riding?ease(press/.105)*(1-ease((age-releaseAt)/.16))*
        (intercepted?1-ease((age-5.22)/.17):down&&age<4.05?1-ease((age-3.85)/.18):1):0;
      stem.position.x=keyX+.014*held;
      cap.emissiveTexture.level=live?1.06+.32*held:.66*power;
      lamp.emissiveColor.set(1.84,.75,.12).scaleInPlace(live?1:.042);
    }
    return requested;
  }
  let recall=false,lightsOnAt=0;
  function canIsolate(){
    return level===basement&&depart===null&&vault.canIsolate();
  }
  function isolate(){
    if(!canIsolate())return;
    vault.isolate(()=>{
      recall=true;
      travel(0,false);
    });
  }
  function destination(){
    if(level===surgery)return 0;
    if(level===basement)return surgery;
    if(rerouted)return basement;
    return level===top?0:top;
  }
  car.position.y=top;
  // Warm only the next floor, during play on the preceding floor. Each
  // render checks a small batch, stopping after one new shader request.
  const preparedFloors=new Set(),pending=[];
  function prepareFloor(mask){
    if(preparedFloors.has(mask))return;
    preparedFloors.add(mask);
    if(mask===4)vault.prepare();
    else{
      for(const l of landingLights){l.intensity=0;l.setEnabled(true)}
      theatre.prepare();
    }
    for(const m of scene.meshes){
      if(m.layerMask===mask&&m.material&&m.isEnabled())pending.push(m);
    }
  }
  function prepareFrame(){
    if(!pending.length||g.menu)return;
    const end=performance.now()+1,before=g.shaderCount;
    for(let i=0;i<6&&pending.length;i++){
      const mesh=pending.pop();
      if(!mesh.isDisposed())mesh.isReady(true,mesh.hasThinInstances);
      if(g.shaderCount!==before||performance.now()>=end)break;
    }
  }
  function travel(to,occupied){
    if(to===basement)prepareFloor(4);
    if(to===surgery)prepareFloor(8);
    target=to;depart=g.time;riding=occupied;lastRelay=-1;
    if(occupied&&level===0&&to===top&&crossing===null)crossing=g.time;
    if(to===surgery)lightsOnAt=g.time+6.75;
    gate[5]=3;
    lowerGate[5]=basement+2;
    if(occupied){release();g.velocity.setAll(0)}
    SOUND.play("latch");
  }
  function liftAction(){
    const p=g.player.position;
    if(depart!==null||Math.abs(p.z-19)>.94||p.x<4.26)return;
    if(level===surgery&&Math.sin(g.yaw)<.2)return;
    if(level===0&&returnLit&&releaseAt===null)return;
    if(level===basement)return "surgery";
    if(transfer!==null&&!rerouted)return "liftHold";
    return destination()===basement?"storage":level===0?"ascend":"descend";
  }
  function gallery(){
    const p=g.player.position;
    if(located&&level===top&&p.y===0&&depart===null)travel(0,false);
    // Walking away before connecting returns the disc.
    if(opened!==null&&transfer===null&&p.x> -3.06){
      opened=null;addressPad("---");exchange(false);
    }
    updateMedia();
    advanceTransfer();advanceFault();
    if(recall&&vault.returning&&level===0&&depart===null){
      recall=false;
      travel(basement,false);
    }
    runTransfer();
    const to=operateKeys(depart===null?(level===0&&returnLit&&releaseAt===null?0:destination()):target);
    let raised=level===basement?0:1;
    if(depart!==null){
      const t=g.time-depart;
      const duration=Math.abs(target-level)>15?10:6;
      const bypass=level===top&&target===basement&&riding;
      // The ground relay arrests the car just short of the sill. B1 takes over.
      const progress=bypass?(t<5.3?.466*ease((t-.75)/4.42):.466+.534*ease((t-5.55)/5.2)):ease((t-.75)/duration);
      const releaseAt=duration+.75;
      const closing=ease(t/.75),opening=ease((t-releaseAt)/.75);
      closeGlass(closing-opening);
      if(target===surgery||level===surgery){
        shutter.setEnabled(t<releaseAt+.75);
        shutter.position.y=1.33+2.72*(1-closing+opening);
      }
      raised=level===basement?closing:target===basement?1-opening:1;
      car.position.y=level+(target-level)*progress;
      if(riding)p.y=car.position.y;
      if(t>=releaseAt+.75){
        level=target;depart=null;riding=false;
        gate[5]=level===0?0:3;
        lowerGate[5]=level===basement?basement:basement+2;
        SOUND.play("catch");
      }
    }
    const open=depart===null?(level===0?1:0):
      (target===0?ease((g.time-depart-(level===surgery?10.75:6.75))/.75):level===0?1-ease((g.time-depart)/.75):0);
    for(const door of doors)door.position.y=1.51-open*3.05;
    cabin.setEnabled(located);
    liftLamp.setEnabled(located&&level===0&&depart===null);
    transportStep();
    // Switch only when the shared liner fills the glazed opening in both directions.
    const atB1=p.y< -2.9;
    if(atB1)scene.fogEnd=82;
    else scene.fogEnd=52;
    barrier.position.y=basement-.08+raised*1.1;
    const cue=riding&&level===0&&to===top&&g.time-depart>.58&&g.time-depart<3.52;
    notice.material=cue?transferCue:to===surgery?surgicalSign:to===basement?storage:to===top?direction:
      level===surgery||level===0&&returnLit?upstairs:downstairs;
    const atSurgery=p.y< -16;
    if(located&&!returnLit&&!riding){
      if(level===0&&!preparedFloors.has(4))prepareFloor(4);
      if(level===basement&&!preparedFloors.has(8))prepareFloor(8);
    }
    const brightness=ease((g.time-lightsOnAt)/2.45);
    for(const l of landingLights){
      l.intensity=atSurgery?.21+1.24*brightness:0;
    }
    theatre.update(atSurgery);
    vault.update(atB1&&!atSurgery);
    g.camera.layerMask=atSurgery?8:atB1?4:2;
  }
  if(pause)await pause();
  // Ward 04. The continuity transformer supplies the basement patient racks.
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
      feeder(i%3===1?1:0,.12+i*.014,.24+i*.047+(s>0?.06:0),
        [s*.74,7.8,25.7],[x*.55,9+i*.18,25.5],[x*.93,10.4+i*.72,z],
        [x,14+i*.68,z+1.4],[x,20.6,z+2]);
    }
    for(let j=0;j<3;j++){
      const z=24.4+j*.62;
      feeder(0,.103,j*.084+(s<0?.05:0),[s*.69,6.4+j*.3,25.7],
        [s*2.2,5.65+j*.53,z],[s*4.8,5.6+j*.6,z],[s*7.15,8,z],[s*8.6,16,z]);
    }
    box(wall,s*4.22,2.58,27.6,4.85,5.16,2.2,true);
    box(metal,s*4.25,2.45,26.46,3.13,4.46,.12);
    const numeral=print("Ward "+s,128,128,c=>{
      // Stencil on the same steel as the doors. Light comes from the pendant.
      c.fillStyle="#313b40";c.fillRect(0,0,128,128);
      routeType(c,s<0?"0":"4",21,15,86,99,"#c3c6bb",1.82);
      c.fillStyle="#1f282d";c.fillRect(0,63,128,2);
      const chips=TEX.rng(14+s);
      for(let i=0;i<730;i++){
        c.fillStyle=i%4?"#14202742":"#efeee925";
        c.fillRect(chips()*128,chips()*128,1+chips()*3,1);
      }
    });
    numeral.disableLighting=false;
    numeral.diffuseTexture=numeral.emissiveTexture;
    numeral.emissiveTexture=null;
    numeral.emissiveColor.set(.31,.36,.4);
    numeral.specularColor.setAll(.028);
    numeral.maxSimultaneousLights=6;
    face(numeral,s*4.25,2.61,26.38,3.06,3.76);

  }
  for(const s of [-1,1]){
    box(wall,s*9.3,2.5,28.7,5.4,5,.52,true);
    for(let j=0;j<3;j++){
      box(metal,s*(7.32+j*1.66),1.68,28.32,1.54,3.36,.24,true);
      face(recess,s*(7.32+j*1.66),2.4,28.18,1.32,1.35);
    }
  }
  box(wall,0,4.48,27.5,4.2,1.42,2.12);

  // Blackened folded plate, pressed in full-height reeds. The centre
  // joint is the only break in the face of each pair.
  const leaf=new B.StandardMaterial("Blackened steel",scene);
  const paint=TEX.raster(scene,"Vertical folds",128,256,true);
  const patina=paint.ctx.createImageData(128,256),wear=TEX.rng(410);
  const folds=[.45,.88,1.32,1.08,.96,.92,.81,.63];
  for(let x=0;x<128;x++){
    const streak=wear()*5;
    for(let y=0;y<256;y++){
      const edge=Math.min(1,.22+Math.min(x,127-x,y/2,255-y)/12);
      const q=edge*((39+streak+wear()*7)*folds[x%8]+(y>241?wear()*7:0));
      patina.data.set([q*.85,q,q*1.04,255],(y*128+x)*4);
    }
  }
  paint.upload(patina);
  leaf.diffuseTexture=paint.texture;
  leaf.specularColor.setAll(.038);
  leaf.emissiveColor.set(.17,.21,.24);
  leaf.maxSimultaneousLights=6;
  const doors=[-1,1].map(s=>movable(leaf,3.79,1.51,19+s*.66,.075,3.02,1.31,null));
  const sliders=[],isolationLeaves=[];
  let isolationGate,releaseAt=null;
  function portal(ward){
    const d=ward?-1:1,z=ward?26.78:.18,h=ward?3.45:3.09;
    const w=ward?1.69:1.82;
    for(const s of [-1,1]){
      const x=s*(w/2+.018);
      const panel=B.MeshBuilder.CreateBox("Automatic slab",{width:w,height:h,depth:.14},scene);
      panel.position.set(x,h/2,z-d*.07);
      panel.material=leaf;panel.layerMask=2;panel.receiveShadows=true;
      panel.isPickable=false;
      (ward?isolationLeaves:sliders).push({panel,x});
      const jamb=s*(w+.07);
      box(metal,jamb,h/2,z+d*.1,.104,h,.34);
      box(ward?pilot:cold,jamb,h-.42,z+d*.274,.038,.5,.012);
    }
    const obstruction=[-w-.1,z-.1,0,w+.1,z+.1,h];
    bounds.solid.push(obstruction);
    if(ward)isolationGate=obstruction;
    box(enamel,0,h+.07,z+d*.09,2*w+.24,.14,.36);
  }
  let opening=0;
  function approach(dt){
    const {x,z}=g.player.position;
    const near=z<2.9&&Math.abs(x)<1.95&&Math.cos(g.yaw)<-.35;
    opening=clamp(opening+(near?1:-1)*dt*1.65,0,1);
    for(const {panel,x} of sliders)panel.position.x=x+Math.sign(x)*1.27*ease(opening);
    return near&&z<1.2&&Math.abs(x)<1.05&&opening>.8;
  }
  portal(true);
  // The isolation bay is the other end of the Admissions trace.
  // Keep its furnishings off the render list until the latch releases.
  const recovery=new B.TransformNode("Isolation 04",scene);
  recovery.setEnabled(false);
  const bayParts=[];
  function install(m){
    m.parent=recovery;m.layerMask=2;m.isPickable=false;
    bayParts.push(m);
  }
  function bayBox(mat,x,y,z,w,h,d){
    const m=B.MeshBuilder.CreateBox("Isolation fitting",{width:w,height:h,depth:d},scene);
    m.position.set(x,y,z);m.material=mat;install(m);
  }
  for(const s of [-1,1]){
    box(wall,s*1.91,1.75,29.72,.24,3.5,5.84,true);
    box(metal,s*1.765,.14,29.72,.065,.28,5.76);
    box(steel,s*1.76,1.09,29.72,.08,.09,5.76);
    box(metal,s*.94,1.68,32.21,.12,3.37,.18);
    for(const x of [.42,.57])box(cable,s*x,2.89,32.05,.08,1.16,.08);
  }
  box(wall,0,1.75,32.53,3.72,3.5,.36,true);
  box(wall,0,3.56,29.67,3.66,.25,5.97);
  box(metal,0,3.33,30,1.86,.16,.53);
  const tube=glow("Isolation overhead",.82,1.01,1.03);
  bayBox(tube,0,3.237,30,1.72,.036,.34);
  for(const group of ["frame","guard","mattress","made","removable"]){
    g.props("hospital_bed/"+group,m=>{
      m.rotation.y=-Math.PI/2;m.position.set(0,0,30.67);install(m);
    });
  }
  bounds.solid.push([-.56,29.49,0,.56,31.85,1.17]);
  let occupied=false;
  const telemetry=TEX.raster(scene,"Isolation telemetry",256,128,true);
  const trace=glow("Isolation telemetry",0,0,0);
  trace.emissiveTexture=telemetry.texture;
  function updateTrace(){
    const c=telemetry.ctx;
    c.fillStyle="#081817";c.fillRect(0,0,256,128);
    c.fillStyle="#254039";
    for(let x=8;x<256;x+=10)for(let y=32;y<98;y+=10)c.fillRect(x,y,2,2);
    c.strokeStyle="#a6ffcc";c.lineWidth=3;
    c.stroke(new Path2D(occupied?"M0 74H25L32 69L38 74H51L58 83L64 32L71 95L77 74H98Q115 45 136 74H166":"M0 74H166"));
    c.fillStyle="#c2e9c9";c.font="bold 20px monospace";c.fillText("006",12,23);
    c.fillText(occupied?"OCCUPIED":"VACANT",146,23);
    c.font="bold 47px monospace";c.fillText(occupied?"72":"--",181,80);
    c.font="16px monospace";c.fillText("ADMISSIONS",12,116);c.fillText("BPM",196,111);
    telemetry.upload();
  }
  updateTrace();
  box(metal,0,1.99,32.11,1.68,.92,.19);
  face(trace,0,1.99,32,1.5,.75);
  box(steel,0,1.39,32.18,3.5,.14,.19);
  const bayLamp=new B.SpotLight("Isolation exam",new V(-.25,3.15,29.14),new V(.18,-1,.84),1.96,1.4,scene);
  bayLamp.includedOnlyMeshes=bayParts;bayLamp.renderPriority=5;
  bayLamp.diffuse.set(.67,.94,1);bayLamp.specular.setAll(.13);
  bayLamp.range=4.8;bayLamp.intensity=2.4;bayLamp.setEnabled(false);

  box(wall,0,3.65,26.34,4.45,.18,.98);
  for(const s of [-1,1])box(wall,s*2.12,1.78,26.36,.39,3.56,.82,true);
  placard("Isolation",0,4.19,26.42,3.12,.7);
  // Ceramic pressure vessel between two laminated return limbs. Three
  // separate windings pick up in sequence from the basement end.
  const ceramic=finish("steel");
  ceramic.diffuseColor.set(.72,.69,.57);
  const banks=Array.from({length:3},(_,j)=>glow("Continuity winding "+j,0,0,0));
  const vessel=B.MeshBuilder.CreateLathe("Insulator",{
    shape:[[.23,4.97],[.23,5.28],[.56,5.48],[.86,5.93],[.98,6.61],
      [.96,7.57],[.84,8.04],[.59,8.42],[.31,8.55],[.31,8.82]].map(([x,y])=>new V(x,y,0)),
    tessellation:20,sideOrientation:B.Mesh.DOUBLESIDE
  },scene);
  vessel.position.z=25.7;TEX.concreteUV(vessel);batch(vessel,ceramic);
  for(const y of [5.31,8.71]){
    box(metal,0,y,25.7,3.74,.39,1.06);
    box(steel,0,y,25.11,3.52,.17,.14);
    drum(bronze,0,y,25.7,.61,.48);
  }
  for(const side of [-1,1]){
    const x=side*1.57;
    box(metal,x,7,25.7,.46,3.18,1.06);
    for(const a of [-1,0,1])box(steel,x+a*.135,7,25.12,.074,3.18,.125);
    drum(steel,x,14.7,25.7,.078,11.6);
    for(const y of [5.62,8.39,8.99])drum(bronze,x,y,25.7,.29,.16);
    for(const j of [0,1]){
      const f=side*(2.46+j*.2);
      feeder(0,.084,.05+j*.09,[x,5.26,25.38],[side*1.91,4.85,25],[f,4.34,25.42],
        [f,3.58,25.78],[f,1.26,25.78],[f,.03,25.78]);
      for(const y of [.11,1.3,3.5])drum(steel,f,y,25.78,.114,.12);
    }
  }
  for(let j=0;j<3;j++){
    const y=6.13+j*.89,r=j===1?1.19:1.09;
    drum(bronze,0,y,25.7,r,.72);
    for(const h of [-.34,.34])drum(metal,0,y+h,25.7,r+.06,.1);
    for(const h of [-.19,0,.19])drum(banks[j],0,y+h,25.7,r+.015,.118);
    for(const side of [-1,1])
      box(metal,side*.55,y,25.7-Math.sqrt(r*r-.55*.55),.135,.82,.23);
  }
  // Entry portal and clerestory above the courtyard return.
  portal(false);
  // Cold spill in the airlock behind the sliding leaves.
  const spill=print("Courtyard haze",256,256,c=>{
    // Match the view down the exterior steps without a second camera pass.
    const snow=TEX.rng(103);
    const gradient=c.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,"#293444");gradient.addColorStop(.56,"#778493");
    gradient.addColorStop(1,"#24303c");c.fillStyle=gradient;c.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=13){
      c.fillStyle="#17243442";c.fillRect(x,0,8,126);
      c.fillStyle="#b4c3ce32";c.fillRect(x+8,0,2,125);
    }
    function shape(color,...points){
      c.beginPath();for(const p of points)c.lineTo(...p);
      c.closePath();c.fillStyle=color;c.fill();
    }
    shape("#536476",[0,111],[53,119],[107,98],[197,125],[256,102],[256,157],[0,157]);
    shape("#334358",[0,132],[82,109],[115,127],[85,120],[67,142],[256,123],[256,163],[0,163]);
    for(let j=0;j<5;j++){
      const y=152+j*j*4;
      c.fillStyle="#151f2c";c.fillRect(0,y,256,2+j);
      c.fillStyle="#758596";c.fillRect(0,y-1,256,1);
    }
    for(const s of [-1,1]){
      c.save();
      if(s<0){c.translate(256,0);c.scale(-1,1)}
      shape("#18212a",[0,135],[95,138],[95,147],[0,203]);
      shape("#394856",[0,132],[95,135],[95,139],[0,148]);
      for(const [x,y,w] of [[11,148,31],[56,141,16],[81,139,8]]){
        c.fillStyle="#101721";c.fillRect(x-2,y-2,w+4,7);
        c.fillStyle="#eee2bc";c.fillRect(x,y,w,2);
      }
      c.restore();
    }
    for(let i=0;i<750;i++){
      c.fillStyle="rgba(214,228,243,"+snow()*.58+")";
      c.fillRect(snow()*256,snow()*165,1,1);
    }
  });
  face(spill,0,1.55,.015,3.74,3.1,Math.PI);
  for(const s of [-1,1]){
    box(wall,s*2.28,1.7,.28,.7,3.4,.56,true);
    for(let j=0;j<3;j++){
      box(wall,6*s,5+5*j,.4,12,.62,.89);
      face(recess,s*5,7.42+5*j,.04,8,2.75,Math.PI);
    }
  }
  box(wall,0,3.54,.25,5.21,.84,.6);
  placard("Courtyard",0,3.53,.57,2.48,.61,Math.PI);
  // Share the reader atlas across the entire admissions cabinet.
  const instrument=new B.StandardMaterial("Admission reader",scene);
  instrument.diffuseTexture=scene.getMeshByName("U1_Frame").material.diffuseTexture;
  instrument.emissiveColor.set(.2,.23,.24);
  instrument.specularColor.setAll(.08);
  instrument.maxSimultaneousLights=6;
  if(pause)await pause();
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
    if(typeof mat==="number"){
      // Map each face into a single finish tile, independent of world position.
      const uv=mesh.getVerticesData("uv");
      for(let axis=0;axis<2;axis++){
        let lo=Infinity,hi=-Infinity;
        for(let i=axis;i<uv.length;i+=2){lo=Math.min(lo,uv[i]);hi=Math.max(hi,uv[i])}
        for(let i=axis;i<uv.length;i+=2)uv[i]=(uv[i]-lo)/(hi-lo||1);
      }
      mesh.setVerticesData("uv",uv);
      skin(mesh,mat);
    }else batch(mesh,mat);
  }
  const rim=finish("steel");
  const blade=finish("shear"),rib=finish("weep");
  // Cool reflected daylight catches the exposed returns high in the nave.
  for(const mat of [blade,rib])mat.emissiveColor.set(.15,.195,.23);
  // Blade piers carry the same two formwork finishes as the approach.
  // Groups of three run through the gallery levels with a splayed foot.
  for(const s of [-1,1]){
    for(const z of [1,7.4,13.8,20.2,26.6,33]){
      for(const j of [-1,0,1]){
        const depth=j===0?1.94:1.47;
        casting(j===0?blade:rib,s*(8.65-depth/2),z+j*.55,[
          [0,depth+.48,.39,0,.065],[.56,depth+.48,.39,0,.065],
          [2.28,depth,.31,0,.045],[19.65,depth,.31,0,.045],
          [20.45,depth+.42,.4,0,.05]]);
      }
      const x=s*7.55;
      bounds.solid.push([x-1.09,z-.75,0,x+1.09,z+.75,20.45]);
    }
    // Stagger the rear bank so its leading edges catch the clerestory.
    for(let j=0;j<7;j++){
      const x=s*(2.08+j*.69);
      casting(j%2?rib:blade,x,27.75,[
        [5.16,.4,2.48,0,.06],[6.14,.36,2.95+.21*(j%3),0,.055],
        [19.76,.36,2.95+.21*(j%3),0,.055],[20.5,.45,3.65,0,.065]]);
    }
  }
  rim.diffuseColor.set(.42,.46,.44);
  bounds.solid.push([-2.86,6.84,0,1.03,8.78,2.9]);
  casting(0,-1.93,7.87,[[0,1.86,1.8,0,.17],[.24,1.86,1.8,0,.17],
    [.68,1.58,1.53,0,.12],[2.65,1.58,1.53,0,.12],[2.94,1.58,1.2,.165,.12]]);
  casting(2,-.08,7.84,[[0,2.14,1.75,0,.21],[.18,2.14,1.75,0,.21],
    [.74,1.78,1.28,.04,.14],[1.02,2.2,1.96,0,.14],[1.12,2.2,1.96,0,.14]]);
  casting(1,-.08,7.84,[[1.12,2.21,1.97,0,.14],[1.16,2.21,1.97,0,.14]]);
  casting(0,-.08,7.95,[[1.16,2.15,1.39,.025,.14],[1.99,2.15,1.39,.025,.14],
    [2.32,2.15,1.82,-.19,.14],[2.46,2.15,1.82,-.19,.14]]);
  function skin(mesh,tile,top=false){
    const uv=mesh.getVerticesData("uv");
    for(let i=0;i<uv.length;i+=2){
      uv[i]=(tile%4+.006+.988*uv[i])/4;
      uv[i+1]=(Math.floor(tile/4)+(top ? .006 : .535)+(top ? .988 : .45)*(1-uv[i+1]))/4;
    }
    mesh.setVerticesData("uv",uv);
    batch(mesh,instrument);
  }
  // Sweep the bezel from the casting to the recessed face. Each finish
  // occupies one band on the profile, sharing its perimeter with the next.
  function bezel(x,y,w,h,r,sections){
    const count=20;
    function contour(inset,z){
      const ring=[];
      for(let i=0;i<4;i++)for(let j=0;j<5;j++){
        const a=(i+j/4)*Math.PI/2;
        const dx=(i===0||i===3?1:-1)*(w/2-r);
        const dy=(i<2?1:-1)*(h/2-r);
        ring.push(x+dx+(r-inset)*Math.cos(a),y+dy+(r-inset)*Math.sin(a),z);
      }
      return ring;
    }
    let ring=contour(...sections[0]);
    for(const [inset,z,tile] of sections.slice(1)){
      const next=contour(inset,z),xyz=ring.concat(next),uv=[],indices=[],normals=[];
      for(let i=0;i<count;i++){
        const k=(i+1)%count;
        indices.push(i,k,k+count,i,k+count,i+count);
      }
      for(let i=0;i<xyz.length;i+=3)uv.push(.5+(xyz[i]-x)/w,.5+(xyz[i+1]-y)/h);
      const m=new B.Mesh("Pressed lip",scene);
      B.VertexData.ComputeNormals(xyz,indices,normals);
      m.setVerticesData("position",xyz);m.setVerticesData("normal",normals);
      m.setVerticesData("uv",uv);m.setIndices(indices);
      skin(m,tile);ring=next;
    }
  }
  bezel(-.05,1.57,2.08,.82,.125,[
    [0,7.3],[.024,7.227,0],[.049,7.216,1],[.068,7.24,2]]);
  bezel(0,1.655,1.62,1.00,.212,[
    [0,7.29],[.018,7.096,0],[.047,7.058,0],[.066,7.052,0],
    [.078,7.04,1],[.114,7.04,1],[.13,7.055,1],[.155,7.054,5],[.184,7.094,5]]);
  bezel(-1.93,1.72,1.24,2.12,.16,[
    [0,7.113],[.026,7.045,0],[.06,7.019,0],[.094,7.015,1],[.115,7.043,5]]);
  // Recessed directory and an old intercom grille on the spine.
  const directory=print("Station 01",128,256,(c,w,h)=>{
    c.fillStyle="#161e22";c.fillRect(0,0,w,h);
    routeType(c,"01",10,14,108,86,"#c1c2b6",1.9);
    c.fillStyle="#131719";c.fillRect(0,109,w,34);
    routeType(c,"Admissions",6,115,116,22,"#e8a259");
    for(let j=0;j<10;j++){
      c.fillStyle="#59605a";c.fillRect(12,165+j*8,104,4);
      c.fillStyle="#070f10";c.fillRect(12,164+j*8,104,4);
    }
    for(let j=0;j<570;j++){
      c.fillStyle=j%3?"#00000041":"#fff4ca35";c.fillRect(rng()*w,rng()*h,rng()*4,1);
    }
  });
  box(enamel,-1.93,1.72,7.08,1.02,1.9,.06);
  face(directory,-1.93,1.72,7.048,.99,1.86);
  for(const x of [-2.39,-2.17,-1.95]){
    pipe(cable,.071,[x,2.94,7.94],[x,3.46,7.94],[x-.48,4.4,8.41],[x-.48,11.8,8.58]);
    drum(rim,x,2.98,7.94,.113,.085);
  }
  const grille=print("Clerk intercom",32,128,c=>{
    c.fillStyle="#39423f";c.fillRect(0,0,32,128);
    for(let y=6;y<125;y+=5){
      c.fillStyle="#69716a";c.fillRect(5,y,22,3);
      c.fillStyle="#091213";c.fillRect(5,y,22,2);
    }
  });
  for(const x of [-.887,.872])face(grille,x,1.581,7.201,.115,.54);
  box(bronze,-.08,1.025,6.852,1.86,.038,.021);

  // Bed transport annunciators share a relay. The first faces Admissions,
  // the second faces the approach down the right side of the hall.
  const transport=print("Bed transport",256,64,c=>{
    c.fillStyle="#191712";c.fillRect(0,0,256,64);
    routeType(c,"Bed lift",11,12,172,40,"#ffcd77");
    c.fillStyle="#ffcd77";c.fillRect(193,28,45,8);
    for(let i=0;i<20;i++)c.fillRect(216+i,10+i,9,44-i*2);
  });
  transport.emissiveTexture.level=.035;
  for(const [x,y,z,w] of [[1.5,1.55,7.42,.8],[3.03,3.02,16.89,1.92]]){
    box(metal,x,y,z,w+.06,w*.25+.055,.12);
    face(transport,x,y,z-.064,w,w*.25);
  }
  box(metal,1.5,1.37,7.42,.09,.18,.09);
  box(metal,3.93,3.02,17.12,.1,.09,.45);
  const threshold=glow("Bed lift jambs",0,0,0);
  for(const side of [-1,1]){
    box(metal,3.746,1.52,19+side*1.305,.08,3.04,.112);
    box(threshold,3.696,1.52,19+side*1.305,.026,2.94,.052);
  }
  // Flush amber studs turn the corner toward the landing.
  const studs=glow("Transport markers",0,0,0);
  for(let i=0;i<12;i++){
    const z=7.34+i;
    box(metal,2.57,.006,z,.125,.01,.36);
    box(studs,2.57,.014,z,.074,.008,.29);
  }
  for(const x of [2.72,3.23,3.61])box(studs,x,.014,19,.28,.008,.074);

  // Repaint only on operator actions and lift relay changes.
  buildingRoom=true;
  if(pause)await pause();
  const wardRoom=buildWardRoom(g,bounds,{box,batch,face,finish,print,glow,steel,metal,cable,wall,floor,placard,wardPump:vault.wardPump});
  buildingRoom=false;buildingBeds=true;
  const ward=buildWard(g,bounds,{box,batch,face,finish,print,glow,steel,metal,cable,bronze,drive},wardRoom);
  buildingBeds=false;
  const display=TEX.raster(scene,"Night census",384,192,true);
  const monitor=glow("Ward register",0,0,0);
  monitor.emissiveTexture=display.texture;
  face(monitor,0,1.655,7.087,1.24,.64);
  const locator=print("Ward loop 06",256,64,c=>{
    c.fillStyle="#161710";c.fillRect(0,0,256,64);
    routeType(c,"Loop 06",24,12,208,40,"#ffbd60");

  });
  box(enamel,0,4.96,24.52,2.44,.66,.26);
  face(locator,0,4.96,24.38,2.32,.6);
  locator.emissiveTexture.level=.06;
  let tracing=false,located=false,registerPage=null,calledAt=null,lastCall="";
  function callState(){
    if(!located||complete||riding||level===top&&depart===null&&g.time>calledAt+1.5)return "";
    if(level===0&&depart===null)return "AT LANDING";
    return g.time-calledAt<1.5?"CALLED":"DESCENDING";
  }
  let returnLit=false,returnedAt=0;
  function releaseIsolation(){
    if(!returnLit||releaseAt!==null||g.discSlot!==censusSlot||
       censusSlot.ejectAt!==null||g.time-censusSlot.loadedAt<.81)return;
    openBay(g.time);
    SOUND.play("unseal");
    $("#releaseIsolation").hidden=true;
    $("#registerText").textContent=register(false);
  }
  function openBay(time){
    releaseAt=time;
    recovery.setEnabled(true);
    bayLamp.setEnabled(true);
  }
  function recoveryStep(beat){
    const age=g.time-returnedAt;
    // Re-energise the existing lights from the lift toward the desk.
    for(let i=0;i<lights.length;i++){
      const l=lights[i],k=ease((age-(i===1?0:i===2?.4:1.1))/.95);
      l.diffuse.set(1-.39*k,.804+.13*k,.552+.45*k);
      l.intensity=initialPower[i]*(.24+k*(i===0?.86:.43));
    }
    wash.alpha=.17+.48*ease(age/2);
    for(let j=0;j<banks.length;j++){
      const k=ease((age-.16*j)/.48)*(.62+.31*beat);
      banks[j].emissiveColor.set(.48*k,1.16*k,1.26*k);
    }
    for(let j=0;j<relays.length;j++){
      const k=ease((age-j*.26)/.4)*(.32+.18*beat);
      relays[j].emissiveColor.set(.62*k,1.07*k,1.16*k);
    }
    if(releaseAt===null)return;
    const t=ease((g.time-releaseAt-.32)/1.62);
    for(const {panel,x} of isolationLeaves)panel.position.x=x+Math.sign(x)*1.71*t;
    if(t>.94)isolationGate[5]=0;
    const p=g.player.position;
    if(!occupied&&p.z>26.8&&Math.abs(p.x)<1.6&&Math.abs(p.y)<1){
      occupied=true;
      updateTrace();
      SOUND.play("catch");
    }
    const pulse=occupied?beat:0;
    trace.emissiveTexture.level=.8+.32*pulse;
    bayLamp.intensity=2.4-.48*pulse;
    pilot.emissiveColor.set(.5,1.15,1.1);
  }
  function transportStep(){
    if(!located)return;
    const state=callState(),ready=state==="AT LANDING";
    const k=state?ease((g.time-calledAt)/.32):0;
    transport.emissiveTexture.level=.035+1.2*k;
    if(!returnLit&&theatre.postoperative&&level===0){
      returnLit=true;returnedAt=g.time;SOUND.play("catch");
      register(null);
    }
    const guide=returnLit&&releaseAt===null ? (options.motion?.82+.18*Math.cos(g.time*2*Math.PI*1.2):1):k;
    studs.emissiveColor.set(1.25,.69,.19).scaleInPlace(guide);
    threshold.emissiveColor.set(1.58,.93,.38).scaleInPlace(k*(ready?1:.32));
    if(state!==lastCall){
      lastCall=state;
      if(registerPage!=="bulletin"&&state){
        const summary=register(registerPage);
        if(g.terminal)$("#registerText").textContent=summary;
      }
    }
  }
  function register(page){
    registerPage=page;
    tracing=page===true&&ward.verified;
    if(tracing&&!located){
      calledAt=g.time;
      located=true;
      lastCall="CALLED";
      SOUND.play("catch");
    }
    const c=display.ctx,ink="#ffd28c",dim="#c38b50",paper="#160f08";
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function text(str,x,y,size=20,col=ink){
      c.font=size+"px 'Service Mono',monospace";
      c.fillStyle=col;c.fillText(str,x,y);
    }
    function row(y,left,right){
      text(left,16,y,21,dim);
      text(right,368-c.measureText(right).width,y,21);
    }
    function reverse(label){
      rect(13,142,358,34,ink);
      text(label,21,167,21,paper);
    }
    const call=callState();
    const title=page==="bulletin"?"SERVICE BULLETIN":tracing?"LINE TRACE":g.terminal?"MO-06 / ADMISSIONS":"NIGHT CENSUS";
    rect(0,0,384,192,paper);
    text(title,16,28,18,dim);
    text(page==="bulletin"?"04-17":"WARD 04",289,28,18,dim);
    rect(16,38,352,2,dim);
    let summary;
    if(page==="bulletin"){
      row(69,"STORAGE","B1");
      row(100,"LIMIT","255");
      text("FINAL ADDRESS MUST",16,139,22);
      text("REMAIN UNALLOCATED",16,169,22);
      summary="Patient storage, basement one. Occupancy limit 255. Final address must remain unallocated.";
    }else if(returnLit){
      c.save();c.translate(2,26);c.scale(.69,.69);
      admissionsCircuit(c);c.restore();
      text("POSTOPERATIVE",190,78,21);
      text(releaseAt===null?"ADMISSIONS":"ISOLATION 04",190,115,21,dim);
      text("72 BPM",190,157,30);
      summary="Patient 006. Postoperative. Admissions circuit, 72 beats per minute."+
        (releaseAt===null?" Release Isolation 04.":" Isolation 04 open.");
    }else if(complete){
      row(69,"BED 06","MONITOR OFF");
      row(105,rerouted?"ADDRESS 000":"EXCHANGE",rerouted?"IN USE":"256 / 256");
      reverse(rerouted?"B1  PATIENT STORAGE":"PULSE ONLINE   72 BPM");
      summary=rerouted?"Bed 06 monitor off. Address zero in use. B1 patient storage.":
        "Bed 06 monitor off. Pulse connected to the exchange at 72 beats per minute.";
    }else if(call&&(tracing||page===null)){
      row(66,"BED 06","DISCHARGED");
      row(95,"LOOP 06","72 BPM");
      row(124,"BED LIFT",call);
      reverse("RIGHT AISLE  >  RECORDS");
      summary="Bed 06 discharged. Loop 06 retains a pulse of 72 beats per minute. Bed lift "+
        call.toLowerCase()+". Take MO-06 up to Records via the right aisle.";
    }else{
      if(g.terminal&&!ward.verified){
        row(68,"BEDS VACANT","6 OF 6");
        row(98,"WARD 04",ward.lit?"BED 06":"LEFT AISLE");
        reverse(page==="invalid"?"NO MATCH / CHECK CARD":ward.lit?"ENTER PATIENT NO.":"UNMADE BED / EXAM LIGHT");
        summary=ward.lit?"Enter patient number.":"Ward 04, left aisle. Insert MO-06 at the unmade bed to power the exam light.";
      }else{
      if(g.terminal)row(68,"BED 06","DISCHARGED");
      else row(68,"BEDS VACANT","6 OF 6");
      row(98,"MONITORS ON",ward.lit?"1 OF 6":"0 OF 6");
      rect(16,115,352,1,dim);
      reverse(ward.lit?"BED 06       72 BPM":"CHECK THE UNMADE BED");
      summary="Ward 04. All six beds are vacant. Check the unmade bed.";
      }
    }
    for(let y=0;y<192;y+=3)rect(0,y,384,1,"#12060021");
    display.upload();
    return summary;
  }
  register(null);
  // Fan-fold diagnostic output. Each crease follows the previous sheet
  // from the platen to the small stack at the foot of the printer.
  const listing=print("Recovery log",128,128,c=>{
    c.fillStyle="#b9b69e";c.fillRect(0,0,128,128);
    c.fillStyle="#45483c";c.font="bold 10px monospace";
    c.fillText("B1   RECOVERY",12,14);
    for(let n=0;n<7;n++)c.fillText("006  RETRY   006",12,31+14*n);
    for(const x of [3,121])for(let y=2;y<127;y+=8)c.fillRect(x,y,4,4);
    c.fillStyle="#746e5d";c.fillRect(0,126,128,2);
  });
  g.props("admission_terminal/body",(m,mat)=>{
    m.position.set(0,1.655,7.087);batch(m,mat);
  });
  bounds.solid.push([1.06,6.94,0,1.9,7.9,1.33]);
  box(opal,1.79,1.16,6.931,.052,.02,.02);
  const foldsOut=[[1.28,7.16],[1.29,6.96],[1.23,6.9],[.83,6.8],
    [.45,6.88],[.15,6.52],[.11,6.88],[.08,6.49],[.05,6.85],[.025,6.47]];
  const pageStrip=B.MeshBuilder.CreateRibbon("Line printer",{
    pathArray:[1.28,1.68].map(x=>foldsOut.map(([y,z])=>new V(x,y,z))),
    sideOrientation:B.Mesh.DOUBLESIDE},scene);
  let feed=0;
  const paperUV=pageStrip.getVerticesData("uv");
  for(let n=0;n<foldsOut.length;n++){
    if(n)feed+=Math.hypot(foldsOut[n][0]-foldsOut[n-1][0],foldsOut[n][1]-foldsOut[n-1][1]);
    for(let col=0;col<4;col++){
      const i=2*(n+col*foldsOut.length);
      paperUV[i]=col%2;paperUV[i+1]=1-feed/.4;
    }
  }
  listing.emissiveTexture.wrapV=B.Texture.WRAP_ADDRESSMODE;
  listing.emissiveTexture.level=.52;
  pageStrip.setVerticesData("uv",paperUV);batch(pageStrip,listing);
  const plate=B.MeshBuilder.CreatePlane("Service hatch",{width:1.39,height:.52},scene);
  // Match the actual batter between the lower two pedestal sections.
  const slope=(7.24-6.965)/(.74-.18);
  plate.rotation.x=Math.atan(slope);
  plate.position.set(-.08,.46,6.965+(.46-.18)*slope-.004);
  const hatchUV=plate.getVerticesData("uv");
  for(let i=1;i<hatchUV.length;i+=2)hatchUV[i]=.51+.48*hatchUV[i];
  plate.setVerticesData("uv",hatchUV);
  skin(plate,2,true);
  const legends=TEX.raster(scene,"Clerk keys",192,256,true);
  const keys=glow("Key legends",0,0,0),ink=legends.ctx;
  keys.emissiveTexture=legends.texture;
  ink.textAlign="center";ink.font="bold 38px monospace";
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const u=j*64,v=i*64;
    ink.fillStyle=i===3&&j===2?"#c46735":"#c8b994";ink.fillRect(u,v,64,64);
    ink.fillStyle="#242920";ink.fillText(["123","456","789","×0↵"][i][j],u+32,v+45);
    const key=B.MeshBuilder.CreateGround("Legend",{width:.086,height:.05},scene);
    key.position.set((j-1)*.108,1.252,7.093-i*.066);
    const uv=key.getVerticesData("uv");
    for(let n=0;n<uv.length;n+=2){
      uv[n]=(u+2+60*uv[n])/192;
      uv[n+1]=1-(v+62-60*uv[n+1])/256;
    }
    key.setVerticesData("uv",uv);
    batch(key,keys);
  }
  legends.upload();
  // Ward canopy spill across the threshold and into the aisle.
  spillPool(-11.45,10.6,2.94,.31);
  // Low reflected light from the three windings, on the same floor map
  // as the pendants so no extra dynamic light competes with their shadows.
  spillPool(0,25.7,19,.095);
  pools.upload(poolMap);
  const wash=glow("Counter light",0,0,0);
  wash.emissiveTexture=pools.texture;
  wash.alphaMode=B.Engine.ALPHA_ADD;wash.alpha=.96;
  landing(wash,.002);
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
    const lamp=new B.SpotLight("Pendant",new V(x,y-.24,z),new V(0,-1,aim).normalize(),1.94,2.3,scene);
    lamp.innerAngle=.6;lamp.range=range;lamp.intensity=power;
    lamp.diffuse.set(1,.804,.552);lamp.specular.setAll(.12);
    lamp.includeOnlyWithLayerMask=2;lamp.setEnabled(false);
    lights.push(lamp);spots.push(lamp);
  }
  pool(-1.05,3.52,5.72,7,3.24,.38);
  pool(1.9,6.1,22.65,11,2.58,.48);
  light("Gallery bounce",-2,14,19,17,1.21,[.52,.71,.79]);
  for(const s of [-1,1])pool(s*4.79,3.61,6,6.2,2.74,0);
  light("Return",0,3.46,2.45,5,1.13,[.6,.78,.82]);
  const casters=structure.slice();
  if(pause)await pause();
  // Keep the six furnished bays out of the public hall's material batches.
  for(const group of [batches,bedBatches])for(const [mat,parts] of group){
    const mesh=parts.length===1&&group!==bedBatches?parts[0]:B.Mesh.MergeMeshes(parts,true,true);
    if(!mesh)throw Error("Cannot merge Triage material "+mat.name);
    mesh.name=mat.name;
    if(group===bedBatches)mesh.wardInterior=true;
    else if(!surgeryMaterials.has(mat))mesh.publicHall=true;
    mesh.material=mat;
    if(mat===floor)service.includedOnlyMeshes=[mesh,...loadMeshes];
    mesh.layerMask=surgeryMaterials.has(mat)?8:2;
    mesh.isPickable=false;
    if(surgeryMaterials.has(mat)){mesh.freezeWorldMatrix();continue}
    if(!mat.disableLighting){
      mesh.receiveShadows=true;
      if(mat!==floor)casters.push(mesh);
    }
    mesh.freezeWorldMatrix();
  }
  // Distant gallery sources should not consume light slots on the beds.
  for(const source of lights)source.excludedMeshes=casters.filter(m=>m.getBoundingInfo().boundingBox.maximumWorld.x< -12);
  wardRoom.shade(casters);
  for(const lamp of spots)roomShadows(lamp,casters,lamp.range,lamp.range<7?384:768);
  // One instance buffer for all beams. Motion follows the game clock.
  const dust=B.MeshBuilder.CreatePlane("Suspended dust",{size:1},scene);
  dust.layerMask=2;dust.isPickable=false;dust.alwaysSelectAsActiveMesh=true;
  const mote=glow("Dust",1,.83,.55);
  mote.backFaceCulling=false;mote.alpha=.5;mote.alphaMode=B.Engine.ALPHA_ADD;
  dust.material=mote;
  const flecks=emitters.flatMap(([x,y,z])=>Array.from({length:8},()=>({
    x:x+(rng()-.5)*1.48,y:y-.32,z:z+(rng()-.5)*1.48,
    phase:rng(),size:.012+rng()*.014
  })));
  const matrices=new Float32Array(flecks.length*16);
  dust.thinInstanceSetBuffer("matrix",matrices,16,false);
  // One entrance cue per visit to the game. Keep the camera and input live.
  const initialPower=lights.map(l=>l.intensity);
  const delays=[4.18,1.68,2.25,3.64,3.64,4.18];
  const finishes=[...new Set([...batches.keys(),...bedBatches.keys(),...structure.map(m=>m.material),direction,downstairs])];
  const fades=finishes.filter(m=>m!==pilot&&m!==locator&&m!==transport&&m!==threshold&&m!==studs&&!banks.includes(m)&&!relays.includes(m))
    .map(m=>({m,base:m.emissiveColor.clone(),level:windings.includes(m)?null:m.emissiveTexture?.level,
      delay:m===monitor?4.6:m===opal?4.18:m===wash||m===pendantBanks[2]?3.64:
        m.disableLighting?3.12:1.62}));
  let entered,started=false,settled=false;
  function arrival(time,beat){
    const age=time-entered;
    if(!started&&age>=1){started=true;SOUND.play("latch")}
    if(faultStart!==null)return;
    for(let i=0;i<banks.length;i++){
      const k=ease((age-1-i*.28)/.36)*(complete?.085:.96+.42*beat);
      banks[i].emissiveColor.set(1.52*k,.79*k,.31*k);
    }
    if(settled)return;
    surge.texture.uOffset=1-(age-1.45)/.76;
    surge.texture.level=options.motion&&age<5.15?2.45:0;
    const lift=ease((age-1.14)/2);
    fog.scaleToRef(lift,scene.fogColor);
    scene.clearColor.set(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);
    for(const {m,base,level,delay} of fades){
      const k=ease((age-delay)/.56);
      base.scaleToRef(k,m.emissiveColor);
      if(level!=null)m.emissiveTexture.level=level*k;
    }
    for(let i=0;i<relays.length;i++){
      const d=age-2.47-i*.38;
      const v=ease(d/.18)*(1-ease((d-.58)/.52));
      relays[i].emissiveColor.set(.9*v,1.07*v,v);
    }
    lights.forEach((l,i)=>l.intensity=initialPower[i]*ease((age-delays[i])/.58));
    mote.alpha=.5*lift;
    if(age>5.2)settled=true;
  }
  function pulse(time){
    const inAtrium=g.player.position.y>=-2.9&&truck.isEnabled();
    if(!inAtrium&&passCue===3)truck.setEnabled(false);
    if(service.isEnabled()!==inAtrium){
      service.setEnabled(inAtrium);fill.setEnabled(inAtrium);
      if(inAtrium)movingShadow.resetRefreshCounter();
    }
    const t=options.motion?time:0;
    flecks.forEach(({x,y,z,phase,size},i)=>{
      const f=(phase+t*(.023+.015*phase))%1,a=phase*35+t*.46;
      const k=size*Math.sin(Math.PI*f),j=i*16;
      matrices[j]=matrices[j+10]=k*Math.cos(g.yaw);
      matrices[j+2]=-k*Math.sin(g.yaw);matrices[j+8]=-matrices[j+2];
      matrices[j+5]=k;
      matrices[j+12]=x+.14*Math.sin(a);matrices[j+13]=y-f*Math.min(y-.32,3.4);
      matrices[j+14]=z+.11*Math.cos(a);matrices[j+15]=1;
    });
    dust.thinInstanceBufferUpdated("matrix");
    const cycle=options.motion?time*72/60:.5;
    const phase=cycle%1,beat=Math.pow(.5+.5*Math.cos((phase-.35)*2*Math.PI),6);
    arrival(time,beat);
    ward.update(complete);
    if(located)locator.emissiveTexture.level=complete?.06:.85+.52*beat;
    if(complete){
      pilot.emissiveColor.set(.28,.13,.04);
      liveLine.emissiveColor.set(.82+.65*beat,.4+.85*beat,.12+.86*beat);
      if(returnLit)recoveryStep(beat);
    }else pilot.emissiveColor.set(.86,.59,.26).scaleInPlace(ease((time-entered-1.9)/.36));
  }
  function activate(inside){
    bayLamp.setEnabled(inside&&releaseAt!==null);
    service.setEnabled(inside&&truck.isEnabled());fill.setEnabled(inside&&truck.isEnabled());
    wardRoom.activate(inside);
    if(!inside)ward.light.setEnabled(false);
    if(inside)entered??=g.time;
    opening=0;
    for(const {panel,x} of sliders)panel.position.x=x;
    cabin.setEnabled(inside&&located);
    for(const l of lights)l.setEnabled(inside);
  }
  // Draw the actual instanced vault and glass variants under the loading
  // card. The first descent otherwise compiles these together at the slab.
  async function warmLift(){
    const camera=g.camera,mask=camera.layerMask;
    const position=camera.position.clone(),rotation=camera.rotation.clone();
    const enabled=scene.lights.filter(l=>l.isEnabled());
    try{
      for(const l of enabled)l.setEnabled(false);
      for(const l of lights)l.setEnabled(true);
      cabin.setEnabled(true);
      car.position.y=basement;
      closeGlass(1);
      vault.update(true);
      camera.layerMask=4;
      camera.position.set(5,basement+1.61,19);
      camera.rotation.set(.08,-Math.PI/2,0);
      await scene.whenReadyAsync();
      scene.render();
    }finally{
      vault.update(false);
      cabin.setEnabled(false);
      for(const l of lights)l.setEnabled(false);
      for(const l of enabled)l.setEnabled(true);
      closeGlass(0);
      car.position.y=top;
      camera.layerMask=mask;
      camera.position.copyFrom(position);
      camera.rotation.copyFrom(rotation);
    }
  }
  function restoreExchange(){
    // Restore the exchange failure through its usual final lighting states.
    entered=g.time-30;started=true;
    arrival(g.time,0);
    located=complete=true;
    calledAt=g.time-24;
    faultStart=g.time-10;
    addressPad("000");contactFace.setEnabled(false);
    disturbance(10);
  }
  function startIsolation(){
    restoreExchange();
    level=target=car.position.y=0;
    gate[5]=0;
    returnLit=true;returnedAt=g.time-8;
    openBay(g.time-3);
    register(null);
    g.player.position.set(0,0,23.9);
    g.targetYaw=g.yaw=0;
    g.targetPitch=g.pitch=0;
    gallery();recoveryStep(0);follow(g,0);
  }
  function startDescent(){
    restoreExchange();
    g.player.position.set(5,top,19);
    g.targetYaw=g.yaw=-Math.PI/2;
    g.targetPitch=g.pitch=.08;
    travel(basement,true);
    depart-=1.5;
    gallery();follow(g,0);
  }
  return {get occupied(){return occupied},releaseIsolation,get pendingIsolation(){return returnLit&&releaseAt===null},ward,wardRoom,theatre,prepareFrame,warmLift,startDescent,startIsolation,bounds,room,fog,pulse,get arrivalAge(){return g.time-entered},get online(){return g.time-entered>=4.6},approach,activate,register,gallery,canIsolate,isolate,recallAction:vault.recallAction,callBedLift:vault.callBedLift,exchangeAction,operateExchange,liftAction,ride:()=>travel(destination(),true),get rerouted(){return rerouted},get faultAge(){return faultStart===null?-1:g.time-faultStart},get riding(){return riding},get complete(){return complete},get tracing(){return tracing}};
}
