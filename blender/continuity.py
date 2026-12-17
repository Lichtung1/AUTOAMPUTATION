"""Run series4_maps.py first. blender -b --factory-startup -noaudio --python-exit-code 1 -P blender/continuity.py"""
import sys, math, json, struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'.tmp/series4-deps'),str(root/'blender')]
import bpy,bmesh
from mathutils import Vector as V
from math import sin,cos,pi

sys.dont_write_bytecode=True
import cartridge
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.fps=24
scene.frame_start=0
scene.frame_end=480
folder=root/'blender/series4'
for o in scene.objects:
    o.location=(-1.44,0,.969)
    o.rotation_euler.x=-pi/2+.14
# Named finishes share a single atlas and sampler set.
E,O,D,A,C,R,P,L,MARK,KEYS,CRT,TAG,LED,DIAL,GRIP,STAMP=range(16)
atlas=bpy.data.images.load(str(folder/'Albedo.png'))
atlas.pack()
def paint(name,alpha=1,tint=(.27,.36,.39)):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nt=mat.node_tree
    shader=nt.nodes.get('Principled BSDF')
    if alpha<1:
        shader.inputs['Alpha'].default_value=alpha
        shader.inputs['Base Color'].default_value=(*tint,1)
        shader.inputs['Roughness'].default_value=.16
        mat.blend_method='BLEND'
        mat.use_backface_culling=True
        return mat
    node=nt.nodes.new('ShaderNodeTexImage')
    node.location=(-530,220);node.image=atlas;node.interpolation='Closest'
    nt.links.new(node.outputs[0],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.78
    shader.inputs['Metallic'].default_value=.09
    return mat
metal=paint('Series 4 | Enamel • lacquer • anodized steel • copper')
glass=paint('Reinforced portal',.13)

screen=metal.copy();screen.name='Amber phosphor'
# Coordinates below are millimetres. X right, Y towards the wall, Z up.
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
axes=[(Y,Z,X),(X,Z,-Y),(X,Y,Z)]
groups={}
origins={}
def part(name,pivot=(0,0,0),mat=metal):
    global current
    current=name
    if name not in groups:
        groups[name]=([],[],[],mat)
        origins[name]=V(pivot)
def add(tile,points,faces,uv=None,face_uv=None):
    verts,polys,loops,_=groups[current]
    off=len(verts)
    pts=[V(p) for p in points]
    verts.extend((p-origins[current])*.001 for p in pts)
    for index,face in enumerate(faces):
        mapping=face_uv.get(index) if face_uv else None
        polys.append(tuple(off+i for i in face))
        if not uv and not mapping:
            a,b,c=[pts[i] for i in face[:3]]
            normal=(b-a).cross(c-a)
            u,v,_=axes[max(range(3),key=lambda i:abs(normal[i]))]
        for corner,i in enumerate(face):
            if mapping:s,t=mapping[corner]
            elif uv:s,t=uv[i]
            else:
                s=.5+.472*math.sin(pts[i].dot(u)/998)
                t=.5+.475*math.sin((pts[i].dot(v)-665)/680)
                if tile<=R:t=.015+.45*t
            loops.append(((tile%4+.006+s*.988)/4,1-(tile//4+.994-t*.988)/4))
def prism(tile,profile,a,b,axis=0,bevel=0,seg=3):
    u,v,w=axes[axis]
    n=len(profile)
    pts=[u*x+v*y+w*d for d in (a,b) for x,y in profile]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    seg=2 if bevel<30 else 3
    if bevel>=14:
        bm=bmesh.new()
        vs=[bm.verts.new(p) for p in pts]
        for f in faces:bm.faces.new([vs[i] for i in f])
        bm.normal_update()
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=seg,affect='EDGES',clamp_overlap=True)
        bm.verts.index_update()
        pts=[v.co.copy() for v in bm.verts]
        faces=[tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
    add(tile,pts,faces)
def box(tile,x,y,z,w,d,h,b=0,seg=2):
    prism(tile,[(x-w/2,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)],z-h/2,z+h/2,2,b,seg)
def turned(tile,p,profile,axis=1,n=32,cap=True,chip=False):
    n=min(n,20)
    u,v,w=axes[axis]
    pts=[];uv=[];faces=[]
    for r,d in profile:
        for i in range(n):
            a=2*pi*i/n
            rr=r- (min(r*.14,9) if chip and abs(a-pi)<.10 else 0)
            pts.append(V(p)+rr*(u*cos(a)+v*sin(a))+w*d)
            if tile in (MARK,DIAL,STAMP):
                uv.append((.5+.5*cos(a)*r/profile[-1][0],.5+.5*sin(a)*r/profile[-1][0]))
            else:uv.append(((i%8)/8,(d-profile[0][1])/max(1,profile[-1][1]-profile[0][1])))
    # Split the UV seam without splitting the normals or changing the mesh.
    face_uv={}
    machined=tile in (A,C) and axis==0 and profile[0][0]>=35
    for j in range(len(profile)-1):
        for i in range(n):
            k=j*n+i;h=j*n+(i+1)%n
            if machined:
                span=profile[-1][1]-profile[0][1]
                lo,hi=[.987-.465*(depth-profile[0][1])/span for _,depth in profile[j:j+2]]
                face_uv[len(faces)]=[(i/n,lo),((i+1)/n,lo),((i+1)/n,hi),(i/n,hi)]
            faces.append((k,h,h+n,k+n))
    if cap:faces.extend([list(reversed(range(n))),list(range(len(pts)-n,len(pts)))])
    add(tile,pts,faces,uv if tile in (MARK,DIAL,STAMP,GRIP) else None,face_uv)
def cyl(tile,x,y,z,r,length,axis=1,n=24,b=0,chip=False):
    n=min(n,20 if r>=55 else 16 if current in ("Key06","U1_Jog","U1_Spindle") else 12 if r>=22 else 8)
    if r<100 or b<4 or (axis==0 and current!="Key06"):b=0
    h=length*.5
    prof=[(r,-h),(r,h)] if not b else [(r-b,-h),(r,-h+b),(r,h-b),(r-b,h)]
    turned(tile,(x,y,z),prof,axis,n,chip=chip)
def tor(tile,p,r,wire,axis=1,n=36,m=8):
    turned(tile,p,[(r+wire*cos(j*2*pi/m),wire*sin(j*2*pi/m)) for j in range(m+1)],axis,n,False)
def tube(tile,path,r,n=12):
    n=16 if r>=18 else 8
    pts=[];faces=[];path=list(map(V,path))
    u=None
    for j,p in enumerate(path):
        w=(path[min(len(path)-1,j+1)]-path[max(j-1,0)]).normalized()
        u=w.orthogonal().normalized() if u is None else (u-w*u.dot(w)).normalized()
        v=w.cross(u)
        for i in range(n):
            a=2*pi*i/n
            pts.append(p+r*(u*cos(a)+v*sin(a)))
            if j:
                k=j*n+i;h=j*n+(i+1)%n
                faces.append((k-n,h-n,h,k))
    add(tile,pts,faces)
def cord(tile,ctrl,r,n=12,steps=18):
    steps=5 if r>=18 else 3
    a,b,c,d=map(V,ctrl)
    tube(tile,[a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3 for t in [j/steps for j in range(steps+1)]],r,n)
def patch(tile,x,y,z,w,h,axis=1):
    u,v,_=axes[axis]
    uv=[(0,0),(1,0),(1,1),(0,1)]
    mapped=[(s,.802+.198*t) for s,t in uv] if tile==LED else uv
    if tile==TAG:mapped=[(s*.526,.315*t) for s,t in uv]
    add(tile,[V((x,y,z))+u*((s-.5)*w)+v*((t-.5)*h) for s,t in uv],[(0,1,2,3)],mapped)
def outline(w,h,r,n):
    return [(sx*(w/2-r)+r*cos(a),sy*(h/2-r)+r*sin(a)) for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for a in [(j+i/n)*pi/2 for i in range(n+1)]]
def rim(tile,x,y,z,w,h,r,sections,n=10):
    pts=[];faces=[]
    n=3
    count=4*(n+1)
    for j,(inset,depth) in enumerate(sections):
        for i,(u,v) in enumerate(outline(w-2*inset,h-2*inset,max(5,r-inset*.54),n)):
            pts.append((x+u,y-depth,z+v))
            if j:
                k=j*count+i;l=j*count+(i+1)%count
                faces.append((k-count,l-count,l,k))
    # Silk-screen the long, flat sections and leave the rolled corners bare.
    bare=[]
    for index,face in enumerate(faces):
        section,edge=divmod(index,count)
        if edge%4==3 and ((tile==E and section==4) or (tile==R and section==0)):
            t=.49 if tile==E else .40
            add(TAG,[pts[i] for i in face],[(0,1,2,3)],[(0,t),(1,t),(1,t-.074),(0,t-.074)])
        else:bare.append(face)
    add(tile,pts,bare)
def bolt(x,y,z,size=9,axis=1):
    if size>=12:cyl(A,x,y,z,size,10,axis,6)
def dial(x,y,z,r):
    cyl(D,x,y,z,r+4,21,1,32,2)
    cyl(DIAL,x,y-12,z,r,4,1,36)
def knob(x,y,z,r=14):

    cyl(GRIP,x,y-12,z,r,25,1,32,2)

    box(E,x,y-24.6,z+r*.48,2,1,r*.7)
def lamp(x,y,z,on=True):

    cyl(L if on else O,x,y-4,z,5,9,1,16,1)
# Unit 01 • cantilevered console, sweep the wing cross-section through the case.
T=-950
part('U1_Frame')
wing=[(168,0),(820,0),(820,1320),(740,1450),(275,1450),(208,931),(184,867),(170,784),(-120,784),(-120,697),(182,595),(212,145)]
# CCW in the YZ section
# Set the centre casting behind the CRT backplate. Keep the side wings proud.
prism(D,wing[:5]+[(250,931),wing[6]]+[(170,697)]+wing[9:],T-303,T+303,0,16,4)
for s in [-1,1]:
    a=T+s*306
    prism(O,wing,a-10,a+10,0,7,4)
    a=T+s*331
    prism(E,wing,a-18,a+18,0,15,6)
    box(E,T+s*292,469,17,136,694,34,7,3)
    for y in [158,772]:bolt(T+s*313,y,37,14,2)
    for j in range(5):box(R,T+s*349,560,141+j*28,3,235,7)
    cyl(MARK,T+s*350,453,475,76,3,0,56)
    cyl(R,T+s*350,435,1170,50,5,0,40)
    cyl(GRIP,T+s*354,435,1170,39,9,0,36,2)
    for y,z in [(281,975),(327,1369),(737,1207),(247,470)]:bolt(T+s*349,y,z,8,0)
box(D,T,204,310,515,32,484,14,3)
box(R,T,184,318,475,12,405,8)
box(D,T,176,318,465,9,395,5)
add(D,[(T+u,171,318+v) for u,v in [(-228,-191),(228,-191),(228,191),(-228,191)]],
    [(0,1,2,3)],[(0,.51),(1,.51),(1,1),(0,1)])
box(R,T-140,168,170,114,6,65)
patch(TAG,T-140,164.6,170,104,55)
box(R,T+172,165,443,38,12,57,4)
box(A,T+172,157,446,15,6,32,2)
for i in range(-13,14):box(R,T+15*i,191,76,7,24,47,2,1)
for x in [-203,203]:
    for z in [155,490]:bolt(T+x,170,z,7)
# Upper phosphor, 4:3 bowed face with a deep black rubber boot.
box(E,T,345,1173,645,213,550,36,7)
rim(E,T,248,1170,656,562,55,[(0,0),(1,47),(4,55),(10,62),(19,66),(27,66)],12)
rim(O,T,248,1170,656,562,55,[(25,66),(32,69),(39,68),(45,63),(47,44)],12)
rim(R,T,248,1170,656,562,55,[(46,50),(57,51),(65,43),(71,17),(75,8)],12)
# The slate chassis passes behind this glass.
part('U1_CRT',(0,0,0),screen)
pts=[];faces=[];uv=[]
for j in range(9):
    for i in range(13):
        u=i/12;v=j/8
        pts.append((T+(u-.5)*530,194-20*(1-(2*u-1)**2)*(1-(2*v-1)**2),1170+(v-.5)*401))
        uv.append((u,v))
        k=j*13+i
        if i*j:faces.append((k-14,k-13,k,k-1))
add(CRT,pts,faces,uv)
part('U1_Fascia')
box(D,T,181,897,597,102,94,7)
for j in range(2):
    for k in range(4):knob(T-254+k*59,130,874+j*43)
    for i in range(3):lamp(T+139+i*47,130,867+j*47,(i+j)%2)
dial(T+19,121,897,41)
for i in range(3):
    x=T+93+i*48
    cyl(A,x,118,887,8,26,1,16)
    tube(A,[(x,103,887),(x,84,894)],3,8)
    cyl(R,x,83,894,5,12,1,12)
add(LED,[(T+x,129,z) for x,z in [(-289,850),(280,850),(280,936),(-289,936)]],
    [(0,1,2,3)],[(0,0),(1,0),(1,.105),(0,.105)])
part('U1_Toggle',(T+257,112,884))
cyl(A,T+257,116,884,12,30)
tube(A,[(T+257,103,884),(T+257,67,884)],5)
cyl(O,T+257,69,884,8,16)
part('U1_Deck')
# Open well. The sloped bed is continuous with the front edge of the casting.
cx=T-157
left,right=cx-89,cx+89
def bed(y):return (957+(y-120)*math.tan(.14))/1.26
for l,r in [(T-303,left),(right,T+303)]:
    prism(D,[(0,697),(273,697),(273,799.5),(8,799.5),(0,791)],l,r)
# Front, bottom, sloping lining, rear stop and two inner cheeks.
def across(tile,y,z,Y,Z):
    add(tile,[(left,y,z),(right,y,z),(right,Y,Z),(left,Y,Z)],[(0,1,2,3)])
across(D,0,697,0,bed(0))
across(D,273,697,0,697)
add(TAG,[(x,y,bed(y)) for x,y in [(left,0),(right,0),(right,232),(left,232)]],
    [(0,1,2,3)],[(.537,.018),(.606,.018),(.606,.307),(.537,.307)])
across(R,232,bed(232),232,799.5)
across(D,232,799.5,273,799.5)
across(D,273,799.5,273,697)
for x in (left,right):
    # Side blocks already supply the inside walls.
    box(O,x+(-4 if x==left else 4),173,801.5,8,121,4)
patch(LED,cx,-.5,723,149,32)
# Face-mounted bezel and red cap, both forward of the vertical front datum.
box(R,T+135,-4,747,116,8,54)
box(O,T+135,-12,747,98,8,40)
patch(TAG,T+135,-16.4,747,89,34)
# Recessed inspection pane with exposed loading mouth at its front edge.
part('U1_Smoke',(cx,120,798),paint('Smoked inspection glass',.16,(.12,.17,.16)))
box(R,cx,174,797,177,112,4)
# Aluminium binding marks the lip without covering the platter.
part('U1_Deck')
box(A,cx,116,797,177,4,4)
box(R,cx,111,797,177,6,4)
part('U1_Guides')
for x in (left-4,right+4):
    box(L,x,75,802,7,60,5)
part('U1_Eject',(T-277,61,806))
box(R,T-277,61,802,37,44,5)
box(E,T-277,61,808,29,34,7)
add(D,[(T-277+x,61+y,812) for x,y in [(-10,-4),(10,-4),(0,9)]],[(0,1,2)])
box(D,T-277,53,812,20,3,.7)
part('U1_Deck')
box(R,T-38,133,811,42,210,10)
part('U1_Meter')
add(LED,[(T-38+x,133+y,817) for x,y in [(-18,-98),(18,-98),(18,98),(-18,98)]],
    [(0,1,2,3)],[(0,0),(1,0),(1,1),(0,1)])
part('U1_Deck')
box(D,T+137,134,798,315,250,18,9)
add(TAG,[(T+x,y,807.5) for x,y in [(-17,110),(291,110),(291,259),(-17,259)]],
    [(0,1,2,3)],[(0,.51),(1,.51),(1,1),(0,1)])
for i in range(5):
    x=T+20+i*57
    part('U1_Deck')
    add(KEYS,[(x+u,66+v,807.5) for u,v in [(-28,-28),(28,-28),(28,44),(-28,44)]],
        [(0,1,2,3)],[((i+s)/5,.685+.315*t) for s,t in [(0,0),(1,0),(1,1),(0,1)]])
    if i==2:part('U1_Play')
    box(L if i==2 else E,x,66,814,46,32,12,4,3)
    add(KEYS,[(x+u,66+v,820.4) for u,v in [(-23,-16),(23,-16),(23,16),(-23,16)]],
        [(0,1,2,3)],[((i+.05+.90*s)/5,.688+.224*t) for s,t in [(0,0),(1,0),(1,1),(0,1)]])
part('U1_Jog',(T+55,181,831))
cyl(GRIP,T+55,181,827,60,37,2,64,4)
cyl(A,T+55,181,847,55,8,2,64,3)

ring=[(cos(i*pi/10),sin(i*pi/10)) for i in range(20)]
add(TAG,[(T+55+54*u,181+54*v,851.4) for u,v in ring],[tuple(range(20))],
    [((782+152*u)/1024,(163+152*v)/1024) for u,v in ring])
cyl(R,T+55,215,852,11,2,2,24)
part('U1_Deck')
for i in range(4):
    for j in range(3):
        box(E if i<3 else O,T+153+37*i,136+38*j,815,31,29,14,3,2)
        # Dedicated keycap artwork occupies the centre of the readout tile.
        cap=[(T+153+37*i+u,136+38*j+v,822.4) for u,v in
             [(-15,-14),(15,-14),(15,14),(-15,14)]]
        add(LED,cap,[(0,1,2,3)],[((i+s)/4,1-(336+(2-j)*232+(1-2*t)*112)/1024)
                    for s,t in [(0,0),(1,0),(1,1),(0,1)]])
# Full-height archive rotor. Front is -Y. The split sectors share a centre
# with the horizontal contacts but rotate independently about the depth axis.
H=475
Z0=1280
def arc(tile,y,ri,ro,depth,start=0,end=360,n=32):
    pts=[];faces=[]
    for j in range(n+1):
        a=(start+(end-start)*j/n)*pi/180
        for r,d in [(ri,0),(ro,0),(ro,depth),(ri,depth)]:
            pts.append((H+r*cos(a),y+d,Z0+r*sin(a)))
        if j:
            for k in range(4):
                if k==2 or (k and depth<=15):continue
                i=4*j+k;h=4*j+(k+1)%4
                # The long dimension follows the arc. The scale reads
                # clockwise with its baseline on the inner edge.
                indexed=(tile in (E,O) or (tile==R and depth==13))
                if k==0 and (indexed or (tile==C and depth==13)):
                    low,high=(.513,.99) if indexed else (.01,.465)
                    left,right=1-j/n,1-(j-1)/n
                    add(tile,[pts[q] for q in (i-4,h-4,h,i)],[(0,1,2,3)],
                        [(right,low),(right,high),(left,high),(left,low)])
                else:faces.append((i-4,h-4,h,i))
    if end-start<360 and depth>38:faces.extend([(0,1,2,3),(-1+len(pts),-2+len(pts),-3+len(pts),-4+len(pts))])
    add(tile,pts,faces)
part('U2_Frame')
box(D,H,501,154,1790,844,304,38)
box(A,H,87,144,1470,20,144,8)
box(R,H,69,144,1410,22,107)
patch(TAG,H-392,56,145,183,74)
for s in (-1,1):
    x=H+s*830
    prism(D,[(50,20),(940,20),(865,1490),(283,1490)],x-113,x+113,0,26)
    box(A,x,473,27,320,918,54,11)
    box(E,x,169,386,201,182,548,22)
    box(R,x,69,411,144,25,339,9)
    dial(x,49,508,54)
    patch(TAG,x,52,375,110,44)
    for i in [-1,1]:lamp(x+i*31,50,297,i==1)
    for i in range(3):
        cord(R,[(H+s*(710-i*57),640,1900),(H+s*(1060-i*71),728,2420),(H+s*(327+i*84),785,2300),(H+s*(321+i*67),813,2960)],27)
# Fixed laminated stator, recessed cobalt black throat
arc(D,260,605,1070,598)
arc(A,212,984,1065,75)
arc(R,124,819,985,173)
arc(C,114,947,961,21)
arc(D,98,610,845,206)
arc(A,87,606,627,50)
for i in range(12):
    a=i*30
    arc(E,58,843,1037,161,a+1,a+29,4)
    arc(D,47,918,1039,16,a+6,a+24,3)
    arc(C,37,967,1028,13,a+9,a+21,2)
    arc(L,40,861,884,26,a+13,a+17,1)
part('U2_Contacts')
patch(P,H,519,Z0,1232,1232)
arc(A,499,570,615,44)
arc(C,489,546,564,42)
for name,ri,ro,y,count in [('U2_Register',635,821,22,3),('U2_Index',497,598,159,6)]:
    part(name,(H,y,Z0))
    arc(D,y,ri,ro,105)
    arc(C,y-14,ri,ri+19,20)
    for i in range(count):
        a=i*360/count
        arc(A,y-18,ri+27,ro-8,25,a+3,a+360/count-3,36//count)
        arc(R,y-26,ri+34,ro-16,13,a+5,a+360/count-5,36//count)
        arc(O,y-36,ri+5,ro,38,a-5,a+5,2)
        arc(L,y-42,ri+18,ro-15,9,a-1,a+1,1)
        if count==3:
            for j in range(1,15,4):
                arc(L,y-32,ri+44,ri+(137 if j%5==0 else 86),9,a+j*8,a+j*8+1,1)
for s in [-1,1]:
    part("U2_Frame")
    cyl(D,H+s*550,380,Z0,126,124,0,48,9)
    cyl(A,H+s*444,380,Z0,50,217,0,48,4)
    for i in range(3):
        cyl(R,H+s*(526-20*i),380,Z0,98,7,0,16,2)
    for j in range(2):
        cord(R,[(H+s*(445+34*j),710,1660),(H+s*232,565,1490),(H+s*436,585,1370),(H+s*534,400,1332)],8)
    part('U2_Jaw'+str(s),(H+s*387,380,801))
    for x,r,h,tile in [(395,92,136,A),(368,122,91,D),(320,144,20,A),(303,116,21,D),(286,72,28,A)]:
        cyl(tile,H+s*x,380,801,r,h,0,48,5)
    for j in range(4):cyl(C if j%2 else L,H+s*(332+j*20),380,801,124,11,0,16)
    for i in range(8):
        a=i*pi/4
        bolt(H+s*305,380+125*cos(a),801+125*sin(a),9,0)
part('U2_Tray',(H,380,611))
box(D,H,329,595,790,360,54,10,3)
# Slotted phenolic bed and contoured saddles under the two steel collars.
box(A,H,329,624,780,354,13,4)
add(KEYS,[(H+x,329+y,631) for x,y in [(-383,-170),(383,-170),(383,170),(-383,170)]],
    [(0,1,2,3)],[(0,.01),(1,.01),(1,.65),(0,.65)])
for s in [-1,1]:
    x=H+s*194
    prism(E,[(246,631),(507,631),(507,728),(481,728),(436,680),(324,680),
             (279,728),(246,728)],x-21,x+21)
    box(D,H+s*357,329,646,31,326,32)
    cyl(C,H+s*314,329,643,14,299,1,8)
    box(L,H+s*281,147,596,112,7,11)
tube(A,[(H-163,155,598),(H-163,91,598),(H-145,80,598),(H+145,80,598),(H+163,91,598),(H+163,155,598)],12,16)
# One rigid pickup. Axis X, front face on negative X. Envelope 520 x 240.
part('Key06',(H,380,801))
def kc(t,x,r,l,n=20,b=2,chip=False):
    cyl(t,H+x,380,801,r,l,0,n,b,chip)
kc(D,7,59,506,20,3)
kc(A,0,73,387)
for x in [-103,-34,34,103]:kc(C,x,92,25,64,4)
for s in [-1,1]:
    kc(GRIP,s*151,83,38)
    kc(A,s*190,120,45,20,5)
    kc(D,s*166,92,7,20)
    kc(GRIP,s*224,87,12,20)
    kc(D,s*220,98,18)

    for i in [-1,1]:box(A,H+s*181,380+i*99,801,57,41,49,4,2)
kc(E,-240,88,37,20,3,True)
kc(A,238,72,30)
# Ceramic face points left, texture coordinates viewed from the coupling.
def leftface(tile,x,r,chip=False):
    points=[];uv=[]
    for i in range(20):
        a=i*pi/10; rr=r-(9 if chip and abs(a-pi)<.12 else 0)
        points.append((H+x,380-rr*cos(a),801+rr*sin(a)))
        uv.append((.5+.5*rr*cos(a)/r,.5+.5*rr*sin(a)/r))
    add(tile,points,[tuple(range(20))],uv)
leftface(STAMP,-259,84,True)
for dy,dz in [(0,53),(44,-30),(-44,-30)]:
    for tile,r in [(R,15),(C,10)]:cyl(tile,H-259.4,380+dy,801+dz,r,1 if tile==R else 1.2,0,16)
# Coupled supply and flexible returns, tied into the trough centreline.
part('Link')
for i in range(2):
    y=425+i*106
    for x in [-799,-536]:cyl(D,x,y,840,39,42,0,28,6)
    # Slack crosses the daylight gap between the two pedestals.
    mid=(-524+60*i,-28-69*i,330+i*86)
    cord(R,[(-535,y,840),(-531,y-164,842),(-523+80*i,-41-60*i,604),mid],23,16)
    cord(R,[mid,(-525+57*i,-26-75*i,144),(-580,269,198),(-799,y,375)],23,16)
    for x,z in [(-799,375),(-536,840)]:
        for k in range(2):cyl(A if not k else R,x+(1 if x<-500 else -1)*k*17,y,z,33-k,16,0,16)
for x in [-1100,-1020,470,550]:
    y=154 if x<0 else 60
    for j in range(2):cyl(A if not j else R,x,y-33*j,156,39-5*j,33,1,16,2)
    cord(R,[(x,y-60,156),(x,-235,156),(x,-181,20),(x,-377,20)],21,14)
    cord(R,[(x,-377,20),(x,-440,20),(x,-470,0),(x,-470,-92)],21,14,10)
    box(A,x,-294,47,58,37,11,4)
    for s in [-1,1]:
        box(D,x+s*30,-294,25,7,38,50,2)
        bolt(x+s*26,-294,54,5,2)
def triangles(name):
    return sum(len(f)-2 for f in groups[name][1])
for name in groups:print(name,triangles(name))
print('TOTAL',sum(map(triangles,groups)),[sum(triangles(n) for n in groups if n.startswith(prefix)) for prefix in ['U1','U2','Key','Link']])

# Keep ivory, orange and metal in one draw per rigid body via the common atlas.
rig={}
for name,(points,faces,uv,mat) in groups.items():
    if name.startswith('U1_'):
        for v in points:
            if name not in ("U1_Spindle","U1_Jog"):v.x*=1.26
            v.z*=1.26
        origins[name].x=origins[name].x*1.26-45
        origins[name].z*=1.26
        # Keep the drive clear of the sloping control bank. The centre
        # of the exposed optical disc is 21 mm aft of the cartridge centre.
        if name in ('U1_Deck','U1_Guides','U1_Play','U1_Jog','U1_Smoke','U1_Eject','U1_Meter'):
            origins[name].y-=120
        if name in ('U1_Fascia','U1_Toggle'):origins[name].y+=46
    elif name.startswith('U2_Jaw') or name in ('Key06','U2_Tray'):
        origins[name].z+=Z0-801
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    layer=mesh.uv_layers.new(name='Finish')
    for loop,coord in zip(layer.data,uv):loop.uv=coord
    mesh.materials.append(mat)
    mesh.use_auto_smooth=True
    mesh.auto_smooth_angle=.69
    for f in mesh.polygons:f.use_smooth=True
    ob=rig[name]=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    ob.location=origins[name]*.001
# Rigid mechanisms. F-curves baked to one synchronized glTF clip.
def motion(name,channel,k,steps):
    ob=rig[name]
    values=getattr(ob,channel)
    rest=values[k]
    for seconds,delta in steps:
        values[k]=rest+delta
        ob.keyframe_insert(data_path=channel,index=k,frame=round(24*seconds))
    values[k]=rest
def shift(name,k,*steps):
    motion(name,'location',k,[(s,d*.001) for s,d in steps])
def spin(name,k,*steps):motion(name,'rotation_euler',k,steps)
spin('U1_Jog',2,(0,0),(1,0),(2.9,-pi),(7,-pi),(8,-2*pi))
spin('U1_Toggle',0,(0,.45),(.82,.45),(.97,-.4),(19,-.4),(19.2,.45))
shift('U1_Play',2,(0,0),(.52,0),(.68,-7),(.93,0))
shift('U1_Eject',2,(0,0),(18,0),(18.3,-4),(18.55,0))
for s in (-1,1):
    shift('U2_Jaw'+str(s),0,(0,76*s),(8.25,76*s),(9.55,0),(14.65,0),(15.65,s*76))
# Integrated trapezoidal velocity. Peak speed through ignition, then
# linear braking over 3.5 seconds. The raster uses this same ramp.
def winding(t):
    if t<9:return (t-7)**2/4
    if t<11:return 1+t-9
    return 4.75-(14.5-t)**2/7
for name,start,turns in [('U2_Register',-.68,6),('U2_Index',.33,-8)]:
    spin(name,1,(0,start),*((t,start+(2*pi*turns-start)*winding(t)/4.75)
                            for t in (7+j/12 for j in range(91))))
for name in ['Key06','U2_Tray']:
    shift(name,1,(0,0),(15.75,0),(16.1,-36),(18.15,-421),(18.45,-408))
scene.frame_set(0)

scene.cursor.location=(0,.35,.7)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='TEXTURE'
        space.overlay.show_overlays=False
        space.region_3d.view_location=(0,.3,.72)
        space.region_3d.view_distance=3.1
        space.region_3d.view_rotation=V((.28,1,-.18)).to_track_quat('-Z','Y')
scene.render.engine='CYCLES'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/continuity.blend'))
master=root/'models/props/prop_continuity.glb'
bpy.ops.export_scene.gltf(filepath=str(master),export_format='GLB',export_animation_mode='SCENE',export_anim_scene_split_object=False,
    export_animations=True,export_frame_range=True,export_force_sampling=True,export_frame_step=2,
    export_optimize_animation_size=True,export_yup=True)
raw=master.read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+n])
tris = sum(doc['accessors'][p['indices']]['count']//3 for mesh in doc['meshes'] for p in mesh['primitives'])
print('Triangles with media', tris)
if not 10000 <= tris <= 18000:
    raise ValueError(f'Series 4 outside hero budget ({tris} triangles)')
atlas_count = 0
for image in doc['images']:
    offset = 28 + n + doc['bufferViews'][image['bufferView']].get('byteOffset', 0)
    if image['mimeType'] != 'image/png':
        raise ValueError('Expected embedded PNG for texture budget check')
    size = struct.unpack_from('>II', raw, offset + 16)
    if size == (1024, 1024):
        atlas_count += 1
    elif max(size) > 512:
        raise ValueError(f'Oversized Series 4 texture {size}')
if atlas_count != 1:
    raise ValueError('Expected one shared Series 4 atlas')
