import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newProject,scaleRange} from '../library.js';
// Kiểu key cắt cảnh của cảnh mẫu: key "linear" ở x.98s rồi key "hold" ở (x+1)s.
const cams=()=>[[0,0,10,4,'hold',0,1,0],[0.98,10,10,4,'linear',0,1,0],[1,40,10,4,'hold',0,1,0],[1.98,50,10,4,'linear',0,1,0],[2,90,10,4,'hold',0,1,0],[3,95,10,4,'linear',0,1,0]];
const scene=fps=>({...newProject({duration:3}),fps,tracks:[],cameraKeys:cams()});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);

test('giãn đoạn camera: key trước đoạn giữ nguyên, key sau dời đúng một lượng',()=>{
  const p=scene(30);scaleRange(p,2,3,1.25,{layer:'camera'});
  const t=p.cameraKeys.map(k=>k[0]);
  assert.deepEqual(t.slice(0,5),[0,0.98,1,1.98,2],'key trước đoạn không bị làm tròn về lưới frame');
  near(t[5],3+Math.round(30*.25)/30);assert.equal(p.duration,4);
});

test('24fps: key cắt cảnh x.98s cùng frame với x+1s không bị xoá khi chỉnh đoạn khác',()=>{
  const p=scene(24),before=p.cameraKeys.length;scaleRange(p,2,3,0.8,{layer:'camera'});
  assert.equal(p.cameraKeys.length,before);
  const t=p.cameraKeys.map(k=>k[0]);assert.deepEqual(t.slice(0,5),[0,0.98,1,1.98,2]);
  near(t[5],2+Math.round(24*.8)/24);
  // Chỉnh chính đoạn có key cắt: hai đầu đoạn đi theo, key sau dời đúng shift.
  const q=scene(24);scaleRange(q,1,1.98,2,{layer:'camera'});
  const u=q.cameraKeys.map(k=>k[0]),sh=Math.round((Math.round(1.98*24)-24)*1)/24;
  assert.deepEqual(u.slice(0,3),[0,0.98,1]);near(u[3],1.98+sh);near(u[4],2+sh);near(u[5],3+sh);
});

test('key nằm trong đoạn vẫn giãn theo tỉ lệ và gộp khi nén trùng frame',()=>{
  const p={...newProject({duration:4}),fps:30,tracks:[],cameraKeys:[[0,0,10,4,'smooth',0,1,0],[1,1,10,4,'smooth',0,1,0],[1+1/30,2,10,4,'smooth',0,1,0],[2,3,10,4,'smooth',0,1,0]]};
  scaleRange(p,1,2,2,{layer:'camera'});near(p.cameraKeys[2][0],1+2/30);near(p.cameraKeys[3][0],3);
  scaleRange(p,1,3,1/30,{layer:'camera'});assert.ok(p.cameraKeys.every((k,i,a)=>!i||Math.round(k[0]*30)>Math.round(a[i-1][0]*30)),'không còn 2 key chung một frame');
});

test('Camera Studio: C/V sao chép và dán góc máy thành key camera (mã nguồn)',()=>{
  const e=readFileSync(new URL('../engine.js',import.meta.url),'utf8'),w=readFileSync(new URL('../workspaces.js',import.meta.url),'utf8');
  // RC21.18 đợt 2: có vùng chọn trên timeline thì C / V làm việc với cả vùng, không thì góc máy như cũ
  assert.match(e,/function copyPose\(\)\{[^\n]*?rangeClip=null;[^\n]*?if\(project&&!recording&&workspace\(\)==='film'\)\{[^}]*camClip=\[\.\.\.\(camDraft\|\|cameraState\(\)\)\]/);
  assert.match(e,/function pastePose\(\)\{if\(rangeClip&&[^\n]*?if\(project&&!recording&&workspace\(\)==='film'\)\{[^]*?camDraft=camClip\.slice\(\);commit\('c'\)/);
  const block=/mode==='film'&&\[([^\]]*)\]/.exec(w)[1];
  assert.doesNotMatch(block,/'KeyC'|'KeyV'/,'Camera Studio không chặn phím C / V nữa');
  assert.match(block,/'KeyO'/);
});

test('Timeline chi tiết: copy một lần, dán được nhiều lần (mã nguồn)',()=>{
  const e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/apply\(q,'Đã dán các key vào track gốc'\);copy\.revision=revision/);
});

test('giãn đoạn chuyển động: ghim, tiếp xúc dự kiến, khoá key đi theo key',()=>{
  const p={...newProject({duration:6}),fps:30,characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],
    tracks:[{actor:'A',joint:'$root',axis:'x',keys:[[0,0],[1,0.5],[2,1],[4,2]]}],
    intendedContacts:[{from:3,to:3.5,actors:['A']},{from:0.2,to:0.5}],
    livePins:[{actor:'A',joint:'L_ankle',from:3,to:5.8,target:[0,0,0],fade:0.1}],
    studio:{manualLocks:[{actor:'A',frame:120},{actor:'A',frame:15}]}};
  scaleRange(p,1,2,2,{layer:'motion'});
  assert.deepEqual(p.tracks[0].keys.map(k=>k[0]),[0,1,3,5]);
  assert.deepEqual(p.intendedContacts.map(c=>[c.from,c.to]),[[4,4.5],[0.2,0.5]]);
  assert.deepEqual(p.livePins.map(c=>[c.from,c.to]),[[4,6.8]]);
  assert.deepEqual(p.studio.manualLocks.map(l=>l.frame).sort((a,b)=>a-b),[15,150],'khoá đi theo key 4 s → 5 s');
  assert.equal(p.duration,7,'thời lượng mở rộng đủ chứa ghim');
  // Lớp camera không đụng dữ liệu chuyển động.
  const q={...p,cameraKeys:[[0,0,10,4,'smooth',0,1,0],[3,0,10,4,'smooth',0,1,0]]},before=JSON.stringify([q.livePins,q.intendedContacts,q.studio]);
  scaleRange(q,0,3,2,{layer:'camera'});assert.equal(JSON.stringify([q.livePins,q.intendedContacts,q.studio]),before);
});

test('kéo key trên timeline: khoá đi theo key, không đè lên key đang khoá',async()=>{
  const {moveKeys}=await import('../library.js');
  const mk=()=>({...newProject({duration:6}),fps:30,characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],
    tracks:[{actor:'A',joint:'$root',axis:'x',keys:[[0,0],[1,1],[2,2],[3,3]]}],studio:{manualLocks:[{actor:'A',frame:60}]}});
  let p=mk();moveKeys(p,[60],0.5,{layer:'motion'});
  assert.deepEqual(p.tracks[0].keys.map(k=>k[0]),[0,1,2.5,3]);assert.deepEqual(p.studio.manualLocks,[{actor:'A',frame:75}]);
  p=mk();const before=JSON.stringify(p);
  assert.throws(()=>moveKeys(p,[30],1,{layer:'motion'}),/bảo vệ/);assert.equal(JSON.stringify(p),before,'không đổi gì khi bị chặn');
  assert.throws(()=>moveKeys(p,[30],1,{copy:true,layer:'motion'}),/bảo vệ/);
  p=mk();moveKeys(p,[30],1.5,{copy:true,layer:'motion'});assert.deepEqual(p.studio.manualLocks,[{actor:'A',frame:60}],'sao chép không dời khoá');
  const e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/snapshot\(\);try\{moveKeys\(project,d\.frames[^}]*\}\)\}catch\(e\)\{dropSnapshot\(\)/);
});
