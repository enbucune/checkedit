# RC21.54 – Environment Plus (experimental)

## Dùng thử
- GitHub Pages: giữ `docs/` làm nguồn, giữ `.nojekyll` và `previs/`. Mở `index.html?scene=dragon-cave.json`. Preset mặc định High; chọn **Low · M1** nếu máy chậm, chọn **Ultra** khi cần tối đa chi tiết.
- Trong Animation/Camera Studio: **Hang rồng** thay toàn cảnh (có xác nhận, Ctrl+Z). Menu chất lượng và **FX hang** chỉ hiện khi cảnh có environment. FX có phản chiếu, sương, tia sáng, tàn lửa, gió; các giá trị được lưu vào project.
- Mac: `cd docs && python3 -m http.server 8000`, mở `http://localhost:8000/index.html?scene=dragon-cave.json`. Cần mạng để tải Three.js 0.180 từ CDN như bản cũ.
- JSON Ultra: dán `samples/dragon-cave-ultra.commands.json`. `environment` chấp nhận `quality: low/high/ultra`, `reflection`, `embers`, `wind` trong [0,1]. `build:false` cập nhật cấu hình, giữ các giá trị chưa chỉ định, không tạo lại object. Ví dụ `[{"op":"environment","kind":"dragon-cave","quality":"ultra","build":false,"reflection":0.6}]`.

## Thay đổi
- 143 object có thể chỉnh; đá procedural với albedo, normal và roughness map, rêu/vân nứt mô phỏng; High/Ultra thêm tàn lửa, cờ chuyển động theo thời gian, phản chiếu phẳng động (render camera phản chiếu riêng, 512/1024), bóng đổ 2048/4096. Low không chạy pass phản chiếu. Chỉ một mặt paving phản chiếu cùng lúc để tránh recursion. Không dùng ảnh nền 2D.
- **GLB hang**: xuất snapshot mesh tĩnh hiện tại của propGroup, mở trong Blender/UE. Các viên sàn instanced được chuyển thành mesh riêng để dễ tương thích; không xuất particle, reflection, shader, atmosphere hay animation. Nút GLB cả cảnh cũ giữ nguyên để xuất animation/rig.
- Depth export trong môi trường mới sử dụng mesh 3D thực và depth tuyến tính, loại bỏ mirror/particles/atmosphere; video control mannequin đi qua renderer môi trường. Không thay đường render cảnh cũ.
- `previs/` vẫn là build cũ; module môi trường chạy trong AI Motion Studio chính, chưa port sang bundle previs hoặc WebGPU.

## Kiểm thử và giới hạn
- Kiểm thử Node 220 test; 3 mức chất lượng tạo hình học hữu hạn bằng Three 0.187 có trong ZIP gốc (không phải bản CDN thực tế). Smoke test GLB với 2 instance vật liệu đơn giản không texture.
- Chromium bị policy chặn ngay navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`); chưa xác nhận shader compile/render thật, GLB đầy đủ texture, xuất depth/video thực, FPS hoặc chất lượng so với ảnh gốc. Đây là bản thử nghiệm, giữ lại ZIP RC21.53 để rollback.
- Không có ray tracing, global illumination hay ray-marched fog thật; phản chiếu mặt phẳng là pass riêng, sương/tia sáng vẫn là sprite/plane. Không có simulation vải vật lý hoặc import model tự động từ ảnh. Va chạm vẫn xấp xỉ bằng hộp bao.
