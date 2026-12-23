import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Signs are drawn on a canvas; Node has none, so give them one that ignores everything.
const ctx = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };

const { STOPS, RAMPS, dock } = await import('../src/tour/map.js');
const { Bus } = await import('../src/tour/bus.js');
const { buildIslands } = await import('../src/tour/islands.js');

const scene = new THREE.Scene(), solids = [];
buildIslands(Object.fromEntries(STOPS.map((s) => [s.id, s.id])), { scene, solids, knock() {} });
const DT = 1 / 60, still = { x: 0, z: 0 };

test('the bus drives itself from every stop to every other and parks there', () => {
  for (const from of STOPS) for (const to of STOPS) {
    if (from === to) continue;
    const bus = new Bus(scene), d = dock(to);
    bus.place(dock(from).x, dock(from).z, Math.PI);
    bus.driveTo(to);
    let t = 0, jumped = 0, arrived = false;
    for (; t < 40 && !arrived; t += DT) {
      const x = bus.pos.x, z = bus.pos.z;
      bus.update(DT, still, solids, t);
      jumped = Math.max(jumped, Math.hypot(bus.pos.x - x, bus.pos.z - z));
      arrived = !!bus.arrived;
    }
    for (let i = 0; i < 90; i++) bus.update(DT, still, solids, t);
    const label = `${from.id} -> ${to.id}`;
    assert.ok(arrived, `${label} never arrived`);
    assert.ok(jumped < 2, `${label} got stuck and had to skip ahead`);
    assert.ok(Math.hypot(bus.pos.x - d.x, bus.pos.z - d.z) < 5, `${label} rolled past the stop`);
  }
});

test('the duck comes up at sea and is packed away on land', () => {
  const bus = new Bus(scene), run = (s) => { for (let t = 0; t < s; t += DT) bus.update(DT, still, solids, t); };
  bus.place(0, 9.5, 0);
  run(1);
  assert.equal(bus.duck, 0);
  bus.driveTo(STOPS[1]);
  run(4);
  assert.ok(bus.afloat > 0.9 && Math.abs(bus.duck - 1) < 0.1, `duck at ${bus.duck.toFixed(2)}`);
  run(10);
  assert.ok(bus.duck < 0.05, `still ${bus.duck.toFixed(2)} on land`);
});

test('ramps throw the bus in the air and it comes back down', () => {
  for (const r of RAMPS) {
    const bus = new Bus(scene), dir = { x: Math.sin(r.angle), z: Math.cos(r.angle) };
    bus.place(r.x - dir.x * 30, r.z - dir.z * 30, r.angle);
    let top = 0;
    for (let t = 0; t < 4; t += DT) { bus.update(DT, dir, solids, t); top = Math.max(top, bus.pos.y); }
    assert.ok(top > r.height, `only reached ${top.toFixed(2)}`);
    assert.ok(top < 12 && bus.pos.y < 1.2, `top ${top.toFixed(2)}, ended at ${bus.pos.y.toFixed(2)}`);
  }
});

test('driving flat out in any direction never leaves the map or breaks', () => {
  for (let a = 0; a < Math.PI * 2; a += 0.4) {
    const bus = new Bus(scene);
    bus.place(0, 9.5, 0);
    for (let t = 0; t < 30; t += DT) bus.update(DT, { x: Math.sin(a), z: Math.cos(a) }, solids, t);
    assert.ok(Number.isFinite(bus.pos.x + bus.pos.y + bus.pos.z + bus.heading));
    assert.ok(Math.hypot(bus.pos.x, bus.pos.z + 56) < 160, `drifted to ${bus.pos.x.toFixed(0)}, ${bus.pos.z.toFixed(0)}`);
  }
});
