// RC21.134 · Dáng đi / chạy tự nhiên (gait.js): công thức khớp bản gốc, bước thật không trượt, dừng đúng chỗ, giờ giấc như cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {steadyPose,planGait,gaitPose} from '../gait.js';
import {evalPose,evalLocal,fk,checkMotion,validate,actorTracks,Q} from '../core.js';
import {runCommands} from '../library.js';

const ref=JSON.parse(fs.readFileSync(new URL('./gait-reference.json',import.meta.url),'utf8'));
const go=(more,{pose,char={},fps=30}={})=>{const r=runCommands({version:'0.3',fps,duration:9,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A',...char},...(pose?[{op:'pose',actor:'A',name:pose,at:0}]:[]),...more]);for(const x of r.results)assert.equal(x.ok,true,x.op+': '+x.error);return {p:r.project,end:r.results.at(-1).end}};
const walk=(o={},opt)=>go([{op:'motion',actor:'A',name:'walk',at:.4,distance:4,...o}],opt),run=(o,opt)=>walk({name:'run',distance:6,...o},opt);
const range=a=>Math.max(...a)-Math.min(...a),times=(a,b,n=200)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const clean=(p,msg)=>{assert.equal(validate(p).errors.length,0,msg);assert.deepEqual(checkMotion(p).filter(i=>i.severity!=='info').map(i=>`${i.code} ${i.joint} @${i.from}`),[],msg)};

test('công thức dáng đi / chạy khớp bản gốc gait-motion-lab',()=>{
 for(const {w,rows} of ref.cycles)for(const r of rows){const q=steadyPose(w,r.t);r.root.forEach((v,i)=>assert.ok(Math.abs(v-q.root[i])<1e-7,`${w.code} hông @${r.t}`));for(const k in r.world)r.world[k].forEach((v,i)=>assert.ok(Math.abs(v-q.world[k].flat()[i])<1e-7,`${w.code} ${k} @${r.t}`))}
});
test('kế hoạch bước: chỗ tì của bàn chân không trượt, không xuyên sàn, dừng đúng đích',()=>{
 const rig={l1:43.92,l2:44.08,hipX:8.12,hipY:-6.68,hipZ:-1.58,hipsY:103.36,hipsZ:2.06,foot:{a:8.68,ball:10.6,tip:9.18,heel:4.6}},st={L:{x:8.12,z:0},R:{x:-8.12,z:0}};
 for(const isRun of [false,true])for(const d of [50,90,170,420]){const g=planGait({distance:d,run:isRun,rig,start:st,end:st});let prev=null;
  for(let t=0;t<=g.tEnd;t+=.004){const p=gaitPose(g,t),now=p.legs.map(l=>{const R=p.world['foot.'+l.k],at=v=>R.map((r,i)=>l.ankle[i]+r[0]*v[0]+r[1]*v[1]+r[2]*v[2]);return {on:l.planted,pts:[at([0,-8.68,-4.6]),at([0,-8.68,10.6])]}});
   now.forEach((q,s)=>q.pts.forEach((x,i)=>{assert.ok(x[1]>-.01,`xuyên sàn ${d} @${t}`);const o=prev?.[s];if(o?.on&&q.on&&x[1]<1e-4&&o.pts[i][1]<1e-4)assert.ok(Math.hypot(x[0]-o.pts[i][0],x[2]-o.pts[i][2])<.005,`trượt ${d} @${t}`)}));prev=now}
  assert.ok(Math.abs(gaitPose(g,g.tEnd).root[2]-d)<1e-6)}
});
test('đi bộ: hông, ngực, khuỷu, ngón chân đều chuyển động; gối chân trụ duỗi gần thẳng',()=>{
 const {p}=walk(),L=times(1.6,2.9).map(t=>evalPose(p,'A',t)),r=(j,i)=>range(L.map(l=>(l.rot[j]||[0,0,0])[i]));
 assert.ok(r('hips',1)>6,'hông xoay');assert.ok(r('chest',1)>6,'ngực vặn');assert.ok(r('L_elbow',0)>8,'khuỷu');assert.ok(r('L_toe2_0',0)>15,'ngón chân');
 const knee=L.map(l=>l.rot.L_knee[0]);assert.ok(Math.min(...knee)<8&&Math.max(...knee)>50,`gối ${Math.min(...knee)}..${Math.max(...knee)}`);
 // ngực vặn ngược chiều hông
 const h=L.map(l=>l.rot.hips[1]),c=L.map(l=>l.rot.hips[1]+l.rot.spine[1]+l.rot.chest[1]);let dot=0;h.forEach((v,i)=>dot+=v*c[i]);assert.ok(dot<0,'ngực và hông ngược pha');clean(p);
});
test('chạy: có lúc hai chân cùng rời đất, không cảnh báo',()=>{
 const {p,end}=run(),fly=times(.4,end,600).filter(t=>{const w=fk(evalPose(p,'A',t)).pos;return ['L','R'].every(s=>w[s+'_ankle'][1]>.1&&w[s+'_toe2_0'][1]>.012)}).length/600;
 assert.ok(fly>.08,`bay ${(fly*100).toFixed(0)}%`);clean(p);
});
test('đi bộ xong: cùng thời điểm, cùng tư thế như cách cũ (đòn hẹn giờ không lệch)',()=>{
 for(const pose of ['stand','guard','sword_ready'])for(const d of [.6,1.5,3]){const a=walk({distance:d,style:'simple'},{pose}),b=walk({distance:d},{pose});assert.ok(Math.abs(a.end-b.end)<.034,`${pose} ${d}: ${a.end} / ${b.end}`);
  const A=fk(evalPose(a.p,'A',8)).pos,B=fk(evalPose(b.p,'A',8)).pos;for(const j in A)assert.ok(Math.hypot(...A[j].map((v,i)=>v-B[j][i]))<.002,`${pose} ${d} ${j}`)}
});
test('mọi cỡ người, tỷ lệ cơ thể, tốc độ khung hình và thế bắt đầu đều sạch, đi đúng quãng',()=>{
 for(const [o,opt] of [[{},{char:{bodyScale:.5}}],[{distance:6},{char:{bodyScale:2}}],[{},{char:{bodyProportions:{leg:1.15,foot:1.2}}}],[{},{fps:24}],[{},{fps:60}],[{},{pose:'crouch'}],[{},{pose:'guard'}],[{duration:6},{}]])for(const f of [walk,run]){const {p}=f(o,opt),d=o.distance||(f===walk?4:6);clean(p,JSON.stringify([o,opt]));assert.ok(Math.abs(evalLocal(p,'A',9).pos[2]-d)<.003)}
});
test('speed là số nhân: ×1 (giao diện luôn gửi) giống hệt bỏ trống, ×2 nhanh gấp đôi',()=>{
 for(const f of [walk,run])for(const style of [undefined,'simple']){const a=f({style}),b=f({style,speed:1}),c=f({style,speed:2});assert.deepEqual(a.p.tracks,b.p.tracks);assert.ok(Math.abs((a.end-.4)/(c.end-.4)-2)<.04,`${(a.end-.4)/(c.end-.4)}`)}
});
test('bám sàn (footPlant) không sắp lại bước đi có sẵn; số key mỗi bước vừa phải',()=>{
 for(const f of [walk,run]){const {p,end}=f(),q={...p,studio:{footPlant:true}},r={...p,studio:{}};for(const t of times(.4,end,150)){const a=fk(evalPose(q,'A',t)).pos,b=fk(evalPose(r,'A',t)).pos;for(const j of ['hips','L_ankle','R_ankle'])assert.ok(Math.hypot(...a[j].map((v,i)=>v-b[j][i]))<.004,`${j} @${t}`)}
  const cols=new Set(actorTracks(p,'A').tracks.flatMap(t=>t.keys.map(k=>k[0]))).size;assert.ok(cols<80,`${cols} mốc key`)}
});
test('đi lùi, nhích ngắn, cầu thang và style:"simple" vẫn dùng cách cũ',()=>{
 const spine=p=>p.tracks.some(t=>t.actor==='A'&&t.joint==='spine'&&t.keys.length>3);
 assert.ok(spine(walk().p));assert.ok(!spine(walk({distance:-1}).p));assert.ok(!spine(walk({distance:.3}).p));assert.ok(!spine(walk({style:'simple'}).p));
 assert.ok(!spine(go([{op:'world',kind:'stairs',z:1},{op:'motion',actor:'A',name:'walk',at:.3,distance:2.4}]).p));
 assert.ok(spine(go([{op:'object',name:'Nền',shape:'floor',size:[14,.1,14],position:[0,-.05,0],terrain:true},{op:'motion',actor:'A',name:'walk',at:.3,distance:2.4}]).p),'nền phẳng vẫn đi dáng mới');
});
