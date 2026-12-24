// roads.js: straighter roads and paths, and the distance picture that lets the ground shader draw their edges crisp at any zoom.
import { Grid, closest, inside } from './geom.js';

const key = p => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const plain = p => !p.t && !p.e && !p.y && p.k !== 'steps';
const named = p => p.k === 'road' && p.n && !p.v && !p.t && !p.e;
const SIDE = .3 + 1.6, MID = .3 + .8;   // sidewalk: its outer edge and its middle line, measured from the road's edge (kerb .3, concrete 1.6)

// distance from a point to the line through a and b
const off = (p, a, b) => Math.sqrt(closest(p[0], p[1], a, b)[2]);

// a polyline without the points it may lose that lie within 35 cm of the line past them
function thin(pts, may) {
  const kept = [pts[0]]; let gone = [];
  for (let i = 1; i + 1 < pts.length; i++) { const q = pts[i], a = kept[kept.length - 1], b = pts[i + 1]; if (may(q) && [...gone, q].every(g => off(g, a, b) < .35)) gone.push(q); else { kept.push(q); gone = []; } }
  if (pts.length > 1) kept.push(pts[pts.length - 1]); return kept;
}

// Changes pts and w in place, before anything else reads them. A point used by more than one way is never dropped or rounded, so the networks stay joined.
export function tidy(paths, blds) {
  const uses = new Map(); for (const p of paths) for (const q of p.pts) uses.set(key(q), (uses.get(key(q)) || 0) + 1);
  const free = q => uses.get(key(q)) === 1, wide = new Map(paths.map(p => [p, p.w])), houses = new Grid(32);
  for (const rings of blds) { const xs = rings[0].map(q => q[0]), zs = rings[0].map(q => q[1]); houses.add(rings, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }
  const built = q => houses.at(q[0], q[1]).some(g => inside(g, q[0], q[1]));
  const clipped = (pts, w) => { let n = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = dist(a, b) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; for (let s = 0; s <= L; s++) for (const o of [-.45, .45]) if (built([a[0] + (b[0] - a[0]) * s / L + nx * o * w, a[1] + (b[1] - a[1]) * s / L + nz * o * w])) n++; } return n; };
  for (const p of paths) { if (!plain(p)) continue;
    if (p.k === 'road') p.w = !p.n || p.v ? (p.w < 4 ? p.w : 5) : p.w < 7.4 ? 7.5 : p.w <= 9.5 ? 8 : p.w < 14 ? 11 : p.w; else if (p.w < 3) p.w = 2.4;
    const kept = thin(p.pts, free);   // drop points that add nothing but wobble
    // round the corners that are left
    const out = [kept[0]];
    for (let i = 1; i + 1 < kept.length; i++) { const a = kept[i - 1], q = kept[i], b = kept[i + 1], L = dist(a, q), M = dist(q, b), turn = L && M ? Math.acos(Math.max(-1, Math.min(1, ((q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1])) / L / M))) * 57.296 : 0;
      if (!free(q) || turn < 12 || turn > 80) { out.push(q); continue; }
      const u = Math.min(6, .4 * L) / L, v = Math.min(6, .4 * M) / M, A = [q[0] + (a[0] - q[0]) * u, q[1] + (a[1] - q[1]) * u], B = [q[0] + (b[0] - q[0]) * v, q[1] + (b[1] - q[1]) * v];
      for (const t of [0, 1 / 3, 2 / 3, 1]) out.push([0, 1].map(k => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * q[k] + t * t * B[k])); }
    out.push(kept[kept.length - 1]);
    if (kept.length > 1) p.pts = p.k === 'road' && clipped(out, p.w) > clipped(kept, p.w) ? kept : out;   // a rounded bend must not cut into a house
    if (p.k === 'road' && p.w > wide.get(p) && clipped(p.pts, p.w) > clipped(p.pts, wide.get(p))) p.w = wide.get(p);
  }
  sidewalks(paths, built, wide);
}

// Mapped footpaths that run beside a street are slid onto the sidewalk that is drawn along it.
function sidewalks(paths, built, wide) {
  const near = new Grid(32), all = new Grid(32);
  const add = (g, p, m) => { for (let i = 0; i + 1 < p.pts.length; i++) { const a = p.pts[i], b = p.pts[i + 1]; g.add({ a, b, p }, Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m); } };
  for (const p of paths) { if (p.k !== 'road' || p.t || p.e) continue; add(all, p, p.w / 2 + 2); if (named(p)) add(near, p, p.w / 2 + 6); }
  const nearest = q => { let best = null, bd = 1e9; for (const s of near.at(q[0], q[1])) { const c = closest(q[0], q[1], s.a, s.b); if (c[2] < bd) { bd = c[2]; best = { s, x: c[0], z: c[1], d: 0 }; } } if (best) best.d = Math.sqrt(bd); return best; };
  const onRoad = (q, m, was) => all.at(q[0], q[1]).some(s => off(q, s.a, s.b) < (was ? wide.get(s.p) : s.p.w) / 2 + m);
  const beside = (a, b) => { const r = nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); if (!r) return false; const e = r.d - r.s.p.w / 2, L = dist(a, b), M = dist(r.s.a, r.s.b); return e > -1 && e < 5 && L > 0 && M > 0 && Math.abs((b[0] - a[0]) * (r.s.b[0] - r.s.a[0]) + (b[1] - a[1]) * (r.s.b[1] - r.s.a[1])) / L / M > .906; };
  // footpaths are first cut into short pieces, so a long straight one can follow a bending street
  const walks = paths.filter(p => p.k === 'path' && plain(p)), added = new Set();
  for (const p of walks) p.pts = p.pts.flatMap((a, i) => { const b = p.pts[i + 1], n = b ? Math.ceil(dist(a, b) / 5) : 1, out = [a]; for (let j = 1; j < n; j++) { const q = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]; added.add(q); out.push(q); } return out; });
  // runs of parallel pieces, joined across ways, and only those 12 m long or more
  const segs = [], root = new Map(), find = k => { while (root.has(k)) k = root.get(k); return k; };
  for (const p of walks) for (let i = 0; i + 1 < p.pts.length; i++) if (beside(p.pts[i], p.pts[i + 1])) { segs.push({ a: p.pts[i], b: p.pts[i + 1] }); const x = find(key(p.pts[i])), y = find(key(p.pts[i + 1])); if (x !== y) root.set(x, y); }
  const len = new Map(); for (const s of segs) len.set(find(key(s.a)), (len.get(find(key(s.a))) || 0) + dist(s.a, s.b));
  const pinned = new Set(); for (const p of paths) if (!plain(p) || p.k === 'road') for (const q of p.pts) pinned.add(key(q));
  const moves = new Map(), consider = q => { const k = key(q); if (moves.has(k) || pinned.has(k) || onRoad(q, 0, true)) return; const r = nearest(q); if (!r || r.d < .5) return; const h = r.s.p.w / 2 + MID, t = [r.x + (q[0] - r.x) / r.d * h, r.z + (q[1] - r.z) / r.d * h];
    if (r.d - h > 4 || h - r.d > 4 || onRoad(t, .3) || built(t)) return; moves.set(k, t); };
  for (const s of segs) if (len.get(find(key(s.a))) >= 12) { consider(s.a); consider(s.b); }
  // of the new points only those that moved, and that the moved line really needs, are kept
  for (const p of walks) { const slid = new Set(), spare = new Set();
    const pts = p.pts.filter(q => !added.has(q) || moves.has(key(q))).map(q => { const t = moves.get(key(q)); if (!t) return q; const n = [...t]; slid.add(n); if (added.has(q)) spare.add(n); return n; });
    p.pts = thin(pts, q => spare.has(q)); if (slid.size) p.side = p.pts.map(q => slid.has(q)); }
}

// Four distances in metres at every metre of the core, one byte each (128 is the edge, +-3.2 m):
// r: to the edge of the nearest road (below 128 on it), g: signed, from the centre line of a two-way street (this one +-1.6 m, twice as fine), b: footpaths and sidewalks, a: parking lots.
export function roadField(paths, areas, special, core) {
  const { x0, z0, W, D } = core, d = new Uint8Array(W * D * 4).fill(255), enc = v => Math.max(0, Math.min(255, Math.round(v / 3.2 * 127) + 128));
  const box = (ax, az, bx, bz, m, f) => { const i1 = Math.min(W - 1, Math.floor(Math.max(ax, bx) + m - x0)), j1 = Math.min(D - 1, Math.floor(Math.max(az, bz) + m - z0));
    for (let j = Math.max(0, Math.floor(Math.min(az, bz) - m - z0)); j <= j1; j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx) - m - x0)); i <= i1; i++) f(x0 + i + .5, z0 + j + .5, (j * W + i) * 4); };
  // a strip of half width h along a segment, into channel c. Long ones go in pieces, so a slanting one does not sweep a huge empty square
  const stamp = (a, b, h, c) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, R = h + 3.2, far = R * R, n = Math.ceil(Math.sqrt(L) / 12) || 1;
    const near = new Float64Array(256); for (let v = 0; v < 256; v++) { const m = v === 255 ? R : Math.max(0, h + (v - 127.4) * 3.2 / 127); near[v] = m * m; }   // further than this cannot lower a byte of v
    for (let s = 0; s < n; s++) { const ax = a[0] + dx * s / n, az = a[1] + dz * s / n, bx = a[0] + dx * (s + 1) / n, bz = a[1] + dz * (s + 1) / n, i0 = Math.max(0, Math.floor(Math.min(ax, bx) - R - x0)), i1 = Math.min(W - 1, Math.floor(Math.max(ax, bx) + R - x0)), j1 = Math.min(D - 1, Math.floor(Math.max(az, bz) + R - z0));
      for (let j = Math.max(0, Math.floor(Math.min(az, bz) - R - z0)); j <= j1; j++) for (let i = i0, k = (j * W + i0) * 4 + c, z = z0 + j + .5 - a[1]; i <= i1; i++, k += 4) { const x = x0 + i + .5 - a[0]; let t = L ? (x * dx + z * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - dx * t, ez = z - dz * t, q = ex * ex + ez * ez; if (q < far && q < near[d[k]]) { const v = enc(Math.sqrt(q) - h); if (v < d[k]) d[k] = v; } } } };
  const each = (pts, f) => { for (let i = 0; i + 1 < pts.length; i++) f(pts[i], pts[i + 1], i); };
  // the named streets go in first: their sidewalks are the same distance, moved out. Then the other roads
  for (const p of paths) if (named(p)) each(p.pts, (a, b) => stamp(a, b, p.w / 2, 0));
  const step = Math.round(SIDE / 3.2 * 127); for (let k = 0; k < d.length; k += 4) if (d[k] < 255) d[k + 2] = Math.max(1, d[k] - step);
  for (const p of paths) if (p.k === 'road' && !p.t && !p.e && !named(p)) each(p.pts, (a, b) => stamp(a, b, p.w / 2, 0));

  // centre lines. Ways that meet end to end are turned to run the same way, or the sign would flip half way down a street
  const lined = paths.filter(p => named(p) && !p.o && p.w >= 7), ends = new Map(), turned = new Map();
  for (const p of lined) for (const e of [0, 1]) { const k = key(p.pts[e ? p.pts.length - 1 : 0]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([p, e]); }
  for (const p of lined) { if (turned.has(p)) continue; turned.set(p, false); for (const todo = [p]; todo.length;) { const q = todo.pop(); for (const e of [0, 1]) for (const [r, f] of ends.get(key(q.pts[e ? q.pts.length - 1 : 0]))) if (!turned.has(r)) { turned.set(r, turned.get(q) !== (e === f)); todo.push(r); } } }
  for (const p of lined) each(turned.get(p) ? [...p.pts].reverse() : p.pts, (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
    box(a[0], a[1], b[0], b[1], 2.6, (x, z, k) => { const t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0, ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, q = ex * ex + ez * ez; if (q >= 6.8) return; const m = Math.min(1.55, Math.sqrt(q)), v = enc(2 * (dx * (z - a[1]) - dz * (x - a[0]) < 0 ? -m : m)); if (Math.abs(v - 128) < Math.abs(d[k + 1] - 128)) d[k + 1] = v; }); });
  // no line through a junction (three or more arms of named streets)
  const arms = new Map(); for (const p of paths) if (named(p)) each(p.pts, (a, b) => { for (const q of [a, b]) { const k = key(q), j = arms.get(k) || { q, n: 0, w: 0 }; j.n++; j.w = Math.max(j.w, p.w); arms.set(k, j); } });
  for (const { q, n, w } of arms.values()) if (n > 2) { const R = w / 2 + 7.5; box(q[0], q[1], q[0], q[1], R, (x, z, k) => { if ((x - q[0]) ** 2 + (z - q[1]) ** 2 < R * R) d[k + 1] = d[k + 1] < 128 ? 0 : 255; }); }

  // places painted their own way keep their painting: no path or sidewalk concrete over them
  const fill = (rings, f) => { const zs = rings[0].map(q => q[1]); for (let j = Math.max(0, Math.ceil(Math.min(...zs) - z0 - .5)), j1 = Math.min(D - 1, Math.floor(Math.max(...zs) - z0 - .5)); j <= j1; j++) { const z = z0 + j + .5, xs = [];
    for (const r of rings) for (let i = 0, n = r.length - 1; i < r.length; n = i++) { const a = r[i], b = r[n]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); }
    xs.sort((a, b) => a - b); for (let s = 0; s + 1 < xs.length; s += 2) for (let i = Math.max(0, Math.ceil(xs[s] - x0 - .5)), i1 = Math.min(W - 1, Math.floor(xs[s + 1] - x0 - .5)); i <= i1; i++) f(i, j); } };
  const keep = (i, j) => { d[(j * W + i) * 4 + 2] = 255; };
  for (const a of areas) if (a.k === 'pitch' || a.k === 'turf') fill(a.r, keep);
  for (const p of paths) if (p.k === 'path' && !p.t && !p.e) each(p.pts, (a, b, i) => stamp(a, b, p.side?.[i] && p.side[i + 1] ? .8 : p.w / 2, 2));
  for (const rings of special.areas) fill(rings, keep);
  for (const [w, pts] of special.strips) each(pts, (a, b) => box(a[0], a[1], b[0], b[1], w / 2, (x, z, k) => { if (closest(x, z, a, b)[2] < w * w / 4) d[k + 2] = 255; }));

  for (const lot of areas) if (lot.k === 'parking') {
    const all = lot.r.flat(), xs = all.map(q => q[0]), zs = all.map(q => q[1]), X = Math.floor(Math.min(...xs) - x0) - 4, Z = Math.floor(Math.min(...zs) - z0) - 4, w = Math.ceil(Math.max(...xs) - Math.min(...xs)) + 9, h = Math.ceil(Math.max(...zs) - Math.min(...zs)) + 9;
    const edge = new Uint8Array(w * h).fill(255), within = new Uint8Array(w * h), at = (i, j) => i >= X && j >= Z && i < X + w && j < Z + h ? (j - Z) * w + i - X : -1;
    fill(lot.r, (i, j) => { const k = at(i, j); if (k >= 0) within[k] = 1; });
    for (const r of lot.r) for (let n = 0; n < r.length; n++) { const a = r[n], b = r[(n + 1) % r.length]; box(a[0], a[1], b[0], b[1], 3.3, (x, z, k) => { const q = at(x - x0 - .5, z - z0 - .5), v = enc(Math.sqrt(closest(x, z, a, b)[2])); if (q >= 0 && v < edge[q]) edge[q] = v; }); }
    for (let j = Math.max(0, -Z); j < h && Z + j < D; j++) for (let i = Math.max(0, -X); i < w && X + i < W; i++) { const q = j * w + i, k = ((Z + j) * W + X + i) * 4 + 3, v = within[q] ? Math.max(0, 256 - edge[q]) : edge[q]; if (v < d[k]) d[k] = v; }
  }
  return d;
}
