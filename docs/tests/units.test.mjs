import test from 'node:test';
import assert from 'node:assert/strict';
// RC21.6: per-object display unit (mm / cm / m); the JSON keeps metres
import {objectUnit,formatDimensions,formatScalar,metersToUnit,unitToMeters,objectMetrics,defaultObjectUnit} from '../metric.js';
import {runCommands,PROP_SHAPES,duplicateObject} from '../library.js';
import {validate as validateRC216} from '../core.js';
import {buildWorld} from '../studio-production.js';
test('objects carry a display unit: kit defaults, conversions, validation, metrics, worlds', () => {
  assert.equal(PROP_SHAPES.phone.unit, 'mm'); assert.equal(PROP_SHAPES.sword.unit, 'cm'); assert.equal(PROP_SHAPES.wall.unit, 'm');
  assert.equal(formatDimensions([.075, .155, .009], 'mm'), '75×155×9 mm'); assert.equal(formatScalar(1.2346, 'cm'), '123.5 cm');
  assert.deepEqual(metersToUnit([1, .5], 'cm'), [100, 50]); assert.equal(unitToMeters(450, 'mm'), .45);
  assert.equal(defaultObjectUnit({size: [.5, .5, .5]}), 'cm'); assert.equal(defaultObjectUnit({size: [4, 3, .2]}), 'm'); assert.equal(defaultObjectUnit({terrain: true, size: [1, .1, 1]}), 'm');
  const r = runCommands(null, [{op: 'object', name: 'Bàn', shape: 'table'}, {op: 'object', name: 'Điện thoại', shape: 'phone', position: [0, .8, 0]}, {op: 'object', name: 'Mốc', size: [.03, .02, .3], unit: 'cm'}]);
  r.results.forEach(x => assert.equal(x.ok, true, x.error));
  const p = r.project;
  assert.deepEqual(p.objects.map(o => o.unit), ['cm', 'mm', 'cm']);
  assert.deepEqual(p.objects[0].size, [1.2, .75, .7], 'size stays in metres');
  const m = objectMetrics(p, 1, 0);
  assert.equal(m.dimensionsText, '75×155×9 mm'); assert.ok(Math.abs(m.bottomM - (.8 - .155 / 2)) < 1e-9);
  const j = duplicateObject(p, 1, 0); assert.equal(p.objects[j].unit, 'mm');
  assert.equal(validateRC216(p).errors.length, 0);
  const bad = structuredClone(p); bad.objects[0].unit = 'inch';
  assert.ok(validateRC216(bad).errors.some(e => /unit phải là mm, cm hoặc m/.test(e)));
  assert.equal(runCommands(null, [{op: 'object', name: 'X', unit: 'ft'}]).results[0].ok, false);
  const w = buildWorld(p, 'platform'); assert.equal(w.project.objects.at(-1).unit, 'm');
  assert.equal(objectUnit({}), 'cm');
});
