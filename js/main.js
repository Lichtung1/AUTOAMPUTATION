const data=ASSETS.data,game={time:0};
async function build(g,id){
  g.short=!params.has("archive");
  g.opening=g.short&&!params.has("hospital");
  if(g.short)id="exterior";
  g.scene=new B.Scene(g.engine);
  // Interactions use proximity. Pointer drags never need triangle picking.
  g.scene.skipPointerMovePicking=true;
  g.stairPitch=0;
  g.viewCenters=data.site.views.map(([,center])=>V.FromArray(center));
  g.camera=new B.FreeCamera("eyes",V.Zero(),g.scene);
  g.camera.minZ=.034;g.camera.maxZ=145;
  g.camera.fov=clamp(1.12/(+params.get("cam")||1),.78,1.36);
  g.player=new B.TransformNode("listener",g.scene);
  const [x,y,z,yaw=0]=data.site.spawn[id]||data.site.spawn.exterior;
  g.player.position.set(x,y,z);
  g.yaw=g.targetYaw=yaw;
  g.swing=g.phase=0;
  g.pitch=g.targetPitch=data.site.pitch[id]||0;
  g.velocity=V.Zero();
  g.heard=new Set();
  g.steps=0;
  g.access={open:id==="exterior"?0:1,unlocked:id!=="exterior",landed:id!=="exterior"};
  g.clinic=0;
  g.foundry=g.fire=g.lower=g.open=0;
  g.seen=new Set();
  g.ignition=0;
  follow(g,0);
  zone(g);
  film(g);
  printPass(g);
  await hospital(g);
  if(!g.opening){
    detailsFor(g);
    displays(g);
    accessPanels(g);
  }
  lighting(g);
  g.signals?.();
  atmosphere(g);
}
function tick(g,dt,present=true){
  if(BOOT.waiting)return;
  g.time+=dt;
  if(!g.finale)turn(g,dt);
  follow(g,dt);
  if(!g.finale&&(!g.cut||g.cut.moved))walk(g,dt);
  follow(g,0);
  accessStep(g,dt);
  if(g.opening)SOUND.tick(g.player.position,0,g.yaw);
  else story(g,dt);
  if(!g.dismissed&&(g.time>5||g.phase>0)){
    g.dismissed=true;
    $("#intro")?.classList.add("dismissed");
  }
  if(!g.short)machinery(g,dt);
  guideView(g,dt);
  if(present){
    g.signals?.();
    atmosphere(g);
  }
}
function start(g){
  controls(g);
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
  const id=params.get("room");
  g.ready=build(g,Object.hasOwn(data.site.spawn,id)?id:"exterior");
  const debug=params.has("room")||params.has("debug");
  const frameTimes=[],rate=$("#rate");
  const software=/swiftshader|llvmpipe|software/i.test(engine.getGlInfo?.()?.renderer||"");
  let nextRate=0;
  engine.runRenderLoop(()=>{
    if(!BOOT.waiting&&innerWidth>innerHeight){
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
    g.scene.render();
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
try{BOOT.set(.95,"WebGL 2 required");start(game)}catch(e){BOOT.fail(e)}
