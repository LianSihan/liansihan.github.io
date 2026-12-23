// A small modelling kit. Everything in the world is built from flat-coloured
// shapes that get merged into one mesh plus one "ink" mesh (the same shape,
// slightly fatter, drawn inside out) which gives the hand-inked outline.
import * as THREE from 'three';

export const INK = '#1d1a17';

export const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
const v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

/** Pushes every point out along its corner direction, so hard edges stay closed. */
function fatten(pos, normals, thickness) {
  const corners = new Map();
  const key = (i) => `${Math.round(pos[i] * 500)},${Math.round(pos[i + 1] * 500)},${Math.round(pos[i + 2] * 500)}`;
  for (let i = 0; i < pos.length; i += 3) {
    const k = key(i);
    if (!corners.has(k)) corners.set(k, []);
    const list = corners.get(k), n = [normals[i], normals[i + 1], normals[i + 2]];
    if (!list.some((m) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.999)) list.push(n);
  }
  const push = new Map();
  for (const [k, list] of corners) {
    const s = list.reduce((a, n) => [a[0] + n[0], a[1] + n[1], a[2] + n[2]], [0, 0, 0]);
    const len = Math.hypot(...s) || 1, d = s.map((c) => c / len);
    const facing = list.reduce((a, n) => a + n[0] * d[0] + n[1] * d[1] + n[2] * d[2], 0) / list.length;
    push.set(k, d.map((c) => (c * thickness) / Math.max(0.45, facing)));
  }
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const p = push.get(key(i));
    out[i] = pos[i] + p[0]; out[i + 1] = pos[i + 1] + p[1]; out[i + 2] = pos[i + 2] + p[2];
  }
  return out;
}

export class Kit {
  constructor(outline = 0.09) {
    this.outline = outline;
    this.pos = []; this.nor = []; this.col = []; this.ink = [];
    this.origin = new THREE.Matrix4();
  }

  /** Everything added inside `fn` is placed relative to this spot. */
  at(x, y, z, ry, fn) {
    const saved = this.origin.clone();
    this.origin.multiply(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one));
    fn(this);
    this.origin.copy(saved);
    return this;
  }

  add(geometry, colour, x, y, z, { rx = 0, ry = 0, rz = 0, outline = this.outline } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one));
    g.applyMatrix4(this.origin);
    g.computeVertexNormals(); // not indexed, so this gives flat faces
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const c = new THREE.Color(colour);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.nor.push(n[i], n[i + 1], n[i + 2]);
      this.col.push(c.r, c.g, c.b);
    }
    if (outline) for (const f of fatten(p, n, outline)) this.ink.push(f);
    return this;
  }

  // For all of these, y is the bottom of the shape.
  box(x, y, z, w, h, d, colour, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), colour, x, y + h / 2, z, o);
  }
  tube(x, y, z, top, bottom, h, colour, o = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, o.sides ?? 10), colour, x, y + h / 2, z, o);
  }
  cone(x, y, z, r, h, colour, o = {}) {
    return this.add(new THREE.ConeGeometry(r, h, o.sides ?? 7), colour, x, y + h / 2, z, o);
  }
  // Balls are placed by their centre.
  ball(x, y, z, r, colour, o = {}) {
    const g = new THREE.IcosahedronGeometry(r, o.detail ?? 1);
    if (o.squash) g.scale(...o.squash);
    return this.add(g, colour, x, y, z, o);
  }
  /** A flat shape cut from thick card, standing up and facing the camera. */
  cutout(points, x, y, z, depth, colour, o) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))),
      { depth, bevelEnabled: false });
    return this.add(g, colour, x, y, z, o);
  }

  build({ material = paint, shadow = true } = {}) {
    const attr = (a) => new THREE.Float32BufferAttribute(a, 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(this.pos));
    g.setAttribute('normal', attr(this.nor));
    g.setAttribute('color', attr(this.col));
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    if (this.ink.length) {
      const ig = new THREE.BufferGeometry();
      ig.setAttribute('position', attr(this.ink));
      mesh.add(new THREE.Mesh(ig, ink));
    }
    return mesh;
  }
}

/** A sign face: draws on a canvas and returns a flat, unlit mesh. */
export function sign(w, h, draw, pxPerUnit = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = w * pxPerUnit; canvas.height = h * pxPerUnit;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.redraw = (fn = draw) => { fn(ctx, canvas.width, canvas.height); texture.needsUpdate = true; };
  mesh.redraw();
  return mesh;
}

export const font = (weight, px) => `${weight} ${px}px Grandstander, "Arial Rounded MT Bold", Arial, sans-serif`;

/** Seeded random numbers, so the world looks the same on every visit. */
export function dice(seed) {
  return (min = 0, max = 1) => {
    seed = (seed * 16807) % 2147483647;
    return min + (seed / 2147483647) * (max - min);
  };
}
