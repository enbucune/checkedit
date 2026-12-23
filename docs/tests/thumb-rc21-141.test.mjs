// RC21.141 · Ngón cái gập chéo qua lòng bàn tay (trước đây quặt ngược ra ngoài khi nắm).
import test from 'node:test';
import assert from 'node:assert/strict';
import {presetAngles,thumbFlex,thumbFlexOf,THUMB_HINGE,HAND_PRESETS,OFFSET,jointLimit,fk,Q,V} from '../core.js';
import {gripAngles,solveFingerTip,fingerTip,fingerVars,fingerRot,DIP_RATIO} from '../hand-ik.js';
import {runCommands} from '../library.js';

// điểm các đốt của một ngón trong hệ bàn tay (cm); tay trái lật lại thành tay phải để so chung
const hand=(side,rotOf)=>{const rot={};for(const [j,v] of Object.entries(rotOf))rot[j]=Array.isArray(v)?v:[v.x,v.y,v.z];const w=fk({pos:[0,0,0],yaw:0,bodyScale:1,rot}),W=w.pos[side+'_wrist'],q=Q.inv(w.q[side+'_wrist']),m=side==='L'?-1:1,loc=p=>{const v=Q.rot(q,V.sub(p,W));return [v[0]*m*100,v[1]*100,v[2]*100]};return f=>[0,1,2].map(b=>loc(w.pos[`${side}_finger${f}_${b}`])).concat([loc(fingerTip({pos:[0,0,0],yaw:0,bodyScale:1,rot},side,f))])};
const near=(p1,q1,p2,q2)=>{let m=1e9;for(let i=0;i<=24;i++)for(let j=0;j<=24;j++)m=Math.min(m,V.len(V.sub(V.lerp(p1,q1,i/24),V.lerp(p2,q2,j/24))));return m};
const gap=(h,seg,f,b)=>near(h(0)[seg],h(0)[seg+1],h(f)[b],h(f)[b+1]);

test('nắm đấm, chỉ tay, cầm kiếm: ngón cái nằm trước các ngón, đầu ngón vắt ngang chứ không chĩa ra ngoài',()=>{
 for(const side of ['L','R'])for(const name of ['fist','point','sword']){const h=hand(side,presetAngles(name,side)),T=h(0);assert.ok(T[3][0]<1.2,`${name} ${side}: đầu ngón cái ra ngoài ${T[3][0].toFixed(1)} cm`);assert.ok(T[3][1]<-6.3,`${name} ${side}: quặt về cổ tay`);assert.ok(T[3][2]<-5,`${name} ${side}: phải ở mặt trước lòng tay`);assert.ok(T[2][0]>T[3][0],'gập từ ngoài vào trong')}
});
test('chạm sát mà không xuyên ngón nào; tay trái đối xứng tay phải; góc trong giới hạn khớp',()=>{
 for(const name of ['fist','point','sword']){const R=hand('R',presetAngles(name,'R')),L=hand('L',presetAngles(name,'L'));for(let f=0;f<5;f++)R(f).forEach((p,i)=>assert.ok(V.len(V.sub(p,L(f)[i]))<.02/* khung xương gốc của Xbot lệch sẵn 0,003 cm */,name+' đối xứng'));
  let least=1e9;for(let seg=1;seg<3;seg++)for(let f=1;f<5;f++)for(let b=0;b<3;b++)least=Math.min(least,gap(R,seg,f,b));assert.ok(least>1.45,`${name} xuyên: tâm cách ${least.toFixed(2)} cm`);assert.ok(Math.min(gap(R,2,1,1),gap(R,2,2,1),gap(R,2,1,2),gap(R,2,2,2))<2.1,name+' không chạm ngón nào');
  for(const side of 'LR')for(let b=0;b<3;b++){const j=`${side}_finger0_${b}`,a=presetAngles(name,side)[j];for(const x of 'xyz'){const [lo,hi]=jointLimit(j,x);assert.ok(a[x]>=lo&&a[x]<=hi,`${name} ${j}.${x} = ${a[x]}`)}}}
});
test('thanh Nắm từ 0 tới 100 %: ngón cái khép sau, không quệt sâu vào ngón trỏ',()=>{
 for(const side of 'LR')for(let a=0;a<=1.001;a+=.05){const h=hand(side,gripAngles(side,a));for(let seg=1;seg<3;seg++)for(let b=0;b<3;b++)assert.ok(gap(h,seg,1,b)>1.2,`${side} ${Math.round(a*100)} %`)}
});
test('trục gập riêng: đọc lại đúng độ gập, kéo đầu ngón cái bằng IK từ nắm đấm không nhảy dáng',()=>{
 const d=V.norm(OFFSET.R_finger0_1);assert.ok(Math.abs(V.len(THUMB_HINGE)-1)<1e-6);assert.ok(Math.abs(V.dot(THUMB_HINGE,d))<1e-6,'vuông góc với ngón');for(const s of 'LR')for(const v of [-10,0,25,58])assert.ok(Math.abs(thumbFlexOf(s,thumbFlex(s,v))-v)<.01);assert.equal(DIP_RATIO,.75);
 for(const side of 'LR'){const g=gripAngles(side,1),p={pos:[0,0,0],yaw:0,bodyScale:1,rot:g},same=fingerRot(g,side,0,fingerVars(g,side,0));for(const j in same)same[j].forEach((v,i)=>assert.ok(Math.abs(v-g[j][i])<.02,j));const v=fingerVars(g,side,0),goal={...p,rot:{...g,...fingerRot(g,side,0,[v[0]+5,v[1]-14,v[2]*.8])}},r=solveFingerTip(p,side,0,fingerTip(goal,side,0));assert.ok(r.error<.001,'lệch '+r.error);for(const j in r.rot)r.rot[j].forEach((v,i)=>assert.ok(Math.abs(v-g[j][i])<40,j+' nhảy'))}
});
test('lệnh hand và cảnh cũ dùng tên dáng nhận ngay dáng mới',()=>{
 const p=runCommands({version:'0.3',fps:30,duration:2,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A'},{op:'hand',actor:'A',side:'R',preset:'fist',at:0}]).project;assert.ok(p.tracks.some(t=>t.axis==='preset'&&t.keys.some(k=>k[1]==='fist')));for(const k of ['open','relaxed','fist','sword','point'])assert.ok(HAND_PRESETS[k].label);
});
