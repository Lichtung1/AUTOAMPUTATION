// One service vessel drops out of the instance batch. The ceramic leaves split
// around a bypass that grafts the surviving circuit into the building.
function buildFaultPod(g,datum,profile,shell,metal,steel,rubber,lamp,mains){
  const scene=g.scene,root=new B.TransformNode("Primary 006",scene);
  root.position.set(-4.2,datum-.65,21.27);
  const wear=TEX.rng(149);
  function fit(m,mat,parent=root,x=0,y=0,z=0){
    m.material=mat;m.parent=parent;m.position.set(x,y,z);
    m.layerMask=4;m.isPickable=false;
    return m;
  }
  const copper=steel.clone("Heat stained contacts");
  copper.diffuseColor.set(1,.48,.23);
  copper.emissiveColor.set(.42,.125,.025);
  const core=new B.StandardMaterial("Induction gap",scene);
  core.disableLighting=true;
  const jacket=rubber.clone("006 cable braid");
  jacket.emissiveColor.set(.09,.095,.1);
  jacket.specularColor.set(.28,.28,.24);
  jacket.specularPower=22;
  const glaze=shell.clone("006 ceramic");
  const leaves=[];
  for(const side of [-1,1]){
    const hinge=new B.TransformNode("006 split seal",scene);
    hinge.parent=root;
    leaves.push({hinge,side});
    // Return the inner skin to the rim so the open shell has a wall thickness.
    const lip=profile.map(([r,y])=>new V(r,y,0));
    const lining=profile.slice().reverse().map(([r,y])=>new V(Math.max(0,r-.043),y-.037,0));
    for(const [curve,finish] of [[lip,glaze],[[lip.at(-1),...lining,lip[0]],metal]]){
      const part=B.MeshBuilder.CreateLathe("006 clamshell",{
        shape:curve,tessellation:24,arc:.5,closed:false,sideOrientation:B.Mesh.DOUBLESIDE
      },scene);
      fit(part,finish,hinge).rotation.y=side*Math.PI/2;
    }
    // The black cut edges are real gaskets; the front ones carry copper strips.
    for(const face of [-1,1]){
      const path=profile.map(([r,y])=>new V(side*.009,y,face*r));
      fit(B.MeshBuilder.CreateTube("006 edge",{path,radius:.026,tessellation:7},scene),rubber,hinge);
      if(face<0)fit(B.MeshBuilder.CreateTube("Seal contact",{
        path:path.map(p=>new V(p.x-side*.016,p.y,p.z-.012)),radius:.011,tessellation:6
      },scene),copper,hinge);
    }
    fit(B.MeshBuilder.CreateBox("006 indicator shoe",{width:.122,height:.107,depth:.107},scene),
      metal,hinge,side*.068,1.7,-.455);
    fit(B.MeshBuilder.CreateBox("006 indicator",{width:.096,height:.064,depth:.02},scene),
      lamp,hinge,side*.056,1.7,-.516);
    fit(B.MeshBuilder.CreateBox("006 crown",{width:.075,height:.084,depth:.14},scene),
      lamp,hinge,side*.04,2.119,0);
  }

  // A recessed socket remains visible after the blackout.
  for(const [r,y,mat] of [[.44,.19,steel],[.412,.22,copper],[.295,.246,rubber]]){
    fit(B.MeshBuilder.CreateCylinder("Pickup flange",{diameter:r*2,height:.064,tessellation:20},scene),mat,root,0,y);
  }
  // The backplane masks the next row through the open leaves. Reuse the
  // entry socket's three contact pattern, now with nothing seated in it.
  const back=TEX.raster(scene,"Vacant 006 receptacle",128,256,true);
  const c=back.ctx;
  c.fillStyle="#191e20";c.fillRect(0,0,128,256);
  for(let i=0;i<85;i++){
    c.fillStyle=i%2?"#9b92781b":"#00000042";
    c.fillRect(wear()*128,wear()*256,1,wear()*44);
  }
  for(const edge of [6,118]){
    c.fillStyle="#615746";c.fillRect(edge,14,4,223);
    for(let y=17;y<240;y+=11){
      c.fillStyle="#100f0d";c.fillRect(edge,y,4,5);
    }
  }
  for(const [r,color] of [[51,"#070808"],[48,"#766759"],[45,"#323937"],[38,"#111311"],[33,"#603c28"],[30,"#040606"]]){
    c.fillStyle=color;c.beginPath();c.arc(64,110,r,0,Math.PI*2);c.fill();
  }
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    for(const [r,color] of [[9,"#ac7947"],[6,"#1c1410"]]){
      c.fillStyle=color;c.beginPath();c.arc(64+Math.sin(a)*19,110-Math.cos(a)*19,r,0,Math.PI*2);c.fill();
    }
  }
  for(let i=0;i<7;i++){
    c.fillStyle="#070909";c.fillRect(27,180+7*i,74,4);
    c.fillStyle="#47473e";c.fillRect(27,184+7*i,74,1);
  }
  back.upload();
  const socket=new B.StandardMaterial("006 contact bed",scene);
  socket.disableLighting=true;socket.emissiveTexture=back.texture;
  fit(B.MeshBuilder.CreateBox("006 rail",{width:.84,height:1.68,depth:.093},scene),
    metal,root,0,1.11,.67);
  fit(B.MeshBuilder.CreatePlane("006 contacts",{width:.806,height:1.61},scene),
    socket,root,0,1.11,.618);
  // A two-way bypass. Each feeder takes four supply and four return lines.
  // Sample the real feeder curves so every terminal seats against a pipe.
  function tap(n,x){
    const pipe=mains[n],worldX=x+root.position.x;
    const i=pipe.findIndex(p=>p.x>=worldX),a=pipe[i-1],b=pipe[i];
    const p=V.Lerp(a,b,(worldX-a.x)/(b.x-a.x));
    return new V(x,p.y+.65,p.z-root.position.z);
  }
  const pump=new B.TransformNode("006 bypass pump",scene);
  pump.parent=root;pump.position.y=.31;
  const bellows=fit(B.MeshBuilder.CreateLathe("Pressure bellows",{
    shape:Array.from({length:21},(_,i)=>new V(.235+(i%2)*.075,i*.045,0)),tessellation:18
  },scene),jacket,pump,0,.38);
  const ferrules=[];
  function band(mat,x,y,z,r,h){
    const part=B.MeshBuilder.CreateCylinder("Union",{diameter:r*2,height:h,tessellation:16},scene);
    part.position.set(x,y,z);
    ferrules.push({part,mat});
  }
  for(const y of [.17,.31,1.33,1.48]){
    band(copper,0,y,0,.36,.115);
    band(core,0,y+.063,0,.338,.016);
  }
  band(steel,0,.78,0,.215,1.55);
  for(const x of [-.29,.29])band(metal,x,.83,-.18,.046,1.05);
  for(const mat of [metal,steel,copper,core]){
    fit(B.Mesh.MergeMeshes(ferrules.filter(f=>f.mat===mat).map(f=>f.part),true,true),mat,pump);
  }

  // Reveal the tubes in height order, without rebuilding their buffers each
  // frame. A second UV set carries the systolic wave up one side and back.
  const flow=TEX.raster(scene,"006 perfusion",128,1);
  const ramp=flow.ctx.createLinearGradient(0,0,128,0);
  for(const [t,col] of [[0,"#000"],[.29,"#000"],[.48,"#ac390b"],[.53,"#ffda85"],[.58,"#000"],[1,"#000"]])
    ramp.addColorStop(t,col);
  flow.ctx.fillStyle=ramp;flow.ctx.fillRect(0,0,128,1);flow.upload();
  flow.texture.coordinatesIndex=1;
  const sheathing=copper.clone("Enamelled bypass");
  sheathing.diffuseColor.set(.54,.32,.19);
  sheathing.emissiveTexture=flow.texture;sheathing.useEmissiveAsIllumination=true;
  sheathing.emissiveColor.set(.22,.082,.028);
  const pipes=[],joints=[];
  function union(p,r,yOffset=0){
    const pieces=[];
    for(const [y,width,h] of [[0,1.23,1.75],[-.87,1.48,.28],[.87,1.48,.28]]){
      const ring=B.MeshBuilder.CreateCylinder("Compression sleeve",{
        diameter:2*r*width,height:h*r,tessellation:8},scene);
      ring.position.set(p.x,p.y+yOffset+y*r,p.z);
      pieces.push(ring);
    }
    joints.push(B.Mesh.MergeMeshes(pieces,true,true));
  }
  function pipe(side,r,...knots){
    const path=B.Curve3.CreateCatmullRomSpline(knots,4,false).getPoints();
    const m=B.MeshBuilder.CreateTube("Collateral",{path,radius:r,tessellation:8},scene);
    const uv=new Float32Array(m.getTotalVertices()*2),stride=m.getTotalVertices()/path.length;
    path.forEach((p,i)=>{
      for(let j=0;j<stride;j++){
        const k=(i*stride+j)*2;
        uv[k]=side*(p.y-1.68)/9.4;uv[k+1]=.5;
      }
    });
    m.setVerticesData("uv2",uv);
    pipes.push(m);
  }
  for(const side of [-1,1]){
    // The empty volume in the middle is intentional. All the plumbing
    // takes a long detour around a space that contains absolutely nothing.
    const v=(x,y,z)=>new V(side*x,y,z);
    const fork=v(.65,2.42,-.19);
    union(fork,.134);
    pipe(side,.132,v(.145,1.76,0),v(.19,2.06,-.09),fork);
    for(let n=0;n<3;n++){
      const z=-.6+.31*n;
      const elbow=v(.88+n*.34,3.59+n*.27,z);
      pipe(side,.081,fork,v(.83+.21*n,2.78,z),elbow);
      for(let k=0;k<2;k++){
        const x=.32+n*.97+k*.49;
        const split=v(x,4.95+n*.19+k*.25,z);
        union(split,.063);
        pipe(side,.054,elbow,v(.81+n*.45+k*.36,4.27+n*.22,z),split);
        for(const d of [-1,1]){
          const tip=tap(n,side*(x+d*.118));
          union(tip,.053,-.119);
          pipe(side,.032,split,v(x+d*.115,split.y+.24,z),tip);
        }
      }
    }
  }
  const ceramic=glaze.clone("Glazed compression fittings");
  ceramic.emissiveColor.set(.23,.24,.215);
  const sleeves=fit(B.Mesh.MergeMeshes(joints,true,true),ceramic);
  const tree=fit(B.Mesh.MergeMeshes(pipes,true,true),sheathing);
  tree.name="006 collateral circuit";
  function growth(mesh){
    const vertices=mesh.getVerticesData("position"),indices=mesh.getIndices();
    const faces=[];
    for(let i=0;i<indices.length;i+=3){
      const y=Math.max(vertices[indices[i]*3+1],vertices[indices[i+1]*3+1],vertices[indices[i+2]*3+1]);
      faces.push({y,i});
    }
    faces.sort((a,b)=>a.y-b.y);
    const ordered=new Uint16Array(indices.length);
    faces.forEach(({i},j)=>ordered.set(indices.slice(i,i+3),3*j));
    mesh.setIndices(ordered);
    mesh.setEnabled(false);
    let count=0;
    return height=>{
      if(count===faces.length)return;
      while(count<faces.length&&faces[count].y<=height)count++;
      if(count&&!mesh.isEnabled())mesh.setEnabled(true);
      mesh.subMeshes[0].indexCount=count*3;
    };
  }
  const grow=growth(tree),seat=growth(sleeves);
  const top=tree.getBoundingInfo().boundingBox.maximum.y+.01;
  pump.setEnabled(false);
  function bypass(age,beat){
    if(age<.62)return;
    if(!pump.isEnabled())pump.setEnabled(true);
    pump.scaling.y=.2+.8*ease((age-.62)/1.28);
    bellows.scaling.x=bellows.scaling.z=1+.14*beat;
    const height=1.68+(top-1.68)*ease((age-1.55)/2.92);
    grow(height);seat(height);
    flow.texture.uOffset=options.motion?.53-age*1.2%1:0;
    flow.texture.level=options.motion?1.6:.85;
  }
  const light=new B.PointLight("006 inspection fault",new V(-4.32,datum+1.78,20.14),scene);
  light.includeOnlyWithLayerMask=4;light.range=4.4;light.renderPriority=9;
  light.diffuse.set(1,.61,.34);light.specular.set(.86,.64,.4);light.setEnabled(false);
  const stain=TEX.raster(scene,"006 occlusion",64,64,true);
  const grad=stain.ctx.createRadialGradient(32,32,1,32,32,31);
  grad.addColorStop(0,"#000c");grad.addColorStop(1,"#0000");
  stain.ctx.fillStyle=grad;stain.ctx.fillRect(0,0,64,64);stain.upload();
  const shade=new B.StandardMaterial("006 shadow",scene);
  shade.disableLighting=true;shade.diffuseTexture=stain.texture;
  shade.diffuseTexture.hasAlpha=true;shade.useAlphaFromDiffuseTexture=true;
  const shadow=fit(B.MeshBuilder.CreateGround("006 contact shadow",{width:2.2,height:1.36},scene),
    shade,root,0,.655,-1.93);
  // Viscous packing gel bridges the gasket, draws thin and breaks unevenly.
  const gel=new B.StandardMaterial("Preservation gel",scene);
  gel.diffuseColor.set(.58,.65,.48);gel.emissiveColor.set(.32,.36,.26);
  gel.specularColor.set(1,1,.87);gel.specularPower=26;gel.alpha=.69;
  const threads=profile.slice(3,8).map(([r,y],i)=>{
    const path=Array.from({length:11},()=>new V());
    const radiusFunction=j=>(.011+.042*Math.pow(Math.abs(j/5-1),4))*(i%2?.65:1);
    const mesh=fit(B.MeshBuilder.CreateTube("Seal gel",{path,radiusFunction,tessellation:6,updatable:true},scene),gel);
    mesh.setEnabled(false);
    return {mesh,path,radiusFunction,r,y,limit:1.44+(i*3%5)*.28};
  });
  function stretch(age,spread){
    for(const {mesh,path,radiusFunction,r,y,limit} of threads){
      const visible=age>.13&&age<limit;
      mesh.setEnabled(visible);
      if(!visible)continue;
      const reach=.105*spread+y*Math.sin(.29*spread);
      const sag=.24*(age/limit)**3;
      path.forEach((v,j)=>{
        const u=j/5-1;
        v.set(u*reach,y*Math.cos(.29*spread)-sag*(1-u*u),-r-.022);
      });
      B.MeshBuilder.CreateTube("Seal gel",{path,radiusFunction,instance:mesh},scene);
      mesh.visibility=1-ease((age-limit+.22)/.22);
    }
  }
  function update(inside,armed,age,beat){
    if(!inside){light.setEnabled(false);return}
    const glitch=options.motion&&age<4.6&&((g.time%4.83)<.19||(armed&&g.time%1.29<.23));
    const jitter=glitch?Math.sin(Math.floor(g.time*35)*7)*.044:0;
    const spread=ease(age/2.2);
    if(armed&&age<3)stretch(age,spread);
    for(const {hinge,side} of leaves){
      hinge.position.x=side*(spread*.105+jitter*.48);
      hinge.position.y=side*jitter;
      hinge.rotation.z=-side*(.29*spread+jitter*.19);
    }
    shadow.position.x=options.motion?.23*Math.sin(g.time*1.74)+jitter*4:0;
    const warmth=armed?.72+.54*beat:glitch?.6:.07;
    glaze.emissiveColor.set(.116+warmth*.31,.145+warmth*.055,.154);
    light.setEnabled(armed);
    light.position.y=datum+1.78+2.8*ease(age/5);
    light.intensity=1.75+beat*.65+spread;
    core.emissiveColor.set(1.8,.74,.18).scaleInPlace(.55+beat);
    bypass(age,beat);
  }
  return {update};
}
