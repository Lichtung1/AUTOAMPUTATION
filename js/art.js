const surfaces=Object.keys(ASSETS.data.palette);
// UV coordinates are in the top-left origin of the exported, unflipped atlas.
const blocks=B.VertexData.CreateBox({size:1});
function batch(g,sheet=surfaces){
  const positions=[],normals=[],uvs=[],indices=[],colors=[];
  function uv(name,u,v){
    if(sheet===null){uvs.push(u,v);return}
    const n=sheet.indexOf(name);
    if(n<0)throw Error("Unknown surface "+name);
    const side=sheet===surfaces?8:4,tile=256,size=side*tile;
    uvs.push(((n%side)*tile+1+u*(tile-2))/size,(Math.floor(n/side)*tile+1+v*(tile-2))/size);
  }
  function vertex(x,y,z,nx,ny,nz,c){
    positions.push(x,y,z);
    normals.push(nx,ny,nz);
    colors.push(c,c,c,1);
  }
  // Optional front and top patches. Tilt about X for control faces and seats.
  function box(tile,x,y,z,w,h,d,front=tile,top=tile,angle=0){
    const first=positions.length/3,C=Math.cos(angle),S=Math.sin(angle);
    for(let i=0;i<blocks.positions.length;i+=3){
      const a=blocks.positions[i],b=blocks.positions[i+1],c=blocks.positions[i+2];
      const nx=blocks.normals[i],ny=blocks.normals[i+1],nz=blocks.normals[i+2];
      vertex(x+a*w,y+b*h*C-c*d*S,z+c*d*C+b*h*S,nx,ny*C-nz*S,nz*C+ny*S,.88+b*.24);
      uv(ny>0?top:nz<0?front:tile,.5+(nx?c*nx:a),.5-(ny?c:b));
    }
    for(const i of blocks.indices)indices.push(first+i);
  }
  // Polygonal cross sections. Each ring is height, width, depth and fore/aft offset.
  function form(tile,x,z,rings,sides=6,cap=tile,face=tile){
    const point=(r,i)=>{
      const angle=(i-.5)*2*Math.PI/sides;
      return new V(x+Math.sin(angle)*r[1]/2,r[0],z+(r[3]||0)-Math.cos(angle)*r[2]/2);
    };
    for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
      const a=point(rings[j-1],i),b=point(rings[j-1],i+1),c=point(rings[j],i+1),d=point(rings[j],i);
      const n=V.Cross(d.subtract(a),b.subtract(a)).normalize(),k=positions.length/3;
      for(const [l,p] of [a,b,c,d].entries()){
        vertex(p.x,p.y,p.z,n.x,n.y,n.z,l<2 ? .78:1);
        const front=face!==tile&&(i===0||i===1||i===sides-1);
        const u=+(l===1||l===2);
        const row=j-1+ +(l>=2);
        uv(front?face:tile,front?((i===sides-1?0:i+1)+u)/3:u,1-row/(rings.length-1));
      }
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    for(const high of [false,true]){
      const r=rings[high?rings.length-1:0],k=positions.length/3;
      for(let i=0;i<sides;i++){
        const p=point(r,i);
        vertex(p.x,p.y,p.z,0,high?1:-1,0,high?1:.6);
        uv(cap,.5+(p.x-x)/r[1],.5-(p.z-z-(r[3]||0))/r[2]);
      }
      for(let i=2;i<sides;i++)indices.push(k,k+i-(high?1:0),k+i-(high?0:1));
    }
  }
  function finish(name,x=0,y=0,z=0,ink="shell"){
    const mesh=new B.Mesh(name,g.scene),v=new B.VertexData();
    Object.assign(v,{positions,normals,indices,uvs,colors});
    v.applyToMesh(mesh);
    mesh.material=g.inks[ink];
    mesh.position.set(x,y,z);
    mesh.computeWorldMatrix(true);
    return mesh;
  }
  return {box,form,finish,data:{positions,normals,uvs,indices,colors}};
}
