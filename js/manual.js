// The open drawer holds a reference copy. Reading it never advances the cycle.
const operatorManual=(()=>{
  const book=$("#manual"),paper=book.querySelector("article");
  const back=$("#prevPage"),next=$("#nextPage");
  const pages=[
    ["Material continuity","The disc stores a digital record of an object at one instant. The Series 4 reads that record and restores the object to solid form, wear and all.",
      "A damaged key returns damaged. Check the chip against the record.","04A   /   RETURN STATION"],
    ["Supply route","Engage the breaker in the West transformer bay. Follow the amber pulse beneath the courtyard grates to the operator terminal in East.",
      "No pulse at the booth? Leave the cartridge out of the drive.","01   /   OPERATOR TERMINAL"],
    ["Read both faces","MO–06 holds the main entrance key. Check the number A–381 on the reverse and load the cartridge with the window up.",
      "Remove loose paper before loading. Retain the disc after use.","02   /   OPTICAL RECORD"],
    ["Return cycle","The rings align the stored pattern between the contacts. The key appears white. Four copper bands become visible as the field decays.",
      "Keep hands clear until the cradle settles. Allow 20 seconds.","03   /   INDUCTION RINGS"],
    ["Entry interlock","Fit the key into the wall socket right of the main doors. Keep the ceramic face out. The collar draws the key in and turns it a quarter turn.",
      "A–381 has a chip on the left edge. Do not file it smooth.","06   /   ENTRY CYLINDER"],
    ["Shift relief","A live return may register a pulse on channel 03 while the receiving room is empty. Enter the circuit number in the bed column.",
      "Do not repeat the return to obtain a signature. The first entry remains in service.","06B   /   INTAKE LOG"]
  ];
  // Print imperfections belong to the paper and stay put between readings.
  const sheets=[];
  function paperStock(n){
    if(sheets[n])return sheets[n];
    const rand=TEX.rng(3401+n);
    const sheet=document.createElement("canvas");
    sheet.width=1024;sheet.height=640;
    const c=sheet.getContext("2d");
    const fiber=c.createImageData(1024,640);
    for(let i=0;i<fiber.data.length;i+=4){
      const v=rand()*23-12;
      fiber.data.set([225+v,214+v,183+v,255],i);
    }
    c.putImageData(fiber,0,0);
    for(let i=0;i<3600;i++){
      c.fillStyle=rand()<.5?"#6241241e":"#fff8d744";
      c.fillRect(rand()*1024,rand()*640,rand()*6,1);
    }
    // Partial cup print and spatter, fading through successive leaves.
    c.save();
    c.translate(102+rand()*32,486+rand()*48);
    c.globalAlpha=1-n*.11;
    c.fillStyle="#95541c13";
    c.beginPath();c.arc(0,0,138,0,Math.PI*2);c.fill();
    for(let j=0;j<8300;j++){
      const a=rand()*6.28,r=134+rand()*rand()*14+Math.sin(7*a)*2;
      if(a>4.1&&a<5.2&&rand()<.89)continue;
      c.fillStyle=rand()<.4?"#97451219":"#7834040d";
      c.fillRect(Math.cos(a)*r,Math.sin(a)*r,1+rand()*3,2);
    }
    for(let j=0;j<89;j++){
      const x=rand()*370,y=rand()*250;
      c.fillStyle="#87421444";
      c.beginPath();c.arc(x,-y,.5+rand()**5*8,0,6.29);c.fill();
    }
    c.restore();
    for(const y of [98,325,537]){
      c.fillStyle="#a08a67";c.fillRect(30,y,28,6);
      c.fillStyle="#514432";c.fillRect(30,y,28,3);
    }
    return sheets[n]=sheet.toDataURL("image/jpeg",.84);
  }
  // Registration marks in the second ink pass point to the part under test.
  const annotations=[
    [66,61,"FIELD"],[46,39,"CRT"],[53,47,"HUB"],[55,58,"AXIS"],[26,60,"06"]
  ];
  function illustration(){
    if(page===5)return `<table><thead><tr><th>BED</th><th>RATE</th><th>ROOM</th></tr></thead>
      <tbody>${[1,2,3,4].map(()=>"<tr><td>CH 03</td><td>072</td><td>EMPTY</td></tr>").join("")}</tbody></table>`;
    const [x,y,label]=annotations[page];
    const end=x>50?94:6;
    return `<div class="plate"><img alt="${pages[page][3]}" src="${manualPlates[page]}">
      <svg viewBox="0 0 100 75" aria-hidden="true">
        <path d="M${x} ${y*.75} L${end} 15 V10" stroke="#9c301b" fill="none" stroke-width=".55"/>
        <circle cx="${x}" cy="${y*.75}" r="1.4" fill="#a7321b"/>
        <text x="${end}" y="8" text-anchor="${end>50?"end":"start"}" fill="#93270e" font-size="5" font-family="Service Mono">${label}</text>
      </svg></div>`;
  }
  let page=0;
  function show(n){
    page=clamp(n,0,pages.length-1);
    const [title,copy,note,figure]=pages[page];
    paper.style.setProperty("--stock",`url(${paperStock(page)})`);
    paper.innerHTML=`<header><b>INSTRUMENT SERVICES</b><span>MC–04 / REV. 6</span></header>
      <section><figure>${illustration()}<figcaption>FIG. ${figure}</figcaption></figure>
      <div><small>OPERATOR’S MANUAL &nbsp; / &nbsp; 0${page+1}</small><h2>${title}</h2>
      <p>${copy}</p><aside>${note}</aside></div></section>
      <footer><span>EAST TELEMETRY &nbsp; / &nbsp; FILE 02</span><b>${page===5?"REVISED":"CONTROL COPY"}</b><span>APR 1996</span></footer>`;
    paper.scrollTop=0;
    book.querySelector("nav span").textContent="0"+(page+1)+" / 0"+pages.length;
    back.disabled=!page;
    next.disabled=page===pages.length-1;
  }
  back.onclick=()=>show(page-1);
  next.onclick=()=>show(page+1);
  $("#fileManual").onclick=()=>book.close();
  book.onclose=()=>{game.terminal=false;release()};
  book.onkeydown=e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();
      show(page+(e.key==="ArrowRight"?1:-1));
    }
    if(e.code==="KeyE"&&!e.repeat)book.close();
    e.stopPropagation();
  };
  return ()=>{
    release();
    game.velocity.setAll(0);
    game.terminal=true;
    $("#use").hidden=true;
    show(0);
    book.showModal();
  };
})();
