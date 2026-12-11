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

## RC21.1 — Camera Studio mượt, đổi Studio không bị kẹt, đo chạm giữa nhân vật

1. **Đổi Studio không còn "bấm không ăn"**: khi còn góc máy / tư thế chưa lưu key, bấm tab Studio khác sẽ hiện hộp hỏi *Lưu key rồi chuyển · Bỏ chỉnh sửa rồi chuyển · Ở lại* (trước đây bị chặn và lời nhắc nằm ở Studio đang ẩn). Lỗi chuyển Studio cũng hiện trên thanh trạng thái phía trên.
2. **Ống kính nhẹ khi chỉnh, đủ khi ghi** (bảng 🎞 Ống kính → *Xem trước*):
   - *Nhẹ · chi tiết khi dừng tay* (mặc định): đang kéo/tua/phát vẽ cảnh thường; dừng tay 0,25 s mới vẽ xoá phông.
   - *Chỉ khi ghi / xuất video* · *Luôn đầy đủ (nặng)*.
   - Mờ chuyển động (n lần dựng cảnh) chỉ vẽ khi ghi/xuất video hoặc chọn *Luôn đầy đủ*.
   - Xoá phông chạy **một lượt** trên ảnh đã trộn thay vì lặp cho từng mẫu mờ chuyển động.
   - Thêm hàng nút **Tiêu cự 14–135 mm** ngay trong bảng ống kính; ống góc rộng (<40 mm) có ghi chú vì sao gần như không xoá phông.
   - Đo trên M1, Camera Studio đang nhìn qua camera quay: tua timeline 56 ms/khung → 17 ms/khung.
3. **Đo chạm giữa nhân vật (`contact.js`)**:
   - Mỗi thân gồm các khối: đầu (tới đỉnh), cổ, ngực, bụng, hông, bắp tay, cẳng tay, **nắm tay**, ngón tay, đùi, cẳng chân, bàn chân. Các khối co giãn theo `bodyScale`, đầu theo tỷ lệ đầu.
   - `gap` = khoảng cách bề mặt (m). `gap ≤ 1 cm` = **chạm** (0.00 và 0.01 đều tính), `gap < 0` = xuyên (độ sâu). Ngưỡng chỉnh được.
   - `contactsAt(p,t)`, `partGap(p,t,'A','R_hand','B','head')`, `contactReport(p)` → sự kiện từng cặp bộ phận (thời điểm chạm đầu tiên được chia đôi tới ~1 ms, tốc độ va chạm m/s, có nằm trong `intendedContacts` không) + `hits` gộp theo lần chạm.
   - CLI cho AI: `node ams-cli.mjs contacts cảnh.json [ngưỡng_cm] [out.json]`.
   - Animation Studio → thẻ **Tiếp xúc giữa nhân vật**: ai đang chạm ai tại khung hiện tại, nút *Quét chạm cả cảnh* (bấm từng lần chạm để tua tới).
4. Phiên bản module `?v=1.0.0-rc.21.1` để trình duyệt bỏ file cũ trong cache.

## RC21.2 — Dàn đòn bằng code: `hit`, `evade`, `expect` cho AI

AI không xem được video, nên đòn đánh giờ được dựng và kiểm chứng hoàn toàn bằng số (xem `agent-guide.md` mục 7).

1. **`hit`** (đòn trúng có kiểm chứng): một lệnh thay cho `motion` + `face` + `reach` + `allowContact`.
   - Đặt `punch`/`kick` sao cho đỉnh đòn rơi đúng frame `at`; đá ngang tự xoay hông ±90° về phía đối thủ.
   - IK tay/chân vào bộ phận (`part`) của đối thủ, tự tìm điểm dừng để **không lún quá 4 mm ở bất kỳ thời điểm nào, kể cả giữa hai frame**, và chạm phải **thấy được ở frame trúng** (khe ≤ 1 cm).
   - Tự tăng thời gian giữ để đòn gốc không kéo tay/chân lún vào người sau cú chạm.
   - Không trúng thì nói rõ vì sao và sửa thế nào: *"không với tới đầu: còn thiếu 2.9 cm → cho B đứng gần thêm khoảng 0.06 m"*, *"nắm tay trái của A chặn đường … → đánh vào L_hand hoặc để A né"*.
2. **`evade`** (né có kiểm chứng): thử hướng né, độ xa 0,1–0,4 m, né sớm 0–0,1 s; chọn cú né nhỏ nhất mà mọi bộ phận hai người cách nhau ≥ 2 cm. Trả `wouldHit` để chứng minh nếu đứng yên thì trúng.
3. **`expect`** (kiểm tra): `none` = không chạm suốt đoạn; `touch` = có frame thật thấy chạm và không lún quá 5 mm. Báo riêng trường hợp chỉ chạm giữa hai frame.
4. `ams-cli build` in ✔/✖ cho từng `hit`/`evade`/`expect` và thoát mã 1 nếu có cái không đạt.
5. Sửa lỗi phát hiện khi dựng cảnh thử:
   - `side:'left'`/`'right'` trước đây âm thầm bị hiểu là "lật" → né sai hướng. Giờ nhận `L/R`, `left/right`, `trái/phải`; ghi sai thì báo lỗi.
   - `approach` bỏ qua quãng đi dưới 15 cm và `walk` không đi được dưới 20 cm → giờ nhích chính xác từ 3–4 cm.
   - IK (`reach`) có thể chọn bộ góc Euler tương đương nhưng xa tư thế hiện tại, làm hông quay ~200° trong một frame khi đá tầm gần → nay luôn chọn bộ góc gần nhất (trong giới hạn khớp).
6. `contact.js` thêm `gapBetween(p,t,a,b,{partsA,partsB})` và `partCenter(p,t,actor,part)`.
7. Phiên bản module `?v=1.0.0-rc.21.2`.
8. (sau cảnh thử 2) `expect` kiểu `touch` kiểm độ lún trên **mọi** bộ phận, không chỉ `partsA`/`partsB`: bắt được trường hợp nạn nhân lùi/ngã quá sớm làm tay vung vào nắm tay/bàn chân đang giữ. Hướng dẫn thêm bẫy này và bẫy hai người cùng `approach` một lúc.
9. Phiên bản module `?v=1.0.0-rc.21.3` (bỏ `choreo.js` cũ trong cache).

## RC21.4 — Bộ kiếm mới: lưỡi đúng hướng, chém dừng đúng lúc chạm, đỡ kiếm bằng kiếm

1. **Tư thế kiếm mới** (giữ nguyên `sword_ready` / `sword_raise` / `swing_sword` cho cảnh cũ): `sword_guard`, `sword_high`, `sword_strike`, `sword_parry`. Góc vặn cẳng tay và cổ tay được dò bằng số để lưỡi chỉ đúng hướng của tư thế (lệch ≤ 15°; bộ cũ luôn để lưỡi nằm ngang sang trái). Tay trái nắm hờ bên hông để không chắn đường mũi kiếm đối phương.
2. **Động tác mới:** `sword_slash` (giơ → chém dọc → kiếm bật lên → lùi chân về thế thủ; đỉnh 0.55 s) và `sword_parry` (đỉnh 0.14 s).
3. **`hit` với kiếm** (tay đang `equip`): mặc định `sword_slash`, không dùng IK (IK đẩy *bàn tay* vào mục tiêu làm lưỡi đâm xuyên người). Nhát chém giữ nhịp và dừng đúng lúc lưỡi chạm `part` (lún ≤ 4 mm), giữ 0.15 s rồi thu kiếm. Bộ phận khác chặn đường thì tự thử xoay người ±8–30°, sau đó quay lại đối diện. `part` có thể là `prop:<i>` = đỡ kiếm bằng kiếm. Pha thu kiếm được kiểm riêng và báo rõ nếu va vào động tác kế tiếp của đối phương.
4. **`approach` và `evade` giữ tay khi đang cầm vũ khí**: không còn buông kiếm khi đi hay kéo kiếm về thế đấm bốc khi né (`keepArms` để bật/tắt). `applyMotion(…,{skip:[khớp]})` bỏ qua các khớp được liệt kê.
5. `equip` (lệnh SDK) và kiếm là bộ phận `prop:<i>` trong `contact.js` (`propCapsule`, `heldProps`, `partLabel`).
6. Hướng dẫn AI: mục 7.5 "Đánh kiếm", bảng tầm chém đã đo, lệnh `equip`.

7. Phiên bản module `?v=1.0.0-rc.21.4`.

## RC21.5 — Trúng đòn là lùi đúng số cm: `hit {push}`

1. **`hit` thêm `push` (mét, ≤ 0.5)**: đòn trúng thì người bị đánh lùi ĐÚNG `push` theo hướng người đánh → người bị đánh, bắt đầu đúng frame trúng. Không mô phỏng vật lý: thân lùi trong 0.1 + 0.8·push s (ease-out), ngực/đầu bật ra sau rồi hồi trong 0.45 s, chân sau rồi chân trước bước lùi đúng `push` (push > 0.25 m thì chân trước nhấc sớm để không bị kéo căng). Mọi việc người bị đánh làm sau đó dời theo.
2. Kết quả `push` là số đo lại: `hips/L/R.along` (m), `side` (lệch ngang), `settle`, `minAnkleY`, `gapAfter`, `warnings`. Đã đo 5–50 cm, ở góc chéo: hông và hai bàn chân đúng tới 0.1 mm, 0 cảnh báo.
3. Hướng dẫn AI: dòng `hit`, bước 7 của quy trình 7.1, và luật nhịp đá ngang (`at` ≥ 0.9 s sau khi `approach` xong).
4. Test mới cho `push` (91 test qua).

5. Phiên bản module `?v=1.0.0-rc.21.5`.

## RC21.6 — Đơn vị đo mm / cm / m cho từng vật thể

Ý tưởng lấy từ bản thử RC22 của Gemini, viết lại gọn trên RC21.5 (không kéo theo các phần làm lùi code).

1. **Mỗi vật thể có `unit` (`mm` / `cm` / `m`)**: chỉ là đơn vị hiển thị và nhập số. `position`/`size` trong JSON vẫn là mét, nên cảnh cũ mở ra không đổi gì. Bỏ trống thì tự chọn: bối cảnh hoặc vật ≥ 2 m → m, điện thoại → mm, còn lại → cm. Kho đạo cụ (`PROP_SHAPES`) có `unit` cho từng món; `buildWorld` tạo cấu trúc theo m; nhân bản giữ đơn vị; `validate` báo lỗi nếu `unit` khác mm/cm/m.
2. **Animation Studio**: thẻ Vật thể có ô **Đơn vị đo**; ô số và thanh kéo của Vị trí / Kích thước hiện và nhận số theo đơn vị đó (dải thanh, bước cuộn chuột, số lẻ đổi theo). Khung số đo trực tiếp: kích thước, **đáy cách sàn**, đỉnh — chạy theo khi kéo vật. Nút trong kho đạo cụ ghi kích thước (vd. "Điện thoại 75×155×9 mm").
3. **Character Studio**: tài nguyên bối cảnh / phụ kiện có ô Đơn vị đo; đổi đơn vị thì số tự quy đổi, kích thước thật giữ nguyên; danh sách ghi kích thước.
4. `metric.js`: `UNITS`, `UNIT_META`, `objectUnit`, `metersToUnit`, `unitToMeters`, `formatScalar`, `formatDimensions`, `objectMetrics`; `metricScene` có thêm `objects`. Lệnh `object` nhận `shape`, `unit`, `terrain`.
5. Sửa lỗi lộ ra nhờ đơn vị mm: thêm đạo cụ vào cảnh từng làm tròn độ cao tới 1 mm nên vật mỏng chìm 0.5 mm xuống sàn; giờ đặt đúng đáy chạm sàn.
6. Test mới `tests/units.test.mjs` (92 test qua).

7. Phiên bản module `?v=1.0.0-rc.21.6`.

## RC21.7 — Bàn ghế va chạm theo đúng hình dạng

Ý tưởng từ bản thử RC22 của Gemini, viết lại trên RC21.6.

1. **Bàn và ghế có mô hình 3D thật và va chạm theo từng khối** (`PROP_PARTS` trong `prop-models.js`): bàn = mặt bàn 4 cm + 4 chân 6 cm; ghế = mặt ghế cao 45 cm + lưng tựa phía −Z + 4 chân. Cùng một danh sách khối dựng hình 3D và đo va chạm, nên thấy gì thì chạm nấy. Xoay / co giãn vật thì các khối đi theo.
2. **Đo trước / sau** (`collisionAt`):

   | Tình huống | Trước (khối đặc) | Sau |
   |---|---|---|
   | Ngồi lên ghế | lún 33.6 cm | không chạm; đùi cách mặt ghế 2.4 cm, lưng cách tựa 3.6 cm |
   | Mũi chân dưới gầm bàn | lún 5.0 cm | không chạm |
   | Đấm vào mặt bàn | 4.7 cm | 4.7 cm, ghi rõ "mặt bàn" |

3. Kết quả va chạm vật thể có thêm `part` (tên khối bị chạm); bảng "Quét va chạm" hiện kèm, vd. "Bàn (chân bàn)". `objectBoxes(o, tf)` trong `motion-polish.js`.
4. Xuất GLB có mô hình bàn ghế mới.
5. Test mới `tests/furniture.test.mjs` (95 test qua).
6. Lộ ra (chưa sửa): động tác `sit_down` hạ hông thẳng xuống, không lùi về sau, nên lúc còn đứng ống chân nằm trong mặt ghế 7–8 cm (0–1.3 s).

7. Phiên bản module `?v=1.0.0-rc.21.7`.

## RC21.8 — Sửa `sit_down` / `stand_up`

1. **Chân đứng yên, hông lùi về ghế.** Mỗi tư thế khoá trong động tác được tính gốc cơ thể lùi / hạ đúng bằng mức cần để hai cổ chân nằm nguyên chỗ cũ (`ctx.plant(pose)` trong `applyMotion`), thay vì hạ thẳng hông xuống.
2. **Đo trước / sau** (người ở gốc, quay +Z, ghế chuẩn cao 45 cm):

   | Đo | Trước | Sau |
   |---|---|---|
   | Cổ chân trượt khi ngồi / đứng | 44 cm (lúc nhả khoá chân) | 0.00 cm |
   | Hông lùi về sau | 0 cm | 23.9 cm |
   | Khe hông / đùi – mặt ghế khi ngồi | 4.5 cm (lơ lửng) | 0.75 cm |
   | Ống chân trong mặt ghế lúc còn đứng | 7–8 cm | không chạm |
   | Hông sau `stand_up` | 0.61 m (không đứng dậy được) | 1.034 m (bằng lúc đầu) |
   | Cẳng tay chạm mặt ghế lúc đứng dậy | 5.4 cm | không chạm (tay đưa ra trước) |

3. Tư thế ngồi: hông không dạng (giữ đúng khoảng cách hai bàn chân, trước bị toè 3 cm), gối 112°, cổ chân −24° (bàn chân phẳng).
4. **Đặt ghế:** tâm ghế cách gốc người đang đứng **0.35 m về phía sau** (an toàn 0.31–0.40 m), cùng hướng với người. Test mới trong `tests/furniture.test.mjs` (người quay 90°, đo từng khung: không trượt, không lún, khe < 1 cm, đứng lại đủ cao; 96 test qua).

5. Phiên bản module `?v=1.0.0-rc.21.8`.

## RC21.9 — Tự gắn xương cho model ngoài · giao diện gọn

1. **Tự gắn xương (`3d/auto-rig.js`).** Character Studio → "＋ Nhập model (GLB · FBX · OBJ)". Model đã có xương Mixamo dùng ngay như trước. Model **chưa có xương**, hoặc có xương nhưng không phải Mixamo, được gắn khung xương Mixamo của Xbot:
   - Thân co giãn theo chiều cao model; tay đo riêng góc và tầm với nên nhận được cả **T-pose lẫn A-pose** (thử: tay chéo 40° → đo được 33°, tính từ khớp vai).
   - Trọng số skin: 4 xương gần nhất theo khoảng cách tới đoạn xương, phạt khi khác bên trái/phải để hai chân không dính nhau.
   - Chỉ lưu file gốc; xương được gắn lại khi nạp (tất định).
   - Yêu cầu: model đứng thẳng, trục Y hướng lên, mặt nhìn +Z. Chưa có công cụ chỉnh tay vị trí khớp.
2. **Nút "🦴 Hiện xương"** trên viewport Character Studio; tự bật sau khi gắn xương xong.
3. **Giao diện gọn (`tidy-ui.js`, `tidy.css`)**, chỉ ghi đè, giữ nguyên id và sự kiện:
   - Thanh công cụ viewport còn 1 hàng; Tham chiếu, Khoá khớp, Kích thước vào menu "⋯"; trục X/Y/Z chỉ hiện khi đang xoay / di chuyển / co giãn; ẩn các nhóm nút rỗng.
   - 9 nút góc nhìn (4 góc, Toàn màn hình, Trên/Trái/…) thu vào một nút "◫ Góc nhìn".
   - Dòng hướng dẫn chuột ẩn sau nút "?"; chú thích chế độ ở thanh studio chuyển thành tooltip.
   - Timeline: công cụ vùng chọn (Sao chép vùng, Co giãn, Xoá vùng, Lưu chuyển động) chỉ hiện khi đã chọn vùng.
4. Test mới trong `tests/character-models.test.mjs` (97 test qua). Phiên bản module `?v=1.0.0-rc.21.9`.

## RC21.10 — Lệnh là giao dịch · bảng tiếp xúc theo cặp

Hai ý học từ [wrong-nebula/forma](https://github.com/wrong-nebula/forma) (chỉ học cách làm, không lấy code; forma dùng GPL-3.0).

1. **Lệnh hỏng tự quay về.** `runCommands` chụp lại dự án trước mỗi lệnh. Lệnh lỗi giữa chừng thì dự án trở về đúng như trước lệnh đó (`rolledBack: true`), các lệnh sau vẫn chạy. Trước đây lệnh lỗi có thể để lại phần đã sửa dở.
2. **Chế độ strict** (`runCommands(p, cmds, {strict:true})`, CLI `build … --strict`): lệnh chạy được nhưng làm `fullReport` có thêm lỗi hoặc cảnh báo cũng bị hoàn tác, kèm `newErrors`. `{strict:'errors'}` chỉ chặn lỗi. Chậm hơn khoảng 0,2 s mỗi lệnh. Thử: cho A đi 2,5 m vào B → bản thường để lại 2 cảnh báo xuyên người, bản strict hoàn tác lệnh đó và dự án còn 0 lỗi, 0 cảnh báo.
3. **Bảng tiếp xúc theo cặp** (`contactGraph(p)` trong `contact.js`, CLI `graph <project.json> [nearCm] [out.json]`): mỗi cặp nhân vật được chia thành các đoạn thời gian INTERSECTING (xuyên > 1 cm) / CONTACT (khe ≤ 1 cm) / NEAR_GAP (khe ≤ 5 cm) / DISJOINT, mỗi đoạn có khe nhỏ nhất, bộ phận và cờ có chủ đích. Cặp chỉ có DISJOINT gộp thành một dòng. CLI thoát mã 1 khi có đoạn xuyên ngoài ý đồ. Trên `song-dau.json` (21,7 s) mất khoảng 0,4 s và chỉ ra một đoạn chạm ngoài ý đồ lúc 8,5 s, ngay trước vùng `allowContact` (8,517 s).
4. `agent-guide.md` mục 2 hướng dẫn dùng `--strict` và `graph`. Test mới trong `tests/contact.test.mjs` (98 test qua). Phiên bản module `?v=1.0.0-rc.21.10`.

## RC21.11 — Chỉnh xương bằng tay · trang phục & trang sức tự nhập

1. **"✋ Chỉnh xương"** (Character Studio, chỉ với model đã nhập):
   - Kéo các chấm khớp trên viewport; khớp di chuyển trên mặt phẳng hướng về camera, xoay camera để kéo theo chiều sâu.
   - "Đối xứng trái/phải" kéo luôn khớp bên kia; khớp giữa thân bị khoá vào trục giữa.
   - **Áp dụng**: lưu khớp cùng model (IndexedDB) rồi gắn lại trọng số skin theo khớp mới. Mọi nhân vật dùng model đó ở cả ba studio được dựng lại.
   - **Về tự động**: xoá khớp đã kéo. **Huỷ**: bỏ thay đổi chưa lưu.
   - Model đã có xương Mixamo cũng chỉnh được; khi đó xương được gắn lại tự động trước.
2. **Trang phục & trang sức** (`3d/accessories.js`, mục mới dưới "Model 3D"). Nhập file GLB / FBX / OBJ, lưu riêng trong kho `accessories`. Mỗi phụ kiện có một trong hai chế độ:
   - **Bám theo da** (áo, quần, váy): mỗi đỉnh lấy trọng số của đỉnh cơ thể gần nhất nên co giãn theo thân và tay. Phụ kiện đã có xương Mixamo thì ghép xương theo tên.
   - **Gắn xương** (vòng cổ, nhẫn, mũ, kính, vũ khí): gắn vào một xương (đầu, cổ, ngực, cổ tay, ngón tay, …), tự căn giữa và tự co giãn theo kích thước.
   - Mỗi phụ kiện chỉnh được dời (cm), xoay (độ), tỉ lệ; có thể ẩn hoặc bỏ. Màu Xbot không nhuộm phụ kiện.
3. Dự án lưu `characters[].accessories` (`assetId`, `mode`, `bone`, `pos`, `rot`, `scale`, `hidden`), được kiểm tra trong `validate`. File phụ kiện nằm trong trình duyệt như model: mở dự án trên máy khác thì phải nhập lại.
4. Đã thử trên trình duyệt:
   - Model A-pose với áo bám da: tay áo đi theo tay khi kéo IK.
   - Vòng cổ gắn xương cổ.
   - Kéo khớp tay có đối xứng → Áp dụng → lưu 22 khớp; Về tự động thì xoá khớp.
   - Animation Studio hiện đúng phụ kiện sau "Lưu thay đổi". Console không có lỗi.
5. Test mới trong `tests/character-models.test.mjs` (99 test qua). Phiên bản module `?v=1.0.0-rc.21.11`.

## RC21.11.1 — Sửa chỉnh xương không lưu được · Bối cảnh / Phụ kiện từ file 3D

1. **Chỉnh xương không còn bị kẹt.**
   - Lỗi cũ: đang kéo khớp mà bấm "Lưu thay đổi" thì app báo đã lưu nhưng khớp không được lưu; model mới vẽ chồng lên bóng mờ và các chấm khớp nên trông rối; các nút IK bị khoá cho tới khi bấm Áp dụng / Huỷ.
   - Bây giờ: "Lưu thay đổi" và chuyển sang Animation / Camera Studio đều **tự áp dụng** khớp đang kéo rồi thoát chế độ chỉnh. Đổi nhân vật, đổi model hay sang mục Bối cảnh / Phụ kiện thì thoát chế độ chỉnh (huỷ phần chưa áp dụng).
   - Thanh chỉnh xương chuyển lên trên cùng, thay chỗ thanh IK, và camera khung lại nên không còn che khớp chân.
2. **"＋ Nhập file 3D"** trong mục Bối cảnh và Phụ kiện (GLB · FBX · OBJ, tối đa 150 MB):
   - Tạo tài nguyên có hình dạng "📦 File 3D". Kích thước lấy theo hộp bao của model; model lớn hơn 50 đơn vị được hiểu là tính bằng cm. Sửa lại được ở ô Rộng / Cao / Sâu.
   - Đặt vào cảnh bằng "＋ Thêm tài nguyên vào cảnh" trong Animation Studio. Model giữ nguyên material và texture trong khung 3D; chọn, kéo, va chạm theo hộp như vật thể khác.
   - Vật thể lưu `shape:'model'` và `modelAsset` trong dự án. File 3D nằm trong trình duyệt (kho `accessories`, id `obj:`), tự nạp lại khi mở dự án.
3. Đã thử trên trình duyệt:
   - Model 961 nghìn đỉnh: kéo khớp → đổi studio → 22 khớp được lưu; bấm "Lưu thay đổi" khi đang chỉnh → áp dụng và thoát đúng.
   - Nhập đèn cây OBJ (tính bằng cm) → 0,6×1,5×0,6 m → đặt vào cảnh, hiện đúng hình. Nạp lại dự án → model tự hiện lại. Console không có lỗi.
4. Test mới (100 test qua). Phiên bản module `?v=1.0.0-rc.21.12`.

## RC21.11.2 — Nhân vật đã lưu không còn bị mất khi mở lại app

- **Lỗi:** nhập model cho nhân vật rồi bấm "Lưu thay đổi" thì có lưu, nhưng mở lại trang thì app luôn nạp cảnh mẫu (`project.json`) và ghi đè lên bản tự lưu. Nhân vật trong cảnh quay về Xbot, nhân vật đã lưu nằm riêng trong kho.
- **Sửa:** mở app thì nạp lại cảnh tự lưu, nếu có. Bản tự lưu hỏng hoặc chưa có thì mới mở cảnh mẫu. Muốn quay về cảnh mẫu thì bấm nút **"Cảnh mẫu"** cạnh "Khôi phục"; bấm Ctrl+Z để hoàn tác.
- **Đã thử:** nhập model 961 nghìn đỉnh cho A → Lưu → tải lại trang → A vẫn dùng model đó ở Character Studio và Animation Studio. Console không có lỗi.
- 101 test qua. Phiên bản module `?v=1.0.0-rc.21.13`.

## RC21.12 — Gói kho (.zip) để cất lên Google Drive

Cột **Kho tài nguyên** có thêm hai nút:

- **⬇ Xuất kho**: tải về một file `ai-studio-kho-YYYYMMDD-HHMM.zip`, gồm:
  - nhân vật trong kho, bối cảnh, phụ kiện, thư viện chuyển động;
  - cảnh đang làm;
  - mọi file 3D đã nhập: model nhân vật kèm khớp đã chỉnh, trang phục, trang sức, file 3D của bối cảnh và phụ kiện.
  - Cất file này vào thư mục Google Drive **ai studio**.
- **⬆ Nhập kho**: chọn file .zip đó, ở máy nào cũng được.
  - Thứ có cùng id thì bản trong gói thắng; thứ khác trong trình duyệt giữ nguyên. Thư viện chuyển động chỉ được nạp khi trình duyệt chưa có.
  - App hỏi có thay cảnh đang làm bằng cảnh trong gói không, rồi tự tải lại trang.

Định dạng gói:
- `manifest.json` và các file gốc trong `models/` và `files/`. Zip không nén vì GLB đã nén sẵn.
- Khi nhập vẫn đọc được zip nén deflate, phòng khi file bị nén lại.
- Module mới: `studio-pack.js`, `zip-read.js`.

Đã thử trên trình duyệt:
- Model 84 MB cho A và một file 3D bối cảnh → Xuất kho → được file 81 MB.
- Xoá sạch kho trong trình duyệt → Nhập kho → nhân vật, model, file 3D và cảnh về đủ; A vẫn dùng model đã nhập. Console không có lỗi.

102 test qua. Phiên bản module `?v=1.0.0-rc.21.14`.

## RC21.12.1 — Nhân vật tự lưu · không còn model trùng · "＋ Nhân vật" trong Animation Studio

1. **Tự lưu vào kho.** Nhập model, đổi model, chỉnh xương (Áp dụng) hoặc thêm / sửa áo, trang sức thì nhân vật được lưu ngay. Trước đây phải kéo xuống cuối cột phải bấm "Lưu thay đổi", nên rất dễ mất: kho vẫn ghi Xbot trong khi màn hình đã hiện model mới.
2. **Không còn model trùng.**
   - Nhập lại cùng một file (cùng tên, dung lượng, SHA-256) thì dùng lại bản cũ, áp dụng cho model nhân vật, phụ kiện và file 3D.
   - Lần đầu mở kho, các bản trùng đã lỡ nhập được gộp lại; nhân vật đang dùng bản nào vẫn giữ model, khớp đã chỉnh được ưu tiên giữ.
3. **Nút "＋ Nhân vật"** trên thanh công cụ Animation Studio, cạnh "＋ Vật thể": liệt kê nhân vật trong kho (đánh dấu nhân vật đã có trong cảnh), bấm để đưa vào cảnh. Trước đây ô chọn nằm trong mục "Công cụ nhanh" đang thu gọn.
4. **Đã thử:**
   - Tạo 3 bản trùng → mở lại → còn 1 bản, Nhân vật 3 vẫn đúng model.
   - Tạo nhân vật mới → nhập lại cùng file (không sinh bản mới, tự lưu) → chỉnh xương → Animation Studio → "＋ Nhân vật" → nhân vật có trong cảnh với đúng model.
5. Test mới kiểm tra cú pháp mọi module trình duyệt. 103 test qua. Phiên bản module `?v=1.0.0-rc.21.15`.

## RC21.12.2 — Model nhập vào giữ đúng hình dáng gốc

- **Lỗi:** ở phần nhân vật và trong cảnh, model nhập vào khác với bản trong "Chỉnh xương". Lúc dựng rig, app dời từng khớp (vai, khuỷu, cổ tay, hông, gối, cổ chân, cột sống) về đúng vị trí khung xương Xbot nên lưới bị bóp méo.
- **Sửa:**
  - Model nhập vào (kể cả model có sẵn xương Mixamo) chỉ được co giãn **đều** để chân dài bằng chân chuẩn, không dời khớp nào. Hình dáng giống hệt bản gốc; xương sai chỗ nào thì sửa bằng "✋ Chỉnh xương".
  - Tay chỉ xoay theo động tác (FK), không bị kéo IK tới cổ tay chuẩn, tránh gập khuỷu sai khi tay dài / ngắn khác Xbot. Chân vẫn dùng IK để bám sàn.
  - Xbot không đổi gì.
- **Đánh đổi:** với model nhập vào, các thanh tỉ lệ cơ thể (tay, chân, thân…) không còn bóp hình nữa, chỉ còn "Scale tổng thể". Tay của model nhập vào có thể lệch vài cm so với điểm chạm tính trên khung chuẩn.
- 103 test qua. Phiên bản module `?v=1.0.0-rc.21.16`.

## RC21.12.3 — Xoá nhân vật khỏi cảnh trong Animation Studio

- Nút **"👥 Nhân vật"** (trước là "＋ Nhân vật") trên thanh công cụ Animation Studio giờ có hai phần:
  - **Trong cảnh:** mỗi nhân vật có nút 🗑 để xoá khỏi cảnh, có hỏi lại trước khi xoá.
  - **Thêm từ kho:** như trước.
- Xoá thì bỏ luôn keyframe, khoá khớp, khoá tay trỏ tới nhân vật đó, IK key, khoá thủ công và điểm chạm có chủ đích có nhân vật đó (`removeCharacter` trong `library.js`).
- Ctrl+Z để hoàn tác. Nhân vật vẫn còn trong kho ở Character Studio. Cảnh phải còn ít nhất 1 nhân vật.
- Đã thử: xoá B → cảnh còn A, 45 track của B bị bỏ; Ctrl+Z → B quay lại đủ 45 track.
- 104 test qua. Phiên bản module `?v=1.0.0-rc.21.17`.

## RC21.13 — Xương cho phụ kiện và vật thể (bản Gemini)

- **Phụ kiện nhân vật có xương riêng:**
  - Trong "Trang phục & trang sức" có 7 phụ kiện mẫu sẵn xương: bông tai giọt ngọc, bông tai vòng, mũ vành rộng, mũ tai thỏ (2 tai độc lập), dây chuyền, vương miện, áo choàng ngắn.
  - Phụ kiện gắn xương (kể cả file tự nhập) có thể **🦴 Tạo xương**: chọn số đốt (1–6) và hướng chuỗi (thả xuống, hướng lên, ra sau, ra trước, dọc trục, hai nhánh đối xứng, 1 khớp tại tâm), rồi **✋ Chỉnh khớp** để kéo lại vị trí.
  - File GLB/FBX phụ kiện có sẵn xương riêng (không phải Mixamo toàn thân, tối đa 24 đốt) thì tự lấy xương đó.
  - Có thêm ô chọn vị trí nhanh: mũ, bông tai trái/phải, kính, dây chuyền, cài áo, áo choàng, vòng tay, nhẫn, đai lưng.
- **Vật thể trong kho có xương:** ở Character Studio → Phụ kiện, mục "Xương đồ vật" tạo chuỗi xương giống trên (ví dụ kiếm, gậy, quạt). Tạo xong là tự lưu vào kho.
- **Animation Studio:** đốt xương phụ kiện (`acc:<uid>:<đốt>`) và đốt xương vật thể hiện trong ô chọn khớp; xoay, đặt keyframe, kéo IK như khớp thường. Lưới bị uốn theo xương. Gốc phụ kiện còn có kênh dời (px/py/pz) và co giãn (sx/sy/sz).
- Mask layer có thêm nhóm "Phụ kiện & trang sức". Kiểm tra JSON, tách cảnh, trạng thái cảnh và xuất GLB đều hiểu khớp phụ kiện / xương vật thể. Xoá phụ kiện hay xương thì keyframe trỏ tới chúng được bỏ theo.
- Sửa thêm: bỏ câu "Bấm Lưu thay đổi để cập nhật cảnh" ở bảng xương vật thể vì đã tự lưu.
- **Đã thử trên trình duyệt:**
  - Gắn mũ tai thỏ cho A → Animation Studio xoay tai trái −80° → tai trái cụp, tai phải đứng. Tải lại trang vẫn còn key.
  - Kiếm 4 đốt → đặt vào cảnh → xoay đốt 2 60° → lưỡi gập đúng chỗ.
  - Nhập model thật 85 MB → tự gắn 67 xương, giữ đúng hình → đeo bông tai → Animation Studio xoay đốt bông tai được.
- Lưu ý: vị trí bông tai mặc định có thể hơi xa tai với model nhập vào; chỉnh bằng "Dời (cm)".
- 108 test qua (thêm `tests/accessory-prop-bones.test.mjs`). Phiên bản module `?v=1.0.0-rc.21.18`.

## RC21.14 — Phụ kiện bám đúng model, bấm thẳng vào phụ kiện, dáng đứng thả lỏng

- **Phụ kiện bám đúng chỗ trên model nhập vào:**
  - Vị trí gắn nhanh (mũ, bông tai, kính, dây chuyền, cài áo, áo choàng, đai lưng) được đo trên lưới thật của model chứ không dùng số cm cố định theo Xbot (`measureSlot` trong `3d/accessories.js`).
  - Phần đầu đo theo đỉnh đầu và bề ngang sọ thật, không theo khớp Head, vì model tự gắn xương đặt khớp Head theo tỉ lệ Xbot (có thể nằm ngang mắt).
  - Phụ kiện ở đầu / thân tự co theo cỡ đầu / thân thật. Hằng số được hiệu chỉnh để Xbot vẫn ra đúng vị trí cũ. "Dời (cm)" giờ tính so với điểm đo được.
  - **Sửa lỗi đơn vị:** model nhập theo đơn vị riêng (vd cao 1.16 đơn vị nhưng hiển thị 179 cm) trước đây bị coi 1 đơn vị = 1 m, nên phụ kiện và "Dời (cm)" bị phóng to 1.56 lần. Giờ 1 cm = chiều cao model / 180.93.
- **Bấm thẳng vào phụ kiện trong khung 3D** (Animation Studio) là chọn đúng đốt xương của nó. Nếu phụ kiện nằm sau xương cha (vd bông tai phía bên kia đầu) thì vẫn chọn khớp thân như cũ.
- **Dáng đứng mặc định thả lỏng** thay cho đứng thẳng đơ tay:
  - Ngực hơi ưỡn, vai mở nhẹ, khuỷu chùng 16°, lòng bàn tay quay vào đùi, chân mở nhẹ, ngón tay thả lỏng (`IDLE_STAND` trong `core.js`).
  - Character Studio xem nhân vật ở dáng này; nút "Dáng nghỉ" cũng về dáng này.
  - Nhân vật mới thêm vào cảnh bằng "👥 Nhân vật" có sẵn key dáng này tại 0 s; xoá key là về đứng thẳng như cũ. Cảnh cũ không đổi.
- **Đã thử với model thật 85 MB:**
  - Đeo mũ tai thỏ + bông tai giọt ngọc: mũ ngồi trên đỉnh đầu, không che mắt, đúng cỡ đầu; bông tai treo cạnh đầu ngang tai.
  - Bấm mũ → chọn nhánh tai thỏ; bấm bông tai → chọn đốt bông tai; bấm mặt → vẫn chọn khớp cơ thể.
  - Nhân vật mới vào cảnh có 16 key dáng thả lỏng.
- 111 test qua (thêm `tests/idle-stand.test.mjs`). Phiên bản module `?v=1.0.0-rc.21.19`.

## RC21.15 — Cảnh "Hành lang pha lê" theo storyboard 10 shot, mở cảnh bằng link

- **Cảnh mới `hanh-lang-pha-le.json`** (10 s, 30 fps), dựng 100% bằng SDK theo storyboard 10 khung của anh:
  - 0–2 s: cô gái chạy 8 m vào hành lang đá có đuốc (shot rộng sau lưng, rồi máy thấp bám bước chạy).
  - 2–3 s: dừng trước đại sảnh, pha lê tím lơ lửng xoay trên bệ đá.
  - 3–4 s: cận mặt, ngước nhìn cảnh giác.
  - 4–5 s: quái (Xbot phóng to 1.45×) ngồi trên gờ trần rồi lao xuống trước mặt cô.
  - 5–6 s: cô xoay người, rút katana đeo bên hông trái; quái gầm rú.
  - 6–7 s: quái lao tới, vồ móng vào đầu.
  - 7–8 s: cô né trái 10 cm (`evade`: nếu đứng yên thì trúng), lùi nửa bước, kiếm giơ sau đầu.
  - 8–9 s: chém trúng ngực quái lúc 8.767 s (lún 3 mm), quái bị đẩy lùi đúng 35 cm.
  - 9–10 s: cô về thế thủ kiếm, cận mặt.
- **Đã kiểm:** `fullReport` 0 lỗi, 0 cảnh báo; 5 `expect` phủ kín 0–10 s (chỉ nhát chém chạm ngực, ngoài ra không ai chạm ai).
- **Mở cảnh bằng link:** `index.html?scene=hanh-lang-pha-le.json&env=night`.
  - Chỉ nhận file `.json` cùng thư mục. `env` (tuỳ chọn) chọn ánh sáng: studio / dojo / day / dusk / night.
  - Tự chuyển sang Camera Studio để nhìn qua camera quay; bấm Space để xem.
  - Cảnh mở bằng link tự lưu vào ngăn riêng (`…?scene=<file>:backup`), nên cảnh anh đang làm không bị ghi đè. Mở lại link thì thấy bản đã chỉnh.
- Hạn chế: nhân vật vẫn là Xbot (chưa có tóc, mặt, móng vuốt); màu Xbot bị app pha 25% trắng nên quái màu đen hiện xám. Máu, vệt sáng kiếm, ánh pha lê là việc của bước dựng hình / AI video.
- 114 test qua (thêm `tests/scene-link.test.mjs`, cập nhật test mở cảnh khi khởi động). Phiên bản module `?v=1.0.0-rc.21.23`.

## RC21.16 — Dọn repo: tách ghi chú phát hành và cảnh mẫu khỏi thư mục gốc

- Thư mục `docs/` gốc từ 130 xuống 65 mục, chỉ còn mã nguồn, `index.html`, `project.json` (cảnh mẫu mặc định) và tài liệu chính (`README.md`, `agent-guide.md`).
- `docs/releases/`: 21 file `RELEASE-1.0-RC*.md` và 20 file `TEST-RESULTS*.txt`. Changelog hiện hành: `docs/releases/RELEASE-1.0-RC21.md`.
- `docs/samples/`: 25 cảnh mẫu / demo (`don-phan`, `song-dau`, `kiem-roi` + bản v0.11 và script dựng, các `*-demo.json`, `touch.example.json`, `commands.example.json`, `production-package-example.zip`, `hanh-lang-pha-le.json`).
- Đã sửa mọi chỗ trỏ tới: test, `previs/scenes.json`, danh sách cảnh của Previs Studio khi chạy dev (`vite.config.js` đọc thêm `samples/`), link trong `README.md` và `agent-guide.md`.
- Link `index.html?scene=<file>.json` giờ tìm trong `samples/` trước, rồi mới tới thư mục gốc, nên link cũ vẫn mở được.
- 114 test qua. Phiên bản module `?v=1.0.0-rc.21.24`.

## RC21.17 — Previs dùng đúng tiêu cự và hình đạo cụ của Studio

Sửa theo nhận xét review RC21.16:

- **Tiêu cự:** Previs đọc tiêu cự đã đặt key trong Camera Studio (phần tử thứ 9 của key camera). Ví dụ 35 mm cho góc nhìn 37,85°, giống Studio. Áp dụng cho chế độ "Camera cảnh ams" và khi xuất video. Trước đây Previs luôn quay ở 42°. Các chế độ xem tự do vẫn giữ 42°.
- **Đạo cụ:** Previs dựng đạo cụ bằng chính hình mẫu của Studio (`prop-models.js`: kiếm, katana, rìu, bàn, ghế, nhà, cây…), thay vì hộp bo góc cho mọi thứ. Đạo cụ không có hình mẫu và đạo cụ từ file 3D đã nhập (`shape:'model'`, nằm trong IndexedDB của Studio) vẫn là hộp.
- **Menu cảnh khi chạy dev:** chỉ liệt kê file JSON thật sự là cảnh, tức có `characters` và `tracks`. File lệnh như `touch.example.json` không còn hiện ra để mở rồi báo lỗi.
- **Test:** `props.test` không ghi đè `samples/props-showcase.json` mỗi lần chạy nữa. Muốn tạo lại file mẫu thì chạy test với `--demo`.
- **Bản build:** đã build lại `docs/previs/`. Bản cũ còn từ lần build đầu. Menu Previs trên web có thêm `hanh-lang-pha-le.json` và `props-showcase.json`.
- 114 test docs và test retarget gốc đều qua. Không đổi module trong `docs/`, nên phiên bản vẫn là `?v=1.0.0-rc.21.24`.

## RC21.18 — Xuất / nhập kho đúng cảnh, gộp thư viện chuyển động, sửa xoá và nhân bản đạo cụ đang cầm

Sửa 5 lỗi review RC21.16:

- **Xuất / Nhập kho trên trang mở bằng `?scene=`:** trước đây luôn lấy và ghi đè cảnh của trang mặc định. Giờ cả hai dùng đúng ô tự lưu của trang đang mở. Hàm `sceneBackupKey()` trong `studio-pack.js` được `engine.js` dùng chung.
- **Thư viện tư thế / đòn:** trước đây nhập kho chỉ ghi khi máy chưa có thư viện, nên trên máy mới (Studio tự thêm bộ Xbot) tư thế riêng trong gói bị bỏ. Giờ gói được gộp vào thư viện đang có. Nếu trùng tên nhưng khác nội dung, bản trong gói được đặt tên mới, ví dụ "Thế kiếm (2)", nên không mất bên nào.
- **Gói thiếu file:** kiểm tra đủ file và thư viện đọc được trước khi ghi bất cứ thứ gì. Gói hỏng thì báo lỗi "chưa nạp gì vào máy này", và model, kho, cảnh trên máy giữ nguyên.
- **Xoá nhân vật đang cầm đạo cụ:** key gắn trỏ tới nhân vật bị xoá được đổi thành thả. Nếu track chỉ còn key thả thì xoá luôn track. Ví dụ xoá A trong "Hành lang pha lê" không còn bị huỷ vì lỗi dữ liệu.
- **Nhân bản đạo cụ đang cầm:** bản sao lấy vị trí, góc xoay và kích thước thực tế tại playhead. Kiếm trên tay ở giây 8 giờ được nhân bản ngay cạnh tay, lệch đúng 0,6 m theo X. Trước đây nó nhảy ra xa 7,6 m.
- Test mới `tests/pack-props-rc21-18.test.mjs` giả lập IndexedDB và localStorage. Đã thử thêm trên trình duyệt thật: trang `?scene=` xuất đúng cảnh của link, nhập lại ghi đúng ô của link, ô mặc định không bị đụng.
- 120 test qua. Phiên bản module `?v=1.0.0-rc.21.25`.

### RC21.18 (tiếp) — Clip, timeline, GLB, Graph Editor, tự lưu phụ kiện

Sửa 9 lỗi review đợt 2 và 3:

- **Lưu chuyển động vào thư viện:** vùng chọn cắt ngang một đoạn nội suy (ví dụ đầu quay từ key giây 0 tới key giây 4, lưu vùng 1–2 s) thì đoạn đó được lấy mẫu từng frame. Trước đây kênh này bị bỏ hẳn. Key nằm trọn trong vùng chọn vẫn giữ nguyên ease.
- **Đổi tốc độ / cắt cảnh:** khoá key và mục tiêu IK đã lưu dời theo thời gian mới. Ví dụ tăng tốc 2× thì frame 60 thành frame 30. Mục tiêu IK được tính lại dấu tư thế nên Studio vẫn nhận ra. Khoá / mục tiêu nằm ngoài đoạn cắt thì bỏ.
- **GLB, đạo cụ có xương:** lưới được skin vào các đốt (`JOINTS_0` / `WEIGHTS_0`), dùng cùng cách tính trọng số với Studio. Xương và lưới tính bằng mét nên xoay không bị méo. Đã thử nạp GLB vào three.js: đốt xoay 60° thì thân gậy uốn theo.
- **GLB, mốc cuối:** lưới frame luôn có thời điểm kết thúc. Ví dụ cảnh 1,01 s ở 30 fps có frame cuối ở 1,01 s, đúng tư thế key cuối. Cảnh tròn giây không đổi.
- **Tự lưu phụ kiện:** nếu đổi sang nhân vật khác khi hẹn giờ tự lưu (0,9 s) chưa chạy, Studio lưu ngay phụ kiện của nhân vật đang sửa trước khi đổi. Hẹn giờ cũng không còn lưu bản nháp của nhân vật khác. Đã thử trên trình duyệt: thêm bông tai cho A rồi bấm B sau 0,3 s, A vẫn giữ bông tai, B không bị dính.
- **Graph Editor:**
  - Dời key sang frame khác giờ bị chặn nếu frame cũ hoặc frame mới đang được bảo vệ.
  - Thêm key xoay cho gốc đạo cụ đọc đúng `rotDeg`, không còn lỗi TypeError.
  - Thao tác không áp dụng được (đổi ease khi không có key cuối…) không xoá lịch sử Redo nữa. Hàm `dropSnapshot()` mới được dùng cho mọi chỗ huỷ snapshot.
- **Timeline:** khoá chân (`L_foot` / `R_foot`) thuộc hàng Chân, tư thế bàn tay (`L_hand` / `R_hand`) thuộc hàng Tay, không còn nằm trong Thân / đầu.
- Test mới: `tests/clip-glb-graph-rc21-18.test.mjs`. 126 test qua. Phiên bản module `?v=1.0.0-rc.21.26`.

### RC21.18 (tiếp) — Lưu tập phim, Bake layer, camera tự động, camera nền, nhận diện nhân vật

Sửa 5 lỗi review đợt 4:

- **Lưu thông tin tập phim:** chỉ ghi các trường tập phim (series, tập, cảnh, phong cách, bối cảnh, ánh sáng). Mục tiêu IK, khoá key và `workBudget` giữ nguyên. Trước đây hàm lưu thay toàn bộ `project.studio`. Gói sản xuất (`productionPackage`) cũng giữ khoá / mục tiêu IK đã dời theo từng clip, thay vì chép lại bản gốc.
- **Bake layer:** chỉ bỏ các layer đã bake (đang bật, weight > 0). Layer đang tắt được giữ để bật lại sau.
- **Camera tự động cho một đoạn:** góc máy ngoài đoạn không đổi ở mọi frame. Đoạn nội suy cũ bị cắt ngang (ngay trước và ngay sau đoạn) được lấy mẫu từng frame, thay vì chèn một key làm đổi đường cong. Ví dụ áp dụng cho đoạn 2–3 s thì góc ở giây 1 giữ đúng như cũ.
- **Camera nền khi có shot:** camera bám nhân vật và camera tự động tính camera nền từ chính camera nền, không chép góc máy của shot đã ghép vào nền. Xoá shot rồi ghép lại thì đoạn đó về đúng camera nền.
- **Lưu nhận diện nhân vật liên kết kho:** tên và mô tả được ghi vào kho trước khi Studio nạp lại, nên đồng bộ không còn trả về giá trị cũ. Undo / Redo khôi phục cả giá trị trong kho.
- Đã thử trên trình duyệt:
  - Đổi tên, mô tả, trang phục rồi lưu: cảnh và kho đều giữ giá trị mới, Ctrl+Z trả lại cả hai.
  - Bake với layer đang tắt: chuyển động không đổi, layer vẫn còn và vẫn tắt.
- Test mới: `tests/production-layers-rc21-18.test.mjs`. Cả 6 test fail trên code cũ. 132 test qua. Phiên bản module `?v=1.0.0-rc.21.27`.

### RC21.18 (tiếp) — Mocap, Studio SDK, bake v0.11, AI brief

Sửa 5 lỗi review đợt 5:

- **Nhập mocap vào giữa cảnh:** tư thế ngoài đoạn mocap giữ nguyên. Thêm key giữ giá trị cũ ở frame ngay trước điểm chèn. Trước đây, với kênh chưa có key (ví dụ hướng quay người), key đầu của mocap bị dùng cho cả đoạn trước, nên nhân vật quay 90° ngay từ giây 0. Đoạn nội suy cũ bị cắt ngang (trước và sau đoạn mocap) được lấy mẫu từng frame, nên đường cong cũ không đổi.
- **Studio SDK:** `new Studio()` nhớ mốc kết thúc của từng nhân vật giữa các lần gọi. `.motion(...)` rồi `.motion(..., {at:'end'})` nối tiếp đúng như gửi chung một `runCommands`. `runCommands` nhận thêm `{ends}` và trả về `ends`.
- **Bake / xuất v0.11:**
  - Giữ `bodyScale` và `bodyProportions`. Trước đây khớp đọc lại bị thấp đi: cảnh "Hành lang pha lê" (quái scale 1,45) lệch 779 mm, giờ còn 3 mm.
  - Nếu bản bake lệch quá 20 mm so với cảnh gốc thì báo lỗi, không xuất file sai.
- **Bake camera:** tiêu cự là một kênh khi rút gọn key. Camera đứng yên nhưng zoom 24 → 85 → 24 mm vẫn giữ key 85 mm.
- **AI brief:** định dạng gọn theo cấu trúc dữ liệu (mảng số viết trên một dòng), không sửa chuỗi bằng regex nữa. Ghi chú "Hold [ camera left ] until cue" giữ nguyên, kể cả trong `sourceProject`.
- Test mới: `tests/mocap-sdk-bake-rc21-18.test.mjs`. Cả 6 test fail trên code cũ. 138 test qua. Phiên bản module `?v=1.0.0-rc.21.28`.

### RC21.18 (tiếp) — Xuất Flow / video điều khiển / OpenPose

Sửa 6 lỗi review đợt 6:

- **Xuất làm mất bản nháp:** bản nháp tư thế và camera chưa ghi key chỉ được cất tạm trong lúc xuất, để video không dính bản nháp. Xuất xong hay lỗi đều trả lại, chờ anh chọn lưu hoặc bỏ.
- **Flow, điểm cắt camera:** điểm cắt camera (key `hold` làm đổi góc máy, hoặc ranh giới shot) luôn là ranh giới đoạn, kể cả khi đoạn ngắn hơn độ dài đã chọn. Ví dụ "Hành lang pha lê" 0–2 s giờ thành hai đoạn 0–1 s và 1–2 s, mỗi đoạn đúng một cảnh quay liên tục. Hàm mới: `cameraCutTimes()`.
- **Flow, ghi chú ở ranh giới:** ghi chú đúng mốc chuyển đoạn thuộc đoạn bắt đầu tại mốc đó. Ghi chú ở mốc cuối cùng thuộc đoạn cuối. Ghi chú một thời điểm hiện là `2.0s`, không còn `2.0–2.0s`.
- **Video điều khiển dư frame:** frame cuối kết thúc đúng t1. Đoạn 1 s ở 30 fps có 30 frame, nên ghép hai đoạn liền nhau không lặp tư thế ranh giới. Với độ dài lẻ (1,01 s), frame cuối ngắn lại cho đúng thời lượng. Hàm mới: `videoFrames()`.
- **Flow mô tả nhân vật to là đang nhảy:** ngưỡng nhảy tính theo chiều cao cổ chân của chính rig (bodyScale, tỷ lệ chân). Nhảy thật vẫn được nhận ra.
- **OpenPose:** điểm mắt, tai, mũi và đầu ngón tay co theo bodyScale như các khớp khác.
- Đã thử trên trình duyệt: chỉnh khuỷu tay (bản nháp) rồi xuất gói Flow; sau khi xuất, bấm lưu vẫn ghi được chỉnh sửa đó.
- Test mới: `tests/export-flow-rc21-18.test.mjs`. 144 test qua. Phiên bản module `?v=1.0.0-rc.21.29`.

### RC21.18 (tiếp) — Thư viện tư thế / chuyển động

Sửa 4 lỗi review đợt 7:

- **Đòn sai tên khớp làm hỏng cảnh:** hàm mới `clipErrors()` kiểm tra từng kênh của đòn: tên khớp (ví dụ `left_elbow.x` thay vì `L_elbow.x`), trục, preset tay, giá trị chạm đất và giá trị số.
  - Khi nạp thư viện, đòn lỗi bị bỏ qua. Thông báo ghi rõ tên đòn và lý do, các đòn đúng vẫn được nạp.
  - Khi áp dụng (`applyClip`, `useLibMotion`), đòn lỗi báo lỗi trước khi ghi, nên cảnh không đổi gì và bản tự lưu vẫn mở lại được.
  - Kênh phụ kiện mà nhân vật đích không đeo thì bỏ qua, không tạo track hỏng.
  - Tên kênh tách ở dấu chấm cuối, để uid phụ kiện có dấu chấm vẫn đúng.
- **Lưu tư thế giữa hai preset tay:** nếu góc ngón đang thấy không trùng preset nào (ví dụ đang chuyển từ mở sang nắm), tư thế lưu góc từng đốt ngón thay vì tên preset trước đó. Đúng mốc preset thì vẫn lưu tên như cũ.
- **Tư thế bỏ sót ngón chân:** tư thế lưu cả ngón chân. Áp tư thế đầy đủ thì ngón chân không có trong tư thế được đưa về 0, giống các khớp thân.
- **Đổi tên báo thành công dù không lưu được:** đổi tên, xoá và nạp thư viện chỉ báo thành công sau khi ghi được. Ghi lỗi (bộ nhớ đầy) thì thư viện trả về như cũ và vẫn giữ cảnh báo.
- Đã thử trên trình duyệt:
  - Nạp file thư viện có một đòn sai tên khớp và một đòn đúng.
  - Đổi tên khi giả lập bộ nhớ đầy.
  - Lưu tư thế ở giây 1 (bàn tay đang chuyển mở → nắm, ngón chân 20°), rồi áp sang nhân vật B: ra đúng 47,5° và 20°.
- Test mới: `tests/pose-library-rc21-18.test.mjs`. 150 test qua. Phiên bản module `?v=1.0.0-rc.21.30`.

### RC21.18 (tiếp) — Clip phụ kiện / lưu lại tư thế / hoàn tác đòn cá nhân

Sửa 4 lỗi review đợt 8:

- **Clip dịch chuyển phụ kiện ghi key đầu `undefined`:** giá trị đầu đoạn của kênh phụ kiện lấy từ track của chính phụ kiện đó tại mốc chèn (xoay x/y/z, dịch px..pz, tỷ lệ sx..sz). Chưa có track thì dùng giá trị nghỉ (tỷ lệ 1, còn lại 0). Trước đây kênh `py` nhận `undefined`, còn kênh xoay luôn bắt đầu từ 0 dù phụ kiện đang xoay sẵn.
- **Uid phụ kiện có dấu chấm (`ear.left`):** tên kênh tách ở dấu chấm cuối, nên `acc:ear.left.z` là khớp `acc:ear.left`, trục `z`. Đã sửa trong `applyClip` / `mirrorClip` (từ rc.21.30) và trong tìm động tác tương thích (`studio-motion.js`).
- **Lưu lại tư thế / đòn trùng tên khi ghi lỗi:** nếu ghi lỗi, thư viện trả về đúng như trước khi lưu, nên tư thế `Test` đã có vẫn còn. Trước đây nhánh lỗi xoá luôn bản cũ.
- **Hoàn tác lần đầu thêm đòn cá nhân:** đòn được chép vào thư viện của cảnh sau khi ghi lịch sử hoàn tác. Ctrl+Z bỏ cả key lẫn đòn trong thư viện cảnh. Nếu thêm đòn thất bại thì thư viện cảnh cũng trả về như cũ.
- Đã thử trên trình duyệt: thêm đòn "Xbot · Gật đầu" vào cảnh mới rồi hoàn tác thì thư viện cảnh trống lại; lưu lại tư thế `Test` khi giả lập bộ nhớ đầy thì `Test` vẫn còn.
- Test mới: `tests/acc-clip-undo-rc21-18.test.mjs`. Cả 3 test fail trên code cũ. 153 test qua. Phiên bản module `?v=1.0.0-rc.21.31`.

### RC21.18 (tiếp) — Flow mô tả camera tịnh tiến

Review đợt 9 báo 5 lỗi. 4 lỗi đã được sửa ở các bản trước:

- GLB cảnh 1,01 s: đợt 2.
- Nhân vật bodyScale 2 bị mô tả là đang nhảy: đợt 6.
- Ghi chú ở ranh giới hai đoạn: đợt 6.
- OpenPose tai / đầu ngón tay: đợt 6.

Chạy lại đúng các kịch bản review trên mã hiện tại thì cả 4 đều đúng. Đã thêm test giữ lại các kịch bản này.

Lỗi còn lại đã sửa:

- **Flow mô tả camera đang di chuyển là đứng yên:** mô tả camera giờ tính cả tịnh tiến, không chỉ góc và khoảng cách:
  - `truck left/right` khi mục tiêu dời theo trục phải của camera (kèm số mét).
  - `pedestal up/down` khi dời theo trục Y.
  - `push in` / `pull out` khi tiến / lùi theo hướng nhìn, cộng cả đổi khoảng cách.
  - `zoom in/out` khi tiêu cự đổi quá 15%.
  - Quay quanh (orbit) không bị tính nhầm thành tiến / lùi. Dời dưới 0,3 m vẫn là `static camera`.
- Test mới: `tests/flow-camera-rc21-18.test.mjs`. Test camera fail trên code cũ. 155 test qua. Phiên bản module `?v=1.0.0-rc.21.32`.

### RC21.18 (tiếp) — Xoá vật thể trong Animation Studio

- **Thêm vật thể nhưng không tìm thấy chỗ xoá:** nút "Xoá vật thể" vẫn hoạt động, nhưng nằm trong nhóm "Vật thể" ở cuối tab Chỉnh khớp (nhóm thứ 11/13). Nhóm này mặc định đóng, và khi chọn vật thể app chỉ mở nhóm "Khớp", nên rất khó tìm. Phím Delete thì chỉ xoá key, không xoá vật thể.
  - Giờ khi chọn vật thể, nút **Xoá vật thể** hiện ngay cạnh tên ở đầu bảng "Đang chọn". Chọn nhân vật, khớp hay camera thì nút ẩn đi.
  - Nhóm "Vật thể" cũng tự mở.
  - Xoá vẫn hoàn tác được bằng Ctrl+Z.
- Đã thử trên trình duyệt: Animation Studio → ＋ Vật thể → bấm Xoá vật thể ở đầu bảng → vật thể biến mất → Hoàn tác lấy lại được.
- Test mới: `tests/delete-object-ui-rc21-18.test.mjs`. 157 test qua. Phiên bản module `?v=1.0.0-rc.21.33`.

### RC21.18 (tiếp) — Auto-key độc lập: vật thể nháy 1 frame, key phình to

Tìm thấy khi rà Animation Studio. Thêm vật thể, chọn giây 2, gõ vị trí X = 100 cm (đang bật Auto-key độc lập):

- **Vật thể chỉ nháy lên đúng 1 frame:** chế độ độc lập "bảo vệ" mốc key của cả cảnh, kể cả nhân vật khác (1,97 s và 2,03 s). Vì vậy vật thể ở 0 m, nhảy lên 1 m đúng frame giây 2, rồi về 0 ngay frame sau. Bấm Phát gần như không thấy vật thể di chuyển.
  - Giờ chỉ bảo vệ mốc key của **chính** nhân vật / vật thể đang chỉnh, cộng giây 0.
  - Vật thể trượt 0 → 1 m trong 0–2 s rồi đứng yên. Chỉnh tiếp ở giây 4 thì key giây 2 vẫn giữ.
  - Tư thế ở mọi key của chính nhân vật vẫn giữ nguyên. Kiểm tra 400 cảnh ngẫu nhiên so với bản cũ: sai lệch 0.
- **Key phình to:** chỉ chỉnh một trục mà app tạo 9 track (vị trí, xoay, tỷ lệ), mỗi track 126 key (mọi mốc của cả cảnh).
  - Ở phía nào đường cong cũ là hằng số (kênh mới, trước key đầu / sau key cuối, giữa hai key cùng giá trị), giờ chỉ cần một key chặn ở mốc gần nhất. Giá trị ở mọi mốc không đổi, số key ít hơn khoảng 4 lần.
  - Khi auto-key, trục chưa có track mà giá trị không đổi thì không tạo track. Bấm K (lưu chủ động) vẫn ghi đủ các kênh như trước.
- Đã thử trên trình duyệt: vật thể mới chỉ có track `px` với key `[0 s: 0] [2 s: 1 m] [4 s: −0,5 m]`. Xoay khuỷu tay nhân vật bằng phím mũi tên vẫn chạy bình thường.
- Cũng đã rà và không thấy lỗi ở:
  - Mở 18 cảnh mẫu (không có lỗi console).
  - Xoá / nhân bản mọi vật thể và nhân vật trong các cảnh mẫu (cảnh vẫn hợp lệ).
  - Xoá kiếm đang cầm, hoàn tác, làm lại.
  - Phím Delete khi đang chọn vật thể.
- Test mới: `tests/independent-object-key-rc21-18.test.mjs`. Cả 3 test fail trên code cũ. 160 test qua. Phiên bản module `?v=1.0.0-rc.21.34`.

### RC21.18 (tiếp) — Character Studio không mất chỉnh sửa chưa lưu; Camera Studio giãn đoạn chuẩn và sao chép góc máy

- **Character Studio mất chỉnh sửa:** sửa tên, màu, scale, mô tả, tỷ lệ cơ thể hoặc model rồi bấm sang thẻ nhân vật khác (hoặc sang Animation / Camera Studio, hoặc tab Bối cảnh / Phụ kiện) thì mọi chỉnh sửa biến mất, không báo gì. Chỉ trang phục & trang sức là được tự lưu.
  - Giờ app nhớ trạng thái form lúc vừa chọn nhân vật. Rời nhân vật khi form đã khác thì tự lưu vào kho trước, rồi báo "Đã tự lưu thay đổi của …".
  - Giá trị không hợp lệ (vd. tỷ lệ đầu 200%) thì không chuyển, ở lại và báo lỗi để sửa.
  - Không sửa gì thì không ghi kho. Nút Nhân bản cũng lưu bản đang sửa trước khi nhân bản.
- **Camera Studio · Nhanh hơn / Chậm hơn / sửa độ dài đoạn:** key nằm TRƯỚC đoạn đang chỉnh cũng bị xê dịch, vì mọi key bị làm tròn về lưới frame (8.98 s → 8.967 s). Ở 24 fps, key cắt cảnh x.98 s trùng frame với x+1 s nên bị xoá luôn.
  - Giờ chỉ key trong đoạn được giãn / nén. Key trước đoạn giữ nguyên, key sau đoạn dời đúng một lượng. Hai key cùng frame chỉ được gộp khi cả hai nằm trong đoạn bị nén.
  - Sửa ở `scaleRange` nên nút "Giãn / nén vùng chọn" của Animation Studio cũng được.
- **Camera Studio · C / V không làm gì:** bấm C / V bị chặn ở Camera Studio. Nhánh dán key camera trong code thì không bao giờ chạy tới.
  - Giờ C sao chép góc máy đang xem (góc, khoảng cách, tâm nhìn, ống kính). Tua tới mốc khác bấm V để dán thành key camera; hoàn tác được.
  - Animation Studio vẫn sao chép / dán toàn cảnh như cũ, không đụng key camera.
- Đã thử trên trình duyệt:
  - Đúng các flow ở trên: sửa tỷ lệ rồi bấm thẻ khác; sửa tên + đầu rồi sang Animation Studio và quay lại; Chậm hơn ở đoạn 9–10 s; C ở 5,5 s rồi V ở 7,5 s.
  - Rà thêm Camera Studio, không thấy lỗi ở: hộp thoại hỏi khi đổi studio lúc góc máy chưa lưu (cả 3 nút), Key camera, Xoá cả lớp, ống kính 85 mm, hoàn tác / làm lại.
- Test mới: `tests/character-form-dirty-rc21-18.test.mjs` (2), `tests/segment-retime-rc21-18.test.mjs` (4). Đều fail trên code cũ. 166 test qua. Phiên bản module `?v=1.0.0-rc.21.35`.

### RC21.18 (tiếp) — Kho Bối cảnh / Phụ kiện không mất chỉnh sửa; ＋ Tạo không xoá bản đang sửa; dán key nhiều lần

- **Kho Bối cảnh / Phụ kiện mất chỉnh sửa:** sửa tên, màu, mô tả, hình dạng, đơn vị, kích thước hoặc xương rồi bấm thẻ khác (hoặc đổi tab, đổi studio) thì mất hết, giống lỗi của nhân vật ở bản trước.
  - Giờ dùng chung cơ chế với nhân vật: rời tài nguyên đang sửa dở thì tự lưu vào kho trước, rồi báo "Đã tự lưu thay đổi của …".
- **＋ Tạo / Nhân bản / Nhập file 3D khi đang sửa dở:** `switchAsset` nạp lại form của tài nguyên đang chọn trước khi chuyển sang cái mới, nên chỉnh sửa bị mất trước khi kịp lưu (cả với nhân vật).
  - Giờ mọi lối vào này đều lưu bản đang sửa trước.
- **Timeline chi tiết · Dán tại playhead chỉ được một lần:** dán xong bấm dán tiếp ở mốc khác thì báo "Copy đã cũ, chọn lại key".
  - Lần dán không bao giờ ghi đè key nguồn, nên giờ copy vẫn dùng được sau khi dán. Mọi chỉnh sửa khác vẫn làm copy hết hạn như cũ.
- Đã thử trên trình duyệt:
  - Phụ kiện: sửa tên + dài 200 cm rồi bấm thẻ khác; sửa mô tả rồi sang Bối cảnh.
  - Bối cảnh: đổi hình rồi sang Animation Studio.
  - Nhân vật: sửa cổ 120% rồi bấm ＋ Tạo nhân vật.
  - Không sửa gì thì bấm thẻ khác không ghi kho.
  - Timeline: copy key Root, dán ở 1,5 s và 2,5 s, hoàn tác 2 lần.
- Cũng đã rà, không thấy lỗi ở:
  - Camera Studio · tab Studio: lưu 2 camera tĩnh, thêm 2 shot, ghép vào timeline (301 key, cắt cảnh đúng ở 2 s), hoàn tác.
  - Kiểm tra chuyển động.
- Test mới: thêm vào `tests/character-form-dirty-rc21-18.test.mjs` và `tests/segment-retime-rc21-18.test.mjs`. 168 test qua. Phiên bản module `?v=1.0.0-rc.21.36`.

### RC21.18 (tiếp) — Giãn / dời key không bỏ quên ghim, tiếp xúc và khoá key

- **Nhanh hơn / Chậm hơn / Giãn vùng chọn ở Animation Studio:** key sau đoạn được dời, nhưng ghim tay / chân, tiếp xúc dự kiến, khoá key ("Bảo vệ key") và mục tiêu IK đã lưu vẫn nằm ở mốc cũ.
  - Ví dụ: giãn đoạn 1–2 s lên gấp đôi thì key 4 s sang 5 s, nhưng khoá vẫn ở 4 s (khoá một frame trống, key thật mất bảo vệ). Ghim chân vẫn 3–4 s, tiếp xúc vẫn 3–3,5 s.
  - Giờ tất cả dời cùng key. Nếu ghim / tiếp xúc vượt cuối cảnh thì thời lượng tự mở rộng. Lớp camera không đụng tới dữ liệu này.
- **Kéo key trên timeline chính:**
  - Dời key đang khoá thì khoá ở lại frame cũ. Giờ khoá đi theo key.
  - Kéo hoặc sao chép đè lên key đang khoá thì key đó bị xoá không báo. Giờ bị chặn với thông báo "Đích có key đang được bảo vệ · mở khoá trước", giống Timeline chi tiết, và không tạo bước hoàn tác thừa.
- Đã thử trên trình duyệt:
  - Khoá key 7,13 s của B, bấm Chậm hơn ở đoạn 6,1 s: khoá dời 214 → 215 cùng key.
  - Kéo key 7,27 s đè lên key khoá: bị chặn.
  - Kéo chính key khoá: khoá dời 214 → 228.
  - Hoàn tác đúng từng bước, console không lỗi.
- Test mới thêm vào `tests/segment-retime-rc21-18.test.mjs` (2, đều fail trên code cũ). 170 test qua. Phiên bản module `?v=1.0.0-rc.21.37`.

### RC21.18 (tiếp) — Thiết kế lại nút bấm theo quy trình · đợt 1

- **Sửa lỗi Ghép shot lần 2 làm mất key camera chỉnh tay:**
  - Ghép shot, rồi chỉnh camera ở ngoài các shot (ví dụ quay 180° ở giây 3), rồi bấm Ghép lần nữa: camera bị nội suy lại về nền cũ (180° thành ~76°).
  - Giờ phần ngoài các shot đã ghép trước đó được giữ đúng như anh đang thấy. Bấm "Đặt lại nền" hoặc xoá hết shot thì về camera gốc. Đổi tốc độ / giãn thời lượng cũng giãn theo các đoạn đã ghép.
- **Một nút "◆ Lưu key ▾"** thay cho 3 nút "Key vùng chọn", "◆ Key toàn cảnh", "🎥 Key camera":
  - Bấm phần chính: lưu theo phạm vi đã chọn lần trước. Bấm ▾: chọn phạm vi và lưu luôn.
  - Có 3 phạm vi: **Phần vừa chỉnh** (như phím K), **Đối tượng đang chọn**, **Toàn cảnh** (nhân vật + vật thể).
  - Camera Studio chỉ còn "🎥 Lưu key camera".
  - Công tắc Auto-key chuyển từ thanh đầu xuống cạnh nút lưu.
- **Một nút "Xoá key ▾"** thay cho "Xoá key chọn" và "Xoá cả lớp":
  - **Key của đối tượng đang chọn** (Delete).
  - **Mọi key tại mốc này** (Shift+Delete). Tên cũ "Xoá cả lớp" dễ hiểu nhầm là xoá cả track.
  - Camera Studio: "Xoá key camera".
- **Menu "⬇ Xuất" trên thanh đầu:** dùng được cả ở Animation Studio (trước đây chỉ có ở tab Xuất của Camera Studio).
  - Ở mọi Studio: Dự án .json, gói gửi AI, prompt video, .glb, .bvh, báo cáo chuyển động.
  - Thêm ở Camera Studio: ghi video xem trước, video điều khiển MP4, gói Flow, mở cài đặt xuất.
- **Tên tab trong Camera Studio:** "Chỉnh khớp" → **Camera**, "Studio" → **Phân cảnh**, "Xuất phim" → **Xuất**.
- **Sửa lỗi có sẵn:** chọn cả nhân vật thì "Xoá key chọn" luôn bị khoá dù mốc đó có key, và track của nhân vật không được tô sáng. Nguyên nhân là phạm vi mang `joint:null` nên không khớp track.
- Phím tắt K, Delete, Shift+Delete, C, V giữ nguyên. Nút cũ vẫn còn trong mã (ẩn) để menu chuột phải và các module khác dùng.
- Đã thử trên trình duyệt:
  - Chọn A, lưu "Đối tượng đang chọn" ở 1,57 s, rồi "Xoá key · đang chọn": xoá 127 key kênh.
  - Lưu "Toàn cảnh" (380 key) rồi "Mọi key tại mốc": về 0.
  - Camera Studio: lưu / xoá key camera 21 → 22 → 21.
  - Menu Xuất gọi đúng nút .bvh. Menu không bị khung timeline cắt.
- Test mới thêm vào `tests/workflow-redesign-rc21-18.test.mjs` (4). 174 test qua. Phiên bản module `?v=1.0.0-rc.21.40`.

### RC21.18 (tiếp) — Thiết kế lại nút bấm theo quy trình · đợt 2

- **Vùng thời gian dùng chung:** kéo chọn vùng trên thanh thời gian là các công cụ làm theo đoạn tự nhận đầu / cuối, không phải gõ lại.
  - Các công cụ: Phạm vi dùng chung của Studio (Ragdoll, Combat, Polish…), Smart Motion, Layers, quét va chạm Combat.
  - Dòng thông tin vùng chọn báo "đã điền cho công cụ theo đoạn". Video điều khiển / gói Flow vẫn có lựa chọn "Vùng đang chọn" như trước.
- **Sao chép / dán thống nhất ở mọi Studio:**
  - Đang chọn vùng trên timeline: **C** sao chép cả vùng, tua tới chỗ cần rồi **V** dán. Dán nhiều lần được, mỗi lần một bước hoàn tác.
  - Không chọn vùng: C / V như cũ (toàn cảnh ở Animation Studio, góc máy ở Camera Studio).
  - Nút "Sao chép" đổi thành "Sao chép vùng", "Dán" thành "Dán vùng" khi đang ở chế độ vùng.
  - Bỏ nút "Dán vùng tới đây" vì C / V đã làm việc này. Alt + kéo dấu key vẫn sao chép như cũ.
  - Đổi Studio hoặc mở cảnh khác thì vùng đã sao chép tự bỏ.
- **Một nút "＋ Thêm ▾" trên thanh công cụ** thay cho "👥 Nhân vật" và "＋ Vật thể":
  - Vật thể trống, bối cảnh / phụ kiện trong kho, đạo cụ có sẵn (mở thư viện).
  - Nhân vật trong cảnh, nhân vật từ kho, tạo nhân vật mới.
  - Nhóm vật thể nằm trên cùng vì danh sách nhân vật trong kho có thể rất dài.
- Đã thử trên trình duyệt:
  - Kéo chọn 1–1,5 s (10 mốc) thì 4 cặp ô đầu / cuối thành 1 → 1,5.
  - Phím C, tua 3 s, V, tua 5 s, V: dán 2 lần. Ctrl+Z 2 lần thì dữ liệu trùng khớp bản gốc.
  - Camera Studio: chọn 4 key camera, C, tua 5,4 s, V: thêm 4 key. Hoàn tác về đúng 21 key.
  - ＋ Thêm → Vật thể trống: 14 → 15 vật thể.
  - Console không lỗi.
- Test mới thêm vào `tests/workflow-redesign-rc21-18.test.mjs`. Đã sửa regex của test C/V Camera Studio cũ. 175 test qua. Phiên bản module `?v=1.0.0-rc.21.42`.

### RC21.18 (tiếp) — Thiết kế lại nút bấm theo quy trình · đợt 3 (chia lại tab)

- **Animation Studio:** tab xếp theo trình tự làm việc **Tạo dáng → Chuyển động → Vật lý & va chạm → Cảnh → Dự án**. Tab "Studio" cũ có khoảng 17 nhóm, giờ được chia ra.
  - **Tạo dáng:** khớp, keyframe mới, bàn tay, khoá bộ phận, IK, công cụ, tiếp xúc, vật thể, cầm / thả. Thêm **Tư thế** (từ Thư viện).
  - **Chuyển động:** Smart Motion, góc nhìn nhanh, Graph Editor, Layers. Thêm đoạn giữa 2 keyframe, thư viện chuyển động, tìm và nối, multi mocap, Motion Polish, kiểm tra chuyển động.
  - **Vật lý & va chạm:** nhân vật & nhóm khớp, phạm vi dùng chung, Ragdoll, Combat, vật lý & chiến đấu, cân bằng, khoá động, Auto Walk, timeline thời lượng, mocap video.
    - Các công cụ này đọc chung ô "Nhân vật & nhóm khớp" nên để cùng một tab.
  - **Cảnh:** hỗ trợ animation, video tham chiếu, hiển thị, đối tượng, thời gian. Thêm danh sách đối tượng, dựng cảnh & tìm đường, đạo cụ.
  - **Dự án:** thư viện của anh, Project Library, hiệu năng & khôi phục.
- **Camera Studio:** xếp lại thành **Camera → Phân cảnh → Xuất**.
- Chỉ di chuyển nhóm có sẵn (giữ id, sự kiện, trạng thái mở / đóng). Mỗi lần đổi Studio, nhóm được trả về chỗ gốc rồi mới xếp theo Studio đó. Tab Xuất không bị đụng tới.
- **Tìm công cụ và nút nhảy nhanh** dẫn tới tab đang chứa nhóm, kết quả ghi tên tab mới (ví dụ "Vật lý & va chạm · Active Ragdoll").
- **Menu chuột phải trong khung 3D:**
  - "Mở Studio" → "Mở Vật lý & va chạm".
  - "Key vùng chọn" → "◆ Lưu key đối tượng đang chọn".
- Đã thử trên trình duyệt:
  - Animation → Camera → Animation: nhóm ở đúng tab, kết quả lần 2 trùng lần 1. Character → Camera → Animation cũng đúng.
  - Tìm "ragdoll" → nhảy tới Vật lý & va chạm. Tìm "graph" → nhảy tới Chuyển động.
  - "Đoạn giữa 2 keyframe" trong tab Chuyển động vẫn cập nhật theo playhead.
  - Console không lỗi.
- Test mới thêm vào `tests/workflow-redesign-rc21-18.test.mjs`. 176 test qua. Phiên bản module `?v=1.0.0-rc.21.44`.

### RC21.18 (tiếp) — Sửa 11 lỗi review (4 lỗi mới sau đợt nút bấm + 7 lỗi cũ)

**Bốn lỗi mới**
- **Shift+Delete xoá nhầm cả vùng:**
  - Lỗi: đang chọn vùng 0–1 s, tua tới 2 s, nhấn Shift+Delete thì vùng 0–1 s bị xoá còn mốc 2 s vẫn còn, trái với menu ("Mọi key tại mốc này").
  - Giờ phím làm đúng như menu "Xoá key ▾":
    - **Delete:** đối tượng đang chọn (Camera Studio: key camera tại mốc).
    - **Shift+Delete:** mọi key tại mốc.
    - **Ctrl/⌘+Delete:** vùng đang chọn trên timeline.
  - Menu ▾ có thêm mục "Vùng đang chọn trên timeline", Camera Studio cũng có. Bảng phím tắt đã cập nhật.
- **Bấm lại thẻ nhân vật đang chọn làm mất mô tả chưa lưu:** giờ giữ nguyên và báo "Đang có thay đổi chưa lưu". Thẻ bối cảnh / phụ kiện cũng vậy.
- **Dán cùng một vùng hai lần ra hai chuyển động khác nhau:**
  - Lỗi: lần dán đầu đè lên vùng nguồn nên lần sau đọc phải key đã đổi (10°/20° thành 10°/10°).
  - Giờ phím C chụp lại key ngay lúc sao chép và mọi lần V dán từ bản chụp đó (hàm `captureKeys` / `pasteKeys`).
  - Vẫn chặn dán đè key đang khoá, tạo lại track nếu đã bị xoá, nối dài cảnh khi cần.
- **Giãn đoạn qua cuối cảnh làm lệch khoá và mục tiêu IK:**
  - Lỗi: cảnh 2 s, giãn 1–2 s thành 1–3 s thì key tới frame 90 nhưng khoá và mục tiêu IK kẹt ở frame 60.
  - Nguyên nhân: thời lượng được mở rộng sau khi dời khoá. Giờ mở rộng trước rồi mới dời.

**Bảy lỗi cũ**
- **Nhập kho .zip khi bộ nhớ đầy:**
  - Lỗi: model 3D cũ đã bị ghi đè rồi mới báo lỗi.
  - Giờ ghi tất cả hoặc không ghi gì: ghi localStorage trước (giữ bản cũ), rồi mới tới IndexedDB.
  - Lỗi ở bước nào thì trả lại model cũ, xoá model mới, hoàn lại localStorage, và báo "Bộ nhớ trình duyệt đã đầy · chưa nạp gì vào máy này, kho cũ giữ nguyên".
- **BVH nhiều nhân vật:** id khác nhau nhưng ra cùng tên tệp (ví dụ "A.1" và "A 1" thành `A_1.bvh`) thì file sau đè file trước trong zip. Giờ thêm `_2`, `_3`…
- **Gói Flow, 3 lỗi camera:**
  - Tại điểm cắt camera, khung cuối của shot trước bị chụp bằng camera của shot sau. Giờ có ảnh riêng `…_het-shot-truoc.png` chụp bằng camera của chính shot đó.
  - Mô tả camera của shot kết thúc ở điểm cắt đọc góc máy của shot sau, nên một shot đứng yên bị ghi thành "orbit 90°". Giờ đọc góc máy ngay trước điểm cắt.
  - Điểm cắt lệch lưới frame bị làm tròn về trước điểm cắt, nên khung đầu shot mới vẫn là camera cũ. Giờ làm tròn lên.
- **Gói Flow, mốc cuối:** cảnh không tròn frame (1,01 s) bị cắt hụt về 1,00 s. Giờ giữ đúng 1,01 s.
- **Previs giữ hình đạo cụ cũ:** chỉ so tên / mô tả / màu nên đổi hộp thành kiếm vẫn hiện hộp. Giờ so cả hình mẫu.
- **Video Previs hụt thời lượng:**
  - Lỗi: số khung bị làm tròn, cảnh 1,01 s chỉ ra 1,00 s.
  - Giờ khung cuối ngắn lại (0,01 s) để tổng đúng thời lượng. Với cảnh không tròn khung thì không ép tốc độ khung, vì mediabunny sẽ làm tròn mất khung cuối.
  - Đã build lại `docs/previs`.

**Khác**
- Phím xoá đọc thêm `e.key` khi trình duyệt không gửi `e.code`.

**Kiểm tra**
- Test mới trong `tests/review-round-rc21-18.test.mjs` (10). Các lỗi ZIP / Flow / giãn đoạn / dán vùng đều fail trên code cũ.
- Thêm kiểm tra Previs trong `npm test`.
- Đã thử trên trình duyệt:
  - Sửa mô tả rồi bấm lại thẻ: mô tả giữ nguyên.
  - Chọn vùng 0–1 s, tua 1,83 s, Shift+Delete: chỉ mốc 1,83 s bị xoá. ⌘+Delete: xoá 17 mốc trong vùng. Hoàn tác về đúng bản gốc.
  - Previs nạp bản build mới.
- 186 test Studio qua, `npm test` và `npm run build` của Previs qua. Phiên bản module `?v=1.0.0-rc.21.46`.

### RC21.18 (tiếp) — Bộ 121 tư thế Topview và kiểm tra khung hình camera

**Tư thế Topview**
- Thêm 121 tư thế từ [topview-3d-builder](https://github.com/topviewai/topview-3d-builder): đứng, ngồi, nằm, di chuyển, hành động.
  - Nằm trong ô Tư thế (Animation Studio · Tạo dáng), chia 5 nhóm "Topview · Đứng / Ngồi / Nằm / Di chuyển / Hành động", tên tiếng Việt.
  - Agent / CLI gọi bằng mã `tv:…`, ví dụ `tv:sit-arms-resting-on-knees` (có trong `catalog()`).
- Giấy phép: "Scene3D built-in assets © Topview, CC BY 4.0". Ghi nguồn dưới ô Tư thế, trong `docs/topview-poses.js` và README. Đã chỉnh sửa so với bản gốc:
  - Đổi từ xoay xương Mixamo sang góc khớp của app.
  - Bỏ hướng quay của clip gốc: người luôn nhìn về trước.
  - Gối và khuỷu đưa về dạng bản lề, bàn tay quy về kiểu gần nhất (mở / thả lỏng / nắm).
  - Không lấy dịch chuyển hông: "Tự chạm sàn" đặt người xuống sàn.
- Cách đổi (`scripts/topview-poses.mjs`): đặt độ xoay thế giới của Topview lên X Bot, rồi đi ngược phép retarget của app. Đo lại bằng fk: mọi đoạn xương và hướng cổ tay, cổ chân, đầu khớp X Bot trong 0,24° (chỉ do làm tròn 0,1°).

**Kiểm tra khung hình (Camera Studio · Phân cảnh · nhóm Camera & phân cảnh)**
- Nút "Kiểm tra khung hình" quét camera timeline theo khổ video đang chọn, gom theo shot. Bấm một dòng để tua tới đó và nhìn qua camera.
- Cảnh báo (viền đỏ):
  - Mất đầu khỏi khung.
  - Bị mép trái / phải cắt mất nửa người.
  - Camera xuyên vào nhân vật.
- Lưu ý (viền xám):
  - Nhân vật ở ngoài khung.
  - Mép dưới cắt đúng ngang gối / cổ chân.
  - Quá nhỏ trong khung.
  - Bị người khác che gần hết.
  - Hai người đứng quá sát.
- Mỗi dòng có gợi ý sửa khi rê chuột. Các đoạn cách nhau dưới 0,25 s được gộp; lưu ý thoáng qua dưới 0,2 s (chân lướt qua mép khi bước) được bỏ.
- Shot đã tạo nhưng chưa ghép vào camera timeline thì có dòng nhắc riêng.

**Kiểm tra**
- Test mới trong `tests/topview-framing-rc21-18.test.mjs` (5): đủ 121 tư thế hợp lệ, dáng đúng (chữ T, buông tay, ngồi, nằm, quỳ giơ tay), từng loại lỗi khung hình, gộp khoảng và nhắc shot chưa ghép, giao diện.
- Đã thử trên trình duyệt:
  - Chọn "Quỳ gối, giơ tay" rồi Áp dụng: đúng như ảnh mẫu của Topview.
  - Kiểm tra khung hình trên cảnh mẫu: 2 cảnh báo, 9 lưu ý. Tua tới "A mất đầu" (1,4 s) thì qua camera chỉ thấy chân, đúng như báo.
- 191 test Studio qua, `npm test` của Previs qua. Phiên bản module `?v=1.0.0-rc.21.47`.

### RC21.19 — Hướng dẫn dựng bối cảnh cho AI khác + lệnh `lighting` / `world`

**Vì sao:** `agent-guide.md` chỉ dạy dựng nhân vật, đòn đánh và camera. Model khác được giao dựng phong cảnh / môi trường không biết đặt khối thế nào, chọn ánh sáng ở đâu, kiểm tra ra sao.

**Hướng dẫn (`agent-guide.md` mục 5f, 11 phần)**
- Việc của model: bối cảnh là khối hộp có tên + mô tả; hình ảnh cuối do model video vẽ từ `desc`.
- Hệ toạ độ, `position` là tâm khối (`y = cao/2`), thước đo tham khảo (cửa, trần, bậc, xe…).
- Bảng lệnh bối cảnh, bảng `shape` kèm cỡ mẫu, bảng bộ cảnh dựng sẵn.
- Quy trình 11 bước: vùng diễn trống ≥ 1,5 m (đánh nhau ≥ 2 m), khối lớn ở sau / hai bên camera, tiền – trung – hậu cảnh, `desc` 5–15 từ.
- Keyframe vật thể (cửa, thùng trượt), công thức cửa xoay theo bản lề.
- Hạn chế ghi thẳng: nhân vật luôn đứng ở Y = 0 nên không bước lên bậc / bục / dốc được; `check` không xét nhân vật ↔ bối cảnh; khối nghiêng cắm góc xuống sàn.
- Hai ví dụ JSON đầy đủ (hẻm phố đêm mưa, cổng + thùng trượt), test chạy lại cả hai.

**Lệnh mới (Bảng JSON, `ams-cli build`, `ams.run`)**
- `{"op":"lighting","value":"night"}`: `studio` / `dojo` / `day` / `dusk` / `night`, ghi vào `studio.lighting`, web tự áp khi nạp.
- `{"op":"world","kind":"forest","x":0,"z":-3,"scale":1}`: 6 bộ cảnh của World Builder, trả `objects:[{index,name}]`. Lõi chuyển sang `library.addWorld`, nút trên web dùng chung.
- `object` nhận `rotation`: một số = xoay đứng (ry), hoặc `[rx,ry,rz]`.
- `catalog()` có thêm `lightings`, `worlds`, `objectShapes`.

**CLI `node ams-cli.mjs scenery project.json [out.json]`**
- In danh sách vật thể (tâm, cỡ, đáy, đỉnh) và mọi lần nhân vật xuyên vật thể theo thời gian; thoát mã 1 nếu có.
- Nền phẳng `terrain` có đỉnh ≤ 2 cm được bỏ qua.

**Kiểm tra**
- Test mới `tests/scenery-rc21-19.test.mjs` (6): lighting, world khớp nút World Builder, rotation, catalog, scenery bắt người đi xuyên tường mà `check` bỏ sót, hai ví dụ trong hướng dẫn chạy sạch.
- Phiên bản module `?v=1.0.0-rc.21.48`.

### RC21.20 — Nhân vật đứng và đi trên bậc thang, bục, dốc

**Vì sao:** trước đây chân luôn khoá ở sàn Y = 0. Đi vào cầu thang thì chân xuyên qua bậc, đặt người lên bục thì bị kéo xuống sàn. Nút "IK thích nghi địa hình" bỏ qua mọi frame đang khoá chân nên gần như không có tác dụng.

**Cơ chế mới (tự động khi phát, `core.footLock`)**
- Khối có `terrain:true` là mặt đất. `groundAt` tìm mặt trên cao nhất dưới gót và mũi bàn chân, tính cả khối xoay (dốc).
- Chân đang đặt khoá đúng lên mặt khối (cổ chân cao 8,7 cm trên mặt khối, như trên sàn).
- Hông nâng theo từng lần đặt chân, chuyển mượt giữa hai lần đặt và không cao hơn chân trụ. Đi lên 6 bậc: hông lên đều 0,84 m, mỗi frame tăng tối đa 4 cm (trước khi sửa là 6 cm trong 1 frame).
- Chân đang vung chuyển mượt từ độ cao bậc cũ sang bậc mới, không cắm vào mép bậc. Đi xuống bậc / xuống dốc cũng được.
- Người chỉ có `pose` đứng trong vùng bục thì được nâng lên mặt bục; khung 3D cũng áp cho người không có contact.
- Không có khối terrain dưới chân thì tư thế giống hệt bản cũ (có test so từng khớp).
- Kiểm tra chuyển động (`FOOT_LOCK_STRETCH`, `AIRBORNE`) đo theo mặt đất dưới chân, không theo Y = 0.

**Đi kèm**
- Bake v0.11: độ nâng đã nằm trong `$root`, nên bỏ cờ `terrain` ở bản bake để không nâng hai lần.
- Nút "IK thích nghi địa hình" đổi thành "Địa hình: tự động". Bấm vào chỉ báo là đã tự động, không ghi thêm key (ghi thêm sẽ nâng hai lần).
- `ams-cli scenery`: bàn chân đứng trên mặt khối terrain lún ≤ 6 cm (lớp đệm bàn chân) không còn bị tính là xuyên.
- `agent-guide.md` 5f.8 viết lại: cơ chế, cách dựng bậc cho tự nhiên (bậc ≤ 30 cm; 40–60 cm vẫn đúng số đo nhưng trông như nhảy phắt lên), ví dụ cầu thang + bục đã đo. 5f.9 là hạn chế còn lại: bàn chân không nghiêng theo dốc.

**Kiểm tra**
- Test mới `tests/terrain-rc21-20.test.mjs` (5): cảnh không địa hình y như cũ, `groundAt` với bậc và dốc, leo 6 bậc (hông +0,84 m, chân đặt đúng mặt bậc, không lún, không giật, 0 lỗi 0 cảnh báo, không xuyên), đứng trên bục và đi xuống dốc, bake.
- 202 test qua. Có địa hình thì mỗi lần tính tư thế mất ~0,66 ms (không có thì 0,08 ms); `fullReport` cảnh cầu thang 0,14 s.
- Phiên bản module `?v=1.0.0-rc.21.49`.

### RC21.21 — Bàn chân nghiêng theo mặt dốc, tính địa hình nhanh gấp đôi

**Vì sao:** RC21.20 cho đi lên dốc nhưng lòng bàn chân vẫn nằm ngang. Trên dốc 15°, mũi chân cắm vào mặt dốc tới 5 cm, gót thì hổng.

**Bàn chân theo mặt nghiêng**
- `groundHit` trả cả pháp tuyến của mặt dưới chân. Gót và mũi cùng một mặt thì lấy mặt đó (bàn chân nghiêng theo); khác mặt (mép bậc) thì lấy mặt cao hơn như cũ.
- Chân khoá: hướng bàn chân xoay theo mặt dốc. Cổ chân cách mặt dốc 8,7 cm theo phương vuông góc (theo phương đứng là 8,7 / cos góc dốc).
- Lúc xoay trên mũi chân, lúc vừa nhả khoá và lúc đứng nghỉ sau khi bước xong cũng giữ nghiêng theo dốc, chuyển liền mạch giữa các pha.
- Thêm một lượt chặn mũi chân: ngón cắm vào mặt nghiêng quá 1 cm thì đẩy cổ chân lên đúng phần lún. Trên dốc 15°, suốt cảnh mũi chân lún tối đa 1,2 cm, bằng lúc đi sàn phẳng (trước khi sửa là 5,3 cm).

**Nhanh hơn**
- Trong một lần tính tư thế, khối địa hình và tư thế ở các mốc đặt chân chỉ tính một lần, rồi bỏ ngay sau lần tính đó nên không bao giờ bị cũ (có test dời bậc rồi đo lại).
- Cảnh cầu thang: mỗi lần tính tư thế 0,66 → 0,37 ms; `fullReport` 138 → 93 ms.

**Kiểm tra**
- Thêm 4 test vào `tests/terrain-rc21-20.test.mjs`: chân nghiêng đúng 15° ±1,5° và mũi chạm mặt dốc ở mọi lần đặt chân, người chỉ có `pose` đứng trên dốc, bộ nhớ tạm không làm kết quả cũ, mũi chân suốt cảnh không lún quá 1,5 cm.
- 206 test qua. Hướng dẫn 5f.8 / 5f.9 cập nhật. Phiên bản module `?v=1.0.0-rc.21.50`.

### RC21.22 — Hướng dẫn tự đủ cho GPT web: dán hướng dẫn, nhận code, dán vào app

**Vì sao:** muốn nhờ ChatGPT / Gemini dựng cảnh thì không thể gửi cả dự án. Cần một bản hướng dẫn dán thẳng vào chat, model trả về mảng lệnh JSON, người dùng chỉ việc dán vào app.

**`huong-dan-gpt.md` (mới)**
- Phần A cho người dùng (5 bước). Phần B cho model: hợp đồng đầu ra (một khối ```json, mở đầu `{"op":"reset"}`), hệ toạ độ và kích thước thật, bảng toàn bộ lệnh, tư thế (21 chính + tư thế `tv:` hay dùng), chuyển động kèm thời lượng đo được, bối cảnh (`shape`, `world` kèm số khối thêm vào), địa hình, keyframe vật thể, cảnh đánh nhau (bộ phận, bảng tầm trúng, nhịp an toàn), camera (hướng `azimuth`), danh sách tự kiểm, cách sửa theo báo cáo, 3 ví dụ đã chạy 0 lỗi.

**Bảng JSON**
- Nút **📘 Hướng dẫn cho GPT**: chép cả bản hướng dẫn vào bộ nhớ tạm (không chép được thì đổ vào ô để tự chọn).
- Dán **cả câu trả lời chat** cũng được: app tự lấy phần trong khối ```json, hoặc từ dấu `[` / `{` đầu tiên.
- Lệnh mới `reset`: xoá cảnh, đặt độ dài, giữ thư viện đòn của người dùng. Ctrl+Z để quay lại cảnh cũ.
- **Kiểm tra** chạy thử cả mảng lệnh rồi báo: lệnh lỗi, đòn không trúng / né hụt / `expect` không đạt kèm gợi ý, lỗi và cảnh báo chuyển động, nhân vật xuyên vật thể bối cảnh. Số lệnh đếm từ 1 cho khớp với mảng model gửi.
- Nút **Sao chép báo cáo cho GPT**: chép báo cáo kèm lời dặn "sửa các mục ✖ và gửi lại toàn bộ mảng".
- **Nạp vào cảnh** dùng lại kết quả vừa kiểm tra (không chạy lại); có mục ✖ thì vẫn nạp nhưng giữ bảng mở để chép báo cáo.

**Sửa**
- `frame` tính cả độ nâng địa hình: người đứng trên bục được camera bao đúng.

**Kiểm tra**
- `tests/gpt-guide-rc21-22.test.mjs` (9 test): 3 ví dụ trong hướng dẫn chạy 0 lỗi 0 vấn đề, mọi tên tư thế / chuyển động / bộ cảnh / lệnh nêu trong hướng dẫn có thật, số khối của `world` khớp, `reset`, lọc JSON từ câu trả lời chat, báo cáo bắt lệnh sai và xuyên vật thể, `frame` trên bục, nút có ở cả hai bản HTML.
- 215 test qua. Phiên bản module `?v=1.0.0-rc.21.52`.

### RC21.58 — Báo cáo cho GPT: cảnh báo nhẹ hiện ⚠, không bắt sửa

**Vì sao:** cảnh `director-cave` chạy đúng cả 4 nhịp combo nhưng báo cáo vẫn ghi "4 vấn đề cần sửa" với dấu ✖ cho `FOOT_SCUFF` (chân cạ sàn ở bước tiến ngắn). GPT sẽ cố sửa thứ nó không sửa được bằng lệnh và có thể làm hỏng nhịp đòn.

- `sceneReport`: lỗi chuyển động mức `warning` và cảnh báo của validator giờ là **⚠**, đếm riêng (`warnings`), không tính vào `problems`. ✖ chỉ còn cho: lệnh lỗi, đòn không trúng, né hụt, `expect` không đạt, lỗi chuyển động mức `error`, xuyên vật thể.
- Báo cáo có dòng dặn: ⚠ là cảnh báo nhẹ, không bắt buộc sửa, đừng đổi đòn/nhịp chỉ vì ⚠. Chỉ khi còn ✖ mới có câu "Hãy sửa đúng các mục ✖".
- Bảng JSON: "✓ 12 lệnh hợp lệ, không có vấn đề cần sửa · ⚠ 4 cảnh báo nhẹ (không bắt buộc sửa)".
- `huong-dan-gpt.md` B10 giải thích ✖ / ⚠ / ✔.
- Thêm 1 test (228 test qua). Phiên bản module `?v=1.0.0-rc.21.58`.

### RC21.59 — Menu Bối cảnh: cảnh mới, đổi bối cảnh giữ nguyên trận đánh, bỏ bối cảnh

**Vì sao:** nạp hang rồng xong thì không có nút nào để ra khỏi hang, đổi sang nơi khác hay bắt đầu cảnh mới.

**Menu 🌄 Bối cảnh** (thay nút "Hang rồng · Cinematic")
- **Cảnh mới** (thay cảnh hiện tại, có hỏi lại): Hang rồng (cảnh mẫu), Studio trống, Võ đường gỗ, Hẻm phố đêm, Rừng chiều, Đền bậc đá, Đấu trường đá. Cảnh mới có sẵn 2 nhân vật A, B đối mặt ở giữa và camera bao trọn; giữ thư viện đòn của anh.
- **Đổi bối cảnh · giữ nhân vật & chuyển động**: xoá bối cảnh cũ (hang hoặc khối của preset), dựng bối cảnh mới quanh trận đánh đang có. Track nhân vật, va chạm có chủ đích, camera, đạo cụ anh tự thêm đều giữ nguyên.
- **Bỏ bối cảnh**: chỉ còn nhân vật, chuyển động và đạo cụ.
- Mọi thao tác Ctrl+Z được.

**Chi tiết**
- `scene-presets.js` (mới): `SCENE_PRESETS`, `newScene`, `swapScenery`, `clearScenery`. Khối do preset tạo có `scenery:true`; khối hang có `visual`. Hai loại này không hiện nhãn tên (trừ khi đang chọn).
- Đấu trường dùng sân cát phẳng + cột + tường vòng (không có bệ nổi), vì đổi sang bệ cao làm chân của trận đánh có sẵn lún vào bệ.
- Sửa sọc nhấp nháy trên sàn: nền 3D có sẵn của Studio (cỏ, đá, tatami, sàn studio) trùng độ cao 0 với khối `floor`; giờ nền có sẵn luôn nằm sau (polygon offset). Cảnh GPT dựng có nền cũng hết sọc.

**Kiểm tra**
- `tests/scene-presets-rc21-59.test.mjs` (4 test): mọi preset tạo cảnh hợp lệ không ai xuyên vật thể; đổi cảnh `director-cave` sang 6 bối cảnh giữ nguyên 100% track nhân vật và va chạm có chủ đích, 0 lần xuyên vật thể; bỏ bối cảnh giữ đạo cụ người dùng; đổi ngược về hang.
- Trên trình duyệt: hang → võ đường (cú đá giây 3,6 giữ nguyên) → hang → cảnh mới hẻm phố, không lỗi console.
- 232 test qua. Phiên bản module `?v=1.0.0-rc.21.61`.

## RC21.62 — Giao diện dễ dùng (đợt 1) + zoom theo con trỏ

- **Thanh "Đang chỉnh"** (đầu panel phải, Animation Studio): `Nhân vật › Khớp` · `Frame N · t s` · chế độ **Xoay khớp / IK kéo / Di chuyển**.
  - **Tự đổi chế độ** (mặc định bật): bấm cổ tay / cổ chân → IK; khớp khác → Xoay khớp; đang ở IK thì khuỷu, gối, thân, đầu giữ IK. Bấm nút chế độ để chọn tay — studio nhớ cho loại khớp đó trong phiên. Không đụng tới Camera / Di chuyển / Co giãn.
  - **● Có chỉnh sửa chưa ghi · ◆ Ghi key (K)** hiện khi còn chỉnh sửa chưa thành key (khi tắt Auto-key). Bước frame / lặp nhịp sẽ nhắc trước khi bỏ chỉnh sửa.
  - Không có bảng nút khớp: chọn khớp bằng cách bấm thẳng lên nhân vật.
- **Hàng phát**: `‹ 1 frame` / `1 frame ›` (phím , .), nhãn **Key** trên nút nhảy key, **🔁 Lặp nhịp này** — lặp ±0,5 s quanh mốc ở 0,5×, bấm lại để tắt (trả tốc độ cũ).
- **Tên rõ nghĩa**: `📂 Mở project`, `⬇ Tải project` (file .json) khác với `◆ Ghi key` (ghi tư thế vào timeline).
- **🤖 GPT dựng cảnh** trên thanh trên: mở Bảng JSON (chép hướng dẫn → dán lệnh GPT trả về → chép báo cáo).
- **Zoom theo con trỏ**: cuộn chuột / chụm trackpad zoom về đúng điểm dưới con trỏ (nhân vật / vật thể → sàn → mặt phẳng tâm nhìn), điểm đó đứng yên trên màn hình.
- Kỹ thuật: `edit-ui.js` (overlay, nạp sau `workflow-ui.js`), cầu nối `globalThis.__amsEdit` trong engine (getter sống), `loopWin` trong vòng phát, `zoomAtCursor`. Test: `tests/edit-ui-rc21-62.test.mjs`.

## RC21.63 — Character Studio: zoom theo con trỏ, hết tràn chữ

- **Lăn chuột ở Character Studio** zoom về đúng chỗ con trỏ (OrbitControls `zoomToCursor`), giống Animation / Camera Studio.
- **Panel phải Character Studio** rộng hơn (300–380 px theo màn hình). Khối *Trang phục & trang sức* không còn tràn: ô chọn tự co, nút dài xuống dòng, hàng "Chọn phụ kiện… · Thêm" gọn một hàng.
- Nút **＋ Thêm diễn viên nữa** xuống dòng thay vì bị cắt chữ.
- Thanh "Đang chỉnh" (Animation Studio): chưa chọn gì thì chỉ hiện 1 dòng hướng dẫn, ẩn hàng chế độ.
- Đã dò tự động chữ tràn / bị cắt ở cả 3 Studio, cỡ 1280×800 và 1440×900: sạch. Module `?v=1.0.0-rc.21.66`.

## RC21.64 — Timeline gọn: không thêm hàng riêng cho khớp

- **Chỉ hiện keyframe của cái đang chọn**: bấm nhân vật / vật thể thì timeline mở đúng 1 hàng của nó; chưa chọn gì thì hiện dòng nhắc "Bấm vào nhân vật hoặc vật thể để xem keyframe của nó". Mỗi vật thể 1 hàng, không bày hết ra cho đỡ rối mắt, khỏi bấm nhầm.

- Chọn một khớp (vd khuỷu tay) **không còn chèn thêm hàng "A / Khuỷu tay…"** dưới hàng nhân vật. Timeline chỉ có 1 hàng cho mỗi nhân vật / vật thể; chọn khớp thì hàng nhân vật đó sáng lên. Ghi key vẫn như cũ. Module `?v=1.0.0-rc.21.68`.

## RC21.65 — Tab Tạo dáng gọn (chưa đẩy, chờ anh kiểm tra)

- **Khoá bộ phận chỉ 1 nút**: bấm khớp → `📌 Khoá <khớp>` / `🔓 Mở khoá` (phím O). Bỏ bảng khoá từng khớp, đoạn giải thích dài và nút "Tách khoá theo đoạn". "Mở khoá tất cả" chỉ hiện khi có khớp đang khoá.
- **Bỏ mục Keyframe mới · Nội suy** (key mới mặc định Mượt).
- **Chỉnh nhanh / chậm giữa 2 keyframe** về lại tab **Tạo dáng**, ngay dưới nhóm Khớp (trước đó nằm ở tab Chuyển động nên tưởng mất).
- Tab Tạo dáng bỏ: IK chính xác · từng key, IK phối hợp toàn thân, Công cụ, Tiếp xúc giữa nhân vật, Tư thế. Còn lại: Khớp · Đoạn giữa 2 keyframe · Bàn tay · Khoá bộ phận. Phím tắt cũ vẫn chạy.
- **Đoạn giữa 2 keyframe**: bỏ bảng 18 kiểu chuyển động và dòng nguồn; còn đường cong kéo 2 chấm đỏ, Dài (giây), Nhanh hơn / Chậm hơn, Phát lặp đoạn này.
- **Bàn tay, Khoá, Reset lên thanh công cụ** (cạnh nút ⋯): `📌 Khoá` (bấm khớp → khoá / 🔓 mở khoá), `✋ Bàn tay ▾` (dáng tay · tay nào · Áp dụng tại mốc này), `↺ Reset ▾` (Reset tay/chân, Reset tư thế, Mở khoá tất cả). Panel phải chỉ còn Khớp và Đoạn giữa 2 keyframe.
- **Bỏ phần trùng**: thanh "Đang chỉnh" không còn tên khớp / frame / 3 nút chế độ / ô Tự đổi (đã có ở đầu panel và thanh công cụ); chỉ hiện dòng "Có chỉnh sửa chưa ghi · Ghi key (K)" khi cần. Tự đổi IK/Xoay vẫn chạy; chọn tay ở thanh công cụ thì studio nhớ cho loại khớp đó.
- **Bỏ icon / emoji** khỏi chữ nút và menu (giữ ▶ ◀ ◆ và ✖ ⚠ ✔ có nghĩa; nút chỉ có icon như ⏮ giữ nguyên).
- Module `?v=1.0.0-rc.21.75`.

## RC21.66 — Camera Studio nhiều camera (chưa đẩy, chờ anh kiểm tra)

- **Nhiều camera**, mục **Nhiều camera** ở đầu tab Camera:
  - Mỗi cam có key riêng. Bấm tên cam để xem và chỉnh cam đó: kéo góc rồi bấm K. Viền sáng là cam đang chỉnh.
  - **+ Thêm cam** lấy đúng góc đang nhìn.
  - Mỗi cam có thêm Đổi tên và Xoá.
- **Nút BẬT / TẮT** cho từng cam:
  - Màu xanh BẬT là cam đang lên hình ở đầu phát.
  - Bấm TẮT của cam khác thì tạo **key bật cam** tại mốc hiện tại.
  - Dưới mỗi cam ghi rõ các khoảng bật, ví dụ "Bật 0.00–2.00 s".
- **Key bật / tắt cam có thời gian**:
  - Danh sách key ghi rõ giây, sửa được: "2.00 · TẮT Cam 1 · BẬT Cam 2". Có nút Bỏ.
  - Timeline có hàng **Bật / tắt cam**: dải màu theo cam, mỗi hình thoi là một key. Bấm để tua, kéo hình thoi để dời key.
- **Nút Ghi key trên dòng của từng cam**: ghi góc đang nhìn (kể cả đang kéo dở) thành key của đúng cam đó tại mốc hiện tại, không cần chọn cam trước hay nhớ phím K. Ctrl+Z hoàn tác được.
- **Mỗi cam một hàng keyframe riêng** trên timeline (Key Cam 1, Key Cam 2, …, mỗi cam một màu), không còn chung một hàng. Bấm vào hàng nào thì chỉnh cam đó; hàng đang chỉnh được tô sáng.
- **Hộp camera trong cảnh**:
  - Mỗi cam là một hộp có khung ngắm và tên, xanh lá khi đang BẬT, nhờ vậy thấy Cam 1, Cam 2 đặt ở đâu.
  - Chỉ hiện trong Camera Studio (Animation Studio không hiện). Cam đang nhìn qua thì ẩn hộp của chính nó.
  - **Không bao giờ lọt vào video**: hộp chỉ vẽ trên màn hình dựng và tắt khi ghi video hoặc xuất (MP4, Flow, GLB, ảnh).
- **Xem bản dựng** (mặc định bật, luôn dùng khi phát): màn hình hiện cam đang BẬT theo từng mốc. Kéo góc lúc đang xem bản dựng thì chỉnh luôn cam đang lên hình.
- **Xuất theo bản dựng**: video, GLB, gói AI, prompt và bake đều dùng đúng cam đang BẬT. Đổi cam là cắt cứng; trong mỗi đoạn, chuyển động của cam giữ đúng ở mọi frame.
- **Đoạn giữa 2 keyframe sáng lên**: khi mục chỉnh độ mượt đang mở, 2 key ở hai đầu đoạn đang chỉnh sáng vàng trên timeline (cả hàng key lớn lẫn hàng của nhân vật / cam đang chọn), có dải vàng nối giữa, nên biết ngay đang chỉnh đoạn nào. Dùng được ở Animation Studio và Camera Studio.
- **Khớp bị khoá có chấm đỏ nhỏ** ngay tại khớp, luôn vẽ trên cùng (không bị chấm vàng của khớp đang chọn che), nên nhìn là biết khớp nào đang khoá.
- **Animation Studio: xoay / kéo khung nhìn lúc đang phát thì timeline chạy tiếp** để xem chuyển động từ nhiều góc. Chỉ dừng khi bấm trúng nhân vật / vật để chỉnh.
- **Animation Studio: bỏ nhóm trục X Y Z và nhóm Xoay quanh / Kéo / Bay / ⌂** trên thanh công cụ (chọn trục bằng cách kéo vòng màu; phím H vẫn về góc nhìn mặc định). Camera Studio giữ nhóm Xoay quanh / Kéo / Bay.
- **IK khó bấm nhầm hơn** (Animation Studio, chế độ IK):
  - Chỉ bắt đúng các chấm IK đang hiện, không bắt ngón tay, cẳng tay hay khớp khuất. Hai chấm chồng nhau thì chấm nằm trước thắng.
  - Rê chuột tới đâu, chấm sẽ bị bấm sáng lên và con trỏ thành bàn tay.
  - Tay / chân phía sau mờ đi để biết chấm nào ở trước. Chấm nhỏ hơn một chút, vùng bắt quanh chấm rộng hơn.
  - Bấm trượt chấm thì không chọn tường / vật phía sau; kéo là xoay khung nhìn.
- Dữ liệu: `project.cameraRig = {cams:[{id,name,keys}], cuts:[[giây, camId]], edit}`. Mảng `cameraKeys` vẫn là key của cam đang chỉnh, nên mọi công cụ camera cũ dùng tiếp được. Project cũ không có rig thì chạy như trước.
- Module `?v=1.0.0-rc.21.94`.

## RC21.67 — Lưu lên Google Drive, chia mục sẵn

- Nút **Drive** ở góc phải thanh trên cùng (thấy ở cả 3 studio). Dán Client ID (Google Cloud) và link thư mục Drive một lần, bấm **Kết nối Google Drive** để đăng nhập. Client ID và link chỉ lưu trong trình duyệt, không nằm trong mã nguồn.
- Kết nối xong, studio tự tạo các mục con trong thư mục gốc: `Cảnh` (có `Cảnh/Bản lưu`), `Kho`, `Video`, `3D`, `AI`, `Khác`.
- **Tự lưu cảnh** lên `Cảnh/<tên cảnh>.json`, 8 giây sau lần chỉnh cuối (không lưu khi đang phát hoặc còn chỉnh dở chưa ghi key). Lưu lại thì ghi đè, không tạo file trùng. Tên cảnh đặt trong bảng Drive và lưu trong project (`sceneName`).
- **Lưu bản mốc** lưu thêm một bản có ngày giờ vào `Cảnh/Bản lưu`, không ghi đè.
- **Mở cảnh từ Drive** liệt kê các cảnh trong mục `Cảnh` để mở lại (dùng được trên máy khác).
- **File xuất** vẫn tải về máy như cũ, đồng thời gửi lên đúng mục: video, video điều khiển và gói Flow vào `Video`; GLB và BVH vào `3D`; prompt, brief và storyboard vào `AI`; gói kho .zip và thư viện vào `Kho`; báo cáo vào `Khác`. Tên file có tên cảnh và giờ phía trước. Tắt được bằng ô "File xuất … cũng lưu lên Drive".
- Module `drive-sync.js`, `?v=1.0.0-rc.21.96`. Test: `tests/drive-sync-rc21-67.test.mjs` (dùng Drive giả).

## RC21.68 — Bỏ nút "GPT dựng cảnh"

- Bỏ nút "GPT dựng cảnh" trên thanh trên cùng. Bảng JSON vẫn mở bằng nút `{ } JSON` như cũ.
- Module `?v=1.0.0-rc.21.97`.

## RC21.69 — Bối cảnh rừng ảnh thật

- Ô chọn ánh sáng có thêm **Rừng hoàng hôn**, **Rừng u tối**, **Rừng buổi sáng**. Mỗi loại dùng ảnh HDRI thật làm bầu trời và ánh sáng (Poly Haven, CC0), kèm một đèn nắng để có bóng đổ.
- Chọn rừng thì hiện thêm ô **Mặt đất**: Đất lá rừng, Đất rừng lẫn đá, Nền đá. Đây là texture PBR thật (màu, độ nổi, độ nhám), mỗi ô texture khoảng 3 m.
- Vùng giữa bán kính 6,5 m phẳng ở độ cao 0 để nhân vật đứng. Ra ngoài là đồi thấp nhô dần.
- Khoảng 46 cây tự sinh bằng EZ-Tree (sồi, thông, tần bì, dương; MIT, nạp từ CDN), rải từ 9,5 m trở ra.
- Lựa chọn ánh sáng và mặt đất giờ được lưu vào cảnh (`studio.lighting`, `studio.ground`), mở lại vẫn giữ.
- Mục Bối cảnh: "Rừng chiều" (cây khối hộp) đổi thành **Rừng (ảnh thật · HDRI)**.
- File: `3d/forest.js`, `3d/forest/` (12 file, 15 MB, nguồn ghi ở `3d/forest/NGUON.md`). Module `?v=1.0.0-rc.21.99`. Test: `tests/forest-rc21-69.test.mjs`.

## RC21.70 — Gói Flow và video điều khiển ra hình 3D thật

- Trước đây ảnh khung trong `flow-pack.zip` và video điều khiển chế độ thường chỉ dùng lớp 3D thật khi cảnh là Hang rồng. Mọi bối cảnh khác bị chụp bằng hình nhân khối của lớp điều khiển.
- Giờ mọi bối cảnh (Studio, Võ đường, Rừng…) đều chụp bằng lớp 3D thật: nhân vật có da, bối cảnh, bóng đổ, giống hệt màn hình.
- Trước khi xuất, studio chờ model 3D của mọi nhân vật (và rừng, nếu có) nạp xong để không có khung bị thiếu.
- Video depth và openpose giữ nguyên kiểu vẽ đơn giản cho AI đọc chuyển động.
- Module `?v=1.0.0-rc.21.100`. Test: `tests/export-3d-rc21-70.test.mjs`.

## RC21.71 — Nút Delete xoá keyframe

- Nút "Xoá key" đổi thành **Delete** ở Animation Studio và Camera Studio. Menu ▾ giữ nguyên; nếu đã chọn xoá mọi key thì nút ghi rõ "Delete · mọi key tại mốc".
- Sửa lỗi từ RC21.64: chọn một khớp thì nút xoá (và phím Delete) bị tắt dù khớp đó có key tại mốc.
- Khi mốc chưa có key để xoá, nút vẫn nhìn rõ thay vì mờ gần như mất.
- Module `?v=1.0.0-rc.21.101`. Test: `tests/delete-key-rc21-71.test.mjs`.

## RC21.72 — Xoá ghi chú bằng Delete

- Bấm vào ghi chú trên timeline để chọn (viền vàng), rồi bấm nút **Delete** hoặc phím Delete để xoá. Chỉ ghi chú bị xoá, keyframe giữ nguyên; hoàn tác được.
- Nhấp đúp để sửa, xoá hết chữ rồi OK cũng xoá ghi chú (trước đây để lại ghi chú rỗng). Chuột phải vẫn xoá như cũ.
- Module `?v=1.0.0-rc.21.103`. Test: `tests/delete-note-rc21-72.test.mjs`.

## RC21.73 — Chuột trong chế độ IK

- Chuột trái chỉ kéo chấm IK; kéo trượt ra ngoài không còn làm xoay khung nhìn.
- Chuột phải xoay khung nhìn, lăn để zoom, chuột giữa (hoặc Shift + chuột phải) để dịch.
- Áp dụng cho IK ở Animation Studio và "IK thử dáng" ở Character Studio. Các chế độ khác giữ nguyên.
- Module `?v=1.0.0-rc.21.105`. Test: `tests/ik-mouse-rc21-73.test.mjs`.

## RC21.74 — IK hông không dời cả nhân vật

- Kéo chấm hông trong IK: hông di chuyển, hai bàn chân giữ nguyên chỗ và hướng, gối tự gập. Trước đây cả nhân vật bị dời theo.
- Chân hết tầm hoặc tới giới hạn khớp thì hông dừng lại, bàn chân không bị kéo đi.
- Muốn dời cả nhân vật thì dùng chế độ Di chuyển.
- Module `?v=1.0.0-rc.21.106`. Test: `tests/hip-ik-rc21-74.test.mjs`.

## RC21.75 — Bấm Delete là xoá keyframe ngay

- Đứng ở keyframe nào thì nút và phím Delete xoá được ngay, không cần chọn nhân vật trước.
- Phần đang chọn có key tại mốc: chỉ xoá phần đó. Khớp đang chọn không có key: xoá key của cả nhân vật đó. Chưa chọn gì, hoặc nhân vật đó không có key: xoá cả mốc. Hoàn tác được.
- Module `?v=1.0.0-rc.21.107`. Test: `tests/delete-now-rc21-75.test.mjs`.

## RC21.76 — Thêm 18 hành động mới, Tự sửa lỗi logic & sửa 12 lỗi logic

1. **Tăng gấp đôi kho chuyển động dựng sẵn (18 → 36 hành động, +6 tư thế mới)**
   - **6 tư thế mới (`POSES`)**: `sword_thrust` (đâm kiếm thẳng, lưỡi hướng `+Z`), `hook` (đấm móc ngang), `uppercut` (đấm móc dưới), `front_kick` (đá tống trước), `knee_strike` (lên gối), `kneel` (quỳ một gối).
   - **18 hành động mới (`MOTIONS`)**, chia 4 nhóm trong menu **Chuyển động**:
     - *Di chuyển*: `step_back` (bước lùi thủ thế), `turn` (quay người tại chỗ có chuyển trụ).
     - *Chiến đấu · Tay không*: `hook`, `uppercut`, `combo_punch` (liên hoàn 1-2), `front_kick`, `low_kick` (đá phá trụ), `knee_strike`, `hit_react` (trúng đòn choáng lùi), `get_up` (chống tay đứng dậy sau khi ngã).
     - *Chiến đấu · Vũ khí*: `sword_thrust` (đâm kiếm thẳng), `sword_combo` (liên hoàn kiếm chém đôi).
     - *Đời thường & diễn xuất*: `crouch_down` (ngồi thụp xuống), `pick_up` (cúi nhặt đồ), `wave_hand` (vẫy tay chào), `bow_greet` (cúi chào), `nod` (gật đầu), `cheer` (ăn mừng chiến thắng).
   - Tích hợp đầy đủ vào `hit`, `combo` (`beat.motion`), `PEAK`/`ATTACK` (`ai-brief`), Motion Matching (`daily` group) và kịch bản tiếng Việt (`parseMotionScript`).

2. **Tính năng mới: Tự sửa lỗi logic chuyển động (`fixProjectLogic` / `{op: "fix"}` / CLI `fix` / nút UI)**
   - Bộ sửa lỗi 6 bước xác định (không phá key đang bảo vệ `manualLocks`, hoàn tác `Ctrl+Z` một bước):
     1. Sắp xếp key lệch thứ tự, gộp key trùng frame, mở rộng `duration` nếu có key vượt biên và sửa tham chiếu `cameraRig` hỏng.
     2. Gỡ lật góc Euler ±360° (`ROTATION_FLIP`) trên khớp và `yaw`.
     3. Kẹp các key vượt giới hạn giải phẫu (`KNEE_HYPEREXTENSION`, `ELBOW_HYPEREXTENSION`, `JOINT_RANGE`).
     4. Tự bổ sung khoá chân trụ (`autoContacts`) khi phát hiện trượt chân (`FOOT_SLIDE`).
     5. Nâng vật thể âm sàn (`PROP_UNDER_FLOOR`) và nâng `$root.y` cục bộ tại các mốc xuyên mặt đất/địa hình (`GROUND_PENETRATION`).
     6. Tách chồng lấn ngang giữa các nhân vật (`ACTOR_OVERLAP`) ngoài khoảng `intendedContacts`.
   - Dùng qua nút **Tự sửa lỗi logic** (cạnh *Quét lỗi chuyển động*), lệnh JSON `{"op":"fix"}`, `new Studio().fix()`, `window.ams.fixLogic()`, hoặc `node ams-cli.mjs fix <in.json> [out.json]`.

3. **Sửa 12 lỗi logic tồn đọng**
   - Multi-camera (`cameraRig`): kiểm tra đầy đủ trong `validate(p)`; co giãn/retime đồng bộ trong `scaleRange`, `resizeTimeline('stretch')`, `lastEvent`, `edRetime`; giữ nguyên hard-cut (`hold`) trong `extractScene` và tách clip theo điểm cắt multi-cam trong `clipRanges({byShot:true})`; gom thao tác thêm/xoá camera vào một bước Undo duy nhất trong `edit-ui.js`; đồng bộ `flatCameraKeys` sang `Previs Studio`.
   - Bảo vệ key (`manualLocks`): chặn xoá nhầm trong `deleteFrames`, `removeScopedFrame`, nút/phím `Delete`, xoá vùng chọn và Graph Editor.
   - Không cộng đúp độ cao địa hình (`fkRootLift`) khi lưu `$root.y` trên `terrain` (đặc biệt sau khi kéo IK hông).
   - Co giãn `walk`/`run`/`jump`/`land` theo `bodyScale` (`0.5×`–`2.5×`) không còn xuyên sàn hay rách khoá chân.
   - Truyền `defaultMotionCtx()` cho `makeAiBrief` và Motion Matching (`clipFrom`) để không còn lỗi khi gặp `sit_down`/`stand_up`/`crouch_down`/`pick_up`.
   - `setEpisode` chấp nhận đầy đủ ánh sáng rừng (`forest-sunset`, `forest-dark`, `forest-morning`); `autoContacts` nhận diện đúng chân trụ trên địa hình `terrain`.
   - Module `?v=1.0.0-rc.21.108`. Test: `tests/actions-logic-rc21-76.test.mjs`.
