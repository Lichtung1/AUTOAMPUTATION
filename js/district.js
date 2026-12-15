// Static courtyard scenery in game coordinates (Y up). Two batches share
// the court fog shader and stay outside the hospital shadow map.
function buildDistrict(g){
  const near=new B.VertexData(), far=new B.VertexData();
  for(const batch of [near,far]){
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
      batch.uvs.push((V.Dot(p,u)+offset)/4,V.Dot(p,v)/4);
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
    face(base,tone);
    for(let i=0;i<base.length;i++){
      const j=(i+1)%base.length;
      face([base[i],top[i],top[j],base[j]],tone);
    }
    face(top.reverse(),tone);
  }

  // West parkade. A continuous helical deck and raised outer parapet
  // wind around a drum. Unroll each curved wall by its actual chord length.
  const count=48, turn=2*Math.PI/count, rise=4.2, dy=rise/count;
  function ring(i,r,y){
    return new V(-27+r*Math.cos(i*turn),y,-27+r*Math.sin(i*turn));
  }
  function arc(i,r,y,Y,dy,tone,inward=false){
    const q=[ring(i,r,y),ring(i,r,Y),ring(i+1,r,Y+dy),ring(i+1,r,y+dy)];
    const length=2*r*Math.sin(turn/2);
    face(inward?q.reverse():q,tone,(inward?1:-1)*(i+.5)*length);
  }
  // Projecting rings leave the drum visible in the narrow reveals.
  function rim(i,r,R,y,Y,step=0){
    arc(i,R,y,Y,step,1);
    for(const h of [y,Y]){
      const a=ring(i,r,h),b=ring(i+1,r,h+step);
      const c=ring(i+1,R,h+step),d=ring(i,R,h);
      if(h===Y){face([a,b,c]);face([a,c,d])}
      else{face([a,c,b]);face([a,d,c])}
    }
  }
  function fin(i,r,R,w,y,Y){
    const p=ring(i,r,y),q=ring(i,R,y);
    const t=new V(-Math.sin(i*turn)*w,0,Math.cos(i*turn)*w);
    prism([p.subtract(t),q.subtract(t),q.add(t),p.add(t)],Y);
  }
  for(let i=0;i<count;i++){
    arc(i,6,-2,23,0,.77);
    for(let j=0;j<5;j++)rim(i,6,6.45,1+j*rise,1.38+j*rise);
    rim(i,6,6.6,22.15,22.8);
    rim(i,5.1,5.65,24.55,24.96);
    if(i%4===0){
      fin(i,10.24,10.64,.28,.28,16.05+i*dy);
      fin(i,10.24,10.92,.47,-2,.28);
      fin(i,5.1,5.44,.18,23,24.55);
    }
    arc(i,5.1,23,25,0,.94);
  }
  for(const [r,y] of [[6,23],[5.1,25]])
    face(Array.from({length:count},(_,i)=>ring(-i,r,y)));
  // Roof plant behind a bank of narrow cooling fins and a floating cap.
  block(-30,-24,-30,-24,25,28.4,.66);
  for(let j=0;j<8;j++){
    const a=-30+j*.8;
    block(-24,-23.45,a,a+.34,25,28.4);
    block(a,a+.34,-24,-23.45,25,28.4);
  }
  block(-30.72,-23.28,-30.72,-23.28,28.4,29.08);
  block(-29,-26,-29,-25,29.08,30.4);
  const end=count*5;
  for(let i=0;i<end;i++){
    const y=-.75+i*dy;
    arc(i,10,y-.52,y+1,dy,1);
    rim(i,10,10.24,y+.73,y+.99,dy);
    rim(i,10,10.15,y-.49,y-.23,dy);
    // Close the two exposed ends of the sloping coping and curb.
    if(i===0||i===end-1){
      const k=i===0?0:end,h=-.75+k*dy;
      for(const [R,l,u] of [[10.24,.73,.99],[10.15,-.49,-.23]]){
        const q=[ring(k,10,h+l),ring(k,R,h+l),ring(k,R,h+u),ring(k,10,h+u)];
        face(k?q:q.reverse());
      }
    }
    arc(i,9.62,y,y+1,dy,.85,true);
    // Split the twisted deck into planar triangles for true-scale UVs.
    for(const [r,R,h] of [[5.96,9.62,y],[9.62,10,y+1],[5.96,10,y-.52]]){
      const a=ring(i,r,h), b=ring(i+1,r,h+dy), c=ring(i+1,R,h+dy), d=ring(i,R,h);
      if(h<y){face([a,c,b]);face([a,d,c])}
      else{face([a,b,c]);face([a,c,d])}
    }
  }
  for(const i of [0,end]){
    const y=-.75+i*dy;
    for(const [r,R,h,H] of [[5.96,10,y-.52,y],[9.62,10,y,y+1]]){
      const q=[ring(i,r,h),ring(i,R,h),ring(i,R,H),ring(i,r,H)];
      face(i?q:q.reverse());
    }
  }

  // Build in frontage coordinates. Local +Z faces the court, with the
  // origin on the recessed wall. Side walls stay solid for bridge bearings.
  function frontage(cx,cz,width,depth,h,side=0,tiers=2){
    const w=width/2;
    function point(u,y,d){
      return side?new V(cx+side*d,y,cz-side*u):new V(cx+u,y,cz+d);
    }
    function slab(l,r,b,f,y,Y,tone=1,cut=0,lean=0){
      const plan=cut?[[l,b],[r,b],[r,f-cut],[r-cut,f],[l+cut,f],[l,f-cut]]:
                     [[l,b],[r,b],[r,f],[l,f]];
      prism(plan.map(([u,d])=>point(u,y,d)),Y,tone,side?0:lean,side?-side*lean:0);
    }
    const base=width>24?7.2:5;
    slab(-w,w,-depth,-2,-2,base,.58);
    const bays=Math.max(2,Math.round(width/7)), span=(width-2)/bays;
    for(let i=0;i<bays;i++){
      const u=-w+1+(i+.5)*span, s=Math.min(.68,span*.18);
      slab(u-s-.25,u+s+.25,-1.9,.85,-2,.6,.83);
      for(const sign of [-1,1]){
        const a=u+(sign<0?-s:0);
        slab(a,a+s,-1.6,.6,.6,base,1,0,sign*(span*.46-s));
      }
    }
    slab(-w,w,-depth,1.35,base,base+1.2,1,1.45);

    // Broad shear panels change ends at each setback. Fins terminate
    // at the soffits, leaving the dark horizontal reveals uninterrupted.
    const start=base+1.2;
    for(let i=0;i<tiers;i++){
      const y=start+i*(h-start)/tiers, top=start+(i+1)*(h-start)/tiers;
      const d=-i*(width>24?1.15:.48), end=w-1;
      slab(-w,w,-depth,d,y,top-1.65,.61,1);
      const left=(i%2===0)===(cx<0);
      const edge=(left?-1:1)*end*.34;
      slab(left?-end:edge,left?edge:end,d,d+1.05,y,top-1.65,1,.4);
      const a=left?edge:-end,b=left?end:edge;
      const n=Math.max(3,Math.round((b-a)/1.42));
      for(let j=0;j<n;j++){
        const u=a+(j+.5)*(b-a)/n;
        slab(u-.21,u+.21,d,d+(j%3===0?1.22:.84),y,top-1.65);
      }
      slab(-w,w,-depth,d-.95,top-1.65,top-.65,.46,1);
      slab(-w,w,-depth,d+1.32,top-.65,top,1,1.45);
    }

    // Recessed roof well, parapet, louvres and paired buttress caps.
    const f=-(tiers-1)*(width>24?1.15:.48);
    const lip=w-.55;
    slab(-lip,lip,f-.32,f,h,h+.85);
    slab(-lip,lip,-depth+.4,-depth+.72,h,h+.85);
    for(const u of [-lip,lip-.32])
      slab(u,u+.32,-depth+.72,f-.32,h,h+.85);
    slab(-w+.95,w-.95,-depth+.85,f-.42,h,h+.85,.72,.5);
    const p=w*.59, roof=h+(width>14?5.4:4.2);
    slab(-p,p,-depth+1.3,f-1.35,h+.85,roof,.51);
    for(let y=h+1.15;y<roof-.15;y+=.55)
      slab(-p,p,f-1.35,f-.8,y,y+.16,.85);
    for(const u of [-p-.62,p])
      slab(u,u+.62,-depth+1.3,f-.6,h+.85,roof);
    slab(-p-.8,p+.8,-depth+1,f-.32,roof,roof+.62);
  }

  frontage(19,-25,34,15,23.45,-1,3);
  frontage(-21.5,-10.5,9,9,32,1);
  frontage(36,-27,8,8,39,-1,3);
  frontage(29,-44,8,8,26);
  frontage(-17.5,-45,11,11,34);
  frontage(16,-47,12,12,29);
  frontage(-1,-55,16,8,25);

  // Continuous side piers span the full bridge height on both towers.
  block(-12,-11.3,-52.4,-48.2,-2,11.65);
  block(9.3,10,-52.4,-48.2,-2,11.65);
  block(-11.3,9.3,-52,-48.5,7.25,8);
  block(-11.3,9.3,-51.65,-49,8,10.4,.46);
  block(-11.3,9.3,-52,-48.5,10.4,11.15);
  for(let x=-11;x<9;x+=2)
    block(x,x+.42,-49,-48.56,8,10.4);

  // The west link sits above the last turn and below the drum cornice.
  // Follow the polygonal drum at its bearing instead of burying a box
  // in the core. Three facets either side of the north tangent.
  block(-29.65,-24.35,-15.65,-15,-2,22.45);
  for(let i=9;i<15;i++){
    for(const [y,Y,tone] of [[19.6,20.1,1],[20.1,21.6,.5],[21.6,22,1]]){
      const a=ring(i+1,6,y),b=ring(i,6,y);
      prism([a,b,new V(b.x,y,-15.65),new V(a.x,y,-15.65)],Y,tone);
    }
  }

  // Staggered return wings close the corners behind the starting point.
  for(const [x,X,h] of [[-35,-25,19],[-24,-14,13],[14,23,17]]){
    const z=x===-24?-42.3:-43;
    block(x,X,z-.6,z,-2,h,.68);
    block(x-.24,X+.24,z-.7,z+.7,h,h+.64);
    for(let u=x+.4;u<X-.5;u+=1.6)
      block(u,u+.48,z,z+.52,-2,h);
  }

  // A continuous low enclosure catches horizontal sightlines through
  // the alleys. Keep its north parapet well below the hospital crown.
  batch=far;
  block(-46,46,5,9,-2,6);
  block(-46,46,-70,-65,-2,15);
  for(const s of [-1,1]){
    const edge=s*48;
    block(edge-2,edge+2,-70,9,-2,17);
    const rear=s*28;
    block(rear-7,rear+7,-70,-65,15,35+s*3);
    block(rear-5,rear+4,-69,-66,35+s*3,40+s*3);
    const wing=s*32;
    block(wing-7,wing+7,-3,5,-2,26+s*3);
    block(wing-4,wing+5,-2,4,26+s*3,31+s*3);
    const keep=s*40;
    block(keep-5,keep+5,-60,-45,-2,31-s*3);
    block(keep-4,keep+2,-58,-48,31-s*3,36-s*3);
    block(edge-2,edge+2,-39,-22,17,38+s*3);
  }
  block(-44,-39,-38,-19,-2,33);
  block(-17,-4,-81,-70,-2,35);
  block(1,16,-78,-70,-2,27);

  // Inherit the final street tint, albedo level and point sampler. The
  // facade drops its bump map after setup, so restore it on this clone only.
  const facade=g.streetMeshes.find(m=>m.name==="approach_shear").material;
  const concrete=facade.clone("District cast concrete");
  concrete.diffuseTexture=facade.diffuseTexture;
  concrete.customShaderNameResolve=facade.customShaderNameResolve;
  concrete.bumpTexture=g.inks.shear.bumpTexture;
  for(const [name,data] of [["cast",near],["horizon",far]]){
    const mesh=new B.Mesh("approach_district_"+name,g.scene);
    data.applyToMesh(mesh);
    mesh.material=concrete;
    mesh.layerMask=1;
    mesh.isPickable=false;
    mesh.freezeWorldMatrix();
    g.streetMeshes.push(mesh);
  }
}
