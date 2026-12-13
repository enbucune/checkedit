# Dựng các mô hình kỳ cảnh và xuất public/models/wonders.glb:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build.py -- <tên,...> --export public/models/wonders.glb
#   (thêm --preview để xuất ảnh xem trước vào tools/blender/out, --noao để bỏ nướng bóng cho nhanh)
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from preview import preview
import temple
import ruin, village, tree, harbor, city, accents, coast, grotto, ravine, hamlets, biomes, fauna, props, shore, river, wetland, treegen

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
names = argv[0].split(',') if argv and not argv[0].startswith('--') else []
want_preview = '--preview' in argv
export = argv[argv.index('--export') + 1] if '--export' in argv else None
noao = '--noao' in argv

BUILDERS = {'goldHall': temple.gold_hall, 'gateHall': temple.gate_hall, 'pavilion': temple.pavilion, 'lion': temple.lion}
FINISH = {}
for mod in (ruin, village, tree, harbor, city):
    if mod:
        BUILDERS.update(getattr(mod, 'BUILDERS', {}))
        FINISH.update(getattr(mod, 'FINISH', {}))

packs = {module.__name__: module.BUILDERS for module in (hamlets, ravine, grotto, biomes, fauna, props, shore, river, wetland, treegen)}
packs['accents'] = {**accents.BUILDERS, **coast.BUILDERS}
if len(names) == 1 and names[0] in packs:
    BUILDERS = packs[names[0]]
    names = []
elif names:
    for pack in packs.values():
        BUILDERS.update(pack)

clear()
out = os.path.join(os.path.dirname(__file__), 'out')
built = []
for n in names or BUILDERS:
    A = BUILDERS[n]()
    ob = A.finish(ao=not noao, **FINISH.get(n, {}))
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    print(f'BUILT {n} tris={tris}')
    for o in built:
        o.hide_render = not ('Leaf' in n and o.name == n.replace('Leaf', 'Wood'))
    built.append(ob)
    if want_preview:
        views = [tuple(map(float, os.environ.get('VIEW', '0.75,-1.15,0.5').split(','))), (-0.9, 0.9, 0.45)]
        preview([o for o in built if not o.hide_render], os.path.join(out, f'{n}.png'), size=820, views=views, dist=float(os.environ.get('DIST', '0.85')))
for o in built:
    o.hide_render = False
if export:
    bpy.ops.object.select_all(action='DESELECT')
    for ob in built:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=export, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE',
                              export_normals=True, export_texcoords=False, export_materials='EXPORT', export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14,
                              export_draco_normal_quantization=10, export_draco_color_quantization=8)
    print('EXPORTED', export, os.path.getsize(export))
