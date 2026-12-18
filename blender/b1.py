"""Standalone B1 castings. Blender +X right, -Y front, Z up, in metres.
The trunnion datum is the pump axle. The pier datum is the B1 walkway."""
import bpy, bmesh, math, os
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/'.tmp/series4-deps'))
out=Path(os.environ.get('B1_OUT',root/'models/props'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
mats={}
def material(key):
    if key not in mats:
        m=bpy.data.materials.new(key)
        m.diffuse_color={'frame':(.15,.18,.19,1),'shoe':(.38,.42,.4,1),'winding':(.55,.21,.09,1),'pier':(.4,.41,.4,1),'relief':(.22,.23,.24,1)}.get(key,(.42,.41,.36,1))
        mats[key]=m
    return mats[key]

def casting(key,verts,faces,bevel=0):
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(verts,[],faces)
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if bevel:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=1,affect='EDGES',clamp_overlap=True)
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh);bm.free();mesh.update()
    uv=mesh.uv_layers.new(name='Formwork')
    for f in mesh.polygons:
        axis=max(range(3),key=lambda i:abs(f.normal[i]))
        for i in f.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            u,v=[(y,z),(x,z),(x,y)][axis]
            scale=4 if key in ('pier','relief') else .62
            uv.data[i].uv=(u/scale,v/scale)
    obj=bpy.data.objects.new(key,mesh);mesh.materials.append(material(key))
    bpy.context.collection.objects.link(obj)
    return obj

def loft(key,loops,b=.0):
    n=len(loops[0]);verts=sum(loops,[])
    faces=[list(range(n)),list(range(len(verts)-n,len(verts)))]
    for h in range(0,len(verts)-n,n):
        for i in range(n):
            j=(i+1)%n
            faces.append([h+i,h+j,h+j+n,h+i+n])
    return casting(key,verts,faces,b)

def plate(key,profile,front,back,b=.009):
    loft(key,[[(x,y,z) for x,z in profile] for y in (front,back)],b)

def bush(key,x,z,r,y0,y1):
    loft(key,[[(x+r*math.cos(i*math.pi/8),y,z+r*math.sin(i*math.pi/8)) for i in range(16)] for y in (y0,y1)])

# Split cheek plates carry the drive bearing to the ram. Leave an open throat
# for the flexible inlet hoses at +/-650 mm and a spine behind the dial.
plate('frame',[(-.205,-.79),(.205,-.79),(.248,-.63),(.18,.43),(.11,.62),(-.11,.62),(-.18,.43),(-.248,-.63)],.195,.34,.018)
for s in [-1,1]:
    def half(key,pts,y0,y1,b=.009):
        plate(key,[(s*x,z) for x,z in pts],y0,y1,b)
    half('frame',[(.09,-.78),(.275,-.72),(.538,-.434),(.662,.12),(.557,.43),(.32,.524),(.056,.33)],.10,.235,.014)
    half('shoe',[(.158,-.681),(.259,-.631),(.48,-.411),(.548,-.297),(.45,-.352),(.25,-.548)],-.09,.117)
    half('shoe',[(.466,.36),(.604,.194),(.688,.225),(.548,.45),(.346,.53)],-.079,.139)
    half('frame',[(.071,-.775),(.247,-.775),(.247,-.618),(.071,-.593)],-.047,.51,.014)
    bush('winding',s*.171,-.691,.06,-.062,-.044)
    bush('shoe',s*.171,-.691,.032,-.073,-.061)
    # Threaded line unions on the pressure block.
    bush('frame',s*.693,-.14,.108,.22,.319)
    bush('winding',s*.693,-.14,.094,.188,.223)
    half('frame',[(.42,-.054),(.693,-.047),(.716,-.112),(.52,-.109)],.234,.277,.006)
plate('shoe',[(-.203,.475),(.203,.475),(.16,.64),(-.16,.64)],-.067,.27,.009)
bush('frame',0,0,.32,.162,.42)
bush('winding',0,0,.286,.419,.459)

# Flared pier capital under the transverse girder. Two blades leave a
# recessed central formwork joint. The rack rows straddle the narrow stem.
for s in [-1,1]:
    rings=[]
    for z,w,d in [(-1.7,.53,.413),(3.83,.53,.413),(4.13,.55,.51),(5.72,.641,1.07),(6.21,.641,1.07)]:
        rings.append([(s*x,y,z) for x,y in [(.063,-d),(w-.066,-d),(w,-d+.066),(w,d-.066),(w-.066,d),(.063,d),(.037,d-.04),(.037,-d+.04)]])
    loft('pier',rings)
loft('relief',[[ (x,y,z) for x,y in [(-w,-d),(w,-d),(w,d),(-w,d)]] for z,w,d in
    [(-1.7,.19,.32),(3.83,.19,.32),(5.72,.22,.92),(6.21,.22,.92),(6.235,.64,1.07)]])
# B1 instrument. Local origin on the floor under the face of the CRT.
# The front of the pressed bezel is 90 mm proud of the glass perimeter.
def perimeter(w,h,r,y,z):
    points=[]
    for i in range(4):
        for j in range(5):
            a=(i+j/4)*math.pi/2
            points.append(((w/2-r)*(1 if i in (0,3) else -1)+r*math.cos(a),y,
                 z+(h/2-r)*(1 if i<2 else -1)+r*math.sin(a)))
    return points
def rim(key,a,b):
    p=perimeter(*a,1.63);q=perimeter(*b,1.63)
    a2=perimeter(a[0],a[1],a[2],a[3]+.023,1.63)
    b2=perimeter(b[0],b[1],b[2],b[3]+.023,1.63)
    faces=[]
    for i in range(4):
        for j in range(20):
            l=i*20;m=(i+1)%4*20;k=(j+1)%20
            faces.append([l+j,l+k,m+k,m+j])
    casting(key,p+q+b2+a2,faces)
def housing(key,x0,x1,profile,b=.012):
    loft(key,[[(x,y,z) for y,z in profile] for x in (x0,x1)],b)
housing('cabinet',-.685,.685,[(.8,.0),(.8,2.17),(.662,2.24),(.112,2.24),(.064,2.18),(.064,1.04),(-.12,.78),(-.12,.09),(-.21,0)],.039)
housing('fascia',-.68,.68,[(.074,1.135),(.074,2.201),(.022,2.201),(.022,1.135)])
hood=[(1.46,1.205,.16,.129),(1.46,1.205,.16,-.025),(1.401,1.147,.139,-.092),(1.36,1.11,.12,-.102),(1.292,1.038,.106,-.102),(1.264,1.011,.099,-.081),(1.15,.862,.073,-.055),(1.146,.86,.07,-.002)]
for key,a,b in zip(['cabinet','cabinet','cabinet','stripe','stripe','fascia','fascia'],hood,hood[1:]):rim(key,a,b)
desk=[(.27,.765),(.27,1.09),(-.09,1.124),(-.732,1.017),(-.79,.973),(-.79,.87),(-.39,.765)]
housing('fascia',-.648,.648,desk)
for s in (-1,1):
    housing('stripe',s*.648,s*.68,desk,.006)
    housing('cabinet',s*.68,s*.745,desk)
    housing('cabinet',s*.615,s*.711,[(.71,0),(.71,.915),(-.53,.9),(-.2,.667),(-.2,.124),(-.32,0)])
    housing('fascia',s*.5,s*.746,[(.76,.004),(.76,.056),(-.391,.056),(-.391,.004)],.004)
for i in range(8):
    z=.192+i*.058
    housing('fascia',-.51,.51,[(-.118,z),(-.118,z+.042),(-.163,z+.03),(-.163,z)],.004)

# Keep separate named primitives, with a common origin per kit.
for key in mats:
    bpy.ops.object.select_all(action='DESELECT')
    parts=[o for o in bpy.context.scene.objects if o.data.materials[0].name==key]
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    if len(parts)>1:bpy.ops.object.join()
    parts[0].name='B1_'+key
    if key in ('pier','relief'):parts[0].location.x=3
    if key in ("cabinet","stripe","fascia"):parts[0].location.x=-3
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/b1.blend'))
for o in bpy.context.scene.objects:o.location.x=0
bpy.ops.export_scene.gltf(filepath=str(out/'prop_b1.glb'),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
