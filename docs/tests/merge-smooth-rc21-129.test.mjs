// RC21.129 · Gộp & làm mượt: nhiều keyframe thành một khối chuyển động liền; bảng chỉnh nhanh / chậm từng khâu.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flowBias,jointLimit,evalLocal,fk,migrate,validate,sampleCamera,isContactTrack} from '../core.js';
import {newProject,scaleRange,moveKeys,deleteFrames} from '../library.js';
import {retimeScene} from '../editorial.js';
import {independentEdits} from '../independent-keys.js';
import {mergeSmooth,stages,setStage,setPace,paceOf,mergeBlock,blocksOf,syncBlocks,removeBlock,renameBlock} from '../merge-smooth.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const scene=(tracks,more={})=>({...newProject({duration:4}),fps:30,characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],tracks,...more});
const tr=(joint,axis,vals,ts,es)=>({actor:'A',joint,axis,keys:vals.map((v,i)=>[ts[i],v,es?.[i]||'smooth'])});
const hand=(p,t)=>fk(evalLocal(p,'A',t)).pos.R_wrist,dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const speeds=(p,a,b)=>{let r=[];for(let f=a;f<=b;f++)r.push(dist(hand(p,(f-.5)/30),hand(p,(f+.5)/30))*30);return r};
const messy=()=>{const ts=[0,.4,1.9,1.9+1/30,2.2,4],es=['smooth','smooth','cubic-bezier(0.9,0.1,0.3,1)','smooth','easeIn','smooth'];return scene([tr('$root','z',[0,.4,.8,.8,1.3,1.9],ts,es),tr('R_shoulder','x',[0,-25,-55,-55.1,-80,-120],ts,es)])};

test('gộp: không khựng ở key, GIỜ từng key và tư thế từng key giữ nguyên, bỏ key trùng',()=>{
  const p=messy(),old=structuredClone(p),r=mergeSmooth(p);
  assert.equal(r.merged,1);assert.equal(r.moved,0);assert.deepEqual(r.times,[0,.4,1.9,2.2,4]);assert.deepEqual(p.tracks[0].keys.map(k=>k[0]),[0,.4,1.9,2.2,4]);
  for(const t of r.times)assert.ok(dist(hand(old,t),hand(p,t))<1e-5);
  for(const t of [.4,1.9,2.2])assert.ok(speeds(p,Math.round(t*30),Math.round(t*30))[0]>.2,'không khựng tại '+t);
  assert.deepEqual([mergeSmooth(p).eased],[0]);
});

test('bảng khâu: chỉnh một khâu, các bước sau dời theo; hoặc giữ giờ các bước sau',()=>{
  const mk=()=>{const p=scene([tr('$root','z',[0,.5,1,1.5,2],[0,1,2,3,4]),{actor:'A',joint:'L_foot',axis:'contact',keys:[[0,1],[3,0]]}]);mergeSmooth(p);return p},T=p=>p.tracks[0].keys.map(k=>+k[0].toFixed(6));
  let p=mk(),l=stages(p);assert.deepEqual(l.map(s=>[s.a,s.b]),[[0,30],[30,60],[60,90],[90,120]]);assert.ok(l.every(s=>Math.abs(s.dist-.5)<.02));
  assert.equal(setStage(p,{a:30,b:60,n:15}),15);assert.deepEqual(T(p),[0,1,1.5,2.5,3.5]);assert.equal(p.tracks[1].keys[1][0],2.5);
  p=mk();setStage(p,{a:30,b:60,n:15,next:90});assert.deepEqual(T(p),[0,1,1.5,3,4]);assert.equal(p.tracks[1].keys[1][0],3);assert.equal(p.duration,4);
  p=mk();assert.equal(setStage(p,{a:30,b:60,n:500,next:90}),59);assert.deepEqual(T(p),[0,1,1+59/30,3,4].map(t=>+t.toFixed(6)));
  p=mk();setStage(p,{a:90,b:120,n:60});assert.deepEqual(T(p),[0,1,2,3,5]);assert.equal(p.duration,5);assert.deepEqual(validate(p).errors,[]);
  const c=scene([],{cameraKeys:[0,1,2].map(t=>[t,t*30,10,5,'flow',0,1,0])});setStage(c,{layer:'camera',a:0,b:30,n:60});assert.deepEqual(c.cameraKeys.map(k=>k[0]),[0,2,3]);
});

test('đoạn thu từng frame là một khâu',()=>{
  const ks=[[0,0,'smooth'],...Array.from({length:31},(_,f)=>[1+f/30,1+f/60,'linear']),[3,2,'smooth']];assert.deepEqual(stages(scene([{actor:'A',joint:'$root',axis:'z',keys:ks}])).map(s=>[s.a,s.b,s.baked]),[[0,30,false],[30,60,true],[60,90,false]]);
});

test('tự chia đều: giờ key lung tung → tốc độ đều, không khựng',()=>{
  const p=messy(),before=speeds(p,15,105);assert.ok(Math.min(...before)<.05&&Math.max(...before)>2,'cảnh gốc có chỗ khựng và chỗ giật');
  const r=mergeSmooth(p,{even:true}),after=speeds(p,15,105);
  assert.equal(r.merged,1);assert.equal(r.steps,4);assert.ok(Math.min(...after)>.3&&Math.max(...after)<1.1,`${Math.min(...after)}–${Math.max(...after)}`);
  assert.equal(r.times[0],0);assert.equal(r.times.at(-1),4);assert.equal(p.duration,4);assert.deepEqual(validate(p).errors,[]);
  const again=mergeSmooth(p,{even:true});assert.deepEqual([again.eased,again.moved,again.merged],[0,0,0],'bấm lần nữa không đổi gì');
});

test('tư thế cả người tại từng mốc giữ nguyên, kể cả khớp không có key ở mốc đó',()=>{
  const p=scene([tr('$root','z',[0,1,2,3],[0,1,1.5,4]),tr('R_shoulder','x',[0,-100],[0,4],[,'easeInOut'])]),old=structuredClone(p),r=mergeSmooth(p,{even:true});
  assert.ok(r.moved>0);[0,1,1.5,4].forEach((t,i)=>assert.ok(dist(hand(old,t),hand(p,r.times[i]))<1e-5));
});

test('đoạn cố ý đứng yên giữ nguyên độ dài; đòn đánh giữ kiểu và độ dài',()=>{
  const p=scene([tr('$root','z',[0,.3,1,1,1.2,2],[0,.8,1.2,2.2,3.4,4])]),r=mergeSmooth(p,{even:true});assert.equal(r.kept,1);assert.ok(Math.abs(r.times[3]-r.times[2]-1)<1e-9);
  const q=scene([tr('R_shoulder','x',[0,-20,-90,-40,0],[0,1,1.2,2.6,4],[,,'strike'])]),s=mergeSmooth(q,{even:true});assert.ok(Math.abs(s.times[2]-s.times[1]-.2)<1e-9);assert.equal(q.tracks[0].keys[2][2],'strike');
});

test('khoá chân, ghim, ghi chú dời theo và không mất key; dữ liệu thu từng frame giữ nguyên giờ',()=>{
  const p=scene([tr('$root','z',[0,1.2,1.5,2],[0,1,3,4]),{actor:'A',joint:'L_foot',axis:'contact',keys:[[0,1],[1,0],[1.5,1],[3,0]]}],{notes:[{t:1,text:'x'}]}),r=mergeSmooth(p,{even:true});
  const c=p.tracks.find(isContactTrack).keys;assert.equal(c.length,4);assert.equal(c[1][0],r.times[1]);assert.equal(c[3][0],r.times[2]);assert.equal(p.notes[0].t,r.times[1]);
  const m=scene([{actor:'A',joint:'$root',axis:'z',keys:Array.from({length:60},(_,f)=>[f/30,Math.sin(f/9),'linear'])}]),o=JSON.stringify(m.tracks),k=mergeSmooth(m,{even:true});assert.equal(k.moved,0);assert.equal(JSON.stringify(m.tracks),o);
});

test('chỉ làm vùng đang chọn; key ngoài vùng không đổi',()=>{
  const p=scene([tr('$root','z',[0,1,1.2,2,2.5,3],[0,.5,1.5,2,3,4])]),r=mergeSmooth(p,{from:.5,to:3,even:true});
  assert.equal(r.from,.5);assert.equal(r.to,3);const k=p.tracks[0].keys;assert.deepEqual([k[0],k[1][0],k[4][0],k[5]],[[0,0,'smooth'],.5,3,[4,3,'smooth']]);
});

test('camera: tốc độ đều, điểm cắt cảnh (hold) giữ nguyên giây',()=>{
  const cam=[[0,0],[.3,20],[2,30],[2.5,60]].map(([t,a])=>[t,a,10,5,'smooth',0,1,0]);cam.push([3,200,10,5,'hold',0,1,0],[4,220,10,5,'smooth',0,1,0]);
  const p=scene([],{cameraKeys:cam}),r=mergeSmooth(p,{layer:'camera',even:true});assert.ok(r.moved>0);assert.ok(p.cameraKeys.some(k=>k[0]===3&&k[4]==='hold'));assert.equal(p.cameraKeys[3][0],2.5);
  const v=[];for(let t=.6;t<2;t+=.05)v.push((sampleCamera(p.cameraKeys,t+.01,1)-sampleCamera(p.cameraKeys,t-.01,1))/.02);assert.ok(Math.min(...v)>12&&Math.max(...v)/Math.min(...v)<2.2,`${Math.min(...v)}–${Math.max(...v)}`);
});

test('cảnh mẫu nhiều nhân vật: hợp lệ, không mất khoá chân, không đổi thời lượng',()=>{
  for(const f of ['song-dau','kiem-roi','don-phan','director-cave.project','hanh-lang-pha-le']){const p=migrate(JSON.parse(src('samples/'+f+'.json'))),n=validate(p).errors.length,c=x=>x.tracks.filter(isContactTrack).flatMap(t=>t.keys).length,c0=c(p),d=p.duration;mergeSmooth(p);mergeSmooth(p,{even:true});assert.equal(validate(p).errors.length,n,f);assert.equal(c(p),c0,f);assert.equal(p.duration,d,f)}
});

test('nút Gộp & làm mượt có ở hai trang, nằm cạnh nút ghi key, khối vẽ lại theo timeline',()=>{
  for(const f of ['index.html','index-webgpu.html'])assert.equal(src(f).split('id="mergeSmooth"').length,2,f);
  assert.match(src('engine.js'),/\$\('mergeSmooth'\)\.onclick/);assert.match(src('workflow-ui.js'),/bar\.append\(\$\('mergeSmooth'\)\)/);
  assert.match(src('engine.js'),/__amsMerge\?\.marks\(\)/);assert.match(src('engine.js'),/dragKeys\(ev,frames\)/);assert.match(src('index.html'),/import\('\.\/merge-ui\.js\?v=/);
});

const walk=(ts,more)=>scene([tr('$root','z',ts.map(t=>t*.5),ts)],{duration:10,...more}),B=(p,layer)=>blocksOf(p,{layer}).map(b=>[b.id,b.a/30,b.b/30,b.frames.length]),near=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a),(k,v)=>typeof v==='number'?+v.toFixed(4):v),b);

test('khối: key mới nối tiếp vào khối đứng cạnh; kéo chọn vùng thì ra khối riêng; bấm lần nữa nối tất cả',()=>{
  const p=walk([0,1]);let r=mergeBlock(p);assert.equal(r.made,1);near(B(p),[['k1',0,1,2]]);assert.equal(mergeBlock(p).made,0,'không còn gì để gộp');
  for(const t of [2,3])p.tracks[0].keys.push([t,t*.5,'smooth']);r=mergeBlock(p);assert.equal(r.id,'k1');near(B(p),[['k1',0,3,4]]);assert.ok(p.tracks[0].keys.slice(1).every(k=>flowBias(k[2])!==null));
  for(const t of [5,6])p.tracks[0].keys.push([t,t*.5,'smooth']);r=mergeBlock(p,{from:5,to:6});near(B(p),[['k1',0,3,4],['k2',5,6,2]]);assert.ok(flowBias(p.tracks[0].keys[4][2])!==null,'đoạn nối giữa hai khối cũng liền');
  p.tracks[0].keys.push([7,3.5,'flow']);r=mergeBlock(p);assert.equal(r.id,'k2');near(B(p),[['k1',0,3,4],['k2',5,7,3]]);
  renameBlock(p,'k1','  Cúi chào ');r=mergeBlock(p);near(B(p),[['k1',0,7,7]]);assert.equal(blocksOf(p)[0].name,'Cúi chào');
  removeBlock(p,'k1');near(B(p),[]);assert.equal(p.tracks[0].keys.length,7,'tách khối không mất key');assert.deepEqual(validate(p).errors,[]);
});

const body=(p,t)=>{const w=fk(evalLocal(p,'A',t)).pos;return ['hips','head','L_wrist','R_wrist','L_ankle','R_ankle'].flatMap(j=>w[j])};
const pace=(p,t)=>{const a=body(p,t-.01),b=body(p,t+.01);return Math.hypot(...a.map((v,i)=>v-b[i]))/.02};
const edit=(p,t,e)=>({...p,tracks:independentEdits(p,t,Object.entries(e).map(([k,value])=>({actor:'A',joint:k.split('.')[0],axis:k.split('.')[1],value})),'flow',{skipUnchanged:true}).tracks});
const twoSteps=()=>{let p=scene([]);p=edit(p,0,{'R_shoulder.x':0,'$root.z':0});p=edit(p,1,{'R_shoulder.x':-60,'$root.z':.5});mergeBlock(p);p=edit(p,2,{'L_shoulder.x':-60,'$root.x':.5});p=edit(p,3,{'chest.y':30,'$root.z':1});return p};

test('gộp 1-2, tạo 3-4, gộp tiếp: một khối 1-2-3-4, không khựng ở key 2 và 3 dù key sau chỉnh khớp khác, đổi hướng',()=>{
  const raw=twoSteps(),p=structuredClone(raw);assert.ok(pace(raw,1)<.03*pace(raw,1.5),'trước khi gộp: cả người dừng hẳn ở key 2');mergeBlock(p);near(B(p),[['k1',0,3,4]]);
  for(const t of [1,2])assert.ok(pace(p,t)>.35*pace(p,1.5),`key ${t}s: ${pace(p,t)} so với ${pace(p,1.5)}`);
  for(const t of [0,1,2,3])body(p,t).forEach((v,i)=>assert.ok(Math.abs(v-body(raw,t)[i])<1e-6,'tư thế tại key không đổi'));
  assert.equal(mergeBlock(p).eased,0,'bấm lần nữa không đổi gì');assert.deepEqual(validate(p).errors,[]);
});

test('chỉnh nhanh chậm giữa key 2 và 3: chỉ bên trong đoạn đó đổi, giờ và tư thế mọi key đứng yên',()=>{
  const p=twoSteps();mergeBlock(p);const times=p.tracks.map(t=>t.keys.map(k=>k[0]));
  for(const s of [1,-1,.4]){const q=structuredClone(p);assert.ok(setPace(q,{a:30,b:60,s})>0);assert.equal(paceOf(q,{a:30,b:60}),s);assert.equal(paceOf(q,{a:0,b:30}),0);assert.deepEqual(q.tracks.map(t=>t.keys.map(k=>k[0])),times);assert.deepEqual(validate(q).errors,[]);
    for(let f=0;f<=120;f++)if(f<=30||f>=60)body(q,f/30).forEach((v,i)=>assert.ok(Math.abs(v-body(p,f/30)[i])<1e-9,'frame '+f));
    const go=x=>Math.hypot(...body(x,1.5).map((v,i)=>v-body(x,1)[i]));assert.ok(s>0?go(q)>go(p)*1.1:go(q)<go(p)*.9,'nửa đầu đi '+(s>0?'nhanh':'chậm')+' hơn');
    for(let u=1.02;u<2;u+=.04)assert.ok(pace(q,u)>.02,'không đứng yên giữa đoạn');mergeBlock(q);assert.equal(paceOf(q,{a:30,b:60}),s,'gộp lại vẫn nhớ nhịp đã chỉnh')}
  const c=scene([],{cameraKeys:[0,1,2,3].map(t=>[t,t*30,10,5,'flow',0,1,0])}),d=structuredClone(c);setPace(d,{layer:'camera',a:30,b:60,s:.8});for(let t=0;t<=3;t+=.1)if(t<=1||t>=2)assert.ok(Math.abs(sampleCamera(d.cameraKeys,t,1)-sampleCamera(c.cameraKeys,t,1))<1e-9);assert.ok(sampleCamera(d.cameraKeys,1.5,1)>sampleCamera(c.cameraKeys,1.5,1)+5);
});

test('gộp không làm thân người lệch chỗ trong đoạn nhảy / rơi; đi tới nơi rồi dừng thì không trôi lố; không vượt giới hạn khớp',()=>{
  const p=migrate(JSON.parse(src('samples/hanh-lang-pha-le.json'))),q=structuredClone(p);mergeBlock(q);for(let t=0;t<=p.duration;t+=1/15)for(const c of p.characters){const a=fk(evalLocal(p,c.id,t)).pos.hips,b=fk(evalLocal(q,c.id,t)).pos.hips;assert.ok(dist(a,b)<.06,`${c.id} ${t.toFixed(2)}s lệch ${dist(a,b)}`)}
  let w=scene([]);w=edit(w,0,{'$root.z':0,'R_elbow.x':-40});w=edit(w,1,{'$root.z':1,'R_elbow.x':0});w=edit(w,2,{'chest.y':30});w=edit(w,3,{'chest.y':0});mergeBlock(w);for(let t=0;t<=3;t+=.02){const l=evalLocal(w,'A',t);assert.ok(l.pos[2]<=1+1e-9);assert.ok((l.rot.R_elbow?.[0]||0)<=1e-9||(l.rot.R_elbow[0]<=jointLimit('R_elbow','x')[1]))}
});

test('khối đi theo key: dời cả khối, sao chép, đổi nhanh chậm, đổi tốc độ cảnh, xoá key mép',()=>{
  const mk=()=>{const p=walk([0,1,2,4,5]);mergeBlock(p,{from:0,to:2});mergeBlock(p,{from:4,to:5});return p};
  let p=mk();near(B(p),[['k1',0,2,3],['k2',4,5,2]]);
  moveKeys(p,blocksOf(p)[1].frames,1.5,{layer:'motion'});near(B(p),[['k1',0,2,3],['k2',5.5,6.5,2]]);
  moveKeys(p,blocksOf(p)[1].frames,2,{copy:true,layer:'motion'});near(B(p),[['k1',0,2,3],['k2',5.5,6.5,2],['k3',7.5,8.5,2]]);
  p=mk();setStage(p,{a:0,b:30,n:60});near(B(p),[['k1',0,3,3],['k2',5,6,2]]);
  p=mk();setStage(p,{a:0,b:30,n:15,next:60});near(B(p),[['k1',0,2,3],['k2',4,5,2]]);
  p=mk();near(B(retimeScene(p,2)),[['k1',0,1,3],['k2',2,2.5,2]]);
  p=mk();deleteFrames(p,[60],{layer:'motion'});syncBlocks(p);near(p.studio.keyBlocks.map(b=>[b.from,b.to]),[[0,1],[4,5]]);
  p=mk();const j=JSON.parse(JSON.stringify(p));near(B(migrate(j)),[['k1',0,2,3],['k2',4,5,2]]);
});

test('khối camera tách riêng khối chuyển động, riêng từng cam',()=>{
  const keys=[0,1,2].map(t=>[t,t*30,10,5,'smooth',0,1,0]),p=walk([0,1],{cameraKeys:keys});mergeBlock(p);mergeBlock(p,{layer:'camera'});near(B(p),[['k1',0,1,2]]);near(B(p,'camera'),[['k2',0,2,3]]);
  scaleRange(p,0,2,2,{layer:'camera'});near(B(p),[['k1',0,1,2]]);near(B(p,'camera'),[['k2',0,4,3]]);
  p.cameraRig={cams:[{id:'cam1',keys:[]},{id:'cam2',keys:[]}],cuts:[[0,'cam1']],edit:'cam1'};near(B(p,'camera'),[['k2',0,4,3]]);p.cameraRig.edit='cam2';near(B(p,'camera'),[]);
});

test('dữ liệu khối hỏng trong file không làm vỡ app',()=>{
  for(const bad of [null,5,[null,{},{id:'x',from:'a',to:2},{id:'y',from:3,to:1}]]){const p=walk([0,1,2]);p.studio={keyBlocks:bad};near(B(p),[]);assert.equal(mergeBlock(p).made,1)}
});
