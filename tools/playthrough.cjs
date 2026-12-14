// Optional development dependency: Playwright with its Chromium browser.
// Serve the built assets over loopback. Drive the real keyboard handlers and
// fixed game ticks, without changing poses, puzzle flags or collision data.
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const out=path.resolve(process.argv[2]||"previews/browser");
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
  const page=await browser.newPage({viewport:{width:1080,height:540}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text())});
  await page.goto("http://127.0.0.1:"+server.address().port+"/");
  await page.locator("#begin").click();
  await page.waitForFunction(()=>!BOOT.waiting,null,{timeout:120000});
  await page.evaluate(()=>{
    game.engine.stopRenderLoop();
    game.engine.runRenderLoop(()=>game.scene.render());
  });
  fs.mkdirSync(out,{recursive:true});
  async function shot(name){
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await page.screenshot({path:path.join(out,name+".png")});
    assert.deepEqual(errors,[]);
  }
  const pose=()=>page.evaluate(()=>[game.player.position.x,game.player.position.z,game.targetYaw]);
  const wait=t=>page.evaluate(t=>{for(let i=0;i<Math.round(t*60);i++)tick(game,1/60)},t);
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
  const route=async points=>{for(const p of points)await go(...p)};
  async function station(name){
    await face(0);await shot(name);
    assert(await page.locator("#operate").isEnabled());
    await key("f",.1);await wait(1.5);
  }
  await page.evaluate(()=>{
    const lines=document.querySelector("#scale");
    lines.value=600;
    lines.dispatchEvent(new Event("input"));
  });
  await wait(.7);await shot("00-entry");
  await go(0,-15);await shot("00-crown");
  await go(-8,-13.6);await face(.55);await shot("00-west");
  await go(9,-13.6);await go(9,-11);await face(-.62);await shot("00-east");
  await go(4,-10);await face(.48);await shot("00-drainage");
  await face(0);await key("e",.33);await shot("00-salt");
  await key("q",.33);await go(.65,-3.6);await face(.36);await shot("00-porch");
  await go(0,2);await wait(.5);await shot("01-tree");
  await route([[4,4],[4,13],[0,17],[0,30],[-7.7,30]]);
  await station("02-west");
  await route([[0,30],[0,37],[7.5,37],[7.5,50],[-1.38,50.6]]);
  await station("03-gallery");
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
  await route([[0,116.6],[0,120]]);await face(0);
  await key("w",3.4);await shot("14-ladder");
  await key("w",3.6);await wait(2);await shot("15-core");
  assert.equal(await page.evaluate(()=>game.id),"core");
  console.log("Route completed. Inspect the frames in",out);
}
(async()=>{
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  const browser=await require("playwright").chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
  try{await visit(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
