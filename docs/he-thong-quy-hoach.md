# Hệ thống quy hoạch vương quốc — thiết kế (20/12/2026)

Mục tiêu: mỗi vương quốc **sinh ra từ địa hình, mục đích, tộc, dân số và kinh tế**, không đặt tay từng công trình hay rải để lấp đất.
Một hạt giống (seed) cho đúng một kết quả, chạy được trên nhiều địa hình và nhiều tộc, có kiểm tra tự động.

## 0. Rà code hiện tại — chỗ yếu

| Chỗ | Hiện trạng | Vấn đề |
|---|---|---|
| `src/orcCapital.js` + `src/orc/*.js` | Mọi vòng đường, nút, khu đều **viết cứng toạ độ** (vd. `ringNW: cx -75, cz -90`). 9 khu gọi `place(ctx)` theo thứ tự, khu sau né khu trước bằng `free(x, z, r)` | Chỉ dựng được một kinh đô, một chỗ. Đổi địa hình hay tộc là phải viết lại; khu đặt sau chịu thiệt (sạp lấp chỗ trống); không có lô đất, không có quan hệ chức năng giữa công trình |
| Kích thước kinh đô | Do hệ số nén (`ORC_COMPACT`) quyết định | Không suy ra từ dân số → vòng 24 nén chen chúc, vòng 31 nới tay |
| Sạp, lều | Rải dọc đường tới khi hết chỗ | "Lấp đầy diện tích", số lượng không có lý do kinh tế |
| `src/plan.js` (làng) | Khảo sát lưới, chấm điểm (đất bằng, nước, đường), giãn cách, mỗi làng một nghề | **Tốt** — giữ, dùng lại cho bước 1–2 |
| `src/kingdom.js` | Đặt hoàng thành, đại doanh, thủy trại theo atlas | Dùng được làm đầu vào bước 5, nhưng layout atlas vẫn tròn đồng loạt |
| Kiểm tra | `auditScale`, test sân đấu trường, test khung vuông | Chưa có kiểm tra chồng lấn tổng, lối tiếp cận, mạng đường liên thông, trùng lặp mẫu |

## 1. Học gì từ 4 dự án (tự viết lại, không chép code)

- **watabou/TownGeneratorOS** (GPL-3.0 → chỉ học ý, không chép): mảnh Voronoi quanh tâm, nới Lloyd; tường bao các mảnh trong, cổng ở đỉnh tường; đường chính = đường ngắn nhất từ cổng tới quảng trường; **gán khu bằng hàm chấm điểm** (chợ ở quảng trường, quý tộc cạnh công viên và xa khu nghèo, khu nghèo ra rìa); **chia lô bằng cắt đôi cạnh dài** đệ quy (`minSq`, độ hỗn loạn lưới, tỉ lệ bỏ trống) — tham số khác nhau cho từng loại khu.
- **alexderbin/sketch3d** (MIT): **kiểu cấu trúc là dữ liệu** (polis, town, village, castle_inside, hive…: cỡ, kiểu đường, kiểu lô, tỉ lệ loại nhà, số tầng, dải mật độ GSI/FSI); đường lưới có trường méo sin; đường Voronoi giá `dài × (1 + 4 × dốc)`; **đường mọc dần** (Parish–Müller: hàng đợi ưu tiên, rẽ nhánh 90°, chụp nút gần, nối mảnh rời); lô kiểu "burgage" (mặt tiền 5,5–10,5 m, sâu 20–38 m, phải giáp đường); **trường ảnh hưởng** quyền lực `max s·exp(-(d/r)²)`, giao thương theo lưu lượng đường, giàu nghèo theo khoảng cách tâm và độ cao; mỗi kế hoạch ghi **lý do từng quyết định**.
- **dottyboy/GameArchitect** (GPL-3.0 → chỉ học ý): kế hoạch lồng nhau (khu → lô → công trình), seed con = `hash(seed cha, id)` nên thêm một nhà không làm đổi nhà khác; **cổng nối (anchor)** cửa, cổng, đường có hướng và bề rộng; nắn nền mỗi công trình rồi mờ dần ra 10 m; kiểm tra: không chồng, nằm trong cha, tham chiếu cổng đúng.
- **Azgaar/Fantasy-Map-Generator** (MIT): loại đô thị theo địa hình (Cảng, Hồ, Cao nguyên, Ven sông, Du mục, Săn bắn, Thường); kinh đô chọn chỗ điểm cao; dân số theo sức chứa đất; tầng dữ liệu tách khỏi tầng vẽ (bộ vẽ không sửa dữ liệu).

## 2. Quy trình 12 bước

Toàn bộ bước 1–8 và 12 là **dữ liệu thuần** (không three.js), chạy được trong Node để test. Bước 9–11 là dựng hình.

| # | Bước | Đầu vào → đầu ra | Thuật toán |
|---|---|---|---|
| 1 | Phân tích địa hình | hàm `height(x,z)`, `water(x,z)` → lưới ô 2 m: độ dốc, xây được, gần nước, ngập, độ nhô | lấy mẫu, gradient; vùng xây được = dốc < ngưỡng tộc, không nước |
| 2 | Mục đích hình thành | địa hình → `purpose`: `trade` (ngã sông, ngã đường), `fortress` (đèo, mỏm cao), `port` (bờ biển), `mining` (núi, đá), `agrarian` (đồng bằng màu mỡ), `sacred` (cây cổ thụ, suối) | chấm điểm từng mục đích, lấy cao nhất; ghi lý do |
| 3 | Đặc điểm tộc | `race` → hồ sơ: chiều cao (`toUnits`), vật liệu, màu, kiểu cấu trúc ưa dùng, bề rộng đường, cỡ lô, loại nhà, dốc chịu được | bảng dữ liệu `RACE_PROFILE` |
| 4 | Dân số, kinh tế | đất canh tác, nước, mục đích, tộc → `population`, số hộ, nghề; **bán kính đô thị suy từ dân số và mật độ tộc** | sức chứa = diện tích canh tác × năng suất + thưởng giao thương; số nhà = dân / cỡ hộ; xưởng, chợ, kho theo tỉ lệ |
| 5 | Trung tâm quyền lực | ô xây được → vị trí cung điện / pháo đài / cây thiêng | điểm = độ nhô + phòng thủ (dốc quanh, nước) + gần tâm |
| 6 | Mạng giao thông | kiểu cấu trúc + địa hình → đồ thị đường (nút, cạnh, bề rộng, cấp) | xem mục 3 |
| 7 | Khu chức năng | các ô phố (mặt đồ thị) → loại khu | hàm chấm điểm kiểu watabou + trường ảnh hưởng; hạn ngạch từ bước 4 |
| 8 | Lô đất | ô phố → lô (đa giác, mặt tiền, hướng cửa) | cắt đôi cạnh dài đệ quy, tham số theo khu; lô phải giáp đường |
| 9 | Kiến trúc | lô + tộc + chức năng → mô tả công trình (khối, số tầng, mái, vật liệu, biến thể) | ngữ pháp kiến trúc theo tộc; biến thể từ `hash(seed, id)` |
| 10 | Bố trí | mô tả → vị trí, hướng, cao độ nền, cổng nối | lùi vào lô, cửa quay ra đường, nắn nền mờ dần |
| 11 | Nội, ngoại cảnh | khu → đồ vật đúng chức năng (đe ở xưởng, sạp ở chợ, máng ở chuồng) | số lượng theo hạn ngạch, không rải lấp |
| 12 | Kiểm tra | toàn bộ kế hoạch → danh sách lỗi | mục 6 |

## 3. Tám kiểu cấu trúc (không dùng một hình tròn cho mọi nơi)

| Kiểu | Khi nào chọn | Cách sinh đường |
|---|---|---|
| Hướng tâm (radial) | quyền lực mạnh, đất bằng, cần phòng thủ | mảnh Voronoi quanh tâm + tường + đường cổng → quảng trường |
| Tự nhiên (organic) | làng lớn dần, không quy hoạch trung ương | đường mọc dần, rẽ nhánh, giá theo dốc |
| Dọc sông / bờ biển (linear) | mục đích `port`, `trade` ven sông | trục song song bờ, nhánh vuông góc xuống bến |
| Phân tầng (terraced) | dốc lớn, núi | đường bám đường đồng mức, bậc thang nối tầng |
| Ô bàn cờ (grid) | quân sự, thuộc địa, tộc kỷ luật | lưới có trường méo nhẹ, xoay theo địa hình |
| Đa trung tâm (polycentric) | nhiều làng nhập lại, nhiều nghề | nhiều tâm, nối bằng cây khung nhỏ nhất + vòng |
| Trong núi / dưới đất (underground) | lùn, mỏ | cổng vào vách núi, đồ thị hầm, sảnh lớn |
| Trên cây (treetop) | tiên | nút = cây cổ thụ, cạnh = cầu treo, nhà quanh thân cây |

## 4. Tộc — ngôn ngữ thiết kế

| Tộc | Kiểu ưa dùng | Vật liệu, màu | Hình khối, tỉ lệ | Tổ chức không gian |
|---|---|---|---|---|
| Người | radial, organic, linear, grid | đá xám, gỗ sồi, mái ngói đỏ nâu | nhà 2–3 tầng, mái dốc, lâu đài tháp tròn | phố hẹp, quảng trường chợ, nhà thờ, tường thành |
| Tiên | treetop, organic | gỗ sáng, lá, bạc, xanh lục | thanh mảnh, cao, cong, mái lá | rải thưa, hoà rừng, cầu treo |
| Orc | radial, polycentric | đá thô, gỗ nặng, sắt, da, đỏ thẫm | thấp, rộng, cọc nhọn, ngà | đấu trường + pháo đài làm tâm, trại theo thị tộc |
| Lùn | underground, terraced | đá khắc, đồng, vàng | vuông vức, dày, cửa vòm | khắc vào núi, mỏ, lò luyện |
| Undead | radial đổ nát, organic | đá đen, tím, xương | Gothic nhọn, vỡ | hầm mộ, đền cổ, di tích |

Chiều cao người, nhà, cây theo `src/worldScale.js`. Mỗi tộc có bảng biến thể; không quá 15% công trình trùng hệt nhau.

## 5. Đủ chức năng — mỗi công trình có lý do

Mỗi công trình trong kế hoạch có: `function`, `capacity` (người ở / thợ / chỗ chứa), `economy` (sản xuất gì, tiêu thụ gì), `links` (gắn với công trình nào: lò → mỏ, chợ → kho).
Các khu: cung điện, quý tộc, dân phổ thông, dân nghèo, thương mại, quân đội, tôn giáo, giải trí, dịch vụ (quán trọ, nhà tắm), nông nghiệp, chăn nuôi, sản xuất, kho, khai khoáng, cảng, vệ sinh (giếng, cống, bãi rác hạ nguồn).
Có khu nào là do dân số, mục đích hoặc địa hình cần — **không có lý do thì không xây**.

## 6. Kiểm tra (bước 12) — chạy với nhiều seed, nhiều địa hình, nhiều tộc

- Không chồng lấn công trình (trừ kết nối có chủ đích, đánh dấu `attachedTo`).
- Chân công trình: không lơ lửng > 0,15, không chìm > 0,3 (sau nắn nền).
- Mỗi công trình có đường từ cửa tới mạng đường; mạng đường liên thông.
- Tỉ lệ công trình trùng hệt ≤ 15%; đa dạng chiều cao, hướng.
- Diện tích đô thị khớp dân số (dải mật độ của tộc), số nhà khớp số hộ.
- `auditScale` xanh.
- Ngân sách: số lượt vẽ, số tam giác theo cấp LOD; công trình gom InstancedMesh theo loại, chia ô (chunk) cho frustum culling.
- Bộ test: 5 seed × 4 địa hình mẫu (đồng bằng có sông, bờ biển, sườn núi, rừng) × 5 tộc.

## 7. Lộ trình

| Vòng | Việc |
|---|---|
| 32 | Lõi dữ liệu `src/realm/` bước 1–8 + 12, địa hình giả lập, 8 kiểu đường (bản đầu), test nhiều seed; công cụ xem 2D `tools/realm-preview.html` |
| 33 | Bước 9–11: ngữ pháp kiến trúc theo tộc, dựng three.js (InstancedMesh, chunk, LOD) |
| 34 | Chuyển kinh đô Orc sang hệ mới (giữ đấu trường, pháo đài làm công trình đặc biệt) |
| 35+ | Dựng các vương quốc tộc khác trên bản đồ thật |
