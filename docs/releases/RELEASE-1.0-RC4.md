# AI Motion Studio 1.0 RC4 — Independent Keys

## Sử dụng
1. Mở index.html hoặc index-webgpu.html như bản RC3 (localhost hoặc HTTPS).
2. Chọn key chuyển động trên timeline. Kéo IK hoặc xoay FK. Auto-key (mặc định bật) ghi các khớp đã thay đổi, bao gồm chuỗi IK, vào một giao dịch. Nếu tắt Auto-key, bấm K trước khi đổi key.
3. Chuyển sang key khác. Khóa chỉnh sửa O không được mang sang key đó; pose tại các mốc chuyển động đã có được bảo toàn.
4. Trong Chỉnh khớp → Khoá bộ phận: Reset tay/chân (chọn một khớp trên chi cần reset); Reset tư thế (chọn nhân vật, giữ root); Tách khóa theo đoạn (chọn nhân vật có contact hoặc Live IK). Ctrl+Z để hoàn tác.

## Cách lưu
Schema v2 và format track cũ được giữ nguyên. Mỗi key có pose độc lập về mặt logic: các kênh số có thay đổi được thêm giá trị bảo vệ tại các marker cũ có thể bị ảnh hưởng. Không cần lưu dày toàn bộ mọi khớp tại mọi frame. Các key bảo vệ dùng easing của đoạn cũ; giữa các marker, đường nội suy có thể thay đổi. JSON tải xuống giữ toàn bộ các key, không tự tối ưu mất các điểm bảo vệ. Có thể dùng nút Optimize riêng nếu muốn.

IK được bake thành góc khớp/root. Khóa O là khóa thao tác tạm thời, không được lưu thành target IK trong JSON; khi mở lại key, pose đã bake được giữ. Key mới ở mốc chưa có key bắt đầu từ pose đang xem, có thể Reset tư thế để bắt đầu độc lập từ rest pose. Không reset các frame nội suy tự động.

## Ngoại lệ có chủ ý
- Contact/Foot Lock và Live IK trong Studio vẫn hoạt động theo khoảng thời gian rõ ràng. Chúng có thể tác động lên pose cuối cùng dù FK tại các marker không đổi. Nút Tách khóa theo đoạn bake pose đã giải tại các marker hiện có của nhân vật được chọn, rồi bỏ contact/Live IK của nhân vật đó; nội suy giữa các marker được tính lại. Các nhân vật phụ thuộc/đạo cụ được giữ nguyên track, nhưng quan hệ phụ thuộc vẫn được tính khi phát.
- Các công cụ range, retime, kéo key theo trục thời gian trong Graph, xóa key và motion library áp dụng chuyển động dài vẫn chủ động thay đổi animation trong phạm vi lệnh.
- Scene cũ có các mốc không đúng lưới FPS được xử lý theo frame làm tròn như RC3; khuyến khích dùng các mốc đúng lưới frame. Không tự suy đoán và khôi phục một pose đã bị sửa sai trong RC3.
- Ngân sách key của Studio vẫn được áp dụng để tránh treo máy; lỗi ngân sách không ghi một phần giao dịch.

## Kiểm thử
20/20 nhóm Node PASS. Kiểm tra cú pháp JS/MJS PASS. Test mới xác nhận chỉnh key đầu/giữa, bảo toàn tọa độ khớp tại marker khác, camera/nhân vật khác không đổi, finger preset, JSON roundtrip, tách contact, giao dịch lỗi ngân sách. Chưa xác nhận tương tác IK trực tiếp trên Safari/WebGL hoặc backend WebGPU/Rapier của RC3.
