// RC21.142 · Khối động tác trên timeline + giữ phần sửa tay khi chỉnh dáng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evalPose,evalLocal,fk,checkMotion,validate,optimize,stringifyProject,migrate} from '../core.js';
import {runCommands,applyMotion,moveKeys,deleteFrames,extractClip,clipErrors,applyClip,gaitHand,gaitEdited,retuneGait,addNote} from '../library.js';
import {clipAt,chainEnd,clipRoom,groupOf,clipName,moveClip,resizeClip,deleteClip,copyClip} from '../clips.js';
import {moveTrail,retimeTrail,trailKeys} from '../motion-trail.js';
import {syncCharacters} from '../character-library.js';

const go=(cmds,fps=30)=>{const r=runCommands({version:'0.3',fps,duration:9,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'},{op:'character',id:'B',position:[2,0,0]},...cmds]);for(const x of r.results)assert.equal(x.ok,true,x.op+': '+x.error);return r.project};
const at=(p,t,a='A')=>fk(evalPose(p,a,t)).pos,gap=(a,b)=>Math.max(...Object.keys(a).map(j=>Math.hypot(...a[j].map((v,i)=>v-b[j][i]))));
const same=(p,q,list,a='A',lim=.0015)=>{for(const [t,u] of list)assert.ok(gap(at(p,t,a),at(q,u,a))<lim,`${a} @${t}: ${gap(at(p,t,a),at(q,u,a))}`)};
const span=(a,b,n=24)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n),clean=(p,m)=>{assert.deepEqual(validate(p).errors,[],m);assert.deepEqual(checkMotion(p).filter(i=>i.severity!=='info').map(i=>i.code+' '+i.joint),[],m)};
const N=(p,m)=>p.notes.find(n=>n.motion===m);
// đi → đấm nối liền → đá để cách ra; B vẫy tay
const scene=(fps=30,walk={distance:3})=>{const p=go([{op:'motion',actor:'A',name:'walk',at:0,...walk},{op:'motion',actor:'B',name:'wave_hand',at:.5}],fps);applyMotion(p,'A','punch',N(p,'walk').until);applyMotion(p,'A','kick',5.2);return p};

test('nối liền sau đoạn đi: chân được khoá ngay từ mốc nối',()=>{const p=scene(),t=N(p,'punch').t;for(const s of ['L_foot','R_foot'])assert.equal(p.tracks.find(x=>x.actor==='A'&&x.joint===s).keys.find(k=>Math.abs(k[0]-t)<1e-6)[1],1);clean(p)});
test('kéo khối: cả động tác đi cùng, thứ khác đứng yên, kéo về thì y như cũ',()=>{for(const fps of [24,30]){
 const p=scene(fps),o=structuredClone(p),n=N(p,'punch'),d=Math.round(fps/2),w=N(o,'walk').until;assert.deepEqual(moveClip(p,n,d),{moved:d,blocked:null});clean(p);
 same(p,o,span(0,.83).map(x=>[w+d/fps+x,w+x]));same(p,o,span(0,w).map(t=>[t,t]));same(p,o,span(5.2,8).map(t=>[t,t]));same(p,o,span(0,9).map(t=>[t,t]),'B',1e-9);same(p,o,span(w,w+d/fps).map(t=>[t,w]));
 assert.equal(moveClip(p,n,-d-30).blocked,'trước');same(p,o,span(0,9,90).map(t=>[t,t]));}});
test('không đè lên động tác khác; Shift đẩy cả phần sau',()=>{const p=scene(),o=structuredClone(p),n=N(p,'punch'),r=moveClip(p,n,300);assert.equal(r.blocked,'sau');assert.ok(n.until<=N(p,'kick').t+1e-9);clean(p);
 const q=scene(),m=N(q,'punch');assert.equal(moveClip(q,m,20,{ripple:true}).moved,20);assert.ok(Math.abs(N(q,'kick').t-5.2-20/30)<1e-6);same(q,o,span(5.2,7).map(t=>[t+20/30,t]));clean(q)});
test('kéo mép: đi nhanh / chậm vẫn sạch, đòn nối sau không đổi; Shift thì đòn sau dời theo',()=>{
 for(const walk of [{distance:3},{path:[[.4,1.2],[1.4,2.2]]}]){const o=scene(30,walk),w=N(o,'walk').until,f=Math.round(w*30);
  const p=structuredClone(o);assert.equal(resizeClip(p,N(p,'walk'),f+30).blocked,'sau');assert.equal(resizeClip(p,N(p,'walk'),f-15).frames,f-15);assert.ok(Math.abs(N(p,'walk').until-w+.5)<1e-6);same(p,o,span(0,.83).map(x=>[w+x,w+x]));clean(p,'ngắn');
  const q=structuredClone(o);assert.equal(resizeClip(q,N(q,'walk'),f+30,{ripple:true}).frames,f+30);same(q,o,span(0,.83).map(x=>[w+1+x,w+x]));same(q,o,[[6.4,5.4],[7,6]]);clean(q,'dài');
  assert.equal(resizeClip(q,N(q,'walk'),f,{ripple:true}).frames,f);same(q,o,span(0,8,60).map(t=>[t,t]),'A',.01);}
 const p=scene(),n=N(p,'punch'),was=n.until-n.t;resizeClip(p,n,50);assert.ok(Math.abs(n.until-n.t-50/30)<1e-6&&was<1);clean(p,'đấm chậm')});
test('nhân đôi: đi tiếp từ chỗ đang đứng, đoạn cũ không đổi',()=>{for(const walk of [{distance:3},{path:[[.4,1.2],[1.4,2.2]]}]){const p=scene(30,walk),o=structuredClone(p),n=N(p,'walk'),from=evalLocal(p,'A',9).pos,m=copyClip(p,n);assert.equal(clipName(m),clipName(n));assert.ok(Math.abs(m.until-m.t-(n.until-n.t))<1e-6);const to=evalLocal(p,'A',m.until).pos,a=evalLocal(o,'A',0).pos,b=evalLocal(o,'A',n.until).pos;
  assert.ok(Math.abs(Math.hypot(to[0]-from[0],to[2]-from[2])-Math.hypot(b[0]-a[0],b[2]-a[2]))<.01);same(p,o,span(0,6.2).map(t=>[t,t]));clean(p);assert.equal(gaitEdited(p,m),false);}
 const p=scene(),k=copyClip(p,N(p,'punch'));assert.equal(k.motion,'punch');clean(p)});
test('xoá: mất đúng động tác đó; động tác chồng lên đoạn đi thì đoạn đi trở lại như cũ',()=>{const p=scene(),o=structuredClone(p);deleteClip(p,N(p,'punch'));assert.equal(N(p,'punch'),undefined);same(p,o,[...span(0,2.9),...span(5.3,8)].map(t=>[t,t]),'A',.04)/* cú đấm nhích người 3 cm */;clean(p);deleteClip(p,N(p,'walk'));deleteClip(p,N(p,'kick'));assert.equal(p.tracks.some(t=>t.actor==='A'),false);
 const q=go([{op:'motion',actor:'A',name:'walk',at:0,distance:4}]),before=structuredClone(q);applyMotion(q,'A','wave_hand',1);assert.equal(groupOf(q,N(q,'wave_hand')).items.length,2);assert.throws(()=>resizeClip(q,N(q,'walk'),50),/chồng/);assert.equal(deleteClip(q,N(q,'wave_hand')).restored.motion,'walk');same(q,before,span(0,5).map(t=>[t,t]))});
test('đầu phát ở cuối động tác = chỗ thêm động tác nối tiếp',()=>{const p=scene(),w=N(p,'walk');assert.equal(clipAt(p,'A',1).motion,'walk');assert.equal(clipAt(p,'A',w.until).motion,'punch');assert.equal(clipAt(p,'A',N(p,'punch').until),null);assert.equal(chainEnd(p,w),N(p,'punch').until);assert.equal(clipRoom(p,w).joinB,true)});
test('kéo chọn cả đoạn rồi dời key: tên và thông số đi theo, dời một phần thì không',()=>{const p=go([{op:'motion',actor:'A',name:'walk',at:1,distance:3}]),n=N(p,'walk'),a=n.t,F=[...new Set(p.tracks.flatMap(t=>t.keys.map(k=>Math.round(k[0]*30))))];moveKeys(p,F,1);assert.ok(Math.abs(n.t-a-1)<1e-6);assert.equal(gaitEdited(p,n),false);const t=n.t;moveKeys(p,[F.at(-1)+30],.1);assert.equal(n.t,t);
 const q=go([{op:'motion',actor:'A',name:'punch',at:1}]);moveKeys(q,[...new Set(q.tracks.flatMap(t=>t.keys.map(k=>Math.round(k[0]*30))))],2,{copy:true});assert.equal(q.notes.length,2)});

test('phần sửa tay còn nguyên khi đổi dáng, đổi bước, đổi độ dài, nắn lối đi; bỏ được; chỉnh nhiều lần không mòn',()=>{
 for(const walk of [{distance:3},{path:[[0,2],[1.5,3]]}]){const o=go([{op:'motion',actor:'A',name:'walk',at:0,...walk},{op:'motion',actor:'A',name:'punch',at:5}]),p=structuredClone(o),n=p.notes[0];assert.equal(gaitHand(p,n).layer,null);
  p.tracks=moveTrail(p,'A','R_hand',40,[.05,.35,.1],{reach:.25}).tracks;p.tracks=moveTrail(p,'A','head',55,[0,-.18,0],{reach:.25}).tracks;assert.equal(gaitEdited(p,n),true);const edited=structuredClone(p),off=(q,r,f,j)=>Math.hypot(...at(q,f/30)[j].map((v,i)=>v-at(r,f/30)[j][i])),hand=off(p,o,40,'R_wrist'),head=off(p,o,55,'head');assert.ok(hand>.3&&head>.15);
  for(const [set,change] of [[{arm:55},{}],[{step:45},{}],['proud',{}],[{},{path:n.gait.path?[[.2,1.9],[1.3,3.2]]:undefined}]]){const q=structuredClone(p),r=structuredClone(o);retuneGait(q,q.notes[0],set,change);retuneGait(r,r.notes[0],set,change);assert.ok(Math.abs(off(q,r,40,'R_wrist')-hand)<.06,'tay '+off(q,r,40,'R_wrist')+' / '+hand);assert.ok(Math.abs(off(q,r,55,'head')-head)<.05,'đầu');assert.ok(q.notes[0].gait.hand);assert.deepEqual(validate(q).errors,[])}
  for(let i=0;i<8;i++)retuneGait(p,n,{step:45+i*5});retuneGait(p,n,{});same(p,edited,span(0,8,80).map(t=>[t,t]),'A',.01);/* tại key trùng khít, giữa hai key lệch vài mm */
  retuneGait(p,n,{},{hand:null});assert.equal(n.gait.hand,undefined);same(p,o,span(0,8,80).map(t=>[t,t]));}
});
test('kéo mép khối vẫn giữ phần sửa tay',()=>{const p=go([{op:'motion',actor:'A',name:'walk',at:0,distance:3}]),o=structuredClone(p),n=p.notes[0],f=Math.round(n.until*30);p.tracks=moveTrail(p,'A','R_hand',40,[.05,.35,.1],{reach:.25}).tracks;const r=structuredClone(o);resizeClip(p,n,f*2);resizeClip(r,r.notes[0],f*2);const g=Math.hypot(...at(p,80/30).R_wrist.map((v,i)=>v-at(r,80/30).R_wrist[i]));assert.ok(g>.33&&g<.45,String(g))});

test('đổi giờ key trên đường: chỉ phần thân đó dời, không vượt key kề, chân đang bám thì báo rõ',()=>{const p=go([]);for(const [t,x] of [[0,0],[1,-60],[2,-10]])for(const j of ['L_shoulder','R_shoulder'])for(const a of ['x'])p.tracks.some(k=>k.joint===j)?p.tracks.find(k=>k.joint===j).keys.push([t,x,'flow']):p.tracks.push({actor:'A',joint:j,axis:a,keys:[[t,x,'flow']]});
 const r=retimeTrail(p,'A','R_hand',30,12),q={...p,tracks:r.tracks};assert.equal(r.to,42);assert.deepEqual(trailKeys(q,'A','R_hand'),[0,42,60]);assert.deepEqual(trailKeys(q,'A','L_hand'),[0,30,60]);assert.ok(gap(at(q,1.4),at(q,1.4))===0);assert.ok(Math.abs(evalLocal(q,'A',1.4).rot.R_shoulder[0]+60)<1e-9);assert.equal(retimeTrail(p,'A','R_hand',30,500).to,59);assert.equal(retimeTrail(p,'A','R_hand',30,-500).to,1);assert.throws(()=>retimeTrail(p,'A','R_hand',31,3),/chưa có keyframe/);
 const w=go([{op:'motion',actor:'A',name:'walk',at:0,distance:3}]);assert.throws(()=>{for(const f of trailKeys(w,'A','L_foot'))retimeTrail(w,'A','L_foot',f,1)},/trên sàn/)});
test('lưu chuyển động giữ đúng dáng bàn tay; tên đoạn không ghi quãng đường thừa; tên kho trùng mã không lặp',()=>{const p=scene(),n=N(p,'punch'),c=extractClip(p,'A',n.t,n.until);assert.deepEqual(clipErrors(c),[]);assert.ok(c.channels['R_hand.preset'].some(k=>k[1]==='fist'));applyClip(p,'B',4,c);assert.deepEqual(validate(p).errors,[]);
 const q=go([]);applyMotion(q,'A','punch',1,{distance:2});assert.equal(clipName(q.notes[0]),'Đấm thẳng');applyMotion(q,'B','walk',1,{distance:2});assert.match(q.notes.find(x=>x.actor==='B').text,/Đi bộ 2m/);
 const s={characters:[{id:'A',libraryId:'x'},{id:'B',libraryId:'y'}]};syncCharacters(s,[{libraryId:'x',name:'A'},{libraryId:'y',name:'Lan'}]);assert.equal(s.characters[0].name,undefined);assert.equal(s.characters[1].name,'Lan')});
test('lưu, tối ưu rồi mở lại: không báo nhầm có sửa tay, phần sửa tay thật thì còn; xoá hết key thì khối mất theo',()=>{for(const [m,w] of [['walk',{distance:3}],['run',{distance:6}],['walk',{path:[[0,2],[1.5,3]]}]]){const p=go([{op:'motion',actor:'A',name:m,at:0,...w},{op:'motion',actor:'A',name:'punch',at:5}]),o=optimize(structuredClone(p)),q=migrate(JSON.parse(stringifyProject(p)));assert.equal(gaitEdited(o.project||o,(o.project||o).notes[0]),false,m);assert.equal(gaitEdited(q,q.notes[0]),false);
  p.tracks=moveTrail(p,'A','R_hand',30,[0,.3,0],{reach:.2}).tracks;retuneGait(p,p.notes[0],{arm:30});const r=migrate(JSON.parse(stringifyProject(p)));assert.deepEqual(validate(r).errors,[]);assert.ok(r.notes[0].gait.hand);assert.equal(gaitEdited(r,r.notes[0]),true)}
 const p=scene(),n=N(p,'punch'),a=Math.round(n.t*30),b=Math.round(n.until*30);deleteFrames(p,[a+8],{layer:'motion'});assert.ok(N(p,'punch'));deleteFrames(p,Array.from({length:b-a+1},(_,i)=>a+i),{layer:'motion'});assert.equal(N(p,'punch'),undefined);assert.ok(N(p,'walk')&&N(p,'kick')&&N(p,'wave_hand'))});
test('ghi chú thường không bị coi là khối; giao diện nối đủ',()=>{const p=scene();addNote(p,{t:1,until:2,text:'A nhìn B',actor:'A'});assert.equal(clipAt(p,'A',1.5).motion,'walk');const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');for(const f of ['index.html','index-webgpu.html'])assert.match(src(f),/"\.\/clips\.js":.*"\.\/clips-ui\.js":/);assert.match(src('index.html'),/import\('\.\/clips-ui\.js\?v=/);assert.match(src('engine.js'),/__amsClips\?\.bar\(d,n\)/);assert.match(src('engine.js'),/__amsClips\.remove\(n\)/);assert.ok(!/[↔→←]/.test(src('clips-ui.js')))});
