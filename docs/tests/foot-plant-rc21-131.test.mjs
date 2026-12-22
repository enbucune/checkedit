// RC21.131 · Chân bám sàn: giữa hai key tự tạo, chân đặt trên sàn không bị thân kéo lê.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evalPose,evalLocal,fk,ankleHeight,footPlantOn,footPlantActive,migrate} from '../core.js';
import {newProject,applyMotion} from '../library.js';
import {mergeBlock} from '../merge-smooth.js';
import {setPrecisionGoal,readGoal} from '../precision.js';
import {Q} from '../core.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const scene=(tracks,on=true)=>({...newProject({duration:4}),fps:30,studio:{footPlant:on},characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],tracks});
const tr=(joint,axis,vals)=>({actor:'A',joint,axis,keys:vals.map((v,i)=>[i,v,'flow'])}),W=(p,t)=>fk(evalPose(p,'A',t)).pos,H=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),D=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
// quãng ức bàn chân lê trên sàn; độ nhấc; độ lún
const look=(p,T)=>{let slip=0,air=0,sink=0,ah=ankleHeight(p.characters[0]),prev=null;for(let i=0;i<=T*240;i++){const w=W(p,i/240);if(prev)for(const s of 'LR'){const b=s+'_toe2_0';if(prev[b][1]<.006&&w[b][1]<.006)slip+=H(prev[b],w[b]);air=Math.max(air,w[s+'_ankle'][1]-ah);sink=Math.max(sink,-w[b][1])}prev=w}return {slip,air,sink}};
const sameAtKeys=(p,T)=>{const off={...p,studio:{}};for(let i=0;i<=T;i++){const a=W(off,i),b=W(p,i);for(const j in a)assert.ok(D(a[j],b[j])<1e-9,`${j} tại ${i}s`);for(const d of [-1e-4,1e-4])if(i+d>0&&i+d<T){const c=W(p,i+d);for(const j in b)assert.ok(D(c[j],b[j])<.004,`giật ${j} tại ${i}s: ${D(c[j],b[j])}`)}}};

for(const [name,tracks] of [['đi tới',[tr('$root','z',[0,.4,.8])]],['đi xa trong một key',[tr('$root','z',[0,1.6,1.6])]],['đi ngang',[tr('$root','x',[0,.5,0])]],['lùi',[tr('$root','z',[0,-.6,-.6])]],['xoay người',[tr('$root','yaw',[0,120,0])]],['đi chéo + xoay',[tr('$root','z',[0,.6,1]),tr('$root','x',[0,.4,.2]),tr('$root','yaw',[0,50,20])]]])
 test('chân bám sàn · '+name+': không lê chân, có nhấc bước, không lún, tư thế tại key giữ nguyên',()=>{
  const p=scene(tracks),off=look({...p,studio:{}},2),on=look(p,2);assert.ok(off.slip>.5);assert.ok(on.slip<.02,'còn lê '+on.slip);assert.ok(on.air>.02&&on.air<.13);assert.ok(on.sink<.002);sameAtKeys(p,2)});

test('kéo IK: chân không đổi chỗ thì đứng yên, chân kia bước; gộp khối vẫn vậy',()=>{
  let p=scene([tr('$root','z',[0]),tr('$root','y',[0])]);p.tracks.forEach(t=>t.keys.push([1,t.axis==='z'?.18:-.07,'flow']));
  for(const [j,z] of [['L_ankle',.005],['R_ankle',.45]]){const g=readGoal(p,'A',j,1);p=setPrecisionGoal(p,'A',j,1,{target:[j[0]==='L'?.081:-.081,.0868,z],pole:g.pole,rotation:Q.euler(0,0,0)},{ease:'flow'}).project}
  p.studio={...p.studio,footPlant:true};for(const q of [p,(()=>{const x=structuredClone(p);mergeBlock(x);return x})()]){const L0=W(q,0).L_ankle;let far=0,slideL=0;for(let t=0;t<=1;t+=.01){const w=W(q,t);slideL=Math.max(slideL,H(w.L_toe2_0,W(q,0).L_toe2_0));far=Math.max(far,w.R_ankle[1])}assert.ok(slideL<.004,'chân trụ xê dịch '+slideL);assert.ok(far>.13,'chân kia nhấc lên');assert.ok(Math.abs(L0[1]-.0868)<.001);assert.ok(look(q,1).slip<.02)}
});

test('chân nhấc khỏi sàn ở một key, khoá chân có sẵn, cảnh tắt công tắc: không đụng tới',()=>{
  const kick=scene([tr('R_hip','x',[0,-80,0]),tr('R_knee','x',[0,20,0])]);for(let t=0;t<=2;t+=.1)assert.ok(D(W(kick,t).R_ankle,fk(evalLocal(kick,'A',t)).pos.R_ankle)<1e-4);
  const off=scene([tr('$root','z',[0,.4])],false);assert.equal(footPlantOn(off),false);assert.equal(footPlantActive(off,'A',.5),false);assert.equal(footPlantActive({...off,studio:{footPlant:true}},'A',.5),true);assert.equal(footPlantActive({...off,studio:{footPlant:true}},'A',1),false);
  const lib=scene([]);applyMotion(lib,'A','walk',0,{distance:1.5});const no={...lib,studio:{}};for(let t=0;t<=1.4;t+=.05)assert.ok(D(W(lib,t).L_ankle,W(no,t).L_ankle)<.02,'động tác đi có sẵn giữ nguyên '+t);
  const old=migrate(JSON.parse(src('samples/song-dau.json'))),lit={...old,studio:{...old.studio,footPlant:true}};for(let t=0;t<old.duration;t+=.37)for(const c of old.characters)assert.ok(D(fk(evalPose(old,c.id,t)).pos.hips,fk(evalPose(lit,c.id,t)).pos.hips)<.15);
});

test('chỉnh tay ở giữa quãng đi không làm chân đặt thêm bước, kể cả sau khi gộp',()=>{
  const p=scene([{actor:'A',joint:'$root',axis:'z',keys:[[0,0,'flow'],[2,.5,'flow']]},{actor:'A',joint:'R_shoulder',axis:'x',keys:[[0,0,'flow'],[1,-60,'flow'],[2,0,'flow']]}]),q=structuredClone(p);mergeBlock(q);
  assert.equal(q.tracks.find(t=>t.axis==='z').keys.length,2);for(let t=0;t<=2;t+=.1)assert.ok(D(W(p,t).L_ankle,W(q,t).L_ankle)<1e-6);
});

test('giao diện: công tắc ở hai trang, bật sẵn, ghi key giữa chừng theo dáng đang thấy',()=>{
  for(const f of ['index.html','index-webgpu.html'])assert.match(src(f),/<input id="footPlant" type="checkbox" checked>/);
  const e=src('engine.js');assert.match(e,/p\.studio\?\.footPlant===undefined\)p\.studio=\{\.\.\.p\.studio,footPlant:true\}/);assert.match(e,/!footPlantOn\(project\)&&[^;]*!collideOpts\(project\)\)continue/);assert.match(e,/asShown\.add\(n\.g\)/);
});
