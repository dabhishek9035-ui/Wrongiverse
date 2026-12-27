"""Open Deck.blend in the Blender UI with --python assets/preview.py."""
import bpy
from pathlib import Path
from mathutils import Euler
assert not bpy.app.background
for m in bpy.data.materials:
    if m.use_nodes:
        m.diffuse_color=m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
for x,color,name in [(-2.85,(.015,.63,1,1),'Sphere A'),(2.85,(1,.26,.025,1),'Sphere B')]:
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=color
    mat.metallic=.55
    mat.roughness=.2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=48,radius=.95,location=(x,0,7))
    bpy.ops.object.shade_smooth()
    bpy.context.object.name=name
    bpy.context.object.data.materials.append(mat)
    for z,r in [(.06,1.52),(.065,1.24)]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.035,major_segments=96,location=(x,0,z))
        bpy.context.object.data.materials.append(mat)
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        s=area.spaces.active
        s.shading.color_type='MATERIAL'
        s.shading.show_cavity=True
        s.overlay.show_overlays=False
        s.region_3d.view_rotation=Euler((1.29,0,.08)).to_quaternion()
        s.region_3d.view_location=(0,0,3.1)
        s.region_3d.view_distance=22
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_name('GravityLab.blend')))
