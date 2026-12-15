"""One-time authoring seed. Edit world.blend directly after creation."""
import bpy, math, sys
from math import sin,cos,pi
from pathlib import Path
root=Path(__file__).resolve().parent

def clinic_fins():
    """Recast only the Clinic blades on the edited master. Export batches by finish."""
    from mathutils import Vector
    approach = bpy.data.collections['approach']
    intake = bpy.data.collections['intake']
    assert approach.objects.get('Lobby slab'), 'Requires the indoor stair refit'
    for collection in (approach, intake):
        for obj in list(collection.objects):
            if obj.get('clinic_fin') or obj.name.startswith(('Cast blade', 'Hall return fin', 'Lower intake blade')):
                bpy.data.objects.remove(obj, do_unlink=True)

    def blade(collection, x, y, bottom, top, angle=0, width=.30, depth=.62, solid=False, slope=0):
        # Local -Y points out of the wall. Unroll all six faces at 4 m per tile.
        mesh = bpy.data.meshes.new('Cast blade')
        vertices = [(u, v, z) for u, v in [(-width/2, -depth), (width/2, -depth),
                    (width/2, 0), (-width/2, 0)] for z in (0, top-bottom)]
        faces = [(0, 6, 4, 2), (1, 3, 5, 7)]
        faces.extend((i, (i+2)%8, (i+3)%8, i+1) for i in range(0, 8, 2))
        # Match the shoulder tangent across each cap, with no stair steps.
        vertices = [(u, v, z+slope*u if z else z) for u, v, z in vertices]
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        mesh.materials.append(bpy.data.materials['shear'])
        uv = mesh.uv_layers.new()
        for face in mesh.polygons:
            for j in face.loop_indices:
                u, v, z = vertices[mesh.loops[j].vertex_index]
                a = v if abs(face.normal.x) > .5 else u
                if face.index == 1:
                    a, b = u*math.hypot(1, slope), v
                else:
                    b = v if face.index == 0 else z
                uv.data[j].uv = ((a+x+y)/4, (b+bottom)/4)
        obj = bpy.data.objects.new('Cast blade', mesh)
        collection.objects.link(obj)
        obj.location = (x, y, bottom)
        obj.rotation_euler.z = angle
        obj['clinic_fin'] = True
        if collection == approach:
            obj['facade_shell'] = 'blade'
        if solid:
            obj['role'] = 'solid'

    # Mount the diagnostic frame on the ribs instead of interrupting the casting.
    for key, front in [('Diagnostic frame east', -16.98), ('Diagnostic bezel east', -17.0),
                       ('sign XRAY:CRANIUM', -17.01)]:
        frame = approach.objects[key]
        frame.location.y += front - min((frame.matrix_world @ Vector(c)).y for c in frame.bound_box)

    for side, name in [(-1, 'west'), (1, 'east')]:
        for obj in list(approach.objects):
            if obj.name.startswith(name+' fluted pier'):
                count = 4
            elif obj.name in (name+' tower', 'Shear pier '+name):
                count = round(obj.dimensions.x/.2)
            else:
                continue
            points = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
            left, right = min(v.x for v in points), max(v.x for v in points)
            front = min(v.y for v in points)
            low, high = min(v.z for v in points), max(v.z for v in points)
            pitch = (right-left)/count
            for i in range(count):
                blade(approach, left+(i+.5)*pitch, front+.03, low, high,
                      width=pitch*.58, depth=.34, solid=low<0)

        # Sample the welded outer arc in order. Each cap shares the local
        # shoulder slope, while the blade sides remain vertical to grade.
        for index, count in [(1, 31), (2, 43)]:
            wall = approach.objects[f'Buttress {name} {index}']
            ridge = [wall.matrix_world @ v.co for v in list(wall.data.vertices)[3::4]]
            for i in range(count):
                t = (i+.5)/count
                u = t*(len(ridge)-1)
                a, b = ridge[int(u):int(u)+2]
                tip = a.lerp(b, u-int(u))
                angle = side*(t-1)*pi/2
                slope = side*(b.z-a.z)/math.hypot(b.x-a.x, b.y-a.y)
                # Seat into the ridge and extend past the battered foot.
                blade(approach, tip.x-.025*sin(angle), tip.y+.025*cos(angle),
                      -.73, tip.z-.015, angle, .122, .39, slope=slope)

        for i in range(15):
            blade(intake, side*10.6, -11.6+.8*i, 0, 7.8, -side*pi/2, solid=True)
        for i in range(20):
            y = 4.0+.8*i
            blade(intake, side*10.8, y, 0, 3.9, -side*pi/2, solid=True)
            blade(intake, side*11.2, y, 4.7, 11.72, -side*pi/2)
        for i in range(6):
            blade(intake, side*(3.0+.8*i), 2.58, 0, 3.78, solid=True)
        for i in range(10):
            blade(intake, side*7.14, -7.6+.8*i, 0, .8+(i+1)*.47, -side*pi/2, solid=True)


if '--clinic-fins' in sys.argv:
    assert Path(bpy.data.filepath) == root/'world.blend'
    clinic_fins()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    raise SystemExit(0)

# Run with world.blend loaded and "-- --clinic-wings" to retain the refit.
def fit_clinic_wings():
    peak = 20.0
    # The two outer buttress ridges are welded into the facade itself.
    wall = bpy.data.objects['Monolith | west and east shear walls'].data
    offsets = {}
    for v in wall.vertices:
        x = abs(v.co.x)
        if x <= 3.38001 or v.co.z < 10:
            continue
        if x < 9.75:
            t = min(1, (x-3.38)/6.22)
            base = 12.7+(.27-math.copysign(.039,v.co.x))*3.38**2
            height = 12.16+(base-12.16)*(1-t)**2+(peak-12.16)*t**4
        else:
            t = max(0, (x-9.9)/7.1)
            height = 12.25+(peak-.46-12.25)*(1-t)**3+2.3*t**2
        offsets[v.index] = height-v.co.z
        v.co.z = height
    uv = wall.uv_layers.active.data
    for face in wall.polygons:
        if not any(i in offsets for i in face.vertices):
            continue
        if all(wall.vertices[i].co.z > 10 for i in face.vertices):
            # Unroll each sloping coping quad in its own plane.
            points = [wall.vertices[i].co for i in face.vertices]
            a,b,c = points[:3]
            axis = (b-a).normalized()
            other = (c-b).cross(axis).normalized().cross(axis)
            for k,p in zip(face.loop_indices,points):
                uv[k].uv = ((p-a).dot(axis)/4,(p-a).dot(other)/4)
        else:
            for k in face.loop_indices:
                uv[k].uv.y += offsets.get(wall.loops[k].vertex_index,0)/4
    wall.update()
    wings = [o for o in bpy.data.collections['approach'].objects
             if o.name.startswith(('Forecourt scroll', 'Flank apron', 'Choir crescent'))]
    assert len(wings) == 6
    for obj in wings:
        mesh = obj.data
        scroll = obj.name.startswith('Forecourt')
        apron = obj.name.startswith('Flank')
        # Use the original sweep parameter so repeated edits don't compound.
        side = 1 if obj.name.endswith('.001') else -1
        old_peak = max(v.co.z for v in mesh.vertices)
        for vertex in mesh.vertices:
            p = vertex.co
            if scroll:
                # Keep the bisected plinth and toe fixed in height.
                depth = 3.48 + .25*side
                if not obj.get('seated'):
                    p.y += 1.12*max(0,1+(p.y+3.03)/depth)**4
                if p.z > 1.611:
                    p.z = 1.61+(p.z-1.61)*(peak-1.61)/(old_peak-1.61)
            else:
                t = (vertex.index//4)/144
                rear = vertex.index%4 in (1,2)
                if apron:
                    p.x = side*(4.54+10.36*t-1.15*(1-t)**6)
                    p.y = -2.82+.27*sin(pi*t)-3.93*t**2.45+1.28*(1-t)**6+.38*rear
                    if p.z > 1:
                        p.z = 1.1+(peak-1.1)*(1-t)**2.13
                else:
                    # Sweep back along the same flank to avoid crossing the other return.
                    p.x = -side*(5.2+11.6*t)
                    y = 2.68+1.38*side
                    p.y = y+2.3*t*t-(y+.48)*(1-t)**6+.55*rear
                    if p.z > 12:
                        p.z = 12.48+(peak-12.48)*(1-t)**2.35+4*t**4
        if not scroll and not apron and not obj.get('seated'):
            mesh.flip_normals()
        obj['seated'] = True
        mesh.update()

if '--clinic-wings' in sys.argv:
    assert Path(bpy.data.filepath) == root/'world.blend'
    fit_clinic_wings()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    raise SystemExit(0)


def build_surgical_cathedral():
    """Rebuild Zone 1 (approach) exterior into stepped, asymmetric Surgical Cathedral massing."""
    import bmesh
    from mathutils import Vector

    col = bpy.data.collections['approach']

    def get_mat(key):
        if key in bpy.data.materials:
            return bpy.data.materials[key]
        raise KeyError('Missing material in world.blend: ' + key)

    def remove_obj(obj):
        mesh = obj.data if obj.type == 'MESH' else None
        bpy.data.objects.remove(obj, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)

    # 1. Remove previous A-frame / scroll facade shells, old entrance frames, old CRTs,
    #    old pole-to-building drops/conduits, old feeders, and old facade collision proxies.
    drop_prefixes = (
        'Monolith |', 'Forecourt scroll', 'Forecourt sill', 'Flank apron', 'Choir crescent',
        'Fin collision', 'Shear collision', 'Cathedral ', 'Portico ', 'Shear pier',
        'Lower drum', 'Lower terrace', 'Mid drum', 'Mid terrace', 'Upper core',
        'Central parabolic', 'East foreground', 'West pier scoop', 'Crown fin',
        'Outer drum tower', 'Mid-back fin', 'Drum buttress', 'Drum pilaster',
        'Flank shoulder', 'Diagnostic ', 'Grille ', 'Retaining coping',
        'CRT ', 'Drum drape', 'Catch grate', 'Step cable', 'Guide',
        'Service entry', 'Cover', 'Saddle', 'Surface line',
        'Feeder', 'amber', 'Cove', 'lamp', 'light',
    )
    to_remove = []
    for o in list(col.objects):
        n = o.name
        if n.startswith(drop_prefixes):
            to_remove.append(o)
        elif n.startswith(('screen log', 'screen trace', 'sign XRAY:')):
            to_remove.append(o)
        elif n.startswith(('Messenger', 'Power drop')):
            # Remove only pole-to-building drops (reaching Y > -7.0)
            pts = [o.matrix_world @ v.co for v in o.data.vertices]
            if max(p.y for p in pts) > -7.0:
                to_remove.append(o)
        elif n.startswith('rubber'):
            # Remove old portico lamps, old CRT bodies, and old doorway framing
            to_remove.append(o)
        elif n.startswith('steel') and n != 'steel':
            # Keep only distant/non-CRT steel if any; in approach steel.002..013 are old CRTs
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            if min(p.y for p in pts) > -6.0 and max(p.z for p in pts) < 3.0:
                to_remove.append(o)
        elif n.startswith('iron'):
            # Keep pole crossarms (iron..iron.007) and boundary curbs (iron.696..697)
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            max_z = max(p.z for p in pts)
            min_x = min(abs(p.x) for p in pts)
            if max_z < 5.0 and min_x < 14.0:
                to_remove.append(o)
        elif n.startswith('Leeward crust'):
            # Cull snow patches that would clip inside the new piers or CRT stacks
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            cx = sum(p.x for p in pts) / 8
            cy = sum(p.y for p in pts) / 8
            cz = sum(p.z for p in pts) / 8
            # Remove patches inside piers (|x| in 3.6..5.4, y > -4.8) or under CRT stacks (|x| in 5.2..8.7, y in -6.5..-4.5, z > 0.4)
            if (3.5 <= abs(cx) <= 5.4 and cy > -4.9) or (5.1 <= abs(cx) <= 8.8 and -6.6 <= cy <= -4.4 and cz > 0.35):
                to_remove.append(o)

    for o in to_remove:
        remove_obj(o)

    # Helpers to create clean manifold meshes in 'approach'
    def link_mesh(name, verts, faces, mat_keys, face_mats=None, role='', proxy=False, smooth=False, uv_fn=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        col.objects.link(obj)
        if role:
            obj['role'] = role
        if proxy:
            obj['proxy'] = True
            obj.display_type = 'WIRE'
            obj.hide_render = True
            return obj
        if isinstance(mat_keys, str):
            mat_keys = [mat_keys]
        for k in mat_keys:
            mesh.materials.append(get_mat(k))
        if face_mats is not None:
            for poly, mi in zip(mesh.polygons, face_mats):
                poly.material_index = mi
        if smooth:
            mesh.use_auto_smooth = True
            mesh.auto_smooth_angle = math.radians(38)
            for poly in mesh.polygons:
                poly.use_smooth = True
        uv_layer = mesh.uv_layers.new()
        if uv_fn is not None:
            uv_fn(mesh, uv_layer)
        else:
            scale = dict(form=4.0, shear=4.0, splash=4.0, plinth=4.0, grate=1.55,
                         rubber=0.72, slate=3.2, drift=2.4, brine=2.4).get(mat_keys[0], 2.4)
            for poly in mesh.polygons:
                a, b, c = poly.normal
                for li in poly.loop_indices:
                    vx, vy, vz = mesh.vertices[mesh.loops[li].vertex_index].co
                    u, v = (vx, vy) if abs(c) > 0.7 else ((vx, vz) if abs(b) > 0.7 else (vy, vz))
                    uv_layer.data[li].uv = (u / scale, v / scale)
        return obj

    def mk_box(name, key, x, y, z, w, d, h, role='', proxy=False, rot_z=0.0):
        verts = [(a * w / 2, b * d / 2, c * h / 2)
                 for c in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, i + 4) for i in range(4)]
        if rot_z:
            cz, sz = cos(rot_z), sin(rot_z)
            verts = [(vx * cz - vy * sz + x, vx * sz + vy * cz + y, vz + z) for vx, vy, vz in verts]
        else:
            verts = [(vx + x, vy + y, vz + z) for vx, vy, vz in verts]
        mats = [] if proxy else [key]
        return link_mesh(name, verts, faces, mats, role=role, proxy=proxy)

    def mk_tube(name, key, pts, r=0.04, n=6):
        points = [Vector(p) for p in pts]
        vs = []
        fs = []
        ref = Vector((0, 1, 0))
        for i, p in enumerate(points):
            t = (points[min(len(points) - 1, i + 1)] - points[max(i - 1, 0)]).normalized()
            if abs(t.dot(ref)) > 0.99:
                ref = Vector((1, 0, 0))
            u = t.cross(ref).normalized()
            ref = u.cross(t).normalized()
            for j in range(n):
                vs.append(tuple(p + r * (ref * cos(2 * pi * j / n) + u * sin(2 * pi * j / n))))
                if i:
                    a = i * n + j
                    b = i * n + (j + 1) % n
                    fs.append((a - n, b - n, b, a))
        # Cap both ends so tubes are closed manifold meshes
        fs.append(tuple(reversed(range(n))))
        last = (len(points) - 1) * n
        fs.append(tuple(range(last, last + n)))
        lengths = [0.0]
        for a, b in zip(points, points[1:]):
            lengths.append(lengths[-1] + (a - b).length)

        def tube_uv(mesh, uv_layer):
            for fi, poly in enumerate(mesh.polygons):
                if fi < (len(points) - 1) * n:
                    a = fi // n
                    b = fi % n
                    for j, li in enumerate(poly.loop_indices):
                        uv_layer.data[li].uv = ((b + (j in (1, 2))) / n, lengths[a + (j >= 2)] * 0.48)
                else:
                    for li in poly.loop_indices:
                        co = mesh.vertices[mesh.loops[li].vertex_index].co
                        uv_layer.data[li].uv = (co.x, co.z)

        return link_mesh(name, vs, fs, [key], smooth=True, uv_fn=tube_uv)

    def mk_empty(name, kind, x, y, z, feed='', rot_z=0.0):
        o = bpy.data.objects.new(name, None)
        col.objects.link(o)
        o.location = (x, y, z)
        o.rotation_euler.z = rot_z
        o.empty_display_size = 0.28
        o['role'] = kind
        o['feed'] = feed
        return o

    def mk_curved_shell(name, xs, y_fn, z_bot_fn, z_top_fn, thickness, use_splash=False, splash_z=2.0, tag='cathedral'):
        """Build a closed manifold curved concrete shell with exact 1-repeat-per-4m UV unrolling."""
        n = len(xs) - 1
        front_xy = [(x, y_fn(x)) for x in xs]
        # Compute smooth unit outward normals (pointing roughly -Y)
        normals = []
        for i in range(n + 1):
            i0 = max(0, i - 1)
            i1 = min(n, i + 1)
            dx = front_xy[i1][0] - front_xy[i0][0]
            dy = front_xy[i1][1] - front_xy[i0][1]
            L = math.hypot(dx, dy)
            # Tangent goes +X; outward normal facing -Y is (dy/L, -dx/L)
            nx, ny = dy / L, -dx / L
            if dx < 0:
                nx, ny = -nx, -ny
            normals.append((nx, ny))
        rear_xy = [(front_xy[i][0] - normals[i][0] * thickness,
                    front_xy[i][1] - normals[i][1] * thickness) for i in range(n + 1)]

        # Arc lengths along front and rear
        s_front = [0.0]
        s_rear = [0.0]
        for i in range(1, n + 1):
            s_front.append(s_front[-1] + math.hypot(front_xy[i][0] - front_xy[i - 1][0],
                                                    front_xy[i][1] - front_xy[i - 1][1]))
            s_rear.append(s_rear[-1] + math.hypot(rear_xy[i][0] - rear_xy[i - 1][0],
                                                  rear_xy[i][1] - rear_xy[i - 1][1]))

        z_bots = [z_bot_fn(x) for x in xs]
        z_tops = [z_top_fn(x) for x in xs]
        has_split = use_splash and any(zb < splash_z - 0.05 and zt > splash_z + 0.05 for zb, zt in zip(z_bots, z_tops))

        verts = []
        # Layout per station i:
        #   if has_split: 3 vertical levels (bot, mid=splash_z, top) x 2 (front, rear) = 6 verts
        #   else:         2 vertical levels (bot, top) x 2 (front, rear) = 4 verts
        levels = 3 if has_split else 2
        for i in range(n + 1):
            zs_i = [z_bots[i], splash_z, z_tops[i]] if has_split else [z_bots[i], z_tops[i]]
            for z in zs_i:
                verts.append((front_xy[i][0], front_xy[i][1], z))
                verts.append((rear_xy[i][0], rear_xy[i][1], z))

        def vid(i, lv, side):  # side: 0=front, 1=rear
            return i * (levels * 2) + lv * 2 + side

        faces = []
        face_info = []  # (kind, mat_idx) kind in ('front', 'rear', 'top', 'bot', 'cap_l', 'cap_r')
        mats = ['shear', 'splash'] if use_splash else ['shear']
        # Front & rear wall quads
        for i in range(n):
            for lv in range(levels - 1):
                is_splash = use_splash and ((has_split and lv == 0) or (not has_split and max(z_tops[i], z_tops[i + 1]) <= splash_z + 0.05))
                mi = 1 if is_splash else 0
                # Front face (outward normal -Y)
                faces.append((vid(i, lv, 0), vid(i + 1, lv, 0), vid(i + 1, lv + 1, 0), vid(i, lv + 1, 0)))
                face_info.append(('front', mi))
                # Rear face (outward normal +Y)
                faces.append((vid(i + 1, lv, 1), vid(i, lv, 1), vid(i, lv + 1, 1), vid(i + 1, lv + 1, 1)))
                face_info.append(('rear', mi))
            # Top coping quad
            top_lv = levels - 1
            faces.append((vid(i, top_lv, 0), vid(i + 1, top_lv, 0), vid(i + 1, top_lv, 1), vid(i, top_lv, 1)))
            face_info.append(('top', 0))
            # Bottom cap quad
            faces.append((vid(i + 1, 0, 0), vid(i, 0, 0), vid(i, 0, 1), vid(i + 1, 0, 1)))
            face_info.append(('bot', 1 if use_splash else 0))

        # Left & right end caps
        for lv in range(levels - 1):
            is_splash = use_splash and ((has_split and lv == 0) or (not has_split and max(z_tops) <= splash_z + 0.05))
            mi = 1 if is_splash else 0
            faces.append((vid(0, lv, 1), vid(0, lv, 0), vid(0, lv + 1, 0), vid(0, lv + 1, 1)))
            face_info.append(('cap_l', mi))
            faces.append((vid(n, lv, 0), vid(n, lv, 1), vid(n, lv + 1, 1), vid(n, lv + 1, 0)))
            face_info.append(('cap_r', mi))

        def shell_uv(mesh, uv_layer):
            for poly, (kind, _) in zip(mesh.polygons, face_info):
                if kind in ('front', 'rear'):
                    s_arr = s_front if kind == 'front' else s_rear
                    for li in poly.loop_indices:
                        vidx = mesh.loops[li].vertex_index
                        station = vidx // (levels * 2)
                        vz = mesh.vertices[vidx].co.z
                        uv_layer.data[li].uv = (s_arr[station] / 4.0, vz / 4.0)
                elif kind in ('cap_l', 'cap_r'):
                    for li in poly.loop_indices:
                        vidx = mesh.loops[li].vertex_index
                        side = vidx % 2
                        vz = mesh.vertices[vidx].co.z
                        uv_layer.data[li].uv = ((side * thickness) / 4.0, vz / 4.0)
                else:
                    # Unroll coping/bottom quad in its own exact local plane (1 repeat per 4 m)
                    pts = [mesh.vertices[mesh.loops[li].vertex_index].co for li in poly.loop_indices]
                    a, b, c = pts[0], pts[1], pts[2]
                    axis = (b - a).normalized()
                    other = (c - b).cross(axis).normalized().cross(axis)
                    for li, p in zip(poly.loop_indices, pts):
                        uv_layer.data[li].uv = ((p - a).dot(axis) / 4.0, (p - a).dot(other) / 4.0)

        obj = link_mesh(name, verts, faces, mats,
                        face_mats=[mi for _, mi in face_info],
                        smooth=True, uv_fn=shell_uv)
        obj['facade_shell'] = tag
        return obj

    def linspace(a, b, steps):
        return [a + (b - a) * i / steps for i in range(steps + 1)]

    # =========================================================================
    # 2. MAIN MONOLITH CORE & WELDED PORTICO SHELL (meets intake at Y = 0)
    # =========================================================================
    # Build one closed manifold core wall (X: -14.2..+14.2, Y: -0.35..+0.25, Z: 0..12.4)
    # with welded 4.6 m x 4.9 m intake doorway opening (X: -2.3..+2.3, Z: 0..4.9)
    # and welded overhanging portico soffit slab (X: -4.2..+4.2, Y: -4.20..-0.35, Z: 4.90..6.20).
    bm = bmesh.new()
    # Use exact clean grid extrusion so every edge is manifold and UV unrolls at 1 repeat per 4 m.
    # Build via clean boxes boolean-free: a single closed manifold BMesh for Monolith!
    # Actually construct the exact welded portal + soffit shell analytically as a watertight quad mesh:
    xs_m = [-14.2, -4.2, -2.3, 2.3, 4.2, 14.2]
    zs_m = [0.0, 2.0, 4.9, 6.2, 12.4]
    y_back = 0.25
    y_wall = -0.35
    y_sof = -4.05

    # Represent occupied cells in (ix in 0..4, iy in 0..1, iz in 0..3):
    # iy=0: rear core slab Y in [-0.35, 0.25] -> ALL cells EXCEPT doorway (ix=2, iz in 0..1)
    # iy=1: forward portico soffit Y in [-4.05, -0.35] -> ONLY (ix in 1..3, iz=2 -> Z in 4.9..6.2)
    occupied = set()
    for ix in range(5):
        for iz in range(4):
            if ix == 2 and iz in (0, 1):
                continue  # 4.6 m x 4.9 m intake doorway opening!
            occupied.add((ix, 0, iz))
    for ix in (1, 2, 3):
        occupied.add((ix, 1, 2))  # Welded portico soffit slab Z in [4.9, 6.2], X in [-4.2, 4.2]

    ys_m = [y_back, y_wall, y_sof]  # Note: decreasing Y; reorder to increasing Y for positive orientation:
    # Let jy=0 -> Y in [-4.05, -0.35], jy=1 -> Y in [-0.35, 0.25]
    ys_inc = [y_sof, y_wall, y_back]
    occ = set()
    for ix, iy, iz in occupied:
        occ.add((ix, 1 - iy, iz))

    v_map = {}
    m_verts = []

    def gv(ix, jy, iz):
        k = (ix, jy, iz)
        if k not in v_map:
            v_map[k] = len(m_verts)
            m_verts.append((xs_m[ix], ys_inc[jy], zs_m[iz]))
        return v_map[k]

    m_faces = []
    m_fmats = []
    # Emit boundary faces of voxel union -> guaranteed 100% manifold closed shell!
    for ix, jy, iz in sorted(occ):
        mi = 1 if iz == 0 else 0  # splash on Z in [0, 2.0], shear above
        # -X face
        if (ix - 1, jy, iz) not in occ:
            m_faces.append((gv(ix, jy + 1, iz), gv(ix, jy, iz), gv(ix, jy, iz + 1), gv(ix, jy + 1, iz + 1)))
            m_fmats.append(mi)
        # +X face
        if (ix + 1, jy, iz) not in occ:
            m_faces.append((gv(ix + 1, jy, iz), gv(ix + 1, jy + 1, iz), gv(ix + 1, jy + 1, iz + 1), gv(ix + 1, jy, iz + 1)))
            m_fmats.append(mi)
        # -Y face (facing south/visitor)
        if (ix, jy - 1, iz) not in occ:
            m_faces.append((gv(ix, jy, iz), gv(ix + 1, jy, iz), gv(ix + 1, jy, iz + 1), gv(ix, jy, iz + 1)))
            m_fmats.append(mi)
        # +Y face (facing north/intake)
        if (ix, jy + 1, iz) not in occ:
            m_faces.append((gv(ix + 1, jy + 1, iz), gv(ix, jy + 1, iz), gv(ix, jy + 1, iz + 1), gv(ix + 1, jy + 1, iz + 1)))
            m_fmats.append(mi)
        # -Z face (soffit / floor)
        if (ix, jy, iz - 1) not in occ:
            m_faces.append((gv(ix, jy + 1, iz), gv(ix + 1, jy + 1, iz), gv(ix + 1, jy, iz), gv(ix, jy, iz)))
            m_fmats.append(0)
        # +Z face (top)
        if (ix, jy, iz + 1) not in occ:
            m_faces.append((gv(ix, jy, iz + 1), gv(ix + 1, jy, iz + 1), gv(ix + 1, jy + 1, iz + 1), gv(ix, jy + 1, iz + 1)))
            m_fmats.append(0)
    bm.free()

    def monolith_uv(mesh, uv_layer):
        for poly in mesh.polygons:
            nx, ny, nz = poly.normal
            for li in poly.loop_indices:
                vx, vy, vz = mesh.vertices[mesh.loops[li].vertex_index].co
                if abs(nz) > 0.7:
                    uv_layer.data[li].uv = (vx / 4.0, vy / 4.0)
                elif abs(ny) > 0.7:
                    uv_layer.data[li].uv = (vx / 4.0, vz / 4.0)
                else:
                    uv_layer.data[li].uv = (vy / 4.0, vz / 4.0)

    monolith = link_mesh('Monolith | west and east shear walls', m_verts, m_faces,
                         ['shear', 'splash'], face_mats=m_fmats, smooth=False, uv_fn=monolith_uv)
    monolith['facade_shell'] = 'core'

    # =========================================================================
    # 3. CRISP VERTICAL SHEAR PIERS & HEAVY CURVED PORTICO LINTEL
    # =========================================================================
    # Heavy curved horizontal portico lintel / balcony slab bowing gently outward
    mk_curved_shell(
        'Portico lintel band',
        linspace(-4.55, 4.55, 28),
        lambda x: -4.28 + 0.025 * x * x,
        lambda x: 4.90,
        lambda x: 6.45,
        thickness=1.65,
        use_splash=False,
        tag='lintel',
    )

    # Left crisp vertical shear pier (slices 0.55 m proud through curved lintel & lower drum!)
    mk_curved_shell(
        'Shear pier west',
        linspace(-4.95, -3.85, 2),
        lambda x: -4.60,
        lambda x: -0.72,
        lambda x: 9.10,
        thickness=4.75,
        use_splash=True,
        splash_z=2.0,
        tag='pier',
    )

    # Right crisp vertical shear pier (wider asymmetric blade holding right diagnostic lightbox!)
    mk_curved_shell(
        'Shear pier east',
        linspace(3.85, 5.25, 2),
        lambda x: -4.60,
        lambda x: -0.72,
        lambda x: 10.65,
        thickness=4.75,
        use_splash=True,
        splash_z=2.0,
        tag='pier',
    )

    # =========================================================================
    # 4. HEAVY LOWER & MID OVERLAPPING CURVED CONCRETE DRUMS / TERRACES
    # =========================================================================
    for side, sname in ((-1, 'west'), (1, 'east')):
        def drum_xs(a, b, steps):
            return linspace(-b, -a, steps) if side < 0 else linspace(a, b, steps)

        def drum_t(x, a=4.2, span=12.6):
            return max(0.0, (abs(x) - a) / span)

        # Lower drum recessed base wall (broad gentle sweep so architectural light wraps across it)
        mk_curved_shell(
            f'Lower drum {sname}',
            drum_xs(4.20, 16.80, 32),
            lambda x: -3.50 + 4.10 * drum_t(x) ** 1.50,
            lambda x: -0.72,
            lambda x: 4.15,
            thickness=1.75,
            use_splash=True,
            splash_z=2.0,
            tag='drum',
        )

        # Lower drum heavy overhanging curved concrete parapet/band (projects 0.72 m proud!)
        mk_curved_shell(
            f'Lower terrace {sname}',
            drum_xs(4.25, 16.95, 36),
            lambda x: -4.22 + 4.15 * drum_t(x) ** 1.50,
            lambda x: 3.85,
            lambda x: 5.75 if side < 0 else 5.65,
            thickness=2.35,
            use_splash=False,
            tag='drum',
        )

        # Grounded vertical pilasters along the recessed lower drum for brutalist rhythm
        for px in (7.4, 10.6, 13.8):
            cx = side * px
            mk_curved_shell(
                f'Drum pilaster {sname} {int(px)}',
                linspace(cx - 0.36, cx + 0.36, 2),
                lambda x: -3.76 + 4.10 * drum_t(x) ** 1.50,
                lambda x: -0.72,
                lambda x: 4.05,
                thickness=0.85,
                use_splash=True,
                splash_z=2.0,
                tag='pilaster',
            )

        # Outer flank grounded shoulder buttress at far edges
        mk_curved_shell(
            f'Flank shoulder {sname}',
            drum_xs(14.0, 17.5, 10),
            lambda x: -3.20 + 4.25 * drum_t(x) ** 1.50,
            lambda x: -0.72,
            lambda x: 6.40 if side < 0 else 6.80,
            thickness=2.10,
            use_splash=True,
            splash_z=2.0,
            tag='drum',
        )

        # Mid drum stepped-back recessed shadow gallery wall (Z: 5.55..7.70)
        mk_curved_shell(
            f'Mid drum {sname}',
            drum_xs(4.10, 15.20, 28),
            lambda x: -2.20 + 3.90 * drum_t(x, 4.1, 11.1) ** 1.50,
            lambda x: 5.55,
            lambda x: 7.70,
            thickness=1.60,
            use_splash=False,
            tag='drum',
        )

        # Mid drum overhanging curved concrete terrace band (Z: 7.40..9.65 west / 7.30..9.35 east)
        mk_curved_shell(
            f'Mid terrace {sname}',
            drum_xs(4.15, 15.40, 32),
            lambda x: -2.96 + 3.95 * drum_t(x, 4.15, 11.25) ** 1.50,
            lambda x: 7.40 if side < 0 else 7.30,
            lambda x: 9.65 if side < 0 else 9.35,
            thickness=2.25,
            use_splash=False,
            tag='drum',
        )

    # Upper recessed core drum backing the stepped mid terraces (eliminates rear light leaks)
    mk_curved_shell(
        'Upper core drum',
        linspace(-12.6, 12.6, 36),
        lambda x: -0.95 + 3.4 * (abs(x) / 12.6) ** 1.7,
        lambda x: 8.80,
        lambda x: 12.60,
        thickness=1.65,
        use_splash=False,
        tag='drum',
    )

    # =========================================================================
    # 5. DOMINANT CONCAVE CENTRAL TOWER & ASYMMETRIC UPPER PARABOLIC SCOOPS
    # =========================================================================
    def y_central_tower(x):
        return -2.65 - 0.055 * (x - 0.15) ** 2

    # Hero central concave concrete sail holding the glowing geometric cross emblem
    mk_curved_shell(
        'Central parabolic tower',
        linspace(-3.95, 3.75, 36),
        y_central_tower,
        lambda x: 5.65,
        lambda x: (
            13.95
            + 5.35 * max(0.0, 1.0 - (x + 3.95) / 7.70) ** 2.25
            + 2.05 * max(0.0, (x + 3.95) / 7.70) ** 2.40
        ),
        thickness=0.78,
        use_splash=False,
        tag='crown',
    )

    # Foreground asymmetric concave parabolic scoop rising cleanly off Shear pier east
    mk_curved_shell(
        'East foreground scoop',
        linspace(1.45, 5.25, 28),
        lambda x: -4.35 + 0.025 * (x - 1.45) ** 2,
        lambda x: 5.65,
        lambda x: (
            8.35
            + 4.55 * max(0.0, 1.0 - (x - 1.45) / 3.80) ** 2.35
            + 2.30 * max(0.0, (x - 1.45) / 3.80) ** 2.50
        ),
        thickness=0.65,
        use_splash=False,
        tag='crown',
    )

    # Asymmetric west mid-level concave parabolic wing sweeping smoothly into Shear pier west
    mk_curved_shell(
        'West pier scoop',
        linspace(-8.20, -4.40, 28),
        lambda x: -4.10 + 0.14 * max(0.0, -4.40 - x) ** 1.45,
        lambda x: 7.20,
        lambda x: (
            8.85
            + 6.45 * max(0.0, 1.0 - (x + 8.20) / 3.80) ** 2.15
            + 0.30 * max(0.0, (x + 8.20) / 3.80) ** 2.50
        ),
        thickness=0.74,
        use_splash=False,
        tag='crown',
    )

    # Staggered rear cathedral crown fins (separate in Y depth with sky cuts between peaks!)
    mk_curved_shell(
        'Crown fin west-center',
        linspace(-2.40, 1.05, 24),
        lambda x: -1.10 + 0.05 * (x + 0.70) ** 2,
        lambda x: 10.50,
        lambda x: 15.40 + 6.30 * max(0.0, (x + 2.40) / 3.45) ** 2.20,
        thickness=0.72,
        use_splash=False,
        tag='crown',
    )

    mk_curved_shell(
        'Crown fin east-center',
        linspace(1.65, 6.30, 28),
        lambda x: -0.15 + 0.06 * max(0.0, x - 1.65) ** 1.60,
        lambda x: 9.80,
        lambda x: 13.40 + 8.80 * max(0.0, 1.0 - (x - 1.65) / 4.65) ** 2.35,
        thickness=0.72,
        use_splash=False,
        tag='crown',
    )

    mk_curved_shell(
        'Crown fin west-rear',
        linspace(-7.40, -3.10, 24),
        lambda x: -0.75 + 0.09 * max(0.0, -3.10 - x) ** 1.50,
        lambda x: 9.20,
        lambda x: (
            14.20
            + 4.40 * max(0.0, (x + 7.40) / 4.30) ** 2.10
            + 1.20 * max(0.0, 1.0 - (x + 7.40) / 4.30) ** 2.40
        ),
        thickness=0.76,
        use_splash=False,
        tag='crown',
    )

    mk_curved_shell(
        'Mid-back fin east',
        linspace(5.30, 9.10, 22),
        lambda x: -1.85 + 0.14 * max(0.0, x - 5.30) ** 1.45,
        lambda x: 8.40,
        lambda x: 11.80 + 3.40 * max(0.0, 1.0 - (x - 5.30) / 3.80) ** 1.90,
        thickness=0.74,
        use_splash=False,
        tag='crown',
    )

    mk_curved_shell(
        'Outer drum tower west',
        linspace(-14.20, -9.80, 24),
        lambda x: -0.60 + 0.22 * max(0.0, -9.80 - x) ** 1.45,
        lambda x: 5.40,
        lambda x: 11.40 + 4.40 * max(0.0, 1.0 - (x + 14.20) / 4.40) ** 1.80,
        thickness=0.88,
        use_splash=False,
        tag='crown',
    )

    mk_curved_shell(
        'Outer drum tower east',
        linspace(9.40, 13.80, 24),
        lambda x: -1.25 + 0.20 * max(0.0, x - 9.40) ** 1.45,
        lambda x: 5.40,
        lambda x: 12.20 + 5.60 * max(0.0, (x - 9.40) / 4.40) ** 1.75,
        thickness=0.88,
        use_splash=False,
        tag='crown',
    )

    # =========================================================================
    # 6. RE-PROJECT GLOWING GEOMETRIC CROSS EMBLEM ONTO CONCAVE CENTRAL TOWER
    # =========================================================================
    cross_objs = [o for o in col.objects if o.name.startswith('Isolation')]
    for o in cross_objs:
        mesh = o.data
        if not o.get('cathedral_projected'):
            # Capture original offsets relative to old prow Y = -3.42 + 0.143 * X^2 and Z = 9.60
            orig = []
            for v in mesh.vertices:
                p = o.matrix_world @ v.co
                dy = p.y - (-3.42 + 0.143 * p.x * p.x)
                orig.append((p.x, dy, p.z - 9.60))
            o.location = (0, 0, 0)
            o.rotation_euler = (0, 0, 0)
            o.scale = (1, 1, 1)
            scale_c = 0.90
            z_center = 10.65
            for v, (ox, dy, dz) in zip(mesh.vertices, orig):
                nx = ox * scale_c
                nz = z_center + dz * scale_c
                ny = y_central_tower(nx) + dy
                v.co = (nx, ny, nz)
            mesh.update()
            o['cathedral_projected'] = True

    # =========================================================================
    # 7. ENTRANCE PORTICO: MOYAMOYA/04 SIGN, DARK METAL GRILLES & X-RAY LIGHTBOXES
    # =========================================================================
    # Transom header beam inside portico above the doorway (Z: 4.18..4.90)
    mk_box('Portico transom', 'plinth', 0.0, -0.82, 4.54, 7.70, 0.96, 0.72)
    mk_box('Portico sign housing', 'iron', 0.0, -1.32, 4.54, 3.84, 0.14, 0.62)

    # Reposition MOYAMOYA / 04 sign cleanly onto the transom face under the portico soffit
    sign_obj = bpy.data.objects.get('sign MOYAMOYA / 04')
    if sign_obj:
        sign_obj.location = (0.0, -1.40, 4.54)
        sign_obj.rotation_euler.z = 0.0

    # Portico ceiling fluorescent coves (illuminating the wide recessed portico)
    for cy, cw in ((-2.65, 4.2), (-0.85, 3.4)):
        mk_box('Cove', 'steel', 0.0, cy, 4.98, cw + 0.44, 0.90, 0.24)
        mk_box('Portico lamp tray', 'rubber', 0.0, cy, 4.85, cw, 0.70, 0.05)
        for s in (-1, 1):
            mk_box('lamp', 'lamp', 0.0, cy + s * 0.15, 4.81, cw - 0.18, 0.13, 0.04)
        mk_empty('light ', 'light', 0.0, cy, 4.68)

    # Flanking recessed dark architectural concrete & dark metal louver grilles (NO glass blocks!)
    for side in (-1, 1):
        cx = side * 3.08
        # Solid doorway jamb framing
        mk_box('Grille jamb', 'iron', side * 2.34, -0.46, 2.09, 0.12, 0.28, 4.18, role='solid')
        mk_box('Grille outer jamb', 'iron', side * 3.80, -0.46, 2.09, 0.12, 0.28, 4.18)
        # Dark recessed backing panel
        mk_box('Grille back', 'rubber', cx, -0.37, 2.09, 1.38, 0.08, 4.16, role='solid')
        # Concrete kickplate dado
        mk_box('Grille dado', 'plinth', cx, -0.44, 0.24, 1.38, 0.22, 0.48)
        # Horizontal frame rails & center vertical mullion
        mk_box('Grille rail', 'iron', cx, -0.46, 0.50, 1.40, 0.18, 0.08)
        mk_box('Grille rail', 'iron', cx, -0.46, 4.12, 1.40, 0.18, 0.08)
        mk_box('Grille mullion', 'steel', cx, -0.44, 2.31, 0.07, 0.16, 3.60)
        # Recessed architectural metal louver slats
        for k in range(12):
            lz = 0.72 + k * 0.29
            mk_box('Grille louver', 'steel', cx, -0.43, lz, 1.32, 0.12, 0.055)

    # Wall-mounted recessed diagnostic X-ray lightbox panels!
    # Left diagnostic lightbox: mounted on inner east cheek of Shear pier west (facing +X)
    mk_box('Diagnostic frame west', 'iron', -3.82, -2.75, 2.25, 0.10, 1.48, 1.66)
    mk_box('Diagnostic bezel west', 'steel', -3.77, -2.75, 2.25, 0.04, 1.42, 1.60)
    mk_empty('sign XRAY:THORAX', 'sign', -3.74, -2.75, 2.25, feed='XRAY:THORAX', rot_z=pi / 2)

    # Right diagnostic lightbox: mounted prominently on front south face of Shear pier east (facing -Y)
    mk_box('Diagnostic frame east', 'iron', 4.55, -4.63, 2.20, 1.32, 0.10, 1.56)
    mk_box('Diagnostic bezel east', 'steel', 4.55, -4.68, 2.20, 1.26, 0.04, 1.50)
    mk_empty('sign XRAY:CRANIUM', 'sign', 4.55, -4.71, 2.20, feed='XRAY:CRANIUM', rot_z=0.0)

    # =========================================================================
    # 8. FORECOURT RETAINING WALL COPING, STACKED VINTAGE CRTs, CABLES & GRATES
    # =========================================================================
    for side in (-1, 1):
        mk_box('Retaining coping', 'plinth', side * 10.0, -5.52, 0.62, 9.95, 3.16, 0.08)
        # Clean steel stair handrails rising along the steps and terminating into the shear pier fronts
        mk_tube('Guide', 'steel', [
            (side * 4.92, -7.02, -0.72),
            (side * 4.92, -7.02, 0.16),
            (side * 4.92, -4.60, 0.78),
            (side * 4.92, -4.55, 0.78),
        ], r=0.044, n=6)

    def mk_crt(tag, x, y, z_bot, scale, feed, rot_z=0.0):
        w = 1.44 * scale
        d = 0.92 * scale
        h = 1.22 * scale
        zc = z_bot + h / 2
        cz, sz = cos(rot_z), sin(rot_z)

        def pt(lx, ly, lz):
            return (x + lx * cz - ly * sz, y + lx * sz + ly * cz, zc + lz)

        # Dark CRT housing & rear neck
        mk_box(f'CRT body {tag}', 'rubber', x, y, zc, w, d, h, rot_z=rot_z)
        # Steel recessed front bezel (4 bars)
        by = -d / 2 - 0.04 * scale
        mk_box(f'CRT bezel L {tag}', 'steel', *pt(-w / 2 + 0.06 * scale, by, 0), 0.11 * scale, 0.14 * scale, h * 0.94, rot_z=rot_z)
        mk_box(f'CRT bezel R {tag}', 'steel', *pt(w / 2 - 0.06 * scale, by, 0), 0.11 * scale, 0.14 * scale, h * 0.94, rot_z=rot_z)
        mk_box(f'CRT bezel T {tag}', 'steel', *pt(0, by, h / 2 - 0.06 * scale), w * 0.94, 0.14 * scale, 0.10 * scale, rot_z=rot_z)
        mk_box(f'CRT bezel B {tag}', 'steel', *pt(0, by, -h / 2 + 0.08 * scale), w * 0.94, 0.16 * scale, 0.14 * scale, rot_z=rot_z)
        # Glowing amber power indicator LED
        mk_box(f'CRT led {tag}', 'amber', *pt(w * 0.36, by - 0.05 * scale, -h / 2 + 0.08 * scale),
               0.06 * scale, 0.04 * scale, 0.03 * scale, rot_z=rot_z)
        # Screen empty marker (matches js/signal.js scaling via 'feed:scale')
        sx, sy, sz_pos = pt(0, -d / 2 - 0.05 * scale, 0.04 * scale)
        mk_empty(f'screen {feed}', 'screen', sx, sy, sz_pos, feed=f'{feed}:{scale:.2f}', rot_z=rot_z)
        return z_bot + h

    # West retaining wall stacked CRT cluster (resting on Z = 0.66 coping)
    z_w1 = mk_crt('W1', -6.75, -5.65, 0.66, 0.78, 'trace', rot_z=0.10)
    mk_crt('W2', -6.72, -5.56, z_w1, 0.54, 'log', rot_z=0.04)
    mk_crt('W3', -8.12, -5.82, 0.66, 0.66, 'log', rot_z=0.18)
    mk_crt('W4', -5.62, -5.78, 0.66, 0.46, 'trace', rot_z=-0.04)

    # East retaining wall stacked CRT cluster (asymmetric layout!)
    z_e1 = mk_crt('E1', 6.65, -5.65, 0.66, 0.76, 'log', rot_z=-0.10)
    mk_crt('E2', 6.62, -5.56, z_e1, 0.52, 'trace', rot_z=-0.03)
    z_e3 = mk_crt('E3', 8.05, -5.80, 0.66, 0.66, 'trace', rot_z=-0.16)
    mk_crt('E4', 8.08, -5.72, z_e3, 0.44, 'log', rot_z=-0.10)

    # Catch-basin floor grates right at the foot of the entrance steps
    for side, sname in ((-1, 'west'), (1, 'east')):
        mk_box(f'Catch grate {sname}', 'grate', side * 4.15, -8.30, -0.71, 1.55, 1.05, 0.025)
        mk_box(f'Catch grate rim {sname}', 'iron', side * 4.15, -8.30, -0.715, 1.67, 1.17, 0.02)

        # Thick bundled cables spilling from CRTs down the retaining wall into the catch grate
        for j in range(5):
            cx0 = side * (6.25 + j * 0.36)
            gx = side * (4.35 - 0.14 * j)
            gy = -8.10 - 0.10 * j
            pts = [
                (cx0, -6.10, 0.68),
                (cx0, -7.08, 0.64),
                (cx0 + side * 0.04, -7.14, 0.15),
                (cx0 - side * 0.18, -7.18, -0.68),
                ((cx0 + gx) * 0.5, -7.65 - 0.08 * j, -0.68),
                (gx, gy, -0.69),
            ]
            mk_tube(f'Feeder {sname} {j}', 'copper' if j % 2 else 'rubber', pts, r=0.026 + 0.006 * (j % 3))

        # Thick bundled cables snaking down the outer steps from the portico into the catch grate
        for j in range(4):
            sx_top = side * (3.72 + j * 0.11)
            sx_bot = side * (4.10 + j * 0.12)
            pts = [
                (sx_top, -3.55, 0.03),
                (sx_top + side * 0.18, -4.05, 0.03),
                (sx_top + side * 0.25, -4.52, -0.09),
                (sx_top + side * 0.30, -5.02, -0.21),
                (sx_top + side * 0.34, -5.52, -0.33),
                (sx_top + side * 0.36, -6.02, -0.45),
                (sx_top + side * 0.38, -6.52, -0.57),
                (sx_bot, -7.05, -0.68),
                (side * (4.05 + j * 0.10), -8.20, -0.69),
            ]
            mk_tube(f'Step cable {sname} {j}', 'copper' if j % 2 == 0 else 'rubber', pts, r=0.025 + 0.005 * (j % 2))

        # Heavy organic bundled cables draping over the curved lower concrete drum into the CRT stacks
        for j in range(6):
            ux = side * (5.45 + j * 0.44)
            t_d = max(0.0, (abs(ux) - 4.25) / 12.6)
            y_top = -4.24 + 4.15 * t_d ** 1.50
            tx = side * (5.85 + j * 0.48)
            sway = side * (0.28 + 0.12 * sin(j * 1.4))
            pts = [
                (ux, y_top + 0.32, 5.78),
                (ux, y_top - 0.08, 5.58),
                (ux + sway * 0.35, y_top - 0.20, 4.45),
                (ux + sway * 0.85, y_top - 0.34, 3.15),
                ((ux + tx) * 0.5 + sway * 0.55, -4.65 - 0.08 * (j % 3), 1.85),
                (tx, -5.25, 0.85),
            ]
            mk_tube(f'Drum drape {sname} {j}', 'copper' if j == 2 else 'rubber', pts, r=0.036 + 0.009 * (j % 2))

    # =========================================================================
    # 9. OVERHEAD UTILITY DROPS & CLIPPED SOFFIT CONDUIT
    # =========================================================================
    def mk_catenary(name, key, p0, p1, sag, r):
        pts = []
        v0, v1 = Vector(p0), Vector(p1)
        for i in range(25):
            t = i / 24.0
            q = (math.cosh(2 * t - 1) - math.cosh(1)) / (math.cosh(1) - 1)
            p = v0.lerp(v1, t)
            p.z += q * sag
            pts.append(tuple(p))
        return mk_tube(name, key, pts, r=r, n=6)

    # Covered weatherhead service entry boxes on the outer faces of the vertical shear piers
    # West service entry on Shear pier west outer face (X = -4.96)
    mk_box('Service entry', 'iron', -5.06, -4.20, 6.45, 0.24, 0.54, 0.82)
    mk_box('Cover', 'steel', -5.20, -4.20, 6.45, 0.06, 0.44, 0.68)
    # East service entry on Shear pier east outer face (X = +5.26)
    mk_box('Service entry.001', 'iron', 5.36, -4.20, 6.05, 0.24, 0.54, 0.82)
    mk_box('Cover.001', 'steel', 5.50, -4.20, 6.05, 0.06, 0.44, 0.68)

    # Connect existing near-pole porcelain pins (Y = -8.0) to service boxes with varied gauge & sag
    west_drops = [
        ('Messenger.002', (-12.17, -8.0, 9.71), (-5.08, -4.20, 6.72), 0.34, 0.015),
        ('Power drop.002', (-10.14, -8.0, 9.71), (-5.08, -4.16, 6.56), 0.92, 0.028),
        ('Power drop.005', (-9.84, -8.0, 9.71), (-5.08, -4.24, 6.42), 1.18, 0.032),
        ('Power drop.008', (-11.65, -8.0, 8.31), (-5.08, -4.18, 6.26), 1.38, 0.038),
    ]
    for name, p0, p1, sag, rad in west_drops:
        mk_catenary(name, 'rubber', p0, p1, sag, rad)

    east_drops = [
        ('Messenger.009', (11.74, -8.0, 7.77), (5.38, -4.20, 6.32), 0.30, 0.015),
        ('Power drop.011', (11.86, -8.0, 9.17), (5.38, -4.16, 6.14), 1.05, 0.030),
        ('Power drop.016', (10.35, -8.0, 7.77), (5.38, -4.24, 5.92), 1.28, 0.036),
    ]
    for name, p0, p1, sag, rad in east_drops:
        mk_catenary(name, 'rubber', p0, p1, sag, rad)

    # Strapped iron conduit turning down the pier outer cheek and clipping cleanly into the portico soffit!
    mk_tube('Surface line', 'iron', [
        (-5.06, -4.20, 6.06), (-5.06, -4.20, 4.78), (-4.96, -4.20, 4.78),
        (-3.80, -4.20, 4.78), (-3.76, -2.65, 4.82), (-2.15, -2.65, 4.85),
    ], r=0.034)
    mk_tube('Surface line.001', 'iron', [
        (-5.06, -4.08, 6.06), (-5.06, -4.08, 4.68), (-4.96, -4.08, 4.68),
        (-3.80, -4.08, 4.68), (-3.76, -2.50, 4.80), (-2.15, -2.50, 4.84),
    ], r=0.026)
    mk_tube('Surface line.002', 'iron', [
        (5.36, -4.20, 5.66), (5.36, -4.20, 4.78), (5.26, -4.20, 4.78),
        (3.80, -4.20, 4.78), (3.76, -2.65, 4.82), (2.15, -2.65, 4.85),
    ], r=0.034)
    for sx, sy, sz in ((-5.06, -4.14, 5.55), (-5.06, -4.14, 4.95), (5.36, -4.20, 5.25), (3.76, -3.35, 4.80)):
        mk_box('Saddle', 'steel', sx, sy, sz, 0.12, 0.18, 0.08)

    # =========================================================================
    # 10. GROUNDED SNOW PATCHES ON UPPER CONCRETE LEDGES & RETAINING WALLS
    # =========================================================================
    def mk_snow_patch(name, x, y, z, rx, ry, h, rot_z=0.0):
        segs = 10
        verts = [(0.0, 0.0, h)]
        for i in range(segs):
            a = 2 * pi * i / segs
            wob = 0.86 + 0.14 * sin(a * 3 + x)
            verts.append((rx * wob * cos(a), ry * wob * sin(a), 0.0))
        faces = [(0, 1 + i, 1 + (i + 1) % segs) for i in range(segs)]
        faces.append(tuple(reversed(range(1, segs + 1))))
        cz, sz = cos(rot_z), sin(rot_z)
        verts = [(vx * cz - vy * sz + x, vx * sz + vy * cz + y, vz + z) for vx, vy, vz in verts]
        return link_mesh(name, verts, faces, ['drift'], smooth=True)

    # Snow resting cleanly inset on lower overhanging curved concrete drum ledges & mid terrace ledges
    for side in (-1, 1):
        for idx, px in enumerate((6.0, 8.6, 11.4, 14.0)):
            t_d = max(0.0, (px - 4.25) / 12.6)
            yl = -3.35 + 4.15 * t_d ** 1.50
            zl = 5.74 if side < 0 else 5.64
            mk_snow_patch(f'Cathedral snow low {side} {idx}', side * px, yl, zl, 1.30, 0.44, 0.16, rot_z=-side * 0.28 * t_d)
        for idx, px in enumerate((6.0, 9.2, 12.4)):
            t_m = max(0.0, (px - 4.15) / 11.25)
            ym = -2.15 + 3.95 * t_m ** 1.50
            zm = 9.64 if side < 0 else 9.34
            mk_snow_patch(f'Cathedral snow mid {side} {idx}', side * px, ym, zm, 1.20, 0.38, 0.14, rot_z=-side * 0.25 * t_m)
        # Portico lintel outer corners & retaining wall corners beside CRTs
        mk_snow_patch(f'Cathedral snow lintel {side}', side * 3.0, -3.45, 6.44, 0.85, 0.34, 0.13)
        mk_snow_patch(f'Cathedral snow wall {side}', side * 9.8, -5.85, 0.65, 1.25, 0.68, 0.14)

    # =========================================================================
    # 11. CLEAN WIREFRAME COLLISION PROXIES MATCHING THE NEW MASSING
    # =========================================================================
    # Shear piers (keeps portico X in [-3.85, +3.85] completely open!)
    mk_box('Shear collision pier W', None, -4.40, -2.22, 1.5, 1.10, 4.75, 4.0, role='solid', proxy=True)
    mk_box('Shear collision pier E', None, 4.55, -2.22, 1.5, 1.40, 4.75, 4.0, role='solid', proxy=True)
    # Rear portico flanking walls (keeps central 4.6 m doorway X in [-2.30, +2.30] open!)
    mk_box('Shear collision rear W', None, -3.08, -0.10, 2.0, 1.52, 0.65, 4.0, role='solid', proxy=True)
    mk_box('Shear collision rear E', None, 3.08, -0.10, 2.0, 1.52, 0.65, 4.0, role='solid', proxy=True)
    # Segmented lower curved drum collision boxes behind the retaining walls
    for side in (-1, 1):
        xs_c = linspace(5.0, 16.5, 8)
        for i in range(len(xs_c) - 1):
            x0, x1 = xs_c[i], xs_c[i + 1]
            xm = side * (x0 + x1) / 2
            t_d = max(0.0, (abs(xm) - 4.2) / 12.6)
            ym = -2.65 + 4.10 * t_d ** 1.50
            mk_box(f'Shear collision drum {side} {i}', None, xm, ym, 1.5, abs(x1 - x0) + 0.2, 1.8, 4.0, role='solid', proxy=True)


if '--surgical-cathedral' in sys.argv:
    assert Path(bpy.data.filepath) == root/'world.blend'
    build_surgical_cathedral()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    raise SystemExit(0)
target=root/'candidate.blend'
if target.exists(): raise FileExistsError('Preserving '+str(target))
bpy.ops.wm.read_factory_settings(use_empty=True)
def area(name):
    global group
    group=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
def material(key):
    if key in bpy.data.materials: return bpy.data.materials[key]
    m=bpy.data.materials.new(key)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    if key in ['lamp','amber','beacon','moon','port','clear']:
        color=(.77,1,.94,1) if key not in ('amber','port') else (1,.36,.07,1)
        shader.inputs['Emission Color'].default_value=color
        shader.inputs['Emission Strength'].default_value=3
    else:
        for i,kind in enumerate(['albedo','normal','gloss']):
            node=nodes.new('ShaderNodeTexImage')
            node.location=(-850,300-i*350)
            img=node.image=bpy.data.images.load(str(root.parent/'textures'/f'{key}_{kind}.png'))
            node.interpolation='Closest'
            if not i:
                link(node.outputs[0],shader.inputs['Base Color'])
                continue
            img.colorspace_settings.name='Non-Color'
            fx=nodes.new('ShaderNodeNormalMap' if i==1 else 'ShaderNodeInvert')
            fx.location=(-485,240-i*350)
            if i==1: fx.inputs['Strength'].default_value=.55
            link(node.outputs[0],fx.inputs['Color'])
            link(fx.outputs[0],shader.inputs['Normal' if i==1 else 'Roughness'])
        if key=='block': shader.inputs['Alpha'].default_value=.66
    return m

def shape(label,key,loc,verts,faces,role=''):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(label,mesh)
    group.objects.link(obj)
    obj.location=loc
    if role: obj['role']=role
    if key is None:
        obj['proxy']=True
        obj.display_type='WIRE'
        obj.hide_render=True
        return obj
    mesh.materials.append(material(key))
    uv=mesh.uv_layers.new()
    scale=dict(form=4,grate=1.55,block=1.92,sea=1.6,rubber=.72,slate=3.2).get(key,2.4)
    for face in mesh.polygons:
        a,b,c=face.normal
        for i in face.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[i].vertex_index].co
            u,v=(x,y) if abs(c)>.7 else ((x,z) if abs(b)>.7 else (y,z))
            uv.data[i].uv=(u/scale+.5,v/scale+.5)
    return obj
def box(key,x,y,z,w,d,h,role='',name='',rise=0):
    verts=[(a*w/2,b*d/2,c*h/2+b*rise/2) for c in [-1,1] for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,i+4) for i in range(4)]
    return shape(name or key or role,key,(x,y,z),verts,faces,role)
def oval(key,x,y,z,w,d,h,name):
    sides=32
    vs=[(w*cos(i*pi/16)/2,d*sin(i*pi/16)/2,j*h/2) for j in [-1,1] for i in range(sides)]
    fs=[tuple(reversed(range(32))),tuple(range(32,64))]+[(i,(i+1)%32,32+(i+1)%32,i+32) for i in range(32)]
    shape(name,key,(x,y,z),vs,fs)
def marker(kind,x,y,z,feed='',angle=0):
    o=bpy.data.objects.new(kind+' '+feed,None)
    group.objects.link(o)
    o.location=x,y,z
    o.rotation_euler.z=angle
    o.empty_display_size=.28
    o['role']=kind
    o['feed']=feed
def cove(x,y,z,w=5):
    box('steel',x,y,z+.18,w+.48,.99,.35,name='Cove')
    box('rubber',x,y,z,w,.76,.05)
    for s in [-1,1]:
        box('lamp',x,y+s*.16,z-.035,w-.2,.135,.04)
    marker('light',x,y,z-.15)
def wall(x,y,w,d,h,top='bone'):
    for key,z,height in [('rubber',.1,.2),('sea',.93,1.46),('steel',1.7,.08),
                         ('copper',1.77,.06),(top,(h+1.8)/2,h-1.8)]:
        box(key,x,y,z,w,d,height)
    box(None,x,y,h/2,w,d,h,'solid')
def screen(x,y,z,feed):
    box('rubber',x,y,z-.09,1.46,.91,1.25,'solid','Video terminal')
    box('steel',x,y,(z-.67)/2,.95,.64,z-.67,'solid')
    for dx in [-.665,.665]: box('steel',x+dx,y-.49,z,.116,.18,1.07)
    for dz in [-.5,.5]: box('steel',x,y-.49,z+dz,1.23,.18,.085)
    box('amber',x+.55,y-.47,z-.63,.066,.04,.025)
    marker('screen',x,y-.508,z,feed)
from mathutils import Vector
def tube(name,key,pts,r=.09,n=6):
    points=list(map(Vector,pts))
    vs=[];fs=[]
    ref=Vector((0,1,0))
    for i,p in enumerate(points):
        t=(points[min(len(points)-1,i+1)]-points[max(i-1,0)]).normalized()
        if abs(t.dot(ref))>.99:ref=Vector((1,0,0))
        u=t.cross(ref).normalized()
        ref=u.cross(t).normalized()
        for j in range(n):
            vs.append(tuple(p+r*(ref*cos(2*pi*j/n)+u*sin(2*pi*j/n))))
            if i:
                a=i*n+j;b=i*n+(j+1)%n
                fs.append((a-n,b-n,b,a))
    o=shape(name,key,(0,0,0),vs,fs)
    # Continuous UV down the wire.
    lengths=[0]
    for a,b in zip(points,points[1:]):lengths.append(lengths[-1]+(a-b).length)
    for i,f in enumerate(o.data.polygons):
        a=i//n;b=i%n
        for j,loop in enumerate(f.loop_indices):
            o.data.uv_layers.active.data[loop].uv=((b+(j in [1,2]))/n,lengths[a+(j>=2)]*.48)
    return o
def lead(x1,y1,z1,x2,y2,z2,sag,number):
    for j in range(number):
        points=[]
        for i in range(25):
            t=i/24
            q=(math.cosh(2*t-1)-math.cosh(1))/(math.cosh(1)-1)
            points.append((x1+(x2-x1)*t+.12*j,y1+(y2-y1)*t+j*.14,z1+(z2-z1)*t+q*(sag+j*.31)))
        tube('Coax span','copper' if j%4==1 else 'rubber',points,.036 if j%2 else .062)

# Sweep a rectangular section along the vault, drum or folded facade.
import bmesh
def sweep(label,key,rows):
    vs=[v for row in rows for v in row]
    fs=[(0,1,2,3),tuple(range(len(vs)-4,len(vs)))]
    for i in range(0,len(vs)-4,4):
        for j in range(4):
            a,b=i+j,i+(j+1)%4
            fs.append((a,b,b+4,a+4))
    ob=shape(label,key,(0,0,0),vs,fs)
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(ob.data)
    bm.free()
    length=0
    for i,(left,right) in enumerate(zip(rows,rows[1:])):
        span=(Vector(right[0])-Vector(left[0])).length
        for j in range(4):
            face=ob.data.polygons[2+4*i+j]
            for loop in face.loop_indices:
                index=ob.data.loops[loop].vertex_index
                row=rows[index//4]
                width=(Vector(row[j])-Vector(row[index%4])).length
                ob.data.uv_layers.active.data[loop].uv=((length+span*(index//4-i))/4,width/4)
        length+=span
    return ob

def arc(key,x,y,z,r,w,h,start=0,end=2*pi,n=40):
    rows=[]
    for i in range(n+1):
        a=start+(end-start)*i/n
        rows.append([(x+t*cos(a),y+t*sin(a),z+k) for t,k in [(r,0),(r+w,0),(r+w,h),(r,h)]])
    return sweep('Annulus',key,rows)

def vault(x,y,z,r,height,depth,width):
    rows=[]
    for i in range(25):
        a=i*pi/24
        rows.append([(x+(r+b)*cos(a),y+d*depth/2,z+(height+b)*sin(a))
                     for b,d in [(0,-1),(width,-1),(width,1),(0,1)]])
    sweep('Barrel','form',rows)

def seal(y,z,size):
    def draw(path,r=.032):
        tube('Service mark','beacon',[(a*size,y,z+b*size) for a,b in path],size*r)
    for s in [-1,1]:
        draw([(s*.23*sin(i*pi/12),i/15) for i in range(-12,13)])
        for j in [-1,0,1]:
            draw([(s*.36,j*.1),(s*.58,j*.21),(s*.83,j*.21)],.018)
            draw([(s*.84+.045*cos(i*pi/4),j*.21+.045*sin(i*pi/4)) for i in range(9)],.015)
        draw([(s*.36,.36),(s,.36),(s,-.36),(s*.36,-.36)])
        draw([(.36,s*.36),(.36,s),(-.36,s),(-.36,s*.36)])
    for i in range(-10,11,2):
        if i:draw([(-.2*sin(i*pi/12),i/15),(.2*sin(i*pi/12),i/15)],.012)

def deck(a,b,w,h=0,key='wet',x=0):
    box(key,x,(a+b)/2,h-.11,w,b-a,.22,'walk','Deck')
def gate(y,w,h,opening=4):
    for s in [-1,1]:
        box('form',s*(w+opening)/4,y,h/2,(w-opening)/2,.5,h,'solid')
        box('steel',s*opening/2,y,1.8,.15,.72,3.6,'solid')
    box('form',0,y,(h+3.6)/2,opening,.5,h-3.6)
    cove(0,y-.58,3.52,3)
def bed(x,y):
    box('iron',x,y,.38,.61,1.25,.76,'solid')
    box('steel',x,y,.78,1.06,2.6,.14,'solid')
    for i in [-1,0,1]:
        o=box('sea',x,y+i*.85,.95+max(i,0)*.14,.92,.81,.19,'solid')
        o.rotation_euler.x=.34*max(i,0)
        b=o.modifiers.new('Upholstery','BEVEL')
        b.width=.06;b.segments=2
    for s in [-1,1]:
        tube('Grip','steel',[(x+s*.54,y+d,h) for d,h in [(-.54,.8),(-.54,1.16),(.54,1.16),(.54,.8)]],.035)

area('approach')
deck(-29,-7,30,-.72)
deck(-4,0,30)
box(None,0,-5.5,-.36,10,3,.72,'ramp')
for i in range(6):
    box('wet',0,-6.75+.5*i,-.66+i*.12,10.4,.5,.12)
for side in [-1,1]:
    box('form',side*10,-5.5,-.06,9.85,3,1.32,'solid')
    tube('Guide','steel',[(side*5,-7,.16),(side*5,-4,.88),(side*5,-2,.88)],.052)
    box('grate',side*5,-15,-.71,.32,16,.02)
gate(0,34,12,4.6)
for s in [-1,1]:
    for j in range(3):
        rows=[]
        for i in range(21):
            t=i/20
            x=s*(j*5.5+5.7*t)
            y=-.36-.94*sin(t*pi)-.34*j
            h=12+5*(1-t)**3+3*t**5-j*2
            rows.append([(x,y+d,k) for d,k in [(0,4),(.46,4),(.46,h),(0,h)]])
        sweep('Fold','form',rows)
    box('block',s*3.5,-.34,1.75,2.15,.22,3.5,'solid')
    for y in [-24,-8]:
        oval('rubber',s*11,y,4.5,.37,.37,11,'Pole')
        box(None,s*11,y,4.5,.4,.4,11,'solid')
        for h in [8,9.4]:
            box('iron',s*11,y,h,3,.16,.18)
            lead(s*11,y,h,s*(11 if y==-24 else 7),min(-.8,y+16),h-.4,1.2,4)
        oval('steel',s*11+.57,y,7,.85,.85,1.6,'Transformer')
    for j in range(3):
        tube('Feeder','copper',[(s*(6+.1*j),-4.42,.35),(s*(5.6+.1*j),-5,.1),(s*(5.6+.1*j),-7,.018),(s*(5.38+.1*j),-7.07,-.68),(s*(5+.1*j),-9,-.67)],.033)
    box('form',s*5,-2,2.3,.56,4,4.6,'solid')
    screen(s*6,-4,1.34,'ports')
    screen(s*7.6,-4,1.05,'brain')
    lead(s*5,-4,4.4,s*7,-4,1.6,.5,3)
box('form',0,-2,4.25,10,4,.76)
cove(0,-3,3.84,4)
marker('sign',0,-4.05,4.25,'MOYAMOYA / 04')
seal(-1.51,9.2,2.44)

area('intake')
deck(0,20,23)
box('form',0,10,12,24,20,.5)
box('form',0,9,5.5,2,2,11,'solid')
seal(7.94,4.4,1.49)
arc('form',0,9,0,2,1,1.1,pi,2*pi)
arc('steel',0,9,1.1,1.9,1.2,.08,pi,2*pi)
for i in range(8):
    a=pi*(1+i/8)
    box(None,2.5*cos(a),9+2.5*sin(a),.6,1.3,1.35,1.2,'solid')
    rows=[]
    for j in range(17):
        b=j*pi/32
        rows.append([(r*cos(a)-d*sin(a),9+r*sin(a)+d*cos(a),6+(5+k)*sin(b))
                     for k,d in [(0,-.3),(.6,-.3),(.6,.3),(0,.3)]
                     for r in [1+(7+k)*(1-cos(b))]])
    sweep('Branch','form',rows)
    lead(cos(a),9+sin(a),8,8*cos(a),9+8*sin(a),11,1.3,3)
for s in [-1,1]:
    box('form',s*11.4,10,6,.4,20,12,'solid')
    box('form',s*9,10,4.3,5,20,.8)
    for i in range(11):
        box('steel',s*6.58,i*1.9,5.05,.056,.056,.75)
    box('steel',s*6.58,10,5.43,.074,20,.074)
    for y in [5,14]:
        box('block',s*11,y,2,.24,7,4,'solid')
        screen(s*7,y,1.5,'brain')
        marker('speaker',s*6.6,y,3.5)
    screen(s*1.78,7.6,1.8,'ports')
gate(20,24,12,7)
area('transit')
deck(20,48,10)
vault(0,34,3,4.91,4,28,.46)
for s in [-1,1]:
    box('form',s*5,34,1.6,.4,28,3.2,'solid')
    box('grate',s*2.25,34,.008,.34,28,.016)
    for y in [23,30,37,44]:
        box('block',s*4.73,y,1.51,.2,5,3,'solid')
        if y in [30,44]:bed(s*3.5,y)
        else:screen(s*3.6,y,1.5,'ports')
    for y in range(20,48,7):
        lead(s*1.8,y,6,s*1.8,y+7,6,.55,4)
for y in range(20,49,7):
    vault(0,y,3,4.3,3.42,.61,.64)
    for s in [-1,1]:box('form',s*4.56,y,1.5,.6,.61,3,'solid')
    if y in (27,41):cove(0,y,5.96,1.7)
gate(48,11,8)
seal(47.65,5.3,1.17)
area('theatre')
deck(48,72,24)
box('form',0,60,17,26,26,.5)
for h,r,w,k in [(0,12,.45,17),(4,9.4,2.65,.95),(9,9.4,2.65,1),(5,9.5,.07,.08),(10,9.5,.07,.08)]:
    arc('form',0,60,h,r,w,k,-1.34,4.48,64)
for s in [-1,1]:box('form',s*8,48,8.5,12,.5,17,'solid')
for i in range(24):
    a=i*pi/12
    if i!=18:box(None,11.9*cos(a),60+11.9*sin(a),2,3.15,3.15,4,'solid')
    if i%3==0 and i!=18:
        box('form',10*cos(a),60+10*sin(a),9,.78,.78,16)
        lead(10*cos(a),60+10*sin(a),13,1.7*cos(a),60+1.7*sin(a),6.5,2,3)
for s in [-1,1]:
    for j in range(3):screen(s*(5+j*1.58),65-j,1.19+.52*j,'brain' if j==1 else 'ports')
    bed(s*8,57)
    marker('speaker',s*6,65,3,'transformer')
for h in [5,10]:
    for i in range(32):
        a=-1.34+i*5.82/31
        box('steel',9.54*cos(a),60+9.54*sin(a),h-.04,.065,.065,.27)
seal(71.5,7.1,1.75)
arc('grate',0,60,.006,2.5,.48,.01)
bed(0,60)
for x,h,r in [(0,5,2),(-3,3.6,1),(3,3.6,1)]:
    arc('steel',x,60,h,r*.57,r*.63,.36)
    for j in range(12):
        a=pi*j/6
        oval('beacon',x+.88*r*cos(a),60+.88*r*sin(a),h-.035,r*.38,r*.38,.08,'Lens')
        if j%3==0:tube('Strut','steel',[(x+r*cos(a),60+r*sin(a),h),(x,60,7),(x,60,17)],.085)
marker('light',0,60,4.9)

area('pit')
deck(198,209,8)
box('wet',0,215,-3,28,40,.2)
for s in [-1,1]:
    box('basalt',s*13,215,7,.5,40,24)
    box('rust',0,216+18*s,7,27,.5,24)
    for y in [203,213,222]:
        box('rust',s*8,y,7,.7,.7,21)
        box('rust',0,y,13,23,.4,.68)
        lead(-8,y,12,8,y,12,1.65,3)
        x=s*(5.5 if y>203 else 3)
        tube('Hoist','iron',[(x,y,13),(x,y,5),(x+.22,y,4.7),(x+.51,y,5),(x+.51,y,5.23)],.065)
        for j in range(18):
            box('rust',x,y,12.8-j*.43,.21,.21,.12)
    for y in [211,220]:
        x=s*5.45
        arc('rust',x,y,-3,1.8,.56,4.8)
        oval('port',x,y,1.67,3.66,3.66,.14,'Kiln')
        box('amber',x,y-2.29,.04,2,.2,1.45)
        box('rust',x+s*1.7,y,6,2.4,2.4,5).rotation_euler.y=s*.75
        for j in range(6):
            tube('Pour','amber' if j%2 else 'port',[(x+j*.104,y,4.3),(x+j*.08,y,1.6)],.045)
        marker('speaker',x,y,2,'transformer')
    for j in range(10):
        x=s*(2.5+.44*cos(j))
        oval('oxblood' if j%2 else 'rust',x,202+j*.61,.2,.83,.76,.43,'Reject')
        box('iron',x,202+j*.61,.4,.65,.53,.24).rotation_euler.y=j
    box(None,s*3,205,.5,2.35,8,1,'solid')
# Open discharge throat, with its landing clear of the visitor.
for side in [-1,1]:
    box('rust',side*1.47,199.1,2,.18,1.8,5).rotation_euler.x=.36
box('rust',0,199.1,3,2.95,1,3).rotation_euler.x=.36
box(None,0,199,2,3,1.8,4,'solid')
for y,h in [(209,0),(220,3)]:
    for i in range(18):
        box('grate',0,y+(i+.5)*8/18,h+(i+1)/6-.085,3.3,8/18,.17)
    box(None,0,y+4,h+1.5,2.79,8,3,'ramp')
    deck(y+8,y+11,2.79,h+3,'grate')
    for s in [-1,1]:
        tube('Guard','rust',[(s*1.57,y,h+1),(s*1.57,y+8,h+4),(s*1.57,y+11,h+4)],.065)
        for i in range(5):box('rust',s*1.57,y+i*2,h+i*.75+.5,.09,.09,1)
        box('amber',s*1.57,y+8,h+4,.15,.2,.15)
for s in [-1,1]:
    box('rust',s*1.34,232,11,.5,4,12)
    box('steel',s*.56,233.38,10,.1,.13,8)
box('iron',0,233.7,10,3,.4,10)
for i in range(24):box('steel',0,233.28,6+i/3,1.18,.13,.063)
box(None,0,232,10,1.67,2,8,'ramp')
cove(0,232,15.95,1.8)
area('core')
box('wet',0,421,-1,110,110,.18)
deck(397,438,2.8,0,'board')
for s in [-1,1]:
    box('moon',s*1.42,417,.02,.05,41,.06)
    for y in [407,420,433]:
        x=s*(6+sin(y))
        for j in range(14):
            a=j*2.4
            pts=[]
            for i in range(19):
                t=i/18
                r=.61+.22*sin(i+j)+11*t**5
                pts.append((x+r*cos(a+t),y+r*sin(a+t),-1+t*(15+3*sin(j))))
            tube('Axon','lamp' if j%4==0 else 'moon',pts,.029,4)
        for j in range(3):
            box('iron',s*(16+j*5),y+j,8,2,2,21+j*5)
            box('board',s*(16+j*5),y+j-1.02,8,1.34,.07,20+j*5)
for phase in [0,pi]:
    tube('Genome','beacon',[(2.32*cos(i*.14+phase),437+2.32*sin(i*.14+phase),i*.21-.8) for i in range(105)],.12,6)
for j in range(12):
    tube('Index','lamp' if j%6 else 'beacon',[(1.33*cos(i*.19+j*pi/6),437+1.33*sin(i*.19+j*pi/6),i*.28-1) for i in range(76)],.061,5)
for i in range(34):
    a=i*.38
    tube('Pair','moon',[(s*1.33*cos(a),437+s*1.33*sin(a),i*.56-1) for s in [-1,1]],.042)
for h in [0,4,9,15]:
    arc('steel',0,437,h,1.4,.7,.47)
    arc('lamp',0,437,h+.21,2.1,.04,.04)
seal(435.5,2,1.12)

area('horizon')
for s in [-1,1]:
    box('salt',s*76,621,-.6,144,270,.4)
    for j in range(9):
        x=s*(15+26*(1+sin(j*11+s)))
        y=612+j*10
        h=6+23*abs(cos(j*17))
        box('basalt',x,y,h/2,4,5,h).rotation_euler.y=.12*sin(j)
box('salt',0,700,-.6,8,120,.4)
box(None,0,616,-.11,2.86,36,.22,'walk')
for i in range(18):
    for s in [-1,1]:
        o=box('salt',s*.77,599+i*2,-.14,1.53,1.982,.28,name='Page')
        o['page']=i*2+(s==1)
deck(634,642,8,0,'salt')
screen(0,639,1.26,'archive')
box('sea',-1.3,638,.5,.65,.68,.12,'solid')
box('sea',-1.3,638.31,.85,.65,.09,.63,'solid')
for s in [-1,1]:
    for t in [-1,1]:box('steel',-1.3+s*.28,638+t*.28,.24,.044,.044,.48)
bpy.ops.wm.save_as_mainfile(filepath=str(target))
bpy.ops.file.make_paths_relative()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target))
