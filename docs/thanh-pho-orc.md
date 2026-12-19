# Kinh đô Orc 石州 — quy hoạch theo ảnh tham khảo

Thế giới chỉ còn một thành phố: kinh đô Orc 石州 (vùng 7 石原). Các thành phố cũ đã bỏ
(`src/world.js` lọc `meta.cities`, `meta.allCities` giữ tọa độ cũ cho nút vùng và bay tự động).
Làng, xóm trong `plan.js` vẫn giữ.

Tọa độ dưới đây là tọa độ cục bộ tính từ tâm kinh đô (`plan.center`), đơn vị thế giới,
**-z là hướng bắc**, +x là hướng đông. Ảnh nhìn từ phía nam lên phía bắc: mép dưới ảnh là z ≈ +150,
vách đá ở khoảng z ≈ -110. Kích thước gợi ý, chỉnh theo địa hình thật cho khớp ảnh.

## Nguyên tắc chung

- Mọi thứ theo **logic sử dụng**: mỗi công trình có lý do đứng ở đó (đường vào, nguồn nước, hướng nhìn),
  không rải ngẫu nhiên. Đường đất nối các khu; người, voi, xe chạy trên đường đó.
- Mỗi khu một file trong `src/orc/`. `src/orcCapital.js` chỉ ghép các khu và phần động chung.
- Hình học gộp (`merge`) + `InstancedMesh` theo loại; không tạo mesh riêng cho từng vật nhỏ.
  Vật nhỏ (người, lều, cờ, hàng hoá) có `VIEW_DIST` ngắn hơn công trình lớn.
- Biển hiệu 3D (nếu có) bằng tiếng Nhật; chú thích code bằng tiếng Việt.
- Màu theo ảnh: gỗ nâu tối, da thú nâu cam, cờ/vải đỏ thẫm, ngà/xương màu kem, đá xám đen,
  lửa cam, nước suối nóng xanh ngọc, ruộng vàng lúa mì và xanh lá.

## Địa hình (vòng 1)

- **Vách đá bắc**: vách đá đen đứng, dài suốt bề ngang thành, chân vách z ≈ -110 (hiện -64…-78, lùi ra
  cho đủ chỗ các khu), đỉnh là cao nguyên cỏ có đàn voi ma mút gặm cỏ.
- **Gò đá đông bắc** (x ≈ +120, z ≈ -95): mặt bằng cao hơn thành ~25, vách đá dựng, cho pháo đài chúa.
  Hai thác nước đổ từ vách hai bên gò.
- **Gò đông** (x ≈ +140, z ≈ -30): cao ~12, đỉnh phẳng cho vòng đá dựng.
- **Sườn mỏ tây nam** (x -180…-110, z -20…+80): vách đá xám nhiều bậc khai thác.
- **Sông**: một nhánh suối lớn từ thác dưới gò đông bắc (x ≈ +100, z ≈ -100) chảy về nam:
  (+90,-40) → (+70,+30) → (+45,+80) → nhập sông chính phía nam. Lòng rộng 8–14, bờ đá,
  ghềnh/thác nhỏ ở z ≈ +60 và +100. Phải hiện nước thật (mask sông), không chỉ là rãnh.

## Các khu

1. **Pháo đài chúa** (gò đông bắc): đại sảnh đá nhiều tầng, đỉnh là **sọ bò khổng lồ có cặp sừng**,
   hai cặp ngà cong lớn trước sảnh, tháp canh đốt lửa ở góc, cờ đỏ dọc tường, bậc thang đá lớn
   chạy xuống phía tây nam nối đường chính. Tường thành bám mép gò.
2. **Đại doanh** (tây bắc, x -170…-60, z -110…-40): tường đá/gỗ đen hình chữ nhật, ~8 tháp canh mái
   đỏ có lửa trên đỉnh, dãy trại lính mái đỏ dọc tường bắc, sân tập giữa có các khối lính xếp hàng,
   kỵ binh, hàng bia bắn cung; **cổng ngà khổng lồ** ở tường đông mở về đường đấu trường.
3. **Đấu trường** (x ≈ 0, z ≈ -75): bầu dục rx ~22, rz ~16, khán đài nhiều bậc có khán giả,
   sân cát, vòng ~10 ngà khổng lồ quanh ngoài, cờ đỏ, cổng nam nhìn về chợ.
   **Ba–bốn đại sảnh nhà dài** quanh đấu trường (x -45,z -85; x +35,z -100; x +55,z -60; x -40,z -55):
   mái da cong cao, khung ngà ở mặt tiền, khói bốc từ lỗ mái.
4. **Chợ lều** (giữa, x -110…+60, z -40…+40): hàng trăm lều/sạp dọc các ngõ ngoằn ngoèo, mái da,
   vải đỏ, vải kem; người mua bán, hàng hoá, thùng, bao. **Đường chính** từ cầu gỗ (x +55, z +55)
   chạy lên bắc xuyên chợ tới cổng nam đấu trường; đoàn voi ma mút chở hàng đi trên đường này.
5. **Sảnh yến đỏ** (x ≈ +60, z ≈ -5): sảnh lớn và 3–4 sảnh phụ, đèn lồng đỏ, cửa sổ rực lửa ban đêm,
   cờ đỏ, sân trước có bàn dài.
6. **Vòng đá dựng** (gò đông): ~12 cột đá khắc xoắn ốc xếp vòng cung, cờ đỏ giăng giữa các cột,
   đống lửa nghi lễ ở giữa, vài lều pháp sư.
7. **Suối nóng bậc thang** (x +110…+170, z +10…+50): 5–7 hồ xanh ngọc nối bậc xuống dốc, hơi nước bốc,
   người tắm, vài chòi nhỏ mái da.
8. **Khu mỏ – luyện – rèn** (tây nam): bậc khai thác có thợ mỏ, 3–4 cửa hầm có đèn; lò luyện hình nón
   (x -110…-60, z +40…+80) bốc **khói đen dày**; lán rèn đỏ lửa, đe, giá vũ khí; bể nước xanh
   (x ≈ -60, z ≈ +20); bánh xe nước trên kênh (x ≈ -30, z ≈ +60); **đường ray** từ cửa mỏ → lò →
   cầu cạn đá vòm chạy về đông tới sông (z ≈ +95), xe quặng chạy trên ray.
9. **Cầu gỗ có mái** (x ≈ +55, z ≈ +55): qua nhánh sông, mái dốc, cờ đỏ hai đầu, nối chợ với bờ đông.
10. **Kho tròn – ruộng – đồng cỏ** (đông nam, bên kia sông): 4–6 kho tròn mái nón (x +80…+120, z +50…+80),
    ruộng dải có rào gỗ (x +80…+180, z +70…+150) xen vàng lúa mì / xanh rau, đồng cỏ có tê giác lông
    và voi ma mút (x +130…+180, z +40…+110), người chăn, chòi nhỏ.
11. **Phông nền**: núi tuyết xa, núi lửa phía đông bắc có dung nham đỏ và khói, đàn voi trên cao nguyên.

## Vòng làm (loop)

| Vòng | Nội dung | File |
|---|---|---|
| 1 | Khung `src/orc/` + địa hình (vách, gò, sườn mỏ, nhánh sông có nước) | `src/atlas.js` (phần Orc), `src/orc/common.js`, `src/orcCapital.js` |
| 2 | Pháo đài chúa | `src/orc/fortress.js` |
| 3 | Đại doanh | `src/orc/barracks.js` |
| 4 | Đấu trường + đại sảnh | `src/orc/arena.js` |
| 5 | Chợ lều + đường chính + đoàn voi | `src/orc/market.js` |
| 6 | Sảnh yến + vòng đá + suối nóng | `src/orc/east.js` |
| 7 | Khu mỏ – luyện – rèn – ray – bánh xe nước | `src/orc/forge.js` |
| 8 | Cầu gỗ + kho tròn + ruộng + đồng cỏ | `src/orc/farms.js` |
| 9 | Phông nền: cao nguyên, núi lửa, thác | `src/orc/backdrop.js` |

Mỗi vòng: dựng khu, thêm kiểm thử vị trí vào `tools/orcCapital.test.js`, `node --test tools/*.test.js` phải xanh,
xem trong trình duyệt từ góc giống ảnh rồi mới sang vòng sau.
