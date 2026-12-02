# Previs Studio

Phát cảnh của **AI Motion Studio** (`project.json`) trên nhân vật 3D có skin (khung xương Mixamo), trong bối cảnh có ánh sáng và bóng đổ, rồi xuất video MP4 theo từng frame.

## Chạy

```bash
npm install
npm run dev
```

Mở http://localhost:5180 bằng Chrome hoặc Safari.

Ứng dụng đọc cảnh trực tiếp từ `/Users/meochan/Downloads/ai-motion-studio`. Nếu bạn chuyển thư mục đó đi nơi khác, chạy kèm đường dẫn mới:

```bash
AMS_DIR=/đường/dẫn/ai-motion-studio npm run dev
```

## Dùng

- **Cảnh**: chọn ở ô đầu tiên (lấy từ `project.json` và `scenes/` của ams), hoặc kéo thả file `.json` vào.
- **Nhân vật**: mặc định là Xbot. Muốn nhân vật thật hơn, tải ở mixamo.com: chọn nhân vật → Download → FBX, With Skin, T-pose. Sau đó kéo file `.fbx` hoặc `.glb` vào cửa sổ và chọn model cho từng nhân vật ở cột phải.
- **Camera**: camera xem và camera quay được tách riêng. "Xem chuyển động" (mặc định) đứng yên, chỉ đổi khi anh xoay chuột. "Bám nhân vật" trượt theo nhân vật nhưng không xoay. "Camera cảnh ams" chạy theo `cameraKeys` để setup góc quay. Phím C đổi nhanh giữa xem và camera ams, F căn lại góc xem. Xuất video luôn dùng camera ams.
- **Xuất video**: chọn khung hình (16:9, 2.39:1, 9:16, 1:1) và độ phân giải (tối đa 4K), rồi bấm **Xuất video**. Video được render từng frame nên không giật, kể cả khi máy chậm.

## Cách chuyển động được ghép (src/retarget.js)

1. Dùng `evalPose` và `fk` trong `core.js` của ams để có hướng thế giới của từng khớp. Kết quả đã tính khoá chân và preset tay.
2. Đưa khung xương Mixamo một lần về tư thế nghỉ của ams: tay buông, lòng bàn tay quay ra sau, nhìn về +Z.
3. Mỗi frame, hướng thế giới của xương Mixamo = hướng khớp ams × hướng nghỉ đã căn.
4. Nhân vật được co giãn để chân dài đúng 0,88 m như ams. Sau đó IK hai đoạn kéo cổ chân và cổ tay về đúng toạ độ ams, nên điểm chạm của đòn đánh và khoá chân được giữ.

Kết quả đo trên cảnh `don-phan`: cổ chân lệch tối đa 14,5 mm. Cổ tay lệch trung bình 7,7 mm, tối đa khoảng 10 cm ở frame tay duỗi quá tầm của model.

## Bản 0.2 — kiểm tra chuyển động và hiệu năng

- IK 2 đoạn dùng mặt phẳng gập từ khuỷu/gối AMS, có hướng dự phòng khi duỗi thẳng. Không kéo giãn xương; giới hạn mục tiêu theo tầm với. Giữ hướng bàn tay/bàn chân từ FK.
- Bật **Hiện điểm đích & sai lệch** để xem sai số khuỷu, gối, cổ tay, cổ chân (cm). Điểm xanh là đích, đường cam nối vị trí model tới đích. Sai số khuỷu/gối có thể do tỉ lệ xương khác nhau. Chỉ số cổ tay/cổ chân được đo sau khi bù độ cao model.
- Timeline: nhập số frame, tiến/lùi 1 frame, bật/tắt lặp; chế độ Nhẹ mặc định render trực tiếp (không chạy composer/AO/Bloom), bóng 1024 thay vì 4096. Xuất video vẫn dùng chế độ Cao.
- Khi xuất video khoá các điều khiển chỉnh cảnh và bỏ qua các cập nhật từ AMS; huỷ xuất giải phóng encoder và trả về thời gian trước đó.
- Chạy `npm test` để kiểm thử bộ giải IK, model Xbot, 120 tư thế tổng hợp, khả năng tua lại cho cùng kết quả và mục tiêu ngoài tầm với.

### Giới hạn của bản giao

ZIP nguồn gốc không chứa `AI Motion Studio/core.js` và không chứa cảnh AMS. Vì vậy bản này giữ nguyên giao diện tích hợp `@ams/core.js` / postMessage; không tự thay thế core hoặc giả lập dữ liệu của dự án. Đặt source này vào chỗ Previs Studio cũ (giữ thư mục AMS), chạy `npm install`, `npm test`, `npm run dev`; nếu cần dùng trên GitHub Pages, chạy `npm run build` và đưa `dist` vào thư mục `previs/` của AMS. Bản ZIP mới không kèm node_modules hoặc dist cũ để tránh dùng nhầm mã build trước khi sửa. Chưa kiểm thử end-to-end với AMS thật, model ngoài Xbot hay xuất video trên Safari/M1. Không đổi sang WebGPU; renderer vẫn là WebGL.
