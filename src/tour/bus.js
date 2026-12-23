// The bus: model, arcade driving, and the self-driving mode used by the route map.
import * as THREE from 'three';
import { Kit, sign, font, INK } from './kit.js';
import { CENTRE, WORLD_RADIUS, rampHeight, terrainHeight, routeTo, dock } from './map.js';

const LIME = '#86d13d', LIME_DARK = '#5e9e2b', GLASS = '#2b3a40', WHITE = '#f7f5ee';
const WATERLINE = -0.35; // ground lower than this counts as sea
const ON_DUCK = 0.3; // how high the bus rides once the duck is up

function buildBody() {
  const k = new Kit(0.07);
  // The model faces +z.
  k.box(0, 0.35, 0, 2.3, 0.55, 5.45, '#e8542f');
  k.box(0, 0.9, 0, 2.2, 1.25, 5.3, LIME);
  k.box(0, 2.15, 0, 2.2, 0.22, 5.3, LIME_DARK);
  k.box(0, 2.37, -0.05, 2.2, 1.15, 5.2, LIME);
  k.box(0, 3.52, -0.05, 2.0, 0.14, 4.9, WHITE);
  for (const side of [-1, 1]) {
    k.box(side * 1.1, 1.35, 0.15, 0.06, 0.62, 4.3, GLASS, { outline: 0 });
    k.box(side * 1.1, 2.6, 0, 0.06, 0.62, 4.7, GLASS, { outline: 0 });
    for (const z of [-1.4, -0.3, 0.8]) {
      k.box(side * 1.12, 1.35, z + 0.1, 0.06, 0.62, 0.09, LIME, { outline: 0 });
      k.box(side * 1.12, 2.6, z, 0.06, 0.62, 0.09, LIME, { outline: 0 });
    }
    k.box(side * 0.78, 0.98, 2.66, 0.4, 0.26, 0.08, '#fff3b0', { outline: 0.03 });
    k.box(side * 0.86, 1.0, -2.66, 0.3, 0.3, 0.08, '#d7263d', { outline: 0.03 });
    k.box(side * 1.35, 1.9, 2.5, 0.28, 0.5, 0.1, INK, { outline: 0 });
  }
  k.box(0, 1.35, 2.64, 1.85, 0.75, 0.06, GLASS, { outline: 0 });
  k.box(0, 2.78, 2.54, 1.85, 0.6, 0.06, GLASS, { outline: 0 });
  k.box(0, 1.35, -2.64, 1.5, 0.6, 0.06, GLASS, { outline: 0 });
  k.box(0, 3.66, -1.2, 1.2, 0.22, 1.5, '#d9d4c7', { outline: 0.05 }); // aircon
  return k.build();
}

/** The inflatable that pops up from under the bus when it reaches the sea. */
function buildDuck() {
  const k = new Kit(0.08), yellow = '#ffd02b', orange = '#f2761b';
  const loop = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); // a squarish oval, to fit a bus
    return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** 0.6 * 1.75, 0, Math.sign(s) * Math.abs(s) ** 0.6 * 3.2);
  });
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 36, 0.74, 8, true), yellow, 0, 0.42, 0);
  k.ball(0, 1.35, 3.95, 0.95, yellow, { squash: [0.95, 1.1, 0.9] });
  k.ball(0, 2.75, 4.2, 1.12, yellow);
  k.add(new THREE.CylinderGeometry(0.34, 0.6, 0.85, 8), orange, 0, 2.55, 5.5, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) {
    k.ball(s * 0.55, 3.1, 5.0, 0.24, '#ffffff', { outline: 0.04 });
    k.ball(s * 0.58, 3.1, 5.2, 0.13, INK, { outline: 0 });
    k.ball(s * 2.35, 0.95, -0.3, 0.85, '#ffdf63', { squash: [0.35, 0.6, 1.5] }); // wings
  }
  k.cone(0, 0.7, -4.05, 0.7, 1.5, yellow, { sides: 6, rx: -0.75 });
  return k.build();
}

export class Bus {
  constructor(scene) {
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0;
    this.afloat = 0;
    this.duck = 0; // 0 is packed away, 1 is fully blown up
    this.puff = 0; // how fast it is inflating
    this.path = null;
    this.arrived = null; // set for one frame when the self-driving bus pulls in
    this.braking = false;

    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    this.tilt.add(buildBody());
    this.inflatable = buildDuck();
    this.tilt.add(this.inflatable);

    // The destination board, front, back and on both sides, like the real ones.
    this.boards = [
      [0, 2.26, 2.71, 0], [0, 2.26, -2.71, Math.PI],
      [1.16, 2.26, 0.6, Math.PI / 2], [-1.16, 2.26, 0.6, -Math.PI / 2],
    ].map(([x, y, z, ry]) => {
      const b = sign(2, 0.32, () => {}, 128);
      b.position.set(x, y, z);
      b.rotation.y = ry;
      this.tilt.add(b);
      return b;
    });

    this.wheels = [];
    for (const [x, z] of [[-1, 1.75], [1, 1.75], [-1, -1.1], [1, -1.1], [-1, -1.95], [1, -1.95]]) {
      const k = new Kit(0.05);
      k.add(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 12), '#2a2725', 0, 0, 0, { rz: Math.PI / 2 });
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 6), '#d9d4c7', 0, 0, 0, { rz: Math.PI / 2, outline: 0 });
      const w = new THREE.Group();
      w.add(k.build());
      w.position.set(x, 0.46, z);
      w.front = z > 0;
      this.tilt.add(w);
      this.wheels.push(w);
    }

    this.lamp = new THREE.SpotLight('#ffe9a8', 0, 34, 0.5, 0.6, 1);
    this.lamp.position.set(0, 1.6, 2.4);
    this.lamp.target.position.set(0, 0, 12);
    this.tilt.add(this.lamp, this.lamp.target);
    scene.add(this.root);
  }

  setBoard(text) {
    for (const b of this.boards) {
      b.redraw((c, w, h) => {
        c.fillStyle = '#17140f'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffc23c'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = font(800, h * 0.72);
        c.fillText(text, w / 2, h * 0.56, w * 0.94);
      });
    }
  }

  place(x, z, heading) {
    this.pos.set(x, Math.max(terrainHeight(x, z), WATERLINE), z);
    this.afloat = this.duck = terrainHeight(x, z) < WATERLINE ? 1 : 0;
    this.puff = 0;
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this.path = null;
    this.sync(0, 0);
  }

  driveTo(stop) {
    this.path = routeTo(this.pos, stop);
    this.goal = stop;
    this.best = Infinity;
    this.slow = 0;
  }

  /** Works out which way to push the stick while driving itself. */
  autopilot(dt) {
    const target = this.path[0], last = this.path.length === 1;
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, dist = Math.hypot(dx, dz);
    if (dist < (last ? 1.8 : 5)) {
      this.path.shift();
      this.best = Infinity;
      if (!this.path.length) this.arrive();
      return { x: 0, z: 0 };
    }
    // If something is in the way for a while, skip ahead rather than leave people stuck.
    if (dist < this.best - 0.3) { this.best = dist; this.slow = 0; } else this.slow += dt;
    if (this.slow > 3) {
      const d = dock(this.goal);
      this.place(d.x, d.z, Math.PI);
      this.arrive();
      return { x: 0, z: 0 };
    }
    this.braking = last && this.speed > 2.5 + dist * 0.9;
    const power = this.braking ? 0.1 : 1;
    return { x: (dx / dist) * power, z: (dz / dist) * power };
  }

  arrive() {
    this.path = null;
    this.arrived = this.goal;
    this.braking = true;
  }

  update(dt, stick, obstacles, time) {
    this.arrived = null;
    if (Math.hypot(stick.x, stick.z) > 0.2) this.braking = false;
    if (this.path) {
      if (Math.hypot(stick.x, stick.z) > 0.2) this.path = null; // taking the wheel cancels it
      else stick = this.autopilot(dt);
    }
    const power = Math.min(1, Math.hypot(stick.x, stick.z));
    const ground = Math.max(terrainHeight(this.pos.x, this.pos.z), rampHeight(this.pos.x, this.pos.z));
    const wet = ground < WATERLINE;
    this.afloat += ((wet ? 1 : 0) - this.afloat) * Math.min(1, dt * 6);
    // The duck is on a loose spring, so it overshoots and wobbles as it fills
    this.popped = wet && this.duck < 0.2 && this.puff <= 0.5;
    if (this.popped) this.puff = 4;
    this.puff += ((wet ? 1 : 0) - this.duck) * 170 * dt - this.puff * 10 * dt;
    this.duck = Math.max(0, this.duck + this.puff * dt);
    if (!this.duck) this.puff = 0;
    const ride = this.ride + Math.sin(time * 2.2) * 0.09 * this.afloat;
    const floor = Math.max(ground, ride);
    const airborne = this.pos.y > floor + 0.25;

    // Point the stick where you want to go; the bus turns and drives there.
    let turn = 0;
    if (power > 0.05 && !airborne) {
      const want = Math.atan2(stick.x, stick.z);
      const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
      const rate = 3.1 * Math.min(1, 0.45 + this.speed / 9);
      turn = Math.max(-rate, Math.min(rate, diff * 7));
      this.heading += turn * dt;
      const push = power * 26 * Math.max(0.22, Math.cos(diff));
      this.vel.x += Math.sin(this.heading) * push * dt;
      this.vel.z += Math.cos(this.heading) * push * dt;
    }

    // Tyres grip sideways, a hull does not. That is what makes the sea slidey.
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let forward = this.vel.x * fx + this.vel.z * fz;
    let sideways = this.vel.x * fz - this.vel.z * fx;
    if (!airborne) {
      forward *= Math.exp(-dt * (this.braking ? 6 : power > 0.05 ? 1.35 : 2.6));
      sideways *= Math.exp(-dt * (this.afloat > 0.5 ? 2.4 : 7));
    }
    this.vel.x = fx * forward + fz * sideways;
    this.vel.z = fz * forward - fx * sideways;

    // A current carries you back if you head for the horizon.
    const ox = this.pos.x - CENTRE.x, oz = this.pos.z - CENTRE.z, out = Math.hypot(ox, oz);
    if (out > WORLD_RADIUS) {
      const pull = (out - WORLD_RADIUS) * 3 * dt;
      this.vel.x -= (ox / out) * pull; this.vel.z -= (oz / out) * pull;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    for (const o of obstacles) {
      for (const end of [1.5, -1.5]) {
        const dx = this.pos.x + fx * end - o.x, dz = this.pos.z + fz * end - o.z;
        const d = Math.hypot(dx, dz), min = o.r + 1.15;
        if (d < min && d > 0.001) {
          const nx = dx / d, nz = dz / d, into = this.vel.x * nx + this.vel.z * nz;
          this.pos.x += nx * (min - d); this.pos.z += nz * (min - d);
          if (into < 0) { this.vel.x -= nx * into * 1.35; this.vel.z -= nz * into * 1.35; }
        }
      }
    }

    // Up and down: follow the ground, and fly off the top of ramps.
    const under = Math.max(terrainHeight(this.pos.x, this.pos.z), rampHeight(this.pos.x, this.pos.z), ride);
    this.vel.y -= 26 * dt;
    let y = this.pos.y + this.vel.y * dt;
    if (y <= under) {
      const rise = (under - this.pos.y) / Math.max(dt, 0.001);
      this.landed = this.vel.y < -7;
      this.vel.y = Math.min(9, Math.max(0, rise));
      y = this.pos.y + Math.min(under - this.pos.y, 14 * dt);
      if (under < this.pos.y) y = under;
    } else this.landed = false;
    this.pos.y = y;
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this.sync(dt, turn, time, airborne);
  }

  get ride() { return WATERLINE + (ON_DUCK - WATERLINE) * Math.min(1.15, this.duck); }

  sync(dt, turn, time = 0, airborne = false) {
    const size = Math.max(0.001, this.duck);
    this.inflatable.visible = this.duck > 0.04;
    this.inflatable.scale.set(0.45 + size * 0.55, size, 0.6 + size * 0.4);
    this.inflatable.position.y = (Math.min(1, size) - 1) * 1.1; // comes up from underneath
    const h = (x, z) => Math.max(terrainHeight(x, z), rampHeight(x, z), this.ride);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const front = h(this.pos.x + fx * 2, this.pos.z + fz * 2), back = h(this.pos.x - fx * 2, this.pos.z - fz * 2);
    const pitch = airborne ? Math.max(-0.35, Math.min(0.35, -this.vel.y * 0.03)) : -Math.atan2(front - back, 4);
    const lean = turn * Math.min(1, this.speed / 12) * 0.05 + Math.sin(time * 1.7) * 0.035 * this.afloat;
    const ease = dt ? Math.min(1, dt * 9) : 1;
    this.tilt.rotation.x += (pitch - this.tilt.rotation.x) * ease;
    this.tilt.rotation.z += (lean - this.tilt.rotation.z) * ease;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
    for (const w of this.wheels) {
      w.children[0].rotation.x += this.speed * dt * 2;
      if (w.front) w.rotation.y += (Math.max(-0.5, Math.min(0.5, turn * 0.25)) - w.rotation.y) * ease;
    }
  }
}
