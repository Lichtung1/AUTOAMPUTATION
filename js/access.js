function accessStep(g,dt){
  const p=g.player.position;
  // One-way stair trigger. Each moving leading edge also defines its collision plane.
  if(g.slabStart===undefined&&p.z>=-17.45&&p.z<=-12&&Math.abs(p.x)<5.2){
    g.slabStart=g.time;
    SOUND.play("latch");
  }
  if(g.slabStart!==undefined&&g.slabGap<2.4){
    g.slabGap=2.4*ease((g.time-g.slabStart)/2.5);
    for(const [side,slab] of g.slabs)slab.position.x=side*g.slabGap;
  }
}
