// RC21.20 · Địa hình: khối terrain:true là mặt đất — hông nâng theo bậc, chân khoá lên mặt khối, chân vung chuyển mượt.
import test from 'node:test';
import assert from 'node:assert/strict';
import {evalPose,fk,footGround,groundAt,hasTerrain,fullReport,ankleHeight} from '../core.js';
import {runCommands,bakeProject} from '../library.js';
import {scanCollisionRange} from '../motion-polish.js';
const ANK=.087;
const build=cmds=>{let r=runCommands(null,cmds);assert.ok(r.results.every(x=>x.ok),JSON.stringify(r.results.find(x=>!x.ok)));return r.project};
const hipsY=(p,id,t)=>fk(evalPose(p,id,t)).pos.hips[1];
const gaps=(p,id,t)=>{let w=fk(evalPose(p,id,t));return ['L','R'].map(s=>w.pos[s+'_ankle'][1]-footGround(p,t,w,s))};
const stairs=[{op:'duration',value:5},{op:'world',kind:'stairs',z:1},{op:'character',id:'A',position:[0,0,0],yaw:0},{op:'motion',actor:'A',name:'walk',distance:2.4,at:.3}];

test('không có khối terrain dưới chân thì tư thế y như cũ',()=>{
 let cmds=[{op:'duration',value:3},{op:'character',id:'A',position:[0,0,0],yaw:0},{op:'motion',actor:'A',name:'walk',distance:1.5,at:.2}];
 let flat=build(cmds),far=build([...cmds,{op:'object',name:'Bục xa',size:[1,.3,1],position:[8,.15,8],terrain:true}]);
 assert.equal(hasTerrain(flat),false);assert.equal(hasTerrain(far),true);
 for(let t=0;t<=3;t+=.1){let a=evalPose(flat,'A',t),b=evalPose(far,'A',t);assert.deepEqual(b.pos,a.pos);for(let j in a.rot)a.rot[j].forEach((v,k)=>assert.ok(Math.abs(v-b.rot[j][k])<1e-9,j))}
});

test('groundAt: mặt trên cao nhất, tính cả khối xoay (dốc)',()=>{
 let p=build([{op:'world',kind:'stairs'},{op:'world',kind:'ramp',x:4}]);
 assert.ok(Math.abs(groundAt(p,0,0,.16)-.14)<1e-9);assert.ok(Math.abs(groundAt(p,0,0,1.76)-.84)<1e-9);assert.equal(groundAt(p,0,0,-.5),0);
 let lo=groundAt(p,0,4,-.9),hi=groundAt(p,0,4,.9);assert.ok(hi>lo+.3,`dốc cao dần theo +Z: ${lo} → ${hi}`);
});

test('đi lên cầu thang 6 bậc: hông lên 0,84 m, chân đặt đúng mặt bậc, không xuyên, không giật',()=>{
 let p=build(stairs),h0=hipsY(p,'A',0),h1=hipsY(p,'A',5);
 assert.ok(Math.abs(h1-h0-.84)<.01,`hông ${h0} → ${h1}`);
 let ct=p.tracks.filter(t=>t.actor==='A'&&t.axis==='contact');
 for(let tr of ct)for(let k of tr.keys)if(k[1]>=.5){let t=k[0]+.02,s=tr.joint[0],g=gaps(p,'A',t)['LR'.indexOf(s)];assert.ok(Math.abs(g-ANK)<.006,`chân ${s} đặt ở ${t}: cổ chân cách mặt bậc ${g}`)}
 let prev=h0;for(let i=1;i<=150;i++){let h=hipsY(p,'A',i/30);assert.ok(Math.abs(h-prev)<.06,`hông nhảy ${(h-prev).toFixed(3)} m ở ${i}/30`);prev=h}
 for(let t=0;t<=5;t+=1/30)for(let g of gaps(p,'A',t))assert.ok(g>ANK-.005,`chân lún dưới mặt bậc ở ${t}: ${g}`);
 let rep=fullReport(p);assert.equal(rep.summary.errors+rep.summary.warnings,0);
 let deep=scanCollisionRange(p,'A',0,5).events.filter(e=>e.kind==='object'&&!(/^[LR]_(ankle|toe)/.test(e.joint)&&e.depth<=.06));assert.deepEqual(deep,[]);
});

test('người chỉ có pose đứng trong vùng bục được nâng lên mặt bục; đi xuống dốc cũng mượt',()=>{
 let p=build([{op:'duration',value:2},{op:'world',kind:'platform',x:3},{op:'character',id:'B',position:[3,0,0],yaw:0},{op:'pose',actor:'B',name:'guard',at:0}]);
 for(let g of gaps(p,'B',1))assert.ok(Math.abs(g-ANK)<.04,g);assert.ok(hipsY(p,'B',1)>1.2);
 let d=build([{op:'duration',value:5},{op:'world',kind:'ramp',z:0},{op:'character',id:'A',position:[0,0,1.2],yaw:180},{op:'motion',actor:'A',name:'walk',distance:2.6,at:.3}]);
 let a=hipsY(d,'A',0),b=hipsY(d,'A',5);assert.ok(a-b>.2,`xuống dốc: hông ${a} → ${b}`);
 let prev=a;for(let i=1;i<=150;i++){let h=hipsY(d,'A',i/30);assert.ok(Math.abs(h-prev)<.06);prev=h}
});

test('bake giữ độ cao một lần (bỏ cờ terrain ở bản bake)',()=>{
 let p=build(stairs),b=bakeProject(p).project;assert.ok(!b.objects.some(o=>o.terrain));
 assert.ok(Math.abs(fk(evalPose(b,'A',4.5)).pos.hips[1]-hipsY(p,'A',4.5))<.005);
});
