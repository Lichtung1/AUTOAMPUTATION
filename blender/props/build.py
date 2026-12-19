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
        for h in (-.195,.188):bolt(-.2,h,s*.283,r=.009)
        box('steel',.025,.256,s*.144,.031,.082,.03,.008,'Bail')
    box('rubber',.025,.295,0,.039,.039,.322,.012,'Carry grip')
    box('iron',.111,-.26,0,.178,.065,.23,.013,'Mount')
    for s in (-1,1):
        box('iron',.016,.006,s*.328,.284,.285,.006,.002,'Inset service panel')
        box('enamel',.016,.006,s*.332,.276,.277,.005,.002,'Access cover')
        for x in (-.102,.134):
            for y in (-.11,.12):bolt(x,y,s*.338,'z',.008)
        for j in range(8):
            box('rubber',-.092+j*.03,.049,s*.336,.013,.102,.005,.002,'Recess')
        box('steel',.01,-.068,s*.336,.148,.05,.004,.001,'Serial strip')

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
    group('mattress')
    rows,uv=[],[]
    def curve(t):return (-1 if t<0 else 1)*abs(t)**.17
    for j in range(-7,8):
        v=j/7
        rad=max(.001,(1-abs(v)**5)**.2)
        row=[]
        for i in range(48):
            a=2*pi*i/48
            u,q=curve(cos(a))*rad,curve(sin(a))*rad
            row.append((1.005*u,.704+.102*v,.459*q))
            uv.append((.5+u/2,.5+q/2))
        rows.append(row)
    grid('Mattress','linen',rows,uv=uv,smooth=True)
    for i in (3,11):
        pipe('enamel',.006,rows[i]+rows[i][:1],6,'Piping')

    def pillow(loose):
        # Rectangular pattern pieces meet around a closed welt. Keep the
        # grain on the bias where the empty corners pull away from the fill.
        from math import exp
        nx,ny=30,44
        angle=.39 if loose else -.035
        cx,cz=(.64,.062) if loose else (.72,0)
        verts,uv,faces=[],[],[]
        for side in (1,-1):
            start=len(verts)
            for j in range(ny+1):
                v=2*j/ny-1
                for i in range(nx+1):
                    u=2*i/nx-1
                    x=.238*u*(1-.085*v**8)
                    z=.365*v*(1-.10*u**8)
                    edge=.883+.004*sin(6*v+u)+.004*u*v
                    loft=((1-u*u)*(1-v*v))**.46
                    pleat=.009*u**6*sin(26*v+5*u)+.007*v**6*sin(17*u-4*v)
                    dip=.022*exp(-6*(u*u+(v-.12)**2)) if loose else .004
                    y=edge+side*(.002+loft*((.119-dip if side>0 else .079)+pleat))
                    verts.append((cx+x*cos(angle)-z*sin(angle),y,cz+x*sin(angle)+z*cos(angle)))
                    uv.append(((i+.5)/(nx+1),(j+.5)/(ny+1)))
                    if i and j:
                        k=len(verts)-1
                        faces.append((k-nx-2,k-nx-1,k,k-1))
        n=nx+1
        rim=[*range(nx),*(j*n+nx for j in range(ny)),
             *(ny*n+i for i in range(nx,0,-1)),*(j*n for j in range(ny,0,-1))]
        for a,b in zip(rim,rim[1:]+rim[:1]):
            faces.append((a,b,b+start,a+start))
        form('Cotton pillowcase','linen',verts,faces,uv=uv,smooth=True)
        seam=[(verts[i][0],verts[i][1]-.002,verts[i][2]) for i in rim]
        pipe('putty',.0035,seam+seam[:1],6,'Welt')
    blankets=json.loads((ROOT/'data/ward_cloth.json').read_text())
    for key,loose in [('made',False),('loose',True)]:
        group(key)
        pillow(loose)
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
    # Sweep one casting from the underside over a level tap deck to the waste.
    # Even angular samples on the unit circle projected onto rounded rectangles
    # avoid long, pinched faces at the four axes of the rim.
    rows=[]
    for rear,front,width,y,power in [
        (-.044,.044,.044,.69,2),(-.126,.151,.26,.70,2.5),
        (-.226,.24,.448,.748,3),(-.302,.305,.55,.85,3.8),
        (-.327,.325,.575,.905,4),(-.333,.328,.58,.934,4),
        (-.333,.327,.58,.956,4),(-.332,.322,.575,.97,4),
        (-.33,.312,.565,.978,4),(-.327,.298,.551,.98,4),
        (-.192,.26,.486,.98,3.6),(-.176,.249,.473,.978,3.6),
        (-.165,.239,.46,.969,3.6),(-.159,.233,.451,.952,3.6),
        (-.148,.22,.433,.892,3.5),(-.13,.197,.401,.85,3.2),
        (-.108,.161,.337,.821,2.9),(-.085,.113,.225,.801,2.6),
        (-.067,.072,.096,.787,2.2),(-.059,.059,.059,.784,2),
        (-.053,.053,.053,.778,2),(-.048,.048,.048,.775,2)]:
        ring=[]
        for i in range(64):
            a=i*pi/32
            u,v=cos(a),sin(a)
            r=(abs(u)**power+abs(v)**power)**(-1/power)
            ring.append(((front+rear+(front-rear)*r*u)/2,y,width*r*v))
        rows.append(ring)
    grid('Vitreous basin and deck','porcelain',rows,smooth=True)
    cylinder('rubber',0,.779,0,.058,.008,n=32,b=.001,label='Waste gasket')
    cylinder('steel',0,.784,0,.053,.009,n=32,label='Flush strainer')
    cylinder('brass',0,.789,0,.008,.003,n=12,b=0,label='Retaining screw')
    for i in range(8):
        cylinder('rubber',.031*cos(i*pi/4),.789,.031*sin(i*pi/4),.008,.003,n=10,b=0)
    for z in (-.29,0,.29):
        cylinder('rubber',-.25 if z else -.26,.981,z,.062 if z else .053,.005,n=24,b=.001,label='Tap gasket')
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
    box('iron',0,-.443,-.093,.366,.029,.289,.01,'Number pad')
    for i in range(4):
        for j in range(3):
            box('oxide' if i==3 and j==2 else 'putty',(j-1)*.108,-.418,.006-i*.066,
                .098,.026,.058,.006,'Key cap')
    for side in (-1,1):
        for i in range(5):
            box('iron',side*.321,-.441,-.161+i*.035,.173,.009,.014,.003,'Vent')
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

    # Origin at the C-arm axis. The base stays put as the deck translates.
    group('pedestal')
    box('rubber',1.36,.034,0,1.33,.068,1.14,.024,'Isolation pad')
    box('iron',1.36,.122,0,1.32,.13,1.12,.052,'Foot casting')
    box('enamel',1.36,.224,0,1.16,.138,.974,.043,'Lower shroud')
    box('enamel',1.36,.511,0,.84,.548,.789,.046,'Hydraulic pedestal')
    box('steel',1.36,.77,0,.905,.068,.843,.02,'Collar')
    for j in range(6):
        box('rubber',1.36,.81+.036*j,0,.74-j*.018,.028,.69-j*.018,.012,'Bellows')
    for s in (-1,1):
        for i in range(7):
            box('iron',1.784,.382+i*.041,s*.176,.009,.016,.23,.003,'Cooling slot')
        cylinder('steel',1.788,.669,s*.291,.037,.021,'x',16)
        bolt(1.803,.669,s*.291,r=.02,mat='iron')
        box('iron',1.947,.166,s*.265,.24,.055,.213,.017,'Pedal seat')
        box('rubber',1.998,.21,s*.265,.145,.048,.183,.014,'Foot control')
        for i in range(5):
            box('steel',1.946+i*.025,.234,s*.265,.008,.006,.137,.002,'Tread')
    group('carriage')
    box('steel',1.36,.97,0,.51,.25,.54,.027,'Slide')
    box('iron',.52,1.068,0,3.74,.126,.797,.035,'Carriage')
    for s in (-1,1):
        cylinder('steel',.52,1.136,s*.446,.026,3.824,'x',16,.004,'Accessory rail')
        for j in range(6):
            x=2.17-j*.65
            box('enamel',x,1.105,s*.407,.116,.124,.121,.016,'Rail clamp')
            bolt(x,1.1,s*.47,'z',.018,'steel')
        cylinder('brass',2.432,1.136,s*.446,.029,.015,'x',16)
        box('steel',2.376,1.063,s*.258,.122,.129,.094,.012,'Handle socket')
        cylinder('brass',2.438,1.065,s*.258,.034,.027,'x')
    pipe('steel',.019,[(2.44,1.065,-.258),(2.5,1.065,-.258),(2.53,1.065,-.23),
                       (2.53,1.065,.23),(2.5,1.065,.258),(2.44,1.065,.258)],12,'Pull')
    cylinder('rubber',2.53,1.065,0,.026,.39,'z',20,.005,'Pull grip')
    for j in range(5):
        x=2.02-j*.75
        box('putty',x,1.163,0,.735,.079,.814,.024,'Articulated tray')
        box('rubber',x,1.209,0,.714,.024,.768,.01,'Welt')
        box('glaze',x,1.246,0,.708,.081,.755,.034,'Vinyl pad')
    for s in (-1,1):
        box('glaze',-.98,1.323,s*.189,.421,.109,.132,.042,'Head cradle')
        for x in (.52,1.81):
            box('rubber',x,1.29,s*.315,.115,.012,.115,.005,'Strap tab')
            bolt(x,1.298,s*.315,'y',.014,'steel')

def theatre_station():
    # X faces the operator. The film gates share the existing optical centres.
    group('console')
    box('rubber',-.012,.084,0,.76,.168,2.68,.052,'Recessed foot')
    box('steel',0,.176,0,.85,.074,2.834,.027,'Toe strip')
    box('enamel',-.035,.565,0,.795,.793,2.815,.079,'Motor cabinet')
    box('iron',.361,.551,-.69,.045,.523,1.117,.019,'Return grille')
    for i in range(10):
        box('steel',.389,.333+i*.048,-.69,.049,.014,1.063,.005,'Louvre')
    for z in (.263,.973):
        box('iron',.367,.547,z,.025,.569,.668,.009,'Door seal')
        box('enamel',.386,.547,z,.027,.545,.644,.01,'Maintenance hatch')
        box('steel',.407,.688,z,.018,.063,.263,.006,'Finger well')
        box('rubber',.418,.682,z,.01,.029,.229,.003,'Pull')
    box('iron',0,.944,0,.94,.112,2.99,.041,'Waist')
    box('putty',.026,.987,0,.986,.069,3.02,.024,'Rolled shelf')
    box('enamel',-.086,1.693,0,.71,1.506,2.998,.113,'Reader shell')
    box('iron',.302,1.686,0,.22,1.373,2.881,.075,'Recessed fascia')
    box('putty',.007,2.408,0,.97,.131,3.096,.047,'Light hood')
    box('rubber',.451,2.343,0,.157,.044,2.85,.012,'Hood gasket')
    box('light',.514,2.338,0,.052,.028,2.73,.009,'Hood diffuser')
    for s in (-1,1):
        box('steel',-.065,1.703,s*1.5,.52,1.128,.035,.012,'Side hatch')
        box('enamel',-.065,1.703,s*1.522,.483,1.086,.022,.008,'Access cover')
        for i in range(8):
            box('iron',-.065,1.824+.046*i,s*1.536,.341,.021,.012,.004,'Air slot')
        pipe('steel',.021,[(.206,1.277,s*1.456),(.206,1.277,s*1.58),
             (.206,1.316,s*1.616),(.206,1.704,s*1.616),(.206,1.743,s*1.58),(.206,1.743,s*1.456)])
        for y in (1.33,2.181):
            for x in (-.245,.113):bolt(x,y,s*1.538,'z',.012)
    for offset,size in [(-.927,.85),(.206,1.27)]:
        box('rubber',.42,1.66,offset,.074,size+.084,size+.084,.026,'Film gate')
        for s in (-1,1):
            box('steel',.462,1.66,offset+s*(size/2+.015),.067,size+.048,.036,.011,'Gate edge')
            box('iron',.462,1.66+s*(size/2+.014),offset,.073,.035,size,.009,'Shade')
            for end in (-1,1):
                bolt(.499,1.66+end*(size/2-.031),offset+s*(size/2+.015),r=.009)
    for s in (-1,1):
        y=1.66+s*.648
        cylinder('steel',.532,y,.206,.04,1.31,'z',24,.004,'Capstan')
        for end in (-1,1):
            cylinder('brass',.532,y,.206+end*.63,.054,.043,'z',20,.005)
            box('iron',.477,y,.206+end*.66,.159,.096,.036,.012,'Bearing')
    box('brass',.426,2.225,-.93,.039,.131,.862,.013,'Legend surround')
    box('steel',.503,1.024,-.93,.31,.042,.416,.012,'MO cradle')
    box('rubber',.431,1.106,-1.239,.038,.092,.111,.011,'Drive telltale')
    box('enamel',.463,1.673,1.159,.15,1.226,.593,.05,'Feed tower')
    box('iron',.542,2.174,1.158,.038,.151,.566,.012,'Counter')
    for i in range(5):
        box('steel',.566,2.174,.924+.117*i,.019,.094,.085,.006,'Counter bezel')
    cylinder('steel',.555,1.625,1.158,.286,.077,'x',40,.009,'Dial')
    cylinder('iron',.598,1.625,1.158,.276,.016,'x',40,.003,'Inset scale')
    box('iron',.544,1.23,1.158,.041,.144,.483,.012,'Feed legend')
    for z in (-1.299,-.51):
        bolt(.424,1.12,z,r=.015)
    group('wheel',(.666,1.625,1.158))
    cylinder('brass',.667,1.625,1.158,.079,.173,'x',24,.009)
    cylinder('iron',.756,1.625,1.158,.057,.023,'x',20)
    bolt(.772,1.625,1.158,r=.03)
    pipe('steel',.024,[(.67,1.625+.214*cos(i*pi/24),1.158+.214*sin(i*pi/24)) for i in range(49)],12,'Handwheel rim')
    for i in range(3):
        a=i*2*pi/3
        pipe('enamel',.026,[(.695,1.625+r*cos(a),1.158+r*sin(a)) for r in (.054,.108,.209)],10,'Spoke')
    cylinder('steel',.726,1.839,1.158,.018,.159,'x')
    cylinder('rubber',.78,1.839,1.158,.033,.123,'x',16,.008,'Crank')
    cylinder('brass',.842,1.839,1.158,.031,.017,'x')

    # An articulated surgical lamp, parked above the instrument side.
    group('lamp')
    cylinder('putty',0,4.63,-.263,.245,.26,n=24,b=.017)
    cylinder('steel',0,4.144,-.263,.068,.815)
    for x,h,z in [(0,3.784,-.263),(-1.17,3.784,-.263),(-1.17,3.51,1.13)]:
        cylinder('iron',x,h,z,.124,.235)
        cylinder('brass',x,h,z,.129,.049)
    box('putty',-.585,3.79,-.263,1.174,.126,.157,.026)
    cylinder('steel',-1.17,3.635,-.263,.08,.25)
    box('enamel',-1.17,3.51,.4335,.168,.136,1.393,.024)
    cylinder('steel',-1.17,3.26,1.13,.066,.457)
    for y,r,h,mat in [(3.1,.253,.139,'iron'),(3.012,.477,.139,'putty'),(2.92,.544,.146,'enamel'),(2.838,.534,.055,'steel'),(2.81,.506,.036,'iron')]:
        cylinder(mat,-1.17,y,1.13,r,h,n=40,b=.014)
    for i in range(7):
        x=-1.17+.346*cos(i*2*pi/7)
        z=1.13+.346*sin(i*2*pi/7)
        cylinder('steel',x,2.786,z,.128,.048,n=20)
        cylinder('light',x,2.761,z,.104,.025,n=20,b=.007)
    cylinder('putty',-1.17,2.703,1.13,.044,.205)
    cylinder('steel',-1.17,2.609,1.13,.066,.033)

    def cart(key,w,d):
        group(key)
        for y in (.217,.94):
            box('steel',0,y,0,w,.039,d,.014,'Tray')
            for s in (-1,1):
                box('iron',0,y+.029,s*(d/2-.011),w,.044,.022,.006)
        for s in (-1,1):
            x=s*(w/2-.056)
            for t in (-1,1):
                z=t*(d/2-.044)
                cylinder('steel',x,.567,z,.018,.846,n=10,b=0)
                cylinder('rubber',x,.067,z,.066,.048,'z',14)
                cylinder('steel',x,.067,z,.031,.06,'z',12)
                box('iron',x,.162,z,.052,.139,.032,.005)
            pipe('steel',.016,[(x,.959,-d*.41),(x,1.052,-d*.41),(x,1.081,-d*.36),
                (x,1.081,d*.36),(x,1.052,d*.41),(x,.959,d*.41)],8,'Bail')
    cart('instruments',1.14,.617)
    for i in range(3):
        box('enamel',-.22,.279+i*.075,0,.49,.076,.406,.029,'Folded drape')
    for x,z in [(-.331,.146),(-.237,-.13)]:
        cylinder('steel',x,1.011,z,.107,.101,n=24,b=.012)
        cylinder('iron',x,1.067,z,.112,.021,n=24)
        cylinder('steel',x,1.088,z,.026,.036)
    box('putty',.184,.974,0,.527,.03,.415,.011,'Enamel tray')
    for z in (-.102,.044):
        for s in (-1,1):
            pipe('steel',.006,[(.034,.998,z+s*.01),(.197,.998,z),(.304,.998,z+s*.035)],8)
            pipe('iron',.005,[(.335+.034*cos(i*pi/8),.998,z+s*.035+.025*sin(i*pi/8)) for i in range(17)],6)
    cart('aspirator',.652,1.04)
    box('enamel',0,.56,0,.547,.614,.876,.044,'Vacuum pump')
    for i in range(8):
        box('iron',.277,.376+i*.047,0,.026,.016,.632,.004)
    box('putty',-.114,1.282,0,.299,.641,.841,.043,'Regulator panel')
    for s in (-1,1):
        z=s*.216
        cylinder('iron',.17,1.009,z,.131,.087,n=20)
        cylinder('glaze',.17,1.189,z,.108,.315,n=20,b=.012)
        cylinder('steel',.17,1.361,z,.12,.062,n=20)
        cylinder('brass',.17,1.41,z,.039,.057)
        cylinder('steel',.055,1.493,z,.096,.07,'x',20)
        cylinder('iron',.095,1.493,z,.078,.014,'x',20)
        pipe('rubber',.017,[(.17,1.424,z),(.178,1.453,z*1.41),(.18,1.638,z*1.77),(.18,1.657,z*2.13),(.183,1.53,z*2.46),
                            (.193,.69,z*2.68),(.194,.602,z*2.42),(.118,.69,z*2)],10)
        for i in range(5):
            box('iron',.28,1.09+.046*i,z,.006,.009,.066,.001)

    # Keep the props apart in the editable scene. Export each relative to
    # its own origin so the runtime can place the carts independently.
    for key,offset in [('instruments',(1.43,0,-5.82)),('aspirator',(-3.14,0,-5.16)),('lamp',(2.08,0,-6.39))]:
        for obj in bpy.data.collections[key].objects:
            obj.location=coord(offset)
            obj['pivot']=coord(offset)

def bed_hoist():
    # Trolley runs in game Z. The lower cradle is mounted a quarter turn
    # around the vertical axis to match the bed's longitudinal X axis.
    group('bogie')
    box('iron',0,0,0,.684,.18,2.26,.027,'Equaliser')
    box('enamel',0,-.079,0,.57,.095,1.57,.018,'Drive case')
    for end in [-1,1]:
        z=end*.9
        box('steel',0,-.083,z,.68,.11,.21,.012,'Suspension clevis')
        for side in [-1,1]:
            x=side*.279
            box('enamel',x,.147,z,.09,.388,.513,.021,'Side cheek')
            for dz in [-.14,.14]:
                cylinder('iron',side*.18,.247,z+dz,.082,.082,'x',16,.006,'Runner')
                cylinder('steel',side*.247,.247,z+dz,.041,.112,'x',12,.004,'Axle')
                bolt(side*.334,.247,z+dz,r=.034,mat='brass')
            box('light',side*.329,.068,z,.024,.061,.33,.009,'Marker')
    for side in [-1,1]:
        box('iron',side*.235,-.137,0,.112,.067,1.23,.016,'Inspection channel')
        cylinder('glaze',side*.235,-.184,0,.034,1.14,'z',12,0,'Inspection tube')
    group('cradle')
    for end in [-1,1]:
        x=.9*end
        box('steel',x,-.176,0,.156,.14,1.333,.018,'Spreader')
        box('iron',x,-2.528,0,.14,.093,1.346,.011,'Deck support')
        for side in [-1,1]:
            z=.621*side
            cylinder('steel',x,-1.322,z,.043,2.246,n=12,b=0,label='Tie rod')
            cylinder('enamel',x,-.628,z,.064,.817,n=12,label='Damper')
            for h in [-1.031,-2.218]:
                cylinder('brass',x,h,z,.068,.073,n=12,label='Gland')
            box('enamel',x,-2.377,z,.151,.287,.131,.018,'Clamping shoe')
            box('steel',x,-2.335,.567*side,.145,.048,.137,.009,'Deck lip')
            for h in [-2.44,-2.32,-.174]:
                bolt(x,h,.695*side,'z',.032,'brass')
            box('light',x,-2.377,.695*side,.104,.024,.012,0,'Jaw marker')
            pipe('iron',.029,[(x,-.211,z*.48),(x,-.47,z)],10,'Gusset')
    for side in [-1,1]:
        box('steel',0,-2.552,side*.283,1.79,.052,.064,.007,'Bearer')
        pipe('rubber',.019,[(-.9,-.37,side*.62),(-.76,-.285,side*.51),
            (-.62,-.298,side*.395),(-.38,-.369,side*.35),(0,-.42,side*.35),
            (.38,-.369,side*.35),(.62,-.298,side*.395),(.76,-.285,side*.51),(.9,-.37,side*.62)],8,'Brake line')

def lift_keys():
    # Rear mounting plane at zero. Each cap travels 14 mm towards the wall.
    group('frame')
    box('iron',-.019,0,0,.038,.391,1.216,.016,'Cast perimeter')
    box('steel',-.042,0,0,.025,.36,1.184,.011,'Brushed fascia')
    box('enamel',-.055,0,0,.009,.32,1.138,.004,'Inlay')
    for side in [-1,1]:
        for edge in [-1,1]:
            bolt(-.063,side*.144,edge*.548,r=.013,mat='iron')
        pipe('steel',.016,[(-.057,-.116,.51*side),(-.093,-.116,.51*side),
             (-.111,-.098,.51*side),(-.111,.098,.51*side),(-.093,.116,.51*side),(-.057,.116,.51*side)],12)
    for z in (-.36,-.12,.12,.36):
        cylinder('iron',-.069,0,z,.104,.022,'x',32,.004,'Escutcheon')
        cylinder('brass',-.083,0,z,.095,.013,'x',32,.003,'Ferrule')
        cylinder('rubber',-.092,0,z,.081,.009,'x',32,.002,'Keyway')
        box('iron',-.062,.127,z,.015,.032,.116,.005,'Indicator recess')
        for d in [-.035,0,.035]:
            cylinder('steel',-.064,-.129,z+d,.007,.009,'x',8,0,'Tactile stud')
    group('plunger')
    cylinder('steel',-.106,0,0,.075,.034,'x',32,.005,'Piston')
    cylinder('putty',-.125,0,0,.066,.015,'x',32,.005,'Porcelain')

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

if __name__=='__main__':
    make('bed_hoist',bed_hoist)
    make('lift_keys',lift_keys)
    make('hospital_bed',bed)
    make('bedside_monitor',monitor)
    make('washbasin',washbasin)
    make('admission_terminal',terminal)
    make('mo_reader',drive)
    make('egg_006',egg)
    make('surgical_c_arm',gantry)
    make('theatre_station',theatre_station)
