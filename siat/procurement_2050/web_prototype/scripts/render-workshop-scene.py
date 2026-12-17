"""실제 게임 배치 GLB를 불러와 전체 창고 Blender 파일과 조감도를 저장한다."""
import bpy,math
from pathlib import Path
from mathutils import Vector
BASE=Path(__file__).resolve().parents[1];OUT=BASE/'art/workshop'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(OUT/'workshop-scene-v3.glb'))
for ob in bpy.context.scene.objects:
    if ob.type=='LIGHT':ob.data.energy=0
    if ob.type=='MESH':
        for p in ob.data.polygons:p.use_smooth=True
# 앞 벽을 낮게 걷어내고 내부 구조를 보여준다. 게임 모델에는 적용하지 않는다.
bpy.context.view_layer.update()
for ob in bpy.context.scene.objects:
    if ob.type!='MESH' or not ob.name.startswith('WH_WALLS'):continue
    inv=ob.matrix_world.inverted()
    for v in ob.data.vertices:
        p=ob.matrix_world@v.co
        if p.y < -23.5 and p.z>1.2:p.z=1.2;v.co=inv@p
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=2000;scene.render.resolution_y=1500;scene.render.resolution_percentage=100
scene.world.color=(.16,.16,.16)
def area(name,pos,power,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.size=size
    ob=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((0,-4,0))-ob.location).to_track_quat('-Z','Y').to_euler()
area('Roof daylight',(0,-4,26),33000,25)
area('Front softbox',(2,-38,18),22000,20)
area('Warm rim',(-26,5,14),17000,15)
bpy.ops.object.camera_add(location=(32,-49,43));cam=bpy.context.object;cam.name='WORKSHOP_OVERVIEW_CAMERA'
cam.rotation_euler=(Vector((0,-6,1))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=65;scene.camera=cam
scene.view_settings.view_transform='AgX'
scene.render.filepath=str(OUT/'workshop-overview.png')
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':ar.spaces.active.region_3d.view_perspective='CAMERA';ar.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'workshop-expanded-v3.blend'))
bpy.ops.render.render(write_still=True)
print('WORKSHOP_OVERVIEW_COMPLETE',flush=True)
