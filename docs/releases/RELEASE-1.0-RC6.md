# RC6 — Semantic Contact

Giữ bộ giải IK RC5. Thêm `semantic-motion.js`, lệnh `touch` trong CLI, API `window.ams.planTouch(options)` (trả bản sao, không tự commit) và nút Chạm thông minh trong Studio/Target Motion. Chọn nhân vật nguồn ở Studio, cổ tay, khoảng thời gian, nhân vật đích trong viewport, điểm giải phẫu và hướng. Fade phải ngắn hơn nửa khoảng. Hướng auto thử tối đa 5 mặt; ngực/lưng mặc định mặt trước/sau. Chấm điểm theo sai số lòng bàn tay, xuyên capsule và tổng quãng đường cổ tay trên 13 mẫu. Giữ khóa tương đối theo khớp đích đang chuyển động; ngoài khoảng không đổi FK. Nếu cảnh báo, xem lại và undo nếu cần. Không tự chỉnh key ngoài đoạn.

CLI: `node --experimental-default-type=module ams-cli.mjs build touch.example.json touch-demo.json`.

Giới hạn: điểm bề mặt và lòng bàn tay là offset mannequin xấp xỉ, chưa đo mesh thật; không phải bộ lập đường tránh vật cản liên tục, không tự bước chân, chưa hỗ trợ tự chạm cùng nhân vật. Chỉ chọn giữa các hướng ứng viên, không bảo đảm hết va chạm. UI chạy đồng bộ; chưa test render trình duyệt/GPU. Không thay thuật toán hinge IK cũ. 22 nhóm Node chạy đạt; xem TEST-RESULTS-RC6.txt.
