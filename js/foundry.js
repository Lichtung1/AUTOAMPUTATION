// The hatch and the foundry share the theatre coordinate system.
// Only the two later cuts use a change of origin.
function machinery(g,dt){
  const f=data.site.foundry;
  if(g.foundry>=2)g.lower=Math.min(1,g.lower+dt/f.liftSeconds);
  if(g.foundry===3)g.open=Math.min(1,g.open+dt/f.shutterSeconds);
  if(g.foundry)g.fire=Math.min(1,g.fire+dt*.67);
  if(g.id!=="pit"&&!g.drop)return;
  for(const [name,mesh] of g.machines){
    if(name==="lift")mesh.position.y=-4.92*ease(g.lower);
    if(name==="gate")mesh.position.y=3.4*ease(g.open);
    if(name==="east"||name==="west"){
      mesh.rotation.z=(name==="west"?1:-1)*g.time*(options.motion?.61:.13);
    }
  }
}
function supported(g,x,z){
  const f=data.site.foundry;
  if(z>f.gap[0]&&z<f.gap[1]&&(g.lower<1||Math.abs(x)>1.425))return false;
  if(z>f.gate-.48&&g.open<1)return false;
  return true;
}
function descent(g,dt){
  const cut=g.cut,eye=g.camera.position,p=g.player.position;
  const t=g.time-cut.start;
  const blend=(a,b)=>ease((t-a)/(b-a));
  const from=cut.eye;
  const recline=blend(0,1.3);
  const hatch=blend(2.1,2.99);
  if(!g.drop){
    g.guide=null;
    g.drop=true;
    g.camera.layerMask=3;
  }
  if(t>=2.1&&!cut.latch){cut.latch=true;SOUND.play("latch")}
  for(const [name,m] of g.machines){
    if(name==="right"||name==="left")m.position.x=(name==="right"?1:-1)*1.58*hatch;
  }
  // Brace under the ring, drop vertically, then follow the slide tangent.
  V.LerpToRef(from,new V(0,1.45,60),recline,eye);
  if(t>2.9){
    const fall=clamp((t-2.9)/.8,0,1);
    const travel=clamp((t-3.7)/2.56,0,1);
    const run=15*(.57*travel+.43*travel*travel);
    eye.y=1.45-3.05*fall*fall-run;
    eye.z=60+run;
    if(t>6.26){
      const flight=clamp((t-6.26)/.81,0,1);
      eye.z+=4.47*(2*flight-flight*flight);
      eye.y-=.91*flight*flight;
      eye.y-=.29*Math.sin(Math.PI*blend(7.07,7.54));
      eye.z+=2.23*blend(8.58,9.94);
      eye.y+=1.12*blend(8.31,9.61);
    }
  }
  if(t>=3.7&&!cut.slide){cut.slide=true;SOUND.play("skid")}
  if(t>=7.07&&!cut.grab){cut.grab=true;SOUND.play("catch")}
  // Damped aim requests. Explicit look input always wins for this beat.
  const phase=t<1.88?0:t<6.18?1:t<8.46?2:3;
  if(phase!==cut.phase){cut.phase=phase;cut.free=false}
  if(g.lookAtTime>=g.time-dt*1.1)cut.free=true;
  if(!cut.free&&g.time-(g.lookAtTime??-10)>.55){
    const pitch=[-1.36,t<3.15?1.28:.79,1.24,-.08][phase];
    const k=1-Math.exp(-dt*3.7);
    g.targetPitch+=(pitch-g.targetPitch)*k;
    g.targetYaw-=Math.atan2(Math.sin(g.targetYaw),Math.cos(g.targetYaw))*k;
  }
  g.wash=.48*blend(1.48,1.85)*(1-blend(1.85,2.25));
  p.set(eye.x,eye.y-1.61,eye.z);
  if(t>=9.94){
    p.set(...data.site.spawn.pit);
    g.velocity.setAll(0);
    g.cut=null;g.drop=false;g.camera.layerMask=2;
  }
}
function foundryStation(g){
  const p=g.player.position,ui=data.site.placeholder.foundry,button=$("#operate");
  let index=-1;
  for(const [x,y,z,key] of data.world.screen){
    const i=ui.keys.indexOf(key);
    if(i<0)continue;
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(Math.abs(p.y+1.5-y)<.7&&d<2.7&&dz>0&&
        dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>d*.38)index=i;
  }
  if(index===g.foundry&&g.requestRelay&&!g.menu){
    SOUND.play(["ignite","hydraulic","latch"][index]);
    g.foundry++;
  }
  g.requestRelay=false;
  const blocked=p.z>108&&p.z<111.01&&g.lower<1||p.z>117.8&&p.z<119&&g.open<1;
  const busy=g.foundry===2&&g.lower<1||g.foundry===3&&g.open<1;
  button.hidden=g.menu||index<0&&!blocked;
  button.disabled=index!==g.foundry;
  if(!button.hidden){
    const label=!button.disabled?"F  /  "+ui.actions[index]:busy?ui.busy:ui.hints[g.foundry];
    if(button.textContent!==label)button.textContent=label;
  }
}
