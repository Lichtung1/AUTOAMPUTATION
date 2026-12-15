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
  const s=g.scene;
  s.fogMode=B.Scene.FOGMODE_LINEAR;
  s.fogStart=5;s.fogEnd=48;
  s.fogDensity=.019;
  g.courtFog=new B.Color3(.06,.085,.10);
  s.fogColor=g.courtFog.clone();
  s.clearColor.set(s.fogColor.r,s.fogColor.g,s.fogColor.b,1);
  const street=g.streetMeshes;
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
  const strip=new B.PointLight("Airlock strip",new V(0,3.8,-11.7),s);
  strip.includedOnlyMeshes=street.filter(m=>/^approach_(airlock|lobby)_/.test(m.name));
  strip.diffuse.set(.72,.86,.96);
  strip.specular.setAll(0);
  strip.intensity=.86;
  strip.range=6;
}

function atmosphere(g){
  const t=g.time;
  const glow=options.motion?1+.082*Math.sin(t*.87)+.027*Math.sin(t*1.63):1;
  g.circuit.emissiveColor.set(.87*glow,1.1*glow,1.17*glow);
  g.snow();
}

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
    const active=g.id==="exterior"&&options.motion;
    mesh.setEnabled(active);
    if(active)mat.setFloat("elapsed",g.time).setColor3("fogTint",g.scene.fogColor);
  };
}
