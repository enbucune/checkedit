// RC21.135 · Chỉnh sâu dáng đi / chạy: từng thông số đúng tác dụng, mọi mức kéo đều sạch, chỉnh lại đoạn cũ không dời thứ gì khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GAIT_CONTROLS,GAIT_STYLES,gaitRange,resolveGait} from '../gait.js';
import {evalPose,fk,checkMotion,validate,Q} from '../core.js';
import {runCommands,gaitNoteAt,gaitEdited,retuneGait} from '../library.js';

const go=(cmds,fps=30)=>{const r=runCommands({version:'0.3',fps,duration:9,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'},...cmds]);for(const x of r.results)assert.equal(x.ok,true,x.op+': '+x.error);return r.project};
const move=(name,gait,o={})=>go([{op:'motion',actor:'A',name,at:.4,distance:name==='run'?7:4,...(gait===undefined?{}:{gait}),...o}]);
const pos=(p,t)=>fk(evalPose(p,'A',t)).pos,gap=(a,b)=>Math.max(...Object.keys(a).map(j=>Math.hypot(...a[j].map((v,i)=>v-b[j][i]))));
const over=(p,f,a=1.7,b=2.9)=>Array.from({length:60},(_,i)=>{const l=evalPose(p,'A',a+(b-a)*i/59);return f(fk(l),l)}),max=v=>Math.max(...v),min=v=>Math.min(...v),avg=v=>v.reduce((x,y)=>x+y,0)/v.length;
const clean=(p,msg)=>{assert.equal(validate(p).errors.length,0,msg);assert.deepEqual(checkMotion(p).filter(i=>i.severity!=='info').map(i=>`${i.code} ${i.joint}`),[],msg)};

test('không chỉnh gì: giống hệt dáng tự nhiên',()=>{for(const n of ['walk','run'])for(const g of ['natural',{},{style:'natural'}])assert.deepEqual(move(n,g).tracks,move(n).tracks)});
test('mọi thông số kéo hết hai đầu và mọi kiểu dáng đều sạch, vẫn đi đúng quãng',()=>{
 for(const n of ['walk','run']){const d=n==='run'?7:4,all=GAIT_CONTROLS.flatMap(c=>gaitRange(c,n).map(v=>({[c.key]:v}))).concat(Object.keys(GAIT_STYLES).filter(s=>GAIT_STYLES[s][n]));
  for(const g of all){const p=move(n,g);clean(p,n+JSON.stringify(g));assert.ok(Math.abs(evalPose(p,'A',9).pos[2]-d)<.003)}}
});
test('thông số đúng tác dụng',()=>{
 const overAll=over;
 const wrist=s=>w=>w.pos[s+'_wrist'][2]-w.pos.chest[2],range=v=>max(v)-min(v);
 for(const n of ['walk','run']){
  const over=(p,f)=>overAll(p,f,1.5,n==='run'?1.5+2*105/320:2.5); // đúng một chu kỳ lúc đi / chạy đều, không lẫn đoạn giảm tốc khi dừng
  const wide=move(n,{arm:55}),still=move(n,{armL:0});assert.ok(range(over(wide,wrist('L')))>1.4*range(over(move(n),wrist('L'))),n+' vung rộng');
  assert.ok(range(over(still,wrist('L')))<.5*range(over(still,wrist('R'))),n+' chỉ tay trái đứng yên');
  assert.ok(avg(over(move(n,{armShift:45}),wrist('L')))<avg(over(move(n,{armShift:-45}),wrist('L')))-.3,n+' đánh tay ra sau');
  assert.ok(Math.abs(avg(over(move(n,{elbow:100}),(w,l)=>-l.rot.L_elbow[0]))-100)<4,n+' khuỷu');
  const y=g=>avg(over(move(n,g),w=>w.pos.hips[1]));assert.ok(Math.abs(y({})-y({crouch:15})-.15)<.01,n+' khuỵu 15 cm');
  const nod=g=>avg(over(move(n,g),w=>-Math.asin(Q.rot(w.q.head,[0,0,1])[1])*180/Math.PI));assert.ok(Math.abs(nod({head:20})-nod({})-20)<2,n+' cúi đầu');
  const chest=g=>avg(over(move(n,g),w=>w.pos.neck[2]-w.pos.hips[2]));assert.ok(chest({lean:30})>chest({})+.12&&chest({lean:-10})<chest({})-.05,n+' chúi / ngả');
 }
 const foot=(g,s)=>avg(over(move('walk',g),w=>w).filter(w=>w.pos[s+'_ankle'][1]<.095).map(w=>w.pos[s+'_ankle'][0]*100));for(const v of [4,30])assert.ok(Math.abs(foot({width:v},'L')-foot({width:v},'R')-v)<1,`hai chân cách ${v} cm`);
 const strikes=g=>move('walk',g).tracks.filter(t=>t.axis==='contact').flatMap(t=>t.keys.filter(k=>k[1]===1)).length;assert.ok(strikes({step:40})>strikes({})&&strikes({step:88})<strikes({}),'bước ngắn thì nhiều bước hơn');
});
test('không giật: đùi và gối quay êm như dáng gốc khi xoè mũi chân, lắc hông, nhấc gối cao',()=>{
 const spin=p=>{let top=0,prev=null;for(let t=.4;t<=4.2;t+=1/120){const l=evalPose(p,'A',t);if(prev)for(const j of ['L_hip','R_hip','L_knee','R_knee']){const q=r=>Q.euler(...r.rot[j].map(v=>v*Math.PI/180)),a=q(l),b=q(prev);top=Math.max(top,2*Math.acos(Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])))*180/Math.PI*120)}prev=l}return top};
 const base=spin(move('walk'));for(const g of [{toeout:35},{toeout:-15},{hips:3},{knee:110},'proud','march','catwalk'])assert.ok(spin(move('walk',g))<base*1.4,JSON.stringify(g)+' '+spin(move('walk',g)).toFixed(0)+' / '+base.toFixed(0));
});
test('chỉnh lại đoạn đã có: giờ, điểm đến và đòn đứng sau giữ nguyên; trả về tự nhiên thì y như lúc đầu',()=>{
 for(const [name,o,fps] of [['walk',{distance:3}],['walk',{distance:3,speed:1.3},24],['walk',{distance:3,duration:4}],['run',{distance:5,direction:60}]]){
  const p=go([{op:'motion',actor:'A',name,at:.4,...o},{op:'motion',actor:'A',name:'punch',at:5.5}],fps),n=gaitNoteAt(p,'A',1),old=structuredClone(p);assert.ok(n?.gait);assert.equal(gaitEdited(p,n),false,'mới tạo');
  retuneGait(p,n,{style:name==='walk'?'sneak':'ninja',armR:0});assert.equal(n.gait.set.armR,0);assert.ok(gap(pos(p,2),pos(old,2))>.05,'dáng có đổi');assert.ok(gap(pos(p,n.until),pos(old,n.until))<.002);for(const t of [5.6,5.9,7])assert.ok(gap(pos(p,t),pos(old,t))<1e-6,'đòn sau @'+t);
  assert.equal(p.notes.length,old.notes.length);clean(p,name);assert.equal(gaitEdited(p,n),false);
  retuneGait(p,n,{});for(let t=.4;t<n.until;t+=.05)assert.ok(gap(pos(p,t),pos(old,t))<1e-6);
  p.tracks.find(t=>t.joint==='L_shoulder'&&t.axis==='x').keys.find(k=>k[0]>1.2)[1]-=40;assert.equal(gaitEdited(p,n),true,'phát hiện key sửa tay');
 }
});
test('kiểu bước cơ bản không nhớ thông số; tên / số sai thì báo rõ; số quá tay thì kẹp lại',()=>{
 for(const o of [{distance:-1},{distance:.3},{style:'simple'}])assert.equal(gaitNoteAt(move('walk',undefined,o),'A',.6),null);
 assert.throws(()=>resolveGait('walk','ninja'),/không có cho walk/);assert.throws(()=>resolveGait('walk',{tay:3}),/không có thông số/);assert.throws(()=>resolveGait('run',{lean:'x'}),/phải là số/);
 assert.deepEqual(resolveGait('walk',{step:500,arm:20}),{armL:20,armR:20,step:90});
});
test('giao diện: bảng chỉnh nằm trong nhóm Chuyển động, tên thanh không dùng ký hiệu bị lược',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),eng=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
 assert.match(html,/import\('\.\/gait-ui\.js\?v=/);assert.match(html,/"\.\/gait-ui\.js":/);assert.match(eng,/gait:globalThis\.__amsEdit\?\.gaitStyle\?\.\(name\)/);for(const c of GAIT_CONTROLS)assert.ok(!/[↔→←]/.test(c.label),c.label);
});
