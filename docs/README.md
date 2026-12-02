# AI Motion Studio v0.38 — Smart Motion

Bản nâng cấp từ meochano2 qua v0.32. Giữ schema JSON v2, các cảnh, model Xbot, retarget, thư viện chuyển động và công cụ xuất của bản gốc.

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

## v0.34 — Motion Lab

Bản này dựa trực tiếp trên v0.32, không chứa GLB anime v0.33. Các tính năng v0.32 vẫn giữ lại.

- **IK phối hợp toàn thân (tab Chỉnh):** bấm 8, kéo cổ tay hoặc cổ chân. Bật hỗ trợ thân, chỉnh mức 0–1; thân trên hỗ trợ tay, root hỗ trợ tầm với tối đa 22 cm mỗi lần kéo so với vị trí đầu thao tác. Tuỳ chọn giữ chân trụ cố gắng đưa cổ chân đang gần mặt đất về vị trí/hướng ban đầu. Bộ giải hinge và giới hạn khớp cũ vẫn hoạt động; các pin thủ công tiếp tục được xử lý bởi bộ khoá cũ. Đây là IK hỗ trợ nhiều khớp, không phải solver vật lý toàn thân hoặc bảo đảm mọi mục tiêu đều tới được. Có thể tắt để quay về IK cũ.
- **Graph Editor (tab Motion Lab):** chọn nhân vật, khớp và X/Y/Z (root có yaw). Đồ thị hiển thị giá trị nội suy theo thời gian thật của kênh, điểm key và playhead. Kéo điểm để sửa thời gian/giá trị, hoặc nhập số, đổi easing, thêm/xoá key. Thời gian bắt theo FPS, không cho vượt key liền kề, giá trị xoay giới hạn theo rig. Dùng nút “Lấy khớp đang chọn” để đồng bộ với viewport. Ctrl+Z hoàn tác.
- **Animation Layers (tab Motion Lab):** chọn nguồn và đoạn thời gian, vùng cơ thể, rồi lấy chuyển động vào layer. Đổi nhân vật đích, thời điểm bắt đầu, weight, fade, override/additive, bật/tắt và thứ tự. Override nội suy từ base đến layer; additive cộng độ chênh so với key đầu của layer. Layer dưới áp dụng sau layer trên. Xem thử trong cửa sổ rig nhẹ mà không thay đổi project; Bake mới ghi vào timeline. Lưu file layer riêng trước khi bake nếu muốn dùng lại. Layer không chứa camera, vật thể, contact track; contact của base vẫn giữ nguyên và có thể ảnh hưởng tư thế sau bake. Chỉ có kênh trong vùng được capture mới xuất hiện trong layer.
- Bake lấy mẫu theo FPS và ghi lại kênh chịu ảnh hưởng (các track khác giữ nguyên); có thể khác nội suy dưới frame giữa các mẫu, và file lớn hơn. Export vẫn dùng schema v2 và dữ liệu FK bình thường. Layer stack không phải NLA chỉnh trực tiếp trong timeline, không được lưu trong project JSON trừ sau khi bake; có nút lưu/mở JSON riêng. Preview là rig nhẹ, không dùng model Xbot.

### Kiểm thử v0.34

```
node --experimental-default-type=module tests/scoped-edit.test.mjs
node --experimental-default-type=module tests/motion-lab.test.mjs
```

Đã chạy cả hai bộ kiểm thử, kiểm tra cú pháp toàn bộ JS/MJS, không có ID HTML trùng. Các test mới kiểm tra capture/mask, blend override/additive, fade, mute, cô lập nhân vật/camera, dữ liệu nguồn không đổi, giới hạn graph, giới hạn root assist, xuất BVH/GLB sau bake. Chưa chạy kiểm thử giao diện WebGL hoặc đánh giá chất lượng IK thực tế do môi trường không phân giải được CDN Three.js; cần thử thao tác kéo tay/chân, preview và graph trên trình duyệt có mạng. Không bổ sung model anime, không chuyển sang WebGPU.

## v0.36 — Props Lab
- 17 mẫu đạo cụ 3D procedural dùng chung hình học giữa rig nhẹ, chế độ 3D và xuất GLB.
- 8 mẫu mới: đại kiếm, kéo đóng, kéo mở, dao bếp bản rộng, cờ lê, tua vít, đèn pin, xẻng.
- Mở tab Thư viện → Đạo cụ; chọn mẫu, chỉnh vị trí / xoay / kích thước, chọn Cầm / thả để gắn vào tay.
- Kéo mở và đóng là hai mẫu tĩnh độc lập, chưa có khớp bản lề. Va chạm vẫn dựa trên hộp bao; các mẫu cũ ngoài danh sách 17 vẫn giữ phương thức xuất GLB cũ.
- Mở `props-showcase.json` để xem các mẫu. Kiểm thử Node: `node tests/props.test.mjs`. Chưa kiểm thử WebGL trực tiếp.

## v0.36 — Quick Equip
Trong Thư viện → Đạo cụ, chọn nhân vật/tay trên menu rồi bấm đạo cụ. Tự gắn điểm cầm và tạo preset ngón tay ở frame đang đứng. Tay đã cầm đạo cụ khác sẽ báo lỗi thay vì chồng vật thể. Chọn Đặt vào cảnh để thêm như cũ. Với vật thể có sẵn, Cầm ngay tự đặt chuôi; tích Giữ vị trí hiện tại để cầm theo cách thủ công cũ. Các điểm cầm là ước lượng trên rig mannequin, chưa mô phỏng va chạm ngón tay hoặc hai vòng kéo.

## v0.37 — Viewport zoom
Lăn chuột lên/xuống hoặc cuộn dọc trackpad để zoom trong mọi chế độ công cụ. Shift+cuộn dịch ngang; Alt+cuộn xoay; vuốt ngang trackpad xoay ngang. Chụm trackpad có hỗ trợ khi trình duyệt gửi wheel Ctrl. Camera xem độc lập với camera quay. Xóa bộ nhận wheel cũ vốn chặn một số chuột trên Mac. Cuộn ở inspector và timeline vẫn giữ chức năng riêng.

## v0.38 — Smart Motion
- Trong Thư viện, gắn đạo cụ vào tay chính như v0.37. Chọn đạo cụ → Chỉnh → Cầm bằng 2 tay (tại frame hiện tại), hoặc Cầm theo đoạn… → Motion Lab → chọn thời gian và Bake cầm hai tay. Khoảng cách tay phụ là điểm dịch dọc theo trục đạo cụ ảo; điều chỉnh dấu và giá trị nếu cần. Solver dùng hinge IK, không di chuyển tay chính và từ chối bake nếu lỗi lòng bàn tay vượt 6 cm ở bất kỳ frame nào. Không tự duy trì constraint trực tiếp khi sửa tay chính sau bake: chạy lại bake. Có Undo. Mở smart-motion-demo.json để xem ví dụ đã bake.
- Motion Lab → Smart Motion: lật tư thế theo đoạn theo mask (không lật đường đi, đạo cụ, hoặc contact); làm mượt giá trị key trung gian, bỏ qua Hold/Strike/Overshoot; tự phát hiện chân trụ trên mặt sàn toàn cảnh từ độ cao và vận tốc, không ghi đè track contact có sẵn. Không phát hiện va chạm tay vào vật thể tùy ý.
- Thêm đường di chuyển: nhập độ dịch X/Z và độ cong ngang, áp dụng offset mượt lên root, giữ offset cuối đoạn. Không sinh bước chân, không tự cân bằng; kiểm tra contact sau khi dùng.
- Góc nhìn nhanh: sáu hướng + Focus, chỉ tác động camera xem.
- Bake theo FPS, tối đa 3600 frame/cảnh. Chỉ sửa kênh mục tiêu, giữ mẫu frame bên ngoài đoạn; nội suy dưới frame có thể đổi và file có thể lớn hơn. Không thêm schema, model anime, solver vật lý, multi-select hoặc Quad View.
- Kiểm thử: chạy `node --experimental-default-type=module tests/smart-motion.test.mjs` và các test cũ. Tất cả sáu bộ test đạt, bao gồm bảy scene cũ và xuất GLB/BVH. Chưa chạy WebGL/DOM đầu-cuối vì CDN không phân giải được.
