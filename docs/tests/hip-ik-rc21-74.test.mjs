import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('RC21.74 · kéo hông trong IK giữ bàn chân, không dời cả nhân vật', () => {
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(e, /return \{plane,last:hit,root:a\.root,\.\.\.beginHipIK\(a,hit\)\}/);
  assert.match(e, /if\(ik\.root\)\{moveHipIK\(ik,hit\);return\}/);
  assert.doesNotMatch(e, /ik\.root\.position\.add\(d\)/);
  // hông và hai chân đều vào phần chỉnh để ghi key
  assert.match(e, /rememberNode\(root\);for\(const g of legs\)for\(const j of \[g\.up,g\.mid,g\.end,/);
  assert.match(e, /g\.lifted=true;rememberNode\(n\)/);
});
