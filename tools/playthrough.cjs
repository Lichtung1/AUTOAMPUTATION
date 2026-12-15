// Optional development dependency: Playwright with its Chromium browser.
// Serve the built assets over loopback. Drive the real keyboard handlers and
// fixed game ticks, without changing poses, puzzle flags or collision data.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const out=path.resolve(process.argv[2]||".tmp/browser");
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const name=url.pathname==="/"?"index.html":url.pathname.slice(1);
  const mime={".js":"text/javascript",".css":"text/css",".html":"text/html",".glb":"model/gltf-binary"};
  if(!/^(index\.html|game\.css|(js|vendor)\/[\w.-]+\.js|models\/w_\w+\.glb)$/.test(name)){
    res.writeHead(404);res.end();return;
  }
  res.setHeader("Content-Type",mime[path.extname(name)]);
  fs.createReadStream(path.join(root,name)).on("error",()=>{res.statusCode=404;res.end()}).pipe(res);
});
async function visit(browser){
  const phone=!!process.env.PHONE;
  const page=await browser.newPage(phone
    ?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}
    :{viewport:{width:1080,height:540}});
  const errors=[],requests=[];
  page.on("request",r=>{if(r.url().endsWith(".glb"))requests.push(r.url().split("/").pop())});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text())});
  const short=!process.env.ARCHIVE,opening=short&&!process.env.HOSPITAL;
  await page.goto("http://127.0.0.1:"+server.address().port+(opening?"/":short?"/?hospital":"/?archive"));
  await page.locator("#begin").click();
  await page.waitForFunction(()=>!BOOT.waiting||document.querySelector("#load.failed"),null,{timeout:120000});
  assert.deepEqual(errors,[]);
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
    if(short&&(k==="q"||k==="e"))return;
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
  const route=async points=>{for(const p of points)await go(...p)};
  async function station(name){
    await face(0);await shot(name);
    assert(await page.locator("#operate").isEnabled());
    if(phone)await page.locator("#operate").tap();
    else await key("f",.1);
    await wait(1.5);
  }
  await page.locator("#load").waitFor({state:"hidden"});
  await shot("00-default");
  assert(await page.evaluate(()=>game.camera.rotation.x===-.16&&game.prefs.strength===1));
  if(!phone){
    await page.mouse.move(750,320);await page.mouse.down();
    await page.mouse.move(750,200,{steps:12});await wait(.4);
    assert(await page.evaluate(()=>game.camera.rotation.x<-.3));
    await shot("00-look");
    await page.mouse.move(750,320,{steps:12});await page.mouse.up();await wait(.6);
    assert(await page.evaluate(()=>Math.abs(game.camera.rotation.x+.16)<.002));
  }
  if(!phone){
    await page.setViewportSize({width:1600,height:900});
    await page.waitForFunction(()=>game.engine.getHardwareScalingLevel()===900/480);
    assert(await page.evaluate(()=>game.engine.getRenderHeight()===480));
    await page.setViewportSize({width:1080,height:540});
    await page.waitForFunction(()=>game.engine.getHardwareScalingLevel()===540/480);
  }
  await page.evaluate(()=>{
    if(game.prefs.scale!==480||game.engine.getRenderHeight()!==Math.min(480,innerHeight))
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
    document.querySelector("#close").click();
    document.activeElement.blur();
  });
  await wait(.7);await shot("00-entry");
  assert.deepEqual(requests,["w_approach.glb"]);
  assert(await page.evaluate(()=>!game.zones.Zone1_Intake.ready&&!game.zones.Zone2.ready));
  await face(1.03);await shot("00-night");
  await face(2.98);await shot("00-rear");await face(0);
  await go(0,-27);
  for(const [side,label] of [[-1,"left"],[1,"right"]]){
    await go(side*9.65,-27);await face(-side*.66);await shot("00-"+label);
    await go(0,-27);
  }
  await face(0);await shot("00-crown");
  await page.evaluate(()=>game.zones.Zone1_Intake.loading);
  assert.deepEqual(requests,opening?["w_approach.glb"]:["w_approach.glb","w_intake.glb"]);
  await go(-9,-20);await face(.74);await key("q",.23);await shot("00-buttress");
  await go(-3.7,-19.6);await face(-.56);await shot("00-fins");await key("e",.23);
  await go(0,-20);await face(0);await shot("00-steps");
  assert(await page.evaluate(()=>game.slabGap===0&&document.querySelector("#intro").classList.contains("dismissed")));
  if(phone)assert(await page.evaluate(()=>Math.abs(game.camera.rotation.x)<.01));
  await go(0,-16.55);await shot("00-parting");
  assert(await page.evaluate(()=>game.stairPitch<-.009));
  assert(await page.evaluate(()=>game.slabGap>0&&game.slabGap<2.3));
  await go(0,-15.6);await shot("00-porch");
  await key("e",.23);await go(0,-12.6);await shot("00-open");
  assert(await page.evaluate(()=>game.slabGap>=2.3));
  await go(0,-10);await wait(.44);await shot("00-lobby");
  if(opening){
    await face(0);await key("w",2);
    assert(await page.evaluate(()=>game.player.position.z<=-8.94&&game.player.position.z> -9.1&&
      game.scene.fogMode===B.Scene.FOGMODE_LINEAR&&game.streetMeshes.every(m=>m.material.fogEnabled)&&
      !game.zones.Zone1_Intake.loading&&game.access.start===undefined));
    await face(Math.PI);await shot("00-return");
    assert.deepEqual(requests,["w_approach.glb"]);
    console.log("Airlock reached. Exterior only.",requests);
    return;
  }
  if(short)assert(await page.evaluate(()=>game.lantern.getShadowGenerator().getShadowMap().renderList.length>0));
  await face(-.88);await shot("00-stair");
  await face(.88);await shot("00-east");
  await go(0,-3);await shot("00-security");await key("w",2.4);
  assert((await pose())[1]<2.46&&!await page.evaluate(()=>game.access.unlocked));
  await go(0,-9.5,true);await go(-8.56,-9.5);await face(0);
  await key("q",.29);await shot("00-flight");
  await go(-8.56,1.7);await face(1.47);await key("e",.29);await shot("00-walk");
  await go(-4.8,1.7);await face(.96);await shot("00-overlook");
  await go(0,1.7);await face(0);
  await key("e",.33);await shot("00-window");
  await go(0,2.99);await key("e",.71);await shot("00-deck");
  const eventStart=await page.evaluate(()=>game.access.start);
  assert(Number.isFinite(eventStart),"Missed observation trigger");
  await wait(1.56-await page.evaluate(()=>game.time-game.access.start));
  assert(await page.evaluate(()=>game.machines.some(([name,m])=>name==="specimen"&&m.isEnabled()&&m.position.y>1)));
  await shot("00-drop");
  await wait(1.35);await shot("00-tray");
  assert(await page.evaluate(()=>game.access.landed&&!game.access.unlocked));
  await key("q",1.04);await go(0,1.6,true);
  if(short){
    await go(-2.95,1.65);await face(0);await shot("00-other");
    await key("f",.1);await wait(.4);
    assert(await page.evaluate(()=>!game.access.unlocked&&game.access.rejectUntil!==undefined));
    await shot("00-denied");
  }
  await go(2.95,1.65);await station("00-override");
  if(!short)await page.evaluate(()=>game.procedureLoad);
  assert(await page.evaluate(()=>!game.zones.Zone2.ready));
  await wait(1.6);
  assert(await page.evaluate(()=>game.access.open===1&&game.machines.every(([key,m])=>!key.startsWith("entry")||Math.abs(m.position.x)>2.3)));
  await go(8.56,1.7);await go(8.56,-9.5);
  await go(0,-9.5);await face(0);await go(0,-3);await shot("01-sign");
  assert(await page.evaluate(()=>window.descending&&Math.abs(game.stairPitch)<.001));
  await go(0,3.85);await face(0);await shot("01-tree");
  if(short){
    await wait(2);
    if(phone)await page.locator("#operate").tap();
    else await page.locator("#operate").click();
    await wait(3.1);await shot("01-next");
    assert(await page.evaluate(()=>game.finale.called&&!game.procedureReady));
    await wait(2);await shot("01-end");
    assert.deepEqual(requests,["w_approach.glb","w_intake.glb"]);
    console.log("Hospital complete",requests);
    return;
  }
  await go(4,3.85);await face(-.86);await key("q",.24);await shot("01-intake");
  await key("e",.24);
  await page.evaluate(()=>{document.querySelector('[data-lines="300"]').click()});
  assert.equal(await page.evaluate(()=>game.access.start),eventStart);
  await route([[4,13],[0,17]]);
  assert(await page.evaluate(()=>game.access.sealed&&game.access.open===0));
  await route([[0,30],[-7.7,30]]);
  await station("02-west");
  await route([[0,30],[0,37],[7.5,37],[7.5,50],[-1.38,50.6]]);
  await station("03-gallery");
  await wait(.1);await page.evaluate(()=>game.zones.Zone2.loading);
  assert(await page.evaluate(()=>!game.zones.Zone2.root.isEnabled()&&!game.zones.Zone3.ready));
  await go(0,52.7);await face(0);await key("e",.48);await wait(.3);await shot("04-rings");
  await key("q",.48);
  await route([[0,50,true],[-7.5,50],[-7.5,37],[0,37],[0,51],[0,57]]);
  await key("w",.7);
  for(const [t,name] of [[2.85,"05-hatch"],[5.3,"06-slide"],[7.75,"07-catch"],[10.8,"08-chair"]]){
    await wait(t-await page.evaluate(()=>game.time-game.cut.start));
    await shot(name);
  }
  await route([[-5.5,82],[-5.5,93.4],[-7.5,93.4]]);
  await station("09-breaker");
  await go(0,93.4);await face(0);await shot("10-kilns");
  await route([[7.5,93.4],[7.5,99.1]]);
  await station("11-winch");
  await route([[7.5,100],[0,100],[0,110.4]]);
  await shot("12-crossing");
  await route([[0,116.6],[1.92,116.6]]);
  await station("13-bulkhead");
  await wait(.1);await page.evaluate(()=>game.zones.Zone3.loading);
  assert(await page.evaluate(()=>!game.zones.Zone3.root.isEnabled()&&!game.zones.Zone4.ready));
  await route([[0,116.6],[0,120]]);await face(0);
  await key("w",3.4);await shot("14-ladder");
  await key("w",3.6);await wait(2);await shot("15-core");
  assert.equal(await page.evaluate(()=>game.id),"core");
  await go(0,420);await go(0,434);
  await page.evaluate(()=>game.zones.Zone4.loading);
  await face(0);await key("w",1.1);await wait(2);await shot("16-horizon");
  assert.equal(await page.evaluate(()=>game.id),"horizon");
  assert.equal(new Set(requests).size,7);
  assert.equal(requests.length,7);
  console.log(requests);
  console.log("Route completed. Inspect the frames in",out);
}
(async()=>{
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  const browser=await require("playwright").chromium.launch({executablePath:process.env.CHROME,headless:true,args:["--enable-unsafe-swiftshader"]});
  try{await visit(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
