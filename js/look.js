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

const outdoorLighting={
  ambient:0,skyR:.9,skyG:.94,skyB:.98,groundR:.09,groundG:.13,groundB:.19,
  moon:.2,elevation:45.6,azimuth:180,
  cross:.6,range:6.6,decay:.85,entrance:.77,side:.33,fog:1.48,
  bollards:.12,
  bottomCount:6,bottomIntensity:4.34,bottomHeight:0,bottomSpread:.98,bottomTilt:0,bottomRoll:-29,bottomAngle:1.02,
  topCount:6,topIntensity:4.34,topHeight:0,topSpread:.98,topTilt:0,topRoll:.5,topAngle:1.1
};

function lighting(g){
  const s=g.scene;
  s.fogMode=B.Scene.FOGMODE_LINEAR;

  g.courtFog=new B.Color3(.245,.315,.405);
  s.fogColor=g.courtFog.clone();
  g.circuit.setColor3("fogTint",s.fogColor);
  s.clearColor.set(s.fogColor.r,s.fogColor.g,s.fogColor.b,1);
  const street=g.streetMeshes;
  const fill=new B.HemisphericLight("Court bounce",V.Up(),s);
  const moon=new B.DirectionalLight("Court moon",new V(1,-1,1),s);
  moon.diffuse.set(.73,.84,.98);
  moon.shadowMinZ=1;moon.shadowMaxZ=85;moon.shadowFrustumSize=44;
  let depth;
  g.courtShadow=active=>{
    if(!active){
      g.courtShadows.dispose();
      g.courtShadows=null;
      depth=null;
      return;
    }
    const hard=g.courtShadows=new B.ShadowGenerator(2048,moon);
    hard.bias=.00045;hard.normalBias=.022;
    hard.setDarkness(.09);
    depth=hard.getShadowMap();
    depth.renderList=street.filter(m=>m.material.name!=="drift"&&!m.name.includes("_district_")&&!m.name.includes("_slab"));
    depth.refreshRate=0;
  };
  g.courtShadow(true);
  const threshold=new B.PointLight("Door recess",new V(0,3.5,-15.1),s);
  threshold.diffuse.set(.82,.9,.97);
  threshold.range=5.8;
  for(const light of [fill,moon,threshold]){
    light.includedOnlyMeshes=street.concat(...g.annexes.map(room=>room.outside));
    light.specular.setAll(0);
  }
  const snow=flurry(g);
  const tube=street.find(m=>m.name==="approach_lamp");
  tube.material=tube.material.clone("Entrance tube");
  const cfg=g.outdoor;
  g.applyOutdoor=key=>{
    g.refreshLights?.();
    fill.intensity=cfg.ambient;
    fill.diffuse.set(cfg.skyR,cfg.skyG,cfg.skyB);
    fill.groundColor.set(cfg.groundR,cfg.groundG,cfg.groundB);
    moon.intensity=cfg.moon;
    if(!key||key==="elevation"||key==="azimuth"){
      const el=cfg.elevation*Math.PI/180,az=cfg.azimuth*Math.PI/180;
      const axis=new V(Math.cos(el)*Math.sin(az),-Math.sin(el),Math.cos(el)*Math.cos(az));
      moon.direction=axis;
      moon.position=new V(0,5,-22).subtract(axis.scale(45));
      depth?.resetRefreshCounter();
    }
    g.halo.intensity=cfg.cross;
    g.halo.range=cfg.range;
    threshold.intensity=cfg.entrance;
    tube.material.emissiveColor.set(1.12,1.46,1.6).scaleInPlace(cfg.entrance/.77);
    g.circuit.setFloat("pulse",cfg.cross/.6);
    for(const light of g.sideLights)light.intensity=cfg.side;
    for(const light of g.bollardLights)light.intensity=cfg.bollards;
    if(!key||key.startsWith("bottom")||key.startsWith("top"))g.poseFacade(cfg,key);
    if(g.id!=="exterior")return;
    // In linear mode density scales inverse visibility distance.
    const density=Math.max(.001,cfg.fog);
    s.fogStart=20/density;
    s.fogEnd=72/density;
    const range=new B.Vector2(s.fogStart,s.fogEnd);
    for(const mat of [snow,g.circuit])mat.setVector2("fogRange",range);
  };
  const strip=new B.PointLight("Airlock strip",new V(0,3.8,-11.7),s);
  strip.includedOnlyMeshes=street.filter(m=>/^approach_(airlock|lobby)_/.test(m.name));
  strip.diffuse.set(.72,.86,.96);
  strip.specular.setAll(0);
  strip.intensity=.86;
  strip.range=6;
}

function atmosphere(g){
  if(g.id==="triage"){g.triage.pulse(g.time);return}
  const t=g.time;
  const glow=options.motion?1+.082*Math.sin(t*.87)+.027*Math.sin(t*1.63):1;
  g.circuit.setFloat("pulse",glow*g.outdoor.cross/.6);
  g.snow();
}

function flurry(g){
  const rng=TEX.rng(404),mesh=new B.Mesh("forecourt snow",g.scene);
  // Feathered billboards. A single time uniform animates the entire snowfall.
  const mat=mesh.material=new B.ShaderMaterial("ice",g.scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      attribute float velocity;
      uniform mat4 view, projection;
      uniform float elapsed;
      varying float depth, opacity;
      varying vec2 flake;
      void main(){
        vec3 p=position;
        p.x+=1.15*sin(.45*elapsed+p.y)+.24*sin(elapsed*velocity+p.x);
        p.y=15.28-mod(p.y+elapsed*velocity,16.);
        vec4 eye=view*vec4(p,1.);
        depth=length(eye.xyz);
        flake=sign(uv);
        opacity=.38+.32*fract(position.x*13.71+position.z*7.39);
        if(abs(p.x)>14.7 && abs(p.z+27.)<2.7 && p.y<3.1)opacity=0.;
        eye.xy+=uv*smoothstep(.7,1.6,depth);
        gl_Position=projection*eye;
      }`,
    fragmentSource:`
      precision highp float;
      uniform vec3 fogTint;
      uniform vec2 fogRange;
      varying float depth, opacity;
      varying vec2 flake;
      void main(){
        float visibility=clamp((fogRange.y-depth)/(fogRange.y-fogRange.x),0.,1.);
        // Six soft tips around a round core, stable as the flake drifts.
        float r=length(flake);
        vec2 n=flake/max(r,.001);
        float spoke=abs(n.x*(n.x*n.x-3.*n.y*n.y));
        float alpha=1.-smoothstep(.08,.72+.28*spoke*spoke,r);
        gl_FragColor=vec4(mix(fogTint,vec3(.64,.77,.85),visibility),opacity*alpha);
      }`
  },{attributes:["position","uv","velocity"],uniforms:["view","projection","elapsed","fogTint","fogRange"],needAlphaBlending:true});
  mesh.layerMask=1;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;

  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  const count=1550,points=[],corners=[],speeds=[],indices=[];
  for(let i=0;i<count;i++){
    const x=rng()*32-16,y=rng()*16,z=-16.2-rng()*27,v=.65+rng()*.67,r=.016+.03*rng();
    for(let j=0;j<4;j++){points.push(x,y,z);speeds.push(v)}
    corners.push(-r,-r,r,-r,r,r,-r,r);
    const k=i*4;
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  mesh.setVerticesData("position",points);
  mesh.setVerticesData("uv",corners);
  mesh.setVerticesData("velocity",speeds,false,1);
  mesh.setIndices(indices);
  g.snow=()=>{
    const active=g.id==="exterior"&&options.motion;
    mesh.setEnabled(active);
    if(active)mat.setFloat("elapsed",g.time).setColor3("fogTint",g.scene.fogColor);
  };
  return mat;
}
