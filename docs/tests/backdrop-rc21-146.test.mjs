// RC21.146 · Phông nền, phông xanh, khung xuất. Dữ liệu thuần; phần hình thử bằng trình duyệt.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {KINDS,CHROMA,OUTPUTS,backdropOf,setBackdrop,activeBackdrop,keepObject,carried,frameIn,plateRect,plateTime,keyClash,hexRGB} from '../backdrop.js';
import {grabObject,addObject,runCommands} from '../library.js';
import {migrate,validate,stringifyProject} from '../core.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`);
const scene=()=>({version:'0.11',fps:30,duration:4,characters:[{id:'A',color:'#66ccff',position:[0,0,0],yaw:0},{id:'B',color:'#ff8844',position:[1,0,0],yaw:0}],objects:[],tracks:[],cameraKeys:[],notes:[],studio:{footPlant:true,lighting:'day'}});

test('mặc định là cảnh 3D, không ghi gì thừa vào project, giữ nguyên cài đặt khác',()=>{
 const p=scene();assert.equal(activeBackdrop(p),null);setBackdrop(p,{kind:'green'});assert.deepEqual(p.studio,{footPlant:true,lighting:'day',backdrop:{kind:'green'}});setBackdrop(p,{kind:'scene'});assert.deepEqual(p.studio,{footPlant:true,lighting:'day'});
 assert.throws(()=>setBackdrop(p,{kind:'xyz'}));assert.throws(()=>setBackdrop(p,{chroma:'xanh'}));p.studio.backdrop='hỏng';assert.equal(backdropOf(p).kind,'scene');p.studio.backdrop={kind:'image',zoom:'NaN',image:{id:''}};const b=backdropOf(p);assert.equal(b.zoom,1);assert.equal(b.image,null);
});
test('đổi qua lại giữa các kiểu không mất ảnh đã chọn; lưu mở lại còn nguyên',()=>{
 const p=scene();setBackdrop(p,{kind:'image',image:{id:'i1',name:'rung.png',ratio:1.5},zoom:1.4,blur:.2});setBackdrop(p,{kind:'green'});setBackdrop(p,{kind:'image'});const q=migrate(JSON.parse(stringifyProject(p))),b=activeBackdrop(q);assert.equal(b.file.id,'i1');assert.equal(b.zoom,1.4);assert.equal(b.blur,.2);assert.equal(validate(q).errors.length,0);
});
test('phông xanh: đúng số màu, mặc định không bóng, chỉ nhân vật và đồ đang cầm',()=>{
 const p=scene();addObject(p,{name:'Tường',position:[0,1,-2],size:[4,2,.2]});const i=addObject(p,{name:'Kiếm',shape:'sword',position:[0,1,0],size:[1,.05,.1]});grabObject(p,i,'A','R_wrist',1);const v=addObject(p,{name:'Vách',size:[1,1,1]});p.objects[v].visual={kind:'rock'};
 for(const f of ['green','alpha']){const b=activeBackdrop(p,f);assert.equal(b.shadow,0);assert.equal(keepObject(p,0,b),false);assert.equal(keepObject(p,i,b),true);assert.equal(keepObject(p,v,b),false)}
 assert.deepEqual(activeBackdrop(p,'green').rgb.map(x=>Math.round(x*255)),[0,177,64]);assert.ok(carried(p,i)&&!carried(p,0));setBackdrop(p,{kind:'image'});const b=activeBackdrop(p);assert.equal(keepObject(p,0,b),true);assert.equal(keepObject(p,v,b),false,'vách của cảnh 3D không theo ra phông');
});
test('ảnh phủ kín khung mọi khổ video, thấy trọn hình thì nằm lọt trong khung',()=>{
 for(const r of [.5,1,16/9,3])for(const a of [9/16,1,16/9]){const c=plateRect(r,a,backdropOf({}));assert.ok(c.w>=a-1e-9&&c.h>=1-1e-9);near(c.w/c.h,r,1e-9);const t=plateRect(r,a,{...backdropOf({}),fit:'contain'});assert.ok(t.w<=a+1e-9&&t.h<=1+1e-9)}
});
test('khung xem hẹp hơn video thì lùi hình cho thấy đủ, rộng hơn thì giữ nguyên',()=>{
 const n=frameIn(1000,700,16/9);near(n.w,1000,1e-6);near(n.h,562.5,1e-6);near(n.k,700/562.5,1e-6);const w=frameIn(1000,400,1);assert.equal(w.k,1);near(w.w,400);near(w.h,400);
});
test('video nền: bắt đầu từ giây đã chọn, hết thì phát lại',()=>{const b={...backdropOf({}),start:1};near(plateTime(b,.5,4),1.5);near(plateTime(b,3.5,4),.5);near(plateTime(b,2,0),3)});
test('nhân vật trùng màu phông thì báo trước, phông kia không trùng thì gợi ý được',()=>{const p=scene();p.characters[0].color='#eeeeee';p.characters[1].color='#22aa44';assert.deepEqual(keyClash(p,CHROMA.green),['B']);assert.deepEqual(keyClash(p,'#0047bb'),[]);p.characters[1].color='#dddddd';assert.deepEqual(keyClash(p,CHROMA.green),[]);assert.equal(hexRGB('#ff0000')[0],1);addObject(p,{name:'Bụi cây',color:'#28a046',size:[1,1,1]});assert.deepEqual(keyClash(p,CHROMA.green),[],'vật đang ẩn thì không báo');setBackdrop(p,{keyProps:true});assert.deepEqual(keyClash(p,CHROMA.green),['Bụi cây'])});
test('xuất video trả lại phần đang chỉnh dở, khổ theo khung xem đúng tỉ lệ',()=>{const e=src('engine.js');assert.match(e,/const keepDraft=new Map\(draft\),keepCam=camDraft,va=videoAspect\(\)/);assert.match(e,/for\(let \[g,v\] of keepDraft\)draft\.set\(g,v\);camDraft=keepCam;\/\* phần/)});
test('lệnh backdrop cho AI: đặt được, sai thì báo lỗi',()=>{const p=scene(),r=runCommands(p,[{op:'backdrop',kind:'green',chroma:'#0047bb'}]);assert.ok(r.results[0].ok,JSON.stringify(r.results));assert.equal(activeBackdrop(r.project||p).chroma,'#0047bb');assert.ok(!runCommands(scene(),[{op:'backdrop',kind:'mây'}]).results[0].ok)});
test('mọi đường xuất đều chờ video nền tới đúng khung; ống kính có lối tách nền',()=>{const e=src('engine.js');assert.ok((e.match(/__amsBackdrop\?\.at\(project,/g)||[]).length>=2);assert.match(e,/await back\?\.at\(project,time\)/);const l=src('3d/lens.js');for(const w of ['uniform float matte','samples: 4','tPlate'])assert.ok(l.includes(w),w);for(const k of Object.keys(OUTPUTS))assert.match(src('index.html'),new RegExp(`option value="${k}"`));for(const k in KINDS)assert.ok(src('backdrop-ui.js').includes(k))});
