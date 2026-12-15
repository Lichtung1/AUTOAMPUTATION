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
  queueBoard(g);
  if(g.short){
    const shutter=B.MeshBuilder.CreateBox("Procedure shutter",{width:9,height:5,depth:.35},g.scene);
    shutter.position.set(0,2.5,19.28);
    shutter.parent=parent;
    shutter.material=g.inks.iron;
    shutter.freezeWorldMatrix();
  }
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
    for(const [i,b] of panels.entries()){
      const accent=state===2?0xff8af6a6:0xff4799fc;
      b.pixels.fill(0xff131c14);
      b.rect(9,10,238,7,accent);
      if(g.short)b.text(data.site.intake.relays[i],17,27,8,0xffdaf9e7,10);
      else b.text(data.site.access.title,17,37,2,0xffdaf9e7,7);
      const rejected=state===4&&data.site.intake.relays[i]!==data.site.intake.number;
      const status=rejected?data.site.intake.denied:data.site.access.status[state===4?1:state];
      b.text(status,17,118,3,accent,11);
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
  // One-way stair trigger. Each moving leading edge also defines its collision plane.
  if(g.slabStart===undefined&&p.z>=-17.45&&p.z<=-12&&Math.abs(p.x)<5.2){
    g.slabStart=g.time;
    SOUND.play("latch");
  }
  if(g.slabStart!==undefined&&g.slabGap<2.4){
    g.slabGap=2.4*ease((g.time-g.slabStart)/2.5);
    for(const [side,slab] of g.slabs)slab.position.x=side*g.slabGap;
  }
  if(g.opening)return;
  if(!g.zones.Zone1_Intake.loading&&p.z> -30)g.activate("Zone1_Intake");
  if(g.clinic===2&&!g.zones.Zone2.loading)g.activate("Zone2");
  if(g.foundry===3&&!g.zones.Zone3.loading)g.activate("Zone3");
  if(g.id==="core"&&p.z>=425&&!g.zones.Zone4.loading)g.activate("Zone4");
  if((g.id!=="exterior"&&g.id!=="ward")||(a.sealed&&!a.open))return;
  // Entering the central observation bay arms the chute, regardless of pitch.
  if(deck&&Math.abs(p.x)<1.85&&p.z>2.35&&a.start===undefined&&!a.landed){
    a.start=g.time;
    if(g.short&&options.motion)g.guide={start:g.time,target:new V(0,4.6,4.98),focus:true,hold:3.35,trackTray:true};
    SOUND.play("latch");
  }
  const t=a.start===undefined?-1:g.time-a.start;
  if(g.guide?.trackTray)g.guide.target.y=4.6-3.35*ease((t-1.12)/.78);
  const warning=t>=0&&t<2.14;
  if(g.warning.isEnabled()!==warning)g.warning.setEnabled(warning);
  // Two slow amber pulses. Reduced motion keeps the beacon steady.
  const pulse=options.motion?.72-.28*Math.cos(t*2*Math.PI):1;
  g.warning.intensity=warning?2.8*pulse*ease(t/.3)*(1-ease((t-1.7)/.44)):0;
  if(t>=1.86&&!a.landed){
    a.landed=true;
    SOUND.play("impact");
  }
  if(a.unlocked&&p.z>(g.short?3.5:4.1)&&p.y<1&&!a.sealed){
    a.sealed=true;
    SOUND.play("latch");
  }
  if(a.sealed)a.open=Math.max(0,a.open-dt/1.48);
  else if(a.unlocked&&(g.short||g.procedureReady)&&a.open<1){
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
  g.indicate(a.sealed?3:a.unlocked?2:a.rejectUntil>g.time?4:a.landed?1:0);
}

function accessPanel(g){
  const a=g.access,p=g.player.position,ui=data.site.access,button=$("#operate");
  const deck=p.y>4.5&&p.z<3.7;
  const door=p.y<.1&&p.z<2.85&&p.z> -2&&Math.abs(p.x)<3.8;
  if(a.open===1||a.sealed||(!deck&&!door))return false;
  const dx=(p.x<0?-2.95:2.95)-p.x,dz=2.66-p.z;
  const near=Math.hypot(dx,dz)<2.12&&dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.15;
  const call=data.site.intake,number=call.relays[p.x<0?0:1];
  const rejected=g.short&&number!==call.number;
  const ready=deck&&near&&a.landed&&!a.unlocked&&!(rejected&&a.rejectUntil>g.time);
  if(ready&&g.requestRelay&&!g.menu){
    SOUND.play("switch");
    if(rejected){
      a.rejectUntil=g.time+1.5;
    }else{
      a.unlocked=true;
      if(!g.short)g.loadProcedure();
    }
  }
  g.requestRelay=false;
  button.hidden=g.menu||a.unlocked||(deck&&(Math.abs(p.x)>4.4||a.start!==undefined&&!a.landed));
  button.disabled=!ready;
  const atGlass=p.z>2.82&&Math.abs(p.x)<1.75;
  const label=g.short
    ?(door?call.stairs:ready?call.select+" "+number:a.landed?call.match:call.window)
    :(door?ui.locked:ready?ui.action:a.landed?ui.relay:atGlass?ui.look:ui.window);
  if(button.textContent!==label)button.textContent=label;
  return true;
}

function zoneFor(g,y,z){
  const name=z>=590?"Zone4":z>=390?"Zone3":z>73||y< -1?"Zone2":z< -12?"Zone1_Exterior":"Zone1_Intake";
  if(name==="Zone1_Intake"&&z>=20)return g.procedure;
  return g.zones[name].root;
}

// The queue advances even when the visitor recognizes their own number.
function queueBoard(g){
  const ui=data.site.intake,b=plate(g,256);
  const board=glass(g,new V(0,7.93,-1.96),3.94,1.82,b.texture,0);
  board.parent=g.zones.Zone1_Intake.root;
  board.material.disableLighting=true;
  board.material.emissiveTexture.level=1.45;
  g.callNumber=number=>{
    const gold=0xff69caff;
    b.pixels.fill(0xff101212);
    b.rect(10,8,236,3,gold);
    b.text(ui.call,32,23,3,0xffcde6f8,5);
    b.text(number,51,75,14,gold,23);
    b.commit();
  };
  g.callNumber(ui.number);
}

function intakeEnd(g){
  const a=g.access,p=g.player.position,button=$("#operate"),ui=data.site.intake;
  // The table sits immediately inside the doors. Allow approach from either end.
  const x=clamp(p.x,-1.45,1.45)-p.x,z=4.98-p.z;
  const near=a.unlocked&&p.y<1&&p.z>3.3&&Math.hypot(x,z)<2.35;
  const ready=near&&x*Math.sin(g.yaw)+z*Math.cos(g.yaw)>0;
  if(!g.finale){
    if(!near)return false;
    button.hidden=g.menu||!ready;
    button.disabled=!ready;
    button.textContent=ui.confirm;
    const accept=ready&&g.requestRelay&&!g.menu;
    g.requestRelay=false;
    if(!accept)return true;
    g.finale={start:g.time};
    g.velocity.setAll(0);
    SOUND.play("latch");
  }
  const t=g.time-g.finale.start;
  g.wash=-ease(t/.85)*(1-ease((t-1.6)/1.2));
  if(t>=1&&!g.finale.called){
    g.finale.called=true;
    g.callNumber(ui.next);
    p.set(0,0,-9.9);
    g.yaw=g.targetYaw=0;
    g.pitch=g.targetPitch=-.53;
    g.guide=null;
    follow(g,0);
    SOUND.repeat();
  }
  button.hidden=g.menu||t<4.8;
  button.disabled=button.hidden;
  button.textContent=ui.replay;
  if(!button.hidden&&g.requestRelay)location.reload();
  g.requestRelay=false;
  return true;
}
