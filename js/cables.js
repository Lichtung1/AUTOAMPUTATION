// One continuous sleeve per strand. Reveal successive rings of the same
// mesh so the tips grow along the surface without stretching the copper.
function loom(g,path,count,spacing){
  const m=batch(g,details),a=m.data,steps=path.length-1;
  for(let i=0;i<=steps;i++){
    const p=path[i],prev=path[Math.max(0,i-1)],next=path[Math.min(steps,i+1)];
    const tangent=next.subtract(prev).normalize();
    const across=V.Cross(tangent,Math.abs(tangent.y)>.81?V.Right():V.Up()).normalize();
    const normal=V.Cross(across,tangent);
    for(let j=0;j<count;j++){
      const copper=j%2===1,rad=copper?.019:.034;
      const delta=(j-count/2)*spacing+.036*Math.sin(i*.24+j*1.2);
      const center=p.add(across.scale(delta)).add(normal.scale(.018*Math.cos(j+i*.35)));
      const start=a.positions.length/3;
      for(let k=0;k<6;k++){
        const n=across.scale(Math.cos(k*Math.PI/3)).add(normal.scale(Math.sin(k*Math.PI/3)));
        a.positions.push(...center.add(n.scale(rad)).asArray());
        a.normals.push(...n.asArray());
        const tile=details.indexOf(copper?"coil":"vein");
        a.uvs.push((tile%4+.09+.15*k)/4,(Math.floor(tile/4)+.05+Math.abs(i%16-8)*.11)/4);
        a.colors.push(copper?1.55:1,copper?.88:.74,copper?.54:.81,1);
        if(i){
          const u=start+k,v=start+(k+1)%6,d=6*count;
          a.indices.push(u-d,v-d,u,u,v-d,v);
        }
      }
    }
  }
  const mesh=m.finish("nerve");
  mesh.parent=zoneFor(g,path[0].y,path[0].z);
  // Allow both sides of a growing curl without affecting printed signage.
  if(!g.inks.insulation){
    const mat=g.inks.insulation=new B.StandardMaterial("insulation",g.scene);
    mat.diffuseTexture=g.inks.detail.diffuseTexture;
    mat.emissiveColor.set(.34,.24,.19);
    mat.specularColor=B.Color3.Black();
    mat.backFaceCulling=false;
  }
  mesh.material=g.inks.insulation;
  if(path[0].z<100){
    if(!g.inks.sleeve){
      const sleeve=g.inks.sleeve=g.inks.insulation.clone("tarnished");
      sleeve.emissiveColor.set(.017,.019,.02);
      sleeve.diffuseColor.set(.34,.39,.42);
      sleeve.specularColor.set(.18,.16,.14);
    }
    mesh.material=g.inks.sleeve;
  }
  const rest=Float32Array.from(a.positions),pulse=rest.slice();
  mesh.setVerticesData("position",pulse,true);
  let last=0;
  return (fraction,pressure)=>{
    mesh.subMeshes[0].indexCount=Math.floor(steps*clamp(fraction,0,1))*36*count;
    if(Math.abs(pressure-last)<.025)return;
    last=pressure;
    for(let i=0;i<pulse.length;i++)pulse[i]=rest[i]+a.normals[i]*.018*pressure;
    mesh.updateVerticesData("position",pulse);
  };
}
function cables(g){
  const bundles=data.site.paths.map(points=>{
    const knots=points.map(v=>new V(...v));
    // Resample each run so the advancing tip moves in metres per second.
    const path=[knots[0]];
    for(let i=1;i<knots.length;i++){
      const a=knots[i-1],b=knots[i],n=Math.ceil(V.Distance(a,b)*8);
      for(let j=1;j<=n;j++){
        const v=V.Lerp(a,b,j/n);
        v.x+=(v.z>=20&&v.z<46?.013:.14)*Math.sin(j/n*Math.PI)*Math.sin(v.z*3);
        path.push(v);
      }
    }
    const clinic=path[0].z<100;
    return {path,draw:loom(g,path,clinic?5:7,clinic?.057:.068),length:clinic?1:.13};
  });
  g.bundles=bundles;
  g.nerves=dt=>{
    let hum=0;
    const p=g.player.position;
    for(const b of bundles){
      const path=b.path;
      let d=Infinity;
      for(let i=0;i<path.length;i+=4)d=Math.min(d,V.DistanceSquared(p,path[i]));
      const near=1-ease(Math.sqrt(d)/3.4);
      if(d<100)b.length=Math.min(1,b.length+dt*19/path.length);
      const pressure=near*(options.motion?.71+.29*Math.sin(g.time*5):.7);
      b.draw(options.motion?b.length:1,pressure);
      hum=Math.max(hum,pressure);
    }
    return hum;
  };
}
