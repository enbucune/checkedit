// RC21.18 · Lỗi review đợt 5: mocap đổi đoạn trước điểm chèn, Studio SDK quên mốc "end" giữa các lần gọi,
// bake v0.11 bỏ tỷ lệ cơ thể, bake camera bỏ key tiêu cự, AI brief sửa chuỗi khi định dạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,evalLocal,evalPose,fk,validate,sample,cameraLens} from '../core.js';
import {newProject,setKey,Studio,bakeProject,makeAiBrief,stringifyBrief} from '../library.js';
import {importPoseFrames} from '../capture-motion.js';

const pose=()=>{let a=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:1}));for(let [i,x,y,z] of [[11,.2,-.5,0],[12,-.2,-.5,0],[13,.2,-.2,0],[14,-.2,-.2,0],[15,.2,.1,0],[16,-.2,.1,0],[23,.1,0,0],[24,-.1,0,0],[25,.1,.44,0],[26,-.1,.44,0],[27,.1,.88,0],[28,-.1,.88,0]])a[i]={x,y,z,visibility:1};return a};
const turned=a=>a.map(q=>({...q,x:q.z,z:-q.x})); // người quay 90° (hông trái hướng −Z)

test('mocap chèn ở giây 3–4: trước 3 s và sau 4 s giữ nguyên tư thế cũ',()=>{
  const p=newProject();p.duration=6;p.characters=[{id:'A',position:[0,0,0]}];setKey(p,'A','L_elbow','x',0,0);setKey(p,'A','L_elbow','x',6,-60);
  const frames=[{t:0,worldLandmarks:turned(pose())},{t:1,worldLandmarks:turned(pose())}];
  const r=importPoseFrames(p,'A',3,frames,{smoothing:0}),q=r.project;assert.equal(r.end,4);assert.deepEqual(validate(q).errors,[]);
  for(const t of [0,1,2,89/30])assert.ok(Math.abs(evalLocal(q,'A',t).yaw)<1e-6,`yaw ${t}s = ${evalLocal(q,'A',t).yaw}`);
  assert.ok(Math.abs(Math.abs(evalLocal(q,'A',3.5).yaw)-90)<1,'đoạn mocap quay 90°');
  for(let f=0;f<=89;f++)assert.ok(Math.abs(evalLocal(q,'A',f/30).rot.L_elbow[0]-evalLocal(p,'A',f/30).rot.L_elbow[0])<1e-3,`khuỷu frame ${f}`);
  for(let f=121;f<=180;f++)assert.ok(Math.abs(evalLocal(q,'A',f/30).rot.L_elbow[0]-evalLocal(p,'A',f/30).rot.L_elbow[0])<1e-3,`khuỷu frame ${f}`);
});

test('Studio SDK: .motion() rồi .motion({at:"end"}) nối tiếp như một runCommands',()=>{
  const base=()=>{let p=newProject();p.characters=[{id:'A',position:[0,0,0]}];return p};
  const s=new Studio(base()).motion('A','punch',{at:0});const end1=s.log.at(-1).end;assert.ok(end1>0);
  s.motion('A','kick',{at:'end'});const second=s.log.at(-1);
  const one=new Studio(base()).run([{op:'motion',actor:'A',name:'punch',at:0},{op:'motion',actor:'A',name:'kick',at:'end'}]);
  assert.equal(second.start,one.log.at(-1).start);assert.ok(Math.abs(second.start-end1)<1e-9,`bắt đầu ${second.start}, cần ${end1}`);
  assert.deepEqual(s.toJSON().tracks,one.toJSON().tracks);
});

test('bake v0.11 giữ bodyScale / bodyProportions: khớp đầu đọc lại đúng độ cao',()=>{
  const p=migrate({fps:30,duration:1,characters:[{id:'A',position:[0,0,0],bodyScale:1.5,bodyProportions:{legs:1.1}}],tracks:[]});
  const {project:out,report}=bakeProject(p);
  assert.equal(out.characters[0].bodyScale,1.5);assert.deepEqual(out.characters[0].bodyProportions,p.characters[0].bodyProportions);
  const h0=fk(evalPose(p,'A',0)).pos.head[1],h1=fk(evalLocal(migrate(out),'A',0)).pos.head[1];
  assert.ok(Math.abs(h0-h1)<1e-6,`${h0} vs ${h1}`);assert.ok(report.maxJointError_mm<1);
});

test('bake camera đứng yên, zoom 24 → 85 → 24 mm: giữ key 85 mm',()=>{
  const p=migrate({fps:30,duration:2,characters:[{id:'A',position:[0,0,0]}],tracks:[],cameraKeys:[[0,0,10,5,'linear',0,1,0,24],[1,0,10,5,'linear',0,1,0,85],[2,0,10,5,'linear',0,1,0,24]]});
  const out=bakeProject(p).project;
  for(const t of [0,.5,1,1.5,2])assert.ok(Math.abs(cameraLens(out.cameraKeys,t)-cameraLens(p.cameraKeys,t))<.1,`${t}s: ${cameraLens(out.cameraKeys,t)}`);
});

test('mọi cảnh mẫu vẫn bake được (không vượt ngưỡng sai lệch)',()=>{
  const dir=new URL('../samples/',import.meta.url);
  for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){let j;try{j=JSON.parse(fs.readFileSync(new URL(f,dir)))}catch{continue}if(!Array.isArray(j.characters)||!Array.isArray(j.tracks))continue;
    const r=bakeProject(j);assert.ok(r.report.maxJointError_mm<20,f+': '+r.report.maxJointError_mm)}
});

test('AI brief mức tối đa giữ nguyên chuỗi có ngoặc và khoảng trắng',()=>{
  const p=migrate({fps:30,duration:1,characters:[{id:'A',position:[0,0,0]}],tracks:[],notes:[{t:0,text:'Hold [ camera left ] until cue'}]});
  const b=makeAiBrief(p,{level:'max'}),text=stringifyBrief(b),back=JSON.parse(text);
  assert.deepEqual(back,JSON.parse(JSON.stringify(b)));
  assert.ok(text.includes('Hold [ camera left ] until cue'));assert.ok(!text.includes('[cameraleft]'));
  assert.match(text,/\[0,0,0\]/,'mảng số vẫn viết gọn trên một dòng');
});
