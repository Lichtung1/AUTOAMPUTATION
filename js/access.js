// The deck and the floor below share a sightline and one collision set.
// The later clinic rooms remain behind the relay even when the deck is open.
const zoneParts={
  Zone1_Exterior:["approach"], Zone1_Intake:["intake"],
  Zone2:["pit"], Zone3:["core"], Zone4:["horizon"]
};
function syncZones(g,force=false){
  const mask=g.camera.layerMask;
  const outside=mask===1&&g.player.position.z<35;
  if(!force&&mask===g.activeMask&&g.streetActive===outside)return;
  g.streetActive=outside;
  g.activeMask=mask;
  const clinic=!!(mask&1)||mask===8; // archival cameras still see the clinic
  const parts=[];
  for(const [name,zone] of Object.entries(g.zones)){
    const active=zone.ready&&({
      Zone1_Exterior:outside,Zone1_Intake:clinic,
      Zone2:!!(mask&2),Zone3:mask===4,Zone4:mask===8
    })[name];
    zone.root.setEnabled(active);
    if(active&&!(mask===8&&name==="Zone1_Intake"))parts.push(...zoneParts[name]);
  }
  if(g.procedureReady&&(mask&1))parts.push("transit","theatre");
  for(const kind of ["walk","ramp","solid"]){
    g.bounds[kind]=parts.flatMap(part=>data.world[kind].slice(...data.world.bounds[part][kind]));
  }
}

function accessPanels(g){
  const parent=g.zones.Zone1_Intake.root;
  const panels=[];
  for(const x of [-2.95,2.95]){
    const b=plate(g,256);
    const panel=glass(g,new V(x,6.06,2.648),1.35,.63,b.texture,0);
    panel.parent=parent;panel.layerMask=1;
    panels.push(b);
  }
  g.indicate=state=>{
    if(state===g.indication)return;
    g.indication=state;
    for(const b of panels){
      const accent=state===2?0xff8af6a6:0xff4799fc;
      b.pixels.fill(0xff131c14);
      b.rect(9,10,238,7,accent);
      b.text(data.site.access.title,17,37,2,0xffdaf9e7,7);
      b.text(data.site.access.status[state],17,118,3,accent,11);
      for(let i=0;i<12;i++)b.rect(18+i*18,222,14,14,i<4+state*4?accent:0xff394b3e);
      b.commit();
    }
  };
  g.warning=new B.PointLight("Chute warning",new V(0,5.85,4.04),g.scene);
  g.warning.diffuse.set(1,.16,.025);
  g.warning.range=6;
  g.warning.renderPriority=2;
  g.warning.intensity=0;
  g.warning.setEnabled(false);
}

function accessStep(g,dt){
  const a=g.access,p=g.player.position,deck=p.y>4.5&&p.z<3.7;
  if(!g.zones.Zone1_Intake.loading&&Math.abs(p.x)>13&&p.z> -17)g.activate("Zone1_Intake");
  if(g.clinic===2&&!g.zones.Zone2.loading)g.activate("Zone2");
  if(g.foundry===3&&!g.zones.Zone3.loading)g.activate("Zone3");
  if(g.id==="core"&&p.z>=425&&!g.zones.Zone4.loading)g.activate("Zone4");
  if((g.id!=="exterior"&&g.id!=="ward")||(a.sealed&&!a.open))return;
  // Require the receiving tray to be within the forward view. No forced turn.
  if(deck&&Math.abs(p.x)<1.75&&p.z>2.82&&a.start===undefined&&!a.landed){
    const view=new V(-p.x,1.3-g.camera.position.y,4.98-p.z).normalize();
    if(V.Dot(view,g.camera.getForwardRay().direction)>.89&&Math.cos(g.yaw)>.48){
      a.start=g.time;
      SOUND.play("latch");
    }
  }
  const t=a.start===undefined?-1:g.time-a.start;
  const warning=t>=0&&t<2.14;
  if(g.warning.isEnabled()!==warning)g.warning.setEnabled(warning);
  g.warning.intensity=warning?2.1*ease(t/.3)*(1-ease((t-1.7)/.44)):0;
  if(t>=1.86&&!a.landed){
    a.landed=true;
    SOUND.play("impact");
  }
  if(a.unlocked&&p.z>3.7&&p.y<1&&!a.sealed){
    a.sealed=true;
    SOUND.play("latch");
  }
  if(a.sealed)a.open=Math.max(0,a.open-dt/1.48);
  else if(a.unlocked&&g.procedureReady&&a.open<1){
    if(!a.open)SOUND.play("latch");
    a.open=Math.min(1,a.open+dt/1.48);
  }
  for(const [name,m] of g.machines){
    if(name==="entryW"||name==="entryE")m.position.x=(name==="entryE"?1:-1)*2.4*ease(a.open);
    if(name==="alarm"&&m.isEnabled()!==warning)m.setEnabled(warning);
    if(name==="chuteW"||name==="chuteE")m.position.x=(name==="chuteE"?1:-1)*1.54*ease((t-.27)/.55)*(1-ease((t-1.91)/.6));
    if(name==="specimen"){
      if(m.isEnabled()!==(t>=.9||a.landed))m.setEnabled(t>=.9||a.landed);
      const fall=clamp((t-.9)/.96,0,1);
      m.position.y=a.landed?0:4.51*(1-fall*fall);
    }
  }
  g.indicate(a.sealed?3:a.unlocked?2:a.landed?1:0);
}

function accessPanel(g){
  const a=g.access,p=g.player.position,ui=data.site.access,button=$("#operate");
  const deck=p.y>4.5&&p.z<3.7;
  const door=p.y<.1&&p.z<0&&p.z> -5&&Math.abs(p.x)<3.8;
  if(a.open===1||a.sealed||(!deck&&!door))return false;
  const dx=(p.x<0?-2.95:2.95)-p.x,dz=2.66-p.z;
  const near=Math.hypot(dx,dz)<2.12&&dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.15;
  const ready=deck&&near&&a.landed&&!a.unlocked;
  if(ready&&g.requestRelay&&!g.menu){
    SOUND.play("switch");
    a.unlocked=true;
    g.loadProcedure();
  }
  g.requestRelay=false;
  button.hidden=g.menu||a.unlocked||(deck&&(Math.abs(p.x)>4.4||a.start!==undefined&&!a.landed));
  button.disabled=!ready;
  const atGlass=p.z>2.82&&Math.abs(p.x)<1.75;
  const label=door?ui.locked:ready?ui.action:a.landed?ui.relay:atGlass?ui.look:ui.window;
  if(button.textContent!==label)button.textContent=label;
  return true;
}

function zoneFor(g,y,z){
  const name=z>=590?"Zone4":z>=390?"Zone3":z>73||y< -1?"Zone2":z<0?"Zone1_Exterior":"Zone1_Intake";
  if(name==="Zone1_Intake"&&z>=20)return g.procedure;
  return g.zones[name].root;
}
