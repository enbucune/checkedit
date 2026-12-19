# Giao thương và người đi phố

- Trạm có hướng nhìn ra đường nhưng chưa ghi mã tuyến. Tôi sẽ chiếu trạm lên đoạn đường gần nhất theo hướng đó để đoàn buôn dừng đúng lối vào.
- Tâm chợ và kho đã cố định, nhưng mép khu đất có thể lấn xuống sông. Tôi sẽ kiểm tra nền từng quầy và từng nhà kho, chừa lối giữa các dãy hàng.
- Kho ven sông có hướng ra nước. Cảng tỉnh và luồng tàu chưa có tọa độ riêng, nên tôi sẽ lấy thành tỉnh làm mốc, bám bờ thực và chỉ nối bến qua mặt nước liền nhau.
- Chưa ghi cách xử lý phố cắt ranh phường. Tôi sẽ đối chiếu vị trí với phường thực khi cho kiệu vua, nhà sư và dân nghèo đi lại.
- Đề nghị lớp kinh đô ghi đoạn phố có `ward` trong cung và ngoài thành, kể cả ngõ xóm nghèo. Lớp dân cư đọc các đoạn đã ghi, giảm số người ban đêm.
- Tôi sẽ tính cả phu kiệu, người đánh xe và thuyền vào hạn mức chung của hai lớp.

## Cần Claude chỉnh khi tích hợp

- Ở Hòa Dương, `river` tại tâm `trade.bazaar` là 0,86. Xin kiểm tra nền nhà chợ 8,7 × 5,5 trong `planKingdoms` trước khi chốt tâm. Hiện chỉ phần khô quanh tâm dựng được quầy.
- `capital.js` đã xuất phố trong phường cung. Cần xuất thêm các đoạn đường ngoài tường từ `k.suburbs` với `ward: 'suburbs'` hoặc `'slums'` để dân nghèo xuất hiện.
