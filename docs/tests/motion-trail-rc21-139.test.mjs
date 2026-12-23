// RC21.139 · Đường chuyển động sửa được: kéo tới đâu điểm nằm đó, ngoài vùng sửa đứng yên, đoạn dày key không lòi gai.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TRAILS,trailKeys,trailPoint,moveTrail,autoReach,footStep} from '../motion-trail.js';
import {runCommands,applyPose} from '../library.js';
import {validate,evalPose,fk} from '../core.js';

const go=(cmds=[],char={})=>{const r=runCommands({version:'0.3',fps:30,duration:6,characters:[],objects:[],tracks:[],cameraKeys:[]},[{op:'character',id:'A',...char},{op:'character',id:'B',position:[3,0,0]},{op:'pose',actor:'B',name:'guard',at:1},...cmds]);for(const x of r.results)assert.equal(x.ok,true,x.error);return r.project};
const poses=(char)=>{const p=go([],char);['guard','punch','guard','crouch','stand'].forEach((n,i)=>applyPose(p,'A',n,i,{ease:'flow'}));return p},walk=go([{op:'motion',actor:'A',name:'walk',at:.4,distance:4}]);
const at=(p,f)=>trailPoint(p,'A',f),cm=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))*100,put=(p,part,f,d,o)=>{const r=moveTrail(p,'A',part,f,d,o);return {q:{...p,tracks:r.tracks},r}};
const jerk=(p,part,a,b)=>{let m=0;for(let k=a;k<=b;k++)m=Math.max(m,Math.hypot(...[0,1,2].map(i=>at(p,k+1)[part][i]-2*at(p,k)[part][i]+at(p,k-1)[part][i]))*100);return m};
const outside=(p,q,lo,hi)=>{let m=0;for(let k=0;k<=180;k++)if(k<lo||k>hi){const a=at(p,k),b=at(q,k);for(const x in a)m=Math.max(m,cm(a[x],b[x]))}return m};

test('sáu đường, đúng điểm; keyframe lấy từ key của chính phần đó',()=>{assert.deepEqual(Object.keys(TRAILS),['head','hips','L_hand','R_hand','L_foot','R_foot']);const p=poses();for(const k in TRAILS)assert.deepEqual(trailKeys(p,'A',k),[0,30,60,90,120],k);assert.ok(at(p,0).head[1]>1.3&&at(p,0).L_foot[1]<.2)});
test('kéo tại key và ở giữa hai key: điểm nằm đúng chỗ thả, ngoài hai key kề không xê dịch',()=>{
 for(const char of [{},{bodyScale:.6,position:[1,0,2],yaw:70},{bodyScale:1.7}]){const p=poses(char),s=char.bodyScale||1;for(const [part,f,d] of [['R_hand',60,[.05,.1,-.05]],['L_hand',45,[0,.12,.05]],['hips',60,[.06,-.08,0]],['head',60,[.04,-.1,.05]],['L_foot',30,[0,.18,.1]],['R_foot',75,[.05,.1,0]]]){const D=d.map(v=>v*s),{q}=put(p,part,f,D),want=at(p,f)[part].map((v,i)=>v+D[i]);assert.ok(cm(at(q,f)[part],want)<.6*s,`${part} @${f} lệch ${cm(at(q,f)[part],want).toFixed(2)}`);const K=[0,30,60,90,120],lo=K.filter(k=>k<f).at(-1)??0,hi=K.find(k=>k>f);assert.ok(outside(p,q,lo,hi)<.02,`${part} lan ra ngoài ${outside(p,q,lo,hi).toFixed(3)}`);assert.deepEqual(validate(q).errors,[]);assert.ok(trailKeys(q,'A',part).includes(f))}}
});
test('đoạn đi bộ dày key: tự kéo mềm, không lòi gai; kéo cứng một key thì có gai (để thấy khác biệt)',()=>{
 for(const [part,d] of [['L_hand',[0,.12,.06]],['head',[0,-.06,0]]]){const f=trailKeys(walk,'A',part).find(k=>k>58),R=autoReach(walk,'A',part,f);assert.equal(R,.25);const soft=put(walk,part,f,d,{reach:R}),hard=put(walk,part,f,d),base=jerk(walk,part,40,90);assert.ok(soft.r.frames.length>=5);assert.ok(cm(at(soft.q,f)[part],at(walk,f)[part].map((v,i)=>v+d[i]))<.6);assert.ok(jerk(soft.q,part,40,90)<base+1.6,`${part} mềm ${jerk(soft.q,part,40,90).toFixed(1)}`);assert.ok(jerk(hard.q,part,40,90)>jerk(soft.q,part,40,90)*3);assert.ok(outside(walk,soft.q,f-12,f+12)<.02)}
 assert.equal(autoReach(poses(),'A','R_hand',30),0);
});
test('bàn chân đang khoá xuống đất: dời cả chỗ đặt chân, không trượt; bước khác của chân đó đứng yên; không kéo xuống dưới sàn',()=>{
 const f=[...Array(120).keys()].find(k=>k>45&&cm(at(walk,k).L_foot,at(walk,k+4).L_foot)<.05&&at(walk,k).L_foot[1]<.1)+2,{q}=put(walk,'L_foot',f,[.1,0,.05],{reach:.25});assert.ok(cm(at(q,f).L_foot,at(walk,f).L_foot.map((v,i)=>v+[.1,0,.05][i]))<.6);const [s,e]=footStep(walk,'A','L_foot',f);assert.ok(s<f-1&&e>f+6,`cả bước ${s}–${e}`);const toe=(p,k)=>fk(evalPose(p,'A',k/30)).pos.L_toe2_0;const slip=(p,k)=>{const a=toe(p,k),b=toe(p,k+1);return Math.hypot(a[0]-b[0],a[2]-b[2])};for(let k=f;k<e-1;k++)assert.ok(slip(q,k)<slip(walk,k)+.003,'mũi chân trượt thêm @'+k);assert.ok(cm(toe(q,e-1),toe(walk,e-1).map((v,i)=>v+[.1,0,.05][i]))<1.5);assert.ok(outside(walk,q,f-24,f+24)<.05);const next=trailKeys(walk,'A','L_foot').filter(k=>k>e&&footStep(walk,'A','L_foot',k))[0];assert.ok(cm(at(q,next).L_foot,at(walk,next).L_foot)<.05,'bước sau đứng yên');
 const p=poses(),low=put(p,'L_foot',30,[0,-.4,0],{floor:true});assert.ok(at(low.q,30).L_foot[1]>=at(p,30).L_foot[1]-.002);
});
test('tay quá tầm: bình thường thì báo thiếu; cho thân vươn theo thì tới nơi và về key sau vẫn êm',()=>{
 const p=poses(),d=[.1,.2,.18],a=put(p,'R_hand',30,d),b=put(p,'R_hand',30,d,{body:true});assert.ok(a.r.missed>.1);assert.ok(b.r.missed<.02);assert.ok(jerk(b.q,'R_hand',1,100)<jerk(p,'R_hand',1,100)+1.5,'không nhảy ở key kế tiếp');assert.ok(outside(p,b.q,0,60)<.02);
});
test('không đụng nhân vật khác và dữ liệu gốc; tham số sai thì báo; giao diện nạp đúng',()=>{
 const p=poses(),before=JSON.stringify(p),{q}=put(p,'hips',45,[0,-.1,0]);assert.equal(JSON.stringify(p),before);assert.equal(JSON.stringify(q.tracks.filter(t=>t.actor==='B')),JSON.stringify(p.tracks.filter(t=>t.actor==='B')));assert.throws(()=>moveTrail(p,'A','tail',0,[0,0,0]));assert.throws(()=>moveTrail(p,'Z','head',0,[0,0,0]));assert.throws(()=>moveTrail(p,'A','head',0,[NaN,0,0]));
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/import\('\.\/motion-trail-ui\.js\?v=/);assert.match(html,/"\.\/motion-trail\.js":/);
});
