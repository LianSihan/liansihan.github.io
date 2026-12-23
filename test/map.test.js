import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, LAND, dock, approach, routeTo, terrainHeight, islandAt } from '../src/tour/map.js';

test('every stop is on dry, flat ground and every approach is in the water', () => {
  for (const s of STOPS) {
    const d = dock(s), a = approach(s);
    assert.ok(terrainHeight(d.x, d.z) > LAND - 0.01, `${s.id} dock`);
    assert.ok(terrainHeight(a.x, a.z) < 0, `${s.id} approach`);
  }
});

test('the bus can get from any stop to any other without crossing a third island', () => {
  for (const from of STOPS) for (const to of STOPS) {
    if (from === to) continue;
    const path = [dock(from), ...routeTo(dock(from), to)];
    assert.deepEqual(path.at(-1), dock(to));
    for (let i = 1; i < path.length; i++) for (let t = 0; t <= 1; t += 0.02) {
      const x = path[i - 1].x + (path[i].x - path[i - 1].x) * t;
      const z = path[i - 1].z + (path[i].z - path[i - 1].z) * t;
      const on = islandAt(x, z);
      assert.ok(!on || on === from || on === to, `${from.id} -> ${to.id} crosses ${on?.id}`);
    }
  }
});

test('the bus can find its way from open sea and from beside an island', () => {
  for (const to of STOPS) {
    for (const pos of [{ x: 0, z: -56 }, { x: 24, z: 2 }, { x: 110, z: -20 }, { x: -110, z: -100 }]) {
      const path = routeTo(pos, to);
      assert.deepEqual(path.at(-1), dock(to));
      assert.ok(path.length >= 2);
    }
  }
});
