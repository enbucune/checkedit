# Vương quốc: kế hoạch

> **Cập nhật 19/12:** kinh đô hình tròn (capital.js) đã bỏ. Kinh đô nay là thị trấn mọc theo địa hình, mỗi tộc một kiểu
> nhà, quy hoạch trong `src/atlas.js` (seat, army, works, farm, các trục phố) và dựng bằng `src/urban.js`.
> `src/kingdom.js` lấy đại doanh, chợ, kho từ atlas; biên ải, tháp lửa hiệu, thủy trại, tuyến buôn giữ như dưới đây.
> Các mục 1–2 về kinh đô tròn chỉ còn giá trị tham khảo.

Mỗi vùng là một vương quốc. Kinh đô cũ chỉ là một cụm nhà bán kính 34 (khoảng 70 km), còn đồn quân được đặt tay ở
toạ độ cố định cách kinh đô 200–340, chẳng liên quan gì tới kinh đô. Kế hoạch này dựng mỗi vương quốc thành một hệ thống
có lý: kinh đô lớn nhiều lớp, dân chia tầng lớp sống đúng chỗ, quân đội đóng đúng chỗ phải đóng, hàng hoá chạy trên
đường buôn.

Đơn vị là đơn vị thế giới (1 đơn vị = 2 km, nhà dân rộng khoảng 1 đơn vị).
Mọi vị trí tính sẵn trong `src/kingdom.js`; các lớp dựng hình chỉ đọc dữ liệu đó, không tự chọn chỗ.

## 1. Kích thước

| Lớp | Bán kính | Ghi chú |
|---|---|---|
| Hoàng thành | nửa cạnh 42 (vuông) | có hào nước bao quanh |
| Tường kinh thành | 160 | đa giác theo địa hình, cổng ở chỗ đường đi ra |
| Ngoại thành | 160–290 | nhà dọc các con đường ra khỏi cổng, thưa dần |
| Vành ruộng ven đô | 290–400 | ruộng, vườn rau, lò gạch; làng ven đô bắt đầu từ ~340 |
| Đại doanh | cách tâm 320–380 | luôn nằm giữa kinh đô và biên ải gần nhất |
| Thủy trại | bờ biển trong tầm 420 | chỉ kinh đô gần biển |

Thành phố tỉnh: bán kính 22 → 36. Thành gần biên giới (dưới 220) có tường riêng.

## 2. Kinh đô từ trong ra ngoài

Trục chính là hướng cổng chính (con đường buôn dài nhất). Hai đại lộ chữ thập chạy cổng tới cổng.

1. **Hoàng thành**:
   - hào nước, tường đỏ cao, bốn tháp góc, cổng Ngọ quay ra đại lộ chính, cầu đá qua hào;
   - trên trục: sân chầu lát đá, chính điện ba lớp mái trên nền đá ba tầng, điện phụ hai bên;
   - phía sau trục: hậu cung (dãy nhà nhỏ quanh sân), tháp chùa hoàng gia;
   - vườn ngự uyển có hồ, đảo nhỏ, cầu cong (một góc sau);
   - trại cấm quân sát cổng Ngọ bên trong; kho bạc, chuồng ngựa vua.
2. **Phường quý tộc và quan lại** (nửa sau quanh hoàng thành, bán kính 61–88):
   - dinh thự lớn: tường bao, cổng riêng, nhà chính và nhà phụ quanh sân, vườn cây, ao;
   - lô đất lớn (16×16), mật độ thấp, phố rộng có hàng cây;
   - nha môn (công đường) sát hoàng thành.
3. **Phường chợ** (góc phải cổng chính):
   - chợ lớn giữa phường (`trade.bazaar`);
   - nhà phố hai tầng mặt tiền là cửa hàng, dày đặc dọc phố;
   - hội quán thương nhân, nhà trọ, tửu lầu có đèn lồng.
4. **Phường thợ** (góc trái cổng chính):
   - xưởng có sân, lò rèn, lò nhuộm có vải phơi, xưởng mộc, lò gốm;
   - ống khói và khói bốc lên.
5. **Phường chùa** (phía sau, đối diện cổng chính): chùa lớn có tháp, sân, cổng tam quan, ao sen; nhà sư.
6. **Phường dân** (các góc còn lại): nhà nhỏ dày theo ô phố, giếng chung, chợ cóc.
7. **Tường kinh thành**:
   - tường đất phủ gạch, tháp cách đều ~24, tháp góc lớn, cờ vương quốc trên mọi tháp;
   - **cổng**: lầu cổng hai tầng, hai tháp kẹp cổng, ủng thành (sân vuông ngoài cổng), trạm thu thuế;
   - cổng nước nơi tường cắt sông.
8. **Ngoại thành**:
   - nhà mọc dọc mỗi con đường ra khỏi cổng, dày ở gần tường, thưa dần tới 290;
   - **xóm nghèo** ở ven sông và quanh cổng sau: nhà tranh, lều, chen chúc, không có ô phố;
   - **hội chợ** ngoài cổng chính (`trade.fair`): lều, bãi xe, gia súc;
   - lò gạch, xưởng gỗ, bãi gỗ ven sông.
9. **Vành ruộng**: ruộng chia ô, vườn rau, đường bờ ruộng.

## 3. Tầng lớp dân cư

| Tầng lớp | Ở đâu | Nhà | Màu mái | Người đi đường |
|---|---|---|---|---|
| Hoàng tộc | hoàng thành | điện, cung | vàng / ngói lưu ly | kiệu, lọng che, thị nữ |
| Quý tộc, quan lại | phường quý tộc | dinh thự có tường bao, vườn | ngói xanh lam / đỏ sẫm | áo dài màu đậm, kiệu, ngựa |
| Thương nhân giàu | mặt phố phường chợ | nhà phố hai tầng | ngói đỏ | áo màu, xe hàng |
| Trung lưu: thợ, tiểu thương | phường thợ, phường chợ | nhà một tầng có xưởng | ngói nâu | áo nâu, gánh hàng |
| Dân thường | phường dân | nhà nhỏ | ngói xám | áo chàm |
| Dân nghèo | xóm nghèo ngoại thành | nhà tranh, lều | rơm vàng xám | áo vải thô, chân đất |
| Sư | phường chùa | tăng xá | theo chùa | áo cà sa vàng / nâu |

Người đi đường đổi theo giờ: ban ngày đông ở chợ và đại lộ, tối vắng, chỉ còn lính tuần và đèn lồng.

## 4. Quân đội và cấp bậc

| Cấp | Chỗ đóng | Gồm |
|---|---|---|
| Cấm quân (lính tinh nhuệ, áo giáp vàng) | trong hoàng thành sát cổng Ngọ | doanh trại, sân tập, lính gác hai hàng ở cổng Ngọ |
| Lính gác cổng | mỗi cổng kinh thành | hai lính đứng cổng, đội nhỏ trong ủng thành |
| Lính tuần | trên tường và dọc đại lộ | tốp 3–4 người đi tuần, ban đêm cầm đuốc |
| Đại doanh (quân chủ lực) | `kingdom.camp` | tường gỗ vuông 60×60, lều tướng lớn có cờ soái, lều sĩ quan, dãy nhà lính, thao trường có lính tập theo đội hình, bãi tập bắn, kho lương, chuồng ngựa |
| Biên ải | `passes`: chỗ đường cái vượt biên giới | cửa ải chắn ngang đường, hai tháp, trại nhỏ, cờ của cả hai nước nhìn nhau |
| Tháp lửa hiệu | `beacons`: dọc đường, cách 170 | tháp đá, đống lửa cháy ban đêm, hai lính |
| Thủy trại | `kingdom.harbor` | bến, chiến thuyền neo, kho, tháp canh |

Cờ mỗi đơn vị theo màu vương quốc (`kingdom.color`).

## 5. Giao thương

| Thứ | Chỗ | Gồm |
|---|---|---|
| Chợ lớn | `trade.bazaar` (phường chợ) | hàng trăm quầy theo dãy, mái che màu, hàng hoá chất đống, người mua bán đông |
| Kho hàng | `trade.warehouses` (ven sông nếu có) | dãy kho dài, bến hàng, cẩu gỗ, thuyền chở hàng |
| Hội chợ | `trade.fair` (ngoài cổng chính) | lều lớn, bãi xe bò, gia súc bày bán |
| Phố buôn | hai bên đại lộ chính | nhà phố cửa hàng (capital.js dựng), biển hiệu treo |
| Tuyến buôn | `trade.routes` (mọi đường cái) | đoàn buôn chạy thật trên đường: xe bò, ngựa thồ; sa mạc dùng lạc đà |
| Trạm dừng chân | `trade.inns`, cách 230 | quán trọ, tàu ngựa, giếng, xe đỗ |
| Thuyền buôn | sông lớn và ven biển giữa các thành | thuyền buồm chở hàng đi lại |
| Cảng buôn | thành ven biển | bến gỗ, kho, thuyền neo |

## 6. Chia việc

| Tệp | Ai | Nội dung |
|---|---|---|
| `src/kingdom.js`, `docs/vuong-quoc.md` | Claude | quy hoạch vị trí, luật |
| `src/settlements.js`, `src/terrain.js`, `src/main.js`, `src/landmarks.js`, `tools/generate.py` | Claude | nối dây, nền lát, bỏ FORTS cũ |
| `src/capital.js` (+ `tools/capital.test.js`) | Gemini | mục 2 và nhà theo tầng lớp ở mục 3 |
| `src/army.js` (+ `tools/army.test.js`) | GPT 1 | mục 4 |
| `src/trade.js`, `src/crowds.js` (+ test) | GPT 2 | mục 5, người đi đường theo tầng lớp và giờ ở mục 3 |

Mỗi tệp xuất `createX(realm, ctx)` trả về `{ group, update(camera, time, dayLight) }`.
`realm = { kingdoms, passes, beacons, trade }` từ `planKingdoms(sites)`. Không sửa tệp của người khác.

## 7. Hiệu năng

- Mọi thứ lặp lại dùng `InstancedMesh`, chia ô 96×96 theo vị trí; ô nào xa camera hơn 900 thì ẩn.
- Mỗi kinh đô tối đa khoảng 14.000 nhà. Ở xa, nền phố lát đá do shader địa hình vẽ (`terrain.js`).
- Người và xe chỉ cập nhật khi camera trong 600 đơn vị.
