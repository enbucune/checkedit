// RC21.143 · Kéo tay ở giữa hai key không giật: độ dời tắt dần từng khung, thả đâu nằm đó, key ở xa đứng yên.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evalPose,evalLocal,fk,validate,sample,Q,V} from '../core.js';
import {runCommands,applyPose,MOTIONS} from '../library.js';
import {independentEdits} from '../independent-keys.js';
import {readGoal,setPrecisionGoal} from '../precision.js';
import {TRAILS,trailKeys,moveTrail,softZone} from '../motion-trail.js';
import {softenEdit,insideClip} from '../soft-edit.js';

const go=(cmds=[])=>{const r=runCommands({version:'0.3',fps:30,duration:6,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'},...cmds]);for(const x of r.results)assert.equal(x.ok,true,x.error);return r.project};
const clip=(name,o={})=>go([{op:'motion',actor:'A',name,at:.5,distance:name==='run'?7:4,...o}]),manual=(gap=10,ease='flow')=>{const p=go();['stand','guard','punch','block','guard','stand'].forEach((n,i)=>applyPose(p,'A',n,i*gap/30,{ease}));return p};
const pt=(p,f,j)=>fk(evalPose(p,'A',f/30)).pos[j],len=(a,b)=>V.len(V.sub(a,b));
// phần dời thêm nhảy bao nhiêu giữa hai khung liền nhau, so với quãng kéo
const jump=(p,q,j,f,d)=>{let m=0,prev=null;for(let k=Math.max(0,f-22);k<=f+22;k++){const o=V.sub(pt(q,k,j),pt(p,k,j));if(prev)m=Math.max(m,len(o,prev)/d);prev=o}return m};

test('kéo ở mọi khung, có key hay không: thả đâu nằm đó và không giật',()=>{
 const d=[0,.25,.05],D=V.len(d);for(const [name,p,lim] of [['đi',clip('walk'),.35],['chạy',clip('run'),.35],['đấm',clip('punch'),.5],['vẫy',clip('wave_hand'),.5],['key tự đặt',manual(),.5]]){
  const K=trailKeys(p,'A','R_hand'),end=Math.min(100,K.at(-1));for(let f=K[0]+6;f<end-3;f+=3){const r=moveTrail(p,'A','R_hand',f,d,{reach:'auto'}),q={...p,tracks:r.tracks};assert.deepEqual(validate(q).errors,[]);
   const got=len(pt(q,f,'R_wrist'),pt(p,f,'R_wrist'));assert.ok(got<D*1.03,`${name} @${f}: kéo ${D.toFixed(2)} mà dời ${got.toFixed(2)}`);assert.ok(Math.abs(r.missed-len(pt(q,f,'R_wrist'),V.add(pt(p,f,'R_wrist'),d)))<.01);assert.ok(jump(p,q,'R_wrist',f,D)<lim,`${name} @${f} nhảy ${(jump(p,q,'R_wrist',f,D)*100).toFixed(0)}%`)}}
});
test('khung nằm giữa hai key trong đoạn đi: trước đây bị cộng độ dời hai lần',()=>{const p=clip('walk'),K=trailKeys(p,'A','R_hand'),f=K.find((k,i)=>k>50&&K[i+1]-k>=3)+1;assert.ok(!K.includes(f));for(const part of ['R_hand','head','hips']){const d=[.03,-.06,.04],r=moveTrail(p,'A',part,f,d,{reach:'auto',body:true}),q={...p,tracks:r.tracks},j=TRAILS[part].joint;assert.ok(len(V.sub(pt(q,f,j),pt(p,f,j)),d)<.006,part)}});
test('key cách từ 5 khung đứng yên tuyệt đối; bên ngoài không xê dịch; "chỉ key này" thì không key nào khác đổi',()=>{
 const p=manual(),d=[.05,.12,.06];for(const f of [15,25,34]){const {tracks}=moveTrail(p,'A','R_hand',f,d,{reach:'auto'}),q={...p,tracks},K=trailKeys(p,'A','R_hand'),lo=K.filter(k=>k<=f-5).at(-1),hi=K.find(k=>k>=f+5);for(let k=0;k<=70;k++)if(k<=lo||k>=hi)assert.ok(len(pt(q,k,'R_wrist'),pt(p,k,'R_wrist'))<.0005,`@${f}: khung ${k}`)}
 const {tracks,frames}=moveTrail(p,'A','R_hand',19,d,{reach:0}),q={...p,tracks};assert.deepEqual(frames,[19]);assert.ok(len(pt(q,20,'R_wrist'),pt(p,20,'R_wrist'))<.0005);
 // sát key cuối cùng: mềm sang rồi trả về, không lệch tới hết cảnh
 const w=clip('bow_greet'),e=trailKeys(w,'A','R_hand').at(-1),z={...w,tracks:moveTrail(w,'A','R_hand',e-2,d,{reach:'auto'}).tracks};assert.ok(len(pt(z,e+8,'R_wrist'),pt(w,e+8,'R_wrist'))<.0005);
});
test('vùng tắt dần: 1 tại chỗ kéo, 0 ở key đứng yên, giảm đều',()=>{const z=softZone([0,8,10,12,20,30],10,10,3,60);assert.deepEqual(z.keys,[8,12]);assert.equal(z.lo,0);assert.equal(z.hi,20);assert.equal(z.fade(10),1);assert.equal(z.fade(20),0);for(let f=10;f<20;f++)assert.ok(z.fade(f+1)<z.fade(f));assert.deepEqual(softZone([0,8,10,12],10,10,3,60).anchors,[14]);assert.deepEqual(softZone([0,8,10,12],10,10,3,12).keys.includes(12),false)});
test('chèn key giữa đoạn chậm dần hai đầu: đi qua key mới liền mạch, tới key sau vẫn dừng êm, bên ngoài y nguyên',()=>{for(const ease of ['smooth','easeInOut','easeOut','easeIn']){
 const p=go();p.tracks.push({actor:'A',joint:'R_elbow',axis:'x',keys:[[0,0,'smooth'],[1,-20,ease],[2,-80,ease],[3,-30,ease]]});const old=p.tracks.find(t=>t.joint==='R_elbow').keys,q=independentEdits(p,1.5,[{actor:'A',joint:'R_elbow',axis:'x',value:-60,ease:'flow'}],'flow').tracks.find(t=>t.joint==='R_elbow'&&t.axis==='x').keys,v=(k,t)=>(sample(k,t+1e-3)-sample(k,t-1e-3))/2e-3;
 assert.ok(Math.abs(v(q,1.5))>20,ease+': không được khựng, '+v(q,1.5).toFixed(1));assert.ok(Math.abs(v(q,1.499)-v(q,1.501))<2);for(let t=0;t<=3.001;t+=.05)if(t<=1||t>=2)assert.ok(Math.abs(sample(q,t)-sample(old,t))<1e-6,`${ease} @${t}`)}
 const p=go();p.tracks.push({actor:'A',joint:'R_elbow',axis:'x',keys:[[0,0,'smooth'],[2,-80,'strike']]});assert.equal(independentEdits(p,1,[{actor:'A',joint:'R_elbow',axis:'x',value:-60}],'flow').tracks.find(t=>t.joint==='R_elbow'&&t.axis==='x').keys.at(-1)[2],'strike','lực đánh giữ nguyên')});
test('IK và xoay khớp giữa động tác có sẵn: key kề mềm theo, tư thế tại khung đó y nguyên',()=>{
 for(const name of ['walk','run','wave_hand'])for(const kind of ['ik','fk','hips']){const p=clip(name),end=Math.min(90,Math.round(p.notes[0].until*30)-4);for(let f=23;f<end;f+=7){const j=kind==='hips'?'hips':'R_wrist',g=readGoal(p,'A',j,f/30),tr=kind==='fk'?independentEdits(p,f/30,[{actor:'A',joint:'R_elbow',axis:'x',value:evalLocal(p,'A',f/30).rot.R_elbow[0]-40,ease:'flow'}],'flow').tracks:setPrecisionGoal(p,'A',j,f/30,{...g,target:V.add(g.target,kind==='hips'?[.03,-.08,.02]:[.05,.12,.06])},{ease:'flow'}).project.tracks;
  const s=softenEdit(p,tr,'A',f),q={...p,tracks:tr},r={...p,tracks:s?.tracks||tr},D=len(pt(q,f,j),pt(p,f,j)),a=fk(evalLocal(q,'A',f/30)).pos,b=fk(evalLocal(r,'A',f/30)).pos;if(D<.03)continue;if(name!=='wave_hand')assert.ok(s.keys>0);assert.deepEqual(validate(r).errors,[]);for(const k in a)assert.ok(len(a[k],b[k])<.0006,`${name} ${kind} @${f} ${k}`);assert.ok(jump(p,r,j,f,D)<.56,`${name} ${kind} @${f}: ${(jump(p,r,j,f,D)*100).toFixed(0)}%`);if(name!=='wave_hand')/* đi, chạy: key dày */assert.ok(jump(p,r,j,f,D)<Math.max(.36,jump(p,q,j,f,D)*.5),`${name} ${kind} @${f}: ${jump(p,q,j,f,D).toFixed(2)} còn ${jump(p,r,j,f,D).toFixed(2)}`)}}
});
test('ngoài động tác có sẵn thì key người dựng giữ nguyên; chân đang bám đất để khoá chân lo',()=>{const p=manual(3);const t=independentEdits(p,.3,[{actor:'A',joint:'R_elbow',axis:'x',value:-100}],'flow').tracks;assert.equal(softenEdit(p,t,'A',9),null);const w=clip('walk');assert.equal(insideClip(w,'A',15),false);assert.equal(insideClip(w,'A',40),true);const g=readGoal(w,'A','L_ankle',40/30),x=setPrecisionGoal(w,'A','L_ankle',40/30,{...g,target:V.add(g.target,[.05,0,0])},{ease:'flow'}).project.tracks;assert.equal(softenEdit(w,x,'A',40),null)});
test('IK về đúng chỗ cũ thì tay giữ nguyên dáng: tay duỗi thẳng, tay giơ quá đầu không bị xoay bắp tay',()=>{const q=r=>Q.euler(...(r||[0,0,0]).map(v=>v*Math.PI/180)),ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(q(a).reduce((n,v,i)=>n+v*q(b)[i],0))))*180/Math.PI;for(const m of Object.keys(MOTIONS)){const p=clip(m),n=p.notes[0];if(!n)continue;for(const s of ['L','R'])for(let f=16;f<n.until*30&&f<90;f+=5){const j=s+'_wrist',r=setPrecisionGoal(p,'A',j,f/30,readGoal(p,'A',j,f/30)).project;assert.ok(ang(evalLocal(p,'A',f/30).rot[s+'_shoulder'],evalLocal(r,'A',f/30).rot[s+'_shoulder'])<6,`${m} ${s} @${f}`)}}});
test('nối vào app: ghi key có mềm theo, tắt được, đủ trong importmap',()=>{const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),e=src('engine.js');assert.match(e,/softenEdit\(project,result\.tracks,id,frameOf\(time\),globalThis\.__amsTrail\?\.reach\?\?'auto'\)/);assert.match(e,/__amsTrail\?\.reach!==0/);assert.match(src('motion-trail-ui.js'),/get reach\(\) \{ return reachNow\(\); \}/);for(const f of ['index.html','index-webgpu.html'])assert.match(src(f),/"\.\/soft-edit\.js":/)});
