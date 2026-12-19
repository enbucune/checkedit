# Kế hoạch dựng đấu trường kinh đô Orc 石州

Nguồn: ảnh chi tiết bên trong đấu trường anh gửi (20/12/2026), ảnh tổng thể và ảnh từ trên cao.
Đơn vị trong kế hoạch: **mét thiết kế** (không gian src/orc/*). Đổi ra thế giới × `ORC_SCALE` (0,75, orc).
Gốc toạ độ: tâm sân đấu. Trục +Z hướng về lô vua (phía bắc, về vách đá); cổng vào từ đại lộ ở −Z (nam).
Tỉ lệ soát bằng `auditScale()` (docs/quy-tac-the-gioi.md).

## 0. Phân tích ảnh: đấu trường gồm những gì

| # | Thành phần | Trong ảnh | Vai trò bố cục |
|---|---|---|---|
| A | Sân cát | bầu dục rộng, nền cát nâu, vệt vòng tròn đồng tâm | tâm, trống |
| B | Tường sân | thấp, cọc gỗ nhọn + tấm ván, chân đá đen | ranh sân |
| C | Cổng hầm | 2 bên + nhiều quanh sân, vòm gỗ, song sắt, tối bên trong | nhịp quanh tường |
| D | Ngà | đôi ngà cong vào trong kẹp mỗi cổng, cao hơn tường | nhịp, điểm nhận diện |
| E | Đuốc, cờ | giá đuốc lửa cạnh cổng; cờ đỏ rách hình đầu lâu trên tường, lan can | màu đỏ chủ đạo |
| F | Chuồng thú | 2 chuồng gỗ ở mép sân trái/phải, warg và lợn lòi, lính cầm giáo | góc sân |
| G | Khán đài | bậc rất cao, đá đen làm nền, lan can gỗ từng tầng, cầu thang chéo | khối lớn nhất |
| H | Khán giả | đông kín các tầng, orc da xanh, áo nâu/đỏ, giơ tay | sức sống |
| I | Mái vải | đoạn mái vải đỏ trên đỉnh khán đài | viền trên |
| J | Tháp canh | tháp gỗ có mái ở rìa ngoài, cờ đỏ | điểm cao rìa |
| K | Lô vua | khối đá + giàn gỗ giữa phía bắc, mái vải đỏ rách, đầu lâu bò sừng khổng lồ, ngà, ngai + vua | trục chính |
| L | Cổng sắt lớn | dưới lô vua, song sắt cao, xích | trục chính |
| M | Đấu sĩ | 2 orc rìu + khiên tròn, bụi tung | tâm sân |
| N | Lính canh | lính cầm giáo đứng quanh mép sân | nhịp nhỏ |

## 1. Kích thước và vị trí

| Thành phần | Số đo (m thiết kế) | Vị trí | Số lượng | Màu |
|---|---|---|---|---|
| A Sân | bầu dục 46 × 36; 3 vệt vòng sẫm bán kính 0,3/0,55/0,8 sân | tâm (0,0), mặt sân thấp hơn mặt đất ngoài 1,0 | 1 | cát 0xb48a58, vệt 0x9c7448 |
| B Tường sân | cao 4,0 (chân đá 1,2 + gỗ 2,8); cọc Ø0,45 cách 1,8, đầu vót nhọn cao 4,6 | vòng bầu dục 47 × 37 | ~70 cọc | gỗ 0x5a3f2a, đá 0x3b3631 |
| C Cổng hầm | vòm rộng 4, cao 3,6, sâu 3; 9 song sắt Ø0,12; khung gỗ dày 0,5 | góc ±35°, ±75°, ±120°, 180° (180° là cổng vào từ đại lộ) | 7 | song 0x2b2b2e, bên trong 0x120e0c |
| D Ngà | cong vào sân, cao 5,5, gốc Ø0,9, đai sắt 2 vòng | 2 bên mỗi cổng C (lệch ±2,8 dọc tường) và 4 ngà 9 m quanh lô vua | 14 + 4 | ngà 0xe8dcc0, đai 0x4a4a4a |
| E Đuốc | giá 2,2 + chậu lửa, lửa phát sáng nhấp nháy | 2 bên mỗi cổng, cách 1,6 | 14 + 4 ở lô vua | lửa 0xff8a2a |
| E Cờ | 1,2 × 2,6 đỏ, mép rách, hình đầu lâu sẫm | trên tường sân, mỗi 12° và lan can các tầng | ~40 | 0xa3261e |
| F Chuồng | 8 × 5, rào cọc cao 2,2 | góc ±100° sát trong tường sân | 2 | gỗ |
| F Thú | warg vai 1,3; lợn lòi vai 1,0 | trong chuồng | 2 warg + 2 lợn mỗi chuồng | xám, nâu |
| G Khán đài | 12 bậc, mỗi bậc cao 1,3 sâu 1,6 → đỉnh 15,6 trên mặt sân; nền đá đen khối, lan can gỗ cao 1,0 mỗi bậc | vòng từ tường sân ra bầu dục ngoài 86 × 70, chừa cung lô vua 40° và cổng vào 20° | 1 khối | đá 0x34302c, ghế gỗ 0x6b4a30 |
| G Cầu thang | rộng 1,6, chạy chéo theo bậc | 10 cái, đều quanh vòng | 10 | gỗ |
| H Khán giả | orc ngồi/đứng cao 2,0 (ngồi 1,4), 2 khối (thân + đầu), giơ tay ngẫu nhiên | 1 người / 1,1 m chiều dài bậc, kín 80% bậc | ≥ 1 200 (InstancedMesh) | da 0x6f8f3a…0x5a7a30, áo 0x5a3a24/0x8a2a1e/0x3a2a20 |
| I Mái vải | dài 10, sâu 4, nghiêng 20° vào trong, cột gỗ 2 | đỉnh khán đài, mỗi 25° | ~12 đoạn | 0x9c2a20 |
| J Tháp canh | cao 12, chân 3 × 3, mái chóp gỗ, cờ | rìa ngoài ±60° và ±150° | 4 | gỗ, mái 0x6a3a22 |
| K Lô vua | nền đá cao 10 rộng 22 sâu 10; giàn gỗ sàn ở cao 10; mái vải đỏ chóp cao 24; đầu lâu bò rộng 6, sừng sải 14 ở đỉnh 26; ngai + vua orc ×1,25 | +Z, sát mép trong khán đài | 1 | đá, gỗ, vải đỏ, xương 0xe0d4b8 |
| L Cổng sắt lớn | rộng 7, cao 7, song Ø0,2 cách 0,5; 2 xích chéo | dưới lô vua, mặt sân | 1 | sắt 0x2b2b2e |
| M Đấu sĩ | orc 2,1 với rìu 1,4 và khiên tròn Ø1,1; vung rìu, lùi tới qua lại | tâm sân, cách nhau 4 | 2 | da xanh, khiên gỗ đai sắt |
| M Bụi | billboard bụi nâu nhạt trong suốt, phồng rồi tan | dưới chân đấu sĩ | 6 | 0xc8a878, alpha 0,5 |
| N Lính canh | orc 2,1 cầm giáo 2,6 | mép sân cách tường 1,5, mỗi 30° trừ cổng | 10 | da xanh, giáp nâu |

Quan hệ phải giữ: tường sân (4) < ngà cổng (5,5) < tháp canh (12) < đỉnh khán đài (15,6) < đầu lâu lô vua (26).

## 2. Ngoài đấu trường (nhìn từ khán đài phải thấy giống ảnh)
- Bắc: vách đá, thác nước và cầu đá vòm qua sông.
- Tây bắc: khu rèn có khói đen và cần cẩu.
- Đông bắc: pháo đài đầu lâu bò trên đồi.
- Mặt sau khán đài (nhìn từ phố): tường đá đen có hàng cột gỗ và cửa vòm, cờ đỏ, không để lộ mặt cắt rỗng.

## 3. Chia việc cho Antigravity (mỗi vòng một nhiệm vụ, nghiệm thu xong mới giao tiếp)

| Vòng | Nhiệm vụ | File | Nghiệm thu (test + ảnh) |
|---|---|---|---|
| 25 | **Khung**: A sân, B tường sân, G khán đài 12 bậc + cầu thang, mặt sau khán đài | src/orc/arena.js | test: sân bầu dục 46×36 ±5%, 12 bậc, đỉnh 15,6 ±1, không vật nào trong sân; ảnh V1, V2 |
| 26 | **Mẫu Blender lần 1**: ngà, cổng hầm, cổng sắt, tháp canh (mục 3b) rồi đặt C 7 cổng hầm, D ngà, E đuốc + cờ | tools/blender/orcarena.py, build_orc.py, public/models/orcarena.glb, arena.js, orcCapital.js | test: 7 cổng ở đúng góc ±3°, mỗi cổng 2 ngà + 2 đuốc; ảnh V2 |
| 27 | **Mẫu Blender lần 2**: lô vua + đầu lâu bò (K + L) | orcarena.py, orcarena.glb, arena.js | test: đầu lâu ở +Z, đỉnh 26 ±2, cổng sắt dưới lô; auditScale vua; ảnh V3 |
| 28 | **Khán giả, mái, tháp**: H, I, J | arena.js, orcCapital.js (instancing) | test: ≥ 1 200 khán giả, không ai đứng ngoài bậc/lơ lửng; fps ≥ 55 ở V1; ảnh V1, V4 |
| 29 | **Sân sống động**: F chuồng + thú, M đấu sĩ + bụi (hoạt ảnh), N lính canh; đấu sĩ, warg, lợn lòi dựng Blender | orcarena.py, arena.js, orcCapital.js (update) | test: đấu sĩ trong sân, thú trong chuồng; ảnh V2 động |
| 30 | **Hoà vào thành**: nhìn ra ngoài như mục 2, cổng vào nối đại lộ, quảng trường trước cổng trống | arena.js, orcCapital.js | test đồ thị đường nối cổng 180°; ảnh V4, V5 |

## 3b. Dùng Blender cho món chính (anh cho phép 20/12/2026)

Chia theo nguyên tắc: **món chính, ít bản, cần nhiều chi tiết hình khối → Blender**; **món lặp nhiều → code (InstancedMesh)** cho nhẹ.

| Món | Cách dựng | Lý do |
|---|---|---|
| K Lô vua (nền đá, giàn gỗ, mái vải rách, ngai) | Blender | hình khối phức tạp, 1 bản |
| Đầu lâu bò sừng khổng lồ | Blender | hình hữu cơ, cần điêu khắc |
| D Ngà cong có đai sắt | Blender (1 mẫu, instance 18 lần) | đường cong mượt |
| C Cổng hầm vòm + song sắt, L cổng sắt lớn + xích | Blender | chi tiết khung, song, xích |
| J Tháp canh | Blender | 1 mẫu, 4 bản |
| Đấu sĩ orc (rìu, khiên), warg, lợn lòi | Blender, tách tay cầm rìu để code xoay hoạt ảnh | nhân vật chính, nhìn gần |
| A sân, B tường cọc, G khán đài bậc, H khán giả, E cờ/đuốc, I mái vải | code | tham số theo bầu dục, lặp hàng trăm–nghìn lần |

Quy trình (theo hệ sẵn có của repo):
1. Tạo module mới `tools/blender/orcarena.py` có `BUILDERS = {'orcRoyalBox': …, 'orcBullSkull': …, 'orcTusk': …, 'orcTunnelGate': …, 'orcIronGate': …, 'orcWatchtower': …, 'orcGladiator': …, 'orcGladiatorArm': …, 'warg': …, 'boar': …}`,
   dùng hàm trong `tools/blender/lib.py` như các module khác. Kích thước theo bảng mục 1 (mét thiết kế, Z lên, gốc ở chân vật, mặt chính hướng −Y).
2. Tạo lệnh xuất riêng `tools/blender/build_orc.py` (KHÔNG sửa `build.py` vì anh đang có thay đổi dở trong đó), nạp `orcarena` và xuất
   `public/models/orcarena.glb` có nướng AO, cộng `--preview` ra ảnh `tools/blender/out/orc*.png` để Claude nghiệm thu trước khi vào thế giới:
   `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_orc.py -- --export public/models/orcarena.glb --preview`
3. Vật liệu đặt tên theo luật `src/blendModels.js`: `<kiểu>__base`, `__g0.8` cho lửa/đuốc phát sáng, `__t` cho phần nhuộm theo instance.
4. `src/orcCapital.js` nạp `orcarena.glb` bằng `loadBlendModels()`, gắn mẫu vào InstancedMesh như các kiểu khác; khi tệp chưa nạp xong thì tạm dùng mẫu code hiện có, không lỗi.
5. Test: mỗi mẫu GLB đo bounding box × scale qua `auditScale()`; tổng tam giác của orcarena.glb ≤ 60 000; lô vua ≤ 15 000.

Ảnh nghiệm thu thêm: Claude xem ảnh preview Blender (B1 lô vua chính diện, B2 ngà + cổng hầm, B3 đấu sĩ) trước khi cho vào thế giới.

## 4. Góc máy nghiệm thu (Claude chụp so với ảnh)
- V1 từ khán đài nam nhìn về lô vua, cao 8 m trên bậc trên cùng (giống ảnh chi tiết).
- V2 từ sân, ngang mắt orc, nhìn ra tường sân và cổng.
- V3 cận lô vua từ tâm sân, ngước lên.
- V4 nghiêng 45° từ ngoài, thấy toàn đấu trường.
- V5 thẳng từ trên xuống, so với ảnh từ trên cao.

## 5. Luật chung cho mọi vòng
- Chỉ sửa file ghi trong bảng; không git, không npm install, không xoá file.
- Mẫu mới dùng `part()`, không MeshLambertMaterial, không tấm phủ nền.
- Cỡ lấy qua bảng trên và `toUnits(m, 'orc')`; `auditScale()` xanh.
- `node --test tools/*.test.js` xanh, `npx vite build` được, fps ≥ 55.
- Báo cáo `vongN-xong.md` ghi số đo thực tế của từng dòng nghiệm thu.
