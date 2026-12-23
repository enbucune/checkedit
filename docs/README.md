# RC17 — Shared 3D Characters

Xem [releases/RELEASE-1.0-RC17.md](releases/RELEASE-1.0-RC17.md) để triển khai GitHub Pages, nhập GLB và biết giới hạn. Các hướng dẫn cũ bên dưới là lịch sử phiên bản.

# RC5 — Precision & Timeline

Xem releases/RELEASE-1.0-RC5.md và releases/TEST-RESULTS-RC5.txt để sử dụng bản mới.

# RC4 – Independent Keys

Mặc định chỉnh IK/FK chỉ thay đổi key hiện tại. Các mốc chuyển động đã tồn tại được bảo toàn bằng key kênh bổ sung tại giá trị cũ. Khóa O chỉ dùng trong một frame chỉnh sửa; đổi frame hoặc phát sẽ mở. Trong tab Chỉnh khớp → Khoá bộ phận có Reset tay/chân, Reset tư thế và Tách khóa theo đoạn. Khóa liên tục trong Studio là chủ ý riêng, không tự bị xóa. Xem releases/RELEASE-1.0-RC4.md.

# AI Motion Studio v1.0 RC2

Xem [releases/RELEASE-1.0-RC2.md](releases/RELEASE-1.0-RC2.md) cho Active Ragdoll, WebGPU preview và Workspace UI. Bản RC2 kế thừa các tính năng RC1, chưa phải Stable.

# AI Motion Studio v1.0 RC1 — Production Studio

Xem **[releases/RELEASE-1.0-RC1.md](releases/RELEASE-1.0-RC1.md)** để biết tính năng mới, hướng dẫn và giới hạn kiểm thử. Các mục theo phiên bản bên dưới là lịch sử nâng cấp.

Bản nâng cấp từ meochano2 qua v0.32. Giữ schema JSON v2, các cảnh, model Xbot, retarget, thư viện chuyển động và công cụ xuất của bản gốc.

## Chạy

Giải nén thư mục. Từ thư mục chứa `index.html`, chạy `python3 -m http.server 8000`, sau đó mở http://localhost:8000. Hoặc triển khai toàn bộ thư mục lên GitHub Pages; không chỉ tải lên riêng index.html. Cần mạng để tải Three.js, loader và thư viện encode từ CDN như bản gốc. Không mở trực tiếp bằng file://.

## Chỉnh chuyển động

1. Chọn nhân vật từ menu trên timeline (không cần nhấp chính xác vào model 3D). Chọn khớp bằng menu Khớp bên phải, hoặc nhấp model. Tên khớp có tiếng Việt và mã rig.
2. Bấm 2 để xoay, 3 để di chuyển, 8 để IK. Ô số bên phải áp dụng giới hạn khớp hiện có. Nút `3D / Rig` chuyển sang rig nhẹ mà không đổi dữ liệu chuyển động.
3. Auto-key mặc định ghi các node có chỉnh sửa (gồm cả chuỗi IK thay đổi). Không còn tự ghi toàn bộ nhân vật/vật thể mỗi lần chỉnh một khớp. Nếu tắt Auto-key, bấm K trước khi tua.
4. `Key vùng chọn` ghi khớp đang chọn, hoặc toàn bộ nhân vật nếu chọn root/cả người. Khi ở camera quay, ghi camera. `Key toàn cảnh` vẫn ghi toàn cảnh chuyển động như bản gốc (không ghi camera).
5. Các hàng mới trên cùng timeline là nhân vật, vật thể, khớp đang chọn và camera. Bấm tên để chọn; bấm hàng để tua, gần dấu sẽ bắt đúng frame. Nút `Ẩn track` thu gọn khu vực. Hàng timeline cũ vẫn dùng để kéo/chọn vùng/dời/co giãn key theo cả lớp.
6. `Xoá key chọn` hoặc Delete chỉ xoá key ở frame hiện tại trong phạm vi chọn. `Xoá cả lớp` hoặc Shift+Delete vẫn là thao tác toàn lớp (hoặc vùng đã chọn bằng timeline cũ). Undo/Redo giữ lựa chọn nếu đối tượng còn tồn tại; khoá IK tạm được reset khi nạp lại scene.
7. Bản JSON cũ mở bằng nút Mở; bản JSON mới vẫn cùng schema. Lưu riêng bản dự án gốc nếu cần.

## Kiểm tra

`node --experimental-default-type=module tests/scoped-edit.test.mjs`

Đã kiểm tra 7 file project/scene JSON, lưu/xoá key cô lập A/B/camera, seed key ngón tay từ preset, snap frame và xuất AI brief/BVH/GLB/tối ưu JSON. Các file JS được kiểm tra cú pháp. Không chạy được kiểm thử WebGL/DOM đầu-cuối trong môi trường tạo bản nâng cấp vì CDN không truy cập được; hiệu năng M1 và thao tác UI cần kiểm tra trên thiết bị thật. Rig nhẹ là WebGL hiện tại, không phải WebGPU. Không thay thuật toán retarget/IK hay schema.

## v0.34 — Motion Lab

Bản này dựa trực tiếp trên v0.32, không chứa GLB anime v0.33. Các tính năng v0.32 vẫn giữ lại.

- **IK phối hợp toàn thân (tab Chỉnh):** bấm 8, kéo cổ tay hoặc cổ chân. Bật hỗ trợ thân, chỉnh mức 0–1; thân trên hỗ trợ tay, root hỗ trợ tầm với tối đa 22 cm mỗi lần kéo so với vị trí đầu thao tác. Tuỳ chọn giữ chân trụ cố gắng đưa cổ chân đang gần mặt đất về vị trí/hướng ban đầu. Bộ giải hinge và giới hạn khớp cũ vẫn hoạt động; các pin thủ công tiếp tục được xử lý bởi bộ khoá cũ. Đây là IK hỗ trợ nhiều khớp, không phải solver vật lý toàn thân hoặc bảo đảm mọi mục tiêu đều tới được. Có thể tắt để quay về IK cũ.
- **Graph Editor (tab Motion Lab):** chọn nhân vật, khớp và X/Y/Z (root có yaw). Đồ thị hiển thị giá trị nội suy theo thời gian thật của kênh, điểm key và playhead. Kéo điểm để sửa thời gian/giá trị, hoặc nhập số, đổi easing, thêm/xoá key. Thời gian bắt theo FPS, không cho vượt key liền kề, giá trị xoay giới hạn theo rig. Dùng nút “Lấy khớp đang chọn” để đồng bộ với viewport. Ctrl+Z hoàn tác.
- **Animation Layers (tab Motion Lab):** chọn nguồn và đoạn thời gian, vùng cơ thể, rồi lấy chuyển động vào layer. Đổi nhân vật đích, thời điểm bắt đầu, weight, fade, override/additive, bật/tắt và thứ tự. Override nội suy từ base đến layer; additive cộng độ chênh so với key đầu của layer. Layer dưới áp dụng sau layer trên. Xem thử trong cửa sổ rig nhẹ mà không thay đổi project; Bake mới ghi vào timeline. Lưu file layer riêng trước khi bake nếu muốn dùng lại. Layer không chứa camera, vật thể, contact track; contact của base vẫn giữ nguyên và có thể ảnh hưởng tư thế sau bake. Chỉ có kênh trong vùng được capture mới xuất hiện trong layer.
- Bake lấy mẫu theo FPS và ghi lại kênh chịu ảnh hưởng (các track khác giữ nguyên); có thể khác nội suy dưới frame giữa các mẫu, và file lớn hơn. Export vẫn dùng schema v2 và dữ liệu FK bình thường. Layer stack không phải NLA chỉnh trực tiếp trong timeline, không được lưu trong project JSON trừ sau khi bake; có nút lưu/mở JSON riêng. Preview là rig nhẹ, không dùng model Xbot.

### Kiểm thử v0.34

```
node --experimental-default-type=module tests/scoped-edit.test.mjs
node --experimental-default-type=module tests/motion-lab.test.mjs
```

Đã chạy cả hai bộ kiểm thử, kiểm tra cú pháp toàn bộ JS/MJS, không có ID HTML trùng. Các test mới kiểm tra capture/mask, blend override/additive, fade, mute, cô lập nhân vật/camera, dữ liệu nguồn không đổi, giới hạn graph, giới hạn root assist, xuất BVH/GLB sau bake. Chưa chạy kiểm thử giao diện WebGL hoặc đánh giá chất lượng IK thực tế do môi trường không phân giải được CDN Three.js; cần thử thao tác kéo tay/chân, preview và graph trên trình duyệt có mạng. Không bổ sung model anime, không chuyển sang WebGPU.

## v0.36 — Props Lab
- 17 mẫu đạo cụ 3D procedural dùng chung hình học giữa rig nhẹ, chế độ 3D và xuất GLB.
- 8 mẫu mới: đại kiếm, kéo đóng, kéo mở, dao bếp bản rộng, cờ lê, tua vít, đèn pin, xẻng.
- Mở tab Thư viện → Đạo cụ; chọn mẫu, chỉnh vị trí / xoay / kích thước, chọn Cầm / thả để gắn vào tay.
- Kéo mở và đóng là hai mẫu tĩnh độc lập, chưa có khớp bản lề. Va chạm vẫn dựa trên hộp bao; các mẫu cũ ngoài danh sách 17 vẫn giữ phương thức xuất GLB cũ.
- Mở `samples/props-showcase.json` để xem các mẫu. Kiểm thử Node: `node tests/props.test.mjs`. Chưa kiểm thử WebGL trực tiếp.

## v0.36 — Quick Equip
Trong Thư viện → Đạo cụ, chọn nhân vật/tay trên menu rồi bấm đạo cụ. Tự gắn điểm cầm và tạo preset ngón tay ở frame đang đứng. Tay đã cầm đạo cụ khác sẽ báo lỗi thay vì chồng vật thể. Chọn Đặt vào cảnh để thêm như cũ. Với vật thể có sẵn, Cầm ngay tự đặt chuôi; tích Giữ vị trí hiện tại để cầm theo cách thủ công cũ. Các điểm cầm là ước lượng trên rig mannequin, chưa mô phỏng va chạm ngón tay hoặc hai vòng kéo.

## v0.37 — Viewport zoom
Lăn chuột lên/xuống hoặc cuộn dọc trackpad để zoom trong mọi chế độ công cụ. Shift+cuộn dịch ngang; Alt+cuộn xoay; vuốt ngang trackpad xoay ngang. Chụm trackpad có hỗ trợ khi trình duyệt gửi wheel Ctrl. Camera xem độc lập với camera quay. Xóa bộ nhận wheel cũ vốn chặn một số chuột trên Mac. Cuộn ở inspector và timeline vẫn giữ chức năng riêng.

## v0.38 — Smart Motion
- Trong Thư viện, gắn đạo cụ vào tay chính như v0.37. Chọn đạo cụ → Chỉnh → Cầm bằng 2 tay (tại frame hiện tại), hoặc Cầm theo đoạn… → Motion Lab → chọn thời gian và Bake cầm hai tay. Khoảng cách tay phụ là điểm dịch dọc theo trục đạo cụ ảo; điều chỉnh dấu và giá trị nếu cần. Solver dùng hinge IK, không di chuyển tay chính và từ chối bake nếu lỗi lòng bàn tay vượt 6 cm ở bất kỳ frame nào. Không tự duy trì constraint trực tiếp khi sửa tay chính sau bake: chạy lại bake. Có Undo. Mở samples/smart-motion-demo.json để xem ví dụ đã bake.
- Motion Lab → Smart Motion: lật tư thế theo đoạn theo mask (không lật đường đi, đạo cụ, hoặc contact); làm mượt giá trị key trung gian, bỏ qua Hold/Strike/Overshoot; tự phát hiện chân trụ trên mặt sàn toàn cảnh từ độ cao và vận tốc, không ghi đè track contact có sẵn. Không phát hiện va chạm tay vào vật thể tùy ý.
- Thêm đường di chuyển: nhập độ dịch X/Z và độ cong ngang, áp dụng offset mượt lên root, giữ offset cuối đoạn. Không sinh bước chân, không tự cân bằng; kiểm tra contact sau khi dùng.
- Góc nhìn nhanh: sáu hướng + Focus, chỉ tác động camera xem.
- Bake theo FPS, tối đa 3600 frame/cảnh. Chỉ sửa kênh mục tiêu, giữ mẫu frame bên ngoài đoạn; nội suy dưới frame có thể đổi và file có thể lớn hơn. Không thêm schema, model anime, solver vật lý, multi-select hoặc Quad View.
- Kiểm thử: chạy `node --experimental-default-type=module tests/smart-motion.test.mjs` và các test cũ. Tất cả sáu bộ test đạt, bao gồm bảy scene cũ và xuất GLB/BVH. Chưa chạy WebGL/DOM đầu-cuối vì CDN không phân giải được.

## v0.41 — Production Studio

Mở tab **Studio** mới. Bản này giữ mọi tính năng v0.38. Mở `samples/production-demo.json` để xem ba shot đã ghép camera.

- **Outliner / Multi-select:** mở cây nhân vật, chọn khớp. Danh sách nhiều lựa chọn dùng Ctrl/Cmd; nút Hai tay/Hai chân chọn nhanh. Chọn trục, số độ, bấm Xoay + key. Chỉ ghi kênh được chọn; không biến đổi cả nhóm bằng gizmo.
- **Auto Balance:** chọn nhân vật, mốc Đầu/Cuối, mức hỗ trợ rồi bake. Mô hình trọng tâm gần đúng; không sửa frame không có chân trụ, và bỏ qua frame có sai số IK chân quá 3,5 cm. Chỉ chỉnh root X/Z và khớp chân. Không phải engine vật lý. Kiểm tra lại cảnh có contact, đạo cụ hai tay hoặc chuyển động mạnh.
- **Workspace:** nút 4 góc mở preview rig nhẹ (camera quay, trước, bên, trên), bấm một ô để chuyển về viewport chỉnh sửa. Không chỉnh trực tiếp đồng thời bốn viewport. Nút Toàn màn hình ẩn timeline và panel; Esc hoặc nút đó để thoát. Các nút hướng là ViewCube dạng 6 nút phẳng. Alt + chuột phải hoặc nút Thao tác mở menu nhanh; chuột phải bình thường vẫn dành cho pan.
- **Camera Bank:** lưu góc đang xem vào camera tĩnh, xem lại / cập nhật / xoá. Shot dùng khoảng Đầu-Cuối, không chồng nhau. Bấm Ghép shot để bake camera theo từng frame, cut bằng hold; phần ngoài shot dùng camera nền tại lần ghép đầu. Xóa toàn bộ shot rồi ghép lại sẽ phục hồi nền. Có nút lấy timeline hiện tại làm nền mới. Sau khi đổi thời lượng hoặc retime, cần chỉnh lại shot nếu không còn khớp; metadata shot không tự retime. Camera bank chưa có animation track độc lập cho từng camera.
- **Contact Timeline:** hàng mỏng trên timeline đánh dấu các shot và sự kiện cầm/thả/khóa chân. Bấm để tua. Motion Validator dùng thuật toán kiểm tra hiện có, hiển thị lỗi bấm được và xuất báo cáo đầy đủ.
- **Storyboard:** nhập Đầu/Cuối, chọn theo shot, số ảnh, hoặc key; giới hạn 40 mốc. ZIP gồm ảnh mannequin RGB 960×540, tùy chọn Depth + OpenPose, manifest camera/pose/prop từng mốc, ai-brief.json, project.json, contacts.json. Ảnh lấy từ camera timeline đã ghép, không phải render ngoại hình anime.
- **Project Library:** lưu các cảnh theo tên vào IndexedDB cục bộ, mở, xuất JSON, hoặc xóa. Tự lưu và khôi phục một cảnh của v0.38 vẫn giữ nguyên. Dữ liệu không đồng bộ cloud và có thể mất khi xóa dữ liệu site.

### Kiểm tra v0.41

`node --test tests/*.test.mjs` (Node 22). Kiểm tra 7 nhóm test gồm các test cũ, cô lập kênh xoay nhóm, cân bằng rig/giữ chân trong cảnh mẫu, camera cut, khôi phục nền, timestamp storyboard, sự kiện đạo cụ, đọc lại metadata và xuất GLB/BVH. CDN không resolve được trong môi trường build: chưa kiểm thử UI, WebGL, tạo PNG thực tế, IndexedDB hoặc hiệu năng Safari/M1. Hai tay vẫn bake, motion path chưa tự tạo gait, chưa có vật lý toàn thân hoặc WebGPU.

## v0.42 — Editorial Studio

Trong tab **Studio**, tìm thẻ **Editorial · tốc độ và chia clip**.

- **Đổi tốc độ toàn cảnh:** nhập 0,1–4× hoặc chọn nhanh 0,5× / 1,5× / 2×. Áp dụng đồng bộ track nhân vật, vật thể, cầm/thả, camera, camera nền, notes, intendedContacts và shot. Thời lượng làm tròn đến frame, giữ đường nội suy theo tỉ lệ thời gian. Không sửa thư viện motion; thời gian blend nhả khóa chân của engine vẫn cố định 0,15s. Undo/Redo như cũ.
- **Chia clip:** dùng Đầu/Cuối ở thẻ Auto Balance, nhập độ dài tối đa (mặc định 8 giây), chọn thêm ranh giới shot nếu muốn. Xem danh sách trước, bấm clip để tua đến đầu. Mỗi lần xuất tối đa 24 clip.
- **Xuất đoạn độc lập:** project mới bắt đầu từ 0s, giữ tư thế đã giải IK, ngón tay, vật thể đang cầm và camera theo frame nguồn. Contact chân và preset tay được bake thành góc khớp; không còn chỉnh contact/preset như bản gốc, và nội suy giữa frame có thể khác. Cảnh gốc không đổi.
- **Gói ZIP clip:** mỗi clip có project.json, start-state.json và end-state.json; manifest giữ thứ tự và mốc gốc. Hai clip kề nhau dùng chung trạng thái nối gốc. Trạng thái chứa camera, vị trí các khớp trong không gian, góc xoay, vị trí và hướng của đạo cụ. Không gồm ảnh/video, không bảo đảm AI giữ nhất quán. Có thể mở từng project để xuất storyboard/ảnh và video bằng chức năng cũ.
- **Xuất trạng thái hiện tại:** một JSON riêng cho playhead, phục vụ tham chiếu khi dựng cảnh kế tiếp.

Kiểm thử: `node --test tests/*.test.mjs`, kiểm tra dữ liệu 8 nhóm; kiểm tra từng frame clip có khóa chân, chuyển camera, đạo cụ cầm/thả, trạng thái nối và export. Chưa kiểm thử trình duyệt/WebGL vì CDN không resolve.

## v0.43 — Custom Duration + Auto Walk + Motion Capture (beta)

- Ngay cạnh Play: nhập `Timeline (s)` → Đặt. `Giữ key` chỉ đổi chiều dài cảnh, không dời các key, từ chối nếu cắt mất dữ liệu (kể cả shot/camera/contact/ghi chú). `Co giãn tất cả` đổi thời gian các key và sự kiện theo cùng tỷ lệ. `+10s` mở rộng không dời key. Tối đa 600s, tối thiểu 1 frame. Studio có preset 10/30/60/120s và nút vừa tới sự kiện cuối. Các thao tác hỗ trợ Undo.
- Từng động tác thư viện: nhập `Độ dài động tác (s)` trước khi thêm. Với walk/run có quay hướng, pha quay riêng khoảng 0.35s. Cảnh tự mở rộng nếu động tác vượt thời lượng hiện tại (tối đa 600s).
- Studio → Multi-select chọn nhân vật → Auto Walk: nhập các waypoint X,Z tuyệt đối theo mét, mỗi điểm một dòng, ví dụ `0, 0` rồi `2, 0`. Đặt thời lượng và đi bộ/chạy, đặt playhead rồi tạo. Dùng bộ sinh bước chân hình học sẵn có, xoay và dừng ở từng waypoint. Chuyển động nhân vật trong đoạn bị thay, không đổi nhân vật khác/camera. Không phải spline liên tục, không tự tránh vật cản, không đảm bảo cầm vật bằng hai tay/đi trên địa hình. Mở `samples/duration-walk-demo.json` để thử timeline 30s với đường đi 12–20s.
- Studio → Motion Capture: chọn MP4/video trình duyệt hỗ trợ, chọn khoảng nguồn (tối đa 60s), FPS 5–30, bấm Phân tích. MediaPipe Tasks Vision tải CDN và model lần đầu; xử lý hình ảnh ngay trên máy, không upload video. Chọn nhân vật và playhead, bấm áp dụng. Có thể xuất/nhập JSON `{"format":"ams-mocap-1","fps":15,"frames":[{"t":0,"worldLandmarks":[...33 điểm x,y,z,visibility]}]}`. `samples/mocap-synthetic-demo.json` chỉ là dữ liệu tổng hợp thử retarget, không phải kết quả video thật. Bộ giải khớp vai/khuỷu, hông/gối, hướng thân cơ bản; giữ vị trí root, không suy ra chuyển động toàn cảnh, bàn tay, biểu cảm, cổ tay hay ngón chân. Frame thiếu khớp bị bỏ, nội suy giữa mẫu hợp lệ. Camera cố định, một người toàn thân, hạn chế che khuất. Chỉnh lại bằng IK/Graph Editor khi cần.
- Giữ schema v2. Bản 600s có thể nặng nếu nhiều key; giới hạn bake/export theo từng công cụ vẫn giữ nguyên (chọn đoạn ngắn để xử lý). Video mocap beta cần kiểm thử trình duyệt thật, chưa được xác nhận trên Safari/M1.

## v0.44 — Target Motion
- Studio → Target Motion. Chọn nhân vật trong Multi-select, đặt Đầu/Cuối của khoảng. Điền tọa độ XYZ theo mét hoặc chọn đối tượng rồi lấy vị trí/đỉnh hộp bao.
- Motion Warp: hiệu chỉnh đường root để kết thúc đúng XYZ; tùy chọn yaw và giữ offset sau đoạn. Không tự điều chỉnh động tác chân theo địa hình; kiểm tra foot contact sau khi warp. Bỏ giữ offset có thể nhảy về vị trí gốc ở frame sau.
- Live IK: chọn cổ tay/cổ chân và đích, đặt thời gian/fade, thêm khóa. Có thể giữ hướng khớp tại đầu đoạn. Khóa được giải theo frame trong viewport và trong bộ xuất dữ liệu; dữ liệu gốc không bị bake khi thêm khóa. Nút đo sai số báo khoảng cách đến đích, kể cả khi ngoài tầm với. Các điểm đích cố định trong hệ tọa độ thế giới, không bám đối tượng di chuyển; không có solver va chạm hay vật lý toàn thân. Có thể xóa khóa hoặc Undo. Khóa sống là metadata `livePins` trong schema v2; bản Studio cũ không thực thi metadata này, dùng xuất clip/bake nếu cần tương thích.
- Camera follow: bake camera bám root/hông/ngực/đầu, giữ góc máy, khoảng cách, lens. Tối đa 3600 frame/cảnh cho thao tác này; không ghi đè khoảng đang có shot. Bật Camera quay để xem. Warp và camera follow giữ giá trị nguồn ngoài đoạn ở các frame của FPS dự án; nội suy subframe có thể khác.
- Đổi thời lượng/co giãn toàn cảnh và Editorial retime đồng bộ khoảng khóa sống. Các thao tác dịch key đơn lẻ không tự dịch metadata khóa sống; xóa/tạo lại khóa nếu muốn đổi khoảng. Clip extraction bake khóa vào chuyển động.
- Mở `samples/target-motion-demo.json` (12s) để thử. Chạy `node tests/target-motion.test.mjs` hoặc các test trong thư mục `tests/`. Browser/WebGL chưa kiểm thử trực tiếp; chưa triển khai Motion Matching, Text-to-Motion, rigid body, ragdoll, WebGPU hoặc World Builder.

## v0.45 — Motion Polish

- Studio → Target Motion: chọn nhân vật chịu tác động trong Multi-select, chọn Đầu/Cuối, chọn cổ tay/cổ chân. Chọn khớp của nhân vật khác hoặc vật thể trong viewport (Rotate để chọn khớp, Move để chọn vật thể), sau đó bấm **Khóa theo đối tượng đang chọn**. Tùy chọn giữ offset tại đầu đoạn hoặc bám tâm đích. Fade 0 giữ suốt đoạn. Giữ hướng sẽ bám hướng tương đối với đích. Đo sai số ở playhead để phát hiện ngoài tầm với.
- Hỗ trợ vươn tay: spine, chest và clavicle có thể phối hợp khi tay gần ngoài tầm; chỉ dùng khi có một pin cổ tay hoạt động. Không dịch root hoặc chân, không phải full-body IK đa mục tiêu. IK tương tác cũ vẫn giữ nguyên.
- Studio → Motion Polish: chọn vùng khớp và **Nối hai tư thế mượt** để thay chuyển động giữa hai mốc bằng quaternion + smoothstep. Ngón tay không đổi; tùy chọn blend root. Bake theo FPS toàn cảnh cho các kênh liên quan; giá trị giữa các frame có thể thay đổi ngoài khoảng do lấy mẫu. Dùng Ctrl+Z nếu không đúng ý đồ.
- **Kiểm tra va chạm tại playhead**: capsule giữa các nhân vật, sàn và hộp xoay đạo cụ tự do. **Giảm xuyên**: tìm dịch chuyển root có giới hạn để giảm độ xuyên, không tự sửa xương từng khớp. Bỏ qua khung có pin/contact hoặc tương tác chủ đích; bỏ qua đạo cụ đang cầm. Không mô phỏng vật lý, không bảo đảm hết va chạm, không dò liên tục giữa frame. Sửa tối đa 900 frame mỗi lần; cảnh tối đa 3600 frame cho các thao tác bake mới. Fade ở đầu/cuối 0.15s. Kiểm tra lại đường đi sau khi sửa.
- Khóa động là trường tùy chọn `livePins[].reference`; có kiểm tra vòng phụ thuộc khi tạo khóa. Nếu sửa quan hệ cầm vật sau đó tạo vòng, solver dùng neo thế giới dự phòng cho nhánh lặp. Xóa vật thể sẽ xóa pin trỏ vào vật đó và cập nhật chỉ số còn lại. Để tương thích trình đọc cũ, xuất clip JSON đã bake hoặc BVH/GLB.
- Mở `samples/motion-polish-demo.json` để xem pin động bám theo một nhân vật đang di chuyển. Chạy `node tests/motion-polish.test.mjs`.
- Chưa kiểm thử tương tác trên browser/Safari/WebGL thực tế. Chưa có rigid body, ragdoll, full-body IK đa mục tiêu, Motion Matching hay WebGPU.


## v0.46 — Contact & Motion (bản này)

1. **Studio → Target Motion.** Chọn nhân vật, Đầu/Cuối, cổ tay/cổ chân và vị trí hoặc đối tượng đích. Bật **IK phối hợp toàn thân** rồi thêm khóa. Lặp lại với tay/chân khác; tối đa bốn khớp đầu mút đồng thời trên một nhân vật. Solver chọn mục tiêu từ cùng một tư thế gốc, phối hợp cột sống/ngực/xương đòn và root tối đa 22 cm, ưu tiên giữ chân trụ. Khi tắt full-body, pin đơn giữ thuật toán cũ; pin đa điểm xử lý đồng thời theo thứ tự cố định. Khóa có fade; mục tiêu ngoài tầm vẫn báo sai số. Đây là solver hỗ trợ nhiều mục tiêu, không phải mô phỏng động lực học và không bảo đảm mọi mục tiêu đều tới được.
2. **Studio → Motion Polish.** Quét va chạm tại playhead hoặc cả đoạn với 1, 2, 4 mẫu/frame. Danh sách lỗi cho phép nhảy tới mốc xuyên sâu nhất. Capsule/hộp xoay kiểm tra dọc đoạn xương; thêm cảnh báo tự xuyên chọn lọc và đạo cụ người khác đang cầm. Quét là lấy mẫu, không phải continuous collision detection. Tiếp xúc chủ đích vẫn được loại theo thiết lập; vùng bàn tay bám đích được miễn kiểm tra cặp tiếp xúc tương ứng.
3. **Giảm xuyên** sửa root có giới hạn, thử nhiều hướng và làm trơn độ dịch nếu không tăng điểm lỗi hình học. Chỉ bảo vệ khóa chân đang hoạt động (kể cả fade nhả), pin hoặc tiếp xúc chủ đích. Sau bake, chạy lại đánh giá rig và báo số frame còn lỗi. Tự xuyên chỉ cảnh báo; không mô phỏng vật lý, không tự tạo động tác né/ngã, không bảo đảm hết va chạm. Giới hạn quét 3600 khoảng mẫu, sửa tối đa 900 frame/lần và cảnh tối đa 3600 frame cho bake. Cảnh dài hơn có thể quét từng đoạn hoặc tách cảnh trước khi sửa.
4. **Blend quaternion** chọn nhánh Euler gần nhất để giảm lật góc qua ±90°/±180°. Giữ các thời điểm key cũ ngoài phạm vi và giá trị tư thế tại frame mẫu; đường cong dưới frame có thể đổi do bake. Dùng Undo nếu cần.
5. Quét/sửa chạy bằng module Web Worker, có nút Hủy và kiểm tra revision để kết quả cũ không ghi đè chỉnh sửa mới. Cần mở qua localhost hoặc HTTPS. Không thay thư viện Three.js hay pipeline WebGL hiện tại.
6. Mở `samples/contact-motion-demo.json` (nút Mở) để xem hai tay vươn đồng thời, hai chân trụ và fade vào/ra; `samples/motion-polish-demo.json` vẫn minh họa pin động của v0.45. JSON schema v2 giữ nguyên, thêm tùy chọn `livePins[].fullBody`; xuất JSON bake/BVH/GLB để đọc trên công cụ cũ.

**Kiểm thử:** `node --experimental-default-type=module tests/contact-motion.test.mjs` và các bộ test trong `tests/`. Xem `releases/TEST-RESULTS.txt`. Cảnh hai cổ tay thử nghiệm: sai số cổ tay và chân trụ làm tròn 0.000 mm, root dịch 5.42 cm, sai số bake 0.01 mm. Đây là số đo cảnh thử tổng hợp, không đại diện mọi cảnh. Worker được kiểm tra qua Node worker_threads. Chromium trong môi trường thử bị chặn localhost; CDN không phân giải DNS. Chưa xác minh WebGL, thao tác UI đầu-cuối, Safari và FPS trên Mac M1.

RC6: xem releases/RELEASE-1.0-RC6.md.

## RC14 — Motion Curves / Anime.js
Eight additional easing presets are available in the segment panel and key controls. Local fallback is ready without extra installation. To activate real Anime.js 5.0.0, run `npm install` then `npm run anime:setup`; see `releases/RELEASE-1.0-RC14.md` for limitations and deployment. `npm test` runs regression tests.

## RC15 — GitHub Pages (no local install)
Upload the contents of this folder to the existing Pages publishing directory (root or docs). Open the website; Anime.js 5.0.0 loads automatically from a pinned CDN. No npm, terminal or Pages settings changes are needed. If CDN fails, the existing fallback is used and the source label reports it. Optional developer-only npm setup remains for pre-baking tables.

## RC20
Xbot gốc là chuẩn xương mới. Xem `releases/RELEASE-1.0-RC20.md`. Khi mở dự án cũ, giữ nguyên keyframe nhưng vị trí khớp có thể thay đổi; nên sao lưu JSON trước và đặt tỷ lệ nhân vật về 100% nếu muốn đúng kích thước Xbot gốc.

## RC21 — Performance, Multi-Scale Rigging & Live IK Polish
Xem [releases/RELEASE-1.0-RC21.md](releases/RELEASE-1.0-RC21.md). Tối ưu lõi FK/IK/va chạm nhanh hơn ~2.2–3.2×, co giãn & đổi màu nhân vật `O(1)` không dựng lại SkinnedMesh, chuẩn hoá kiểm tra chuyển động & auto-contact cho mọi tỷ lệ cơ thể, thêm xem trước trực tiếp cho thanh trượt IK chính xác, thêm huy hiệu chiều cao `cm` + 5 preset tỷ lệ cơ thể + kéo thử khuỷu/gối/đầu/ngực trong Character Studio, và gom toàn bộ 47 module vào `importmap` đồng bộ Three.js `0.180.0`.

## Nguồn tài nguyên bên ngoài
- Nhóm tư thế "Topview" (121 tư thế, `topview-poses.js`): Scene3D built-in assets © Topview, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), từ [topview-3d-builder](https://github.com/topviewai/topview-3d-builder). Đã chỉnh sửa: đổi sang góc khớp của app, bỏ hướng quay và dịch chuyển hông, gối / khuỷu dạng bản lề, bàn tay quy về kiểu gần nhất. Tạo lại bằng `node scripts/topview-poses.mjs <thư mục builtin-assets>`.
- Đường cong easing: Anime.js 5.0.0 (MIT).
- Dáng đi / chạy tự nhiên (`gait.js`, RC21.134): công thức viết lại từ [gait-motion-lab](https://github.com/na-bey/gait-motion-lab) (MIT, Copyright (c) 2026 Gait Motion contributors; toàn văn giấy phép ở đầu `gait.js`). Phần bắt đầu, dừng, đặt chân và chọn key là của app này.
