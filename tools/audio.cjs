// Exercise actual gesture handlers with a controllable Web Audio clock.
const assert=require("node:assert/strict"), vm=require("node:vm"),fs=require("node:fs");
const rooms=require("../data/rooms.json"), sound=require("../data/sound.json");
const ui={},handlers={},warnings=[],notes=[];
let context,deny=true;
const param=()=>({setTargetAtTime(value){this.value=value},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({gain:param(),frequency:param(),Q:param(),pan:param(),connect(){},disconnect(){},
  start(t){if(t!==undefined)notes.push([this.frequency.value,t])},stop(){}});
class Audio {
  constructor(){context=this;this.state="suspended";this.currentTime=0;this.sampleRate=44100}
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
  createGain=node;createConvolver=node;createBufferSource=node;createBiquadFilter=node;
  createOscillator=node;
  createStereoPanner(){return this.panner=node()}
  createDelay(){return this.delay={...node(),delayTime:param()}}
  async resume(){
    if(deny)throw Error("gesture rejected");
    this.change("running");
  }
  change(state){this.state=state;this.onstatechange()}
}
const env=vm.createContext({atob,ASSETS:{data:{sound,intercom:require("../data/intercom.json")}},console:{warn:e=>warnings.push(e)},setTimeout(){},
  webkitAudioContext:Audio,$:id=>ui[id]??={},addEventListener:(type,fn)=>handlers[type]=fn});
env.window=env;
for(const script of ["audio","beats"])vm.runInContext(fs.readFileSync("js/"+script+".js","utf8"),env);
const s=env.SOUND;
env.controls({});
s.enter(rooms.ward);
const opening=new Audio();
env.BOOT={audio:opening};
handlers.pointerdown({});
setImmediate(()=>{
  const label=()=>ui["#sound"].textContent;
  assert.equal(warnings.length,1);
  assert.equal(context,opening);
  assert.equal(env.BOOT.audio,null);
  assert.equal(label(),"Tap for sound");
  deny=false;
  handlers.pointerup({});
  assert.equal(label(),"Sound on");
  context.change("interrupted");
  assert.equal(label(),"Tap for sound");
  handlers.keydown({code:"KeyW"});
  assert.equal(label(),"Sound on");
  handlers.keydown({code:"KeyM"});
  handlers.pointerdown({});
  assert.equal(label(),"Muted");
  handlers.keydown({code:"KeyM"});
  assert.equal(label(),"Sound on");
  context.change("closed");
  handlers.pointerdown({});
  assert.equal(label(),"Sound on");
  s.enter(rooms.ward);
  s.announce("call");
  for(const t of [0,.44,1.12]){context.currentTime=t;s.step("stone")}
  s.enter(rooms.prep);
  context.currentTime=2;
  notes.length=0;
  s.repeat();
  assert.deepEqual(notes.filter(n=>n[0]===sound.carrier).map(n=>Math.round(n[1]*1000)),[2027,2467,3147]);
  s.reflection("metal",.6,5);
  assert.equal(context.panner.pan.value,.6);
  s.announce("route");
  s.enter(rooms.veins);
  s.tick({x:0,z:-3},0,0);
  const distant=context.delay.delayTime.value;
  assert(context.panner.pan.value<0);
  s.tick({x:0,z:-3},0,Math.PI);
  assert(context.panner.pan.value>0);
  s.tick({x:-1.43,z:80},1);
  assert(context.delay.delayTime.value<distant);
  s.play("ring");
  assert(notes.some(([hz])=>sound.ring.includes(hz)));
  console.log("Gesture recovery, speech, speaker echoes, movement and phone bearing passed");
});
