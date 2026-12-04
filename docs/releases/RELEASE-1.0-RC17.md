# AI Motion Studio v1.0 RC17 — Shared 3D Characters

Nền: AI-Motion-Studio-v1.0-RC16-full.zip. Giữ các công cụ, nội suy, timeline và giao diện RC16.

## Triển khai GitHub Pages
Giải nén và cập nhật **toàn bộ** nội dung thư mục `meochano2` vào thư mục đang phục vụ GitHub Pages (giữ cả `3d/`). Không cần npm, Terminal hay build local. `index.html` dùng WebGL; `index-webgpu.html` là lựa chọn WebGPU 3D thử nghiệm. Cần kết nối CDN Three.js như RC16. Nếu thấy giao diện cũ, tải lại cứng.

## Character Studio
- Model mặc định Xbot.glb có skin và khung xương Mixamo. Không dùng người khối làm preview hoặc fallback. Khung điều khiển nội bộ vẫn giữ để xử lý IK/FK.
- Chọn nhân vật, chọn model, xem trực tiếp. Nút **Nhập GLB có rig** nhận GLB 2.0 có skin, tên xương tương thích Mixamo, texture/buffer nhúng; tối đa 150 MB. Không nhận model tĩnh chưa rig. GLB nhập ngoài giữ material/texture, màu Xbot có thể chỉnh.
- Chỉnh 13 tỷ lệ cơ thể và scale: rest offsets của model được căn theo rig AMS, các vùng đầu, tay, chân và ngón được chỉnh qua xương. Đây không phải bộ sculpt/morph chi tiết, chất lượng biến dạng phụ thuộc skin weights của model. Xbot chỉ có một cụm xương ngón chân mỗi bên.
- Bấm **Lưu thay đổi** để các instance cùng libraryId dùng model và tỷ lệ mới; giữ actor ID, track, camera key và duration. Model được lưu trong IndexedDB của trình duyệt; JSON lưu ID tham chiếu, không nhúng file GLB. Đổi trình duyệt/domain phải nhập lại GLB và gán lại.
- Character Studio và cảnh dùng chung cache model nguồn; tạo skeleton riêng cho từng instance, giải phóng material/skeleton preview khi đổi model.

## Animation / Camera
- Chỉ đọc model đã lưu từ Character Studio; không có chọn người khối hay nhập model trực tiếp ở toolbar cảnh. Camera xem tự do và camera quay vẫn độc lập như RC16.
- Keyframe, IK/FK vẫn dùng rig AMS. Khi model không tải được, báo lỗi thay vì hiển thị người khối trong preview thông thường. Rig kỹ thuật vẫn dùng trong một số công cụ phân tích và xuất kỹ thuật (BVH/GLB khung AMS/Depth/OpenPose); không phải xuất mesh nhân vật GLB nhập ngoài.
- Tắt tùy chọn WebGPU rig-only, giữ WebGPU full scene thử nghiệm.

## Kiểm thử và giới hạn
42/42 kiểm thử Node đạt, gồm 39 kiểm thử cũ + 3 kiểm thử mới về tham chiếu model, GLB hợp lệ, wiring preview/scene. Kiểm tra cú pháp JS. Không thể xác minh tải Three.js, WebGL, IndexedDB hoặc hiển thị/biến dạng mesh thực tế do môi trường không phân giải được CDN. Điểm chạm trên skin, toe và mesh nhập ngoài có thể lệch so với rig khi tỷ lệ lớn; không tự sửa skin weights. Chưa kiểm thử WebGPU hardware. Giữ RC16 để rollback.
