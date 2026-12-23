"""Blender: 둥근 작업 셀·분리 관절 로봇팔·운반 로봇·검사 컨베이어 부품집."""
import ast, bpy, math
from pathlib import Path
from mathutils import Vector
BASE=Path(__file__).resolve().parents[1]
OUT=BASE/'public/assets/workshop';OUT.mkdir(parents=True,exist_ok=True)
SOURCE=BASE/'art/workshop';SOURCE.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
objects=[]
tree=ast.parse((BASE/'scripts/build-freight-drone.py').read_text(encoding='utf-8'))
exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in {'material','finish','box','cylinder','rod','ring'}],type_ignores=[]),'vehicle_helpers','exec'))
P=material('Workshop pearl',(.72,.78,.80),.32,.28)
D=material('Workshop graphite',(.025,.045,.059),.55,.32)
M=material('Workshop titanium',(.30,.38,.42),.82,.28)
B=material('Workshop champagne',(.46,.34,.19),.72,.32)
T=material('Workshop teal',(.06,.24,.27),.35,.33)
R=material('Workshop rubber',(.014,.021,.027),.02,.65)
C=material('Workshop cyan',(.035,.65,.83),.2,.22,2.2)
A=material('Workshop amber',(.95,.5,.12),.25,.28,1.3)
G=material('Workshop glass',(.035,.13,.18),.65,.16)
K=material('Workshop carton',(.5,.36,.22),.05,.7)
roots=[];current=None
def begin(name):
    global current,before
    before=set(bpy.context.scene.objects)
    current=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(current);roots.append(current)
def end():
    parts=[o for o in bpy.context.scene.objects if o not in before and o.type=='MESH']
    buckets={mat:[o for o in parts if o.data.materials[0]==mat and not o.name.startswith('SCREEN_')] for mat in [P,D,M,B,T,R,C,A,G,K]}
    for mat,subset in buckets.items():
        if not subset:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in subset:o.select_set(True)
        bpy.context.view_layer.objects.active=subset[0]
        if len(subset)>1:bpy.ops.object.join()
        subset[0].name=current.name+'_'+mat.name.split()[-1]
    for o in list(bpy.context.scene.objects):
        if o not in before and o.type=='MESH':o.parent=current
def panel(name,w,h,pos,tilt=.22):
    # Blender의 -Y가 게임의 앞(+Z). 화면은 유리 면과 별도 메시다.
    outer=box(name+'_housing',(w+.10,.08,h+.10),pos,D,.04)
    outer.rotation_euler.x=tilt
    ob=box('SCREEN_'+name,(w,.012,h),(pos[0],pos[1]-.047,pos[2]),G,.018)
    ob.rotation_euler.x=tilt
def cable(name,points,r=.012):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=2
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for p,co in zip(sp.bezier_points,points):p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob);cu.materials.append(R)
    bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.convert(target='MESH');ob.select_set(False)

begin('ARM_BASE')
cylinder('Mounting flange',.26,.10,(0,0,.05),M,40)
cylinder('Servo base',.20,.18,(0,0,.17),D,36)
cylinder('Pearl rotary cover',.185,.12,(0,0,.27),P,36)
ring('Status collar',0,0,[(.18,.29),(.19,.29),(.19,.315),(.18,.315)],C,36)
for i in range(8):
    a=i*math.tau/8;cylinder('Base mounting bolt',.018,.012,(math.cos(a)*.215,math.sin(a)*.215,.11),D,12)
end()
begin('ARM_LINK')
box('Structural beam',(.16,.17,.91),(0,0,0),M,.055)
box('Ceramic arm shell',(.24,.22,.79),(0,-.014,0),P,.085)
box('Service inset',(.105,.018,.51),(0,-.133,0),D,.032)
box('Arm status strip',(.027,.013,.30),(0,-.148,0),C,.008)
for z in [-.30,.30]:
    for x in [-.075,.075]:
        o=cylinder('Link screw',.012,.01,(x,-.133,z),B,12);o.rotation_euler.x=math.pi/2
cable('Cable sleeve',[(.13,.01,-.42),(.17,.04,-.2),(.17,.04,.2),(.13,.01,.42)],.019)
end()
begin('ARM_JOINT')
for sx in [-1,1]:
    for radius,dep,x,mat in [(.16,.075,sx*.09,D),(.117,.025,sx*.14,M),(.074,.014,sx*.159,P)]:
        ob=cylinder('Servo hub',radius,dep,(x,0,0),mat,32);ob.rotation_euler.y=math.pi/2
    for i in range(8):
        a=i*math.tau/8;ob=cylinder('Joint bolt',.011,.012,(sx*.16,math.cos(a)*.092,math.sin(a)*.092),B,12);ob.rotation_euler.y=math.pi/2
end()
begin('ARM_WRIST')
cylinder('Wrist rotation motor',.095,.12,(0,0,.035),M,28)
box('Gripper linear rail',(.72,.14,.075),(0,0,-.035),M,.026)
box('Rail cover',(.62,.15,.035),(0,0,-.006),P,.012)
for x in [-.15,.15]:box('Jaw actuator cover',(.10,.17,.055),(x,0,-.055),D,.018)
box('Grip status',(.085,.012,.018),(0,-.084,-.02),C,.005)
end()
begin('ARM_FINGER')
box('Gripper finger',(.035,.14,.19),(0,0,-.10),M,.012)
box('Soft contact pad',(.008,.12,.11),(.019,0,-.13),R,.004)
box('Contact toe',(.06,.14,.025),(.013,0,-.20),R,.005)
end()

begin('CARRIER')
box('Armored drive chassis',(.86,1.00,.25),(0,0,.20),D,.095)
box('Pearl perimeter bumper',(.89,1.03,.095),(0,0,.30),P,.038)
box('Cargo deck',(.75,.87,.045),(0,-.06,.37),M,.022)
box('Rear equipment tower',(.56,.34,.57),(0,.27,.65),P,.11)
box('Autonomous sensor mask',(.40,.07,.14),(0,.055,.86),D,.045)
for x in [-.12,.12]:
    o=cylinder('Depth camera',.036,.024,(x,.008,.86),G,24);o.rotation_euler.x=math.pi/2
    o=cylinder('Camera pupil',.014,.026,(x,-.008,.86),C,20);o.rotation_euler.x=math.pi/2
cylinder('Lidar stand',.095,.06,(0,.25,.99),D,28)
cylinder('Lidar optical ring',.09,.025,(0,.25,1.03),C,28)
cylinder('Lidar pearl cap',.095,.025,(0,.25,1.055),P,28)
for sx in [-1,1]:
    box('Cargo lifting mast',(.055,.07,.29),(sx*.29,-.16,.47),M,.016)
    box('Cargo fork rail',(.07,.52,.06),(sx*.23,-.38,.57),M,.02)
    box('Cargo fork pad',(.06,.43,.022),(sx*.23,-.40,.61),R,.007)
    box('Drive side panel',(.025,.60,.14),(sx*.45,.02,.22),T,.01)
    box('Bumper navigation strip',(.025,.40,.023),(sx*.466,.02,.29),C,.004)
    for j in range(5):box('Rear cooling slots',(.06,.012,.10),(sx*(.10+j*.055),.451,.64),D,.003)
box('Front navigation bar',(.44,.015,.025),(0,-.52,.24),C,.006)
end()
begin('CARRIER_FORK')
for sx in [-1,1]:
    box('Telescopic fork rail',(.045,.48,.035),(sx*.23,-.40,.58),M,.013)
    box('Telescopic contact pad',(.042,.37,.015),(sx*.23,-.43,.61),R,.006)
    box('Telescopic inner guide',(.025,.43,.025),(sx*.23,-.23,.56),D,.008)
end()
begin('CARRIER_WHEEL')
for radius,depth,x,mat in [(.13,.075,0,R),(.091,.083,0,M),(.039,.09,0,B)]:
    ob=cylinder('Wheel assembly',radius,depth,(x,0,0),mat,28);ob.rotation_euler.y=math.pi/2
end()

# 작업 셀은 ㄷ자 형태이며 열려 있는 쪽으로 들어갈 수 있다. 가운데는 비워 둔다.
begin('WORK_CELL')
for sx in [-1,1]:
    box('Rounded side counter',(.72,3.15,.84),(sx*1.75,0,.45),P,.23)
    box('Side inset worktop',(.66,3.0,.06),(sx*1.75,0,.90),D,.12)
    box('Champagne toe kick',(.74,3.05,.055),(sx*1.75,0,.12),B,.026)
    box('Warm perimeter light',(.018,2.65,.025),(sx*2.117,0,.76),A,.006)
    for j in range(3):
        box('Parts drawer',(.018,.72,.30),(sx*2.119,-.95+j*.91,.48),T,.025)
        box('Drawer pull',(.035,.25,.025),(sx*2.14,-.95+j*.91,.57),M,.009)
box('Rounded rear counter',(3.55,.72,.84),(0,1.55,.45),P,.22)
box('Rear inset worktop',(3.5,.68,.06),(0,1.55,.90),D,.10)
box('Rear base trim',(3.6,.75,.055),(0,1.55,.12),B,.025)
for x in [-1.08,0,1.08]:
    panel('CELL_CONSOLE',.76,.41,(x,1.47,1.24),-.15)
    box('Console neck',(.07,.08,.26),(x,1.60,1.02),M,.02)
for sx in [-1,1]:
    for j in range(4):box('Tool tray',(.32,.22,.045),(sx*1.75,-.85+j*.4,.96),M,.018)
    rod('Overhead task light pole',(sx*1.85,.98,.95),(sx*1.85,.98,2.25),.035,M)
box('Suspended task light',(3.75,.16,.10),(0,.98,2.28),P,.038)
box('Task light diffuser',(3.45,.12,.018),(0,.98,2.22),A,.009)
end()

# 검수 셀에는 컨베이어가 실제로 통과하는 하부 개구부를 낸다.
repair_source=current
begin('WORK_CELL_REPAIR')
for old in list(repair_source.children):
    ob=old.copy();ob.data=old.data.copy();bpy.context.collection.objects.link(ob);ob.parent=current
cutter=box('Temporary belt tunnel',(5,.72,.82),(0,-.2714,.40),D,.0)
bpy.context.view_layer.update()
for ob in list(current.children):
    if ob.type!='MESH' or ob.name.startswith('SCREEN_'):continue
    mod=ob.modifiers.new('Actual conveyor clearance','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter
    bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.data.objects.remove(cutter,do_unlink=True)
end()

begin('CONVEYOR')
box('Rounded conveyor chassis',(1.9,.61,.20),(0,0,.51),D,.065)
for y in [-.29,.29]:
    box('Extruded guide rail',(1.95,.045,.12),(0,y,.65),P,.016)
    box('Safety trim',(1.78,.012,.022),(0,y*1.10,.68),A,.005)
for x in [-.67,.67]:
    box('Conveyor support foot',(.17,.49,.08),(x,0,.06),D,.023)
    for y in [-.20,.20]:box('Conveyor support leg',(.06,.06,.39),(x,y,.26),M,.013)
for j in range(19):
    ob=cylinder('Driven roller',.037,.48,(-.87+j*.097,0,.62),M,18);ob.rotation_euler.x=math.pi/2
    cylinder('Roller axle cover',.019,.012,(-.87+j*.097,.31,.62),D,12).rotation_euler.x=math.pi/2
box('Drive motor cover',(.24,.24,.25),(.59,.40,.47),P,.06)
box('Motor maintenance insert',(.12,.012,.10),(.59,.527,.47),D,.014)
end()
begin('SCANNER_GATE')
for sx in [-1,1]:
    box('Scanner foot',(.42,.7,.12),(sx*1.32,0,.07),D,.045)
    box('Scanner column',(.24,.35,2.45),(sx*1.32,0,1.30),P,.09)
    box('Scanner inner strip',(.035,.20,1.95),(sx*1.18,0,1.37),C,.01)
box('Scanner top beam',(2.9,.45,.30),(0,0,2.55),P,.10)
box('Sensor bridge insert',(1.90,.025,.13),(0,-.24,2.55),D,.025)
for x in [-.65,0,.65]:
    o=cylinder('RFID depth sensor',.065,.045,(x,-.265,2.55),G,24);o.rotation_euler.x=math.pi/2
panel('GATE_STATUS',.40,.26,(.70,-.27,2.51),0)
end()
begin('INSPECTION_LINE')
# 원료 검사 라인: 실제 연결된 6m 컨베이어와 별도 검사 게이트.
for sx in [-1,1]:
    box('Inspection side housing',(.18,5.5,.33),(sx*.57,0,.55),P,.07)
    box('Safety edge',(.024,5.2,.025),(sx*.67,0,.68),A,.007)
for j in range(37):
    ob=cylinder('Inspection roller',.041,.98,(0,-2.55+j*.142,.65),M,18);ob.rotation_euler.y=math.pi/2
for y in [-2,-.2,2]:
    for sx in [-1,1]:box('Adjustable leg',(.09,.09,.58),(sx*.47,y,.31),M,.019)
    box('Cross support',(.99,.16,.08),(0,y,.06),D,.025)
end()
begin('PALLET')
box('Pallet structural base',(1.3,1.05,.14),(0,0,.10),D,.05)
for i in range(5):box('Pallet deck rail',(.21,1.0,.04),(-.48+i*.24,0,.19),M,.009)
for sx in [-1,1]:box('Pallet corner marker',(.035,.2,.03),(sx*.64,-.34,.13),A,.008)
end()
begin('CARGO_CASE')
box('Reusable rounded freight case',(.82,.70,.67),(0,0,.35),T,.085)
box('Case lid',(.84,.72,.09),(0,0,.70),P,.04)
for sx in [-1,1]:
    box('Case latch',(.07,.035,.12),(sx*.28,-.367,.58),M,.012)
    box('Reinforced corner',(.07,.71,.58),(sx*.35,0,.34),M,.02)
box('RFID label',(.23,.012,.14),(0,-.361,.34),P,.012)
box('Case status light',(.12,.015,.02),(0,-.373,.43),C,.004)
end()
begin('TOOL_CABINET')
box('Rounded service cabinet',(1.05,.58,1.75),(0,0,.90),P,.12)
box('Cabinet dark door',(.90,.028,1.45),(0,-.305,.93),D,.055)
for x in [-.25,.25]:
    box('Drawer unit',(.38,.025,1.25),(x,-.33,.94),T,.025)
    for j in range(5):
        box('Drawer seam',(.34,.009,.01),(x,-.35,.43+j*.24),M,.003)
        box('Cabinet handle',(.19,.035,.018),(x,-.36,.57+j*.24),M,.007)
end()

bpy.ops.object.select_all(action='DESELECT')
for r in roots:
    r.select_set(True)
    for ob in r.children:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'workshop-kit-v3.glb'),export_format='GLB',use_selection=True,export_yup=True,export_extras=True)
# 편집 원본에서는 부품이 서로 겹치지 않게 전시한다. 게임 GLB의 부품 원점은 모두 0이다.
for i,r in enumerate(roots):r.location=((i%4)*5,(i//4)*6,0)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=1800;scene.render.resolution_y=1200;scene.render.resolution_percentage=100
F=material('Studio floor',(.04,.07,.08),.2,.45);box('Catalog floor',(80,80,.1),(7,10,-.12),F,.01)
def light(pos,power,size):
    d=bpy.data.lights.new('Studio softbox','AREA');d.energy=power;d.size=size
    ob=bpy.data.objects.new('Studio softbox',d);bpy.context.collection.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((7,10,0))-ob.location).to_track_quat('-Z','Y').to_euler()
light((3,-5,17),14000,12);light((15,12,15),17000,10)
bpy.ops.object.camera_add(location=(29,-25,34));cam=bpy.context.object
cam.rotation_euler=(Vector((7,10,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=28;scene.camera=cam
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.shading.type='MATERIAL'
scene.render.filepath=str(SOURCE/'workshop-kit-v3-render.png')
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'workshop-kit-v3.blend'))
bpy.ops.render.render(write_still=True)
print('WORKSHOP_ASSETS_COMPLETE',flush=True)
