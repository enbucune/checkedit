# Lệnh xuất riêng cho bộ mẫu đấu trường Orc 石州 (KHÔNG sửa tools/blender/build.py).
# Chạy:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_orc.py -- --export public/models/orcarena.glb --preview
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from lib import clear
from preview import preview
import orcarena

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want_preview = '--preview' in argv
export = argv[argv.index('--export') + 1] if '--export' in argv else None
noao = '--noao' in argv
only = set(argv[argv.index('--only') + 1].split(',')) if '--only' in argv else None  # vd --only orcMainGate,orcArcadeBay

clear()
out_dir = os.path.join(os.path.dirname(__file__), 'out')
os.makedirs(out_dir, exist_ok=True)
built = []
total_tris = 0

for name, builder in orcarena.BUILDERS.items():
    if only and name not in only:
        continue
    A = builder()
    ob = A.finish(ao=not noao)
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    total_tris += tris
    print(f'BUILT {name} tris={tris}')
    for o in built:
        o.hide_render = True
    built.append(ob)
    if want_preview:
        views = [(0.75, -1.15, 0.5), (-0.9, 0.9, 0.45)]
        preview([ob], os.path.join(out_dir, f'{name}.png'), size=640, views=views, dist=0.92)

print(f'TOTAL_TRIS {total_tris}')
for o in built:
    o.hide_render = False

if export:
    os.makedirs(os.path.dirname(os.path.abspath(export)), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in built:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=export,
        export_format='GLB',
        use_selection=True,
        export_vertex_color='ACTIVE',
        export_normals=True,
        export_texcoords=False,
        export_materials='EXPORT',
        export_apply=True,
        export_yup=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_color_quantization=8,
    )
    print('EXPORTED', export, os.path.getsize(export))
