const exposure=Math.max(.25,Math.min(1.6,+(params.get("exposure")||params.get("light"))||1));
function film(g){
  const pipe=g.pipeline=new B.DefaultRenderingPipeline("film",true,g.scene,[g.camera],false);
  const ip=g.scene.imageProcessingConfiguration;
  ip.toneMappingEnabled=true;
  ip.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.contrast=1.025;
  ip.exposure=1.34*exposure;
  ip.vignetteEnabled=true;
  ip.vignetteWeight=.32;
  ip.vignetteCameraFov=.48;
  ip.ditheringEnabled=false;
  pipe.bloomScale=.25;
  pipe.bloomThreshold=.80;
  pipe.bloomWeight=.29;
  pipe.bloomKernel=14;
  pipe.bloomEnabled=true;
  pipe.grainEnabled=false;
  pipe.prepare();

}

function lighting(g){
  const s=g.scene,dir=new V(.46,-1,.38).normalize();
  s.fogMode=B.Scene.FOGMODE_EXP2;
  s.fogDensity=.032;
  s.fogColor=new B.Color3(.25,.32,.33);
  g.kit={direction:dir,light:"#8faee2",fill:.43,power:.67};
  const sun=g.day=new B.DirectionalLight("winter",dir,s);
  sun.position=new V(0,0,26).subtract(dir.scale(89));
  sun.diffuse=B.Color3.FromHexString(g.kit.light);
  sun.specular.set(.27,.4,.57);
  sun.shadowMinZ=1;sun.shadowMaxZ=176;sun.shadowFrustumSize=132;
  const sky=g.sky=new B.HemisphericLight("bounce",V.Up(),s);
  sky.specular.setAll(0);
  sky.diffuse.set(.79,.93,.99);
  sky.groundColor.set(.62,.69,.76);
  const shadows=g.shadows=new B.ShadowGenerator(1024,sun);
  shadows.usePercentageCloserFiltering=true;
  shadows.filteringQuality=B.ShadowGenerator.QUALITY_LOW;
  shadows.bias=.00022;shadows.normalBias=.019;
  shadows.setDarkness(.14);
  const map=shadows.getShadowMap();
  map.renderList=g.building.filter(m=>["steel","copper","sea","oxblood"].includes(m.material.name));
  map.refreshRate=0;
  // Reuse a small light pool as the player moves between sources.
  g.sources=data.site.lights.map(([x,y,z,range,color,power,circuit])=>({circuit,
    pos:new V(x,y,z),range,color:B.Color3.FromHexString(color),power}));
  for(const [x,y,z] of data.world.screen){
    g.sources.push({pos:new V(x,y,z-.56),range:4.3,power:1.2,
      color:new B.Color3(.29,.96,.62)});
  }
  for(const l of g.sources)l.zone=zoneFor(g,l.pos.y,l.pos.z);
  floorReturn(g);
  g.pools=[0,1,2,3].map(i=>new B.PointLight("spill "+i,V.Zero(),s));
  // Rake the cast flutes from the west. Keep local light spill off the blades.
  const facade=g.building.filter(m=>m.name==="approach_shear"||m.name==="approach_weep");
  for(const pool of g.pools)pool.excludedMeshes=facade.slice();
  const rim=new B.DirectionalLight("moon rim",new V(.82,-.28,.55).normalize(),s);
  rim.includedOnlyMeshes=facade;
  rim.diffuse.set(.88,.92,1);
  rim.specular.setAll(0);
  rim.intensity=1.14;
  const cross=new B.SpotLight("cross wash",new V(0,6.85,-18.5),
    new V(0,.78,.64).normalize(),1.15,6,s);
  cross.includedOnlyMeshes=facade;
  cross.diffuse.set(.78,.9,1);
  cross.range=9;
  cross.intensity=1.95;
  airVolume(g);
  flurry(g);
  vapor(g);
}
function airVolume(g){
  const dust=[],rng=TEX.rng(314);
  for(const [x,y,z] of data.world.light){
    const bottom=y>7&&z>26&&z<50?5.4:0;
    for(let i=0;i<37;i++){
      const t=rng();
      dust.push([x+4*rng()-2,bottom+(y-bottom)*.94*t,z+rng()*2-1,rng()*6,0]);
    }
  }
  const mat=g.inks.air=new B.StandardMaterial("mist",g.scene);
  mat.disableLighting=true;mat.emissiveColor.setAll(1);
  mat.alphaMode=B.Engine.ALPHA_ADD;
  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  for(const b of g.bundles)for(let i=0;i<b.path.length;i+=3){
    const v=b.path[i];
    dust.push([v.x,v.y,v.z,rng()*6,1,b,i]);
  }
  const particles=new B.Mesh("fallout",g.scene);
  const mote=particles.material=mat.clone("motes");
  mote.pointsCloud=true;mote.pointSize=2;
  particles.hasVertexAlpha=true;
  const xyz=new Float32Array(dust.length*3),rgba=new Float32Array(dust.length*4);
  particles.setVerticesData("position",xyz,true);
  particles.setVerticesData("color",rgba,true);
  particles.setIndices(dust.map((_,i)=>i));
  particles.alwaysSelectAsActiveMesh=true;
  let last=-1;
  g.dust=()=>{
    const t=options.motion?g.time:0;
    if(t-last<.05)return;
    last=t;
    dust.forEach(([x,y,z,q,spore,b,j],i)=>{
      const v=t*.56+q;
      xyz[i*3]=x+.19*Math.sin(v);
      xyz[i*3+1]=y+(spore?(q+t*.21)%.9:.15*Math.cos(v));
      xyz[i*3+2]=z+.12*Math.cos(v*.7);
      rgba[4*i]=1;rgba[4*i+1]=spore?.51:.95;rgba[4*i+2]=spore?.21:.85;
      rgba[4*i+3]=spore&&j>b.length*b.path.length?0:.14+.1*Math.sin(v*2);
    });
    particles.updateVerticesData("position",xyz);
    particles.updateVerticesData("color",rgba);
  };
}
function atmosphere(g){
  const p=g.camera.position,s=g.scene;
  const pit=g.id==="pit",core=g.id==="core",end=g.id==="horizon";
  // The inner gate blocks the lower processing floor. Reveal it before
  // the player reaches the viewing slit or the doors start to move.
  const processing=g.access.unlocked||p.y>3.2||p.z>2.9;
  for(const m of g.processingMeshes)m.isVisible=processing;
  // Keep the lobby shell, doors and physics independent of street visibility.
  const street=p.z< -11.6||(!g.access.sealed&&Math.cos(g.yaw)<.94);
  for(const m of g.streetMeshes)m.isVisible=street;
  g.streetVisible=street;
  const outside=ease((-8-p.z)/6);
  s.fogDensity=end?.013:core?.019: .032+.004*outside;
  s.fogColor.set(.029*outside,.044*outside,.065*outside);
  s.clearColor.set(...s.fogColor.asArray(),1);
  const indoor=ease((p.z+14)/6);
  g.kit.fill=end?.14:pit?.275:core?.014:.078+.13*indoor+.465*outside;
  const hall=indoor*(1-ease((p.z-14)/6))*(g.id==="ward"?1:0);
  g.kit.fill+=.39*hall;
  g.sky.intensity=g.kit.fill;
  const heat=g.ignition;
  if(g.lenses)g.lenses.emissiveColor.set(.044+2.3*heat,.061+2.54*heat,.065+2.4*heat);
  g.day.intensity=g.kit.power=end?.49:pit?.17:core?.022:.075+.16*outside;
  if(g.shadowZone!==g.camera.layerMask){
    g.shadowZone=g.camera.layerMask;
    g.day.position=new V(0,0,[0,10,96,60,420,0,0,0,636][g.shadowZone]).subtract(g.kit.direction.scale(89));
    const map=g.shadows.getShadowMap();
    map.renderList=g.building.filter(m=>m.layerMask===g.shadowZone&&
      ["steel","copper","sea","rust","basalt","iron","rubber","shear"].includes(m.material.name));
    map.resetRefreshCounter();
  }
  if(g.inks.port)g.inks.port.emissiveColor.set(.17+2.05*g.fire,.06+.56*g.fire,.027+.095*g.fire);
  g.steam();
  g.snow();
  for(const l of g.sources){
    l.d=l.zone.isEnabled()?V.DistanceSquared(l.pos,p)/(l.range*l.range):Infinity;
  }
  g.sources.sort((a,b)=>a.d-b.d);
  // The theatre and furnace use paired practicals. Keep their extra two
  // lights off in the forecourt and lobby, then fade them in through Intake.
  const extra=ease((p.z-7)/8);
  const limit=extra>0?4:2;
  for(const [i,pool] of g.pools.entries()){
    const src=g.sources[i];
    const active=i<limit&&Number.isFinite(src.d);
    if(pool.isEnabled()!==active)pool.setEnabled(active);
    if(!active){pool.intensity=0;continue}
    pool.position.copyFrom(src.pos);
    pool.diffuse=src.color;
    pool.range=src.range;
    pool.specular=src.color;
    const lamp=src.circuit==="fire"?.08+.92*g.fire:
      src.pos.y>0&&src.pos.z===data.site.table[1]?.14+.86*heat:1;
    const weight=clamp((g.sources[limit].d-src.d)*5,0,1);
    const near=i<2?clamp((g.sources[2].d-src.d)*5,0,1):0;
    pool.intensity=lamp*src.power*(near+(weight-near)*extra);
  }
  g.rain();
  g.dust();
}

// Only the luminous parts of the building and the cables enter the wet
// surface pass. No floor or post-process recursion on the security feeds.
function floorReturn(g){
  const mirror=g.mirror=new B.MirrorTexture("wet paving",192,g.scene,false);
  mirror.mirrorPlane=new B.Plane(0,-1,0,.015);
  mirror.renderList=g.scene.meshes.filter(m=>m.name==="nerve"||m.name==="tube"||
    ["port","beacon","procedure","moon","lamp","amber"].includes(m.material?.name));
  mirror.refreshRate=5;
  mirror.level=.21;
  g.inks.wet.reflectionTexture=mirror;
  // Tapered, broken streaks of reflected light on the paving.
  const n=128,bytes=new Uint8Array(4*n*n),rng=TEX.rng(718);
  for(let y=0;y<n;y++){
    const ripple=.42+.58*rng();
    for(let x=0;x<n;x++){
      const i=(x+y*n)*4,u=(x+.5)/64-1,v=(y+.5)/64-1;
      bytes[i]=bytes[i+1]=bytes[i+2]=255;
      bytes[i+3]=Math.floor(255*ripple*Math.pow(1-v*v,2)*Math.exp(-u*u*9)*(.6+.4*rng()));
    }
  }
  const mask=surfaceMap(g,bytes,n);
  mask.hasAlpha=true;
  const streaks=[];
  function streak(x,y,z,w,d,color){
    const plane=B.MeshBuilder.CreateGround("glint",{width:w,height:d},g.scene);
    plane.parent=zoneFor(g,y,z);
    plane.position.set(x,y+.026,z);
    const mat=plane.material=new B.StandardMaterial("grazing",g.scene);
    mat.disableLighting=mat.disableDepthWrite=true;
    mat.opacityTexture=mask;
    mat.alphaMode=B.Engine.ALPHA_ADD;
    mat.emissiveColor=color;
    streaks.push(mat);
  }
  streak(0,-.72,-29,3.1,20,new B.Color3(.32,.47,.62));
  streak(0,0,4,2.3,9,new B.Color3(.12,.18,.29));
  for(const [x,y,z] of data.world.screen){
    if(y<0||z<0||z>100||y>2&&y<5)continue;
    streak(x,y>5?5.4:0,z-3,1.42,6,z>70?new B.Color3(.44,.13,.027):new B.Color3(.041,.24,.22));
  }
  g.rain=()=>{
    const water=g.id==="core";
    mirror.mirrorPlane.d=water?-.9:g.id==="exterior"&&g.player.position.z< -17.5?-.705:.015;
    mirror.level=water?.53:.21;
    streaks.forEach((m,i)=>m.alpha=options.motion?.81+.13*Math.sin(g.time*2.2+i):.85);
  };
}

// Soft drifting condensate above the kiln lips.
function vapor(g){
  const bytes=new Uint8Array(64*64*4).fill(255),rng=TEX.rng(99);
  for(let j=0;j<4096;j++){
    const r=((j%64-32)**2+((j>>6)-32)**2)/1024;
    bytes[4*j+3]=Math.max(0,1-r)**3*(180+74*rng());
  }
  const mat=new B.StandardMaterial("steam",g.scene);
  mat.opacityTexture=surfaceMap(g,bytes,64);
  mat.opacityTexture.hasAlpha=true;
  mat.disableLighting=true;mat.disableDepthWrite=true;
  mat.emissiveColor.set(.43,.28,.16);mat.alpha=.22;
  const wisps=data.world.speaker.filter(a=>a[1]<0).flatMap(([x,y,z])=>
    Array.from({length:4},(_,i)=>{
      const m=B.MeshBuilder.CreatePlane("steam",{size:4},g.scene);
      m.parent=g.zones.Zone2.root;
      m.material=mat;m.layerMask=2;m.billboardMode=B.Mesh.BILLBOARDMODE_ALL;
      return ()=>{const t=((options.motion?g.time*.13:0)+i/4)%1;
        m.position.set(x+Math.sin(t*6),y+t*6,z);
        m.visibility=Math.sin(t*Math.PI)*g.fire};
    }));
  g.steam=()=>{if(g.id==="pit")wisps.forEach(update=>update())};
}

// A single dynamic batch over the open court. World coordinates keep flakes
// attached to the street as the visitor turns around or walks up the steps.
function flurry(g){
  const rng=TEX.rng(404),mesh=new B.Mesh("forecourt snow",g.scene);
  const mat=mesh.material=new B.StandardMaterial("ice",g.scene);
  mesh.layerMask=1;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;
  mat.disableLighting=true;
  mat.emissiveColor.set(.71,.85,.93);
  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  mat.alpha=.55;
  // A stationary sky texture keeps the stars distinct from falling snow.
  const sky=B.MeshBuilder.CreateSphere("winter sky",{diameter:232,segments:24},g.scene);
  sky.position.z=-29;
  sky.layerMask=1;
  sky.isPickable=false;
  const night=sky.material=new B.StandardMaterial("night",g.scene);
  night.disableLighting=true;
  night.fogEnabled=night.backFaceCulling=false;
  night.diffuseColor.setAll(0);
  const n=1024,map=new Uint8Array(n*n*4),stars=TEX.rng(1980);
  for(let y=0;y<n;y++){
    const haze=Math.exp(-(((y-n/2)/85)**2));
    for(let i=4*y*n;i<4*(y+1)*n;i+=4){
      const star=stars()<.00034?75+stars()*96:0;
      map[i]=10+star+4*haze;map[i+1]=14+star+8*haze;
      map[i+2]=20+star+13*haze;map[i+3]=255;
    }
  }
  night.emissiveTexture=surfaceMap(g,map,n);
  const count=1550,points=new Float32Array(count*12);
  const flakes=Array.from({length:count},()=>[rng()*32-16,rng()*16,-16.2-rng()*27,.65+rng()*.67,.009+.018*rng()]);
  mesh.setVerticesData("position",points,true);
  mesh.setVerticesData("normal",Float32Array.from(points,(_,i)=>i%3===2?-1:0));
  mesh.setIndices(flakes.flatMap((_,i)=>[0,1,2,0,2,3].map(j=>4*i+j)));
  let last=-1;
  g.snow=()=>{
    const p=g.camera.position;
    sky.setEnabled(g.streetVisible&&(g.id==="exterior"||g.id==="ward"));
    const active=g.id==="exterior"&&options.motion;
    mesh.setEnabled(!!active);
    if(!active||g.time===last)return;
    const t=last=g.time,a=Math.cos(g.yaw),b=-Math.sin(g.yaw);
    for(let i=0;i<count;i++){
      const [x0,y0,z,v,r]=flakes[i];
      const x=x0+1.15*Math.sin(.45*t+y0)+.24*Math.sin(t*v+x0);
      const y=15.28-(y0+t*v)%16;
      const dx=p.x-x,dy=p.y-y,dz=p.z-z;
      const size=r*clamp((dx*dx+dy*dy+dz*dz-.55)*.5,0,1);
      const u=a*size,w=b*size,j=i*12;
      points[j]=x-u;points[j+1]=y;points[j+2]=z-w;
      points[j+3]=x;points[j+4]=y-size;points[j+5]=z;
      points[j+6]=x+u;points[j+7]=y;points[j+8]=z+w;
      points[j+9]=x;points[j+10]=y+size;points[j+11]=z;
    }
    mesh.updateVerticesData("position",points);
  };
}
