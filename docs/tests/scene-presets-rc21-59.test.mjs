// RC21.59 · Menu Bối cảnh: cảnh mới, đổi bối cảnh giữ nhân vật + chuyển động, bỏ bối cảnh.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SCENE_PRESETS,newScene,swapScenery,clearScenery,isScenery} from '../scene-presets.js';
import {sceneryCollisions} from '../scene-report.js';
import {validate,fullReport} from '../core.js';
import {runCommands} from '../library.js';

const here=new URL('../',import.meta.url);
const director=()=>JSON.parse(readFileSync(new URL('samples/director-cave.project.json',here),'utf8'));
const charTracks=p=>p.tracks.filter(t=>!String(t.actor).startsWith('@object')).map(t=>JSON.stringify(t)).join('\n');

test('mỗi bối cảnh tạo cảnh mới hợp lệ: 2 nhân vật, không ai xuyên vật thể', () => {
  for(let k of Object.keys(SCENE_PRESETS)){
    let p=newScene(k);
    assert.equal(validate(p).errors.length,0,k);
    assert.deepEqual(p.characters.map(c=>c.id),['A','B'],k);
    assert.equal(sceneryCollisions(p).length,0,k);
    assert.ok((p.objects||[]).every(isScenery),k+': mọi khối của preset là bối cảnh');
  }
  assert.equal(newScene('cave').environment.kind,'dragon-cave');
});

test('đổi bối cảnh cảnh đánh nhau trong hang: giữ nguyên track nhân vật, không xuyên vật thể', () => {
  let d=director();
  for(let k of ['studio','dojo','alley','forest','temple','arena']){
    let q=swapScenery(d,k);
    assert.equal(q.environment,undefined,k);
    assert.equal(charTracks(q),charTracks(d),k);
    assert.deepEqual(q.intendedContacts,d.intendedContacts,k);
    assert.equal(sceneryCollisions(q).length,0,k+': '+JSON.stringify(sceneryCollisions(q)));
    assert.equal(fullReport(q).validation.errors.length,0,k);
  }
});

test('bỏ bối cảnh: xoá hang + khối preset, giữ đạo cụ người dùng tự thêm', () => {
  let p=swapScenery(director(),'dojo');
  p=runCommands(p,[{op:'object',name:'Kiếm gỗ',desc:'kiếm gỗ tập',shape:'sword',position:[0,.02,2]}]).project;
  let q=clearScenery(p);
  assert.deepEqual(q.objects.map(o=>o.name),['Kiếm gỗ']);
  assert.equal(charTracks(q),charTracks(p));
  let back=swapScenery(q,'cave');
  assert.equal(back.environment.kind,'dragon-cave');
  assert.ok(back.objects.some(o=>o.name==='Kiếm gỗ'));
});

test('Studio có menu Bối cảnh và importmap cho scene-presets.js', () => {
  for(let f of ['index.html','index-webgpu.html'])assert.match(readFileSync(new URL(f,here),'utf8'),/"\.\/scene-presets\.js":"\.\/scene-presets\.js\?v=/,f);
  let e=readFileSync(new URL('engine.js',here),'utf8');
  assert.match(e,/sceneryMenu/);assert.match(e,/swapScenery/);assert.match(e,/clearScenery/);
});
