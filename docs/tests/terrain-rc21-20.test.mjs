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

// RC21.21 · bàn chân nghiêng theo mặt dốc; bộ nhớ tạm không làm kết quả cũ khi sửa cảnh.
const slope=(rx,extra=[],style)=>{let a=-rx*Math.PI/180;return build([{op:'duration',value:5},{op:'object',name:'Dốc',size:[2,.1,6],position:[0,3.5*Math.sin(a)-.05/Math.cos(a),3.5],rotation:[rx,0,0],terrain:true},{op:'character',id:'A',position:[0,0,0],yaw:0},{op:'motion',actor:'A',name:'walk',distance:3.5,at:.3,...(style?{style}:{})},...extra])};
const footPitch=(w,s)=>{let a=w.pos[s+'_ankle'],b=w.pos[s+'_toe2_1'];return Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2]))*180/Math.PI};
test('dốc 15°: bàn chân đặt nằm theo mặt dốc, mũi chạm mặt dốc, cổ chân cách mặt 8,7/cos15° cm',()=>{
 let flat=slope(0,[],'simple')/* RC21.134: sàn phẳng giờ đi dáng mới, lên dốc vẫn đi cách cũ → so cùng một cách đi */,p=slope(-15),n=0;assert.ok(hipsY(p,'A',4)-hipsY(flat,'A',4)>.5,'đã thật sự đi lên dốc');
 for(let tr of p.tracks.filter(t=>t.actor==='A'&&t.axis==='contact'))for(let k of tr.keys){if(!(k[1]>=.5&&k[0]>.9&&k[0]<3.5))continue;let t=k[0]+.05,s=tr.joint[0],w=fk(evalPose(p,'A',t)),wf=fk(evalPose(flat,'A',t)),a=w.pos[s+'_ankle'],b=w.pos[s+'_toe2_1'];
  let d=footPitch(w,s)-footPitch(wf,s),ga=groundAt(p,t,a[0],a[2]),gb=groundAt(p,t,b[0],b[2]);
  assert.ok(Math.abs(Math.abs(d)-15)<1.5,`chân ${s} @${t}: nghiêng ${d.toFixed(1)}°`);assert.ok(Math.abs(b[1]-gb-(wf.pos[s+'_toe2_1'][1]))<.006,`mũi chân cách mặt dốc ${(b[1]-gb).toFixed(3)}`);assert.ok(Math.abs(a[1]-ga-ANK/Math.cos(15*Math.PI/180))<.006);n++}
 assert.ok(n>=5);let rep=fullReport(p);assert.equal(rep.summary.errors,0);
});
test('người đứng yên (chỉ pose) trên dốc cũng đặt bàn chân theo mặt dốc',()=>{
 let p=build([{op:'duration',value:1},{op:'object',name:'Dốc',size:[3,.1,3],position:[0,.4,0],rotation:[-12,0,0],terrain:true},{op:'character',id:'B',position:[0,0,0],yaw:0},{op:'pose',actor:'B',name:'stand',at:0}]);
 let w=fk(evalPose(p,'B',.5));for(let s of ['L','R']){let a=w.pos[s+'_ankle'],b=w.pos[s+'_toe2_1'];assert.ok(b[1]-groundAt(p,.5,b[0],b[2])<.01&&b[1]-groundAt(p,.5,b[0],b[2])>-.01,`mũi ${s}`)}
});
test('bộ nhớ tạm chỉ sống trong một lần tính: dời bậc thì kết quả đổi ngay',()=>{
 let p=build(stairs),h=hipsY(p,'A',4.5);for(let o of p.objects)o.position[1]+=.1,o.size[1]+=.2;
 assert.ok(Math.abs(hipsY(p,'A',4.5)-h-.2)<.01);
 let flat=build(stairs.map(c=>c.op==='world'?{op:'duration',value:5}:c)),t0=performance.now();for(let i=0;i<300;i++)evalPose(p,'A',i/60);let tt=(performance.now()-t0)/300;assert.ok(tt<2,`${tt} ms / lần`);
});
test('dốc 15°: suốt cảnh mũi chân không lún vào mặt dốc quá 1,5 cm (như trên sàn phẳng), check sạch',()=>{
 let p=slope(-15),worst=0;for(let i=0;i<=300;i++){let t=i/60,w=fk(evalPose(p,'A',t));for(let s of ['L','R']){let b=w.pos[s+'_toe2_1'],h=groundAt(p,t,b[0],b[2]);worst=Math.min(worst,b[1]-h)}}
 assert.ok(worst>-.016,`mũi chân lún ${worst.toFixed(3)} m`);let rep=fullReport(p);assert.equal(rep.summary.errors+rep.summary.warnings,0);
});
