# RC21.56 – Hang rồng trong Studio đẹp như trang xem riêng

**Vì sao:** mở hang rồng trong Studio (`index.html`) trông sáng bệch, mờ, phủ kín chữ; còn `cave-preview.html` thì tối, có chiều sâu. Nguyên nhân là Studio vẽ chồng thêm mấy thứ của riêng nó.

## Sửa
- **Đèn:** cảnh có `environment` thì tắt đèn trời + đèn bám camera của Studio, bỏ ánh phản chiếu môi trường (IBL), phơi sáng = 1. Hang chỉ còn đèn của nó (đuốc ấm, giếng trời xanh lạnh) giống hệt `cave-preview.html`. Cảnh thường không đổi.
- **Nhãn:** khối của môi trường (có `visual`) không hiện nhãn tên nữa (trước là 269 nhãn phủ kín khung). Nhân vật và vật thể anh tự thêm vẫn có nhãn.
- **Độ nét:** cảnh có hang ở mức High/Ultra vẽ theo độ phân giải màn hình (Retina 2×), màn thường 1,5× (thay cho khử răng cưa). Low · M1 giữ 1× cho nhẹ.
- **Nút "Góc ảnh gốc"** trên thanh công cụ (chỉ hiện khi có hang): camera xem về đúng góc ảnh mẫu; ở Camera Studio thì về key camera đầu.

## Kiểm tra
- 220 test qua. Đã mở trên trình duyệt: Studio cùng góc với `cave-preview.html` cho hình tương đương, không lỗi console; khung 654 px vẽ 981 px (1,5×).
