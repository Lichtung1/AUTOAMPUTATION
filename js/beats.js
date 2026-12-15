function zone(g){
  const z=g.player.position.z;
  const id=data.site.zones.find(([edge])=>z>=edge)[1];
  if(g.id===id)return;
  g.camera.layerMask=({pit:2,core:4,horizon:8})[id]||1;
  g.id=id;
  g.room=data.rooms[id];
  SOUND.enter(g.room);
}
function contact(g){
  SOUND.step(g.room.step);
  if(++g.steps%7)return;
  const p=g.player.position,c=Math.cos(g.yaw),s=Math.sin(g.yaw);
  for(const [x,y,z] of data.world.speaker){
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz,y-p.y);
    if(d>12||dx*s+dz*c<1)continue;
    SOUND.reflection(g.room.step,(dx*c-dz*s)/d,d);
    break;
  }
}
// Each cut changes the listener and camera together under the white frame.
function passage(g,dt){
  const p=g.player.position,site=data.site;
  const [x,z]=site.table;
  if(!g.cut){
    const dest=g.clinic===2&&g.id==="prep"&&Math.hypot(p.x-x,p.z-z)<1.94?"pit":
      g.id==="pit"&&p.z>=site.shaft?"core":g.id==="core"&&p.z>=site.index?"horizon":null;
    const next={pit:"Zone2",core:"Zone3",horizon:"Zone4"}[dest];
    if(dest&&!g.zones[next].ready)g.activate(next);
    else if(dest)g.cut={dest,start:g.time,eye:g.camera.position.clone(),pitch:g.pitch,moved:false};
  }
  if(g.cut){
    if(g.cut.dest==="pit")return descent(g,dt);
    const cut=g.cut,clock=(g.time-cut.start)/.58;
    if(clock<1){
      g.wash=(cut.dest==="core"?-1:1)*ease((clock-.24)/.76);
    }else{
      if(!cut.moved){
        p.set(...site.spawn[cut.dest]);
        g.yaw=g.targetYaw=0;
        g.pitch=g.targetPitch=site.pitch[cut.dest]||0;
        g.velocity.setAll(0);
        cut.moved=true;
        zone(g);
        follow(g,0);
      }
      const after=(clock-1)*.58;
      g.wash=(cut.dest==="core"?-1:1)*(1-ease(after/.61));

      if(after>1.7)g.cut=null;
    }
  }
  if(g.id==="horizon"){
    g.farthest=Math.max(g.farthest||598,p.z);
    for(const [page,i] of g.pages){
      const edge=600+2*Math.floor(i/2);
      const fall=g.farthest-edge-1.4;
      if(fall<=0)continue;
      g.minimum=Math.max(g.minimum||0,edge);
      page.position.y=-fall*fall*(i%2?1.3:2);
      page.position.x=(i%2?1:-1)*fall*.31;
      page.setEnabled(options.motion&&fall<2);
    }
  }
}
function story(g,dt){
  if(g.short){
    zone(g);
    syncZones(g);
    if(!intakeEnd(g)&&!accessPanel(g)){
      g.requestRelay=false;
      $("#operate").hidden=true;
    }
    SOUND.tick(g.player.position,0,g.yaw);
    return;
  }
  if(g.id==="pit")foundryStation(g);else panelState(g,dt);
  passage(g,dt);
  zone(g);
  syncZones(g);
  const p=g.player.position;
  for(const [cue,x,z,r] of data.site.events){
    if(cue==="route"&&g.clinic!==2)continue;
    if(g.heard.has(cue)||Math.hypot(x-p.x,z-p.z,p.y)>r)continue;
    g.heard.add(cue);
    if(cue==="ring"){SOUND.play("ring");SOUND.repeat();continue}
    SOUND.announce(cue);
    $("#fragment").textContent=data.rooms[cue==="call"?"ward":"prep"].placeholder;
    $("#fragment").style.opacity=1;
    g.subtitleEnd=g.time+5.5;
  }
  if(g.time>g.subtitleEnd)$("#fragment").style.opacity=0;
  let buzz=0;
  for(const [x,y,z,type] of data.world.speaker){
    if(type==="transformer")buzz=Math.max(buzz,1-ease(Math.hypot(x-p.x,y-p.y-1,z-p.z)/6));
  }
  if(g.id==="prep")buzz=Math.max(buzz,g.ignition*(1-ease(Math.hypot(p.x,p.z-60)/15)));
  if(g.id==="pit")buzz=Math.max(buzz,g.fire*.54,(1-ease(Math.abs(p.z-78)/9))*.88);
  SOUND.tick(p,0,g.yaw,buzz);
}
// Only the front of the correct console can operate its relay. Never
// queue input from a previous room, or from a key held while approaching.
function panelState(g,dt){
  if(accessPanel(g))return;
  const p=g.player.position,ui=data.site.placeholder.clinic,button=$("#operate");
  let ready=false,hint=false;
  for(const [x,y,z,key] of data.world.screen){
    if(key!=="power"&&key!=="gallery")continue;
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(Math.abs(y-p.y-1.5)>.75||dz<=0||d>2.55)continue;
    if((dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw))<d*.42)continue;
    ready=(key==="power"&&g.clinic===0)||(key==="gallery"&&g.clinic===1);
    hint=!ready;
  }
  if(ready&&g.requestRelay&&!g.menu){
    SOUND.play(g.clinic?"ignite":"switch");
    g.clinic++;
    ready=false;
    hint=true;
  }
  g.requestRelay=false;
  const byTable=g.id==="prep"&&Math.hypot(p.x-data.site.table[0],p.z-data.site.table[1])<3;
  const message=!ready&&g.clinic<2&&(hint||byTable);
  button.hidden=g.menu||(!ready&&!message);
  button.disabled=!ready;
  if(!button.hidden){
    const label=ready?"F  /  "+ui.actions[g.clinic]:ui.hints[g.clinic];
    if(button.textContent!==label)button.textContent=label;
  }
  if(g.clinic===2)g.ignition=Math.min(1,g.ignition+dt*1.2);
}
function controls(){
  $("#operate").onclick=()=>{game.requestRelay=true};
  addEventListener("keydown",e=>{
    if(!e.repeat&&!game.menu&&!BOOT.waiting&&e.key.toLowerCase()==="f")game.requestRelay=true;
  });
  const engage=()=>{if(!BOOT.waiting)SOUND.resume()};
  addEventListener("pointerdown",e=>{if(e.target!==$("#sound"))engage()});
  addEventListener("pointerup",engage);
  addEventListener("keydown",e=>{
    if(e.code==="KeyM"&&!e.repeat)SOUND.toggle();else engage();
  });
  $("#sound").onclick=()=>SOUND.toggle();
}
