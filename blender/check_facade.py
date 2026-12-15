"""Run against world.blend before exporting edits to the civic facade."""
import bpy
import bmesh
from mathutils.bvhtree import BVHTree

graph = bpy.context.evaluated_depsgraph_get()


def check_shell(obj, uv_tol=0.05):
    mesh = obj.evaluated_get(graph).to_mesh()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.transform(obj.matrix_world)
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges), f'Open or reversed seam in {obj.name}'
    assert bm.calc_volume(signed=True) > 0, f'Inside-out shell in {obj.name}'
    tree = BVHTree.FromBMesh(bm)
    for a, b in tree.overlap(tree):
        if a != b:
            assert set(bm.faces[a].verts).intersection(bm.faces[b].verts), (obj.name, a, b)
    uv = bm.loops.layers.uv.active
    ratios = []
    for face in bm.faces:
        assert face.calc_area() > 1e-6, f'Degenerate face in {obj.name}'
        for loop in face.loops:
            delta = loop[uv].uv - loop.link_loop_next[uv].uv
            edge_len = loop.edge.calc_length()
            if edge_len > 1e-5:
                ratios.append(4.0 * delta.length / edge_len)
    lo, hi = min(ratios), max(ratios)
    assert lo > 1.0 - uv_tol and hi < 1.0 + uv_tol, f'UV scale out of range in {obj.name}: {lo:.4f}..{hi:.4f}'
    bm.free()
    obj.evaluated_get(graph).to_mesh_clear()
    return tree, lo, hi


monolith = bpy.data.objects['Monolith | west and east shear walls']
m_tree, m_lo, m_hi = check_shell(monolith, uv_tol=0.01)
print('Closed core shell, no nonadjacent crossings. UV scale range', round(m_lo, 4), round(m_hi, 4))

shells = {}
for piece in sorted(bpy.data.collections['approach'].objects, key=lambda o: o.name):
    tag = piece.get('facade_shell')
    if not tag or piece == monolith:
        continue
    tree, lo, hi = check_shell(piece, uv_tol=0.06)
    if tag in ("bay", "buttress", "fin", "parapet"):
        for vertex in piece.data.vertices:
            x, y, z = piece.matrix_world @ vertex.co
            assert y < 0 or z > 12.25, f"{piece.name} intrudes into intake"
    if tag == "buttress":
        foot = sum((piece.matrix_world @ v.co).z <= -0.72 for v in piece.data.vertices)
        assert foot == len(piece.data.vertices) // 2, f"Floating toe on {piece.name}"
    shells[piece.name] = (tag, tree)

# Both entrance piers must carry the rectangular lintel.
lintel_tree = shells['Portico lintel band'][1]
for pier in ('Shear pier west', 'Shear pier east'):
    assert shells[pier][1].overlap(lintel_tree), f'{pier} must slice Portico lintel band'
    assert shells[pier][1].overlap(m_tree), f'{pier} must seat into core Monolith'

supports = [tree for tag, tree in shells.values() if tag in ('bay', 'fin')]
ribs = [tree for tag, tree in shells.values() if tag == 'buttress']
assert len(ribs) == 4 and not any(tag in ('crown', 'rotunda') for tag, _ in shells.values())
for i, rib in enumerate(ribs):
    assert any(rib.overlap(tree) for tree in supports), 'Detached buttress'
    assert not any(rib.overlap(other) for other in ribs[:i]), 'Intersecting buttresses'
print(f'Verified {len(shells)+1} closed facade shells including four seated buttresses')

# The export joins these closed blades with each collection's shear batch.
for name in ('approach', 'intake'):
    collection = bpy.data.collections[name]
    fins = [obj for obj in collection.objects if obj.get('clinic_fin')]
    assert fins, f'Missing concrete blades in {name}'
    for obj in fins:
        assert obj.data.materials[0].name == 'shear' and not obj.get('motion')
        width, depth, height = obj.dimensions
        if name == 'approach':
            assert .10 <= width <= .13 and .33 <= depth <= .40, obj.name
            assert height > 1.9, obj.name
        else:
            assert .24999 <= width <= .35001 and .44999 <= depth <= .70001, obj.name
            check_shell(obj)
    print(f'Checked {len(fins)} solid concrete blades in {name}')
