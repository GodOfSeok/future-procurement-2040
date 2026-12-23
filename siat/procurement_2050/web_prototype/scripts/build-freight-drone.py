"""Blender에서 운반 드론 원본, 게임용 GLB, 확인용 렌더를 함께 만든다."""
import bpy
import math
from mathutils import Vector
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
OUT = BASE / 'public' / 'assets' / 'vehicles'
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = BASE / 'art' / 'freight-drone'
SOURCE.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color, metal=0, rough=.35, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p is None:
        p = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
        output = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
        m.node_tree.links.new(p.outputs['BSDF'], output.inputs['Surface'])
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if glow:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = glow
    return m

PEARL = material('Ceramic pearl', (.72,.78,.8), .4, .28)
DARK = material('Graphite chassis', (.025,.043,.055), .65, .3)
METAL = material('Brushed titanium', (.24,.31,.35), .85, .25)
RUBBER = material('Rubber', (.012,.019,.023), .05, .7)
CYAN = material('Cyan navigation', (.04,.7,.9), .3, .22, 3)
AMBER = material('Amber safety', (.95,.35,.055), .35, .3, .7)
GLASS = material('Optical blue', (.015,.10,.15), .75, .12)
objects = []

def finish(o, name, mat, bevel=0):
    o.name = name
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new('Machined soft edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in o.data.polygons:
        p.use_smooth = True
    if bevel:
        mod = o.modifiers.new('Weighted panel normals', 'WEIGHTED_NORMAL')
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)
    objects.append(o)
    return o

def box(name, size, pos, mat, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o,name,mat,bevel)

def cylinder(name, radius, depth, pos, mat, vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=pos)
    return finish(bpy.context.object,name,mat,.004)

def rod(name, a, b, radius, mat):
    a,b=Vector(a),Vector(b)
    o=cylinder(name,radius,(b-a).length,(a+b)/2,mat,16)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o

def ring(name, cx, cy, profile, mat, segments=48):
    # 단면을 회전시켜 흡기구·내벽·테두리가 있는 추진기를 만든다.
    verts=[]; faces=[]
    for r,z in profile:
        for i in range(segments):
            a=i*math.tau/segments
            verts.append((cx+r*math.cos(a),cy+r*math.sin(a),z))
    for j in range(len(profile)):
        nj=(j+1)%len(profile)
        for i in range(segments):
            ni=(i+1)%segments
            faces.append((j*segments+i,j*segments+ni,nj*segments+ni,nj*segments+i))
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    return finish(o,name,mat)

def loft(name, levels, mat):
    # 잘린 모서리가 있는 선체 단면을 연결해 유선형 외장을 만든다.
    verts=[]; faces=[]
    for z,w,d in levels:
        for x,y in [(-w*.62,-d),(w*.62,-d),(w,-d*.48),(w,d*.62),(w*.6,d),(-w*.6,d),(-w,d*.62),(-w,-d*.48)]:
            verts.append((x,y,z))
    faces.append(tuple(range(7,-1,-1)))
    for j in range(len(levels)-1):
        for i in range(8):
            faces.append((j*8+i,j*8+(i+1)%8,(j+1)*8+(i+1)%8,(j+1)*8+i))
    faces.append(tuple((len(levels)-1)*8+i for i in range(8)))
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    return finish(o,name,mat,.018)

loft('Lower armored hull',[(-.16,.23,.31),(-.09,.34,.39),(.045,.35,.40)],DARK)
loft('Ceramic upper shell',[(.055,.35,.4),(.17,.30,.35),(.22,.19,.25)],PEARL)
box('Dorsal service panel',(.25,.41,.027),(0,.04,.224),METAL,.018)
box('Spine navigation strip',(.022,.28,.008),(0,.03,.24),CYAN,.004)
box('Front sensor mask',(.44,.05,.105),(0,-.386,.035),DARK,.025)
box('Forward running light',(.27,.012,.018),(0,-.416,.074),CYAN,.006)
for x in [-.15,.15]:
    o=cylinder('Camera lens housing',.045,.025,(x,-.421,.01),METAL)
    o.rotation_euler.x=math.pi/2
    o=cylinder('Camera sapphire lens',.031,.027,(x,-.437,.01),GLASS)
    o.rotation_euler.x=math.pi/2
    o=cylinder('Camera blue aperture',.012,.028,(x,-.44,.01),CYAN,20)
    o.rotation_euler.x=math.pi/2
for sx in [-1,1]:
    box('Side panel seam',(.008,.35,.03),(sx*.332,.035,.08),DARK,.002)
    box('Safety side marker',(.01,.11,.032),(sx*.338,-.13,.1),AMBER,.003)
    for j in range(6):
        box('Cooling vent',(.012,.032,.045),(sx*.335,.09+j*.035,-.027),RUBBER,.003)
    for y in [-.26,.26]:
        cylinder('Shell fastener',.011,.006,(sx*.23,y,.176),DARK,12)
rotors=[]
for i,(sx,sy) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):
    x,y=sx*.58,sy*.48
    arm=box('Swept structural spar',(.43,.13,.09),(sx*.37,sy*.31,-.015),METAL,.02)
    arm.rotation_euler.z=sx*sy*.53
    ring('Duct graphite inner wall',x,y,[(.235,-.07),(.29,-.07),(.29,.08),(.24,.08)],DARK)
    ring('Ceramic aerodynamic duct',x,y,[(.24,.08),(.257,.125),(.29,.13),(.325,.07),(.32,-.035),(.29,-.075),(.28,-.04),(.29,.04)],PEARL)
    ring('Duct polished intake lip',x,y,[(.238,.075),(.24,.085),(.257,.125),(.26,.12)],METAL)
    ring('Duct cyan accent',x,y,[(.319,.015),(.322,.015),(.325,.04),(.322,.04)],CYAN)
    cylinder('Motor pedestal',.059,.11,(x,y,-.015),DARK)
    cylinder('Motor cap',.04,.025,(x,y,.053),METAL)
    for a in range(3):
        angle=a*math.tau/3
        rod('Motor radial support',(x,y,-.047),(x+math.cos(angle)*.24,y+math.sin(angle)*.24,-.047),.011,METAL)
    fan=[]
    for j in range(7):
        a=j*math.tau/7
        blade=box('Impeller blade',(.16,.038,.009),(x+math.cos(a)*.14,y+math.sin(a)*.14,.018),METAL,.007)
        blade.rotation_euler=(.1,0,a+.2)
        fan.append(blade)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in fan: ob.select_set(True)
    bpy.context.view_layer.objects.active=fan[0]
    bpy.ops.object.join()
    rotor=fan[0]; rotor.name=f'ROTOR_{i}'
    bpy.context.scene.cursor.location=(x,y,.018)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    rotors.append(rotor)
    # 착륙 다리는 화물 바깥쪽을 지난다.
    rod('Landing upper strut',(sx*.34,sy*.28,-.11),(sx*.45,sy*.33,-.37),.022,METAL)
    rod('Landing damper',(sx*.45,sy*.33,-.37),(sx*.49,sy*.35,-.70),.018,DARK)
    cylinder('Damper collar',.032,.1,(sx*.475,sy*.343,-.54),PEARL,20)
    box('Landing rubber foot',(.15,.22,.035),(sx*.49,sy*.35,-.72),RUBBER,.016)
    cylinder('Landing amber indicator',.016,.012,(sx*.49,sy*.35,-.695),AMBER,16)

box('Payload interface',(.39,.41,.06),(0,0,-.18),METAL,.012)
for sx in [-1,1]:
    rod('Cargo suspension',(sx*.20,0,-.2),(sx*.30,0,-.38),.018,METAL)
    box('Cargo locking jaw',(.045,.40,.17),(sx*.30,0,-.395),DARK,.01)
    box('Cargo grip pad',(.012,.28,.09),(sx*.274,0,-.41),RUBBER,.003)
    box('Cargo latch status',(.009,.09,.017),(sx*.327,-.04,-.37),AMBER,.003)
cylinder('Top lidar base',.065,.023,(0,.2,.244),DARK)
cylinder('Top lidar optical ring',.052,.02,(0,.2,.265),GLASS)
cylinder('Top lidar cap',.053,.015,(0,.2,.282),PEARL)

# 정지 부품은 재질별로 한 덩어리로 묶어 게임의 그리기 비용을 줄인다.
for mat in [PEARL,DARK,METAL,RUBBER,CYAN,AMBER,GLASS]:
    subset=[o for o in bpy.context.scene.objects if o.type=='MESH' and o not in rotors and o.data.materials[0]==mat]
    if not subset: continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in subset: o.select_set(True)
    bpy.context.view_layer.objects.active=subset[0]
    bpy.ops.object.join()
    subset[0].name='DRONE_'+mat.name.replace(' ','_')
asset=[o for o in bpy.context.scene.objects if o.type=='MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in asset:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'freight-drone-v1.glb'),export_format='GLB',use_selection=True,export_yup=True,export_extras=True)

# 확인용 화물은 게임 GLB에 포함하지 않는다. 실제 상자는 게임이 별도로 운반한다.
CRATE=material('Preview freight case',(.32,.42,.44),.35,.4)
box('Preview payload',(.53,.53,.48),(0,0,-.65),CRATE,.03)
for x in [-.22,.22]:box('Payload metal rail',(.026,.55,.4),(x,0,-.65),METAL,.004)
box('Payload status light',(.14,.012,.014),(0,-.274,-.56),CYAN,.002)

scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.resolution_x=1600
scene.render.resolution_y=1100
scene.render.resolution_percentage=100
scene.world.color=(.12,.12,.12)
FLOOR=material('Studio teal',(.025,.055,.065),.2,.4)
box('Studio floor',(200,200,.1),(0,0,-.95),FLOOR,.01)
def light(name,pos,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=pos
    o.rotation_euler=(Vector((0,0,-.2))-o.location).to_track_quat('-Z','Y').to_euler()
light('Large softbox',(1,-3,4),480,4,(.85,.93,1))
light('Warm rim',(-2,2,2),650,3,(1,.75,.5))
light('Cool fill',(3,2,1),420,2,(.35,.8,1))
bpy.ops.object.camera_add(location=(2.8,-3.6,2.1))
cam=bpy.context.object;cam.name='DRONE_REVIEW_CAMERA'
cam.rotation_euler=(Vector((0,0,-.18))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=2.8
scene.camera=cam
scene.view_settings.view_transform='AgX'
scene.render.filepath=str(SOURCE/'freight-drone-render.png')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'freight-drone-v1.blend'))
bpy.ops.render.render(write_still=True)
print('DRONE_BUILD_COMPLETE',flush=True)
