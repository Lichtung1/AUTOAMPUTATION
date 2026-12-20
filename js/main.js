const data=ASSETS.data,game={time:0};
// Level meshes stay loaded for seamless lift transitions. Only submit the
// current camera layer for animation, frustum checks and draw selection.
function indexLevels(g){
  const scene=g.scene,all=scene.getActiveMeshCandidates.bind(scene);
  const lists=new Map();
  const invalidate=()=>lists.clear();
  scene.onNewMeshAddedObservable.add(invalidate);
  scene.onMeshRemovedObservable.add(invalidate);
  scene.getActiveMeshCandidates=()=>{
    const camera=scene.activeCamera;
    if(camera!==g.camera)return all();
    const mask=camera.layerMask;
    const skipWard=mask===2&&!g.triage.wardRoom.visible();
    // The public hall ends at the ward threshold. Only skip it when the
    // entire view points west, including the edges on ultrawide screens.
    const skipHall=mask===2&&g.triage.wardRoom.hallBehindCamera();
    const id=skipHall?-3:skipWard?-2:mask;
    if(!lists.has(id)){
      const data=scene.meshes.filter(m=>(m.layerMask&mask)&&!(skipWard&&m.wardInterior)&&!(skipHall&&m.publicHall));
      lists.set(id,{data,length:data.length});
    }
    return lists.get(id);
  };
}
async function build(g){
  g.scene=new B.Scene(g.engine);
  // Interactions use proximity. Pointer drags never need triangle picking.
  g.scene.skipPointerMovePicking=true;
  g.scene.skipPointerDownPicking=true;
  g.scene.skipPointerUpPicking=true;
  g.stairPitch=0;
  g.camera=new B.FreeCamera("eyes",V.Zero(),g.scene);
  g.camera.minZ=.034;g.camera.maxZ=145;
  g.spawnFov=clamp(.94/(+params.get("cam")||1),.78,1.36);
  g.camera.fov=g.spawnFov*(options.motion?1.023:1);
  g.player=new B.TransformNode("listener",g.scene);
  const [x,y,z,yaw=0]=data.site.spawn.exterior;
  g.player.position.set(x,y,z);
  g.yaw=g.targetYaw=yaw;
  g.swing=g.phase=0;
  // Babylon pitches upward with negative X rotation.
  g.spawnPitch=(data.site.pitch.exterior||0)-.045;
  g.pitch=g.targetPitch=g.spawnPitch;
  g.velocity=V.Zero();
  g.steps=0;
  follow(g,0);
  g.id="exterior";
  g.camera.layerMask=1;
  g.room=data.rooms.exterior;
  SOUND.enter(g.room);
  film(g);
  printPass(g);
  g.keyItems=new Set();
  g.online=0;
  g.feedTime=g.syncTime=Infinity;
  g.outdoor={...outdoorLighting};
  BOOT.set(.17,"preparing courtyard");
  await hospital(g);
  lighting(g);
  g.applyOutdoor();
  g.courtBounds=g.bounds;
  // Release the court shadow target on entry and keep static batches for the return trip.
  const lights=g.scene.lights.slice();
  g.setCourtActive=active=>{
    for(const mesh of g.streetMeshes)mesh.setEnabled(active);
    for(const room of g.annexes)room.root.setEnabled(active);
    for(const light of lights)light.setEnabled(active);
    g.courtShadow(active);
  };
  performance.mark("courtyard-built");
  // Build once behind the entrance fade or the chosen indoor checkpoint.
  let interior;
  g.prepareInterior=()=>interior??=(async()=>{
    performance.mark("interiors-start");
    await BOOT.loadInterior();
    BOOT.set(.31,"preparing wards");
    const triage=await buildTriage(g);
    performance.mark("interiors-built");
    if(BOOT.basement){
      BOOT.set(.64,"preparing lift");
      await triage.warmLift();
    }
    g.triage=triage;
  })();
  if(BOOT.triage)await g.prepareInterior();
  performance.mark("checkpoint-built");
  BOOT.set(.84,"finishing lights");
  indexLevels(g);
  BOOT.enterTriage=async()=>{
    if(!g.triage)await g.prepareInterior();
    // Restore the post-entry checkpoint so the player can walk back outside.
    g.keyItems.add("MO-06");
    g.online=2;
    g.feedTime=-cycle.end-12;
    g.syncTime=-cycle.end-8;
    g.fitTime=-6;
    g.slabStart=-3;
    accessStep(g,0);
    changeZone(g,true);
    if(BOOT.isolation)g.triage.startIsolation();
    else if(BOOT.basement)g.triage.startDescent();
  };
  outdoorControls(g);
  atmosphere(g);
}
function drawSubtitle(){
  const line=$("#intro p"),text=line.textContent;
  const canvas=TEX.canvas(1,16),ctx=canvas.getContext("2d");
  const style={font:PX.SCRIPT,size:12,color:"#d7f4ff"};
  canvas.width=PX.text(ctx,text,0,8,style)+4;
  PX.text(ctx,text,2,8,style);
  line.setAttribute("aria-label",text);
  line.replaceChildren(canvas);
}
function tick(g,dt,present=true){
  if(BOOT.waiting||g.transition?.loading)return;
  g.time+=dt;
  if(!g.transition&&!g.terminal&&!g.inspecting&&!g.playback){
    turn(g,dt);
    follow(g,dt);
    if(g.id!=="triage"||!g.triage.riding)walk(g,dt);
  }
  follow(g,0);
  accessStep(g,dt);
  g.updateReader(g.time-g.syncTime);
  SOUND.tick(g.player.position,0,g.yaw,g.id==="exterior"&&g.online ? .72 : 0);
  if(present){
    if(g.camera.fov!==g.spawnFov)g.camera.fov=g.spawnFov*(1+.023*(1-ease(g.time/5)));
    atmosphere(g);
  }
}
// Attribute the interval between two frame starts to the preceding frame.
// CPU timings include driver stalls, not asynchronous GPU execution.
function hitchRecorder(g,debug){
  const toggle=$("#traceFrames"),events=[],samples=new Float32Array(300);
  let count=0,last=0,baseline=0,update=0,render=0,x,y,z,yaw,zone,meshes,compiles=0,layer;
  g.shaderCount=0;
  g.engine.onBeforeShaderCompilationObservable.add(()=>g.shaderCount++);
  const room=()=>g.id==="exterior"?"courtyard":g.triage?.riding?"lift":
    g.camera.layerMask===8?"surgery":g.camera.layerMask===4?"B1":
    g.player.position.z>26.8&&Math.abs(g.player.position.x)<1.8?"isolation":
    g.player.position.x< -12?"ward":"triage";
  toggle.onchange=()=>{last=baseline=0};
  BOOT.snapshot=()=>{
    const engine=g.engine,info=engine.getGlInfo(),p=g.prefs;
    const frames=samples.slice(0,Math.min(count,samples.length)).sort();
    const lines=[
      "Babylon "+B.Engine.Version+" · "+info.version+" · "+info.renderer,
      "Render "+engine.getRenderWidth()+"×"+engine.getRenderHeight()+" · performance mode "+p.fast+
        " · bloom "+p.bloom+" · dither "+p.dither,
      room()+" · xyz "+g.player.position.asArray().map(v=>v.toFixed(2)).join(", ")+
        " · yaw "+g.yaw.toFixed(2)+" · "+g.scene.getActiveMeshes().length+" active meshes",
      "Shader compiles "+g.shaderCount+" · Frame recording "+(toggle.checked?"on":"off")
    ];
    if(frames.length){
      const mean=frames.reduce((a,b)=>a+b,0)/frames.length;
      lines.push("Last "+frames.length+" gameplay frames · "+(1000/mean).toFixed(1)+" fps · p95 "+
        frames[Math.ceil(.95*frames.length)-1].toFixed(1)+"ms · worst "+frames.at(-1).toFixed(1)+"ms");
    }
    lines.push("Recent hitches (CPU timings, newest first)",...(events.length?events:["None recorded"]));
    return lines;
  };
  document.addEventListener("visibilitychange",()=>{last=0});
  return {
    begin(){
      if(!toggle.checked||BOOT.waiting||g.transition?.loading||g.menu||document.hidden||innerWidth<=innerHeight){
        last=0;return 0;
      }
      const now=performance.now(),dt=now-last;
      if(last)samples[count++%samples.length]=dt;
      if(last&&baseline&&dt>Math.max(45,baseline*1.8)){
        const line=Math.round(last)+"ms · "+Math.round(dt)+"ms "+zone+" ("+[x,y,z].map(n=>n.toFixed(1)).join(",")+
          ") yaw "+yaw.toFixed(2)+"\n  update "+Math.round(update)+"ms · render "+Math.round(render)+
          "ms · gap "+Math.max(0,Math.round(dt-render-update))+"ms · "+meshes+" meshes"+
          " · layer "+layer+" · "+(g.shaderCount-compiles)+" shader compiles";
        events.unshift(line);
        if(events.length>40)events.pop();
        if(debug)console.info("[hitch]",line);
      }
      if(last)baseline=baseline?baseline*.94+Math.min(dt,baseline*1.5)*.06:dt;
      last=now;compiles=g.shaderCount;
      return now;
    },
    finish(start,draw){
      update=draw-start;render=performance.now()-draw;
      ({x,y,z}=g.player.position);yaw=g.yaw;zone=room();
      layer=g.camera.layerMask;meshes=g.scene.getActiveMeshes().length;
    }
  };
}
function start(g){
  drawSubtitle();
  controls();
  const canvas=$("#world");
  if(!canvas.getContext("webgl2",{antialias:false}))throw Error("WebGL 2 required");
  const engine=g.engine=new B.Engine(canvas,false);
  settings(g);
  function setRenderLines(targetHeight){
    PS1.lines=targetHeight;
    const scale = Math.max(1, window.innerHeight / targetHeight);
    engine.setHardwareScalingLevel(scale);
    // Babylon truncates fractional dimensions. Keep the selected height exact.
    const height=Math.min(window.innerHeight,targetHeight);
    engine.setSize(Math.round(window.innerWidth*height/window.innerHeight),height);
  }
  function resize(){
    if(innerHeight>=innerWidth)release();
    setRenderLines(g.prefs.scale);
  }
  g.resize=resize;
  addEventListener("resize",resize);
  resize();
  g.ready=build(g);
  const debug=params.has("debug");
  const recorder=hitchRecorder(g,debug);
  const frameTimes=[],rate=$("#rate");
  const software=/swiftshader|llvmpipe|software/i.test(engine.getGlInfo?.()?.renderer||"");
  let nextRate=0,firstFrame=true;
  engine.runRenderLoop(()=>{
    // Babylon checks readiness separately. Avoid drawing partial scenes behind the card.
    if(BOOT.waiting)return;
    const startFrame=recorder.begin();
    if(g.transition?.loading)return;
    if(innerWidth>innerHeight){
      // Keep collision steps small even on a missed frame.
      let dt=Math.min(.08,engine.getDeltaTime()/1000);
      while(dt>1e-7){
        const step=Math.min(dt,1/60);
        tick(g,step,dt-step<=1e-7);
        dt-=step;
      }
    }
    const fps=engine.getFps();
    if(g.menu&&g.time>=nextRate){
      rate.textContent=Math.round(fps)+" fps"+(software?" · software":"");
      nextRate=g.time+.5;
    }
    const draw=startFrame?performance.now():0;
    g.scene.render();
    if(g.id==="triage")g.triage.prepareFrame();
    if(firstFrame){performance.mark("first-frame");firstFrame=false}
    if(startFrame)recorder.finish(startFrame,draw);
    if(debug&&!BOOT.waiting){
      frameTimes.push(engine.getDeltaTime());
      if(frameTimes.length===60){
        // A slow 95th-percentile frame exposes hitches hidden by average FPS.
        const p95=frameTimes.sort((a,b)=>a-b)[56];
        $("#debug").textContent=g.id+" · "+Math.round(fps)+" fps · p95 "+p95.toFixed(1)+
          " ms · "+engine.getRenderWidth()+"×"+engine.getRenderHeight();
        frameTimes.length=0;
      }
    }
  });
  g.ready.then(()=>g.scene.executeWhenReady(()=>BOOT.done())).catch(BOOT.fail);
}
performance.mark("scripts-loaded");
try{BOOT.set(.14,"starting WebGL 2");start(game)}catch(e){BOOT.fail(e)}
