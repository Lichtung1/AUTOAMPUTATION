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
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text())});
  const local=!!process.env.FILE;
  const expected=local?[]:["w_approach.glb","crt_monitor.glb","west_room.glb",
    "prop_battery_bank.glb","prop_lockout_cabinet.glb","east_room.glb",
    "prop_filing_cabinet.glb","prop_operator_chair.glb","prop_continuity.glb"];
  await page.goto(local?require("node:url").pathToFileURL(path.join(root,"index.html")).href:
    "http://127.0.0.1:"+server.address().port+"/");
  await page.keyboard.press("Enter");
  try{
    await page.waitForFunction(()=>document.querySelector("#load.failed")||window.BOOT&&!BOOT.waiting,null,{timeout:120000});
  }catch(e){
    console.error(await page.locator("#load span").textContent(),errors,requests);
    console.error(await page.evaluate(()=>game.scene.textures.filter(t=>!t.isReady()).map(t=>t.name.slice(0,60))));
    throw e;
  }
  assert.deepEqual(errors,[]);
  await page.locator("#load").waitFor({state:"hidden"});
  await page.waitForFunction(()=>Math.abs(game.camera.rotation.x+.205)<.002,null,{timeout:5000});
  await page.evaluate(()=>{
    game.engine.stopRenderLoop();
  });
  fs.mkdirSync(out,{recursive:true});
  async function shot(name){
    await page.evaluate(async()=>{
      game.scene.render();
      await game.scene.whenReadyAsync();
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
  async function go(x,z,back=false){
    const [u,v]=await pose();
    await face(Math.atan2(x-u,z-v)+(back?Math.PI:0));
    await key(back?"s":"w",Math.hypot(x-u,z-v)/2.85+.044);
    await wait(.32);
    const [a,b]=await pose();
    assert(Math.hypot(a-x,b-z)<.49,"missed "+[x,z]+" at "+[a,b]);
  }
  const check=phase=>inspect?.(phase,{page,shot,wait});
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
  assert.deepEqual(requests,expected);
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
    if(west||!phone||label==="early")await interact(west?"openBay":"openBooth",1.35);
    await check(west?"supply":"reveal");
    await go(side*18.5,-27);
    await face(side*Math.PI/2);
    await check(west?"westRoom":"console");
    if(!west&&(!phone||label==="early")){
      const operate=async(id,k)=>{
        if(phone)await page.locator("#"+id).tap();
        else await page.keyboard.press(k);
        await wait(.72);
      };
      await interact("pickup",.72);
      assert(await page.evaluate(()=>document.querySelector("#keepMO").hidden));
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
        const normal=B.Vector3.TransformNormal(new V(0,0,-1),note.getWorldMatrix());
        return B.Vector3.Dot(normal,eye.subtract(note.getAbsolutePosition()))>0;
      }),"Printed slip faces the operator");
      await operate("keepMO","e");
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
    await interact(west?"feed":"sync",west ? .3 : 2.7);
    if(!west){
      await shot("mo-drive");
      assert(await page.evaluate(()=>game.scene.getMeshByName("Slide_Bridge").position.y<-.15&&
        game.scene.getMeshByName("Return channel").isEnabled()));
      await wait(2.28);
      await shot("mo-record");
      await wait(1.72);
      await shot("mo-scan");
      assert(await page.evaluate(()=>!game.scene.getTransformNodeByName("Entry interlock").isEnabled()));
      await wait(4.15);
      await shot("mo-play");
      assert(await page.evaluate(()=>game.scene.getTransformNodeByName("Entry interlock").isEnabled()));
      assert(await page.evaluate(()=>game.playback&&game.camera.position.x===18.36&&game.camera.position.z===-27&&game.scene.getTransformNodeByName("East head 1").position.x<.45));
      await wait(3.25);
      await shot("mo-return");
      assert(await page.evaluate(()=>game.scene.getMeshByName("Slide_Float").position.y<-.19&&
        !game.scene.getMeshByName("Return channel").isEnabled()));
      await wait(2.05);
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
  await wait(1.75);await shot("mo-fit");
  assert(await page.evaluate(()=>game.slabGap===0&&!game.keyItems.has("Key06")));
  await wait(1.2);await shot("00-parting");
  assert(await page.evaluate(()=>game.slabGap>0&&game.slabGap<2.3));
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
  await wait(.85);
  assert(await page.evaluate(()=>game.id==="triage"&&game.keyItems.has("MO-06")));
  if(phone)await page.locator("#inspectMO").tap();
  else await page.keyboard.press("i");
  await wait(.65);
  assert(await page.evaluate(()=>game.inspecting&&game.scene.getMeshByName("MO_Index").isEnabled()));
  await shot("mo-triage");
  if(phone)await page.locator("#dockMO").tap();
  else await page.keyboard.press("Escape");
  await wait(.55);
  assert(await page.evaluate(()=>!game.inspecting&&interaction(game)==="exit"));
  assert.deepEqual(requests,expected);
  console.log("Triage reached with MO-06.",requests);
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
