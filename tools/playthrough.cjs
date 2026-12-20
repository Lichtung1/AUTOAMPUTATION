// Optional development dependency: Playwright with its Chromium browser.
// Serve the built assets over loopback. Drive the real keyboard handlers and
// fixed game ticks, without changing poses, puzzle flags or collision data.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");

const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const name=url.pathname==="/"?"index.html":url.pathname.slice(1);
  const mime={".js":"text/javascript",".css":"text/css",".html":"text/html",".glb":"model/gltf-binary",".otf":"font/otf"};
  if(!/^(index\.html|game\.css|(js|vendor)\/[\w.-]+\.js|fonts\/Fira[\w-]+\.otf|(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.glb)$/.test(name)){
    res.writeHead(404);res.end();return;
  }
  res.setHeader("Content-Type",mime[path.extname(name)]);
  fs.createReadStream(path.join(root,name)).on("error",()=>{res.statusCode=404;res.end()}).pipe(res);
});
async function visit(browser,out,inspect,phone){
  const page=await browser.newPage(phone
    ?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}
    :{viewport:{width:1080,height:540}});
  const errors=[],requests=[];
  page.on("request",r=>{if(r.url().endsWith(".glb"))requests.push(r.url().split("/").pop())});
  page.on("pageerror",e=>errors.push(e.stack||e.message));
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text())});
  if(process.argv.includes("--bench")){
    await require("./b1-bench.cjs")(page,"http://127.0.0.1:"+server.address().port+"/",out);
    assert.deepEqual(errors,[]);
    return;
  }
  const local=!!process.env.FILE;
  const expected=local?[]:["w_approach.glb","crt_monitor.glb","west_room.glb",
    "prop_battery_bank.glb","prop_lockout_cabinet.glb","east_room.glb",
    "prop_filing_cabinet.glb","prop_operator_chair.glb","prop_continuity.glb","prop_registry.glb","prop_b1.glb",
    "prop_hospital_bed.glb","prop_bedside_monitor.glb","prop_washbasin.glb",
    "prop_admission_terminal.glb","prop_mo_reader.glb","prop_egg_006.glb","prop_surgical_c_arm.glb","prop_theatre_station.glb","prop_ward04.glb","prop_lift_keys.glb","prop_bed_hoist.glb"];
  const diagnostics=process.argv.includes("--diagnostics");
  if(diagnostics)await page.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}});
  });
  await page.goto(local?require("node:url").pathToFileURL(path.join(root,"index.html")).href:
    "http://127.0.0.1:"+server.address().port+"/",{timeout:180000});
  if(diagnostics){
    await page.locator("#copyLoad").click();
    assert(await page.evaluate(()=>BOOT.waiting&&window.copied.includes("Timeline")));
  }
  const isolation=process.argv.includes("--isolation");
  const descent=process.argv.includes("--basement");
  const levels=process.argv.includes("--levels"),triageOnly=process.argv.includes("--triage");
  const touchGuide=phone&&process.argv.includes("--touch-guide");
  if(diagnostics)await page.locator("#courtyardStart").click();
  else if(isolation){
    if(phone)await page.locator("#isolationStart").tap({timeout:120000});
    else await page.keyboard.press("4");
  }else if(touchGuide)await page.locator("#courtyardStart").tap({timeout:120000});
  else if(descent){
    if(phone)await page.locator("#basementStart").tap({timeout:120000});
    else await page.keyboard.press("3");
  }else if((levels||triageOnly)&&phone)await page.locator("#triageStart").tap({timeout:120000});
  else await page.keyboard.press(triageOnly?"2":levels?"1":"Enter");
  try{
    await page.waitForFunction(()=>document.querySelector("#load.failed")||window.BOOT&&!BOOT.waiting,null,{timeout:240000});
  }catch(e){
    console.error(await page.locator("#load span").textContent(),errors,requests);
    console.error(await page.evaluate(()=>game.scene.textures.filter(t=>!t.isReady()).map(t=>t.name.slice(0,60))));
    throw e;
  }
  assert.deepEqual(errors,[]);
  await page.locator("#load").waitFor({state:"hidden"});
  if(diagnostics){
    await page.waitForFunction(()=>performance.getEntriesByName("first-frame").length);
    await page.evaluate(()=>{
      game.engine.stopRenderLoop();
      window.dispatchEvent(new ErrorEvent("error",{message:"test file:///home/private/game.js"}));
    });
    await page.locator("#configure").click();
    await page.locator("#copyDebug").click();
    const report=await page.evaluate(()=>window.copied);
    for(const part of ["first-frame","Babylon","active meshes","Frame recording on","test [URL]"])assert(report.includes(part),part);
    assert(!report.includes("/home/private"));
    await page.evaluate(()=>{
      navigator.clipboard.writeText=async()=>{throw Error("denied")};
      document.execCommand=()=>false;
    });
    await page.locator("#copyDebug").click();
    assert(await page.evaluate(()=>{
      const field=document.querySelector("#hitchReport");
      return !field.hidden&&field.selectionEnd===field.value.length&&field.value.includes("Recent hitches");
    }));
    assert.deepEqual(errors,[]);
    console.log("Loading, Settings and manual copy passed");
    return;
  }
  if(process.argv.includes("--profile-scenes")){
    await page.evaluate(()=>game.engine.stopRenderLoop());
    console.log(await page.evaluate(()=>[game.engine.getGlInfo().renderer,game.engine.getRenderWidth(),game.engine.getRenderHeight(),game.scene.meshes.length]));
    for(const view of ["court","triage","ward","theatre","triage-fast","ward-fast","vault-fast","vault"]){
      console.log(await page.evaluate(async view=>{
        const g=game,s=g.scene,e=g.engine;
        if(view==="triage")await BOOT.enterTriage();
        if(view==="triage-fast"||view==="vault")$("#fast").click();
        const position={triage:[0,0,4,0],theatre:[-7.04,-21,19,-1.86],ward:[-13.5,0,10.6,-Math.PI/2],vault:[1, -11,19,-Math.PI/2]}[view.split("-")[0]];
        if(position){
          const [x,y,z,yaw]=position;
          g.player.position.set(x,y,z);g.targetYaw=g.yaw=yaw;g.targetPitch=g.pitch=0;
          if(view==="theatre")g.triage.theatre.operate("openTheatre");
          if(view==="ward")g.triage.ward.operate("wardDoors");
        }
        for(let i=0;i<360;i++)tick(g,1/60,false);
        tick(g,1/60);
        for(let i=0;i<20;i++){
          s.render();
          if(s.isReady())break;
          await new Promise(done=>setTimeout(done,40));
        }
        const gl=e._gl,px=new Uint8Array(4);
        const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        flush();
        const times=[];
        for(let j=0;j<9;j++){
          const start=performance.now();tick(g,1/60);s.render();flush();times.push(performance.now()-start);
        }
        const active=s.getActiveMeshes(),list=active.data.slice(0,active.length).map(m=>[m.name,Math.round(m.getTotalIndices()/3)*Math.max(1,m.thinInstanceCount||0)]);
        return {view,ready:s.isReady(),candidates:s.getActiveMeshCandidates().length,ms:Math.round(times.sort((a,b)=>a-b)[4]),active:list.length,tris:list.reduce((t,m)=>t+m[1],0),big:list.sort((a,b)=>b[1]-a[1]).slice(0,5)};
      },view));
    }
    assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes("--surfaces")){
    await page.evaluate(()=>game.prepareInterior());
    const results=await page.evaluate(()=>{
      const failures=[];
      let meshes=0;
      for(const m of game.scene.meshes){
        if(!m.geometry||!m.name.includes("__")||m.isEnabled())continue;
        const p=m.getVerticesData("position"),n=m.getVerticesData("normal"),idx=m.getIndices();
        if(!n||!idx)continue;
        meshes++;
        let pos=0,neg=0,out=0;
        const b=m.getBoundingInfo().boundingBox;
        for(let i=0;i<p.length;i+=3){
          const a=V.FromArray(p,i);
          if(["x","y","z"].some(k=>a[k]<b.minimum[k]-.0001||a[k]>b.maximum[k]+.0001))out++;
        }
        for(let i=0;i<idx.length;i+=3){
          const [a,c,d]=[0,1,2].map(k=>V.FromArray(p,3*idx[i+k]));
          const normal=V.Cross(c.subtract(a),d.subtract(a));
          const dot=V.Dot(normal,V.FromArray(n,3*idx[i]));
          if(dot>1e-8)pos++;
          if(dot< -1e-8)neg++;
        }
        if(out||neg>pos)failures.push({part:m.name,pos,neg,out});
      }
      // Shared gloss maps must retain alpha as data, never as transparency.
      const maps=new Set();
      for(const m of game.scene.materials){
        if(!m.useGlossinessFromSpecularMapAlpha)continue;
        const t=m.specularTexture;
        if(!t||t.gammaSpace||t.hasAlpha||!t.isReady())failures.push({finish:m.name});
        else maps.add(t);
      }
      return {meshes,glossMaps:maps.size,failures};
    });
    console.log(results);
    assert(results.meshes>=123);
    assert.equal(results.glossMaps,4);
    assert.deepEqual(results.failures,[]);
    if(!process.argv.includes("--sequence")&&!process.argv.includes("--theatre-check"))return;
  }
  if(touchGuide){
    await page.waitForFunction(()=>document.fullscreenElement===document.documentElement,null,{timeout:5000});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector("#touchGuide")).opacity==="1");
    fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,"touch-guide.png")});
    const session=await page.context().newCDPSession(page);
    const touch=(type,x,y)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y}]:[]});
    for(const x of [200,620]){
      await touch("touchStart",x,210);
      await touch("touchMove",x+50,160);
      await touch("touchEnd");
    }
    assert(await page.evaluate(()=>$("#moveTip").hidden&&$("#turnTip").hidden));
    await page.locator("#configure").tap();
    await page.locator("#fullscreen").tap();
    await page.waitForFunction(()=>!document.fullscreenElement);
    await page.locator("#fullscreen").tap();
    await page.waitForFunction(()=>!!document.fullscreenElement);
    assert.deepEqual(errors,[]);
    console.log("Touch guide, fullscreen start, exit and re-entry passed");
    return;
  }
  if(triageOnly&&process.argv.includes("--profile-transitions")){
    // Begin in triage so the B1 shortcut's loading-screen render cannot
    // hide a first-visit compilation. Step the warmup at 60 Hz and only
    // draw sampled frames and the first real view after each switch.
    const stats=await page.evaluate(async()=>{
      const g=game;
      g.engine.stopRenderLoop();
      g.triage.startDescent();
      const switches=[];
      for(const mask of [4,8]){
        if(mask===8)g.triage.ride();
        for(let i=0;i<780;i++){
          const previous=g.camera.layerMask,before=g.shaderCount;
          tick(g,1/60);
          if(previous===g.camera.layerMask&&i%90){
            g.triage.prepareFrame();
            continue;
          }
          const start=performance.now();
          g.scene.render();
          if(g.camera.layerMask!==previous){
            switches.push({mask:g.camera.layerMask,height:g.player.position.y,
              compiles:g.shaderCount-before,renderMs:performance.now()-start});
          }
          g.triage.prepareFrame();
          await new Promise(requestAnimationFrame);
          if(!g.triage.riding&&g.camera.layerMask===mask)break;
        }
      }
      return switches;
    });
    console.log("First descent and surgery",stats);
    assert.deepEqual(stats.map(s=>s.mask),[4,8]);
    assert.deepEqual(errors,[]);
    return;
  }
  if(descent&&process.argv.includes("--profile-lift")){
    const stats=await page.evaluate(async()=>{
      const frames=[],g=game;
      let compiles=0;
      g.engine.onBeforeShaderCompilationObservable.add(()=>compiles++);
      while(g.triage.riding){
        await new Promise(requestAnimationFrame);
        frames.push({y:+g.player.position.y.toFixed(2),ms:Math.round(g.engine.getDeltaTime()),compiles});
      }
      const i=frames.findIndex(f=>f.y< -2.9);
      return {switch:frames.slice(i-2,i+6),slow:frames.filter(f=>Math.abs(f.y)<6).sort((a,b)=>b.ms-a.ms).slice(0,3)};
    });
    console.log(stats);
    assert.deepEqual(errors,[]);
    return;
  }
  if(levels){
    await page.waitForFunction(()=>game.time>.2);
    assert.equal(await page.evaluate(()=>game.id),phone?"triage":"exterior");
    if(phone)assert(await page.evaluate(()=>game.keyItems.has("MO-06")&&game.slabGap===2.4));
    assert.deepEqual(errors,[]);
    console.log(phone?"Triage shortcut passed":"Courtyard start passed");
    return;
  }
  if(!isolation&&!descent&&!triageOnly)await page.waitForFunction(()=>Math.abs(game.camera.rotation.x+.205)<.002,null,{timeout:5000});
  await page.evaluate(()=>{
    game.engine.stopRenderLoop();
  });
  fs.mkdirSync(out,{recursive:true});
  async function shot(name){
    if(process.argv.includes("--timing")&&!/^(00-steps|00-porch|00-entry|mo-note|lift-floor|surgical-services|theatre-(table|carriage|06)|register-(return|connected)|isolation-)/.test(name)){
      return;
    }
    if(process.argv.includes("--sequence")&&!/^(isolation-|00-steps|00-porch|00-entry|mo-|register|lift-|exchange|surgical|theatre|feed-address|feed-pod|storage-bank|storage-station|storage-aisle|storage-terminal|storage-feeds|storage-complete|pod-circuit|shaft-return)/.test(name))return;
    await page.evaluate(async()=>{
      game.scene.render();
      // The harness pauses the engine. Keep rendering while room materials compile.
      const deadline=performance.now()+20000;
      while(!game.scene.isReady()){
        if(performance.now()>deadline){
          const bad=game.scene.meshes.filter(m=>m.isEnabled()&&!m.isReady(true)).map(m=>m.name+" / "+m.material?.name);
          throw Error("Scene readiness timed out "+[...new Set(bad)].slice(0,12));
        }
        await new Promise(done=>requestAnimationFrame(done));
        game.scene.render();
      }
      game.scene.render();
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    });
    await page.screenshot({path:path.join(out,name+".png")});
    assert.deepEqual(errors,[]);
  }
  const pose=()=>page.evaluate(()=>[game.player.position.x,game.player.position.z,game.targetYaw]);
  const wait=t=>page.evaluate(t=>{
    for(let i=0;i<Math.round(t*60);i++){
      tick(game,1/60);
      if(game.discSlot){
        const inv=B.Matrix.Invert(game.discSlot.computeWorldMatrix(true));
        const shell=game.scene.getMeshByName("MO_Resin");
        shell.computeWorldMatrix(true);
        for(const point of shell.getBoundingInfo().boundingBox.vectorsWorld){
          const v=V.TransformCoordinates(point,inv);
          if(v.z>=-.006&&(Math.abs(v.x)>.111||Math.abs(v.y)>.024||v.z>.187))
            throw Error("MO drive clearance "+v);
        }
      }
      const age=game.time-game.syncTime;
      if(game.playback&&age>=1.09&&age<=19.11){
        const bounds=name=>{
          const mesh=game.scene.getMeshByName(name);
          mesh.computeWorldMatrix(true);
          return mesh.getBoundingInfo().boundingBox;
        };
        const pane=bounds("U1_Smoke"),shell=bounds("MO_Resin");
        const center=shell.centerWorld;
        // Signed clearance to the ramp and to the underside of the window.
        const slope=Math.tan(-.14),height=center.y+(center.x-19.62)*slope;
        if(height-.0105/Math.cos(.14)<=.617||
           height+.015/Math.cos(.14)-(pane.maximumWorld.x-19.62)*slope>=pane.minimumWorld.y||
           shell.minimumWorld.z<pane.minimumWorld.z||shell.maximumWorld.z>pane.maximumWorld.z)
          throw Error("MO intake clearance "+JSON.stringify({age,height,center}));
      }
      if(game.stairPitch>.025)window.descending=true;
    }
  },t);
  async function key(k,t){
    await page.keyboard.down(k);await wait(t);await page.keyboard.up(k);
  }
  async function face(a){
    const delta=a-(await pose())[2];
    const d=Math.atan2(Math.sin(delta),Math.cos(delta));
    await key(d<0?"a":"d",Math.abs(d)/1.98);await wait(.25);
  }
  let gameFloorPending=true;
  async function go(x,z,back=false){
    const [u,v]=await pose();
    await face(Math.atan2(x-u,z-v)+(back?Math.PI:0));
    const seconds=Math.hypot(x-u,z-v)/2.85+.044;
    if(inspect&&!phone&&x===17.01&&z===-27&&u<15&&gameFloorPending){
      gameFloorPending=false;
      await page.keyboard.down("w");
      try{
        await wait(seconds-.13);
        await check("walkA");
        await wait(.13);
        await check("walkB");
      }finally{await page.keyboard.up("w")}
    }else await key(back?"s":"w",seconds);
    await wait(.32);
    const [a,b]=await pose();
    assert(Math.hypot(a-x,b-z)<.49,"missed "+[x,z]+" at "+[a,b]);
  }
  const check=phase=>inspect?.(phase,{page,shot,wait});
  if(process.argv.includes("--theatre-check")){
    await page.evaluate(()=>game.prepareInterior());
    await page.evaluate(()=>{
      game.player.position.set(-7.04,-21,19);
      game.targetYaw=game.yaw=-Math.PI/2;
      game.triage.theatre.operate("openTheatre");
      for(let i=0;i<360;i++)tick(game,1/60);
    });
    for(const [label,x,z,yaw,pitch] of [
      ["console",-7.96,21.56,-Math.PI/2,0],["station",-7.23,20.2,-1.16,.09],
      ["lamp",-7.04,19,-2.47,-.39],["tray",-8.81,17.01,-3.02,.47],
      ["vinyl",-8.1,18.86,-1.98,.43],["record",-13.67,18.7,-Math.PI/2,.28],["wash",-6.87,19,-1.93,.78],
      ["vacuum",-12.08,16.61,-1.72,.39]
    ]){
      await page.evaluate(([x,z,yaw,pitch])=>{
        game.camera.position.set(x,-19.39,z);
        game.camera.rotation.set(pitch,yaw,0);
      },[x,z,yaw,pitch]);
      await shot("theatre-view-"+label);
    }
    return;
  }
  if(isolation){
    console.log("Boot milestones (ms)",await page.evaluate(()=>performance.getEntriesByType("mark").map(m=>[m.name,Math.round(m.startTime)])));
    assert(await page.evaluate(()=>game.id==="triage"&&game.keyItems.has("MO-06")&&
      !game.triage.occupied&&ground(0,0,26.8,game.bounds)===0));
    await shot("isolation-shortcut");
    await go(0,28);await wait(2);
    await shot("isolation-shortcut-occupied");
    assert(await page.evaluate(()=>game.triage.occupied&&ground(1,0,30.52,game.bounds)===0));
    assert.deepEqual([...requests].sort(),[...expected].sort());
    return;
  }
  if(!descent&&!triageOnly){
    console.log("Courtyard ready (ms)",await page.evaluate(()=>performance.getEntriesByName("game-ready")[0].startTime));
    await courtyard();
    assert.deepEqual([...requests].sort(),[...expected].sort());
    if(process.argv.includes("--entry-only"))return;
  }
  async function courtyard(){
  await shot("00-default");
  assert(await page.evaluate(()=>game.prefs.strength===1));
  if(!phone){
    await page.mouse.move(750,320);await page.mouse.down();
    await page.mouse.move(750,200,{steps:12});await wait(.4);
    assert(await page.evaluate(()=>game.camera.rotation.x<-.3));
    await shot("00-look");
    await page.mouse.move(750,320,{steps:12});await page.mouse.up();await wait(.6);
    assert(await page.evaluate(()=>Math.abs(game.camera.rotation.x+.205)<.002));
  }
  if(!phone){
    await page.setViewportSize({width:1600,height:900});
    await page.waitForFunction(()=>game.engine.getHardwareScalingLevel()===900/300);
    assert(await page.evaluate(()=>game.engine.getRenderHeight()===300));
    await page.setViewportSize({width:1080,height:540});
    await page.waitForFunction(()=>game.engine.getHardwareScalingLevel()===540/300);
  }
  await page.evaluate(()=>{
    if(game.prefs.scale!==300||game.engine.getRenderHeight()!==Math.min(300,innerHeight))
      throw Error("Unexpected default resolution");
    document.querySelector("#configure").click();
    for(const n of [300,480,1080,540]){
      document.querySelector('[data-lines="'+n+'"]').click();
      if(game.engine.getRenderHeight()!==Math.min(n,innerHeight))throw Error("Unexpected height "+game.engine.getRenderHeight());
    }
    const fast=document.querySelector("#fast");
    for(const enabled of [true,false]){
      fast.click();
      if(game.scene.shadowsEnabled===enabled||B.MaterialFlags.BumpTextureEnabled===enabled||
          game.engine.getRenderHeight()!==Math.min(540,innerHeight))throw Error("Performance switch changed the wrong settings");
    }
    document.querySelector('[data-lines="300"]').click();
    document.querySelector("#close").click();
    document.activeElement.blur();
  });
  await wait(.7);await shot("00-entry");
  if(!process.argv.includes("--surfaces")){
    assert.deepEqual([...requests].sort(),expected.slice(0,expected.indexOf("prop_registry.glb")).sort());
    assert(await page.evaluate(()=>!game.triage));
  }
  await face(1.03);await shot("00-night");
  await face(2.98);await shot("00-rear");await face(0);
  await go(0,-27);await check("off");
  // The phone route deliberately visits East before the breaker.
  const route=[[-1,"left"],[1,"right"]];
  if(phone)route.unshift([1,"early"]);
  for(const [side,label] of route){
    await go(side*9.65,-27);await face(-side*.66);await shot("00-"+label);
    const west=side<0;
    async function interact(expectedAction,seconds){
      assert.equal(await page.evaluate(()=>interaction(game)),expectedAction);
      if(phone){
        const button=page.locator("#use");
        assert(!(await button.innerText()).includes("[E]"));
        await button.tap();
        await wait(seconds);
      }else await key("e",seconds);
    }
    await go(side*13.65,-27);
    await wait(.42);
    assert(await page.evaluate(i=>game.annexes[i].gap>1.85,west?0:1),"Automatic pocket door");
    await check(west?"supply":"reveal");
    if(!west){await go(17.01,-27);await check("series4")}
    if(!west&&(!phone||label==="early")){
      await go(18.32,-24.79);
      await face(Math.PI/2);
      await key("PageDown",.24);
      await shot("file-cabinet");
      await key("PageUp",.24);
      await interact("manual",.2);
      for(let i=0;i<6;i++){
        if(i){
          if(phone)await page.locator("#nextPage").tap();
          else await page.keyboard.press("ArrowRight");
        }
        await shot("file-"+(i+1));
        assert(await page.evaluate(i=>{
          const a=document.querySelector("#manual article");
          return a.scrollHeight<=a.clientHeight+1&&document.querySelector("#manual nav span").textContent.startsWith("0"+i);
        },i+1),"Manual page fits "+(i+1));
      }
      if(phone){
        await page.locator("#prevPage").tap();
        await page.locator("#fileManual").tap();
      }else{
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("Escape");
      }
      await page.waitForFunction(()=>!game.terminal);
      assert.equal(await page.evaluate(()=>game.keyItems.size),0);
      await go(17.01,-27);
    }
    await go(side*18.5,-27);
    await face(side*Math.PI/2);
    await check(west?"westRoom":"console");
    if(!west&&(!phone||label==="early")){
      const operate=async(id,k)=>{
        if(phone)await page.locator("#"+id).tap();
        else await page.keyboard.press(k);
        await wait(.72);
      };
      await face(await page.evaluate(()=>Math.atan2(game.cardTarget.x-game.player.position.x,game.cardTarget.z-game.player.position.z)));
      await interact("pickup",.72);
      assert(await page.evaluate(()=>!document.querySelector("#keepMO").hidden));
      await operate("dockMO","Escape");
      assert(await page.evaluate(()=>!game.keyItems.size&&interaction(game)==="pickup"));
      await interact("pickup",.72);
      assert(await page.evaluate(()=>game.inspecting));
      await shot("mo-front");
      if(!phone){
        const poseBefore=await pose();
        await page.mouse.move(490,255);
        await page.mouse.down();
        await page.mouse.move(615,278,{steps:6});
        await page.mouse.up();
        await wait(.4);
        await shot("mo-angle");
        assert.deepEqual(await pose(),poseBefore);
      }
      await operate("flipMO","f");
      await shot("mo-note");
      assert(await page.evaluate(()=>{
        const note=game.scene.getMeshByName("MO_Service");
        const eye=game.camera.position;
        const normal=B.Vector3.TransformNormal(new V(0,0,-1),note.computeWorldMatrix(true));
        return B.Vector3.Dot(normal,eye.subtract(note.getAbsolutePosition()))>0;
      }),"Printed slip faces the operator");
      if(!phone)await operate("flipMO","f");
      await operate("keepMO","e");
      await face(Math.PI/2);
      assert(await page.evaluate(()=>!game.inspecting&&game.keyItems.has("MO-06")));
      if(label==="early"){
        assert.equal(await page.evaluate(()=>interaction(game)),"offline");
        await shot("mo-offline");
        await go(13.65,-27);await go(0,-27);
        continue;
      }
    }
    if(!west){
      await shot("mo-ready");
      assert(await page.evaluate(()=>!game.scene.getTransformNodeByName("Entry interlock").isEnabled()&&document.fonts.check("18px \"Service Narrow\"")));
    }
    if(west){
      await page.evaluate(()=>{game.scene.render();window.breakerShaders=game.shaderCount});
    }
    await interact(west?"feed":"sync",west ? .3 : 1.54);
    if(west){
      const delta=await page.evaluate(()=>{game.scene.render();return game.shaderCount-window.breakerShaders});
      console.log("Breaker shader compiles",delta);
      if(!process.argv.includes("--surfaces"))
        assert(await page.evaluate(()=>!performance.getEntriesByName("interiors-start").length));
    }
    if(!west){
      await shot("mo-insert");
      await wait(1.16);
      await shot("mo-drive");
      await check("mc04");
      assert(await page.evaluate(()=>{
        const shell=game.scene.getMeshByName("MO_Resin").getBoundingInfo().boundingBox;
        const pane=game.scene.getMeshByName("U1_Smoke").getBoundingInfo().boundingBox;
        return Math.abs(shell.centerWorld.x-pane.minimumWorld.x)<.005&&shell.maximumWorld.x<pane.maximumWorld.x;
      }),"Half the cartridge is under the window");
      await wait(2.28);
      await shot("mo-record");
      await wait(1.72);
      await shot("mo-scan");
      assert(await page.evaluate(()=>!game.scene.getTransformNodeByName("Entry interlock").isEnabled()));
      await wait(2.42);
      await shot("mo-align");
      await wait(1.73);
      await shot("mo-play");
      assert(await page.evaluate(()=>game.scene.getTransformNodeByName("Entry interlock").isEnabled()));
      assert(await page.evaluate(()=>game.playback&&game.camera.position.x===18.81&&game.scene.getMeshByName("U2_Jaw1").position.x<.89));
      const rotor=()=>page.evaluate(()=>game.scene.getMeshByName("U2_Register").rotationQuaternion.asArray());
      // Quaternion signs can flip, and the phone samples between baked frames.
      const sameRotation=(a,b)=>Math.abs(a.reduce((dot,v,i)=>dot+v*b[i],0))>1-1e-6;
      const hot=await rotor();
      await wait(1.58);
      assert(!sameRotation(await rotor(),hot),"Rotor moves during cooling");
      await shot("mo-cool");
      await wait(2.47);
      const stopped=await rotor();
      await shot("mo-rest");
      await wait(3.7);
      assert(sameRotation(await rotor(),stopped),"Rotor remains aligned during release");
      await shot("mo-return");
      assert(await page.evaluate(()=>game.scene.getMeshByName("U2_Tray").position.z>-.1));
      await wait(1.55);
      assert(await page.evaluate(()=>!game.playback&&game.slabGap===0&&interaction(game)==="take"));
      await interact("take",.66);
      await shot("mo-key");
      if(phone)await page.locator("#dockMO").tap();
      else await page.keyboard.press("Escape");
      await wait(.55);
      await interact("take",.66);
      if(phone)await page.locator("#keepMO").tap();
      else await page.keyboard.press("e");
      await wait(.55);
      assert(await page.evaluate(()=>game.keyItems.has("Key06")&&interaction(game)==="carry"));
    }
    assert.equal(await page.evaluate(()=>game.online),west?1:2);
    await check(west?"breaker":"accepted");
    if(!west){await go(17.01,-27);await check("installed")}
    await go(side*13.65,-27);
    if(west)await check("west");
    await go(0,-27);
    if(west)await check("center");
    else{
      if(phone)await page.locator("#inspectMO").tap();
      else await page.keyboard.press("i");
      await wait(.65);
      assert(await page.evaluate(()=>game.inspecting));
      await shot("mo-inventory");
      if(phone)await page.locator("#nextItem").tap();
      else await page.keyboard.press("n");
      await wait(.3);
      assert(await page.evaluate(()=>game.scene.getMeshByName("MO_Index").isEnabled()));
      if(phone)await page.locator("#dockMO").tap();
      else await page.keyboard.press("Escape");
      await wait(.55);
      assert(await page.evaluate(()=>!game.inspecting&&game.keyItems.size===2));
    }
  }
  await face(0);await shot("00-crown");await check("wide");
  // Stay on the plaza side of the west snow bed, then enter the guarded path centrally.
  await go(-9,-25.6);await face(.74);await key("q",.23);await shot("00-buttress");
  await go(0,-27);await go(0,-20);
  await go(-3.2,-19.6);await face(-.56);await shot("00-fins");await key("PageDown",.23);
  await go(0,-20);await face(0);await shot("00-steps");
  // The title uses wall time, independent of accelerated movement ticks.
  await page.evaluate(()=>document.querySelector("#intro").getAnimations()[0].finished);
  assert(await page.evaluate(()=>game.slabGap===0&&getComputedStyle(document.querySelector("#intro")).opacity==="0"));
  if(phone)assert(await page.evaluate(()=>Math.abs(game.camera.rotation.x)<.01));
  await go(0,-15.18);await shot("00-porch");
  assert(await page.evaluate(()=>game.slabGap===0&&interaction(game)==="fit"));
  if(phone)await page.locator("#use").tap();
  else await page.keyboard.press("e");
  await wait(.88);await shot("mo-offer");
  const contactZ=()=>page.evaluate(()=>game.scene.getMeshByName("Socket contacts").position.z);
  const extended=await contactZ();
  await wait(.42);await shot("mo-plunger");
  assert(await contactZ()>extended);
  await wait(.88);await shot("mo-fit");
  assert(await page.evaluate(()=>game.slabGap===0&&!game.keyItems.has("Key06")));
  await wait(1.49);await shot("00-parting");
  assert(await page.evaluate(()=>game.scene.getMeshByName("Lintel grit").isVisible));
  assert(await page.evaluate(()=>game.slabGap>0&&game.slabGap<2.3));
  assert(await page.evaluate(()=>game.scene.getTransformNodeByName("Main entry socket").position.x===2.83));
  await wait(2.5);await go(0,-12.6);await shot("00-open");
  assert(await page.evaluate(()=>game.slabGap>=2.3));
  await go(0,-10);await wait(.44);await shot("00-lobby");
  await face(0);await key("w",2);
  assert(await page.evaluate(()=>game.player.position.z<=-8.94&&game.player.position.z> -9.1&&
    game.scene.fogMode===B.Scene.FOGMODE_LINEAR&&game.streetMeshes.every(m=>m.material.fogEnabled)&&
    game.slabGap===2.4));
  await face(Math.PI);await shot("00-return");
  // The item must survive the courtyard being switched off in the annex.
  await key("w",.55);await wait(.32);
  assert.equal(await page.evaluate(()=>interaction(game)),"enter");
  if(phone)await page.locator("#use").tap();
  else await page.keyboard.press("e");
  await wait(.4);
  if(!process.argv.includes("--surfaces")){
    assert(await page.evaluate(()=>game.transition.loading&&!document.querySelector("#admitting").hidden));
  }
  await page.waitForFunction(()=>!!game.triage&&!game.transition.loading,null,{timeout:120000});
  await wait(.85);
  assert(await page.evaluate(()=>document.querySelector("#admitting").hidden&&
    performance.getEntriesByName("interiors-start").length===1));
  assert(await page.evaluate(()=>game.id==="triage"&&game.keyItems.has("MO-06")));
  }
  if(descent){
    assert(await page.evaluate(()=>game.triage.rerouted&&game.triage.riding&&game.keyItems.has("MO-06")));
    if(process.argv.includes("--shaft-view")){
      await page.evaluate(()=>{
        game.camera.position.set(-4.2,-9.39,19);
        game.camera.rotation.set(.18,Math.PI/2,0);
        game.camera.layerMask=4;
      });
      await shot("lift-pit");
      assert.equal(await page.evaluate(()=>{
        const ray=new B.Ray(new V(-4.2,-9.39,19),new V(1,-.19,0).normalize(),32);
        const hit=game.scene.pickWithRay(ray,m=>m.isEnabled()&&m.isVisible&&!!(m.layerMask&4));
        return hit.pickedMesh?.material.name;
      }),"Lower shaft lining");
      return;
    }
    if(process.argv.includes("--panel")){
      await page.evaluate(()=>game.camera.rotation.set(.09,Math.PI/2,0));
      await shot("lift-panel");
      await page.evaluate(()=>game.camera.position.z+=.4);
      await shot("lift-side");
      return;
    }
    await shot("b1-descent");
    for(const [y,name] of [[-.95,"landing"],[-1.46,"lip"],[-1.65,"shaft"],[-2.94,"switch"],[-3.35,"soffit"],[-4.4,"reveal"]]){
      await page.evaluate(y=>{
        for(let i=0;i<600&&game.player.position.y>y;i++)tick(game,1/60);
      },y);
      await shot("lift-"+name);
    }
    if(process.argv.includes("--shaft"))return;
    await wait(2.6);
    console.log("B1 geometry",await page.evaluate(()=>{
      game.scene.render();
      return game.scene.getActiveIndices()/3;
    }));
    await wait(2.45);
  }else{
  await shot("atrium-dark");
  for(const [seconds,name] of [[1.36,"start"],[2.18,"surge"],[2.65,"branches"],[3.1,"relay"],[3.68,"risers"],[5.5,"entry"]]){
    const age=await page.evaluate(()=>game.triage.arrivalAge);
    await wait(Math.max(0,seconds-age));
    await shot("atrium-"+name);
  }
  await check("vault");
  if(phone)await page.locator("#inspectMO").tap();
  else await page.keyboard.press("i");
  await wait(.65);
  assert(await page.evaluate(()=>game.inspecting&&game.scene.getMeshByName("MO_Index").isEnabled()));
  await shot("mo-triage");
  if(phone)await page.locator("#dockMO").tap();
  else await page.keyboard.press("Escape");
  await wait(.55);
  assert(await page.evaluate(()=>!game.inspecting&&!interaction(game)));
  await go(0,5.95);
  assert.equal(await page.evaluate(()=>interaction(game)),"terminal");
  await face(Math.PI);
  assert.equal(await page.evaluate(()=>interaction(game)),undefined);
  await face(0);
  await check("intake");
  await key("e",.2);
  assert(await page.evaluate(()=>game.terminal));
  await wait(.24);await shot("register-insert");
  await wait(.26);await shot("register-slot");
  await wait(.65);
  await shot("register-census");
  assert(await page.locator("#patientEntry").isHidden());
  assert(!await page.evaluate(()=>game.triage.tracing));
  await page.locator("#disconnect").click();await wait(1.6);
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-3.68,6);await face(0);await shot("register-ward-sign");
  await face(.2);await shot("register-transformer-fill");
  await face(-Math.PI/2);await page.evaluate(()=>aim(game,0,.48-game.targetPitch));
  await wait(.35);await shot("register-bench");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-3.68,10.6);
  const rotation=await page.evaluate(()=>{
    const saved=[game.camera.position.asArray(),game.camera.rotation.asArray()];
    game.camera.position.set(3.54,1.61,9.13);
    game.camera.rotation.set(-.93,-.816,0);
    return saved;
  });
  assert(!await page.evaluate(()=>game.scene.getTransformNodeByName("Ward transfer trolley").isEnabled()));
  await shot("register-hoist");
  await page.evaluate(([p,r])=>{game.camera.position.fromArray(p);game.camera.rotation.fromArray(r)},rotation);
  await face(-Math.PI/2);await shot("register-ward-aisle");
  await page.evaluate(()=>{
    window.approachCompiles=0;
    window.approachObserver=game.engine.onBeforeShaderCompilationObservable.add(()=>approachCompiles++);
  });
  await go(-6.9,10.6);await shot("register-entrance");
  await go(-9.15,10.6);await shot("register-ward-plates");
  await go(-10.72,10.6);await shot("register-ward-doors");
  console.log("Ward approach shader compiles",await page.evaluate(()=>{
    game.engine.onBeforeShaderCompilationObservable.remove(approachObserver);
    return approachCompiles;
  }));
  assert.equal(await page.evaluate(()=>interaction(game)),"wardDoors");
  assert(await page.evaluate(()=>ground(-12.1,0,10.6,game.bounds)===null));
  if(phone)await page.locator("#use").tap();else await key("e",.1);
  await wait(.09);await shot("register-ward-push");
  await wait(.44);await shot("register-ward-opening");
  await wait(.71);await shot("register-ward-open");
  await go(-13.28,10.6);await shot("register-ward");
  await page.evaluate(()=>aim(game,0,.21-game.targetPitch));
  for(let row=0;row<3;row++){
    await go(-14.5-2.65*row,10.6);
    if(row===2){
      await face(-Math.PI/2);await shot("register-ward-rear");
    }
    for(const bed of [row+1,row+4]){
      await face(bed>3?0:Math.PI);
      assert.equal(await page.evaluate(()=>interaction(game)),bed===6?"darkCard":"unlitCard");
      if(bed===1)await shot("register-made");
    }
  }
  await go(-20.86,10.6);await face(-Math.PI/2);await shot("register-basin");
  await go(-21.3,10.46);await face(-1.41);
  await page.evaluate(()=>aim(game,0,.67-game.targetPitch));await wait(.32);
  await shot("register-basin-detail");
  await page.evaluate(()=>aim(game,0,.21-game.targetPitch));
  await go(-20.86,12.03);await face(-Math.PI/2);await shot("register-recorder");
  await go(-20.86,10.6);
  await go(-19.8,10.6);await face(0);await shot("register-unmade");
  assert.equal(await page.evaluate(()=>interaction(game)),"darkCard");
  await go(-18.48,10.6);
  const drape=()=>page.evaluate(()=>Array.from(game.scene.getMeshByName("ward04/bays/curtains").getVerticesData("position")));
  const rest=await drape();
  await go(-18.48,11.62);await shot("register-curtain");
  const moved=await drape();
  if(await page.evaluate(()=>options.motion)){
    assert(moved.some((v,i)=>Math.abs(v-rest[i])>.01),"Curtain did not deflect");
    assert(moved.every((v,i)=>Number.isFinite(v)&&Math.abs(v-rest[i])<.27));
  }
  await go(-18.48,12.46);await face(-1.34);
  await page.evaluate(()=>aim(game,0,.46-game.targetPitch));await wait(.28);await shot("register-bedding");
  await page.evaluate(()=>aim(game,0,.06-game.targetPitch));
  await go(-18.48,12.83);await face(-.37);await shot("register-switch");
  assert.equal(await page.evaluate(()=>interaction(game)),"examLamp");
  if(phone)await page.locator("#use").tap();else await key("e",.1);
  await wait(.38);await shot("register-bed-insert");
  assert(await page.evaluate(()=>game.discSlot===game.triage.ward.slot&&!game.triage.ward.lit));
  await wait(.69);await shot("register-flash");
  const ecg=()=>page.evaluate(()=>["ECG 06","Relay echo"].map(name=>game.scene.getMaterialByName(name).emissiveTexture.level));
  assert((await ecg()).every(n=>n>0));
  await wait(.4);await shot("register-lamp");
  const [live,echo]=await ecg();
  assert(live>0&&echo===0);
  await wait(.65);await shot("register-bed-eject");
  await wait(.7);
  assert(await page.evaluate(()=>!game.discSlot&&game.keyItems.has("MO-06")&&game.triage.ward.lit));
  await face(-1.06);await page.evaluate(()=>aim(game,0,.22-game.targetPitch));
  await wait(.32);await shot("register-headwall");
  await page.evaluate(()=>aim(game,0,.59-game.targetPitch));
  await wait(.32);await shot("register-pillow");
  await page.evaluate(()=>aim(game,0,.24-game.targetPitch));
  await go(-18.48,10.6);await go(-19.8,10.6);await face(0);await shot("register-lit");
  assert.equal(await page.evaluate(()=>interaction(game)),"readCard");
  if(phone)await page.locator("#use").tap();else await key("e",.1);
  const lastSlip=await page.locator("#chart canvas").getAttribute("aria-label");
  assert.match(lastSlip,/Bed 06. Patient 041706/);
  await shot("register-card");
  const view=await page.evaluate(()=>[game.camera.position.asArray(),game.camera.rotation.asArray()]);

  const settled=await drape();
  assert(settled.every((v,i)=>Math.abs(v-rest[i])<.012),"Curtain failed to settle");
  await page.locator("#chart button").click();await page.waitForFunction(()=>!game.terminal);
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await page.evaluate(()=>{
    const [x,y,z]=data.ward04.bed6;
    game.camera.position.set(x+.68,y+1.6,z+.38);
    game.camera.rotation.set(.06,-.48,0);
  });
  await shot("register-meter");
  await page.evaluate(([p,r])=>{game.camera.position.fromArray(p);game.camera.rotation.fromArray(r)},view);
  const slips=new Set([lastSlip]);
  for(let row=2;row>=0;row--){
    if(row!==2)await go(-14.5-2.65*row,10.6);
    for(const bed of [row+1,row+4]){
      if(bed===6)continue;
      await face(bed>3?0:Math.PI);
      assert.equal(await page.evaluate(()=>interaction(game)),"readCard");
      if(phone)await page.locator("#use").tap();else await key("e",.1);
      slips.add(await page.locator("#chart canvas").getAttribute("aria-label"));
      await page.locator("#chart button").click();await page.waitForFunction(()=>!game.terminal);
    }
  }
  assert.equal(slips.size,6);
  await go(-3.68,10.6);await go(-3.68,5.95);await go(0,5.95);await face(0);
  if(phone)await page.locator("#use").tap();else await key("e",.15);
  await wait(1.24);
  await wait(.2);await shot("register-keypad");
  async function padKey(k){
    const button=page.locator("#patientEntry button").filter({hasText:new RegExp("^"+k+"$")});
    if(phone)await button.tap();else await button.click();
  }
  if(phone){
    await padKey("0");await padKey("4");
    assert(await page.locator('#patientEntry [data-key="Enter"]').isDisabled());
    assert.equal(await page.locator("#patientNo").textContent(),"04____");
    await shot("register-partial");
    await padKey("DEL");await padKey("DEL");
  }
  for(const k of "000000")await padKey(k);
  await padKey("Enter");
  assert(await page.locator("#patientEntry.error").isVisible());
  await padKey("9");await padKey("DEL");
  if(phone){
    for(const k of "041706")await padKey(k);
    await padKey("Enter");
  }else{
    await page.keyboard.type("041706");await page.keyboard.press("Enter");
  }
  await wait(.25);
  assert(await page.evaluate(()=>game.triage.tracing));
  assert.match(await page.locator("#registerText").textContent(),/lift called/);
  await shot("register-transfer");
  await wait(1.6);
  assert.match(await page.locator("#registerText").textContent(),/lift descending/);
  await shot("register-descending");
  await page.locator("#traceBed").click();
  assert(await page.evaluate(()=>!game.triage.tracing));
  await page.locator("#bulletin").click();
  assert.match(await page.locator("#registerText").textContent(),/unallocated/);
  await shot("service-bulletin");
  await page.locator("#disconnect").click();
  await page.waitForFunction(()=>!game.terminal);
  await wait(.59);await shot("register-eject");
  assert(await page.evaluate(()=>game.discSlot&&game.scene.getTransformNodeByName("MO-06").position.z<-.07));
  await wait(.72);
  assert(await page.evaluate(()=>!game.discSlot&&!$("#inspectMO").hidden));
  await shot("register-route");
  if(process.argv.includes("--ward")){
    assert.deepEqual(errors,[]);
    console.log("Ward 04 card and lift passed",phone?"touch":"desktop");
    return;
  }
  await go(2.45,6);await face(0);await shot("lift-route");
  await go(2.45,15.5);await shot("lift-arrival");
  await check("isolation");
  await go(2.45,19);await face(Math.PI/2);await wait(5);
  await shot("lift");
  const liftPitch=await page.evaluate(()=>game.camera.rotation.x);
  await page.evaluate(()=>game.camera.rotation.x=.39);
  await shot("lift-threshold");
  await go(5,19);
  await page.evaluate(()=>game.camera.rotation.x=1.15);
  await shot("lift-floor");
  // Check the car surface is visible across the shaft opening.
  const surfaces=await page.evaluate(()=>[18.15,19,19.85].map(z=>{
    const hit=game.scene.pickWithRay(new B.Ray(new V(5,.2,z),new V(0,-1,0),.4),
      m=>m.isEnabled()&&m.isVisible&&!!(m.layerMask&game.camera.layerMask));
    return hit.pickedMesh?.material?.name;
  }));
  assert.deepEqual(surfaces,["Lift pan","Lift pan","Lift pan"]);
  await page.evaluate(()=>game.camera.rotation.x=.06);
  await shot("lift-wall");
  await page.evaluate(()=>game.camera.rotation.x=-.31);
  await shot("lift-permit");
  await page.evaluate(v=>game.camera.rotation.x=v,liftPitch);
  assert.equal(await page.evaluate(()=>interaction(game)),"ascend");
  if(phone)await page.locator("#use").tap();else await key("e",.12);
  // Sweep the passenger space, including both sides of the sign beam.
  // The car is parented, while the fixed concrete is merged and unpickable.
  const intrusions=await page.evaluate(()=>{
    const car=game.scene.getTransformNodeByName("Bed lift"),hits=[];
    for(const x of [3.9,4.3,4.95,5.7,6.05])for(const z of [17.8,19,20.2]){
      const ray=new B.Ray(new V(x,-10.99,z),V.Up(),23.97);
      const hit=game.scene.pickWithRay(ray,m=>m.isEnabled()&&m.isVisible&&
        !!(m.layerMask&6)&&!m.isDescendantOf(car));
      if(hit.hit)hits.push([hit.pickedMesh.name,...hit.pickedPoint.asArray()]);
    }
    return hits;
  });
  assert.deepEqual(intrusions,[],"Stationary geometry intersects bed lift: "+JSON.stringify(intrusions));
  const keyTravel=name=>page.evaluate(n=>game.scene.getTransformNodeByName("Lift key "+n).position.x,name);
  await wait(phone ? .34 : .22);await shot("lift-press");
  assert(await keyTravel("R")>5.946);
  await wait(1.56);await shot("lift-header-up");
  await face(-Math.PI/2);await shot("lift-rise");
  assert(await page.evaluate(()=>Math.abs(game.scene.getTransformNodeByName("Ward transfer trolley").position.z-19)<1));
  await wait(4.64);await shot("bridge");await shot("register-rail");
  assert.equal(await page.evaluate(()=>interaction(game)),"descend");
  await go(-3.6,19);await shot("exchange");
  await wait(5);
  assert.equal(await page.evaluate(()=>interaction(game)),"readLine");
  for(const action of ["readLine","connectLine"]){
    assert.equal(await page.evaluate(()=>interaction(game)),action);
    if(phone)await page.locator("#use").tap();else await key("e",.12);
    if(action==="readLine"){
      await wait(.33);await shot("exchange-insert");
      await wait(.24);await shot("exchange-slot");
      await wait(1);
    }else{
      await wait(.56);await shot("exchange-eject");
      assert(await page.evaluate(()=>game.discSlot&&game.scene.getTransformNodeByName("MO-06").position.z<-.07));
      await wait(.79);
      assert(await page.evaluate(()=>!game.discSlot&&!$("#inspectMO").hidden));
    }
    await shot("exchange-"+action);
  }
  await wait(3);
  assert(await page.evaluate(()=>game.triage.complete&&game.keyItems.has("MO-06")));
  await shot("exchange-full");
  await wait(2.9);
  assert.equal(await page.evaluate(()=>interaction(game)),"storageFault");
  await shot("address-zero");
  const pitch=await page.evaluate(()=>game.camera.rotation.x);
  await page.evaluate(()=>game.camera.rotation.x=.68);
  await shot("rail-reader");
  await page.evaluate(v=>game.camera.rotation.x=v,pitch);
  await wait(1.65);await shot("address-spread");
  await face(Math.PI/2);await wait(1.65);await shot("gallery-fault");
  await wait(2.9);await shot("gallery-dark");
  await go(5,19);
  assert.equal(await page.evaluate(()=>interaction(game)),"storage");
  await shot("storage-call");
  if(phone)await page.locator("#use").tap();else await key("e",.1);
  await wait(4.95);await shot("lift-header-down");
  assert(await keyTravel("G")>5.946);
  await wait(.71);await shot("lift-override");
  assert(await keyTravel("B1")>5.946&&await keyTravel("G")<5.936);
  await face(-Math.PI/2);await wait(4.34);
  }
  assert.equal(await page.evaluate(()=>game.player.position.y),-11);
  await shot("storage");
  await go(.2,19);await face(Math.PI);await check("empty");
  await face(Math.PI/2);await shot("lift-b1-landing");
  await go(-4.2,19);
  await check("addressA");await check("addressB");
  assert(await page.evaluate(()=>["left","right"].every(side=>{
    const shell=game.scene.getMeshByName("egg_006/"+side+"/glaze");
    return shell?.isEnabled()&&!shell.material.backFaceCulling&&shell.getTotalVertices()>100;
  })),"Both leaves must cover the pump before the reveal");
  assert.notEqual(await page.evaluate(()=>interaction(game)),"isolate");
  // The front and rear rows need independent placement buffers in every bay.
  assert.deepEqual(await page.evaluate(()=>{
    const staticRows=game.scene.meshes.filter(m=>/^(Continuity vessels|Rear storage rows) /.test(m.name));
    return [new Set(staticRows.map(m=>m.geometry)).size,
      staticRows.reduce((n,m)=>n+m.thinInstanceCount,0)];
  }),[10,244]);
  await go(-6.4,19);await face(-.92);
  await page.evaluate(()=>aim(game,0,.24-game.targetPitch));await wait(.35);
  await shot("storage-bank-020");
  await face(-2.22);await shot("storage-bank-opposite");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-9,19);await shot("storage-aisle");
  await face(.6);await page.evaluate(()=>aim(game,0,-.31-game.targetPitch));
  await wait(.5);await shot("storage-piers");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-31.41,19);
  await page.evaluate(()=>aim(game,0,.151-game.targetPitch));
  await wait(.45);await shot("storage-station");
  await page.evaluate(()=>aim(game,0,-.62-game.targetPitch));
  await wait(.45);await shot("storage-feeds");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-32.32,19);
  assert.equal(await page.evaluate(()=>interaction(game)),"isolate");
  await shot("storage-terminal");
  await key("w",.45);await wait(.3);
  assert.equal(await page.evaluate(()=>interaction(game)),"isolate");
  await shot("storage-terminal-close");
  const use=()=>phone?page.locator("#use").tap():key("e",.12);
  const routeKey=async selector=>{
    const key=page.locator(selector);
    if(phone)await key.tap();else await key.click();
  };
  await use();await wait(.32);await shot("storage-bank-routing");
  await routeKey("#applyRoute");
  assert(await page.evaluate(()=>$("#isolation").open&&!game.discSlot));
  const status=()=>page.locator("#relayStatus").textContent();
  assert.match(await status(),/FROM RIGHT/);
  await shot("storage-bank-bit-weights");
  await routeKey('[data-relay="7"]');await routeKey("#leaveRoute");
  await page.waitForFunction(()=>!game.terminal);await wait(.2);
  await use();await wait(.3);
  assert.match(await status(),/00000001/);
  await routeKey("#applyRoute");
  assert.match(await status(),/ADD THE LIT VALUES/);
  await shot("storage-bank-bit-sum");
  await routeKey('[data-relay="5"]');await routeKey("#applyRoute");
  assert.match(await status(),/00000101.*ADD THE LIT VALUES/);
  await routeKey('[data-relay="7"]');await routeKey('[data-relay="6"]');
  assert.match(await status(),/00000110/);
  await shot("storage-bank-bypass");await routeKey("#applyRoute");
  await wait(1.2);
  assert.equal(await page.evaluate(()=>interaction(game)),undefined);
  assert.equal(await page.evaluate(()=>ground(3.9,-11,19,game.bounds)),null);
  await shot("storage-isolated");
  // A slow reader must not miss the reveal.
  await wait(10);
  assert.equal(await page.evaluate(()=>ground(3.9,-11,19,game.bounds)),null);
  await face(Math.PI/2);
  await shot("storage-lookback");
  await wait(1.55);await shot("storage-surge");
  await wait(3.15);await shot("storage-fault");
  const motion=await page.evaluate(()=>options.motion);
  if(phone)await page.evaluate(()=>options.motion=false);
  await go(-10.24,19);
  await face(1.17);
  await shot("pod-opening");
  assert(await page.evaluate(()=>!game.playback&&game.camera.rotation.z===0));
  await page.evaluate(()=>aim(game,0,-.31));
  await shot("pod-launch");
  await page.evaluate(()=>{
    const shoe=game.scene.getMeshByName("006 girder shoe");
    for(let i=0;i<245;i++){
      tick(game,1/60);
      shoe.computeWorldMatrix(true);
      if(shoe.isEnabled()&&shoe.getBoundingInfo().boundingBox.maximumWorld.y>=-11+6.235-.0001)break;
    }
  });
  assert(await page.evaluate(()=>{
    const top=game.scene.getMeshByName("006 girder shoe").getBoundingInfo().boundingBox.maximumWorld.y;
    return Math.abs(top+11-6.235)<.0002&&!game.scene.getMeshByName("006 collateral circuit").isEnabled();
  }));
  await shot("pod-braced");
  await wait(.35);await shot("pod-impact");
  await wait(1.47);await shot("pod-pump");
  await wait(2.1);await shot("pod-branching");
  assert(await page.evaluate(()=>game.scene.meshes.some(m=>m.name==="006 coolant bead"&&m.isEnabled())));
  await wait(2.5);await shot("pod-bypass");
  assert(await page.evaluate(()=>{
    const tree=game.scene.getMeshByName("006 collateral circuit");
    return tree.isEnabled()&&tree.subMeshes[0].indexCount===tree.getTotalIndices()&&!game.playback;
  }));
  await go(-5.8,19);
  await page.evaluate(()=>aim(game,.8-game.targetYaw,-.52-game.targetPitch));
  await wait(.24);await shot("pod-column");
  await face(.62);
  await page.evaluate(()=>aim(game,0,.19-game.targetPitch));
  await wait(.42);await shot("pod-capillaries");
  await go(-4.2,19);await face(0);
  await page.evaluate(()=>aim(game,0,-.65-game.targetPitch));
  await wait(.65);await shot("pod-circuit");
  assert(await page.evaluate(()=>{
    const mat=name=>game.scene.getMaterialByName(name);
    const pulse=mat("Enamelled bypass").emissiveTexture;
    return mat("006 return main").emissiveTexture===pulse&&pulse.wrapU===B.Texture.WRAP_ADDRESSMODE;
  }));
  await page.evaluate(()=>aim(game,0,-.41));
  await wait(.48);await shot("pod-mains");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await page.evaluate(()=>aim(game,0,-.21));
  await wait(.45);await shot("pod-seal");
  const angle=()=>page.evaluate(()=>game.scene.getTransformNodeByName("006 roller spider").rotation.z);
  const before=await angle();
  await wait(.38);await shot("pod-stroke");
  assert.equal((await angle())!==before,!phone&&motion);
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await wait(5.25);
  assert.equal(await page.evaluate(()=>ground(3.9,-11,19,game.bounds)),null);
  assert.equal(await page.evaluate(()=>interaction(game)),"checkStation");
  await face(Math.PI/2);await shot("lift-pit-game");
  await face(-Math.PI/2);await shot("storage-bank-call");
  await go(-32.3,19);await shot("storage-complete");
  assert.equal(await page.evaluate(()=>interaction(game)),"callBedLift");
  if(phone)await page.locator("#use").tap();else await key("e",.12);
  await wait(9);
  assert(await page.evaluate(()=>ground(3.9,-11,19,game.bounds)===null&&
    !game.scene.getTransformNodeByName("Bank head").isEnabled()));
  await face(Math.PI/2);await wait(1.25);await shot("storage-bank-start");
  await go(-27,19);await shot("storage-bank-wave");
  await go(-17,19);await shot("storage-bank-mid");
  await go(-6.4,19);await wait(1.4);
  assert.equal(await page.evaluate(()=>ground(3.9,-11,19,game.bounds)),-11);
  assert(await page.evaluate(()=>game.scene.meshes.filter(m=>m.name==="Bank graft"&&m.isEnabled()&&
    m.subMeshes[0].indexCount===m.getTotalIndices()).length===20));
  await page.evaluate(value=>options.motion=value,motion);
  await face(-Math.PI/2);await shot("storage-bank");
  assert(await page.evaluate(()=>game.scene.meshes.filter(m=>m.name==="Bank foot"&&Math.abs(m.position.y+4.835)<.001).length===10));
  for(const [yaw,name] of [[0,"south"],[Math.PI,"north"]]){
    await face(yaw);
    await shot("storage-bank-"+name);
  }
  assert(await page.evaluate(()=>{
    const nodes=game.scene.transformNodes;
    return nodes.filter(n=>n.name==="Bank hinge"&&Math.abs(n.position.x)>.1).length===20&&
      nodes.filter(n=>n.name==="Bank head"&&n.isEnabled()).length===10;
  }));
  await page.evaluate(()=>aim(game,0,-.6-game.targetPitch));
  await wait(.45);await shot("storage-bank-mains");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(2,19);
  await shot("storage-empty");
  await go(5,19);
  assert.equal(await page.evaluate(()=>game.scene.getMeshByName("Car directory").material.name),"Surgical lift");
  assert.equal(await page.evaluate(()=>interaction(game)),"surgery");
  if(phone)await page.locator("#use").tap();else await key("e",.12);
  await face(-Math.PI/2);
  await page.evaluate(()=>{
    for(let i=0;i<450&&game.triage.riding;i++)tick(game,1/60);
  });
  assert.equal(await page.evaluate(()=>game.player.position.y),-21);
  assert.equal(await page.evaluate(()=>interaction(game)),undefined);
  await shot("surgical-arrival");await wait(2.5);await shot("surgical-services");
  await go(-3.26,19);await shot("theatre-06");
  assert.equal(await page.evaluate(()=>interaction(game)),"openTheatre");
  await use();await wait(1.48);
  await shot("theatre-open");
  await go(-7.04,19);await shot("theatre-table");
  await face(-1.86);
  await page.evaluate(()=>aim(game,0,.28-game.targetPitch));await wait(.32);
  await shot("theatre-carriage");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await face(-2.47);await shot("theatre-instruments");
  await page.evaluate(()=>aim(game,0,-.39-game.targetPitch));await wait(.31);
  await shot("theatre-lamp");
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(-7.96,21.56);await face(-Math.PI/2);
  assert.equal(await page.evaluate(()=>interaction(game)),"films");
  await shot("theatre-console");await use();
  await wait(.48);await shot("theatre-insert");await wait(.94);
  assert(await page.evaluate(()=>$("#films").open&&$("#rewindFilm").disabled));
  await shot("theatre-intake");
  // Catch an overexposed light box even when its text and controls work.
  assert(await page.evaluate(()=>{
    game.scene.render();
    const canvas=$("#world"),ctx=TEX.canvas(96,54).getContext("2d");
    ctx.drawImage(canvas,0,0,96,54);
    const pixels=ctx.getImageData(43,10,19,22).data;
    let min=255,max=0;
    for(let i=1;i<pixels.length;i+=4){min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i])}
    return max-min>45;
  }),"No visible film detail");
  for(const frame of ["narrowing","collaterals","copper"]){
    if(phone)await page.locator("#advanceFilm").tap();
    else await page.keyboard.press("ArrowRight");
    await wait(.56);await shot("theatre-"+frame);
    assert.match((await page.locator("#filmStatus").textContent()).toLowerCase(),new RegExp(frame));
  }
  assert.match(await page.locator("#advanceFilm").textContent(),/Align/);
  await page.locator("#rewindFilm").click();await wait(.48);
  assert.match(await page.locator("#filmStatus").textContent(),/COLLATERALS/);
  await page.locator("#advanceFilm").click();await wait(.5);
  const expose=page.locator("#advanceFilm");
  await expose.click();await wait(.42);await shot("theatre-sight");
  await expose.click();await wait(.75);
  await shot("theatre-miss");
  assert.match(await page.locator("#filmStatus").textContent(),/Registration failed. Check film 1/);
  assert(!await page.evaluate(()=>game.triage.theatre.postoperative));
  for(const name of ["Angle increase","Angle increase","Slide decrease","Slide decrease","Lift increase"]){
    const dial=page.getByRole("button",{name,exact:true});
    if(phone)await dial.tap();else await dial.click();
  }
  await wait(.36);await shot("theatre-centered");
  await expose.click();await wait(1.12);await shot("theatre-align");
  await wait(1.58);await shot("theatre-postoperative");
  assert.match(await page.locator("#filmStatus").textContent(),/POSTOPERATIVE/);
  if(phone)await page.locator("#ejectFilm").tap();else await page.keyboard.press("Escape");
  await page.waitForFunction(()=>!game.terminal);
  await wait(.62);await shot("theatre-eject");await wait(.82);
  assert(await page.evaluate(()=>!game.discSlot&&game.keyItems.has("MO-06")));
  await shot("theatre-after");
  console.log("Simulated seconds after surgery",await page.evaluate(()=>game.time));
  await go(-7.04,19);await go(5,19);
  assert.equal(await page.evaluate(()=>interaction(game)),"descend");
  if(phone)await page.locator("#use").tap();else await key("e",.12);
  if(descent){
    await face(-Math.PI/2);
    await page.evaluate(()=>{
      for(let i=0;i<660&&game.player.position.y< -3.05;i++)tick(game,1/60);
    });
    await shot("shaft-return");
    await wait(3.8);
  }else await wait(11.6);
  assert.equal(await page.evaluate(()=>game.player.position.y),0);
  assert.equal(await page.evaluate(()=>interaction(game)),undefined);
  assert(await page.evaluate(()=>game.triage.pendingIsolation&&ground(0,0,26.8,game.bounds)===null));
  await go(2.45,19);await face(Math.PI);await shot("register-return");
  await go(0,23.9);
  await check("ward");
  await go(-2.45,15.5);
  await check("waiting");
  await go(-3.68,11);await go(-3.68,5.8);
  await go(0,5.95);await face(0);await key("e",.6);
  assert.match(await page.locator("#registerText").textContent(),/postoperative/i);
  await wait(.85);await shot("register-connected");
  const releaseDoor=page.locator("#releaseIsolation");
  if(phone)await releaseDoor.tap();else await releaseDoor.click();
  assert.match(await page.locator("#registerText").textContent(),/Isolation 04 open/);
  assert(await page.evaluate(()=>ground(0,0,26.8,game.bounds)===null));
  await page.locator("#disconnect").click();
  await page.waitForFunction(()=>!game.terminal);
  await wait(2.1);
  assert.equal(await page.evaluate(()=>ground(0,0,26.8,game.bounds)),0,"Isolation passage clears after opening");
  assert(await page.evaluate(()=>game.keyItems.has("MO-06")));
  await go(-3.68,5.8);await go(-3.68,11);await go(-2.45,15.5);
  assert(await page.evaluate(()=>!game.triage.occupied));
  await go(0,23.9);await face(0);await shot("isolation-open");
  await go(0,28.76);await face(0);
  await page.evaluate(()=>aim(game,0,.14-game.targetPitch));await wait(.44);
  await shot("isolation-bed");
  assert(await page.evaluate(()=>game.triage.occupied));
  console.log("Simulated seconds to Isolation",await page.evaluate(()=>game.time));
  await page.evaluate(()=>aim(game,0,-game.targetPitch));
  await go(0,23.9);await go(-2.45,15.5);await go(-3.68,11);
  await go(-3.68,5.8);await go(0,5.95);
  await go(0,1.55);
  await check("returnDoor");
  assert.equal(await page.evaluate(()=>interaction(game)),"exit");
  await face(Math.PI);await key("w",.33);await wait(1.2);
  assert(await page.evaluate(()=>game.id==="exterior"&&game.keyItems.has("MO-06")));
  assert.deepEqual([...requests].sort(),[...expected].sort());
  console.log("Theatre 06 reached and returned outside with MO-06.",requests);
}
async function run(out,inspect,phone=!!process.env.PHONE){
  if(!process.env.FILE)await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  try{
    const browser=await require("playwright").chromium.launch({executablePath:process.env.CHROME,headless:true,args:["--enable-unsafe-swiftshader","--mute-audio"]});
    try{await visit(browser,out,inspect,phone)}finally{await browser.close()}
  }finally{server.close()}
}
module.exports=run;
if(require.main===module)run(path.resolve(process.argv[2]||".tmp/browser"))
  .catch(e=>{console.error(e);process.exitCode=1});
