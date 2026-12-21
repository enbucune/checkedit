import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ARENA_PROPS } from '../src/orc/arenaProps.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const names = (file) => {
  const b = fs.readFileSync(path.join(ROOT, 'public/models', file));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).nodes.map((n) => n.name);
};

test('đấu trường: bóng nướng còn khớp hình gốc, đồ KayKit không đâm vào tường', () => {
  assert.equal(execFileSync('node', ['tools/bake-arena.js', 'check'], { cwd: ROOT, encoding: 'utf8' }), '');
});

test('đấu trường: mọi món đồ KayKit đều có mẫu và không có mẫu thừa', () => {
  assert.deepEqual([...new Set(ARENA_PROPS.map((p) => p[0]))].sort(), names('orc-props.glb').sort());
});
