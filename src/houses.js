// houses.js: the town around the campus. Each building's kind, age, front wall, number of homes and roof colour come from public records
// (tools/build_houses.py: state tax parcels, the 2024 aerial photo, OpenStreetMap shops). What no record says, wall material and paint, is a guess
// that follows the building's age and type. Small parts (porches, steps, doors, cornices, shopfronts) go into light meshes that are only drawn nearby.
import * as THREE from 'three';
import { hash, outward } from './geom.js';
import { solidMaterial } from './look.js';
import { packX, PAT } from './kit.js';

const hex = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, (c >> 8) & 255, c & 255]; }, css = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''), pick = (l, h) => l[Math.min(l.length - 1, h * l.length | 0)];
const BRICK = ['#9c5a48', '#8d4f42', '#a8664f', '#83503f', '#b07458', '#97604c'], PAINTED = ['#c9b89c', '#b4a88f', '#a3a99b', '#d3c6ae', '#8f7f73'],
  OLD = ['#d8d2c4', '#cbbb9e', '#b9bfb0', '#aeb4b4', '#cfc6ae', '#e0dcd0', '#a9ad9c', '#b8977e', '#d9d1b8', '#9a9f9f', '#c6beae', '#a98270'], VINYL = ['#ddd8cb', '#d0d1ca', '#c8bfa9', '#bfc3c1', '#dacfb8', '#c5c7ba'],
  TRIM = ['#ece6d8', '#e6e0d0', '#efeae0', '#d9d2c0'], DOOR = ['#6d3a34', '#3f4f5c', '#4f5d49', '#5b4636', '#7d2f33', '#2f3b45', '#e4ddcd'], CORNICE = ['#5a4a42', '#4c5a52', '#e2d9c4', '#6b4038', '#3f4a55', '#cbbfa5'], SHOP = ['#3d5a50', '#6d3035', '#34485c', '#4a4440', '#8a6a3a', '#54405a', '#2f3a40'], AWN = ['#8a3b3b', '#3f6457', '#40597a', '#b58a4a', '#6a6a66'];
const FOOD = /restaurant|cafe|bar|pub|fast_food|bakery|deli|ice_cream|confection|coffee|wine|alcohol|beverages/;
// aerial colours are harsh (white membranes, black tar): pull them toward the soft middle the rest of the world uses
export const roofOf = c => { const [r, g, b] = hex(c), l = (r + g + b) / 3, L = 74 + (l - 40) * .56, s = .75; return css([L + (r - l) * s + 5, L + (g - l) * s + 1, L + (b - l) * s - 5]); };

export function houseStyle(b, a) {
  const c = b.c || 0, s = b.s || 0, y = b.y || 1905, h = hash(b.i), k = hash(b.i + 'k'), m = hash(b.i + 'm'), x = b.r[0][0] / 10, town = x < -430, res = c >= 200 && c < 300 || c === 411 || c === 418 || c === 483 || !c && a < 420, shop = c >= 420 && c < 490 && c !== 438 && c !== 483 || !!b.pn;
  if (!res && !shop && c < 430 && c !== 411 && c !== 0 && c < 300) return null;
  const roof = b.rc ? roofOf(b.rc) : '#7a7068', base = { name: b.n, roof, trim: pick(TRIM, m), glass: '#6d7a84', ww: 1, gap: 1.6, win: 0, src: 'records' }, tall = { cols: 2, rows: 2, wh: 60, sill: 24 };
  if (a < 75 && b.h < 4.8 || a < 42) return { ...base, kind: 'shed', small: 1, win: 5, wall: pick(m < .3 ? BRICK : [...OLD, ...VINYL], k), clap: m >= .3 };
  if (c === 620 || /Church|Chapel|Temple|Cathedral/.test(b.n || '')) return { ...base, kind: 'church', wall: pick(h < .6 ? BRICK : ['#b5a68d', '#a89c88', '#c2b59c'], k), win: 6, ww: 1.5, gap: 2.4, fh: Math.max(5, Math.min(8, b.h * .8)), pat: h < .6 ? PAT.brick : PAT.stone };
  if (shop) { if (y >= 1945 && a > 260 || [431, 432, 433, 434, 440, 441, 442, 449].includes(c)) return { ...base, kind: b.pn || [432, 433, 421, 422, 426, 454, 486].includes(c) ? 'store' : 'works', wall: pick(['#c3b9a6', '#b3aa9b', '#a9735c', '#bfc0b8', '#9a8c7c', '#a5624c'], k), pat: h < .5 ? PAT.brick : PAT.panel, win: 1, ww: 1.8, gap: 2.2, fh: 4 };
    const paint = m < .18; return { ...base, kind: 'shop', wall: pick(paint ? PAINTED : BRICK, k), win: y < 1905 && h < .3 ? 4 : 0, ww: 1.15, gap: 1.45, fh: 3.6, x: tall }; }
  if (res) { const row = s === 10 || s === 15 || (b.u || 1) > 1 && !b.roof, big = a >= 420, brick = m < (row ? y < 1935 ? .74 : .4 : s === 8 ? town ? .55 : .15 : c === 411 ? .7 : .18), late = y >= 1945;
    return { ...base, kind: row ? 'row' : big && c !== 418 ? 'flats' : 'house', small: big ? 0 : 1, clap: !!b.wc || !brick, wall: b.wc || pick(brick ? h < .12 ? PAINTED : BRICK : late ? VINYL : OLD, k), fh: late ? 2.8 : row ? 3.2 : 3, ww: late ? 1.5 : 1, gap: late ? 1.9 : row ? 1.35 : 1.6, x: late ? { cols: 2, rows: 1, wh: 46, sill: 34 } : tall }; }
  return null;
}

// a position, normal and colour batch: a third the size of the facade one
class Parts {
  constructor(x, z) { this.x = x; this.z = z; this.P = []; this.N = []; this.C = []; }
  quad(a, b, c, d, n, col) { for (const p of [a, b, c, a, c, d]) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0] * 127, n[1] * 127, n[2] * 127); this.C.push(col[0], col[1], col[2]); } }
}
const DARK = hex('#46525c'), STONE = hex('#a7937c'), WOOD = hex('#a39a8b');
export function houses(H) {
  // railings are drawn from their own meshes; what stops the player there is one upright sheet, because thin bars can be climbed and then hold you fast
  const cells = new Map(), bars = [], at = (x, z) => { const i = Math.floor(x / 125), j = Math.floor(z / 125), k = i + ',' + j; if (!cells.has(k)) { const D = new Parts(i * 125 + 62, j * 125 + 62); D.rail = new Parts(D.x, D.z); cells.set(k, D); } return cells.get(k); }; let made = { porch: 0, stoop: 0, shop: 0, bay: 0, sign: 0 };
  // a frame on one wall: s runs along it, t comes out of it
  const frame = (D, a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, o = outward(a, b), P = (s, y, t) => [a[0] + ux * s + o[0] * t, y, a[1] + uz * s + o[2] * t], U = [ux, 0, uz], M = [-ux, 0, -uz];
    const box = (col, s0, s1, t0, t1, y0, y1, open = '') => { D.quad(P(s0, y0, t1), P(s1, y0, t1), P(s1, y1, t1), P(s0, y1, t1), o, col); if (!open.includes('s')) { D.quad(P(s0, y0, t0), P(s0, y0, t1), P(s0, y1, t1), P(s0, y1, t0), M, col); D.quad(P(s1, y0, t0), P(s1, y0, t1), P(s1, y1, t1), P(s1, y1, t0), U, col); } if (!open.includes('t')) D.quad(P(s0, y1, t0), P(s1, y1, t0), P(s1, y1, t1), P(s0, y1, t1), [0, 1, 0], col); if (!open.includes('b')) D.quad(P(s0, y0, t0), P(s1, y0, t0), P(s1, y0, t1), P(s0, y0, t1), [0, -1, 0], col); };
    const slope = (col, s0, s1, t0, y0, t1, y1, d = .14) => { const l = Math.hypot(t1 - t0, y0 - y1) || 1, n = [o[0] * (y0 - y1) / l, (t1 - t0) / l, o[2] * (y0 - y1) / l]; D.quad(P(s0, y0, t0), P(s1, y0, t0), P(s1, y1, t1), P(s0, y1, t1), n, col); D.quad(P(s0, y1 - d, t1), P(s1, y1 - d, t1), P(s1, y1, t1), P(s0, y1, t1), o, col); for (const [s, q] of [[s0, M], [s1, U]]) D.quad(P(s, y0 - d, t0), P(s, y1 - d, t1), P(s, y1, t1), P(s, y0, t0), q, col); D.quad(P(s0, y0 - d, t0), P(s1, y0 - d, t0), P(s1, y1 - d, t1), P(s0, y1 - d, t1), [0, -1, 0], col); };
    return { L, P, box, slope, gy: s => { const p = P(s, 0, .6); return H.at(p[0], p[2]); } }; };
  const steps = (F, s, w, gy, fy, t0) => { const n = Math.max(1, Math.min(9, Math.round((fy - gy) / .19))), r = (fy - gy) / n; for (let i = 0; i < n; i++) F.box(STONE, s - w / 2, s + w / 2, t0, t0 + (n - i) * .28, gy - .4, gy + (i + 1) * r, 'b'); return n * .28; };
  const door = (F, s, y, col, trim, t = 0) => { F.box(trim, s - .72, s + .72, t, t + .07, y, y + 2.72, 'b'); F.box(col, s - .48, s + .48, t, t + .11, y, y + 2.1, 'b'); F.box(DARK, s - .48, s + .48, t, t + .1, y + 2.2, y + 2.56, 'b'); };

  // How the front splits into homes: [edge, from, to, wall colour] for each one, so a terrace is not one long house
  function split(b, r, sty) { const out = []; if (!b.f || sty.kind !== 'row' && sty.kind !== 'shop') return out; const len = i => Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]), F = b.f.filter(i => i < r.length), all = F.reduce((q, i) => q + len(i), 0), u = Math.max(1, Math.min(b.u || 1, Math.round(all / 4.6))), w = all / u;
    for (const i of F) { const L = len(i), n = Math.max(1, Math.round(L / w)); for (let k = 0; k < n; k++) { const q = hash(b.i + i + '/' + k); out.push([i, L * k / n, L * (k + 1) / n, n === 1 && F.length === 1 ? null : pick(sty.clap ? OLD : q < .16 ? PAINTED : BRICK, hash(q + 'w'))]); } } return out; }

  function detail(k, b, segs, { top, par, rise, box, flat }) { // k: the building kit; adds what stands in front of the wall
    const { B, st, rec, extras } = k, r = rec.rings[0], sty = rec.sty, D = at(rec.cx, rec.cz), h = hash(b.i + 'd'), g = hash(b.i + 'g'), trim = st.T, y0 = b.y || 1905, kind = sty.kind, wallC = st.W, roof = k.roof;
    if (rise && sty.small && kind !== 'shed') { // a chimney by the ridge and a small window in each gable
      const c = (s, t) => [box.x + box.ux * s - box.uz * t, box.z + box.uz * s + box.ux * t]; if (y0 < 1950) { const s = box.L * (h < .5 ? .24 : -.24), F = frame(D, c(s - .38, .75), c(s + .38, .75)), y = top + rise * .55; F.box(hex(pick(BRICK, g)), 0, .76, -.55, 0, y, top + rise + .9, 'b'); F.box(hex(pick(BRICK, g)), .76, 0, .55 - 1.1, -.55, y, top + rise + .9, 'bst'); }
      if (rise > 1.9 && k.gabled) for (const e of [1, -1]) { const a = c(e * box.L / 2, e * .8), q = c(e * box.L / 2, -e * .8), F = frame(D, a, q), t = F.L / 2, n = outward(a, q), sgn = (n[0] * box.ux + n[2] * box.uz) * e > 0; const G = sgn ? F : frame(D, q, a); G.box(trim, t - .55, t + .55, 0, .06, top + .35, top + 1.65, 'b'); G.box(DARK, t - .4, t + .4, 0, .1, top + .5, top + 1.5, 'b'); } }
    if (!b.f) return; const list = segs.length ? segs : b.f.slice(0, 1).filter(i => i < r.length).map(i => [i, 0, Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]), null]), fs = b.fs || 0; let sign = 0;
    const lead = r[b.f[0]] && list.reduce((q, l) => l[2] - l[1] > (q ? q[2] - q[1] : 0) ? l : q, null);
    list.forEach(([i, s0, s1, tint], n) => { const F = frame(D, r[i], r[(i + 1) % r.length]), Fr = frame(D.rail, r[i], r[(i + 1) % r.length]), w = s1 - s0, u = hash(b.i + i + ':' + n), v = hash(b.i + n + 'v'), mid = (s0 + s1) / 2, gy = F.gy(mid); if (w < 2.4 || top - gy < 2.6) return;
      if (kind === 'shed') { if (w > 2.8 && g < .8) { F.box(trim, mid - 1.25, mid + 1.25, 0, .06, gy - .2, gy + 2.15, 'b'); } return; }
      if (kind === 'row' || kind === 'shop') if (flat && y0 < 1940) { const col = hex(pick(CORNICE, segs.length > 1 ? u : g)); F.box(col, s0, s1, 0, .24, par - .95, par - .28, 'st'); F.box(col, s0 - .02, s1 + .02, 0, .5, par - .28, par + .1); }
      const bay = st.ww + st.gap, cnt = Math.max(1, Math.floor((w - .8) / bay)), o = (w - cnt * bay) / 2, spot = q => s0 + o + bay * (q + .5), side = v < .5 ? 0 : cnt - 1, col = hex(pick(DOOR, u));
      if (kind === 'shop' || kind === 'store') { // glass at street level, a painted frame, a sign
        const named = (b.pn || [])[sign], open = named || kind === 'shop' && sty.src && (rec.cx < -430 ? u < .8 : u < .45); if (!open || w < 3.4) { door(F, spot(side), gy + .15, col, trim); return; } made.shop++;
        const accent = hex(pick(SHOP, hash((named ? named[1] : b.i + n) + 'c'))), y = gy + .55, y1 = Math.min(gy + 3.05, top - .8), wide = Math.min(w - .2, kind === 'store' ? 22 : 14), a = mid - wide / 2, z = mid + wide / 2, p = s => { const q = F.P(s, 0, .16); return [q[0], q[2]]; }, ds = wide > 5.5 ? mid : a + wide * (v < .5 ? .25 : .75);
        B.wall(p(a), p(z), y, y1, y, { ...st, fh: y1 - y, ww: 1.55, gap: .1, win: 3, W: accent, T: accent, G: hex('#8d9aa0'), X: [23, 0, 0, 0] }, y1 + 9); F.box(accent, a, z, 0, .2, gy - .5, y, 'b'); for (const s of [a, z]) F.box(accent, s - .14, s + .14, 0, .28, gy - .5, y1); F.box(accent, a - .14, z + .14, 0, .30, y1, y1 + .72);
        F.box(trim, ds - .6, ds + .6, 0, .22, gy - .2, gy + 2.35, 'b'); F.box(DARK, ds - .46, ds + .46, 0, .26, gy + .3, gy + 2.2, 'b');
        if (named) { sign++; made.sign++; const sw = Math.min(wide - .3, Math.max(2.6, named[1].length * .34)), A = F.P(mid - sw / 2, 0, .33), Z = F.P(mid + sw / 2, 0, .33); extras.push({ sign: { a: [Z[0], Z[2]], b: [A[0], A[2]], y0: y1 + .06, y1: y1 + .66, text: named[1], bg: css(accent), fg: '#f3e9d2', town: 1 } }); }
        if (fs > 1.4 && (named && FOOD.test(named[0]) ? u < .75 : u < .35)) F.slope(hex(pick(AWN, v)), a, z, .3, y1 + .02, 1.35, y1 - .62, .2); return; }
      if (kind === 'works' || kind === 'church') { const m = kind === 'church' ? 1.1 : 1.5; F.box(trim, mid - m, mid + m, 0, .1, gy - .2, gy + 3, 'b'); F.box(col, mid - m + .22, mid + m - .22, 0, .16, gy - .2, gy + 2.6, 'b'); return; }
      const floor = Math.max(gy + .2, Math.min(gy + (y0 < 1930 ? .75 : .4), top - 2.9)), two = b.c === 220 && h < .6 && top - floor > 5.4, porch = kind === 'house' && fs >= 1.9 && w > 4.2 && y0 < 1945 && top - floor > 2.9 && g < .88 || kind === 'row' && !segs[1] && sty.clap && fs >= 2.2 && g < .55 && top - floor > 2.9;
      if (porch) { made.porch++; const d = Math.min(2.2, fs - .3), full = g < .6 || w < 5.5, a = full ? s0 + .15 : v < .5 ? s0 + .15 : mid - .2, z = full ? s1 - .15 : v < .5 ? mid + .2 : s1 - .15, ds = Math.max(a + .85, Math.min(z - .85, spot(side))), n = Math.max(2, Math.min(5, Math.round((z - a) / 2.6) + 1)), rf = Math.min(floor + 2.85, top - .15); door(F, ds, floor, col, trim);
        F.box(WOOD, a, z, 0, d, floor - .16, floor); F.box(hex('#8f867a'), a + .12, z - .12, 0, d - .12, gy - .8, floor - .16, 'bt'); steps(F, ds, 1.4, F.gy(ds), floor, d);
        const deck = (y, y1, last) => { for (let q = 0; q < n; q++) { const s = a + .14 + (z - a - .28) * q / (n - 1); F.box(trim, s - .09, s + .09, d - .22, d - .04, y, y1 - .2, 'tb'); } F.box(trim, a, z, d - .26, d, y1 - .3, y1 - .08, 't'); for (let q = 0; q < n - 1; q++) { const l = a + .14 + (z - a - .28) * q / (n - 1), m = a + .14 + (z - a - .28) * (q + 1) / (n - 1); if (!last && ds > l && ds < m) continue; Fr.box(trim, l, m, d - .16, d - .1, y + .78, y + .88, 's'); Fr.box(trim, l, m, d - .15, d - .11, y + .12, y + .2, 's'); const [A, Z, C, E] = [F.P(l, y - .1, d - .13), F.P(m, y - .1, d - .13), F.P(m, y + .88, d - .13), F.P(l, y + .88, d - .13)]; bars.push(...A, ...Z, ...C, ...A, ...C, ...E); } };
        if (two) { const m = rf + .02; deck(floor, m); F.box(WOOD, a, z, 0, d, m - .1, m + .06); const e = Math.min(m + 2.75, top - .05); deck(m + .06, e, 1); F.slope(roof, a - .25, z + .25, 0, Math.min(top + .1, e + .45), d + .3, e - .08); } else { deck(floor, rf); F.slope(roof, a - .25, z + .25, 0, Math.min(top - .02, rf + .45), d + .3, rf - .08); } return; }
      made.stoop++; const ds = spot(side); door(F, ds, floor, col, trim); if (fs > .7) { F.box(STONE, ds - .75, ds + .75, 0, .8, gy - .5, floor, 'b'); steps(F, ds, 1.5, F.gy(ds), floor, .8); } else F.box(STONE, ds - .75, ds + .75, 0, .3, gy - .5, floor, 'b');
      if (kind === 'house' || y0 >= 1945) F.box(roof, ds - .95, ds + .95, 0, .8, floor + 2.8, floor + 2.95);
      if (kind === 'row' && y0 < 1925 && w > 5.6 && u < .34 && fs > 1.1 && top - gy > 6) { made.bay++; const c = v < .5 ? s1 - 1.75 : s0 + 1.75, yb = floor + .1, yt = top - .75, p = (s, t) => { const q = F.P(s, 0, t); return [q[0], q[2]]; }, Q = [p(c - 1.35, 0), p(c - .8, .8), p(c + .8, .8), p(c + 1.35, 0)], S = { ...st, W: tint ? hex(tint) : wallC, gap: .5 }; for (let q = 0; q < 3; q++) B.wall(Q[q], Q[q + 1], yb, yt, rec.base, S, yt + 9); F.box(trim, c - .9, c + .9, .0, .92, yt, yt + .22); F.box(trim, c - .8, c + .8, 0, .8, yb - .15, yb); } });
  }
  function finish(group) { const mat = solidMaterial({ side: THREE.DoubleSide }), list = []; let verts = 0;
    for (const [D, soft] of [...cells.values()].flatMap(D => [[D, false], [D.rail, true]])) { if (!D.P.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(D.N), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(D.C), 3, true)); g.computeBoundingSphere(); verts += D.P.length / 3; D.P = D.N = D.C = null; const m = new THREE.Mesh(g, mat); m.userData.cast = !soft; m.userData.soft = soft; group.add(m); list.push([m, D.x, D.z]); }
    const barrier = new THREE.BufferGeometry(); barrier.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bars), 3)); return { made, verts, barrier, update(p, far = 330) { for (const [m, x, z] of list) m.visible = Math.hypot(p.x - x, (p.y || 0) * .3, p.z - z) < far; } }; }
  return { split, detail, finish };
}
