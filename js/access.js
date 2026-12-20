const lockPrompt=$("#use"),touchPrompt=matchMedia("(pointer: coarse)");
const terminal=$("#terminal");
const traceBed=$("#traceBed");
const entry=$("#patientEntry"),readout=$("#patientNo"),padStatus=$("#padStatus");
let digits="",readingBulletin=false;
// A single transparent wear tile for the moulded keys and their steel surround.
function wearControls(panel){
  if(!wearControls.tile){
    const canvas=TEX.canvas(128),c=canvas.getContext("2d"),rand=TEX.rng(419);
    for(let i=0;i<5300;i++){
      const chip=i<125;
      c.fillStyle=rand()<.55?"#160f09":"#ffefd2";
      c.globalAlpha=rand()*(chip?.36:.15);
      c.fillRect(rand()*128|0,rand()*128|0,chip?2+rand()*6:1,1);
    }
    wearControls.tile="url("+canvas.toDataURL()+")";
  }
  panel.style.setProperty("--wear",wearControls.tile);
}
function showDigits(error=false){
  readout.textContent=digits.padEnd(6,"_");
  padStatus.textContent=error?"NO MATCH · TRY AGAIN":"PATIENT NO.";
  entry.classList.toggle("error",error);
  entry.querySelector('[data-key="Enter"]').disabled=digits.length!==6;
  entry.querySelector('[data-key="Backspace"]').disabled=!digits.length;
}
function bedRegister(trace){
  const ward=game.triage.ward;
  readingBulletin=trace==="bulletin";
  $("#bulletin").textContent=readingBulletin?"Bed register":"Service bulletin";
  $("#registerText").textContent=game.triage.register(trace);
  const locked=!ward.verified&&!game.triage.complete;
  const pad=locked&&ward.lit&&!readingBulletin;
  terminal.classList.toggle("keypad",pad);
  if(pad)wearControls(terminal);
  entry.hidden=!pad;
  $("#bulletin").hidden=pad;
  const isolate=$("#releaseIsolation");
  isolate.hidden=readingBulletin||!game.triage.pendingIsolation;
  if(!isolate.hidden)isolate.disabled=!game.discSlot||game.time-game.discSlot.loadedAt<.81;
  traceBed.hidden=locked||game.triage.complete;
  traceBed.textContent=trace===true?"Bed register":"Trace bed 06";
  digits="";showDigits();
}
$("#releaseIsolation").onclick=()=>game.triage.releaseIsolation();
$("#bulletin").onclick=()=>bedRegister(readingBulletin?false:"bulletin");
traceBed.onclick=()=>bedRegister(!game.triage.tracing);
function pressDigit(key){
  if(entry.hidden||!terminal.open)return;
  if(key==="Enter"){
    if(digits.length!==6)return;
    if(!game.triage.ward.verify(digits)){
      digits="";showDigits(true);SOUND.play("catch");return;
    }
    SOUND.play("latch");
    bedRegister(true);traceBed.focus({preventScroll:true});return;
  }
  if(key==="Backspace")digits=digits.slice(0,-1);
  else if(/^\d$/.test(key)&&digits.length<6)digits+=key;
  else return;
  SOUND.play("floorKey");showDigits();
}
for(const key of entry.querySelectorAll("button")){
  key.onclick=()=>pressDigit(key.dataset.key||key.textContent);
}
terminal.onkeydown=e=>{
  if(entry.hidden||e.ctrlKey||e.metaKey||e.altKey)return;
  if(/^\d$/.test(e.key)||e.key==="Backspace"||e.key==="Enter"){
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)pressDigit(e.key);
  }
};
$("#disconnect").onclick=()=>terminal.close();
terminal.onclose=()=>{
  terminal.classList.remove("keypad","ready");
  game.terminal=false;
  game.triage.register(null);
  release();
};

function interaction(g){
  if(g.menu||g.transition||g.terminal||g.inspecting||g.discSlot?.ejectAt!=null||BOOT.waiting)return;
  const {x,z}=g.player.position;
  if(g.id==="triage"){
    if(g.discSlot===g.triage.ward.slot||g.triage.ward.reading)return;
    const bedside=g.triage.ward.action();
    if(bedside)return bedside;
    const theatre=g.triage.theatre.action();
    if(theatre)return theatre;
    if(g.triage.canIsolate())return "isolate";
    const call=g.triage.recallAction();
    if(call)return call;
    const line=g.triage.exchangeAction();
    if(line)return line;
    if(g.triage.liftAction())return g.triage.liftAction();
    if(z<2.15&&Math.abs(x)<1.9&&Math.cos(g.yaw)<-.35)return "exit";
    if(g.keyItems.has("MO-06")&&g.triage.online&&z<7&&Math.hypot(x,z-7.2)<2.15&&
       Math.cos(Math.atan2(-x,7.2-z)-g.yaw)>.35)return "terminal";
  }else{
    if(g.slabGap<2.3&&Math.hypot(x-2.83,z+13.31)<2.4&&z<-13.3){
      if(g.fitTime!==undefined)return "fitting";
      return g.keyItems.has("Key06")?"fit":"locked";
    }
    if(z>=-15.65&&z<=-8.9&&Math.abs(x)<2.1){
      if(g.slabGap>=2.3)return "enter";
      if(g.fitTime!==undefined)return "fitting";
      return g.keyItems.has("Key06")?"fit":"locked";
    }
    const side=Math.sign(x);
    if(side<0){
      const bay=g.annexes[0];
      const dx=bay.breaker.x-x,dz=bay.breaker.z-z,d=Math.hypot(dx,dz);
      if(d<1.8&&dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.72*d)return g.online?"powered":"feed";
      return;
    }
    if(x<16)return;
    // Accept the actual desk position as well as the shared approach
    // between stations. The released key lives on the opposite side.
    function facing(px,pz,reach){
      const dx=px-x,dz=pz-z,d=Math.hypot(dx,dz);
      return d<=reach&&dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>.78*d;
    }
    // Prefer the drawer only when the player aims closer to it than the disc.
    const file=g.manualTarget;
    const aimError=p=>Math.abs(Math.atan2(Math.sin(Math.atan2(p.x-x,p.z-z)-g.yaw),
      Math.cos(Math.atan2(p.x-x,p.z-z)-g.yaw)));
    if(!g.playback&&facing(file.x,file.z,1.92)&&aimError(file)<.52&&
       (g.online===2||aimError(file)<aimError(g.cardTarget)))return "manual";
    const target=g.online===2?g.keyTarget:g.cardTarget;
    if(!facing(19.89,-26.79,1.95)&&!facing(target.x,target.z,2.15))return;
    if(!g.keyItems.has("MO-06"))return "pickup";
    if(g.online===1&&Number.isFinite(g.syncTime))return "syncing";
    if(g.online===2)return g.fitTime!==undefined?"synced":g.keyItems.has("Key06")?"carry":"take";
    return g.online?"sync":"offline";
  }
}

function updateStations(g){
  const age=g.time-g.feedTime;
  if(g.online===1&&g.time-g.syncTime>=cycle.end){
    g.online=2;
    SOUND.play("catch");
  }
  g.circulation.update();
  g.annexes[0].update(age);
  g.annexes[1].update(g.time-g.syncTime);
}

function useEntrance(key){
  const action=interaction(game);
  if(!action||action==="syncing"||action==="fitting"||key&&key!=="KeyE")return;
  if(["locked","powered","offline","synced","carry"].includes(action)){
    SOUND.play("catch");
    return;
  }
  if(["routing","connected","storageFault","liftHold"].includes(action))return;
  if(action==="checkStation")return;
  if(action==="callBedLift")return game.triage.callBedLift();
  if(action==="darkCard"||action==="unlitCard")return;
  if(action==="wardDoors"||action==="examLamp"||action==="readCard"){
    game.triage.ward.operate(action);

    return;
  }
  if(action==="films"||action==="openTheatre")return game.triage.theatre.operate(action);
  if(action==="isolate")return game.triage.isolate();
  if(action==="readLine"||action==="connectLine")return game.triage.operateExchange();
  if(action==="surgery"||action==="ascend"||action==="descend"||action==="storage")return game.triage.ride();
  if(action==="manual")return operatorManual();
  if(action==="pickup"||action==="take")return game.inspectDisc(action==="take");
  if(action==="fit"){
    game.keyItems.delete("Key06");
    game.fitTime=game.time;
    game.playback=true;
    release();
    game.velocity.setAll(0);
    SOUND.play("catch");
    return;
  }
  if(action==="feed"||action==="sync"){
    if(action==="feed"){
      game.online=1;
      game.feedTime=game.time;
    }else{
      game.syncTime=game.time;
      release();
      game.velocity.setAll(0);
      game.playback=true;
    }
    SOUND.play(action);
    return;
  }
  release();
  game.velocity.setAll(0);
  lockPrompt.hidden=true;
  if(action==="terminal"){
    game.terminal=true;
    SOUND.play("latch");
    bedRegister(false);
    terminal.showModal();
  }else{
    game.transition={start:game.time,inside:action==="enter"};
    SOUND.play("latch");
  }
}
lockPrompt.onclick=()=>useEntrance();
addEventListener("keydown",e=>{
  if(!e.repeat&&e.code==="KeyE")useEntrance(e.code);
});

function changeZone(g,inside){
  const {scene,triage}=g;
  g.id=inside?"triage":"exterior";
  g.bounds=inside?triage.bounds:g.courtBounds;
  g.camera.layerMask=inside?2:1;
  triage.activate(inside);
  g.player.position.set(0,0,inside?1.55:-14.35);
  g.yaw=g.targetYaw=inside?0:Math.PI;
  g.stairPitch=g.swing=0;
  g.pitch=g.targetPitch=inside?-.18:0;
  g.lastTilt=g.time;
  const exterior=data.rooms.exterior;
  g.room=inside?{...triage.room,step:triage.room?.step??exterior.step}:exterior;
  g.setCourtActive(!inside);
  // Enter even silent rooms to switch acoustics and retire the previous audio bus.
  SOUND.enter(g.room);
  scene.fogColor.copyFrom(inside&&triage.fog?triage.fog:g.courtFog);
  const {r,g:green,b}=scene.fogColor;
  scene.clearColor.set(r,green,b,1);
  scene.fogMode=B.Scene.FOGMODE_LINEAR;
  if(inside){scene.fogStart=8;scene.fogEnd=52}
  if(!inside)g.applyOutdoor();
  g.snow();
  follow(g,0);
}

const prompts={
  wardDoors:"[E] PUSH · WARD 04",unlitCard:"TOO DARK · FIND THE UNMADE BED",darkCard:"TOO DARK · READER BY HEADBOARD",examLamp:"[E] INSERT MO-06 · EXAM LIGHT",readCard:"[E] READ ADMISSION CARD",
  films:"[E] INSERT MO-06 · ANGIOGRAPHY",openTheatre:"[E] OPEN THEATRE 06",
  isolate:"[E] ISOLATE LINE · 006",callBedLift:"[E] CALL BED LIFT",checkStation:"CALL LIFT AT B1 TERMINAL",
  readLine:"[E] INSERT MO-06 AT EXCHANGE",connectLine:"[E] CONNECT PULSE",
  routing:"TRANSFERRING PULSE…",connected:"BED 06 CONNECTED · 72 BPM",
  liftHold:"LIFT HELD · EXCHANGE BUSY",storageFault:"ADDRESS 000 · CHECK BED LIFT",
  surgery:"[E] DESCEND TO SURGICAL SERVICES",storage:"[E] DESCEND TO B1 · PATIENT STORAGE",ascend:"[E] RIDE TO RECORDS",descend:"[E] RETURN TO ADMISSIONS",
  manual:"[E] SEARCH FILING CABINET",
  feed:"[E] ENGAGE HV BUS FEED",pickup:"[E] EXAMINE MO–06 CARTRIDGE",sync:"[E] LOAD MO–06 TO RESTORE KEY",
  take:"[E] TAKE MAIN DOOR KEY FROM TRAY",carry:"FIT KEY AT ENTRY · RIGHT WALL",
  fit:"[E] FIT KEY AT RIGHT WALL",fitting:"RELEASING MAIN DOORS…",
  syncing:"READING MO–06…",powered:"POWER ON  /  CHECK EAST BOOTH",offline:"NO POWER — ENGAGE WEST HV BUS FEED",synced:"MAIN ENTRY UNLOCKED  /  HEAD TO STEPS",
  enter:"[E] ENTER ANNEX",exit:"[E] EXIT TO COURTYARD",terminal:"[E] INSERT MO-06 · BED REGISTER"};
function accessStep(g,dt){
  const fade=g.transition;
  if(fade){
    const t=(g.time-fade.start)/.32;
    g.wash=-ease(Math.min(t,2-t));
    if(t>=1&&!fade.switched){
      if(fade.inside&&!g.triage){
        // The first entry owns the build. Let the blackout paint before
        // decoding the local bundle and assembling the hospital.
        g.wash=-1;
        fade.loading=true;
        $("#admitting").hidden=false;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          g.prepareInterior().then(()=>{
            fade.start=g.time-.32;
            fade.loading=false;
          }).catch(BOOT.fail);
        }));
        return;
      }
      lockPrompt.hidden=true;
      fade.switched=true;
      changeZone(g,fade.inside);
      $("#admitting").hidden=true;
    }
    if(t<2)return;
    g.transition=null;
  }
  if(g.id==="triage")g.triage.gallery();
  if(g.id==="triage"&&g.triage.approach(dt)&&interaction(g)==="exit"){
    useEntrance();
    return;
  }
  const action=interaction(g);
  lockPrompt.hidden=!action;
  if(action){
    const label=action==="locked"?`KEY MISSING  /  ${g.online===2?"COLLECT FROM EAST TRAY":g.online?"MAKE KEY IN EAST BOOTH":"POWER ON AT WEST"}`:prompts[action];
    const key=label.startsWith("[E]")?(touchPrompt.matches?"TAP":"E"):"";
    const text=label.replace(/^\[E\] /,"");
    if(lockPrompt.dataset.key!==key)lockPrompt.dataset.key=key;
    if(lockPrompt.textContent!==text)lockPrompt.textContent=text;
  }
  if(g.id!=="exterior")return;
  updateStations(g);
  if(g.fitTime===undefined)return;
  if(g.slabStart===undefined&&g.time-g.fitTime>=2.75){
    g.slabStart=g.time;
    SOUND.play("unseal");
  }
  if(g.slabStart!==undefined&&g.slabGap<2.4){
    g.slabGap=2.4*ease((g.time-g.slabStart)/2.5);
    for(const [side,slab] of g.slabs)slab.position.x=side*g.slabGap;
  }
}
