# Quy tắc dựng thế giới

Luật chung cho MỌI vùng, mọi thành, mọi vòng giao việc. Nguồn số liệu: `src/worldScale.js`; test `tools/worldScale.test.js`.
Không dựng đại: vật nào đặt vào thế giới cũng phải lấy cỡ từ bảng này qua `scaleFor(khoá, caoMẫu)` và đứng đúng chỗ theo luật bố trí.

## 1. Thước đo
- Bảng tính bằng mét thật, người cao 1,8 m là thước đo.
- **Thước đo thế giới là CÂY CHUNG** (cao ~2,7 đơn vị, giữ nguyên, không phóng to). **Người cao 1/3 cây** (≈ 0,9 đơn vị, `UNITS_PER_M = 0.5`). **Orc cao tối đa bằng cây**: tộc orc có `RACE_SCALE.orc = 1.5` (orc ≈ 1,6 đơn vị), nhà cửa, đồ đạc orc to theo cùng hệ số. Đổi mét → đơn vị bằng `toUnits(m, tộc)`.
- Diện tích một kinh đô không được lớn quá so với thế giới quanh nó: không giãn bố cục, chỉ dựng đủ khu cần thiết.
- Thú bốn chân đo tới vai; cây đo tới ngọn; công trình đo tới đỉnh mái (cửa ≥ 2,2).
- Không phóng to vật nào cho dễ thấy. Muốn nổi bật thì dùng màu, nhãn, ánh sáng, vị trí cao, không dùng cỡ.

## 2. Bảng cỡ từng loài
### Các tộc
| Loài | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Người thường | `person` | 1.6–1.9 | ×1.0 |
| Tộc tiên (elf) | `elf` | 1.8–2 | ×1.1 |
| Orc | `orc` | 1.9–2.3 | ×1.2 |
| Người lùn | `dwarf` | 1.2–1.45 | ×0.7 |
| Người thằn lằn | `lizard` | 1.8–2.1 | ×1.1 |
| Người cá | `mermaid` | 1.6–2 | ×1.0 |
| Tiên nhỏ có cánh | `fairy` | 0.15–0.3 | ×0.1 |
| Người khổng lồ | `giant` | 6–9 | ×4.2 |

### Thú
| Loài | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Voi ma mút | `mammoth` | 3.4–4.2 | ×2.1 |
| Voi | `elephant` | 2.8–3.4 | ×1.7 |
| Tê giác lông | `rhino` | 1.6–2 | ×1.0 |
| Lạc đà | `camel` | 1.9–2.3 | ×1.2 |
| Ngựa | `horse` | 1.5–1.75 | ×0.9 |
| Trâu | `buffalo` | 1.5–1.8 | ×0.9 |
| Bò | `cow` | 1.3–1.6 | ×0.8 |
| Gấu (bốn chân) | `bear` | 1–1.5 | ×0.7 |
| Gấu trắng | `polarbear` | 1.3–1.6 | ×0.8 |
| Hổ | `tiger` | 0.9–1.1 | ×0.6 |
| Hươu nai | `deer` | 1–1.3 | ×0.6 |
| Lợn rừng | `boar` | 0.8–1 | ×0.5 |
| Sói khổng lồ (warg) | `warg` | 1–1.3 | ×0.6 |
| Sói | `wolf` | 0.7–0.85 | ×0.4 |
| Gấu trúc | `panda` | 0.7–0.9 | ×0.4 |
| Cừu | `sheep` | 0.7–0.9 | ×0.4 |
| Cá sấu (cao thân) | `croc` | 0.4–0.6 | ×0.3 |
| Cáo | `fox` | 0.35–0.45 | ×0.2 |
| Khỉ | `monkey` | 0.4–0.6 | ×0.3 |
| Thỏ | `rabbit` | 0.2–0.3 | ×0.1 |
| Chim cánh cụt | `penguin` | 0.6–1 | ×0.4 |

### Chim, côn trùng, sinh vật nước
| Loài | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Sếu | `crane` | 1.2–1.5 | ×0.8 |
| Hồng hạc | `flamingo` | 1–1.4 | ×0.7 |
| Cò | `egret` | 0.8–1 | ×0.5 |
| Công | `peacock` | 0.9–1.2 | ×0.6 |
| Vịt | `duck` | 0.3–0.45 | ×0.2 |
| Ếch | `frog` | 0.05–0.1 | ×0.0 |
| Bướm | `butterfly` | 0.05–0.1 | ×0.0 |
| Ong | `bee` | 0.015–0.03 | ×0.0 |
| Chuồn chuồn | `dragonfly` | 0.05–0.1 | ×0.0 |
| Cá | `fish` | 0.2–0.6 | ×0.2 |
| Cá heo (dài) | `dolphin` | 2–3 | ×1.4 |
| Cá voi (dài) | `whale` | 15–25 | ×11.1 |

### Sinh vật huyền thoại
| Loài | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Rồng cánh (wyvern) | `wyvern` | 3–5 | ×2.2 |
| Phượng hoàng | `phoenix` | 1.5–2.5 | ×1.1 |
| Rồng | `dragon` | 8–14 | ×6.1 |

### Cây cỏ
| Loài | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Thông, tùng | `pine` | 12–25 | ×10.3 |
| Cây lá rộng | `broadleaf` | 8–18 | ×7.2 |
| Cổ thụ khổng lồ | `giantTree` | 30–50 | ×22.2 |
| Cọ, dừa | `palm` | 8–15 | ×6.4 |
| Cây ăn quả | `fruitTree` | 3–6 | ×2.5 |
| Tre | `bamboo` | 8–15 | ×6.4 |
| Hướng dương | `sunflower` | 1.5–3 | ×1.3 |
| Bụi cây | `bush` | 0.8–2.5 | ×0.9 |
| Lúa | `rice` | 0.6–1.2 | ×0.5 |
| Cỏ | `grass` | 0.1–0.6 | ×0.2 |
| Sậy | `reed` | 1.5–3 | ×1.3 |
| Nấm | `mushroom` | 0.05–0.3 | ×0.1 |

### Công trình
| Công trình | Khoá | Cao (m) | So với người |
|---|---|---|---|
| Lều | `tent` | 3–5 | ×2.2 |
| Sạp chợ | `stall` | 2.6–4 | ×1.8 |
| Chòi | `hut` | 3.5–6 | ×2.6 |
| Nhà | `house` | 5–9 | ×3.9 |
| Nhà dài | `longhouse` | 10–16 | ×7.2 |
| Đại sảnh | `greatHall` | 16–24 | ×11.1 |
| Doanh trại | `barracks` | 6–10 | ×4.4 |
| Tháp canh | `watchtower` | 12–20 | ×8.9 |
| Đền, chùa | `temple` | 10–25 | ×9.7 |
| Tháp chùa | `pagoda` | 20–40 | ×16.7 |
| Tháp chính lâu đài | `castleKeep` | 25–45 | ×19.4 |
| Pháo đài | `fortress` | 40–60 | ×27.8 |
| Đấu trường (tường) | `arena` | 14–18 | ×8.9 |
| Lò luyện | `furnace` | 9–12 | ×5.8 |
| Kho lúa | `granary` | 5–9 | ×3.9 |
| Cối xay gió | `windmill` | 12–18 | ×8.3 |
| Bánh xe nước | `waterwheel` | 6–10 | ×4.4 |
| Cầu | `bridge` | 4–10 | ×3.9 |
| Tường thành | `wall` | 6–12 | ×5.0 |
| Cổng thành | `gate` | 8–14 | ×6.1 |
| Cột đá | `menhir` | 4–8 | ×3.3 |
| Cổng torii | `torii` | 6–10 | ×4.4 |

## 3. Quan hệ lớn nhỏ phải giữ
- cáo < người < voi ma mút < lều < nhà < cây thông < đại sảnh < pháo đài.
- Voi ma mút ≈ 2 lần người; thông ≥ 3 lần voi; cây lá rộng ≥ 2 lần voi.
- Người lùn < người < orc; người khổng lồ > 3 lần người; tiên nhỏ < thỏ.
- Ngựa < voi < voi ma mút; cáo < sói < warg.
- Đấu trường lớn nhất trong lõi thành, nhỏ hơn pháo đài.

## 4. Luật bố trí
1. **Có lý do đứng ở đó**: lò rèn, cối xay nước, ruộng lúa gần nước; pháo đài, tháp canh, đền ở chỗ cao; chợ ở ngã đường lớn; kho cạnh ruộng.
2. **Nối đường**: mọi công trình có lối ra đường gần nhất, cửa quay ra đường; đường không cụt trừ cổng, cửa hầm, bến.
3. **Đứng trên đất**: chân vật không lơ lửng quá 0,15, không chìm quá 0,3; không đè đường (chừa 0,35), không cắm xuống sông, không chồng lên nhau.
4. **Khoảng hở**: giữa 2 công trình ≥ 2 m (mép bbox), nhà cách mép đường ≥ 1 m; giữa 2 khu có dải đệm ≥ 8 m (đường, sân, cỏ, cây); các vòng đường quanh khu tròn cách nhau ≥ 6 m; quanh công trình chính chừa sân ≥ 8 m. Không nén vị trí khi giữ nguyên cỡ vật (vị trí và cỡ dùng cùng một hệ số).
5. **Mật độ giảm dần từ lõi ra**: lõi công trình lớn → nhà, chợ, xưởng → kho, ruộng → đồng cỏ → hoang dã.
6. **Luồng hàng**: mỏ → lò → xưởng → chợ; ruộng → kho → chợ; đoàn chở hàng đi đường chính.
7. **Thú đúng nơi ở**: voi ma mút, tê giác lông ở thảo nguyên lạnh; lạc đà ở sa mạc; gấu trắng, chim cánh cụt ở vùng tuyết; cá sấu, hồng hạc ở đầm nước ấm. Đi theo đàn cỡ hợp lý.
8. **Cây đúng vùng**: thông ở núi lạnh, cọ ở biển nóng, tre ở đồng bằng ẩm; cây cách nhau ≥ 0,45 lần chiều cao; rừng thưa dần ra mép.
9. **Tộc đúng phong cách**: mỗi tộc một vật liệu, màu, kiểu nhà riêng (xem docs của từng vùng như `docs/thanh-pho-orc.md`).

## 5. Luật kỹ thuật
- Nắn địa hình quanh một kinh đô: mọi thay đổi độ cao và mask phải mờ dần về 0 TRƯỚC mép khung vòng lặp (khung vuông), nếu không sẽ thành khối đất vuông có vách; có test so mép khung với ô ngay ngoài.
- Hằng số bố cục của một kinh đô chỉ khai báo một nơi (vd. `src/orc/constants.js`), không viết cứng ở file khác.
- **Mỗi vương quốc mới** phải: (1) đăng ký tên → tộc trong `KINGDOMS` (`src/worldScale.js`); (2) lấy mọi cỡ qua `toUnits(m, tộc)`, không gõ số scale tay;
  (3) có `tools/<tên>.test.js` gọi `auditScale()` trên chiều cao thế giới của mọi mẫu × scale. Test chung `tools/worldScale.test.js` báo đỏ nếu thiếu.
- Mẫu mới dùng `part()` để có thuộc tính màu; không MeshLambertMaterial (cảnh ra đen); không tấm phủ nền, nền tô qua mask.
- Mỗi loại vật mới phải có khoá trong `worldScale.js` và test đo bounding box × scale nằm trong khoảng (`fits()`).
- Chữ trên bảng, tên nơi trong thế giới viết tiếng Nhật; giao diện tiếng Việt.
