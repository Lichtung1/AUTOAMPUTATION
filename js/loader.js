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
  function fail(error) {
    if (failed) return;
    failed = true;
    document.querySelector("#load").classList.add("failed");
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
  function reveal(){
    if(!ready||!requested||failed||!BOOT.waiting)return;
    if(BOOT.triage){
      document.querySelector("#intro").hidden=true;
      BOOT.enterTriage();
    }
    BOOT.waiting=false;
    card.inert=true;
    document.querySelector("#stage").inert=false;
    card.classList.add("done");
    window.removeEventListener("keydown",begin,true);
    // Keep audio in the gesture handler, but never let it strand the overlay.
    try{window.SOUND.resume()}catch(error){console.warn("Opening audio unavailable",error)}
  }
  function begin(e){
    if(failed||!BOOT.waiting||e.repeat||requested)return;
    if(e.key==="Tab"||e.type==="pointerdown"&&e.pointerType==="touch")return;
    if(e.type==="pointerup"&&e.pointerType==="touch"){
      try{Promise.resolve(enterScreen()).catch(()=>{})}catch{}
    }
    BOOT.basement=e.key==="3"||e.target?.id==="basementStart"&&
      (e.type!=="keydown"||e.key==="Enter"||e.key===" ");
    BOOT.triage=BOOT.basement||e.key==="2"||e.target?.id==="triageStart"&&
      (e.type!=="keydown"||e.key==="Enter"||e.key===" ");
    if(e.type==="keydown"){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    requested=true;
    if(!ready)document.querySelector("#begin").textContent="loading…";
    if(ready)return reveal();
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
    waiting:true,enterScreen,
    set(p, text) {
      if (failed) return;
      shown = Math.max(shown, Math.min(1, p));
      bar.style.width = (shown * 100).toFixed(1) + "%";
      if (text) stage = label.textContent = text;
    },
    fail,
    done() {BOOT.set(1,"ready");ready=true;card.classList.add("ready");reveal()},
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
      BOOT.set(0.82 * sum / TOTAL, "loading " + Math.round(100 * sum / TOTAL) + "%");
      stage = src;
      await run(src);
      sum += size(src);
    }
  }
  load().catch(fail);
})();
