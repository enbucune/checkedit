// RC21.22 · Hướng dẫn tự đủ cho GPT web: dán huong-dan-gpt.md → GPT trả mảng lệnh → dán vào Bảng JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runCommands,catalog} from '../library.js';
import {sceneReport,stripChat} from '../scene-report.js';
import {evalPose,fk} from '../core.js';

const here=new URL('../',import.meta.url);
const guide=readFileSync(new URL('huong-dan-gpt.md',here),'utf8');
const examples=[...guide.matchAll(/```json\n([\s\S]*?)```/g)].map(m=>JSON.parse(m[1]));

test('hướng dẫn có 3 ví dụ, mỗi ví dụ mở đầu bằng reset', () => {
  assert.equal(examples.length,3);
  for(let ex of examples){assert.equal(ex[0].op,'reset');assert.ok(ex[0].duration>0)}
});

test('mọi ví dụ trong hướng dẫn chạy sạch: 0 lệnh lỗi, 0 vấn đề trong báo cáo', () => {
  for(let [i,ex] of examples.entries()){
    let r=runCommands(null,ex);
    assert.ok(r.results.every(x=>x.ok),`ví dụ ${i+1}: `+JSON.stringify(r.results.find(x=>!x.ok)));
    let rep=sceneReport(r.project,ex,r.results);
    assert.equal(rep.problems,0,`ví dụ ${i+1}:\n`+rep.text);
  }
});

test('tên lệnh, tư thế, chuyển động, ánh sáng, bộ cảnh nêu trong hướng dẫn đều có thật', () => {
  let c=catalog();
  for(let m of guide.matchAll(/"name":"tv:([a-z0-9-]+)"|`tv:([a-z0-9-]+)`/g))if(m[1]||m[2])assert.ok(c.poses['tv:'+(m[1]||m[2])],m[0]);
  let tvLine=guide.split('\n').find(l=>l.startsWith('**Tư thế mở rộng**'));
  for(let m of tvLine.matchAll(/`([a-z][a-z0-9-]+)`/g))if(m[1].includes('-'))assert.ok(c.poses['tv:'+m[1]],'tv:'+m[1]);
  for(let n of ['stand','guard','punch','kick','block','dodge','crouch','sit','fallen','point','wave','victory','sword_guard','sword_parry'])assert.ok(c.poses[n],n);
  for(let n of ['walk','run','jump','land','punch','kick','spin','dodge','block','counter','sword_slash','sword_parry','draw_sword','sheathe_sword','sit_down','stand_up','fall'])assert.ok(c.motions[n],n);
  for(let n of ['studio','dojo','day','dusk','night'])assert.ok(c.lightings[n],n);
  for(let n of ['forest','arena','alley','stairs','platform','ramp'])assert.ok(c.worlds[n],n);
  for(let op of ['reset','duration','lighting','object','world','rename','removeObject','character','pose','motion','approach','face','hit','evade','expect','hand','equip','grab','release','drop','key','camera','frame','note'])assert.ok(c.commands.includes(op),op);
});

test('số khối mỗi bộ cảnh world đúng như hướng dẫn ghi', () => {
  for(let [k,n] of Object.entries({forest:18,stairs:6,alley:8,arena:5,platform:1,ramp:1})){
    assert.ok(guide.includes(`\`${k}\` ${n}`)||guide.includes(`\`${k}\` thêm ${n}`),k);
    assert.equal(runCommands(null,[{op:'reset',duration:3},{op:'world',kind:k}]).project.objects.length,n,k);
  }
});

test('reset xoá cảnh cũ, giữ thư viện đòn, đặt lại mốc "end"', () => {
  let p=runCommands(null,[{op:'character',id:'A'},{op:'object',name:'Hộp',position:[3,.5,0]},{op:'pose',actor:'A',name:'guard',at:2}]).project;
  p.library={motions:{mine:{label:'Đòn riêng'}}};
  let r=runCommands(p,[{op:'reset',duration:6},{op:'character',id:'A'},{op:'pose',actor:'A',name:'stand',at:'end+0.5'}]);
  assert.ok(r.results.every(x=>x.ok));
  assert.equal(r.project.duration,6);
  assert.equal(r.project.characters.length,1);
  assert.equal((r.project.objects||[]).length,0);
  assert.deepEqual(r.project.library,p.library);
  let keys=r.project.tracks.flatMap(t=>t.keys.map(k=>k[0]));
  assert.ok(Math.max(...keys)<=0.5+1e-9,'"end" sau reset tính từ 0');
});

test('stripChat lấy đúng phần JSON từ câu trả lời chat', () => {
  let arr='[{"op":"reset","duration":5}]';
  assert.equal(stripChat('Đây là cảnh:\n```json\n'+arr+'\n```\nChúc vui!'),arr);
  assert.equal(stripChat('```\n'+arr+'\n```'),arr);
  assert.equal(stripChat('Cảnh của anh: '+arr+' xong.'),arr);
  assert.equal(stripChat(arr),arr);
  assert.deepEqual(JSON.parse(stripChat('Tóm tắt.\n\n```json\n'+JSON.stringify(examples[1],null,1)+'\n```')),examples[1]);
});

test('sceneReport bắt lệnh sai và nhân vật xuyên vật thể, kèm lời nhắn gửi lại toàn bộ mảng', () => {
  let cmds=[{op:'reset',duration:4},{op:'object',name:'Thùng',desc:'thùng gỗ',shape:'crate',position:[0,.3,1.2]},
    {op:'character',id:'A',position:[0,0,0]},{op:'pose',actor:'A',name:'stand',at:0},
    {op:'motion',actor:'A',name:'walk',distance:2.4,at:.2},{op:'pose',actor:'A',name:'khong_co',at:3}];
  let r=runCommands(null,cmds),rep=sceneReport(r.project,cmds,r.results);
  assert.ok(rep.problems>=2,rep.text);
  assert.match(rep.text,/lệnh thứ 6 \(pose · A\)/);
  assert.match(rep.text,/Thùng/);
  assert.match(rep.text,/"op":"reset"/);
});

test('frame tính cả độ nâng địa hình (người đứng trên bục)', () => {
  let r=runCommands(null,[{op:'reset',duration:2},{op:'object',name:'Bục',size:[2,1,2],position:[0,.5,0],terrain:true},
    {op:'character',id:'A',position:[0,0,0]},{op:'pose',actor:'A',name:'stand',at:0},{op:'frame',actors:['A'],at:0}]);
  let head=fk(evalPose(r.project,'A',0)).pos.head[1],k=r.project.cameraKeys[0],ty=k[6];
  assert.ok(head>2.5,'đầu được nâng lên bục: '+head);
  assert.ok(ty>1.4,'điểm nhìn camera nâng theo: '+ty);
});

test('Bảng JSON có nút chép hướng dẫn và nút chép báo cáo ở cả hai bản HTML', () => {
  for(let f of ['index.html','index-webgpu.html']){
    let h=readFileSync(new URL(f,here),'utf8');
    assert.match(h,/id="jsonGuide"/,f);assert.match(h,/id="jsonReport"/,f);
    assert.match(h,/"\.\/scene-report\.js":"\.\/scene-report\.js\?v=/,f);
  }
  let e=readFileSync(new URL('engine.js',here),'utf8');
  assert.match(e,/huong-dan-gpt\.md/);
});

test('RC21.58 · cảnh báo nhẹ (FOOT_SCUFF) hiện ⚠, không tính là vấn đề cần sửa', async () => {
  const cmds=JSON.parse(readFileSync(new URL('samples/director-cave.commands.json',here),'utf8'));
  let r=runCommands(null,cmds),rep=sceneReport(r.project,cmds,r.results);
  assert.equal(rep.problems,0,rep.text);
  assert.ok(rep.warnings>=1,rep.text);
  assert.ok(rep.lines.some(l=>l.startsWith('⚠ FOOT_SCUFF')),rep.text);
  assert.ok(!rep.lines.some(l=>l.startsWith('✖')),rep.text);
  assert.match(rep.text,/KHÔNG bắt buộc sửa/);
  assert.doesNotMatch(rep.text,/Hãy sửa đúng các mục ✖/);
});
