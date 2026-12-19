"""Recreate the initial editable sources. For subsequent manual changes use export.py."""
from pathlib import Path
import sys, json
import bpy, bmesh
from math import sin,cos,pi
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from export import PALETTE,ROOT,export

# Dimensions use game coordinates (east,height,north), converted once to Blender Z up.
def coord(p): return (p[0],p[2],p[1])
def group(key, pivot=(0,0,0)):
    global assembly,datum,collection
    assembly,datum=key,coord(pivot)
    collection=bpy.data.collections.new(key)
    bpy.context.scene.collection.children.link(collection)

def form(label,mat,verts,faces,bevel=0,uv=None,smooth=False):
    me=bpy.data.meshes.new(label)
    me.from_pydata([coord(p) for p in verts],[],faces)
    me.update()
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.update()
    layer=me.uv_layers.new(name='Loom' if uv else 'Metric')
    for p in me.polygons:
        p.use_smooth=smooth
        axis=max(range(3),key=lambda k:abs(p.normal[k]))
        for l in p.loop_indices:
            i=me.loops[l].vertex_index
            layer.data[l].uv=uv[i] if uv else [t*1.8 for j,t in enumerate(me.vertices[i].co) if j!=axis]
    o=bpy.data.objects.new(label,me)
    collection.objects.link(o)
    o['assembly']=assembly
    o['pivot']=datum
    me.materials.append(bpy.data.materials[mat])
    if bevel:
        mod=o.modifiers.new('Cast radius','BEVEL')
        mod.width=bevel
        mod.segments=3 if bevel>.012 else 2
        mod.limit_method='ANGLE'
        mod.angle_limit=.68
        mod.harden_normals=True
        me.use_auto_smooth=True
        o.modifiers.new('Face weighting','WEIGHTED_NORMAL')
    return o

def box(mat,x,y,z,w,h,d,r=.004,label='Casting'):
    return form(label,mat,[(x+a*w/2,y+b*h/2,z+c*d/2) for c in (-1,1) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))],
        [(0,1,2,3),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],min(r,.42*min(w,h,d)))

def grid(label,mat,rows,closed=True,caps=False,bevel=0,uv=None,smooth=False):
    n=len(rows[0])
    faces=[]
    for j in range(len(rows)-1):
        for i in range(n if closed else n-1):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    if caps:
        faces.extend([tuple(range(n)),tuple(range((len(rows)-1)*n,len(rows)*n))])
    return form(label,mat,[v for row in rows for v in row],faces,bevel,uv,smooth)

def cylinder(mat,x,y,z,r,h,axis='y',n=16,b=.002,label='Boss'):
    rows=[]
    for end in (-h/2,h/2):
        row=[]
        for i in range(n):
            a=2*pi*i/n
            p=[r*cos(a),r*sin(a)]
            p.insert('xyz'.index(axis),end)
            row.append(tuple(v+offset for v,offset in zip((x,y,z),p)))
        rows.append(row)
    return grid(label,mat,rows,caps=True,bevel=min(b,r*.29,h*.27))

def pipe(mat,r,pts,n=10,label='Bent tube'):
    points=list(map(Vector,pts))
    rows=[]
    u=None
    for i,p in enumerate(points):
        t=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        if u is None: u=t.orthogonal().normalized()
        v=t.cross(u).normalized()
        u=v.cross(t).normalized()
        rows.append([p+r*(u*cos(2*pi*j/n)+v*sin(2*pi*j/n)) for j in range(n)])
    return grid(label,mat,rows,caps=True,smooth=True)

def bolt(x,y,z,axis='x',r=.012,mat='steel'):
    cylinder(mat,x,y,z,r,r*.65,axis,8,0,'Hex fastener')

def monitor():
    group('body')
    box('enamel',.018,0,0,.365,.466,.655,.047,'Die-cast cabinet')
    box('steel',-.163,0,0,.063,.447,.628,.029,'Escutcheon')
    box('rubber',-.192,.021,0,.043,.348,.562,.021,'CRT gasket')
    box('iron',-.201,-.176,0,.025,.061,.523,.009,'Control inset')
    for j in range(9):
        box('rubber',-.217,-.174,-.219+j*.022,.008,.034,.01,.002,'Speaker grille')
    for z in (.087,.194):
        cylinder('brass',-.219,-.175,z,.036,.015,'x',20)
        cylinder('iron',-.24,-.175,z,.031,.036,'x',20)
        cylinder('steel',-.26,-.175,z,.024,.007,'x')
        box('rubber',-.265,-.163,z,.004,.019,.004)
    for s in [-1,1]:
        for j in range(8):
            box('iron',-.092+j*.03,.078,s*.327,.013,.149,.008,.003,'Vent')
        for h in (-.195,.188):bolt(-.2,h,s*.283,r=.009)
        box('steel',.025,.256,s*.144,.031,.082,.03,.008,'Bail')
    box('rubber',.025,.295,0,.039,.039,.322,.012,'Carry grip')
    box('iron',.111,-.26,0,.178,.065,.23,.013,'Mount')

def bed():
    group('frame')
    box('iron',0,.54,0,2.13,.122,.963,.022,'Sprung deck')
    box('enamel',0,.309,0,1.92,.075,.52,.02,'Lower tray')
    for s in (-1,1):
        z=s*.48
        box('steel',0,.607,z,2.16,.034,.04,.009,'Mattress channel')
        box('steel',0,.316,z*.54,1.91,.067,.045,.007,'Lower rail')
        pipe('iron',.029,[(-.85,.32,z*.54),(-.14,.53,z*.54),(.85,.32,z*.54)])
        for x in (-1.03,1.02):
            cylinder('enamel',x,.54,z,.035,.7)
            cylinder('steel',x,.287,z,.048,.095)
            cylinder('brass',x,.869,z,.042,.052)
            cylinder('rubber',x,.115,z,.106,.068,'z',20,.01,'Tyre')
            cylinder('steel',x,.115,z,.073,.081,'z')
            cylinder('iron',x,.115,z,.052,.088,'z')
            for d in [-1,1]:
                box('enamel',x,.18,z+d*.05,.052,.156,.012,.005,'Castor fork')
                bolt(x,.115,z+d*.062,'z',.026,'brass')
            box('oxide',x-.049,.245,z,.105,.023,.08,.006,'Brake pedal')
        for x in (-.73,.54):
            cylinder('steel',x,.535,z,.043,.049,'z',16)
            bolt(x,.535,z+s*.033,'z',.024,'brass')
    for x in (-1.03,1.02):
        pipe('steel',.033,[(x,.81,-.48),(x,.991,-.48),(x,1.039,-.468),(x,1.072,-.435),
             (x,1.08,-.385),(x,1.08,.385),(x,1.072,.435),(x,1.039,.468),(x,.991,.48),(x,.81,.48)],14,'End hoop')
        for j in range(-3,4):cylinder('enamel',x,.85,j*.115,.015,.415,n=10,b=0)
    box('iron',-1.088,.866,0,.045,.411,.494,.021,'Chart cradle')
    box('enamel',-1.115,.862,0,.012,.374,.468,.005)
    box('brass',-1.14,1.045,0,.046,.052,.185,.008,'Clip')
    box('steel',-1.164,1.023,0,.015,.017,.197)
    for s in (-1,1):
        bolt(-1.166,1.047,.066*s,r=.012,mat='iron')
        box('brass',-1.075,.614,.37*s,.041,.053,.109)
    pipe('steel',.018,[(-1.05,.52,0),(-1.18,.52,0),(-1.18,.39,0),(-1.25,.39,0)])
    cylinder('rubber',-1.285,.39,0,.028,.109,'x')
    for s in (-1,1):
        group('guard' if s==1 else 'removable')
        z=s*.48
        pipe('steel',.019,[(-.03,.61,z),(-.03,.89,z),(.01,.93,z),(.84,.93,z),(.88,.89,z),(.88,.61,z)])
        for j in range(1,5):cylinder('steel',-.03+j*.18,.76,z,.012,.31,n=8,b=0)
    def cushion(x,y,z,w,h,l,angle,soft):
        rows,uv=[],[]
        power=.43 if soft else .17
        def curve(t):return (-1 if t<0 else 1)*abs(t)**power
        for j in range(-7,8):
            v=j/7
            rad=max(.001,(1-abs(v)**(2 if soft else 5))**(.54 if soft else .2))
            row=[]
            for i in range(48):
                a=2*pi*i/48
                u,q=curve(cos(a)),curve(sin(a))
                dx,dz=w*u*rad,l*q*rad
                crease=rad*(.014*sin(11*q+2*u)*u*u+.016*u*q+.008*cos(17*u)*q*q) if soft else 0
                row.append((x+dx*cos(angle)-dz*sin(angle),y+h*v+crease,z+dx*sin(angle)+dz*cos(angle)))
                uv.append((.5+dx/(2*w),.5+dz/(2*l)))
            rows.append(row)
        grid('Pillow' if soft else 'Mattress','linen',rows,uv=uv,smooth=True)
        for i in ([7] if soft else [3,11]):
            pipe('putty' if soft else 'enamel',.006,rows[i]+rows[i][:1],6,'Piping')
    group('mattress')
    cushion(0,.704,0,1.005,.102,.459,0,False)
    blankets=json.loads((ROOT/'data/ward_cloth.json').read_text())
    for key,loose in [('made',False),('loose',True)]:
        group(key)
        cushion(.61 if loose else .72,.88,.1 if loose else 0,.242,.108,.39,.44 if loose else 0,True)
        m=blankets[key];nx,ny=m['nx'],m['ny']
        rows,uv=[],[]
        for j in range(ny+1):
            row=[]
            for i in range(nx+1):
                k=(j*(nx+1)+i)*3
                x,z,y=m['xyz'][k:k+3]
                row.append((x/1000-4.85,y/1000,z/1000))
                uv.append((i/nx,j/ny))
            rows.append(row)
        grid('Settled wool','wool',rows,False,uv=uv,smooth=True)
        for row in [rows[0],rows[-1],[r[-1] for r in rows]]:pipe('enamel',.006,row,6,'Binding')
    group('iv')
    pipe('steel',.018,[(.78,.54,.51),(.78,1.96,.51),(.78,2.01,.56),(.78,2.01,.755),(.78,1.96,.79),(.78,1.916,.767)])
    cylinder('brass',.78,1.22,.51,.033,.084)


def washbasin():
    group('body')
    box('porcelain',-.375,1.03,0,.125,.61,1.34,.037,'Splashback')
    rows=[]
    for w,d,y in [(.04,.04,.69),(.21,.38,.73),(.31,.55,.844),(.328,.58,.934),
       (.32,.57,.969),(.298,.55,.98),(.244,.444,.976),(.228,.42,.955),
       (.207,.375,.86),(.16,.282,.815),(.04,.04,.782)]:
        def curve(t):return (-1 if t<0 else 1)*abs(t)**.56
        rows.append([(w*curve(cos(i*pi/28)),y,d*curve(sin(i*pi/28))) for i in range(56)])
    grid('Rolled basin','porcelain',rows,smooth=True)
    box('porcelain',-.279,.955,0,.134,.055,.95,.021,'Tap ledge')
    cylinder('steel',0,.78,0,.058,.013,n=32)
    for i in range(6):
        cylinder('iron',.029*cos(i*pi/3),.787,.029*sin(i*pi/3),.007,.004,n=8,b=0)
    for s in (-1,1):
        z=s*.29
        for r,h,y,mat in [(.058,.031,.995,'steel'),(.042,.013,1.017,'brass'),(.029,.07,1.035,'steel'),(.039,.035,1.078,'steel'),(.02,.011,1.1,'oxide' if s>0 else 'enamel')]:
            cylinder(mat,-.25,y,z,r,h)
        box('steel',-.25,1.078,z,.04,.029,.174,.012)
        box('steel',-.25,1.078,z,.174,.029,.04,.012)
        pipe('iron',.023,[(-.371,.49,z),(-.221,.49,z),(.105,.728,z)])
        bolt(-.305,1.22,s*.56,r=.02)
        box('steel',-.379,1.796,s*.526,.06,.914,.031,.005,'Glass channel')
        box('steel',-.379,1.796+s*.439,0,.06,.036,1.06,.005,'Glass channel')
    box('iron',-.41,1.794,0,.11,.88,1.08,.018)
    box('steel',-.304,1.361,0,.16,.026,1.087,.009,'Shelf')
    cylinder('steel',-.26,.996,0,.049,.046)
    pipe('steel',.026,[(-.26,1,0),(-.26,1.16,0)]+
         [(-.137+.123*cos(a),1.16+.123*sin(a),0) for a in [pi-i*pi/16 for i in range(1,17)]]+
         [(-.014,1.126,0)],16,'Gooseneck')
    cylinder('brass',-.014,1.125,0,.033,.03)
    pipe('steel',.044,[(0,.75,0),(0,.46,0),(-.02,.405,0),(-.065,.37,0),(-.125,.359,0),(-.18,.372,0),(-.23,.46,0),(-.28,.49,0),(-.5,.49,0)],16,'Trap')
    for h in [.549,.621,.69]: cylinder('brass',0,h,0,.058,.029)
    cylinder('steel',-.43,.49,0,.104,.062,'x')

def drive():
    group('body')
    # 222 x 48 mm throat, the cartridge is 204 mm wide.
    box('rubber',0,0,.196,.298,.124,.018,.003)
    for s in (-1,1):
        box('putty',s*.137,0,.09,.036,.124,.202,.007,'Cheek')
        box('rubber',s*.115,0,.09,.008,.064,.182,.002)
        box('iron',s*.137,0,-.014,.031,.089,.009,.003)
        box('steel',s*.101,-.029,.066,.016,.01,.204,.002,'Runner')
        box('brass',s*.101,-.029,-.041,.016,.01,.006,.001)
        for y in (-.051,.051):
            bolt(s*.135,y,-.012,'z',.005,'iron')
        for z in (.007,.087,.157):
            cylinder('rubber',s*.119,0,z,.007,.034,'y',12,.001,'Pinch wheel')
        for i in range(9):
            box('iron',s*.155,.002,.043+i*.012,.002,.047,.005,.0006,'Side vent')
    box('putty',0,.046,.091,.238,.036,.192,.004,'Label rail')
    box('iron',0,-.05,.091,.238,.032,.192,.003)
    box('rubber',0,.027,.09,.222,.006,.174,.002)
    box('steel',0,-.051,-.006,.14,.003,.004,.001)
    box('rubber',0,-.03,.09,.18,.008,.174,.002)
    box('brass',.137,-.009,-.023,.02,.047,.012,.003,'Eject key')
    for i in range(-2,3):box('iron',.137,-.009+.006*i,-.029,.013,.002,.001,.0004)
    box('iron',0,.067,.109,.18,.006,.063,.002)
    for i in range(-4,5):box('steel',i*.019,.071,.109,.008,.004,.058,.001)

def terminal():
    group('body')
    # Relative to the centre of the live screen, front faces -Z.
    box('enamel',0,0,.146,1.444,.871,.227,.055,'Monitor housing')
    box('iron',0,0,.039,1.358,.746,.069,.029,'Gasket')
    for s in (-1,1):
        box('steel',0,s*.371,.013,1.308,.023,.028,.006)
        box('rubber',0,s*.33,.008,1.266,.02,.013,.004)
        box('rubber',s*.634,0,.008,.025,.665,.013,.004)
        for y in [-.362,.362]:
            bolt(s*.665,y,.013,'z',.012)
        for j in range(10):
            box('iron',s*.721,.293-.035*j,.144,.013,.012,.111,.002)
    box('putty',0,-.47,-.09,1.02,.052,.31,.013,'Key tray')
    for i,count in enumerate((10,9,9)):
        for j in range(count):
            x=(j-4.5+(0,.26,.69)[i])*.089
            box('iron',x,-.435,-.003-i*.084,.081,.024,.066,.006,'Key cap')
    for s in [-1,1]:
        box('enamel',s*.493,-.45,-.09,.035,.074,.314,.01,'Keyboard rim')
    # Printer cabinet and sloping paper outlet share the registration datum.
    box('iron',1.48,.49-1.655,.333,.76,.98,.87,.027,'Plinth')
    box('enamel',1.48,1.12-1.655,.333,.84,.28,.96,.036,'Printer')
    box('putty',1.48,1.28-1.655,.443,.80,.10,.67,.021)
    box('rubber',1.48,1.266-1.655,.073,.62,.018,.047,.006)
    for j in range(8):
        box('rubber',1.48,.178+j*.051-1.655,-.105,.54,.015,.014,.003,'Air intake')
    for x in [1.21,1.75]:
        bolt(x,-.56,-.15,'z',.019)
        cylinder('steel',x,-1.62,.333,.047,.063)

def egg():
    profile=[(.35,0),(.51,.2),(.59,.62),(.59,1.02),(.54,1.45),(.43,1.79),(.29,2.01),(.14,2.1),(.001,2.1)]
    # Outer surface matches the capillary paths. The LODs are kept beside the openable vessel.
    for key,side,n,offset in [('left',-1,24,0),('right',1,24,0),('front',0,16,1.6),('rear',0,8,3.2)]:
        group(key,(offset,0,0))
        section=profile if key!='rear' else profile[::2]
        def shell(inside):
            rows,uv=[],[]
            for j,(r,h) in enumerate(section):
                row=[]
                for i in range(n+1):
                    a=(side or 2)*pi*i/n
                    radius=max(.001,r-(.043 if inside else 0))
                    row.append((offset+radius*sin(a),h-(.037 if inside else 0),-radius*cos(a)))
                    uv.append((i/n,h/2.1))
                rows.append(row)
            # Face normals follow the curvature of the exterior or lining.
            if (side<0) != inside:
                rows.reverse()
                uv=[p for row in reversed([uv[i:i+n+1] for i in range(0,len(uv),n+1)]) for p in row]
            grid('Vitreous shell','iron' if inside else 'glaze',rows,False,uv=uv,smooth=True)
        shell(False)
        if not side: continue
        shell(True)
        for s in [-1,1]:
            pipe('rubber',.026,[(side*.009,y,s*r) for r,y in profile],8,'Compression gasket')
            pipe('steel',.016,[(side*.012,y-.016,s*max(0,r-.028)) for r,y in profile],8,'Cut return')
        pipe('brass',.011,[(-side*.007,h,-r-.012) for r,h in profile],8,'Electrode')
        box('iron',side*.068,1.70,-.455,.122,.107,.107,.012,'Lamp mount')
        for i in range(3):
            box('brass',side*.069,1.613-i*.036,-.48-i*.011,.075,.014,.041,.004)
        for y,r in [(.62,.59),(1.02,.59),(1.45,.54)]:
            pipe('steel',.009,[(side*r*sin(a),y,-r*cos(a)) for a in [pi*i/24 for i in range(1,24)]],6,'Leaf band')
        for h,r in [(.62,.59),(1.02,.59),(1.45,.54)]:
            box('iron',side*.044,h,-r,.059,.056,.036,.007,'Latch')
            bolt(side*.044,h,-r-.023,'z',.013,'brass')

def gantry():
    group('arm',(0,1.62,0))
    for x,r,t,mat in [(0,1.27,.18,'porcelain'),(.14,1.28,.065,'steel'),(.176,1.28,.025,'iron'),(0,1.07,.032,'brass')]:
        pipe(mat,t,[(x,1.62+r*sin(a),r*cos(a)) for a in [pi/2+i*pi/56 for i in range(57)]],16,'Gantry rail')
    for s in (-1,1):
        box('enamel',0,1.62+s*1.28,0,.53,.35,.51,.047,'Detector')
        for h,r,l,mat in [(1.09,.249,.135,'iron'),(1.007,.251,.04,'brass'),(.95,.232,.07,'steel'),(1.436,.202,.05,'iron')]:
            cylinder(mat,0,1.62+s*h,0,r,l,n=32,b=.007)
        for i in range(-3,4):
            box('iron',.264,1.62+s*1.28,i*.049,.016,.169,.024,.004)
        for j in range(8):
            a=pi*j/4
            cylinder('steel',.182*cos(a),1.62+s*1.465,.182*sin(a),.013,.021,n=8,b=0)
    for i in range(31):
        a=pi*(.55+.03*i)
        cylinder('brass' if i%5==0 else 'steel',.205,1.62+1.28*sin(a),1.28*cos(a),.024 if i%5==0 else .014,.022,'x',10,.002)
    group('column',(0,0,0))
    box('enamel',0,4.13,-1.29,1.51,.32,1.81,.047,'Overhead trolley')
    for h,r,l,mat in [(3.67,.38,.65,'porcelain'),(3.26,.31,.26,'iron'),(2.65,.235,1.09,'steel'),(2.14,.31,.17,'brass')]:
        cylinder(mat,0,h,-1.29,r,l,n=32,b=.014)
    for i in range(9):cylinder('iron',0,3.45+i*.051,-1.29,.389,.019,n=24)
    box('enamel',0,1.85,-1.36,.84,.61,.61,.055,'Trunnion')
    for x,r,h,mat in [(0,.34,1.01,'iron'),(.54,.29,.1,'steel'),(.61,.17,.06,'brass')]:
        cylinder(mat,x,1.77,-1.32,r,h,'x',40,.008)
    for i in range(10):
        a=i*pi/5
        bolt(.597,1.77+.25*sin(a),-1.32+.25*cos(a),r=.021,mat='iron')

def make(name,fn):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    for label,color in PALETTE.items():
        mat=bpy.data.materials.new(label)
        mat.diffuse_color=(*color,1)
        mat.roughness=.34 if label in ('brass','steel') else .66
        mat.metallic=.68 if label in ('brass','steel','iron') else 0
    fn()
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(name+'.blend')))
    export(name)

make('hospital_bed',bed)
make('bedside_monitor',monitor)
make('washbasin',washbasin)
make('admission_terminal',terminal)
make('mo_reader',drive)
make('egg_006',egg)
make('surgical_c_arm',gantry)
