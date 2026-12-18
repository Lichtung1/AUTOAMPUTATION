"""Export edited registry.blend. The runtime supplies the shared concrete maps."""
from pathlib import Path
import bpy
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/".tmp/series4-deps"))
bpy.ops.export_scene.gltf(filepath=str(root/'models/props/prop_registry.glb'),
    export_format='GLB',export_apply=True,export_animations=False,
    export_yup=True,export_image_format='NONE',export_texcoords=True)
