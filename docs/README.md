# AI Motion Studio v0.32 — Scoped Editing

Bản nâng cấp từ meochano2. Giữ schema JSON v2, các cảnh, model Xbot, retarget, thư viện chuyển động và công cụ xuất của bản gốc.

## Chạy

Giải nén thư mục. Từ thư mục chứa `index.html`, chạy `python3 -m http.server 8000`, sau đó mở http://localhost:8000. Hoặc triển khai toàn bộ thư mục lên GitHub Pages; không chỉ tải lên riêng index.html. Cần mạng để tải Three.js, loader và thư viện encode từ CDN như bản gốc. Không mở trực tiếp bằng file://.

## Chỉnh chuyển động

1. Chọn nhân vật từ menu trên timeline (không cần nhấp chính xác vào model 3D). Chọn khớp bằng menu Khớp bên phải, hoặc nhấp model. Tên khớp có tiếng Việt và mã rig.
2. Bấm 2 để xoay, 3 để di chuyển, 8 để IK. Ô số bên phải áp dụng giới hạn khớp hiện có. Nút `3D / Rig` chuyển sang rig nhẹ mà không đổi dữ liệu chuyển động.
3. Auto-key mặc định ghi các node có chỉnh sửa (gồm cả chuỗi IK thay đổi). Không còn tự ghi toàn bộ nhân vật/vật thể mỗi lần chỉnh một khớp. Nếu tắt Auto-key, bấm K trước khi tua.
4. `Key vùng chọn` ghi khớp đang chọn, hoặc toàn bộ nhân vật nếu chọn root/cả người. Khi ở camera quay, ghi camera. `Key toàn cảnh` vẫn ghi toàn cảnh chuyển động như bản gốc (không ghi camera).
5. Các hàng mới trên cùng timeline là nhân vật, vật thể, khớp đang chọn và camera. Bấm tên để chọn; bấm hàng để tua, gần dấu sẽ bắt đúng frame. Nút `Ẩn track` thu gọn khu vực. Hàng timeline cũ vẫn dùng để kéo/chọn vùng/dời/co giãn key theo cả lớp.
6. `Xoá key chọn` hoặc Delete chỉ xoá key ở frame hiện tại trong phạm vi chọn. `Xoá cả lớp` hoặc Shift+Delete vẫn là thao tác toàn lớp (hoặc vùng đã chọn bằng timeline cũ). Undo/Redo giữ lựa chọn nếu đối tượng còn tồn tại; khoá IK tạm được reset khi nạp lại scene.
7. Bản JSON cũ mở bằng nút Mở; bản JSON mới vẫn cùng schema. Lưu riêng bản dự án gốc nếu cần.

## Kiểm tra

`node --experimental-default-type=module tests/scoped-edit.test.mjs`

Đã kiểm tra 7 file project/scene JSON, lưu/xoá key cô lập A/B/camera, seed key ngón tay từ preset, snap frame và xuất AI brief/BVH/GLB/tối ưu JSON. Các file JS được kiểm tra cú pháp. Không chạy được kiểm thử WebGL/DOM đầu-cuối trong môi trường tạo bản nâng cấp vì CDN không truy cập được; hiệu năng M1 và thao tác UI cần kiểm tra trên thiết bị thật. Rig nhẹ là WebGL hiện tại, không phải WebGPU. Không thay thuật toán retarget/IK hay schema.
