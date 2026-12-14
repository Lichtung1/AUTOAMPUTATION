// Model adapter. Return a feet-origin node facing -Z, metres, Y up.
// A replacement rig only needs to provide g.pose(phase, weight, jog, turn, time).
function visitor(g){
  const root=new B.TransformNode("visitor",g.scene);
  const torso=batch(g);
  // Long back, shallow chest, hem loose at the hips and a dipped neckline.
  torso.form("trouser",0,0,[[.855,.285,.179],[1,.292,.194]],6);
  torso.form("shirt",0,0,[
    [.931,.345,.226,.01],[1.02,.316,.203],[1.173,.279,.184],
    [1.356,.346,.214,-.016],[1.455,.398,.196,-.029],[1.528,.174,.146,-.052]
  ],6);
  torso.form("face",0,0,[[1.495,.104,.112,-.054],[1.629,.099,.113,-.099]],5);
  torso.form("collar",0,0,[[1.489,.211,.167,-.048],[1.552,.145,.153,-.07]],6);
  torso.form("face",0,0,[
    [1.583,.084,.106,-.158],[1.634,.144,.18,-.12],[1.716,.166,.198,-.11],[1.773,.144,.159,-.096]
  ],6);
  torso.form("hair",0,0,[
    [1.628,.113,.078,-.043],[1.727,.176,.213,-.102],[1.797,.151,.184,-.089],[1.816,.076,.092,-.08]
  ],6);
  const body=torso.finish("overshirt",0,0,0,"person");
  const pelvis=new B.TransformNode("pelvis",g.scene);
  pelvis.parent=root;
  body.position.y=-.946;
  const chest=new B.TransformNode("chest",g.scene);
  chest.parent=pelvis;
  body.parent=chest;
  const limbs=[];
  for(const side of [-1,1]){
    const thigh=batch(g),shin=batch(g),arm=batch(g),lower=batch(g);
    thigh.form("trouser",0,0,[[-.463,.106,.125,-.021],[-.26,.134,.145,-.013],[.049,.158,.18]],5);
    shin.form("trouser",0,0,[
      [-.425,.115,.132,.019],[-.338,.094,.114,.025],[-.143,.12,.145,.037],[.028,.105,.118]
    ],5);
    const boot=batch(g);
    boot.form("shoe",0,0,[[-.078,.11,.271,-.063],[-.029,.112,.263,-.068],[.035,.092,.14,-.007]],6);
    arm.form("shirt",0,0,[[-.345,.097,.111,.038],[-.086,.119,.145],[.021,.094,.121,-.012]],5);
    lower.form("shirt",0,0,[[-.26,.078,.088,-.018],[-.114,.092,.105],[.025,.102,.11]],5);
    lower.form("face",0,0,[[-.422,.04,.063,-.056],[-.332,.061,.099,-.023],[-.239,.054,.071,-.011]],5);
    const hip=thigh.finish("thigh",side*.078,0,0,"person");
    const knee=shin.finish("shin",0,-.443,-.021,"person");
    const ankle=boot.finish("shoe",0,-.425,.019,"person");
    ankle.parent=knee;
    const shoulder=arm.finish("sleeve",side*.18,1.442,-.025,"person");
    const elbow=lower.finish("forearm",0,-.325,.038,"person");
    hip.parent=pelvis;
    knee.parent=hip;
    shoulder.parent=body;
    elbow.parent=shoulder;
    shoulder.rotation.z=side*.035;
    limbs.push({side,hip,knee,ankle,shoulder,elbow});
  }
  g.pose=(phase,weight,jog,turn,time)=>{
    const stride=Math.cos(phase)*weight,pass=Math.sin(phase);
    const idle=options.motion?1-weight:0;
    const breath=Math.sin(time*1.52)*idle;
    const sway=options.motion?pass*weight*.024+.011*Math.sin(time*.84)*idle:0;
    // Lower the hips on contact, rise as the free foot passes.
    const reach=stride*(.333+.052*jog);
    const drop=.868*(1-Math.cos(reach));
    pelvis.position.set(sway,.946-drop,0);
    pelvis.rotation.y=.084*stride;
    chest.rotation.y=-.193*stride;
    chest.rotation.x=-.029*weight-.148*jog+.008*breath;
    chest.rotation.z=options.motion ? .089*turn-sway*.51:0;
    chest.position.y=.006*breath;
    for(const {side,hip,knee,ankle,shoulder,elbow} of limbs){
      const swing=side*stride;
      const lift=Math.max(0,-side*pass)*weight;
      const bend=lift*(.63+.48*jog)+.108*weight*(1-pass*pass);
      hip.rotation.x=side*reach+bend*.54;
      hip.rotation.z=-sway;
      knee.rotation.x=-bend;
      // Unwind the shin on the support side, lift the toe in recovery.
      ankle.rotation.x=bend-hip.rotation.x+.115*lift;
      shoulder.rotation.x=-swing*(.245-.055*jog)-.115-.32*jog;
      elbow.rotation.x=.236+.78*jog+.084*swing;
    }
  };
  g.pose(0,0,0,0,0);
  return root;
}
