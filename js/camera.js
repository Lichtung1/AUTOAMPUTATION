const B=BABYLON,V=B.Vector3,$=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
const options={motion:!matchMedia("(prefers-reduced-motion: reduce)").matches};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function ease(n){
  const t=clamp(n,0,1);
  return t*t*(3-2*t);
}
function aim(g,dx,dy){
  if(BOOT.waiting||g.finale)return;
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

const viewKeys=["w","s","a","d","q","e","arrowup","arrowdown","arrowleft","arrowright"];
const viewOffset=V.Zero();
// Offset the rendered view only. Guidance never changes the walking heading.
function guideView(g,dt){
  if(g.id==="exterior")return;
  if(g.cut||g.menu||g.finale)return;
  if(g.short&&!g.called&&g.id==="ward"&&g.player.position.z> -11.6){
    g.called=true;
    SOUND.play("ignite");
    if(options.motion&&g.time-(g.lookAtTime??-4)>.45)g.guide={start:g.time,target:new V(0,7.93,-1.96),focus:true};
  }
  if(!options.motion)return;
  const p=g.player.position;
  let steering=joy.x||joy.y;
  for(const key of viewKeys)if(keys.has(key)){steering=true;break}
  for(let index=0;index<g.viewCenters.length;index++){
    const [room,,radius,target,stage]=data.site.views[index];
    if(g.short&&room==="ward")continue;
    if((stage!==undefined&&stage!==g.foundry)||room!==g.id||g.seen.has(index)||V.DistanceSquared(p,g.viewCenters[index])>radius*radius)continue;
    g.seen.add(index);
    if(g.time-(g.lookAtTime??-4)>.45)g.guide={start:g.time,target:V.FromArray(target),moving:!!steering};
  }
  if(!g.guide)return;
  const a=g.guide,t=g.time-a.start;
  if(g.lookAtTime>=a.start||(!a.focus&&steering&&!a.moving))a.cancel=true;
  a.moving=!!steering;
  const v=a.target.subtractToRef(g.camera.position,viewOffset);
  const angle=Math.atan2(v.x,v.z)-g.yaw;
  const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
  const hold=a.hold??2.05;
  const weight=a.cancel?0:a.focus
    ?ease(t/.88)*(1-ease((t-hold)/.86))
    :ease(t/.72)*(1-ease((t-1.1)/1.2))*(steering?.27:.83);
  const k=1-Math.exp(-dt*(a.cancel?20:9));
  a.x=(a.x||0)*(1-k)+k*weight*clamp(delta,-.84,.84);
  a.y=(a.y||0)*(1-k)+k*weight*clamp(-Math.atan2(v.y,Math.hypot(v.x,v.z))-g.pitch,a.focus?-1.24:-.57,a.focus?1.24:.57);
  g.camera.rotation.y+=a.x;
  g.camera.rotation.x+=a.y;
  if(t>hold+.9)g.guide=null;
}
