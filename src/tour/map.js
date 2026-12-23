// The world map: where the islands are, how high the ground is, and how to get
// from one stop to another without driving through anything. No three.js here,
// so it can be tested in plain Node.

export const LAND = 1; // height of flat ground
export const SEA_FLOOR = -1.6;

// Screen up is -z. Every bus stop is on the south side of its island, so the
// bus always parks in front of the scenery instead of behind it.
export const STOPS = [
  { id: 'home', x: 0, z: 0, r: 19, phase: 0.4, ground: '#7fc04b', sand: '#f3dc9c' },
  { id: 'lights-camera-fight', x: 56, z: -20, r: 20, phase: 1.9, ground: '#b98a5a', sand: '#d9b27c' },
  { id: 'vergil-adventure', x: 78, z: -78, r: 18, phase: 3.1, ground: '#8fa3b8', sand: '#cfd8df' },
  { id: 'weeping-scarce', x: 26, z: -116, r: 19, phase: 4.4, ground: '#6f8259', sand: '#b9ab8a' },
  { id: 'small-games', x: -34, z: -106, r: 18, phase: 5.2, ground: '#8ccf62', sand: '#f3dc9c' },
  { id: 'open-source', x: -76, z: -66, r: 19, phase: 0.9, ground: '#d8c08a', sand: '#efd9a0' },
  { id: 'contact', x: -56, z: -8, r: 16, phase: 2.6, ground: '#7fc04b', sand: '#f3dc9c' },
];

export const RAMPS = [
  { x: 14, z: -56, angle: 0.5, width: 7, length: 15, height: 2.6 },
  { x: -22, z: -48, angle: -0.9, width: 7, length: 15, height: 2.6 },
];

export const CENTRE = { x: 0, z: -56 };
export const WORLD_RADIUS = 125;

/** Distance from an island's centre to its shoreline, in direction `a`. */
export const shoreRadius = (s, a) =>
  s.r * (1 + 0.07 * Math.sin(2 * a + s.phase) + 0.045 * Math.sin(3 * a + s.phase * 2.1));

/** The bus stop itself: where the bus parks. */
export const dock = (s) => ({ x: s.x, z: s.z + s.r * 0.5 });

/** A point just off the beach, straight down from the stop. */
export const approach = (s) => ({ x: s.x, z: s.z + s.r * 1.12 + 7 });

export function islandAt(x, z) {
  return STOPS.find((s) => Math.hypot(x - s.x, z - s.z) < shoreRadius(s, Math.atan2(z - s.z, x - s.x)));
}

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Height for a distance given as a fraction of the shore radius. */
export const beachProfile = (d) => LAND + (SEA_FLOOR - LAND) * smooth(0.84, 1.25, d);

export function terrainHeight(x, z) {
  let h = SEA_FLOOR;
  for (const s of STOPS) {
    const dx = x - s.x, dz = z - s.z, dist = Math.hypot(dx, dz);
    if (dist < s.r * 1.45) h = Math.max(h, beachProfile(dist / shoreRadius(s, Math.atan2(dz, dx))));
  }
  return h;
}

/** Floating ramps are tents: up one side, down the other. */
export function rampHeight(x, z) {
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z;
    const along = dx * Math.sin(r.angle) + dz * Math.cos(r.angle);
    const across = dx * Math.cos(r.angle) - dz * Math.sin(r.angle);
    if (Math.abs(across) < r.width / 2 && Math.abs(along) < r.length / 2) {
      return r.height * (1 - Math.abs(along) / (r.length / 2)) - 0.2;
    }
  }
  return -Infinity;
}

// ---- Route finding: shortest path over points placed around each island ----

const clearance = (s) => s.r * 1.12 + 4;

function segmentClear(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz || 1;
  return STOPS.every((s) => {
    const t = Math.min(1, Math.max(0, ((s.x - a.x) * dx + (s.z - a.z) * dz) / len2));
    return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) >= clearance(s) - 0.01;
  });
}

const RING = STOPS.flatMap((s) =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 2; // i = 0 is the approach point
    const r = s.r * 1.12 + 7;
    return { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r };
  }));

function seaPath(from, to) {
  const nodes = [from, to, ...RING];
  const cost = nodes.map(() => Infinity), prev = [], done = new Set();
  cost[0] = 0;
  while (done.size < nodes.length) {
    let u = -1;
    nodes.forEach((_, i) => { if (!done.has(i) && (u < 0 || cost[i] < cost[u])) u = i; });
    if (u === 1 || cost[u] === Infinity) break;
    done.add(u);
    nodes.forEach((n, v) => {
      const c = cost[u] + Math.hypot(n.x - nodes[u].x, n.z - nodes[u].z);
      if (!done.has(v) && c < cost[v] && segmentClear(nodes[u], n)) { cost[v] = c; prev[v] = u; }
    });
  }
  const path = [];
  for (let i = 1; i !== undefined; i = prev[i]) path.unshift(nodes[i]);
  return path;
}

/** Waypoints from any position to a stop, ending at its dock. */
export function routeTo(pos, stop) {
  // Close to an island (on it, or just off its beach) the way out is past its own stop.
  const near = STOPS.find((s) => Math.hypot(pos.x - s.x, pos.z - s.z) < clearance(s));
  if (near === stop) return pos.z > stop.z + stop.r * 0.3 ? [dock(stop)] : [approach(stop), dock(stop)];
  const start = near ? approach(near) : pos;
  const path = seaPath(start, approach(stop));
  return [...(near ? path : path.slice(1)), dock(stop)];
}
