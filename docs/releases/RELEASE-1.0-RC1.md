# AI Motion Studio v1.0 RC1 — Production Studio

Bản ứng viên phát hành, nâng trực tiếp từ v0.46, giữ schema JSON v2, source, các cảnh, rig và Xbot gốc. Không phải bản 1.0 ổn định đã kiểm chứng trên Safari.

## Bắt đầu
1. Giải nén. Mở Terminal tại thư mục `meochano2`, chạy `python3 -m http.server 8000`, mở `http://localhost:8000`. Hoặc tải toàn bộ thư mục lên GitHub Pages. Không chạy bằng file://. Cần mạng cho CDN Three.js/loader và MediaPipe nếu dùng mocap video.
2. Mở `production-studio-demo.json` bằng Mở JSON. Đây là cảnh thử đơn giản, không phải phim anime hoàn thiện.
3. Vào tab **Studio**, chọn nhân vật trong Multi-select và thời gian Đầu/Cuối trong Auto Balance. Dùng Toàn cảnh nếu cần. Công cụ có Undo và phần tính toán mới chạy trong Web Worker, có nút hủy. Lưu checkpoint hoặc JSON trước khi bake nhiều động tác.

## Tính năng mới
- Physics & Combat: phản ứng lực giảm chấn, quỹ đạo nhảy/rơi theo trọng lực, tìm góc khớp giảm xuyên theo capsule; bảo vệ khóa tay/chân và tiếp xúc chủ đích. Không có solver rigid-body hay active ragdoll.
- Motion Intelligence: xếp hạng clip thư viện theo tư thế/đạo hàm chuyển động/tốc độ, cắt ở pha phù hợp và chuyển tiếp quán tính dạng cubic; tạo thở/chuyển động nhẹ; fit ngón tay theo đường kính tay cầm; biên dịch lệnh tiếng Việt/Anh (từ vựng cố định). Không phải mô hình sinh chuyển động từ prompt tự do, không phải motion matching runtime đầy đủ.
- World & Navigation: 6 mẫu khối môi trường, A* tránh hộp tĩnh, tạo bước chân, hỗ trợ nâng root/chỉnh chân trên mặt phẳng trên của vật thể terrain. Không phải navmesh 3D hoặc mô phỏng leo dốc động. Terrain bake bỏ qua frame có pin/contact để tránh phá khóa; cần nhả khóa hoặc chỉnh thủ công cho các bước lên cao.
- Camera Director: chọn toàn cảnh, trung cảnh, cận đầu, orbit; tự tạo camera tracking theo bounds khớp. Không bảo đảm tránh che khuất bởi đạo cụ hoặc cắt khung mọi frame.
- Character/Episode Bible: tên, mô tả, trang phục, tên ảnh tham chiếu, biểu cảm dạng mô tả, thông tin cảnh/tập, kiểu ánh sáng; head look-at có keyframe. Không có morph mặt/khẩu hình; ảnh tham chiếu là đường dẫn/tên, không tự đính kèm ảnh. Retarget Xbot hiện có được giữ lại.
- Production package: master, manifest, identity, prompt, JSON của từng clip và trạng thái đầu/cuối liên tục. Gói không gồm PNG/video. Dùng Storyboard + AI Control Pack hiện có để xuất RGB/Depth/OpenPose theo cảnh; dùng Video để ghi mẫu. Không gọi API tạo video hay bảo đảm tính nhất quán của model sinh ảnh/video.
- Multi-person mocap: nhập JSON nhiều nhân vật có ID và 33 landmark đã được track bên ngoài. Không phải nhận diện nhiều người trực tiếp từ video, không bắt ngón tay/nét mặt từ video.
- Performance: lấy mẫu camera bằng binary search, preview Eco giảm pixel ratio và bỏ pass viền/lens khi không ghi hình, giới hạn FPS preview, giảm số marker DOM cho timeline dày. Mọi key thật vẫn giữ nguyên; dùng J/L và hàng timeline canvas để duyệt. Các mốc dropdown/dot hiển thị thưa khi rất nhiều key. Đây là decimation marker, không phải virtual scrolling hoàn chỉnh. Không đổi renderer sang WebGPU; chỉ báo API có sẵn.
- Recovery: checkpoint nhiều phiên bản local IndexedDB, tải JSON, khôi phục/Undo. Không đồng bộ cloud. JSON lớn >120.000 key được lưu nguyên thay vì tối ưu tự động để tránh treo giao diện.
- Các tác vụ mới có giới hạn đoạn tính toán. Cảnh có thể dài đến 600s; camera follow/shot compile tối đa 72.000 frame; ambient/camera director tối đa 18.000 frame/đoạn; joint repair tối đa 240, terrain/grip 900. Các bake toàn cảnh cũ vẫn có giới hạn 3.600 frame, quét va chạm cũ 3.600 mẫu/lần, nên tách cảnh/đoạn phù hợp. Không phải mọi tác vụ đều dùng được 600s trong một lần.

## Ví dụ kịch bản
```text
A | đấm | 1 | 0
B | né | 0.8 | 0
A | chờ | 0.4 | 0
B | phản công | 1 | 0
```
Lệnh tuần tự từ playhead, có thể thay A/B bằng ID dự án. Đây là preset biên dịch thành keyframe, không phải hệ thống tự dựng tương tác đòn đánh đồng thời. Dùng Dynamic IK, contact và chỉnh thủ công để khớp điểm chạm.

## Kiểm thử
`node --experimental-default-type=module --test tests/*.test.mjs`

16/16 nhóm test Node pass, trong đó 13 bộ từ v0.46. Kiểm thử mới gồm tạo/sửa chuyển động, điểm tiếp xúc, giới hạn khớp, camera, địa hình, đường đi, metadata, import mocap, continuity ZIP, worker protocol và cảnh 600s. Đã kiểm tra cú pháp JS/MJS, ID HTML không trùng và tham chiếu các nút mới có đủ. Node worker thread mô phỏng giao thức message của browser worker, không thay thế test Worker trên Safari.

Chromium headless không truy cập localhost do ERR_BLOCKED_BY_ADMINISTRATOR; DNS CDN không phân giải. Chưa xác nhận render WebGL, UI thật, IndexedDB trên trình duyệt, Safari/M1, hiệu năng FPS, chất lượng pose trực quan hoặc xuất video thực tế. Không công bố ổn định v1.0 trước khi hoàn tất kiểm thử này. Chi tiết log: TEST-RESULTS.txt.
