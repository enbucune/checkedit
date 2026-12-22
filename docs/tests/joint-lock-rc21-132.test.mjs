// RC21.132 · Khoá khớp = đứng im tuyệt đối từ lúc khoá tới lúc mở, ở mọi thời điểm.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evalPose,evalLocal,fk,activeLocks,lockEnd,migrate,validate} from '../core.js';
import {newProject,scaleRange,moveKeys} from '../library.js';
import {retimeScene} from '../editorial.js';
import {mergeBlock,setPace,setStage} from '../merge-smooth.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),D=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),W=(p,t)=>fk(evalPose(p,'A',t));
let sd=5;const R=(a,b)=>{sd=(sd*16807)%2147483647;return a+(b-a)*sd/2147483647};
const T=(joint,axis,s,lo=-s)=>({actor:'A',joint,axis,keys:[0,1,2,3].map(t=>[t,t?R(lo,s):0,'flow'])});
const dance=()=>({...newProject({duration:3}),fps:30,studio:{footPlant:true},characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],tracks:[T('$root','x',.4),T('$root','z',.5),T('$root','y',.1),T('$root','yaw',40),T('hips','x',15),T('chest','y',25),T('L_shoulder','x',50),T('R_shoulder','x',50),T('L_hip','x',25),T('R_hip','x',25),T('L_knee','x',50,0)]});
const lock=(p,from,...js)=>{const w=W(p,from);return {...p,studio:{...p.studio,locks:js.map(joint=>({actor:'A',joint,from,to:null,pos:w.pos[joint],rot:[[from,w.q[joint]]]}))}}};
const still=(p,ref,js,t0,t1,tol=2e-5)=>{for(let t=t0;t<=t1+1e-9;t+=1/60){const w=W(p,t);for(const j of js)assert.ok(D(w.pos[j],ref.pos[j])<tol,`${j} xê ${D(w.pos[j],ref.pos[j])*1000}mm tại ${t.toFixed(2)}s`)}};

test('mọi loại khớp: khoá rồi thì đứng im ở mọi frame dù thân, tay, chân đều đang chuyển động',()=>{
  for(const j of ['L_ankle','R_wrist','hips','L_knee','R_elbow','head','chest','L_toe2_1','R_finger1_2'])for(let k=0;k<6;k++){const p=dance(),w=W(p,.4),q=lock(p,.4,j);still(q,w,[j],.4,3);
    if(!/knee|elbow|toe|finger/.test(j)){const a=W(q,2.2).q[j];assert.ok(Math.abs(a.reduce((s,v,i)=>s+v*w.q[j][i],0))>.999999,'hướng cũng giữ '+j)}assert.ok(D(W(q,.2).pos[j],W(p,.2).pos[j])<1e-9,'trước lúc khoá không đổi')}
});

test('khoá nhiều khớp cùng lúc: hai chân + một tay',()=>{
  for(let k=0;k<6;k++){const p=dance();p.tracks.forEach(t=>t.keys.forEach(x=>x[1]*=.5));const js=['L_ankle','R_ankle','R_wrist'],w=W(p,0);still(lock(p,0,...js),w,js,0,3,1e-3)}
});

test('gộp, chỉnh nhanh chậm, đổi độ dài, đổi tốc độ cảnh, dời key: khoá vẫn đúng chỗ và đi theo giờ',()=>{
  const p=lock(dance(),0,'L_ankle'),w=W(p,0);p.studio.locks[0].to=null;let q=structuredClone(p);mergeBlock(q);still(q,w,['L_ankle'],0,3);setPace(q,{a:30,b:60,s:.8});still(q,w,['L_ankle'],0,3);
  const t=structuredClone(p);t.studio.locks[0].from=1;t.studio.locks[0].to=2;setStage(t,{a:0,b:30,n:60});assert.deepEqual([t.studio.locks[0].from,t.studio.locks[0].to],[2,3]);
  const r=retimeScene({...p,studio:{...p.studio,locks:[{...p.studio.locks[0],from:1,to:2}]}},2);assert.deepEqual([r.studio.locks[0].from,r.studio.locks[0].to],[.5,1]);assert.equal(retimeScene(p,2).studio.locks[0].to,null);
  const m=structuredClone(p);m.studio.locks[0].from=1;moveKeys(m,[30],.5,{layer:'motion'});assert.equal(m.studio.locks[0].from,1.5);
  const c=structuredClone(p);scaleRange(c,0,1,2,{layer:'camera'});assert.equal(c.studio.locks[0].from,0);
});

test('mở khoá: tới key đó vẫn im, sau đó đi tự do; dời khớp ngay tại key mở khoá thì khoá thôi từ key trước',()=>{
  const p=lock(dance(),0,'L_ankle'),w=W(p,0);p.studio.locks[0].to=2;const l=p.studio.locks[0];
  // key ở 2 s lưu đúng dáng đang khoá
  const shown=evalPose(p,'A',1),bake=(q,t)=>{const s=evalPose({...p,studio:{...p.studio,locks:[{...l,to:null}]}},'A',t);for(const [j,r] of Object.entries(s.rot))for(let i=0;i<3;i++){let tr=q.tracks.find(x=>x.joint===j&&x.axis==='xyz'[i]);if(!tr){if(Math.abs(r[i])<1e-9)continue;tr={actor:'A',joint:j,axis:'xyz'[i],keys:[0,1,2,3].map(k=>[k,0,'flow'])};q.tracks.push(tr)}tr.keys.find(k=>k[0]===t)[1]=r[i]}for(let i=0;i<3;i++)q.tracks.find(x=>x.joint==='$root'&&x.axis==='xyz'[i]).keys.find(k=>k[0]===t)[1]=s.pos[i]};
  assert.ok(shown);bake(p,1);bake(p,2);assert.equal(lockEnd(p,l),2);still(p,w,['L_ankle'],0,2);assert.equal(activeLocks(p,'A',2.5).length,0);
  const moved=structuredClone(p),hip=moved.tracks.find(t=>t.joint==='L_hip'&&t.axis==='x').keys.find(k=>k[0]===2);hip[1]-=40;assert.equal(lockEnd(moved,moved.studio.locks[0]),1);still(moved,w,['L_ankle'],0,1);assert.ok(D(W(moved,2).pos.L_ankle,w.pos.L_ankle)>.1);
});

test('dữ liệu khoá hỏng không làm vỡ cảnh; cảnh không khoá thì y như cũ',()=>{
  const p=dance(),a=W(p,1.3);for(const bad of [null,3,[null,{},{actor:'A',joint:'L_ankle'},{actor:'A',joint:'khong_co',from:0,to:null,pos:[0,0,0]},{actor:'Z',joint:'L_ankle',from:0,to:null,pos:[0,0,0]}]])assert.deepEqual(W({...p,studio:{...p.studio,locks:bad}},1.3).pos,a.pos);
  assert.deepEqual(validate(lock(p,0,'L_ankle')).errors,[]);assert.ok(migrate(JSON.parse(JSON.stringify(lock(p,0,'L_ankle')))).studio.locks.length);
});

test('mã nguồn: tua và phát không mở khoá, chỉ mở khi bấm; khung 3D áp khoá sau cùng',()=>{
  const e=src('engine.js');assert.match(e,/bodyCollide\(project,a\.spec\.id,t,local\),lockHold\(project,a\.spec\.id,t,local\)/);assert.match(e,/function clearPins\(\)\{let n=0;for\(let \[k,p\] of \[\.\.\.pins\]\)if\(!p\.lock\)/);assert.match(e,/e\.shiftKey\?unlockAll\(\):togglePinSelected\(\)/);
  for(const f of ['index.html','index-webgpu.html'])assert.match(src(f),/Khoá có hiệu lực từ mốc đang đứng cho tới khi mở khoá/);
});
