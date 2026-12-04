# AI Motion Studio v1.0 RC5 — Precision & Timeline

Bản nâng cấp từ RC4, giữ schema 2 và các công cụ cũ. Mở `index.html` bằng HTTP/HTTPS; bản thử WebGPU dùng `index-webgpu.html`. Nếu chạy local: `python3 -m http.server 8000`, mở `http://localhost:8000` trên máy của bạn. Three.js vẫn cần CDN.

## Cách dùng
- Chọn nhân vật, vào Chỉnh khớp → IK chính xác · từng key. Đọc key, chọn tay/chân, nhập XYZ, hướng pole và góc thế giới. Bấm Áp dụng IK tại key này. Giữ hướng để bảo toàn orientation hiện tại. Sai số được báo khi không thể tới đích hoặc chạm giới hạn giải phẫu. Pole là vector hướng, không phải vị trí tuyệt đối.
- Kéo IK thông thường lưu mục tiêu cho cổ tay/cổ chân khi commit. JSON `studio.ikKeys` lưu mục tiêu, pole, orientation và fingerprint của chuỗi khớp. Không chạy lại constraint tự động ở key khác; playback/export vẫn dựa trên FK đã bake. Nếu sửa chuỗi khớp hoặc retime, mục tiêu cũ không khớp fingerprint sẽ bị bỏ qua và đọc lại từ FK. Metadata mục tiêu chưa tự dời/copy theo tất cả công cụ retime.
- Bảo vệ key ngăn chỉnh IK/FK thủ công của nhân vật và chuyển key qua timeline chi tiết. Không phải khóa toàn cục: các công cụ bake, xóa/retime cũ và constraint theo đoạn vẫn có thể thay đổi kết quả. Khóa được lưu theo frame và actor, không tự dời khi retime toàn cảnh.
- Timeline chi tiết mở từ thanh timeline, thu gọn/hiện track tay/chân, chọn Shift nhiều key của một track, kéo dời, Alt+kéo copy, dùng số frame hoặc copy/dán tại playhead. Cuộn zoom, Shift+cuộn pan. Không ghi đè key đã có trong nhóm. Dời/copy là chỉnh các kênh hiện có, có thể thay đổi nội suy; không phải sao chép toàn bộ pose độc lập. So sánh hai key hiển thị độ lệch vị trí khớp. Ctrl/Cmd+K mở tìm kiếm công cụ.
- Studio → Combat · Hitbox & quỹ đạo: chọn hai nhân vật, chi tấn công, khoảng thời gian, bán kính. Quét xấp xỉ hình cầu theo mẫu của FK đã giải constraint. Click mốc để tua, đánh dấu impact vào ghi chú. Đồ thị là khoảng hở hitbox theo thời gian, không phải quỹ đạo 3D. Dùng các công cụ phản ứng lực hiện có của RC3/RC4 để tạo phản ứng.

## Kiểm thử
21/21 nhóm Node PASS; kiểm tra cú pháp JS/MJS; Chromium fixture dùng UI thật và module dữ liệu, giả lập host 3D. Chưa xác minh tích hợp render Three.js, Safari, Rapier hay GPU thực. Các chức năng RC6 nâng cao (tự đồng bộ phản đòn, weapon trail chuyên dụng, hit stop, anticipation/follow-through tự động), pole gizmo 3D, IK/FK matching đầy đủ và smart grip theo hình học thực chưa hoàn thiện trong RC5. Không gắn nhãn Stable.
