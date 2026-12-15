// Static courtyard scenery in game coordinates (Y up). Material batches share
// the court fog shader and stay outside the hospital shadow map.
function buildDistrict(g){
  const near=new B.VertexData(), far=new B.VertexData();
  const snow=new B.VertexData(), iron=new B.VertexData(), recess=new B.VertexData();
  const lamp=new B.VertexData();
  const batches={near,far,snow,iron,recess,lamp};
  for(const batch of Object.values(batches)){
    batch.positions=[];batch.indices=[];batch.normals=[];batch.uvs=[];batch.colors=[];
  }
  let batch=near;
  const up=new V(0,1,0), east=new V(1,0,0);
  // Project onto an orthonormal frame in the face plane. The second axis
  // follows the slope of a raker, so its formwork retains true metre spacing.
  function face(points,tone=1,offset=0){
    const [a,b,c]=points, n=V.Cross(b.subtract(a),c.subtract(a)).normalize();
    const wall=Math.abs(n.y)<.99;
    const u=wall?V.Cross(up,n).normalize():east.subtract(n.scale(n.x)).normalize();
    const v=V.Cross(n,u), start=batch.positions.length/3;
    const shade=tone*(n.y<-.5?.58:1);
    for(const p of points){
      batch.positions.push(p.x,p.y,p.z);
      batch.normals.push(n.x,n.y,n.z);
      batch.uvs.push((V.Dot(p,u)+offset)/TEX.formwork,-V.Dot(p,v)/TEX.formwork);
      batch.colors.push(shade,shade,shade,1);
    }
    // Babylon uses clockwise front faces in the left-handed court.
    for(let i=2;i<points.length;i++)batch.indices.push(start,start+i,start+i-1);
  }
  function block(x,X,z,Z,y,Y,tone=1,dx=0,dz=0){
    const base=[new V(x,y,z),new V(X,y,z),new V(X,y,Z),new V(x,y,Z)];
    prism(base,Y,tone,dx,dz);
  }
  function prism(base,Y,tone=1,dx=0,dz=0){
    const top=base.map(p=>new V(p.x+dx,Y,p.z+dz));
    // One flat 35 mm cut per edge. Join adjacent cuts with a triangular
    // corner, retaining the original planes and the batter of each pier.
    if(batch===near||batch===far){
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
  const count=36, turn=2*Math.PI/count, rise=4.8, dy=rise/count;
  function ring(i,r,y){
    return new V(26+r*Math.cos(i*turn),y,-27+r*Math.sin(i*turn));
  }
  function arc(i,r,y,Y,dy,tone,inward=false){
    const q=[ring(i,r,y),ring(i,r,Y),ring(i+1,r,Y+dy),ring(i+1,r,y+dy)];
    const length=2*r*Math.sin(turn/2);
    const angle=(i+.5)*turn;
    const origin=26*Math.sin(angle)+27*Math.cos(angle);
    face(inward?q.reverse():q,tone,(inward?1:-1)*((i+.5)*length+origin));
  }
  // Solid plinth, central bearing and stepped penthouse.
  for(const [r,y,Y,tone] of [[10,-2,3.4,.86],[6,3.4,29,.59],[5,29,31,.9]]){
    for(let i=0;i<count;i++)arc(i,r,y,Y,0,tone);
    face(Array.from({length:count},(_,i)=>ring(-i,r,Y)),tone);
  }
  // Landings step into the east return at the end of each turn.
  for(let j=0;j<5;j++){
    const y=3.4+j*rise;
    block(31,37,-30,-26,y-.76,y+.18,.85);
    block(34,37,-30,-29,y+.18,y+1.64);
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
  function tower(x,z,side,width,height){
    const w=width/2;
    function slab(l,r,b,f,y,Y,tone=1,retreat=0){
      const point=(u,d)=>side?new V(x+side*d,y,z-side*u):new V(x+u,y,z+d);
      prism([point(l,b),point(r,b),point(r,f),point(l,f)],Y,tone,
        -side*retreat,side?0:-retreat);
    }
    const crown=height-12;
    batch=recess;
    slab(-w,w,-12,0,-2,crown,.65);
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
  tower(20,-9,-1,16,33);
  for(const [x,h] of [[-20,32],[0,40],[20,29]])tower(x,-44,0,20,h);
  batch=far;
  for(const s of [-1,1]){
    const x=s*34;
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
  tread(4,-36.9,-30.6,-.675);
  tread(4,-30.6,-30,-.58);
  tread(15,-30,-24,-.48);
  tread(4,-24,-23.4,-.58);
  tread(4,-23.4,-19,-.675);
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
    // Paired concrete bollards mark the two ends of the central walk.
    for(const z of [-31.5,-20.65]){
      const x=s*3.18;
      block(x-.21,x+.21,z-.21,z+.21,-.77,.12);
      batch=iron;
      block(x-.19,x+.19,z-.19,z+.19,.12,.22);
      batch=near;
      block(x-.21,x+.21,z-.21,z+.21,.22,.34);
      g.bounds.solid.push([x-.21,z-.21,-1,x+.21,z+.21,.34]);
    }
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

  // Reinforced double leaves, oxidized straps and a boxed central bolt.
  g.sideDoors=[];
  for(const s of [-1,1]){
    const z=-27;
    function panel(l,r,b,f,y,Y,tone=1){
      block(s>0?b:-f,s>0?f:-b,z+l,z+r,y,Y,tone);
    }
    batch=near;
    panel(-2.7,2.7,15.5,s>0?18:20,-1,3.34,.78);
    panel(-2.8,2.8,13.98,15.5,2.48,3.34);
    for(const l of [-2.7,1.72])panel(l,l+.98,14.24,15.5,-1,2.48);
    batch=iron;
    panel(-1.72,1.72,15.24,15.5,-1,2.48);
    for(const l of [-1.59,.055]){
      batch=near;
      panel(l,l+1.535,15.09,15.24,-.72,2.34,.63);
      batch=iron;
      for(const y of [-.36,1.62])panel(l,l+1.535,14.99,15.09,y,y+.31);
    }
    // Diagonal steel webs across the recessed concrete leaves.
    for(const l of [-1.59,.055])for(const dir of [-1,1]){
      const a=l+(dir>0?.06:1.31),d=dir>0?14.96:14.915;
      block(s>0?d:-15.09,s>0?15.09:-d,z+a,z+a+.17,-.05,1.64,.94,0,dir*1.25);
    }
    panel(-.83,.83,14.18,14.92,2.26,2.49);
    batch=lamp;
    panel(-.66,.66,14.21,14.78,2.19,2.26);
    batch=iron;
    panel(-.59,.59,14.89,15.09,.56,1.02);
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
    function layer(h){
      return [[-w/2,-1],[w/2,-1],[w/2,1],[-w/2,1]].map(([u,d])=>
        new V(x+u*c-h*s,y+u*s+h*c,z+d));
    }
    const bottom=layer(-.82),top=layer(.56),cap=layer(.68);
    batch=near;
    face(bottom,.76);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      batch=near;
      face([bottom[i],top[i],top[j],bottom[j]],.88);
      batch=snow;
      face([top[i],cap[i],cap[j],top[j]]);
    }
    face(cap.reverse());
  }

  const finish=TEX.districtFinishes(g),lit=[];
  for(const [name,data] of Object.entries(batches)){
    const mesh=new B.Mesh("approach_district_"+name,g.scene);
    data.applyToMesh(mesh);
    mesh.material=finish[name];
    if(data===near||data===iron)lit.push(mesh);
    mesh.layerMask=1;
    mesh.isPickable=false;
    mesh.freezeWorldMatrix();
    g.streetMeshes.push(mesh);
  }
  for(const {x,z} of g.sideDoors){
    const s=Math.sign(x);
    const light=new B.SpotLight("Service recess",new V(s*14.29,2.14,z),
      new V(s*.47,-1,0).normalize(),1.62,2,g.scene);
    light.includedOnlyMeshes=lit;
    light.diffuse.set(1,.78,.51);
    light.specular.setAll(0);
    light.intensity=.75;
    light.range=3.6;
  }
}
