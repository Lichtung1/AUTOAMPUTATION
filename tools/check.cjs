// Run real room construction in Babylon NullEngine. CPU depth buffer for framing checks only.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert");
const B=require("../vendor/babylon");
const elements={},listeners={};
const html=fs.readFileSync("index.html","utf8");
const h=process.env.WINTER?600:300,w=Math.round(649*h/300);
class HarnessEngine extends B.NullEngine {
  constructor(){
    super({renderWidth:w,renderHeight:h});
    // Exercise Babylon's WebGL 2 / half-float selection without claiming GPU output.
    if(process.env.HDR){
      this._features.supportShadowSamplers=true;
      this.getCaps().textureHalfFloatRender=true;
    }
  }
  runRenderLoop(frame){this.frame=frame}
  getDeltaTime(){return 16}
}
const element=()=>({style:{},hidden:true,dataset:{},getContext:()=>({}),append(){},replaceChildren(){},classList:{add(){},remove(){},toggle(){}},querySelector:element,
  offsetWidth:108,setPointerCapture(){},getBoundingClientRect:()=>({left:0,right:180,top:0,bottom:168,width:180,height:168})});
// Record scheduled audio events without needing a sound card.
const scheduled=[];
const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const audioNode=()=>({frequency:param(),gain:param(),Q:param(),connect(){},disconnect(){},
  start(t){scheduled.push(t)},stop(){}});
class TestAudio{
  constructor(){this.sampleRate=24000;this.state="running";this.destination={};this.currentTime=0}
  createGain(){return audioNode()}
  createOscillator(){return audioNode()}
  createBufferSource(){return audioNode()}
  createBiquadFilter(){return audioNode()}
  createConvolver(){return audioNode()}
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
}
const ctx=vm.createContext({URL,Promise,btoa,atob,TextDecoder,TextEncoder,Uint8Array,Float32Array,ArrayBuffer,DataView,Uint16Array,Uint32Array,Math,AudioContext:TestAudio,BABYLON:{...B,Engine:HarnessEngine},performance,BOOT:{set(){},fail(e){throw e},done(){}},console,location:{protocol:"file:",search:(process.env.QUERY||"?")+"&archive"},URLSearchParams,innerWidth:844,innerHeight:390,
  document:{body:{appendChild(script){
    run(fs.readFileSync(script.src,"utf8"));
    script.onload();
  }},createElement:()=>({getContext:()=>({})}),querySelector:s=>{
    if(s.startsWith("#"))assert(html.includes('id="'+s.slice(1)+'"'),s);
    return elements[s]??=element();
  }},addEventListener(type,fn){(listeners[type]??=[]).push(fn)},matchMedia:()=>({matches:false}),Audio:class{},clearTimeout,setTimeout:(fn,ms)=>{if(ms===170)ctx.transition=fn}});
ctx.window=ctx;
if(process.env.RIG==="http"){
  ctx.location.protocol="https:";
  ctx.btoa=btoa;
  ctx.fetch=async path=>{
    const url=new URL(path,"https://example.test/game/");
    assert(url.pathname.startsWith("/game/models/"));
    const content=fs.readFileSync(url.pathname.slice(6));
    return {ok:true,url:url.href,json:()=>JSON.parse(content),arrayBuffer:()=>content};
  };
}
const run=s=>vm.runInContext(s,ctx);
vm.runInNewContext(fs.readFileSync("vendor/babylon.glTF2FileLoader.min.js","utf8"),{Promise,BABYLON:B,console,atob,TextDecoder,TextEncoder,setTimeout,clearTimeout,Uint8Array,Float32Array,ArrayBuffer,DataView,Uint16Array,Uint32Array,performance});
for(const [,name] of fs.readFileSync("js/loader.js","utf8").matchAll(/"(js\/[^"]+\.js)"/g)){
  run(fs.readFileSync(name,"utf8"));
}
const g=run("game");
const atlasCache={};
function pixels(uri){
  if(atlasCache[uri])return atlasCache[uri];
  const file=Buffer.from(uri.split(",")[1],"base64");
  const width=file.readUInt32BE(16),height=file.readUInt32BE(20),bytes=Buffer.alloc(width*height*4);
  if(width===256||width===1024){
    assert.equal(file[25],6);
    const chunks=[];
    for(let off=8;off+12<=file.length;){
      const size=file.readUInt32BE(off);
      if(file.toString("ascii",off+4,off+8)==="IDAT")chunks.push(file.subarray(off+8,off+8+size));
      off+=size+12;
    }
    const source=require("node:zlib").inflateSync(Buffer.concat(chunks)),stride=width*4;
    for(let y=0;y<height;y++){
      const row=y*(stride+1),filter=source[row];
      for(let x=0;x<stride;x++){
        const i=y*stride+x,a=x<4?0:bytes[i-4],b=bytes[i-stride]||0,c=x<4?0:bytes[i-stride-4]||0;
        const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c);
        const paeth=da<=db&&da<=dc?a:db<=dc?b:c;
        bytes[i]=source[row+x+1]+[0,a,b,(a+b)>>1,paeth][filter];
      }
    }
    return atlasCache[uri]=bytes;
  }
  const id=file.indexOf("IDAT"),pal=file.indexOf("PLTE");
  const rows=require("node:zlib").inflateSync(file.subarray(id+4,id+4+file.readUInt32BE(id-4)));
  for(let i=0;i<height;i++){
    if(pal<0)rows.copy(bytes,i*2048,i*2049+1,(i+1)*2049);
    else for(let x=0;x<width;x++){
      const o=pal+4+3*rows[i*(width+1)+x+1],p=(width*i+x)*4;
      bytes[p]=file[o];bytes[p+1]=file[o+1];bytes[p+2]=file[o+2];bytes[p+3]=255;
    }
  }
  return atlasCache[uri]=bytes;
}
function snapshot(id){
  const rgb=Buffer.alloc(w*h*3),depth=new Float64Array(w*h).fill(Infinity);
  const fog=g.scene.fogColor.asArray();
  const projection=g.camera.getProjectionMatrix().m;
  const pools=g.pools.map(l=>({p:B.Vector3.TransformCoordinates(l.position,g.camera.getViewMatrix()),
    rgb:l.diffuse.asArray(),power:l.intensity,range:l.range}));
  for(let j=0;j<rgb.length;j++)rgb[j]=fog[j%3]*255;
  const camOffset=g.camera.minZ/(g.camera.maxZ-g.camera.minZ);
  const vp=new B.Viewport(0,0,w,h);
  for(const mesh of [...g.scene.meshes].filter(m=>m.getTotalVertices()&&m.material).sort((a,b)=>b.material.alpha-a.material.alpha)){
    if(!mesh.material||!mesh.isVisible||!mesh.isEnabled()||!mesh.getTotalVertices())continue;
    if(!(mesh.layerMask&g.camera.layerMask))continue;
    assert(mesh.material);
    const v=mesh.getPositionData(!!mesh.skeleton),idx=mesh.getIndices(),points=[];
    if(!mesh.getVerticesData("normal"))continue;
    const mat=mesh.material, color=mat.diffuseColor.asArray(),em=mat.emissiveColor.asArray();
    if(mat.diffuseTexture?.url&&!mat.diffuseTexture.pixels)mat.diffuseTexture.pixels=pixels(mat.diffuseTexture.url);
    const uv=Array.from(mesh.getVerticesData("uv")||[]),ao=Array.from(mesh.getVerticesData("color")||[]);
    const light=B.Color3.FromHexString(g.kit.light).asArray();
    const normals=mesh.getNormalsData(!!mesh.skeleton);
    // Clip large floor and wall triangles against the eye plane before
    // projecting. Dropping a single straddling face can erase an entire deck.
    const view=mesh.getWorldMatrix().multiply(g.camera.getViewMatrix());
    const local=[],project=q=>B.Vector3.Project(q,B.Matrix.Identity(),g.camera.getProjectionMatrix(),vp);
    for(let i=0;i<v.length;i+=3){
      const q=B.Vector3.TransformCoordinates(B.Vector3.FromArray(v,i),view);
      local.push(q);points.push(project(q));
    }
    const near=.05;
    for(let i=0;i<(mesh.subMeshes[0]?.indexCount??idx.length);i+=3){
      const poly=[];
      for(let j=0;j<3;j++){
        const k=idx[i+j],l=idx[i+(j+1)%3],u=local[k],v=local[l];
        if(u.z>=near)poly.push(k);
        if((u.z>=near)===(v.z>=near))continue;
        const t=(near-u.z)/(v.z-u.z);
        poly.push(points.length);
        points.push(project(B.Vector3.Lerp(u,v,t)));
        for(const [arr,n] of [[uv,2],[ao,4]])if(arr.length)
          for(let p=0;p<n;p++)arr.push(arr[n*k+p]*(1-t)+arr[n*l+p]*t);
      }
      for(let j=2;j<poly.length;j++){
      const A=poly[0],C=poly[j-1],D=poly[j];
      const [a,b,c]=[points[A],points[C],points[D]];
      const cross=(u,v,x,y)=>(v.x-u.x)*(y-u.y)-(v.y-u.y)*(x-u.x);
      const area=cross(a,b,c.x,c.y);
      if(!area)continue;

      const norm=normals?B.Vector3.TransformNormal(B.Vector3.FromArray(normals,idx[i]*3),mesh.getWorldMatrix()).normalize():B.Vector3.Up();
      const eyeNormal=B.Vector3.TransformNormal(norm,g.camera.getViewMatrix());
      const brightness=mat.disableLighting?0:g.kit.power*Math.max(0,-B.Vector3.Dot(norm,g.kit.direction))+g.kit.fill*(.82+.18*norm.y);
      for(let y=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)));y<=Math.min(h-1,Math.max(a.y,b.y,c.y));y++)
      for(let x=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));x<=Math.min(w-1,Math.max(a.x,b.x,c.x));x++){
        const u=cross(b,c,x,y)/area,t=cross(c,a,x,y)/area,r=1-u-t;
        const z=u*a.z+t*b.z+r*c.z,j=y*w+x;
        if(Math.min(u,t,r)<-1e-6||depth[j]<=z)continue;
        depth[j]=z;
        // Perspective-correct interpolation keeps horizontal wall rails level.
        const wa=u*(1-a.z+camOffset),wb=t*(1-b.z+camOffset),wc=r*(1-c.z+camOffset);
        function interp(arr,stride,offset){
          return (arr[A*stride+offset]*wa+arr[C*stride+offset]*wb+arr[D*stride+offset]*wc)/(wa+wb+wc);
        }
        function sample(tex,coords,k){
          if(!tex?.pixels)return 1;
          const size=Math.sqrt(tex.pixels.length/4),height=tex.pixels.length/(4*size);
          const pos=(n,l=n?height:size)=>Math.max(0,Math.min(l-1,Math.floor(((interp(coords,2,n)%1+1)%1)*l)));
          return tex.pixels[(pos(1)*size+pos(0))*4+k]/255;
        }
        const cam=g.camera;
        const dist=cam.minZ*cam.maxZ/(cam.maxZ-z*(cam.maxZ-cam.minZ));
        const haze=mat.fogEnabled?1-Math.exp(-((dist*g.scene.fogDensity)**2)):0;
        const xx=(2*x/w-1)*dist/projection[0],yy=(1-2*y/h)*dist/projection[5];
        let red=0,green=0,blue=0;
        if(!mat.disableLighting)for(const l of pools){
          const dx=l.p.x-xx,dy=l.p.y-yy,dz=l.p.z-dist;
          const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
          if(d>=l.range)continue;
          const f=l.power*(1-d/l.range)*Math.max(0,(dx*eyeNormal.x+dy*eyeNormal.y+dz*eyeNormal.z)/d);
          red+=l.rgb[0]*f;green+=l.rgb[1]*f;blue+=l.rgb[2]*f;
        }
        for(let k=0;k<3;k++){
          const base=sample(mat.diffuseTexture||mat.emissiveTexture,uv,k)*(ao.length?interp(ao,4,k):1);
          const c=Math.min(1,color[k]*(brightness*light[k]+(k===0?red:k===1?green:blue))+em[k]+(mat.emissiveTexture?.level??0))*base;
          const value=(c*(1-haze)+fog[k]*haze)*255;
          rgb[j*3+k]=Math.min(255,rgb[j*3+k]*(1-mat.alpha)+value*mat.alpha);
        }
      }
    }
  }
  }
  // Same 4x4 ordered thresholds as the final pass, for framing only.
  const bayer2=(x,y)=>((x>>0)*2+(y>>0)**2*3)%4/4;
  let shadow=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*3;
    const offset=bayer2(x/2,y/2)/4+bayer2(x,y);
    if((rgb[i]+rgb[i+1]*2+rgb[i+2])/4<48)shadow++;
    for(let k=0;k<3;k++)rgb[i+k]=Math.round(Math.floor(rgb[i+k]*31/255+.5+(offset-.5)*g.prefs.strength)*255/31);
  }
  console.log("Below 48/255",id,Math.round(shadow*100/(w*h))+"%");
  const mean=rgb.reduce((a,v)=>a+v,0)/rgb.length;
  console.log("CPU projection",id,mean.toFixed(1),"mean channel");
  assert(mean>12&&mean<210,id+" exposure");
  if(id.startsWith("feed"))return rgb;
  fs.mkdirSync(".tmp",{recursive:true});
  fs.writeFileSync(".tmp/"+id+".ppm",Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`),rgb]));
}
// GPU readiness is not a meaningful condition in NullEngine.
g.scene.executeWhenReady=fn=>fn();
const step=run("()=>tick(game,1/60)");
function advance(seconds){
  for(let i=0;i<Math.round(seconds*60);i++)step();
}
function shot(name){
  g.scene.render();
  if(process.env.QUICK)return;
  snapshot("eyes-"+name);
}
function keyEvent(type,key){
  for(const listener of listeners[type])listener({key,code:key,preventDefault(){}});
}
const hold=key=>keyEvent("keydown",key),stop=()=>run("release()");
function turnTo(yaw){
  let delta=yaw-g.targetYaw;
  delta=Math.atan2(Math.sin(delta),Math.cos(delta));
  hold(delta<0?"a":"d");
  advance(Math.round(Math.abs(delta)*60/g.prefs.turn)/60);
  stop();advance(.25);
  assert(Math.abs(Math.sin(g.yaw-yaw))<.021);
}
(async()=>{
  await g.ready;
  ctx.SOUND.resume();
  assert(!g.zones.Zone2.ready&&!g.zones.Zone1_Intake.ready);
  assert(g.building.every(m=>m.name.startsWith("approach_")));
  // Inspect every export after verifying the actual cold start above.
  for(const name of Object.keys(g.zones))await g.activate(name);
  await g.loadProcedure();
  const p=g.player.position;
  console.log("Loaded",g.building.length,"batches");
  assert.equal(g.pages.length,36);
  const world=ctx.ASSETS.data.world;
  assert(world.screen.every(([, ,z])=>z>=0));
  assert(!world.sign.some(([, ,z])=>z< -12));
  assert(world.sign.every(([, , ,label])=>!label.startsWith("XRAY:")));
  assert(g.processingMeshes.length&&g.streetMeshes.length);
  assert(!g.machines.some(([name])=>name==="lobby"||name==="processing"));
  for(const part of ["approach","intake"]){
    assert.equal(g.building.filter(m=>m.name===part+"_shear").length,1);
    assert(!g.building.some(m=>m.name===part+"_reed"));
  }
  for(const key of ["east","west","left","right","gate","lift"])assert(g.machines.some(([k])=>k===key));
  for(const [file,keys] of Object.entries(ctx.ASSETS.data.world.parts))
    for(const finish of keys)assert(g.building.some(m=>m.name.startsWith(file.slice(9,-4)+"_")&&m.name.endsWith("_"+finish)));
  for(const mesh of g.building){
    assert(mesh.getTotalVertices()>0);
    const normals=mesh.getVerticesData("normal");
    for(let i=0;i<normals.length;i+=3)
      assert(Math.abs(Math.hypot(normals[i],normals[i+1],normals[i+2])-1)<1e-4,mesh.name+" normal");
    const uv=mesh.getVerticesData("uv");
    assert(uv.length===2*mesh.getTotalVertices()&&uv.every(Number.isFinite));
    if(mesh.material.disableLighting||mesh.material.name==="clear")continue;
    if(mesh.name==="approach_screed"){
      // Only the dry 1.13 m threshold remains. Verify its exact tile scale.
      const top=[];
      for(let i=0;i<normals.length;i+=3)if(normals[i+1]>.99)top.push(uv[2*i/3+1]);
      assert(Math.abs((Math.max(...top)-Math.min(...top))*2.4-1.13)<.001);
    }else if(mesh.material.name==="form"||mesh.material.name==="screed"){
      for(const axis of [0,1]){
        let min=Infinity,max=-Infinity;
        for(let j=axis;j<uv.length;j+=2){min=Math.min(min,uv[j]);max=Math.max(max,uv[j])}
        assert(max-min>1,mesh.name+" did not tile on axis "+axis);
      }
    }
    if(g.streetMeshes.includes(mesh)){
      assert.equal(mesh.material.diffuseTexture.samplingMode,1);
      assert(!mesh.material.bumpTexture&&!mesh.material.specularTexture);
    }else for(const map of ["diffuseTexture","bumpTexture","specularTexture"])assert.equal(mesh.material[map].samplingMode,1);
  }
  assert(!g.scene.getMeshByName("light wells"));
  assert.equal(run("PS1.lines"),480);
  assert(!g.inks.block);
  assert.equal(g.prefs.strength,1);
  assert.notEqual(g.lenses,g.inks.moon);
  assert(!g.scene.materials.some(m=>m.reflectionTexture));
  assert.equal(g.inks.screed.specularColor.r,0);
  assert.equal(run("ground")(0,0,24),0);
  assert.equal(run("ground")(-5.5,-16,88),-16);
  for(const [key,url] of Object.entries(ctx.ASSETS.textures)){
    const bytes=pixels(url);
    assert.equal(bytes.length,256*256*4,key);
    assert(bytes.some((b,i)=>b!==bytes[i%4]),key+" has no variation");
    const [material,channel]=key.split("_");
    const slot={albedo:"diffuseTexture",normal:"bumpTexture",gloss:"specularTexture"}[channel];
    const map=g.inks[material][slot];
    assert.equal(map.url,url);
    assert(map.wrapU===1&&map.wrapV===1);
  }
  assert(g.scene.imageProcessingConfiguration.toneMappingEnabled&&g.pipeline.bloomEnabled);
  if(process.env.HDR)assert(g.pipeline._hdr&&g.shadows.usePercentageCloserFiltering);
  g.scene.render();
  const test=run("ground");
  for(const [x,y,z] of Object.values(ctx.ASSETS.data.site.spawn))assert.equal(test(x,y,z),y);
  function place(x,y,z,yaw=0,pitch=0){
    assert.equal(test(x,y,z),y);
    p.set(x,y,z);g.yaw=g.targetYaw=yaw;g.pitch=g.targetPitch=pitch;
    g.velocity.setAll(0);step();
  }
  if(process.env.WINTER){
    const snow=g.scene.getMeshByName("forecourt snow");
    place(0,-.72,-35,0,ctx.ASSETS.data.site.pitch.exterior);
    const before=snow.material._floats.elapsed;
    advance(.4);
    assert(snow.isEnabled()&&snow.material._floats.elapsed>before);
    shot("road");
    for(const [name,x,y,z,yaw,pitch] of [
      ["crown",0,-.72,-12,0,-.56],["poles",7,-.72,-19,.36,-.19],
      ["plinth",5.7,-.72,-10,.21,.04],["steps",3.5,-.72,-8,-.1,.32],
      ["west",-9,-.72,-12,.5,-.49],["east",10,-.72,-11,-.63,-.51],
      ["reveal",-1.45,-.72,-7,-.44,-.72],["porch",.65,0,-3.6,.36,-.56],["arrival",0,0,1.6,0,-.32]
    ]){place(x,y,z-12,yaw,pitch);shot(name)}
    assert(!snow.isEnabled());
    g.scene.dispose();return;
  }
  function syncViews(){run("syncZones")(g,true)}
  if(process.env.VIEWS){
    for(const [name,x,y,z,a,b] of [
      ["approach",0,-.72,-35,0,-.27],["hall",0,0,1,0,-.29],
      ["clinic",0,0,21,0,-.11],["junction",0,0,40,0,-.17],
      ["power",-7.7,0,29],["stairs",7.5,0,36,0,-.25],
      ["dormant",0,0,53,0,-.21],["gallery",-.81,4.95,51.14,-.1,.32],["ready",-.81,4.95,51.14,-.1,.32],["overlook",0,4.95,52.81,0,.55],
      ["theatre",0,0,51,0,-.21],["pit",0,-18,82,0,-.16],["booth",-5.6,-14,93,-.49],
      ["smelt",0,-14,92.2,0,-.18],["winch",7.5,-14,98.4],
      ["suspended",0,-10,110,0,-.25],["crossing",0,-10,110],
      ["shaft",0,-10,120,0,-.55],["core",0,0,404,0,-.13],
      ["horizon",0,0,600],["archive",0,0,636]
    ]){
      if(name==="ready")g.clinic=1;
      if(name==="overlook"){g.clinic=2;g.ignition=1}
      if(name==="smelt"){g.foundry=1;g.fire=1}
      if(name==="crossing"){g.foundry=2;g.lower=1}
      place(x,y,z,a,b);syncViews();
      step();
      if(name==="horizon"){
        // NullEngine does not rasterize render targets. Use the same cameras
        // and clinic surfaces to check panel placement in this CPU projection.
        const main=g.camera;
        for(const target of g.scene.customRenderTargets){
          if(!target.activeCamera)continue;
          g.camera=target.activeCamera;
          const frame=snapshot("feed-"+target.name);
          g.camera=main;
          target.pixels=Buffer.alloc(256*256*4);
          for(let y=0;y<256;y++)for(let x=0;x<256;x++){
            const src=(Math.floor(y*h/256)*w+Math.floor(x*h*4/768+(w-h*4/3)/2))*3;
            frame.copy(target.pixels,(y*256+x)*4,src,src+3);
          }
        }
      }
      shot(name);
    }
    g.scene.dispose();return;
  }
  place(0,-.72,-35);
  shot("approach");
  const pad=elements["#joy"],view=elements["#world"];
  pad.onpointerdown({pointerId:1,clientX:65,clientY:110});
  pad.onpointermove({pointerId:1,clientX:65,clientY:55});
  advance(.75);stop();assert(p.z>-34.2);
  view.onpointerdown({pointerType:"touch",pointerId:2,clientX:700,clientY:130});
  view.onpointermove({pointerId:2,clientX:760,clientY:124});
  advance(.3);stop();assert(g.yaw>.2);
  console.log("Touch travel and look passed");
  elements["#configure"].onclick();
  assert(g.menu);
  for(const [name,val] of Object.entries({walk:2.7,turn:1.7,brightness:1.2,bloom:.17,bits:6,strength:.7,scale:420,volume:56})){
    const el=elements["#"+name],prev=el.value;
    el.value=val;el.oninput();assert.equal(g.prefs[name],val);
    if(name==="brightness")assert.equal(g.scene.imageProcessingConfiguration.exposure,1.34*val);
    if(name==="bloom")assert.equal(g.pipeline.bloomWeight,val);
    el.value=prev;el.oninput();
  }
  const toggle=elements["#dither"];
  toggle.checked=false;toggle.oninput();assert(!g.prefs.dither);
  toggle.checked=true;toggle.oninput();
  hold("Escape");stop();assert(!g.menu);
  console.log("Live settings passed");
  function go(x,z,back=false){
    turnTo(Math.atan2(x-p.x,z-p.z)+(back?Math.PI:0));
    hold(back?"s":"w");
    const count=Math.round((Math.hypot(x-p.x,z-p.z)/g.prefs.walk+.044)*60);
    for(let i=0;i<count;i++){
      const old=p.y;
      step();
      assert(Math.abs(old-p.y)<.05,"step "+p);
    }
    stop();advance(.32);
    assert(Math.hypot(p.x-x,p.z-z)<.49,"Missed "+[x,z]+" at "+p);
  }
  place(0,-.72,-34);
  go(0,-10);go(0,1.8);turnTo(0);hold("w");advance(.65);stop();assert(p.z<=2.46);
  hold("f");step();stop();assert(!g.access.unlocked);
  go(0,-9.5,true);go(-8.56,-9.5);go(-8.56,1.72);assert(Math.abs(p.y-4.7)<.01);
  go(-9,1.72);go(0,1.72);go(0,2.99);turnTo(0);
  hold("e");advance(.83);stop();advance(2.6);
  assert(g.access.landed&&!g.access.unlocked);
  hold("q");advance(.83);stop();go(0,1.6,true);go(2.94,1.6);turnTo(0);
  elements["#operate"].onclick();step();stop();assert(g.access.unlocked&&g.access.open<1);
  advance(1.6);assert.equal(g.access.open,1);
  go(8.56,1.72);go(8.56,-9.5);go(0,-9.5);
  go(0,3.85);go(4,3.85);
  go(4,13);go(0,17);go(0,26);go(0,40);go(0,51);go(0,58.25);
  assert(!g.cut&&g.clinic===0&&g.lenses.emissiveColor.r<.1);
  go(0,37,true);go(7.5,37);go(7.5,50);go(-1.38,50.6);turnTo(0);
  hold("f");step();stop();assert.equal(g.clinic,0);
  go(-7.5,50);go(-7.5,37);go(0,37);go(0,30);go(-7.7,30);
  turnTo(0);step();assert(!elements["#operate"].hidden&&!elements["#operate"].disabled);
  elements["#operate"].onclick();step();assert.equal(g.clinic,1);
  go(0,30);go(0,37);go(7.5,37);go(7.5,50);go(-1.38,50.6);turnTo(0);
  assert(g.lenses.emissiveColor.r<.1);
  hold("f");step();stop();advance(1);
  assert(g.clinic===2&&g.lenses.emissiveColor.r>2);
  console.log("Dormant table, early gallery, touch power and F ignition passed");
  go(-7.5,50);go(-7.5,37);go(0,37);go(0,51);go(0,57);
  hold("w");advance(.7);stop();assert.equal(g.cut.dest,"pit");
  function at(t){
    while(g.cut&&g.time-g.cut.start<t)step();
  }
  at(2.85);shot("hatch");
  at(5.3);shot("slide");
  assert(p.y< -6&&p.z>63);
  at(7.75);shot("ledge");assert(g.camera.rotation.x>1.1);
  const drum=g.machines.find(([k])=>k==="east")[1];
  const worldAt=v=>B.Vector3.TransformCoordinates(v,drum.computeWorldMatrix(true));
  const hub=new B.Vector3(1.18,-21.55,-77),tooth=hub.add(B.Vector3.Up());
  const before=worldAt(tooth);advance(.3);
  assert(B.Vector3.Distance(worldAt(tooth),before)>.1);
  assert(B.Vector3.Distance(worldAt(hub),new B.Vector3(1.18,-21.55,77))<.0001);
  at(10);assert.equal(g.id,"pit");assert(!g.cut);
  assert(g.heard.has("call")&&g.heard.has("route"));
  assert(!run("supported")(g,0,112));
  assert(!run("supported")(g,0,119));
  advance(.8);assert(g.seen.has(2));
  assert(g.camera.rotation.y>g.yaw+.2);shot("phantom");
  hold("q");advance(.3);stop();assert(g.pitch<-.2);
  assert(Math.abs(g.camera.rotation.y-g.yaw)<.02);
  go(-5.5,82);go(-5.5,87);go(-5.5,85,true);go(-5.5,93.4);
  go(-7.5,93.4);turnTo(0);hold("f");step();stop();assert.equal(g.foundry,1);
  go(-10,93.52);go(-10,99.8);go(0,99.8);
  go(0,110.35);hold("w");advance(.6);stop();
  assert(p.z<=111&&p.z>110,"crossed suspended bridge");
  go(0,100,true);go(7.5,100);go(7.5,99.1,true);turnTo(0);
  elements["#operate"].onclick();step();assert.equal(g.foundry,2);
  assert(!run("supported")(g,0,112));
  advance(1);assert(g.seen.has(4));
  shot("lowering");
  go(7.5,93.55,true);go(-4.5,93.55);go(7.5,93.55,true);
  go(7.5,100);go(0,100);go(0,110.4);
  assert.equal(g.lower,1);
  go(0,116.6);hold("w");advance(1);stop();
  assert(p.z<=118.52&&p.z>118,"crossed closed bulkhead");
  shot("gate");go(0,116.6,true);go(1.92,116.6);turnTo(0);
  hold("f");step();stop();assert.equal(g.foundry,3);
  advance(1.6);assert.equal(g.open,1);
  go(0,116.6);go(0,120);
  turnTo(0);hold("w");advance(3.5);stop();
  assert(p.y> -10&&p.y< -2);shot("climb");
  hold("w");advance(4);stop();advance(2);
  assert.equal(g.id,"core");
  go(0,420);go(0,434);turnTo(0);hold("w");advance(1);stop();advance(2);
  assert.equal(g.id,"horizon");
  go(0,622);assert(g.pages.some(([m])=>!m.isEnabled()));
  hold("s");advance(2);stop();assert(p.z>=g.minimum);
  go(0,636);advance(1);g.scene.render();
  for(const name of ["theatre","clinic"])assert(g.scene.customRenderTargets.some(rt=>rt.activeCamera?.name===name));
  assert(g.pages.every(([m])=>m.position.y<0));
  hold("e");advance(.5);stop();assert(g.pitch>.43);
  hold("q");advance(.5);stop();assert(g.pitch<.08);
  assert.equal(test(0,0,60),null);assert.equal(test(2,0,410),null);
  assert.equal(test(2,0,620),null);
  console.log("Full route, ascent, archive floor and live targets passed");
  g.scene.dispose();
})().catch(e=>{console.error(e);process.exitCode=1});
