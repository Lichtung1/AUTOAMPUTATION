// An unbroken air bed and a separate bus for sounds that belong to one room.
window.SOUND=(()=>{
  const score=ASSETS.data.sound;
  let c,master,air,motor,carrier,phone,room,noise,echo,events;
  let vent,upper,humA,humB,pan,occlusion,direct,reflections,delay;
  let level=.52;
  function volume(value){
    level=.65*value;
    if(master&&!muted)fade(master,level,.04);
  }
  let muted=false,failed=false;
  const gain=(target,to)=>{
    const g=c.createGain();g.gain.value=target;g.connect(to);return g;
  };
  function fade(node,to,seconds){
    node.gain.setTargetAtTime(to,c.currentTime,seconds);
  }
  function oscillator(hz,level,to){
    const node=c.createOscillator();
    node.frequency.value=hz;
    node.connect(gain(level,to));node.start();return node.frequency;
  }
  function filter(kind,hz,q,to){
    const node=c.createBiquadFilter();
    node.type=kind;node.frequency.value=hz;node.Q.value=q;node.connect(to);
    return node;
  }
  function hiss(hz,to){
    const source=c.createBufferSource();
    source.buffer=noise;source.loop=true;
    const band=filter("bandpass",hz,1.1,to);
    source.connect(band);source.start();return band.frequency;
  }
  let drift,transformer;
  function init(){

    master=gain(level,c.destination);
    transformer=gain(0,master);oscillator(60,.13,transformer);oscillator(120,.065,transformer);
    drift=gain(0,master);oscillator(313,.14,drift);oscillator(314.6,.06,drift);
    const length=Math.round(c.sampleRate*2);
    noise=c.createBuffer(1,length,c.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<length;i++)samples[i]=Math.random()*2-1;
    echo=c.createConvolver();
    const response=c.createBuffer(2,Math.round(c.sampleRate*score.tail),c.sampleRate);
    for(let ch=0;ch<2;ch++){
      const wave=response.getChannelData(ch);
      for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*(1-i/wave.length)**3;
    }
    echo.buffer=response;echo.connect(gain(.46,master));
    air=gain(0,master);motor=gain(0,master);carrier=gain(0,master);
    vent=hiss(332,air);upper=hiss(2290,gain(.14,air));
    humA=oscillator(119.8,.09,air);humB=oscillator(120.21,.072,air);
    for(const hz of score.motors)oscillator(hz,.095,motor);
    hiss(132,gain(.56,motor));
    hiss(3450,gain(.32,carrier));oscillator(score.carrier,.13,carrier);
    enter(room);
  }
  function enter(r){
    const acoustics={hum:60,band:235,wet:0};
    for(const key of Object.keys(acoustics)){
      const value=r?.acoustics?.[key];
      if(Number.isFinite(value))acoustics[key]=value;
    }
    room=r={...r,acoustics};
    lastDrift=0;
    if(r.capture)contacts.length=0;
    if(!c||failed)return;
    if(events){
      const old=events;
      fade(old,0,.1);
      setTimeout(()=>old.disconnect(),800);
    }
    const {hum,band,wet}=r.acoustics;
    for(const [param,hz] of [[vent,band],[upper,band*5.4],[humA,hum-.2],[humB,hum+.21]]){
      if(events)param.setTargetAtTime(hz,c.currentTime,.47);
      else param.value=hz;
    }
    fade(drift,0,.08);
    events=gain(1,master);
    events.connect(gain(wet,echo));
    pan=occlusion=delay=null;
    if(r.cue?.source){
      // A direct path tied to listener position and a diffuse, delayed
      // reflection. Both fade with the room, leaving the reverb tail.
      pan=c.createStereoPanner?.();
      if(pan)pan.connect(events);
      direct=gain(.65,pan||events);
      occlusion=filter("lowpass",r.cue.cutoff||3200,.65,direct);
      phone=gain(1,occlusion);
      reflections=gain(wet,events);
      const wall=filter("lowpass",r.cue.cutoff||1600,.6,reflections);
      delay=c.createDelay?.(.2);
      if(delay){delay.delayTime.value=.053;delay.connect(wall)}
      occlusion.connect(delay||wall);
      locate({x:r.spawn?.[0]??0,z:r.spawn?.[1]??0},true);
    }else phone=gain(1,events);
    // Fade unspecified channels to silence so the previous zone cannot bleed through.
    for(const [i,node] of [air,motor,carrier].entries()){
      const target=r.sound?.[i];
      fade(node,Number.isFinite(target)?target:0,.52);
    }
  }
  function status(){
    const button=$("#sound");
    button.textContent=muted?"Muted":failed?"Retry audio":c?.state==="running"?"Sound on":"Tap for sound";
    button.setAttribute?.("aria-label",button.textContent+(muted?" — unmute":button.textContent==="Sound on"?" — mute":""));
  }
  function resume(){
    if(muted||c?.state==="running")return;
    try{
      failed=false;
      const fresh=!c||c.state==="closed";
      if(fresh){
        const Context=window.AudioContext||window.webkitAudioContext;
        c=window.BOOT?.audio;
        if(window.BOOT)window.BOOT.audio=null;
        if(!c||c.state==="closed")c=new Context();
        c.onstatechange=status;
        events=phone=null;
      }
      // Start inside the gesture, before constructing the impulse response.
      const context=c;
      if(c.state!=="running")c.resume().catch(error=>{
        if(c!==context||c.state==="running")return;
        console.warn("Audio resume failed",error);
        status();
      });
      const prime=c.createBufferSource();
      prime.buffer=c.createBuffer(1,1,c.sampleRate);
      prime.connect(c.destination);
      prime.start();
      if(fresh)init();
    }catch(error){
      failed=true;
      c?.close?.().catch(e=>console.warn("Audio close failed",e));
      c=null;
      console.warn("Audio unavailable",error);
    }
    status();
  }
  function toggle(){
    if(!muted&&c?.state!=="running")return resume();
    muted=!muted;
    if(c&&c.state!=="closed")fade(master,muted?0:level,.035);
    if(!muted)resume();
    status();
  }
  function strike(hz,level,t,duration,to,noiseBand=0){
    const envelope=gain(0,to),param=envelope.gain;
    const node=noiseBand?c.createBufferSource():c.createOscillator();
    if(noiseBand){
      node.buffer=noise;
      node.connect(filter("bandpass",noiseBand,1.4,envelope));
    }else{
      node.frequency.value=hz;
      node.connect(envelope);
    }
    param.setValueAtTime(0,t);
    param.linearRampToValueAtTime(level,t+Math.min(.012,duration/5));
    param.exponentialRampToValueAtTime(.00001,t+duration);
    node.start(t);node.stop(t+duration+.01);
  }
  // Retain only the timing of the visitor's first few contacts. Replay
  // that rhythm through the receiver after the clinic is out of sight.
  const contacts=[];
  function step(kind,{foot,intensity}){
    if(c?.state!=="running"||muted)return;
    const [hz,band,level]=score.feet[kind]??score.feet.stone,t=c.currentTime;
    if(room.capture&&contacts.length<6){
      const prev=contacts.at(-1);
      contacts.push({at:t,interval:prev?Math.max(.26,Math.min(.93,t-prev.at)):0});
    }
    const side=foot==="left"?-1:1;
    strike(hz+side*5,level*.26,t,.16,events);
    strike(0,level*intensity,t+.022,.21,events,band);
    strike(0,level*.17*intensity,t+.064+side*.018,.105+side*.035,events,1100);
    strike(2180+side*65,level*.038*intensity,t+.035,.035,events);
  }
  function reflection(kind,bearing,distance){
    if(c?.state!=="running"||muted)return;
    const speaker=c.createStereoPanner?.();
    if(speaker){speaker.pan.value=bearing;speaker.connect(events)}
    const [hz,band,level]=score.feet[kind]??score.feet.stone,t=c.currentTime+.19+distance*.021;
    strike(0,level*.55,t,.38,speaker||events,band*.78);
    strike(hz,.018,t,.24,speaker||events);
    if(speaker)setTimeout(()=>speaker.disconnect(),1800);
  }
  function play(kind){
    if(c?.state!=="running"||muted)return;
    const t=c.currentTime;
    if(kind==="floorKey"){
      strike(0,.068,t,.05,events,1620);
      strike(207,.085,t+.074,.13,events);
      strike(0,.045,t+.122,.055,events,731);
      return;
    }
    if(kind==="liftBell"){
      for(const f of [684,1022,1381])strike(f,.033,t,.85,events);
      strike(519,.055,t+.29,1.13,events);
      return;
    }
    if(kind==="trolley"){
      for(let j=0;j<9;j++){
        const v=.085-.012*Math.abs(4-j);
        strike(0,v,t+j*.26,.23,events,426);
        strike(113,v*.72,t+j*.26+.086,.22,events);
      }
      return;
    }
    if(kind==="ballast"){
      strike(0,.055,t,.14,events,1180);
      strike(120,.05,t+.17,1.7,events);
      strike(240,.021,t+.19,1.4,events);
      return;
    }
    if(kind==="monitor"){
      strike(772,.038,t,.16,events);
      strike(386,.026,t,.12,events);
      return;
    }
    if(kind==="006-vent"){
      for(const offset of [0,.16,.41]){
        strike(48,.28-offset*.36,t+offset,.62,events);
        strike(0,.19-offset*.22,t+offset,.53,events,136);
      }
      // Two slipping motor harmonics pull apart as the pressure valve opens.
      const voice=gain(0,events),v=voice.gain;
      v.setValueAtTime(0,t);v.linearRampToValueAtTime(.21,t+.49);
      v.linearRampToValueAtTime(.15,t+1.16);
      v.exponentialRampToValueAtTime(.0001,t+1.79);
      for(const [ratio,end] of [[1,111],[1.026,86],[2.93,224]]){
        const motor=c.createOscillator(),f=motor.frequency;
        motor.type="sawtooth";
        f.setValueAtTime(79*ratio,t);
        f.exponentialRampToValueAtTime(293*ratio,t+.53);
        f.linearRampToValueAtTime(238*ratio,t+.83);
        f.linearRampToValueAtTime(318*ratio,t+1.13);
        f.exponentialRampToValueAtTime(end,t+1.73);
        motor.connect(filter("bandpass",ratio>2?1780:840,2.6,voice));
        motor.start(t);motor.stop(t+1.8);
      }
      strike(0,.12,t+.12,1.42,events,1280);
      strike(0,.09,t+.54,.97,events,2670);
      strike(78,.14,t+1.7,.31,events);
      return;
    }
    if(kind==="overload"){
      // The machinery takes over the doubled monitor tempo.
      for(let i=0;i<20;i++){
        const at=t+i*60/144;
        strike(i%4?82:41,i%4?.11:.29,at,.65,events);
        strike(0,.08+i*.004,at,.24,events,i%2?410:145);
      }
      for(const frequency of [54.7,55.3,110,164.8])strike(frequency,.106,t,9,events);
      return;
    }
    if(kind==="unseal"){
      strike(58,.36,t,.91,events);
      strike(0,.32,t,.29,events,480);
      strike(0,.26,t+.09,1.58,events,2300);
      strike(0,.22,t+.19,1.36,events,790);
      strike(42,.31,t+.39,1.15,events);
      return;
    }
    if(kind==="rail"){
      strike(84,.21,t,.48,events);
      for(let i=0;i<17;i++){
        const at=t+.07*i;
        strike(0,.14,at,.32,events,310+45*(i%4));
        strike(0,.052,at,.23,events,1450+390*Math.sin(i*.4));
      }
      strike(68,.24,t+1.24,.68,events);
      strike(0,.28,t+1.24,.35,events,870);
      return;
    }
    if(kind==="feed"||kind==="sync"){
      const sync=kind==="sync";
      if(!sync){
        play("impact");play("latch");
        strike(60,.24,t,3.2,events);
      }
      const start=t+(sync?0:.12);
      if(!sync)for(let i=0;i<13;i++)strike(0,.24-i*.014,start+i*.059,.22,events,i%3?3500:950);
      if(sync){
        const hiss=c.createBuffer(1,Math.floor(c.sampleRate*1.24),c.sampleRate);
        const samples=hiss.getChannelData(0);
        for(let i=0;i<samples.length;i++){
          const held=i%5?samples[i-1]:Math.round(7*(2*Math.random()-1))/7;
          samples[i]=held;
        }
        const snow=c.createBufferSource(),level=gain(.16,events);
        level.gain.setValueAtTime(.16,t+.76);
        level.gain.exponentialRampToValueAtTime(.001,t+1.22);
        snow.buffer=hiss;snow.connect(level);snow.start(t);
        // Relay closes under the fading raster hiss.
        strike(118,.09,t+.8,.18,events);
        strike(0,.075,t+.84,.08,events,1650);
        for(let i=0;i<12;i++)strike(0,.034,t+1.04+i*.176,.07,events,1900);
        strike(77,.15,t+3.2,.39,events);
        strike(0,.38,t+10.45,.85,events,1400);
        strike(49,.34,t+10.49,1.16,events);
        strike(0,.27,t+10.59,.45,events,240);
        strike(960,.065,t+15.7,.18,events);
      }
      return;
    }
    if(kind==="impact"){
      strike(47,.28,t,.68,events);
      strike(0,.24,t,.24,events,330);
      strike(136,.09,t+.055,.51,events);
      strike(86,.048,t+.19,.24,events);
      return;
    }
    if(kind==="hydraulic"){
      const duration=ASSETS.data.site.foundry.liftSeconds;
      for(let i=0;i<10;i++){
        const at=t+duration*i/10;
        strike(79-i,.036,at,.56,events);
        strike(0,.086,at,.43,events,480-i*23);
      }
      strike(81,.16,t+duration,.6,events);
      return;
    }
    if(kind==="skid"){
      for(let i=0;i<11;i++){
        strike(0,.061,t+2.3*Math.sqrt(i/11),.32,events,770+39*i);
      }
      return;
    }
    if(kind==="catch"||kind==="latch"){
      strike(kind==="catch"?55:89,.19,t,.52,events);
      strike(274,.08,t+.066,.36,events);
      strike(120,.048,t+.19,.5,events);
      return;
    }
    if(kind==="switch"||kind==="ignite"){
      strike(112,.12,t,.23,events);
      strike(kind==="ignite"?436:327,.065,t+.14,.88,events);
      return;
    }
    if(kind==="ring"||kind==="motor"){
      const machine=kind==="motor";
      // The domestic set carries the telephone's rhythm on its own carrier.
      if(room.echo){
        for(const beat of score.cadence.slice(0,room.cue?.beats??score.cadence.length)){
          strike(score.carrier,.038,t+beat,.82,phone);
        }
      }
      for(const beat of score.cadence.slice(0,room.cue?.beats??score.cadence.length)){
        const offset=beat*(room.cue?.stretch??1);
        score.ring.forEach((hz,i)=>{
          const weight=[.12,.079,.028,.019][i]*(room.cue?.level||.7);
          const frequency=machine?hz/8:hz;
          strike(frequency,weight,t+offset,machine?1.9:.59,phone);
          if(!machine)strike(frequency,.72*weight,t+offset+.105,.39,phone);
        });
      }
      return;
    }
  }
  // Offline, mono, signed 16-bit speech. The same words are always captioned.
  function announce(key){
    if(c?.state!=="running"||muted)return;
    const t=c.currentTime;
    strike(740,.15,t,.48,events);
    strike(554,.12,t+.19,.48,events);
    strike(0,.11,t+.33,.62,events,1760);
    const bytes=atob(ASSETS.data.intercom[key]);
    const buffer=c.createBuffer(1,bytes.length/2,ASSETS.data.intercom.rate);
    const wave=buffer.getChannelData(0);
    for(let i=0;i<wave.length;i++)wave[i]=((bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8))<<16>>16)/32768;
    const source=c.createBufferSource();
    source.buffer=buffer;
    source.connect(filter("bandpass",1260,.55,gain(1.37,events)));
    source.start(t+.45);
  }
  function locate(p,initial=false,yaw=0){
    const [x,z]=room.cue.source,dx=x-p.x,dz=z-p.z;
    const distance=Math.hypot(dx,dz);
    const bearing=.88*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.hypot(distance,1.15);
    if(!initial&&Math.abs(distance-phone.distance)<.08&&Math.abs(bearing-phone.bearing)<.02)return;
    phone.distance=distance;phone.bearing=bearing;
    const near=1/(1+.115*distance*distance);
    function smooth(param,value){
      if(initial)param.value=value;
      else param.setTargetAtTime(value,c.currentTime,.065);
    }
    if(pan)smooth(pan.pan,bearing);
    smooth(direct.gain,.14+.86*near);
    smooth(occlusion.frequency,(room.cue.cutoff||4200)*(.77+.67*near));
    smooth(reflections.gain,room.acoustics.wet*(.74-.49*near));
    if(delay)smooth(delay.delayTime,.022+Math.min(.085,distance*.006));
  }
  function repeat(){
    if(c?.state!=="running"||muted)return;
    let onset=c.currentTime;
    for(const contact of contacts){
      onset+=contact.interval;
      strike(0,.116,onset,.23,phone,score.feet.stone[1]);
      strike(score.carrier,.042,onset+.027,.28,phone);
    }
  }
  let lastDrift=0;
  function tick(p,speed,yaw=0,buzz=0){
    if(!c||failed)return;
    if(Math.abs((transformer.last||0)-buzz)>.01){fade(transformer,buzz,.14);transformer.last=buzz}
    if(Math.abs(lastDrift-speed)>.015){
      lastDrift=speed;
      fade(drift,speed,.085);
    }
    if(room.cue?.source)locate(p,false,yaw);
  }
  return {volume,enter,resume,toggle,step,reflection,play,tick,repeat,announce};
})();
