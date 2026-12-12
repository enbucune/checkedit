# Bản Đồ Thế Giới 3D

Thế giới Three.js dựng từ `public/map.webp`: 7 quốc gia, 28 thành phố, bay lượn tự do.

## Chạy

```bash
npm install
```

```bash
npm run dev
```

Chơi trực tuyến: https://enbucune.github.io/meochano2/ (tự cập nhật mỗi khi đẩy lên nhánh `main`).

Mở http://localhost:5173 . Bản tĩnh để đưa lên máy chủ: `npm run build` (kết quả trong `dist/`).

## Sự sống trong thế giới

- **Cây cỏ:** 11 loại cây (thông, thông tuyết, cây lá rộng, cổ thụ, đào, phong đỏ, tre, bách, cọ, xương rồng) và đá;
  cỏ, hoa, bụi, lau sậy mọc quanh nơi đang bay và lay theo gió.
- **Con người:** làng quê, ruộng, đụn rơm, bãi rào, cối xay gió quay, chợ, cờ, cầu, bến thuyền, hải đăng;
  người và xe ngựa đi trên đường; cư dân đi lại trong phố (đêm vắng hơn); ruộng có luống và nông dân làm đồng quanh làng;
  công trình có vân ngói, gạch khi nhìn gần.
- **Động vật:** trâu, bò, cừu, ngựa, hươu, đoàn lạc đà, cá heo, cá voi, chim, bướm, vịt bơi trên sông hồ (có thuyền nan đi kèm vài khúc).
- **Không khí:** khói bếp; tuyết ở phương bắc, cánh hoa, lá đỏ, bụi cát tùy vùng; đom đóm, đèn trời, pháo hoa và dãy đèn lồng đỏ ở kinh đô ban đêm; khinh khí cầu.
- **Thời tiết & nước:** mưa, giông có sấm chớp, cầu vồng sau mưa, thác nước trên núi.
- **Âm thanh:** gió, sóng, mưa, thác, chim, dế, sấm, tổng hợp trong trình duyệt (mặc định tắt).

## Đền chùa, quân sự, hang động

- **Đền chùa (J):** 7 quần thể có tam quan, chính điện, tháp, lầu chuông, lư hương, sư tăng; Đại Phật Tự và
  Thiền viện Thạch Nham có đại tượng Phật; Kim Sa có đền kim tự tháp bậc. Miếu nhỏ rải quanh làng.
- **Quân sự (N):** 7 pháo đài/đại doanh có tường thành, doanh trại, máy bắn đá, bia tập, đội hình duyệt binh,
  lính tuần; thủy trại có chiến thuyền; phong hỏa đài trên đồi.
- **Hang động (G):** 6 cửa hang trên sườn núi. Bay sát cửa để vào bên trong (thạch nhũ, tinh thể, hồ ngầm,
  bàn thờ cổ); lùi ra cửa hoặc bấm X để rời hang.

Tên các địa danh này là hư cấu, không có trên bản đồ gốc.

## Chủng tộc (R)

10 làng của 7 tộc, mỗi tộc có kiến trúc, trang phục và sinh hoạt riêng: Tiên tộc (cây thế giới, nhà trên cây),
Orc (trại có hàng chông, sảnh chiến, sói cưỡi), Người Lùn (cổng đá, lò rèn, xe goòng),
Người Cá (thủy cung san hô), Tiên Nấm (nhà nấm), Khổng Lồ (vòng đá), Xà Nhân (ốc đảo).

## Động vật hoang dã

17 loài theo sinh cảnh (hổ, gấu trúc, gấu nâu, gấu trắng, sói, cáo, lợn rừng, thỏ, voi, khỉ, chim cánh cụt,
hạc, hồng hạc, cá sấu, bọ cạp, công, ếch), cùng rồng phương Đông, rồng cánh và phượng hoàng trên trời.

## Sinh cảnh đặc biệt (Y)

Rừng Nấm Khổng Lồ, Đầm Lầy U Minh, Đầm Sen Bách Hoa, Đồng Pha Lê, Rạn San Hô Ngũ Sắc,
Thung Lũng Hoa Đào, Suối Khoáng Nóng, Nghĩa Địa Rồng.

## Kỳ cảnh (Z)

Sáu bối cảnh dựng tay để quay phim, bấm `Z` để đi lần lượt. Địa hình quanh mỗi nơi được nắn lại
(`src/sculpt.js`, chạy ngay khi nạp bản đồ): đồi, vách núi, lòng hồ, vịnh, thung lũng suối, đường mòn,
rừng và đồng cỏ không ruộng, nên cây cối, làng mạc và đường sá dựng sau đều tự bám theo.

- **Phế tích Thánh Điện Lục Lâm**: đền đá phủ rêu, cổng sáng phù văn, nước tràn bậc xuống hồ sen,
  vòm và cột đổ, đa cổ thụ rủ dây leo, một cây hoa tím, vách đá có thác, tia nắng, đom đóm, bướm.
- **Làng biên ải Phong Tàn**: nhà tranh thủng mái, nhà sập cháy còn bốc khói, hàng rào cọc,
  cổng gãy, tháp canh cờ rách, xe đổ, thùng, sọt, tên cắm đất, dây phơi vải, quạ bay.
- **Cảng Vân Nhai**: thành bậc thang bên biển, thành trì trên đỉnh, đại lộ bậc đá, chợ cảng,
  cầu tàu, thuyền neo và thuyền buồm, đê chắn sóng có hai hải đăng, vòm đá ngoài khơi, thác chảy qua các bậc.
- **Kim Liên Tự**: chùa mái vàng, cổng tam quan, gác chuông, sư tử đá, đỉnh hương.
  **Bay sát cửa chính điện để vào trong**: cột son thếp vàng, chuông đồng, phướn, cửa kính hoa sen,
  sàn gỗ bóng phản chiếu với mandala, đàn thờ ngọn lửa sen, khói hương, tia nắng.
- **Cao nguyên Thiên Bộc**: núi bàn đổ thác xuống hồ, cầu vồng, vòm đá trên đỉnh, biển mây, đồng hoa, cá chép.
- **Cổ Thụ Vân Đỉnh**: cây khổng lồ trên núi bàn, rễ rủ qua vách, thác xuống sông uốn khúc, đồng oải hương.

## Lãnh thổ

Các nhóm được đặt cách xa nhau để không chạm trán: làng chủng tộc cách nhau hơn 320 đơn vị (640 km) và cách
rìa thị trấn hơn 150; bầy thú dữ cách bầy loài khác ít nhất 62 đơn vị khi chọn chỗ ở; đường bay của rồng,
phượng không giao nhau. Thế giới chưa có cơ chế phát hiện hay chiến đấu.

Tên chủng tộc, làng và sinh cảnh là hư cấu thêm vào, không có trên bản đồ gốc.

## Chất lượng hình trên máy yếu (Mac M1 8 GB)

- **Xem:** vẽ ở độ nét gốc của màn hình (Retina = 2 điểm ảnh/điểm). Nếu máy không theo kịp thì hạ dần nhưng
  không bao giờ thấp hơn 1, nên hình không bị nhoè như trước (trước đây tối đa 1,5 và có thể tụt xuống 0,65).
- **Mặt đất:** shader chỉ tính lớp nào thật sự có mặt (cát, đất đỏ, ruộng, rừng, đá, tuyết, đường). Ra hình như cũ,
  nhanh hơn khoảng 20% ở độ nét Retina.
- **Chụp ảnh làm phim (P):** ảnh 3840×2160 được vẽ ở 7680×4320 theo từng ô 1024 điểm (có MSAA), rồi gộp 2×2
  trong không gian màu tuyến tính. Mỗi điểm có khoảng 16 mẫu khử răng cưa. Mất khoảng 1–2 giây, cần thêm
  khoảng 100 MB RAM, và không phụ thuộc tốc độ khung hình lúc xem. Nhãn và giao diện không nằm trong ảnh.
  Tắt biên giới (B) trước khi chụp nếu không muốn thấy đường biên.
- **Cài đặt (O):** chọn độ nét khi xem (tự động / luôn nét nhất / tiết kiệm pin) và thông số chụp: khung hình
  16:9, 2.39:1, 4:3, 1:1, 9:16; cạnh dài 1920/2560/3840; khử răng cưa 1×/2×/3×; PNG hoặc JPEG. Cài đặt được lưu lại.

## Điều khiển

| Phím / thao tác | Tác dụng |
|---|---|
| Kéo chuột (nhấp đúp để khóa chuột) | Nhìn quanh |
| W A S D | Bay |
| Space / E, Q / C | Lên, xuống |
| Shift, con lăn | Tăng tốc, chỉnh tốc độ |
| 1–7, 0 | Bay tới thủ đô, toàn cảnh |
| J, N, G, R, Y, Z | Lần lượt tới đền chùa, nơi quân sự, hang động, làng chủng tộc, sinh cảnh, kỳ cảnh |
| T | Chuyến bay tự động |
| K | Đổi thời tiết: tự động, quang, mưa, giông bão |
| V | Bật/tắt âm thanh |
| B, L, M, H, U | Biên giới, nhãn, bản đồ lớn, trợ giúp, ẩn giao diện |
| P | Chụp ảnh siêu nét theo cài đặt (mặc định 4K PNG) |
| O | Bảng cài đặt: độ nét khi xem; khung hình, độ phân giải, khử răng cưa, định dạng ảnh chụp |

Nhấp tên thành phố hoặc một điểm trên bản đồ nhỏ để bay tới. Thanh "Giờ" đổi ngày/đêm.
Cảm ứng: một ngón nhìn quanh, hai ngón mở ra/chụm lại để bay tới/lùi.

## Tỷ lệ

Thước trên bản đồ cho 3.000 km = 351 px, nên thế giới rộng khoảng 12.400 × 9.300 km.
Ở tỷ lệ 1:100.000.000, mô hình tương ứng rộng khoảng 12,4 cm (1 cm = 1.000 km).
Trong cảnh, 1 đơn vị = 2 km theo phương ngang. Độ cao được phóng đại khoảng 34 lần;
nhà và cây cũng lớn hơn thật rất nhiều để còn nhìn thấy được.

## Sửa thế giới

Sửa `tools/mapdata.py` (thành phố, dãy núi, sông, hồ, đường, biên giới) rồi chạy
`npm run world` (cần Python với numpy, scipy, Pillow).

| Tệp | Nội dung |
|---|---|
| `tools/generate.py` | Sinh độ cao (có xói mòn), sông, sinh thái |
| `src/terrain.js` | Địa hình nhiều mức chi tiết và vật liệu |
| `src/environment.js` | Trời, biển, mây |
| `src/vegetation.js`, `src/groundcover.js` | Cây cối, cỏ hoa |
| `src/settlements.js` | Thành phố, làng, cầu, thuyền, chim |
| `src/life.js`, `src/effects.js` | Người, thú, hiệu ứng |
| `src/landmarks.js`, `src/cave.js` | Đền chùa, quân sự, hang động |
| `src/races.js`, `src/wildlife.js`, `src/ecosystems.js` | Chủng tộc, thú hoang, sinh cảnh |
| `src/sitekit.js` | Công cụ chọn chỗ và đặt địa điểm |
| `src/weather.js`, `src/waterfalls.js`, `src/audio.js` | Thời tiết, thác, âm thanh |
| `src/controls.js`, `src/ui.js` | Điều khiển bay, nhãn, bản đồ nhỏ |

## Tham khảo

Ý tưởng chia mức chi tiết địa hình (CDLOD, morph đỉnh) theo hướng của
[felixpalmer/lod-terrain](https://github.com/felixpalmer/lod-terrain). Mã trong dự án được viết mới.
