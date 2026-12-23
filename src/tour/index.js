// Ties the world together: renderer, camera, input and the on-screen route map.
import * as THREE from 'three';
import { STOPS, dock, approach } from './map.js';
import { Bus } from './bus.js';
import { Loose } from './loose.js';
import { buildIslands } from './islands.js';
import { buildSea } from './sea.js';
import { sounds } from './sound.js';

const $ = (sel) => document.querySelector(sel);
const HOME = STOPS[0];
const START = { x: HOME.x + 1.2, z: HOME.z + 6.5, heading: 1.15 };

/**
 * @param canvas   the <canvas> behind the hero
 * @param entries  [{ id, name, card: () => Node }] in route order, read from the page
 */
export async function createTour(canvas, entries) {
  await Promise.all([document.fonts.load('800 20px Grandstander'), document.fonts.load('900 20px Grandstander')]);

  const coarse = matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, coarse ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.setClearColor('#1378a0');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 400);
  const sky = new THREE.HemisphereLight('#ffffff', '#c9b48c', 1.9);
  const sun = new THREE.DirectionalLight('#fff4dc', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 160 });
  sun.shadow.normalBias = 0.08;
  scene.add(sky, sun, sun.target);

  const names = Object.fromEntries(entries.map((e) => [e.id, e.name]));
  const world = { scene, solids: [], knock: (...a) => loose.add(...a) };
  const loose = new Loose(scene);
  const bus = new Bus(scene);
  const updateIslands = buildIslands(names, world);
  const updateSea = buildSea(scene);
  bus.place(START.x, START.z, START.heading);

  // ---- State ----
  let touring = false, visible = true, paused = false, time = 0, last = 0, gloom = 0, at = null, blend = 0;
  const visited = new Set(['home']);
  const focus = new THREE.Vector3(HOME.x, 1, HOME.z);
  const stops = STOPS.map((s, i) => ({ ...s, ...entries[i], number: i + 1 }));

  let lastStop = stops[0];
  const nextStop = () => stops[lastStop.number % stops.length]; // round and round, like any bus

  // ---- Route map (HUD) ----
  const hud = { root: $('#hud'), line: $('#line'), next: $('#next'), nextLabel: $('#next small'), nextName: $('#next strong'), nextButton: $('#next button'), card: $('#card'), arrow: $('#arrow'), hint: $('#hint'), stick: $('#stick') };
  const buttons = stops.map((s) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<b></b><span></span>';
    b.firstChild.textContent = s.number;
    b.lastChild.textContent = s.name;
    b.addEventListener('click', () => go(s));
    li.append(b);
    hud.line.append(li);
    return b;
  });

  function refresh() {
    const going = bus.path && bus.goal, target = going || nextStop();
    stops.forEach((s, i) => {
      buttons[i].classList.toggle('seen', visited.has(s.id));
      buttons[i].classList.toggle('going', going?.id === s.id);
      if (at?.id === s.id) buttons[i].setAttribute('aria-current', 'location'); else buttons[i].removeAttribute('aria-current');
    });
    hud.nextLabel.textContent = going ? 'On the way to' : 'Next stop';
    hud.nextName.textContent = target.name;
    hud.nextButton.textContent = going ? 'Stop' : 'Go';
    hud.nextButton.classList.toggle('plain', !!going);
    bus.setBoard(`${target.number}  ${target.name.toUpperCase()}`);
  }

  function go(stop) {
    if (stop.id === at?.id && !bus.path) return showCard(at);
    bus.driveTo(STOPS.find((s) => s.id === stop.id));
    bus.goal = stop;
    hideCard();
    hud.hint.hidden = true;
    refresh();
  }

  hud.nextButton.addEventListener('click', () => {
    if (bus.path) { bus.path = null; refresh(); } else go(nextStop());
  });

  function showCard(stop) {
    hud.card.replaceChildren(stop.card());
    hud.card.hidden = false;
    hud.card.scrollTop = 0;
    hud.root.classList.add('has-card');
  }
  function hideCard() {
    hud.card.hidden = true;
    hud.root.classList.remove('has-card');
  }
  hud.card.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) hideCard(); });

  // ---- Input: keys, or drag anywhere for a stick ----
  const keys = new Set(), stick = { x: 0, z: 0 };
  const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  addEventListener('keydown', (e) => {
    if (!touring || paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { keys.add(KEYS[e.code]); e.preventDefault(); }
    if (e.code === 'KeyH' || (e.code === 'Space' && !e.target.closest('button, a'))) { honk(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(KEYS[e.code]));
  addEventListener('blur', () => keys.clear());

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!touring || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, d = Math.hypot(dx, dy), reach = 56;
    if (!drag.moved && d < 6) return;
    drag.moved = true;
    const p = Math.min(1, d / reach);
    stick.x = (dx / d) * p; stick.z = (dy / d) * p;
    hud.stick.hidden = false;
    hud.stick.style.translate = `${drag.x}px ${drag.y}px`;
    hud.stick.firstElementChild.style.translate = `${stick.x * reach}px ${stick.z * reach}px`;
  });
  const release = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved && e.type === 'pointerup') honk();
    drag = null;
    stick.x = stick.z = 0;
    hud.stick.hidden = true;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function honk() { if (bus.afloat > 0.5) sounds.squeak(); else sounds.horn(); bus.hop = 0.25; }
  $('#horn').addEventListener('click', honk);
  $('#sound').addEventListener('click', (e) => {
    sounds.muted = !sounds.muted;
    e.currentTarget.setAttribute('aria-pressed', String(!sounds.muted));
  });

  // ---- Camera ----
  const look = new THREE.Vector3(), want = new THREE.Vector3(), eye = new THREE.Vector3();
  function moveCamera(dt) {
    const w = canvas.clientWidth, h = canvas.clientHeight, tall = h > w;
    blend += ((touring ? 1 : 0) - blend) * (dt ? Math.min(1, dt * 2.6) : 1);

    // Parked view for the top of the page: low, looking past the bus at the block
    const side = tall ? 0 : -Math.min(15, (w / h) * 8);
    const parked = { x: HOME.x + side, y: 3, z: HOME.z + (tall ? 15 : 1.5), dist: tall ? 104 : 68, elev: tall ? 0.5 : 0.42, yaw: (tall ? 0.25 : 0.62) + (calm ? 0 : Math.sin(time * 0.15) * 0.05) };
    // Driving view: always the same way up, so "up" on the stick is always up the screen
    const card = hud.card.hidden ? 0 : 1;
    const drive = {
      x: bus.pos.x + bus.vel.x * 0.35 + (tall ? 0 : card * 9), y: 1.5,
      z: bus.pos.z + bus.vel.z * 0.35 - 3.5 + (tall ? card * 17 : 0), dist: tall ? 82 : 60, elev: 0.72, yaw: 0,
    };
    const mix = (k) => parked[k] + (drive[k] - parked[k]) * blend;
    want.set(mix('x'), mix('y'), mix('z'));
    look.lerp(want, dt ? 1 - Math.exp(-dt * 5) : 1);
    const dist = mix('dist'), elev = mix('elev'), yaw = mix('yaw');
    eye.set(Math.sin(yaw) * Math.cos(elev), Math.sin(elev), Math.cos(yaw) * Math.cos(elev)).multiplyScalar(dist);
    camera.position.copy(look).add(eye);
    camera.lookAt(look);

    // The sun travels with the view; snapped so shadow edges do not crawl
    focus.set(Math.round(look.x * 4) / 4, 0, Math.round(look.z * 4) / 4);
    sun.target.position.copy(focus);
    sun.position.copy(focus).add(eye.set(-34, 62, 30));
  }

  const point = new THREE.Vector3();
  function updateArrow() {
    const target = (bus.path && bus.goal) || nextStop();
    if (!touring || !hud.card.hidden) { hud.arrow.hidden = true; return; }
    const d = dock(target), w = canvas.clientWidth, h = canvas.clientHeight;
    point.set(d.x, 2, d.z).project(camera);
    const inside = Math.abs(point.x) < 0.85 && Math.abs(point.y) < 0.7;
    hud.arrow.hidden = inside;
    if (inside) return;
    const angle = Math.atan2((d.z - bus.pos.z) * 0.75, d.x - bus.pos.x); // allowing for the camera tilt
    const rx = w / 2 - 64, ry = h / 2 - 150, c = Math.cos(angle), s = Math.sin(angle);
    const k = Math.min(rx / Math.abs(c || 1e-6), ry / Math.abs(s || 1e-6));
    hud.arrow.style.translate = `${w / 2 + c * k}px ${h / 2 + s * k}px`;
    hud.arrow.firstElementChild.style.rotate = `${angle}rad`;
    hud.arrow.lastElementChild.textContent = target.number;
  }

  // ---- Loop ----
  const night = STOPS.find((s) => s.id === 'weeping-scarce');
  function step(dt) {
    time += dt;
    const x = stick.x + (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const z = stick.z + (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.max(1, Math.hypot(x, z)), wasDriving = !!bus.path;
    if (touring) {
      if ((x || z) && !hud.hint.hidden) hud.hint.hidden = true;
      bus.update(dt, { x: x / len, z: z / len }, world.solids, time);
      if (bus.landed && bus.speed > 6) sounds.thud();
      if (bus.popped) sounds.inflate();
      loose.update(dt, bus, () => sounds.thud());
      if (wasDriving && !bus.path) refresh();

      const here = stops.find((s) => { const d = dock(s); return Math.hypot(bus.pos.x - d.x, bus.pos.z - d.z) < (at?.id === s.id ? 9 : 5.5); });
      // Passing through on the way somewhere else does not count as stopping
      if (here && here.id !== at?.id && (bus.arrived || (!bus.path && bus.speed < 5))) {
        at = here;
        lastStop = here;
        visited.add(here.id);
        sounds.bell();
        showCard(here);
        refresh();
      } else if (!here && at) {
        at = null;
        hideCard();
        refresh();
      }
    }
    if (bus.hop > 0) { bus.hop -= dt; bus.tilt.scale.set(1.06, 0.94, 1.06); } else bus.tilt.scale.setScalar(1);

    const dark = Math.min(1, Math.max(0, (48 - Math.hypot(look.x - night.x, look.z - night.z)) / 22));
    gloom += (dark - gloom) * Math.min(1, dt * 3);
    sky.intensity = 1.9 - gloom * 1.35;
    sun.intensity = 2.3 - gloom * 1.95;
    sun.color.set('#fff4dc').lerp(point2, gloom);
    bus.lamp.intensity = gloom * 60;

    updateIslands(time, dt, bus);
    updateSea(time, dt, bus, gloom, touring);
    moveCamera(dt);
    updateArrow();
  }
  const point2 = new THREE.Color('#8fb4ff');

  // If the device cannot keep up, trade sharpness for speed
  let slow = 0, frames = 0;
  function watchSpeed(ms) {
    if (++frames < 30) return;
    slow = slow * 0.95 + ms * 0.05;
    if (slow > 26 && ratio > 0.8) {
      ratio = Math.max(0.75, ratio * 0.75);
      renderer.setPixelRatio(ratio);
      if (ratio < 1.1 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.setScalar(1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      slow = 0; frames = 0;
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(canvas);

  function frame(now) {
    const ms = now - last;
    last = now;
    const dt = Math.min(0.05, ms / 1000);
    step(dt);
    renderer.render(scene, camera);
    if (ms < 200) watchSpeed(ms);
  }
  const run = () => {
    const on = !paused && (touring || (visible && !calm));
    last = performance.now();
    renderer.setAnimationLoop(on ? frame : null);
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);

  refresh();
  moveCamera(0);
  step(0);
  resize();
  run();

  return {
    /** With an id, the bus starts just off that island's beach and drives in. */
    start(id) {
      touring = true;
      hud.root.hidden = false;
      hud.hint.hidden = !!id;
      at = lastStop = stops[0]; // already at the first stop, so do not announce it
      sounds.unlock();
      if (id && id !== HOME.id) {
        const stop = stops.find((s) => s.id === id), sea = approach(stop);
        at = null;
        bus.place(sea.x, sea.z + 8, Math.PI);
        look.set(sea.x, 1.5, sea.z);
        blend = 1;
        go(stop);
      } else if (id) showCard(at);
      refresh();
      run();
    },
    stop() {
      touring = false;
      keys.clear();
      hideCard();
      hud.root.hidden = true;
      hud.arrow.hidden = true;
      bus.place(START.x, START.z, START.heading);
      at = null;
      look.set(HOME.x, 3, HOME.z);
      run();
      if (calm) { step(0); moveCamera(0); renderer.render(scene, camera); }
    },
    /** Freeze while one of the real games is open on top. */
    pause(on) { paused = on; run(); },
  };
}
