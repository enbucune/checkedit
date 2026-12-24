// RC21.146 · Thanh mục trên timeline: Keyframe, Nhanh chậm, Giữ dáng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {height,unheight,peak,hill,dragHill,rowsOf,keyHold} from '../tl-modes.js';
import {speeds,progress} from '../tempo.js';
import {addHold,setHold,holdTimes} from '../holds.js';
import {isEase,validate} from '../core.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`);
const scene=()=>({version:'0.11',fps:30,duration:10,characters:[{id:'A',color:'#fff',position:[0,0,0],yaw:0}],objects:[],tracks:[],cameraKeys:[],notes:[]});

test('đồi tốc độ: đều thì bằng phẳng, nhanh dần thì dốc lên cuối, chậm dần thì cao ở đầu',()=>{
 const flat=speeds({ease:'linear'});assert.ok(Math.max(...flat)-Math.min(...flat)<1e-6);near(height(1),.5);near(unheight(height(1.8)),1.8,1e-6);
 const a=speeds({ease:'easeIn'}),b=speeds({ease:'easeOut'});assert.ok(a.at(-1)>a[0]+1);assert.ok(b[0]>b.at(-1)+1);near(peak({ease:'linear'}).u,.5);assert.ok(peak({ease:'smooth'}).u>.4&&peak({ease:'smooth'}).u<.6);
});
test('kéo đỉnh đồi: đỉnh theo tay cả ngang lẫn dọc, kết quả luôn là kiểu chuyển động hợp lệ',()=>{
 for(const u of [0,.2,.5,.8,1])for(const h of [.6,.75,.9]){const e=dragHill({ease:'smooth',bias:null},u,h);assert.ok(isEase(e),e);const k=peak({ease:e});assert.ok(Math.abs(k.u-u)<(h>.7?.11:.25),`${u} ra ${k.u}`);const f=progress({ease:e});let last=-1e-9;for(let i=0;i<=20;i++){const v=f(i/20);assert.ok(v>=last-1e-3,'không giật lùi');last=v}near(f(0),0,1e-3);near(f(1),1,1e-3)}
 assert.equal(dragHill({ease:'smooth',bias:null},.5,.3),'linear');for(const v of hill(.5,1))assert.ok(v>=0&&v<=1);
});
test('đoạn liền mạch kéo đỉnh vẫn liền mạch, chỉ dồn nhịp về đầu hay cuối',()=>{
 const s={ease:'flow',bias:0,bez:[.333,0,.667,1]};assert.match(dragHill(s,.1,.9),/^flow\(0\./);assert.match(dragHill(s,.9,.2),/^flow\(-0\./);assert.equal(dragHill(s,.5,.9),'flow');
});
test('giữ dáng chồng giờ nhau thì xếp hàng riêng, không chồng thì chung một hàng',()=>{
 const n=(t,until)=>({t,until}),r=rowsOf([n(3,4),n(0,2),n(1,3)]);assert.deepEqual(r.map(x=>[x.n.t,x.row]),[[0,0],[1,1],[3,0]]);
});
test('đặt bốn key giữ dáng tại đầu phát: đúng giây, các key kia đứng yên',()=>{
 const p=scene(),n=addHold(p,{actor:'A',at:3,seconds:2,up:.5,down:.6}),T=()=>holdTimes(n),put=(k,t)=>{const c=keyHold(T(),k,t,30);assert.ok(!c.error,c.error);setHold(p,n,c)},ends=()=>{const t=T();return [n.t,t.at,t.at+t.seconds,n.until]},want=v=>ends().forEach((x,i)=>near(x,v[i],.021));
 want([2.5,3,5,5.6]);put('off',4.2);want([2.5,3,4.2,5.6]);put('end',5);want([2.5,3,4.2,5]);put('up',2);want([2,3,4.2,5]);put('at',3.2);want([2,3.2,4.2,5]);
 put('off',6);want([2,3.2,6,6.8]);put('up',4);assert.ok(Math.abs(n.t-4)<.021,'sau lúc tới nơi thì dời cả khối');assert.equal(validate(p).errors.length,0);
 assert.ok(keyHold(T(),'off',T().at-.5,30).error);assert.ok(keyHold(T(),'end',T().at,30).error);
});
test('nạp đúng thứ tự, dùng chung thẻ chỉnh đoạn, không tạo bản thứ hai',()=>{
 const h=src('index.html');assert.match(h,/look-ui\.js\?v=[^']+'\)\)\.then\(\(\)=>import\('\.\/tl-modes\.js\?v=/);for(const f of ['index.html','index-webgpu.html'])assert.match(src(f),/"\.\/tl-modes\.js":/);const e=src('engine.js');assert.match(e,/__amsSeg=\{times:/);const s=src('tl-modes.js');for(const id of ['segScope','segPlay','segEases','segFlow'])assert.ok(s.includes(id),id);assert.ok(!/[↔→←]/.test(s.replace(/^\s*\/[/*].*$/gm,'').replace(/=>/g,'')),'không dùng ký hiệu mũi tên trong chữ');
});
test('kéo khối giữ dáng đo bề rộng theo dải key, không theo hàng ghi chú (hàng đó có lúc ẩn)',()=>{const h=src('holds-ui.js');assert.match(h,/g\.px = \$\('rail'\)\.clientWidth/);assert.ok(!/g\.px = \$\('notes'\)/.test(h));const p=scene(),n=addHold(p,{actor:'A',at:3});setHold(p,n,{up:0});assert.ok(!Object.is(n.hold.in,-0))});
