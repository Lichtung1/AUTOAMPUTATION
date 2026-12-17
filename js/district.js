// Static courtyard scenery in game coordinates (Y up). Material batches share
// the court fog shader and stay outside the hospital shadow map.
async function buildDistrict(g){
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
  const signal=new B.VertexData(),rubber=new B.VertexData();
  const grate=new B.VertexData();
  const batches={shade:new B.VertexData(),grate,signal,rubber,casing,near,far,snow,iron,recess,lamp,road,plaza,steps};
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
    // A beveled edge can twist slightly. Unfold its fourth corner around
    // the shared diagonal so both triangles retain their true edge lengths.
    const {u,v}=frame??TEX.faceAxes(n), start=batch.positions.length/3;
    const shade=tone*(n.y<-.5?.58:1);
    const scale=batch===grate ? 1.35 : TEX.formwork;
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
      batch.uvs.push((V.Dot(mapped,u)+offset)/scale,-V.Dot(mapped,v)/scale);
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
    const serviceBay=side!==0 && z===-27;
    batch=near;
    if(serviceBay){
      // Keep both tower walls behind the annexes at |X| = 21.5.
      slab(-w,w,-12,-1.5,-2,3.6);
      for(const u of [-w,3.4])slab(u,u+w-3.4,-1.5,0,-2,3.6);
    }
    batch=recess;
    slab(-w,w,-12,0,serviceBay?3.6:-2,crown,.65);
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
  for(const side of [-1,1]){
    tower(-20*side,-27,side,18,30);
    tower(-20*side,-10,side,16,39);
  }
  for(const [x,h] of [[-20,32],[0,40],[20,32]])tower(x,-44,0,20,h);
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

  // The equipment trenches lead under the walls to three drain boxes.
  // Only the paving is cut. The original walk supports span the openings.
  const delays=[],runs=[],atlasWidth=256,grade=-.48,drainZ=-25.65;
  // UV1 wraps the rubber. UV2 samples distance along the shared pulse.
  signal.uvs2=[];
  function cableFace(points,tone,slot,u,U,v,V){
    face(points,tone);
    batch.uvs.splice(batch.uvs.length-8,8,u,v,U,v,U,V,u,V);
    if(batch===signal)for(let k=0;k<4;k++)batch.uvs2.push((slot+.5)/atlasWidth,.5);
  }
  // Match the four GLB strain reliefs to the recessed East tray. The buried
  // section enters the same drain as the exposed runs. Pulse UVs share a clock.
  for(const side of [-1,1]){
    const slots=Array.from({length:32},(_,i)=>delays.push(20.6+side*(11.5+i*.274))-1);
    for(let strand=0;strand<4;strand++){
      const offset=(strand-1.5)*.061;
      const terminal=[-1.1,-1.02,.47,.55][strand];
      const points=[];
      for(let k=0;k<=32;k++){
        const v=k/32;
        const x=11.5+7.65*clamp(v/.78,0,1);
        const y=-.70+.252*ease((x-13)/2.15);
        if(side===1){
          const bend=ease((v-.75)/.25);
          points.push(new V(x+offset*(1-bend),y,drainZ+offset+(-27-terminal-drainZ-offset)*bend));
        }else{
          const bend=ease((v-.78)/.22);
          points.push(new V(-x-.74*bend,y+.13*bend,drainZ+offset+.75*ease((x-12)/3)-1.7*bend));
        }
      }
      const rings=points.map((p,i)=>{
        const along=points[Math.min(i+1,32)].subtract(points[Math.max(i-1,0)]).normalize();
        const across=V.Cross(along,V.Up()).normalize(),up=V.Cross(across,along);
        return Array.from({length:16},(_,j)=>p.add(across.scale(.021*Math.cos(j*Math.PI/8))).add(up.scale(.021*Math.sin(j*Math.PI/8))));
      });
      for(let i=0;i<32;i++)for(let j=0;j<16;j++){
        const k=(j+1)%16;
        batch=j===3||j===4?signal:rubber;
        cableFace([rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],.95,slots[i],i/5,(i+1)/5,j/16,(j+1)/16);
      }
    }
  }
  const span=11.6;
  for(const x of [-span,0,span]){
    const z=drainZ;
    runs.push([x-.84,x+.84,z-.59,z+.59,grade]);
    batch=recess;
    block(x-.84,x+.84,z-.59,z+.59,grade-.21,grade-.15,.18);
    batch=grate;
    for(const s of [-1,1]){
      const edge=z+s*.54;
      block(x-.84,x+.84,edge-.05,edge+.05,grade-.15,grade,.67);
      const end=x+s*.79;
      block(end-.05,end+.05,z-.49,z+.49,grade-.15,grade,.7);
      for(const t of [-1,1]){
        batch=iron;
        const stud=x+t*.74;
        block(stud-.04,stud+.04,edge-.031,edge+.031,grade,grade+.009);
        batch=grate;
      }
    }
    // Heavy bearing bars and two recessed cross rails. Leave the end
    // bays open where the harness curls up from below the cover.
    for(const t of [-.31,.31])block(x-.74,x+.74,z+t-.02,z+t+.02,grade-.1,grade-.056,.52);
    for(let i=-7;i<=7;i++){
      if(Math.abs(i)>4&&Math.abs(x+i*.1)<span)continue;
      const d=x+i*.1;
      block(d-.021,d+.021,z-.49,z+.49,grade-.056,grade,i%4 ? .95 : 1.3);
    }
  }

  // Each run rises through two slots, settles under its own weight and
  // fans out between crimped ferrules. Keep all strands in the same batches.
  for(const left of [-span,0]){
    const count=88;
    const centers=[];
    for(let i=0;i<=count;i++){
      const t=i/count,x=left+.56+(span-1.12)*t;
      const sway=Math.sin(Math.PI*t)*(.36*Math.sin(t*7+left)+.16*Math.sin(t*13));
      centers.push(new V(x,grade,drainZ+sway));
    }
    const slots=centers.slice(1).map(p=>delays.push(20.6+p.x)-1);
    for(let strand=-2;strand<=2;strand++){
      const radius=[.081,.064,.046][Math.abs(strand)];
      // Ease the bundle into the drain instead of folding a horizontal
      // section through a right angle. Each jacket has its own bend radius.
      const path=centers.map((p,i)=>{
        const t=i/count,d=Math.min(i,count-i),loose=Math.sin(t*Math.PI)**2;
        const offset=strand*(.148+loose*(.048+.035*Math.sin(11*t+left)));
        const slack=.038*Math.sin(12*t+strand*1.4)*loose+
          (strand===-2 ? -.22*loose*Math.sin(t*6+left)**2 : 0);
        const lift=(.14+.034*strand)*Math.exp(-((d-3.2)**2)/8);
        const y=grade+radius+lift-.29*Math.exp(-d*d*.44);
        return new V(p.x,y,p.z+offset+slack);
      });
      const length=[.39*strand];
      const rings=path.map((center,i)=>{
        if(i)length.push(length[i-1]+V.Distance(center,path[i-1]));
        const axis=path[Math.min(count,i+1)].subtract(path[Math.max(0,i-1)]).normalize();
        const across=V.Cross(axis,V.Up()).normalize(),up=V.Cross(across,axis);
        const band=[8,9,43,44,79,80].includes(i);
        const r=radius+(band ? .009 : 0);
        return Array.from({length:12},(_,j)=>{
          const a=j*Math.PI/6;
          return center.add(across.scale(r*Math.cos(a))).add(up.scale(r*Math.sin(a)));
        });
      });
      for(let i=0;i<count;i++){
        const collar=[8,43,79].includes(i);
        for(let j=0;j<12;j++){
          const k=(j+1)%12;
          const points=[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]];
          if(collar){
            batch=strand===0?iron:grate;
            face(points,.73);
            continue;
          }
          batch=Math.abs(strand)<=1&&j===(strand>0?3:2)?signal:rubber;
          const tone=[.53,.88,1.12,1,.78,.49,.33,.24,.2,.2,.24,.33][j];
          cableFace(points,tone,slots[i],length[i]/1.6,length[i+1]/1.6,j/12,(j+1)/12);
        }
        if(i<3||i>=count-3)continue;
        // Narrow contact shade under each jacket, fading out at the edges.
        batch=batches.shade;
        function shadow(k,s){
          const p=path[k];
          return new V(p.x,grade+.003,p.z+s*radius*1.65);
        }
        for(const s of [-1,0]){
          const first=batch.colors.length;
          face([shadow(i,s),shadow(i+1,s),shadow(i+1,s+1),shadow(i,s+1)]);
          for(let k=0;k<4;k++)batch.colors[first+4*k+3]=s+(k>>1)===0 ? .8 : 0;
        }
      }
    }
  }
  if(delays.length>atlasWidth)throw Error("Cable atlas overflow");
  function pave(x,X,z,Z,h,i=0){
    if(X-x<.001||Z-z<.001)return;
    for(;i<runs.length;i++){
      const [l,r,b,t,y]=runs[i];
      if(y!==h||r<=x||l>=X||t<=z||b>=Z)continue;
      pave(x,X,z,b,h,i+1);
      pave(x,X,t,Z,h,i+1);
      pave(x,l,Math.max(b,z),Math.min(t,Z),h,i+1);
      pave(r,X,Math.max(b,z),Math.min(t,Z),h,i+1);
      return;
    }
    block(x,X,z,Z,-.88,h,.89);
  }
  // The crosswalk is two shallow risers above the road. Split the
  // approach into non-overlapping treads so collision follows each finish.
  function tread(w,z,Z,h){
    pave(-w,w,z,Z,h);
    g.bounds.walk.push([-w,z,-.88,w,Z,h]);
  }
  batch=road;
  tread(4,-36.9,-30.6,-.675);
  tread(4,-30.6,-30,-.58);
  batch=plaza;
  tread(15,-30,-24,-.48);
  // Inset West paving strips cross both 35 mm bevels. Keep the tops
  // 1 cm below the plaza so the overlapping faces never share a plane.
  for(const [z,Z] of [[-30.3,-29.9],[-24.1,-23.7]]){
    block(-15.04,-4.4,z,Z,-.84,-.49,.89);
    g.bounds.walk.push([-15.04,z,-.84,-4.4,Z,-.49]);
  }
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
    // Both annexes have pilasters at |X| = 14.07. Allow 7 cm for the cap and 5 cm clear.
    const end=13.95;
    guard(4.65,end,-30.9,-30.2,.08);
    guard(4,4.65,-23.8,-19,-.14);
    guard(4.65,end,-23.8,-23.1,-.14);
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

  // Open service portals. The room shell and equipment share courtyard coordinates.
  for(const s of [-1,1]){
    batch=near;
    const l=s>0?13.54:-15,r=s>0?15:-13.54;
    block(l,r,-29.86,-24.14,-.96,-.34,.93);
    g.bounds.walk.push([l,-29.86,-.96,r,-24.14,-.34]);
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

  const finish=TEX.districtFinishes(g);
  // Batch the feet and tapered heads separately from their glowing glass.
  finish.shade=new B.StandardMaterial("Jacket contact",g.scene);
  finish.shade.disableLighting=true;
  finish.shade.diffuseColor.setAll(0);
  finish.shade.specularColor.setAll(0);
  finish.rubber=new B.StandardMaterial("Cable jackets",g.scene);
  finish.signal=new B.StandardMaterial("Feed insulation",g.scene);
  const jacket=TEX.cableJacket(g.scene);
  for(const mat of [finish.rubber,finish.signal]){
    mat.diffuseTexture=jacket;
    mat.diffuseColor.set(.72,.76,.82);
    mat.emissiveColor.set(.43,.46,.51);
    mat.specularColor.set(.08,.085,.095);
    mat.customShaderNameResolve=finish.near.customShaderNameResolve;
  }
  const atlas=finish.signal.emissiveTexture=new B.DynamicTexture("Tungsten feed",
    {width:atlasWidth,height:1},g.scene,false,B.Texture.NEAREST_SAMPLINGMODE);
  atlas.coordinatesIndex=1;
  atlas.level=2.55;
  atlas.getContext().fillRect(0,0,atlasWidth,1);
  atlas.update(false);
  g.circulation=circulation(g,delays,atlas);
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
  let grateMesh;
  for(const [name,data] of Object.entries(batches)){
    const mesh=new B.Mesh("approach_district_"+name,g.scene);
    const dynamic=moving.get(data);
    data.applyToMesh(mesh,!!dynamic);
    if(dynamic){
      dynamic.mesh=mesh;
      dynamic.positions=data.positions.slice();
      dynamic.normals=data.normals.slice();
    }
    if(data===batches.shade||tiers.some(tier=>tier.haze===data))mesh.hasVertexAlpha=true;
    if(pavement.has(data)){
      // Budget nearby posts alongside the three general outdoor lights.
      const lights=pavement.get(data);
      mesh.material=finish.near.clone(name);
      mesh.material.customShaderNameResolve=finish.near.customShaderNameResolve;
      mesh.material.maxSimultaneousLights=3+lights.length;
      for(const light of lights)light.includedOnlyMeshes=[mesh];
    }else if(data===grate)grateMesh=mesh;
    else mesh.material=finish[name];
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
  g.annexes=[];
  for(const side of [-1,1]){
    const monitor=side<0?await loadCourtModel("models/crt_monitor.glb",g.scene):null;
    const bay=await loadCourtModel(side>0?"models/east_room.glb":"models/west_room.glb",g.scene);
    g.annexes.push(await buildAnnex(g,side,finish.near,monitor,bay));
  }
  // Compensate for the missing pendant and bay fill in the open court.
  const zinc=g.annexes[0].zinc;
  const lid=grateMesh.material=zinc.clone("Courtyard zinc",false);
  lid.customShaderNameResolve=zinc.customShaderNameResolve;
  lid.emissiveColor.set(.45,.46,.48);
}
