// The sea, the road markings painted on it, the wake, and the floating ramps.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { STOPS, RAMPS, CENTRE, dock, routeTo } from './map.js';

const vertex = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vPos = w.xz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const fragment = /* glsl */ `
  uniform vec4 uIslands[${STOPS.length}]; // x, z, radius, phase
  uniform float uTime, uGloom;
  varying vec2 vPos;

  float shore(vec4 s) { // distance to this island's waterline, same shape as map.js
    vec2 d = vPos - s.xy;
    float a = atan(d.y, d.x);
    return length(d) - s.z * (1.0 + 0.07 * sin(2.0 * a + s.w) + 0.045 * sin(3.0 * a + s.w * 2.1));
  }

  void main() {
    float d = 1e3;
    for (int i = 0; i < ${STOPS.length}; i++) d = min(d, shore(uIslands[i]));

    vec3 deep = vec3(0.075, 0.47, 0.56), mid = vec3(0.13, 0.60, 0.65), shallow = vec3(0.36, 0.77, 0.74);
    float wob = sin(vPos.x * 0.35 + uTime) * 0.35 + sin(vPos.y * 0.3 - uTime * 0.8) * 0.35;
    vec3 c = mix(mid, deep, step(8.5, d + wob * 1.5));
    c = mix(shallow, c, step(3.8, d + wob));

    // Foam that breathes in and out along the beach
    float edge = 1.1 + 0.6 * sin(uTime * 0.9);
    c = mix(c, vec3(0.93, 0.98, 0.96), step(abs(d + wob * 0.5 - edge), 0.28));

    // Short pen strokes for waves
    vec2 cell = floor(vPos / vec2(9.0, 5.0));
    float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    vec2 p = fract(vPos / vec2(9.0, 5.0)) * vec2(9.0, 5.0) - vec2(2.0 + r * 5.0, 2.5);
    float grow = smoothstep(0.0, 1.0, sin(uTime * 0.8 + r * 40.0));
    float stroke = step(abs(p.y + sin(p.x * 2.4) * 0.16), 0.07) * step(abs(p.x), 1.3 * grow) * step(0.55, r) * step(9.0, d);
    c = mix(c, vec3(0.55, 0.83, 0.84), stroke * 0.8);

    c = mix(c, c * vec3(0.32, 0.38, 0.52), uGloom);
    gl_FragColor = vec4(c, 1.0);
  }`;

export function buildSea(scene) {
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment,
    uniforms: {
      uIslands: { value: STOPS.map((s) => new THREE.Vector4(s.x, s.z, s.r, s.phase)) },
      uTime: { value: 0 }, uGloom: { value: 0 },
    },
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), material);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(CENTRE.x, 0, CENTRE.z);
  scene.add(plane);

  // Road markings from every stop to the next, painted straight onto the water
  const spots = [];
  STOPS.forEach((from, i) => {
    const to = STOPS[(i + 1) % STOPS.length];
    const curve = new THREE.CatmullRomCurve3(
      routeTo(dock(from), to).slice(0, -1).map((p) => new THREE.Vector3(p.x, 0.06, p.z)), false, 'centripetal');
    const n = Math.floor(curve.getLength() / 4.2);
    for (let j = 1; j < n; j++) {
      const p = curve.getPointAt(j / n), t = curve.getTangentAt(j / n);
      spots.push([p, Math.atan2(t.x, t.z)]);
    }
  });
  const stripe = new THREE.PlaneGeometry(0.5, 2.1).rotateX(-Math.PI / 2);
  const dashes = new THREE.InstancedMesh(stripe, new THREE.MeshBasicMaterial({ color: '#f7f5ee' }), spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([p, ry], i) => {
    o.position.copy(p);
    o.rotation.y = ry;
    o.updateMatrix();
    dashes.setMatrixAt(i, o.matrix);
  });
  scene.add(dashes);

  for (const r of RAMPS) {
    const k = new Kit(0.08), slope = Math.atan2(r.height, r.length / 2), side = Math.hypot(r.height, r.length / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const along = (i + 0.5) / 6;
      k.add(new THREE.BoxGeometry(r.width, 0.2, side / 6 - 0.08), i % 2 ? '#f7f5ee' : '#e8542f',
        0, r.height * along - 0.3, s * (r.length / 2) * (1 - along), { rx: s * slope, outline: i % 2 ? 0.05 : 0.08 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.add(new THREE.CylinderGeometry(0.6, 0.6, 2.4, 9), '#2a7f9e', x * (r.width / 2 - 0.4), 0, z * r.length * 0.24, { rx: Math.PI / 2 });
    }
    const ramp = k.build();
    ramp.position.set(r.x, 0, r.z);
    ramp.rotation.y = r.angle;
    scene.add(ramp);
  }

  // Wake: a pool of foam rings that spread and sink
  const wake = new THREE.InstancedMesh(new THREE.CircleGeometry(1.1, 10).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#dff5f2' }), 60);
  wake.frustumCulled = false;
  const puffs = Array.from({ length: 60 }, () => ({ x: 0, z: 0, age: 9 }));
  let next = 0, since = 0;
  scene.add(wake);

  return (time, dt, bus, gloom, touring) => {
    dashes.visible = touring; // they would run through the text at the top of the page
    material.uniforms.uTime.value = time;
    material.uniforms.uGloom.value = gloom;
    dashes.material.color.setScalar(1 - gloom * 0.5);
    wake.material.color.set('#dff5f2').multiplyScalar(1 - gloom * 0.55);
    if (bus.popped) { // splash
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        puffs[next] = { x: bus.pos.x + Math.cos(a) * 3.6, z: bus.pos.z + Math.sin(a) * 4.2, age: i % 2 ? -0.08 : 0 };
        next = (next + 1) % puffs.length;
      }
    }
    since += bus.speed * dt;
    if (bus.afloat > 0.5 && bus.pos.y < 0.8 && since > 0.7) {
      since = 0;
      for (const s of [-1, 1]) {
        puffs[next] = {
          x: bus.pos.x - Math.sin(bus.heading) * 3.6 + Math.cos(bus.heading) * s * 1.5,
          z: bus.pos.z - Math.cos(bus.heading) * 3.6 - Math.sin(bus.heading) * s * 1.5, age: 0,
        };
        next = (next + 1) % puffs.length;
      }
    }
    puffs.forEach((p, i) => {
      p.age += dt;
      const size = p.age > 0 && p.age < 1.3 ? Math.sin((p.age / 1.3) * Math.PI) * 0.75 + 0.05 : 0;
      o.position.set(p.x, 0.03, p.z);
      o.rotation.y = 0;
      o.scale.setScalar(size);
      o.updateMatrix();
      wake.setMatrixAt(i, o.matrix);
    });
    wake.instanceMatrix.needsUpdate = true;
  };
}
