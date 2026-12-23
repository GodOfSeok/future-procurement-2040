"""8종 미니게임용 3D 소품을 모델링해 public/models/props.glb 로 내보내고, 쇼룸 시연 이미지를 렌더한다.
실행: blender -b --python tools/make_props.py -- <프로젝트루트>
각 소품은 이름이 P_ 로 시작하는 빈 오브젝트(루트)로 묶이고, 바닥 가운데가 원점이다."""
import sys
import os
import math
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl_helpers import *  # noqa

ROOT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---- 재질 ----
NAVY = mat('navy', (0.04, 0.08, 0.2), metal=0.6, rough=0.35)
STEEL = mat('steel', (0.55, 0.62, 0.72), metal=0.9, rough=0.28)
DARK = mat('dark', (0.03, 0.04, 0.07), metal=0.5, rough=0.4)
WHITE = mat('white', (0.92, 0.95, 1.0), rough=0.35, coat=0.5)
PAPER = mat('paper', (0.97, 0.96, 0.9), rough=0.8)
CYAN = mat('cyan', (0.1, 0.9, 1.0), emit=(0.1, 0.9, 1.0), strength=3.0)
CYANG = mat('cyang', (0.2, 0.8, 1.0), alpha=0.35, rough=0.1, emit=(0.1, 0.6, 1.0), strength=0.6)
RED = mat('red', (0.9, 0.12, 0.15), rough=0.4, coat=0.4)
ORANGE = mat('orange', (1.0, 0.5, 0.08), rough=0.4)
YELLOW = mat('yellow', (1.0, 0.82, 0.12), rough=0.4, coat=0.4)
GOLD = mat('gold', (1.0, 0.72, 0.2), metal=1.0, rough=0.25)
GREEN = mat('green', (0.15, 0.85, 0.4), emit=(0.1, 0.9, 0.4), strength=1.5)
PURPLE = mat('purple', (0.55, 0.3, 0.95), rough=0.35, coat=0.4)
BLUE = mat('blue', (0.15, 0.4, 0.95), rough=0.35, coat=0.4)
BROWN = mat('brown', (0.35, 0.2, 0.1), rough=0.6)
GLASS = mat('glass', (0.6, 0.85, 1.0), alpha=0.3, rough=0.05)
BLACK = mat('black', (0.01, 0.01, 0.02), rough=0.3)
PINK = mat('pink', (1.0, 0.45, 0.6), rough=0.4)

PROPS = {}


def prop(name):
    r = root('P_' + name)
    PROPS[name] = r
    return r


# 1) 업무가방 캐릭터 (사업비 가방) -------------------------------
r = prop('briefcase')
box(r, 'body', (0.9, 0.34, 0.65), (0, 0, 0.5), NAVY, 0.06)
box(r, 'lid', (0.94, 0.38, 0.12), (0, 0, 0.86), NAVY, 0.04)
box(r, 'band', (0.92, 0.36, 0.05), (0, 0, 0.58), STEEL, 0.01)
box(r, 'lock', (0.16, 0.06, 0.12), (0, -0.2, 0.7), GOLD, 0.02)
torus(r, 'handle', 0.17, 0.03, (0, 0, 0.96), STEEL, rot=(math.pi / 2, 0, 0), scale=(1, 1, 0.9))
for sx in (-1, 1):
    sphere(r, 'eye', 0.07, (sx * 0.2, -0.19, 0.6), WHITE)
    sphere(r, 'pupil', 0.035, (sx * 0.2, -0.24, 0.6), BLACK)
    cyl(r, 'leg', 0.06, 0.2, (sx * 0.2, 0, 0.1), STEEL)
    cyl(r, 'arm', 0.05, 0.22, (sx * 0.5, 0, 0.5), STEEL, rot=(0, math.pi / 2, 0))
cyl(r, 'badge', 0.09, 0.02, (0, -0.19, 0.4), CYAN, rot=(math.pi / 2, 0, 0))
box(r, 'visor', (0.44, 0.04, 0.1), (0, -0.19, 0.5), CYAN, 0.02)

# 2) 안전모 · 안전조끼 · 장갑 (현장 서류 짝맞추기) ----------------
r = prop('helmet')
hemisphere(r, 'dome', 0.35, (0, 0, 0.08), YELLOW, scale=(1, 1.1, 1))
cyl(r, 'brim', 0.4, 0.04, (0, 0, 0.08), YELLOW, scale=(1, 1.15, 1))
box(r, 'ridge', (0.08, 0.7, 0.04), (0, 0, 0.41), ORANGE, 0.01)
cyl(r, 'lamp', 0.07, 0.04, (0, -0.37, 0.25), CYAN, rot=(math.pi / 2, 0, 0))

r = prop('vest')
box(r, 'torso', (0.7, 0.3, 0.8), (0, 0, 0.5), ORANGE, 0.06)
for z in (0.35, 0.7):
    box(r, 'stripe', (0.72, 0.32, 0.07), (0, 0, z), WHITE, 0.01)
box(r, 'v', (0.2, 0.32, 0.5), (0, -0.01, 0.65), DARK, 0.03)

r = prop('glove')
box(r, 'palm', (0.4, 0.14, 0.42), (0, 0, 0.3), ORANGE, 0.05)
for i, x in enumerate((-0.15, -0.05, 0.05, 0.15)):
    box(r, 'finger', (0.08, 0.1, 0.22), (x, 0, 0.6 + (0.03 if i in (1, 2) else 0)), ORANGE, 0.03)
box(r, 'thumb', (0.1, 0.1, 0.2), (-0.26, 0, 0.35), ORANGE, 0.03, rot=(0, 0.6, 0))
box(r, 'cuff', (0.42, 0.16, 0.1), (0, 0, 0.1), WHITE, 0.02)

# 3) 드럼통 4색 (비축 크레인) ----------------------------------
for key, col in (('red', RED), ('blue', BLUE), ('green', mat('drumgreen', (0.1, 0.65, 0.3), rough=0.4, coat=0.4)), ('yellow', YELLOW)):
    r = prop('drum_' + key)
    cyl(r, 'body', 0.45, 0.9, (0, 0, 0.45), col, seg=48, bevel=0.015)
    for z in (0.25, 0.65):
        torus(r, 'rib', 0.46, 0.022, (0, 0, z), STEEL)
    cyl(r, 'lid', 0.42, 0.04, (0, 0, 0.91), STEEL, seg=48)
    cyl(r, 'cap', 0.09, 0.05, (0.2, 0, 0.94), DARK)
    cyl(r, 'label', 0.35, 0.3, (0, 0, 0.45), WHITE, seg=48, scale=(1.0, 1.0, 1))
    r.children[-1].scale = (0.99, 0.99, 1)
    cyl(r, 'emblem', 0.1, 0.02, (0, -0.462, 0.45), col, rot=(math.pi / 2, 0, 0))

# 4) 크레인 집게 -------------------------------------------
r = prop('claw')
cyl(r, 'hub', 0.28, 0.22, (0, 0, 0.35), STEEL, seg=36, bevel=0.01)
cyl(r, 'cap', 0.12, 0.3, (0, 0, 0.6), DARK)
cyl(r, 'glow', 0.3, 0.03, (0, 0, 0.24), CYAN, seg=36)
for k in range(3):
    a = k * 2 * math.pi / 3
    x, y = math.cos(a) * 0.28, math.sin(a) * 0.28
    arm = box(r, 'finger', (0.08, 0.1, 0.55), (x * 1.3, y * 1.3, 0.0), STEEL, 0.02, rot=(0, 0.0, a))
    arm.rotation_euler = (0, 0, a)
    arm.location = (x * 1.35, y * 1.35, 0.08)
    tip = cone(r, 'tip', 0.06, 0.18, (x * 1.0, y * 1.0, -0.2), STEEL)

# 5) 도장 · 서류 · 봉투 -----------------------------------
r = prop('stamp')
cyl(r, 'base', 0.32, 0.1, (0, 0, 0.05), RED, seg=48, bevel=0.01)
cyl(r, 'neck', 0.12, 0.3, (0, 0, 0.28), BROWN)
sphere(r, 'knob', 0.17, (0, 0, 0.5), BROWN)
torus(r, 'ring', 0.14, 0.018, (0, 0, 0.18), GOLD)

r = prop('paper')
box(r, 'sheet', (0.62, 0.02, 0.84), (0, 0, 0.42), PAPER, 0.008)
for z in (0.7, 0.58, 0.46, 0.34, 0.22):
    box(r, 'line', (0.44 if z != 0.7 else 0.3, 0.004, 0.025), (0, -0.012, z), mat('ink', (0.15, 0.25, 0.5), rough=0.6), 0.002)
box(r, 'tab', (0.12, 0.02, 0.1), (0.25, 0, 0.9), CYAN, 0.005)

r = prop('envelope')
box(r, 'body', (0.8, 0.06, 0.52), (0, 0, 0.26), PAPER, 0.01)
tri_prism(r, 'flap', 0.8, 0.28, 0.062, (0, 0, 0.52), mat('envflap', (0.9, 0.88, 0.8), rough=0.7), rot=(0, math.pi, 0))
r.children[-1].location = (0, 0, 0.52)
r.children[-1].rotation_euler = (0, math.pi, 0)
cyl(r, 'seal', 0.07, 0.02, (0, -0.045, 0.34), RED, rot=(math.pi / 2, 0, 0))

# 6) 의사봉(입찰 심사) · 돋보기 · 가위 ----------------------
r = prop('gavel')
cyl(r, 'head', 0.12, 0.42, (0, 0, 0.55), GOLD, rot=(0, math.pi / 2, 0), seg=32)
for sx in (-1, 1):
    torus(r, 'band', 0.12, 0.02, (sx * 0.14, 0, 0.55), STEEL, rot=(0, math.pi / 2, 0))
cyl(r, 'handle', 0.04, 0.55, (0, 0, 0.25), BROWN)
cyl(r, 'block', 0.3, 0.1, (0, 0, 0.05), BROWN, seg=48)

r = prop('magnifier')
torus(r, 'rim', 0.3, 0.04, (0, 0, 0.7), STEEL, rot=(math.pi / 2, 0, 0))
cyl(r, 'lens', 0.3, 0.02, (0, 0, 0.7), GLASS, rot=(math.pi / 2, 0, 0))
cyl(r, 'grip', 0.045, 0.45, (0.3, 0, 0.32), NAVY, rot=(0, -0.65, 0))
cyl(r, 'sparkle', 0.05, 0.02, (-0.1, -0.03, 0.82), CYAN, rot=(math.pi / 2, 0, 0))

r = prop('scissors')
for sgn in (-1, 1):
    box(r, 'blade', (0.05, 0.02, 0.7), (sgn * 0.07, 0, 0.7), STEEL, 0.008, rot=(0, sgn * 0.12, 0))
    torus(r, 'ring', 0.1, 0.025, (sgn * 0.13, 0, 0.2), RED, rot=(math.pi / 2, 0, 0))
cyl(r, 'pivot', 0.035, 0.05, (0, 0, 0.42), GOLD, rot=(math.pi / 2, 0, 0))

# 7) 감사 로봇 · 순찰 드론 --------------------------------
r = prop('guard')
sphere(r, 'body', 0.38, (0, 0, 0.6), WHITE, scale=(1, 0.9, 1.1))
sphere(r, 'face', 0.3, (0, -0.15, 0.7), DARK, scale=(1.05, 0.5, 0.7))
for sx in (-1, 1):
    sphere(r, 'eye', 0.07, (sx * 0.13, -0.31, 0.72), CYAN, scale=(1, 0.5, 1.2))
    cyl(r, 'arm', 0.06, 0.4, (sx * 0.42, 0, 0.5), STEEL, rot=(0, sx * 0.4, 0))
    sphere(r, 'hand', 0.08, (sx * 0.5, 0, 0.32), NAVY)
cyl(r, 'wheel', 0.22, 0.12, (0, 0, 0.12), DARK, rot=(0, math.pi / 2, 0))
cyl(r, 'ring', 0.28, 0.025, (0, 0, 0.9), CYAN, seg=48)
cyl(r, 'beacon', 0.07, 0.12, (0, 0, 1.05), RED)

r = prop('drone')
sphere(r, 'body', 0.28, (0, 0, 0.5), NAVY, scale=(1, 1, 0.7))
sphere(r, 'eye', 0.12, (0, -0.2, 0.52), RED, scale=(1, 0.5, 1))
for sx in (-1, 1):
    cyl(r, 'arm', 0.03, 0.5, (sx * 0.38, 0, 0.55), STEEL, rot=(0, math.pi / 2, 0))
    cyl(r, 'rotor', 0.2, 0.015, (sx * 0.6, 0, 0.6), CYANG)

# 8) 합치기 로봇 7단계(작은 것 → 큰 것) --------------------
SIZES = [(0.28, (0.2, 0.9, 1.0)), (0.34, (0.3, 0.85, 0.6)), (0.4, (1.0, 0.82, 0.2)), (0.47, (1.0, 0.5, 0.15)), (0.55, (1.0, 0.35, 0.4)), (0.64, (0.7, 0.4, 1.0)), (0.75, (1.0, 0.9, 0.5))]
for i, (s, c) in enumerate(SIZES):
    r = prop('merge_%d' % (i + 1))
    body = mat('merge%d' % i, c, metal=0.2, rough=0.3, coat=0.6)
    sphere(r, 'body', s, (0, 0, s), body, scale=(1, 0.9, 1))
    sphere(r, 'visor', s * 0.7, (0, -s * 0.28, s * 1.05), DARK, scale=(1, 0.5, 0.6))
    for sx in (-1, 1):
        sphere(r, 'eye', s * 0.12, (sx * s * 0.28, -s * 0.62, s * 1.08), CYAN, scale=(1, 0.5, 1.2))
        sphere(r, 'ear', s * 0.18, (sx * s * 0.95, 0, s), STEEL)
    cyl(r, 'antenna', s * 0.03, s * 0.35, (0, 0, s * 2.0 + 0.0), STEEL)
    sphere(r, 'bulb', s * 0.1, (0, 0, s * 2.2), CYAN)
    if i >= 3:
        torus(r, 'halo', s * 0.7, s * 0.03, (0, 0, s * 2.35), GOLD)
    if i >= 6:
        cone(r, 'crown', s * 0.35, s * 0.4, (0, 0, s * 2.6), GOLD)

# 9) 수송선 --------------------------------------------
r = prop('ship')
sphere(r, 'hull', 0.5, (0, 0, 0.35), WHITE, scale=(1.0, 2.3, 0.55))
sphere(r, 'cabin', 0.3, (0, -0.15, 0.55), GLASS, scale=(0.9, 1.3, 0.7))
for sx in (-1, 1):
    box(r, 'wing', (0.9, 0.5, 0.05), (sx * 0.72, 0.35, 0.3), NAVY, 0.02, rot=(0, 0, sx * -0.35))
    cyl(r, 'engine', 0.14, 0.4, (sx * 0.46, 0.75, 0.3), STEEL, rot=(math.pi / 2, 0, 0))
    cyl(r, 'flame', 0.1, 0.35, (sx * 0.46, 1.05, 0.3), CYAN, rot=(math.pi / 2, 0, 0), r2=0.0)
box(r, 'fin', (0.05, 0.4, 0.4), (0, 0.85, 0.65), RED, 0.015)
box(r, 'stripe', (0.04, 1.5, 0.05), (0, -0.05, 0.62), CYAN, 0.005)
sphere(r, 'cargo', 0.22, (0, 0.5, 0.78), STEEL, scale=(1.3, 1.5, 0.8))

# 10) 책상 · 입찰 단상 · 홀로 패널 ---------------------------
r = prop('podium')
box(r, 'base', (1.0, 0.7, 0.9), (0, 0, 0.45), NAVY, 0.04)
box(r, 'top', (1.1, 0.8, 0.08), (0, 0, 0.94), STEEL, 0.02)
box(r, 'glow', (0.9, 0.02, 0.06), (0, -0.36, 0.5), CYAN, 0.005)

r = prop('holo')
box(r, 'panel', (1.4, 0.03, 0.9), (0, 0, 0.8), CYANG, 0.01)
box(r, 'frame', (1.46, 0.04, 0.05), (0, 0, 1.27), CYAN, 0.005)
box(r, 'frame2', (1.46, 0.04, 0.05), (0, 0, 0.33), CYAN, 0.005)
cyl(r, 'base', 0.2, 0.05, (0, 0, 0.03), STEEL)
cyl(r, 'post', 0.04, 0.3, (0, 0, 0.18), STEEL)

# ---- 쇼룸 배치: 소품을 가로로 나열해 렌더하고, 내보낼 땐 원래 위치로 ----
names = list(PROPS.keys())
for i, n in enumerate(names):
    PROPS[n].location = ((i % 8) * 1.7 - 5.95, 0, 0)
    PROPS[n].location.y = (i // 8) * 2.2
    PROPS[n].rotation_euler = (0, 0, 0)

# 바닥
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 4, -0.001))
fl = bpy.context.object
fl.data.materials.append(mat('floor', (0.02, 0.05, 0.1), metal=0.7, rough=0.25))

setup_render(1800, 900, 48)
world((0.02, 0.05, 0.12), 1.2)
sun((0, 0, 5), 2.5, (0.9, 0.2, 0.5))
area((0, -6, 6), 900, 8, (0.7, 0.9, 1.0), (0.9, 0, 0))
area((0, 4, 5), 500, 8, (1, 0.8, 0.8), (0, 0, 0))
camera((0, -9.5, 4.2), (0, 2.0, 0.5), 38)
bpy.context.scene.render.filepath = os.path.join(ROOT, 'renders', 'props_showroom.png')
bpy.ops.render.render(write_still=True)

# ---- 내보내기: 바닥 · 조명 · 카메라 제외 ----
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA') or o is fl:
        bpy.data.objects.remove(o, do_unlink=True)
out = os.path.join(ROOT, 'public', 'models', 'props.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
print('EXPORTED', out, len(names), 'props')
