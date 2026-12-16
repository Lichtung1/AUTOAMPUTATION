"""Run in background Blender. ImageMagick supplies font rasterization."""
import bpy, bmesh, json, struct, subprocess
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, hypot, sqrt, cosh
from random import Random
from pathlib import Path
from functools import lru_cache

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(318)
doc = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[])],
           nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], images=[], textures=[])
doc['samplers']=[dict(magFilter=9728,minFilter=9728)]
buf = bytearray()

def view(raw):
    doc["bufferViews"].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw)))
    buf.extend(raw + bytes(-len(raw)%4))
    return len(doc["bufferViews"])-1

def texture(name, raw):
    doc['textures'].append(dict(sampler=0,source=len(doc['images'])))
    doc['images'].append(dict(name=name, bufferView=view(raw), mimeType='image/png'))
    return len(doc['images'])-1

def field(x,y):
    return noise.noise((x,y,1.21),noise_basis='PERLIN_NEW')

def surface(steel):
    n = 128 if steel else 256
    pixels = bytearray()
    boards = [rng.uniform(-5,5) for i in range(8)]
    for y in range(0,1024,1024//n):
        for x in range(0,1024,1024//n):
            grain = rng.gauss(0,4)
            cloud = field(x/113,y/146)*34 + field(x/23,y/23)*18 + field(x/5,y/5)*11
            drip = max(0,field(x/13,y/237)+.48*field(x/3,y/95)-.12)
            if steel:
                edge = min(x,y,1023-x,1023-y)
                chip = cloud + grain*.65 + 24*field(x/7,y/8) - min(44,edge*.8)
                v = grain + cloud*.26 - drip*12
                if chip > 15:
                    base = (186,176,144) if chip<21 else (111,59,34) if chip<26 else (58,42,32)
                else:
                    base = (121,149,126)
            else:
                row = y//128
                seam = y%128 + field(x/31,row)*2
                grain += 11*field(x/73,y/2.6) + boards[row]
                v = grain + cloud*.55 - drip*(17+10*cos(y/80))
                if seam<2 or seam>126: v-=36
                elif seam<4: v+=18
                if rng.random()<.013: v-=rng.uniform(15,65)
                dx,dy=x%512-256,y%512-192
                d=hypot(dx,dy)+grain*.1
                if d<17: v+= -79+dy*3 if d<11 else 17 if d<14 else -15
                if 0<dy<190 and abs(dx)<13: v-=drip*69*(1-dy/190)
                edge=min(x,y,1024-x,1024-y)
                v+= -45 if edge<5 else 15 if edge<10 else -max(0,28-edge)*.43
                v+=max(0,field(x/41,y/89)-.23)*39
                base=(152,161,170)
            if steel:
                # Ordered half-step dither keeps the rust palette distinct.
                bias = ((0,2),(3,1))[(y//8)%2][(x//8)%2] - 1.5
                v = 8*round((v+bias)/8)
            pixels.extend(max(0,min(255,int(c+v))) for c in base)
    return texture('Oxide' if steel else 'Shutter lines',subprocess.check_output(
        ['convert','-size',f'{n}x{n}','-depth','8','rgb:-','-strip','png24:-'],input=pixels))

def plate(name,draw):
    return texture(name,subprocess.check_output(['convert','-size','512x512','xc:#e4d7ad',
        '-font','DejaVu-Sans-Bold','-draw',draw,'-resize','256x256','-strip','png24:-']))

stone=texture('Shear',(Path(__file__).resolve().parents[1]/'textures/shear_albedo.png').read_bytes())
snow=texture('Drift',(Path(__file__).resolve().parents[1]/'textures/drift_albedo.png').read_bytes())
metal=surface(False)
enamel=surface(True)
grid="".join(f"line {i},0 {i},512 line 0,{i} 512,{i} " for i in range(0,512,51))
wave=" ".join(f"{i},{256+90*sin(i*.04)+28*sin(i*.08)}" for i in range(513))
trace=plate('Scope',"fill '#112725' rectangle 0,0 511,511 stroke '#355349' stroke-width 2 "+grid+
            "fill none stroke '#87c698' stroke-width 6 polyline "+wave)
rows="".join(f"line 26,{y} 486,{y} " for y in range(266,500,42))
log=plate('Station log',"""
fill '#233238' rectangle 0,0 511,70
fill '#e3ca88' font-size 35 text 24,49 'TC 02   /   SIGNAL LOG'
fill none stroke '#344245' stroke-width 5
rectangle 28,126 110,197 rectangle 210,96 302,159 rectangle 210,181 302,244
rectangle 394,126 482,197 polyline 110,161 160,161 160,128 210,128
polyline 160,161 160,212 210,212 polyline 302,128 350,128 350,212 302,212
line 350,161 394,161 stroke-width 3 line 145,266 145,476 line 370,266 370,476
"""+rows+"""
stroke none fill '#303d40' font-size 24 text 48,170 'IN' text 226,136 'CH A'
text 226,221 'CH B' text 408,170 'REC' text 40,296 'SHIFT' text 164,296 'CARRIER'
text 40,340 '04 00' text 164,340 'LOCKED' text 40,380 '06 00'
fill '#923825' text 164,380 'LOSS' text 395,380 '02'
""")
ticks=''
for i in range(41):
    a=(i-20)*.041
    r=300
    q=r-(39 if i%5==0 else 19)
    ticks+=f"stroke {'#ab321c' if i>33 else '#282623'} stroke-width 5 line {256+r*sin(a)},{406-r*cos(a)} {256+q*sin(a)},{406-q*cos(a)} "
dial=plate('Voltmeter',ticks+"""
stroke none fill '#292720' font-size 42 text 35,163 '0' text 219,87 '300' text 401,163 '600'
font-size 72 text 228,318 'V'
font-size 26 text 174,472 'AC  60 Hz'

fill '#282623' circle 256,406 281,406
""")

# Modelling coordinates are annex X, height, depth. Swap to Blender Z-up.
def vec(p):
    return Vector((p[0],p[2],p[1]))

groups={}
@lru_cache(None)
def casting(w,h,d,b,projected):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(w,d,h),verts=list(bm.verts))
    if b:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=b,segments=1 if projected else 2,affect='EDGES')
    bm.normal_update()
    faces=[([v.co.copy() for v in f.verts],f.normal.copy()) for f in bm.faces]
    bm.free()
    return faces

FORMWORK = 4.0  # js/textures.js TEX.formwork
UP = Vector((0,0,1))

def concrete_uv(pts,n,origin):
    # Project in metres onto the finished face, including diagonal chamfers.
    u = UP.cross(n).normalized() if abs(n.z)<.99 else Vector((1,0,0))
    v = n.cross(u)
    return [((p-origin).dot(u)/FORMWORK, -(p-origin).dot(v)/FORMWORK) for p in pts]

def box(mat,x,y,z,w,h,d,b=0,interior=None,align=False,reveal=None):
    center=vec((x,y,z))
    projected=mat in ('Portal','Stone','Slab','PocketDoor','RoofSnow')
    # Shear has tie centres every metre, half a metre from the panel lines.
    origin=Vector((x-.5,z-.5,.16)) if align else Vector((-.5,-.5,0))
    for pts,n in casting(w,h,d,b,projected):
        axis=max(range(3),key=lambda i:abs(n[i]))
        u,v=[(1,2),(0,2),(0,1)][axis]
        finish='Stone' if interior and n.dot(Vector(interior))>.99 else mat
        if reveal and n.dot(Vector(reveal))>.99:
            finish="Stone"
        if projected:
            uv=concrete_uv([center+p for p in pts],n,origin)
        elif mat in ('Trace','Log','Meter'):
            uv=[(.5+p[u]/(w,d,h)[u],.5-p[v]/(w,d,h)[v]) for p in pts]
        else:
            scale=1.35
            uv=[((p[u]+center[u])/scale,-(p[v]+center[v])/scale) for p in pts]
        groups.setdefault(finish,[]).append(([center+p for p in pts],n,uv))

def pipe(mat,r,*path,sampled=False):
    # Quadratic elbows with parallel transported cross sections.
    points=list(map(vec,path))
    spine=[points[0]]
    for a,b,c in zip(points,points[1:],points[2:]):
        p=b+(a-b)*.42
        q=b+(c-b)*.42
        for i in range(8):
            t=i/7
            spine.append(p*(1-t)**2+b*(2*t*(1-t))+q*t*t)
    spine.append(points[-1])
    if sampled: spine=points
    axis=(spine[1]-spine[0]).orthogonal().normalized()
    rings=[]
    for i,p in enumerate(spine):
        tangent=(spine[min(i+1,len(spine)-1)]-spine[max(0,i-1)]).normalized()
        second=tangent.cross(axis).normalized()
        axis=second.cross(tangent)
        rings.append([p+r*(axis*cos(j*pi/6)+second*sin(j*pi/6)) for j in range(12)])
    faces=groups.setdefault(mat,[])
    for a,b in zip(rings,rings[1:]):
        for j in range(12):
            pts=[a[j-1],a[j],b[j],b[j-1]]
            n=(pts[1]-pts[0]).cross(pts[3]-pts[0]).normalized()
            faces.append((pts,n,[(0,0),(.03,0),(.03,.4),(0,.4)]))
    for ring in [rings[0][::-1],rings[-1]]:
        n=(ring[1]-ring[0]).cross(ring[2]-ring[0]).normalized()
        faces.append((ring,n,[(p.x,p.z) for p in ring]))

def gland(x,z):
    # Leave a clear bore through the plate, ferrule and rubber strain relief.
    for side in (-1,1):
        box('Iron',x+side*.087,.006,z,.07,.024,.16,.004)
        box('Iron',x,.006,z+side*.066,.104,.024,.028,.003)
    for mat,profile in [
        ('Zinc',[(.065,.018),(.065,.047),(.057,.055),(.042,.055),(.042,.018),(.065,.018)]),
        ('Black',[(.051,.055),(.051,.085),(.046,.104),(.041,.104),(.041,.055),(.051,.055)])]:
        for i in range(12):
            for a,b in zip(profile,profile[1:]):
                pts=[vec((x+r*cos(t),y,z+r*sin(t))) for (r,y),t in
                     [(a,i*pi/6),(a,(i+1)*pi/6),(b,(i+1)*pi/6),(b,i*pi/6)]]
                n=(pts[1]-pts[0]).cross(pts[3]-pts[0]).normalized()
                groups.setdefault(mat,[]).append((pts,n,[(0,0),(.04,0),(.04,.04),(0,.04)]))

# Square-edged skins wrap the 190 mm track. Stagger their joints
# 40 mm above the solid lintel core so no seam crosses the wall.
for z,inside in [(-.2575,None),(-.0225,(0,1,0))]:
    for side in (-1,1):
        box('Portal',side*2.175,1.27,z,2.45,2.54,.045,interior=inside,
            reveal=(-side,0,0) if inside else None)
    box('Portal',0,2.52,z,1.9,.04,.045,interior=inside)
    box('Portal',0,3.14,z,6.8,1.2,.045,interior=inside)
box('Portal',0,3.12,-.14,6.8,1.24,.19)
# Recess the fixed stop to -0.99 so the closed leaf can lap both reveals.
# Bury the stop and pocket end 25 mm into each skin, clear of the room face.
box('Portal',-2.195,1.25,-.14,2.41,2.5,.24)
box('Portal',3.2,1.25,-.14,.4,2.5,.24)
for side in (-1,1):
    box('Portal',side*3.64,4.51,1.42,.31,.24,6.24,.03)
    box('Portal',side*5.1,1.18,3.14,3.48,4.12,5.22,.04)
    box('Portal',side*5.12,3.38,3.64,3.54,.38,6.65,.035)
    for x in (3.32,4.95,6.52):
        front=-.53 if x==3.32 else .16
        top=4.13 if x==3.32 else 3.24
        box('Portal',side*x,(top-.88)/2,front+.43,.46,top+.88,.86,.03,align=True)
    # Stagger the two returns 40 and 70 mm behind the room face at |x|=3.
    for inner,y,w,h,d in [(3.04,-.44,.94,.94,6.7),(3.07,.17,.72,.34,6.37)]:
        box('Portal',side*(inner+w/2),y,2.42,w,h,d,.03)
        box('Portal',side*5.18,y,2.74,3.36,h,d-.96,.03)
    # Meet the skin at depth -.045 without overlapping its reveal face.
    # The flush Stone reveal ends 12 mm short of the moving leaf.
    box('Stone',side*1.07,1.25,-.055,.24,2.5,.02)
    box('Portal',side*1.07,1.25,-.46,.24,2.5,.36,align=True)
box('Portal',0,2.695,-.46,2.38,.39,.36,align=True)
# A single sliding leaf with uninterrupted concrete faces.
box('PocketDoor',0,1.249,-.14,1.95,2.468,.126,.014)
box('Iron',.975,2.493,-.14,3.85,.012,.17)
box('Iron',.975,.005,-.14,3.85,.01,.17)
# Sink the wall tops into the roof and the side returns into both
# end walls. Keep the exposed planes at depth 0 / 6 and height 3.7.
box('Portal',0,3.94,2.45,7.1,.48,7.9,.035,interior=(0,0,-1))
box('Portal',0,1.87,6.2,6.8,3.74,.4,interior=(0,-1,0))
box('Portal',0,4.29,2.2,7.82,.34,8.04,.04)
box('Portal',0,4.52,-1.59,7.68,.24,.32,.03)
# Seat the windpack 5 mm into the roof and its raised perimeter.
# Keep the deck cap inside the rails and run the front strip across both ends.
box('RoofSnow',0,4.495,2.39,6.98,.08,7.6,.018)
box('RoofSnow',0,4.675,-1.59,7.62,.08,.28,.018)
for side in (-1,1):
    box('RoofSnow',side*3.64,4.665,1.555,.27,.08,5.93,.018)
    # Bridge both walkway ends to the divider bases. Extend the buried
    # return behind the curb only outside the interior floor footprint.
    box('Portal',side*3.49,-.31,-.83,1.26,.62,1.66)
    box('Portal',side*3.6,-.31,.32,1.04,.62,.64)
box('Slab',0,-.16,3,3.92,.32,6)
entries={-1:[5.65,5.85],1:[5.3,5.5,5.7]}
for s in [-1,1]:
    box('Portal',s*3.19,1.865,3,.38,3.73,6.08,interior=(-s,0,0))
    box('Slab',s*2.82,-.16,3,1.16,.32,6)
    box('Black',s*2.1,-.2,3,.28,.24,6)
    for x in [1.98,2.22]:
        box('Iron',s*x,-.032,3,.028,.05,6)
    for i in range(120):
        z=.025+.05*i
        if not any(abs(z-drop)<.085 for drop in entries[s]):
            box('Zinc',s*2.1,-.011,z,.27,.019,.019)
    # Gland covers replace grate bars at the cable penetrations.
    for z in entries[s]:
        gland(s*2.1,z)
    box('Ochre',s*1.84,.002,3,.055,.003,6)
    for z in [1,3,5]:
        box('Stone',s*2.89,1.85,z,.24,3.7,.38,.03)
        box('Iron',s*2.87,.19,z,.27,.38,.41,.01)
    box('Iron',s*2.995,.12,3,.07,.24,6)
for z in [1,3,5]:
    box('Stone',0,3.54,z,5.65,.33,.38,.025)
box('Ochre',0,.002,3.97,3.64,.003,.06)

# Retain the telemetry desk footprint. The CRT base sits at 1.71 - .525.
box('Slate',0,1.06,5.29,3.36,.14,1.4,.025)
box('Iron',-.87,1.155,5.33,1.3,.06,1.08,.012)
box('Zinc',0,1.09,4.59,3.29,.026,.016)
for x in (-1.48,1.48):
    box('Iron',x,.5,5.3,.29,1,1.16,.022)
    box('Slate',x,.045,5.3,.44,.09,1.35,.012)
    for z in (4.68,5.92):
        for dx in (-.16,.16):
            pipe('Zinc',.034,(x+dx,.08,z),(x+dx,.125,z))
box('Iron',0,.78,5.82,2.9,.34,.09,.016)

def disc(mat,x,y,z,r,d):
    pipe(mat,r,(x,y,z),(x,y,z-d))

# Bolted recorder chassis, tape transport above the scope and gain bank.
box('Slate',.64,1.79,5.41,1.53,1.32,.93,.03)
for x in (-.067,1.347):
    box('Iron',x,1.79,4.94,.09,1.27,.07,.012)
    for y in (1.2,1.74,2.37):
        disc('Zinc',x,y,4.91,.026,.023)
    pipe('Zinc',.017,(x,1.91,4.92),(x,1.91,4.81),(x,2.24,4.81),(x,2.24,4.92))
box('Iron',.64,2.075,4.94,1.3,.68,.046,.012)
for x in (.32,.96):
    disc('Black',x,2.12,4.93,.256,.068)
    disc('Zinc',x,2.12,4.87,.24,.032)
    for j in range(5):
        a=j*2*pi/5
        disc('Black',x+.154*cos(a),2.12+.154*sin(a),4.84,.059,.008)
    disc('Iron',x,2.12,4.84,.083,.05)
    disc('Ochre',x,2.12,4.795,.034,.02)
    disc('Zinc',x,1.82,4.93,.042,.09)
box('Black',.64,1.82,4.89,.66,.025,.022)
box('Slate',.64,1.82,4.91,.26,.12,.09,.014)
box('Black',.36,1.44,4.95,.65,.46,.12,.035)
box('Trace',.36,1.44,4.833,.55,.36,.012)
for x in (.85,1.14):
    box('Meter',x,1.57,4.94,.25,.175,.054)
    pipe('Ochre',.004,(x,1.517,4.91),(x+(.044 if x<1 else -.025),1.62,4.91))
    disc('Black',x,1.337,4.95,.098,.13)
    disc('Zinc',x,1.337,4.83,.073,.03)
    box('Iron',x,1.38,4.797,.012,.056,.01)
for i,mat in enumerate(('Standby','Record')):
    disc('Iron',.57+i*.14,1.713,4.94,.046,.075)
    disc(mat,.57+i*.14,1.713,4.87,.03,.021)
for i in range(13):
    box('Black',1.406,2.19,5.12+i*.054,.012,.19,.025)
for i,z in enumerate(entries[1]):
    y=1.33+i*.19
    pipe('Zinc',.064,(1.39,y,z),(1.49,y,z))
    pipe('Black',.041,(1.49,y,z),(1.92+i*.08,y-.05,z),
         (1.89+i*.09,.65,z-.09),(2.1,.24,z),(2.1,-.075,z))

# Service log between the first two ribs. Local +depth reads left to right.
box('Iron',-2.955,1.73,2,.1,1.27,1.5,.023)
box('Log',-2.9,1.73,2,.012,1.15,1.38)
for z in (1.31,2.69):
    for y in (1.16,2.3):
        pipe('Zinc',.022,(-2.91,y,z),(-2.88,y,z))

# Suspended ladder tray and cable drops.
for z in [5.39,5.86]:
    box('Zinc',0,3.16,z,6,.14,.032,.006)
    for x in [-2.48,-.18,2.38]:
        pipe('Iron',.019,(x,3.1,z),(x,3.72,z))
for i in range(48):
    box('Iron',-2.94+i*.125,3.11,5.63,.044,.033,.48)
box('Iron',-1.92,3.18,5.63,.48,.16,.48,.016)
span=1.42
for u in (-span,span):
    box('Iron',u,3.12,5.18,.08,.09,.4)
for i in range(5):
    x=.1225+i*.25
    z=5.47+i*.078
    m='Ochre' if i==2 else 'Black'
    pipe(m,.031,(-1.68,3.18,z),(x-.22,3.18,z),(x,3.18,z),(x,2.98,z),(x,2.46,z))
    pipe('Zinc',.057,(x,2.44,z),(x,2.54,z))
    # Loose return bundle hangs from the front rail, clear of the rungs.
    scale=2.65+i*.28
    path=[(u,3.09+scale*(cosh(u/scale)-cosh(span/scale)),5.32-.066*i)
          for j in range(17) for u in [span*(j/8-1)]]
    pipe(m,.026,*path,sampled=True)
for i in range(3):
    x=-1.7525-i*.125
    pipe('Black',.027,(x,3.14,5.82),(x,2.78,5.91),(x,1.88,5.91))
    pipe('Zinc',.04,(x,1.86,5.91),(x,1.96,5.91))
box('Steel',-1.92,1.61,5.88,.55,.56,.24,.026)
box('Iron',-1.92,1.61,5.88,.568,.04,.258)
for i,z in enumerate(entries[-1]):
    x=-2.1+.18*i
    pipe('Zinc',.051,(x,1.25,5.84),(x,1.33,5.84))
    pipe('Black',.032,(x,1.25,5.84),(x,.96,5.84),
         (-2.18+.18*i,.59,z),(-2.1,.24,z),(-2.1,-.075,z))
for i in range(2):
    x=-2.04+i*.24
    pipe('Iron',.078,(x,1.48,5.77),(x,1.48,5.65))
    pipe('Black',.047,(x,1.48,5.66),(x,1.48,5.59))
    # Loop outside the shelf edge, then turn into separate rear jacks.
    h=1.46+i*.14
    pipe('Black',.021,(x,1.48,5.59),(x,1.21,5.48),(-1.85,.73+i*.15,5.56),
         (-1.63+i*.07,.96,5.72),(-1.63+i*.07,h,5.89),(-1.27+i*.13,h,5.91),
         (-1.27+i*.13,h,5.82))
    pipe('Iron',.046,(-1.27+i*.13,h,5.785),(-1.27+i*.13,h,5.85))
# Spun enamel pendant with a rolled lip and a frosted convex diffuser.
def pendant(mat,profile):
    for j in range(20):
        for a,b in zip(profile,profile[1:]):
            pts=[vec((.12+r*cos(t),y,2.53+r*sin(t))) for (r,y),t in
                 [(a,j*pi/10),(a,(j+1)*pi/10),(b,(j+1)*pi/10),(b,j*pi/10)]]
            n=(pts[1]-pts[0]).cross(pts[3]-pts[0]).normalized()
            groups.setdefault(mat,[]).append((pts,n,[(p.x,p.z) for p in pts]))

pipe('Iron',.105,(.12,3.64,2.53),(.12,3.7,2.53))
pipe('Black',.019,(.12,3.33,2.53),(.12,3.64,2.53))
pipe('Iron',.082,(.12,3.19,2.53),(.12,3.34,2.53))
pendant('Enamel',[(.19,3.005),(.394,2.985),(.397,3.024),(.142,3.22),(.079,3.24)])
pendant('Zinc',[(.387,2.98),(.408,2.98),(.408,3.006),(.39,3.012)])
pendant('Diffuser',[(.001,2.89),(.107,2.905),(.17,2.95),(.2,3.015)])

# Export indexed geometry directly, without the Blender glTF add-on.
def attribute(rows):
    dims=len(rows[0])
    raw=struct.pack('<%df'%(dims*len(rows)),*(v for row in rows for v in row))
    doc['accessors'].append(dict(bufferView=view(raw),componentType=5126,count=len(rows),
        type='VEC'+str(dims),min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows)))))
    return len(doc['accessors'])-1

def node(name,**kwargs):
    doc['nodes'].append(dict(name=name,**kwargs))
    return len(doc['nodes'])-1

roots=doc['scenes'][0]['nodes']
verts,polys=[],[]
for mat,faces in groups.items():
    if mat=='PocketDoor': continue
    for pts,n,uv in faces:
        polys.append(tuple(range(len(verts),len(verts)+len(pts))))
        verts.extend(pts)
tree=BVHTree.FromPolygons(verts,polys)
rays=[Vector((cos(i*2.4)*sqrt(1-z*z),sin(i*2.4)*sqrt(1-z*z),z))
      for i in range(32) for z in [(i+.5)/16-1]]

def shade(p,n):
    total=0
    for ray in rays:
        weight=n.dot(ray)
        if weight<=0: continue
        dist=tree.ray_cast(p+n*.003,ray,.62)[3]
        if dist is not None: total+=weight*(1-dist/.62)
    return max(.34,1-total*.092)

def xyz(p):
    return (p.x,p.z,-p.y)

colors={'Black':(.45,.44,.5),'Conduit':(.55,.94,.69),'Iron':(.69,.67,.72),'Zinc':(1.29,1.26,1.21),
        'Ochre':(1.55,1.05,.32),'Slate':(.62,.76,.85),'Standby':(.28,.62,.4),'Record':(.84,.48,.15),'Enamel':(.39,.44,.47)}
for mat,faces in groups.items():
    tint=colors.get(mat,(1,1,1))
    # Subdivide broad surfaces for smooth contact shade and light falloff.
    bm=bmesh.new()
    uv_layer=bm.loops.layers.uv.new()
    for pts,n,uv in faces:
        face=bm.faces.new([bm.verts.new(p) for p in pts])
        for loop,coord in zip(face.loops,uv): loop[uv_layer].uv=coord
    if mat in ('Stone','Portal','Slab','Door'):
        edges=[e for e in bm.edges if e.calc_length()>.68]
        bmesh.ops.subdivide_edges(bm,edges=edges,cuts=12,use_grid_fill=True)
    bm.normal_update()
    mesh=bpy.data.meshes.new(mat)
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(mat,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    pos,norm,uvs,ao,indices=[],[],[],[],[]
    lookup={}
    coords=mesh.uv_layers.active.data
    for tri in mesh.loop_triangles:
        for j in tri.loops:
            loop=mesh.loops[j]
            k=loop.vertex_index
            if k not in lookup:
                lookup[k]=len(pos)
                p=mesh.vertices[k].co
                n=tri.normal
                pos.append(xyz(p))
                norm.append(xyz(n))
                uvs.append(tuple(coords[j].uv))
                a=1 if mat in ('RoofSnow','Diffuser','PocketDoor','Standby','Record') else shade(p,n)
                if mat in ('Stone','Portal','Slab'):
                    a=1-(1-a)*(.28 if mat=='Portal' else .52)
                ao.append((a,a,a))
            indices.append(lookup[k])
    attrs=dict(POSITION=attribute(pos),NORMAL=attribute(norm),TEXCOORD_0=attribute(uvs),COLOR_0=attribute(ao))
    doc['accessors'].append(dict(bufferView=view(struct.pack('<%dI'%len(indices),*indices)),
                                  componentType=5125,count=len(indices),type='SCALAR'))
    tex={'RoofSnow':snow,'PocketDoor':stone,'Enamel':metal,'Black':metal,'Iron':metal,'Zinc':metal,'Stone':stone,'Portal':stone,'Slab':stone,'Trace':trace,'Log':log,'Meter':dial}.get(mat,enamel)
    pbr=dict(baseColorTexture=dict(index=tex),baseColorFactor=[*(min(1,c)**2.2 for c in tint),1],
             metallicFactor=0,roughnessFactor=.76)
    if mat=='Diffuser': pbr.pop('baseColorTexture')
    doc['materials'].append(dict(name=mat,pbrMetallicRoughness=pbr,extras=dict(tint=tint)))
    if mat=='Diffuser': doc['materials'][-1]['emissiveFactor']=[1,.86,.62]
    prim=dict(attributes=attrs,indices=len(doc['accessors'])-1,material=len(doc['materials'])-1)
    doc['meshes'].append(dict(name=mat,primitives=[prim]))
    index=node(mat,mesh=len(doc['meshes'])-1)
    roots.append(index)

doc['buffers']=[dict(byteLength=len(buf))]
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out=Path(__file__).resolve().parents[1]/'models/east_room.glb'
out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(buf),len(header),b'JSON')
                +header+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print(out, out.stat().st_size)
