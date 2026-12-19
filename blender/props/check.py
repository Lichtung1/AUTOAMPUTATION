"""Round-trip the seven saved sources without replacing any tracked files."""
import json
import struct
import sys
import tempfile
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import export


def inventory(path):
    with path.open("rb") as stream:
        magic, version, total, size, _ = struct.unpack("<4sIIII", stream.read(20))
        assert (magic, version, total) == (b"glTF", 2, path.stat().st_size), path
        gltf = json.loads(stream.read(size))
    result = {}
    for mesh in gltf["meshes"]:
        name = mesh["name"]
        part, = mesh["primitives"]
        attrs = part["attributes"]
        assert {"POSITION", "NORMAL", "TEXCOORD_0"} <= attrs.keys(), name
        if name.split("__")[1] not in {"glaze", "wool", "linen", "light"}:
            assert "COLOR_0" in attrs, name
        pos = gltf["accessors"][attrs["POSITION"]]
        result[name] = (pos["min"], pos["max"], gltf["accessors"][part["indices"]]["count"])
    return result


library = export.ROOT
with tempfile.TemporaryDirectory() as out:
    export.ROOT = Path(out)
    (export.ROOT / "models/props").mkdir(parents=True)
    for source in sorted(HERE.glob("*.blend")):
        bpy.ops.wm.open_mainfile(filepath=str(source))
        export.export(source.stem)
        path = Path("models/props") / ("prop_" + source.stem + ".glb")
        assert inventory(library / path) == inventory(export.ROOT / path), source
        print("Checked", source.name, flush=True)
