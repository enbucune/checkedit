# RC21.53 — Environment Engine (thử nghiệm)

## Chạy ngay
- GitHub Pages: chép toàn bộ repo vào branch hiện tại, giữ thư mục `docs/` làm nguồn Pages và giữ `.nojekyll`. Mở `.../index.html?scene=dragon-cave.json`.
- Mac: vào `checkedit/docs`, chạy `python3 -m http.server 8000`, mở `http://localhost:8000/index.html?scene=dragon-cave.json`. Không cần npm install để mở AI Motion Studio chính; cần mạng để tải Three.js CDN như bản gốc.
- Trong Animation hoặc Camera Studio, nút **Hang rồng** nạp cảnh mới (có xác nhận, Ctrl+Z để hoàn tác). Camera quay có 3 key, 12 giây. Không có nhân vật; thêm nhân vật như cũ. Cảnh mặc định khác không bị thay.
- `samples/dragon-cave.commands.json` là lệnh để dán vào Bảng JSON; `samples/dragon-cave.json` là project đầy đủ.

## JSON mới
`{"op":"environment","kind":"dragon-cave","quality":"low","seed":42,"mist":0.55,"rays":0.9}` tạo 143 vật thể. `quality`: low/high; seed nguyên 0–2147483647; mist/rays từ 0 đến 1. `build:false` chỉ đổi cấu hình (không tạo lại vật thể); gửi đủ các thông số muốn giữ. Reset trước nếu muốn tạo cảnh mới.

`{"op":"object","name":"Trụ đá","position":[4,3,-5],"size":[1.6,6,1.6],"color":"#70818b","visual":{"kind":"pillar","seed":27}}`

Các visual: `stone`, `rock`, `stalactite`, `pillar`, `banner`, `brazier`, `paving`. Visual không thay hình học va chạm: engine IK dùng hộp bao như cũ. Trụ/vật thể có thể chỉnh vị trí, kích thước, xoay hoặc xóa bằng giao diện hiện hữu. Chi tiết như từng viên sàn, mảnh cờ, ngọn lửa là thành phần thủ tục bên trong một vật thể, không phải object riêng.

## Phạm vi
- Mesh procedural, vật liệu đá có bump map, sàn instanced roughness/metalness, texture cờ tự vẽ, lửa dao động theo thời gian với PointLight, đèn moonlight SpotLight, tia sáng và sương bằng lớp sprite/plane. Không dùng ảnh nền 2D.
- WebGL trong AI Motion Studio chính. Cảnh có environment sử dụng WebGL thay cho full WebGPU preview. Bản `previs/` đóng gói cũ, GLB export và depth export chưa xuất chi tiết procedural; xuất video chính dùng đường render3D hiện hữu, chưa thử encode video.
- Không có ray tracing, phản chiếu mặt phẳng thật, simulation vải, ray-marched fog. Hộp va chạm xấp xỉ, sàn bậc có terrain. Không khẳng định FPS trên Mac M1.
- Bản gốc được giữ nguyên các chức năng không liên quan; môi trường không tự động gán cho cảnh cũ.

## Kiểm thử
- `npm test` trong docs: bộ test JS hiện hữu + test environment. `node --test tests/environment-rc21-53.test.mjs` kiểm tra preset, roundtrip, validation, rollback, tham số và tọa độ.
- Kiểm tra dựng mesh bằng Three 0.187 đi kèm ZIP gốc với canvas mock: cả low/high tạo hình học hữu hạn. Runtime chính vẫn dùng CDN Three 0.180.0. Chromium localhost bị chặn bởi policy; chưa kiểm thử render thực, chưa đo FPS hoặc kiểm thử video encode.
