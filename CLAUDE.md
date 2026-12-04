# AI Motion Studio (checkedit)

Studio diễn hoạt 3D chạy trên trình duyệt (Three.js 0.180 qua CDN, không có bước build). Mã ứng dụng là site tĩnh trong `docs/`. Có 3 studio: Character, Animation, Camera.

Người dùng nói tiếng Việt. Trả lời bằng tiếng Việt có dấu đầy đủ. Ghi chú trong code và release notes cũng viết tiếng Việt.

## Chạy và kiểm tra

- Chạy app: `python3 -m http.server 8765 --directory docs`, rồi mở `http://localhost:8765/index.html?nocache=N`. Tăng `N` mỗi lần để bỏ cache trang.
- Test: `cd docs && node --test tests/*.test.mjs`. Có một test chạy `node --check` trên mọi file `docs/*.js` và `docs/3d/*.js`: sửa code kiểu một dòng rất dễ thừa hoặc thiếu dấu `}`.
- Phải thử lại trên trình duyệt đúng luồng người dùng: tạo nhân vật → nhập model của họ → chỉnh xương → lưu → Animation Studio. Test xanh chưa đủ.
- Thử xong thì dọn dữ liệu thử trong trình duyệt:
  - IndexedDB `ams-character-models`, hai kho `models` và `accessories`.
  - localStorage: `ams-rc9-library`, `ams-rc10-assets`, `ai-motion-studio:/index.html:backup`.
  - Xoá các file `docs/__test_*`.

## Quy ước bắt buộc

- **Importmap + phiên bản:**
  - Mọi module `docs/*.js` và `docs/3d/*.js` phải có trong importmap của **cả** `index.html` và `index-webgpu.html`, cùng một `?v=`.
  - Sửa bất kỳ module nào thì nâng phiên bản ở `index.html`, `index-webgpu.html` và `engine.js` (URL worker):

    ```bash
    sed -i '' 's/1\.0\.0-rc\.21\.17/1.0.0-rc.21.18/g' docs/index.html docs/index-webgpu.html docs/engine.js
    ```

  - Không nâng thì trình duyệt vẫn chạy module cũ.
- **Release notes:** mỗi thay đổi thêm một mục vào `docs/RELEASE-1.0-RC21.md`, gồm lỗi hoặc tính năng, cách sửa, đã thử gì, số test và phiên bản module.
- **Commit:** commit thẳng lên `main` rồi push. Message bằng tiếng Việt, mở đầu bằng `RC21.x: …`.
- **Kiểu code:** JS rất dày, nhiều câu lệnh trên một dòng. Giữ đúng kiểu đó. Khối mới thì mở đầu bằng chú thích `// RC21.x · …`.
- Không sao chép code từ wrong-nebula/forma (GPL-3.0), chỉ học ý tưởng.

## Dữ liệu người dùng (chỉ nằm trong trình duyệt)

- **localStorage:**
  - `ams-rc9-library`: nhân vật trong kho, gồm `modelId`, `modelName`, `accessories`.
  - `ams-rc10-assets`: bối cảnh và phụ kiện cảnh. Loại từ file 3D có `shape:'model'` và `modelAsset:'obj:…'`.
  - `ams:mylib`: thư viện chuyển động.
  - `ai-motion-studio:<path>:backup`: cảnh tự lưu, được mở lại khi vào app.
- **IndexedDB `ams-character-models` (v2):**
  - `models`: `glb:<uuid>`, kèm `blob`, `hash`, `rerig`, `joints`.
  - `accessories`: `acc:` (trang phục, trang sức) và `obj:` (file 3D của bối cảnh / phụ kiện).
- Nhập cùng một file (trùng tên, dung lượng và SHA-256) thì dùng lại bản cũ. Không tạo bản trùng.
- Gói kho `.zip` (`docs/studio-pack.js`, `docs/zip-read.js`) để người dùng cất lên Google Drive. Thêm khoá localStorage mới thì cập nhật `PACK_KEYS`.
- Sự kiện `ams-model-changed`, dạng `{modelId}` / `{accessories:[…]}` / `{objects:[…]}`: engine và workspaces dựng lại rig hoặc vật thể khi nhận được.

## Model nhân vật

- **Model chưa có xương Mixamo:** `docs/3d/auto-rig.js` tự gắn khung xương Xbot. Khớp người dùng kéo trong "✋ Chỉnh xương" lưu ở `joints` của bản ghi model.
- **Model nhập vào phải giữ đúng hình gốc.**
  - `makeCharacterRig` gọi `createRig` với `matchProportions:false` cho mọi model khác Xbot: chỉ co giãn đều, không dời khớp về khung Xbot.
  - `rig.keepShape` tắt IK tay.
  - Xbot giữ nguyên cách làm cũ (`nativeXbot`).
- **Tự lưu:** nhập hoặc đổi model, áp dụng chỉnh xương, sửa phụ kiện thì `autoKeep()` lưu ngay vào kho. Đừng bắt người dùng phải bấm "Lưu thay đổi".
- **Xoá nhân vật khỏi cảnh:** `removeCharacter()` (`docs/library.js`) dọn mọi dữ liệu trỏ tới nhân vật đó.
