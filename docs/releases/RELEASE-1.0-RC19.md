# RC19 — Original Xbot / Rig Alignment

Nền: RC17 Shared 3D Characters. Giữ nguyên file Xbot.glb (SHA-256 trùng RC17), không sử dụng Human Mesh RC18. Không sửa dữ liệu keyframe, tỷ lệ đã lưu, camera, thời lượng hoặc schema.

- Retarget tay/chân dùng hướng gập khuỷu/gối từ khung AMS; xử lý chi thẳng, đích ngoài tầm với và chi gập gần điểm gốc, giữ chiều dài đoạn xương.
- Cẳng tay chỉ nhận phần twist quanh trục dọc, không trộn swing làm lệch hướng gập. Đặt handle cẳng tay giữa khuỷu và cổ tay; phân vùng chọn hai khớp riêng.
- Hiệu chỉnh cổ chân theo hướng bàn chân và độ lệch đế; không bỏ qua bước khớp chân khi đã căn tỷ lệ.
- Trục gập đốt ngón cuối dựa vào hướng đoạn xương trước nếu không có xương đầu ngón.
- Giữ UI, Anime.js, mô hình nhập GLB và ba Studio độc lập từ RC17. GitHub Pages: cập nhật toàn bộ thư mục meochano2, không cần npm.

Kiểm thử Node: 47/47 đạt (42 cũ + 5 mới, gồm toán học hai đoạn xương, twist và kiểm tra wiring). Kiểm tra cú pháp JS. Chưa chạy WebGL/Three.js thực tế; kiểm thử không xác nhận chất lượng hình ảnh hay mọi điểm tiếp xúc trên mesh. Xbot chỉ có một cụm xương ngón chân mỗi bên. Không thay skin weights hoặc tự sửa tư thế/keyframe cũ. Đích ngoài tầm với có thể còn sai số. Giữ RC17 để rollback.
