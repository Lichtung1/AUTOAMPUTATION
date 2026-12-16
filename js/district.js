// Static courtyard scenery in game coordinates (Y up). Material batches share
// the court fog shader and stay outside the hospital shadow map.
function buildDistrict(g){
  // Center the casting between the canopy and the top of the fluted bay.
  const crossY=10.15, frontZ=-14.93;
  const cross=B.MeshBuilder.CreatePlane("approach_district_cross",{size:4.65},g.scene);
  cross.material=TEX.cross(g);
  cross.position.set(0,crossY,frontZ-.012);
  cross.layerMask=1;
  cross.isPickable=false;
  cross.freezeWorldMatrix();
  g.streetMeshes.push(cross);
  const halo=new B.PointLight("Cross spill",new V(0,crossY,frontZ-1.15),g.scene);
  halo.includedOnlyMeshes=[...g.facadeWings,...g.streetMeshes.filter(m=>m.name==="approach_weep")];
  halo.diffuse.set(.55,.83,1);
  halo.specular.setAll(0);
  halo.renderPriority=10; // Keep the spill first even when shadow lights are sorted.
  g.halo=halo;
  g.sideLights=[];

  const near=new B.VertexData(), far=new B.VertexData();
  const snow=new B.VertexData(), iron=new B.VertexData(), recess=new B.VertexData();
  const lamp=new B.VertexData();
  const road=new B.VertexData(), plaza=new B.VertexData(), steps=new B.VertexData();
  const pavement=new Map([[road,[]],[plaza,[]],[steps,[]]]);
  const casing=new B.VertexData();
  const batches={casing,near,far,snow,iron,recess,lamp,road,plaza,steps};
  const tiers=["bottom","top"].map(name=>({
    name,fixtures:[],
    lens:batches[name+"Lens"]=new B.VertexData(),
    haze:batches[name+"Haze"]=new B.VertexData()
  }));
  for(const batch of Object.values(batches)){
    batch.positions=[];batch.indices=[];batch.normals=[];batch.uvs=[];batch.colors=[];
  }
  for(const tier of tiers)tier.haze.uvs=null;
  let batch=near;
  // Project onto an orthonormal frame in the face plane. The second axis
  // follows the slope of a raker, so its formwork retains true metre spacing.
  function face(points,tone=1,offset=0,frame=null){
    const [a,b,c]=points, n=V.Cross(b.subtract(a),c.subtract(a)).normalize();
    // A helical lip can twist slightly. Unfold its fourth corner around
    // the shared diagonal so both triangles retain their true edge lengths.
    const {u,v}=frame??TEX.faceAxes(n), start=batch.positions.length/3;
    const shade=tone*(n.y<-.5?.58:1);
    for(const p of points){
      let mapped=p;
      if(points.length===4&&p===points[3]){
        const q=p.subtract(a),height=V.Dot(q,n);
        if(Math.abs(height)>1e-8){
          const across=V.Cross(n,c.subtract(a).normalize());
          const side=V.Dot(q,across);
          mapped=p.subtract(n.scale(height)).add(across.scale(Math.sign(side)*Math.hypot(side,height)-side));
        }
      }
      batch.positions.push(p.x,p.y,p.z);
      batch.normals.push(n.x,n.y,n.z);
      batch.uvs.push((V.Dot(mapped,u)+offset)/TEX.formwork,-V.Dot(mapped,v)/TEX.formwork);
      batch.colors.push(shade,shade,shade,1);
    }
    // Babylon uses clockwise front faces in the left-handed court.
    for(let i=2;i<points.length;i++)batch.indices.push(start,start+i,start+i-1);
  }
  // Follow the artwork's plus silhouette. The back seats just inside the
  // flute crests (-14.675), with a 45 mm chamfer around the front edge.
  function housing(w,h,z){
    return [[-w,h],[w,h],[w,w],[h,w],[h,-w],[w,-w],
      [w,-h],[-w,-h],[-w,-w],[-h,-w],[-h,w],[-w,w]]
      .map(([x,y])=>new V(x,crossY+y,z));
  }
  const back=housing(.98,2.36,-14.65),edge=housing(.98,2.36,frontZ+.045);
  const front=housing(.935,2.315,frontZ);
  const center=new V(0,crossY,frontZ),rear=new V(0,crossY,-14.65);
  for(let i=0;i<front.length;i++){
    const j=(i+1)%front.length;
    face([back[i],back[j],edge[j],edge[i]]);
    face([edge[i],edge[j],front[j],front[i]]);
    face([center,front[i],front[j]]);
    face([rear,back[j],back[i]]);
  }

  function block(x,X,z,Z,y,Y,tone=1,dx=0,dz=0){
    const base=[new V(x,y,z),new V(X,y,z),new V(X,y,Z),new V(x,y,Z)];
    prism(base,Y,tone,dx,dz);
  }
  function prism(base,Y,tone=1,dx=0,dz=0){
    const top=base.map(p=>new V(p.x+dx,Y,p.z+dz));
    // One flat 35 mm cut per edge. Join adjacent cuts with a triangular
    // corner, retaining the original planes and the batter of each pier.
    if(batch===near||batch===far||pavement.has(batch)){
      const cut=.035;
      function cap(points,sign){
        const inner=[],rim=[];
        for(let i=0;i<4;i++){
          const p=points[i];
          const a=points[(i+3)%4].subtract(p).normalize().scale(cut);
          const b=points[(i+1)%4].subtract(p).normalize().scale(cut);
          const lift=new V(dx,Y-base[0].y,dz).scale(sign*cut/(Y-base[0].y));
          inner.push(p.add(a).add(b));
          rim.push(p.add(a).add(lift),p.add(b).add(lift));
        }
        const emit=q=>face(sign>0?q:q.reverse(),tone);
        emit(inner.slice());
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          emit([rim[2*i],rim[2*i+1],inner[i]]);
          emit([rim[2*i+1],rim[2*j],inner[j],inner[i]]);
        }
        return rim;
      }
      const low=cap(base,1),high=cap(top,-1);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face([low[i],high[i],high[j],low[j]],tone);
      }
      return;
    }
    face(base,tone);
    for(let i=0;i<base.length;i++){
      const j=(i+1)%base.length;
      face([base[i],top[i],top[j],base[j]],tone);
    }
    face(top.reverse(),tone);
  }

  // East parkade. A continuous helical deck and raised outer parapet
  // wind around a drum. Unroll each curved wall by its actual chord length.
  const axisX=28,count=36, turn=2*Math.PI/count, rise=4.8, dy=rise/count;
  function ring(i,r,y){
    return new V(axisX+r*Math.cos(i*turn),y,-27+r*Math.sin(i*turn));
  }
  function arc(i,r,y,Y,dy,tone,inward=false){
    const q=[ring(i,r,y),ring(i,r,Y),ring(i+1,r,Y+dy),ring(i+1,r,y+dy)];
    const length=2*r*Math.sin(turn/2);
    const angle=(i+.5)*turn;
    const origin=axisX*Math.sin(angle)+27*Math.cos(angle);
    face(inward?q.reverse():q,tone,(inward?1:-1)*((i+.5)*length+origin));
  }
  // A continuous footing ties the new setback to the underside of the walk.
  block(14.85,axisX+11.4,-37.55,-16.6,-2.25,-.62,.83);
  // Set the retaining wall back from the parapet. Its top follows the
  // underside of the first turn instead of cutting through the outer skin.
  for(let i=0;i<count;i++)arc(i,9.82,-2,2.68+i*dy,dy,.86);
  face([ring(0,9.82,2.64),ring(0,9.82,2.68+rise),
    ring(0,5.96,2.68+rise),ring(0,5.96,2.64)]);
  // Three radial piers pass through the parapets and seat in the final deck.
  for(const i of [13,18,23]){
    const a=i*turn,c=Math.cos(a),s=Math.sin(a);
    const foot=[[8.96,-.64],[10.42,-.64],[10.42,.64],[8.96,.64]]
      .map(([r,t])=>new V(axisX+r*c-t*s,-2,-27+r*s+t*c));
    prism(foot,3.4+4*rise+i*dy-.32);
  }
  // Central bearing and stepped penthouse.
  for(const [r,y,Y,tone] of [[6,-2,29,.59],[5,29,31,.9]]){
    for(let i=0;i<count;i++)arc(i,r,y,Y,0,tone);
    face(Array.from({length:count},(_,i)=>ring(-i,r,Y)),tone);
  }
  // Landings step into the east return at the end of each turn.
  for(let j=0;j<5;j++){
    const y=3.4+j*rise;
    block(axisX+5,axisX+11,-30,-26,y-.76,y+.18,.85);
    block(axisX+8,axisX+11,-30,-29,y+.18,y+1.64);
  }
  const end=count*5;
  for(let i=0;i<end;i++){
    const y=3.4+i*dy;
    arc(i,10,y-.725,y+1.605,dy,1);
    for(const sign of [-1,1]){
      const h=y+(sign>0?1.64:-.76);
      const lip=[ring(i,10,h-sign*.035),ring(i,9.965,h),
        ring(i+1,9.965,h+dy),ring(i+1,10,h+dy-sign*.035)];
      face(sign>0?lip:lip.reverse());
    }
    arc(i,9.12,y,y+1.64,dy,.85,true);
    // Split the twisted deck into planar triangles for true-scale UVs.
    for(const [r,R,h] of [[5.96,9.12,y],[9.12,9.965,y+1.64],[5.96,9.965,y-.76]]){
      const a=ring(i,r,h), b=ring(i+1,r,h+dy), c=ring(i+1,R,h+dy), d=ring(i,R,h);
      if(h<y){face([a,c,b]);face([a,d,c])}
      else{face([a,b,c]);face([a,c,d])}
    }
  }
  for(const i of [0,end]){
    const y=3.4+i*dy;
    for(const [r,R,h,H] of [[5.96,10,y-.76,y],[9.12,10,y,y+1.64]]){
      const q=[ring(i,r,h),ring(i,R,h),ring(i,R,H),ring(i,r,H)];
      face(i?q:q.reverse());
    }
  }

  // Local depth increases toward the courtyard. Broad rakers carry the
  // outside piers, leaving a recessed service bay between them.
  function tower(x,z,side,width,height,cornerInset=0){
    const w=width/2;
    function slab(l,r,b,f,y,Y,tone=1,retreat=0){
      const point=(u,d)=>side?new V(x+side*d,y,z-side*u):new V(x+u,y,z+d);
      prism([point(l,b),point(r,b),point(r,f),point(l,f)],Y,tone,
        -side*retreat,side?0:-retreat);
    }
    const crown=height-12;
    // The east return is an exposed end wall, continuous with the piers.
    const eastReturn=side<0;
    const leftEntrance=side===1 && z===-27;
    batch=near;
    if(leftEntrance)slab(-w,w,-12,0,-2,3.6);
    batch=eastReturn?near:recess;
    slab(-w+cornerInset,w,-12,0,leftEntrance?3.6:-2,crown,eastReturn?1:.65);
    batch=near;
    for(const l of [-w,w-2.4]){
      slab(l,l+2.4,-3,5.9,-1,6,1,4.4);
      slab(l-.14,l+2.54,-1,1.5,crown-3,crown,1,-1.65);
      slab(l,l+2.4,-1,1.5,6,height-3);
    }
    slab(-w+2.4,w-2.4,0,1,3.6,5.8);
    const bays=Math.round((width-4.8)/2);
    for(let i=1;i<bays;i++){
      const u=(i/bays-.5)*(width-4.8);
      slab(u-.46,u+.46,0,1.22,5.8,crown-1.8);
      slab(u-.46,u+.46,-1.2,1.22,crown-1.8,crown,1,-1.13);
    }
    for(let h=9;h<crown-1;h+=4)slab(2.4-w,w-2.4,0,.32,h,h+.48,.69);
    for(let i=0;i<3;i++){
      const y=crown+3*i,d=2.35-.52*i;
      slab(-w,w,-12,d,y,y+2.05);
      slab(-w,w,-12,-.55,y+2.05,y+3,.42);
    }
    slab(-w,w,-12,.6,height-3,height);
    slab(1.6-w,w-1.6,-11,-1,height,height+4.5,.91);
  }
  tower(-20,-27,1,18,30);
  tower(-20,-10,1,16,39);
  // Keep the east tower, rear rakers and skyline blocks outside the
  // spiral envelope (x 18..38, z -37..-17), including the landing at x 39.
  // Set the east end wall behind the corner pier and raker at Z = -16.
  tower(20,-8,-1,16,33,.12);
  for(const [x,h] of [[-20,32],[0,40],[20,29]])tower(x,x===20?-45:-44,0,20,h);
  batch=far;
  for(const s of [-1,1]){
    const x=s>0?axisX+17:-34;
    block(x-5,x+5,-55,7,-2,25,.8);
    block(x-4,x+4,-38,-16,25,44-s*3);
    block(x-5,x+5,-15,5,25,38+s*4);
    block(s*22-9,s*22+9,-3,7,-2,24);
  }
  block(-39,39,6,12,-2,11);
  block(-39,39,-58,-54,-2,34);

  // The crosswalk is two shallow risers above the road. Split the
  // approach into non-overlapping treads so collision follows each finish.
  function tread(w,z,Z,h){
    block(-w,w,z,Z,-.88,h,.89);
    g.bounds.walk.push([-w,z,-.88,w,Z,h]);
  }
  batch=road;
  tread(4,-36.9,-30.6,-.675);
  tread(4,-30.6,-30,-.58);
  batch=plaza;
  tread(15,-30,-24,-.48);
  batch=steps;
  tread(4,-24,-23.4,-.58);
  tread(4,-23.4,-19,-.675);
  batch=near;
  g.bollardLights=[];
  function bollard(x,z,grade,receiver){
    block(x-.21,x+.21,z-.21,z+.21,grade-.095,grade+.795);
    batch=lamp;
    block(x-.19,x+.19,z-.19,z+.19,grade+.795,grade+.895);
    batch=near;
    block(x-.21,x+.21,z-.21,z+.21,grade+.895,grade+1.015);
    g.bounds.solid.push([x-.21,z-.21,-1,x+.21,z+.21,grade+1.015]);
    const light=new B.PointLight("Courtyard bollard",new V(x,grade+.845,z),g.scene);
    light.diffuse.set(.68,.88,1);
    light.specular.setAll(0);
    light.range=1.65;
    pavement.get(receiver).push(light);
    g.bollardLights.push(light);
  }
  for(const s of [-1,1]){
    function guard(a,b,z,Z,h){
      const x=s>0?a:-b,X=s>0?b:-a;
      block(x,X,z,Z,-.9,h);
      block(x-.07,X+.07,z-.07,Z+.07,h,h+.16);
      batch=snow;
      block(x-.04,X+.04,z-.04,Z+.04,h+.16,h+.205);
      batch=near;
      g.bounds.solid.push([x-.07,z-.07,-1,X+.07,Z+.07,h+.21]);
    }
    guard(4,4.65,-37,-30.2,.08);
    guard(4.65,15,-30.9,-30.2,.08);
    guard(4,4.65,-23.8,-19,-.14);
    guard(4.65,15,-23.8,-23.1,-.14);
    guard(3.96,4.84,-30.55,-29.71,.32);
    guard(3.96,4.84,-24.29,-23.45,.15);
    guard(3.98,5.12,-19.65,-19,.04);
    bollard(s*3.18,-31.5,-.675,road);
    bollard(s*3.18,-20.65,-.675,steps);
    bollard(s*6.6,-29,-.48,plaza);
    bollard(s*6.6,-24.45,-.48,plaza);
    // Recessed snow beds with a second retaining ledge at the flank.
    for(const [z,Z] of [[-36.9,-31],[-23,-19.1]]){
      guard(8,8.65,z,Z,.38);
      guard(8.65,14,z,z+.6,.36);
      guard(8.65,14,Z-.6,Z,.36);
      guard(14,14.65,z,Z,.38);
      batch=snow;
      block(s>0?8.65:-14,s>0?14:-8.65,z+.6,Z-.6,-.84,.29);
      batch=near;
      g.bounds.solid.push([s>0?8:-14.65,z,-1,s>0?14.65:-8,Z,.59]);
    }
  }

  // Fixed shear leaves in a deep concrete reveal, with a flush soffit light.
  g.sideDoors=[];
  for(const s of [-1,1]){
    const z=-27;
    function panel(l,r,b,f,y,Y,tone=1){
      block(s>0?b:-f,s>0?f:-b,z+l,z+r,y,Y,tone);
    }
    batch=near;
    // Leave a 580 mm reveal between the east bay and the nearest ramp pier.
    panel(-2.7,2.7,15.5,s>0?17:20,-1,3.34,.78);
    // A single 140 mm step from the crosswalk, including walkable support.
    panel(-2.86,2.86,13.54,15.49,-.96,-.34,.93);
    g.bounds.walk.push([s>0?13.54:-15.49,z-2.86,-.96,s>0?15.49:-13.54,z+2.86,-.34]);
    panel(-2.8,2.8,13.98,15.5,2.48,3.34);
    for(const l of [-2.7,1.72])panel(l,l+.98,14.24,15.5,-1,2.48);
    batch=recess;
    panel(-1.72,1.72,15.08,15.5,-.72,2.48);
    panel(-1.51,1.51,14.15,14.96,2.40,2.49);
    batch=near;
    for(const l of [-1.67,.018])
      panel(l,l+1.652,14.89,15.08,-.58,2.39,.92);
    batch=lamp;
    panel(-1.43,1.43,14.20,14.91,2.37,2.40);
    g.bounds.solid.push([s>0?14.78:-20,z-2.7,-1,s>0?20:-14.78,z+2.7,3.34]);
    for(const l of [-2.7,1.72])
      g.bounds.solid.push([s>0?14.24:-15,z+l,-1,s>0?15:-14.24,z+l+.98,2.48]);
    g.sideDoors.push({x:s*14.89,z});
  }

  // Continuous windpack across the road. The toe extends below grade
  // and the high ridge disappears into the south wall.
  batch=snow;
  const toe=data.site.spawn.exterior[2]-2;
  g.bounds.solid.push([-20,-45,-2,20,toe,8]);
  let previous;
  for(let i=0;i<=20;i++){
    const x=2*i-20,wave=Math.sin(i*1.72),peak=4+1.3*wave+1.7*Math.cos(i*.65);
    const row=[new V(x,-.98,toe+.35*wave),new V(x,.48+.4*wave,toe-1),
      new V(x,peak*.68,toe-3+.45*wave),new V(x,peak,-42),new V(x,peak+.6,-45)];
    if(previous)for(let k=0;k<row.length-1;k++){
      face([previous[k],row[k],row[k+1]]);
      face([previous[k],row[k+1],previous[k+1]]);
    }
    previous=row;
  }
  // Fallen wall sections embedded at different angles in the drift.
  for(const [x,z,w,y,angle] of [[-11,-39.5,5,1.6,.52],[-5,-38.8,4,1.1,-.67],
    [0,-39.7,6,2,.44],[4,-38.4,3,.65,-.36],[10,-39.5,6,1.6,-.48]]){
    const c=Math.cos(angle),s=Math.sin(angle);
    const local=(u,h,d)=>new V(x+u*c-h*s,y+u*s+h*c,z+d);
    function layer(h){
      return [[-w/2,-1],[w/2,-1],[w/2,1],[-w/2,1]].map(([u,d])=>
        local(u,h,d));
    }
    const bottom=layer(-.82),top=layer(.56),cap=layer(.68);
    batch=near;
    const along=new V(c,s,0), depth=new V(0,0,1), height=new V(-s,c,0);
    face(bottom,.76,0,{u:along,v:depth});
    // Unwrap the perimeter in metres, keeping board courses level in slab space.
    let run=0;
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      batch=near;
      const u=[along,depth,along.scale(-1),depth.scale(-1)][i];
      face([bottom[i],top[i],top[j],bottom[j]],1,run-V.Dot(bottom[i],u),{u,v:height});
      run+=i%2?2:w;
      batch=snow;
      face([top[i],cap[i],cap[j],top[j]]);
    }
    face(cap.reverse());

    // Four-sided bars share a ring at the bend and start inside the raised end.
    batch=iron;
    const endSign=Math.sign(angle);
    function ringAt(distance,h,d){
      return [[-.025,0],[0,.025],[.025,0],[0,-.025]].map(([dh,dd])=>
        local(endSign*(w/2+distance),h+dh,d+dd*endSign));
    }
    for(const [d,h,length,bend] of [[-.72,.31,.93,.19],[-.29,-.22,.65,-.16],
      [.18,.28,1.16,-.29],[.69,.06,.77,.24]]){
      const root=ringAt(-.06,h,d), elbow=ringAt(length*.55,h,d);
      const tip=ringAt(length,h+bend,d+.16*Math.sin(x+4*d));
      for(const [a,b] of [[root,elbow],[elbow,tip]]){
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          face([a[i],b[i],b[j],a[j]],.42);
        }
      }
      face(tip.reverse(),.42);
    }
  }

  const finish=TEX.districtFinishes(g),lit=[];
  // Batch the feet and tapered heads separately from their glowing glass.
  finish.casing=new B.StandardMaterial("Floodlight enamel",g.scene);
  finish.casing.diffuseColor.set(.09,.11,.14);
  finish.casing.specularColor.setAll(0);
  finish.casing.emissiveColor.set(.014,.019,.026);
  const moving=new Map([[casing,{data:casing}]]);
  for(const {name,lens,haze} of tiers){
    for(const data of [lens,haze])moving.set(data,{data});
    finish[name+"Lens"]=finish.lamp.clone(name+" floodlight glass");
    const mist=finish[name+"Haze"]=new B.StandardMaterial(name+" floodlight haze",g.scene);
    mist.disableLighting=true;
    mist.emissiveColor.set(.72,.88,1);
    mist.alphaMode=B.Engine.ALPHA_ADD;
    mist.disableDepthWrite=true;
  }
  g.facadeLights=[];
  const [west,east]=g.facadeWings.map(wall=>wall.getBoundingInfo().boundingBox);
  const centerX=(west.minimumWorld.x+east.maximumWorld.x)/2;
  for(const [index,wall] of g.facadeWings.entries()){
    const side=index*2-1;
    wall.material.maxSimultaneousLights=11;
    // Each slot represents a mirrored pair. The middle pair can stand alone.
    function uplight(offset,y,z,pitch,middle=false){
      const x=centerX+side*offset,upper=y>5;
      const {name,lens,haze,fixtures}=tiers[upper?1:0];
      const axis=new V(0,1,pitch).normalize();
      const right=V.Cross(axis,new V(0,0,1)).normalize(),across=V.Cross(axis,right);
      const pivot=new V(x,y+.16,z);
      function rim(depth,w,h){
        return [[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>
          pivot.add(axis.scale(depth)).add(right.scale(u)).add(across.scale(v)));
      }
      const foot=casing.positions.length;
      batch=casing;
      block(x-.18,x+.18,z-.14,z+.14,y-(upper ? .17 : .08),y+.08);
      const head=casing.positions.length;
      const glass=lens.positions.length;
      const rear=rim(-.105,.136,.085),lip=rim(.085,.19,.125);
      face([...rear].reverse());
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([rear[i],rear[j],lip[j],lip[i]]);
      }
      face(lip);
      batch=lens;
      face(rim(.091,.145,.078));

      // Babylon takes a full cone angle. StandardMaterial uses cosine
      // exponent falloff, so taper the light before the outer cutoff.
      const cone=outdoorLighting[name+"Angle"];
      const spot=new B.SpotLight("Facade uplight "+x,pivot.add(axis.scale(.10)),
        axis,cone,upper?32:26,g.scene);
      spot.range=upper?7.5:4.5;
      spot.diffuse=B.Color3.FromHexString(upper?"#cbe6f5":"#d8eef8");
      spot.specular.setAll(0);
      spot.includedOnlyMeshes=[wall];
      g.facadeLights.push(spot);
      // An open hexagonal sleeve fades from the lens into the wall.
      // Keep depth testing so projecting ribs cut off the haze.
      const start=haze.positions.length/3,length=upper?2.6:1.25;
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        const radial=right.scale(Math.cos(a)).add(across.scale(Math.sin(a)));
        for(const distance of [0,length]){
          const point=spot.position.add(axis.scale(distance)).add(radial.scale(.07+.32*distance));
          haze.positions.push(point.x,point.y,point.z);
          haze.normals.push(radial.x,radial.y,radial.z);
          haze.colors.push(1,1,1,distance===0?1:0);
        }
        const j=start+2*i,k=start+2*((i+1)%6);
        haze.indices.push(j,j+1,k,k,j+1,k+1);
      }
      fixtures.push({spot,side,offset,middle,axis,pivot,foot,head,end:casing.positions.length,
        glass,glassEnd:lens.positions.length,length,beam:start*3,beamEnd:haze.positions.length});
    }
    // Longer upper feet span the uneven snow caps on both wings.
    uplight(8.88,.73,-18.12,.86);
    uplight(13.96,.73,-18.55,.72);
    uplight(7.82,5.81,-15.54,.27);
    uplight(12.16,5.81,-14.03,.27);
    uplight(11.42,.73,-18.335,.79,true);
    uplight(9.99,5.81,-14.785,.27,true);
  }
  for(const [name,data] of Object.entries(batches)){
    const mesh=new B.Mesh("approach_district_"+name,g.scene);
    const dynamic=moving.get(data);
    data.applyToMesh(mesh,!!dynamic);
    if(dynamic){
      dynamic.mesh=mesh;
      dynamic.positions=data.positions.slice();
      dynamic.normals=data.normals.slice();
    }
    if(tiers.some(tier=>tier.haze===data))mesh.hasVertexAlpha=true;
    if(pavement.has(data)){
      // Keep the two service lights on the crosswalk and budget only
      // the nearby posts alongside the three general outdoor lights.
      const lights=pavement.get(data);
      mesh.material=finish.near.clone(name);
      mesh.material.customShaderNameResolve=finish.near.customShaderNameResolve;
      mesh.material.maxSimultaneousLights=3+lights.length+(data===plaza?2:0);
      if(data===plaza)lit.push(mesh);
      for(const light of lights)light.includedOnlyMeshes=[mesh];
    }else mesh.material=finish[name];
    if(data===near||data===iron)lit.push(mesh);
    mesh.layerMask=1;
    mesh.isPickable=false;
    mesh.freezeWorldMatrix();
    g.streetMeshes.push(mesh);
  }
  // Work from the original vertices on every edit so resets never accumulate drift.
  function poseTier({name,lens,haze,fixtures},cfg){
    const count=cfg[name+"Count"],intensity=cfg[name+"Intensity"];
    const height=cfg[name+"Height"],spread=cfg[name+"Spread"];
    const tilt=cfg[name+"Tilt"],roll=cfg[name+"Roll"],cone=cfg[name+"Angle"];
    finish[name+"Haze"].alpha=.012*intensity;
    finish[name+"Lens"].emissiveColor.set(1.12,1.46,1.6).scaleInPlace(Math.sqrt(intensity/3));
    // Keep the original stylized sleeve width at the original authored angles.
    const slope=.32*Math.tan(cone/2)/Math.tan(name==="top"?.46:.51);
    // Pitch first, then rotate around world Z so roll preserves the wallward component.
    // The slider specifies the left wing's roll. Reflection reverses its sine.
    const zAngle=roll*Math.PI/180,cz=Math.cos(zAngle),leftSin=Math.sin(zAngle);
    const angle=tilt*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    function rotate({data,positions,normals},first,end,pivot,dx,sz){
      const p=data.positions,n=data.normals;
      for(let i=first;i<end;i+=3){
        const x=p[i]-pivot.x,y=p[i+1]-pivot.y,z=p[i+2]-pivot.z;
        const pitchedY=c*y-s*z,normalY=c*n[i+1]-s*n[i+2];
        positions[i]=pivot.x+dx+cz*x-sz*pitchedY;
        positions[i+1]=pivot.y+height+sz*x+cz*pitchedY;
        positions[i+2]=pivot.z+s*y+c*z;
        normals[i]=cz*n[i]-sz*normalY;
        normals[i+1]=sz*n[i]+cz*normalY;
        normals[i+2]=s*n[i+1]+c*n[i+2];
      }
    }
    const body=moving.get(casing);
    for(const f of fixtures){
      const {spot,axis,pivot}=f;
      spot.intensity=intensity;
      spot.angle=cone;
      spot.innerAngle=cone*.3;
      const enabled=f.middle ? count===2||count===6 : count>=4;
      spot.setEnabled(enabled);
      if(!enabled){
        // Collapse unused triangles in the shared batches. Source vertices stay intact.
        body.positions.fill(0,f.foot,f.end);
        moving.get(lens).positions.fill(0,f.glass,f.glassEnd);
        moving.get(haze).positions.fill(0,f.beam,f.beamEnd);
        continue;
      }
      const x=centerX+f.side*f.offset*spread,dx=x-pivot.x;
      const sz=-f.side*leftSin;
      // Keep mounting feet level while the head pitches about its hinge.
      for(let i=f.foot;i<f.head;i+=3){
        body.positions[i]=casing.positions[i]+dx;
        body.positions[i+1]=casing.positions[i+1]+height;
        body.positions[i+2]=casing.positions[i+2];
      }
      rotate(body,f.head,f.end,pivot,dx,sz);
      rotate(moving.get(lens),f.glass,f.glassEnd,pivot,dx,sz);
      const pitchedY=c*axis.y-s*axis.z;
      const dir=new V(-sz*pitchedY,cz*pitchedY,s*axis.y+c*axis.z);
      spot.direction=dir;
      spot.position=new V(x,pivot.y+height,pivot.z).add(dir.scale(.10));
      // Expand only the far ring along the rotated radial normals.
      const beam=moving.get(haze);
      rotate(beam,f.beam,f.beamEnd,pivot,dx,sz);
      const extra=f.length*(slope-.32);
      for(let i=f.beam+3;i<f.beamEnd;i+=6){
        for(let j=i;j<i+3;j++)beam.positions[j]+=beam.normals[j]*extra;
      }
    }
  }
  g.poseFacade=(cfg,key)=>{
    for(const tier of tiers){
      if(!key||key.startsWith(tier.name))poseTier(tier,cfg);
    }
    for(const {mesh,positions,normals} of moving.values()){
      mesh.updateVerticesData(B.VertexBuffer.PositionKind,positions,true);
      mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals);
    }
  };
  for(const {x,z} of g.sideDoors){
    const s=Math.sign(x);
    const light=new B.SpotLight("Service recess",new V(s*14.32,2.32,z),
      new V(s*.47,-1,0).normalize(),1.62,2,g.scene);
    light.includedOnlyMeshes=lit;
    light.diffuse.set(.82,.9,.97);
    light.specular.setAll(0);
    g.sideLights.push(light);
    light.range=3.6;
  }
}
