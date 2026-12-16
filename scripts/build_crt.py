"""Build the standalone service monitor in metres. Blender front is -Y."""
from pathlib import Path
from math import exp, hypot
from random import Random
import subprocess
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(42)

# A single printed face occupies rows 0..222. The last strip wraps the shell.
def atlas():
    pixels=bytearray(256*256*3)
    def rect(x,y,w,h,rgb):
        for j in range(y,y+h):
            start=3*(256*j+x)
            pixels[start:start+3*w]=bytes(rgb)*w
    ink=(23,27,28)
    trim=(159,161,151)
    shadow=(47,51,51)
    body=(97,101,99)
    def panel(x,y,w,h,fill):
        rect(x,y,w,h,trim)
        rect(x,y,w-1,h-1,ink)
        rect(x+2,y+2,w-4,h-4,fill)
    rect(0,0,256,256,body)
    panel(3,3,250,193,(133,136,128))
    panel(11,6,234,186,shadow)
    panel(15,9,226,180,(68,72,71))
    rect(19,13,218,172,ink)
    rect(20,182,216,2,(56,61,61))
    for x in (7,248):
        for y in (10,188):
            rect(x-2,y-2,5,5,shadow)
            rect(x-1,y-1,3,3,trim)
            rect(x-1,y,3,1,ink)
    panel(4,197,248,24,shadow)
    for x in range(10,76,4):
        rect(x,202,2,14,body)
        rect(x,202,2,13,ink)
    for x in (91,114,137):
        for j in range(-9,10):
            for i in range(-9,10):
                r=hypot(i,j)
                if r>9: continue
                v=19 if r>8 else (133 if r>6 else 70)-3*(i+j)
                rect(x+i,209+j,1,1,(v,v+3,v+2))
        rect(x-1,202,2,5,(228,215,176))
    for x in (157,172,187,202):
        panel(x,205,13,11,(176,172,155))
        rect(x+2,205,9,2,(220,217,193))
        rect(x+2,201,7,1,trim)
    panel(219,201,16,16,body)
    rect(226,204,2,5,trim)
    panel(237,204,10,10,ink)
    rect(240,207,4,4,(48,102,62))
    # Pressed metal seam and grouped side/top ventilation slots.
    for x in (18,228):
        rect(x,223,2,33,ink)
        rect(x+2,223,1,33,trim)
    for x in range(42,212,6):
        if x in (96,156): continue
        rect(x,230,4,16,trim)
        rect(x,230,3,15,ink)
    for y in range(256):
        for x in range(256):
            edge=min(x,255-x,y,abs(y-222),255-y)
            v=rng.gauss(0,4)
            if edge<3 and rng.random()<.28: v+=rng.uniform(22,76)
            if rng.random()<.007: v-=32
            for k in range(3):
                a=(256*y+x)*3+k
                pixels[a]=max(0,min(255,int(pixels[a]+v)))
    return pixels

def png(raw):
    return subprocess.check_output(['convert','-size','256x256','-depth','8','rgb:-',
                                    '-strip','png24:-'],input=raw)

# One chamfered box. The glass remains a separate, unmodified mesh at Y=0.
case=bpy.data.materials.new('Printed graphite')
case.diffuse_color=(1,1,1,1)
black=bpy.data.materials.new('Gasket')
black.diffuse_color=(.012,.018,.019,1)
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,.4615,-.055))
housing=bpy.context.object
housing.name='Housing'
housing.dimensions=(1.08,.907,.94)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
housing.data.materials.append(case)
mod=housing.modifiers.new('Case edges','BEVEL')
mod.width=.012
mod.segments=1
bpy.ops.object.modifier_apply(modifier=mod.name)
m=housing.data
for face in m.polygons:
    for j in face.loop_indices:
        x,y,z=m.vertices[m.loops[j].vertex_index].co
        if face.normal.y<-.99:
            u,v=128+x*255/1.08,(.415-z)*223/.94
        else:
            u=1+(y-.008)*253/.907
            v=225+29*((.415-z)/.94 if abs(face.normal.x)>.9 else .5+x/1.08)
        m.uv_layers.active.data[j].uv=(u/256,1-v/256)

def relief(x,y):
    a = abs(x)
    def hill(cx,cy,w,h):
        return exp(-(((a-cx)/w)**2+((y-cy)/h)**2))
    def fade(t):
        t = min(1,max(0,t))
        return t*t*(3-2*t)
    mouth = hypot(x/.205,(y-.46)/.31)
    skull = .36*hill(0,-.29,.57,.61)+.24*hill(0,.38,.42,.52)
    brow = .27*hill(.235,-.39+.3*a,.19,.084)
    socket = .47*hill(.245,-.186,.15,.113)
    cheek = .29*hill(.373,.045,.116,.19)
    nose = .32*hill(0,-.12,.083,.27)+.31*hill(0,.06,.116,.08)-.19*hill(.072,.102,.035,.034)
    lips = .265*exp(-((mouth-1)/.21)**2)-.44*exp(-mouth**4*3)
    return .245*max(0,skull+brow-socket+cheek+nose+lips+.13*hill(0,.81,.21,.09))*fade((1-a)*5)*fade((1-abs(y))*6)

n = 36
uv = [(i/n,j/n) for j in range(n+1) for i in range(n+1)]
verts = [((u-.5)*.884,0,(v-.5)*.663) for u,v in uv]
faces = [(k,k+1,k+n+2,k+n+1) for j in range(n) for i in range(n) for k in [j*(n+1)+i]]
mesh = bpy.data.meshes.new("CRTScreen")
mesh.from_pydata(verts,[],faces)
layer = mesh.uv_layers.new()
for loop in mesh.loops:
    layer.data[loop.index].uv = uv[loop.vertex_index]
for poly in mesh.polygons:
    poly.use_smooth = False
screen = bpy.data.objects.new(mesh.name, mesh)
bpy.context.collection.objects.link(screen)
mesh.materials.append(black)
screen.shape_key_add(name="Basis")
key = screen.shape_key_add(name="VideodromeBulge")
for point,(u,v) in zip(key.data,uv):
    point.co.y = -relief(2*u-1,1-2*v)
path = Path(__file__).resolve().parents[1]/"models/crt_monitor.glb"

# Like export_world.py, write GLB directly on Blender builds without NumPy.
import json, struct
doc = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[])],
           nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[])
buf = bytearray()

def view(raw):
    doc["bufferViews"].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw)))
    buf.extend(raw + bytes(-len(raw)%4))
    return len(doc["bufferViews"])-1

def attribute(rows):
    dims = len(rows[0])
    raw = struct.pack('<%df'%(dims*len(rows)), *(v for row in rows for v in row))
    doc["accessors"].append(dict(bufferView=view(raw),componentType=5126,
        count=len(rows),type='VEC'+str(dims),min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows)))))
    return len(doc["accessors"])-1

# Only these four-by-four lens texels respond to bus power.
mask=bytearray(256*256*3)
for y in range(207,211):
    start=3*(256*y+240)
    mask[start:start+12]=bytes([255])*12
doc['images']=[dict(bufferView=view(png(raw)),mimeType='image/png') for raw in (atlas(),mask)]
doc['textures']=[dict(source=i,sampler=0) for i in range(2)]
doc['samplers'] = [dict(magFilter=9728,minFilter=9728)]

def xyz(p):
    return (p.x,p.z,-p.y)

for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
    m = obj.data
    m.calc_loop_triangles()
    positions, normals, coords, delta, dn = [], [], [], [], []
    for tri in m.loop_triangles:
        if obj == screen:
            a,b,c = [key.data[i].co for i in tri.vertices]
            normal_delta = (b-a).cross(c-a).normalized()-tri.normal
        for loop in tri.loops:
            i = m.loops[loop].vertex_index
            p = m.vertices[i].co
            positions.append(xyz(p))
            normals.append(xyz(tri.normal))
            u,v = m.uv_layers.active.data[loop].uv
            coords.append((u,1-v))
            if obj == screen:
                delta.append(xyz(key.data[i].co-p))
                dn.append(xyz(normal_delta))
    idx = len(doc['nodes'])
    color = list(obj.active_material.diffuse_color)
    pbr = dict(baseColorFactor=color,metallicFactor=0,roughnessFactor=.84)
    if obj != screen:
        pbr['baseColorTexture'] = dict(index=0)
    doc['materials'].append(dict(name=obj.active_material.name,pbrMetallicRoughness=pbr))
    if obj == housing:
        doc['materials'][-1].update(emissiveTexture=dict(index=1),emissiveFactor=[.01,.04,.015])
    prim = dict(material=idx,attributes=dict(POSITION=attribute(positions),
                NORMAL=attribute(normals),TEXCOORD_0=attribute(coords)))
    entry = dict(name=obj.name,primitives=[prim])
    if obj == screen:
        prim['targets'] = [dict(POSITION=attribute(delta),NORMAL=attribute(dn))]
        entry.update(weights=[0],extras=dict(targetNames=[key.name]))
    doc['meshes'].append(entry)
    doc['nodes'].append(dict(name=obj.name,mesh=idx))
    doc['scenes'][0]['nodes'].append(idx)

doc['buffers'] = [dict(byteLength=len(buf))]
header = json.dumps(doc,separators=(',',':')).encode()
header += b' '*(-len(header)%4)
with path.open('wb') as out:
    out.write(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(buf),len(header),b'JSON'))
    out.write(header+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print('Exported',path)
