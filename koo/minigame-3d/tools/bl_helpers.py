"""블렌더 소품 모델링 공용 도구. 앞면은 -Y(= glTF의 +Z), 바닥 가운데가 원점(z = 0)."""
import bpy
import math

MATS = {}


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0, alpha=1.0, coat=0.0, ior=None):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']

    def put(keys, val):
        for k in keys:
            if k in b.inputs:
                b.inputs[k].default_value = val
                return

    put(['Base Color'], (*color[:3], 1))
    put(['Metallic'], metal)
    put(['Roughness'], rough)
    put(['Coat Weight', 'Clearcoat'], coat)
    if ior:
        put(['IOR'], ior)
    if emit is not None:
        put(['Emission Color', 'Emission'], (*emit[:3], 1))
        put(['Emission Strength'], strength)
    if alpha < 1:
        put(['Alpha'], alpha)
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
        try:
            m.blend_method = 'BLEND'
        except Exception:
            pass
    MATS[name] = m
    return m


def root(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    return e


def _finish(o, parent, m, smooth=True, bevel=0.0, name=None):
    if name:
        o.name = name
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(scale=True, rotation=False, location=False)
    if bevel > 0:
        md = o.modifiers.new('bev', 'BEVEL')
        md.width = bevel
        md.segments = 3
        md.limit_method = 'ANGLE'
        md.angle_limit = math.radians(40)
    if smooth:
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
        except Exception:
            bpy.ops.object.shade_smooth()
    if m is not None:
        o.data.materials.append(m)
    if parent is not None:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def box(parent, name, size, loc, m, bevel=0.01, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return _finish(o, parent, m, bevel=bevel, name=name)


def sphere(parent, name, r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return _finish(o, parent, m, name=name)


def cyl(parent, name, r, h, loc, m, rot=(0, 0, 0), seg=40, bevel=0.0, scale=(1, 1, 1), r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=seg)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, location=loc, rotation=rot, vertices=seg)
    o = bpy.context.object
    o.scale = scale
    return _finish(o, parent, m, bevel=bevel, name=name)


def torus(parent, name, R, r, loc, m, rot=(0, 0, 0), scale=(1, 1, 1), seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=seg, minor_segments=16)
    o = bpy.context.object
    o.scale = scale
    return _finish(o, parent, m, name=name)


def cone(parent, name, r, h, loc, m, rot=(0, 0, 0), seg=32):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=0, depth=h, location=loc, rotation=rot, vertices=seg)
    return _finish(bpy.context.object, parent, m, name=name)


def hemisphere(parent, name, r, loc, m, scale=(1, 1, 1), seg=32, keep='top'):
    """위쪽 반구(헬멧 · 지붕용). 아래쪽을 잘라 낸다."""
    import bmesh
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=(keep != 'top'), clear_outer=(keep == 'top'))
    # 바닥 뚜껑 채우기
    boundary = [e for e in bm.edges if e.is_boundary]
    if boundary:
        bmesh.ops.contextual_create(bm, geom=boundary)
    bm.to_mesh(o.data)
    bm.free()
    o.scale = scale
    return _finish(o, parent, m, name=name)


def tri_prism(parent, name, w, h, d, loc, m, rot=(0, 0, 0)):
    """밑변 w, 높이 h, 두께 d인 삼각기둥(봉투 덮개 · 지붕)."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    pts = [(-w / 2, 0), (w / 2, 0), (0, h)]
    v_front = [bm.verts.new((x, -d / 2, y)) for x, y in pts]
    v_back = [bm.verts.new((x, d / 2, y)) for x, y in pts]
    bm.faces.new(v_front[::-1])
    bm.faces.new(v_back)
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new([v_front[i], v_front[j], v_back[j], v_back[i]])
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return _finish(o, parent, m, name=name, bevel=0.004)


def setup_render(w=1600, h=900, samples=64):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = w, h
    try:
        sc.eevee.taa_render_samples = samples
    except Exception:
        pass
    sc.view_settings.view_transform = 'AgX'
    return sc


def world(color=(0.01, 0.03, 0.07), strength=1.0):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength


def sun(loc, energy=3, rot=(0.9, 0.2, 0.6), color=(1, 1, 1)):
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy = energy
    d.color = color
    o = bpy.data.objects.new('sun', d)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = rot
    return o


def area(loc, energy=300, size=3, color=(1, 1, 1), rot=(0, 0, 0)):
    d = bpy.data.lights.new('area', 'AREA')
    d.energy = energy
    d.size = size
    d.color = color
    o = bpy.data.objects.new('area', d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


def camera(loc, target, lens=50):
    from mathutils import Vector
    c = bpy.data.cameras.new('cam')
    c.lens = lens
    o = bpy.data.objects.new('cam', c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o
