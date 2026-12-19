"""Run blender -b -t 4 --factory-startup -P blender/bake_ward.py then python3 tools/embed_assets.py.
Independent cloth study in metres. Only the settled positions ship with the game.
"""
from pathlib import Path
from math import sin, cos, pi
import json
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def drape(loose):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    def collider(name, center, size, radius):
        bpy.ops.mesh.primitive_cube_add(location=center)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bevel = obj.modifiers.new("Round edges", 'BEVEL')
        bevel.width, bevel.segments = radius, 4
        obj.modifiers.new("Contact", 'COLLISION')
        obj.collision.thickness_outer = .007
        obj.collision.cloth_friction = 15
    collider("Mattress", (4.85,0,.704), (2.01,.92,.204), .062)
    collider("Chassis", (4.85,0,.55), (2.14,1.0,.15), .025)
    collider("Footboard", (3.81,0,.83), (.062,1,.53), .02)
    nx,ny = (44,44) if loose else (28,22)
    length,width = 1.41,1.45 if loose else 1.10
    verts,faces,pins = [],[],[]
    for j in range(ny+1):
        v=j/ny
        x,h=3.89,.835
        for i in range(nx+1):
            u=i/nx
            y=(v-.5)*width-(.235 if loose else 0)
            if loose and i:
                # Lay the full width of wool in two loose folds before settling.
                t=(i-.5)/nx
                phase=t+.075*sin(pi*t)*cos(v*4.1)+.024*sin(pi*t*2+v*3)
                angle=1.28*sin(4*pi*phase)+.18*sin(8*pi*phase)
                x+=length/nx*cos(angle)
                h+=length/nx*sin(angle)
                h=max(.841,h)
            if not loose:
                x=3.89+length*u
                h=.856+.004*sin(9*u+5*v)
            k=len(verts)
            if i==0 and abs(y)<.4:
                h=.835
                pins.append(k)
            verts.append((x,y,h))
            if i and j:
                faces.append((k-nx-2,k-nx-1,k,k-1))
    mesh=bpy.data.meshes.new('Wool')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    cloth=bpy.data.objects.new('Bed cover',mesh)
    scene.collection.objects.link(cloth)
    if loose:
        cloth.shape_key_add(name="Flat")
        pull=cloth.shape_key_add(name="Turn down")
        for j in range(ny+1):
            v=j/ny
            k=j*(nx+1)+nx
            if .56<=v<=.94:
                pins.append(k)
                pull.data[k].co.x-=.075+.27*(v-.56)
                pull.data[k].co.z=.849
                pull.data[k].co.y-=.05+.1*(v-.56)
        for frame,value in [(1,0),(17,1)]:
            pull.value=value
            pull.keyframe_insert('value',frame=frame)
    cloth.vertex_groups.new(name="Grip").add(pins,1.0,'REPLACE')
    mod=cloth.modifiers.new('Wool','CLOTH')
    cfg=mod.settings
    cfg.quality=10
    cfg.mass=.18
    cfg.bending_stiffness=.24
    cfg.tension_stiffness=55
    cfg.compression_stiffness=32
    cfg.shear_stiffness=18
    cfg.vertex_group_mass='Grip'
    col=mod.collision_settings
    col.distance_min=.007
    col.use_self_collision=loose
    col.self_distance_min=.011
    col.collision_quality=4
    for frame in range(1,39 if loose else 21):
        scene.frame_set(frame)
        solved=cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    xyz=[round(n*1000) for vert in solved.vertices for n in vert.co]
    assert len(xyz)==len(verts)*3
    print('Loose',loose,'bounds',[(min(xyz[i::3]),max(xyz[i::3])) for i in range(3)],flush=True)
    # Short visibility probes darken creases independently of the overhead lamps.
    tree=BVHTree.FromPolygons([v.co for v in solved.vertices],faces)
    light=Vector((-.48,-.22,1)).normalized()
    shade=[]
    for vert in solved.vertices:
        n=vert.normal
        occluded=0
        for i in range(24):
            z=(i+.5)/24
            r=(1-z*z)**.5
            ray=Vector((r*cos(i*2.4),r*sin(i*2.4),z))
            hit=tree.ray_cast(vert.co+ray*.004,ray,.28)[0]
            if hit is not None:
                occluded+=1
        value=(.38+.62*max(0,n.dot(light)))*(1-.78*occluded/24)
        shade.append(round(value*255))
    return dict(nx=nx,ny=ny,xyz=xyz,shade=shade)

out=Path(__file__).resolve().parents[1]/'data'/'ward_cloth.json'
out.write_text(json.dumps(dict(loose=drape(True),made=drape(False)),separators=(',',':'))+'\n')
