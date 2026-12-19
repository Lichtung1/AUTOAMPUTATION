"""Initial construction only. Rebuilding replaces manual Ward 04 edits."""
import bpy, sys
from pathlib import Path
from math import sin,pi
from mathutils import Matrix,Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from export_ward import save
import build as b

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
for name,color in dict(b.PALETTE,pilot=(1,.47,.11),leafcoat=(.35,.45,.39),pushplate=(.61,.54,.33),wall=(.23,.24,.21),rail=(.4,.45,.42),
        lino=(.1,.16,.16),glass=(.2,.35,.31),tile=(.24,.25,.21),
        fixture=(.9,1,.9),weak=(.6,.7,.6),curtains=(.08,.22,.16)).items():
    bpy.data.materials.new(name).diffuse_color=(*color,1)

def anchor(key,x,y,z):
    obj=bpy.data.objects.new(key,None)
    b.collection.objects.link(obj)
    obj.empty_display_size=.17
    obj.location=(x,z,y)
    obj['anchor']=key
    return obj

def linked(name):
    with bpy.data.libraries.load(str(HERE/'props'/(name+'.blend')),link=True) as (src,dst):
        dst.collections=src.collections
    return {c.name:c for c in dst.collections}

def instance(parent,c,side=0,offset=(0,0,0)):
    o=bpy.data.objects.new(c.name,None)
    b.collection.objects.link(o)
    o.instance_type='COLLECTION'
    o.instance_collection=c
    o.parent=parent
    o.rotation_euler.z=side*pi/2
    o.location=b.coord(offset)
    o.empty_display_size=.06

box=b.box
a=10.6
b.group('room')
def slab(mat,x,y,z,w,d):
    b.form(mat,mat,[(x+u*w,y,z+v*d) for u,v in [(0,0),(1,0),(1,1),(0,1)]],
           [(0,1,2,3)],uv=[(1,0),(0,0),(0,1),(1,1)])
slab('lino',-22.6,-.002,6.8,10.6,7.6)
def wall(*dims):
    box('wall',*dims,0,'Concrete')
    b.collection.objects[-1]['block']=True
wall(-22.7,1.52,a,.22,3.1,7.8)
for s in (-1,1):
    wall(-17.65,1.51,a+s*3.88,9.9,3.1,.24)
    box('enamel',-17.65,.68,a+s*3.74,9.9,1.36,.05)
    box('iron',-17.65,.11,a+s*3.7,9.9,.22,.08)
    box('rail',-17.7,.002,a+s*.86,9.8,.006,.044,0)
    box('iron',-12.4,1.33,a+s*1.185,.93,2.66,.115)
    box('rail',-11.93,1.33,a+s*1.18,.09,2.66,.14)
box('rail',-12.39,.004,a,.82,.014,2.31)
box('iron',-12.41,2.59,a,.94,.2,2.4)
box('iron',-11.92,2.96,a,.24,.7,2.89)
box('iron',-17.7,3.085,a,10,.12,7.8,0)
for j in range(10):
    for i in range(8):
        slab('tile',-13.75-j,3.01,a+(i-4)*.96,1,.96)
for i,x in enumerate((-14.4,-17.2,-20)):
    anchor('light'+str(i),x,2.62,a)
    box('steel',x,2.954,a,1.88,.09,.7,.014,'Reflector')
    box('rubber',x,2.9,a,1.78,.03,.61)
    for d in (-.18,0,.18):
        b.cylinder('weak' if i==1 else 'fixture',x,2.824,a+d,.048,1.68,'x',10,0,'Tube')
        for end in (-.85,.85):
            box('enamel',x+end,2.85,a+d,.05,.125,.095)

for s,key in [(-1,'south'),(1,'north')]:
    b.group(key)
    hinge=anchor(key,-12.15,0,a+s*1.126)
    def leaf(mat,x,y,d,w,h,l,r=.006):
        box(mat,x,y,-s*d,w,h,l,r,'Door '+mat)
        b.collection.objects[-1].parent=hinge
    # Double acting hospital leaves. Narrow vision lights above a stretcher rail.
    leaf('leafcoat',0,1.25,.562,.103,2.47,1.118,.019)
    leaf('rubber',0,1.23,1.107,.122,2.4,.031)
    leaf('steel',0,.26,.56,.119,.47,1.073)
    # Open channels leave the entire pane clear at oblique angles.
    def surround(mat,width,height,depth,lip):
        for end in (-1,1):
            leaf(mat,0,1.762+end*(height-lip)/2,.53,depth,lip,width,.004)
            leaf(mat,0,1.762,.53+end*(width-lip)/2,depth,height-2*lip,lip,.004)
    surround('iron',.458,.927,.138,.029)
    surround('rail',.40,.869,.158,.022)
    surround('rubber',.356,.825,.168,.016)
    leaf('glass',0,1.762,.53,.141,.794,.326,.002)
    for face in (-1,1):
        leaf('iron',face*.066,.963,.56,.043,.176,1.09,.014)
        leaf('rail',face*.094,.963,.56,.046,.101,1.034,.018)
        leaf('iron',face*.062,1.43,.96,.027,.655,.207,.012)
        leaf('pushplate',face*.082,1.43,.96,.024,.615,.174,.009)
        for h in (1.155,1.704):
            for d in (.904,1.016):
                leaf('iron',face*.095,h,d,.006,.014,.014,0)
        for h in (.26,1.26,2.27):
            leaf('steel',face*.058,h,.071,.021,.176,.126)
            leaf('iron',face*.072,h,.022,.044,.218,.041,.014)

b.group('bays')
bed=linked('hospital_bed')
monitor=linked('bedside_monitor')
sink=linked('washbasin')
instance(anchor('sink',-22.13,0,a),sink['body'])
for s in (-1,1):
    for j in range(3):
        i=j+1+(3 if s>0 else 0)
        x=-14.5-j*2.65
        root=anchor('bed'+str(i),x,0,a+s*2.4)
        for key in ('frame','guard','mattress','iv' if i==6 else 'removable','loose' if i==6 else 'made'):
            instance(root,bed[key],s)
        instance(root,monitor['body'],s,(-.48,1.57,s*.97))
        z=-s*1.38
        length,edge=(.56,.94) if i==6 else (.36,1.23)
        start=len(b.collection.objects)
        box('rail',0,2.674,z,2.6,.043,.05)
        for d in (-1.18,1.18):
            box('steel',d,2.84,z,.023,.33,.026)
        for n in range(9):
            box('rail',edge-n*length/8,2.619,z,.021,.12,.026)
        verts,faces,uv=[],[],[]
        for h in (0,.06,.24,.47,.71,.95,1):
            for n in range(49):
                u=n/48
                fold=sin(n*pi/3+.55*h*sin(13*u+j))
                k=len(verts)
                verts.append((edge-u*(length+h*.065),2.578-h*(2.23+.024*fold),z+(.044+.037*h)*fold))
                uv.append((u,1-h))
                if n and h: faces.append((k-50,k-49,k,k-1))
        b.form('Privacy screen','curtains',verts,faces,uv=uv)
        b.collection.objects[-1]['block']=True
        for obj in list(b.collection.objects)[start:]:
            obj.parent=root
# Ward circulation recorder. A small concentric transfer head on a wheeled chassis.
b.group('recorder')
station=anchor('recorder',-22.02,0,12.03)
box('iron',0,.21,0,.69,.116,.92,.035,'Cast base')
box('enamel',0,.645,0,.61,.824,.83,.042,'Pressure cabinet')
b.collection.objects[-1]['block']=True
box('iron',.316,.65,0,.04,.66,.718,.018,'Intake')
for i in range(12):
    box('steel',.344,.39+i*.046,0,.042,.015,.655,.003,'Louvre')
box('steel',0,1.05,0,.71,.068,.94,.024,'Tray')
box('enamel',-.083,1.52,0,.46,.91,.92,.063,'Recorder')
for side in (-1,1):
    for x in (-.24,.24):
        b.cylinder('rubber',x,.098,.36*side,.095,.065,'z')
        b.cylinder('steel',x,.098,.36*side,.051,.083,'z')
    b.pipe('steel',.024,[(-.23,.98,side*.4),(-.23,1.07,side*.54),(-.195,1.13,side*.571),
            (.18,1.13,side*.571),(.23,1.08,side*.54),(.23,.98,side*.4)])
    b.pipe('rubber',.026,[(.18,1.43,.35*side),(.31,1.39,.41*side),(.41,1.16,.5*side),
            (.43,.76,.53*side),(.37,.65,.56*side),(.25,.59,.56*side),(.08,.63,.55*side),(0,.78,.41*side)])
    b.cylinder('brass',.17,1.43,.35*side,.046,.105,'x')
# The live 006 pump mounts to this plate in the game.
b.cylinder('iron',.175,1.55,0,.38,.062,'x',32,.009,'Pump flange')
for i in range(12):
    angle=pi*i/6
    b.cylinder('pilot',.213,1.55+.355*sin(angle),.355*b.cos(angle),.012,.02,'x',8,0)
for i in (-1,1):
    b.cylinder('iron',.185,1.88,.351*i,.068,.099,'x')
    b.cylinder('putty',.24,1.88,.351*i,.054,.021,'x')
    box('iron',.253,1.896,.351*i,.008,.047,.007,0)
box('iron',-.053,2.003,0,.26,.087,.66,.012,'Service plate')
for o in list(b.collection.objects):
    if o!=station: o.parent=station

# Paired regulated outlets with metering columns at each headwall.
b.group('meters')
for i in range(1,7):
    side=-1 if i<4 else 1
    start=len(b.collection.objects)
    for j in range(2):
        x=.31+j*.157
        b.cylinder('steel',x,1.38,side*1.04,.054,.18,'z')
        b.cylinder('brass',x,1.382,side*.927,.042,.08,'z')
        b.cylinder('glaze',x,1.562,side*.974,.032,.292)
        b.cylinder('iron',x,1.73,side*.974,.043,.063)
        b.cylinder('oxide' if j else 'enamel',x,1.35,side*.871,.036,.063,'z')
        for k in range(5):
            box('iron',x,1.474+k*.046,side*.942,.03,.007,.008,0)
    b.pipe('rubber',.011,[(.467,1.34,side*.96),(.51,1.21,side*.88),(.58,.99,side*.85),
        (.63,.94,side*.85),(.695,1,side*.91),(.73,1.39,side*1.09)],8)
    for o in list(b.collection.objects)[start:]:
        o.parent=bpy.data.objects['bed'+str(i)]

for o in bpy.context.scene.objects:
    if o.type=='MESH':
        center=sum((Vector(v.co) for v in o.data.vertices),Vector())/len(o.data.vertices)
        o.data.transform(Matrix.Translation(-center))
        o.location=center
        dims={'glass':(.325,.787),'leafcoat':(1.118,2.47),'pushplate':(.174,.615)}
        if o.active_material.name in dims:
            w,h=dims[o.active_material.name]
            for loop in o.data.loops:
                v=o.data.vertices[loop.vertex_index].co
                o.data.uv_layers.active.data[loop.index].uv=(.5+v.y/w,.5-v.z/h)
for lib in bpy.data.libraries:
    lib.filepath='//props/'+Path(lib.filepath).name
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'ward04.blend'),relative_remap=False)
