"""Export Ward 04 from the editable scene, including gameplay anchors."""
import bpy, json, sys
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE/'props'))
from export import export, ROOT

def xyz(v):
    return [round(v[i],5) for i in (0,2,1)]

def save():
    bpy.context.view_layer.update()
    scene=bpy.context.scene
    layout={'solid':[]}
    for o in scene.objects:
        if 'anchor' in o:
            layout[o['anchor']]=xyz(o.matrix_world.translation)
        if 'block' in o:
            corners=[(o.matrix_world@Vector(v)) for v in o.bound_box]
            bound=[round(f(axis),5) for f in (min,max) for axis in zip(*corners)]
            bound[2]=0
            layout['solid'].append(bound)
    for i in range(1,7):
        assert 'bed'+str(i) in layout
    for o in scene.objects:
        if o.type=='MESH' and o.get('assembly') in ('north','south'):
            o['pivot']=xyz(layout[o['assembly']])
    export('ward04')
    (ROOT/'data/ward04.json').write_text(json.dumps(layout,indent=2)+'\n')

if __name__=='__main__':
    save()
