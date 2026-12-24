// carmodel.js: what the cars look like: shapes, paint and light. Where they stand and drive is up to cars.js.
// Everything is described for the +z half and mirrored. The body is one grid of cross-sections along x, the cabin a second one on top of it.
import * as THREE from 'three';
import { LIGHT, FOG, OUT, SRGB, mat } from './look.js';
const rgb = h => { const c = parseInt(h.slice(1), 16); return [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; };
// white, pearl, silver, mid grey, graphite; near-black blue, deep blue, muted red, forest green, sand. Repeats make a colour commoner
const WH = '#dfded8', PE = '#d6d3ca', SI = '#adb1b4', MG = '#7f848a', GR = '#4b4f55';
export const PAINT = [WH, WH, WH, PE, PE, SI, SI, SI, MG, MG, MG, GR, GR, '#2b3348', '#3f5f86', '#3f5f86', '#96474a', '#96474a', '#506650', '#b5a78c'].map(rgb);
// slots: 0 paint, 1 glass, 2 rubber and trim, 3 head lamp, 4 tail lamp, 5 wheel, 6 number plate, 7 wheel seen from afar (spokes and gaps averaged)
// b: [tail, sill], [nose, sill], [nose, lamp height]. c: cabin foot front x, foot back x, top front x, top back x, foot y, top y. w: half width
// r: wheel radius, ax: axle x. st: stations [x, width 0..1, sill y, shoulder y, top y, bed floor y]; lo: the ones kept from a distance
// post: door posts x, doors: seam x, the first one behind the front wheel
export const KINDS = [
  { b: [[-2.35, .3], [2.35, .3], [2.35, .68]], c: [1.07, -1.68, .1, -.85, .9, 1.45], w: .91, r: .33, ax: 1.34, post: [-.36], doors: [.92, -.36, -1.3],
    st: [[-2.32, .74, .34, .76, .87], [-2.27, .85, .27, .84, .94], [-2.12, .93, .22, .87, .98], [-1.75, .99, .2, .87, .98], [-1.34, 1, .2, .85, .965], [-.75, 1, .2, .83, .945], [-.1, 1, .2, .82, .93], [.55, 1, .2, .81, .93], [1.05, 1, .2, .80, .93], [1.34, 1, .2, .80, .91], [1.8, .98, .2, .76, .85], [2.12, .93, .22, .73, .81], [2.26, .86, .25, .70, .77], [2.32, .75, .30, .65, .72]], lo: [0, 2, 4, 6, 9, 11, 13] },
  { b: [[-2.325, .36], [2.325, .36], [2.325, .82]], c: [1.2, -2.2, .28, -1.93, 1.04, 1.68], w: .94, r: .36, ax: 1.32, post: [-.22, -1.34], doors: [.86, -.22, -1.2],
    st: [[-2.295, .80, .38, .96, 1.03], [-2.25, .89, .31, 1.01, 1.07], [-2.12, .95, .25, 1.02, 1.09], [-1.75, 1, .23, 1.0, 1.09], [-1.32, 1, .23, .99, 1.08], [-.7, 1, .23, .97, 1.075], [0, 1, .23, .96, 1.07], [.65, 1, .23, .955, 1.07], [1.12, 1, .23, .95, 1.07], [1.32, 1, .23, .95, 1.055], [1.8, .98, .23, .91, 1.0], [2.1, .94, .25, .88, .96], [2.23, .88, .29, .85, .93], [2.295, .78, .34, .79, .87]], lo: [0, 2, 4, 6, 9, 11, 13] },
  { b: [[-2.7, .42], [2.7, .42], [2.7, .85]], c: [1.36, -.5, .6, -.42, 1.12, 1.85], w: .975, r: .39, ax: 1.6, post: [.12], doors: [1.05, .12, -.42],
    st: [[-2.67, .91, .46, 1.05, 1.13], [-2.62, .96, .36, 1.07, 1.15], [-2.54, .98, .32, 1.07, 1.15], [-2.54, .98, .32, 1.07, 1.15, .8], [-1.6, 1, .3, 1.06, 1.15, .8], [-.52, 1, .28, 1.05, 1.15, .8], [-.52, 1, .28, 1.05, 1.15], [.4, 1, .28, 1.04, 1.15], [1.3, 1, .28, 1.03, 1.16], [1.6, 1, .28, 1.02, 1.14], [2.15, .99, .28, .99, 1.09], [2.48, .95, .3, .93, 1.02], [2.61, .89, .34, .87, .96], [2.67, .80, .42, .80, .88]], lo: [0, 2, 3, 5, 6, 11, 13] },
  { b: [[-2.05, .3], [2.05, .3], [2.05, .68]], c: [.98, -1.97, .02, -1.45, .93, 1.48], w: .89, r: .33, ax: 1.19, post: [-.42], doors: [.75, -.42, -1.15],
    st: [[-2.02, .78, .38, .87, .95], [-1.97, .87, .29, .91, .99], [-1.83, .94, .23, .92, 1.0], [-1.52, .99, .2, .91, .995], [-1.19, 1, .2, .89, .98], [-.65, 1, .2, .86, .96], [-.05, 1, .2, .84, .95], [.5, 1, .2, .83, .945], [.95, 1, .2, .83, .945], [1.19, 1, .2, .82, .92], [1.55, .98, .2, .78, .86], [1.83, .93, .22, .75, .82], [1.96, .87, .26, .71, .77], [2.02, .76, .31, .66, .72]], lo: [0, 2, 4, 6, 9, 11, 13] } ];
export const MIX = [.34, .70, .80, 1];   // how common each kind is, added up
const mix = (a, b, t) => a + (b - a) * t;
// one half cross-section, [z, y] from the middle under the car, out to the sill, up the side and back in over the top (or down into a pickup's bed)
const section = ([, f, s, h, t, bed], w) => { const a = f * w; return [[0, s - .05], [a * .915, s], [a * .965, s + .11], [a, mix(s, h, .68)], [a * .955, h],
  ...(bed ? [[a * .925, t], [a * .845, t], [a * .835, bed], [0, bed]] : [[a * .885, mix(h, t, .72)], [a * .74, t - .012], [a * .45, t], [0, t + .012]])]; };
// one car, four wheels on y = 0, nose toward +x. lod 0: close by, lod 1: from a distance. The game asks for every kind at both
export function carGeo(k, lod) {
  const far = !!lod, { c, w, r: R, ax, st, lo, post, doors } = KINDS[k], [f0, r0, f1, r1, y0, y1] = c, T = [];
  const tri = (a, b, d, s, g = s) => T.push([a, b, d, s, g]), quad = (a, b, d, e, s, g) => { tri(a, b, d, s, g); tri(a, d, e, s, g); };
  const fan = (o, ring, s, g) => { for (let i = 1; i < ring.length; i++) tri(o, ring[i - 1], ring[i], s, g); };

  // ---- body
  const S = far ? lo.map(i => st[i]) : st, bed = st.some(q => q[5]), J = !far ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : bed ? [0, 1, 2, 4, 5, 7, 8] : [0, 1, 2, 4, 6, 8];
  const rows = S.map(q => { const p = section(q, w); return J.map(j => [q[0], p[j][1], p[j][0]]); }), slot = (j, b) => j < 2 || (b && j > 5) ? 2 : 0;
  for (let i = 0; i + 1 < S.length; i++) for (let n = 0; n + 1 < J.length; n++) { const j = J[n + 1] - 1, b = S[i][5] && S[i + 1][5], wall = S[i][0] === S[i + 1][0];
    quad(rows[i][n], rows[i + 1][n], rows[i + 1][n + 1], rows[i][n + 1], slot(j, b), wall ? 'w' + i : j < 1 ? 'u' : b && j > 5 ? 'w' + j : j < 4 ? 'side' : 'top'); }
  const nose = st.at(-1), tail = st[0];   // closed, gently pointed ends
  for (const [q, d, row] of [[nose, 1, rows.at(-1)], [tail, -1, rows[0]]]) { const mid = row.map(p => [q[0] + d * .03, p[1], 0]); for (let n = 0; n + 1 < J.length; n++) { const j = J[n + 1] - 1, a = row[n], b = row[n + 1], u = mid[n], v = mid[n + 1], g = j < 4 ? 'side' : 'top';
    if (d > 0) quad(u, v, b, a, slot(j), g); else quad(u, a, b, v, slot(j), g); } }

  // ---- cabin: a top skin (windscreen, roof, rear glass) and a side with the windows. zc: half width, narrowing upward
  const zc = y => w * .87 - (y - y0) * .2, xm = (f1 + r1) / 2, eave = x => y1 - .05 - .03 * ((x - xm) / (f1 - xm)) ** 2;
  const front = [f1 - .09, ...post.flatMap(x => [x + .045, x - .045]), r1 + .11], U = far ? [0, .88, 1] : [0, .45, .88, 1];
  const slope = (x0, x1, t, bulge, glass) => ({ x: mix(x0, x1, t), y: mix(y0, eave(x1), t), bulge, crown: mix(.015, .05, t), glass });
  const roof = (far ? [xm] : front).map(x => ({ x, y: eave(x), bulge: 0, crown: .05 }));
  const ribs = [slope(f0, f1, 0, .07), slope(f0, f1, .07, .068, 1), slope(f0, f1, .9, .035), slope(f0, f1, 1, .02), ...roof,
    slope(r0, r1, 1, -.015), slope(r0, r1, .9, -.025, 1), slope(r0, r1, .12, -.045), slope(r0, r1, 0, -.05)]
    .map(q => ({ glass: q.glass, p: U.map(u => [q.x + q.bulge * (1 - u * u), q.y + q.crown * (1 - u * u), u * zc(q.y)]) }));
  for (let i = 0; i + 1 < ribs.length; i++) for (let j = 0; j + 1 < U.length; j++) { const a = ribs[i].p, b = ribs[i + 1].p; quad(a[j], b[j], b[j + 1], a[j + 1], ribs[i].glass && U[j + 1] < .9 ? 1 : 0, 'cab'); }
  const foot = [f0, f0 - .13, ...post.flatMap(x => [x + .045, x - .045]), r0 + .17, r0], head = [f1, ...front, r1];
  const levels = far ? [.07, .88, 1] : [0, .09, .87, 1], pane = far ? 0 : 1;
  const side = levels.map(t => foot.map((x, i) => { const y = mix(y0, eave(head[i]), t); return [mix(x, head[i], t), y, zc(y)]; }));
  for (let i = 0; i + 1 < foot.length; i++) for (let j = 0; j + 1 < levels.length; j++) quad(side[j][i], side[j + 1][i], side[j + 1][i + 1], side[j][i + 1], j === pane && i % 2 === 1 ? 1 : 0, 'flank');

  // ---- wheels, set into dark arches
  const zo = w + .035, n = far ? 8 : 14, AR = R + .032;
  for (const x of [-ax, ax]) {
    const at = (i, r, z) => { const a = i / n * 2 * Math.PI; return [x + Math.cos(a) * r, R + Math.sin(a) * r, z]; }, ring = (r, z) => Array.from({ length: n + 1 }, (_, i) => at(i, r, z));
    const band = (A, B, s, g) => { for (let i = 0; i < n; i++) quad(A[i], B[i], B[i + 1], A[i + 1], s, g); };
    const sill = (x < 0 ? st[4] : st[9])[2], a0 = Math.asin((sill - R) / AR), m = far ? 4 : 10;
    fan([x, R, w + .006], Array.from({ length: m + 1 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / m; return [x + Math.cos(a) * AR, R + Math.sin(a) * AR, w + .006]; }), 2, 'arch');
    if (far) { band(ring(R, zo - .02), ring(R, w - .2), 2, 'tread' + x); fan([x, R, zo - .02], ring(R, zo - .02), 2, 'face'); fan([x, R, zo - .01], ring(R * .65, zo - .01), 7, 'face'); continue; }
    band(ring(R, zo - .035), ring(R, w - .19), 2, 'tyre' + x); band(ring(R * .9, zo), ring(R, zo - .035), 2, 'tyre' + x); band(ring(R * .71, zo), ring(R * .9, zo), 2, 'tyre' + x);
    band(ring(R * .62, zo - .01), ring(R * .71, zo), 5, 'rim'); fan([x, R, zo - .022], ring(R * .62, zo - .022), 2, 'dish');
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 1.5708, p = (b, r) => [x + Math.cos(a + b) * r, R + Math.sin(a + b) * r, zo - .012]; quad(p(-.9, R * .14), p(-.17, R * .65), p(.17, R * .65), p(.9, R * .14), 5, 'rim'); tri([x, R, zo - .012], p(-.9, R * .14), p(.9, R * .14), 5, 'rim'); }
  }

  // ---- lamps that wrap the corner: a strip from the end face round onto the flank
  for (const [s, d, q0, q1, q2] of [[3, 1, nose, st.at(-2), st.at(-3)], [4, -1, tail, st[1], st[2]]]) {
    const half = q => q[1] * w, path = [[q0[0] + d * .032, half(q0) * .56, q0[3]], [q0[0] + d * .012, half(q0) * .995 + .008, q0[3]], [q1[0], half(q1) + .006, q1[3]], [mix(q1[0], q2[0], .6), mix(half(q1), half(q2), .6) + .006, mix(q1[3], q2[3], .6)]];
    const P = (i, dy) => [path[i][0], path[i][2] - dy, path[i][1]], tall = i => i > 2 ? .05 : s > 3 && k === 1 ? .2 : .085;
    for (let i = far ? 1 : 0; i < 3; i += far ? 2 : 1) { const e = far ? 3 : i + 1, a = P(i, tall(i)), b = P(e, tall(e)), u = P(e, .004), v = P(i, .004); if (d > 0) quad(b, a, v, u, s); else quad(a, b, u, v, s); }
    if (far) { const a = P(0, tall(0)), v = P(0, .004), b = P(1, tall(1)), u = P(1, .004); if (d > 0) quad(b, a, v, u, s); else quad(a, b, u, v, s); }
  }

  // a flat piece on an end face (facing d along x), from the middle out to z
  const end = (x, d, z, ya, yb, s) => d > 0 ? quad([x, ya, z], [x, ya, 0], [x, yb, 0], [x, yb, z], s) : quad([x, ya, 0], [x, ya, z], [x, yb, z], [x, yb, 0], s);
  end(nose[0] + .034, 1, nose[1] * w * .46, nose[3] - .12, nose[3] - .012, 2);
  if (!far) {
    end(nose[0] + .036, 1, .15, nose[2] + .07, nose[2] + .16, 6);
    end(tail[0] - .034, -1, .17, tail[3] - .29, tail[3] - .16, 6);
    const back = (z0, z1, ya, yb) => { const h = tail[1] * w, P = (z, y) => [tail[0] - .03 * (1 - z / h) - .005, y, z]; quad(P(z0, ya), P(z1, ya), P(z1, yb), P(z0, yb), 2); };   // the line above the bumper
    const by = tail[2] + (tail[3] - tail[2]) * .3; back(0, tail[1] * w * .93, by, by + .013);
    // door seams and handles, lying on the flank
    const flank = (x, y) => { let i = 0; while (i < st.length - 2 && st[i + 1][0] < x) i++; const a = st[i], b = st[i + 1], t = (x - a[0]) / (b[0] - a[0] || 1), p = section(a.map((v, j) => mix(v, b[j], t)), w).slice(1, 5); let j = 0; while (j < 2 && p[j + 1][1] < y) j++; return mix(p[j][0], p[j + 1][0], (y - p[j][1]) / (p[j + 1][1] - p[j][1])) + .007; };
    const patch = (x0, x1, ya, yb, s) => quad([x0, ya, flank(x0, ya)], [x1, ya, flank(x1, ya)], [x1, yb, flank(x1, yb)], [x0, yb, flank(x0, yb)], s);
    const shoulderAt = x => { let i = 0; while (i < st.length - 2 && st[i + 1][0] < x) i++; return mix(st[i][3], st[i + 1][3], (x - st[i][0]) / (st[i + 1][0] - st[i][0] || 1)) - .012; };
    doors.forEach((x, i) => { const off = Math.abs(Math.abs(x) - ax), top = shoulderAt(x), low = Math.max(.34, off < AR ? R + Math.sqrt(AR * AR - off * off) + .03 : 0), half = mix(low, top, .55);   // seams stop above the arches
      patch(x - .006, x + .006, low, half, 2); patch(x - .006, x + .006, half, top, 2); if (i) patch(x + .08, x + .23, top - .1, top - .065, 2); });
    // mirrors
    const mx = f0 - .2, my = y0 + .02, m0 = w * .84, m1 = w + .1, V = (x, y, z) => [mx + x * .11, my + y * .11, z ? m1 : m0 + .02 * x];
    quad(V(1, 0, 1), V(1, 0, 0), V(1, 1, 0), V(1, 1, 1), 0, 'm1'); quad(V(0, 0, 0), V(0, 0, 1), V(0, 1, 1), V(0, 1, 0), 2, 'm2'); quad(V(0, 1, 1), V(1, 1, 1), V(1, 1, 0), V(0, 1, 0), 0, 'm3'); quad(V(0, 0, 0), V(1, 0, 0), V(1, 0, 1), V(0, 0, 1), 0, 'm4'); quad(V(0, 0, 1), V(1, 0, 1), V(1, 1, 1), V(0, 1, 1), 0, 'm5');
  }

  // ---- mirror, weld, and smooth the normals inside each group (a new group makes a crease)
  const P = [], N = [], A = [], I = [], seen = new Map(), sums = new Map(), of = [];
  const vert = (p, s, g) => { const key = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)},${g}`; let v = seen.get(key + s); if (v === undefined) { seen.set(key + s, v = A.length); P.push(...p); A.push(s); let n = sums.get(key); if (!n) sums.set(key, n = [0, 0, 0]); of.push(n); } return v; };
  const flip = p => [p[0], p[1], -p[2]];
  for (const [a, b, d, s, g] of T) for (const t of [[a, b, d], [flip(a), flip(d), flip(b)]]) { const [p, q, o] = t, u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [o[0] - p[0], o[1] - p[1], o[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...n) < 1e-7) continue; for (const x of t) { const i = vert(x, s, g); I.push(i); for (let j = 0; j < 3; j++) of[i][j] += n[j]; } }
  for (const n of of) { const L = Math.hypot(...n) || 1; N.push(n[0] / L, n[1] / L, n[2] / L); }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 1)); g.instanceCount = 0; return g;
}
// iP: x, y, z, heading. iC: paint, roof height factor. iT: rise along, rise across, lamps, brakes. vC.a: 0 paint, .3 matte, 1 glass, 2+ head lamp, 4+ tail lamp
const V = `${SRGB} attribute float aS; attribute vec4 iP, iC, iT; varying vec3 vW, vN; varying vec4 vC; uniform float uFar;
  void main() { vec3 p = position; p.y *= iC.w; float d = distance(iP.xyz, cameraPosition); p *= 1. - smoothstep(uFar * .9, uFar, d); p.y += p.x * iT.x + p.z * iT.y; float c = cos(iP.w), s = sin(iP.w); vW = iP.xyz + vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); vN = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
    vC = aS < .5 ? vec4(lin(iC.rgb) * mix(.74, 1., smoothstep(.2, .85, position.y)), 0.) : aS < 1.5 ? vec4(.045, .065, .088, 1.) : aS < 2.5 ? vec4(.024, .025, .029, .3) : aS < 3.5 ? vec4(.72, .72, .68, 2. + iT.z) : aS < 4.5 ? vec4(.36, .032, .03, 4. + max(iT.z * .45, iT.w)) : aS < 5.5 ? vec4(.47, .49, .51, .3) : aS < 6.5 ? vec4(.62, .62, .58, .3) : vec4(.23, .245, .26, .3); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
// paint mirrors the sky a little, more at grazing angles, with a soft band of light where the side turns over at the shoulder
const Fr = `${LIGHT}${FOG} uniform vec3 uSkyMid; varying vec3 vW, vN; varying vec4 vC; void main() { vec3 n = normalize(vN), V = normalize(cameraPosition - vW); float sh = shadowAt(vW, n), fr = pow(1. - max(dot(n, V), 0.), 3.); vec3 c = light(vC.rgb, n, sh);
    if (vC.a > .5 && vC.a < 1.5) c = mix(c, uSkyMid * .7, .06 + .45 * fr + .34 * smoothstep(-.05, .75, reflect(-V, n).y)); else if (vC.a > .2 && vC.a < .5) c = mix(c, uSkyMid * .6, .1 * fr);
    else { float band = smoothstep(.12, .42, n.y) * (1. - smoothstep(.48, .85, n.y)); c = mix(c, uSkyMid * .9, .045 + .24 * fr + .11 * band); c += uGlow * vC.rgb * .3 * fr * sh; }
    if (vC.a > 3.9) c += vec3(1.1, .10, .06) * (vC.a - 4.); else if (vC.a > 1.9) c += vec3(1.5, 1.28, .9) * (vC.a - 2.); ${OUT('fog(c, vW)')} }`;
// the paint, and the plain material for the shadow pass. uFar is the range in metres
export function carMaterial() { const uniforms = { uFar: { value: 300 } }; return { far: uniforms.uFar, paint: mat({ uniforms, vertexShader: V, fragmentShader: Fr }), depth: mat({ uniforms, vertexShader: V, fragmentShader: `precision highp float; varying vec3 vW, vN; varying vec4 vC; void main() { gl_FragColor = vec4(1.); }` }) }; }
