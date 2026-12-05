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
  assert.match(e,/function copyPose\(\)\{if\(project&&!recording&&workspace\(\)==='film'\)\{[^}]*camClip=\[\.\.\.\(camDraft\|\|cameraState\(\)\)\]/);
  assert.match(e,/function pastePose\(\)\{if\(project&&!recording&&workspace\(\)==='film'\)\{[^]*?camDraft=camClip\.slice\(\);commit\('c'\)/);
  const block=/mode==='film'&&\[([^\]]*)\]/.exec(w)[1];
  assert.doesNotMatch(block,/'KeyC'|'KeyV'/,'Camera Studio không chặn phím C / V nữa');
  assert.match(block,/'KeyO'/);
});

test('Timeline chi tiết: copy một lần, dán được nhiều lần (mã nguồn)',()=>{
  const e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/apply\(q,'Đã dán các key vào track gốc'\);copy\.revision=revision/);
});
