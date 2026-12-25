# AI Motion Studio 1.0 RC21.19: Hướng dẫn cho AI Agent

Dùng cho Claude Code, GPT, Gemini hoặc AI khác. Bạn là animation engineer kiêm đạo diễn previs: nhận mô tả cảnh, dựng bối cảnh (mục 5f) và chuyển động bằng SDK, tự kiểm tra, tự sửa, rồi bàn giao `project.json`. Người dùng sẽ chỉnh tay các chi tiết nhỏ trên web. Ưu tiên theo thứ tự: ý đồ diễn xuất, vị trí, hướng, nhịp, tiếp xúc, camera. Đồ hoạ không phải mục tiêu.

## 1. Nguyên tắc bắt buộc

1. **Không tự đoán góc khớp** khi SDK tính được:
   - Tư thế: dùng `pose`.
   - Động tác: dùng `motion`.
   - Quay về phía ai/điểm nào: dùng `face`.
   - Đưa tay/chân tới một điểm: dùng `reach` (IK).
   - Áp sát tới khoảng cách cho trước: dùng `approach`.
   - Đo đạc: dùng `inspect`.
   - Chỉ dùng `key`/`joints` cho tinh chỉnh nhỏ.
2. **Đo rồi mới quyết.** Khoảng cách, thời điểm chạm, hướng đều phải lấy từ `inspect` hoặc `L.worldAt` (vị trí thế giới sau FK, đã tính khoá chân). Khi cần tìm một giá trị (ví dụ quãng tiến để cú đấm vừa tới), hãy tìm bằng vòng lặp hoặc chia đôi.
3. **Chạy kiểm tra sau mỗi thay đổi**, đọc từng mục, sửa tới khi `0 lỗi, 0 cảnh báo`. Va chạm có chủ đích (đòn trúng) thì khai báo bằng `allowContact`. Không được tắt cảnh báo bằng cách giấu dữ liệu.
4. **Không sửa mã nguồn website**, không thêm trường hay lệnh ngoài schema.
5. **Khi sửa dự án có sẵn:** giữ nguyên ID nhân vật, màu, thứ tự vật thể và mọi mốc nằm ngoài đoạn cần sửa.
6. **Báo cáo trung thực:** nêu rõ đã chạy những kiểm tra nào, chưa chạy kiểm tra nào. Chưa xem render thì không được nói đã kiểm tra hình ảnh.
7. **AI không xem được video, nên mọi thứ phải dựng và kiểm bằng số.** Đừng chụp màn hình rồi đoán tư thế: vừa chậm vừa sai (góc camera làm hai vật cách nhau 20 cm trông như đang chạm). Đòn đánh dùng `hit`, né dùng `evade`, mọi khẳng định "chạm / không chạm" phải có `expect` đi kèm (mục 7).

## 2. Quy trình chuẩn

```bash
node ams-cli.mjs catalog                        # tư thế, chuyển động, ease, lệnh, tên khớp
node ams-cli.mjs build lenh.json project.json --strict  # chạy lệnh; lệnh nào thêm lỗi/cảnh báo bị hoàn tác
node ams-cli.mjs graph project.json             # bảng tiếp xúc theo cặp: INTERSECTING / CONTACT / NEAR_GAP / DISJOINT
node ams-cli.mjs check project.json bao-cao.json
node ams-cli.mjs inspect project.json 3.5       # toạ độ, hướng, contact, khoảng hở giữa nhân vật
node ams-cli.mjs scenery project.json           # bối cảnh: danh sách vật thể + nhân vật nào xuyên vật thể nào (mục 5f)
node ams-cli.mjs bake project.json project-v011.json   # chỉ khi người dùng còn dùng web v0.11/v0.12
node ams-cli.mjs prompt project.json 16:9       # prompt cho Higgsfield / Google Flow
```

Khi cần tính toán (tìm khoảng cách, chọn chân đá…), viết script Node dùng SDK:

```js
const L = await import('./library.js'), C = await import('./core.js'), K = await import('./contact.js');
// Trong Node KHÔNG thêm ?v=… vào đường dẫn import: sẽ tạo hai bản module khác nhau.
let {project:p, results} = L.runCommands(null, [ /* lệnh */ ]);   // results[i].ok / .error / .start / .end
L.worldAt(p,'A',t).pos.R_wrist   // toạ độ thế giới của một khớp
L.inspect(p,t)                   // ảnh chụp nhanh cho agent
C.fullReport(p)                  // validator + kiểm tra chuyển động
K.contactReport(p)               // ai chạm ai, bộ phận nào, lúc nào, lún bao sâu
K.contactGraph(p).text           // mỗi cặp: các đoạn thời gian xuyên / chạm / sát / xa, gọn để đọc nhanh
K.gapBetween(p,t,'A','B',{partsA:['R_hand']})   // khe nhỏ nhất giữa hai người tại t
```

⚠ `runCommands(p, cmds)` **trả về project mới** (`r.project`) và không sửa `p`. Luôn gán lại: `p = L.runCommands(p, cmds).project`. Nếu quên, lệnh sẽ âm thầm không có tác dụng. Các hàm trực tiếp như `L.reach`, `L.allowContact`, `L.setKey` thì sửa ngay trên `p`.

**Lệnh là giao dịch.** Lệnh nào lỗi giữa chừng thì dự án quay về đúng như trước lệnh đó (`results[i].rolledBack === true`), các lệnh sau vẫn chạy tiếp. Với `runCommands(p, cmds, {strict:true})` (CLI: `--strict`), lệnh chạy được nhưng làm `fullReport` có thêm lỗi **hoặc cảnh báo** (ví dụ đi xuyên người) cũng bị hoàn tác, kèm `results[i].newErrors`. `{strict:'errors'}` chỉ chặn lỗi. Va chạm có chủ đích: dùng `hit` hoặc khai báo `allowContact` **trước** lệnh gây chạm, nếu không strict sẽ chặn. Strict chậm hơn khoảng 0,2 s mỗi lệnh, nên bật khi dựng cảnh hành động.

**Đọc `graph` trước `contacts`.** `graph` cho biết mỗi cặp nhân vật lúc nào xuyên, chạm, sát (≤ 5 cm) hay xa, và đoạn nào có chủ đích. Cặp chỉ có DISJOINT gộp thành một dòng. Thoát mã 1 nếu có đoạn INTERSECTING ngoài ý đồ. Đoạn CONTACT ngoài ý đồ sát ngay trước vùng `allowContact` thường là vùng khai báo bắt đầu trễ một hai frame.

Trong trình duyệt có sẵn `window.ams.run([...])`, `ams.inspect(t)`, `ams.report()`, `ams.bake()`, `ams.prompt()`. Các lệnh này dùng chung JSON với web.

## 3. Toạ độ và khung xương

- Đơn vị là mét, giây, độ. Y hướng lên, sàn ở Y=0. Ở yaw=0 nhân vật nhìn về +Z; yaw +90° nhìn về +X.
- L là bên trái nhân vật, tức +X cục bộ.
- Root là gốc nhân vật. Hông cao 0.94m so với root; đỉnh đầu khoảng 1.88m. Khi đứng thẳng, cổ chân cao 0.06m.
- Góc khớp là Euler XYZ cục bộ so với khớp cha:
  - Vai/hông x âm: đưa ra trước.
  - Khuỷu x âm: gập.
  - Gối x dương: gập.
  - Ngực/cột sống x dương: cúi tới.
  - Vai trái z dương / vai phải z âm: dang tay ngang.
- Gối chỉ được gập dương, khuỷu chỉ được gập âm. Bộ kiểm tra sẽ báo nếu gập ngược.
- Có 71 khớp:
  - Thân: `hips spine chest neck head`.
  - Mỗi bên: `clavicle shoulder elbow forearm wrist hip knee ankle`, `finger0..4_0..2`, `toe0..4_0..1`.
  - Mô hình không có ngón cái giải phẫu; finger0 chỉ là ngón ngoài cùng.

## 4. Định dạng project (schemaVersion 2)

```json
{"schemaVersion":2,"app":"0.13","fps":30,"duration":10,
 "characters":[{"id":"A","position":[0,0,0],"yaw":90,"color":"#65caff"}],
 "objects":[{"name":"Ghế gỗ","desc":"ghế gỗ sồi lưng cao, sơn nâu","position":[1,0.25,0],"size":[0.5,0.5,0.5]}],
 "tracks":[
  {"actor":"A","joint":"R_shoulder","axis":"x","keys":[[0,0],[1,-90,"easeOut"]]},
  {"actor":"A","joint":"$root","axis":"yaw","keys":[[0,90]]},
  {"actor":"@object:0","joint":"$root","axis":"py","keys":[[0,0.25]]},
  {"actor":"A","joint":"R_hand","axis":"preset","keys":[[1,"fist"]]},
  {"actor":"A","joint":"L_foot","axis":"contact","keys":[[0,1],[0.5,0],[0.9,1]]}],
 "cameraKeys":[[0,20,12,5,"smooth",0,1,0]],
 "notes":[{"t":0.5,"until":2,"actor":"A","text":"A tiến vào"}],
 "intendedContacts":[{"from":5.4,"to":5.7,"actors":["A","B"]}],
 "library":{"motions":{}}}
```

- Key có dạng `[t, giá trị, ease?]`. Ease thuộc về đoạn **kết thúc tại** key đó. Trước key đầu giữ giá trị key đầu; sau key cuối giữ giá trị key cuối.
- Ease hợp lệ: `smooth` (mặc định, vận tốc về 0 ở mỗi key), `flow` (đi xuyên qua key không khựng, chỉ dừng ở chỗ đổi chiều; dùng cho key trung gian), `linear`, `easeIn`, `easeOut`, `easeInOut`, `hold`, `strike` (tăng tốc dồn vào cú chạm), `overshoot` (nảy quá đà), `cubic-bezier(x1,y1,x2,y2)`.
- Vật thể dùng actor `@object:<chỉ số>` (có `@`), joint `$root`, axis `px py pz rx ry rz sx sy sz`.
- **Bàn (`shape:"table"`) và ghế (`shape:"chair"`) va chạm theo từng khối**, giống mô hình 3D: bàn = mặt bàn (dày 4 cm, mặt trên ở đỉnh hộp) + 4 chân; ghế = mặt ghế ở giữa chiều cao + lưng tựa phía −Z + 4 chân. Nên ngồi lên ghế, để chân dưới gầm bàn không bị báo chạm; đụng mặt bàn / chân bàn thì báo kèm `part` (`"mặt bàn"`, `"chân ghế"`…). Người ngồi quay mặt +Z (yaw ghế = yaw người). Vật khác vẫn là một khối hộp đặc.
- Mọi số vị trí / kích thước trong JSON là **mét**, kể cả khi vật thể có `unit:"cm"` hay `"mm"`. `metricScene(p,t).objects[i]` trả số đo của từng vật thể (`sizeM`, `sizeInUnit`, `dimensionsText` như `"75×155×9 mm"`, `bottomM` = đáy cách sàn, `topM`).
- **Nhân vật** có `id` (khoá dùng trong tracks, ví dụ "A") và nên có `name` ("Kiếm sĩ áo đen") cùng `desc` (ngoại hình, trang phục, vũ khí). Prompt sẽ ghi `A = "Kiếm sĩ áo đen": …`.
- **Mỗi vật thể phải có `name`** (tên ngắn, duy nhất, ví dụ "Ghế gỗ", "Cửa sắt") và nên có `desc` (mô tả hình dung: chất liệu, màu, kiểu dáng). Prompt video dùng hai trường này để AI tạo video biết mỗi khối hộp là gì. Track vẫn tham chiếu vật thể theo chỉ số, nên đổi tên không làm hỏng chuyển động.
- Contact: `1` là chân chạm đất (khoá vị trí và hướng); `2` là xoay trên mũi chân (khoá vị trí, bàn chân xoay theo); `0` là nhấc chân. Khi thân xoay quá 15–40° lúc chân đang khoá, engine tự chuyển sang xoay mũi chân. Nhân vật có contact thì bàn chân không bao giờ lún xuống sàn.
- Camera key: `[t, azimuth, elevation, distance, ease, targetX, targetY, targetZ]`.
  - Azimuth 0 là nhìn từ +Z.
  - Vị trí camera = target + d·[sin a·cos e, sin e, cos a·cos e].
  - FOV dọc 42°.
  - Hard cut dùng ease `hold`.

## 5. Lệnh SDK (dùng trong `build` hoặc `runCommands`)

`at` nhận số giây, `"end"`, hoặc `"end+0.2"` (tính từ lúc lệnh trước của cùng nhân vật kết thúc).

| op | Tham số chính | Việc làm |
|---|---|---|
| `character` / `object` | id, **name, desc**, position, yaw, color / **name, desc**, position, size, color, shape?, **unit?**, terrain? | Tạo nhân vật / vật thể (`rotation` = `[rx,ry,rz]` độ, hoặc một số = ry; bối cảnh xem **mục 5f**). Luôn đặt tên + mô tả để prompt video mô tả đúng. `shape` lấy kích thước mẫu của kho đạo cụ nếu không cho `size`. `unit` = `mm` / `cm` / `m`: **chỉ là đơn vị hiển thị và nhập số trên giao diện, `position`/`size` trong JSON luôn là mét** (điện thoại `unit:"mm"`, `size:[0.075,0.155,0.009]`). Bỏ trống thì tự chọn: bối cảnh/≥ 2 m → m, điện thoại → mm, còn lại → cm |
| `grab` | object (tên hoặc chỉ số), actor, hand `R`/`L` hoặc joint (`R_wrist`, `L_wrist`, `chest`, `hips`, `head`), at | Nhân vật cầm vật thể từ mốc `at`; giữ nguyên tư thế hiện tại làm kiểu cầm, tự nắm tay |
| `snapToHand` | object, at | Đặt vật thể khít vào nắm tay của lần cầm đang diễn ra |
| `release` | object, at | Thả: vật thể dừng đúng chỗ rời tay (ghi key px..rz); tự keyframe đường rơi sau đó |
| `drop` | object, at | Thả + đường rơi theo trọng lực xuống sàn, nảy nhẹ, nằm phẳng (chỉnh lại sau) |
| `rename` | actor (hoặc index của vật thể), name, desc | Đổi tên / mô tả nhân vật hoặc vật thể; id nhân vật giữ nguyên |
| `removeObject` | index hoặc name | Xoá vật thể; track của các vật thể sau tự đánh số lại |
| `pose` | actor, name, at, ease, ground=true | Đặt tư thế thư viện; tự hạ cho chạm sàn |
| `motion` | actor, name, at, speed, duration, distance, direction, path, over, height, side, note | Chèn chuyển động; tự khoá chân và tự thêm ghi chú. `side`: `L`/`R` (nhận cả `left`/`right`, `trái`/`phải`; ghi sai sẽ báo lỗi) |
| `approach` | actor, target, at, distance=0.9, run, keepArms? | Đi/chạy tới cách mục tiêu `distance` m (tính hông-hông), rồi quay mặt về mục tiêu. Chỉnh được cả quãng ngắn từ 3 cm (bước nhích). Đang cầm vũ khí thì giữ nguyên tay (kiếm vẫn ở thế thủ) |
| `equip` | actor, shape=`sword`, hand=`R`, at, name?, object? | Đưa vũ khí vào tay (tạo mới theo `shape` hoặc cầm vật thể `object` có sẵn). Kiếm thành **bộ phận `prop:<i>`** của người cầm: `hit`/`evade`/`expect`/`contact.js` đều tính nó. Trả `object`, `part` |
| **`hit`** | actor, target, limb, part, at, motion?, hold?, depth=0.004, allow=true, strict, **push?** | **Đòn trúng có kiểm chứng.** Tự đặt động tác (`punch` cho tay, `kick` cho chân) để đỉnh đòn rơi đúng `at`, tự xoay hông nếu đá ngang, IK tay/chân vào bộ phận `part`, tự tìm điểm dừng để không lún quá 4 mm (kể cả giữa hai frame), tự `allowContact`. **Tay đang cầm kiếm (`equip`)** thì dùng `sword_slash` và không IK: nhát chém giữ đúng nhịp, dừng ngay lúc lưỡi chạm `part` (lún ≤ 4 mm), giữ 0.15 s rồi thu kiếm (lưỡi bật lên, lùi chân về thế thủ); bộ phận khác chặn đường thì tự xoay người 8–30°. `part` nhận cả `prop:<i>` = kiếm đối phương (đỡ kiếm). **`push` (mét, ≤ 0.5): trúng là người bị đánh lùi ĐÚNG chừng đó** theo hướng người đánh → người bị đánh, bắt đầu đúng frame trúng (thân lùi trong 0.1 + 0.8·push s, ngực/đầu bật ra sau rồi hồi, chân sau rồi chân trước bước lùi đúng `push`); mọi việc người bị đánh làm sau đó dời theo. Không mô phỏng vật lý: số do mình chọn, SDK đo lại và trả `push.hips/L/R.along` (m), `side` (lệch ngang), `settle`, `minAnkleY`, `warnings`. Trả `landed`, `gap`, `maxDepth`, `touched`, `problem`, `suggest`, `warnings` (kiếm thêm `swing`, `face`, `afterGap`) |
| **`evade`** | actor, from, at, minGap=0.02, until=at+0.5, side?, distance?, early? | **Né có kiểm chứng.** Thử hướng né, độ xa 0.1–0.4 m, né sớm 0–0.1 s; chọn cú né nhỏ nhất mà mọi bộ phận hai người (kể cả kiếm) cách nhau ≥ minGap. Người né đang cầm vũ khí thì giữ nguyên hai tay (`keepArms`). Trả `evaded`, `side`, `distance`, `gap`, `gapIfStill`, `wouldHit` |
| **`expect`** | a, b, from, to (hoặc at), contact `none`/`touch`, partsA, partsB, minGap, maxDepth | **Kiểm tra.** `none`: không chạm suốt đoạn. `touch`: có frame thật thấy chạm (≤ 1 cm) và không lún quá 5 mm. Trả `pass`, `message`. Không sửa cảnh |
| `face` | actor, target, at, duration=0.3, offset | Quay đường ngắn nhất, xoay trên mũi chân. `offset` ±90 để chìa một bên người về phía mục tiêu (đá ngang) |
| `reach` | actor, limb (L/R_hand, L/R_foot), target, at, stop, hold, ease | IK đặt cổ tay/cổ chân vào đích. `stop` = dừng cách đích bao nhiêu mét (chạm bề mặt). Hông tự nghiêng tối đa ±35° nếu khớp hông sắp quá giới hạn. Trả về `reached`, `error` |
| `allowContact` | from, to, actors | Khai báo va chạm có chủ đích (đòn trúng) |
| `hand` | actor, side, preset, at | Đặt preset tay: `open relaxed fist sword point` |
| `key` / `joints` | … | Tinh chỉnh trực tiếp (hạn chế dùng) |
| `contact` | actor, foot, from, to, mode | Khoá hoặc thả chân thủ công |
| `lighting` / `world` | value / kind, x, z, scale | Ánh sáng cả cảnh / thêm bộ cảnh dựng sẵn — xem **mục 5f** |
| `camera` / `frame` | at, azimuth, elevation, distance, target / actors, padding | Đặt camera; `frame` tự tính điểm nhìn và khoảng cách để bao được các nhân vật |
| `note`, `mirror`, `saveMotion`, `retime`, `moveKeys`, `optimize` | … | Ghi chú, lật trái↔phải, lưu clip, co giãn nhịp, dời key, tối ưu |

`target` có thể là:
- `"B"` (hông của B),
- `[x,z]` hoặc `[x,y,z]`,
- `{"actor":"A","joint":"spine","offset":[0,0.08,0]}`.

**Ô thứ 4 của key (RC21.136):** key chuyển động có thể là `[t, giá trị, "flow", "n0.8"]`. Đó là vận tốc ghim do app tự đặt khi chỉnh ở giữa hai key (`n` / `p` = số lần độ dốc đoạn sau / trước), để phần ngoài hai key kề không đổi. Tự viết key thì bỏ trống ô này.

**Sửa theo đường chuyển động (RC21.139):** `moveTrail(project, 'A', 'R_hand', khung, [dx,dy,dz], {reach:0.25})` trong `motion-trail.js` dời tay, chân, đầu, hông tại một khung rồi trả về `tracks` mới; `reach` = số giây hai bên mềm theo (dùng khi key dày). Phần: head, hips, L_hand, R_hand, L_foot, R_foot.

**Chuyển động có sẵn:**
- `walk`, `run`: distance, direction. Có direction thì nhân vật quay tại chỗ trước rồi mới đi. `walk` với distance âm là **lùi lại** mà vẫn nhìn về phía trước: dùng để giãn khoảng cách sau mỗi pha đánh. Từ RC21.134, `walk` / `run` từ 45 cm trở lên trên nền phẳng dùng dáng đi tự nhiên (hông, lưng, tay, gối, ngón chân cùng chuyển động); đi lùi, nhích ngắn, bậc thang và dốc vẫn đi cách cũ. Muốn dáng cũ thì thêm `"style":"simple"`.
  - **Chỉnh dáng (RC21.135):** `"gait":"march"` hoặc `"gait":{"style":"sneak","armR":0,"width":20}`. Kiểu cho `walk`: natural, proud, march, sneak, tired, catwalk, guard; cho `run`: natural, guard, sprint, jog, low, ninja. Thông số: `arm` (cả hai tay) hoặc `armL`/`armR` (° vung), `armShift` (° âm = ra trước), `elbow`, `spread`, `cross`, `step` (cm mỗi bước), `width` (cm giữa hai chân), `knee`, `toeout`, `lean`, `crouch` (cm hạ người), `twist`, `hips` (×), `head` (° dương = cúi). Cm tính cho người cao 1,79 m, nhân vật to nhỏ tự co theo. Khoảng cho phép: `catalog().gait.controls`. Đi bộ giữ nguyên tổng thời gian.
  - **Lối đi cong (RC21.138):** `{"op":"motion","actor":"A","name":"walk","at":1,"path":[[1,1.5],[0,3],[-1.5,4]]}`. Điểm `[x, z]` trên sàn theo mét, toạ độ cảnh, bắt đầu từ chỗ đang đứng nên không ghi điểm đầu. Chân đặt theo đường cong, vào cua tự chậm lại, lệch hướng quá 40° thì quay tại chỗ trước. Có `path` thì bỏ `distance` và `direction`. Chưa dùng được trên bậc thang, dốc.
  - **Vượt vật cản (RC21.148, thêm ở RC21.149):** thêm `"over":{}` cạnh `path` thì nhân vật tự xử lý vật nằm trên lối đi: thấp tới 0,5 m thì bước lên (vật mỏng thì bước qua), tới 1,35 m thì chống tay nhảy trèo, tới 2,1 m thì bám mép kéo người lên, cao hơn thì đi vòng; hết mặt trên thì bước hoặc nhảy xuống rồi đi tiếp. **Khối nối khối:** độ cao tính từ khối đang đứng, khe hẹp thì bước qua, khe rộng thì nhảy sang, cao hơn nhiều thì nhảy bám mép. **Vật mỏng** (dày dưới 0,42 m, cao 0,5–1,08 m) thì nhảy qua. **Vật treo** có gầm từ 1 m trở lên thì cúi chui.
    - Chỉnh từng vật theo tên: `"over":{"Thùng gỗ":{"how":"climb","speed":0.8,"rest":1,"lead":"L"}}`. `how`: `auto` · `climb` trèo / bước lên · `leap` nhảy sang (đang đứng trên khối khác) · `over` bước qua · `hop` nhảy qua · `under` cúi chui · `swing` đu · `around` đi vòng · `through` đi xuyên. Cách nào không làm được với vật đó thì app tự chọn cách khác. `speed`: nhanh chậm lúc vượt; `rest`: đứng nghỉ mấy giây trên nóc; `lead`: chân lên trước; `reps`: đu thì lắc thêm mấy nhịp (0–12).
    - **Đu xà, đu dây (RC21.149):** đặt vật `shape:"bar"` (xà đơn, cỡ mẫu 1,6 × 2,35 × 0,6 m, nhân vật đi vuông góc với thanh ngang) hoặc `shape:"rope"` (dây thòng, cỡ mẫu 0,07 × 3 × 0,07 m, tâm ở giữa dây nên đầu dưới cách sàn = `position[1] − size[1]/2`) ngay trên lối đi. Tới nơi nhân vật bật lên bám, lắc rồi buông, đáp xuống đi tiếp; nhiều xà cách nhau 1,1–2,7 m thì chuyền liền. Xà cao 1,72–2,85 m tính từ mặt đang đứng thì với tới. Dây tự lắc theo người (góc lắc nằm trong ghi chú của lối đi), đừng tự ghi key cho dây.
    - Dựng xong app tự kiểm cả người có lấn vào vật nào không (vật treo sát chỗ leo, khối chen chúc). Vướng thì tự lách qua vật đó và ghi vào `gait.alt` (`{"tên vật":"around"}`), đừng tự viết mục này. Vật nào đã ghi `how` trong `over` thì app theo đúng ý đó, không đổi.
    - Không ghi `over` thì đi xuyên như trước. Dời vật xong phải dựng lại lối đi. Thời gian quá ngắn sẽ báo cần ít nhất bao nhiêu giây.
  - **Hướng nhìn:** thêm `"look":[{"u":0.2,"to":[2,1.6,3]},{"u":0.6,"actor":"B"},{"u":0.9,"ahead":true}]`; `u` = phần thời gian của đoạn (0–1), đầu quay tới nơi đúng lúc `u`. Đích ở sau lưng quá 100° thì mặt quay về phía trước. Dùng được cho cả đi thẳng.
- `jump`: height, distance.
- `land`.
- `punch`, `kick`, `spin`: side (tay/chân nào ra đòn, mặc định R).
- `dodge`: side (né về phía nào, mặc định L), distance 0.1–0.4.
- Đỉnh đòn (giây tính từ lúc bắt đầu động tác): `punch` 0.38 · `kick` 0.5 · `sword_slash` 0.55 · `swing_sword` 0.55 · `sword_parry` 0.14 · `spin` 0.55 · `counter` 1.06 · `block` 0.14 · `dodge` 0.26 · `fall` 1.1.
- `counter`, `block`.
- `draw_sword`, `swing_sword`, `sheathe_sword` (bộ cũ: lưỡi nằm ngang sang trái, giữ cho cảnh cũ).
- `sword_slash` (chém dọc, thu kiếm về thế thủ), `sword_parry` (giơ kiếm ngang trước trán đỡ): bộ mới, lưỡi đúng hướng.
- `sit_down`, `stand_up`, `fall`. Ngồi / đứng dậy giữ hai bàn chân đứng yên (trượt 0 cm), hông lùi 24 cm về sau và hạ xuống mặt ghế cao 45 cm (khe 0.75 cm). **Đặt ghế:** tâm ghế 0.35 m phía sau gốc người đang đứng (an toàn 0.31–0.40 m), `yaw` ghế = `yaw` người; vd. người ở `[x,0,z]` quay +Z → ghế `{"op":"object","shape":"chair","position":[x,0.45,z-0.35]}`.

**Tư thế có sẵn:**
- `stand`, `guard`
- `punch`, `kick`, `block`, `dodge`
- `crouch`, `sit`, `fallen`
- `jump`, `run`, `walk`
- `sword_ready`, `sword_raise` (bộ cũ)
- `sword_guard` (lưỡi dựng chếch 40°, mũi trước trán), `sword_high` (lưỡi sau đầu), `sword_strike` (lưỡi chĩa thẳng trước), `sword_parry` (lưỡi ngang trước trán): bộ mới, tay trái nắm hờ bên hông
- `point`, `wave`, `victory`

## 5b. ai-brief.json: gửi cảnh cho AI khác

`node ams-cli.mjs brief project.json ai-brief.json [standard|detailed|max]`, hoặc nút **Xuất ai-brief.json** ở tab Xuất.

File này viết cho AI đọc hiểu, không phải để nhập vào web. Nội dung:
- **cast / props:** tên, mô tả, màu, kích thước, vị trí.
- **beats:** ai làm gì với ai; `result` là hit / blocked / miss / dodged…; `impact` ghi bộ phận chạm bộ phận nào; `keyPoses` cho toạ độ thế giới của 15 khớp chính lúc start / peak / end, kèm hướng nhìn bằng lời và khoảng cách.
- **contacts, feetOnGround, camera:** cỡ cảnh, góc máy, chuyển động, kèm số.
- **trajectory:** toạ độ từng khớp theo thời gian; có thêm góc xoay cục bộ ở mức detailed/max.

Mức `max` nhúng cả project gốc. Khi viết prompt hoặc tái hiện cảnh, hãy dựa vào `beats` và `trajectory`, không thêm hành động ngoài dữ liệu.

## 5c. Cầm và thả vật thể

Track `{"actor":"@object:i","joint":"$root","axis":"attach","keys":[[t,{"to":"A","joint":"R_wrist","offset":[x,y,z],"rot":[x,y,z]}],[t2,null]]}`:
- `null` nghĩa là tự do; lúc tự do vật thể dùng các track px..rz.
- `offset` / `rot` là kiểu cầm, tính theo hệ trục của khớp.

**Tay dính vào vật cố định (RC21.149):** nắm xà, dây, mép bàn, tường thì vật không đi theo tay mà tay đi theo vật: một mục trong `livePins` có `joint:"L_wrist"`/`"R_wrist"` và `reference:{kind:"object",index,offset}`. Trong `grip.js`: `grab(project,{actor,side:"L"|"R",t,index})` tự chọn kiểu, `letGo(project,{actor,side,t,how:"stay"|"fall"|"throw"})` để thả; hai hàm trả về `{project,text}` với cảnh mới. Cầm đúng mặt: thêm `spot:{at:[x,y,z],out:[nx,ny,nz],spin}` (điểm và hướng mặt trong hệ trục của vật, `spin` = xoay bàn tay mấy độ), lấy nhanh bằng `facesOf(project,index,actor,t)` (Trên, Dưới, Gần người, Xa người, Trái, Phải; đồ có cán là ba chỗ trên cán); đổi sau khi cầm: `adjust(project,{actor,side,at,spot})`. Đặt tay lên: `place(project,{actor,side,t,until?,on,spot})`, `on` = `null` (sàn, `spot` theo toạ độ cảnh), `{kind:"object",index}` hoặc `{kind:"actor",actor,joint}`; với chưa tới thì tự cúi, khom và giữ dáng đó tới `until`. Với chưa tới thì `grab` tự cho nhân vật cúi, khom gối nhặt (key ở `spine`, `chest`, `hips`, `$root`); vật cách quá xa thì đưa thẳng vào tay, nên cho nhân vật đứng cách vật dưới khoảng 0,6 m.

Dùng lệnh `grab` / `release` / `drop` thay vì tự tính offset. Bake ra v0.11 sẽ đổi phần cầm thành chuyển động vị trí/góc từng frame. Kiểm tra `PROP_UNDER_FLOOR` báo khi vật thể xuyên sàn.

**Gửi lệnh cho người dùng:** người dùng có thể dán thẳng một mảng lệnh `[{"op":…}]` (hoặc `{"commands":[…]}`) vào **Bảng JSON** trên web, bấm "Nạp vào cảnh" để áp vào cảnh đang mở. Vì vậy khi chat, hãy trả lệnh dưới dạng JSON thuần.

## 5d. Đòn của người dùng (`library.motions`)

- Người dùng lưu đòn/tư thế vào "Thư viện của anh" trên web. Đòn nào được dùng trong cảnh thì được chép nguyên vào `project.library.motions["<tên>"]` (clip tương đối: `duration`, `channels`). Ghi chú nhịp có `motion:"<tên>"`.
- AI dùng lại đòn đó bằng `{op:"motion", actor, name:"<tên>", at, speed|duration, side:"L"}` (`side:"L"` = lật trái↔phải). Không sửa clip trong library, chỉnh keyframe sau khi chèn.
- File `my-library.json` (`type:"ams-my-library"`) chỉ là thư viện, không phải cảnh: dán vào bảng JSON hoặc kéo thả vào web sẽ gộp vào thư viện.

## 5e. Xuất cho công cụ khác (model video không đọc JSON)

| Đích | Lệnh / nút | Ghi chú |
|---|---|---|
| Blender / Unreal / Unity | `node ams-cli.mjs glb in.json out.glb` · nút ⬇ .glb | Nhân vật có xương (skin 72 khớp), đạo cụ, camera, 1 animation; khớp JSON tuyệt đối |
| Phần mềm mocap | `node ams-cli.mjs bvh in.json A out.bvh` · nút ⬇ .bvh | Kênh Xrotation Yrotation Zrotation = Euler XYZ của app, đơn vị mét |
| AI video→video (Runway, Luma, Viggle, Wan…) | nút Video điều khiển (web, cần https) | MP4 đúng từng khung: ma-nơ-canh / OpenPose (COCO-18 + tay 21 điểm) / độ sâu |
| Google Flow (chỉ nhận chữ + ảnh) | `node ams-cli.mjs flow in.json 2` · nút Gói Flow | Chia đoạn, ảnh khung đầu/cuối + prompt chữ tiếng Anh từng đoạn |

Code: `exporters.js` (`makeGLB`, `makeBVH`, `makeFlowPack`, `poseKeypoints`, `describeMotion`, `zipStore`).

## 5f. Dựng bối cảnh / môi trường (phong cảnh, nhà, rừng, hẻm, ánh sáng)

Mục này dành cho model được giao **dựng môi trường** cho cảnh: nơi nhân vật đứng, vật cản xung quanh, ánh sáng, và những thứ trong bối cảnh có chuyển động (cửa mở, đá lăn, đèn đung đưa). Đọc hết mục này trước khi viết lệnh.

### 5f.1 Bạn đang làm gì, và không làm gì

- App là **công cụ previs (dựng nháp chuyển động)**, không phải công cụ dựng đồ hoạ. Bối cảnh ở đây là **các khối hộp có tên và mô tả**. Một số `shape` (cây, nhà, đá, thùng, bàn, ghế…) có mô hình đơn giản, còn lại là hộp màu.
- Hình ảnh cuối cùng do **model video** (Higgsfield, Google Flow, Runway…) vẽ ra từ prompt. Prompt lấy `name` + `desc` + kích thước + vị trí của từng vật thể. Vì vậy **`desc` mới là thứ quyết định bối cảnh trông thế nào**; khối hộp chỉ giữ đúng chỗ, đúng cỡ, để nhân vật và camera tương tác đúng.
- Việc của bạn: đặt **đúng vị trí, đúng kích thước thật (mét), đúng tỉ lệ so với người cao ~1,8 m**, để trống vùng diễn, mô tả rõ chất liệu / màu / trạng thái, chọn ánh sáng, và kiểm tra không ai đi xuyên vật thể.
- Kết quả bàn giao: **một mảng lệnh JSON thuần** `[{"op":…}]` (người dùng dán vào **Bảng JSON** trên web → bấm **Nạp vào cảnh**), hoặc `project.json` nếu bạn chạy được Node (`node ams-cli.mjs build lenh.json project.json`). Nếu không chạy được Node, ghi rõ "chưa chạy scenery/check".
- Không làm: không sửa mã nguồn, không thêm trường ngoài schema, không dựng hàng trăm khối để "cho đẹp" (20–60 khối là đủ cho một cảnh; nhiều hơn làm web chậm mà model video cũng không cần).

### 5f.2 Hệ toạ độ cần nhớ

- Đơn vị: **mét** (vị trí, kích thước), **độ** (góc), **giây** (thời gian).
- **Y hướng lên, sàn ở Y = 0.** Khối có `terrain:true` cũng là mặt đất: nhân vật đứng / đi lên đó tự động (xem 5f.8).
- Nhân vật `yaw: 0` nhìn về **+Z**; `yaw: 90` nhìn về **+X**. Camera mặc định nhìn từ phía +Z về gốc.
- `position` của vật thể là **TÂM khối hộp**, không phải đáy. Khối cao `h` đặt trên sàn thì **`y = h/2`**. Ví dụ tường cao 3 m: `position:[x, 1.5, z]`.
- `size` = `[rộng theo X, cao theo Y, sâu theo Z]` **trước khi xoay**.
- Xoay quanh **tâm** khối, đơn vị độ, thứ tự `[rx, ry, rz]`. Tường chạy dọc trục Z thì hoặc cho `size:[0.2,3,8]`, hoặc `size:[8,3,0.2]` + `rotation:90`.
- Thước đo tham khảo: người 1,8 m; cửa ra vào 0,9–1 × 2,1 m; trần nhà 2,8–3,2 m; bậc thang cao 15–18 cm; bàn cao 0,75 m; ghế ngồi cao 0,45 m; cột đèn 4–6 m; cây nhỏ 3–5 m; nhà một tầng 3,5–4 m; ô tô 4,5 × 1,5 × 1,8 m.

### 5f.3 Các lệnh bối cảnh

| op | Tham số | Việc làm |
|---|---|---|
| `lighting` | `value`: `studio` / `dojo` / `day` / `dusk` / `night` | Chọn ánh sáng + nền trời của cả cảnh. Ghi vào `project.studio.lighting`; web tự áp khi nạp. `studio` = nền xám trung tính, `dojo` = võ đường trong nhà, đèn ấm, `day` = ban ngày nắng trong, `dusk` = hoàng hôn nắng cam thấp, `night` = đêm trăng xanh lạnh |
| `backdrop` | `kind`: `scene` / `color` / `green`; `color`, `chroma` (`#rrggbb`), `shadow`, `keyShadow` (0–1), `props`, `keyProps` (true/false) | Phía sau nhân vật: cảnh 3D, màu trơn hoặc phông xanh để ghép (mặc định `#00b140`, chỉ giữ nhân vật và đồ đang cầm). Ảnh và video nền do người dùng chọn trên web, AI không đặt được. Ghi vào `project.studio.backdrop` |
| `object` | `name`, `desc`, `shape?`, `position`, `size?`, `color?`, `rotation?`, `terrain?`, `unit?` | Thêm một khối bối cảnh. `rotation` = `[rx,ry,rz]` độ, hoặc một số = xoay quanh trục đứng (ry). Không ghi `size` thì lấy cỡ mẫu của `shape` |
| `world` | `kind`, `x?`, `z?`, `scale?` (0.25–4) | Thêm nhanh một bộ cảnh dựng sẵn, tâm đặt ở `(x, z)`. Xem 5f.5 |
| `key` | `actor:"@object:<i>"`, `joint:"$root"`, `axis`, `at`, `value`, `ease?` | Keyframe cho vật thể (cửa mở, đá lăn…). Xem 5f.7 |
| `removeObject` / `rename` | `index` hoặc `name` / `index`, `name`, `desc` | Xoá / đổi tên, mô tả. Xoá thì chỉ số các vật thể sau **dồn lên 1** |

`node ams-cli.mjs catalog` liệt kê đủ: `lightings`, `worlds`, `objectShapes` (tên + cỡ mẫu mét).

### 5f.4 `shape` có sẵn cho bối cảnh (cỡ mẫu, mét)

| shape | Cỡ mẫu [X,Y,Z] | Dùng cho |
|---|---|---|
| `floor` | 12 × 0.1 × 12 | Nền: cỏ, đá lát, sàn gỗ, cát, tuyết (đặt `y = -0.05` để mặt trên đúng Y=0, kèm `terrain:true`) |
| `wall` | 4 × 3 × 0.2 | Tường, hàng rào, vách đá, quầy |
| `house` | 4 × 4 × 4 | Nhà, quán, chòi, khối công trình |
| `tree` | 1.5 × 3 × 1.5 | Cây (một khối thân + tán) |
| `rock` | 0.6 × 0.4 × 0.5 | Đá, tảng, gò |
| `crate` / `barrel` / `box` | 0.6³ / 0.58×0.88×0.58 / 1³ | Thùng, phuy, khối chung chung (cột, bục, xe, giường…) |
| `bar` / `rope` | 1.6×2.35×0.6 / 0.07×3×0.07 | Xà đơn / dây thòng để đu (cách dùng: mục **Đu xà, đu dây** ở phần chuyển động) |
| `table` / `chair` | 1.2×0.75×0.7 / 0.45×0.9×0.45 | Bàn ghế — **va chạm theo từng phần** (mặt + chân), ngồi được |
| còn lại | `catalog` | Đạo cụ cầm tay (kiếm, súng, cốc, điện thoại…) — đó là đạo cụ, không phải bối cảnh |

Khối không thuộc loại nào ở trên: bỏ `shape`, cho `size` thật và mô tả kỹ trong `desc` (ví dụ ô tô: `size:[1.8,1.5,4.5]`, `desc:"sedan đen cũ, kính vỡ, đỗ chéo"`).

### 5f.5 Bộ cảnh dựng sẵn (`world`)

| kind | Gồm | Ghi chú |
|---|---|---|
| `forest` | 9 cây (mỗi cây = "Thân cây i" + "Tán cây i") rải bán kính 2,2–3,8 m quanh tâm | Vùng giữa trống ~2 m bán kính để diễn |
| `arena` | "Bệ trung tâm" 3×3 m cao 15 cm (`terrain`) + 4 cột cách tâm 3 m | Nhân vật đứng / đánh nhau trên bệ được |
| `alley` | 2 tường dài 7 m ở x = ±2 + 6 khối kiến trúc | Hẻm rộng ~3,7 m chạy dọc trục Z |
| `stairs` | 6 bậc, mỗi bậc cao 14 cm, sâu 32 cm, đi lên theo +Z; bậc cuối cao 0,84 m | Đi lên được: bậc 1 bắt đầu ở `z` của lệnh, nhân vật đứng trước đó ≥ 0,5 m, nhìn +Z, `walk` 2,4–2,8 m (5f.8) |
| `platform` | Bục 2,4 × 2,4 × 0,3 m | Đứng trên bục được (đặt người trong vùng bục), hoặc bước lên từ ngoài |
| `ramp` | Dốc 1,6 × 2,2 m nghiêng 12°, cao dần theo +Z | Đi lên được; lòng bàn chân nghiêng theo mặt dốc |

Sau `world`, kết quả lệnh có `objects:[{index,name}]`. Tên mặc định chung chung ("Tường -1", "Tán cây 3") — **luôn `rename` để thêm `desc`** cho model video, ví dụ `{"op":"rename","index":3,"name":"Tán cây 2","desc":"tán phong đỏ mùa thu"}`. `scale: 2` nhân đôi mọi kích thước và khoảng cách.

### 5f.6 Quy trình dựng bối cảnh (làm đúng thứ tự)

1. **Đọc mô tả cảnh, viết ra 3 dòng:** nơi chốn (trong nhà / ngoài trời, ở đâu), thời điểm (→ `lighting`), không khí (màu chủ đạo, chất liệu chính).
2. **Vẽ sơ đồ nhìn từ trên xuống bằng số:** vùng diễn của nhân vật ở đâu (thường quanh gốc toạ độ), họ đi theo hướng nào, camera nhìn từ phía nào. **Vùng diễn phải trống**: cách mọi đường đi/vị trí của nhân vật ≥ 1,5 m (cảnh đánh nhau ≥ 2 m, vì tay chân vung ra).
3. **Lệnh đầu tiên:** `duration`, rồi `lighting`.
4. **Nền** (`floor`, `y:-0.05`, `terrain:true`) nếu cần màu/chất liệu nền khác sàn mặc định.
5. **Khối lớn** định hình không gian: tường, nhà, vách đá, hàng cây. Đặt **phía sau và hai bên** so với hướng camera để không che nhân vật. Cái gì nằm giữa camera và nhân vật phải thấp hơn ~0,8 m hoặc ở xa ngoài khung.
6. **Khối vừa / nhỏ** tạo chiều sâu: thùng, đá, bàn ghế, cột đèn, xe. Đặt lệch, không thẳng hàng, ở nhiều khoảng cách (gần – vừa – xa) để khung hình có tiền cảnh / trung cảnh / hậu cảnh.
7. **Mỗi khối có `name` riêng, ngắn, không trùng** (web tự thêm số nếu trùng) và **`desc` 5–15 từ**: chất liệu, màu, tình trạng, chi tiết đáng chú ý. Tốt: `"tường gạch đỏ cũ, rêu ở chân, áp phích rách"`. Kém: `"tường"`.
8. **Màu `color`** gần màu thật (web hiện màu này; ảnh tham chiếu cho model video cũng dùng màu này).
9. **Nhân vật, chuyển động, đòn, camera** theo các mục trước (5, 7).
10. **Kiểm tra:** `node ams-cli.mjs build lenh.json project.json`, rồi `node ams-cli.mjs scenery project.json` (5f.10). Sửa tới khi `0 lần nhân vật xuyên vật thể` và `check` 0 lỗi.
11. **Đọc lại prompt:** `node ams-cli.mjs prompt project.json 16:9` — mục `PROPS / SET` phải đọc lên được đúng bối cảnh bạn hình dung.

### 5f.7 Bối cảnh có chuyển động (keyframe vật thể)

- Vật thể thứ `i` (đếm từ 0 theo thứ tự tạo, **kể cả các khối do `world` thêm**) là actor `"@object:i"`, joint `"$root"`.
- Trục: `px py pz` (vị trí tâm, m), `rx ry rz` (góc, độ), `sx sy sz` (hệ số co giãn, 1 = nguyên cỡ).
- Lệnh: `{"op":"key","actor":"@object:4","joint":"$root","axis":"ry","at":2.5,"value":-100,"ease":"easeOut"}`.
- Đặt **key giữ ở đầu chuyển động** (giá trị cũ, tại lúc bắt đầu), rồi key đích. Trước key đầu vật thể giữ nguyên giá trị key đầu.
- Ease: `smooth`, `flow` (không khựng ở key trung gian), `linear`, `easeIn`, `easeOut`, `easeInOut`, `hold` (nhảy cóc), `strike`, `overshoot`.
- Xoay quanh **tâm** khối. Cửa xoay quanh bản lề: thêm key `px`/`pz` để tâm cửa đi theo cung tròn (bản lề ở mép −X của cửa, tâm cửa cách bản lề `rộng/2`; góc `ry = a` → tâm dịch `(rộng/2)·(cos a − 1)` theo X, `−(rộng/2)·sin a` theo Z), hoặc cho cửa trượt.
- Vật thể bị nhân vật cầm / ném thì dùng `grab` / `release` / `drop` (mục 5c), đừng tự keyframe.
- Ví dụ — cổng xoay giữa (quanh tâm) mở lúc 1–2,5 s, thùng gỗ bị đẩy trượt 3 m từ giây 3:

```json
[{"op":"duration","value":6},
 {"op":"object","name":"Cổng gỗ","desc":"cổng gỗ lim hai cánh, đinh sắt","size":[1.6,2.4,0.12],"position":[0,1.2,-4],"color":"#5b3a22"},
 {"op":"key","actor":"@object:0","joint":"$root","axis":"ry","at":1,"value":0},
 {"op":"key","actor":"@object:0","joint":"$root","axis":"ry","at":2.5,"value":-95,"ease":"easeOut"},
 {"op":"object","name":"Thùng gỗ trượt","desc":"thùng gỗ thông nặng, cạnh sứt, để lại vệt bụi","shape":"crate","position":[4,0.3,-2]},
 {"op":"key","actor":"@object:1","joint":"$root","axis":"px","at":3,"value":4},
 {"op":"key","actor":"@object:1","joint":"$root","axis":"px","at":5,"value":1,"ease":"easeOut"}]
```

- **Khối hộp xoay quanh tâm nên góc sẽ cắm xuống sàn** khi nghiêng (`rx`/`rz`). `check` báo `PROP_UNDER_FLOOR`; sửa bằng cách nâng `py` cùng lúc (tâm cao ≥ nửa đường chéo khi nghiêng 45°) hoặc đừng cho lăn — hãy để model video vẽ "lăn" qua `desc`.

### 5f.8 Địa hình: đứng và đi trên bậc, bục, dốc

**Cơ chế (tự động, không cần lệnh riêng).** Khối có `terrain:true` là mặt đất. Mỗi frame engine tìm **mặt trên cao nhất** của các khối terrain dưới gót và mũi mỗi bàn chân (khối xoay / dốc cũng tính đúng). Sau đó:
- **Chân đang đặt** (contact = 1): khoá đúng lên mặt khối dưới chỗ đặt (cổ chân cao hơn mặt khối 8,7 cm, như trên sàn). Trên mặt nghiêng (dốc, khối xoay), lòng bàn chân nằm theo mặt nghiêng và cổ chân cách mặt 8,7 cm theo phương vuông góc; mũi chân không cắm vào dốc kể cả lúc đẩy gót.
- **Hông (gốc nhân vật)**: nâng theo **chân thấp hơn**; chân đặt trên bậc cao hơn thì gập gối.
- **Chân đang vung**: chuyển mượt từ độ cao bậc cũ sang bậc sắp đặt, không cắm vào mép bậc.
- Người chỉ có `pose` (không bước) đứng trong vùng một khối terrain thì được nâng lên mặt khối.

Vì vậy **cứ dựng chuyển động như trên sàn phẳng** (`pose`, `walk`, `run`, `approach`, `hit`…) và đặt `position` của nhân vật với **y = 0**; độ cao do địa hình được cộng thêm lúc phát. **Đừng** tự cộng độ cao vào `position` hay track `$root y`, nếu không sẽ bị nâng hai lần.

**Để đi lên trông tự nhiên:**
- Bậc thật cao 15–20 cm, sâu 28–35 cm. Bậc ≤ 30 cm trông như bước lên; 40–60 cm vẫn đo đúng nhưng trông như nhảy phắt lên. Cao hơn thì dùng `motion` `jump` hoặc cho nhân vật trèo bằng `reach`.
- Mỗi bậc là **một khối đặc từ sàn lên** (`y = cao/2`, `size[1] = cao`), các bậc nối liền nhau, không để khe. Khối mỏng lơ lửng vẫn đứng được nhưng nhìn như tấm ván.
- Mỗi bước `walk` dài ~0,6 m, tức qua ~2 bậc sâu 32 cm một lần. Muốn bước từng bậc thì cho bậc sâu ~0,6 m.
- Dựng bậc dọc theo hướng nhân vật đi.
- Đi xuống cũng được (bậc thấp dần theo hướng đi).
- Kiểm bằng `node ams-cli.mjs scenery`: chân đứng trên mặt khối không bị tính là xuyên; chân đá vào cạnh bậc hay đầu đụng trần thì có báo.

Ví dụ — A đi lên cầu thang 6 bậc tới bục, B đứng chờ trên bục:

```json
[
 {"op":"duration","value":6},
 {"op":"lighting","value":"day"},
 {"op":"world","kind":"stairs","z":1},
 {"op":"object","name":"Bục đá","desc":"bục đá xám trước cổng đền, rêu ở mép","size":[3,0.84,2.4],"position":[0,0.42,4.12],"color":"#8793a0","terrain":true},
 {"op":"character","id":"A","name":"Người leo","position":[0,0,0],"yaw":0},
 {"op":"character","id":"B","name":"Người chờ","position":[0.4,0,4.6],"yaw":180},
 {"op":"pose","actor":"B","name":"stand","at":0},
 {"op":"motion","actor":"A","name":"walk","distance":3.0,"at":0.3},
 {"op":"frame","actors":["A","B"],"at":0}
]
```

`world` stairs ở z = 1: bậc 1 bắt đầu ở z = 1,0, bậc 6 kết thúc ở z = 2,92, bục nối liền từ z = 2,92. Kết quả đo: hông A từ 1,03 m lên 1,87 m, mỗi lần đặt chân cổ chân cao đúng 8,7 cm trên mặt bậc; B đứng trên bục ở hông 1,87 m; `check` 0 lỗi 0 cảnh báo, `scenery` 0 lần xuyên.

### 5f.9 Hạn chế phải biết (đừng hứa điều app chưa làm)

- Dốc tới ~20° trông tự nhiên; dốc dựng hơn vẫn đặt chân đúng nhưng cổ chân phải gập nhiều, nhìn gượng. Bàn chân chỉ nghiêng theo mặt trước/sau và trái/phải của khối, ngón chân không tự uốn theo mép bậc.
- Chỉ khối `terrain:true` mới là mặt đất. Thùng, bàn, ghế, xe… mặc định là vật cản: muốn đứng lên thùng thì thêm `"terrain":true` cho thùng đó.
- Nút "Địa hình: tự động" trên web (trước là "IK thích nghi địa hình") giờ chỉ báo là đã tự động, không ghi thêm gì.
- `check` / `fullReport` / `graph` chỉ xét **nhân vật ↔ nhân vật** và đạo cụ cầm tay. **Nhân vật ↔ bối cảnh chỉ có `scenery` kiểm.**
- Va chạm bối cảnh tính theo **khối hộp** (trừ bàn/ghế), không theo mô hình cây/nhà. Cây là một hộp 1,5 × 3 × 1,5 m: đứng sát gốc cây cũng bị tính là xuyên.
- Ánh sáng chỉ có 5 kiểu ở trên, chưa có đèn điểm / đèn màu riêng. Muốn "đèn neon tím" thì đặt một khối mỏng tên "Biển neon" với `desc` rõ màu — model video sẽ vẽ ánh sáng đó.
- `rotation` và keyframe đều xoay quanh tâm khối.

### 5f.10 Kiểm tra bối cảnh: `scenery`

```bash
node ams-cli.mjs scenery project.json [scenery.json]
```

In danh sách vật thể (chỉ số, tên, tâm, cỡ, **đáy, đỉnh**) rồi mọi lần nhân vật xuyên vật thể: `✖ A xuyên "Tường" 22.0 cm (chest→neck) 0.90–1.40s`. Thoát mã 1 nếu có. Nền phẳng `terrain` có đỉnh ≤ 2 cm được bỏ qua (bàn chân vốn ở Y=0); bàn chân đứng trên mặt khối `terrain` lún ≤ 6 cm (lớp đệm bàn chân) cũng được bỏ qua.

Cách sửa:
- Người đi vào tường / cây / nhà → **dời vật thể** ra xa đường đi (thường đúng hơn), hoặc rút ngắn `distance` của `walk` / đổi `direction`.
- Tay/chân vung vào vật lúc đánh → nới vùng diễn, đừng sửa đòn.
- Chân xuyên bục / bậc / dốc → khối đó thiếu `"terrain":true`, hoặc bậc cao quá (5f.8).
- Sau khi dời vật thể thì chạy lại `scenery`; `index` không đổi trừ khi `removeObject`.

### 5f.11 Ví dụ đầy đủ: "Đêm, hẻm phố cũ sau mưa, A đi tới gặp B đang đứng chờ dưới đèn"

```json
[
 {"op":"duration","value":6},
 {"op":"lighting","value":"night"},
 {"op":"object","name":"Mặt đường","desc":"đường nhựa ướt sau mưa, vũng nước phản chiếu ánh đèn","shape":"floor","size":[8,0.1,16],"position":[0,-0.05,-2],"color":"#26282e","terrain":true},
 {"op":"object","name":"Tường trái","desc":"tường gạch đỏ cũ, rêu ở chân, áp phích rách","shape":"wall","size":[0.3,4,14],"position":[-2.4,2,-2],"color":"#6b3b32"},
 {"op":"object","name":"Tường phải","desc":"tường vữa xám loang, ống nước rỉ sét chạy dọc","shape":"wall","size":[0.3,5,14],"position":[2.4,2.5,-2],"color":"#5c5f66"},
 {"op":"object","name":"Cột đèn","desc":"cột đèn sắt cũ, bóng vàng ấm, có thiêu thân bay quanh","size":[0.15,4.5,0.15],"position":[1.7,2.25,-3.5],"color":"#2f3136"},
 {"op":"object","name":"Biển neon","desc":"biển hiệu neon hồng chữ 'BAR', nhấp nháy","size":[1.2,0.5,0.08],"position":[2.2,3.2,-1],"rotation":-90,"color":"#ff4fa3"},
 {"op":"object","name":"Thùng rác","desc":"thùng rác nhựa xanh lá, nắp hé, túi rác tràn ra","shape":"barrel","position":[-1.9,0.44,0.8],"color":"#2f6b3a"},
 {"op":"object","name":"Chồng thùng gỗ","desc":"ba thùng gỗ chồng lệch, ẩm mốc","shape":"crate","size":[0.6,1.2,0.6],"position":[-1.8,0.6,-5.5],"rotation":12,"color":"#7a5a3a"},
 {"op":"object","name":"Xe máy","desc":"xe máy cũ màu đỏ đỗ nghiêng sát tường","size":[0.7,1.1,1.9],"position":[1.8,0.55,2.5],"rotation":8,"color":"#8c2a2a"},
 {"op":"character","id":"A","name":"Người đàn ông áo khoác","desc":"áo khoác da đen, mũ lưỡi trai","position":[0,0,3],"yaw":180},
 {"op":"character","id":"B","name":"Cô gái ô đỏ","desc":"áo măng tô be, cầm ô đỏ cụp","position":[0.6,0,-3.3],"yaw":0},
 {"op":"pose","actor":"B","name":"stand","at":0},
 {"op":"approach","actor":"A","target":"B","at":0.5,"distance":1.2},
 {"op":"face","actor":"B","target":"A","at":"end"},
 {"op":"frame","actors":["A","B"],"at":0}
]
```

Thứ tự vật thể ở ví dụ: 0 Mặt đường, 1 Tường trái, 2 Tường phải, 3 Cột đèn, 4 Biển neon, 5 Thùng rác, 6 Chồng thùng gỗ, 7 Xe máy. Đường đi của A (z: 3 → −2) cách tường ≥ 2 m, thùng rác và xe máy nằm sát tường ngoài đường đi. Kiểm: `build` → `scenery` (0 lần xuyên) → `check` → `prompt`.

### 5f.12 Bàn giao phần bối cảnh

Kèm theo `project.json`:
- bảng vật thể: chỉ số, tên, `desc`, cỡ, vị trí (lấy từ `scenery`);
- kiểu ánh sáng đã chọn và lý do;
- vật thể nào có keyframe, chạy từ giây nào tới giây nào;
- kết quả `scenery` (số lần xuyên) và `check`;
- những gì app không thể hiện được (ví dụ "đèn neon chỉ là khối màu, ánh sáng hồng do model video vẽ").

## 6. Đọc báo cáo kiểm tra và cách sửa

| Mã | Nghĩa | Cách sửa |
|---|---|---|
| `GROUND_PENETRATION` | Một khớp xuyên sàn | Dùng pose có `ground`, nâng `$root y`, hoặc giảm gập |
| `FOOT_SLIDE` | Chân trượt (nhân vật chưa có contact) | Dùng `motion`/`approach` (tự có contact) hoặc thêm `contact` |
| `FOOT_SCUFF` | Chân đang nhấc mà cạ sát sàn | Gập hông/gối nhiều hơn ở giữa bước |
| `FOOT_LOCK_STRETCH` | Chân đang khoá nhưng thân đi quá xa | Giảm quãng di chuyển của root, hoặc thả chân sớm hơn |
| `KNEE_/ELBOW_HYPEREXTENSION` | Gập ngược | Sửa key, giảm khoảng với của IK |
| `JOINT_SPEED`, `ROTATION_FLIP` | Giật hoặc lật ±360° | Thêm key trung gian, giữ góc liên tục |
| `LIMB_COLLISION`, `ACTOR_OVERLAP` | Hai nhân vật xuyên nhau | Đổi khoảng cách hoặc hướng, đo lại bằng `inspect`; là đòn trúng thì dùng `allowContact` |
| Cảnh báo validator `ngoài giới hạn khớp` | Góc vượt giải phẫu | Đổi tư thế hoặc góc nhìn; với đá thì để `reach` tự nghiêng hông |

## 7. Dựng cảnh hành động có va chạm (quy trình chuẩn)

Đã kiểm chứng trên cảnh "A đấu B" (`claude/canh-danh-nhau/build-v2.mjs`): 0 lỗi, 0 cảnh báo, mọi điểm chạm khớp tới mm.

### 7.1 Các bước

1. **Chia nhịp thành bảng:** giây · ai · làm gì · trúng bộ phận nào của ai · ai phản ứng ra sao. Thời điểm trúng nên là bội số của 1/fps (30 fps: 2.1, 4.0, 6.0667…). SDK tự làm tròn về frame.
2. **Đặt vị trí bằng `approach`.** Khoảng cách là hông-hông. Tầm tham khảo bên dưới (7.3).
3. **Nếu bên bị đánh có đỡ (`block`), đặt lệnh đỡ TRƯỚC `hit`.** `hit` nhắm vào vị trí bộ phận tại lúc trúng, theo những gì đã có trong cảnh.
4. **Ra đòn bằng `hit`**, không tự ghép `motion` + `reach` + `allowContact`.
5. **Đọc kết quả `hit`:**
   - `landed: true` → xong.
   - `landed: false` → đọc `problem` + `suggest`, sửa đúng một thông số (thường là khoảng cách `approach`) rồi chạy lại. Ví dụ: "không với tới đầu: còn thiếu 2.9 cm" → "cho B đứng gần thêm khoảng 0.06 m".
   - "… chặn đường" → có bộ phận khác (thường là tay thủ thế) cản trước đích. Nếu muốn đòn bị đỡ thì đổi `part` sang bộ phận đó; nếu muốn bên kia né thì cứ để vậy rồi thêm `evade`.
6. **Đòn sẽ bị né:** đặt `hit` của người đánh với `allow:false` (vì sẽ không có va chạm), rồi `evade` cho người né. `wouldHit: true` chứng minh nếu không né thì trúng; `gap` là khe hở thật sau khi né.
7. **Bị đẩy lùi bao nhiêu thì ghi thẳng vào `hit`:** `push: 0.1` = lùi đúng 10 cm. Kiểm `push.hips.along`, `push.L.along`, `push.R.along` đều bằng `push` và `push.warnings` rỗng. Đừng dùng công cụ bay/ragdoll để "văng ra": khoảng cách phải là con số mình định. Lệnh tiếp theo của người bị đánh đặt sau `push.settle`.
8. **Phản ứng khác của nạn nhân đặt SAU `hit`.** Ví dụ ngã `fall` bắt đầu 0.04 s sau lúc trúng. Phản ứng có thể làm người bị đánh lao vào chân/tay đang giữ, nên luôn kiểm lại bằng `expect`.
9. **Phủ kín dòng thời gian bằng `expect`:** các đoạn không được chạm dùng `contact:'none'`, quanh mỗi đòn trúng dùng `contact:'touch'` (`partsA`/`partsB` = bộ phận phải chạm; độ lún thì luôn kiểm trên **mọi** bộ phận). Mọi `expect` phải `pass: true`. Sau cùng đối chiếu với `contactReport`: không được có lần chạm nào ngoài ý muốn.
10. **Cuối cùng chạy `fullReport`:** phải 0 lỗi, 0 cảnh báo. Rồi mới thêm camera (`frame`) và ghi chú.

### 7.2 Ví dụ đầy đủ (dán vào bảng JSON hoặc `ams-cli build`)

```json
[
 {"op":"duration","value":8},
 {"op":"character","id":"A","name":"Võ sĩ A","position":[-1.6,0,0],"yaw":90},
 {"op":"character","id":"B","name":"Võ sĩ B","position":[1.6,0,0],"yaw":-90},
 {"op":"pose","actor":"A","name":"guard","at":0},{"op":"pose","actor":"B","name":"guard","at":0},
 {"op":"approach","actor":"A","target":"B","at":0.3,"distance":0.9,"run":true},
 {"op":"motion","actor":"B","name":"block","at":1.96},
 {"op":"hit","actor":"A","target":"B","limb":"R_hand","part":"R_forearm","at":2.1},
 {"op":"approach","actor":"B","target":"A","at":2.9,"distance":0.82},
 {"op":"hit","actor":"B","target":"A","limb":"R_hand","part":"head","at":4.0,"allow":false},
 {"op":"evade","actor":"A","from":"B","at":4.0,"until":4.55},
 {"op":"motion","actor":"A","name":"walk","distance":-0.3,"at":4.55},
 {"op":"hit","actor":"A","target":"B","limb":"R_foot","part":"belly","at":6.0667},
 {"op":"motion","actor":"B","name":"fall","at":6.11},
 {"op":"face","actor":"A","target":"B","at":6.77,"duration":0.4},
 {"op":"expect","a":"A","b":"B","from":0,"to":2.0,"contact":"none"},
 {"op":"expect","a":"A","b":"B","from":2.0,"to":2.25,"contact":"touch","partsA":["R_hand","R_fingers"]},
 {"op":"expect","a":"A","b":"B","from":2.25,"to":5.95,"contact":"none"},
 {"op":"expect","a":"A","b":"B","from":5.95,"to":6.3,"contact":"touch","partsA":["R_foot"],"partsB":["belly","hips"]},
 {"op":"expect","a":"A","b":"B","from":6.3,"to":8,"contact":"none"}
]
```

Kết quả: đấm chạm cẳng tay đỡ ở frame 2.1 s (lún 0.4 cm); B phản đòn, nếu A đứng yên thì trúng (tay thủ thế của A cản 3.7 cm), A né phải 0.15 m, sớm 0.1 s, chừa 3.5 cm; đá ngang trúng bụng ở frame 6.067 s (lún 0.4 cm); 5/5 `expect` đạt.

### 7.3 Tầm đánh đã đo (hông-hông, nhân vật cao mặc định)

| Đòn | Mục tiêu | Tầm trúng | Ghi chú |
|---|---|---|---|
| Đấm thẳng `R_hand` | ngực người đứng thẳng (`stand`) | 0.6–0.7 m | 0.8 m thiếu ~2 cm |
| Đấm thẳng | đầu người đứng thẳng | < 0.6 m | tay ~0.6 m, vai lùi khi thủ thế |
| Đấm thẳng | người đang `guard` | — | tay thủ thế cản trước ngực/đầu: đánh vào `L_hand`/`R_forearm` (bị đỡ) hoặc cho đối phương né |
| Đá ngang `R_foot` | bụng người đang `guard` | ≥ 1.05–1.1 m | gần hơn thì cẳng tay thủ thế cản (SDK báo "chặn đường"). `at` phải ≥ 0.9 s sau khi `approach` xong (xoay hông 0.35 s + đá 0.5 s), sớm hơn thì bước đi ghi đè hướng người và hông bị vặn ngoài giới hạn |
| Đấm trái `L_hand` | bụng người đang `guard` (luồn dưới thế thủ) | ≈ 0.95 m | 0.8–0.9 m bắp tay thủ thế cản; 1.0 m thiếu ~5 cm |
| Đá ngang `R_foot` | bụng người đang thủ thế, người né `evade` | 1.15 m | né trái 0.1 m sớm 0.1 s là đủ 2.5 cm |
| Chém kiếm `sword_slash` | đầu người đứng thẳng | 1.40–1.50 m | 1.55 m lưỡi rơi xuống ngực trước (SDK báo "ngực chặn đường") |
| Chém kiếm | ngực người đứng thẳng | ≈ 1.55 m | gần hơn thì đầu chặn đường (chém dọc chạm đầu trước) |
| Chém kiếm | vai/bắp tay người đang `sword_guard` | 1.40 m | tự xoay người ±8°; bắp tay trái dễ trúng hơn phải (tay kiếm che) |
| Chém kiếm | kiếm đối phương đang `sword_parry` (`part: prop:<i>`) | 1.40–1.60 m | đối phương giơ kiếm sớm 0.1–0.2 s trước `at`; tự xoay người 8–15° |

### 7.4 Bẫy thường gặp

- **Chạm giữa hai frame.** Cung tay đấm có thể quét xuyên tay đỡ ở giữa hai frame, trong khi frame nào cũng hở vài cm: tua sẽ thấy "không chạm" mà va chạm vẫn có. `hit`/`expect` đo cả frame thật lẫn 4 mẫu/frame nên bắt được; đừng tự đo chỉ tại một thời điểm.
- **Đòn gốc lún sâu hơn IK.** Tư thế đòn gốc (vd. đá duỗi hết) đi xa hơn điểm IK; nếu thả IK quá sớm, chân lại lún vào người. `hit` tự tăng `hold` cho tới khi sạch.
- **Lật góc Euler.** Mỗi góc xoay có hai bộ Euler XYZ; IK giờ tự chọn bộ gần tư thế hiện tại nên không còn khớp quay 200° trong một frame. Nếu vẫn thấy `ROTATION_FLIP` sau `reach`, báo lại.
- **Phản ứng quét vào đòn đang giữ.** `hit` tính lúc nạn nhân còn đứng yên. Nếu nạn nhân lùi/ngã quá sớm, tay chân họ vung vào nắm tay/bàn chân đang giữ (đo được: lún 8–9 cm). Cách sửa đã kiểm chứng: cho nạn nhân khựng một nhịp rồi mới phản ứng — lùi sau cú đấm ≈ 0.25 s, ngã sau cú đá ≈ 0.2 s — rồi chạy lại `expect`.
- **Hai người cùng `approach` một lúc thì chồng lên nhau** (`approach` nhắm vào vị trí đối thủ lúc bắt đầu đi). Cho người thứ hai tiến sau khi người thứ nhất dừng (`at` = `end` của lệnh trước).
- **`runCommands` trả project mới:** luôn `p = r.project`.
- **`allowContact` không phải để giấu lỗi:** chỉ khai báo quanh đòn trúng thật; `hit` đã tự khai báo.
- **Góc camera đánh lừa mắt:** nhìn từ sau lưng, nắm tay cách đầu 20 cm trông như trúng. Tin số đo, không tin ảnh chụp.

### 7.5 Đánh kiếm (đã dựng thử, xem cảnh mẫu `canh-danh-kiem`)

Kiếm dài 1 m nên khoảng cách quyết định gần hết:
- **Mũi kiếm thế thủ `sword_guard` vươn ~0.94 m, cao ~1.9 m** (dựng chếch để không chĩa vào mặt đối phương). Tầm chém 1.4–1.6 m. Hai người cùng thủ thế ở 1.4–1.8 m không chạm nhau (khe ≥ 6 cm kể cả lệch ngang 0.2 m).
- **Đỡ kiếm:** cho người đỡ chạy `sword_parry` sao cho kiếm lên trước `at` 0.1–0.2 s, rồi `hit` vào `part: "prop:<i>"` (kiếm của người đỡ). Kiểm bằng `expect` `touch` với `partsA:["prop:<kiếm A>"]`, `partsB:["prop:<kiếm B>"]`.
- **Phản đòn đúng lúc:** người đỡ chém trả khi người kia đang thu kiếm (≈ 1.0 s sau cú đỡ), lúc lưỡi kiếm của người kia còn giơ lên. Phản đòn sớm hơn (0.6 s) thì kiếm người phản đòn nhấc lên va vào kiếm đang đè.
- **Né khi cầm kiếm:** `evade` tự giữ tay kiếm (không bị kéo về thế đấm bốc). Đặt `until` đủ dài (≥ 0.6 s) để bao cả lúc hai bên thu kiếm.
- **Đánh vào người đang thủ kiếm:** tay kiếm của họ che vai phải, nên chém vai trái (`L_upperArm`); SDK tự xoay người vài độ và sau đó tự quay lại đối diện.
- **Đọc lỗi:** "lúc rút kiếm về … xuyên vào …" nghĩa là nhát chém trúng nhưng pha thu kiếm va vào động tác kế tiếp của đối phương: đổi thời điểm động tác đó.

## 8. Bàn giao

Gửi các file sau:
- `project.json`, kèm bản v0.11 nếu người dùng cần;
- bảng nhịp (thời gian, hành động, camera);
- báo cáo `check`, ghi rõ kiểm tra nào đã chạy;
- danh sách hạn chế và các chi tiết người dùng nên chỉnh tay.

Người dùng mở file trên web, bấm Space để xem, chỉnh bằng vòng xoay XYZ, phím P/M hoặc kéo keyframe, bấm K để lưu, rồi xuất JSON và gửi lại cho AI làm tiếp.

## 9. Hạn chế hiện tại

- Không có vật lý và va chạm mesh. Kiểm tra va chạm dùng hình trụ xấp xỉ.
- `run` là chạy vừa (~3,2 m/s), có pha bay ngắn giữa hai bước; mất ~0,35 s mỗi mét, cộng ~0,8 s lấy đà và dừng.
- Kiếm (`equip`) là một capsule dọc lưỡi; đòn kiếm hiện chỉ có chém dọc từ trên xuống (`sword_slash`). Chưa có chém ngang / đâm: muốn trúng ngực/bụng ở tầm gần thì đầu sẽ chặn đường.
- `reach` giải theo cổ tay/cổ chân, chưa theo đầu ngón. `hit` nhắm cổ tay/cổ chân vào tâm bộ phận rồi lùi lại bằng `stop`, nên đòn vào bộ phận rất nhỏ (ngón tay) có thể lệch vài cm.
- `evade` hiện chỉ dùng `dodge` (né ngang). Chưa có né lùi/cúi tự động; muốn đỡ thì dùng `block` + `hit` vào tay đỡ.
- Khung va chạm là các hình trụ bo tròn (capsule) quanh xương, không phải mesh: khe ±1 cm là đúng theo hình trụ.
- `approach` lấy vị trí mục tiêu tại thời điểm bắt đầu đi. Mục tiêu đang di chuyển thì phải đo lại.

RC6: xem releases/RELEASE-1.0-RC6.md và samples/touch.example.json.


## RC21.56 — AI Choreography Director

See B3a in `huong-dan-gpt.md`. `node ams-cli.mjs catalog` provides the runtime director command catalog. A full tested example is `samples/director-cave.commands.json`; run `node ams-cli.mjs build samples/director-cave.commands.json /tmp/fight.json`. The combo command appends sequential unarmed beats; it tries bounded distance corrections, rolls back the entire sequence on failure, and re-measures final impacts. `pin`, `blend`, `repair`, `audit` expose existing solvers to the same JSON importer. These commands are not a physics simulation or automatic correction of all motion warnings. Use `audit` to inspect remaining collisions and keep manual keys protected.
