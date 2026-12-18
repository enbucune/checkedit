// RC21.62 · Giao diện dễ dùng đợt 1: thanh "Đang chỉnh", bước frame, Lặp nhịp này, tên nút rõ nghĩa, nút GPT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const here=new URL('../',import.meta.url),src=f=>readFileSync(new URL(f,here),'utf8');

test('edit-ui.js nạp sau workflow-ui ở cả hai bản HTML', () => {
  for(let f of ['index.html','index-webgpu.html']){let h=src(f);
    assert.match(h,/import\('\.\/workflow-ui\.js\?v=[^']+'\)\)\.then\(\(\)=>import\('\.\/edit-ui\.js\?v=/,f);
    assert.match(h,/"\.\/edit-ui\.js":"\.\/edit-ui\.js\?v=/,f)}
});

test('engine có cầu nối getter sống + vòng lặp nhịp trong vòng phát', () => {
  let e=src('engine.js');
  assert.match(e,/__amsEdit=Object\.defineProperties\(globalThis\.__amsEdit\|\|\{\},Object\.getOwnPropertyDescriptors\(/,'getter phải sống, không chép giá trị');
  assert.match(e,/if\(!recording&&loopWin&&\(time>=loopWin\[1\]\|\|time<loopWin\[0\]-1e-6\)\)time=loopWin\[0\]/);
  assert.match(e,/setTool:m=>\{setTool\(m\);syncToolbar\(\)/);
});

test('edit-ui: tự đổi chế độ, nút frame, lặp nhịp, ghi key, GPT', () => {
  let u=src('edit-ui.js');
  for(let id of ['editBar','framePrev','frameNext','beatLoop'])assert.ok(u.includes(`'${id}'`),id);assert.ok(!u.includes('gptBtn'),'RC21.68 bỏ nút GPT dựng cảnh');
  assert.match(src('edit-mode.js'),/\/\^\(wrist\|ankle\)\$\/\.test\(k\)\) return 'ik'/);assert.match(u,/import \{wantMode, kindOf\} from '\.\/edit-mode\.js'/);
  assert.doesNotMatch(u,/picker/,'đã bỏ bảng nút khớp: chọn khớp trực tiếp trên nhân vật');
  assert.match(src('engine.js'),/function zoomAtCursor\(state,e,dy\)/);
  assert.match(u,/📂 Mở project/);assert.match(u,/⬇ Tải project/);
  assert.match(src('workflow-ui.js'),/◆ Ghi key · /);
});

test('RC21.63 · Character Studio: zoom theo con trỏ, panel phải không tràn chữ', () => {
  assert.match(src('workspaces.js'),/controls\.zoomToCursor=true/);
  assert.doesNotMatch(src('workspaces.js'),/__dbgLib/);
  let c=src('workspaces.css');
  assert.match(c,/\.accAdd\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(c,/#characterStudio\{display:grid;grid-template-columns:220px minmax\(0,1fr\) clamp\(300px,25vw,380px\)/);
});

test('RC21.64 · timeline không chèn hàng riêng cho khớp đang chọn', () => {
  let e=src('engine.js');
  assert.doesNotMatch(e,/scopes\.splice\(i\+1,0,sc\)/);
  assert.match(e,/\(!!sc\?\.joint&&sc\.actor===item\.actor\)/,'chọn khớp thì sáng hàng nhân vật');
});

test('RC21.64 · timeline chỉ hiện hàng của nhân vật / vật thể đang chọn', () => {
  let e=src('engine.js');
  assert.match(e,/scopes=sc\?\.actor\?scopes\.filter\(x=>x\.actor===sc\.actor\):\[\]/);
  assert.match(e,/Bấm vào nhân vật hoặc vật thể để xem keyframe của nó/);
});

test('RC21.65 · Khoá bộ phận chỉ 1 nút, ẩn mục Nội suy', () => {
  let c=src('workflow.css');
  assert.match(c,/#pinRows,#pinCard \.hint,#independentDetach\{display:none!important\}/);
  assert.match(c,/#ease/);
  assert.match(src('index.html'),/id="pinSelBtn2"/);
});

test('RC21.65 · Đoạn giữa 2 keyframe (nhanh/chậm) nằm ở tab Tạo dáng, dưới nhóm Khớp', () => {
  let w=src('workflow-ui.js');
  assert.match(w,/edit: \['segCard', 'poseSel'\]/);
  assert.doesNotMatch(w,/motionlab: \['segCard'/);
});

test('RC21.65 · tab Tạo dáng chỉ còn Khớp, Đoạn giữa 2 key, Bàn tay, Khoá', () => {
  let c=src('workflow.css');
  for(let id of ['rc5PrecisionCard','fullIK','gizmoOn','ctTouch','poseSel'])assert.ok(c.includes(':has(#'+id+')'),id);
});

test('RC21.65 · Đoạn giữa 2 key: ẩn bảng kiểu, giữ đường cong + Nhanh/Chậm hơn', () => {
  assert.match(src('workflow.css'),/#segEases,#animeSource\{display:none!important\}/);
  assert.match(src('index.html'),/Kéo 2 chấm đỏ: dốc là nhanh/);
});

test('RC21.65 · Bàn tay + Khoá + Reset lên thanh công cụ, ẩn 2 nhóm ở panel', () => {
  let u=src('edit-ui.js');
  for(let s of ["id: 'quickPin'","'✋ Bàn tay ▾'","'↺ Reset ▾'","'independentResetLimb'","'clearPins'"])assert.ok(u.includes(s),s);
  assert.match(u,/:has\(#handCard\),:has\(#pinCard\)/);
});

test('RC21.65 · thanh Đang chỉnh chỉ còn báo chưa ghi; bộ lọc bỏ emoji giữ ▶ ◀ ✖ ⚠ ✔', () => {
  let u=src('edit-ui.js');
  assert.match(u,/id: 'editBar', hidden: true \}, \[unsaved\]/);
  assert.doesNotMatch(u,/Tự đổi chế độ'\]/);
  assert.match(u,/KEEP = new Set\(\['▶', '◀', '✖', '⚠', '✔'\]\)/);
  assert.match(u,/#toolSeg \[data-tool\]/,'chọn tay ở thanh công cụ được nhớ');
});
