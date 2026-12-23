// RC21.138 · Đi theo lối vẽ và nhìn theo từng thời điểm. RC21.137 · phóng to timeline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPath,simplifyStroke,checkPath} from '../walk-path.js';
import {runCommands,gaitNoteAt,gaitEdited,retuneGait,pathLine} from '../library.js';
import {evalPose,evalLocal,fk,checkMotion,validate,Q,V} from '../core.js';
import {maxZoom,tickSteps} from '../timeline-zoom.js';

const go=(cmds,char={},more=[])=>{const r=runCommands({version:'0.3',fps:30,duration:9,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A',...char},{op:'character',id:'B',position:[3.2,0,1]},...more,...cmds]);for(const x of r.results)assert.equal(x.ok,true,x.op+': '+x.error);return r.project};
const walk=(o,char,more)=>go([{op:'motion',actor:'A',name:'walk',at:.4,...o}],char,more),note=p=>p.notes.find(n=>n.gait),near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ring=Array.from({length:12},(_,i)=>{const a=(i+1)/12*2*Math.PI;return [1.5-1.5*Math.cos(a),1.5*Math.sin(a)]});
const PATHS={cong:[[1,1.5],[0,3],[-1.5,4]],'chữ S':[[1.2,1],[-1.2,2.4],[1.2,3.8],[0,5]],'vòng tròn':ring,'gấp khúc':[[0,2],[2,2],[2,4]],'quay lưng':[[0,-3]]};
const clean=(p,msg)=>{assert.deepEqual(validate(p).errors,[],msg);assert.deepEqual(checkMotion(p).filter(i=>i.severity!=='info').map(i=>`${i.code} ${i.joint} @${i.from}`),[],msg)};
const gaze=(p,t,to)=>{const w=fk(evalPose(p,'A',t)),e=V.add(w.pos.head,Q.rot(w.q.head,[0,.07,0]));return Math.acos(Math.min(1,V.dot(Q.rot(w.q.head,[0,0,1]),V.norm(V.sub(to,e)))))*180/Math.PI};

test('đường cong: qua đúng hai đầu, hướng liền mạch, góc gắt được vuốt tròn',()=>{
 for(const pts of Object.values(PATHS)){const b=buildPath([[0,0],...pts],{radius:.4});assert.ok(near([b.at(0).x,b.at(0).z],[0,0])<1e-9);assert.ok(near([b.at(b.length).x,b.at(b.length).z],pts.at(-1))<1e-6);
  for(let s=.05;s<b.length-.05;s+=.02){const a=b.at(s),c=b.at(s+.02);assert.ok(Math.abs(Math.hypot(c.x-a.x,c.z-a.z)-.02)<.001,'đi đều');assert.ok(Math.abs(c.h-a.h)/.02<1/.3,'không gắt hơn 30 cm')}}
});
test('nét vẽ dày thành ít chấm mà vẫn sát nét',()=>{const s=Array.from({length:200},(_,i)=>[i/50,Math.sin(i/30)]),k=simplifyStroke(s,.07);assert.ok(k.length<=12&&k.length>=5,k.length+' chấm');const b=buildPath(k,{radius:.38});for(const q of s)assert.ok(Math.min(...b.line.map(v=>near(v,q)))<.12);assert.throws(()=>checkPath([[1]]));assert.throws(()=>checkPath([]))});
test('đi / chạy theo lối: tới đúng chỗ, bám đường, chân không trượt, không xuyên sàn, không cảnh báo',()=>{
 for(const name of ['walk','run'])for(const [n,path] of Object.entries(PATHS)){const p=walk({name,path}),k=note(p),msg=name+' '+n;clean(p,msg);const e=evalLocal(p,'A',k.until).pos;assert.ok(near([e[0],e[2]],path.at(-1))<.012,msg+' tới đích');
  const line=pathLine(p,k);let slip=0,low=0,prev;for(let t=.4;t<=k.until;t+=1/60){const l=evalPose(p,'A',t),w=fk(l).pos;assert.ok(Math.min(...line.map(q=>near(q,[l.pos[0],l.pos[2]])))<(name==='run'?.24:.1),msg+' bám đường @'+t);for(const s of ['L','R']){low=Math.min(low,w[s+'_toe2_0'][1]);if(prev&&w[s+'_toe2_0'][1]<.012&&prev[s+'_toe2_0'][1]<.012)slip=Math.max(slip,Math.hypot(w[s+'_toe2_0'][0]-prev[s+'_toe2_0'][0],w[s+'_toe2_0'][2]-prev[s+'_toe2_0'][2])*60)}prev=w}
  assert.ok(slip<2,msg+' trượt '+slip);assert.ok(low>-.025,msg+' xuyên '+low)}
});
test('thân quay theo lối, người to nhỏ và chỗ đứng bất kỳ đều đúng',()=>{
 for(const char of [{position:[-2,0,1],yaw:120},{bodyScale:.6,yaw:-45},{bodyScale:1.8,position:[1,0,-3]}]){const x=char.position||[0,0,0],path=PATHS.cong.map(q=>[q[0]*(char.bodyScale||1)+x[0],q[1]*(char.bodyScale||1)+x[2]]),p=walk({path},char),k=note(p),e=evalLocal(p,'A',k.until),L=pathLine(p,k),a=L.at(-2),b=L.at(-1),h=Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI;clean(p,JSON.stringify(char));assert.ok(near([e.pos[0],e.pos[2]],path.at(-1))<.02);assert.ok(Math.abs(((e.yaw-h)%360+540)%360-180)<6,'mặt hướng theo cuối đường')}
});
test('nhìn: đúng giờ thì mặt hướng đúng đích; theo nhân vật khác; trả về nhìn lối đi; đích sau lưng không vặn gãy cổ',()=>{
 const T=(p,u)=>note(p).t+u*(note(p).until-note(p).t);let p=walk({distance:4,look:[{u:.3,to:[2.5,1.6,3]},{u:.7,ahead:true}]});clean(p);assert.ok(gaze(p,T(p,.15),[2.5,1.6,3])>15);for(const u of [.3,.42,.54])assert.ok(gaze(p,T(p,u),[2.5,1.6,3])<5,'u='+u);assert.ok(gaze(p,T(p,.8),[0,1.6,30])<8);
 p=walk({path:ring,look:[{u:0,to:[1.5,1.2,0]}]});clean(p);for(const u of [.2,.5,.8])assert.ok(gaze(p,T(p,u),[1.5,1.2,0])<7);
 p=walk({path:PATHS.cong,look:[{u:.1,actor:'B'}]});assert.ok(gaze(p,T(p,.3),fk(evalPose(p,'B',1)).pos.head)<5);
 p=walk({distance:5,look:[{u:.1,to:[.5,1.6,1.5]}]});clean(p);let prev,top=0;for(let t=.4;t<note(p).until;t+=1/60){const l=evalPose(p,'A',t),y=(l.rot.chest?.[1]||0)+(l.rot.neck?.[1]||0)+(l.rot.head?.[1]||0);assert.ok(Math.abs(y)<112);if(prev!==undefined)top=Math.max(top,Math.abs(y-prev)*60);prev=y}assert.ok(top<500,'không giật đầu '+top);
 assert.throws(()=>walk({distance:3,look:[{u:.2}]}));assert.throws(()=>walk({distance:3,look:[{u:.2,actor:'Z'}]}));
});
test('nắn lại lối đi, đổi giây, đổi dáng: không hỏng chỗ khác, dựng lại y như cũ (nhân vật không đứng ở gốc toạ độ)',()=>{
 const p=walk({path:PATHS['quay lưng'].map(q=>[q[0]-2,q[1]+1])},{position:[-2,0,1],yaw:30}),n=gaitNoteAt(p,'A',1);assert.equal(gaitEdited(p,n),false);const old=n.until;
 retuneGait(p,n,{},{path:[[-1,2],[1,3.4],[3,3.4]]});assert.ok(n.until>old,'đường dài hơn thì đi lâu hơn');assert.ok(near([evalLocal(p,'A',9).pos[0],evalLocal(p,'A',9).pos[2]],[3,3.4])<.012);assert.equal(gaitEdited(p,n),false);clean(p);
 retuneGait(p,n,n.gait.set,{seconds:6});assert.ok(Math.abs(n.until-n.t-6)<.04);assert.equal(gaitEdited(p,n),false);retuneGait(p,n,'proud',{look:[{u:.5,actor:'B'}]});assert.equal(n.gait.look.length,1);assert.equal(n.gait.path.length,3);assert.ok(Math.abs(n.until-n.t-6)<.04);assert.equal(gaitEdited(p,n),false);
 const before=JSON.stringify(p);assert.throws(()=>retuneGait(p,n,{},{path:[[-2.05,1]]}),/quá ngắn/);assert.equal(JSON.stringify(p),before,'lối hỏng thì cảnh giữ nguyên');
 const q=go([{op:'motion',actor:'A',name:'walk',at:0,path:[[0,2]]},{op:'motion',actor:'A',name:'punch',at:4}]),m=gaitNoteAt(q,'A',.5),end=m.until,late=fk(evalPose(q,'A',4.4)).pos;retuneGait(q,m,{},{path:[[1,1],[0,2]]});assert.equal(m.until,end,'phía sau còn đòn thì giờ kết thúc đứng yên');const now=fk(evalPose(q,'A',4.4)).pos;for(const j of ['hips','R_wrist'])assert.ok(Math.hypot(...late[j].map((v,i)=>v-now[j][i]))<.02);
});
test('bậc thang thì báo rõ; lệnh cũ không có path / look giữ nguyên dữ liệu ghi chú',()=>{
 assert.throws(()=>walk({path:[[0,3]]},{},[{op:'world',kind:'stairs',z:1}]),/bậc thang/);const g=note(walk({distance:3})).gait;assert.deepEqual(Object.keys(g).sort(),['distance','set']);
});
test('timeline: phóng hết cỡ thấy từng khung, vạch chia chẵn giây',()=>{
 assert.ok(Math.abs(maxZoom(10,30,1000)-13.8)<.01);assert.equal(maxZoom(.5,30,1000),1);assert.deepEqual(tickSteps(46,30),{label:1,line:1});assert.equal(tickSteps(3.5,30).label,15);for(const f of [24,25,30,60])for(const px of [.2,1,3,8,20,50]){const s=tickSteps(px,f);for(const v of [s.label,s.line])assert.ok(v>=f?v%f===0:f%v===0,`${f}fps ${px}px ${v}`)}
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');for(const f of ['timeline-zoom','path-walk-ui'])assert.match(html,new RegExp(`import\\('\\./${f}\\.js\\?v=`));
});
test('rẽ thì đầu quay trước thân; đường thẳng thì không; vào cua chậm lại',()=>{
 for(const [name,least] of [['walk',.12],['run',.08]]){const p=walk({name,path:[[0,3],[.4,3.8],[3,4.2],[6,4.2]]}),k=note(p),head=[],body=[];for(let t=k.t;t<=k.until;t+=1/60){const l=evalPose(p,'A',t),f=Q.rot(fk(l).q.head,[0,0,1]);head.push(Math.atan2(f[0],f[2])*180/Math.PI);body.push(l.yaw)}
  const cross=(A,v)=>A.findIndex((x,i)=>i>20&&x>v)/60;assert.ok(cross(body,45)-cross(head,45)>least,`${name}: đầu sớm hơn thân ${(cross(body,45)-cross(head,45)).toFixed(2)}s`);assert.ok(Math.abs(head.at(-1)-body.at(-1))<4,'dừng lại thì nhìn thẳng');clean(p,name)}
 const a=walk({path:[[0,2],[0,4]]}),l=evalPose(a,'A',2.2),f=Q.rot(fk(l).q.head,[0,0,1]);assert.ok(Math.abs(Math.atan2(f[0],f[2]))<.09);
 const bend=walk({path:ring}),len=note(bend).gait.distance,wide=walk({distance:len});assert.ok(note(bend).until-.4>(note(wide).until-.4)*1.02,'vòng tròn đi lâu hơn đường thẳng cùng độ dài');
});
