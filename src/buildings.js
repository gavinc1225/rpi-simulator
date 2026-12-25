// buildings.js: every building from its footprint and LiDAR heights, batched into 250 m chunks that share one facade shader.
// Also builds "solids": what the player collides with, lands on and swings from.
import { KEEPSAKES } from './keepsakes.js';
import * as THREE from 'three';
import { U, LIGHT, FOG, OUT, SRGB, mat } from './look.js';
import { toPts, hash, area, Grid, outward, inset, maxInset, obb, bounds, edgeDist, inside } from './geom.js';
import { styleOf } from './styles.js';
import { LANDMARKS } from './landmarks.js';
import { CAMPUS, STRUCTURES } from './campus.js';
import { ATHLETICS, GROUNDS } from './fields.js';
import { softball } from './softball.js';
import { courts } from './courts.js';
import { fountain } from './fountain.js';
import { packX, PAT } from './kit.js';
import { houses } from './houses.js';

export const hex = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, (c >> 8) & 255, c & 255]; };
const shadeHex = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));
// kind: 0 plain, 1 facade (1.0 to 1.2 a place of work, 1.25 to 1.45 homes; the rest of the fraction says how busy that building is at night), 2 no windows
export class Batch {
  constructor() { this.stone = false; this.home = 0; this.P = []; this.N = []; this.C = []; this.F = []; this.S = []; this.T = []; this.G = []; this.E = []; this.X = [7, 0, 0, 0]; }
  v(p, n, c, u = 0, v = 0, top = 0, kind = 0, st = Z4, tr = Z4, gl = Z3, x = this.X) { if (this.stone === c) x = [1 + (x[0] & 240), x[1], x[2], x[3]]; this.E.push(x[0], x[1], x[2], x[3]); this.P.push(p[0], p[1], p[2]); this.N.push(n[0] * 127, n[1] * 127, n[2] * 127); this.C.push(c[0], c[1], c[2]); this.F.push(u, v, top, kind); this.S.push(...st); this.T.push(tr[0], tr[1], tr[2], tr[3]); this.G.push(gl[0], gl[1], gl[2]); }
  tri(a, b, c, col, n) { if (!n) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / (n[1] < 0 ? -l : l)); } this.v(a, n, col); this.v(b, n, col); this.v(c, n, col); }
  quad(a, b, c, d, col, n) { this.tri(a, b, c, col, n); this.tri(a, c, d, col, n); }
  // facade quad from ground points a->b, y0..y1; v measured from base
  wall(a, b, y0, y1, base, st, top = y1, n = null, a1 = a, b1 = b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || y1 - y0 < .05) return; n = n || outward(a, b);
    const bay = st.ww + st.gap, cnt = Math.max(0, Math.floor((L - .8) / bay)), o = (L - cnt * bay) / 2, S = [st.fh, st.ww, bay, cnt * bay], T = [...st.T, st.win * 16], kind = st.win === 5 || L < 1.6 ? 2 : 1 + this.home;
    const q = (p, y, u) => this.v([p[0], y, p[1]], n, st.W, u - o, y - base, top - base, kind, S, T, st.G, st.X || DX);
    q(a, y0, 0); q(b, y0, L); q(b1, y1, L); q(a, y0, 0); q(b1, y1, L); q(a1, y1, 0);
  }
  geo(g, col, m) { if (m) g.applyMatrix4(m); if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) this.v([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], col); }
  mesh(m) { const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)), Bt = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Uint8Array(a), s, true)); F('position', this.P, 3); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.N), 3, true)); Bt('color', this.C, 3); F('aF', this.F, 4); F('aS', this.S, 4); Bt('aT', this.T, 4); Bt('aG', this.G, 3); g.setAttribute('aX', new THREE.BufferAttribute(new Uint8Array(this.E), 4)); g.computeBoundingSphere(); return new THREE.Mesh(g, m); }
}
const DX = [0, 0, 0, 0], Z4 = [0, 0, 0, 0], Z3 = [0, 0, 0];
export function cap(B, rings, y, col) { const V = THREE.Vector2, c = rings[0].map(p => new V(p[0], p[1])), h = rings.slice(1).map(r => r.map(p => new V(p[0], p[1]))), all = [c, ...h].flat(); for (const f of THREE.ShapeUtils.triangulateShape(c, h)) B.tri(...f.map(i => [all[i].x, y, all[i].y]), col, [0, 1, 0]); }
const rect = ([x, z, ux, uz, hl, hw]) => { const p = (s, t) => [x + ux * s - uz * t, z + uz * s + ux * t]; const r = [p(-hl, -hw), p(hl, -hw), p(hl, hw), p(-hl, hw)]; return area(r) > 0 ? r : r.reverse(); };

// roofs over any ring: hip (inset ring raised), or mansard (steep skirt with dormers, flat top)
function hipRoof(B, r, eave, rise, col, ov, trim) {
  const e = inset(r, -ov), d = Math.max(.3, maxInset(e)), k = inset(e, d), y0 = eave - .1, n = r.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.quad([e[i][0], y0, e[i][1]], [k[i][0], eave + rise, k[i][1]], [k[j][0], eave + rise, k[j][1]], [e[j][0], y0, e[j][1]], col, null); const o = outward(e[i], e[j]); B.quad([e[i][0], y0 - .55, e[i][1]], [e[i][0], y0, e[i][1]], [e[j][0], y0, e[j][1]], [e[j][0], y0 - .55, e[j][1]], trim, o); B.quad([r[i][0], y0 - .55, r[i][1]], [e[i][0], y0 - .55, e[i][1]], [e[j][0], y0 - .55, e[j][1]], [r[j][0], y0 - .55, r[j][1]], trim, [0, -1, 0]); }
  cap(B, [k], eave + rise, col); return rise / d;
}
function gable(B, o, eave, rise, st, col, base) { // ridge along the long axis
  const { x, z, ux, uz } = o, L = o.L / 2, W = o.W / 2, ov = .45, at = (s, t, y) => [x + ux * s - uz * t, y, z + uz * s + ux * t], k = rise / W, lo = eave - ov * k;
  for (const g of [-1, 1]) { B.quad(at(-L - ov, g * (W + ov), lo), at(L + ov, g * (W + ov), lo), at(L + ov, 0, eave + rise), at(-L - ov, 0, eave + rise), col, norm([-uz * g * rise, W, ux * g * rise])); const a = at(g * L, -W, eave), b = at(g * L, W, eave), c = at(g * L, 0, eave + rise), n = [ux * g, 0, uz * g]; for (const p of [a, b, c]) B.v(p, n, st.W); }
}
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

const WORK = /Lab|Cent(er|re)|Building|Library|Union|Gym|Court|School|Station|Eaton|Lally|Carnegie|Folsom|Empire|Academy|West Hall|Dining|EMPAC|Office|Garage|Church|Chapel|Bank|Field House|Pool|Playhouse|Service|Safety|Admissions|Theat|Music|Store|Shop/i;
export function buildBuildings(world, H) {
  const chunks = new Map(), grid = new Grid(16), solids = [], records = [], extras = [], town = houses(H), Rl = new Batch(); // Rl: railings and mesh, which cast no shadow
  const chunk = (x, z) => { const k = `${Math.floor(x / 250)},${Math.floor(z / 250)}`; if (!chunks.has(k)) chunks.set(k, new Batch()); return chunks.get(k); };
  const solid = (rings, y0, y1, o = {}) => { const s = { rings, y0, y1, slope: 0, rise: 0, ...o }, b = bounds(rings[0]); s.box = b; s.roof = (x, z) => s.rise ? s.y1 + Math.min(s.rise, edgeDist(rings, x, z) * s.slope) : s.y1; solids.push(s); grid.add(s, ...b); return s; };
  for (const b of world.b) {
    const rings = b.r.map(q => toPts(q)), r = rings[0], a = area(r), bx = bounds(r), cx = (bx[0] + bx[2]) / 2, cz = (bx[1] + bx[3]) / 2, B = chunk(cx, cz), sty = styleOf(b, a), j = hash(b.i);
    const base = b.g, foot = b.lo - .8, W = shadeHex(hex(sty.wall), .95 + j * .1), fh = b.lv > 1 && b.h / b.lv > 2.6 && b.h / b.lv < 5.2 ? b.h / b.lv : sty.fh || (sty.small ? 2.9 : 3.8);
    const st = { fh, ww: sty.ww, gap: sty.gap, win: sty.win, W, T: hex(sty.trim), G: hex(sty.glass), X: packX({ pat: sty.pat ?? (sty.clap ? PAT.clap : PAT.brick), ...(sty.x || {}) }) }, roof = shadeHex(hex(sty.roof), .95 + (1 - j) * .1), rec = { id: b.i, name: sty.name || b.n, sty, rings, base, h: b.h, foot, top: base + b.h, box: bx, cx, cz, parts: b.m || [], area: a, rh: b.rh };
    records.push(rec); B.home = (b.k !== 'dormitory' && WORK.test((sty.name || '') + (b.n || '')) ? 0 : .25) + j * .19;
    const kit = { B, R: Rl, THREE, st, roof, rec, hex, cap, rect, inset, outward, obb, hipRoof, solid, extras, H, area, norm };
    const custom = ATHLETICS[b.i] || CAMPUS[b.i] || sty.lm && LANDMARKS[sty.lm];
    if (custom?.(kit) === true) continue; // fully replaced by its own model
    let top = base + b.h, rise = sty.hip || (sty.flat ? 0 : b.rh && b.roof ? Math.min(b.rh, 12) : 0); const box = obb(r), rectish = rings.length === 1 && a / box.A > .8;
    if (sty.mansard) { // steep skirt with a dormer row, then a flat lid
      const m = sty.mansard, ms = { ...st, W: roof, win: 4, fh: m, gap: st.gap + .8 };
      const lid = (ring, y) => { const e = inset(ring, -.5), t = inset(ring, 1.3); for (let i = 0; i < ring.length; i++) { const k = (i + 1) % ring.length, o = outward(ring[i], ring[k]); B.wall(e[i], e[k], y, y + .7, y, { ...st, win: 5, W: st.T }); B.wall(inset(ring, .1)[i], inset(ring, .1)[k], y + .7, y + m, y + .3, ms, y + m + 2, norm([o[0], .35, o[2]]), t[i], t[k]); B.quad([e[i][0], y + .7, e[i][1]], [ring[i][0], y + .7, ring[i][1]], [ring[k][0], y + .7, ring[k][1]], [e[k][0], y + .7, e[k][1]], st.T, [0, 1, 0]); } cap(B, [t], y + m, shadeHex(roof, .8)); };
      const main = top - m + 1; for (const q of rings) for (let i = 0; i < q.length; i++) B.wall(q[i], q[(i + 1) % q.length], foot, main, base, st); lid(r, main); solid(rings, foot, main + m);
      for (const p of rec.mparts || rec.parts) if (p.ring || p[4] * p[5] > 26) { const q = p.ring || rect(p), y = base + (p.ring ? p.h : p[6]) - m + .5; for (let i = 0; i < 4; i++) B.wall(q[i], q[(i + 1) % 4], main - 1, y, base, st); lid(q, y); solid([q], main, y + m); }
      continue;
    }
    const known = sty.src === 'records', segs = known ? town.split(b, r, sty) : [], face = (i, y1, t) => { const a = r[i], c = r[(i + 1) % r.length], own = segs.filter(q => q[0] === i && q[3]); if (!own.length) return B.wall(a, c, foot, y1, base, st, t); const L = Math.hypot(c[0] - a[0], c[1] - a[1]), p = s => [a[0] + (c[0] - a[0]) * s / L, a[1] + (c[1] - a[1]) * s / L]; for (const q of own) B.wall(p(q[1]), p(q[2]), foot, y1, base, { ...st, W: hex(q[3]) }, t); };
    kit.gabled = false; if (rise > .6 && rings.length === 1) {
      for (let i = 0; i < r.length; i++) face(i, top, top + (sty.small ? 9 : 0));
      if (rectish && (b.roof === 'gabled' || sty.small && !known && j < .75)) { kit.gabled = true; rise = Math.min(rise, box.W * .55); gable(B, box, top, rise, st, roof, base); cap(B, rings, top - .06, roof); solid(rings, foot, top, { rise, slope: rise / (box.W / 2) }); }
      else { rise = Math.min(rise, 9, known ? Math.min(box.W * .42, Math.max(2.2, b.h * .55)) : 9); const s = hipRoof(B, r, top, rise, roof, sty.small ? .4 : .9, st.T); solid(rings, foot, top, { rise, slope: s }); }
    } else {
      const par = top + (a > 90 ? .8 : .2), ins = rings.map(q => inset(q, .35));
      rings.forEach((q, k) => { const s = ins[k]; for (let i = 0; i < q.length; i++) { const n = (i + 1) % q.length; if (k) B.wall(q[i], q[n], foot, par, base, st); else face(i, par, par); { const o = outward(q[i], q[n]); B.quad([s[i][0], top, s[i][1]], [s[n][0], top, s[n][1]], [s[n][0], par, s[n][1]], [s[i][0], par, s[i][1]], st.T, [-o[0], 0, -o[2]]); B.quad([q[i][0], par, q[i][1]], [s[i][0], par, s[i][1]], [s[n][0], par, s[n][1]], [q[n][0], par, q[n][1]], st.T, [0, 1, 0]); } } });
      cap(B, ins, top, roof); solid(rings, foot, top);
    }
    if (known) town.detail(kit, b, segs, { top, par: top + (rise > .6 && rings.length === 1 ? 0 : a > 90 ? .8 : .2), rise: rise > .6 && rings.length === 1 ? rise : 0, box, flat: !(rise > .6 && rings.length === 1) });
    for (const p of rec.parts) { // measured setbacks
      const q = rect(p), y = base + p[6], big = p[4] * p[5] > 90, S = big ? st : { ...st, win: 5 }; for (let i = 0; i < 4; i++) B.wall(q[i], q[(i + 1) % 4], top - .2, y + .5, base, S); cap(B, [q], y + .5, roof); solid([q], top - .5, y + .5);
    }
  }
  const near = (x, z) => ({ B: chunk(x, z), R: Rl, THREE, hex, cap, rect, inset, outward, obb, hipRoof, solid, extras, H, area, norm }); STRUCTURES(near); GROUNDS(near); softball(near); courts(near); fountain(near); KEEPSAKES(near);
  const m = facadeMaterial(), group = new THREE.Group(); { const q = Rl.mesh(m); q.frustumCulled = false; group.add(q); } let tris = 0; for (const B of chunks.values()) { const q = B.mesh(m); tris += B.P.length / 9; q.userData.cast = true; group.add(q); }
  const parts_ = town.finish(group);
  // Troy beyond the campus: plain boxes with soft roofs, one draw call
  const F = new Batch(), RF = ['#8b8078', '#7a6a5e', '#777c80', '#927a66'].map(hex), WC = ['#a5624c', '#96574a', '#c0b196', '#b59a7c', '#d1c5ab', '#8d5145'].map(hex);
  for (const f of world.fb) { const r = toPts(f.slice(1), 1); let g = 1e9, s = 0; F.home = .25 + hash('' + f[1] + f[2]) * .19; for (const p of r) { const y = H.at(p[0], p[1]); g = Math.min(g, y); s += y; } s /= r.length; const j = hash(r[0][0] + '' + r[0][1]), st = { fh: 3.4, ww: 1.5, gap: 1.9, win: 0, W: WC[j * 6 | 0], T: [226, 216, 198], G: [109, 122, 132] }; for (let i = 0; i < r.length; i++) F.wall(r[i], r[(i + 1) % r.length], g - 1, s + f[0], s, st); if (f[0] < 11 && r.length < 7) hipRoof(F, r, s + f[0], 2.6, RF[j * 40 % 4 | 0], .3, st.T); else cap(F, [r], s + f[0], RF[j * 40 % 4 | 0]); }
  const far = F.mesh(m); far.userData.far = true; group.add(far); tris += F.P.length / 9;
  return { group, town: parts_, material: m, grid, solids, records, extras, stats: { buildings: records.length, chunks: chunks.size, tris, far: world.fb.length } };
}

function facadeMaterial() {
  return mat({ side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `${SRGB} attribute vec4 aF, aS, aT, aX; attribute vec3 aG; varying vec3 vW, vN, vC, vT, vG; varying vec4 vF, vS, vX; varying float vK;
      void main() { vX = aX; vW = position; vN = normal; vC = lin(color); vT = lin(aT.rgb); vG = lin(aG); vK = floor(aT.a * 255. / 16. + .5); vF = aF; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${LIGHT}${FOG} uniform vec3 uSkyTop, uSkyMid; uniform vec2 uWin; varying vec3 vW, vN, vC, vT, vG; varying vec4 vF, vS, vX; varying float vK;
      float box(vec2 q, vec2 h, float f) { vec2 d = abs(q) - h; return 1. - smoothstep(-f, f, max(d.x, d.y)); }
      void main() {
        vec3 n = normalize(vN), col = vC, V = normalize(cameraPosition - vW); float u = vF.x, v = vF.y, top = vF.z, kind = vF.w; vec3 emit = vec3(0.); float gl = 0., day = mix(.16, 1., uDay);
        vec2 wp = vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y) * .06; col *= .93 + .14 * texture2D(uNoise, wp).r;   // hand-painted unevenness
        float bits = floor(vX.x + .5), pat = mod(bits, 16.), fg = floor(bits / 16.), plain = mod(fg, 2.), key = mod(floor(fg / 2.), 2.), frame = mod(floor(fg / 4.), 2.), bare = floor(fg / 8.);
        if (kind > 2.5) { // railings, pickets, mesh: cut out by coverage so they stay soft at a distance
          float f = fwidth(u) + fwidth(v), px = abs(fract(u / vS.x + .5) - .5) * vS.x, c = max(1. - smoothstep(.035, .035 + f, px), 1. - smoothstep(.03, .03 + f, abs(v - top + .03)));
          if (vS.y < .5) c = max(c, 1. - smoothstep(.022, .022 + f, abs(v - top * .52)));
          else if (vS.y < 1.5) c = max(max(c, 1. - smoothstep(.022, .022 + f, abs(v - .12))), mix(1. - smoothstep(.012, .02, abs(fract(u / .13) - .5) * .13), .17, smoothstep(.02, .07, f)));
          else if (vS.y < 2.5) c = max(max(c, 1. - smoothstep(.02, .02 + f, abs(fract(v / .8) - .5) * .8)), .16);
          else if (vS.y < 3.5) { vec2 w = abs(fract(vec2(u + v, u - v) / .085) - .5) * .085; c = max(max(c, 1. - smoothstep(.02, .02 + f, abs(v - .06))), mix(1. - smoothstep(.003, .006, min(w.x, w.y)), .15, smoothstep(.006, .03, f))); }   // chain link: diamonds close to, a faint veil further off
          else { vec2 w = abs(fract(vec2(u / .07, v / .1)) - .5) * vec2(.07, .1), e = .5 * vec2(.07, .1) - w; c = max(max(c, 1. - smoothstep(.03, .03 + f, abs(v - .04))), mix(1. - smoothstep(.009, .014, min(e.x, e.y)), .55, smoothstep(.02, .06, f))); }   // orange safety mesh: wide plastic strands
          if (c < fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) + .02) discard; kind = 0.; }
        float lx = dot(vW.xz, normalize(vec2(n.z, -n.x) + 1e-5));
        if (n.y > .5 && pat > 7.5 && pat < 8.5) { vec2 b = mat2(.75, -.66, .66, .75) * vW.xz / vec2(.24, .12); float r = floor(b.y); b.x += .5 * mod(r, 2.); float d = 1. - smoothstep(.12, .5, max(fwidth(b.x), fwidth(b.y))); vec2 e = abs(fract(b) - .5); float id = textureLod(uNoise, vec2(floor(b.x) * .0173 + r * .0071, r * .0239), 0.).a; col = mix(col, mix(col * vec3(.84, .70, .66), col * vec3(1.12, 1.08, .98), id), d * .75); col = mix(col, vec3(.36, .29, .23), max(smoothstep(.455, .485, e.x), smoothstep(.41, .47, e.y)) * .32 * d); }
        if (abs(n.y) < .5) {
          if (pat < .5 || pat > 1.5 && pat < 2.5) { vec2 b = vec2(lx / .25, vW.y / .088); float r = floor(b.y); b.x += .5 * mod(r, 2.); float d = 1. - smoothstep(.10, .42, fwidth(b.y)); vec2 e = abs(fract(b) - .5); float id = textureLod(uNoise, vec2(floor(b.x) * .0173 + r * .0071, r * .0239), 0.).a, mo = max(smoothstep(.44, .48, e.x), smoothstep(.36, .46, e.y)); col *= mix(1., .84 + .30 * id, d * .8); col = mix(col, vec3(.55, .47, .40), mo * .34 * d); }
          if (pat > .5 && pat < 1.5 || pat > 8.5 && pat < 9.5) { vec2 sz = pat > 8. ? vec2(.40, .15) : vec2(.86, .46); float row = floor(vW.y / sz.y), px = lx / sz.x + textureLod(uNoise, vec2(row * .37, .5), 0.).a; vec4 id = textureLod(uNoise, vec2(floor(px) * .137 + row * .0713, row * .193 + .01), 0.); float fs = max(fwidth(px), fwidth(vW.y / sz.y)); vec2 e = abs(vec2(fract(px), fract(vW.y / sz.y)) - .5); float j = smoothstep(.40, .47, max(e.x, e.y)) * (1. - smoothstep(.1, .5, fs)); col *= mix(.80 + .38 * id.a, 1., smoothstep(.25, .9, fs)); col = mix(col, col * vec3(1.16, .97, .80), step(.66, id.b) * .8); col = mix(col, col * vec3(.84, .93, 1.06), step(id.b, .34) * .8); col = mix(col, vec3(.62, .57, .48), j * .3); }
          else if (pat > 1.5 && pat < 2.5) { float q = vW.y / .46, f = fwidth(q); col *= 1. - .34 * mix(1. - smoothstep(.07, .07 + f, abs(fract(q) - .5)), .16, smoothstep(.2, .8, f)); }
          else if (pat > 2.5 && pat < 3.5) { col *= .93 + .12 * texture2D(uNoise, vec2(lx * .55, vW.y * .03)).b; float q = vW.y / 1.22, f = fwidth(q); col *= 1. - .16 * (1. - smoothstep(.012, .012 + f, abs(fract(q) - .5))) * (1. - smoothstep(.05, .3, f)); }
          else if (pat > 3.5 && pat < 4.5) { vec2 q = vec2(lx / 1.6, vW.y / 1.25), f = fwidth(q), e = 1. - smoothstep(vec2(.012), .012 + f, abs(fract(q) - .5)); col *= 1. - .18 * max(e.x, e.y) * (1. - smoothstep(.05, .3, max(f.x, f.y))); }
          else if (pat > 4.5 && pat < 5.5) { float q = vW.y / .17; col *= mix(1., .82 + .22 * smoothstep(0., .3, fract(q)), 1. - smoothstep(.2, .6, fwidth(q))); }
          else if (pat > 5.5 && pat < 6.5) { float q = lx / .42; col *= mix(1., .84 + .2 * smoothstep(.0, .25, abs(fract(q) - .5)), 1. - smoothstep(.2, .6, fwidth(q))); }
        } else if (n.y < .97 && n.y > 0.) { float q = vW.y / .22; col *= mix(1., .90 + .14 * smoothstep(0., .5, fract(q)), (1. - smoothstep(.2, .7, fwidth(q))) * .9); }
        if (kind > .5) {
          float f = max(fwidth(u), fwidth(v)) * .7 + 1e-4, det = 1. - smoothstep(.10, .55, f);
          col *= mix(.88, 1., smoothstep(0., 5., v));                                   // grounded: a little darker at the foot
          if (plain < .5) { col = mix(col, vT * .92, (1. - smoothstep(.8 - f, .8 + f, v)) * .75 * step(vK, 5.5));   // base course
          col = mix(col, vT, smoothstep(top - .8 - f, top - .8 + f, v) * (1. - step(top + .01, v))); }    // cornice
          if (kind < 1.5) {
            float fh = vS.x, ww = vS.y, bay = vS.z, fl = floor(v / fh), fy = v - fl * fh, bi = floor(u / bay), cx = (fract(u / bay) - .5) * bay, on = step(0., u) * step(u, vS.w) * step(plain > .5 ? .02 : .8, v) * step(v, plain > .5 ? top : top - .9), wh = vX.z > .5 ? fh * vX.z * .01 : fh * .56, yc = vX.z > .5 ? fy - fh * vX.w * .01 - wh * .5 : fy - fh * .53, pc = max(1., floor(vX.y / 16.)), pr = max(1., mod(vX.y, 16.)), home = step(1.22, kind), busy = fract((kind - 1.) * 4.) / .8; vec4 id = textureLod(uNoise, vec2(bi * .137 + .02 + busy * 3.7, fl * .211 + .03 + busy * 1.9), 0.);
            float g, tr = 0., mun = 0., mc = min(abs(fract((cx / ww + .5) * pc + .5) - .5) * ww / pc, abs(fract((yc / wh + .5) * pr + .5) - .5) * wh / pr), mg = vX.y > .5 ? 1. - smoothstep(.028, .028 + f, mc) : 0.;
            if (vK < .5) { g = box(vec2(cx, yc), vec2(ww, wh) * .5, f); tr = box(vec2(cx, yc - wh * .5 - .16), vec2(ww * .5 + .16, .17), f) + box(vec2(cx, yc + wh * .5 + .1), vec2(ww * .5 + .14, .1), f); mun = vX.y > .5 ? mg : box(vec2(cx, yc), vec2(.045, wh), f) + box(vec2(cx, yc), vec2(ww, .05), f); if (frame > .5) tr = box(vec2(cx, yc), vec2(ww * .5 + .2, wh * .5 + .24), f); if (key > .5) tr += box(vec2(cx, yc - wh * .5 - .22), vec2(.16, .3), f); tr *= 1. - bare; }
            else if (vK < 1.5) { g = box(vec2(0., yc), vec2(9., wh * (vX.z > .5 ? .5 : .46)), f); mun = 1. - box(vec2(cx, 0.), vec2(bay * .5 - .05, 9.), f); if (vX.y > .5) mun = max(mun, mg); }
            else if (vK < 2.5) { g = box(vec2(cx, 0.), vec2(ww * .5, 99.), f); float sp = step(fh * .62, fy); tr = 1. - smoothstep(.04, .10 + f, abs(abs(cx) - ww * .5)); mun = sp * .9; }
            else if (vK < 3.5) { g = 1.; mun = 1. - box(vec2(cx, fy - fh * .5), vec2(bay * .5 - .05, fh * .5 - .06), f); if (vX.y > .5) mun = max(mun, mg); }
            else { float r = ww * .5, hy = yc - (wh * .5 - r), a = box(vec2(cx, yc - (vK > 5.5 ? .25 : 0.)), vec2(r, wh * .5), f), arch = vK > 5.5 ? 1. - smoothstep(-f, f, length(vec2(abs(cx) + r * .9, max(hy, 0.))) - r * 1.9) : 1. - smoothstep(-f, f, length(vec2(cx, max(hy, 0.))) - r); 
              g = a * mix(1., arch, step(0., hy)); float o = box(vec2(cx, yc), vec2(r + .2, wh * .5 + .2), f) * (vK > 5.5 ? 1. - smoothstep(-f, f, length(vec2(abs(cx) + r * .9, max(hy, 0.))) - r * 1.9 - .22) : 1. - smoothstep(-f, f, length(vec2(cx, max(hy, 0.))) - r - .2)); tr = max(o - g, 0.); mun = vX.y > .5 ? mg : box(vec2(cx, yc), vec2(.045, wh), f); }
            g *= on; tr *= on; mun = clamp(mun, 0., 1.);
            vec3 R = reflect(-V, n); float fr = pow(1. - abs(dot(n, V)), 3.); vec3 skyc = mix(horizonColor(R), uSkyMid, smoothstep(0., .5, R.y));
            float sp = pow(max(dot(R, uSunDir), 0.), 24.); vec3 glass = mix(vG * .8 * day, skyc, .28 + .5 * fr) + uGlow * sp * .7;      // west windows catch the sunset
            float px = max(fwidth(u) / bay, fwidth(v) / fh), share = mix(uWin.x, uWin.y, home) * (.45 + 1.1 * busy), litw = mix(step(1. - share, id.a), share, smoothstep(.45, 1.1, px)) * (vK > 2.5 && vK < 3.5 ? .5 : 1.);   // who is still up; too small to tell apart, the windows melt into one glow
            vec3 lampc = mix(id.b < .5 ? vec3(1.10, .70, .36) : vec3(1.05, .82, .52), id.b < .5 ? vec3(1.02, .90, .68) : vec3(.86, .92, .90), (1. - home) * .75) * (.62 + .5 * id.g) * (.86 + .22 * smoothstep(-.5, .5, yc / wh)); if (home > .5 && id.a > .985) lampc = vec3(.50, .66, 1.);
            glass = mix(glass, vK > 1.5 && vK < 2.5 ? mix(vG, vT, .22) * .95 * day : vT * (vK < 3.5 && vK > 2.5 ? .55 : .95) * day, mun * det * .8); if (vK < 1.5) { float bl = step(.70, textureLod(uNoise, vec2(bi * .317 + .1, fl * .127 + .3 + lx * .0), 0.).b); glass = mix(glass, vT * .7 * day, bl * .45); lampc *= 1. - .35 * bl; }   // some blinds are down
            vec3 near = mix(mix(col, vT, clamp(tr, 0., 1.)), glass, g); float cov = vK < .5 || vK > 3.5 ? ww * wh / fh / bay : vK < 1.5 ? wh / fh * .95 : vK < 2.5 ? ww * .8 / bay : .95; vec3 farc = mix(col, glass, cov * on);
            vec3 mixed = mix(farc, near, det); gl = mix(cov * on, g, det); col = mixed; emit = vec3(lampc) * litw * gl * (1. - mun * det * .75);
          }
        }
        float sh = shadowAt(vW, n); vec3 c = light(col, n, sh); c = mix(c, col * mix(.85, 1.02, mix(1., sh, uKey)), gl * .75); { float e = clamp(max(emit.r, emit.b), 0., 1.); c = c * (1. - e * .8) + emit; } ${OUT('fog(c, vW)')}
      }` });
}
