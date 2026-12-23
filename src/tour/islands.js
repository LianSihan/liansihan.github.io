// Scenery. One function per stop. Coordinates are local to the island:
// x is right, z is towards the camera, y = 0 is the ground.
// Keep the strip |x| < 5, z > -2 clear: that is where the bus drives in.
import * as THREE from 'three';
import { Kit, glow, sign, font, dice, INK } from './kit.js';
import { STOPS, LAND, beachProfile, shoreRadius } from './map.js';

const LEAF = ['#4f9e3a', '#62b346', '#3f8a35'];
const CARD = '#c99a63', CARD_DARK = '#a87a48';

// ---- Bits used on several islands ----

function tree(k, api, x, z, s = 1) {
  k.tube(x, 0, z, 0.28 * s, 0.42 * s, 2.6 * s, '#7a5232', { sides: 6 });
  k.ball(x, 3.5 * s, z, 1.7 * s, LEAF[0], { squash: [1.25, 0.75, 1.2] });
  k.ball(x - 0.9 * s, 4.3 * s, z + 0.3 * s, 1.15 * s, LEAF[1], { squash: [1.2, 0.75, 1.1] });
  k.ball(x + 1 * s, 4.4 * s, z - 0.2 * s, 1.2 * s, LEAF[1], { squash: [1.2, 0.75, 1.1] });
  api.solid(x, z, 0.6 * s);
}

function palm(k, api, x, z, s = 1, lean = 0.2) {
  for (let i = 0; i < 5; i++) {
    k.tube(x + lean * i * i * 0.18 * s, i * 1.05 * s, z, 0.2 * s, 0.27 * s, 1.15 * s, i % 2 ? '#9b7043' : '#8a6139', { sides: 6 });
  }
  const tx = x + lean * 4.6 * s, ty = 5.3 * s;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.add(new THREE.ConeGeometry(0.42 * s, 3 * s, 3), LEAF[i % 3],
      tx + Math.cos(a) * 1.3 * s, ty - 0.25 * s, z + Math.sin(a) * 1.3 * s, { ry: -a + Math.PI / 2, rx: Math.PI / 2 + 0.35 });
  }
  k.ball(tx, ty - 0.2, z, 0.35 * s, '#7a5232', { detail: 0 });
  api.solid(x, z, 0.5 * s);
}

const rock = (k, x, z, s, colour) =>
  k.ball(x, 0.25 * s, z, s, colour, { detail: 0, squash: [1.2, 0.75, 1], ry: x * 3 });

// Outlines on a 5 x 5 grid. The hole in the A is cut out separately.
const LETTERS = {
  S: [[0, 0], [4, 0], [4, 3], [1, 3], [1, 4], [4, 4], [4, 5], [0, 5], [0, 2], [3, 2], [3, 1], [0, 1]],
  I: [[0, 0], [3, 0], [3, 1], [2, 1], [2, 4], [3, 4], [3, 5], [0, 5], [0, 4], [1, 4], [1, 1], [0, 1]],
  H: [[0, 0], [1, 0], [1, 2], [3, 2], [3, 0], [4, 0], [4, 5], [3, 5], [3, 3], [1, 3], [1, 5], [0, 5]],
  A: [[0, 0], [1, 0], [1, 1.6], [3, 1.6], [3, 0], [4, 0], [4, 5], [0, 5]],
  N: [[0, 0], [1, 0], [1, 3], [3, 0], [4, 0], [4, 5], [3, 5], [3, 2], [1, 5], [0, 5]],
};

function letters(k, api, text, x, z, cell, colours) {
  [...text].forEach((ch, n) => {
    const shape = new THREE.Shape(LETTERS[ch].map(([a, b]) => new THREE.Vector2(a * cell, b * cell)));
    if (ch === 'A') shape.holes.push(new THREE.Path([[1, 2.6], [1, 4], [3, 4], [3, 2.6]].map(([a, b]) => new THREE.Vector2(a * cell, b * cell))));
    k.add(new THREE.ExtrudeGeometry(shape, { depth: cell * 1.4, bevelEnabled: false }), colours[n], x, 0, z);
    const wide = Math.max(...LETTERS[ch].map(([a]) => a));
    for (let i = 0; i < wide; i += 2) api.solid(x + (i + 0.5) * cell, z + 0.5, cell * 0.8);
    x += (wide + 0.8) * cell;
  });
}

// ---- 1. Home: an HDB block, a bus shelter and a very large name ----

function home(k, api) {
  // The block: long corridors, coloured stairwells, laundry on poles.
  const floors = 5, w = 19, storey = 1.75, deck = 1.6;
  k.box(-1, 0, -11.5, w, deck, 4.4, '#cfc8b8');
  for (let i = -4; i <= 4; i++) k.box(-1 + i * 2.2, 0, -9.35, 0.4, deck, 0.4, '#f4efe2', { outline: 0.05 });
  k.box(-1, deck, -11.8, w, floors * storey, 3.8, '#f4efe2');
  for (let f = 0; f < floors; f++) {
    const y = deck + f * storey;
    k.box(-1, y + 0.78, -9.86, w - 0.6, 0.86, 0.1, '#4b5a63', { outline: 0 });
    k.box(-1, y, -9.55, w, 0.72, 0.5, f % 2 ? '#f4efe2' : '#ffd166', { outline: 0.05 });
    for (let i = 0; i < 6; i++) {
      k.box(-8.6 + i * 3 + (f % 2), y + 0.7, -9.8, 0.7, 0.95, 0.14, ['#c44536', '#2a7f9e', '#6b8f3a'][(i + f) % 3], { outline: 0 });
    }
  }
  const roof = deck + floors * storey;
  for (const x of [-10.2, 8.2]) k.box(x, 0, -11.5, 2, roof + 1, 5, '#e8542f');
  k.box(-1, roof, -11.8, w + 0.4, 0.4, 4.2, '#d9d2c2');
  k.box(-4, roof + 0.4, -12, 3, 1.4, 2.4, '#d9d2c2');
  const wash = ['#e8542f', '#ffd166', '#2a9fbf', '#ffffff', '#f49ac1'];
  for (const [x, f] of [[-6, 1], [1.5, 2], [5, 3], [-3, 3]]) {
    const y = deck + f * storey + 0.5;
    k.box(x, y, -8.2, 0.08, 0.08, 2.6, '#c9a26a', { outline: 0 });
    for (let i = 0; i < 3; i++) k.box(x, y - 0.8, -8.9 + i * 0.75, 0.06, 0.8, 0.55, wash[(i + f + (x > 0 ? 2 : 0)) % 5], { outline: 0.03 });
  }
  for (let i = -5; i <= 5; i++) api.solid(-1 + i * 2, -11.4, 2.6);

  letters(k, api, 'SIHAN', -9.2, -4.6, 0.78, ['#e8542f', '#ffc23c', '#2a9fbf', '#86d13d', '#f27ba5']);

  // Bus shelter
  k.at(10.5, 0, 3.2, -Math.PI / 2, (s) => {
    for (const x of [-2.4, 2.4]) s.box(x, 0, -0.7, 0.2, 2.7, 0.2, '#6f7a80');
    s.box(0, 2.7, 0, 6, 0.2, 2.4, '#5e9e2b');
    s.box(0, 0.4, -0.75, 4.8, 1.9, 0.08, '#bfe3ea', { outline: 0.05 });
    s.box(0, 0.6, -0.1, 4, 0.16, 0.6, '#e8542f');
  });
  for (const z of [1, 3.2, 5.4]) api.solid(11, z, 1.1);

  tree(k, api, -13, -2, 1.15); tree(k, api, 13, -5.5, 1.3); tree(k, api, -12, 6, 0.9);

  // Lamp post and bench
  k.tube(-6.5, 0, 8, 0.1, 0.14, 5, '#8b8f94', { sides: 6 });
  k.box(-5.8, 4.9, 8, 1.6, 0.12, 0.16, '#8b8f94');
  k.box(-5.15, 4.75, 8, 0.7, 0.14, 0.35, '#fff3c4', { outline: 0.04 });
  api.solid(-6.5, 8, 0.3);
  k.box(-9, 0.4, 3, 2.6, 0.15, 0.8, '#b98a5a');
  k.box(-9, 0, 3, 1.8, 0.4, 0.4, '#8b8f94');
  api.solid(-9, 3, 1.1);

  for (const [x, z] of [[-6, 11], [-5, 12.2], [6.4, 11.4]]) api.knock('cone', x, z);
  api.knock('ball', 8, -1.5);
}

// ---- 2. Lights, Camera, Fight!: a kid's cardboard monster movie on a kitchen table ----

function lightsCameraFight(k, api) {
  // Picnic cloth
  k.box(0, 0, -0.5, 17.6, 0.04, 13.4, '#ead9b5', { outline: 0 });
  for (let i = 0; i < 9; i++) k.box(-8 + i * 2, 0.01, -0.5, 1, 0.05, 13, '#b5473c', { outline: 0 });

  // Cardboard skyline with marker-pen windows
  const r = dice(7);
  for (let i = 0; i < 8; i++) {
    const x = -13 + i * 3.7, h = r(4.5, 9.5), z = -11.5 + (i % 2) * 1.6 + Math.abs(x) * 0.12;
    k.at(x, 0, z, r(-0.15, 0.15), (b) => {
      b.box(0, 0, 0, 3, h, 0.35, i % 2 ? CARD : CARD_DARK);
      for (let y = 0.9; y < h - 0.9; y += 1.3) for (const wx of [-0.8, 0.1, 0.95]) {
        b.box(wx, y, 0.2, 0.42, 0.6, 0.06, r() > 0.3 ? INK : '#ffd166', { outline: 0 });
      }
      b.box(0.9, 0, -0.9, 0.25, h * 0.7, 1.6, CARD_DARK); // the prop holding it up
    });
    api.solid(x, z, 1.6);
  }

  // The boss, on sticks
  const boss = new Kit(0.12);
  boss.cutout([[-1.6, 0], [-1.3, 2.4], [-2.6, 3.2], [-4.4, 2.3], [-5, 3.2], [-4.6, 4.6], [-2.2, 5.6], [-1.3, 6.2], [-1.5, 7.4], [-2.2, 9], [-0.7, 8.1],
    [0.7, 8.1], [2.2, 9], [1.5, 7.4], [1.3, 6.2], [2.2, 5.6], [4.6, 4.6], [5, 3.2], [4.4, 2.3], [2.6, 3.2], [1.3, 2.4], [1.6, 0]], 0, 0, 0, 0.4, '#3d6b3a');
  boss.cutout([[-1, 0.6], [-0.9, 3.8], [0, 4.6], [0.9, 3.8], [1, 0.6]], 0, 0.2, 0.42, 0.1, '#a9b45c', { outline: 0.05 });
  boss.cutout([[-1.25, 0.45], [-0.25, 0], [-1.15, -0.1]], 0, 7, 0.42, 0.08, '#ffd166', { outline: 0.04 });
  boss.cutout([[1.25, 0.45], [1.15, -0.1], [0.25, 0]], 0, 7, 0.42, 0.08, '#ffd166', { outline: 0.04 });
  boss.cutout([[-1, 0], [-0.6, -0.55], [-0.3, 0], [0, -0.55], [0.3, 0], [0.6, -0.55], [1, 0]], 0, 6.35, 0.42, 0.08, '#ffffff', { outline: 0.04 });
  for (const s of [-1, 1]) boss.box(s * 0.8, -1.2, 0.1, 0.3, 1.6, 0.3, '#d9b27c');
  const bossMesh = boss.build();
  bossMesh.position.set(1, 1, -7);
  api.group.add(bossMesh);
  api.solid(1, -7, 2);
  api.each((t) => {
    bossMesh.rotation.z = Math.sin(t * 1.6) * 0.07;
    bossMesh.position.y = 1 + Math.abs(Math.sin(t * 1.6)) * 0.35;
  });

  // Our hero, in the bug helmet
  k.at(-3.2, 0, -4.2, 0.5, (h) => {
    h.box(-0.28, 0, 0, 0.36, 0.7, 0.4, '#34549a');
    h.box(0.28, 0, 0, 0.36, 0.7, 0.4, '#34549a');
    h.box(0, 0.7, 0, 1.05, 0.95, 0.7, '#2f2e33');
    h.ball(0, 2.2, 0, 0.75, '#f0c39a');
    h.ball(0, 2.45, -0.1, 0.82, '#2b2b2e', { squash: [1, 0.8, 1] });
    for (const s of [-1, 1]) {
      h.ball(s * 0.35, 2.35, 0.62, 0.26, '#7fb23c');
      h.tube(s * 0.45, 2.9, 0, 0.05, 0.05, 0.9, INK, { rz: -s * 0.5, sides: 4, outline: 0 });
    }
    h.box(0.75, 0.95, 0.5, 0.18, 0.18, 1.7, '#c9a26a'); // chopstick sword
  });
  api.solid(-3.2, -4.2, 0.8);

  // Paper grass and trees
  const grass = (x, z, n, ry) => {
    const pts = [[0, 0]];
    for (let i = 0; i < n; i++) pts.push([i + 0.35, r(1.2, 2.6)], [i + 1, 0.4]);
    pts.push([n, 0]);
    k.cutout(pts, x, 0, z, 0.15, LEAF[0], { ry });
  };
  grass(-16, -2, 5, 0.5); grass(9.5, -3.5, 6, -0.5); grass(-15.5, 4, 4, 0.7); grass(11.5, 3, 4, -0.8);
  for (const [x, z] of [[-13, -5], [13, -6.5]]) {
    k.box(x, 0, z, 0.6, 1.4, 0.2, CARD_DARK);
    for (let i = 0; i < 3; i++) k.cutout([[-2 + i * 0.4, 0], [2 - i * 0.4, 0], [0, 2.4]], x, 1.2 + i * 1.4, z + i * 0.05, 0.18, LEAF[(i + 1) % 3]);
    api.solid(x, z, 1);
  }

  // Film camera on a tripod
  k.at(9.5, 0, 6.5, -2.4, (c) => {
    for (const a of [0, 2.1, 4.2]) {
      c.tube(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55, 0.07, 0.07, 2.3, '#4a4a4d', { sides: 4, rx: -Math.cos(a) * 0.45, rz: Math.sin(a) * 0.45, outline: 0.04 });
    }
    c.box(0, 2.1, 0, 0.9, 1, 1.7, '#35363a');
    c.tube(0, 2.25, 1.2, 0.32, 0.42, 0.7, '#5a5c62', { rx: Math.PI / 2 });
    for (const z of [-0.5, 0.45]) c.add(new THREE.CylinderGeometry(0.55, 0.55, 0.25, 12), '#35363a', 0, 3.6, z, { rz: Math.PI / 2 });
  });
  api.solid(9.5, 6.5, 1);

  // Clapperboard
  const board = new Kit(0.07);
  board.box(0, 0, 0, 3.6, 2.4, 0.25, '#26262a');
  board.box(0, 2.4, 0, 3.6, 0.45, 0.24, '#26262a');
  for (let i = 0; i < 4; i++) board.box(-1.35 + i * 0.9, 2.4, 0, 0.45, 0.45, 0.27, '#ffffff', { outline: 0 });
  const clapper = board.build();
  const words = sign(3.2, 1.9, (c, w, h) => {
    c.fillStyle = '#26262a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    c.font = font(800, h * 0.24);
    c.fillText('LIGHTS, CAMERA,', w * 0.05, h * 0.3, w * 0.9);
    c.fillText('FIGHT!', w * 0.05, h * 0.58);
    c.font = font(600, h * 0.17);
    c.fillText('SCENE 2   TAKE 47', w * 0.05, h * 0.88);
  });
  words.position.set(0, 1.2, 0.14);
  clapper.add(words);
  clapper.position.set(-10, 0, 6.5);
  clapper.rotation.set(-0.15, 0.35, 0);
  api.group.add(clapper);
  api.solid(-10, 6.5, 1.5);

  // Giant crayons to go round, small ones to run over
  for (const [x, z, ry, colour] of [[6.8, -1.5, 0.9, '#d9489a'], [-7.4, 0.8, -0.6, '#7b4bc4']]) {
    k.at(x, 0, z, ry, (g) => {
      g.add(new THREE.CylinderGeometry(0.5, 0.5, 3.6, 8), colour, 0, 0.5, 0, { rx: Math.PI / 2 });
      g.add(new THREE.ConeGeometry(0.42, 0.9, 8), colour, 0, 0.5, 2.25, { rx: Math.PI / 2 });
    });
    api.solid(x, z, 1.2);
  }
  for (const [colour, x, z] of [['#e8542f', -5.6, 7], ['#2a9fbf', 5.4, 4.4], ['#ffc23c', 6.2, 9.4], ['#86d13d', -6.4, 4], ['#d9489a', -5.6, 10.5]]) {
    api.knock('crayon', x, z, colour);
  }
}

// ---- 3. Vergil Adventure: everything here has been cut in half ----

function vergil(k, api) {
  const tops = [];
  const pillar = (x, z, w, h, cut, colour) => {
    k.cutout([[-w, 0], [w, 0], [w, h + cut], [-w, h - cut]], x, 0, z, w * 1.6, colour);
    const t = new Kit(0.1);
    t.cutout([[-w, -cut], [w, cut], [w, 3.4], [w * 0.4, 4], [-w, 3]], 0, 0, 0, w * 1.6, colour);
    const mesh = t.build(), len = Math.hypot(w, cut);
    mesh.position.set(x, h, z);
    api.group.add(mesh);
    tops.push({ mesh, x, h, dx: w / len, dy: cut / len });
    api.solid(x, z + w * 0.8, w * 1.25);
  };
  pillar(-9, -9, 1.7, 4.2, 0.9, '#7f93ab');
  pillar(-3.4, -12.5, 2.1, 6.4, -1.1, '#6f839c');
  pillar(4, -11.5, 1.8, 4.6, 1.1, '#8ea2b8');
  pillar(10, -8, 1.6, 5.4, -0.8, '#7f93ab');
  pillar(-13, -2, 1.3, 2.4, 0.6, '#8ea2b8');

  // The sword in the ground
  k.at(-0.4, 0, -5.5, 0.35, (s) => {
    const o = { rz: 0.16 };
    s.add(new THREE.BoxGeometry(0.62, 9, 0.16), '#e6eef5', 0, 4, 0, o);
    s.add(new THREE.BoxGeometry(0.16, 9, 0.2), '#a9bccd', 0.24, 4, 0, { ...o, outline: 0 });
    s.add(new THREE.CylinderGeometry(0.85, 0.85, 0.24, 8), '#d9b13b', -0.74, 8.55, 0, o);
    s.add(new THREE.BoxGeometry(0.42, 3, 0.42), '#23315c', -1.02, 10.2, 0, o);
    for (let i = 0; i < 4; i++) {
      s.add(new THREE.BoxGeometry(0.46, 0.22, 0.46), '#f4efe2', -0.85 - i * 0.11, 9.2 + i * 0.68, 0, { rz: 0.16 + (i % 2 ? 0.5 : -0.3), outline: 0 });
    }
  });
  rock(k, -1.2, -5.3, 1.3, '#6f839c');
  rock(k, 0.8, -5, 1, '#7f93ab');
  api.solid(-0.2, -5.4, 1.5);

  // Crystals
  const r = dice(21);
  for (const [x, z] of [[-10.5, 4], [-11.5, 5.2], [10.5, 1.5], [11.6, 2.6], [9.2, 8.5], [6.4, -6]]) {
    k.cone(x, 0, z, 0.55, r(1.8, 3.4), '#4bb3ff', { sides: 5, rz: r(-0.3, 0.3) });
    k.cone(x + 0.7, 0, z + 0.3, 0.35, r(0.9, 1.7), '#9ad7ff', { sides: 5, rz: r(-0.5, 0) });
    api.solid(x, z, 0.8);
  }

  // A racecourse rail and a lucky horseshoe, for the Umamusume half
  for (let i = 0; i < 5; i++) {
    k.box(-12.4 + i * 1.6, 0, 8 + i * 0.75, 0.16, 1.2, 0.16, '#ffffff');
    if (i) k.box(-13.2 + i * 1.6, 1.05, 7.62 + i * 0.75, 1.85, 0.18, 0.14, '#ffffff', { ry: -0.44 });
    api.solid(-12.4 + i * 1.6, 8 + i * 0.75, 0.5);
  }
  k.add(new THREE.TorusGeometry(1.1, 0.28, 5, 12, Math.PI * 1.5), '#d9b13b', 8.6, 1.3, 4.2, { rz: -Math.PI / 4 });
  api.solid(8.6, 4.2, 0.9);

  // Every few seconds: a flash of blue, and the tops slide apart again
  const arcs = [[-4, 5, -7, 0.5], [4, 4.6, -6, -0.6], [0, 6.5, -8, 0.1]].map(([x, y, z, rz]) => {
    const a = new Kit(0), outer = [], inner = [];
    for (let i = 0; i <= 14; i++) {
      const t = -1.2 + (i / 14) * 2.4;
      outer.push([Math.sin(t) * 7, Math.cos(t) * 2.4 - 1.6]);
      inner.unshift([Math.sin(t) * 7, Math.cos(t) * 1.7 - 1.45]);
    }
    a.cutout([...outer, ...inner.slice(1, -1)], 0, 0, 0, 0.1, '#7fd0ff');
    const m = a.build({ material: glow, shadow: false });
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.visible = false;
    api.group.add(m);
    return m;
  });
  api.each((t) => {
    const c = t % 5;
    arcs.forEach((m, i) => {
      const p = (c - i * 0.16) / 0.28;
      m.visible = p > 0 && p < 1;
      if (m.visible) m.scale.set(0.4 + p, 1.3 - p, 1);
    });
    const p = c < 0.5 ? 0 : c < 1.3 ? (c - 0.5) / 0.8 : c > 4 ? 5 - c : 1;
    const slide = 0.5 * p * p * (3 - 2 * p);
    tops.forEach(({ mesh, x, h, dx, dy }, i) => {
      const s = i % 2 ? slide : -slide;
      mesh.position.x = x + dx * s;
      mesh.position.y = h + dy * s;
    });
  });
  for (const [x, z] of [[-6.5, 5], [5.8, 8], [6, 1.5]]) api.knock('rock', x, z);
}

// ---- 4. Weeping Scarce: the statues only move when you are facing away ----

function weepingScarce(k, api) {
  const wall = '#4a4a57', dark = '#383844', slate = '#2b2b36', iron = '#2f2f38';
  k.at(0, 0, -9.5, 0, (h) => {
    h.box(0, 0, 0, 10, 6, 5.5, wall);
    h.cutout([[-5.6, 0], [5.6, 0], [0, 4]], 0, 6, -3.1, 6.2, slate);
    h.box(-6.3, 0, 0.6, 3.2, 4, 4, dark);
    h.cutout([[-1.9, 0], [1.9, 0], [0, 2]], -6.3, 4, -1.6, 4.4, slate);
    h.box(3, 8.4, -0.8, 1, 2.6, 1, dark);
    h.box(0.2, 0, 2.78, 1.5, 2.7, 0.15, '#5d3a2a');
    h.box(0.2, 0, 3.4, 2.4, 0.35, 1.3, '#6a6a76');
  });
  for (let i = -3; i <= 3; i++) api.solid(i * 2 - 0.8, -9.5, 2.9);

  const lit = [[-3, 3.4, -6.72], [3.2, 3.4, -6.72], [-3, 0.9, -6.72], [3.2, 0.9, -6.72], [0, 7, -6.38]];
  const panes = new Kit(0.05), bars = new Kit(0);
  for (const [x, y, z] of lit) {
    panes.box(x, y, z, 1.2, 1.3, 0.08, '#ffcf5a');
    bars.box(x, y, z + 0.06, 0.1, 1.3, 0.06, INK);
    bars.box(x, y + 0.6, z + 0.06, 1.2, 0.1, 0.06, INK);
  }
  const windows = panes.build({ material: glow.clone(), shadow: false });
  api.group.add(windows, bars.build({ shadow: false }));
  api.each((t) => windows.material.color.setScalar(Math.sin(t * 11) * Math.sin(t * 2.3) > 0.72 ? 0.35 : 1));

  const deadTree = (x, z, s, ry) => k.at(x, 0, z, ry, (d) => {
    const c = '#4d3f38';
    d.tube(0, 0, 0, 0.25 * s, 0.45 * s, 3.2 * s, c, { sides: 5 });
    d.tube(0.75 * s, 2.7 * s, 0, 0.08 * s, 0.22 * s, 2.4 * s, c, { sides: 5, rz: -0.7 });
    d.tube(-0.7 * s, 2.9 * s, 0, 0.08 * s, 0.2 * s, 2.2 * s, c, { sides: 5, rz: 0.65 });
    d.tube(1.7 * s, 4.2 * s, 0.1, 0.04 * s, 0.1 * s, 1.3 * s, c, { sides: 4, rz: 0.4 });
    api.solid(x, z, 0.6 * s);
  });
  deadTree(-12.5, -3, 1.1, 0.3); deadTree(12, -5, 1.3, 2.6); deadTree(12.5, 5, 0.8, 1);

  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // iron fence, with a gap for the bus
    const x = s * (6 + i * 1.9), z = 11.4 - i * 1.15;
    k.box(x, 0, z, 0.16, 1.7, 0.16, iron);
    if (i < 3) k.box(x + s * 0.95, 1.1, z - 0.58, 2.2, 0.1, 0.08, iron, { outline: 0.04, ry: s * 0.54 });
    api.solid(x, z, 0.6);
  }
  for (const [x, z] of [[-9.5, 2.5], [-11, 5], [10, 1]]) { // graves
    k.box(x, 0, z, 1.1, 1.3, 0.3, '#8b8b90');
    k.add(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12), '#8b8b90', x, 1.3, z, { rx: Math.PI / 2 });
    api.solid(x, z, 0.6);
  }

  // The angels, hands over their eyes
  const angel = new Kit(0.07), stone = '#b9bcc0', shade = '#9da1a7';
  angel.tube(0, 0, 0, 0.45, 0.85, 1.9, stone, { sides: 8 });
  angel.tube(0, 1.9, 0, 0.38, 0.5, 0.9, stone, { sides: 8 });
  angel.ball(0, 3.2, 0, 0.42, stone);
  angel.ball(0, 3.35, -0.12, 0.45, shade);
  for (const s of [-1, 1]) {
    angel.tube(s * 0.36, 2.35, 0.3, 0.12, 0.15, 0.95, stone, { sides: 5, rx: 0.5, rz: s * 0.35 });
    angel.cutout([[0, 0], [1.5, 1.5], [1.7, 0.4], [1.2, -1.1], [0.5, -1.5]].map(([x, y]) => [x * s, y]), s * 0.15, 2.3, -0.5, 0.14, shade, { ry: s * 0.35 });
  }
  const model = angel.build();
  const statues = [[-6.5, -4], [6.5, -4.4], [-8, 6.5], [8.6, 6.2], [7.5, -0.5]].map(([x, z], i) => {
    const mesh = i ? model.clone() : model;
    mesh.position.set(x, 0, z);
    api.group.add(mesh);
    return { mesh, x, z };
  });
  api.each((t, dt, bus) => {
    const near = bus.close < 26;
    for (const { mesh, x, z } of statues) {
      const p = mesh.position, dx = bus.x - p.x, dz = bus.z - p.z, d = Math.hypot(dx, dz) || 1;
      const seen = (-dx * Math.sin(bus.heading) - dz * Math.cos(bus.heading)) / d > 0.25;
      if (!near) { // go home when nobody is around
        p.x += (x - p.x) * dt; p.z += (z - p.z) * dt;
        mesh.rotation.y *= 1 - dt;
      } else if (!seen && d > 3.6 && !statues.some((o) => o.mesh !== mesh && Math.hypot(p.x + (dx / d) - o.mesh.position.x, p.z + (dz / d) - o.mesh.position.z) < 2.1)) {
        p.x += (dx / d) * dt * 2.6; p.z += (dz / d) * dt * 2.6;
        mesh.rotation.y = Math.atan2(dx, dz);
      }
    }
  });
}

// ---- 5. Small games: jam entries and prototypes, guarded by the dog ----

function smallGames(k, api) {
  // Good Dog?
  k.at(-3.5, 0, -8.2, 0.12, (d) => {
    const grey = '#7d848a', light = '#cfd4d6', mid = '#a4abb0';
    d.tube(0, 0, -0.5, 2.1, 3.3, 4.2, grey, { sides: 9 });
    d.tube(0, 0, 0.9, 1.3, 2, 3.8, light, { sides: 7 });
    d.ball(0, 5.7, 0, 2.5, grey, { squash: [1, 1, 0.95] });
    d.ball(0, 5, 1.1, 1.9, light, { squash: [1.05, 0.85, 0.9] });
    d.ball(0, 4.7, 2.5, 0.98, mid, { squash: [0.9, 0.72, 1.25] });
    d.ball(0, 5.05, 3.55, 0.42, '#26262a', { squash: [1.2, 0.8, 0.9] });
    for (const s of [-1, 1]) {
      d.cone(s * 1.45, 7.1, -0.2, 0.95, 3, grey, { sides: 4, rz: -s * 0.12 });
      d.cone(s * 1.42, 7.2, 0.25, 0.6, 2.2, '#e3cfc7', { sides: 4, rz: -s * 0.12, outline: 0 });
      d.ball(s * 0.92, 5.95, 2.02, 0.34, '#ffffff', { outline: 0.05 });
      d.ball(s * 0.88, 5.95, 2.27, 0.19, '#26262a', { outline: 0 });
    }
  });
  for (const [x, z] of [[-3.5, -8], [-5.5, -8.6], [-1.6, -8.6]]) api.solid(x, z, 2.2);

  // Arcade cabinet
  k.at(9.5, 0, -4, -0.45, (a) => {
    a.box(0, 0, 0, 2.6, 5.4, 2, '#e8542f');
    a.box(0, 5.4, 0.2, 2.8, 0.9, 2.2, '#ffc23c');
    a.box(0, 2, 1.25, 2.6, 0.3, 1, '#2b2b2e');
    a.box(0, 2.9, 1.02, 2, 1.8, 0.1, '#183f4a', { outline: 0.05 });
    a.tube(-0.6, 2.3, 1.35, 0.06, 0.06, 0.5, INK, { sides: 5, outline: 0 });
    a.ball(-0.6, 2.9, 1.35, 0.18, '#d7263d', { outline: 0.03 });
    for (const [x, y] of [[-0.6, 0.5], [0, 0.9], [0.5, 0.5], [0.1, 0.2]]) a.box(x, 3.3 + y, 1.08, 0.24, 0.24, 0.04, '#9be564', { outline: 0 });
    a.box(0.4, 2.3, 1.4, 0.24, 0.08, 0.24, '#ffc23c', { outline: 0 });
    a.box(0.85, 2.3, 1.3, 0.24, 0.08, 0.24, '#86d13d', { outline: 0 });
  });
  api.solid(9.5, -4, 1.8);

  // A platformer level, floating, with coins
  const coin = new Kit(0.06).add(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12), '#ffc23c', 0, 0, 0, { rx: Math.PI / 2 }).build();
  const coins = [[-13, 2, 3], [-10.2, 4, 2], [-12.6, 6, 2]].map(([x, y, w]) => {
    k.box(x, y, 1, w, 0.8, 1.6, '#a8683a');
    k.box(x, y + 0.8, 1, w + 0.1, 0.3, 1.7, '#62b346', { outline: 0.05 });
    const c = coin.clone();
    c.position.set(x, y + 2.1, 1);
    api.group.add(c);
    return c;
  });
  api.each((t) => coins.forEach((c, i) => { c.rotation.y = t * 3 + i; }));

  // Shooting-range targets for Not Pixel Gun 3D
  for (const [x, z] of [[8, 3], [11, 4]]) {
    k.box(x, 0, z, 0.2, 1.4, 0.2, '#8a6139');
    for (const [size, colour, front] of [[1.1, '#ffffff', 0], [0.75, '#d7263d', 0.06], [0.35, '#ffffff', 0.12]]) {
      k.add(new THREE.CylinderGeometry(size, size, 0.12, 14), colour, x, 2.3, z + front, { rx: Math.PI / 2, outline: front ? 0 : 0.08 });
    }
    api.solid(x, z, 0.7);
  }
  tree(k, api, 4, -12.5, 1.1); tree(k, api, -11.5, -6, 1.1); palm(k, api, 13, -0.5, 1);
  for (const [type, x, z] of [['ball', -6.5, 5], ['ball', 6, 7.5], ['cone', -6, 9], ['cone', 6.6, 10]]) api.knock(type, x, z);
}

// ---- 6. Open source docks: a shell, a bat and a graph of somebody's codebase ----

function openSource(k, api) {
  // nushell: an actual shell, with a prompt
  k.at(-8, 0, -6.5, 0.25, (s) => {
    for (let i = 0; i < 9; i++) {
      const t = i / 8, a = i * 1.05, off = 0.55 * (1 - t);
      k.ball(Math.sin(a) * off, 1.7 + i * 0.86 * (1 - t * 0.32), Math.cos(a) * off, 2.7 * (1 - t * 0.82), i % 2 ? '#f9cf9c' : '#f6b26b', { squash: [1, 0.6, 1] });
    }
    s.box(0.3, 0.5, 3.3, 3, 2, 0.25, '#26262a');
  });
  const prompt = sign(2.7, 1.7, () => {});
  prompt.position.set(-6.85, 1.5, -3.22);
  prompt.rotation.y = 0.25;
  api.group.add(prompt);
  let shown = null;
  api.each((t) => {
    const on = t % 1.2 < 0.6;
    if (on === shown) return;
    shown = on;
    prompt.redraw((c, w, h) => {
      c.fillStyle = '#26262a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#86d13d'; c.font = font(800, h * 0.5); c.textBaseline = 'middle';
      c.fillText('>', w * 0.12, h * 0.54);
      if (on) c.fillRect(w * 0.38, h * 0.3, w * 0.16, h * 0.44);
    });
  });
  api.solid(-8, -6.5, 2.9); api.solid(-6.9, -3.6, 1.4);

  // codebase-memory-mcp: a graph
  const graph = new Kit(0.07), r = dice(11);
  const nodes = Array.from({ length: 11 }, () => new THREE.Vector3(r(-2.9, 2.9), r(-2.2, 2.4), r(-2.2, 2.2)));
  nodes.forEach((n, i) => {
    graph.ball(n.x, n.y, n.z, i % 4 ? 0.42 : 0.68, ['#e8542f', '#2a9fbf', '#ffc23c', '#86d13d'][i % 4]);
    const near = nodes.slice(i + 1).sort((a, b) => a.distanceTo(n) - b.distanceTo(n)).slice(0, 2);
    for (const o of near) {
      const d = o.clone().sub(n), mid = n.clone().add(o).multiplyScalar(0.5);
      const g = new THREE.CylinderGeometry(0.07, 0.07, d.length(), 4);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      graph.add(g, INK, mid.x, mid.y, mid.z, { outline: 0 });
    }
  });
  const web = graph.build();
  web.position.set(8.4, 5.8, -6.5);
  api.group.add(web);
  api.each((t) => { web.rotation.y = t * 0.35; web.position.y = 5.8 + Math.sin(t) * 0.25; });
  k.tube(8.4, 0, -6.5, 1.3, 1.8, 1.4, '#8b8f94', { sides: 8 });
  api.solid(8.4, -6.5, 1.8);

  // bat: "a cat clone with wings", so a cat's face on a bat
  const fur = '#3f3558';
  const wings = [-1, 1].map((s) => {
    const w = new Kit(0.06).cutout([[0, 0.4], [1.2, 1.2], [2.8, 0.9], [2.4, 0.1], [1.9, 0.25], [1.5, -0.45], [1, -0.1], [0.5, -0.6], [0, -0.3]]
      .map(([x, y]) => [x * s, y]), 0, 0, -0.05, 0.1, '#5a4a78').build();
    w.position.x = s * 0.4;
    return w;
  });
  const body = new Kit(0.06);
  body.ball(0, 0, 0, 0.62, fur, { squash: [0.9, 1.1, 0.9] });
  body.ball(0, 0.85, 0.1, 0.55, fur);
  for (const s of [-1, 1]) {
    body.cone(s * 0.32, 1.15, 0.05, 0.22, 0.6, fur, { sides: 4 });
    body.ball(s * 0.2, 0.92, 0.58, 0.12, '#ffe066', { outline: 0 });
  }
  const bat = body.build();
  bat.add(...wings);
  bat.scale.setScalar(1.3);
  api.group.add(bat);
  api.each((t) => {
    bat.position.set(Math.sin(t * 0.7) * 7, 9 + Math.sin(t * 2.1) * 0.6, -7 + Math.cos(t * 0.7) * 3);
    bat.rotation.y = Math.cos(t * 0.7) * 0.6;
    wings[0].rotation.y = -Math.sin(t * 9) * 0.7;
    wings[1].rotation.y = Math.sin(t * 9) * 0.7;
  });

  // Containers, waiting to be merged
  const container = (x, y, z, ry, colour) => k.at(x, y, z, ry, (b) => {
    b.box(0, 0, 0, 5, 2.1, 2.2, colour);
    for (let i = 0; i < 9; i++) b.box(-2.1 + i * 0.52, 0.2, 1.12, 0.12, 1.7, 0.06, INK, { outline: 0 });
  });
  container(-1, 0, -11.5, 0.05, '#2a9fbf');
  container(-0.4, 2.15, -11.4, -0.08, '#e8542f');
  container(4.6, 0, -12, 0.1, '#ffc23c');
  api.solid(-2, -11.5, 1.8); api.solid(0.6, -11.5, 1.8); api.solid(4.6, -12, 2.2);

  // Jetty
  for (const x of [-14, -12.4]) for (let i = 0; i < 4; i++) k.box(x, -1, 2 + i * 1.8, 0.35, 2.1, 0.35, '#7a5232');
  k.box(-13.2, 0.9, 4.7, 3, 0.2, 7.4, '#a8784a');
  for (const z of [2, 4.7, 7.4]) api.solid(-13.2, z, 1.6);

  palm(k, api, 13, 0, 1.1, -0.25); palm(k, api, -13, -5, 0.9, 0.2);
  for (const [x, z] of [[8, 3], [9.6, 3.6], [8.8, 5.6], [-6.4, 6.2], [-6.8, 9]]) api.knock('crate', x, z);
}

// ---- 7. Say hello ----

function contact(k, api) {
  const red = '#d7263d', blue = '#2a7f9e';
  k.at(-3.6, 0, -6.4, 0.15, (p) => {
    p.tube(0, 0, 0, 2.05, 2.15, 0.9, '#26262a', { sides: 14 });
    p.tube(0, 0.9, 0, 1.85, 1.85, 5, red, { sides: 14 });
    p.tube(0, 5.9, 0, 2.2, 2.2, 0.5, red, { sides: 14 });
    p.ball(0, 6.3, 0, 1.95, red, { squash: [1, 0.45, 1] });
    p.box(0, 4.7, 1.72, 1.9, 0.35, 0.3, INK, { outline: 0 });
    p.box(0, 2.6, 1.78, 1.5, 1.5, 0.16, '#ffffff', { outline: 0.05 });
    for (let i = 0; i < 3; i++) p.box(0, 3.65 - i * 0.35, 1.88, 1.05, 0.1, 0.04, INK, { outline: 0 });
  });
  api.solid(-3.6, -6.4, 2.3);
  k.at(6.8, 0, -5, -0.3, (b) => {
    b.box(0, 0, 0, 2.6, 0.3, 2.6, '#8b8f94');
    b.box(0, 5, 0, 2.7, 0.8, 2.7, blue);
    for (const x of [-1.15, 1.15]) for (const z of [-1.15, 1.15]) b.box(x, 0.3, z, 0.22, 4.7, 0.22, blue);
    b.box(0, 0.3, -1.1, 2.2, 4.6, 0.1, '#bfe3ea', { outline: 0 });
    b.box(0, 1.8, -0.8, 1, 1.5, 0.5, '#26262a');
    b.box(-0.35, 2.1, -0.45, 0.24, 1, 0.24, '#e8542f');
  });
  api.solid(6.8, -5, 1.8);
  tree(k, api, -10.5, -3, 1); tree(k, api, 2, -11, 1.25); palm(k, api, 11, 1, 1, 0.2);

  // A paper plane that never quite lands
  const plane = new Kit(0.05).add(new THREE.ConeGeometry(0.9, 2.6, 3), '#ffffff', 0, 0, 0, { rx: Math.PI / 2 }).build();
  plane.scale.y = 0.35;
  api.group.add(plane);
  api.each((t) => {
    const a = t * 0.6;
    plane.position.set(Math.sin(a) * 8, 8 + Math.sin(a * 2) * 1.2, -5 + Math.cos(a) * 5);
    plane.rotation.set(-Math.cos(a * 2) * 0.25, a + Math.PI / 2, 0, 'YXZ');
  });
  for (const [x, z] of [[-5.6, 4], [7.6, 2.5], [6, 8], [-6, 7.5]]) api.knock('letter', x, z);
}

const SCENERY = {
  home, 'lights-camera-fight': lightsCameraFight, 'vergil-adventure': vergil, 'weeping-scarce': weepingScarce,
  'small-games': smallGames, 'open-source': openSource, contact,
};

// ---- Putting an island together ----

function ground(stop) {
  const rings = [0, 0.45, 0.72, 0.8, 0.86, 0.94, 1.02, 1.1, 1.18, 1.27], seg = 56;
  const grass = new THREE.Color(stop.ground), sand = new THREE.Color(stop.sand), wet = sand.clone().multiplyScalar(0.8);
  const pos = [], col = [];
  const point = (d, i) => {
    const a = (i / seg) * Math.PI * 2, r = shoreRadius(stop, a) * d;
    return [Math.cos(a) * r, beachProfile(d) - LAND, Math.sin(a) * r];
  };
  for (let n = 1; n < rings.length; n++) {
    const c = rings[n] <= 0.8 ? grass : rings[n] <= 1.02 ? sand : wet;
    for (let i = 0; i < seg; i++) {
      const a = point(rings[n - 1], i), b = point(rings[n], i), d = point(rings[n], i + 1), e = point(rings[n - 1], i + 1);
      pos.push(...a, ...d, ...b, ...a, ...e, ...d);
      for (let j = 0; j < 6; j++) col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function stopSign(number, name) {
  const w = 5.6, h = 1.5;
  const k = new Kit(0.06);
  k.box(0, 0, 0, 0.2, 5, 0.2, '#6f7a80');
  k.box(0, 3.4, 0.1, w + 0.2, h + 0.2, 0.18, '#ffffff');
  const post = k.build();
  const face = sign(w, h, (c, W, H) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffc857'; c.fillRect(0, 0, H * 0.82, H);
    c.fillStyle = INK; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.font = font(900, H * 0.72);
    c.fillText(number, H * 0.41, H * 0.56);
    c.textAlign = 'left'; c.font = font(800, H * 0.36);
    const max = W - H * 1.05, lines = [''];
    if (c.measureText(name).width * 1.3 < max) c.font = font(800, H * 0.47);
    for (const word of name.split(' ')) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && c.measureText(next).width > max) lines.push(word); else lines[lines.length - 1] = next;
    }
    lines.forEach((l, i) => c.fillText(l, H * 0.95, H * (lines.length > 1 ? 0.33 + i * 0.42 : 0.56), max));
  });
  face.position.set(0, 4.25, 0.21);
  post.add(face);
  return post;
}

function buildIsland(stop, index, name, world) {
  const group = new THREE.Group(), k = new Kit(), updates = [];
  group.position.set(stop.x, LAND, stop.z);
  const api = {
    group,
    solid: (x, z, r) => world.solids.push({ x: stop.x + x, z: stop.z + z, r }),
    knock: (type, x, z, colour) => world.knock(type, stop.x + x, stop.z + z, colour),
    each: (fn) => updates.push(fn),
  };

  // Road up from the beach to the stop, with BUS painted on it like at home
  const south = stop.r * 0.78, north = stop.r * 0.12, mid = (south + north) / 2, long = south - north, tar = '#55565b';
  k.box(0, 0, mid, 6.4, 0.07, long, tar, { outline: 0 });
  for (const x of [-2.9, 2.9]) k.box(x, 0.02, mid, 0.14, 0.07, long - 0.6, '#ffc857', { outline: 0 });
  const word = sign(4.2, 2.6, (c, w, h) => {
    c.fillStyle = tar; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f7f5ee'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = font(900, h * 0.92);
    c.fillText('BUS', w / 2, h * 0.56, w * 0.95);
  });
  word.material = new THREE.MeshLambertMaterial({ map: word.material.map });
  word.receiveShadow = true;
  word.rotation.x = -Math.PI / 2;
  word.position.set(0, 0.09, south - 1.9);

  SCENERY[stop.id](k, api);

  const scenery = k.build(), soil = new THREE.Mesh(ground(stop), scenery.material);
  soil.receiveShadow = true;
  const post = stopSign(String(index + 1), name), postZ = stop.r * 0.5 - 2.4;
  post.position.set(6.6, 0, postZ);
  post.rotation.y = -0.12;
  api.solid(6.6, postZ, 0.4);
  group.add(soil, scenery, word, post);
  world.scene.add(group);

  return (t, dt, bus) => {
    const x = bus.pos.x - stop.x, z = bus.pos.z - stop.z, close = Math.hypot(x, z);
    if (close < 75) for (const fn of updates) fn(t, dt, { x, z, close, heading: bus.heading });
  };
}

export function buildIslands(names, world) {
  const updates = STOPS.map((s, i) => buildIsland(s, i, names[s.id], world));
  return (t, dt, bus) => updates.forEach((fn) => fn(t, dt, bus));
}
