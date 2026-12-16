const B=BABYLON,V=B.Vector3,$=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
const options={motion:!matchMedia("(prefers-reduced-motion: reduce)").matches};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function ease(n){
  const t=clamp(n,0,1);
  return t*t*(3-2*t);
}
function aim(g,dx,dy){
  if(g.playback||BOOT.waiting||g.finale||g.transition||g.terminal)return;
  if(dy)g.lastTilt=g.time;
  if(dx||dy)g.lookAtTime=g.time;
  g.targetYaw+=dx;
  g.targetPitch=clamp(g.targetPitch+dy,-1.38,1.38);
}
function follow(g,dt){
  const c=g.camera,p=g.player.position;
  const k=dt===0?0:dt&&options.motion?1-Math.exp(-dt*19):1;
  g.yaw+=(g.targetYaw-g.yaw)*k;
  g.pitch+=(g.targetPitch-g.pitch)*k;
  c.rotation.set(clamp(g.pitch+g.stairPitch,-1.38,1.38),g.yaw,0);
  c.position.set(p.x,p.y+1.61+(options.motion?Math.sin(g.phase*2)*.013*g.swing:0),p.z);
}
