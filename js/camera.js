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
  if(dy)g.manualPitch=true;
  if(dx||dy)g.lookAtTime=g.time;
  g.targetYaw+=dx;
  g.targetPitch=clamp(g.targetPitch+dy,-1.38,1.38);
}
function follow(g,dt){
  const c=g.camera,p=g.player.position;
  const k=dt===0?0:dt&&options.motion?1-Math.exp(-dt*19):1;
  g.yaw+=(g.targetYaw-g.yaw)*k;
  // Keep the stair landing and controls visible without requiring tilt input.
  if(dt&&g.short&&!g.finale&&!g.manualPitch&&options.motion){
    const slope=Math.abs(p.x)>7&&p.z<0&&p.z> -9;
    const level=p.y>4.5?.15:p.z>3?.28:0;
    const pitch=slope?-.34*Math.cos(g.yaw):level;
    g.targetPitch+=(-.3+(pitch+.3)*ease((p.z+13)/5)-g.targetPitch)*(1-Math.exp(-dt*4));
  }
  g.pitch+=(g.targetPitch-g.pitch)*k;
  c.rotation.set(g.pitch,g.yaw,0);
  c.position.set(p.x,p.y+1.61+(options.motion?Math.sin(g.phase*2)*.013*g.swing:0),p.z);
  c.minZ=.034;c.maxZ=145;
  c.fov=clamp(1.12/(+params.get("cam")||1),.78,1.36);
}

// Offset the rendered view only. Guidance never changes the walking heading.
function guideView(g,dt){
  if(g.cut||g.menu||g.finale)return;
  if(g.short&&!g.called&&g.id==="ward"&&g.player.position.z> -11.6){
    g.called=true;
    SOUND.play("ignite");
    if(options.motion&&g.time-(g.lookAtTime??-4)>.45)g.guide={start:g.time,target:new V(0,7.93,-1.96),focus:true};
  }
  if(!options.motion)return;
  const p=g.player.position;
  const steering=joy.x||joy.y||["w","s","a","d","q","e","arrowup","arrowdown","arrowleft","arrowright"].some(k=>keys.has(k));
  for(const [index,[room,center,radius,target,stage]] of data.site.views.entries()){
    if(g.short&&room==="ward")continue;
    if((stage!==undefined&&stage!==g.foundry)||room!==g.id||g.seen.has(index)||V.Distance(p,V.FromArray(center))>radius)continue;
    g.seen.add(index);
    if(g.time-(g.lookAtTime??-4)>.45)g.guide={start:g.time,target:V.FromArray(target),moving:!!steering};
  }
  if(!g.guide)return;
  const a=g.guide,t=g.time-a.start;
  if(g.lookAtTime>=a.start||(!a.focus&&steering&&!a.moving))a.cancel=true;
  a.moving=!!steering;
  const v=a.target.subtract(g.camera.position);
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
