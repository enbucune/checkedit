import bpy, math
from mathutils import Vector

def preview(objs, path, size=900, views=((1, -1.2, 0.55),), dist=1.0, target_z=None):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'VERTEX'
    sc.display.shading.show_shadows = True
    sc.display.shading.show_cavity = True
    sc.display.shading.cavity_type = 'BOTH'
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 0.72)
    sc.render.film_transparent = False
    sc.world = sc.world or bpy.data.worlds.new('W')
    # khung bao
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    ctr = (lo + hi) / 2
    if target_z is not None:
        ctr.z = target_z
    rad = (hi - lo).length / 2
    cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 40
    cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam)
    sc.camera = cam
    out = []
    for i, v in enumerate(views):
        d = Vector(v).normalized()
        cam.location = ctr + d * rad * 2.3 * dist
        cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        p = path.replace('.png', f'_{i}.png')
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        out.append(p)
    bpy.data.objects.remove(cam)
    return out
