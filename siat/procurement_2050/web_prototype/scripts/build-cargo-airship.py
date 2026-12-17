"""Blender 5.2: 화물 수송선 원본·게임 GLB·확인 렌더를 생성한다."""
import ast
import bpy
import math
from mathutils import Vector
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
OUT = BASE / 'public' / 'assets' / 'vehicles'
SOURCE = BASE / 'art' / 'cargo-airship'
OUT.mkdir(parents=True, exist_ok=True)
SOURCE.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
objects = []

# 앞서 검증한 드론의 모델링 도구만 재사용한다. 드론 본체는 생성하지 않는다.
tree = ast.parse((BASE/'scripts'/'build-freight-drone.py').read_text(encoding='utf-8'))
helpers = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in {'material','finish','box','cylinder','rod','ring'}]
exec(compile(ast.Module(body=helpers, type_ignores=[]), 'vehicle_helpers', 'exec'))
PEARL = material('Ceramic pearl', (.72,.78,.8), .4,.28)
DARK = material('Graphite chassis', (.025,.043,.055), .65,.3)
METAL = material('Brushed titanium', (.24,.31,.35), .85,.25)
RUBBER = material('Landing rubber', (.012,.019,.023), .05,.7)
CYAN = material('Cyan navigation', (.04,.7,.9), .3,.22,3)
AMBER = material('Amber safety', (.95,.35,.055), .35,.3,.7)
GLASS = material('Optical blue', (.015,.10,.15), .75,.12)

def plate(name, outline, z0, z1, mat, bevel=.045):
    n=len(outline)
    verts=[(x,y,z) for z in [z0,z1] for x,y in outline]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    return finish(ob,name,mat,bevel)

def merge_materials(items, prefix):
    result=[]
    # join은 합쳐진 오브젝트 참조를 무효화하므로 재질별 목록을 미리 만든다.
    buckets={mat:[o for o in items if o.data.materials[0]==mat] for mat in [PEARL,DARK,METAL,RUBBER,CYAN,AMBER,GLASS]}
    for mat, subset in buckets.items():
        if not subset:continue
        bpy.ops.object.select_all(action='DESELECT')
        for ob in subset:ob.select_set(True)
        bpy.context.view_layer.objects.active=subset[0]
        if len(subset)>1:bpy.ops.object.join()
        ob=subset[0];ob.name=prefix+mat.name.replace(' ','_');result.append(ob)
    return result

# 폭 13.2m, 길이 13.8m. 아래쪽 화물실을 실제 빈 공간으로 만든다.
roof=[(-1.7,4.95),(-2.0,2.6),(-1.8,-2.5),(-.9,-5.45),(.9,-5.45),(1.8,-2.5),(2.0,2.6),(1.7,4.95)]
plate('Main roof graphite seam',roof,.72,1.0,DARK)
plate('Swept ceramic dorsal hull',[(x*.97,y*.98) for x,y in roof],.98,1.30,PEARL,.09)
plate('Forward wedge belly',[(-1.7,-1.65),(-1.6,-3.3),(-.75,-5.48),(.75,-5.48),(1.6,-3.3),(1.7,-1.65)],-1.15,.75,DARK,.13)
plate('Nose ceramic cheek',[(-1.62,-2),(-1.45,-3.5),(-.74,-5.52),(.74,-5.52),(1.45,-3.5),(1.62,-2)],.48,.85,PEARL,.09)
plate('Autonomous sensor visor',[(-1.1,-4.25),(-.72,-5.54),(.72,-5.54),(1.1,-4.25)],.86,1.14,GLASS,.05)
box('Nose running light',(1.22,.035,.055),(0,-5.57,.89),CYAN,.012)
box('Nose titanium bumper',(1.25,.07,.13),(0,-5.51,.5),METAL,.025)
box('Dorsal maintenance hatch',(.95,2.8,.075),(0,-.15,1.36),METAL,.07)
box('Dorsal cyan spine',(.055,2.2,.02),(0,-.15,1.41),CYAN,.008)

box('Cargo well floor',(3.35,6.65,.20),(0,1.55,-1.25),DARK,.045)
box('Cargo brushed deck',(3.18,6.55,.045),(0,1.55,-1.13),METAL,.01)
box('Cargo front bulkhead',(3.24,.14,1.98),(0,-1.65,-.1),DARK,.025)
for sx in [-1,1]:
    box('Structural cargo wall',(.22,6.5,2.03),(sx*1.72,1.55,-.14),DARK,.045)
    for j in range(6):
        y=-1.10+j*1.04
        box('Ceramic side armor panel',(.17,.93,1.69),(sx*1.88,y,-.04),PEARL,.055)
        box('Side lower sill',(.18,.94,.14),(sx*1.89,y,-.98),METAL,.025)
        box('Exterior segmented navigation',(.025,.70,.045),(sx*1.974,y,.63),CYAN,.01)
        box('Cargo bay internal rib',(.08,.07,1.92),(sx*1.54,y,-.12),METAL,.012)
        for z in [-.65,.42]:
            bolt=cylinder('Armor panel fastener',.026,.018,(sx*1.98,y-.3,z),DARK,12)
            bolt.rotation_euler.y=math.pi/2
    box('Cargo internal ceiling light',(.04,5.9,.026),(sx*1.4,1.6,.71),AMBER,.004)
    box('Cargo floor guide',(.035,6.3,.012),(sx*1.32,1.6,-1.1),AMBER,.003)
    for j in range(14):
        box('Deck nonslip ribs',(.4,.025,.012),(sx*.94,-1.4+j*.45,-1.10),DARK,.003)
    # 복합재 날개: 넓은 사각판 대신 앞뒤가 꺾인 실루엣.
    shape=[(sx*x,y) for x,y in [(1.65,-2.8),(3.9,-3.3),(5.0,-2.55),(4.9,3.25),(3.3,4.2),(1.8,2.8)]]
    if sx<0:shape.reverse()
    plate('Graphite wing structure',shape,-.19,.10,DARK,.07)
    plate('Swept ceramic wing skin',[(x*.995,y*.985) for x,y in shape],.11,.26,PEARL,.05)
    for y in [-1.15,.15,1.45]:
        box('Wing maintenance seam',(.65,.025,.012),(sx*3.0,y,.275),DARK,.002)
    for k in range(5):
        box('Aft heat exchanger',(.60,.06,.025),(sx*2.8,2.65+k*.12,.28),METAL,.008)
    # 착륙 다리 네 개: 꺾인 지지대와 완충 실린더, 넓은 접지 패드.
    for sy in [-1,1]:
        y=sy*2.55
        rod('Landing shoulder',(sx*2.0,y,-.3),(sx*2.65,y,-1.12),.14,METAL)
        rod('Landing hydraulic damper',(sx*2.65,y,-1.12),(sx*2.85,y,-2.40),.075,METAL)
        rod('Landing hydraulic sleeve',(sx*2.68,y,-1.27),(sx*2.76,y,-1.75),.14,PEARL)
        box('Landing ankle',(.36,.42,.20),(sx*2.85,y,-2.40),DARK,.06)
        box('Landing contact pad',(.78,.94,.16),(sx*2.85,y,-2.61),RUBBER,.065)
        box('Landing metal sole',(.72,.88,.06),(sx*2.85,y,-2.51),METAL,.025)
        box('Landing amber marker',(.30,.025,.03),(sx*2.85,y-.45,-2.46),AMBER,.005)
    for j in range(5):
        box('Cargo caution stripe',(.025,.11,.11),(sx*1.99,4.15+j*.12,.18),AMBER,.003)

# 추진기 외장과 모터·날개는 분리한다. 게임에서 프로펠러만 회전한다.
rotors=[]
for i,(sx,sy) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):
    x,y=sx*4.95,sy*2.45
    ring('Deep graphite duct',x,y,[(1.07,-.30),(1.37,-.30),(1.37,.34),(1.07,.34)],DARK,64)
    ring('Sculpted ceramic engine cowl',x,y,[(1.07,.34),(1.14,.52),(1.31,.55),(1.56,.24),(1.53,-.19),(1.38,-.36),(1.30,-.28),(1.40,.12)],PEARL,64)
    ring('Polished intake ring',x,y,[(1.062,.30),(1.07,.35),(1.14,.52),(1.18,.51)],METAL,64)
    ring('Engine cyan band',x,y,[(1.534,.03),(1.548,.03),(1.551,.12),(1.54,.12)],CYAN,64)
    cylinder('Main motor',.26,.42,(x,y,-.02),DARK)
    cylinder('Motor hub cap',.19,.10,(x,y,.25),METAL)
    cylinder('Motor amber beacon',.09,.018,(x,y,.31),AMBER)
    for j in range(5):
        a=j*math.tau/5
        rod('Duct radial brace',(x,y,-.20),(x+math.cos(a)*1.07,y+math.sin(a)*1.07,-.20),.035,METAL)
    blades=[]
    for j in range(11):
        a=j*math.tau/11
        blade=box('Swept impeller blade',(.73,.15,.025),(x+math.cos(a)*.65,y+math.sin(a)*.65,.03),METAL,.03)
        blade.rotation_euler=(.10,0,a+.23);blades.append(blade)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in blades:ob.select_set(True)
    bpy.context.view_layer.objects.active=blades[0];bpy.ops.object.join()
    ob=blades[0];ob.name=f'SHIP_ROTOR_{i}'
    bpy.context.scene.cursor.location=(x,y,.03);bpy.ops.object.origin_set(type='ORIGIN_CURSOR');rotors.append(ob)
    for j in range(6):
        a=j*math.tau/6
        cylinder('Engine cowl bolt',.025,.018,(x+math.cos(a)*1.28,y+math.sin(a)*1.28,.55),DARK,12)

# 후방 화물실은 막힌 검은 판이 아니라 실제로 들어가 볼 수 있는 빈 입구다.
for sx in [-1,1]:
    box('Rear portal titanium upright',(.22,.22,2.12),(sx*1.70,4.89,-.13),METAL,.035)
    box('Rear portal warm light',(.035,.025,1.82),(sx*1.54,5.012,-.1),AMBER,.006)
box('Rear portal lintel',(3.5,.24,.23),(0,4.89,1.01),PEARL,.045)
box('Rear portal threshold',(3.5,.24,.18),(0,4.89,-1.21),METAL,.02)
box('Rear status light',(.65,.025,.035),(0,5.025,.99),CYAN,.006)
for sx in [-1,1]:
    for j in range(2):
        cylinder('Lidar housing',.14,.1,(sx*.65,-3.15+j*.6,1.38),DARK)
        cylinder('Lidar sapphire',.105,.06,(sx*.65,-3.15+j*.6,1.46),GLASS)

static=[o for o in bpy.context.scene.objects if o.type=='MESH' and o not in rotors]
merge_materials(static,'SHIP_')

# 경사판 전체를 회전 중심 아래에 묶는다. 좌표는 바닥 힌지를 기준으로 한다.
before=set(bpy.context.scene.objects)
box('Ramp structure',(3.15,3.1,.14),(0,6.55,-1.23),DARK,.035)
box('Ramp walking deck',(2.9,3.0,.035),(0,6.55,-1.14),METAL,.01)
for sx in [-1,1]:
    box('Ramp side rail',(.10,3.10,.12),(sx*1.53,6.55,-1.08),PEARL,.016)
    box('Ramp guide light',(.026,2.95,.018),(sx*1.44,6.55,-1.01),AMBER,.004)
    for j in range(10):
        patch=box('Ramp hazard marking',(.22,.11,.018),(sx*1.30,5.12+j*.29,-1.11),AMBER,.002)
        patch.rotation_euler.z=-sx*.35
for j in range(12):box('Ramp deck grip',(1.95,.045,.015),(0,5.12+j*.25,-1.11),DARK,.002)
ramp_parts=merge_materials([o for o in bpy.context.scene.objects if o not in before],'RAMP_')
pivot=bpy.data.objects.new('CARGO_RAMP',None);bpy.context.collection.objects.link(pivot);pivot.location=(0,5.0,-1.17)
bpy.context.view_layer.update()  # 부모의 경첩 좌표를 확정한 뒤 자식 좌표를 변환한다.
for ob in ramp_parts:
    matrix=ob.matrix_world.copy();ob.parent=pivot;ob.matrix_world=matrix

asset=list(bpy.context.scene.objects)
bpy.ops.object.select_all(action='DESELECT')
for ob in asset:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'cargo-airship-v1.glb'),export_format='GLB',use_selection=True,export_yup=True,export_extras=True)

# 렌더에서는 하역 경사판을 내려 화물실 구조가 보이게 한다.
pivot.rotation_euler.x=-.40
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.resolution_x=1800;scene.render.resolution_y=1200;scene.render.resolution_percentage=100
scene.world.color=(.12,.12,.12)
FLOOR=material('Studio teal',(.025,.055,.065),.2,.4)
box('Studio floor',(200,200,.12),(0,0,-2.75),FLOOR,.01)
def light(name,pos,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    ob=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((0,0,-.2))-ob.location).to_track_quat('-Z','Y').to_euler()
light('Large softbox',(3,6,12),13000,12,(.85,.93,1))
light('Warm rim',(-8,-4,6),13000,9,(1,.75,.5))
light('Cool fill',(8,-4,5),11000,8,(.35,.8,1))
light('Cargo bay softbox',(0,6,2),350,3,(1,.78,.5))
bpy.ops.object.camera_add(location=(13,18,11))
cam=bpy.context.object;cam.name='AIRSHIP_REVIEW_CAMERA'
cam.rotation_euler=(Vector((0,.5,-.3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=20.5;scene.camera=cam
scene.view_settings.view_transform='AgX';scene.render.filepath=str(SOURCE/'cargo-airship-render.png')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'cargo-airship-v1.blend'))
bpy.ops.render.render(write_still=True)
print('AIRSHIP_BUILD_COMPLETE',flush=True)
