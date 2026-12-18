"""Build the admissions superstructure. Run in a fresh factory scene only.
blender -b --factory-startup -noaudio --python-exit-code 1 -P blender/registry.py
For manual edits, open registry.blend and run export_registry.py instead.
"""
from pathlib import Path
import bpy, bmesh
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
materials = {}
for key in ('shear','weep'):
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    img = mat.node_tree.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(str(root/'textures'/(key+'_albedo.png')))
    img.interpolation = 'Closest'
    img.location = (-520,260)
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(img.outputs[0],bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .95
    materials[key] = mat

def group(name):
    global collection
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)

def section(name, points, a, b, key='shear', along_x=False):
    """Extrude a full-scale shuttering profile, with a small arris on cast edges."""
    verts = [(d,u,h) if along_x else (u,d,h) for d in (a,b) for u,h in points]
    n = len(points)
    faces = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
    faces += [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # World projection. One four-metre repeat, including the undersides.
    uv = mesh.uv_layers.new()
    for poly in mesh.polygons:
        normal = poly.normal
        side = abs(normal.z)<.99
        for i in poly.loop_indices:
            x,y,z = verts[mesh.loops[i].vertex_index]
            u = y if abs(normal.x)>.5 else x
            uv.data[i].uv = (u/4,(z if side else y)/4)
    obj = bpy.data.objects.new(name,mesh)
    mesh.materials.append(materials[key])
    collection.objects.link(obj)
    bevel = obj.modifiers.new('Eased casting edge','BEVEL')
    bevel.width = .028
    bevel.segments = 1
    bevel.harden_normals = True
    return obj

def block(name,x1,x2,y1,y2,lo,hi,key='shear'):
    section(name,[(x1,lo),(x2,lo),(x2,hi),(x1,hi)],y1,y2,key)

# Gallery slabs meet the existing fins on the 6.4 m column grid.
# Deep spandrels carry the parapet and leave the soffit in shadow.
for side in (-1,1):
    group('West galleries' if side<0 else 'East galleries')
    for level in (10.92,17.12):
        for bay in range(5):
            if level<12 and bay==2:continue # bridge abutments
            north=1+6.4*bay
            lip=5.36 if (bay+(side>0)+(level>12))%3==0 else 6.16
            profile=[(8.26,0),(lip+.42,0),(lip+.42,1.16),(lip,1.16),
                     (lip,.35),(lip+.12,.29),(lip+.12,.11),(lip,.05),
                     (lip,-.93),(lip+.24,-1.16),(lip+.62,-1.16),
                     (lip+.62,-.72),(8.26,-.72)]
            section('Gallery return',[(side*x,level+z) for x,z in profile],north+.025,north+6.375)
            for centre in (north+.36,north+6.04):
                section('Haunch',[(side*x,level+z) for x,z in [
                    (lip+.63,-.72),(8.21,-.72),(8.21,-3.02),(7.1,-3.02),
                    (7.1,-2.48),(lip+.63,-1.34)]],centre-.24,centre+.24,'weep')
group('Bridge and exchange')
block('Bridge deck',-6.52,3.85,17.92,20.08,9.48,10.14,'weep')
for s in (-1,1):
    z=19+s*.98
    section('Parapet',[(19+s*d,h) for d,h in [
        (.87,10.14),(1.09,10.14),(1.09,10.45),(1.21,10.61),
        (1.21,10.75),(.87,10.75)]],-5.9,3.85,along_x=True)
    # Downstand girders bear directly on the lift and exchange walls.
    section('Bridge edge girder',[(19+s*d,h) for d,h in [
        (.59,9.48),(.59,9.08),(.74,8.94),(.96,8.94),
        (1.08,9.22),(1.08,9.48)]],-6.1,3.85,'weep',True)
    z=19+s*1.39
    section('Exchange bearing',[(-7.7,4.72),(-6.65,4.72),(-6.65,8.16),
            (-5.24,9.12),(-5.24,9.48),(-7.7,9.48)],z-.4,z+.4,'weep')
    block('Exchange cheek',-7.9,-5.86,z+s*.32-.19,z+s*.32+.19,9.48,14.46)
section('Exchange head',[(-8.06,13.45),(-5.55,13.45),(-5.15,13.86),
        (-5.15,14.46),(-8.06,14.46)],17.37,20.63)
for side in (-1,1):
    z=19+side*1.67
    section('Relay jamb',[(-5.86,9.48),(-5.32,9.48),(-5.32,9.96),
        (-5.55,10.36),(-5.55,13.45),(-5.86,13.45)],z-.15,z+.15,'weep')
group('Bed lift core')
for side in (-1,1):
    z=19+side*1.67
    block('Guide wall',3.81,6.47,z-.345,z+.345,0,20.5)
    z+=side*.49
    section('Splayed pier',[(3.81,0),(4.61,0),(4.61,20.5),(3.21,20.5),
             (3.21,16.6),(3.81,15.84)],z-.145,z+.145,'weep')
block('Shaft back',6.155,6.505,17.6,20.4,0,20.5,'weep')
# Land on the front of the guide walls. The moving deck starts at x=3.85.
for level in (0,10.14):
    section('Lift lintel',[(3.45,level+3.045),(3.81,level+3.045),
        (3.81,level+4.075),(3.45,level+4.075)],17.495,20.505)
block('Motor room',3.18,6.52,17.01,20.99,15.1,18.04)
group('Roof transfer beams')
for y in (1,7.4,13.8,20.2,26.6,33):
    section('Stepped girder',[(-7.4,20.5),(7.4,20.5),(7.4,18.02),
        (4.28,18.02),(3.49,18.94),(-3.49,18.94),(-4.28,18.02),(-7.4,18.02)],y-.52,y+.52,'weep')
for x in (-2.4,0,2.4):
    block('Ceiling rib',x-.43,x+.43,.05,33.95,18.24,18.94)

for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='TEXTURE'
        space.overlay.show_overlays=False
        space.region_3d.view_location=(0,17,10)
        space.region_3d.view_distance=28
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/registry.blend'),relative_remap=True)
exec((root/'blender/export_registry.py').read_text())
