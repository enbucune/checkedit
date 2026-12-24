// RC21.146 · Mức Gọn chỉ ẩn, không gỡ; tên app là Motion Studio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),lite=src('lite-ui.js'),html=src('index.html');
test('nạp sau cùng, có trong importmap, mọi file mới đều có',()=>{assert.match(html,/backdrop-ui\.js\?v=[^']+'\)\)\.then\(\(\)=>import\('\.\/lite-ui\.js\?v=/);for(const f of ['index.html','index-webgpu.html'])for(const m of ['backdrop.js','backdrop-view.js','backdrop-ui.js','lite-ui.js','3d/picture.js'])assert.ok(src(f).includes(`"./${m}":`),f+' '+m)});
test('Gọn chỉ ẩn bằng CSS và dời chỗ, có đường quay lại Đầy đủ',()=>{assert.ok(!/innerHTML *= *''/.test(lite));assert.match(lite,/homes/);assert.match(lite,/h\.mark\.after\(n\)/);for(const t of ['Gọn','Đầy đủ'])assert.ok(lite.includes(t));for(const id of ['speed','footPlantLabel','copyPose','pastePose'])assert.ok(html.includes(`id="${id}"`),id)});
test('nhóm chuyên sâu có tên thật trong app',()=>{const all=['index.html','simple-ui.js','workspace-ui.js','tidy-ui.js','workflow-ui.js','rc16.js'].map(src).join('\n').replaceAll('&amp;','&');for(const m of lite.match(/const DEEP = \[(.*)\];/)[1].matchAll(/\/\^([^/]+)\//g))if(m[1]!=='Camera đang xem')assert.ok(all.includes(m[1]),m[1]);assert.match(html,/<h4>Camera <span class="tag" id="camTag">đang xem/)});
test('tên hiển thị là Motion Studio, mã định dạng file giữ nguyên để mở được project cũ',()=>{assert.match(html,/<title>Motion Studio<\/title>/);assert.ok(!/AI Motion Studio/.test(html));assert.ok(src('library.js').includes("'ai-motion-studio/ai-brief'"))});
