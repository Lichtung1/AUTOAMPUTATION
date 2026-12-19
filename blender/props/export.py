"""Export the CURRENT editable prop. Coordinates in the source are metres, Z up."""
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from math import sin, cos, sqrt

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'.tmp/series4-deps'))
# Palette shared by every library object, in linear RGB.
PALETTE = {
    'enamel': (.22,.32,.29), 'putty': (.56,.55,.431),
    'steel': (.36,.41,.42), 'iron': (.068,.088,.095),
    'brass': (.59,.265,.086), 'rubber': (.027,.034,.032),
    'porcelain': (.73,.745,.67), 'oxide': (.47,.09,.032),
    'linen': (.77,.69,.53), 'wool': (.087,.202,.18),
    'glaze': (.48,.49,.42), 'light': (.92,.87,.68)
}

def export(name):
    # Apply modifiers only in the export copy. Keep assemblies independently movable.
    scene=bpy.context.scene
    graph=bpy.context.evaluated_depsgraph_get()
    groups={}
    for o in list(scene.objects):
        if o.type!='MESH' or o.hide_render:
            continue
        key=o['assembly']+'__'+o.active_material.name
        m=bpy.data.meshes.new_from_object(o.evaluated_get(graph))
        m.transform(o.matrix_world)
        m.transform(Matrix.Translation(-Vector(o.get('pivot',(0,0,0)))))
        groups.setdefault(key,bmesh.new()).from_mesh(m)
        bpy.data.meshes.remove(m)
    bpy.ops.object.select_all(action='DESELECT')
    baked=[]
    for key,bm in groups.items():
        me=bpy.data.meshes.new(key)
        bm.to_mesh(me)
        bm.free()
        me.update()
        obj=bpy.data.objects.new(key,me)
        scene.collection.objects.link(obj)
        obj.select_set(True)
        me.materials.clear()
        mat=key.split('__')[1]
        me.materials.append(bpy.data.materials[mat])
        for p in me.polygons:
            p.material_index=0
        baked.append(obj)
    # Rays are cast within each assembly, never into a parked variant or adjacent prop.
    for assembly in {o.name.split('__')[0] for o in baked}:
        parts=[o.data for o in baked if o.name.startswith(assembly+'__')]
        verts,faces=[],[]
        for m in parts:
            n=len(verts)
            verts.extend(v.co.copy() for v in m.vertices)
            faces.extend([[n+i for i in p.vertices] for p in m.polygons])
        tree=BVHTree.FromPolygons(verts,faces)
        rays=[]
        for i in range(24):
            z=(i+.5)/12-1
            r=sqrt(1-z*z)
            rays.append(Vector((cos(i*2.4)*r,sin(i*2.4)*r,z)))
        for m in parts:
            if m.materials[0].name in ('glaze','wool','linen','light'):
                continue
            ao=m.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
            m.color_attributes.active_color=ao
            for i,v in enumerate(m.vertices):
                dark=0
                for ray in rays:
                    w=ray.dot(v.normal)
                    if w<=0: continue
                    hit=tree.ray_cast(v.co+v.normal*.001,ray,.124)[3]
                    if hit is not None:
                        dark+=w*(1-hit/.124)
                value=max(.31,1-dark*.115)
                ao.data[i].color=(value,value,value,1)
    path=ROOT/'models/props'/('prop_'+name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
        export_yup=True,export_tangents=False,export_cameras=False,export_lights=False)
    print(name,path.stat().st_size,'bytes',len(baked),'parts',flush=True)

if __name__=='__main__':
    export(Path(bpy.data.filepath).stem)
