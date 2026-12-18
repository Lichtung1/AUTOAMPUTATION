  const joy = { x: 0, y: 0, id: null }, keys = new Set();
  // Only the drawing is inset. A stationary finger always means rest.
  const joyEl = $("#joy"), pad = joyEl.querySelector(".pad"), stick = $("#stick");
  function setJoy(x, y) {
    const d = Math.hypot(x,y), r = 46;
    const k = d <= 5 ? 0 : Math.min(1,(d-5)/(r-5))*r/d;
    if(d>10)$("#moveTip").hidden=true;
    joy.extended=d>(joy.extended?60:76);
    joy.x = x * k / r; joy.y = y * k / r;
    stick.style.transform = `translate(${Math.round(x * k)}px, ${Math.round(y * k)}px)`;
  }
  function joyDown(e) {
    const z = joyEl.getBoundingClientRect(), half = pad.offsetWidth / 2, cl = (v, a, b) => Math.max(a, Math.min(b, v));
    joy.ox=e.clientX; joy.oy=e.clientY;
    const cx=cl(joy.ox,z.left+half,z.right-half),cy=cl(joy.oy,z.top+half,z.bottom-half);
    pad.style.transform = `translate(${Math.round(cx - (z.left + z.width / 2))}px, ${Math.round(cy - (z.top + z.height / 2))}px)`;
    joyEl.classList.add("held"); joyAt(e);
  }
  function joyAt(e) { setJoy(e.clientX - joy.ox, e.clientY - joy.oy); }
joyEl.onpointerdown=e=>{
  if(joy.id!==null)return;
  joy.id=e.pointerId;
  joyEl.setPointerCapture(joy.id);
  joyDown(e);
};
joyEl.onpointermove=e=>{if(e.pointerId===joy.id) joyAt(e)};
function releasePad(){
  joy.id=null;
  setJoy(0,0);
  pad.style.transform="";
  joyEl.classList.remove("held");
}
joyEl.onpointerup=joyEl.onpointercancel=joyEl.onlostpointercapture=e=>{
  if(e.pointerId===joy.id)releasePad();
};
const right=$("#world");
let drag=null;
right.onpointerdown=e=>{
  if(drag||(e.pointerType==="mouse"&&e.button!==0))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  right.setPointerCapture(e.pointerId);
};
right.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(e.pointerType==="touch")$("#turnTip").hidden=true;
  const gain=3.4/innerWidth;
  aim(game,(e.clientX-drag.x)*gain,(e.clientY-drag.y)*gain);
  drag.x=e.clientX;drag.y=e.clientY;
};
right.onlostpointercapture=right.onpointerup=right.onpointercancel=e=>{
  if(drag?.id===e.pointerId)drag=null;
};
function release(){
  if(drag&&right.hasPointerCapture?.(drag.id))right.releasePointerCapture(drag.id);
  if(joy.id!==null&&joyEl.hasPointerCapture?.(joy.id))joyEl.releasePointerCapture(joy.id);
  drag=null;keys.clear();releasePad();
}
for(const event of ["pagehide","orientationchange","blur"])addEventListener(event,release);
addEventListener("keydown",e=>{
  if(game.menu||game.transition||game.terminal)return;
  if(e.key.startsWith("Arrow"))e.preventDefault();
  keys.add(e.key.toLowerCase());
});
addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
// Bounds are Blender east/north/height. Select the nearest connected
// support, keeping the ground passage under the gallery independent.
function ground(x,y,z,bounds=data.world){
  const {ramp,walk,solid}=bounds;
  let level=null;
  for(const [l,b,h,r,t,k] of ramp){
    if(x<l||x>r||z<b||z>t)continue;
    const plane=h+(k-h)*(z-b)/(t-b);
    if(y+1.79<h)continue; // The lobby passage continues under the upper incline.
    if(Math.abs(y-plane)>.17)return null;
    level=plane;
  }
  if(level===null)for(const [l,b,,r,t,k] of walk){
    if(x>=l&&x<=r&&z>=b&&z<=t&&Math.abs(k-y)<.17)level=k;
  }
  if(level===null)return null;
  for(const [l,b,h,r,t,k] of solid){
    if(level>=k||level+1.79<=h)continue;
    const dx=Math.max(l-x,0,x-r),dz=Math.max(b-z,0,z-t);
    if(dx*dx+dz*dz<.235**2)return null;
  }
  return level;
}
const held=(a,b)=>+(keys.has(a)||keys.has(b));
function turn(g,dt){
  const input=held("d","arrowright")-held("a","arrowleft");
  const rate=g.prefs.turn;
  const tilt=Number(keys.has("pagedown"))-held("pageup","q");
  aim(g,input*rate*dt,tilt*1.12*dt);
}
function walk(g,dt){

  const x=joy.x;
  const z=-joy.y+held("w","arrowup")-held("s","arrowdown");
  const p=g.player.position,ox=p.x,oy=p.y,oz=p.z;
  const pace=g.prefs.walk*(keys.has("shift")||joy.extended?1.5:1)/Math.max(1,Math.hypot(x,z));
  const c=Math.cos(g.yaw),s=Math.sin(g.yaw);
  const velocity=g.velocity;
  for(let axis=0;axis<2;axis++){
    const key=axis?"z":"x",delta=axis?z*c-x*s:x*c+z*s;
    const old=p[key],speed=pace*delta;
    const tau=Math.abs(speed)<Math.abs(velocity[key])?.062:.106,blend=1-Math.exp(-dt/tau);
    p[key]+=speed*dt+(velocity[key]-speed)*tau*blend;
    velocity[key]+=(speed-velocity[key])*blend;
    const atSlab=Math.abs(p.z+12.84)<.27+.235&&Math.abs(p.x)+.235>g.slabGap+.015;
    const blocked=g.id==="exterior"&&(atSlab||p.z> -8.94||p.z> -12.55&&Math.abs(p.x)>2);
    const level=blocked?null:ground(p.x,p.y,p.z,g.bounds);
    if(level===null){p[key]=old;velocity[key]=0}else p.y=level;
  }
  const dist=Math.hypot(p.x-ox,p.z-oz),before=Math.floor(g.phase/Math.PI);
  if(options.motion&&g.id==="exterior"&&g.lastTilt===undefined){
    // Preserve the idle camera drift delay independently of the title.
    g.approach=Math.min(15,(g.approach||0)+Math.max(0,p.z-oz)+(g.time>8.5?dt:0));
    g.targetPitch=g.spawnPitch*(1-ease(g.approach/15));
  }
  // The offset follows actual travel, independently of the player's aim.
  const assist=options.motion&&g.time-(g.lastTilt??-1)>.35;
  const bias=assist?-.036*clamp((p.y-oy)/(dt*.69),-1,1):0;
  g.stairPitch+=(bias-g.stairPitch)*(1-Math.exp(-dt*3.4));
  g.travelSpeed=dist/dt;
  g.phase+=dist*Math.PI/.696;
  g.swing+=(Math.min(1,dist/dt)-g.swing)*(1-Math.exp(-dt*11));
  if(Math.floor(g.phase/Math.PI)!==before){
    const step={timeSeconds:g.time,foot:g.steps%2?"right":"left",intensity:clamp(g.travelSpeed/3,.35,1)};
    const history=g.stepHistory??=[];
    history.push(step);
    if(history.length>32)history.shift();
    if(g.id==="exterior"&&g.online===1)g.circulation.contact(step);
    contact(g,step);
  }
}
