"""Build the standalone MO-06 cartridge and optical deck, in millimetres.
blender -b --factory-startup -noaudio --python-exit-code 1 -P blender/continuity.py
"""
import bpy, bmesh, cairo, random, tempfile
from math import pi, cos, sin
from pathlib import Path

root = Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(606)
scratch = tempfile.TemporaryDirectory()
mats = {}

# Print the stock and equipment legends at their own texel density.
def ink(col, alpha=1):
    c.set_source_rgba(*(v / 255 for v in bytes.fromhex(col)), alpha)

def rect(x, y, w, h, col, alpha=1):
    ink(col, alpha)
    c.rectangle(x, y, w, h)
    c.fill()

def text(x, y, size, msg, col='192226', font='DejaVu Sans Mono'):
    ink(col)
    c.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    c.set_font_size(size)
    c.move_to(x, y)
    c.show_text(msg)

def sheet(w, h, col):
    global canvas, c
    canvas = cairo.ImageSurface(cairo.FORMAT_RGB24, w, h)
    c = cairo.Context(canvas)
    rect(0, 0, w, h, col)

def stock(name, rough=.55, brushed=False):
    w, h = canvas.get_width(), canvas.get_height()
    for _ in range(w*h//9):
        rect(rng.randrange(w), rng.randrange(h), rng.uniform(1, 23 if brushed else 3), 1,
             rng.choice(['141511','f5eee0']), rng.uniform(.025,.13 if brushed else .085))
    path = str(Path(scratch.name) / (name+'.png'))
    canvas.write_to_png(path)
    image = bpy.data.images.load(path)
    image.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = rough
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image, node.interpolation = image, 'Closest'
    mat.node_tree.links.new(node.outputs[0], bsdf.inputs['Base Color'])
    mats[name] = mat

for name, tint, rough in [('Resin','55666c',.44),('Gasket','262e36',.67),
                          ('Aluminium','abb4b3',.32),('Steel','71828a',.42),
                          ('Tab','cb8535',.46),('Pilot','e4c387',.35)]:
    sheet(128,128,tint)
    stock(name,rough,name in ['Aluminium','Steel'])

sheet(512,128,'dedbc8')
rect(0,0,96,128,'1b262a')
text(8,73,64,'06','e4e0ce','DejaVu Sans')
rect(9,90,77,19,'ca8938')
text(15,105,15,'MO / R')
text(110,36,30,'CONTINUITY','1a272a','DejaVu Sans')
text(111,61,18,'ENTRY  /  INTERLOCK')
rect(110,71,386,3,'283036')
text(109,97,19,'MO–06    FIELD COPY')
text(110,118,15,'READ ONLY    /    16.00 s')
for x in range(384,492,4):
    rect(x,83,rng.choice([1,2,3]),31,'25292a')
for i in range(5):
    rect(412+i*17,13,9,39,'a7612e' if i==4 else '243135')
stock('Index')

sheet(512,448,'e1d8bc')
rect(0,0,512,65,'253035')
text(22,43,30,'FIELD SERVICE   /   06','e6e1d1')
text(22,111,34,'MAIN DOOR KEY  /  06')
rect(22,128,465,3,'2c3331')
for i,line in enumerate(['Key A-381 digitized.', 'Chip on left edge.', '', 'Load in East reader.', 'Take restored key', 'to the front steps.']):
    text(22,175+i*37,32,line)
rect(21,386,467,2,'443c30')
text(22,422,21,'MATERIAL RETURN  /   MO–06')
for y in [218,221]:
    rect(0,y,512,2,'968963' if y==218 else 'fff8d5',.38)
stock('Service')

# A pencil reminder left on the corner of the field copy.
sheet(256,216,'ecd77b')
rect(0,0,256,32,'dfbf5e')
ink('283456')
c.select_font_face('Comic Sans MS',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_BOLD)
c.set_font_size(45)
c.rotate(-.035)
for i,line in enumerate(['Read the','back first']):
    c.move_to(15,80+56*i)
    c.show_text(line)
c.set_line_width(4)
c.move_to(22,149)
c.curve_to(110,142,241,139,202,172)
c.line_to(167,186)
c.line_to(183,170)
c.move_to(167,186)
c.line_to(192,190)
c.stroke()
stock('Memo')

sheet(512,512,'101923')
for r in range(254,4,-1):
    v=rng.uniform(.82,1.12)
    c.set_source_rgb(.12*v,.16*v,.195*v)
    c.arc(256,256,r,0,pi*2)
    c.fill()
# Two narrow spectral reflections. The game turns this texture with the view.
for i in range(1440):
    a=i*pi/720
    phase=(a+.7)%pi
    gain=.62*sin(phase)**18+.34*sin(phase+.84)**48
    col=[.46+.42*cos(phase*9+k) for k in (1,3,5)]
    c.set_source_rgba(*col,gain)
    c.move_to(256,256)
    c.arc(256,256,257,a,a+.005)
    c.fill()
for r in range(49,251,2):
    ink('cfe5eb',.11 if r%8!=1 else .22)
    c.arc(256,256,r,0,pi*2)
    c.set_line_width(.8)
    c.stroke()
for r in [58,66,71,237,246]:
    ink('9badb5',.65)
    c.arc(256,256,r,0,pi*2)
    c.set_line_width(2)
    c.stroke()
stock('Optical',.19)

# Cast mineral enamel. Keep streaks at the same scale as the desk hardware.
sheet(256,256,'aca995')
for y in range(256):
    rect(0,y,256,1,'fffce6',.31*(1-y/256))
    if y>208:rect(0,y,256,1,'222b30',.24*((y-208)/48)**2)
for i in range(360):
    rect(rng.randrange(256),rng.randrange(256),rng.randrange(2,20),1,'f5efd3',.042)
stock('Bone',.55)

# A fixed register scale surrounds the inner rotor. The enamel shoe travels
# across the numbered stops in reverse as the archive is read.
sheet(512,512,'223033')
c.translate(256,256)
for radius,width,col in [(245,14,'706e60'),(224,40,'b5b19a'),(200,8,'141e22'),(187,6,'af7e4f')]:
    ink(col)
    c.arc(0,0,radius,0,2*pi)
    c.set_line_width(width)
    c.stroke()
for i in range(120):
    rect(-1,-244,3 if i%5==0 else 2,16 if i%5==0 else 8,'253237')
    if i%10==0:
        text(-12,-209,17,str(i//10).zfill(2),'182022')
    if i%30==0:rect(-6,-196,12,12,'eda54c')
    c.rotate(pi/60)
c.identity_matrix()
stock('Register')

sheet(512,96,'242f31')
rect(0,0,92,96,'c17a3f')
text(9,60,39,'M/R','192324')
text(110,44,36,'CONTINUITY','ede6cf','DejaVu Sans')
text(111,77,19,'MATERIAL RETURN  /  SERIES 4','c7c7b4')
for i in range(6):
    rect(413+i*14,12,8,34,'daab65' if i==5 else '718080')
stock('Legend')

# Two independent traces share one moving registration index.
sheet(384,160,'112426')
for x in range(0,384,12):rect(x,0,1,160,'365556')
for y in range(0,160,12):rect(0,y,384,1,'365556')
for row,col in enumerate(['eab364','9dc6bf']):
    ink(col)
    for x in range(384):
        t=x%118
        c.line_to(x,47+row*68+sin(x*.14)*3-(26 if t==55 else -15 if t==58 else 0))
    c.set_line_width(3)
    c.stroke()
    rect(0,6+row*66,126,21,'172327')
    text(6,22+row*66,16,['RECORD','RETURN'][row],col)
stock('Trace')

sheet(256,512,'263335')
text(27,44,24,'RESERVOIR','dad9c3')
for i in range(41):
    y=67+i*10
    rect(33,y,64 if i%5==0 else 25,3,'ccb67c' if i<6 else 'c2d0c6')
    if i%5==0:text(111,y+6,20,str(100-i*2.5),'c2d0c6')
    rect(205,y,22,7,'d7ac61' if i<6 else '93aa9c')
stock('Scale')

sheet(512,96,'293638')
for i,label in enumerate(['READ','INDEX','RETURN','VERIFY']):
    x=i*128
    rect(x+4,6,120,83,'111d21')
    rect(x+6,7,116,2,'839797')
    text(x+14,41,23,label,'d6d7c9')
    for j in range(11):rect(x+14+j*9,56,5,15,'645e47')
stock('Stages')
sheet(256,128,'101d20')
stock('Tube')
sheet(128,128,'4c4439')
for i in range(16):
    rect(i*8,0,3,128,'cc8b50')
    rect(i*8,0,1,128,'e8bc76')
stock('Braid',.34)
# Anodised optical flywheel. All windings, recesses and timing marks
# are printed into a single polar texture on the rotating face.
sheet(256,256,'101b20')
c.translate(128,128)
for r,w,col in [(123,8,'9ba8a7'),(117,3,'313a3c'),(97,29,'5a3825'),(72,12,'aab2af'),(60,8,'39444a'),(39,28,'1f2d31'),(22,6,'c89153')]:
    ink(col)
    c.arc(0,0,r,0,2*pi)
    c.set_line_width(w)
    c.stroke()
for i in range(120):
    rect(113,-1,10 if i%5==0 else 5,2,'eee1bd')
    if i%10<8:
        rect(81,-2,29,3,['955332','bc7945','e9ac6b','ebc18b','d98847','b47348','7d472e','593423'][i%10])
    if i%20==0:
        rect(32,-8,42,16,'849599')
        rect(34,-6,36,4,'c3ceca')
        rect(53,-3,8,7,'1d292e')
    c.rotate(pi/60)
rect(-5,-126,10,45,'f6dc94')
c.identity_matrix()
stock('Rotor',.34,True)

sheet(256,256,'142329')
for y in range(9,248,12):
    rect(5,y,246,2,'27393c')
for i in range(6):
    rect(18+i*38,9,20,7,'d59a57')
text(33,111,68,'MO','b3c6bc')
text(38,142,21,'INSERT','d6a465')
for i in range(26):
    rect(34+i*7,209,rng.randrange(1,6),24,'859793')
for i in range(3):
    rect(162+i*12,76+i*9,11,60-i*18,'ca8c44')
stock('Slot')

# Fired ceramic face, recessed copper contacts and an offset indexing mark.
sheet(256,256,'162326')
def disc(x,y,r,col):
    ink(col)
    c.arc(x,y,r,0,2*pi)
    c.fill()
for r,col in [(127,'999e98'),(122,'262f2f'),(115,'be8745'),(111,'493623'),(105,'e4debf'),(99,'b3ae94'),(96,'dcd7bc')]:
    disc(128,128,r,col)
for i in range(60):
    a=i*pi/30
    disc(128+118*cos(a),128+118*sin(a),3 if i%5==0 else 1,'161e21')
for x,y in [(128,59),(67,165),(189,165)]:
    for r,col in [(27,'666558'),(24,'253034'),(17,'0a171a'),(13,'aa592c'),(10,'eda850')]:
        disc(x,y,r,col)
    rect(x-7,y-6,14,3,'f1db9c')
text(95,144,54,'06','222e30')
text(85,207,13,'INTERLOCK')
rect(184,37,18,25,'ab5722')
# Old impact under the left contact. The recorded scan contains this same chip.
for dx,col in [(2,'f4e9cd'),(0,'594335')]:
    ink(col)
    c.move_to(18,108)
    for x,y in [(38,115),(47,108),(63,126),(80,128),(86,139)]:c.line_to(x+dx,y)
    c.set_line_width(3)
    c.stroke()
text(89,180,14,'A-381')
stock('Porcelain',.38)

# Front elevations are X,Z. Negative Blender Y faces the operator.
def xyz(x,z,d):
    return (x*.001,-d*.001,z*.001)

def mesh(name,mat,points,faces,bevel=0,uv=None):
    m=bpy.data.meshes.new(name)
    m.from_pydata(points,[],faces)
    if bevel:
        bm=bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel*.001,segments=1,affect='EDGES')
        bm.to_mesh(m)
        bm.free()
    m.update()
    layer=m.uv_layers.new()
    for poly in m.polygons:
        axis=max(range(3),key=lambda i:abs(poly.normal[i]))
        for i in poly.loop_indices:
            p=m.vertices[m.loops[i].vertex_index].co
            u,v=((p.y,p.z),(p.x,p.z),(p.x,p.y))[axis]
            coords=(u*.8,.5+p.z*.80) if mat=='Bone' else (u*8,v*8)
            layer.data[i].uv=uv[m.loops[i].vertex_index] if uv else coords
    ob=bpy.data.objects.new(name,m)
    ob.data.materials.append(mats[mat])
    bpy.context.collection.objects.link(ob)
    return ob

def slab(mat,x,z,d,w,h,t,b=0,cut=0):
    a=w/2
    l=h/2
    outline=[(-a,-l),(a,-l),(a,l),(-a,l)]
    if cut:
        outline=[(-a+cut,-l),(a-cut,-l),(a,-l+cut),(a,l-cut*2),
                 (a-cut*2,l),(-a+cut,l),(-a,l-cut),(-a,-l+cut)]
    n=len(outline)
    pts=[xyz(x+i,z+j,d+k) for k in (t/2,-t/2) for i,j in outline]
    faces=[list(range(n)),list(reversed(range(n,n*2)))]
    faces.extend((i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n))
    return mesh(mat,mat,pts,faces,b)

def decal(mat,x,z,d,w,h,back=False):
    pts=[xyz(x+u*w*(-1 if back else 1),z+v*h,d) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
    mesh(mat,mat,pts,[(0,1,2,3)],uv=[(0,0),(1,0),(1,1),(0,1)])

def lathe(mat,x,z,profile,n=48,name=None):
    pts=[]
    faces=[]
    uv=[]
    for r,d in profile:
        scale={"Register":846,"Rotor":550,"Porcelain":400}.get(mat,132)
        for i in range(n):
            a=i*pi*2/n
            pts.append(xyz(x+r*cos(a),z+r*sin(a),d))
            uv.append((.5+r*cos(a)/scale,.5+r*sin(a)/scale))
    for j in range(len(profile)-1):
        for i in range(n):
            k=j*n+i
            q=j*n+(i+1)%n
            faces.append((k,k+n,q+n,q))
    return mesh(name or mat,mat,pts,faces,uv=uv if mat in ('Optical','Rotor','Porcelain','Register') else None)

def screw(x,z,d,r=3):
    lathe('Steel',x,z,[(.01,d+1),(r*.8,d+1),(r,d),(r,d-1)],12)
    slab('Gasket',x,z,d+1.1,r*1.22,r*.32,.25)

def group(prefix):
    for mat in mats.values():
        obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials[0]==mat and not o.name.startswith(('MO_','Deck_','Wheel_','Index_','Slide_'))]
        if not obs:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:o.select_set(True)
        bpy.context.view_layer.objects.active=obs[0]
        if len(obs)>1:bpy.ops.object.join()
        obs[0].name=prefix+mat.name

# Asymmetric keyed shell, laminated edge and machined optical seat.
slab('Gasket',0,0,0,202,210,12,1.3,8)
for s in [-1,1]:
    slab('Resin',0,0,s*6.8,204,210,5.1,1.1,8)
    for x in [-91,91]:
        slab('Steel',x,-8,s*9.6,5,130,1,.35)
    for i in range(6):
        slab('Gasket',s*98,-45+i*5,9.5,5,2,1,.3)
    for z in [-94,90]:
        screw(s*90,z,9.5)
slab('Gasket',0,-76,9.6,168,47,1.4,.55)
decal('Index',0,-76,10.45,165,43)
slab('Tab',-70,97,9.5,29,6,1.3,.45)
for x in range(-51,52,7):
    slab('Tab',x,-105,0,4,4,5,.4)
lathe('Gasket',0,21,[(.01,10),(69,10),(75,12),(77,10),(77,8)],80)
lathe('Steel',0,21,[(66,10),(67,13),(70,14),(73,13),(74,10)],80)
lathe('Optical',0,21,[(12,11),(66,11)],96)
lathe('Aluminium',0,21,[(6,13),(7,15),(15,15),(17,13),(17,10)],48)
lathe('Gasket',0,21,[(.01,12.9),(6.5,12.9)],32)
for i in range(6):
    a=i*pi/3
    lathe('Gasket',11*cos(a),21+11*sin(a),[(.01,15.2),(1.5,15.2)],10)
slab('Aluminium',-79,18,14,21,145,4,1.2,3)
for j in range(4):slab('Steel',-79,59+j*4,16.1,13,1.3,.45)
slab('Gasket',82,20,10,8,75,2,.6)
slab('Tab',82,45,11,7,17,2,.6)
# Folded service slip held under two retaining tabs.
slab('Gasket',0,2,-9.7,178,161,1,.4)
decal('Service',0,2,-10.5,172,152,True)
for x in [-60,60]:
    slab('Aluminium',x,81,-11,24,11,2,.6)
    slab('Steel',x,-77,-11,24,10,2,.6)
for i in range(12):slab('Steel',-52+i*9,-91,-9.8,5,9,1,.4)
# The lower edge lifts free of the disc. Keep the note clear of the label.
def paper(u,v):
    return xyz(39+u*94+v*9,26+v*80-u*10,19+(0.5-v)**3*6)
mesh('Memo','Memo',[paper(u,v) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],
     [(0,1,2,3)],uv=[(0,0),(1,0),(1,1),(0,1)])
group('MO_')

# MC-4. One continuous cast chassis wrapping a hooded tube and a circular
# registration drum. All dimensions are relative to the desk centreline.
def surround(mat,x,z,w,h,cut,profile):
    pts=[]
    for inset,d in profile:
        a,b=w/2-inset,h/2-inset
        k=max(8,cut-inset*.34)
        for u,v in [(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]:
            pts.append(xyz(x+u,z+v,d))
    faces=[]
    for n in range(0,len(pts)-8,8):
        for i in range(8):
            j=(i+1)%8
            faces.append((n+i,n+j,n+8+j,n+8+i))
    mesh(mat,mat,pts,faces)

slab('Gasket',-65,-10,-210,2930,1130,520,34,70)
slab('Bone',-452,0,31,2110,1124,112,21,56)
slab('Steel',-428,-520,70,2030,48,78,9)
# Deep CRT reveal with a dark inner step and chamfered light-catching lip.
surround('Bone',-665,52,1136,876,95,[(0,83),(14,170),(34,192),(61,192),(75,170)])
surround('Gasket',-665,52,1136,876,95,[(75,170),(94,146),(99,122)])
decal('Tube',-665,52,121,982,733)
slab('Gasket',-665,504,98,582,102,37,6,10)
decal('Legend',-665,504,118,541,96)
# Reservoir with a mechanical sliding indicator. Four tactile trim wheels.
slab('Gasket',-1367,46,101,216,853,76,13,26)
decal('Scale',-1367,71,140,171,606)
slab('Tab',-1370,293,161,176,23,30,4).name='Slide_Float'
for x in [-1360,-1140,-922,-704]:
    lathe('Gasket',x,-446,[(.1,115),(57,115),(64,102),(64,78)],24)
    lathe('Steel',x,-446,[(.1,166),(40,166),(46,160),(46,105)],24)
    slab('Bone',x-9,-423,167,7,26,4)
decal('Stages',-380,-448,90,450,86)
slab('Pilot',-548,-463,95,76,9,7,1).name='Slide_Stage'

# Removable media well and its translating read bar.
slab('Resin',211,0,93,532,1030,80,15,39)
slab('Gasket',209,-21,141,365,354,25,7,26)
decal('Slot',210,0,155,213,217)
for side in (-1,1):
    slab('Bone',210+side*134,-6,168,34,299,82,6,8)
    slab('Steel',210+side*132,3,212,8,254,7,1)
slab('Tab',210,-126,182,237,27,42,5)
slab('Steel',210,113,220,304,38,32,4).name='Slide_Bridge'
slab('Pilot',210,113,237,192,8,4,1).name='Slide_Lens'
decal('Trace',210,323,137,431,221)
slab('Pilot',14,322,140,5,210,4).name='Slide_Trace'
slab('Gasket',202,-343,138,423,199,21,4,14)
for i in range(3):
    x=75+130*i
    lathe('Steel',x,-343,[(.1,156),(57,156),(60,149)],24)
    lathe('Tab' if i==0 else 'Bone',x,-343,[(.1,197),(38,197),(45,187),(45,156)],24)
    lathe('Gasket',x,-343,[(.1,198),(20,198)],16)

# Exposed differential. A travelling index sweeps against the copper rotor.
x,z=990,53
lathe('Bone',x,z,[(.1,107),(480,107),(503,82),(511,25),(511,-212)],64)
lathe('Gasket',x,z,[(.1,136),(443,136),(456,121),(456,106)],64)
lathe('Register',x,z,[(304,156),(321,178),(400,178),(423,148),(423,134)],80)
lathe('Rotor',x,z,[(.01,169),(275,169)],64,'Wheel_Rotor')
lathe('Tab',x,z,[(279,161),(287,175),(297,175),(307,159)],64)
lathe('Steel',x,z,[(.01,228),(63,228),(84,205),(84,170)],32,'Wheel_hub')
lathe('Bone',x,z,[(.01,230),(49,230)],24,'Wheel_cap')
for i in range(12):
    a=i*pi/6
    screw(x+440*cos(a),z+440*sin(a),136,10)
slab('Bone',x,z+225,213,48,290,51,7,14).name='Index_Arm'
slab('Tab',x,z+350,239,96,88,38,7,14).name='Index_Shoe'
slab('Pilot',x,z+350,259,56,13,4).name='Index_Lamp'
for x in [-1460,-94,495]:
    for z in [-495,494]:screw(x,z,94,14)
# Flexible braided return lines seated in the lower pair of ferrules.
# Sweep along the centreline, with rings running across the hose.
def umbilical(points,r):
    verts,uv,faces=[],[],[]
    length=0
    for i,(x,z,d) in enumerate(points):
        u,v,_=points[min(i+1,len(points)-1)]
        p,q,_=points[max(i-1,0)]
        dx,dz=u-p,v-q
        size=(dx*dx+dz*dz)**.5
        if i:length+=((x-p)**2+(z-q)**2)**.5
        for j in range(10):
            a=j*pi/5
            verts.append(xyz(x+r*dz*cos(a)/size,z-r*dx*cos(a)/size,d+r*sin(a)))
            uv.append((length/185,j/10))
            if i:
                k=i*10+j
                h=i*10+(j+1)%10
                faces.append((k-10,k,h,h-10))
    mesh('Braid','Braid',verts,faces,uv=uv)

for n in range(2):
    x=205+130*n
    end=887+254*n
    low=-478-53*n
    path=[(x,-343,201),(x+2,-348,230),(x+8,-366,249),(x+28,-389,253)]
    for i in range(17):
        t=i/16
        path.append((x+43+(end-x-68)*t,low+66*(2*t-1)**2,253-81*t))
    path.extend([(end-7,low+88,142),(end,low+113,119)])
    umbilical(path,15)
    lathe('Steel',x,-343,[(12,233),(25,226),(25,201)],16)
    lathe('Gasket',end,low+113,[(11,131),(32,119),(32,88)],16)
group('Deck_')

# Removable interlock, origin at the flange for later pickup and installation.
lathe('Steel',0,0,[(1,-105),(151,-105),(161,-90),(161,-30),(217,-15),(223,0),(223,24),(213,34),(196,34)],48,'Key_Flange')
lathe('Gasket',0,0,[(1,36),(194,36),(199,31)],48,'Key_Seal')
lathe('Porcelain',0,0,[(.01,50),(188,50),(200,41),(200,36)],64,'Key_Face')
lathe('Tab',0,0,[(204,37),(211,37),(213,34)],48,'Key_Rim')
slab('Tab',133,171,2,76,98,70,7,10).name='Key_Lug'
for o in bpy.context.scene.objects:
    if o.name.startswith('Key_'):o.location=xyz(915,901,0)


# Centre the cartridge in its slot for the standalone Blender view.
for o in bpy.context.scene.objects:
    if o.name.startswith('MO_'):o.location=xyz(210,0,170)
# Open on a textured, slightly elevated view of the controls.
from mathutils import Vector
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='TEXTURE'
        space.overlay.show_overlays=False
        space.clip_start=.001
        region=space.region_3d
        region.view_distance=3.35
        region.view_rotation=Vector((.16,1,-.19)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/continuity.blend'))
# Keep the packed surface prints and hard edge splits in the runtime asset.
# This Blender installation uses the system Python without NumPy.
import json, struct
doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],
         buffers=[],bufferViews=[],accessors=[],textures=[],images=[],materials=[])
binary=bytearray()

def view(raw):
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
    binary.extend(raw)
    binary.extend(bytes(-len(raw)%4))
    return len(doc['bufferViews'])-1

def accessor(rows,size,integer=False):
    fmt='I' if integer else 'f'
    raw=b''.join(struct.pack('<'+str(size)+fmt,*row) for row in rows)
    a=dict(bufferView=view(raw),componentType=5125 if integer else 5126,
           count=len(rows),type={1:'SCALAR',2:'VEC2',3:'VEC3'}[size])
    if size==3:
        a.update(min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows))))
    doc['accessors'].append(a)
    return len(doc['accessors'])-1

def axes(p):
    return (p.x,p.z,-p.y)

for i,(name,mat) in enumerate(mats.items()):
    image=next(node.image for node in mat.node_tree.nodes if node.type=='TEX_IMAGE')
    doc['images'].append(dict(bufferView=view(image.packed_file.data),mimeType='image/png'))
    doc['textures'].append(dict(source=i))
    doc['materials'].append(dict(name=name,pbrMetallicRoughness=dict(
        baseColorTexture=dict(index=i),metallicFactor=0,roughnessFactor=.54)))
for obj in bpy.context.scene.objects:
    m=obj.data
    m.calc_loop_triangles()
    unique={}
    indices=[]
    for tri in m.loop_triangles:
        for i in tri.loops:
            u,v=m.uv_layers.active.data[i].uv
            key=(axes(m.vertices[m.loops[i].vertex_index].co),axes(tri.normal),(u,1-v))
            indices.append((unique.setdefault(key,len(unique)),))
    positions,normals,coords=zip(*unique)
    attr=dict(POSITION=accessor(positions,3),NORMAL=accessor(normals,3),TEXCOORD_0=accessor(coords,2))
    prim=dict(attributes=attr,indices=accessor(indices,1,True),material=list(mats).index(m.materials[0].name))
    doc['scenes'][0]['nodes'].append(len(doc['nodes']))
    doc['nodes'].append(dict(name=obj.name,mesh=len(doc['meshes']),translation=axes(obj.location)))
    doc['meshes'].append(dict(name=obj.name,primitives=[prim]))
doc['buffers'].append(dict(byteLength=len(binary)))
head=json.dumps(doc,separators=(',',':')).encode()
head+=b' '*(-len(head)%4)
with (root/'models/props/prop_continuity.glb').open('wb') as f:
    f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(head)+len(binary),len(head),b'JSON'))
    f.write(head)
    f.write(struct.pack('<I4s',len(binary),b'BIN\0'))
    f.write(binary)
print('Exported',len(doc['nodes']),'parts:',[n['name'] for n in doc['nodes']])
