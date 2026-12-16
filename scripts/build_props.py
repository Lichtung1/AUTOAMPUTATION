"""Run with blender -b --factory-startup -noaudio --python-exit-code 1 -P scripts/build_props.py"""
import json, random, struct, tempfile, zlib
from pathlib import Path
from math import sin, cos, tau
import bpy, bmesh
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'models/props'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
# West room's Steel and Conduit repeat every 1.35 metres. Zinc and Iron
# use the same repeat with twice the samples.
REPEAT = 1.35
palette = dict(steel='676f70', zinc='abb1ac', iron='383e41', shadow='1f2427',
               sage='687a73', red='a33930', ochre='cb8e39', brass='ad8153',
               ivory='d8cdae', vinyl='344343', paper='c8be98', blue='455d6b',
               glass='89b7bc', diagram='d4cba9')
materials = {}
images = {}

def chunk(tag, data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def texture(key):
    n = 256 if key in ('zinc','iron') else 128
    rng = random.Random(key)
    base = bytes.fromhex(palette[key])
    marks = {}
    if key == 'diagram':
        # Schematic in the top left 44 x 54 pixels.
        def rect(x,y,w,h,c=(64,75,73)):
            for i in range(x,x+w):
                for j in range(y,y+h):
                    marks[i,j] = c
        rect(2,2,40,4,(148,66,41))
        rect(4,9,36,1)
        for x in (8,21,34):
            rect(x,9,1,26)
            for y in (13,26):
                rect(x-3,y,7,6)
                rect(x-2,y+1,5,4,base)
            rect(x-2,21,5,2,(157,77,46))
        rect(4,35,36,1)
        for y in range(39,52,3):
            rect(3,y,rng.randrange(14,26),1)
            rect(32,y,9,1)
    elif key in ('steel','sage','red','ochre','blue','iron','zinc'):
        for _ in range(n*n//115):
            x,y = rng.randrange(n),rng.randrange(n)
            for i in range(rng.randrange(1,7)):
                marks[x%n,y%n] = rng.choice([(114,74,48),(92,66,51),(157,144,119)])
                x += rng.choice([-1,0,1])
                y += rng.randrange(2)
    raw = bytearray()
    for y in range(n):
        raw.append(0)
        for x in range(n):
            d = rng.gauss(0,5)+3*sin(tau*x*9/n)+4*cos(tau*(x+2*y)/n)+2*((x+y)%2)
            raw.extend(max(0,min(255,6*round((c+d)/6))) for c in marks.get((x,y),base))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))
            +chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b''))

def material(key):
    if key not in materials:
        images[key] = texture(key)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/(key+'.png')
            path.write_bytes(images[key])
            img = bpy.data.images.load(str(path))
            img.pack()
            img.filepath = '//'+path.name
        mat = bpy.data.materials.new(key)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        tex = nodes.new('ShaderNodeTexImage')
        tex.location = (-600,300)
        tex.image = img
        tex.interpolation = 'Closest'
        bs = nodes.get('Principled BSDF')
        mat.node_tree.links.new(tex.outputs[0],bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = .72
        if key == 'glass':
            bs.inputs['Alpha'].default_value = .25
            mat.blend_method = 'BLEND'
        materials[key] = mat
    return materials[key]

kit = []
def start(name):
    global group
    group = bpy.data.collections.new('prop_'+name)
    bpy.context.scene.collection.children.link(group)
    kit.append(group)

def part(bm,key,center,bevel,rotation=None):
    if bevel:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=1,affect='EDGES')
    if rotation is not None:
        bm.transform(rotation.to_4x4())
    bm.normal_update()
    uv = bm.loops.layers.uv.new()
    for face in bm.faces:
        n = face.normal
        u = Vector((0,0,1) if abs(n.z)<.99 else (0,1,0)).cross(n).normalized()
        v = n.cross(u)
        for loop in face.loops:
            p = loop.vert.co + Vector(center)
            coord = (p.dot(u)/REPEAT,p.dot(v)/REPEAT)
            if key == 'diagram' and n.y < -.99:
                coord = ((loop.vert.co.x+.232)/REPEAT,1+(loop.vert.co.z-.285)/REPEAT)
            loop[uv].uv = coord
    mesh = bpy.data.meshes.new(key)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(key))
    obj = bpy.data.objects.new(key,mesh)
    group.objects.link(obj)
    obj.location = center

def box(k,x,y,z,w,d,h,b=.025,tilt=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(w,d,h),verts=list(bm.verts))
    part(bm,k,(x,y,z),min(b,.28*min(w,d,h)),Matrix.Rotation(tilt,3,'X'))

def cyl(k,x,y,z,r,h,axis='Z',sides=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=sides,radius1=r,radius2=r,depth=h)
    rot = {'X':Matrix.Rotation(tau/4,3,'Y'),'Y':Matrix.Rotation(tau/4,3,'X')}
    part(bm,k,(x,y,z),min(.02,r*.18,h*.22),rot.get(axis))

def bolt(x,y,z):
    cyl('zinc',x,y,z,.017,.018,'Y',6)

def label(x,y,z):
    box('zinc',x,y,z,.164,.016,.067)
    box('paper',x,y-.01,z,.14,.008,.048)
    box('iron',x-.014,y-.015,z,.082,.003,.009)

def handle(x,y,z):
    for s in (-1,1):
        box('iron',x+s*.089,y,z,.036,.074,.055)
    box('zinc',x,y-.039,z,.218,.038,.04)

start('conduit_box')
for x in (-.21,0,.21):
    cyl('steel',x,-.079,1.6,.039,3.2)
    for z in (.23,1.02,1.98,2.99):
        box('iron',x,-.025,z,.15,.05,.066)
        cyl('zinc',x,-.079,z,.049,.054)
    for z in (1.13,1.87):
        cyl('iron',x,-.079,z,.064,.09,'Z',8)
box('iron',0,-.12,1.5,.76,.24,.68)
box('steel',0,-.26,1.5,.74,.06,.65)
for x in (-.32,.32):
    for z in (1.23,1.77):
        bolt(x,-.295,z)
label(0,-.294,1.62)
for i in range(4):
    box('iron',0,-.296,1.32+i*.044,.29,.02,.022)

start('utility_rack')
for x in (-.68,.68):
    for y in (-.25,.25):
        box('iron',x,y,.88,.079,.079,1.76)
        box('steel',x,y,.022,.132,.13,.044)
for z in (.16,.86,1.56):
    box('steel',0,0,z,1.46,.58,.084)
    box('zinc',0,-.293,z+.025,1.34,.012,.013)
    for x in (-.68,.68):
        bolt(x,-.3,z)
for x in (-.48,-.32,-.16,0):
    cyl('ivory',x,0,1.777,.066,.31)
    for z in (1.64,1.914):
        cyl('brass',x,0,z,.073,.076)
    for z in (1.72,1.78,1.84):
        cyl('ivory',x,0,z,.078,.026)
# Cable drum on its side
for y in (-.19,.19):
    cyl('ochre',-.27,y,.457,.255,.046,'Y',20)
    cyl('iron',-.27,y*1.12,.457,.083,.038,'Y')
for i in range(9):
    cyl('shadow',-.27,(i-4)*.037,.457,.215,.043,'Y',20)
box('iron',.15,0,.927,.87,.46,.05)
for s in (-1,1):
    box('steel',.15+s*.415,0,1.077,.04,.46,.34)
    box('steel',.15,s*.212,1.077,.82,.036,.34)
    box('zinc',.15,s*.212,1.235,.87,.055,.036)
handle(.15,-.25,1.09)

start('lockout_cabinet')
box('iron',0,-.085,.52,.84,.17,1.04)
box('sage',0,-.192,.52,.81,.056,1.01)
box('iron',-.04,-.224,.59,.502,.018,.61)
box('diagram',-.04,-.236,.59,.464,.009,.57,0)
for z in (.18,.84):
    cyl('zinc',-.398,-.21,z,.031,.135)
box('iron',.31,-.236,.47,.104,.048,.294)
cyl('zinc',.31,-.282,.55,.052,.07,'Y')
box('ochre',.31,-.33,.46,.068,.065,.245)
label(-.04,-.229,.157)

start('shutoff_box')
box('red',0,-.103,.39,.62,.206,.78)
box('iron',0,-.211,.39,.526,.018,.674)
for s in (-1,1):
    box('red',s*.274,-.279,.39,.076,.16,.76)
    box('red',0,-.279,.39+s*.338,.51,.16,.089)
box('ochre',0,-.244,.4,.28,.052,.36)
cyl('shadow',0,-.285,.44,.094,.067,'Y')
box('red',0,-.32,.373,.063,.043,.18)
box('red',0,-.321,.3,.203,.05,.061)
box('glass',0,-.348,.39,.48,.009,.602,0)
label(0,-.363,.728)

start('battery_bank')
box('iron',0,0,.065,1.27,.68,.13)
box('steel',0,0,.334,1.13,.603,.49,.036)
box('shadow',0,0,.574,1.15,.61,.038)
box('sage',0,0,.632,1.19,.65,.094)
for s in (-1,1):
    for y in (-.25,.25):
        cyl('zinc',s*.601,y,.14,.028,.03,'Z',6)
    box('iron',s*.39,0,.387,.076,.641,.59)
    for y in (-.14,.14):
        x = s*.248
        cyl('red' if s==1 else 'shadow',x,y,.718,.081,.08)
        cyl('brass',x,y,.791,.046,.08,'Z',6)
    box('brass',s*.248,0,.778,.082,.314,.023)
label(0,-.31,.416)
handle(0,-.325,.277)

start('filing_cabinet')
box('iron',0,0,.04,.547,.682,.08)
box('sage',0,0,.825,.61,.74,1.51,.032)
box('shadow',0,-.37,.824,.56,.025,1.438)
for i in range(4):
    z = .295+i*.352
    y = -.398-(.151 if i==2 else 0)
    if i==2:
        for s in (-1,1):
            box('steel',s*.249,-.45,z-.034,.028,.19,.243)
        box('iron',0,-.45,z-.15,.51,.18,.023)
        for j in range(5):
            box('paper',0,-.403-j*.027,z-.017,.446,.016,.25-j*.007)
    box('sage',0,y,z,.546,.061,.337)
    label(0,y-.037,z+.071)
    handle(0,y-.055,z-.05)
    if i==3:
        cyl('zinc',.206,y-.04,z+.078,.025,.023,'Y')

start('operator_chair')
for i in range(5):
    a = tau*i/5
    x,y = .313*sin(a),.313*cos(a)
    cyl('shadow',x,y,.054,.054,.065,'X')
    wheel = group.objects[-1]
    wheel.location.z = -min(v.co.z for v in wheel.data.vertices)
    box('steel',x,y,.118,.078,.078,.074)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(.073,.335,.067),verts=list(bm.verts))
    part(bm,'iron',(x/2,y/2,.161),.02,Matrix.Rotation(-a,3,'Z'))
cyl('iron',0,0,.258,.078,.25)
cyl('zinc',0,0,.398,.042,.149)
box('iron',0,0,.457,.497,.467,.075)
box('vinyl',0,0,.531,.535,.505,.12,.04)
box('steel',0,.244,.619,.098,.061,.402,.02,-.12)
box('iron',0,.263,.836,.472,.074,.337,.034,-.12)
box('vinyl',0,.205,.844,.493,.115,.35,.04,-.12)
cyl('zinc',.242,0,.42,.015,.244,'X')
box('shadow',.36,0,.421,.105,.057,.047)

start('tape_crate')
for x in (-.48,.48):
    box('iron',x,0,.05,.134,.574,.1)
box('steel',0,0,.13,1.24,.631,.088)
for s in (-1,1):
    box('blue',s*.588,0,.39,.062,.625,.516)
    box('zinc',s*.588,0,.638,.084,.65,.045)
box('blue',0,.286,.37,1.16,.056,.47)
box('blue',0,-.29,.26,1.18,.054,.216)
box('zinc',0,-.29,.365,1.19,.069,.032)
handle(0,-.345,.261)
box('iron',.016,0,.373,.03,.56,.425)
for y in (-.146,.098):
    cyl('shadow',-.272,y,.435,.239,.14,'Y',24)
    for side in (-1,1):
        face = y+side*.08
        cyl('zinc',-.272,face,.435,.261,.022,'Y',24)
        cyl('iron',-.272,face+side*.012,.435,.082,.02,'Y')
        cyl('brass',-.272,face+side*.022,.435,.037,.014,'Y')
        for i in range(6):
            a = tau*i/6
            cyl('shadow',-.272+.167*sin(a),face+side*.012,.435+.167*cos(a),.056,.006,'Y')
for i,k in enumerate(('sage','red','iron','ochre','blue')):
    x = .086+i*.104
    box('paper',x,0,.418,.083,.41,.486)
    for s in (-1,1):
        box(k,x+s*.045,0,.429,.01,.451,.51)
    box(k,x,-.222,.429,.099,.028,.511)
    box('ivory',x,-.239,.57,.071,.009,.132)
    cyl('shadow',x,-.24,.427,.019,.012,'Y')

# Write a single Y-up mesh per module without depending on the optional
# Blender glTF add-on. Keep separate editable pieces in the source.
def yup(v):
    return (v.x,v.z,-v.y)

def export(collection):
    name = collection.name
    primitives = []
    doc = dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],
               nodes=[dict(name=name,mesh=0)],meshes=[dict(name=name,primitives=primitives)],
               materials=[],textures=[],images=[],samplers=[dict(magFilter=9728,minFilter=9728)],
               accessors=[],bufferViews=[])
    buf = bytearray()

    def view(data):
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
        buf.extend(data)
        buf.extend(bytes(-len(buf)%4))
        return len(doc['bufferViews'])-1

    def attribute(rows):
        dim = len(rows[0])
        data = b''.join(struct.pack('<%df'%dim,*row) for row in rows)
        doc['accessors'].append(dict(bufferView=view(data),componentType=5126,
            type='VEC%d'%dim,count=len(rows),min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows)))))
        return len(doc['accessors'])-1

    batches = {}
    for obj in collection.objects:
        batches.setdefault(obj.active_material.name,[]).append(obj)
    for i,(key,objects) in enumerate(batches.items()):
        doc['images'].append(dict(bufferView=view(images[key]),mimeType='image/png'))
        doc['textures'].append(dict(source=i,sampler=0))
        pbr = dict(baseColorTexture=dict(index=i),metallicFactor=0,roughnessFactor=.72)
        mat = dict(name=key,pbrMetallicRoughness=pbr)
        if key=='glass':
            mat.update(alphaMode='BLEND')
            pbr['baseColorFactor']=[1,1,1,.25]
        doc['materials'].append(mat)
        vertices,indices = {},[]
        for obj in objects:
            mesh = obj.data
            mesh.calc_loop_triangles()
            uv = mesh.uv_layers.active.data
            for tri in mesh.loop_triangles:
                for j in tri.loops:
                    p = mesh.vertices[mesh.loops[j].vertex_index].co+obj.location
                    u,v = uv[j].uv
                    vert = (yup(p),yup(tri.normal),(u,1-v))
                    indices.append(vertices.setdefault(vert,len(vertices)))
        attrs = dict(zip(('POSITION','NORMAL','TEXCOORD_0'),map(attribute,zip(*vertices))))
        data = struct.pack('<%dH'%len(indices),*indices)
        doc['accessors'].append(dict(bufferView=view(data),componentType=5123,type='SCALAR',count=len(indices)))
        primitives.append(dict(attributes=attrs,indices=len(doc['accessors'])-1,material=i))
    doc['buffers']=[dict(byteLength=len(buf))]
    header = json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
    header += b' '*(-len(header)%4)
    path = OUT/(name+'.glb')
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(buf),len(header),b'JSON')
                     +header+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
    verify(path)

def verify(path):
    blob = path.read_bytes()
    magic,version,size,n,tag = struct.unpack_from('<4sIII4s',blob)
    assert (magic,version,size,tag)==(b'glTF',2,len(blob),b'JSON')
    doc = json.loads(blob[20:20+n])
    buf = blob[28+n:]
    assert struct.unpack_from('<I4s',blob,20+n)==(len(buf),b'BIN\0')
    assert len(buf)==doc['buffers'][0]['byteLength']
    def read(item):
        v = doc['bufferViews'][item['bufferView']]
        offset = v['byteOffset']
        assert offset%4==0 and offset+v['byteLength']<=len(buf)
        return buf[offset:offset+v['byteLength']]
    def values(index,fmt):
        acc = doc['accessors'][index]
        rows = list(struct.iter_unpack('<'+fmt,read(acc)))
        assert len(rows)==acc['count']
        return rows
    floor,top,count = 100,-100,0
    for prim in doc['meshes'][0]['primitives']:
        mat = doc['materials'][prim['material']]
        tex = doc['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]
        assert doc['samplers'][tex['sampler']]==dict(magFilter=9728,minFilter=9728)
        png = read(doc['images'][tex['source']])
        width = 256 if mat['name'] in ('iron','zinc') else 128
        assert struct.unpack_from('>II',png,16)==(width,width)
        attrs = prim['attributes']
        pos = list(map(Vector,values(attrs['POSITION'],'3f')))
        uv = list(map(Vector,values(attrs['TEXCOORD_0'],'2f')))
        normals = list(map(Vector,values(attrs['NORMAL'],'3f')))
        assert len(pos)==len(normals)==len(uv)
        floor = min(floor,min(p.y for p in pos))
        top = max(top,max(p.y for p in pos))
        idx = [i for i, in values(prim['indices'],'H')]
        for j in range(0,len(idx),3):
            a,b,c = idx[j:j+3]
            cross = (pos[b]-pos[a]).cross(pos[c]-pos[a])
            assert cross.length>0 and cross.normalized().dot(normals[a])>.999
            for s,t in ((a,b),(b,c),(c,a)):
                assert abs((pos[s]-pos[t]).length-REPEAT*(uv[s]-uv[t]).length)<.000002
            count += 1
    assert abs(floor)<1e-6,(path,floor)
    print(f'Checked {path.name}: {count} triangles, {top:.3f} m tall')

for i,collection in enumerate(kit):
    export(collection)
    # Display spacing only. Each collection instances around its own base.
    offset = Vector(((i%4-1.5)*2, (i//4)*-2, 0))
    collection.instance_offset = offset
    for obj in collection.objects:
        obj.location += offset
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender/props_kit.blend'))
