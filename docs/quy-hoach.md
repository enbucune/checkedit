# Quy hoạch thế giới

Thế giới không còn rải công trình ngẫu nhiên. `src/plan.js` khảo sát địa hình một lần khi tải, chọn chỗ dựng làng
và xóm, rồi gán cho mỗi làng **một nghề chính** và **tối đa hai công trình công cộng**. Mỗi lớp công trình chỉ dựng ở
làng mang đúng vai trò của mình.

## 1. Tầng bậc dân cư

| Cấp | Số lượng | Chỗ đặt |
|---|---|---|
| Kinh đô | 7 (theo bản đồ) | có tường thành 8 cạnh, 4 cổng, chính điện ở giữa |
| Thành phố | 21 (theo bản đồ) | phố ô bàn cờ, quảng trường chợ ở giữa |
| Làng | ~150 | đất bằng, có nước trong tầm đi bộ, đất màu; cách nhau ≥ 78, cách mép thành phố ≥ 52 |
| Xóm | ~90 | 3–6 nhà bên đường cái, giữa hai làng, không có công trình công cộng |
| Phế tích | ≤ 2 mỗi vùng | chỗ từng ở được nhưng xa mọi làng (≥ 140) và thành phố (≥ 160) |

Hạn ngạch làng mỗi vùng tỉ lệ với diện tích đất ở được của vùng đó, nên vùng nào cũng có làng.

## 2. Chấm điểm chỗ dựng làng

`điểm = độ bằng × độ màu mỡ × gần nước × gần đường`

- **Độ bằng**: chênh cao trong bán kính 7 nhỏ (độ dốc < 0,22). Dốc hơn thì không dựng làng.
- **Màu mỡ**: giảm theo sa mạc và băng giá.
- **Gần nước**: 10–40 là tốt nhất. Sát mép nước dễ ngập, xa quá 70 thì bỏ.
- **Gần đường**: điểm × 1,35.
- Sa mạc chỉ có làng ở ốc đảo (nước trong vòng 22). Đỉnh tuyết cao không có làng.

## 3. Bố cục một làng

- **Trục phố**: chạy dọc đường cái nếu đường cách dưới 32, không thì men theo sườn (vuông góc hướng dốc).
- **Nhà**: hai dãy hai bên phố, quay mặt ra phố, mỗi lô 2,1. Làng lớn có thêm dãy sau. Một vài lô bỏ trống làm vườn.
- **Giữa làng**: giếng và khoảng sân trống.
- **Ruộng**: sau dãy nhà trên đất bằng. Làng lớn 4 thửa, vừa 3, nhỏ 2; làng chài, làng đá, làng rừng 1 thửa; làng chăn nuôi không có ruộng.
- **Bãi rào**: sau ruộng. Làng chăn nuôi 2 bãi.
- **Cối xay gió**: chỉ làng trồng màu ở vùng gió (1, 2, 5, 7), trên gò đầu làng.

Bản ghi làng (`settlements.clearings`) có thêm: `kind` (`village` | `hamlet`), `roles` (Set), `economy`,
`size` (`small` | `medium` | `large` | `tiny`), `region`, `axis` (góc trục phố), `hill` (`{ a, rise }`: hướng dốc lên mạnh nhất
và độ cao vượt), `fields` (mọi thửa ruộng), `crossroads`.

## 4. Nghề chính (mỗi làng đúng một)

| Nghề | Điều kiện | Lớp công trình được dựng |
|---|---|---|
| `oasis` | sa mạc, có nước | `desertDetail` (ốc đảo, lều) |
| `salt` | sát biển (< 20), vùng nóng, bờ thấp (< 2,5), ít rừng | `saltfields`: làng tự dò dọc bờ tìm dải đất phẳng gần nhất |
| `fishing` | sát biển (< 20) | `fishing`, `coracles` |
| `quarry` | chân núi: dốc lên > 3,8, ở cao hoặc vùng lạnh | `workcamps` (bãi đá lên dốc) |
| `terraces` | sườn đồi dốc lên > 2,6, không lạnh, không khô | `terraces` |
| `herding` | vùng lạnh, đồng cỏ cao, hoặc đồng cỏ trống không rừng ở vùng ôn đới | `steppe` (lều du mục), `pasture` |
| `forestry` | rừng dày | `bamboo` (vùng ấm), `workcamps` (trại gỗ ở bìa rừng) |
| `pottery` | gần sông, vùng 4–5 | `pottery` |
| `rice` | gần nước, vùng ấm | ruộng lúa, `pasture` (trâu) |
| `flowers` | gần nước vùng ấm, hoặc đất màu vùng ấm | `sunflowers` |
| `orchard` | đất màu | `orchard` |
| `farming` | còn lại | ruộng màu, cối xay gió |

## 5. Công trình công cộng (hạn ngạch mỗi vùng)

| Vai trò | Tối đa mỗi vùng | Cách nhau | Chọn làng |
|---|---|---|---|
| `castle` | 1 | 600 | đồi cao nhất trong vòng 520 quanh kinh đô; không chung làng với chùa, sân lễ hội |
| `temple` | 2 | 380 | làng tựa núi |
| `shrine` | 5 | 170 | làng có dốc sau lưng (đền torii lên dốc) |
| `garden` | 1 | 500 | làng gần kinh đô |
| `festival` | 1 | 500 | làng lớn nhất vùng |
| `market` | 2 | 300 | làng ở ngã ba đường, hoặc làng vừa và lớn bên đường |
| `banyan` | 3 | 220 | làng bên đường ở vùng 4–6 |
| `ferry` | 2 | 260 | làng sát sông, xa biển, chưa có ngã ba |
| `onsen` | 1 | 500 | làng vùng lạnh trên cao |

Một làng gánh tối đa hai công trình công cộng.

## 6. Luật cho các lớp công trình

- Dùng `hasRole(c, 'tên vai trò')` từ `src/plan.js` để lọc làng. Bản ghi làng không có `roles` (dữ liệu thử nghiệm cũ)
  được coi là có mọi vai trò, nên các bài thử cũ vẫn chạy.
- Dùng `isVillage(c)` để bỏ qua xóm, trại tộc, đồn, kỳ cảnh.
- Công trình phải nằm **ngoài** dãy nhà (`c.r`) và **ngoài** ruộng (`inField`), về phía hợp địa hình:
  đền và chùa lên dốc (`c.hill.a`), bến chài ra phía biển, bến đò ra phía sông, chợ ở đầu phố trên trục `c.axis`.
- Không lớp nào được tự rải công trình theo ô lưới khắp bản đồ. Muốn có công trình mới, thêm vai trò vào `plan.js`.

## 7. Bản đồ mở rộng

Khung thế giới nới thêm 260 px (theo ảnh gốc) mỗi bên trái phải:

- **Đông Hoa (東華, vùng 8)**: đảo lớn phía đông, núi đá chạy dọc giữa đảo, một đỉnh tuyết hình nón, ba con sông.
  Kinh đô Hoa Kinh (華京), các thành Anh Đào (桜浦), Vọng Hải (望海), Lam Phong (嵐峰). Mái ngói đỏ sẫm, tường vôi trắng.
- **Quần đảo phía tây**: hai đảo rừng và các đảo nhỏ, thuộc vùng Hòa Dương nhưng không mang đất đỏ.
- Biển mới: Tây Viễn (西遠海), Hoa Dương (華洋海).

Cách làm (`tools/generate.py`, `tools/mapdata.py`):

- `mapdata.py` vẫn ghi toạ độ theo ảnh gốc 1448×1086; đất ngoài ảnh có x < 0 hoặc x > 1448 (`EXTRA_LAND`).
- `generate.py` cộng `PAD` khi vẽ lưới, bờ đất mới được làm khúc khuỷu bằng nhiễu, rừng lấy theo nhiễu.
- `world.json` có `srcPad` và `regionStep` (mã vùng trong `region.png` = id × 28, đủ chỗ cho vùng 8).
  `srcToWorld` cộng `srcPad`, nên mọi toạ độ cũ (kỳ cảnh, đồn, làng tộc) giữ nguyên chỗ.
- `tools/mapja.py` vẽ bản đồ nhỏ 1968×1086: giữa là ảnh vẽ tay gốc, hai bên vẽ theo dữ liệu địa hình cùng bảng màu.

Chạy lại: `python3 tools/generate.py` rồi `python3 tools/mapja.py`.
