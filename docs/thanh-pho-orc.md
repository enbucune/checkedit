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

## Địa hình (cập nhật theo `anh-tren-cao.webp` — vòng 12b)

- **Vách đá bắc**: vách đá đen đứng, chân vách `z ≈ -150`, đỉnh là cao nguyên cỏ có đàn voi ma mút gặm cỏ.
- **Sông**: chảy từ thác vách bắc `(75, -150)` (giữa cụm sảnh đông bắc và pháo đài) → `(105, -60)` → `(95, 30)` → `(50, 100)` → `(10, 175)`.
- **Gò đá đông bắc bên kia sông** `(x ≈ +155, z ≈ -112)`: cao `+26`, đỉnh phẳng `64×52` cho pháo đài chúa.
- **Mỏm đá đông bên kia sông** `(x ≈ +150, z ≈ +15)`: cao `+12`, đỉnh phẳng bán kính `22` cho vòng đá dựng.
- **Sườn mỏ tây nam** `(x -225…-142, z -20…+145)`: 4 bậc đá xám dựng đứng rõ nét (đã xóa mask rừng, cỏ phẳng và ruộng shader `mask1.a = 0`).

## Bố cục cụm vòng tròn hình bông hoa (vòng 12b)

- **Đấu trường**: trung tâm `(0, -40)`, đường vòng `r = 32`.
- **5 khu đại sảnh tròn xung quanh** (mỗi khu có đường vòng riêng, đại sảnh ở tâm, lều phụ & cờ đỏ dọc vòng):
  bắc `(-10, -115)`, tây bắc-giữa `(-75, -90)`, đông bắc `(70, -95)`, tây `(-75, -25)`, đông `(70, -30)`.
- **2 khu tròn phía nam**: sảnh chợ lớn `(-40, 15)` (`r = 19`) và sảnh yến đỏ `(55, 35)` (`r = 22`).
- **Đại lộ chính**: cầu gỗ có mái `(z = 95)` → chợ → cổng nam đấu trường `(0, -8)`.
- **Đại doanh**: `(-160, -90)` (`x -210…-110, z -130…-50`), **cổng ngà ở góc đông nam** `(-110, -52)`.
- **Cầu nhỏ** `(z = -18)`: nối cụm sảnh đông `(70, -30)` sang chân cầu thang pháo đài `(128, -72)`, vòng đá `(150, 15)` và suối nóng `(x +130…+190, z +40…+70)`.
- **Khu mỏ – luyện – rèn**: lò `x -150…-60, z +90…+140`, bể nước `(-94, 54) / (-84, 58)`, bánh xe nước `(-55, 105)`, cầu cạn đá vòm chạy ngang `z = 140` tới bến quặng bờ tây sông.
- **Kho tròn – ruộng – đồng cỏ** (đông nam, bên kia sông): kho tròn `x +55…+82, z +90…+115`, ruộng `x +42…+170, z +112…+152`, đồng cỏ `x +122…+216, z +64…+108`.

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

## Quy tắc dựng thế giới (bắt buộc cho mọi vòng)

### Tỉ lệ — 1 đơn vị ≈ 1 m, người là thước đo
| Vật | Kích thước chuẩn | Ghi chú |
|---|---|---|
| Người / orc | cao 1,8–2,2 | lính, thợ, khán giả cùng cỡ |
| Voi ma mút | cao 3,6–4,2, dài 6–7 | ≈ 2× người; voi chở hàng cao hơn nhờ bành |
| Tê giác lông | cao 1,8–2,2 | |
| Cây thông quanh thành và cao nguyên | cao 12–20 | **cao gấp 3–5 lần voi**; cây lá rộng 8–14 |
| Lều nhỏ / sạp chợ | cao 3–5, rộng 3–5 | cửa cao ≥ 2,2 cho người chui vào |
| Nhà gỗ thường | cao 5–8 | |
| Đại sảnh lều vua | đường kính 22–32, cao 16–24 | khu tròn bao quanh đường kính 55–70 |
| Đấu trường | **ngoài 80–90 × 64–72, tường cao 14–18** | sân cát ~45 × 32, khán đài ≥ 10 bậc, hàng trăm khán giả; là công trình lớn nhất trong lõi thành |
| Lò luyện | cao 9–12 | |
| Cổng ngà, ngà quanh đấu trường | cao 14–20 | ngà cao vượt tường |
| Pháo đài chúa | cao 40–60 | lớn nhất cả thành |
| Vách đá bắc | cao 25–40 | thác rộng 4–8 |

Quan hệ phải giữ: người < voi < lều chợ ≈ nhà < cây thông < đại sảnh < đấu trường < pháo đài. Không vật nào được phóng to "cho dễ thấy" làm lệch quan hệ này.

### Logic bố trí
1. Mỗi công trình có lý do đứng ở đó: gần nguồn nước (lò rèn, suối nóng, bánh xe nước), gần đường (chợ, kho), nơi cao (pháo đài, vòng đá, tháp canh).
2. Mọi công trình nối với mạng đường; cửa quay ra đường gần nhất. Không đường cụt trừ cổng, cửa hầm, bến.
3. Không vật nào lơ lửng, chìm, đè lên đường, cắm xuống sông, chồng lên nhau.
4. Mật độ giảm dần từ lõi ra ngoài: lõi (đấu trường, đại sảnh) → chợ, xưởng → kho, ruộng → đồng cỏ → cao nguyên hoang.
5. Luồng hàng hợp lý: mỏ → lò → lán rèn → chợ; ruộng → kho tròn → chợ; đoàn voi chở hàng đi đại lộ từ cầu vào chợ.
6. Màu và vật liệu theo ảnh: gỗ nâu tối, da thú nâu cam, vải đỏ thẫm, ngà kem, đá xám đen; không dùng vật liệu tự phát sáng sai chỗ.
7. Mesh mới phải có thuộc tính màu (dùng `part()`); không MeshLambertMaterial (cảnh ra đen); không tấm phủ nền (nền tô qua mask0.a).
8. Mỗi quy tắc tỉ lệ có test trong `tools/orcCapital.test.js` đo bounding box mẫu × scale.
