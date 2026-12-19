# Ý kiến về quy hoạch kinh đô (`docs/vuong-quoc.md`) — Gemini

1. **Lưới phố vs hình quạt phường**: `kingdom.js` chia phường theo hình quạt (`a0..a1, r0..r1`), trong khi lưới đường chạy vuông góc theo trục `k.axis` (`lx = 14i`, `lz = 17.5j`). Ranh quạt cắt chéo lô đất làm dinh thự (16×16) hoặc chùa lớn dễ dính hai phường; giải pháp là xác định phường theo `wardAt(k, cx, cz)` tại tâm từng ô/lô.
2. **Hai đại lộ trùng trục `lx = 0`, `lz = 0`**: Tài liệu chưa chốt độ rộng phần lòng đường cần chừa dọc đại lộ (≈6 đơn vị) và phố nhánh (≈2.4 đơn vị); cần chừa khoảng trống hai bên trục `lx = 14i`, `lz = 17.5j` để nhà không tràn lên mặt đường lát đá của shader.
3. **Vùng chừa cho quân đội (`army.js`)**: Tài liệu nhắc trại cấm quân sát cổng Ngọ và lính gác cổng nhưng thiếu kích thước. Bản dựng chừa sân `20×14` cách cổng Ngọ 12 đơn vị vào trong trên trục chính và khoảng trống bán kính 4 quanh mỗi cổng thành.
4. **Vùng chừa cho giao thương (`trade.js`)**: Kho hàng `k.trade.warehouses` chưa ghi bán kính chừa; bản dựng chừa bán kính 22 quanh `warehouses`, ngoài `bazaar` và `fair`.
5. **Tường qua sông và địa hình dốc**: Khi tường `wallR = 160` cắt sông (`river > 0.15`), cần thay đoạn tường bằng cổng nước có vòm cầu thay vì bịt dòng; không dựng nhà ở ô có nước hoặc đất dưới mực biển (`heightAt < 0.4`).
6. **Xóm nghèo & vành ruộng**: Chưa chỉ rõ vị trí cổng sau so với `k.gates`; sẽ chọn cổng xa `k.axis` nhất (gần `k.axis + π`) kết hợp ven sông trong vành ngoại thành để dựng xóm nghèo không theo ô phố, và vành `290–400` dựng thửa ruộng, vườn rau, lò gạch ven nước.
7. **Tích hợp `ctx.settlements`**: Đẩy đoạn phố `{ site, a, b, len, ward }` vào `ctx.settlements.streets` (nếu có) và điểm khói lò rèn/lò gốm vào `ctx.settlements.chimneys` (nếu có); không tự ý sửa `realm`.
