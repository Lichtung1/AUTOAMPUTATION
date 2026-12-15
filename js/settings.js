// Quantize the finished image once, after bloom and ACES. The ordered
// pattern is fixed to the render grid and never moves with the camera.
B.Effect.ShadersStore.hospitalPrintPixelShader=`
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler;
uniform float levels;
uniform float amount;
uniform float wash;
// Same 4x4 thresholds and rounding as the local ps1.js.
float dwBayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float dwBayer4(vec2 a) { return dwBayer2(.5 * a) * .25 + dwBayer2(a); }
void main(void) {
  vec4 color=texture2D(textureSampler,vUV);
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
  g.print=new B.PostProcess("Screen print","hospitalPrint",["levels","amount","wash"],null,
    1,g.camera,B.Texture.NEAREST_SAMPLINGMODE,g.engine);
  g.print.onApply=effect=>{
    effect.setFloat("wash",g.wash||0);
    effect.setFloat("levels",g.prefs.dither&&g.prefs.bits<8?2**g.prefs.bits-1:0);
    effect.setFloat("amount",g.prefs.dither?g.prefs.strength:0);
  };
}
function settings(g){
  const prefs=g.prefs={walk:2.85,turn:1.98,dither:params.get("grit")!=="0",strength:.3,
    fast:false,bits:5,scale:300,brightness:exposure,bloom:.29,volume:80};
  const menu=$("#settings"),button=$("#configure");
  function toggle(){
    release();
    g.menu=!g.menu;
    menu.hidden=!g.menu;
    button.setAttribute?.("aria-expanded",String(g.menu));
    if(g.menu)$("#close").focus?.();
    else button.focus?.({preventScroll:true});
  }
  button.onclick=$("#close").onclick=toggle;
  addEventListener("keydown",e=>{
    if(e.key==="Escape"&&!e.repeat&&!BOOT.waiting)toggle();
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
        B.MaterialFlags.BumpTextureEnabled=detail;
        B.MaterialFlags.SpecularTextureEnabled=detail;
        B.MaterialFlags.ReflectionTextureEnabled=detail;
        if(detail)g.shadowZone=null;
      }
      if(key==="brightness")g.scene.imageProcessingConfiguration.exposure=1.34*prefs.brightness;
      if(key==="bloom")g.pipeline.bloomWeight=prefs.bloom;
      if(key==="volume")SOUND.volume(prefs.volume/100);
    };
  }
}
