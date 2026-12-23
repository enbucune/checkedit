// RC21.136 · Chỉnh ở giữa hai keyframe: chỉ khúc giữa hai key đó đổi. Key kế tiếp giữ tư thế, giữ nhịp, đoạn sau nó giữ nguyên hình.
import test from 'node:test';
import assert from 'node:assert/strict';
import {independentEdits} from '../independent-keys.js';
import {sample,keySlope,keyPin,evalPose,fk,validate} from '../core.js';
import {capture,relativePose,writePose} from '../tween.js';
import {mergeSmooth} from '../merge-smooth.js';
import {runCommands,applyPose,extractClip} from '../library.js';
import {removeScopedFrame} from '../editing.js';

const track=(keys,joint='R_shoulder',axis='x')=>({actor:'A',joint,axis,keys});
const proj=(keys,marks=[0,1,2,3])=>({schemaVersion:2,version:'0.3',fps:30,duration:5,characters:[{id:'A',position:[0,0,0],yaw:0}],objects:[],cameraKeys:[],tracks:[track(keys),track(marks.map((t,i)=>[t,i%2?20:-10,'flow']),'head','y')]});
const edit=(p,t,value,ease='flow')=>({...p,tracks:independentEdits(p,t,[{actor:'A',joint:'R_shoulder',axis:'x',value}],ease).tracks});
const at=(p,t)=>sample(p.tracks[0].keys,t),off=(p,q,a,b)=>{let m=0;for(let t=a;t<=b+1e-9;t+=1/60)m=Math.max(m,Math.abs(at(p,t)-at(q,t)));return m};
const speed=(p,t,s)=>s<0?(at(p,t)-at(p,t-1e-5))/1e-5:(at(p,t+1e-5)-at(p,t))/1e-5;
const line=[[0,0,'flow'],[1,-30,'flow'],[2,-60,'flow'],[3,-90,'flow']];

test('liền mạch, đủ key: ngoài hai key kề không đổi, đi qua key sau không khựng, không giật',()=>{
 for(const v of [-80,-20,40]){const p=proj(line),q=edit(p,1.5,v);assert.equal(at(q,1.5),v);assert.ok(off(p,q,0,1)<1e-4&&off(p,q,2,5)<1e-4,`${v}: ${off(p,q,0,1)} ${off(p,q,2,5)}`);for(const t of [1,2]){assert.ok(Math.abs(speed(q,t,-1)-speed(q,t,1))<.1,'nối liền vận tốc');assert.ok(Math.abs(speed(q,t,1)-speed(p,t,1))<.1,'giữ nhịp cũ')}}
});
test('đỉnh đòn đánh vẫn dừng ở key: vận tốc 0 không bị biến thành trôi qua',()=>{const p=proj([[0,0,'flow'],[1,-90,'flow'],[2,0,'flow'],[3,0,'flow']]),q=edit(p,.5,-120);assert.ok(off(p,q,1,5)<1e-6);assert.ok(Math.abs(speed(q,1,1))<.01)});
test('khớp thiếu key ở các mốc kề: tư thế tại mọi mốc đúng, đoạn sau giữ hình, không khựng ở từng mốc',()=>{
 for(const [e,tol] of [['flow',1e-3],['smooth',1e-3],['linear',1e-6],['hold',1e-6],['easeIn',.05],['easeOut',.05],['strike',1.9],['easeInOut',1.9],['cubic-bezier(.2,.8,.3,1)',1.9],['flow(0.6)',1.9],['flow(-0.8)',1.9]]){
  const p=proj([[0,0,e],[3,-90,e]]),q=edit(p,.5,-60);for(const t of [1,2,3])assert.ok(Math.abs(at(p,t)-at(q,t))<1e-4,`${e} tại key ${t}`);assert.ok(off(p,q,1,2.99)<tol,`${e} lệch ${off(p,q,1,2.99)}`);assert.deepEqual(validate(q).errors,[]);
  const r=edit(p,2.5,-20);for(const t of [1,2])assert.ok(Math.abs(at(p,t)-at(r,t))<1e-4,`${e} tại key ${t}`);assert.ok(off(p,r,0,2)<tol,`${e} phía trước lệch ${off(p,r,0,2)}`)}
});
test('chỉnh nhiều lần liên tiếp vẫn không lan ra ngoài; xoá key vừa thêm thì về y như cũ',()=>{
 const p=proj(line);let q=p;for(const [t,v] of [[1.5,-80],[1.5,10],[1.2,-50],[1.8,5]]){q=edit(q,t,v);assert.ok(off(p,q,0,1)<1e-3&&off(p,q,2,5)<1e-3)}
 q=structuredClone(edit(p,1.5,20));removeScopedFrame(q,{actor:'A',joint:'R_shoulder'},1.5);assert.ok(off(p,q,0,5)<1e-3);
});
test('ngẫu nhiên 600 lần: ngoài khúc chỉnh không đổi, tại key đúng tuyệt đối',()=>{let seed=11;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
 for(let r=0;r<200;r++){const T=[0];while(T.length<8)T.push((Math.round(T.at(-1)*30)+6+Math.floor(rnd()*20))/30);let p=proj(T.filter((t,i)=>!i||rnd()>.4).map(t=>[t,(rnd()-.5)*160,'flow']),T);p.duration=9;
  for(let s=0;s<3;s++){const M=[...new Set(p.tracks.flatMap(t=>t.keys.map(k=>Math.round(k[0]*30))))].sort((a,b)=>a-b);let f;do f=1+Math.floor(rnd()*(M.at(-1)-1));while(M.includes(f));const lo=M.filter(m=>m<f).at(-1)/30,hi=M.find(m=>m>f)/30,q=edit(p,f/30,(rnd()-.5)*160);assert.ok(off(p,q,0,lo-1e-6)<.01&&off(p,q,hi+1e-6,8)<.01);p=q}}
});
test('thanh tư thế trung gian không làm lệch tư thế tại key sau',()=>{
 for(const keys of [line,[[0,0,'flow'],[3,-90,'flow']]])for(const v of [1,-1,.4]){const p=proj(keys),q=structuredClone(p),cap=capture(q,'A',.5,{mask:'all'});writePose(q,cap,relativePose(cap,v),'flow');writePose(q,cap,relativePose(cap,v*.7),'flow');assert.ok(off(p,q,1,5)<1e-3,`${keys.length} key, ${v}: ${off(p,q,1,5)}`)}
});
test('cả người: chèn dáng ở giữa thủ → đấm → thủ, mọi khớp từ key sau trở đi đứng nguyên',()=>{
 const p=runCommands({version:'0.3',fps:30,duration:4,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'}]).project;['guard','punch','guard','stand'].forEach((n,i)=>applyPose(p,'A',n,i,{ease:'flow'}));
 const q=structuredClone(p);q.tracks=independentEdits(q,.5,['x','y','z'].flatMap(a=>['R_shoulder','R_elbow','chest','hips','L_hip'].map(joint=>({actor:'A',joint,axis:a,value:25}))),'flow').tracks;
 for(let t=1;t<=4;t+=.05){const a=fk(evalPose(p,'A',t)).pos,b=fk(evalPose(q,'A',t)).pos;for(const j in a)assert.ok(Math.hypot(...a[j].map((v,i)=>v-b[j][i]))<1e-4,j+' @'+t)}
});
test('Gộp & làm mượt bỏ vận tốc ghim; clip lưu ra vẫn đúng hình; dữ liệu cũ không có ghim chạy như trước',()=>{
 const q=structuredClone(edit(proj(line),1.5,20));assert.ok(q.tracks[0].keys.some(keyPin));const clip=extractClip(q,'A',0,3),ks=clip.channels['R_shoulder.x'];for(let t=.2;t<3;t+=.1)assert.ok(Math.abs(sample([[0,0],...ks],t)-at(q,t))<.6,'clip @'+t);
 const m=mergeSmooth(q,{from:0,to:3,even:false});const out=(m.project||m.p||q).tracks.find(t=>t.joint==='R_shoulder');assert.ok(!out.keys.some(keyPin));
 assert.equal(keyPin([0,1,'flow']),null);assert.equal(keyPin([0,1,'flow','x']),null);assert.equal(keySlope(line,1),-30);
});
test('RC21.139 · khớp đứng yên bằng key hold do app đặt: chỉnh ở giữa thì về key sau êm, không nhảy phắt; hold có chủ ý giữ nguyên',()=>{
 for(const keys of [[[0,0,'hold'],[2,0,'hold'],[3,10,'flow']],[[0,0,'hold'],[1,0,'hold'],[2,0,'hold'],[3,10,'flow']]]){const p=proj(keys),q=edit(p,.5,30),next=keys[1][0]===1?1:1;let jump=0;for(let t=.5;t<=3;t+=1/30)jump=Math.max(jump,Math.abs(at(q,t)-at(q,t-1/30)));assert.ok(jump<5,'nhảy '+jump.toFixed(1)+'° trong một khung');assert.ok(off(p,q,next,5)<1e-3)}
 const step=proj([[0,0,'flow'],[1,-20,'flow'],[2,40,'hold'],[3,40,'flow']]),q=edit(step,1.5,10);assert.equal(q.tracks[0].keys.find(k=>k[0]===2)[2],'hold');assert.ok(Math.abs(at(q,1.95)-10)<1e-9);
 // như thao tác thật: thủ → đấm → thủ rồi cúi lưng ở giữa
 const r=runCommands({version:'0.3',fps:30,duration:4,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'}]).project;['guard','punch','guard','crouch'].forEach((n,i)=>applyPose(r,'A',n,i,{ease:'flow'}));r.tracks=independentEdits(r,1.5,[{actor:'A',joint:'spine',axis:'x',value:20},{actor:'A',joint:'chest',axis:'z',value:-12},{actor:'A',joint:'R_wrist',axis:'x',value:35}],'flow').tracks;
 let top=0;for(let t=1/30;t<=4;t+=1/30){const a=evalPose(r,'A',t).rot,b=evalPose(r,'A',t-1/30).rot;for(const j of ['spine','chest','R_wrist'])for(let i=0;i<3;i++)top=Math.max(top,Math.abs((a[j]?.[i]||0)-(b[j]?.[i]||0)))}assert.ok(top<5,'khớp nhảy '+top.toFixed(1)+'°');
});
