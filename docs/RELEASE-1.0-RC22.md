# AI Motion Studio v1.0.0-rc.22 — Release Notes

## 1. Choreography-as-Code Engine (`docs/choreography.js` & `</> AI Code` Studio)
- **Tạo animation tương tác đa nhân vật bằng code (0 lần chụp ảnh đoán mò)**:
  - Thêm engine `Choreographer`, `compileChoreography` (JSON DSL), và `evaluateChoreographyCode` chạy trực tiếp trên trình duyệt lẫn Node CLI (`node ams-cli.mjs choreo <script.mjs|spec.json> <out.json>`).
  - **Tự động tính sải tay/chân & quãng đường chạy áp sát (`probeStrikeReach`)**: Đo chính xác chiều dài giải phẫu theo `bodyScale` và `bodyProportions` để nhân vật chạy tới vừa khít điểm ra đòn.
  - **Đồng bộ frame va chạm + khóa IK bề mặt 0.0 mm + Hitstop + Phản lực vật lý**: Hỗ trợ `punch`, `heavy_punch`, `uppercut`, `jump_punch` (bật nhảy đấm trên không), `kick`, `swing_sword`, `clash` (đọ lực), `skid_back` (thủ thế trượt lùi chuẩn tới từng `cm`), `hit_stagger`, `knockback` (bay văng parabol + tiếp đất), và tự chặn quỹ đạo văng nếu phía sau có tường/vật cản!
  - **2 Cảnh mẫu dựng 100% bằng Code**:
    - `docs/a-dam-b-10cm.mjs` → `docs/a-dam-b-10cm.json`: Nhân vật A chạy tới đấm B · B thủ thế đỡ và trượt lùi đúng **10.0 cm**, sau đó B chạy lại bật nhảy đấm trúng ngực A (`0 lỗi, 0 cảnh báo, IK error = 0.0 mm`).
    - `docs/a-dam-b-10m.mjs` → `docs/a-dam-b-10m.json`: Bản Anime đại chiến (B thủ thế bị đẩy văng xa **10.0 m**, sau đó chạy nước rút quay lại bật nhảy đấm văng A).
  - Trên thanh công cụ Web có nút **`</> AI Code`** (kèm 3 kịch bản mẫu + nút **Copy Prompt dạy AI**) và nút **`▶ Thử cảnh A đấm B`** để xem ngay với 1 cú nhấp chuột (hoặc mở URL `?scene=a-dam-b-10cm.json`).

## 2. Hệ thống Đơn vị đo (`mm` · `cm` · `m`) cho mọi Đồ vật & Cấu trúc
- Mọi vật thể trong `PROP_SHAPES`, `buildWorld` (`WORLD_SPECS`: `stairs`, `platform`, `ramp`, `arena`, `alley`, `forest`, `room`, `arch`), Character Studio (`#assetUnit`), và Animation Studio (`#objUnit`) đều có đơn vị đo riêng (`mm`, `cm`, `m`).
- Inspector vị trí & kích thước tự động quy đổi theo đơn vị của vật thể đang chọn; thêm hộp thông số trực tiếp (`Rộng × Cao × Sâu`, `Đáy → sàn`, `Đỉnh`, diện tích đáy) và nút **`⤓ Đặt đáy chạm mặt sàn (0)`**.
- Bảng **📐 Đo lường & Va chạm Cảnh** cho phép xem và đổi đơn vị trực tiếp từng vật thể/cấu trúc.

## 3. Nâng cấp Nhận biết Va chạm & Hiển thị 3D Trực quan
- Khắc phục điểm mù vũ khí đang cầm trên tay: phát hiện chính xác kiếm/gậy của nhân vật A chạm nhân vật B, chạm tường/bàn, chạm sàn, hoặc đọ vũ khí với nhân vật khác qua thuật toán **15-trục SAT (`obbOverlap`)**.
- **Collider đa hộp (`objectColliders`)** cho nội thất & kiến trúc rỗng (`table` gồm mặt bàn + 4 chân bàn, `chair` gồm mặt ghế + lưng tựa + 4 chân, `house`, `tree`) kèm mô hình 3D thật cho `table` và `chair` trong `prop-models.js`.
- **Hiển thị trực tiếp trên khung 3D** (không dính vào video xuất): khung dây kích thước CAD + đường gióng độ cao xuống sàn, quả cầu đỏ tại đúng toạ độ va chạm 3D, vector pháp tuyến đẩy ra và nhãn cảnh báo nổi theo đơn vị đo.
