// A small bitmap character generator, independent of system fonts.
const glyphs="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./- >";
const font="0e11111f111111 1e11111e11111e 0f10101010100f 1e11111111111e 1f10101e10101f 1f10101e101010 0f10101711110f 1111111f111111 1f04040404041f 0702020212120c 11121418141211 1010101010101f 111b1515111111 11191513111111 0e11111111110e 1e11111e101010 0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404 1111111111110e 11111111110a04 1111111515150a 11110a040a1111 11110a04040404 1f01020408101f 0e11131519110e 040c040404040e 0e11010204081f 1e01010601011e 02060a121f0202 1f10101e01011e 0e10101e11110e 1f010204080808 0e11110e11110e 0e11110f01010e 00000000000606 01010204081010 0000001f000000 00000000000000 10080402040810".split(" ").map(s=>s.match(/../g).map(v=>parseInt(v,16)));
// A shared raster per channel. Keep lettering aligned to whole texels.
function plate(g,n){
  const bytes=new Uint8Array(n*n*4);
  const pixels=new Uint32Array(bytes.buffer),texture=surfaceMap(g,bytes,n);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  function rect(x,y,w,h,c){
    x=Math.round(x);y=Math.round(y);
    for(let j=Math.max(0,y);j<Math.min(n,y+h);j++)
      pixels.fill(c,j*n+Math.max(0,x),j*n+Math.min(n,x+w));
  }
  function text(str,x,y,k,c,ky=k){
    for(const ch of str){
      font[glyphs.indexOf(ch)]?.forEach((row,i)=>{
        for(let j=0;j<5;j++)if(row&(16>>j))rect(x+j*k,y+i*ky,k,ky,c);
      });
      x+=6*k;
    }
  }
  function line(x,y,u,v,c,r=2){
    const count=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
    for(let i=0;i<=count;i++)rect(x+i*(u-x)/count,y+i*(v-y)/count,r,r,c);
  }
  return {pixels,texture,text,rect,line,commit(){
    texture.update(bytes);
  }};
}
function broadcast(g,key){
  const {pixels,texture,text,line,rect,commit}=plate(g,512);
  if(key==="archive"){
    let last=-1;
    return {texture,draw(t){
      const frame=Math.floor(t*9);
      if(frame===last)return;
      last=frame;
      pixels.fill(0xff101e10);
      const [status,state]=data.site.archive;
      text(status,47,163,9,0xffb1ff91,12);
      text(state,46,286,7,0xff90e377,9);
      rect(46,380,Math.floor(418*(options.motion?(t%6)/6:1)),5,0xff7bd570);
      commit();
    }};
  }
  const plant=data.site.placeholder.foundry,station=plant.keys.indexOf(key);
  const rows=station<0?data.site.placeholder.clinic[key]:[plant.labels[station]];
  const ink=0xffa0ffb4,dim=0xff508352,black=0xff0c1707;
  let last=-1;
  return {texture,draw(t){
    const tick=Math.floor(t*9),frame=tick*16+4*g.clinic+g.foundry;
    if(last===frame)return;
    last=frame;
    pixels.fill(black);
    rect(18,18,476,82,ink);
    text(rows[0],34,35,5,black,7);
    for(let j=0;j<4;j++)rect(22,136+j*82,468,2,dim);
    const idle=key==="telemetry"&&g.clinic<2;
    if(station>=0){
      const label=station<g.foundry?plant.online:plant.hints[g.foundry];
      text(label,30,167,Math.floor(448/(label.length*6)),ink,10);
      for(let i=0;i<3;i++){
        rect(38+i*151,304,116,65,i<g.foundry?ink:dim);
        text("0"+(i+1),64+i*151,314,6,black);
      }
    }else if(key==="log"){
      rows.slice(1).forEach((entry,i)=>text(entry,37,159+i*82,6,i===1?ink:dim,8));
    }else if(key==="power"||key==="gallery"||idle){
      const index=key==="power"?Math.min(g.clinic+1,2):g.clinic+1;
      const label=rows[index];
      const size=Math.min(7,Math.floor(454/(6*label.length)));
      text(label,256-3*label.length*size,155,size,ink,10);
      // Single-line relay diagram. The second contact closes in the gallery.
      for(let i=0;i<3;i++){
        const x=69+i*185;
        rect(x-15,313,30,30,ink);
        if(i>g.clinic)rect(x-9,319,18,18,black);
        if(i<2)line(x,328,x+165,328-(g.clinic>i?0:56),ink,6);
      }
      if(key==="power"&&g.clinic)text(rows[3],43,396,6,ink,8);
    }else{
      for(let j=0;j<2;j++){
        const y=220+j*168;
        text(key==="trace"?rows[1+j]:rows[3],32,y-89,5,ink,6);
        let old=y;
        for(let x=27;x<480;x+=2){
          const u=(x+tick*5)%154;
          const v=j?y+9*Math.sin(u*.041)-68*Math.exp(-(((u-57)/5)**2))+27*Math.exp(-(((u-67)/6)**2)):
            y+16*Math.sin(.11*u)+10*Math.cos(.29*u)+6*Math.sin(.47*u);
          line(x-2,old,x,v,ink,5);
          old=v;
        }
      }
    }
    rect(22,477,468,3,dim);
    rect(22+tick*6%426,474,42,9,ink);
    for(let y=0;y<512;y+=6)for(let x=0;x<512;x++){
      const i=y*512+x;
      if(pixels[i]===ink)pixels[i]=0xff84d898;
    }
    commit();
  }};
}
function cctv(g,key){
  const [eye,target]=data.site.cameras[key];
  const camera=new B.FreeCamera(key,V.FromArray(eye),g.scene);
  camera.setTarget(V.FromArray(target));
  camera.fov=1.24;camera.layerMask=1;camera.maxZ=90;
  const texture=new B.RenderTargetTexture(key,{width:512,height:384},g.scene,false,true,
    B.Constants.TEXTURETYPE_UNSIGNED_BYTE,false,B.Texture.NEAREST_SAMPLINGMODE);
  texture.activeCamera=camera;
  (g.feeds??=[]).push(texture);
  texture.renderList=[...g.building.filter(m=>m.layerMask===1),...g.scene.meshes.filter(m=>m.name==="nerve"||(m.name==="tube"&&m.layerMask===1))];
  texture.vScale=-1;texture.vOffset=1;
  texture.refreshRate=8;
  return {texture,draw(){}};
}
function glass(g,position,w,h,texture,depth,curve=0){
  const v=new B.VertexData(),positions=[],indices=[],uvs=[],normals=[];
  const n=curve?40:depth?12:1;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const a=i/n,b=j/n,k=j*(n+1)+i;
    const x=2*a-1,y=1-2*b;
    positions.push(x*w/2,y*h/2,curve*(x*w/2)**2-depth*(1-x*x)*(1-y*y));
    normals.push(curve*x*w+4*depth*x*(1-y*y)/w,4*depth*y*(1-x*x)/h,-1);
    uvs.push(a,b);
    if(i&&j)indices.push(k-n-2,k,k-n-1,k-n-2,k-1,k);
  }
  Object.assign(v,{positions,indices,normals,uvs});
  const panel=new B.Mesh(depth?"tube":"lightbox",g.scene);
  v.applyToMesh(panel);
  panel.position.copyFrom(position);
  const m=panel.material=new B.StandardMaterial(panel.name,g.scene);
  m.diffuseColor.setAll(0);
  m.specularColor.setAll(depth?.87:.12);
  m.specularPower=78;
  m.emissiveTexture=texture;
  m.useEmissiveAsIllumination=true;
  texture.level=depth?1.18:.86;
  m.backFaceCulling=false;
  return panel;
}
function displays(g){
  const feeds={},screens=[],signs=[];
  for(const [x,y,z,rawKey,angle] of data.world.screen){
    const [key,scaleStr]=rawKey.split(":");
    const scale=scaleStr?Number(scaleStr):1;
    const live=!!data.site.cameras[key];
    if(!feeds[key]){
      feeds[key]=live?cctv(g,key):broadcast(g,key);
      feeds[key].draw(0);
    }
    const feed=feeds[key];
    const panel=glass(g,new V(x,y,z),1.217*scale,.91*scale,feed.texture,.043*scale);
    panel.parent=zoneFor(g,y,z);
    panel.layerMask=y<0?2:z<100?1:8;
    if(z<150){
      panel.material.disableLighting=true;
      panel.material.emissiveTexture.level=.94;
    }
    panel.rotation.y=-angle;
    screens.push({panel,feed,live});
  }
  for(const [x,y,z,key,angle] of data.site.windows){
    const feed=feeds[key]=cctv(g,key);
    const panel=glass(g,new V(x,y,z),14,10.5,feed.texture,0);
    panel.rotation.y=angle;
    panel.material.fogEnabled=false;
    panel.material.emissiveTexture.level=1.45;
    panel.material.emissiveColor.set(.6,.82,.84);
    panel.parent=g.zones.Zone4.root;
    panel.layerMask=8;
    screens.push({panel,feed,live:true});
  }
  for(const [x,y,z,label,angle] of data.world.sign){
    const board=plate(g,256);
    board.pixels.fill(0xff373f22);
    board.rect(0,0,10,256,0xff3863c0);
    const size=Math.min(4,Math.floor(246/(6*label.length)));
    board.text(label,134-3*size*label.length,30,size,0xffcbe6ec,28);
    board.commit();
    const panel=glass(g,new V(x,y,z),Math.min(4.1,.34*label.length),.5,board.texture,0,z<0?data.site.prow:0);
    panel.rotation.y=-angle;
    panel.parent=zoneFor(g,y,z);
    panel.layerMask=z>390?4:y<0?2:1;
    signs.push(panel);
  }
  const speakers=new Map();
  for(const [x,y,z] of data.world.speaker){
    const parent=zoneFor(g,y,z);
    if(!speakers.has(parent))speakers.set(parent,batch(g,details));
    speakers.get(parent).box("vent",x,y,z,.72,.44,.19);
  }
  for(const [parent,parts] of speakers)parts.finish("speakers",0,0,0,"detail").parent=parent;
  // One low-rate reflection for the nearest curved tube only.
  const mirror=new B.MirrorTexture("room return",128,g.scene,false);
  mirror.renderList=g.building;
  mirror.level=.15;
  mirror.refreshRate=5;
  let previous=null;
  g.signals=()=>{
    const p=g.camera.position;
    let nearest=null,distance=4;
    const targets=g.scene.customRenderTargets;
    for(const feed of Object.values(feeds))feed.visible=false;
    const direction=g.camera.getForwardRay().direction;
    for(const {panel,feed,live} of screens){
      if(!panel.isEnabled())continue;
      const d=V.Distance(panel.position,p);
      const archive=g.id==="horizon"&&panel.position.z<100;
      if(!live&&!archive&&(d>18||V.Dot(panel.position.subtract(p),direction)<-1))continue;
      if(!live||d<70)feed.visible=true;
      if(!g.prefs.fast&&d<distance){nearest=panel;distance=d}
    }
    for(const [key,feed] of Object.entries(feeds)){
      if(!data.site.cameras[key]){
        if(feed.visible)feed.draw(options.motion?g.time:0);
        continue;
      }
      const i=targets.indexOf(feed.texture);
      if(feed.visible&&i<0)targets.push(feed.texture);
      if(!feed.visible&&i>=0)targets.splice(i,1);
    }
    if(nearest!==previous){
      if(previous)previous.material.reflectionTexture=null;
      previous=nearest;
      if(nearest){
        const normal=nearest.getDirection(new V(0,0,1));
        mirror.mirrorPlane=B.Plane.FromPositionAndNormal(nearest.position,normal);
        mirror.resetRefreshCounter();
        nearest.material.reflectionTexture=mirror;
      }
    }
    for(const panel of signs){
      const delta=panel.position.subtract(p),d=delta.length();
      const gaze=V.Dot(delta.normalize(),direction);
      panel.material.emissiveTexture.level=(panel.position.z<0?1.13:.78)+.72*ease((5-d)/3)*ease((gaze-.8)*5);
    }
  };
}
