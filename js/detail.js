// Small printed and machined surfaces. Rasterize once at integer positions
// directly into the canvas buffer, shared by all rooms and both door faces.
const details=["intake","cross","chart","vent","bay1","bay2","bay3","steel",
  "wireglass","rail","frame","bezel","tray","drain","coil","vein"];
let detailPixels;
function printSheet(){
  const canvas=TEX.canvas(1024),frame=canvas.getContext("2d").createImageData?.(1024,1024);
  const out=frame?.data??new Uint8ClampedArray(1024*1024*4);
  const rand=TEX.rng(1425),labels=data.labels.placeholder;
  const paper=0xe2dac2,red=0xb44c31,ink=0x182629,teal=0x295358,metal=0x909a99;
  for(const [i,name] of details.entries()){
    const start=256*(i%4)+262144*(i>>2);
    function dot(x,y,c){
      if(x<0||x>=256||y<0||y>=256)return;
      const n=4*(start+(x|0)+(y|0)*1024);
      out[n]=c>>16;out[n+1]=c>>8&255;out[n+2]=c&255;out[n+3]=255;
    }
    function rect(x,y,w,h,c){
      for(let v=0;v<h;v++)for(let u=0;u<w;u++)dot(x+u,y+v,c);
    }
    function disc(x,y,r,c){
      for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++)if(u*u+v*v<=r*r)dot(x+u,y+v,c);
    }
    function label(x,y,sx,sy,c){
      for(const ch of labels[name]){
        font[glyphs.indexOf(ch)].forEach((bits,v)=>{
          for(let u=0;u<5;u++)if(bits&(16>>u))rect(x+u*sx,y+v*sy,sx,sy,c);
        });
        x+=6*sx;
      }
    }
    const fill=c=>rect(0,0,256,256,c);
    if(name==="intake"){
      fill(teal);rect(6,12,244,232,paper);rect(9,21,238,214,teal);
      label(24,57,5,19,paper);
      rect(211,62,8,131,paper);rect(193,115,44,25,paper);
    }else if(name==="cross"){
      fill(paper);rect(0,212,256,28,red);
      rect(106,19,44,110,red);rect(62,55,132,36,red);label(39,151,5,7,ink);
    }else if(name==="chart"){
      fill(paper);rect(11,12,234,42,teal);label(25,21,4,3,paper);
      for(let i=0;i<6;i++)disc(113,132,63-i*10,[teal,paper,teal,paper,red,ink][i]);
      for(let j=0;j<8;j++){
        const t=j*Math.PI/4;
        disc(113+47*Math.sin(t),132+47*Math.cos(t),7,teal);
        for(let y=0;y<4;y++)rect(190,77+j*17+y*3,20+rand()*28,1,ink);
      }
      for(let i=0;i<4;i++){
        rect(15,98+i*9,88,4,red);
        rect(23+i*9,102+i*9,4,109-i*9,red);
      }
      rect(13,217,228,3,teal);
      for(let j=0;j<36;j++)rect(17+j*6,226,rand()*4,16,ink);
    }else if(name.startsWith("bay")){
      fill(ink);rect(4,6,248,244,paper);rect(6,10,244,236,teal);
      rect(20,36,12,180,red);label(54,43,16,24,paper);
    }else if(name==="wireglass"){
      fill(0x779092);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        if((x+y*2)%39<3||(x+512-y*2)%39<3)dot(x,y,ink);
        else if(x*.72+y<138)dot(x,y,0xc7d5cb);
      }
    }else if(name==="vent"||name==="bezel"){
      fill(name==="vent"?metal:0x53595b);
      rect(4,4,248,248,ink);rect(7,7,242,242,0x464e50);
      if(name==="vent"){
        for(let y=20;y<233;y+=18){rect(15,y,226,13,0x10181b);rect(15,y,226,3,metal)}
      }else{
        rect(9,12,238,222,0x111617);rect(10,12,235,2,metal);
        label(14,235,1,1,paper);
        for(let j=0;j<8;j++)rect(107+j*9,235,6,6,0x121615);
        disc(230,238,3,red);
      }
    }else if(name==="steel"||name==="rail"||name==="frame"){
      fill(name==="frame"?0x384146:0x98a6a2);
      for(const x of [6,15,238,247]){
        rect(x,0,2,256,0x424e50);rect(x+2,0,1,256,paper);
      }
      if(name==="steel"){
        for(const y of [14,132,201]){rect(17,y,221,2,ink);rect(17,y+2,221,1,paper)}
        rect(32,46,192,85,0x65777a);rect(36,50,184,77,0x9caba4);
        rect(42,149,93,22,teal);label(47,153,2,2,paper);
        for(let y=179;y<=196;y+=5)rect(46,y,82,3,ink);
        for(let y=0;y<256;y++)if(y%3===0)rect(0,y,5+rand()*9,1,red);
      }
    }else if(name==="tray"){
      fill(metal);rect(5,12,246,232,ink);rect(8,16,240,224,0xc4c9bd);
      for(let x=36;x<235;x+=62){
        disc(x,123,29,teal);disc(x,123,26,metal);
        rect(x,156,2,30,ink);
        for(let j=0;j<9;j++)rect(x-25+j*6,189,2,8+j%2*6,ink);
      }
      label(25,31,2,3,ink);rect(155,33,68,13,red);
    }else if(name==="drain"){
      fill(0x818482);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const r=Math.hypot(x-128,y-128);
        if(x%32===0||y%32===0)dot(x,y,0x384042);
        if(r>96&&r<111)dot(x,y,((x+y)>>3)%2?0xe9b847:ink);
        if(r>113&&r<115)dot(x,y,0xe4c479);
      }
      disc(128,199,21,ink);disc(128,199,18,metal);disc(128,199,15,ink);
      for(let y=-12;y<=12;y+=4)rect(128-Math.sqrt(196-y*y),199+y,2*Math.sqrt(196-y*y),2,metal);
    }else{
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const strand=Math.sin(x*.29+Math.sin(y*.12));
        const band=y%51<6;
        dot(x,y,name==="coil"?(band?ink:strand>.69?0xffde98:strand<-.5?0x914021:0xe4843c):
          (band?0x663534:strand>.67?0x664240:0x2b1821));
      }
    }
    if(["vent","bezel","frame","steel","rail","tray"].includes(name)){
      for(const x of [10,245])for(const y of [10,245]){
        disc(x,y,4,ink);disc(x,y,3,metal);rect(x-2,y,5,1,ink);
      }
    }
    for(let y=0;y<256;y++){
      const brush=(rand()-.5)*.085;
      for(let x=0;x<256;x++){
        const n=4*(start+1024*y+x);
        const wear=.98+brush+(rand()-.5)*.19-(rand()<.022?.43:0);
        for(let j=n;j<n+3;j++)out[j]*=wear;
      }
    }
  }
  return new Uint8Array(out.buffer);
}
function detailsFor(g){
  const m=g.inks.detail=new B.StandardMaterial("print",g.scene);
  m.diffuseTexture=surfaceMap(g,detailPixels??=printSheet(),1024);
  m.emissiveColor.setAll(.25);
}
