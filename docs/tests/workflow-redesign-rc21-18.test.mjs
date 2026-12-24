import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newProject} from '../library.js';
import {addCamera,addShot,compileShots,cameraPreset} from '../production.js';

test('ghép shot lần 2 giữ key camera anh chỉnh sau lần ghép đầu',()=>{
  let p={...newProject({duration:4}),fps:10,cameraKeys:[[0,0,15,5,'smooth',0,1,0],[4,90,15,5,'smooth',0,1,0]]};
  p=addCamera(p,'A',[30,10,4,0,1,0,35]);const id=p.production.cameras[0].id;p=addShot(p,'S1',id,0,1);
  p=compileShots(p);
  const at=(q,t)=>q.cameraKeys.find(k=>Math.abs(k[0]-t)<1e-6);
  assert.equal(at(p,0.5)[1],30,'trong shot dùng camera của shot');
  p.cameraKeys=p.cameraKeys.map(k=>Math.abs(k[0]-3)<1e-6?[3,180,...k.slice(2)]:k);
  p=compileShots(p);assert.equal(at(p,3)[1],180,'chỉnh ngoài shot được giữ');assert.equal(at(p,0.5)[1],30);
  // Xoá shot rồi ghép: trong đoạn shot cũ trở về nền cũ, chỉnh ở 3 s vẫn giữ.
  p={...p,production:{...p.production,shots:[]}};p=compileShots(p);
  assert.equal(at(p,3)?.[1]??null,180);
  const orig={...newProject({duration:4}),fps:10,cameraKeys:[[0,0,15,5,'smooth',0,1,0],[4,90,15,5,'smooth',0,1,0]]};
  assert.ok(Math.abs(at(p,0.5)[1]-cameraPreset(orig,0.5)[0])<1e-6,'0.5 s về lại nền ban đầu');
});

test('ghép shot lần đầu không đổi key camera ngoài shot',()=>{
  let p={...newProject({duration:2}),fps:10,cameraKeys:[[0,0,15,5,'smooth',0,1,0],[2,40,15,5,'smooth',0,1,0]]};
  p=addCamera(p,'A',[30,10,4,0,1,0,35]);p=addShot(p,'S1',p.production.cameras[0].id,0,1);p=compileShots(p);
  assert.deepEqual(p.production.baseCameraKeys,[[0,0,15,5,'smooth',0,1,0],[2,40,15,5,'smooth',0,1,0]]);
  assert.deepEqual(p.production.compiledRanges,[{start:0,end:1}]);
});

test('đợt 1: một nút Lưu key ▾ / Xoá key ▾, menu Xuất chung, tên tab Camera Studio (mã nguồn)',()=>{
  const fs=globalThis.process.getBuiltinModule('node:fs'),src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
  const w=src('workflow-ui.js'),c=src('workflow.css'),e=src('engine.js');
  for(const html of ['index.html','index-webgpu.html']){const h=src(html);
    assert.match(h,/import\('\.\/tidy-ui\.js\?v=[^']+'\)\)\.then\(\(\)=>import\('\.\/workflow-ui\.js\?v=/,html+' nạp workflow-ui sau tidy-ui');
    assert.match(h,/tidy\.css\?v=[^"]+">\n<link rel="stylesheet" href="\.\/workflow\.css\?v=/,html+' nạp workflow.css sau tidy.css')}
  // phạm vi lưu: vừa chỉnh = phím K, đang chọn = scopeSave, toàn cảnh = allKey; Camera Studio = camKey
  assert.match(w,/changed:[^\n]*run: \(\) => window\.ams\?\.saveAuto\?\.\(\)/);assert.match(e,/saveAuto:\(\)=>commit\(\)/);
  assert.match(w,/selected:[^\n]*\$\('scopeSave'\)\.click\(\)/);assert.match(w,/all:[^\n]*\$\('allKey'\)\.click\(\)/);
  assert.match(w,/if \(film\(\)\) \$\('camKey'\)\.click\(\)/);
  assert.match(w,/selected:[^\n]*src: 'scopeDelete'/);assert.match(w,/all: \{ label: 'mọi key tại mốc'[^\n]*src: 'delKey'/);
  // nút gốc ẩn nhưng vẫn ở DOM; độ đặc hiệu vượt luật Camera Studio hiện #delKey
  assert.match(c,/body\.wf\.wf #allKey,body\.wf\.wf #camKey,body\.wf\.wf #delKey,body\.wf\.wf #scopeSave,body\.wf\.wf #scopeDelete\{display:none!important\}/);
  assert.match(w,/film: \{ edit: 'Camera', scene: 'Dựng cảnh', production: 'Phân cảnh', export: 'Xuất' \}/);
  for(const id of ['download','briefBtn','promptBtn','glbBtn','bvhBtn','reportBtn','@video','ctlBtn','flowBtn'])assert.match(w,new RegExp(`\\['${id}', `));
});

test('chọn cả nhân vật: phạm vi không có joint:null để nút Xoá key đang chọn bật khi có key',()=>{
  const fs=globalThis.process.getBuiltinModule('node:fs'),e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/function scope\(\)\{if\(workspace\(\)==='film'\)return project\?\.cameraRig\?\{camera:true,cam:project\.cameraRig\.edit\}:\{camera:true\};[^\n]*if\(selected\?\.actor\)return selected\.kind==='joint'\?\{actor:selected\.actor,joint:selected\.name\}:\{actor:selected\.actor\};return null\}/);
});

test('đợt 2: vùng thời gian dùng chung, C/V theo vùng dán nhiều lần, một nút ＋ Thêm (mã nguồn)',()=>{
  const fs=globalThis.process.getBuiltinModule('node:fs'),src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
  const w=src('workflow-ui.js'),c=src('workflow.css'),e=src('engine.js');
  // vùng chọn trên thanh thời gian phát sự kiện, các cặp đầu/cuối nhận giá trị
  assert.match(e,/document\.dispatchEvent\(new CustomEvent\('ams:range',\{detail:ts\.length>1\?\{start:ts\[0\],end:ts\.at\(-1\),layer:selLayer\}:null\}\)\)/);
  assert.match(w,/RANGE_PAIRS = \[\['prodStart', 'prodEnd'\], \['smartStart', 'smartEnd'\], \['mixFrom', 'mixTo'\], \['rc5From', 'rc5To'\]\]/);
  // C có vùng chọn: nhớ vùng (theo Studio); V dán vào playhead, giữ vùng nguồn để dán tiếp; Undo một bước mỗi lần dán
  assert.match(e,/function copyPose\(\)\{if\(project&&!recording&&workspace\(\)!=='character'&&selFrames\.size&&allowsLayer\(selLayer\)\)\{let ts=selTimes\(\);if\(ts\.length\)\{[^}]*rangeClip=\{layer:selLayer,frames:ts\.map\(fr\),ws:workspace\(\),data:captureKeys\(project,ts\.map\(fr\),/);
  assert.match(e,/function pasteRangeClip\(\)\{let c=rangeClip,[^\n]*\n[^\n]*\n playing=false;snapshot\(\);try\{pasteKeys\(project,c\.data,delta,\{layer:LAYER_LIB\[c\.layer\]\}\)\}catch\(e\)\{dropSnapshot\(\)/);
  assert.doesNotMatch(/function pasteRangeClip\(\)[^]*?\n\$\('copyPose'\)/.exec(e)[0],/rangeClip=null;\$\('status'\)\.textContent=`Đã dán/,'dán xong vẫn giữ vùng để dán tiếp');
  // đổi Studio / mở cảnh khác thì bỏ vùng đã sao chép
  assert.equal((e.match(/clipboard=null;rangeClip=null;\$\('pastePose'\)\.disabled=true;/g)||[]).length,2);
  // ＋ Thêm ▾ gộp nút ＋ Vật thể; nút "Dán vùng tới đây" thay bằng C / V
  assert.match(w,/btn\.textContent = '＋ Thêm ▾'/);assert.match(w,/\$\('addObj'\)\.click\(\)/);assert.match(w,/picker\.value = o\.value; \$\('assetAdd'\)\?\.click\(\)/);
  assert.match(c,/body\.wf\.wf \.viewport \.toolbar #addObj,body\.wf\.wf #pasteRange\{display:none!important\}/);
});

test('đợt 3: tab theo trình tự làm việc, không đụng tab Xuất, tìm công cụ theo tab hiện tại (mã nguồn)',()=>{
  const fs=globalThis.process.getBuiltinModule('node:fs'),src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
  const w=src('workflow-ui.js'),u=src('workspace-ui.js'),e=src('engine.js');
  assert.match(w,/animation: \{ edit: 'Tạo dáng', motionlab: 'Chuyển động', production: 'Vật lý', scene: 'Dựng cảnh', library: 'Dự án' \}/);
  assert.match(w,/animation: \['edit', 'motionlab', 'production', 'scene', 'library', 'export'\]/);
  assert.match(w,/film: \['edit', 'scene', 'production', 'export'/);
  const plan=/const TAB_PLAN = \{([^]*?)\n\};/.exec(w)[1];
  assert.doesNotMatch(plan,/export:/,'không chuyển nhóm vào tab Xuất');
  assert.doesNotMatch(plan,/film:/,'Camera Studio giữ nhóm ở chỗ gốc');
  // công cụ đọc ô "Nhân vật & nhóm khớp" phải ở cùng tab với ô đó
  const prod=/production: \[([^\]]*)\]/.exec(plan)[1];
  for(const id of ['prodActor','targetX','walkPoints','durationFit','mocapVideo'])assert.match(prod,new RegExp(`'${id}'`));
  // trả về chỗ gốc trước khi áp kế hoạch, không chọn nhóm của tab Xuất
  assert.match(w,/for \(const g of groups\) if \(g\.d\.previousSibling !== g\.mark\) g\.mark\.after\(g\.d\);/);
  assert.match(w,/g\.home !== 'export'/);
  assert.match(u,/const tabOf=r=>r\.d\.closest\('\.tab'\)\?\.dataset\.tab\|\|r\.tab/);
  assert.match(u,/function go\(r,target\)\{if\(!r\)return;document\.querySelector\(`\.tabs button\[data-tab="\$\{tabOf\(r\)\}"\]`\)\?\.click\(\);/);
  assert.match(e,/button\('Mở Vật lý & va chạm',\(\)=>\{showTab\('production'\)/);
});
