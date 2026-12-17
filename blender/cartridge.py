"""MO-06 media geometry and printed stock, imported by continuity.py."""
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
    if name=='Resin':
        sheet(512,512,'829291')
        for inset,color in [(12,'37464a'),(15,'b0bab1'),(17,'697b7d')]:
            rect(inset,inset,512-2*inset,512-2*inset,color)
        for x in [32,480]:
            for y in [32,480]:
                for r,col in [(10,'adbbb5'),(9,'263439'),(6,'788686')]:
                    ink(col)
                    c.arc(x,y,r,0,2*pi)
                    c.fill()
                rect(x-5,y-1,10,3,'222f32')
        for y in range(82,332,10):
            rect(473,y,16,5,'334044')
            rect(473,y+5,16,2,'b6bfba')
        text(380,57,22,'MO / R','d9decb')
        for x in range(107,192,12):
            rect(x,29,7,14,'293739')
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
text(110,118,15,'READ ONLY    /    20.00 s')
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
    v=rng.uniform(.94,1.04)
    c.set_source_rgb(.52*v,.59*v,.61*v)
    c.arc(256,256,r,0,pi*2)
    c.fill()
# Two narrow spectral reflections. The game turns this texture with the view.
for i in range(1440):
    a=i*pi/720
    phase=(a+.7)%pi
    gain=.83*sin(phase)**8+.57*sin(phase+.92)**22
    col=[.86+.14*cos(phase*13+k) for k in (1,3,5)]
    c.set_source_rgba(*col,gain)
    c.move_to(256,256)
    c.arc(256,256,257,a,a+.013)
    c.fill()
for r in range(49,251,5):
    ink('cfe5eb',.11 if r%8!=1 else .22)
    c.arc(256,256,r,0,pi*2)
    c.set_line_width(.8)
    c.stroke()
for r in [58,66,71,80,222,230,237,246]:
    ink('263a43',.65)
    c.arc(256,256,r,0,pi*2)
    c.set_line_width(2)
    c.stroke()
# Optical indexing windows on the single MO platter.
for i in range(6):
    a=i*pi/3
    for r,w,col in [(123,36,'27383c'),(123,23,'788781' if i else 'd38237')]:
        ink(col)
        c.arc(256,256,r,a,a+.49)
        c.set_line_width(w)
        c.stroke()
stock('Optical',.19)

# Front elevations are X,Z. Negative Blender Y faces the operator.
def xyz(x,z,d):
    return (x*.001,-d*.001,z*.001)

def mesh(name,mat,points,faces,bevel=0,uv=None):
    m=bpy.data.meshes.new(name)
    m.from_pydata(points,[],faces)
    if bevel>=1:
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
            if mat=="Resin" and axis==1:coords=(u/.204+.5,v/.210+.5)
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

def lathe(mat,x,z,profile,n=20,name=None):
    n=min(n,20)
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
slab('Gasket',0,-79,9.6,168,43,1.4,.55)
decal('Index',0,-79,10.45,165,40)
slab('Tab',-70,97,9.5,29,6,1.3,.45)
lathe('Gasket',0,21,[(.01,10),(69,10),(75,12),(77,10),(77,8)],80)
lathe('Steel',0,21,[(66,10),(67,13),(70,14),(73,13),(74,10)],80)
lathe('Optical',0,21,[(12,11),(66,11)],96)
lathe('Aluminium',0,21,[(6,13),(7,15),(15,15),(17,13),(17,10)],48)
lathe('Gasket',0,21,[(.01,12.9),(6.5,12.9)],32)
slab('Aluminium',-86,18,11,16,145,5,1.2,3)

slab('Gasket',82,20,10,8,75,2,.6)
slab('Tab',82,45,11,7,17,2,.6)
# Folded service slip held under two retaining tabs.
slab('Gasket',0,2,-9.7,178,161,1,.4)
decal('Service',0,2,-10.5,172,152,True)
# The lower edge lifts free of the disc. Keep the note clear of the label.
def paper(u,v):
    return xyz(48+u*88+v*7,42+v*76-u*8,17+(0.5-v)**3*5)
mesh('Memo','Memo',[paper(u,v) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],
     [(0,1,2,3)],uv=[(0,0),(1,0),(1,1),(0,1)])
group('MO_')

