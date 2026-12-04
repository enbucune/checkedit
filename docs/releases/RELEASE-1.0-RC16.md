# RC16 — Gọn cho màn hình 1440×900

Dựa trên RC15. Không đổi schema JSON, keyframe, IK/FK, workspace hay tài nguyên. Phần giao diện nằm ở `rc16.css` / `rc16.js` (chỉ di chuyển phần tử, giữ nguyên id và xử lý cũ). Nút nhảy key nằm ở cuối `engine.js`.

- Khởi động không cần CDN Anime.js: bảng 8 đường cong được nạp sẵn trong `anime-curves.generated.js` (tạo từ Anime.js 5.0.0 bằng `anime-sample.js`). App sẵn sàng sau dưới 1 giây, kể cả khi mất mạng.
- Animation Studio: khung 3D từ 1070×352 lên khoảng 1070×480 ở 1440×900. Hàng điều khiển còn 1 dòng. Thời lượng chuyển sang hàng phạm vi. Nút "Timeline chi tiết" và công cụ vùng chọn đưa lên hàng chú thích.
- Thanh kéo giữa khung 3D và timeline: kéo để chia chỗ, app nhớ lựa chọn, nhấp đúp để về tự động.
- Cụm 3D / Studio / mô hình / Ánh sáng / Ống kính chuyển xuống hàng Studio. Thanh trên không còn bị tràn.
- Cột phải: tab 1 hàng. "Công cụ nhanh · kho nhân vật & bối cảnh" gom vào 1 dòng thu gọn. Nhóm "Khớp" (X/Y/Z) lên đầu và tự mở khi chọn khớp. Nhóm IK đóng mặc định, app nhớ trạng thái đóng/mở của từng nhóm.
- Nút Kích thước (cm) vào thanh công cụ khung 3D.
- Nút ◀◆ / ◆▶ cạnh nút Phát cùng bộ đếm "◆ 4/45". Chọn khớp thì nhảy key của khớp đó, chọn nhân vật / vật thể thì nhảy key của nó, Camera Studio thì nhảy key camera. Giữ chuột để chạy liên tục. J/L dùng cùng quy tắc.
