// RC21.15 · Cảnh "Hành lang pha lê" (storyboard 10 shot) + mở cảnh bằng link ?scene=
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {fullReport} from '../core.js';import {runCommands} from '../library.js';
const here=new URL('..',import.meta.url),read=f=>fs.readFileSync(new URL(f,here),'utf8');
const scene=JSON.parse(read('samples/hanh-lang-pha-le.json'));
test('hanh-lang-pha-le.json: 0 lỗi, 0 cảnh báo, đủ 10 shot camera cắt cứng',()=>{
 let r=fullReport(scene);assert.equal(r.summary.errors,0);assert.equal(r.summary.warnings,0);
 assert.equal(scene.duration,10);let cuts=scene.cameraKeys.filter(k=>k[4]==='hold').map(k=>Math.round(k[0]));
 assert.deepEqual([...new Set(cuts)],[0,1,2,3,4,5,6,7,8,9]);
 assert.deepEqual(scene.characters.map(c=>c.id),['A','B']);assert.ok(scene.characters[1].bodyScale>1.3);
});
test('nhát chém trúng ngực quái đúng một lần, ngoài ra không ai chạm ai',()=>{
 let cmds=[[0,7,'none'],[7,8.7,'none'],[8.7,8.95,'touch',['prop:0'],['chest']],[9,10,'none']].map(([from,to,contact,partsA,partsB])=>({op:'expect',a:'A',b:'B',from,to,contact,...(partsA?{partsA,partsB}:{})}));
 for(let x of runCommands(scene,cmds).results)assert.ok(x.pass,x.message);
});
test('engine: ?scene= chỉ nhận file .json cùng thư mục và tự lưu vào ngăn riêng',()=>{
 let s=read('engine.js');assert.match(s,/get\('scene'\);return v&&\/\^\[\\w\.-\]\+\\\.json\$\/\.test\(v\)/);
 // RC21.18 · ngăn tự lưu tính bằng sceneBackupKey (dùng chung với Xuất / Nhập kho), xem pack-props-rc21-18.test.mjs
 assert.match(s,/const backupKey=sceneBackupKey\(location\)/);
 assert.match(s,/sceneParam\?openSceneParam\(\)/);
});
