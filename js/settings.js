// Quantize the finished image once, after bloom and ACES. The ordered
// pattern is fixed to the render grid and never moves with the camera.
B.Effect.ShadersStore.hospitalPrintPixelShader=`
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler;
uniform float levels;
uniform float amount;
uniform float wash;
uniform vec2 breath;
uniform vec2 grainFrame; // temporal offset, amplitude
// Same 4x4 thresholds and rounding as the local ps1.js.
float dwBayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float dwBayer4(vec2 a) { return dwBayer2(.5 * a) * .25 + dwBayer2(a); }
void main(void) {
  vec4 color=texture2D(textureSampler,vUV);
  // Stagger soft particles from below the lens before the dither pass.
  vec2 p=vec2((vUV.x-.5)*breath.y,vUV.y);
  if(breath.x>=0. && abs(p.x)<.48 && p.y<.65){
    float vapor=0.;
    float cycle=floor(breath.x/2.85);
    for(int i=0;i<12;i++){
      float n=float(i);
      float age=clamp((mod(breath.x,2.85)-n*.041)/1.55,0.,1.);
      vec2 drift=vec2(.13*sin(n*2.4)+.095*sin(cycle*2.1+.5),.4+.1*cos(n*4.));
      vec2 q=(p-vec2(0.,-.065)-drift*sqrt(age))/(.034+.15*age);
      vapor+=.073*smoothstep(0.,.2,age)*(1.-smoothstep(.24,1.,age))
             *exp(-2.8*dot(q,q));
    }
    color.rgb=mix(color.rgb,vec3(.87,.93,1.),vapor);
  }
  // Monochrome film grain at render resolution, quantized with the scene.
  vec2 cell=gl_FragCoord.xy+grainFrame.x*vec2(17.,31.);
  float grain=fract(52.9829189*fract(dot(cell,vec2(.06711056,.00583715))));
  color.rgb+=(grain-.5)*grainFrame.y;
  if(levels>0.0){
    color.rgb+=(dwBayer4(gl_FragCoord.xy)-.5)*amount/levels;
    color.rgb=floor(color.rgb*levels+.5)/levels;
  }
  if(wash<0.0)color.rgb*=1.0+wash;
  if(wash>0.0){
    float cut=levels>0.0 ? step(dwBayer4(gl_FragCoord.xy)+.03125,wash) : wash;
    color.rgb=mix(color.rgb,vec3(1.),cut);
  }
  gl_FragColor=color;
}`;
function printPass(g){
  g.print=new B.PostProcess("Screen print","hospitalPrint",["levels","amount","wash","breath","grainFrame"],null,
    1,g.camera,B.Texture.NEAREST_SAMPLINGMODE,g.engine);
  g.print.onApply=effect=>{
    const outdoors=g.id==="exterior"&&Math.abs(g.player.position.x)<15&&g.player.position.z < -12.84;
    effect.setFloat2("breath",outdoors&&options.motion?g.time:-1,g.engine.getAspectRatio(g.camera));
    // Keep exterior mist grain below half a five-bit step peak to peak.
    effect.setFloat2("grainFrame",options.motion?Math.floor(g.time*12)%64:0,g.id==="exterior"?.014:.047);
    effect.setFloat("wash",g.wash||0);
    effect.setFloat("levels",g.prefs.dither&&g.prefs.bits<8?2**g.prefs.bits-1:0);
    effect.setFloat("amount",g.prefs.dither?g.prefs.strength:0);
  };
}
function settings(g){
  const prefs=g.prefs={walk:2.85,turn:1.98,dither:params.get("grit")!=="0",strength:PS1.dither,
    fast:false,bits:PS1.colorBits,scale:PS1.lines,brightness:exposure,bloom:.29,volume:80};
  const menu=$("#settings"),button=$("#configure");
  const screenButton=$("#fullscreen"),screenHelp=$("#screenHelp");
  function screenState(){
    const active=document.fullscreenElement||document.webkitFullscreenElement;
    const enabled=document.fullscreenEnabled||document.webkitFullscreenEnabled;
    screenButton.hidden=!active&&!enabled;
    screenButton.textContent=active?"Exit fullscreen":"Enter fullscreen";
    screenHelp.hidden=true;
    if(!enabled&&!active&&navigator.maxTouchPoints&&!matchMedia("(display-mode: standalone)").matches){
      screenHelp.textContent="For a larger view, add the game to your Home Screen and open it as a web app.";
      screenHelp.hidden=false;
    }
  }
  screenButton.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(document.webkitFullscreenElement)await document.webkitExitFullscreen();
      else await BOOT.enterScreen();
    }catch{
      screenHelp.textContent="Fullscreen unavailable. Try opening the game in its own browser tab.";
      screenHelp.hidden=false;
    }
  };
  for(const event of ["fullscreenchange","webkitfullscreenchange"])document.addEventListener(event,screenState);
  screenState();
  function toggle(){
    if(g.transition||g.terminal)return;
    release();
    g.menu=!g.menu;
    if(g.menu&&document.pointerLockElement)document.exitPointerLock();
    menu.hidden=!g.menu;
    button.setAttribute?.("aria-expanded",String(g.menu));
    if(g.menu)$("#close").focus?.();
    else button.focus?.({preventScroll:true});
  }
  button.onclick=$("#close").onclick=toggle;
  addEventListener("keydown",e=>{
    if(g.transition||g.terminal||e.defaultPrevented)return;
    if(e.key==="Escape"&&!e.repeat&&!BOOT.waiting)toggle();
    if(e.key.toLowerCase()==="l"&&!e.repeat&&!BOOT.waiting&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      const panel=$("#outdoor");
      if(g.menu&&panel.open){toggle();return}
      if(!g.menu)toggle();
      panel.open=true;
      menu.scrollTop=0;
      panel.querySelector("summary").focus();
    }
  });
  const presets=menu.querySelectorAll?.("[data-lines]")||[];
  function selectPreset(){
    for(const item of presets)item.setAttribute("aria-pressed",Number(item.dataset.lines)===prefs.scale);
  }
  for(const item of presets)item.onclick=()=>{
    $("#scale").value=item.dataset.lines;
    $("#scale").oninput();
  };
  selectPreset();
  function syncBloom(){
    const enabled=!prefs.fast&&prefs.bloom>0;
    if(g.pipeline.bloomEnabled===enabled)return;
    // Keep the final color quantization after the rebuilt pipeline.
    g.camera.detachPostProcess(g.print);
    g.pipeline.bloomEnabled=enabled;
    g.pipeline.prepare();
    g.camera.attachPostProcess(g.print);
  }
  for(const key of Object.keys(prefs)){
    const item=$("#"+key);
    const checkbox=typeof prefs[key]==="boolean";
    const output=checkbox?null:$("#"+key+"Value");
    if(checkbox)item.checked=prefs[key];
    else item.value=output.textContent=prefs[key];
    item.oninput=()=>{
      if(checkbox)prefs[key]=item.checked;
      else prefs[key]=Number(output.textContent=item.value);
      if(key==="scale"){selectPreset();g.resize()}
      if(key==="fast"){
        // Babylon shares these sampling switches across existing and streamed materials.
        const detail=!prefs.fast;
        g.scene.shadowsEnabled=detail;
        syncBloom();
        B.MaterialFlags.BumpTextureEnabled=detail;
        B.MaterialFlags.SpecularTextureEnabled=detail;
        if(detail)g.shadowZone=null;
      }
      if(key==="brightness")g.scene.imageProcessingConfiguration.exposure=1.34*prefs.brightness;
      if(key==="bloom"){
        g.pipeline.bloomWeight=prefs.bloom;
        syncBloom();
      }
      if(key==="volume")SOUND.volume(prefs.volume/100);
    };
  }
}

function outdoorControls(g){
  const cfg=g.outdoor,container=$("#lightSliders"),copy=$("#copyLights");
  const resets=[],refresh=[];
  g.refreshLights=()=>refresh.forEach(update=>update());
  let group;
  function section(title){
    group=document.createElement("details");
    const header=document.createElement("summary");
    header.textContent=title;
    group.append(header);
    container.append(group);
  }
  function slider(key,title,max=1,min=0,step=.01){
    const row=document.createElement("div"),label=document.createElement("label");
    const reset=document.createElement("button"),input=document.createElement("input");
    const value=document.createElement("output");
    Object.assign(input,{type:"range",min,max,step,value:cfg[key],id:"light-"+key});
    value.setAttribute("for",input.id);
    value.textContent=input.value;
    input.oninput=()=>{
      value.textContent=input.value;
      cfg[key]=Number(input.value);
      g.applyOutdoor(key);
    };
    refresh.push(()=>{
      input.value=cfg[key];
      value.textContent=input.value;
    });
    function restore(){
      cfg[key]=outdoorLighting[key];
      input.value=cfg[key];
      value.textContent=input.value;
    }
    resets.push(restore);
    reset.type="button";
    reset.textContent="↺";
    reset.title="Reset "+title;
    reset.setAttribute("aria-label",reset.title);
    reset.onclick=()=>{
      restore();
      g.applyOutdoor(key);
    };
    label.append(title,input,value);
    row.append(label,reset);
    group.append(row);
  }
  section("Atmosphere & Key Light");
  slider("ambient","Hemisphere",3);
  for(const channel of "RGB")slider("sky"+channel,"Sky · "+channel);
  for(const channel of "RGB")slider("ground"+channel,"Ground · "+channel);
  slider("moon","Moonlight",4);
  slider("elevation","Elevation °",89,1);
  slider("azimuth","Azimuth °",180,-180);
  slider("fog","Fog density ×",5);
  section("Cross & Courtyard Practicals");
  slider("cross","Cross spill",5);
  slider("range","Range · m",30,.1,.1);
  slider("decay","Decay",5,.1,.05);
  slider("entrance","Entrance tube",5);
  slider("side","Side tubes",5);
  slider("bollards","Courtyard bollards",.5);
  for(const tier of ["bottom","top"]){
    section("Facade Uplights — "+(tier==="bottom"?"Bottom":"Top")+" Tier");
    slider(tier+"Count","Count",6,0,2);
    slider(tier+"Intensity","Intensity",8);
    slider(tier+"Height","Height · m",1,-1);
    slider(tier+"Spread","Spread ×",1.5,.5);
    slider(tier+"Tilt","Pitch / tilt °",45,-45,.5);
    slider(tier+"Roll","Z-roll °",180,-180,.5);
    slider(tier+"Angle","Cone size / angle · rad",1.1,.15);
  }
  $("#resetLights").onclick=()=>{
    for(const restore of resets)restore();
    g.applyOutdoor();
  };
  let timer;
  copy.onclick=async()=>{
    const fields=Object.entries(cfg).map(([key,value])=>"  "+key+": "+value);
    const snippet="const outdoorLighting = {\n"+fields.join(",\n")+"\n};";
    let ok=false;
    try{
      await navigator.clipboard.writeText(snippet);
      ok=true;
    }catch{
      const area=document.createElement("textarea");
      area.value=snippet;
      copy.after(area);
      area.select();
      try{ok=document.execCommand("copy")}catch{}
      area.remove();
      copy.focus();
    }
    copy.textContent=ok?"Copied":"Copy failed";
    clearTimeout(timer);
    timer=setTimeout(()=>copy.textContent="Copy Lighting Values",1500);
  };
}
