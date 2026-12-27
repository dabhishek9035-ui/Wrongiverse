"""Run in Blender background mode with factory settings. Z is up, in metres."""
import bpy, math
from pathlib import Path
from math import pi, sin, cos
root = Path(__file__).resolve().parents[1]
assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, color, metal=.7, rough=.34, light=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if light:
        p.inputs['Emission Color'].default_value=(*color,1)
        p.inputs['Emission Strength'].default_value=light
    return m
steel=mat('Titanium',(.28,.36,.48))
black=mat('Carbon',(.018,.028,.055),.45)
slate=mat('Ceramic',(.085,.13,.2),.36)
pale=mat('Silver',(.58,.66,.8))
lamp=mat('Cryo',(.29,.88,1),0,.3,2)
def finish(m,b):
    o=bpy.context.object
    o.data.materials.append(m)
    if b:
        mod=o.modifiers.new('Chamfer','BEVEL')
        mod.width=b
        mod.segments=3
        bpy.ops.object.modifier_apply(modifier=mod.name)
def drum(r,z,d,m,x=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=144,radius=r,depth=d,location=(x,0,z))
    finish(m,min(.055,d/4))
def marks(r,z,w,l,h,n,m,skip=0):
    for i in range(n):
        if skip and i%skip==0: continue
        a=i*2*pi/n
        bpy.ops.mesh.primitive_cube_add(size=1,location=(r*cos(a),r*sin(a),z))
        o=bpy.context.object
        o.scale=(w,l,h)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        o.rotation_euler.z=a
        finish(m,0)
for args in [(6.85,-1.32,.6,black),(7.48,-1.03,.28,steel),(7.55,-.84,.12,black),
             (7.57,-.765,.045,lamp),(7.6,-.57,.33,black),(7.68,-.38,.11,steel),
             (7.65,-.28,.09,lamp),(7.72,-.18,.14,slate),(7.58,-.103,.05,pale),
             (7.45,-.075,.035,black),(6.76,-.061,.03,steel),(6.68,-.047,.019,black),
             (6.56,-.037,.013,lamp),(6.52,-.027,.013,slate),(5.96,-.02,.012,black),
             (5.92,-.012,.01,slate),(5.5,-.007,.009,black)]:
    drum(*args)
marks(7.61,-.58,.16,1.33,.28,32,steel)
marks(7.70,-.58,.025,.66,.077,32,black)
marks(7.72,-.58,.025,.46,.045,32,lamp)
marks(7.12,-.048,.31,.027,.02,180,steel,5)
marks(7.12,-.045,.49,.07,.024,36,pale)
marks(6.23,-.015,.52,.042,.017,32,black)
marks(5.73,.001,.13,.045,.012,96,pale)
for x in [-2.85,2.85]:
    for r,z,m in [(1.92,.003,steel),(1.82,.011,black),(1.6,.019,pale),(1.57,.027,slate),(1.38,.035,black)]:
        drum(r,z,.009,m,x)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.context.object.name='Orbital drop deck'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets'/'Deck.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'deck.glb'),export_format='GLB')
