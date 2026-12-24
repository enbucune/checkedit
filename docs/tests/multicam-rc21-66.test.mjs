// RC21.66 · Nhiều camera: mỗi cam có key riêng, key bật / tắt chuyển cam, hộp camera không lọt vào video.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flatCameraKeys,liveCamAt,rigCams,flattenCameraRig,validate} from '../core.js';
import {cameraAt} from '../exporters.js';
import {makeAiBrief,newProject} from '../library.js';
import {retimeScene} from '../editorial.js';

const here=new URL('../',import.meta.url);
const rigProject=()=>{let p=newProject({fps:30,duration:6});p.cameraKeys=[[0,0,15,5,'smooth',0,1,0,31.26],[4,40,15,5,'smooth',0,1,0,31.26]];
 p.cameraRig={cams:[{id:'cam1',name:'Cam 1',keys:[]},{id:'cam2',name:'Cam 2',keys:[[0,-90,5,4,'smooth',0,1,0,50]]}],cuts:[[0,'cam1'],[2,'cam2'],[4,'cam1']],edit:'cam1'};return p};

test('cam đang BẬT theo key chuyển cam', () => {
  let p=rigProject();
  assert.equal(liveCamAt(p,1),'cam1');assert.equal(liveCamAt(p,2),'cam2');assert.equal(liveCamAt(p,3.9),'cam2');assert.equal(liveCamAt(p,5),'cam1');
  assert.equal(rigCams(p)[0].keys,p.cameraKeys,'cam đang sửa lấy key từ cameraKeys');
});

test('bản dựng: cắt cứng tại key chuyển cam, trong đoạn chạy key riêng của cam', () => {
  let p=rigProject(),f=flatCameraKeys(p),az=t=>cameraAt(p,t).state[0];
  assert.ok(f.every((k,i)=>!i||k[0]>f[i-1][0]),'key tăng dần');
  assert.ok(Math.abs(az(1)-cameraAt({...p,cameraRig:undefined},1).state[0])<1e-6,'0–2 s: chuyển động của Cam 1');
  assert.equal(Math.round(az(2)),-90);assert.equal(Math.round(az(3.5)),-90);
  assert.equal(cameraAt(p,3).lens,50);
  assert.ok(Math.abs(az(5)-cameraAt({...p,cameraRig:undefined},5).state[0])<1e-6,'từ 4 s về lại Cam 1');
  assert.ok(az(1.99)>5,'ngay trước key chuyển vẫn là Cam 1');
});

test('xuất AI / retime / project vẫn hợp lệ với nhiều cam', () => {
  let p=rigProject();
  assert.equal(validate(p).errors.length,0);
  let q=flattenCameraRig(p);assert.equal(q.cameraRig,undefined);assert.equal(validate(q).errors.length,0);
  assert.ok(!JSON.stringify(makeAiBrief(p)).includes('cameraRig'));
  let r=retimeScene(p,2);assert.deepEqual(r.cameraRig.cuts.map(c=>c[0]),[0,1,2]);assert.equal(r.cameraRig.cams[1].keys[0][0],0);
});

test('một cam: giữ nguyên cameraKeys', () => {
  let p=rigProject();p.cameraRig.cams.pop();p.cameraRig.cuts=[];
  assert.deepEqual(flatCameraKeys(p),p.cameraKeys);
});

test('giao diện: bảng Nhiều camera, mục Chuyển cam, hộp camera tắt khi quay', () => {
  let ui=readFileSync(new URL('cam-ui.js',here),'utf8'),e=readFileSync(new URL('engine.js',here),'utf8'),ws=readFileSync(new URL('workspaces.js',here),'utf8');
  assert.match(ui,/camRigCard/);assert.match(ui,/cuLane/);assert.match(ui,/cuStrip/);assert.ok(!/'TẮT'/.test(ui),'không còn nút ghi TẮT mà bấm vào lại là bật');
  assert.match(ws,/filmIds=\['camRigCard'/);
  assert.match(ui,/E\(\)\.keyCam\(c\.id\)/);assert.match(e,/keyCam\(id\)\{/,'nút Ghi key của từng cam');
  assert.match(e,/scopes=rg\?rg\.cams\.map\(c=>\(\{camera:true,cam:c\.id\}\)\)/,'mỗi cam một hàng key riêng');
  assert.match(readFileSync(new URL('workspaces.css',here),'utf8'),/body\[data-workspace=film\]:not\(\.multicam\) #scopeLanes/);
  assert.match(e,/updateActiveMarker\(\);applySegHi\(\);camBoxes\.visible=false\}/,'hộp camera tắt ngay sau khi vẽ màn hình');
  assert.match(e,/cameraRig&&workspace\(\)==='film'&&!recording&&!exporting\?rigCams/,'chỉ Camera Studio, không hiện khi ghi / xuất video');
});

test('đoạn giữa 2 key đang chỉnh độ mượt: 2 key sáng lên trên timeline', () => {
  let e=readFileSync(new URL('engine.js',here),'utf8'),c=readFileSync(new URL('workflow.css',here),'utf8');
  assert.match(e,/segSig=sig;seg=s;segHi=s;/);assert.match(e,/function applySegHi\(\)/);assert.match(e,/updateActiveMarker\(\);applySegHi\(\);/);
  assert.match(c,/\.dot\.segEnd\{/);assert.match(c,/#dots>\.segBand\{/);
});

test('khớp bị khoá: chấm đỏ nhỏ, luôn vẽ trên cùng', () => {
  let e=readFileSync(new URL('engine.js',here),'utf8');
  assert.match(e,/pinGeo=new T\.SphereGeometry\(\.022,/);assert.match(e,/color:0xff1f1f,depthTest:false/);assert.match(e,/marker\.renderOrder=1001/);
});

test('Animation: xoay khung nhìn lúc đang phát không dừng timeline', () => {
  let e=readFileSync(new URL('engine.js',here),'utf8');
  assert.doesNotMatch(e,/if\(shotView\|\|mode!=='camera'\)playing=false;/);
  assert.match(e,/if\(shotView\)playing=false;[^\n]*:pick\(e\);if\(s\)\{playing=false;/);
});

test('Animation: bỏ nhóm trục X Y Z và Xoay quanh / Kéo / Bay trên thanh công cụ', () => {
  let c=readFileSync(new URL('workflow.css',here),'utf8');
  assert.match(c,/body\[data-workspace=animation\] #axisSeg,body\[data-workspace=animation\] #camSeg\{display:none!important\}/);
});

test('IK: chỉ bắt chấm IK đang hiện, chấm trước thắng, rê chuột sáng chấm, trượt không chọn tường', () => {
  let e=readFileSync(new URL('engine.js',here),'utf8');
  assert.match(e,/function ikPick\(e\)/);assert.match(e,/let s=mode==='ik'\?\(ikPick\(e\)\?\.sel\|\|null\)/);
  assert.match(e,/Math\.abs\(d-best\.d\)<=4&&v\.z<best\.z/,'2 chấm chồng nhau: chấm nằm trước thắng');
  assert.match(e,/hov=!drag&&ikHover===/);assert.match(e,/opacity:sel\?1:dim\?\.35:\.92/,'tay / chân phía sau mờ đi');
});
