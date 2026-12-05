// RC21.18 · Animation Studio: thêm vật thể rồi không tìm thấy chỗ xoá (nút nằm trong nhóm "Vật thể" đóng ở cuối bảng).
// Chọn vật thể giờ hiện nút "Xoá vật thể" cạnh tên ở đầu bảng và mở nhóm "Vật thể".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('nút Xoá vật thể ở đầu bảng "Đang chọn" (cả hai trang)',()=>{
  for(const f of ['index.html','index-webgpu.html']){const h=src(f);
    assert.match(h,/<div class="selrow"><h3 id="selection">Camera<\/h3><button id="selDelObj" class="danger" hidden[^>]*>Xoá vật thể<\/button><\/div>/,f);
    assert.match(h,/#selDelObj\[hidden\]\{display:none\}/,f)}
});

test('chọn vật thể thì hiện nút và mở nhóm "Vật thể"; nút gọi đúng hàm xoá có hoàn tác (mã nguồn)',()=>{
  const e=src('engine.js');
  assert.match(e,/let isObj=selected\?\.kind==='object';\$\('selDelObj'\)\.hidden=!isObj;if\(isObj\)\{let g=\$\('objCard'\)\?\.closest\('details'\);if\(g&&!g\.open\)g\.open=true\}return r\}\}/);
  assert.match(e,/\$\('selDelObj'\)\.onclick=\(\)=>doDeleteObject\(\);/);
  assert.match(e,/function doDeleteObject\(\)\{let i=selObj\(\);if\(i==null\|\|recording\)return;[^\n]*snapshot\(\);removeObject\(project,i\);[^\n]*select\(null\)/);
});
