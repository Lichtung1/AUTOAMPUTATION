const lockPrompt=$("#use"),lockHint=lockPrompt.textContent,
  denied="[LOCKED] · Follow the cross to the main hospital entrance";
const terminal=$("#terminal");
$("#disconnect").onclick=()=>terminal.close();
terminal.onclose=()=>{
  game.terminal=false;
  release();
};

function interaction(g){
  if(g.menu||g.transition||g.terminal||BOOT.waiting)return;
  const {x,z}=g.player.position;
  if(g.id==="triage"){
    if(z<2.15&&Math.abs(x)<1.9)return "exit";
    if(z<7&&Math.hypot(x,z-7.2)<2.15)return "terminal";
  }else{
    if(z>=-14.85&&z<=-8.9&&Math.abs(x)<2.1)return "enter";
    if(g.sideDoors.some(door=>Math.abs(z-door.z)<1.72&&Math.abs(x-door.x)<2.5&&
      Math.sign(door.x)*Math.sin(g.yaw)>.45))return "side";
  }
}

function useEntrance(key){
  const action=interaction(game);
  if(!action||key&&key!==(action==="side"?"KeyF":"KeyE"))return;
  if(action==="side"){
    if(game.time<game.lockUntil)return;
    game.lockUntil=game.time+.65;
    SOUND.play("catch");
    return;
  }
  release();
  game.velocity.setAll(0);
  lockPrompt.hidden=true;
  if(action==="terminal"){
    game.terminal=true;
    terminal.showModal();
  }else{
    game.transition={start:game.time,inside:action==="enter"};
    SOUND.play("latch");
  }
}
lockPrompt.onclick=()=>useEntrance();
addEventListener("keydown",e=>{
  if(!e.repeat&&(e.code==="KeyE"||e.code==="KeyF"))useEntrance(e.code);
});

function changeZone(g,inside){
  const {scene,triage}=g;
  g.id=inside?"triage":"exterior";
  g.bounds=inside?triage.bounds:g.courtBounds;
  g.camera.layerMask=inside?2:1;
  triage.activate(inside);
  g.player.position.set(0,0,inside?1.55:-14.35);
  g.yaw=g.targetYaw=inside?0:Math.PI;
  g.pitch=g.targetPitch=g.stairPitch=g.swing=0;
  g.lastTilt=g.time;
  g.room=inside?triage.room:data.rooms.exterior;
  // Enter even silent rooms to switch acoustics and retire the previous audio bus.
  SOUND.enter(g.room);
  scene.fogColor.copyFrom(inside?triage.fog:g.courtFog);
  const {r,g:green,b}=scene.fogColor;
  scene.clearColor.set(r,green,b,1);
  if(inside){
    scene.fogStart=2.8;
    scene.fogEnd=18;
  }else g.applyOutdoor();
  g.snow();
  follow(g,0);
}

const prompts={enter:"[E] ENTER ANNEX",exit:"[E] EXIT TO COURTYARD",terminal:"[E] ACCESS TERMINAL"};
function accessStep(g){
  const fade=g.transition;
  if(fade){
    const t=(g.time-fade.start)/.32;
    g.wash=-ease(Math.min(t,2-t));
    if(t>=1&&!fade.switched){
      fade.switched=true;
      changeZone(g,fade.inside);
    }
    if(t<2)return;
    g.transition=null;
  }
  const action=interaction(g);
  lockPrompt.hidden=!action;
  if(action){
    const label=action==="side"?(g.time<g.lockUntil?denied:lockHint):prompts[action];
    if(lockPrompt.textContent!==label){
      lockPrompt.textContent=label;
      lockPrompt.setAttribute("aria-keyshortcuts",action==="side"?"F":"E");
    }
  }
  if(g.id!=="exterior")return;
  const p=g.player.position;
  if(g.slabStart===undefined&&p.z>=-17.45&&p.z<=-12&&Math.abs(p.x)<5.2){
    g.slabStart=g.time;
    SOUND.play("latch");
  }
  if(g.slabStart!==undefined&&g.slabGap<2.4){
    g.slabGap=2.4*ease((g.time-g.slabStart)/2.5);
    for(const [side,slab] of g.slabs)slab.position.x=side*g.slabGap;
  }
}
