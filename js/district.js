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
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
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
      fin(i,9.75,10.64,.28,-2,16.05+i*dy);
      fin(i,9.7,10.92,.47,-2,.28);
      fin(i,4.94,5.44,.18,23,24.55);
    }
    arc(i,5.1,23,25,0,.94);
  }
  for(const [r,y] of [[6,23],[5.1,25]])
    face(Array.from({length:count},(_,i)=>ring(-i,r,y)));
  // Roof plant behind a bank of narrow cooling fins and a floating cap.
  block(-30,-24,-30,-24,25,28.4,.66);
  for(let j=0;j<8;j++){
    const a=-30+j*.8;
    block(-24.1,-23.45,a,a+.34,25,28.4);
    block(a,a+.34,-24.1,-23.45,25,28.4);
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

  // East hall. Paired inclined webs branch from common plinths to
  // carry a projecting transfer beam and three receding floors.
  block(25,34,-42,-9,-2,19,.57);
  for(const z of [-36,-25,-14]){
    block(18.95,26,z-3.6,z+3.6,4.55,5.36);
    block(17.35,25.6,z-5.1,z+5.1,7.18,8);
    block(19.7,24,z-1.45,z+1.45,-2,.65,.82);
    for(const s of [-1,1])
      block(20,23,z+(s<0?-1.3:0),z+(s<0?0:1.3),.65,8,1,-2.4,3.65*s);
  }
  block(16.2,27,-42,-8,8,9.65);
  for(let i=0;i<3;i++){
    const y=9.65+i*4.6,x=16.8+i*2;
    block(x+2,32,-40,-10,y,y+1.25,.52);
    // The dark backing is set behind the jambs, not painted on the wall.
    block(x,33,-41,-9,y+1.55,y+4.16);
    block(x-.68,33.4,-41.4,-8.6,y+4.16,y+4.6);
    block(x-.36,33,-41,-9,y+1.25,y+1.55);
    for(let z=-41;z<-9;z+=2){
      block(x-.26,x+.12,z+.12,z+.46,y+1.55,y+4.16);
      block(x+.22,x+2.12,z,z+1.53,y,y+1.25);
    }
  }

  // Shafts have deep, narrow webs on both exposed elevations.
  function shaft(x,z,w,h){
    block(x,x+w,z,z+w,-2,h,.74);
    block(x-1.2,x+w+1.2,z-.48,z+w+1.2,h+.45,h+1.1);
    block(x+.58,x+w-.58,z+.58,z+w-.58,h+2.5,h+2.88);
    for(let y=5;y<h-2;y+=8){
      block(x-1.14,x+w+1.14,z-.26,z+w+1.14,y,y+.5);
      block(x-.64,x+w+.64,z-.15,z+w+.64,y+1.9,y+2.18);
    }
    block(x+1,x+w-1,z+1,z+w-1,h,h+2.5,.55);
    for(let i=.45;i<w-.62;i+=1.55){
      const edge=x<0?x+w:x;
      block(edge-(x<0?.12:1),edge+(x<0?1:.12),z+i,z+i+.62,-2,h+.45);
      block(x+i,x+i+.62,z+w-.1,z+w+1,-2,h+.45);
      for(let y=5;y<h-2;y+=8){
        const edgeX=x<0?edge+.04:edge-.08;
        block(edgeX,edgeX+.04,z+i+.62,Math.min(z+i+1.55,z+w),y+.5,y+1.9,.37);
        block(x+i+.62,Math.min(x+i+1.55,x+w),z+w+.04,z+w+.08,y+.5,y+1.9,.37);
      }
    }
  }
  shaft(-29,-15,9,32);
  shaft(26,-29,11,39);
  shaft(25,-52,8,26);
  shaft(-23,-56,11,34);
  shaft(10,-59,12,29);
  // Rear skywalk seated in both shafts, with a recessed ribbon between
  // massive edge beams. A second link joins the drum to the west shaft.
  block(-14,13,-52,-48,7,8);
  block(-14,13,-51.5,-48.5,8,10.4,.46);
  block(-14,13,-52,-48,10.4,11.15);
  for(let x=-11;x<10;x+=4)block(x,x+.6,-51.8,-48.2,8,10.4);
  block(-26,-22,-23,-14,21,21.65);
  block(-25.6,-22.4,-23,-14,21.65,22.8,.53);
  block(-26,-22,-23,-14,22.8,23.25);
  for(let i=0;i<4;i++)
    block(-11+i,9-i,-65,-54-i*2,i?i*4:-2,4+i*4);

  // Broad, weathered silhouettes beyond the gaps. Keep the entire
  // central axis north of the court clear of background construction.
  batch=far;
  for(const s of [-1,1]){
    for(const [d,z,w,h] of [[41,-46,14,32],[39,-21,12,43],[29,-3,12,28],[28,-68,16,39]]){
      const x=s*d-w/2;
      block(x,x+w,z,z+13,-2,h+3*s);
      block(x+2,x+w-3,z+2,z+11,h+3*s,h+3*s+5);
    }
    const x=s*39;
    block(x-2,x+2,-61,-11,12,14);
    block(x-1,x+1,-56,-52,-2,12);
  }
  block(-17,-4,-81,-69,-2,35);
  block(1,16,-78,-67,-2,27);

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
