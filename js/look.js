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
  s.fogMode=B.Scene.FOGMODE_LINEAR;
  s.fogStart=5;s.fogEnd=48;
  s.fogDensity=.032;
  g.courtFog=new B.Color3(.06,.085,.10);
  s.fogColor=g.courtFog.clone();
  const street=g.streetMeshes;
  if(!g.opening)roomLighting(g,dir,street);
  const fill=new B.HemisphericLight("Court bounce",V.Up(),s);
  fill.groundColor.set(.19,.2,.22);
  fill.diffuse.set(.82,.89,.97);
  fill.intensity=.18;
  const axis=new V(.67,-.92,.79).normalize();
  const moon=new B.DirectionalLight("Court moon",axis,s);
  moon.position=new V(0,5,-22).subtract(axis.scale(45));
  moon.diffuse.set(.73,.84,.98);
  moon.intensity=.45;
  moon.shadowMinZ=1;moon.shadowMaxZ=85;moon.shadowFrustumSize=44;
  const hard=g.courtShadows=new B.ShadowGenerator(1024,moon);
  hard.bias=.00085;hard.normalBias=.038;
  hard.setDarkness(.28);
  const depth=hard.getShadowMap();
  depth.renderList=street.filter(m=>m.material.name!=="drift"&&!m.name.includes("_district_")&&!m.name.includes("_slab"));
  depth.refreshRate=0;
  const threshold=new B.PointLight("Door recess",new V(0,3.5,-15.1),s);
  threshold.diffuse.set(.82,.9,.97);
  threshold.intensity=.68;
  threshold.range=5.8;
  for(const light of [fill,moon,threshold]){
    light.includedOnlyMeshes=street.slice();
    light.specular.setAll(0);
  }
  flurry(g);
  if(g.opening){
    const strip=new B.PointLight("Airlock strip",new V(0,3.8,-11.7),s);
    strip.includedOnlyMeshes=street.filter(m=>/^approach_(airlock|lobby)_/.test(m.name));
    strip.diffuse.set(.72,.86,.96);
    strip.specular.setAll(0);
    strip.intensity=.86;
    strip.range=6;
    return;
  }
  airVolume(g);
  if(!g.short)vapor(g);
  else g.steam=()=>{};
  if(g.short){
    // A fixed source behind the fins. Cache only static geometry on the first lobby frame.
    const key=g.lantern=new B.SpotLight("Lantern",new V(-4.7,10.35,-5.8),
      new V(.57,-1,.24).normalize(),1.85,2,s);
    key.excludedMeshes=street.slice();
    key.diffuse.set(1,.74,.45);
    key.specular.setAll(0);
    key.intensity=2.45;
    key.range=19;
    key.shadowMinZ=.3;key.shadowMaxZ=21;
    key.setEnabled(false);
    const shade=new B.ShadowGenerator(512,key);
    shade.usePercentageCloserFiltering=true;
    shade.filteringQuality=B.ShadowGenerator.QUALITY_LOW;
    shade.bias=.0004;shade.normalBias=.03;
    shade.setDarkness(.28);
    shade.getShadowMap().refreshRate=0;
  }
}
function roomLighting(g,dir,street){
  const s=g.scene;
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
  g.pools=[0,1,2,3].map(i=>new B.PointLight("spill "+i,V.Zero(),s));
  for(const light of [sun,sky,...g.pools])light.excludedMeshes=street.slice();
}
function airVolume(g){
  const dust=[],rng=TEX.rng(314);
  for(const [x,y,z] of data.world.light){
    if(g.short&&z>=20)continue;
    const bottom=y>7&&z>26&&z<50?5.4:0;
    for(let i=0;i<37;i++){
      const t=rng();
      dust.push([x+4*rng()-2,bottom+(y-bottom)*.94*t,z+rng()*2-1,rng()*6]);
    }
  }
  const mat=g.inks.air=new B.StandardMaterial("mist",g.scene);
  mat.disableLighting=true;mat.emissiveColor.setAll(1);
  mat.alphaMode=B.Engine.ALPHA_ADD;
  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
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
    if(t-last<(g.camera.position.z< -17?.12:.05))return;
    last=t;
    dust.forEach(([x,y,z,q],i)=>{
      const v=t*.56+q;
      xyz[i*3]=x+.19*Math.sin(v);
      xyz[i*3+1]=y+.15*Math.cos(v);
      xyz[i*3+2]=z+.12*Math.cos(v*.7);
      rgba[4*i]=1;rgba[4*i+1]=.95;rgba[4*i+2]=.85;
      rgba[4*i+3]=.14+.1*Math.sin(v*2);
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
  const street=g.opening||p.z< -11.6||(!g.access.sealed&&Math.cos(g.yaw)<.94);
  if(g.streetVisible!==street)for(const m of g.streetMeshes)m.isVisible=street;
  g.streetVisible=street;
  const outside=ease((-8-p.z)/6);
  s.fogDensity=end?.013:core?.019: .032+.004*outside;
  s.fogColor.set(.029*outside,.044*outside,.065*outside);
  // Blend back to the original room atmosphere over the slab threshold.
  const court=g.opening?1:ease((-12-p.z)/1.2);
  s.fogMode=court===1?B.Scene.FOGMODE_LINEAR:B.Scene.FOGMODE_EXP2;
  if(court){
    s.fogDensity+=court*(.019-s.fogDensity);
    B.Color3.LerpToRef(s.fogColor,g.courtFog,court,s.fogColor);
  }
  s.clearColor.set(s.fogColor.r,s.fogColor.g,s.fogColor.b,1);
  if(street){
    const t=g.time;
    const glow=options.motion?1+.082*Math.sin(t*.87)+.027*Math.sin(t*1.63):1;
    g.circuit.emissiveColor.set(.87*glow,1.1*glow,1.17*glow);
  }
  if(g.opening){g.snow();return}
  const indoor=ease((p.z+14)/6);
  g.kit.fill=end?.14:pit?.275:core?.014:.078+.13*indoor+.465*outside;
  const hall=indoor*(1-ease((p.z-14)/6))*(g.id==="ward"?1:0);
  g.kit.fill+=(g.short?.21:.39)*hall;
  if(g.lantern){
    const active=g.zones.Zone1_Intake.ready&&p.z> -15&&p.z<4&&!g.finale?.called;
    if(active!==g.lantern.isEnabled()){
      if(active){
        const map=g.lantern.getShadowGenerator().getShadowMap();
        map.renderList=g.building.filter(m=>m.name.startsWith("intake_")&&m.isWorldMatrixFrozen&&
          ["shear","form","iron","steel"].includes(m.material.name));
        map.resetRefreshCounter();
      }
      g.lantern.setEnabled(active);
    }
  }
  g.sky.intensity=g.kit.fill;
  const heat=g.ignition;
  if(g.lenses)g.lenses.emissiveColor.set(.044+2.3*heat,.061+2.54*heat,.065+2.4*heat);
  g.day.intensity=g.kit.power=end?.49:pit?.17:core?.022:.075+.16*outside;
  if(g.shadowZone!==g.camera.layerMask){
    g.shadowZone=g.camera.layerMask;
    g.day.position=new V(0,0,[0,10,96,60,420,0,0,0,636][g.shadowZone]).subtract(g.kit.direction.scale(89));
    const map=g.shadows.getShadowMap();
    map.renderList=g.building.filter(m=>m.layerMask===g.shadowZone&&!m.name.startsWith("approach_district_")&&!m.name.startsWith("approach_slab")&&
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
  g.dust();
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
  // Static diamond billboards. A single time uniform animates the entire snowfall.
  const mat=mesh.material=new B.ShaderMaterial("ice",g.scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      attribute float velocity;
      uniform mat4 view, projection;
      uniform float elapsed;
      varying float depth;
      void main(){
        vec3 p=position;
        p.x+=1.15*sin(.45*elapsed+p.y)+.24*sin(elapsed*velocity+p.x);
        p.y=15.28-mod(p.y+elapsed*velocity,16.);
        vec4 eye=view*vec4(p,1.);
        depth=length(eye.xyz);
        eye.xy+=uv*smoothstep(.7,1.6,depth);
        gl_Position=projection*eye;
      }`,
    fragmentSource:`
      precision highp float;
      uniform vec3 fogTint;
      uniform vec2 fogRange;
      varying float depth;
      void main(){
        float visibility=clamp((fogRange.y-depth)/(fogRange.y-fogRange.x),0.,1.);
        gl_FragColor=vec4(mix(fogTint,vec3(.64,.77,.85),visibility),.53);
      }`
  },{attributes:["position","uv","velocity"],uniforms:["view","projection","elapsed","fogTint","fogRange"],needAlphaBlending:true});
  mesh.layerMask=1;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;

  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  const sky=g.opening?null:winterSky(g);
  const count=1550,points=[],corners=[],speeds=[],indices=[];
  for(let i=0;i<count;i++){
    const x=rng()*32-16,y=rng()*16,z=-16.2-rng()*27,v=.65+rng()*.67,r=.009+.018*rng();
    for(let j=0;j<4;j++){points.push(x,y,z);speeds.push(v)}
    corners.push(-r,0,0,-r,r,0,0,r);
    const k=i*4;
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  mat.setVector2("fogRange",new B.Vector2(g.scene.fogStart,g.scene.fogEnd));
  mesh.setVerticesData("position",points);
  mesh.setVerticesData("uv",corners);
  mesh.setVerticesData("velocity",speeds,false,1);
  mesh.setIndices(indices);
  g.snow=()=>{
    sky?.setEnabled(g.streetVisible&&(g.id==="exterior"||g.id==="ward"));
    const active=g.id==="exterior"&&options.motion;
    mesh.setEnabled(active);
    if(active)mat.setFloat("elapsed",g.time).setColor3("fogTint",g.scene.fogColor);
  };
}

function winterSky(g){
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
    const haze=Math.exp(-(((y-n/2)/190)**2));
    for(let i=4*y*n;i<4*(y+1)*n;i+=4){
      const star=stars()<.00012?36+stars()*46:0;
      map[i]=28+star+47*haze;map[i+1]=40+star+56*haze;
      map[i+2]=47+star+61*haze;map[i+3]=255;
    }
  }
  night.emissiveTexture=surfaceMap(g,map,n);
  return sky;
}
