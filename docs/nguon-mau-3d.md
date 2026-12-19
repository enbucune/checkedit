# Nguồn mẫu 3D cho thế giới trung cổ — phân loại và cách dùng

Anh gửi 21 nguồn (20/12/2026). Mục tiêu: lấy mẫu có sẵn để đỡ dựng tay phần cấu trúc, nhưng **xếp đúng tộc, đúng công dụng, đúng cỡ** theo `docs/quy-tac-the-gioi.md`.

Danh bạ đầy đủ mọi nguồn (đường dẫn, giấy phép, theo loại): `docs/danh-ba-mau-3d.md`.

## 1. Giấy phép — được phát công khai trên GitHub Pages không?

Thế giới chạy trên GitHub Pages nên mọi file `.glb` đều tải được công khai. Vì vậy chỉ dùng nguồn cho phép **phát lại file**.

| Mức | Nguồn | Dùng |
|---|---|---|
| ✅ CC0 (không cần ghi công) | Quaternius: Medieval Village (44), Medieval Village MegaKit bản miễn phí (304 mảnh), Fantasy Props MegaKit bản miễn phí (211), Ultimate Monsters (50, có hoạt ảnh), Modular Character Outfits Fantasy (74 mảnh). Kenney: Fantasy Town Kit (160), Castle Kit (75). Poly Haven (vân bề mặt). Mẫu người của MPFB2 (CC0; phần code là GPL, không đưa vào repo). BlendSwap 29435 | **Dùng chính** |
| ✅ MIT (giữ dòng bản quyền trong `public/models/LICENSES.md`) | IRCSS French Houses (geometry nodes), silveray Town Generator (50 nhà Pháp .glb), alexderbin sketch3d, gregoryjayuk tibet-blender | Dùng có chọn lọc |
| ⚠️ Miễn phí nhưng cấm phát lại file gốc | Quaternius Characters Fantasy Races (QAL), Marrow Rig (điều khoản riêng), seek3d Dwarf, EmacEArt (giấy phép mâu thuẫn: trang ghi riêng, metadata ghi CC0) | **Chưa dùng**. Web game phải phát file nên không rõ có được phép; chỉ dùng nếu anh xác nhận |
| ℹ️ Công cụ, không phải mẫu | danielgruginski MedievalVillageKit (CC0, nhưng file .blend không có trong repo), MPFB2 (bộ dựng người) | Tham khảo cách dựng |

## 2. Phong cách và độ nặng — có hợp thế giới hiện tại không

Thế giới vẽ kiểu low-poly, **màu đỉnh** (không ảnh vân), đổ bóng theo mảng, có viền nét. `tools/blender/import_cc0.py` đã đổi mẫu dùng ảnh bảng màu (palette) thành màu đỉnh.

| Nguồn | Hợp? | Lý do |
|---|---|---|
| Kenney Fantasy Town, Castle Kit | ✅ rất hợp | low-poly, bảng màu đơn giản, nhẹ |
| Quaternius Medieval Village, MegaKit, Props, Monsters, Outfits | ✅ hợp | low-poly, vân ít màu → đổi được sang màu đỉnh |
| silveray 50 nhà Pháp | ⚠️ được | 2–4 nghìn tam giác/nhà, kiểu sách tranh; dùng cho nhà quý tộc, ít bản |
| IRCSS French Houses | ⚠️ cần làm thêm | geometry nodes, phải "apply" rồi xuất; tốt để sinh nhiều biến thể nhà người |
| BlendSwap 29435 | ❌ quá nặng | 162 nghìn tam giác cho một nhà |
| tibet-blender | ❌ không hợp | kiến trúc Tây Tạng, ~26–194 nghìn tam giác/nhà |
| Poly Haven | ❌ cho mẫu | ảnh thật PBR; chỉ lấy màu tham khảo |
| alexderbin sketch3d | ℹ️ thử sau | sinh khối kiến trúc bằng YAML, chưa rõ xuất glTF |

## 3. Xếp theo TỘC và CÔNG DỤNG

Các tộc trong thế giới: người (8 vương quốc), orc, lùn, tiên (elf), tiên nhỏ (fairy), khổng lồ, người thằn lằn, người cá.
Cỡ lấy theo `src/worldScale.js`: cây chung cao ~2,7 đơn vị, người = 1/3 cây (`toUnits(m)`), orc ≤ cây (`toUnits(m, 'orc')`, hệ số 1,5).

| Tộc / vùng | Nhà ở | Xưởng, nghề | Chợ | Thành lũy | Đồ vật | Nhân vật, thú |
|---|---|---|---|---|---|---|
| **Người** (thị trấn, làng) | Kenney Fantasy Town (nhà gỗ, nhà đá), Quaternius Medieval Village; silveray/IRCSS cho nhà quý tộc ở kinh đô | Quaternius MegaKit (lò rèn, cối xay), Kenney (giếng, xe) | Fantasy Props (sạp, thùng, bao) | Kenney Castle Kit (tường, tháp, cổng, cầu treo) | Fantasy Props | Modular Outfits (dân, lính, thương nhân) |
| **Orc** | giữ mẫu tự dựng (lều da, nhà dài) + Blender orcarena | Fantasy Props (đe, lò, vũ khí) nhuộm tối | sạp tự dựng | tự dựng (cọc nhọn, ngà) | Props vũ khí, đuốc | Ultimate Monsters (orc/troll nếu có) cho đối chiếu; orc tự dựng |
| **Lùn** | Kenney Castle Kit (đá) thu thấp, cửa hầm | MegaKit mảnh đá + Props (đe, xe goòng) | Props | Castle Kit tường đá | Props đồ mỏ | Outfits áp lên thân thấp (cao 1,2–1,45 m) |
| **Tiên (elf)** | IRCSS (biến thể mái cong) + mẫu nhà cây tự dựng | — | Props (bình, lọ) | tháp mảnh Castle Kit | Props | Outfits tông xanh |
| **Khổng lồ, quái** | — | — | — | — | — | Ultimate Monsters (rồng, golem, nhện…) theo vùng hoang |
| **Mọi vùng** | — | — | — | — | Props: hàng rào, thùng, xe, đống củi | thú hoang: Ultimate Monsters lọc loài hợp bảng |

## 4. Luật đưa mẫu ngoài vào thế giới

1. **Một gói một file**: `public/models/<gói>.glb` (vd. `kenney-town.glb`, `kenney-castle.glb`, `q-village.glb`, `q-props.glb`, `q-monsters.glb`, `q-outfits.glb`), qua `import_cc0.py` (màu đỉnh, nướng AO, chân chạm y = 0).
2. **Tên mẫu = khoá bảng cỡ**: mỗi mẫu gắn một khoá trong `STRUCTURES`/`SPECIES` của `worldScale.js` (vd. `house`, `tower`, `wall`, `well`, `cart`). Mẫu chưa có khoá thì thêm khoá vào bảng trước.
3. **Cỡ**: scale = `scaleFor(khoá, caoMẫu)` × hệ số tộc; không gõ số tay. Test `auditScale()` cho từng gói.
4. **Đúng tộc**: mỗi mẫu có thẻ tộc trong bảng chọn mẫu (`src/kits.js`); vùng nào chỉ bốc mẫu đúng tộc. Không đặt nhà Kenney vào kinh đô Orc.
5. **Đúng công dụng**: nhà ở trong phường, xưởng gần nước hoặc mỏ, chợ ở ngã đường lớn, tường thành ở rìa (theo mục 4 `quy-tac-the-gioi.md`).
6. **Ngân sách**: một nhà ≤ 1 500 tam giác, đồ vật ≤ 300, nhân vật ≤ 1 200; mỗi gói ≤ 3 MB.
7. **Giấy phép**: ghi nguồn và giấy phép từng gói vào `public/models/LICENSES.md`. Không đưa file mức ⚠️ vào repo.

## 5. Thứ tự làm đề xuất

1. Tải Kenney Fantasy Town + Castle Kit, Quaternius Medieval Village + Fantasy Props (bản miễn phí) → nhập, đo, gắn khoá.
2. Dựng lại **các vương quốc người** (hiện đã bỏ, chỉ còn kinh đô Orc) bằng mẫu Kenney/Quaternius: đúng phong cách, nhẹ, theo kế hoạch từng kinh đô như đấu trường Orc.
3. Lùn: Castle Kit đá + Props đồ mỏ.
4. Quaternius Ultimate Monsters cho vùng hoang (lọc loài hợp bảng `SPECIES`).
5. Modular Outfits cho dân và lính các tộc người.
