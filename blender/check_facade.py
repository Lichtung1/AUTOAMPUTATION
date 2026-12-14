"""Run against world.blend before exporting edits to the Surgical Cathedral facade."""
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
crowns = {}
for piece in sorted(bpy.data.collections['approach'].objects, key=lambda o: o.name):
    tag = piece.get('facade_shell')
    if not tag or piece == monolith:
        continue
    tree, lo, hi = check_shell(piece, uv_tol=0.06)
    shells[piece.name] = (tag, tree)
    if tag == 'crown':
        crowns[piece.name] = tree

# Verify piers cleanly slice the curved portico lintel
lintel_tree = shells['Portico lintel band'][1]
for pier in ('Shear pier west', 'Shear pier east'):
    assert shells[pier][1].overlap(lintel_tree), f'{pier} must slice Portico lintel band'
    assert shells[pier][1].overlap(m_tree), f'{pier} must seat into core Monolith'

# Verify asymmetric upper crown fins stay separated in 3D space (no mutual clipping!)
crown_names = sorted(crowns)
for i, a in enumerate(crown_names):
    for b in crown_names[i + 1:]:
        assert not crowns[a].overlap(crowns[b]), f'Upper crown fins overlap: {a} vs {b}'

# Verify asymmetric crown heights (not symmetrical A-frame!)
west_peak = max(v.co.z for v in bpy.data.objects['Outer drum tower west'].data.vertices)
east_peak = max(v.co.z for v in bpy.data.objects['Outer drum tower east'].data.vertices)
assert abs(east_peak - west_peak) > 1.0, 'Expected asymmetric outer crown heights'

print(f'Verified {len(shells) + 1} closed Surgical Cathedral facade shells ({len(crowns)} upper crown fins, zero mutual overlap)')
