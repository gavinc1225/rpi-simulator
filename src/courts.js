// courts.js: what stands on the Mueller Center sport courts and the Sharp tennis courts. Frame and measurements: sports.js.
import * as THREE from 'three';
import { site } from './kit.js';
import { COURT, TENNIS, PAD, U } from './sports.js';
const BLACK = '#2a2d30', STEEL = '#34373b', WHITE = '#e8e8e2', ALU = '#c3c8ca';

// a frame with the ground under it, a round bar between two points [s, y, t], and a run of mesh fence that follows the ground
function frame(kit, O) {
  const k = kit(...O), S = site(k, ...O, ...U), Y = (s, t) => k.H.at(...S.p(s, t));
  const bar = (col, a, b, r, seg = 5) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(); S.geo(col, new THREE.CylinderGeometry(r, r, L, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...A.addScaledVector(d, .5).toArray())); };
  const fence = (col, a, b, h, gap) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap)), p = i => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n];
    for (let i = 0; i <= n; i++) { const [s, t] = p(i), y = Y(s, t); S.cyl(col, s, t, y - .3, y + h, .04, .04, 6); if (i === n) break; const q = p(i + 1), z = Y(...q); S.rail(col, [[s, t], q], [y, z], h, 3, L / n); bar(col, [s, y + h, t], [q[0], z + h, q[1]], .03, 4); } };
  return { S, Y, bar, fence };
}

function sportCourts(kit) {
  const { S, Y, bar, fence } = frame(kit, COURT);
  // 3 m black mesh fence, a gate in the east side and one in the south-west corner
  for (const [a, b] of [[[0, 0], [27.9, 0]], [[27.9, 0], [27.9, 15.6]], [[27.9, 17.4], [27.9, 36]], [[27.9, 36], [0, 36]], [[0, 36], [0, 35.8]], [[0, 34], [0, 0]]]) fence(BLACK, a, b, 3, 3.1);
  // four hoops: square post, curved arm, clear backboard drawn by its outlines, rim and net. (ds, dt) points onto the court
  for (const [s, t, ds, dt] of [[.1, 28.05, 1, 0], [27.8, 28.05, -1, 0], [7.6, .1, 0, 1], [21.3, .1, 0, 1]]) {
    const y = Y(s, t), P = (f, h, w = 0) => [s + ds * f - dt * w, y + h, t + dt * f + ds * w], slab = (col, f0, f1, w0, w1, h0, h1) => { const a = P(f0, h0, w0), b = P(f1, h1, w1); S.blk(col, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[2], b[2]), a[1], b[1]); };
    slab(STEEL, -.1, .1, -.1, .1, -.3, 2.6); S.solid(s - .1, s + .1, t - .1, t + .1, y - .3, y + 3.4);
    S.geo(STEEL, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(...[P(0, 2.55), P(.05, 3.45), P(1.22, 3.3)].map(p => new THREE.Vector3(...p))), 8, .1, 4));
    slab(STEEL, 1.18, 1.27, -.3, .3, 3.05, 3.5);
    for (const [w0, w1, h0, h1] of [[-.9, .9, 2.9, 2.96], [-.9, .9, 3.89, 3.95], [-.9, -.84, 2.96, 3.89], [.84, .9, 2.96, 3.89], [-.3, .3, 3.05, 3.09], [-.3, .3, 3.46, 3.5], [-.3, -.26, 3.09, 3.46], [.26, .3, 3.09, 3.46]]) slab(WHITE, 1.27, 1.32, w0, w1, h0, h1);
    const rim = new THREE.TorusGeometry(.23, .02, 4, 12).rotateX(Math.PI / 2).translate(...P(1.62, 3.05)); S.geo('#e0742f', rim); slab('#e0742f', 1.3, 1.41, -.08, .08, 3.0, 3.07);
    for (let i = 0; i < 8; i++) for (const o of [-1, 1]) { const a = i * Math.PI / 4, b = a + o * .55; bar(WHITE, P(1.62 + Math.cos(a) * .22, 3.04, Math.sin(a) * .22), P(1.62 + Math.cos(b) * .14, 2.62, Math.sin(b) * .14), .008, 3); }
  }
  // the net between the two small courts
  { const s = 13.95, a = 3.4, b = 14.5; for (const t of [a, b]) { const y = Y(s, t); S.cyl(BLACK, s, t, y - .3, y + 1.1, .05, .05, 8); S.solid(s - .06, s + .06, t - .06, t + .06, y - .3, y + 1.1); }
    S.rail(BLACK, [[s, a], [s, b]], [Y(s, a), Y(s, b)], .95, 3, b - a); bar(WHITE, [s, Y(s, a) + .97, a], [s, Y(s, b) + .97, b], .035, 4); }
  // light poles outside the fence, two flat lamp heads each, tipped down over the court
  for (const [s, t, ds, dt] of [[-.35, 8.6, 1, 0], [28.25, 8.6, -1, 0], [-.35, 33, 1, 0], [28.25, 33, -1, 0], [8.3, 36.35, 0, -1], [21, 36.35, 0, -1]]) {
    const y = Y(s, t) + 8; S.cyl(BLACK, s, t, y - 8.3, y, .08, .08, 8); S.solid(s - .08, s + .08, t - .08, t + .08, y - 8.3, y);
    bar(BLACK, [s + dt * .55, y, t - ds * .55], [s - dt * .55, y, t + ds * .55], .05);
    for (const w of [-.5, .5]) S.geo(BLACK, new THREE.BoxGeometry(.55, .1, .42).rotateZ(-.3).rotateY(-Math.atan2(dt, ds)).translate(s - dt * w + ds * .3, y - .04, t + ds * w + dt * .3));
  }
}

function tennisCourts(kit) {
  const { S, Y, bar, fence } = frame(kit, TENNIS), [s0, s1, t0, t1] = PAD, GREY = '#565b5e', POST = '#26332b';
  // one net a court, dipping in the middle: the mesh is sunk into the ground there, so its top comes down to .91
  for (let i = 0; i < 6; i++) { const m = 8.05 + i * 15.7, t = 19 + i * .09, a = m - 6.4, b = m + 6.4, y = Y(m, t);
    for (const s of [a, b]) { S.cyl(POST, s, t, y - .3, y + 1.09, .05, .05, 8); S.solid(s - .06, s + .06, t - .06, t + .06, y - .3, y + 1.09); }
    S.rail('#232b27', [[a, t], [m, t], [b, t]], [y, y - .16, y], 1.07, 3, 6.4);
    S.prism(WHITE, [[a, y + 1.01], [m, y + .85], [b, y + 1.01], [b, y + 1.08], [m, y + .92], [a, y + 1.08]], 't', t - .025, t + .025); }
  // 3.2 m fence round the pad with two gates, and green wind screens along the west and east ends
  for (const [a, b] of [[[s0, t0], [8, t0]], [[10, t0], [s1, t0]], [[s1, t0], [s1, t1]], [[s1, t1], [52, t1]], [[50, t1], [s0, t1]], [[s0, t1], [s0, t0]]]) fence(GREY, a, b, 3.2, 3);
  for (const s of [s0 + .05, s1 - .08]) for (let i = 0; i < 13; i++) { const a = t0 + i * (t1 - t0) / 13, b = t0 + (i + 1) * (t1 - t0) / 13, y = Y(s, (a + b) / 2); S.blk('#4f6a58', s, s + .03, a, b, y + .2, y + 2); }
  // white benches between the courts
  for (let i = 0; i < 5; i++) { const s = 15.9 + 15.7 * i, t = 19, y = Y(s, t); S.blk(WHITE, s - .22, s + .2, t - .9, t + .9, y + .42, y + .49).blk(WHITE, s + .17, s + .23, t - .9, t + .9, y + .6, y + .92); for (const d of [-.75, .7]) S.blk(ALU, s - .18, s + .2, t + d, t + d + .05, y - .2, y + .42).blk(ALU, s + .14, s + .19, t + d, t + d + .05, y + .49, y + .7); S.solid(s - .22, s + .23, t - .9, t + .9, y - .2, y + .49); }
  // the little gambrel shed behind the south fence
  { const a = 40.6, b = 43.6, c = 39.6, d = 42.2, y = Y((a + b) / 2, (c + d) / 2), m = (c + d) / 2, pts = [[c, 1.6], [c + .45, 2.1], [m, 2.4], [d - .45, 2.1], [d, 1.6]];
    S.blk('#7d868c', a, b, c, d, y - .3, y + 1.6, 6).prism('#7d868c', pts.map(([t, h]) => [t, y + h]), 's', a, b, 6).solid(a, b, c, d, y - .3, y + 2.4);
    for (let i = 0; i < 4; i++) { const [p, u] = pts[i], [q, v] = pts[i + 1], A = a - .12, B = b + .12, h = y + u + .04, g = y + v + .04; S.face('#4d5256', [A, h, p], [B, h, p], [B, g, q], [A, g, q], [0, q - p, u - v]).face('#4d5256', [B, h, p], [A, h, p], [A, g, q], [B, g, q], [0, q - p, u - v]); }
    S.blk('#5f676d', a + .9, a + 2.1, c - .04, c, y, y + 1.5); }
  // a small aluminium stand of three rows beside the south gate, facing the courts
  for (let i = 0; i < 3; i++) { const t = 39.4 + i * .66, a = 52.4, b = 56.6, y = Y((a + b) / 2, t), h = y + .4 + i * .34;
    S.blk(ALU, a, b, t, t + .28, h - .06, h).blk(ALU, a, b, t + .3, t + .66, h - .4, h - .34).solid(a, b, t, t + .66, y - .3, h);
    for (const s of [a + .1, (a + b) / 2, b - .18]) S.blk('#8b9092', s, s + .08, t + .08, t + .2, y - .3, h - .06).blk('#8b9092', s, s + .08, t + .5, t + .6, y - .3, h - .4); }
}

export function courts(kit) { sportCourts(kit); tennisCourts(kit); }
