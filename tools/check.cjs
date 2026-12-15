// Exercise the exterior and collision bounds in Babylon NullEngine.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert");
const B=require("../vendor/babylon");
const elements={},listeners={};
const html=fs.readFileSync("index.html","utf8");
const h=process.env.WINTER?600:300,w=Math.round(649*h/300);
class HarnessEngine extends B.NullEngine {
  constructor(){
    super({renderWidth:w,renderHeight:h});
    // Exercise Babylon's WebGL 2 / half-float selection without claiming GPU output.
    if(process.env.HDR){
      this._features.supportShadowSamplers=true;
      this.getCaps().textureHalfFloatRender=true;
    }
  }
  runRenderLoop(frame){this.frame=frame}
  getDeltaTime(){return 16}
}
const element=()=>({style:{},hidden:true,dataset:{},getContext:()=>({}),append(){},replaceChildren(){},classList:{add(){},remove(){},toggle(){}},querySelector:element,
  offsetWidth:108,setPointerCapture(){},getBoundingClientRect:()=>({left:0,right:180,top:0,bottom:168,width:180,height:168})});
// Record scheduled audio events without needing a sound card.
const scheduled=[];
const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const audioNode=()=>({frequency:param(),gain:param(),Q:param(),connect(){},disconnect(){},
  start(t){scheduled.push(t)},stop(){}});
class TestAudio{
  constructor(){this.sampleRate=24000;this.state="running";this.destination={};this.currentTime=0}
  createGain(){return audioNode()}
  createOscillator(){return audioNode()}
  createBufferSource(){return audioNode()}
  createBiquadFilter(){return audioNode()}
  createConvolver(){return audioNode()}
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
}
const ctx=vm.createContext({URL,Promise,btoa,atob,TextDecoder,TextEncoder,Uint8Array,Float32Array,ArrayBuffer,DataView,Uint16Array,Uint32Array,Math,AudioContext:TestAudio,BABYLON:{...B,Engine:HarnessEngine},performance,BOOT:{set(){},fail(e){throw e},done(){}},console,location:{protocol:"file:",search:process.env.QUERY||"?"},URLSearchParams,innerWidth:844,innerHeight:390,
  document:{body:{appendChild(script){
    run(fs.readFileSync(script.src,"utf8"));
    script.onload();
  }},createElement:()=>({getContext:()=>({})}),querySelector:s=>{
    if(s.startsWith("#"))assert(html.includes('id="'+s.slice(1)+'"'),s);
    return elements[s]??=element();
  }},addEventListener(type,fn){(listeners[type]??=[]).push(fn)},matchMedia:()=>({matches:false}),Audio:class{},clearTimeout,setTimeout:(fn,ms)=>{if(ms===170)ctx.transition=fn}});
ctx.window=ctx;
if(process.env.RIG==="http"){
  ctx.location.protocol="https:";
  ctx.btoa=btoa;
  ctx.fetch=async path=>{
    const url=new URL(path,"https://example.test/game/");
    assert(url.pathname.startsWith("/game/models/"));
    const content=fs.readFileSync(url.pathname.slice(6));
    return {ok:true,url:url.href,json:()=>JSON.parse(content),arrayBuffer:()=>content};
  };
}
const run=s=>vm.runInContext(s,ctx);
vm.runInNewContext(fs.readFileSync("vendor/babylon.glTF2FileLoader.min.js","utf8"),{Promise,BABYLON:B,console,atob,TextDecoder,TextEncoder,setTimeout,clearTimeout,Uint8Array,Float32Array,ArrayBuffer,DataView,Uint16Array,Uint32Array,performance});
for(const [,name] of fs.readFileSync("js/loader.js","utf8").matchAll(/"(js\/[^"]+\.js)"/g)){
  if(name==="js/geometry.js"&&ctx.location.protocol!=="file:")continue;
  run(fs.readFileSync(name,"utf8"));
}
const g=run("game");
// GPU readiness is not a meaningful condition in NullEngine.
g.scene.executeWhenReady=fn=>fn();
const step=run("()=>tick(game,1/60)");
function advance(seconds){
  for(let i=0;i<Math.round(seconds*60);i++)step();
}
function keyEvent(type,key){
  for(const listener of listeners[type])listener({key,code:key,preventDefault(){}});
}
const hold=key=>keyEvent("keydown",key),stop=()=>run("release()");
(async()=>{
  await g.ready;
  ctx.SOUND.resume();
  assert(g.streetMeshes.length && g.streetMeshes.every(m=>m.name.startsWith("approach_")));
  assert.equal(g.slabGap,0);
  assert.equal(g.scene.fogMode,B.Scene.FOGMODE_LINEAR);
  g.scene.render();
  hold("w");advance(18);stop();
  assert.equal(g.slabGap,2.4);
  assert(g.player.position.z<=-8.94 && g.player.position.z> -9.1);
  for(const [side,slab] of g.slabs)assert.equal(slab.position.x,side*2.4);
  g.scene.render();
  hold("s");advance(5);stop();
  assert(g.player.position.z< -18);
  console.log("Exterior, entrance and return passed",ctx.location.protocol);
  g.scene.dispose();
})().catch(e=>{console.error(e);process.exitCode=1});
