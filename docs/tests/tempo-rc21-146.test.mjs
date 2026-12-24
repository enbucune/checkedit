// RC21.146 · Đường tốc độ tự do giữa hai key: chỉnh bao nhiêu cũng không đụng giờ, tư thế của key và các đoạn khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sample,sampleCamera,isEase,easeValue,flowBias,flowSoft,flowTime,flowBezier,tempoEase,tempoPoints,tempoCurve,validate,stringifyProject,migrate} from '../core.js';
import {RAMPS,applyPoints,pointsOf,movePoint,addPoint,removePoint,flipPoints,easeFrom,progress,speeds,balance,endsOf,widest} from '../tempo.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`),SM={ease:'smooth',bias:null,bez:null};
const flow=()=>{const k=[[0,0,'flow'],[1,10,'flow'],[2,30,'flow'],[3,35,'flow']];return {k,bez:flowBezier(k,2)}};

test('nhanh, chậm, nhanh: đúng thứ tự nhịp, tới đúng key đúng giờ',()=>{
 const e=easeFrom(applyPoints(RAMPS.ncn.points,SM),SM);assert.ok(isEase(e),e);near(easeValue(0,e),0);near(easeValue(1,e),1);const v=speeds({ease:e},40),at=u=>v[Math.round(u*40)];assert.ok(at(.13)>1.5&&at(.87)>1.5&&at(.5)<.3,`${at(.13)} ${at(.5)} ${at(.87)}`);
});
test('mọi kiểu nhiều nhịp: hợp lệ, trung bình đúng 1, bắt đầu và kết thúc đúng chỗ',()=>{
 const {bez}=flow();for(const sh of [SM,{ease:'flow',bias:0,bez},{ease:'linear',bias:null,bez:null}])for(const k in RAMPS){const P=applyPoints(RAMPS[k].points,sh),e=easeFrom(P,sh),f=progress({...sh,ease:e});assert.ok(isEase(e),k+e);near(tempoCurve(P).total,1,.002);near(f(0),0);near(f(1),1,1e-6);assert.equal(flowBias(e)!==null,!!sh.bez,'đoạn liền mạch vẫn liền mạch')}
});
test('đoạn liền mạch: đổi nhịp ở giữa mà hai đoạn bên cạnh không nhúc nhích, giá trị ở key không đổi',()=>{
 const {k,bez}=flow(),q=structuredClone(k);q[2][2]=easeFrom(applyPoints(RAMPS.stop.points,{ease:'flow',bias:0,bez}),{ease:'flow',bias:0,bez});for(let t=0;t<=3.0001;t+=.05)if(t<=1||t>=2)near(sample(k,t),sample(q,t),1e-12);assert.ok(Math.abs(sample(k,1.25)-sample(q,1.25))>1);
 let last=10;for(let t=1;t<=2;t+=.01){const v=sample(q,t);assert.ok(v>=last-1e-6,'không tự lùi khi mọi tốc độ đều dương');last=v}
});
test('mở bảng rồi kéo tiếp: dáng cũ còn nguyên, kể cả đoạn liền mạch và các kiểu bezier',()=>{
 for(const ease of ['smooth','linear','easeIn','easeOut','easeInOut','cubic-bezier(0.3,0.1,0.6,0.9)']){const s={ease,bias:null,bez:null},a=progress(s),b=progress({...s,ease:easeFrom(pointsOf(s),s)});for(let u=0;u<=1;u+=.05)near(a(u),b(u),.035)}
 const {k,bez}=flow(),s={ease:'flow',bias:0,bez},q=structuredClone(k);q[2][2]=easeFrom(pointsOf(s),s);for(let t=1;t<=2;t+=.05)near(sample(k,t),sample(q,t),.5);
});
test('kéo điểm: điểm đang kéo và tốc độ ở hai key đúng số, không vượt qua điểm bên cạnh, luôn chia lại cho vừa đoạn',()=>{
 let P=pointsOf(SM);const n=P.length;P=movePoint(P,1,.2,2);near(P[1][1],2,1e-6);near(P[1][0],.2,1e-6);assert.equal(P[0][1],0);assert.equal(P.at(-1)[1],0);near(tempoCurve(P).total,1,.002);P=movePoint(P,2,.05,.3);assert.ok(P[2][0]>P[1][0]);const a=addPoint(P,.62);assert.equal(a.points.length,n+1);assert.equal(removePoint(a.points,a.index).length,n);assert.deepEqual(removePoint(P,0),P,'không bỏ được điểm ở key');assert.equal(addPoint(P,P[1][0]).index,1,'chỗ đã có điểm thì chọn điểm đó');
 assert.deepEqual(flipPoints(flipPoints(P)).map(p=>p[0]),P.map(p=>p[0]));const w=widest(P);assert.ok(w>0&&w<1);let L=P;for(let i=0;i<60;i++)L=addPoint(L,widest(L)).points;assert.ok(L.length<=32);
});
test('đổi kiểu liên tục không làm tốc độ ở key trôi dần',()=>{let s={...SM};for(let i=0;i<30;i++)for(const k in RAMPS)s={...s,ease:easeFrom(applyPoints(RAMPS[k].points,s),s)};assert.deepEqual(endsOf(s),[0,0])});
test('lấy đà và đi lố: lùi / vượt có chừng, đứng yên thì đứng yên thật',()=>{
 const f=k=>progress({ease:easeFrom(applyPoints(RAMPS[k].points,SM),SM)}),R=k=>{const g=f(k);return Array.from({length:201},(_,i)=>g(i/200))};assert.ok(Math.min(...R('wind'))<-.03&&Math.min(...R('wind'))>-.4);assert.ok(Math.max(...R('over'))>1.03&&Math.max(...R('over'))<1.4);const g=f('stop');near(g(.42),g(.58),.002);
});
test('viết sai thì không nhận; lưu, mở lại, kiểm tra project đều qua',()=>{
 for(const e of ['tempo(0:1)','tempo(0:0,1:0)','tempo(0:1,0.5:x,1:1)','tempo(0.1:1,1:1)','tempo(0:1,0.6:1,0.5:1,1:1)','flow(0|0:1,1:1)'])assert.ok(!isEase(e),e);assert.equal(flowSoft('flow(0,0.3|0.2,0.8|0:1,1:1)'),.3);near(flowTime(.5,'flow'),.5);assert.equal(tempoPoints('smooth'),null);
 const e=easeFrom(applyPoints(RAMPS.beat.points,SM),SM),p={version:'0.11',fps:30,duration:2,characters:[{id:'A',color:'#fff',position:[0,0,0],yaw:0}],objects:[],tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,0],[1,20,e]]}],cameraKeys:[[0,0,15,5,'smooth',0,1,0],[1,40,15,5,e,0,1,0]],notes:[]},q=migrate(JSON.parse(stringifyProject(p)));assert.equal(validate(q).errors.length,0,validate(q).errors[0]);near(sample(q.tracks[0].keys,.5),20*easeValue(.5,e));near(sampleCamera(q.cameraKeys,.5,1),40*easeValue(.5,e));
 const sch=JSON.parse(src('motion-schema.json')),pats=[];(function walk(o){if(o&&typeof o==='object'){if(typeof o.pattern==='string'&&/tempo|flow/.test(o.pattern))pats.push(new RegExp(o.pattern));Object.values(o).forEach(walk)}})(sch);const {bez}=flow();for(const x of [e,tempoEase([[0,1],[.5,-.2],[1,2]],bez,.3)])assert.ok(pats.some(r=>r.test(x)),x);
});
test('chia lại: giữ được các số đã ghim nếu còn chỗ bù, không thì co cả đường',()=>{const P=balance([[0,0],[.3,2],[.6,1],[1,0]],[0,1,3]);near(P[1][1],2);near(tempoCurve(P).total,1,.002);const Q=balance([[0,3],[.5,3],[1,3]],[0,1]);near(tempoCurve(Q).total,1,.002)});
test('bảng lớn nối vào timeline, file có trong importmap',()=>{for(const f of ['index.html','index-webgpu.html'])for(const m of ['tempo.js','tempo-ui.js'])assert.ok(src(f).includes(`"./${m}":`),f);assert.match(src('tl-modes.js'),/T\.build\(/);assert.match(src('engine.js'),/dataset\?\.keys==='own'/)});
test('Gộp & làm mượt giữ đường tốc độ tự vẽ; hai đầu đứng yên thì không bỏ hết điểm giữa',async()=>{
 const {mergeSmooth}=await import('../merge-smooth.js'),e=easeFrom(applyPoints(RAMPS.cnc.points,SM),SM),p=()=>({version:'0.11',fps:30,duration:3,characters:[{id:'A',color:'#fff',position:[0,0,0],yaw:0}],objects:[],tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,0],[1,20,e],[2,5,'smooth'],[3,30,'smooth']]}],cameraKeys:[],notes:[],studio:{}}),q=p();mergeSmooth(q,{layer:'motion',from:0,to:3});const ks=q.tracks[0].keys;assert.equal(ks.find(k=>Math.abs(k[0]-1)<1e-6)[2],e);assert.ok(flowBias(ks.at(-1)[2])!==null,'đoạn thường vẫn được làm mượt');
 const P=[[0,0],[.5,1.6],[1,0]];assert.equal(removePoint(P,1),P);
});
