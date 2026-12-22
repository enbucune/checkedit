// RC21.128 · Kiểu 'flow' (Liền mạch): đi xuyên qua keyframe, không khựng lại ở từng key.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sample,sampleCamera,flatCameraKeys,flowBezier,easeValue,isEase,validate,optimize,evalLocal} from '../core.js';
import {newProject,extractClip} from '../library.js';
import {independentEdits} from '../independent-keys.js';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const speed=(k,t,h=1e-5)=>(sample(k,t+h)-sample(k,t-h))/(2*h);
const keys=(vals,e)=>vals.map((v,i)=>[i,v,e]);
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,`${a} ≠ ${b}`);
const scene=(tracks,more={})=>({...newProject({duration:4}),fps:30,characters:[{id:'A',name:'A',position:[0,0,0],yaw:0,color:'#ffffff'}],tracks,...more});

test('smooth dừng ở mỗi key, flow giữ nguyên vận tốc khi đi qua key',()=>{
  const v=[0,30,60,90];
  near(speed(keys(v,'smooth'),1),0,1e-2);near(speed(keys(v,'smooth'),2),0,1e-2);
  near(speed(keys(v,'flow'),1),30,1e-2);near(speed(keys(v,'flow'),2),30,1e-2);
  for(let t=.3;t<2.7;t+=.05)assert.ok(speed(keys(v,'flow'),t)>18,'không có chỗ nào khựng giữa đường, t='+t);
});

test('flow: đúng giá trị tại key, không vọt quá, đổi chiều / đứng yên / hai đầu thì dừng',()=>{
  const k=[[0,0,'flow'],[.4,50,'flow'],[1.5,55,'flow'],[2,20,'flow'],[3,20,'flow'],[3.5,-40,'flow']];
  for(const [t,v] of k)near(sample(k,t),v);
  for(let i=1;i<k.length;i++)for(let s=0;s<=50;s++){const x=sample(k,k[i-1][0]+(k[i][0]-k[i-1][0])*s/50),lo=Math.min(k[i-1][1],k[i][1]),hi=Math.max(k[i-1][1],k[i][1]);assert.ok(x>=lo-1e-9&&x<=hi+1e-9)}
  near(speed(k,1.5),0,.05);assert.equal(sample(k,2.5),20);near(speed(k,1e-4),0,.2);
  near(sample([[0,0],[1,10,'flow']],.25),10*easeValue(.25,'smooth'));
});

test('flow nối đúng vận tốc với đoạn kề dùng kiểu khác',()=>{
  const side=(k,t,d)=>(sample(k,t+d)-sample(k,t))/d;
  for(const e of ['linear','smooth','easeIn','strike']){const k=[[0,0],[1,30,e],[2,80,'flow'],[3,120,'flow']];near(side(k,1,-1e-6),side(k,1,1e-6),.01)}
  // đoạn trước lao vào quá gắt so với đoạn sau: ưu tiên không vọt quá giá trị key hơn là giữ nguyên vận tốc
  {const k=[[0,0],[1,30,'easeIn'],[2,50,'flow'],[3,90,'flow']];near(side(k,1,1e-6),60,.01);for(let u=0;u<=1;u+=.02)assert.ok(sample(k,1+u)<=50+1e-9)}
  for(const e of ['linear','smooth','easeOut']){const k=[[0,0],[1,30,'flow'],[2,60,e]];near(side(k,1,-1e-6),side(k,1,1e-6),.01)}
});

test('2 chấm đỏ của đoạn flow vẽ đúng đường cong đang chạy',()=>{
  const k=[[0,0,'flow'],[1,10,'flow'],[2,45,'flow'],[3,60,'flow']],b=flowBezier(k,2);
  for(let u=0;u<=1;u+=.1)near(10+35*easeValue(u,`cubic-bezier(${b})`),sample(k,1+u),.05);
  assert.deepEqual(flowBezier([[0,5],[1,5,'flow']],1),[.333,0,.667,1]);
});

test('camera flow: không khựng, và bản dựng nhiều cam khớp cam gốc ở mọi frame',()=>{
  const cam=[0,20,40,75].map((a,i)=>[i,a,10,5-i*.4,'flow',0,1,0]),v=(sampleCamera(cam,1+1e-5,1)-sampleCamera(cam,1-1e-5,1))/2e-5;
  assert.ok(v>19);
  const other=[[0,-30,10,4,'smooth',0,1,0]],p=scene([],{cameraKeys:cam,cameraRig:{cams:[{id:'c1',name:'1',keys:[]},{id:'c2',name:'2',keys:other}],cuts:[[0,'c1'],[1,'c2'],[2,'c1']],edit:'c1'}}),flat=flatCameraKeys(p);
  for(let f=0;f<=90;f++){const t=f/30;if(t>=1&&t<2)continue;for(const i of [1,2,3])near(sampleCamera(flat,t+(f===60?1e-9:0),i),sampleCamera(cam,t,i),1e-6)}
});

test('lưu clip từ giữa dãy key flow giữ đúng chuyển động ở mọi frame',()=>{
  const p=scene([{actor:'A',joint:'head',axis:'y',keys:keys([0,20,45,60,80],'flow')}]),clip=extractClip(p,'A',1,3,{name:'x'}),ch=clip.channels['head.y'];
  for(let f=1;f<=60;f++)near(sample(ch,f/30),evalLocal(p,'A',1+f/30).rot.head[1],1e-3);
});

test('chỉnh xen giữa đoạn flow: key chặn không tạo thêm chỗ dừng; optimize không đổi chuyển động',()=>{
  const p=scene([{actor:'A',joint:'head',axis:'y',keys:[[0,0,'flow'],[4,80,'flow']]},{actor:'A',joint:'neck',axis:'x',keys:keys([0,5,9,3,0],'flow')}]);
  const q={...p,tracks:independentEdits(p,2,[{actor:'A',joint:'head',axis:'y',value:44}],'flow').tracks},k=q.tracks.find(t=>t.joint==='head').keys;
  assert.deepEqual(k.map(x=>x[0]),[0,1,2,3,4]);for(const t of [1,2,3])assert.ok(speed(k,t)>8,'không khựng tại '+t);
  assert.deepEqual(validate(q).errors,[]);const o=optimize(q).project;for(let t=0;t<=4;t+=.1)assert.deepEqual(evalLocal(o,'A',t).rot.head,evalLocal(q,'A',t).rot.head);
});

test('giao diện: key mới mặc định Liền mạch, có nút ở cả hai trang, schema và bảng kiểu có flow',()=>{
  assert.ok(isEase('flow'));
  assert.ok(JSON.parse(src('motion-schema.json')).$defs.ease.anyOf[0].enum.includes('flow'));assert.ok(JSON.parse(src('director-catalog.json')).eases.includes('flow'));
  for(const f of ['index.html','index-webgpu.html']){const h=src(f);assert.match(h,/<select id="ease"><option value="flow">/);for(const id of ['segFlow','segFlowAll'])assert.equal(h.split(`id="${id}"`).length,2,f+' '+id)}
  assert.match(src('engine.js'),/\$\('segFlowAll'\)\.onclick/);assert.match(src('graph-editor.js'),/\['flow', 'Liền mạch'\]/);
});
