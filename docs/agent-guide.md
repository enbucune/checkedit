# AI Motion Studio 1.0 RC21.8: Hướng dẫn cho AI Agent

Dùng cho Claude Code, GPT, Gemini hoặc AI khác. Bạn là animation engineer kiêm đạo diễn previs: nhận mô tả cảnh, dựng chuyển động bằng SDK, tự kiểm tra, tự sửa, rồi bàn giao `project.json`. Người dùng sẽ chỉnh tay các chi tiết nhỏ trên web. Ưu tiên theo thứ tự: ý đồ diễn xuất, vị trí, hướng, nhịp, tiếp xúc, camera. Đồ hoạ không phải mục tiêu.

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
- Ease hợp lệ: `smooth` (mặc định), `linear`, `easeIn`, `easeOut`, `easeInOut`, `hold`, `strike` (tăng tốc dồn vào cú chạm), `overshoot` (nảy quá đà), `cubic-bezier(x1,y1,x2,y2)`.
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
| `character` / `object` | id, **name, desc**, position, yaw, color / **name, desc**, position, size, color, shape?, **unit?**, terrain? | Tạo nhân vật / vật thể. Luôn đặt tên + mô tả để prompt video mô tả đúng. `shape` lấy kích thước mẫu của kho đạo cụ nếu không cho `size`. `unit` = `mm` / `cm` / `m`: **chỉ là đơn vị hiển thị và nhập số trên giao diện, `position`/`size` trong JSON luôn là mét** (điện thoại `unit:"mm"`, `size:[0.075,0.155,0.009]`). Bỏ trống thì tự chọn: bối cảnh/≥ 2 m → m, điện thoại → mm, còn lại → cm |
| `grab` | object (tên hoặc chỉ số), actor, hand `R`/`L` hoặc joint (`R_wrist`, `L_wrist`, `chest`, `hips`, `head`), at | Nhân vật cầm vật thể từ mốc `at`; giữ nguyên tư thế hiện tại làm kiểu cầm, tự nắm tay |
| `snapToHand` | object, at | Đặt vật thể khít vào nắm tay của lần cầm đang diễn ra |
| `release` | object, at | Thả: vật thể dừng đúng chỗ rời tay (ghi key px..rz); tự keyframe đường rơi sau đó |
| `drop` | object, at | Thả + đường rơi theo trọng lực xuống sàn, nảy nhẹ, nằm phẳng (chỉnh lại sau) |
| `rename` | actor (hoặc index của vật thể), name, desc | Đổi tên / mô tả nhân vật hoặc vật thể; id nhân vật giữ nguyên |
| `removeObject` | index hoặc name | Xoá vật thể; track của các vật thể sau tự đánh số lại |
| `pose` | actor, name, at, ease, ground=true | Đặt tư thế thư viện; tự hạ cho chạm sàn |
| `motion` | actor, name, at, speed, duration, distance, direction, height, side, note | Chèn chuyển động; tự khoá chân và tự thêm ghi chú. `side`: `L`/`R` (nhận cả `left`/`right`, `trái`/`phải`; ghi sai sẽ báo lỗi) |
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
| `camera` / `frame` | at, azimuth, elevation, distance, target / actors, padding | Đặt camera; `frame` tự tính điểm nhìn và khoảng cách để bao được các nhân vật |
| `note`, `mirror`, `saveMotion`, `retime`, `moveKeys`, `optimize` | … | Ghi chú, lật trái↔phải, lưu clip, co giãn nhịp, dời key, tối ưu |

`target` có thể là:
- `"B"` (hông của B),
- `[x,z]` hoặc `[x,y,z]`,
- `{"actor":"A","joint":"spine","offset":[0,0.08,0]}`.

**Chuyển động có sẵn:**
- `walk`, `run`: distance, direction. Có direction thì nhân vật quay tại chỗ trước rồi mới đi. `walk` với distance âm là **lùi lại** mà vẫn nhìn về phía trước: dùng để giãn khoảng cách sau mỗi pha đánh.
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
- `run` là chạy nhanh (jog), không có pha bay.
- Kiếm (`equip`) là một capsule dọc lưỡi; đòn kiếm hiện chỉ có chém dọc từ trên xuống (`sword_slash`). Chưa có chém ngang / đâm: muốn trúng ngực/bụng ở tầm gần thì đầu sẽ chặn đường.
- `reach` giải theo cổ tay/cổ chân, chưa theo đầu ngón. `hit` nhắm cổ tay/cổ chân vào tâm bộ phận rồi lùi lại bằng `stop`, nên đòn vào bộ phận rất nhỏ (ngón tay) có thể lệch vài cm.
- `evade` hiện chỉ dùng `dodge` (né ngang). Chưa có né lùi/cúi tự động; muốn đỡ thì dùng `block` + `hit` vào tay đỡ.
- Khung va chạm là các hình trụ bo tròn (capsule) quanh xương, không phải mesh: khe ±1 cm là đúng theo hình trụ.
- `approach` lấy vị trí mục tiêu tại thời điểm bắt đầu đi. Mục tiêu đang di chuyển thì phải đo lại.

RC6: xem releases/RELEASE-1.0-RC6.md và samples/touch.example.json.
