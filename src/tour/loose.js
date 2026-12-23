// Things you can run over. Each one is treated as a ball for collisions,
// tumbles, settles, and is quietly put back once you have driven away.
import * as THREE from 'three';
import { Kit, INK } from './kit.js';
import { terrainHeight } from './map.js';

const MODELS = {
  cone: { r: 0.55, mesh: () => new Kit(0.06).box(0, -0.55, 0, 1.1, 0.14, 1.1, '#26262a').cone(0, -0.42, 0, 0.42, 1.3, '#f26a21', { sides: 9 }).tube(0, 0, 0, 0.2, 0.27, 0.24, '#ffffff', { sides: 9, outline: 0 }) },
  ball: { r: 0.8, bounce: 0.65, mesh: () => new Kit(0.07).ball(0, 0, 0, 0.8, '#f27ba5').add(new THREE.TorusGeometry(0.78, 0.08, 5, 14), '#ffffff', 0, 0, 0, { outline: 0 }) },
  crayon: { r: 0.4, mesh: (c) => new Kit(0.05).tube(0, -0.9, 0, 0.28, 0.28, 1.5, c, { sides: 7 }).cone(0, 0.6, 0, 0.24, 0.55, c).tube(0, -0.5, 0, 0.3, 0.3, 0.12, INK, { sides: 7, outline: 0 }) },
  rock: { r: 0.7, mesh: () => new Kit(0.07).ball(0, 0, 0, 0.75, '#8ea2b8', { detail: 0 }) },
  crate: { r: 0.75, mesh: () => new Kit(0.07).box(0, -0.65, 0, 1.3, 1.3, 1.3, '#c99a63').box(0, -0.12, 0, 1.36, 0.24, 1.36, '#8a6139', { outline: 0 }) },
  letter: { r: 0.5, mesh: () => new Kit(0.05).box(0, -0.45, 0, 1.5, 0.95, 0.14, '#ffffff').cutout([[-0.72, 0.45], [0, -0.1], [0.72, 0.45]], 0, 0, 0.08, 0.03, '#e3ddcf', { outline: 0.03 }).box(-0.1, -0.12, 0.1, 0.24, 0.24, 0.06, '#d7263d', { outline: 0 }) },
};

const axis = new THREE.Vector3(), spin = new THREE.Quaternion();

export class Loose {
  constructor(scene) { this.scene = scene; this.items = []; }

  add(type, x, z, colour) {
    const { r, bounce = 0.35, mesh } = MODELS[type];
    const body = mesh(colour).build();
    this.scene.add(body);
    const item = { body, r, bounce, home: new THREE.Vector3(x, terrainHeight(x, z) + r, z), vel: new THREE.Vector3(), spin: new THREE.Vector3(), awake: false, rest: 0 };
    body.position.copy(item.home);
    this.items.push(item);
  }

  update(dt, bus, onHit) {
    const fx = Math.sin(bus.heading), fz = Math.cos(bus.heading);
    for (const it of this.items) {
      const p = it.body.position, dx = p.x - bus.pos.x, dz = p.z - bus.pos.z;
      const along = dx * fx + dz * fz, across = dx * fz - dz * fx;
      const inX = 1.2 + it.r - Math.abs(across), inZ = 2.9 + it.r - Math.abs(along);
      if (inX > 0 && inZ > 0 && Math.abs(p.y - bus.pos.y - 1) < 2.2) {
        // Push out through the nearest side of the bus, plus some of its speed
        const sideways = inX < inZ;
        const nx = sideways ? fz * Math.sign(across || 1) : fx * Math.sign(along || 1);
        const nz = sideways ? -fx * Math.sign(across || 1) : fz * Math.sign(along || 1);
        p.x += nx * Math.min(inX, inZ); p.z += nz * Math.min(inX, inZ);
        const hit = bus.vel.x * nx + bus.vel.z * nz - it.vel.x * nx - it.vel.z * nz;
        if (hit > 0.5) {
          it.vel.x += nx * hit * 1.35; it.vel.z += nz * hit * 1.35;
          it.vel.y = Math.min(9, 1.5 + hit * 0.45);
          it.spin.set(it.vel.z, (Math.random() - 0.5) * 6, -it.vel.x).multiplyScalar(0.7);
          if (hit > 3) onHit(hit);
        }
        it.awake = true;
        it.rest = 0;
      }
      if (!it.awake) continue;

      it.vel.y -= 24 * dt;
      p.addScaledVector(it.vel, dt);
      const land = terrainHeight(p.x, p.z), floor = Math.max(land, -0.3) + it.r;
      if (p.y < floor) {
        p.y = floor;
        it.vel.y = Math.abs(it.vel.y) > 1.5 ? -it.vel.y * it.bounce : 0;
        const drag = Math.exp(-dt * (land < -0.3 ? 1.6 : 2.8));
        it.vel.x *= drag; it.vel.z *= drag;
        it.spin.multiplyScalar(Math.exp(-dt * 3));
      }
      const w = it.spin.length();
      if (w > 0.05) it.body.quaternion.premultiply(spin.setFromAxisAngle(axis.copy(it.spin).divideScalar(w), w * dt));

      it.rest += dt;
      if (it.rest > 9 && Math.hypot(it.home.x - bus.pos.x, it.home.z - bus.pos.z) > 12) {
        p.copy(it.home);
        it.body.quaternion.identity();
        it.vel.set(0, 0, 0);
        it.awake = false;
      }
    }
  }
}
