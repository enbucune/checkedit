// RC21.19 · Bối cảnh bằng lệnh (lighting / world / rotation), kiểm tra `scenery`, và ví dụ trong agent-guide mục 5f.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validate,propTransform,fullReport} from '../core.js';
import {runCommands,catalog,LIGHTINGS,WORLDS} from '../library.js';
import {buildWorld} from '../studio-production.js';
const dir=new URL('../',import.meta.url),src=f=>fs.readFileSync(new URL(f,dir),'utf8');
const tmp=fs.mkdtempSync('/tmp/ams-scenery-');
const cli=(...a)=>{try{return {code:0,out:execFileSync('node',[fileURLToPath(new URL('ams-cli.mjs',dir)),...a],{encoding:'utf8'})}}catch(e){return {code:e.status,out:String(e.stdout)}}};
const build=cmds=>{let f=tmp+'/c'+Math.random().toString(36).slice(2)+'.json',o=f.replace('.json','-out.json');fs.writeFileSync(f,JSON.stringify(cmds));cli('build',f,o);return o};

test('lighting: ghi studio.lighting, từ chối giá trị lạ, giữ các trường studio khác',()=>{
 let {project:p,results}=runCommands({fps:30,duration:2,characters:[],objects:[],tracks:[],studio:{title:'X'}},[{op:'lighting',value:'dusk'},{op:'lighting',value:'moon'}]);
 assert.deepEqual(p.studio,{title:'X',lighting:'dusk'});assert.equal(results[1].ok,false);assert.match(results[1].error,/studio\/void\/dojo\/day\/dusk\/night/);
 assert.deepEqual(Object.keys(LIGHTINGS),['studio','void','dojo','day','dusk','night','forest-sunset','forest-dark','forest-morning']);
});

test('world: cùng kết quả với nút World Builder, trả chỉ số + tên, có dịch và tỷ lệ',()=>{
 for(let kind of Object.keys(WORLDS)){let a=runCommands(null,[{op:'world',kind,x:1,z:-2,scale:1.5}]),b=buildWorld(runCommands(null,[]).project,kind,{x:1,z:-2,scale:1.5});
  assert.ok(a.results[0].ok,kind);assert.deepEqual(a.project.objects,b.project.objects,kind);assert.deepEqual(a.project.tracks,b.project.tracks,kind);
  assert.equal(a.results[0].objects.length,a.project.objects.length);assert.deepEqual(validate(a.project).errors,[])}
 let {project:p}=runCommands(null,[{op:'object',name:'Trước'},{op:'world',kind:'stairs'}]);assert.equal(p.objects[1].name,'Bậc 1');assert.ok(p.objects[1].terrain);
 assert.equal(runCommands(null,[{op:'world',kind:'castle'}]).results[0].ok,false);
 assert.equal(runCommands(null,[{op:'world',kind:'forest',scale:9}]).results[0].ok,false);
});

test('object rotation: số = ry, mảng = [rx,ry,rz], áp vào hướng thật của khối',()=>{
 let {project:p,results}=runCommands(null,[{op:'object',name:'Tường',shape:'wall',position:[0,1.5,0],rotation:90},{op:'object',name:'Cổng',size:[2,3,.3],position:[3,1.5,0],rotation:[0,30,5]},{op:'object',name:'Sai',rotation:[1,2]}]);
 assert.ok(results[0].ok&&results[1].ok);assert.equal(results[2].ok,false);
 let q=propTransform(p,0,0).q;assert.ok(Math.abs(2*Math.asin(q[1])*180/Math.PI-90)<1e-6);
 assert.deepEqual(p.tracks.filter(t=>t.actor==='@object:1').map(t=>[t.axis,t.keys[0][1]]),[['ry',30],['rz',5]]);
});

test('catalog liệt kê lightings, worlds, objectShapes (cỡ mẫu)',()=>{
 let c=catalog();assert.ok(c.commands.includes('lighting')&&c.commands.includes('world'));assert.deepEqual(c.objectShapes.wall.size,[4,3,.2]);assert.ok(c.worlds.forest&&c.lightings.night);
});

test('CLI scenery: bắt người đi xuyên tường (check không bắt), bỏ qua nền phẳng dưới sàn',()=>{
 let wall=build([{op:'duration',value:3},{op:'character',id:'A',position:[0,0,0],yaw:0},{op:'object',name:'Tường',shape:'wall',position:[0,1.5,1.2]},{op:'motion',actor:'A',name:'walk',distance:2,at:0}]);
 let p=JSON.parse(fs.readFileSync(wall,'utf8'));assert.equal(fullReport(p).summary.errors,0);
 let r=cli('scenery',wall,tmp+'/s.json');assert.equal(r.code,1);assert.match(r.out,/A xuyên "Tường"/);
 let rep=JSON.parse(fs.readFileSync(tmp+'/s.json','utf8'));assert.equal(rep.objects[0].top,3);assert.ok(rep.collisions.some(c=>c.object==='Tường'&&c.depthCm>10));
 let ok=build([{op:'duration',value:3},{op:'object',name:'Nền cỏ',shape:'floor',position:[0,-.05,0],terrain:true},{op:'object',name:'Tường xa',shape:'wall',position:[0,1.5,-4]},{op:'character',id:'A',position:[0,0,0],yaw:0},{op:'motion',actor:'A',name:'walk',distance:1.5,at:.3}]);
 r=cli('scenery',ok);assert.equal(r.code,0,r.out);assert.match(r.out,/0 lần nhân vật xuyên vật thể/);
});

test('agent-guide mục 5f: có đủ các phần, hai ví dụ JSON chạy sạch (check + scenery)',()=>{
 let g=src('agent-guide.md');for(let h of ['5f.1','5f.2','5f.3','5f.4','5f.5','5f.6','5f.7','5f.8','5f.9','5f.10','5f.11'])assert.ok(g.includes('### '+h),h);
 assert.match(g,/node ams-cli\.mjs scenery/);
 let ex=[...g.slice(g.indexOf('## 5f.'),g.indexOf('## 6.')).matchAll(/```json\n([\s\S]*?)```/g)].map(m=>JSON.parse(m[1]));assert.equal(ex.length,3);
 for(let cmds of ex){let {project:p,results}=runCommands(null,cmds);assert.ok(results.every(r=>r.ok),JSON.stringify(results.find(r=>!r.ok)));let rep=fullReport(p);assert.equal(rep.summary.errors+rep.summary.warnings,0);
  let f=build(cmds);assert.equal(cli('scenery',f).code,0)}
});
