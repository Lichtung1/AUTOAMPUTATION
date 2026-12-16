// CHROME=/usr/bin/google-chrome node tools/shot.cjs
// Reuse the real keyboard walkthrough. Only adjust the view for detail shots.
const path=require("node:path");
const run=require("./playthrough.cjs");
async function inspect(phase,{page,shot,wait}){
  const views={
    off:[0,.77],
    reveal:[Math.PI/2,0],
    supply:[-Math.PI/2,0],
    console:[Math.PI/2,-.12],
    desk:[1.72,.28],
    banks:[Math.PI/2,-.59],
    accepted:[Math.PI/2,-.12],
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
  await page.evaluate(([yaw,pitch])=>game.camera.rotation.set(pitch,yaw,0),[yaw,pitch]);
  try{await shot("feed-"+phase)}
  finally{await page.evaluate(()=>follow(game,0))}
  if(phase==="console")for(const detail of ["banks","desk"])await inspect(detail,{page,shot,wait});
}
const out=path.resolve(__dirname,"../previews/courtyard");
run(out,inspect,false)
  .then(()=>run(path.join(out,"phone"),inspect,true))
  .catch(e=>{console.error(e);process.exitCode=1});
