// Layer 2 shares the camera and print pass. Room coordinates run north from the exit.
function buildTriage(g){
  const scene=g.scene,bounds={walk:[[-7,0,-.3,7,16,0]],solid:[],ramp:[]};
  const room={step:data.rooms.exterior.step,acoustics:{hum:60,band:235,wet:.34}};
  const fog=new B.Color3(.022,.047,.055);
  const batches=new Map();
  function finish(key){
    const mat=g.inks[key].clone("Triage "+key);
    mat.emissiveColor.setAll(0);
    mat.maxSimultaneousLights=6;
    return mat;
  }
  const wall=finish("shear"),floor=finish("screed"),metal=finish("iron"),steel=finish("steel");
  const cable=finish("rubber");
  cable.diffuseColor.set(.18,.22,.23);
  function glow(name,red,green,blue){
    const mat=new B.StandardMaterial(name,scene);
    mat.disableLighting=true;
    mat.emissiveColor.set(red,green,blue);
    return mat;
  }
  const bus=glow("Guide bus",.14,.49,.51),alarm=glow("Interlock",1.25,.23,.05);
  function batch(mesh,mat){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(mesh);
  }
  // Use the same east/north/height convention as ground() for every solid.
  function box(mat,x,y,z,w,h,d,solid=false){
    const uv=(a,b)=>new B.Vector4(0,0,a/TEX.formwork,b/TEX.formwork);
    const front=uv(w,h),side=uv(d,h),top=uv(w,d);
    const mesh=B.MeshBuilder.CreateBox("form",{width:w,height:h,depth:d,
      faceUV:[front,front,side,side,top,top]},scene);
    mesh.position.set(x,y,z);
    batch(mesh,mat);
    if(solid)bounds.solid.push([x-w/2,z-d/2,y-h/2,x+w/2,z+d/2,y+h/2]);
  }
  function sign(text,x,y,z,width,height,reverse=false){
    const mat=glow(text,.74,1,.96);
    const tex=mat.emissiveTexture=new B.DynamicTexture(text,{width:256,height:64},scene,false,B.Texture.NEAREST_SAMPLINGMODE);
    const ctx=tex.getContext();
    ctx.fillStyle="#081418";ctx.fillRect(0,0,256,64);
    ctx.fillStyle="#9befea";ctx.font="bold 30px monospace";ctx.textAlign="center";
    ctx.fillText(text,128,43,242);
    tex.update();
    const panel=B.MeshBuilder.CreatePlane(text,{width,height},scene);
    panel.position.set(x,y,z);
    if(reverse)panel.rotation.y=Math.PI;
    batch(panel,mat);
  }

  box(floor,0,-.15,8,14,.3,16);
  box(wall,0,4.65,8,14,.3,16);
  for(const s of [-1,1]){
    box(wall,s*7.25,2.25,8,.5,4.5,16,true);
    for(let z=1;z<16;z+=2){
      box(wall,s*6.76,2.25,z,.48,4.5,.52,true);
      box(metal,s*6.5,1.1,z,.06,.13,.53,true);
    }
    // A pair of parallel traces splits into processor crosses at each junction.
    for(const dx of [-.055,.055])box(bus,s*3.6+dx,.009,8,.024,.016,14);
    for(const z of [2,6,10,14]){
      box(bus,s*3.6,.02,z,.54,.012,.1);
      box(bus,s*3.6,.02,z,.09,.014,.54);
    }
    box(bus,s*3.07,.009,2,1,.016,.035);
    box(bus,s*3.07,.009,14,1,.016,.035);
  }
  for(const z of [1,5,9,13,15])box(wall,0,4.24,z,13.6,.52,.52);
  for(const z of [0,16]){
    const inward=z===0?1:-1;
    box(wall,0,2.25,z-inward*.25,14,4.5,.5,true);
    for(const s of [-1,1]){
      box(wall,s*2.25,1.65,z+inward*.3,.65,3.3,.6,true);
      box(steel,s*.96,1.56,z+inward*.12,1.9,3.12,.24,true);
      for(const y of [.4,1.45,2.5])box(metal,s*.97,y,z+inward*.29,1.82,.14,.1,true);
      box(z?alarm:bus,s*1.8,1.65,z+inward*.26,.055,2.85,.034);
    }
    box(wall,0,3.51,z+inward*.3,5.15,.58,.6);
    sign(z?"04 / SEALED":"COURTYARD",0,3.5,z+inward*.61,2.24,.47,!z);
  }

  box(wall,0,.52,8,5,1.04,2,true);
  box(steel,0,1.09,8,5.26,.1,2.24,true);
  box(metal,0,2.94,8.24,5.2,.52,.5);
  sign("+ TRIAGE 01",0,2.94,7.97,2.35,.46);
  for(let i=-10;i<=10;i++)box(metal,i*.24,1.91,8.24,.052,1.54,.064);
  box(metal,0,1.85,8.24,5,.065,.08);
  box(metal,0,1.2,7.42,.6,.12,.5);
  box(steel,0,1.56,7.4,.83,.62,.76);
  box(cable,0,1.56,7,.77,.56,.07);
  sign("BUS >_ ",0,1.59,6.96,.66,.36);
  box(bus,.28,1.33,6.96,.06,.018,.01);
  for(const s of [-1,1]){
    const z=s<0?4:12;
    box(metal,s*6.75,1.23,z,.5,2.46,1.46,true);
    for(let i=0;i<5;i++){
      box(steel,s*6.46,1.18+i*.24,z,.08,.18,1.32,true);
      for(let j=0;j<6;j++)box(i===3?alarm:bus,s*6.411,1.18+i*.24,z-.49+j*.19,.02,.036,.09);
      const path=[];
      for(let j=0;j<=18;j++){
        const t=j/18;
        path.push(new V(s*(2.4+3.72*t),.054,8+(z-8)*t+.53*Math.sin(t*7)+.105*(i-2)));
      }
      const end=path.at(-1);
      path.push(new V(s*6.28,.2,end.z),new V(s*6.28,.75,end.z),new V(s*6.55,.87,end.z));
      batch(B.MeshBuilder.CreateTube("bus cable",{path,radius:.049,tessellation:6},scene),cable);
    }
  }
  const tubes=[],casters=[];
  for(const [x,z] of [[0,2.9],[0,6.3],[-4.6,9.8],[4.6,9.8],[0,13.9]]){
    const mat=glow("Fluorescent",1,1,1);
    box(metal,x,3.88,z,2.67,.15,.48);
    for(const dz of [-.13,.13])box(mat,x,3.76,z+dz,2.42,.084,.085);
    const origin=new V(x,3.53,z);
    const light=z===6.3
      ?new B.SpotLight("Intake",origin,new V(0,-1,.35).normalize(),2.45,1,scene)
      :new B.PointLight("Fluorescent",origin,scene);
    if(z===6.3){
      light.shadowMinZ=.12;
      light.shadowMaxZ=7;
      const shadows=new B.ShadowGenerator(512,light);
      shadows.bias=.0008;
      shadows.normalBias=.018;
      const map=shadows.getShadowMap();
      map.renderList=casters;
      map.refreshRate=0;
    }
    light.diffuse.set(.69,.92,1);
    light.range=6.8;
    light.includeOnlyWithLayerMask=2;
    light.setEnabled(false);
    tubes.push({light,mat});
  }
  // Merge static geometry by finish so ribs, conduit traces and bars share draws.
  for(const [mat,parts] of batches){
    const mesh=parts.length===1?parts[0]:B.Mesh.MergeMeshes(parts,true);
    mesh.name=mat.name;
    mesh.material=mat;
    mesh.layerMask=2;
    if(!mat.disableLighting){
      mesh.receiveShadows=true;
      casters.push(mesh);
    }
    mesh.isPickable=false;
    mesh.freezeWorldMatrix();
  }
  function pulse(time){
    tubes.forEach(({light,mat},i)=>{
      const t=(time+i*1.37)%6.8;
      const power=options.motion?(t<.07||t>.15&&t<.19?.28:.97+.03*Math.sin(51*t)):1;
      light.intensity=1.68*power;
      mat.emissiveColor.set(1.3*power,1.75*power,1.9*power);
    });
  }
  function activate(inside){
    for(const {light} of tubes)light.setEnabled(inside);
  }
  return {bounds,room,fog,pulse,activate};
}
