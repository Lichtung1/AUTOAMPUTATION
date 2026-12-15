"""Export the open hospital. Blender X/Y/Z = east/north/height in metres."""
import bpy, json, struct
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
if Path(bpy.data.filepath).name!='world.blend':
    raise RuntimeError('Open blender/world.blend first')
for folder in ['models','data']:
    (root/folder).mkdir(exist_ok=True)
graph=bpy.context.evaluated_depsgraph_get()
site=dict(bounds={},tiers=json.loads(bpy.context.scene.get('tiers','[]')),parts={},walk=[],solid=[],ramp=[],light=[],screen=[],sign=[],speaker=[])
def padded(raw,pad=b'\0'):
    return raw+pad*(-len(raw)%4)
def write(name,groups):
    buf=bytearray()
    doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],
             accessors=[],bufferViews=[],buffers=[])
    def add(values,dims,kind='f'):
        start=len(buf)
        buf.extend(struct.pack('<'+str(len(values))+kind,*values))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=len(buf)-start))
        acc=dict(bufferView=len(doc['bufferViews'])-1,componentType=5126 if kind=='f' else 5125,
                 count=len(values)//dims,type={1:'SCALAR',2:'VEC2',3:'VEC3'}[dims])
        if dims==3:
            for key,f in [('min',min),('max',max)]:
                acc[key]=[f(values[i::3]) for i in range(3)]
        doc['accessors'].append(acc)
        return len(doc['accessors'])-1
    for finish,(p,n,uv,indices) in sorted(groups.items()):
        # Collapse only exact vertex matches. UV seams and hard edges stay split.
        unique={}
        remap=[]
        for i in range(len(p)//3):
            vertex=tuple(p[3*i:3*i+3]+n[3*i:3*i+3]+uv[2*i:2*i+2])
            remap.append(unique.setdefault(vertex,len(unique)))
        indices=[remap[i] for i in indices]
        p=[v for row in unique for v in row[:3]]
        n=[v for row in unique for v in row[3:6]]
        uv=[v for row in unique for v in row[6:]]
        label=name+'_'+finish
        attrs=dict(POSITION=add(p,3),NORMAL=add(n,3),TEXCOORD_0=add(uv,2))
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=label,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=label,primitives=[dict(attributes=attrs,indices=add(indices,1,'I'))]))
    doc['buffers'].append(dict(byteLength=len(buf)))
    raw=padded(json.dumps(doc,separators=(',',':')).encode(),b' ')
    out=struct.pack('<4s4I',b'glTF',2,28+len(raw)+len(buf),len(raw),0x4e4f534a)+raw+struct.pack('<I4s',len(buf),b'BIN\0')+buf
    path='models/w_'+name+'.glb'
    (root/path).write_bytes(out)
    site['parts'][path]=sorted({k.split('_')[-1] for k in groups})
    print(path,len(out))

for collection in sorted(bpy.context.scene.collection.children,key=lambda c:c.name):
    if collection.name != "approach": continue
    groups={}
    offsets={k:len(site[k]) for k in ("solid","ramp","walk")}
    for src in sorted(collection.all_objects,key=lambda o:o.name):
        ob=src.evaluated_get(graph)
        M=ob.matrix_world
        tag=src.get('role','')
        if ob.type=='EMPTY':
            x,y,z=M.translation
            site[tag].append([x,z,y,src.get('feed',''),M.to_euler().z])
            continue
        if ob.type!='MESH': continue
        corners=[M@Vector(v) for v in ob.bound_box]
        lo,hi=([f(v[i] for v in corners) for i in range(3)] for f in (min,max))
        if tag: site[tag].append([round(v,4) for v in lo+hi])
        if src.get('proxy'): continue
        mesh=ob.to_mesh()
        mesh.calc_loop_triangles()
        # 4.0 leaves loop.normal zero until split normals are computed.
        # 4.1+ calculates the corner collection on access.
        if hasattr(mesh,'calc_normals_split'):
            mesh.calc_normals_split()
        corners=getattr(mesh,'corner_normals',None)
        nm=M.to_3x3().inverted().transposed()
        mapping=mesh.uv_layers.active
        lookup={}
        for tri in mesh.loop_triangles:
            finish=mesh.materials[tri.material_index].name
            if finish not in ('lamp','amber','clear','moon','port','beacon') and not (root/'textures'/(finish+'_albedo.png')).exists():
                raise ValueError('Missing finish '+finish)
            batch=f"page{src['page']}_{finish}" if 'page' in src else finish
            if src.get("section"): batch=src["section"]+"_"+finish
            if src.get("motion"): batch=src["motion"]+"_"+finish
            p,n,uv,indices=groups.setdefault(batch,([],[],[],[]))
            for i in (reversed(tri.loops) if M.determinant()<0 else tri.loops):
                key=(finish,i)
                if key not in lookup:
                    lookup[key]=len(p)//3
                    loop=mesh.loops[i]
                    x,y,z=M@mesh.vertices[loop.vertex_index].co
                    normal=corners[i].vector if corners is not None else loop.normal
                    unit=(nm@normal).normalized()
                    if not .999 < unit.length < 1.001:
                        raise ValueError(f'Invalid corner normal in {src.name}, face {tri.polygon_index}')
                    a,b,c=unit
                    u,v=mapping.data[i].uv if mapping else (x+y,z)
                    p.extend((x,z,-y)); n.extend((a,c,-b)); uv.extend((u,1-v))
                indices.append(lookup[key])
        ob.to_mesh_clear()
    site["bounds"][collection.name]={k:[v,len(site[k])] for k,v in offsets.items()}
    if groups: write(collection.name,groups)
(root/'data/world.json').write_text(json.dumps(site,indent=1)+'\n')
