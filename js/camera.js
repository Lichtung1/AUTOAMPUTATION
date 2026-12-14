const B=BABYLON,V=B.Vector3,$=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
const options={motion:!matchMedia("(prefers-reduced-motion: reduce)").matches};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function ease(n){
  const t=clamp(n,0,1);
  return t*t*(3-2*t);
}
function aim(g,dx,dy){
  if(BOOT.waiting)return;
  if(dx||dy)g.lookAtTime=g.time;
  g.targetYaw+=dx;
  g.targetPitch=clamp(g.targetPitch+dy,-1.38,1.38);
}
function follow(g,dt){
  const c=g.camera,p=g.player.position;
  const k=dt===0?0:dt&&options.motion?1-Math.exp(-dt*19):1;
  g.yaw+=(g.targetYaw-g.yaw)*k;
  g.pitch+=(g.targetPitch-g.pitch)*k;
  c.rotation.set(g.pitch,g.yaw,0);
  c.position.set(p.x,p.y+1.61+(options.motion?Math.sin(g.phase*2)*.013*g.swing:0),p.z);
  c.minZ=.034;c.maxZ=145;
  c.fov=clamp(1.12/(+params.get("cam")||1),.78,1.36);
}

// Offset the rendered view only. Guidance never changes the walking heading.
function guideView(g,dt){
  if(!options.motion||g.cut||g.menu)return;
  const p=g.player.position;
  const steering=joy.x||joy.y||["w","s","a","d","q","e","arrowup","arrowdown","arrowleft","arrowright"].some(k=>keys.has(k));
  for(const [index,[room,center,radius,target,stage]] of data.site.views.entries()){
    if((stage!==undefined&&stage!==g.foundry)||room!==g.id||g.seen.has(index)||V.Distance(p,V.FromArray(center))>radius)continue;
    g.seen.add(index);
    if(g.time-(g.lookAtTime??-4)>.45)g.guide={start:g.time,target:V.FromArray(target),moving:!!steering};
  }
  if(!g.guide)return;
  const a=g.guide,t=g.time-a.start;
  if(g.lookAtTime>=a.start||steering&&!a.moving)a.cancel=true;
  a.moving=!!steering;
  const v=a.target.subtract(g.camera.position);
  const angle=Math.atan2(v.x,v.z)-g.yaw;
  const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
  const weight=a.cancel?0:ease(t/.72)*(1-ease((t-1.1)/1.2))*(steering?.27:.83);
  const k=1-Math.exp(-dt*(a.cancel?20:9));
  a.x=(a.x||0)*(1-k)+k*weight*clamp(delta,-.84,.84);
  a.y=(a.y||0)*(1-k)+k*weight*clamp(-Math.atan2(v.y,Math.hypot(v.x,v.z))-g.pitch,-.57,.57);
  g.camera.rotation.y+=a.x;
  g.camera.rotation.x+=a.y;
  if(t>2.95)g.guide=null;
}
