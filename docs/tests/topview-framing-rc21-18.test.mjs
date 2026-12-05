// RC21.18 · Bộ 121 tư thế Topview (CC BY 4.0) và kiểm tra khung hình camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,fk,evalLocal,lowestPoint,JOINTS,HAND_PRESETS} from '../core.js';
import {applyPose,catalog,TOPVIEW_POSES,TOPVIEW_CATS,TOPVIEW_CREDIT} from '../library.js';
import {framingReport,project as projectPoint} from '../framing.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const scene=(extra={})=>migrate({fps:30,duration:1,characters:[{id:'A',position:[0,0,0]}],tracks:[],...extra});
const posed=name=>{const p=scene();applyPose(p,'A',name,0);return {p,w:fk(evalLocal(p,'A',0))}};

test('Topview: đủ 121 tư thế, tên tiếng Việt, khớp và kiểu tay hợp lệ, ghi nguồn CC BY',()=>{
  const all=Object.entries(TOPVIEW_POSES);
  assert.equal(all.length,121);
  assert.match(TOPVIEW_CREDIT,/Topview.*CC BY 4\.0/);
  const labels=new Set();
  for(const [k,v] of all){
    assert.match(k,/^tv:[a-z0-9-]+$/);assert.ok(v.label&&!labels.has(v.label+v.cat),'tên trùng: '+v.label);labels.add(v.label+v.cat);
    assert.ok(TOPVIEW_CATS[v.cat],k);
    for(const [j,r] of Object.entries(v.joints)){assert.ok(JOINTS.includes(j),k+' '+j);assert.ok(r.length===3&&r.every(x=>Number.isFinite(x)&&Math.abs(x)<=180),k+' '+j)}
    for(const s of ['L','R'])assert.ok(HAND_PRESETS[v.hands[s]],k);
    // gối, khuỷu là bản lề: gần như chỉ gập quanh X
    for(const j of ['L_knee','R_knee','L_elbow','R_elbow']){const r=v.joints[j]||[0,0,0];assert.ok(Math.abs(r[1])<2&&Math.abs(r[2])<8,`${k} ${j} ${r}`)}
  }
  assert.ok(Object.keys(catalog().poses).includes('tv:stand-look-fwd'),'catalog cho agent có tư thế Topview');
});

test('Topview: tư thế áp lên nhân vật ra đúng dáng và chạm sàn',()=>{
  {const {w}=posed('tv:t-pose');for(const s of ['L','R']){assert.ok(Math.abs(w.pos[s+'_wrist'][1]-w.pos[s+'_shoulder'][1])<.08,'tay ngang vai');assert.ok(Math.abs(w.pos[s+'_wrist'][0])>.6)}}
  {const {p,w}=posed('tv:stand-arms-down');assert.ok(w.pos.L_wrist[1]<w.pos.hips[1]+.05&&w.pos.R_wrist[1]<w.pos.hips[1]+.05);assert.ok(Math.abs(lowestPoint(fk(evalLocal(p,'A',0))))<.002);
   // nhìn về phía trước (+Z), không xoay lệch theo clip gốc
   const f=w.pos.L_hip[0]-w.pos.R_hip[0];assert.ok(f>.1,'hông trái ở +X: mặt nhìn +Z')}
  {const {w}=posed('tv:sit-arms-resting-on-knees');assert.ok(w.pos.hips[1]<.75,'ngồi: hông thấp')}
  {const {w}=posed('tv:lay-on-back-left-leg-bent');assert.ok(Math.abs(w.pos.head[1]-w.pos.hips[1])<.35,'nằm: đầu ngang hông')}
  {const {w}=posed('tv:crouch-on-knees-arms-up');for(const s of ['L','R'])assert.ok(w.pos[s+'_wrist'][1]>w.pos.head[1],'quỳ giơ tay: tay trên đầu')}
});

const cam=(c,chars)=>scene({characters:chars||[{id:'A',position:[0,0,0]}],cameraKeys:[[0,c[0],c[1],c[2],'linear',c[3],c[4],c[5],c[6]]]});
const kinds=p=>framingReport(p).items.map(x=>x.type+(x.detail?'/'+x.detail:''));

test('khung hình: toàn thân và cận mặt không báo gì, các lỗi khung được nhận ra',()=>{
  assert.deepEqual(kinds(cam([0,5,5,0,1,0,35])),[]);
  assert.deepEqual(kinds(cam([0,0,1,0,1.55,0,50])),[],'cận mặt hợp lệ');
  assert.deepEqual(kinds(cam([0,0,1.6,0,.6,0,35])),['head']);
  assert.deepEqual(kinds(cam([0,0,3,1.3,1,0,50])),['side/left']);
  assert.deepEqual(kinds(cam([0,5,30,0,1,0,35])),['small']);
  assert.deepEqual(kinds(cam([0,0,.05,0,1.2,0,35])),['inside']);
  assert.deepEqual(kinds(cam([0,0,3,6,1,0,35])),['offscreen']);
  assert.deepEqual(kinds(cam([0,0,2.2,0,1.264,0,35])),['joint/L_knee']);
  assert.deepEqual(kinds(cam([0,0,4,0,1,0,35],[{id:'A',position:[0,0,1]},{id:'B',position:[0,0,-1]}])),['hidden']);
  assert.deepEqual(kinds(cam([0,5,6,0,1,0,35],[{id:'A',position:[0,0,0]},{id:'B',position:[.2,0,0]}])),['close']);
  // khung dọc 9:16 hẹp hơn: cùng góc đó cắt mép
  const p=cam([0,0,3,.7,1,0,50]);assert.equal(framingReport(p,{aspect:16/9}).items.length,0);assert.ok(framingReport(p,{aspect:9/16}).items.some(x=>x.type==='side'||x.type==='offscreen'));
  assert.ok(projectPoint({pos:[0,0,5],back:[0,0,1],right:[1,0,0],up:[0,1,0],fov:40,near:.05},[0,0,0],1).inside);
});

test('khung hình: gộp thành khoảng thời gian, gắn tên shot, báo shot chưa ghép',()=>{
  // camera đi từ toàn thân (0 s) tới mất đầu (1 s)
  const p=scene({duration:2,cameraKeys:[[0,0,5,5,'linear',0,1,0,35],[1,0,0,1.6,'linear',0,.6,0,35],[2,0,0,1.6,'linear',0,.6,0,35]],
    production:{cameras:[{id:'cam-1',name:'Toàn',state:[0,5,5,0,1,0,35]}],shots:[{id:'shot-1',name:'Mở đầu',camera:'cam-1',start:0,end:2}]}});
  const r=framingReport(p),head=r.items.filter(x=>x.type==='head');
  assert.equal(head.length,1,'một khoảng liền');assert.ok(head[0].from>0&&head[0].from<1&&head[0].to===2);
  assert.equal(head[0].shot,'Mở đầu');assert.equal(head[0].severity,'warning');assert.ok(head[0].fix);
  assert.deepEqual(r.uncompiled,['Mở đầu'],'camera timeline khác góc của shot');
});

test('giao diện: nút kiểm tra khung hình, nhóm tư thế Topview, ghi nguồn, importmap',()=>{
  const e=src('engine.js');
  assert.match(e,/\$\('prodFraming'\)\.onclick=/);assert.match(e,/framingReport\(project,\{aspect:W\/H\}\)/);
  assert.match(e,/'Topview · '\+name/);assert.match(e,/\(POSES\[v\]\|\|TOPVIEW_POSES\[v\]\)\?\.label/);
  for(const f of ['index.html','index-webgpu.html']){const h=src(f);
    assert.match(h,/id="prodFraming"/);assert.match(h,/id="poseCredit"[^>]*>[^<]*Topview[^<]*<a href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"/);
    assert.match(h,/"\.\/topview-poses\.js":"\.\/topview-poses\.js\?v=/);assert.match(h,/"\.\/framing\.js":"\.\/framing\.js\?v=/)}
});
