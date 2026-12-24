// marks.js: the crisp lines on the ground (parking bays, crossings, stop lines, joints across the walks), drawn as thin flat strips
// because the painted ground has too few pixels for them. Every strip is one instance, kept in 32 m blocks made once at the start;
// only the blocks in range and in view are sent to the graphics card, and it is one draw call.
import * as THREE from 'three';
import { LIGHT, FOG, OUT, SRGB, mat } from './look.js';
import { HGT } from './ground.js';
import { sees, away } from './near.js';
import { Grid, inside, closest, bounds, toPts } from './geom.js';
import { BRICK, BEDS, COURTYARD } from './court.js';
import { FORECOURT } from './shops.js';

const CELL = 32, D2R = Math.PI / 180, MAX = 12000, SIX = 6;
// walks with their own surface (the list ground.js paints), so no joints are drawn across them: [width, points]
const SPECIAL = [[8.4, [[-250, 146.5], [-215, 153], [-160, 163.5], [-112, 173]]], [2.3, [[-148, -43.6], [-134, -41], [-116, -37]]], [5.5, [[108, 232], [126, 236], [139, 238.6]]]];

// every strip as [x, z, angle, length, width, kind (0 paint, 1 joint)] in blocks. Where the paint goes is worked out at once; what
// falls inside a building, and a block's joints (far more of them), only when the block first comes near, so the load stays short.
function lay(world, H, paths) {
  const blocks = new Map(), walls = new Grid(), streets = new Grid();
  for (const b of world.b) { const rings = b.r.map(q => toPts(q)); walls.add(rings, ...bounds(rings[0])); }
  const indoors = (x, z) => walls.at(x, z).some(r => inside(r, x, z));
  for (const p of paths) if (p.k === 'road' && !p.t) for (let i = 0; i + 1 < p.pts.length; i++) { const a = p.pts[i], b = p.pts[i + 1], m = p.w / 2 + 3; streets.add({ a, b, p }, Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m); }
  const roadWithin = (x, z, d) => streets.at(x, z).some(s => closest(x, z, s.a, s.b)[2] < d(s.p) ** 2);
  const blockOf = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), block = (x, z) => {
    let q = blocks.get(blockOf(x, z)); const y = H.at(x, z); if (!q) blocks.set(blockOf(x, z), q = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, lo: y, hi: y, laid: [], walks: [], paint: null, joint: null });
    q.lo = Math.min(q.lo, y); q.hi = Math.max(q.hi, y); return q;
  };
  const put = (x, z, a, len, wide) => block(x, z).laid.push(x, z, a, len, wide, 0);
  const paint = q => {
    const out = [], l = q.laid;
    for (let i = 0; i < l.length; i += 6) { const x = l[i], z = l[i + 1], c = Math.cos(l[i + 2]) * l[i + 3] * .45, s = Math.sin(l[i + 2]) * l[i + 3] * .45; if (!indoors(x, z) && !indoors(x + c, z + s) && !indoors(x - c, z - s)) for (let k = 0; k < 6; k++) out.push(l[i + k]); }
    return new Float32Array(out);
  };
  // true the first time a spot is asked for: neighbours share a line, and it is drawn once
  const once = (grid, x, z, a, r) => { if (grid.at(x, z).some(o => Math.hypot(o[0] - x, o[1] - z) < r && Math.abs(Math.sin(o[2] - a)) < .15)) return false; grid.add([x, z, a], x - r, z - r, x + r, z + r); return true; };

  // ---- parking bays
  const B = world.c || [], lots = new Grid(8), sides = new Grid(4), joints = new Grid(4), ts = new Grid(4), bays = [], tees = [];
  for (let i = 0; i < B.length; i += 4) {
    const x = B[i] / 10, z = B[i + 1] / 10, a = B[i + 2] * D2R, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
    if (B[i + 3] < 2) {
      if ([-2, 0, 2].some(t => roadWithin(x + ux * t, z + uz * t, () => 1.2))) continue;
      for (const t of [-1.325, 1.325]) { const X = x + vx * t, Z = z + vz * t; if (once(sides, X, Z, a, .6)) put(X, Z, a, 5, .1); }
      const bay = { x, z, a, ux, uz }; bays.push(bay); lots.add(bay, x - 6, z - 6, x + 6, z + 6);
    } else {   // at the curb: a small T at each end, on the side of the traffic
      let best = 1e9, side = 0; for (const s of streets.at(x, z)) { const c = closest(x, z, s.a, s.b); if (c[2] < best) { best = c[2]; side = Math.sign((c[0] - x) * vx + (c[1] - z) * vz); } }
      for (const e of side ? [-2.5, 2.5] : []) {
        const X = x + ux * e + vx * side * 1.1, Z = z + uz * e + vz * side * 1.1, o = ts.at(X, Z).find(o => Math.hypot(o.x - X, o.z - Z) < 1.7);
        if (o) { o.x = (o.x + X) / 2; o.z = (o.z + Z) / 2; continue; }   // bays one behind the other share the mark between them
        const t = { x: X, z: Z, a, vx: vx * side, vz: vz * side }; tees.push(t); ts.add(t, X - 2, Z - 2, X + 2, Z + 2);
      }
    }
  }
  for (const p of bays) for (const q of lots.at(p.x, p.z)) {   // where two rows stand nose to nose, one line along the joint
    const along = (q.x - p.x) * p.ux + (q.z - p.z) * p.uz, across = (q.z - p.z) * p.ux - (q.x - p.x) * p.uz;
    if (along < 4.6 || along > 5.6 || Math.abs(across) > 1.3 || Math.abs(Math.sin(q.a - p.a)) > .1) continue;
    const X = p.x + p.ux * along / 2, Z = p.z + p.uz * along / 2; if (once(joints, X, Z, p.a + Math.PI / 2, .6)) put(X, Z, p.a + Math.PI / 2, 2.65, .1);
  }

  // ---- crossings where a footpath meets a named road, and stop lines before those near a junction
  const ends = new Map(), key = q => `${Math.round(q[0] * 10)},${Math.round(q[1] * 10)}`;
  for (const p of paths) if (p.k === 'road' && p.n && !p.t) p.pts.forEach((q, i) => { const k = key(q), e = ends.get(k) || { q, n: 0 }; e.n += (i > 0) + (i < p.pts.length - 1); ends.set(k, e); });
  const junctions = [...ends.values()].filter(e => e.n > 2).map(e => e.q), nearest = (x, z) => junctions.reduce((b, q) => { const d = Math.hypot(q[0] - x, q[1] - z); return d < b.d ? { d, q } : b; }, { d: 1e9 });
  const done = [], stops = [], ground = p => !p.t && !p.e && !p.b;
  for (const p of paths) if (p.k === 'path' && ground(p)) for (let i = 0; i + 1 < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[i + 1], ax = b[0] - a[0], az = b[1] - a[1], L = Math.hypot(ax, az), met = new Set();
    for (let k = 0, n = Math.ceil(L / 8); k <= n && n; k++) for (const s of streets.at(a[0] + ax * k / n, a[1] + az * k / n)) met.add(s);
    for (const s of met) {
      const r = s.p; if (!r.n || r.w < 7 || !ground(r)) continue;
      const [c, d] = [s.a, s.b], bx = d[0] - c[0], bz = d[1] - c[1], M = Math.hypot(bx, bz), cr = ax * bz - az * bx; if (!M || Math.abs(cr) < .6 * L * M) continue;
      const u = ((c[0] - a[0]) * bz - (c[1] - a[1]) * bx) / cr, v = ((c[0] - a[0]) * az - (c[1] - a[1]) * ax) / cr; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      const x = a[0] + ax * u, z = a[1] + az * u, rx = bx / M, rz = bz / M; if (done.some(o => Math.hypot(o[0] - x, o[1] - z) < 25)) continue;
      // not in the middle of a junction, where the bars would lie across the other street
      if (streets.at(x, z).some(o => o.p.n && o.p !== r && Math.abs((o.b[0] - o.a[0]) * rz - (o.b[1] - o.a[1]) * rx) > .5 * Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) && closest(x, z, o.a, o.b)[2] < (o.p.w / 2 + 1) ** 2)) continue;
      done.push([x, z]);
      const ux = ax / L, uz = az / L, skew = Math.abs(cr) / (L * M), room = r.w - .8 - .45, n = Math.floor(room / .95) + 1, along = Math.atan2(rz, rx);
      for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * .95 / skew; put(x + ux * t, z + uz * t, along, 3, .45); }
      const j = nearest(x, z); if (r.o || j.d > 20) continue;
      const g = Math.sign((j.q[0] - x) * rx + (j.q[1] - z) * rz) || 1, dx = rx * g, dz = rz * g, half = r.w / 2 - .55, off = .15 + half / 2;
      // a footpath crossing on the skew slants the bars along the road: stop behind the rearmost of those on this half
      const slant = (ux * dx + uz * dz) / (uz * dx - ux * dz), back = Math.min(slant * .15, slant * (.15 + half)) - 2.9;
      stops.push([x + dx * back - dz * off, z + dz * back + dx * off, Math.atan2(dx, -dz), half, r]);
    }
  }
  const barred = (x, z, d, list = done) => list.some(o => (o[0] - x) ** 2 + (o[1] - z) ** 2 < d * d), painted = [];   // hypot is slow over thousands of pairs
  for (const [x, z, a, len, r] of stops) if (!barred(x, z, 2.4) && nearest(x, z).d > 6 && roadWithin(x, z, () => r.w / 2)) { put(x, z, a, len, .35); painted.push([x, z]); }
  for (const t of tees) if (!barred(t.x, t.z, 5) && !barred(t.x, t.z, 3, painted)) { put(t.x, t.z, t.a, .35, .1); put(t.x - t.vx * .25, t.z - t.vz * .25, t.a + Math.PI / 2, .5, .1); }

  // ---- joints across the walks, evenly spaced along the whole path however finely it is cut
  for (const p of paths) if (p.k === 'path' && ground(p)) for (let i = 0, next = 1, gone = 0; i + 1 < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), piece = [a[0], a[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L, L, next - gone, p.w];
    for (let was = null; next < gone + L; next += 1.8) {   // filed under every block that one of its joints falls in
      const x = a[0] + piece[2] * (next - gone), z = a[1] + piece[3] * (next - gone); if (blockOf(x, z) !== was) { was = blockOf(x, z); block(x, z).walks.push(piece); }
    }
    gone += L;
  }
  const plain = [BRICK, COURTYARD, FORECOURT, ...BEDS].map(r => [r, bounds(r)]);
  const special = (x, z) => plain.some(([r, [a, b, c, d]]) => x > a && x < c && z > b && z < d && inside([r], x, z)) || SPECIAL.some(([w, pts]) => pts.some((q, i) => i && closest(x, z, pts[i - 1], q)[2] < (w / 2 + .5) ** 2));
  const joint = q => {
    const out = [], own = blockOf(q.x, q.z);
    for (const [ax, az, ux, uz, L, first, w] of q.walks) for (let t = first; t < L; t += 1.8) { const x = ax + ux * t, z = az + uz * t; if (blockOf(x, z) === own && !indoors(x, z) && !special(x, z) && !roadWithin(x, z, r => r.w / 2 + .3)) out.push(x, z, Math.atan2(ux, -uz), w, .035, 1); }
    return new Float32Array(out);
  };
  return { paint, joint, blocks: [...blocks.values()].map(b => ({ ...b, y: (b.lo + b.hi) / 2, r: CELL * .71 + (b.hi - b.lo) / 2 + 6 })) };
}

export function createMarks(world, H, paths, small) {
  const t0 = performance.now(), { blocks, paint, joint } = lay(world, H, paths), took = performance.now() - t0;
  const range = small ? [90, 40] : [130, 60], res = new THREE.Vector2();
  const g = new THREE.InstancedBufferGeometry(), P = [], I = [];
  for (let i = 0; i <= SIX; i++) P.push(i / SIX - .5, 0, -.5, i / SIX - .5, 0, .5);
  for (let i = 0; i < SIX * 2; i += 2) I.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * 6), 6); data.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', new THREE.InterleavedBufferAttribute(data, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(data, 2, 4)); g.instanceCount = 0;
  const m = mat({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...H.uniforms, uRes: { value: res }, uRange: { value: new THREE.Vector2(...range) } },
    // a pixel wider on each side than the line, then pulled toward the eye: it does not move on screen, and coarse far ground cannot cover it
    vertexShader: `precision highp float; ${HGT} attribute vec4 iA; attribute vec2 iB; uniform vec2 uRes, uRange; varying vec3 vW, vN; varying vec4 vL;
      vec2 scr(vec3 p) { vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.); return c.xy / max(c.w, .1) * uRes * .5; }
      void main() {
        vec2 d = vec2(cos(iA.z), sin(iA.z)), s = vec2(-d.y, d.x), p = iA.xy + d * position.x * iA.w; vec3 c = vec3(p.x, hgt(p), p.y);
        vec2 o = scr(c), across = scr(c + vec3(s.x, 0., s.y) * .1) - o, run = scr(c + vec3(d.x, 0., d.y) * .1) - o;
        float ppm = 10. * abs(across.x * run.y - across.y * run.x) / max(length(run), 1e-4), off = sign(position.z) * (iB.x * .5 + min(1. / max(ppm, 1e-3), .5));
        p += s * off; float y = hgt(p); vW = vec3(p.x, y, p.y); vN = normalize(vec3(y - hgt(p + vec2(1., 0.)), 1., y - hgt(p + vec2(0., 1.))));
        float R = iB.y > .5 ? uRange.y : uRange.x; vL = vec4(off, iB.x * .5, clamp((R - distance(p, cameraPosition.xz)) / (R * .2), 0., 1.), iB.y);
        vec3 v = vW - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(vW - normalize(v) * (.02 + .012 * length(v)), 1.);
      }`,
    fragmentShader: `${LIGHT}${FOG} ${SRGB} varying vec3 vW, vN; varying vec4 vL;
      void main() {
        float fw = max(fwidth(vL.x), 1e-5), cover = clamp((min(vL.x + fw * .5, vL.y) - max(vL.x - fw * .5, -vL.y)) / fw, 0., 1.);   // the share of the pixel the line covers
        bool joint = vL.w > .5; vec3 n = normalize(vN), c = light(lin(joint ? vec3(.43, .38, .31) : vec3(.925, .906, .863)), n, shadowAt(vW, n));
        ${OUT('fog(c, vW)')}
        gl_FragColor.a = (joint ? .22 : .85) * cover * vL.z;
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;   // right after the solid things, before anything else see-through
  mesh.onBeforeRender = r => r.getDrawingBufferSize(res);
  const group = new THREE.Group(); group.add(mesh);
  let was = -1;
  group.userData = { ms: +took.toFixed(1), strips: blocks.reduce((n, b) => n + b.laid.length / 6, 0) };   // for the tests
  return {
    group,
    update() {   // after near.js has taken aim
      let sig = 7; for (let i = 0; i < blocks.length; i++) { const b = blocks[i], d = away(b.x, b.z) - CELL * .71; b.on = d < range[0] && sees(b.x, b.y, b.z, b.r) ? (d < range[1] ? 2 : 1) : 0; if (b.on) sig = (sig * 33 + i * 2 + b.on) | 0; }
      if (sig === was) return; was = sig; let o = 0;
      const add = a => { if (o + a.length <= data.array.length) { data.array.set(a, o); o += a.length; } };
      for (const b of blocks) if (b.on) add(b.paint ||= paint(b));
      for (const b of blocks) if (b.on === 2) add(b.joint ||= joint(b));   // last, so that if it ever fills up only joints go missing
      g.instanceCount = o / 6; mesh.visible = o > 0; data.clearUpdateRanges(); data.addUpdateRange(0, o); data.needsUpdate = true;
    },
  };
}
