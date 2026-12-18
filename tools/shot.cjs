// CHROME=/usr/bin/google-chrome node tools/shot.cjs
// Reuse the real keyboard walkthrough. Only adjust the view for detail shots.
const path=require("node:path");
const run=require("./playthrough.cjs");
async function inspect(phase,{page,shot,wait}){
  if(phase==="mc04"){
    const saved=await page.evaluate(()=>[game.camera.position.asArray(),game.camera.rotation.asArray()]);
    try{
      await page.evaluate(()=>{
        game.camera.position.set(18.61,1.19,-25.55);
        game.camera.rotation.set(.48,1.73,0);
      });
      await shot("mc04");
    }finally{
      await page.evaluate(([p,r])=>{game.camera.position.fromArray(p);game.camera.rotation.fromArray(r)},saved);
    }
    return;
  }
  const views={
    "pod-opening":[.9,.13],"pod-blackout":[0,.13],pod:[0,.13],"pod-peak":[0,.13],"pod-empty":[0,.24],
    empty:[Math.PI,.59],addressA:[Math.PI,.41],addressB:[0,.41],
    returnDoor:[Math.PI,0],counter:[-1.57,-.015],fins:[-.77,-.54],ward:[0,-.04],waiting:[-2.41,-.06],vault:[.36,-.62],intake:[0,.05],isolation:[-.22,-.22],
    walkA:[Math.PI/2,.32],walkB:[Math.PI/2,.32],
    off:[0,.77],
    reveal:[Math.PI/2,0],
    supply:[-Math.PI/2,0],
    series4:[Math.PI/2,.345],
    hero:[1.997,.14],
    installed:[Math.PI/2,.345],
    console:[Math.PI/2,.52],
    desk:[.87,.46],
    banks:[1.88,.5],
    accepted:[Math.PI/2,.52],
    westRoom:[-3.32,.19],
    breaker:[-.38,.7,1.1],
    west:[.98,.48,3.05],
    center:[0,.77,.4],
    wide:[-1.21,.26,4.1]
  };
  const [yaw,pitch,peak]=views[phase];
  if(phase==="off")await page.evaluate(()=>document.querySelector("#intro").getAnimations()[0].finished);
  if(peak!==undefined){
    const age=await page.evaluate(()=>game.time-game.feedTime);
    await wait(((peak-age)%4.8+4.8)%4.8);
  }
  await page.evaluate(([yaw,pitch,phase])=>{
    if(phase==="counter")game.camera.position.set(-5.85,1.6,11.6);
    if(phase==="hero")game.camera.position.set(16.72,1.31,-25.74);
    game.camera.rotation.set(pitch,yaw,0);
  },[yaw,pitch,phase]);
  try{
    await shot("feed-"+phase);
    if(["hero","supply","intake","waiting"].includes(phase)&&page.viewportSize().width>900){
      await page.evaluate(()=>{game.scene.shadowsEnabled=false});
      try{await shot("unshadowed-"+phase)}
      finally{await page.evaluate(()=>{game.scene.shadowsEnabled=true})}
    }
  }
  finally{await page.evaluate(()=>follow(game,0))}
  if(phase==="series4")await page.evaluate(()=>{
    const ray=new BABYLON.Ray(new BABYLON.Vector3(18,1.21,-27.475),new BABYLON.Vector3(1,0,0),4);
    const hit=game.scene.pickWithRay(ray,m=>m.isEnabled()&&m.isVisible);
    if(hit.pickedMesh?.name!=="U2_Contacts")throw Error("Archive plate obscured by "+hit.pickedMesh?.name);
  });
  if(phase==="console"){
    for(let i=0;i<2;i++){
      await page.evaluate(i=>{
        game.camera.position.set(16.74+i*.31,.14,-25.61);
        game.camera.rotation.set(.19,Math.PI/2,0);
      },i);
      await shot("mc-floor-"+i);
    }
    await page.evaluate(()=>follow(game,0));
  }
  if(phase==="waiting")await inspect("counter",{page,shot,wait});
  if(phase==="isolation")await inspect("fins",{page,shot,wait});
  if(phase==="series4")await inspect("hero",{page,shot,wait});
  if(phase==="console")for(const detail of ["banks","desk"])await inspect(detail,{page,shot,wait});
}
const out=path.resolve(__dirname,"../previews/courtyard");
(process.argv.includes("--phone") ? Promise.resolve() : run(out,inspect,false))
  .then(()=>process.argv.includes("--bench")?undefined:run(path.join(out,"phone"),inspect,true))
  .catch(e=>{console.error(e);process.exitCode=1});
