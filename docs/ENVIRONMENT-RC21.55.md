# RC21.55 – Dragon Cave Cinematic

Mục tiêu: nâng chất lượng nghệ thuật của hang rồng, không chỉ tăng mức đồ họa. Giữ nguyên schema, animation/IK, camera, các cảnh cũ và đường dẫn GitHub Pages `docs/`.

## Mở bản test
- Đưa thư mục `checkedit` lên repo hiện có, giữ nguyên `docs/`, `.nojekyll` và `previs/`.
- Trong Studio, bấm **Hang rồng · Cinematic**, mặc định Ultra. Cảnh mẫu thay cảnh hiện tại, Ctrl+Z để hoàn tác.
- Có trang xem môi trường độc lập tại `cave-preview.html` (cùng thư mục `index.html`): xoay, zoom, bay vào hang và chụp PNG. Mở qua GitHub Pages/HTTP, cần Internet để tải Three.js CDN. Trang này không chỉnh animation.
- File JSON: `samples/dragon-cave-ultra.commands.json`; có thể nạp vào JSON panel như trước. Lệnh `environment` vẫn giữ nguyên hợp đồng dữ liệu RC21.54.

## Thay đổi
- Mesh đá phân tầng, vách lớn gồm nhiều cụm đá sắc cạnh, nhũ đá thuôn, không dùng khối cầu cũ.
- Phiến đá sàn có kích thước bất quy tắc, hàng lệch, cạnh vỡ; texture 1024 × 1024 gồm albedo, normal và roughness sinh bằng code; thêm khe nứt nhiều cấp và màu rêu.
- Cột đá chia từng tầng, vòm hầm nhiều lớp lùi sâu, 42 nhũ đá, mảnh đá vụn, rêu, mặt thềm có khối xây, thêm nét cổ ngữ.
- Lửa shader động trên các mặt phẳng cắt nhau, đèn điểm, tàn lửa; cờ đuôi nhọn, phản chiếu sàn có mask vũng nước, tia sáng thuôn từ giếng trời.
- Chỉnh bố cục camera gần góc tham chiếu, cột tiền cảnh và đèn ấm, ánh sáng chính xanh lạnh.
- Cache module đồng bộ RC21.55 ở hai trang Studio.

## Kiểm tra và giới hạn
- CLI build mẫu: 6/6 lệnh, 0 lỗi, 0 cảnh báo.
- Node sinh toàn bộ mesh với Three.js 0.187.0 lấy từ bản claude.zip ban đầu, dữ liệu canvas mô phỏng; kiểm tra vị trí, normal và ma trận hữu hạn. Low 66.708, High 119.038, Ultra 241.374 tam giác (gồm instance; 269 object). Đây không phải số đo FPS.
- Studio vẫn dùng Three.js 0.180.0 CDN như bản cũ. Chưa kiểm chứng pixel render thực tế, GLB đầy đủ hay GPU của máy người dùng: Chromium trong môi trường kiểm tra không có WebGL2 và chặn điều hướng. Không cam kết giống ảnh gốc 1:1.
- Sương và tia sáng là lớp hình học/shader mô phỏng, chưa phải volumetric ray marching. Không có GI/ray tracing. `previs/` vẫn là bản cũ.
