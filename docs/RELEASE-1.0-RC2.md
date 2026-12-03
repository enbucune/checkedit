# AI Motion Studio v1.0 RC2 — Ragdoll, WebGPU Preview & Workspace UI

Nâng trực tiếp từ RC1, giữ schema v2, toàn bộ các cảnh, công cụ, rig và Xbot gốc. RC2 không phải bản Stable. Hai tính năng mới là bản triển khai đầu tiên, không thay thế toàn bộ pipeline vật lý/renderer hiện có.

## Khởi chạy
Giải nén toàn bộ, vào thư mục `meochano2`, chạy `python3 -m http.server 8000`, mở `http://localhost:8000` hoặc triển khai thư mục trên GitHub Pages. Không chạy bằng `file://`. Three.js r160 và các thư viện 3D/MediaPipe vẫn cần CDN. WebGPU yêu cầu secure context (HTTPS hoặc localhost), GPU/driver và trình duyệt có hỗ trợ. Không cần cài thêm thư viện cho hai mô-đun mới.

## Giao diện
- 6 tab theo quy trình: Chỉnh khớp, Chuyển động, Thư viện, Bối cảnh, Studio, Xuất phim.
- 54 nhóm công cụ có thể mở/thu gọn, giữ nguyên ID và điều khiển gốc. Tìm công cụ xuyên tab, không phân biệt dấu; Enter mở kết quả đầu tiên.
- Truy cập nhanh Ragdoll, Nhân vật, Đầu/cuối và GPU; đọc nhân vật/phạm vi hiện tại; nút hủy Worker ngay trên thanh công cụ.
- Panel 370/475px có ghi nhớ lựa chọn; layout desktop tự co theo chiều cao header; trên màn hình nhỏ panel nằm dưới viewport.
- Các nhóm chỉnh sửa có thể thu gọn để dành chỗ cho viewport. Mở tất cả chỉ áp dụng tab hiện tại. Phím tắt cũ giữ nguyên.

## Active Ragdoll
1. Mở `ragdoll-demo.json` để xem hai ví dụ ngã/hồi phục. Cảnh không có khóa tiếp xúc trong vùng bake.
2. Với cảnh riêng: bấm Nhân vật và Đầu/cuối trên thanh nhanh; chọn nhân vật và đoạn (tối đa 900 frame/lần).
3. Bấm Ragdoll, chọn điểm chịu lực, xung lực, hướng, motor giữ dáng, damping và tỷ lệ hồi phục. Có 3 preset Loạng choạng / Ngã / Hồi phục.
4. Bake ragdoll vào timeline. Worker tính toán trên bản sao, validate trước khi ghi, có Undo/hủy và bảo vệ revision. Không thay đổi nhân vật khác. Không bake vùng có khóa tay/chân đang hoạt động.

Solver khớp động lực học xấp xỉ: xung lực truyền tới các khớp tổ tiên, mô-men trọng lực, motor PD giữ tư thế, giới hạn khớp, bước thời gian tối đa 1/120s, hiệu chỉnh tiếp xúc sàn/terrain và giảm vận tốc. Kết quả là keyframe chỉnh được, có tùy chọn hồi phục về animation gốc. Mô hình này chưa phải rigid-body articulated đầy đủ: không có contact manifold, va chạm ragdoll giữa nhân vật, tự va chạm hoặc phản lực vật thể hai chiều. Ground projection chủ yếu điều chỉnh root. Recovery=0 không giữ pose mãi sau vùng bake: key ngoài vùng được giữ nguyên, nên nối chuyển động nếu cần.

## WebGPU preview
1. Bấm GPU ở thanh nhanh, bật WebGPU preview. Nếu khởi tạo thành công, chuyển sang Rig nhẹ.
2. Bấm Phát. Native WebGPU tạo pipeline WGSL, vertex buffer, camera matrix, depth buffer, vẽ hình học rig/đạo cụ/grid. Khi dừng hoặc chuyển 3D, 4 góc, xuất/ghi hình, dùng WebGL gốc. Nếu API/adapter/device lỗi, tự quay về WebGL.
3. Eco viewport và FPS preview vẫn dùng được. WebGPU preview không vẽ model skinned, texture, bóng, custom shader, hậu kỳ, overlay gizmo hay depth/export. WebGL tiếp tục là renderer chính cho các chức năng đó. Chưa đo FPS thực tế; không bảo đảm nhanh hơn WebGL do phần gom hình học vẫn xử lý trên CPU. Không tự bật trên thiết bị người dùng.

## Kiểm thử và giới hạn
- 18/18 nhóm Node pass, gồm 16 nhóm RC1, ragdoll và WebGPU geometry/fallback. Worker test mở rộng thêm ragdoll. Kiểm tra syntax toàn bộ JS/MJS, HTML không trùng ID.
- Kiểm thử UI tĩnh bằng Chromium: mở/tìm nhóm, preset, thu gọn, truy cập nhanh, panel rộng; không có lỗi JS trong kiểm thử UI. Tab switch được mô phỏng do không tải được engine/CDN.
- Không thể xác nhận full app WebGL/WebGPU, adapter GPU thực, pipeline shader trên phần cứng, Safari/M1, export hoặc FPS: CDN không phân giải và Chromium chặn điều hướng đến localhost/HTTPS thử nghiệm. `TEST-RESULTS-RC2.txt` ghi rõ log. Các giới hạn RC1 khác vẫn giữ nguyên (mocap video nhiều người, facial, text-to-motion AI, rigid-body đầy đủ, giới hạn bake cũ). Không tuyên bố Stable.
