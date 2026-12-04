// RC21.14 · Dáng đứng mặc định thả lỏng: chân vẫn chạm sàn, tay không cắm vào đùi, lòng bàn tay quay vào, track hợp lệ.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {fk,Q,IDLE_STAND,IDLE_HANDS,idleStandRot,validate,HAND_PRESETS} from '../core.js';
test('idle stand keeps feet on the floor, hands off the thighs, palms facing in',()=>{
 let w0=fk({pos:[0,0,0],yaw:0,rot:{}}),w=fk({pos:[0,0,0],yaw:0,rot:idleStandRot()});
 for(let s of ['L','R']){let sg=s==='L'?1:-1;
  assert.ok(Math.abs(w.pos[s+'_ankle'][1]-w0.pos[s+'_ankle'][1])<.003,'cổ chân giữ độ cao');
  assert.ok(sg*w.pos[s+'_wrist'][0]>sg*w0.pos[s+'_wrist'][0]+.02,'tay mở khỏi đùi');
  assert.ok(sg*w.pos[s+'_wrist'][0]<.25,'tay không dang quá rộng');
  let n=Q.rot(w.q[s+'_wrist'],Q.rot(Q.inv(w0.q[s+'_wrist']),[0,0,-1]));assert.ok(-sg*n[0]>.7,'lòng bàn tay quay vào thân')}
 assert.ok(HAND_PRESETS[IDLE_HANDS]);
});
test('new character in Animation Studio gets the idle stand as keys at 0 s',()=>{
 let e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');assert.match(e,/q\.characters\.push\(c\);\/\* RC21\.14[^]*?IDLE_STAND[^]*?IDLE_HANDS/);
 let tracks=[];for(let [j,v] of Object.entries(IDLE_STAND))v.forEach((x,i)=>{if(x)tracks.push({actor:'A',joint:j,axis:'xyz'[i],keys:[[0,x,'smooth']]})});for(let s of 'LR')tracks.push({actor:'A',joint:s+'_hand',axis:'preset',keys:[[0,IDLE_HANDS,'smooth']]});
 let p={version:2,fps:30,duration:2,characters:[{id:'A',position:[0,0,0],yaw:0}],objects:[],tracks,cameraKeys:[]};
 assert.deepEqual(validate(p).errors,[]);
 let w=readFileSync(new URL('../workspaces.js',import.meta.url),'utf8');assert.match(w,/poseRot=idleStandRot\(\)/);
});
test('accessory quick slots are measured on the real mesh and calibrated to Xbot',()=>{
 let a=readFileSync(new URL('../3d/accessories.js',import.meta.url),'utf8');
 for(let s of ['hat','ear_l','ear_r','glasses','necklace','brooch','cape','belt'])assert.match(a,new RegExp(`\\n  ${s}: \\[`));
 assert.match(a,/measureSlot\(source, a\.slot\)/);assert.match(a,/getVertexPosition/);
 let e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');assert.match(e,/accFront\?-10\+accHit\.distance/);
});
