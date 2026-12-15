const lockPrompt=$("#use"),lockHint=lockPrompt.textContent,
  denied="[LOCKED] · Follow the cross to the main hospital entrance";
function trySideDoor(){
  if(game.menu||lockPrompt.hidden||game.time<game.lockUntil)return;
  game.lockUntil=game.time+.65;
  SOUND.play("catch");
  lockPrompt.textContent=denied;
}
lockPrompt.onclick=trySideDoor;
addEventListener("keydown",e=>{
  if(e.code==="KeyF"&&!e.repeat)trySideDoor();
});

function accessStep(g,dt){
  const p=g.player.position;
  const visible=!g.menu&&g.sideDoors.some(({x,z})=>
    Math.abs(p.z-z)<1.72&&Math.abs(p.x-x)<2.5&&Math.sign(x)*Math.sin(g.yaw)>.45);
  if(lockPrompt.hidden===visible)lockPrompt.hidden=!visible;
  if(visible&&!(g.time<g.lockUntil)&&lockPrompt.textContent===denied)
    lockPrompt.textContent=lockHint;

  // One-way stair trigger. Each moving leading edge also defines its collision plane.
  if(g.slabStart===undefined&&p.z>=-17.45&&p.z<=-12&&Math.abs(p.x)<5.2){
    g.slabStart=g.time;
    SOUND.play("latch");
  }
  if(g.slabStart!==undefined&&g.slabGap<2.4){
    g.slabGap=2.4*ease((g.time-g.slabStart)/2.5);
    for(const [side,slab] of g.slabs)slab.position.x=side*g.slabGap;
  }
}
