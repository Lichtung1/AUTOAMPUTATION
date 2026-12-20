/* Preload scripts in parallel on HTTP, execute once in dependency order on both HTTP and disk.
   Progress is weighted by completed file size (tools/embed_assets.py). */
(function () {
  const FILES = [
    "vendor/babylon.js", "vendor/babylon.glTF2FileLoader.min.js", "js/assets.js", ...(location.protocol==="file:"?["js/geometry.js"]:[]), "js/pixel.js",
    "js/cross.js", "js/textures.js", "js/ps1.js", "js/audio.js",
    "js/camera.js", "js/continuity.js", "js/annex.js", "js/district.js", "js/world.js", "js/props.js", "js/pod.js", "js/storage.js", "js/theatre.js", "js/ward.js", "js/triage.js", "js/manual_plates.js", "js/manual.js", "js/access.js", "js/look.js", "js/player.js", "js/beats.js", "js/settings.js", "js/main.js",
  ];
  const SIZE = window.BETH_SIZES || {}, size = (f) => SIZE[f] || 50000, TOTAL = FILES.reduce((a, f) => a + size(f), 0);
  const bar = document.querySelector("#load i"), label = document.querySelector("#load span");
  let shown = 0, failed = false, stage = "starting";
  const errors=[];
  function note(error){
    const message=String(error?.message||error||"Unknown error")
      .replace(/(?:file|https?):\/\/[^\s"']+/gi,"[URL]").slice(0,240);
    errors.unshift(Math.round(performance.now())+"ms "+message);
    if(errors.length>6)errors.pop();
  }
  window.addEventListener("error",e=>note(e.error||e.message));
  window.addEventListener("unhandledrejection",e=>note(e.reason));
  function report(){
    const now=Math.round(performance.now());
    const start=BOOT.isolation?"Isolation":BOOT.basement?"B1":BOOT.triage?"Triage":requested?"Courtyard":"undecided";
    const lines=["MOYAMOYA / diagnostics",navigator.userAgent,
      location.protocol+" · "+innerWidth+"×"+innerHeight+" · DPR "+devicePixelRatio,
      "Start "+start+" · "+(failed?"failed at "+stage:BOOT.waiting?stage:"playing")+" · "+now+"ms since navigation",
      "Timeline (ms since navigation)"];
    for(const m of performance.getEntriesByType("mark")){
      if(/^(scripts-loaded|courtyard-built|interiors-start|interiors-built|checkpoint-built|game-ready|start-selected|controls-ready|first-frame)$/.test(m.name))
        lines.push(Math.round(m.startTime)+"  "+m.name);
    }
    if(BOOT.snapshot)lines.push(...BOOT.snapshot());
    if(errors.length)lines.push("Recent errors",...errors);
    return lines.join("\n");
  }
  function copyButton(button,field){
    let timer;
    button.onclick=async()=>{
      const text=report();
      field.value=text;
      let copied=false;
      try{await navigator.clipboard.writeText(text);copied=true}catch{
        field.hidden=false;
        field.focus();field.select();
        try{copied=document.execCommand("copy")}catch{}
      }
      field.hidden=copied;
      button.textContent=copied?"Report copied":"Select text and copy";
      clearTimeout(timer);
      timer=setTimeout(()=>button.textContent="Copy debug report",3000);
    };
  }
  copyButton(document.querySelector("#copyLoad"),document.querySelector("#loadReport"));
  copyButton(document.querySelector("#copyDebug"),document.querySelector("#hitchReport"));
  function fail(error) {
    if (failed) return;
    note(error);
    failed = true;
    card.classList.remove("done");
    card.inert=false;
    card.classList.add("failed");
    console.error("AUTOAMPUTATION startup:", stage, error);
    label.textContent = "Could not start · " + stage;
    label.setAttribute("role", "alert");
    const retry = document.createElement("button");
    retry.id = "retry";
    retry.type = "button";
    retry.textContent = "RETRY";
    retry.onclick = () => location.reload();
    label.parentNode.appendChild(retry);
  }
  // A first gesture can arrive before Babylon or even the audio module.
  // Prime a single context synchronously and hand it to SOUND at reveal.
  const card=document.querySelector("#load");
  // Fullscreen needs a live gesture. Touch activation arrives on release.
  function enterScreen(){
    const root=document.documentElement;
    if(document.fullscreenElement||document.webkitFullscreenElement)return;
    const request=root.requestFullscreen||root.webkitRequestFullscreen;
    if(request)return request.call(root);
  }
  let ready=false,requested=false;
  async function reveal(){
    if(!ready||!requested||failed||!BOOT.waiting)return;
    if(BOOT.triage){
      document.querySelector("#intro").hidden=true;
      // The player can pick an interior after the courtyard has finished loading.
      try{await BOOT.enterTriage()}catch(error){fail(error);return}
    }
    performance.mark("controls-ready");
    BOOT.waiting=false;
    card.classList.remove("loading");
    card.inert=true;
    document.querySelector("#stage").inert=false;
    card.classList.add("done");
    window.removeEventListener("keydown",begin,true);
    // Keep audio in the gesture handler, but never let it strand the overlay.
    try{window.SOUND.resume()}catch(error){console.warn("Opening audio unavailable",error)}
  }
  function begin(e){
    if(failed||!BOOT.waiting||e.repeat||requested||e.target?.closest?.("#loadDiagnostics"))return;
    if(e.key==="Tab"||e.type==="pointerdown"&&e.pointerType==="touch")return;
    if(e.type==="pointerup"&&e.pointerType==="touch"){
      try{Promise.resolve(enterScreen()).catch(()=>{})}catch{}
    }
    const button=e.type!=="keydown"||e.key==="Enter"||e.key===" "?e.target?.id:null;
    BOOT.isolation=e.key==="4"||button==="isolationStart";
    BOOT.basement=e.key==="3"||button==="basementStart";
    BOOT.triage=BOOT.isolation||BOOT.basement||e.key==="2"||button==="triageStart";
    if(e.type==="keydown"){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    performance.mark("start-selected");
    requested=true;
    if(!ready||BOOT.triage){
      if(ready){
        shown=0;
        BOOT.set(.15,"preparing hospital");
      }
      document.querySelector("#begin").remove();
      card.classList.add("loading");
    }
    if(ready){reveal();return}
    try{
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return;
      const c=BOOT.audio??=new Context();
      if(c.state!=="running")c.resume().catch(err=>console.warn("Opening audio deferred",err));
      const source=c.createBufferSource();
      source.buffer=c.createBuffer(1,1,c.sampleRate);
      source.connect(c.destination);
      source.start();
    }catch(err){console.warn("Opening audio deferred",err)}
  }
  window.BOOT = {
    waiting:true,enterScreen,report,
    loadInterior:()=>location.protocol==="file:"?run("js/interior-local.js"):Promise.resolve(),
    set(p, text) {
      if (failed) return;
      shown = Math.max(shown, Math.min(1, p));
      bar.style.width = (shown * 100).toFixed(1) + "%";
      if (text) stage = label.textContent = text;
      if(text&&!BOOT.waiting)document.querySelector("#admitting span").textContent=text;
    },
    fail,
    done() {
      performance.mark("game-ready");
      const stages=["scripts-loaded","courtyard-built","interiors-built","checkpoint-built","game-ready"];
      let previous=0;
      const times=stages.map(name=>{
        const end=performance.getEntriesByName(name,"mark").at(-1)?.startTime??previous;
        const ms=Math.round(end-previous);
        previous=end;
        return name+" "+ms+"ms";
      });
      console.info("[MOYAMOYA] Startup "+Math.round(previous)+"ms · "+times.join(" · "));
      BOOT.set(1,"ready");ready=true;reveal();
    },
  };

  card.onpointerdown=card.onpointerup=card.onclick=begin;
  window.addEventListener("keydown",begin,true);

  function run(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      // A thrown exception in a classic script still fires its load event.
      const onError = e => {
        if (e.filename === script.src) reject(e.error || new Error(e.message));
      };
      window.addEventListener("error", onError);
      script.onload = () => { window.removeEventListener("error", onError); resolve(); };
      script.onerror = () => { window.removeEventListener("error", onError); reject(new Error(src)); };
      document.body.appendChild(script);
    });
  }

  async function load() {
    if (/^https?:$/.test(location.protocol)) for (const src of FILES) {
      const link = document.createElement("link");
      link.rel = "preload"; link.as = "script"; link.href = src;
      document.head.appendChild(link);
    }
    let sum = 0;
    for (const src of FILES) {
      BOOT.set(0.14 * sum / TOTAL, "loading scripts " + Math.round(100 * sum / TOTAL) + "%");
      stage = src;
      await run(src);
      sum += size(src);
    }
  }
  card.classList.add("ready");
  load().catch(fail);
})();
