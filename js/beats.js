function contact(g){
  SOUND.step(g.room.step);
  if(++g.steps%7||g.id!=="exterior")return;
  const p=g.player.position,c=Math.cos(g.yaw),s=Math.sin(g.yaw);
  for(const [x,y,z] of data.world.speaker){
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz,y-p.y);
    if(d>12||dx*s+dz*c<1)continue;
    SOUND.reflection(g.room.step,(dx*c-dz*s)/d,d);
    break;
  }
}

function controls(){
  addEventListener("keydown",e=>{
    if(!e.repeat&&!game.menu&&!BOOT.waiting&&e.key.toLowerCase()==="f")game.requestRelay=true;
  });
  const engage=()=>{if(!BOOT.waiting)SOUND.resume()};
  addEventListener("pointerdown",e=>{if(e.target!==$("#sound"))engage()});
  addEventListener("pointerup",engage);
  addEventListener("keydown",e=>{
    if(e.code==="KeyM"&&!e.repeat)SOUND.toggle();else engage();
  });
  $("#sound").onclick=()=>SOUND.toggle();
}
