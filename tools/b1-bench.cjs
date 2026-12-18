// Loaded by shot.cjs --bench. No game boot, controls, or player state.
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
module.exports=async function bench(page,base,out){
  const root=path.resolve(__dirname,".."),stage=process.env.B1_STAGE;
  await page.route(base,route=>route.fulfill({contentType:"text/html",body:'<style>*{margin:0}</style><canvas width="1080" height="540"></canvas>'}));
  await page.goto(base);
  await page.route(/\/textures\/\w+_albedo.png$/,route=>route.fulfill({path:path.join(root,"textures",path.basename(route.request().url()))}));
  if(stage)await page.route("**/prop_b1.glb",route=>route.fulfill({path:path.resolve(stage,"prop_b1.glb")}));
  for(const name of ["vendor/babylon.js","vendor/babylon.glTF2FileLoader.min.js","js/camera.js","js/textures.js","js/world.js"])
    await page.addScriptTag({url:base+name});
  for(const file of ["pod.js","storage.js"])await page.addScriptTag({path:path.resolve(stage||"js",file)});
  await page.evaluate(async()=>{
    const scene=new B.Scene(new B.Engine(document.querySelector("canvas"),false));
    const cam=new B.FreeCamera("Bench",new V(0,1,0),scene);
    cam.minZ=.02;cam.layerMask=4;
    scene.clearColor.set(.045,.056,.065,1);
    const g={scene,inks:{},player:{position:new V(-9,0,19)},yaw:1.4,time:0};
    window.SOUND={play(){}};
    B.Effect.ShadersStore.interiorStonePixelShader=B.Effect.ShadersStore.defaultPixelShader;
    for(const key of ["shear","weep","iron","steel","rubber"]){
      const mat=g.inks[key]=new B.StandardMaterial(key,scene);
      mat.diffuseTexture=new B.Texture("textures/"+key+"_albedo.png",scene,false,false,B.Texture.NEAREST_NEAREST_MIPLINEAR);
    }
    const vault=await buildStorage(g,{solid:[],walk:[]},0,new B.TransformNode("car",scene));
    const fill=new B.HemisphericLight("Bench fill",new V(-.4,.7,-.35),scene);
    fill.intensity=.51;
    vault.isolate();
    const tree=scene.getMeshByName("006 collateral circuit");
    const rest=tree.getVerticesData("position").slice();
    let movingFrames=0;
    for(let i=0;i<=883;i++){
      g.time=i/60;vault.update(true);
      if(tree.isEnabled()&&tree.subMeshes[0].indexCount<tree.getTotalIndices()){
        const pos=tree.getVerticesData("position");
        if(pos.some((v,k)=>v!==rest[k]))movingFrames++;
      }
    }
    if(movingFrames<210)throw Error("Discontinuous growth: "+movingFrames);
    if(tree.getVerticesData("position").some((v,k)=>v!==rest[k]))throw Error("Displaced hose joint");
    if(!tree.isEnabled()||tree.subMeshes[0].indexCount!==tree.getTotalIndices())throw Error("Bypass incomplete");
    window.specimen={g,cam,vault};
  });
  fs.mkdirSync(out,{recursive:true});
  for(const [name,from,to] of [
    ["assembly",[-4.2,3.32,12.65],[-4.2,3.12,21]],
    ["drive",[-5.94,2.36,18.25],[-4.2,2.41,20.53]],
    ["side",[-6.9,1.76,20.33],[-4.2,1.88,20.71]],
    ["back",[-3,2.2,23.8],[-4.2,2.25,20.75]],
    ["terminal",[-31.45,1.59,19],[-33.55,1.4,19]],
    ["piers",[-9.6,2.45,19],[-6,3.3,24.35]]
  ]){
    await page.evaluate(async({from,to,name})=>{
      const {g,cam,vault}=specimen;
      const pod=g.scene.getTransformNodeByName("Primary 006");
      for(const m of g.scene.meshes)m.isVisible=name==="piers"||name==="terminal"||m.isDescendantOf(pod);
      g.player.position.fromArray(from);
      for(let i=0;i<65;i++){g.time+=1/60;vault.update(true)}
      cam.position.fromArray(from);cam.setTarget(V.FromArray(to));
      g.scene.render();await g.scene.whenReadyAsync();g.scene.render();
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    },{from,to,name});
    await page.screenshot({path:path.join(out,"bench-"+name+".png")});
  }
  console.log(await page.evaluate(()=>specimen.g.scene.getTransformNodeByName("Primary 006").getChildMeshes().filter(m=>m.getTotalIndices()>2000).map(m=>[m.name,m.getTotalIndices()/3])));
  const tris=await page.evaluate(()=>specimen.g.scene.getTransformNodeByName("Primary 006").getChildMeshes().reduce((n,m)=>n+m.getTotalIndices()/3,0));
  assert(Number.isFinite(tris));console.log("006 triangles",tris);
}
