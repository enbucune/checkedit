// RC21.133 · Không gì xuyên sàn, lúc đang kéo cũng như khi xem / xuất; thả tay không bật.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fk,evalPose,ankleHeight,jointLimit,JOINTS,migrate} from '../core.js';
import {newProject,POSES,applyPose} from '../library.js';
import {bodyCollide} from '../collide.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),P={characters:[{id:'A',position:[0,0,0]}],tracks:[],objects:[],studio:{collide:{self:false,props:false}}},D=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
let sd=9;const R=(a,b)=>{sd=(sd*16807)%2147483647;return a+(b-a)*sd/2147483647};
const mk=(pos,rot)=>({pos,yaw:0,bodyScale:1,rot}),run=l=>{bodyCollide(P,'A',0,l);return fk(l).pos};
const feet=JOINTS.filter(j=>/_(ankle|toe\d_\d)$/.test(j)),hands=JOINTS.filter(j=>/_(wrist|finger\d_\d)$/.test(j));

test('dáng ngẫu nhiên cắm xuống đất: sau khi chặn thì bàn chân, bàn tay, thân, đầu đều nằm trên sàn; chạy lần hai không đổi',()=>{
  for(let n=0;n<150;n++){const rot={};for(const s of 'LR')Object.assign(rot,{[s+'_hip']:[R(-110,40),R(-15,15),R(-20,20)],[s+'_knee']:[R(0,140),0,0],[s+'_ankle']:[R(-40,40),0,0],[s+'_shoulder']:[R(-100,40),0,R(-30,30)],[s+'_elbow']:[R(-120,0),0,0],[s+'_wrist']:[R(-40,40),0,0]});rot.chest=[R(-10,40),R(-20,20),0];
    const l=mk([0,R(-.75,.05),0],rot),w=run(l);for(const j of feet)assert.ok(w[j][1]>-.004,`${j} ${w[j][1]}`);for(const j of hands)assert.ok(w[j][1]>-.004,`${j} ${w[j][1]}`);for(const j of ['hips','chest','head','L_knee','R_knee'])assert.ok(w[j][1]>.01,`${j} ${w[j][1]}`);
    const c=structuredClone(l),v=run(c);for(const j of [...feet,...hands,'hips'])assert.ok(D(v[j],w[j])<.004,`${j} lần hai lệch ${D(v[j],w[j])}`)}
});

test('kéo chân xuống sàn: liền mạch từng chút, bàn chân lăn phẳng dần, không nhảy; đứng thẳng thì không bị nâng',()=>{
  const rest=run(mk([0,0,0],{}));assert.ok(Math.abs(rest.L_ankle[1]-ankleHeight(null))<1e-6,'đứng yên: chân sát sàn, không lơ lửng');
  let prev=null;for(let h=40;h>=0;h-=.5){const w=run(mk([0,-.02,0],{L_hip:[-h,0,0],L_knee:[2*h,0,0],L_ankle:[10,0,0]}));if(prev)for(const j of ['L_ankle','L_toe2_1','R_ankle'])assert.ok(D(prev[j],w[j])<.03,`${j} nhảy ${D(prev[j],w[j])} ở ${h}`);prev=w;const l=w.L_toe2_1[1];assert.ok(l>-.002)}
});

test('dáng thư viện chạm sàn sẵn thì giữ nguyên',()=>{
  for(const n of ['stand','guard','punch','sit','crouch','kick'])if(POSES[n]){const p={...newProject({duration:1}),fps:30,characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],tracks:[]};applyPose(p,'A',n,0,{ground:true});p.studio={collide:false};const a=fk(evalPose(p,'A',0)).pos;p.studio={collide:{self:false,props:false}};const b=fk(evalPose(p,'A',0)).pos;for(const j of ['hips','L_ankle','R_ankle','head'])assert.ok(D(a[j],b[j])<.03,`${n} ${j} ${D(a[j],b[j])}`)}
});

test('tắt chống xuyên sàn thì không chặn; khung 3D dùng cùng bộ chặn lúc đang kéo và giữ khung nhìn suốt lần kéo',()=>{
  const l=mk([0,-.5,0],{}),q={...P,studio:{collide:{floor:false,props:false,self:false}}};bodyCollide(q,'A',0,l);assert.equal(l.pos[1],-.5);
  const e=src('engine.js');assert.match(e,/applyDraft\(\);guardDraft\(\);applyPins\(\)/);assert.match(e,/if\(\(drag\?\.ik\|\|dragView\.hold\)&&dragView\.rect\)/);assert.match(e,/aboveFloor\(hit\.add\(ik\.offset\)/);
});

test('mã nguồn: kéo hông và đầu dưới thanh lưng dùng chung bộ giải lõi; bắp tay đang chọn có mũi tên mặt trước + góc vặn',()=>{
  const e=src('engine.js');assert.match(e,/barDrag\.hip=\{plane,root:a\.root,\.\.\.beginHipIK\(a,h\.knob\)\}/);assert.match(e,/const r=solveHinge\(w,l,g\.up,g\.mid,g\.end,T,q,g\.pole,1\)/);assert.match(e,/function renderDial\(\)/);assert.match(e,/ra ngoài':'vào trong/);
});
