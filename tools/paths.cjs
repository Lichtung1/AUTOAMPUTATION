// Execute the loader against a static file tree, including preload URLs and ordering.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert");
const html=fs.readFileSync("index.html","utf8");
async function check(base){
  const loaded=[],preloads=[],ui={},handlers={};
  let primes=0,resumes=0;
  class OpeningAudio{
    constructor(){this.state="suspended"}
    async resume(){this.state="running"}
    createBuffer(){return {}}
    createBufferSource(){return {connect(){},start(){primes++}}}
  }
  function resource(src){
    const url=new URL(src,base);
    assert(url.href.startsWith(base));
    const path=url.href.slice(base.length);
    return fs.readFileSync(path,"utf8");
  }
  const ctx=vm.createContext({
    console,location:new URL(base),AudioContext:OpeningAudio,
    addEventListener(type,fn){handlers[type]=fn},removeEventListener(type){delete handlers[type]},
    document:{
      querySelector:id=>ui[id]??={style:{},classList:{add(name){ui[id].state=name}}},createElement:()=>({}),
      head:{appendChild(link){resource(link.href);preloads.push(link.href)}},
      body:{appendChild(script){
        new vm.Script(resource(script.src),{filename:script.src});
        loaded.push(script.src);
        script.onload();
      }}
    }
  });
  ctx.window=ctx;
  resource("game.css");
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g))vm.runInContext(resource(src),ctx);
  const card=ui["#load"];
  assert(ctx.BOOT.waiting);
  if(base.startsWith("file:")){
    card.onpointerdown({});
    assert.equal(primes,1);
    assert.equal(ctx.BOOT.audio.state,"running");
    assert(ctx.BOOT.waiting);
  }
  await new Promise(resolve=>setImmediate(resolve));
  ctx.SOUND={resume(){resumes++}};
  ctx.BOOT.done();
  if(base.startsWith("http:"))handlers.keydown({key:"Enter"});
  if(base.startsWith("https:"))card.onclick({});
  assert.equal(card.state,"done");
  assert.equal(resumes,1);
  assert(!ctx.BOOT.waiting);
  card.onpointerup({});
  assert.equal(resumes,1);

  assert.equal(loaded.at(-1),"js/main.js");
  assert.deepEqual(preloads,base.startsWith("file:")?[]:loaded);
  for(const file of loaded)assert.equal(ctx.BETH_SIZES[file],Buffer.byteLength(resource(file)));
  console.log(base,loaded.length,"scripts");
}
(async()=>{
  for(const base of ["file:///game/","http://localhost/","https://example.test/sub/game/"])await check(base);
})();
