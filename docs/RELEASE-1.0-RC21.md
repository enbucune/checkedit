# RC21 — Performance, Multi-Scale Rigging & Live IK Polish

## Điểm nâng cấp chính so với RC20.4

1. **Tối ưu lõi động học `core.js` & `body-proportions.js` (nhanh hơn ~2.2× – 3.2×)**
   - Loại bỏ hoàn toàn `JSON.stringify(track.keys)` và `.split('.')` mỗi frame trong `presetChannels` / `evalLocal`.
   - Bỏ qua lượng giác & nhân quaternion dư thừa cho các khớp đứng yên `(0,0,0)` trong `fk()`, dùng bảng chỉ mục cha `PARENT_OF` `O(1)` và cache `rigBodyOffsets` theo `WeakMap` (vẫn phát hiện chỉnh sửa trực tiếp trên object).
   - Viết lại `segDist` / `limbHit` dạng vô hướng không cấp phát mảng tạm (giảm ~1.800 mảng rác cho mỗi lần kiểm tra va chạm giữa 2 nhân vật).
   - Kết quả đo thực tế trên cảnh `song-dau.json` (Node v24):
     - `20.000` lượt `evalLocal + fk`: `928.7 ms` → **`433.0 ms`** (nhanh hơn **2.15×**)
     - `50` lượt `checkMotion` toàn cảnh: `15.571,6 ms` → **`6.644,2 ms`** (nhanh hơn **2.34×**)
     - Toàn bộ bộ kiểm thử tự động: `8.800 ms` → **`~2.720 ms`** (nhanh hơn **3.23×**)

2. **Co giãn nhân vật & Đổi màu `O(1)` (0 clone mesh, 0 CPU-skin lại trên từng frame)**
   - Tách `bodyScale` và `color` ra khỏi `rigKey(spec)`; bổ sung `scaleRig(rig, bodyScale)` và `tintRig(rig, spec)` cập nhật tức thì trên `SkinnedMesh` đang có.
   - Bổ sung `geomBoundsCache` (`WeakMap` theo geometry gốc) trong `3d/retarget.js` để khi kéo 13 thanh trượt tỷ lệ cơ thể không phải chạy lại `Box3.setFromObject(model, true)` quét đỉnh trên CPU mỗi khung hình.

3. **Chuẩn hoá toán đa tỷ lệ (`0.05×` – `20×`) cho Kiểm tra chuyển động & Smart Motion**
   - `checkMotion` (`FOOT_SLIDE`, `FOOT_LOCK_STRETCH`, `AIRBORNE`, `FOOT_SCUFF`, `GROUND_PENETRATION`, `ACTOR_OVERLAP`) nay co giãn theo `ankleHeight(l)` và `bodyScale` thật của từng nhân vật thay vì hằng số `ANKLE_HEIGHT` cố định.
   - `autoContacts`, `twoHandGrip` (`smart-motion.js`) và `balanceInfo` (`production.js`) tự thích ứng chính xác với cả `bodyScale` lẫn tỷ lệ `foot` / `hand`.

4. **Sửa lỗi & nâng cấp trải nghiệm IK + Character Studio**
   - **IK chính xác (`Animation Studio`)**: Kéo thanh trượt `Đích / Pole / Hướng` hiển thị **xem trước trực tiếp trên nhân vật 3D** ngay trong lúc kéo; chỉnh `Hướng bàn tay/chân XYZ` tự động gỡ ô `Giữ hướng bàn tay/chân` để không còn bị giật ngược về góc cũ.
   - **Character Studio**:
     - Sửa triệt để lỗi 4 chấm cam `IK thử dáng` lơ lửng khi chuyển sang tab **Bối cảnh / Phụ kiện**.
     - Nút **Dáng nghỉ** trả về tư thế đứng thẳng tức thì không nạp lại model; truyền đủ góc xoay vào `applyPose` để chia xoắn khuỷu tay (`forearmQ`) đồng nhất với Animation Studio.
     - Mở rộng **IK thử dáng**: ngoài cổ tay/cổ chân (chấm cam), nay kéo được thêm **khuỷu tay, đầu gối, đầu và ngực** (chấm xanh dương).
     - Thêm huy hiệu **chiều cao thực tế (`≈ cm`)** cập nhật trực tiếp và thanh **5 Preset tỷ lệ cơ thể 1-chạm** (`Chuẩn 100%`, `Heroic`, `Anime`, `Chibi`, `Đô con`).

5. **Đồng bộ đồ thị ES Module, Three.js `0.180.0` & Previs Studio `v0.3.0`**
   - Tập trung toàn bộ 47 module vào `<script type="importmap">` với phiên bản `1.0.0-rc.21`, xoá sạch đuôi `?v=` phân mảnh trong từng file `.js` (không còn tình trạng tải đúp `library.js` hay lệch instance giữa các module).
   - Đồng bộ `three@0.180.0` giữa `index.html` và `index-webgpu.html`.
   - Nâng cấp `Previs Studio` ở thư mục gốc (`v0.3.0`): mặc định đọc thẳng `./docs`, đồng bộ chuẩn xương Xbot RC20+, `bodyScale`, `bodyProportions` và `stretchSegments`.
