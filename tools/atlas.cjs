const fs=require("node:fs"),vm=require("node:vm");
const window={};
vm.runInNewContext(fs.readFileSync("js/textures.js","utf8"),{window});
// The surface names in palette.json address 256px squares by insertion order.
function generate(){
  const rgba=new Uint8ClampedArray(2048*2048*4);
  const rand=window.TEX.rng(430);
  for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
  Object.entries(require("../data/palette.json")).forEach(([name,hex],index)=>{
    const base=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const cloud=window.TEX.fbm(256,rand,4,6);
    const fibre=window.TEX.noise(256,42,18,rand);
    for(let row=0;row<256;row++)for(let col=0;col<256;col++){
      const x=col>>2,y=row>>2;
      const i=4*((index%8)*256+col+2048*((index>>3)*256+row));
      const patina=cloud[row*256+col]-.5, streak=fibre[row*256+col]-.5;
      let k=.97+(rand()-.5)*.16+patina*.42;
      const u=x-32,v=y-32,r=Math.hypot(u,v),a=Math.atan2(v,u);
      switch(name){
        case "vinyl":
          k+=patina*.13+.019*Math.sin(x*.28+patina*9+y*.17);
          if((x+1)%32===0||(y+1)%32===0)k+=.049;
          k+=(x<32)===(y<32)?.023:-.012;
          if(x%32===0||y%32===0)k-=.13;
          if(rand()<.06)k-=rand()*.16;
          break;
        case "mint":case "graphite":
          k+=patina*.62+streak*.12-.21*(y/64)**3;
          if(name==="mint"&&y>44)k-=.105;
          if(rand()<.044)k-=.16;
          break;
        case "seat":case "sofa":case "trouser":case "shirt":
          k+=.18*streak+.06*((x+2*y)%3-1)+.26*patina;
          if(name==="shirt"||name==="trouser"){
            k+=.083*Math.sin(.26*x+.037*y+patina*2);
            if(y>58||y===11)k-=.17;
            if(y===57||y===10)k+=.12;
          }else k-=.12*(r/38)**2;
          break;
        case "carpet":k+=.13*(rand()-.5)+.036*((x+y)%2);break;
        case "oak":case "veneer":
          k+=Math.sin(.87*x+Math.sin(y*.08+x*.07))*.07+Math.cos(x*.23)*.06;
          if(x%32<1)k*=.58;
          break;
        case "glass":k+=.14*Math.sin((x+y*.45)*.11)-.27*y/64;break;
        case "window":if((x+y)%12===0||(x-y)%12===0)k*=.74;break;
        case "grate":if(y%5<2)k*=.26;break;
        case "motor":
          if(r<30)k*=.24;
          if(r<25&&Math.sin(8*a+r*.1)>-.15)k=1.1-r*.019;
          if(r<6)k=1.3;
          if(r>26&&r<28)k=1.1;
          break;
        case "rail":case "frame":case "steel":case "black":
          k+=.13*Math.sin(row*4.82)+.055*Math.cos(row*.73);
          if(y===1||x===1)k+=.32;
          if(y>59||x>60)k*=.62;
          if(x>46&&y>48&&y<55&&name==="frame")k*=y%2?1.8:.33;
          if(x<9&&y<9&&name==="frame")k*=Math.hypot(x-5,y-5)<2?.26:1;
          if(Math.abs(col-row*.63-62)<1&&streak>.02)k+=.53;
          if(x===0||y===0)k*=.67;
          k+=.052*Math.sin(x*3)+patina*.27+streak*.148;
          break;
        case "copper":k+=.27*Math.sin(x*.09);break;

        case "still":{
          // A tiny oblique view of the waiting benches in the window light.
          k=(y%3===0 ? .78:1)*(y<17 ? .4:.54);
          const ray=y-x*.4;
          if(ray>5&&ray<34&&x<55&&ray%9>1.1)k+=.74;
          if(x>25&&x<57&&y>22&&y<36&&(x-26)%8<7)k=.22;
          if(x>25&&x<57&&y===30)k=.45;
          if((x===29||x===54)&&y>=36&&y<41)k=.12;
          if(x>49&&x<60&&y<15)k=.07;
          break;
        }
        case "tv":k=.65+rand()*.22-.24*(r/42)**2;break;
        case "trace":if(y===32||y===33)rgba.set([109,231,168,255],i);break;
        case "wallclock":
          if(r>29||r>23&&Math.cos(12*a)>.92||Math.abs(u)<1.6&&v>0&&v<25||u>0&&u<14&&Math.abs(v-u)<2.7)k=.15;
          break;
        case "dial":if(r>13&&r<26&&Math.cos(a*10)>.22)k=.31;break;
      }
      if(!rgba[i])rgba.set([...base.map(c=>c*k),255],i);
    }
  });
  return rgba;
}
const z=require("node:zlib");
function word(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,bytes){
  const data=Buffer.concat([Buffer.from(type),bytes]);
  return Buffer.concat([word(bytes.length),data,word(z.crc32(data))]);
}
// Median cut over occupied colours, reserving fine steps in the muddy midtones.
function indexed(pixels){
  const bins=new Map(),samples=[];
  for(let i=0;i<pixels.length;i+=4){
    const key=pixels[i]*65536+pixels[i+1]*256+pixels[i+2];
    if(!bins.has(key))bins.set(key,{c:Array.from(pixels.slice(i,i+3)),n:0});
    const b=bins.get(key);b.n++;samples.push(b);
  }
  const palette=[],rows=Buffer.alloc(2049*2048);
  function split(list,depth){
    if(depth&&list.length>1){
      const ranges=[0,1,2].map(k=>list.reduce((m,b)=>Math.max(m,b.c[k]),0)-list.reduce((m,b)=>Math.min(m,b.c[k]),255));
      const axis=ranges.indexOf(Math.max(...ranges));
      list.sort((a,b)=>a.c[axis]-b.c[axis]);
      let n=list.reduce((v,b)=>v+Math.sqrt(b.n),0)/2,j=0;
      while(n>0&&j<list.length-1)n-=Math.sqrt(list[j++].n);
      split(list.slice(0,j),depth-1);split(list.slice(j),depth-1);return;
    }
    let count=0;const sum=[0,0,0];
    for(const b of list){
      b.idx=palette.length/3;count+=b.n;
      for(let k=0;k<3;k++)sum[k]+=b.c[k]*b.n;
    }
    palette.push(...sum.map(v=>Math.round(v/count)));
  }
  split([...bins.values()],8);
  samples.forEach((b,i)=>rows[i+(i>>11)+1]=b.idx);
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR",Buffer.concat([word(2048),word(2048),Buffer.from([8,3,0,0,0])])),
    chunk("PLTE",Buffer.from(palette)),chunk("IDAT",z.deflateSync(rows,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
if(require.main===module){
  fs.writeFileSync("art/afternoon.png",indexed(generate()),{flag:process.argv.includes("--replace")?"w":"wx"});
}
