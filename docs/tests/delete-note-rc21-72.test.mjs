import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('RC21.72 · ghi chú đang chọn: phím và nút Delete xoá ghi chú trước, không đụng key', () => {
  const e = src('engine.js'), w = src('workflow-ui.js');
  assert.match(e, /&&!e\.shiftKey&&noteSelected\(\)\)\{e\.preventDefault\(\);if\(!e\.repeat\)deleteNote\(\);return\}/);
  assert.match(w, /if \(noteSel\(\)\) window\.ams\.deleteNote\(\); else doDel\(\)/);
  assert.match(w, /addEventListener\('ams:note', sync\)/);
});

test('RC21.72 · xoá ghi chú có hoàn tác, sửa thành rỗng thì xoá', () => {
  const e = src('engine.js');
  assert.match(e, /function deleteNote\(n=selNote\)\{[^\n]*snapshot\(\);project\.notes\.splice\(i,1\)/);
  assert.match(e, /if\(!t\.trim\(\)\)\{deleteNote\(n\);return\}/);
});
