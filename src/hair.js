// hair.js: the player's hair: its styles, and how it trails behind the head. A scalp shell under tapered locks, drawn at real size for the
// egg SKULL (shape.js), skinned to bone 2. A lock's h is how far it sways (0 root, 1 free tip) and its own phase. Face toward -z, angle a
// goes round the head from the forehead (0) to the right ear (+) to the nape (PI).
import * as THREE from 'three';
import { SKULL, SLOT, finish, put } from './shape.js';
export const STYLES = ['Textured crop', 'Messy', 'Curly', 'Long waves', 'Ponytail', 'Space buns', 'Braids', 'Locs', 'Afro', 'Buzzed'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), { y: CY, z: CZ, rx: RX, ry: RY, rz: RZ } = SKULL, HAT = 1.70, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const LINE = [[0, 1.737], [.5, 1.741], [.85, 1.724], [1.1, 1.685], [1.25, 1.628], [1.38, 1.632], [1.5, 1.669], [1.8, 1.668], [2.05, 1.615], [2.4, 1.575], [3.1416, 1.562]];   // the hairline: angle, height
const line = a => { a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let i = 1; while (i < LINE.length - 1 && LINE[i][0] < a) i++; const [p, u] = LINE[i - 1], [q, v] = LINE[i]; return u + (v - u) * clamp((a - p) / (q - p), 0, 1); };
// the point on the skull at angle a and height y, lifted by `up` (the egg narrows toward the jaw, as the head does)
function on(a, y, up = 0) { const s = clamp((y - CY) / RY, -.995, 1), q = Math.sqrt(1 - s * s), d = Math.max(0, -s), c = -Math.cos(a) * q, x = Math.sin(a) * q * RX * (1 - .22 * d * d), z = c * RZ * (1 - .118 * d) - (c < 0 ? .0088 * d : 0); const n = V(x / RX ** 2, (y - CY) / RY ** 2, z / RZ ** 2).normalize(); return V(x, CY + s * RY, CZ + z).addScaledVector(n, up); }
const unit = p => V(p.x / RX, (p.y - CY) / RY, (p.z - CZ) / RZ).normalize(), surf = (p, up) => { const d = unit(p); return on(Math.atan2(d.x, -d.z), CY + d.y * RY, up); };

export function hair(out, o) {
  const s = o.hairStyle, capped = o.hat !== 'None', id = STYLES.indexOf(s); let seed = 977 + id * 7919; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, sd = (a, b) => a + (b - a) * rnd();
  const back = o.top === 'Hoodie' ? .236 : o.bag === 'Backpack' ? .228 : .152;   // how far behind long hair has to hang to lie on what is worn
  const grey = v => '#' + Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0').repeat(3);
  // a lock: a flattened tube along a curve, narrow at the root, full a third of the way, a point at the tip, its flat side facing out from the skull
  function lock(pts, width, q = {}) {
    const curve = new THREE.CatmullRomCurve3(pts), R = q.rings || 6, S = q.sides || 6, sway = q.sway ?? 1, sway0 = q.sway0 || 0, thick = q.thick || .4, phase = rnd(), tint = sd(.88, 1) * (q.tint || 1), P = [], I = [], W = [], F = [], H = [], C = [];
    let t0 = 0; if (capped) { for (let i = 20; i >= 0; i--) if (curve.getPoint(i / 20).y > HAT) { t0 = i / 20 + .02; break; } if (t0 > .7) return; }
    const at = t => { const p = curve.getPoint(Math.min(1, t0 + (1 - t0) * t)); if (capped && p.y > 1.64) { const d = V(p.x / RX, (p.y - CY) / RY, (p.z - CZ) / RZ), l = d.length(); if (l > 1.09) p.set(d.x * 1.09 / l * RX, CY + d.y * 1.09 / l * RY, CZ + d.z * 1.09 / l * RZ); } return p; };
    const vert = (p, u) => { P.push(p.x, p.y, p.z); W.push(2, 2, 0); F.push(0); const v = t0 + (1 - t0) * u; H.push(sway0 + (sway - sway0) * v, phase); C.push(.84 + .16 * Math.min(1, v * 2.2)); };
    const N = V(0, 0, 0), B = V(0, 0, 0), T = V(0, 0, 0);
    for (let i = 0; i < R; i++) { const u = i / (q.blunt ? R - 1 : R), p = at(u); T.subVectors(at(Math.min(1, u + .04)), at(Math.max(0, u - .04))).normalize(); N.set(p.x / RX ** 2, Math.max(0, p.y - CY) / RY ** 2, (p.z - CZ) / RZ ** 2).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      const w = width / 2 * (q.blunt ? (i ? (i === R - 1 ? .8 : 1) : .8) : u < 1 / 3 ? .6 + .4 * ease(u * 3) : 1 - ((u - 1 / 3) * 1.5) ** 2 * (q.tip || .92));
      for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2; vert(p.clone().addScaledVector(B, Math.cos(a) * w).addScaledVector(N, Math.sin(a) * w * thick), u); } }
    const end = at(1); if (q.blunt) end.addScaledVector(T, width * .3); vert(end, 1);
    for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; if (i === R - 1) I.push(a, R * S, b); else I.push(a, a + S, b, b, a + S, b + S); }
    finish(out, P, I, W, F, SLOT.hair, grey(tint), H); const col = out[out.length - 1].attributes.color; C.forEach((k, i) => col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k));
  }
  // a grid of points, each row below the one before and going round with a: the shell and the sheet under long hair
  function sheet(cols, rows, point, sway, tint, closed) {
    const P = [], I = [], W = [], F = [], H = [], n = closed ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const p = point(i / cols, j / rows); P.push(p.x, p.y, p.z); W.push(2, 2, 0); F.push(0); H.push(sway(j / rows), (i % 5) * .13); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * n + i, b = j * n + (i + 1) % n, flat = (u, v) => Math.abs(P[u * 3 + 1] - P[v * 3 + 1]) < 1e-6 && Math.abs(P[u * 3] - P[v * 3]) < 1e-6; if (flat(a, a + n) && flat(b, b + n)) continue; I.push(a, b, a + n, b, b + n, a + n); }
    finish(out, P, I, W, F, SLOT.hair, grey(tint), H);
  }
  // the fitted shell from the crown (or the hat line) down to the hairline; lift(a, y) metres off the skull, thinning to nothing at the edge
  function scalp(lift = () => .006, tint = .9, cols = 30, rows = 8, sway = 0) {
    const top = capped ? Math.acos((HAT - CY) / RY) : .02;
    sheet(cols, rows, (u, v) => { const a = u * Math.PI * 2, low = Math.acos(clamp((line(a) - CY) / RY, -1, 1)), th = top + (Math.max(low, top) - top) * v, y = CY + Math.cos(th) * RY; let l = lift(a, y); if (capped) l = Math.min(l, .012 + (HAT - y) * .5); return on(a, y, v === 1 ? .0012 : v === 0 ? l * .9 : l); }, v => v * (1 - v) * 4 * sway, tint, true);
  }
  // roots spread evenly over the hair-bearing part of the head (n: over the whole egg)
  const roots = (n, margin = .008) => { const r = []; for (let i = 0; i < n; i++) { const vy = 1 - (i + .5) / n * 1.62, az = i * 2.39996, a = Math.atan2(Math.sin(az), Math.cos(az)), y = CY + vy * RY; if (y > line(a) + margin) r.push({ a, y, vy, p: on(a, y) }); } return r; };
  const tie = (p, r, dir, tube = .009) => { if (capped && p.y > HAT - .02) return; put(out, new THREE.TorusGeometry(r, tube, 6, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize())).translate(p.x, p.y, p.z), 2, SLOT.trim); };
  // hair combed back from the hairline and the crown to where it is tied
  const pulled = (to, a0, a1, n, width = .042, crown = []) => { const from = []; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n; from.push(on(a, line(a) + .006, .002)); } for (const p of from.concat(crown)) { const m = t => surf(p.clone().lerp(to, t), .011 + rnd() * .004); lock([p, m(.34), m(.7), to], width, { sway: .1, thick: .3 }); } };
  // short strands left loose in front of the ears
  const wisps = (len = .1) => { for (const g of [-1, 1]) for (const [a, d] of [[1.22, 0], [1.36, .025]]) lock([on(g * a, 1.675, .006), on(g * a, 1.64, .016), on(g * (a - .05), 1.64 - len * .45 + d, .022), on(g * (a - .12), 1.64 - len + d, .02)], .017 - d * .2, { sway: .75, thick: .5 }); };

  if (s === 'Buzzed') { scalp(() => .0028, .96, 36, 10); const g = out[out.length - 1], B = g.attributes.aB, C = g.attributes.color;   // a soft fade: the last ring takes the skin's colour
    for (let j = 9; j <= 10; j++) for (let i = 0; i < 36; i++) { const v = j * 36 + i; if (j === 10) { B.setW(v, SLOT.skin); C.setXYZ(v, .93, .93, .93); } } }
  else if (s === 'Textured crop') {
    scalp(() => .007);
    for (const r of roots(94)) { const topmost = r.vy > .5, front = r.p.z < -.045 && topmost, len = topmost ? sd(.07, .088) : sd(.062, .075);   // short, flat sides; longer on top, combed forward and across
      const flow = topmost ? V(.32 + sd(-.08, .08), -.05, -1) : r.p.z > .04 ? V(0, -1, .12) : V(0, -1, r.p.z < -.03 ? .35 : -.2); flow.normalize().multiplyScalar(len);
      const at = (t, up) => surf(r.p.clone().addScaledVector(flow, t), up), tip = at(1, front ? .034 : topmost ? .012 : .007); if (front) tip.y += .014; if (topmost && tip.z < -.08 && tip.y < 1.722) tip.y = 1.722;
      lock([at(0, .005), at(.35, front ? .022 : topmost ? .017 : .0095), at(.7, front ? .033 : topmost ? .018 : .0095), tip], topmost ? sd(.034, .042) : .037, { sway: .3, thick: topmost ? .35 : .14, tip: .8 }); }
  } else if (s === 'Messy') {
    scalp(() => .008); const crown = on(2.9, 1.773);
    for (const r of roots(70)) { const fringe = r.p.z < -.02 && r.vy > .4, len = sd(.095, .125) * (fringe ? 1.15 : 1), flick = rnd() < .45;   // some ends lift away
      const flow = fringe ? V(1, -.5 + sd(-.15, .1), -.55) : r.p.clone().sub(crown).add(V(sd(-.04, .04), -.05, sd(-.04, .04))); flow.normalize().multiplyScalar(len);
      const side = V(-flow.z, 0, flow.x).multiplyScalar(sd(-.3, .3)), at = (t, up, w = 0) => { const p = surf(r.p.clone().addScaledVector(flow, t).addScaledVector(side, w), up); if (p.z < -.07 && p.y < 1.708) p.y = 1.708; return p; };
      lock([at(0, .004), at(.35, .022, .5), at(.7, sd(.022, .032), .8), at(1, flick ? sd(.045, .062) : sd(.014, .024), .2)], sd(.042, .056), { sway: fringe ? .5 : .6, rings: 7 }); }
  } else if (s === 'Curly' || s === 'Afro') {
    const afro = s === 'Afro', thick = (a, y) => .004 + (afro ? .058 : .026) * ease((y - line(a)) / (afro ? .065 : .05)), bump = (a, y) => Math.sin(a * 9 + y * 140) * Math.sin(y * 260 + a * 4) * (afro ? .006 : .004);
    scalp((a, y) => Math.max(.004, thick(a, y) + bump(a, y) * ease((y - line(a)) / .03)), afro ? .92 : .86, afro ? 36 : 30, afro ? 11 : 8, afro ? .25 : .1);
    for (const r of roots(afro ? 100 : 96, afro ? .014 : .006)) { const up = thick(r.a, r.y) * (afro ? .8 : .6), R = on(r.a, r.y, up), n = R.clone().sub(on(r.a, r.y)).normalize(), f = V(sd(-1, 1), sd(-1, 1), sd(-1, 1)); f.addScaledVector(n, -f.dot(n)).normalize(); const g = n.clone().cross(f);
      const k = (afro ? .8 : 1 + Math.max(0, r.vy) * .35) * sd(.85, 1.15), P = (u, v, w) => R.clone().addScaledVector(n, u * k).addScaledVector(f, v * k).addScaledVector(g, w * k);
      const pts = [P(-.004, -.016, 0), P(.022, .012, -.004), P(.024, .006, .026), P(.008, -.012, .012)]; if (pts[3].z < -.08 && pts[3].y < 1.71) continue;
      lock(pts, afro ? .032 : sd(.025, .033), { sway: .3, thick: .75, sides: 6 }); }
  } else if (s === 'Long waves') {
    scalp(() => .009);
    // the sheet under the locks, so the neck never shows between them
    const wide = (a, v) => { const c = -Math.cos(a), y = 1.69 - v * .25, r = .117 + .02 * ease(v * 1.6) + Math.sin(v * 9 + a * 5) * .006 * v; const p = V(Math.sin(a) * r * (1 - v * .08), y, c > 0 ? c ** (1 - .45 * v) * (.11 + (back - .128) * ease(v * 1.25)) : c * r * .8); return v ? p : on(a, y, .004); };
    sheet(16, 6, (u, v) => wide(1.72 + u * (Math.PI * 2 - 3.44), v), v => v * .85, .83);
    const part = -.036, top = (z, d) => surf(V(part + d, 1.8, z), .006);
    for (const g of [-1, 1]) for (let i = 0; i < 15; i++) { const f = i / 14, az = g * (1.5 + f * (Math.PI - 1.5) - (g > 0 ? 0 : .02)), c = -Math.cos(az), w = (i % 2 ? 1 : -1) * sd(.015, .024), low = sd(1.34, 1.4) + (1 - ease(f * 2)) * .09;
      const root = top(-.075 + .15 * ease(f * 1.3), g * .008), p1 = on(az * (.9 + .1 * f), 1.712 + rnd() * .015, sd(.02, .028));
      const at = (y, r, zb, turn) => V(Math.sin(az + turn) * r, y, c > 0 ? Math.max(0, -Math.cos(az + turn)) ** .6 * zb : c * r * .85);   // turn: the wave, to one side and back
      lock([root, p1, at(1.6, .14 + w * .5, back * .72, w * 6), at(1.51, .148 - w * .4, back * .98, -w * 7), at(low + .05, .148 + w * .5, back, w * 6), at(low, .142 - w, back - .006, -w * 2)], sd(.05, .064), { rings: i % 5 ? 8 : 7, tip: .7, tint: i % 3 ? 1 : .86 }); }
    for (const g of [-1, 1]) for (let i = 0; i < 3; i++) lock([top(-.085 + i * .02, g * .01), on(g * (1.05 + i * .18), 1.715, .022), V(g * (.127 + i * .008), 1.6 + i * .012, -.055 + i * .03), V(g * (.108 + i * .016), 1.51 + i * .012, -.07 + i * .035), V(g * (.118 + i * .02), 1.43 + i * .02, -.135 + i * .032), V(g * (.096 + i * .028), 1.36 + i * .03 + sd(0, .025), -.156 + i * .026)], .046 - i * .004, { rings: 9, sway: .8, tip: .72 });
    // the fringe swept from the parting across the forehead
    for (let i = 0; i < 4; i++) lock([top(-.092 + i * .022, -.006), on(.15 + i * .15, 1.748 + i * .008, .022), on(.95 + i * .18, 1.715 - i * .002, .026), on(1.35 + i * .2, 1.6 - i * .02, .034)], .046, { sway: .5 });
    for (let i = 0; i < 4; i++) lock([top(-.08 + i * .03, -.012), on(-.55 - i * .2, 1.752, .02), on(-1.15 - i * .15, 1.71, .022), on(-1.5 - i * .15, 1.61, .032)], .042, { sway: .5 });
  } else if (s === 'Ponytail') {
    scalp(() => .007); const T = V(0, 1.718, .128);
    pulled(T, -Math.PI, Math.PI, 26, .046, roots(30, .04).filter(r => r.p.z < .06).map(r => on(r.a, r.y, .004)));
    tie(V(0, 1.716, .137), .021, V(0, -.35, 1), .012);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 12), ox = Math.cos(a) * q, oy = Math.sin(a) * q, wave = sd(-.012, .012);
      lock([V(ox * .012, 1.716 + oy * .012, .132), V(ox * .042, 1.705 + oy * .022, .19 + oy * .012), V(ox * .062 + wave, 1.585 + oy * .03, Math.max(.2, back * .9) + oy * .02), V(ox * .045 - wave, sd(1.38, 1.47), back + .012 + oy * .014)], sd(.038, .05), { rings: 7, thick: .65 }); }
    wisps(.095);
  } else if (s === 'Space buns') {
    scalp(() => .007);
    for (const g of [-1, 1]) { const C = V(g * .083, 1.782, .024), n = unit(C), base = C.clone().addScaledVector(n, -.032);
      pulled(base, g > 0 ? .06 : -Math.PI + .03, g > 0 ? Math.PI - .03 : -.06, 12, .05, roots(30, .035).filter(r => r.p.x * g > .012 && r.p.distanceTo(base) > .05).map(r => on(r.a, r.y, .004)));
      if (capped) continue;
      const B = new THREE.SphereGeometry(.037, 12, 8).translate(C.x, C.y, C.z); put(out, B, 2, SLOT.hair, grey(.88));
      const x = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), z = n.clone().cross(x);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + rnd() * .3, P = (b, up, r) => C.clone().addScaledVector(x, Math.cos(b) * r).addScaledVector(z, Math.sin(b) * r).addScaledVector(n, up);
        lock([P(a, -.024, .033), P(a + .8, -.004, .045), P(a + 1.7, .018, .036), P(a + 2.7, .037, .009)], .034, { sway: .12, thick: .55, sides: 5 }); } }
    wisps(.11);
  } else if (s === 'Braids') {
    scalp(() => .007);
    for (const g of [-1, 1]) { const start = V(g * .092, 1.585, .066);
      pulled(start, g > 0 ? .05 : -Math.PI + .02, g > 0 ? Math.PI - .02 : -.05, 11, .056, roots(34, .03).filter(r => r.p.x * g > .006 && r.vy > .25).map(r => on(r.a, r.y, .004)));
      const c = new THREE.CatmullRomCurve3([start, V(g * .122, 1.53, .04), V(g * .142, 1.475, -.035), V(g * .132, 1.4, -.125), V(g * .11, 1.25, -.175)]), N = 11;
      for (let i = 0; i < N; i++) { const t = i / N, side = i % 2 ? 1 : -1, at = (dt, x) => { const u = clamp(t + dt / N, 0, 1), p = c.getPoint(u), T = c.getTangent(u), B = T.clone().cross(V(g * .5, 0, -1)).normalize(); return p.addScaledVector(B, x * side * (1 - u * .3)); };
        lock([at(-.3, .017), at(.4, .017), at(1.1, .006), at(1.75, -.008)], .046 * (1 - t * .3), { sway0: t * .55, sway: (t + 1.75 / N) * .55, thick: .8, tip: .75, rings: 5, sides: 5 }); }
      const e = c.getPoint(1); tie(e, .011, c.getTangent(1), .007);
      for (let i = -1; i < 2; i++) lock([e, V(e.x + i * .006, e.y - .02, e.z), V(e.x + i * .012, e.y - .042, e.z - .002), V(e.x + i * .016, e.y - .066, e.z)], .018, { sway0: .5, sway: .8, thick: .7 }); }
  } else if (s === 'Locs') {
    scalp(() => .008, .82);
    for (const r of roots(94)) { const g = r.a >= 0 ? 1 : -1, b = Math.abs(r.a), az = g * (b < 1.75 ? 1.34 + b * .42 : b), c = -Math.cos(az), h = Math.max(0, r.vy), R = .128 + h * .024, low = sd(1.455, 1.5) + (c < -.1 ? .03 : 0);
      const root = on(r.a, r.y, .003), p1 = b < 1.2 && h > .5 ? on(g * (b * .5 + .65), Math.max(1.72, r.y - .012), .026) : surf(root.clone().lerp(V(Math.sin(az) * .16, Math.min(r.y, 1.7), CZ + c * .17), .55), .014 + h * .022);
      const at = (y, r2, zb) => V(Math.sin(az) * r2, y, c > 0 ? c * zb : c * r2 * .8);
      const mid = at(Math.min(p1.y - .04, 1.58 + sd(-.02, .03)), R + .008, back * .7 + h * .05), end = at(Math.min(mid.y - .06, low), R + sd(-.008, .012), back * .88 + h * .045);
      lock([root, p1, mid, end], .023, { thick: 1, sides: 5, blunt: true, sway: .75 }); }
  }
}

// the shader's part: moves a point w that sits at p on the unmoved body. k: sway (0 root, 1 tip) and phase. Tips trail by uHair and each lock waves
// on its own, harder at speed (uAir.w, uTime, uB are the body shader's). The skull is solid as an egg, and below the chin so are chest and back
export const SWAY = /* glsl */`uniform vec3 uHair; vec3 sway(vec3 w, vec3 p, vec2 k, mat4 head) { if (k.x <= 0.) return w; float k2 = k.x * k.x, f = k.y * 6.2832 + p.y * 16., q = clamp(uAir.w - .1, 0., 1.);
  w += uHair * k2; w.y += length(uHair.xz) * k2 * .3;
  w += (.0021 + .0088 * uAir.w) * k2 * mix(vec3(sin(uTime * 2.3 + f), .3 * sin(uTime * 3.1 + f * 2.), cos(uTime * 1.9 + f)), vec3(sin(uTime * 13. + f), .5 * sin(uTime * 17. + f * 2.), cos(uTime * 11. + f)), q);
  const vec3 m = vec3(0., ${CY}, ${CZ}), R = vec3(${RX}, ${RY}, ${RZ}); float s2 = dot(head[0].xyz, head[0].xyz);
  vec3 d = transpose(mat3(head)) * (w - head[3].xyz) / s2 - m; float l = length(d / R), lim = min(length((p - m) / R), 1.14); if (l < lim) w = (head * vec4(m + d * lim / max(l, .05), 1.)).xyz;
  if (p.y < 1.62) { mat4 c = uB[1]; vec3 b = transpose(mat3(c)) * (w - c[3].xyz) / s2; if (b.y < 1.57) { vec2 e = vec2(b.x / .2, (b.z - .01) / (b.z > .01 ? .19 : .145)), e0 = vec2(p.x / .2, (p.z - .01) / (p.z > .01 ? .19 : .145)); float n = length(e), least = min(length(e0), 1.4) * smoothstep(1.57, 1.49, b.y);
    if (n < least) { b.xz = vec2(0., .01) + (b.xz - vec2(0., .01)) * least / max(n, .05); w = (c * vec4(b, 1.)).xyz; } } }
  return w; }`;
// how far the tips trail, in metres: a damped spring behind the head's movement, with a light breeze when it is still. step() is called every frame with the head's place and turn
export function createSway() {
  const v = V(0, 0, 0), u = V(0, 0, 0), last = V(0, 0, 0), to = V(0, 0, 0), aim = V(0, 0, 0), was = V(0, 0, 0); let seen = false, t = 0;
  return { v,
    step(dt, head, turn) { if (!(dt > 0)) return v; dt = Math.min(dt, .1); t += dt; to.subVectors(head, last).divideScalar(dt); if (!seen || !(to.lengthSq() < 3600)) to.set(0, 0, 0); last.copy(head); aim.set(0, 0, .2).applyQuaternion(turn); if (seen) to.addScaledVector(was.subVectors(aim, was), Math.min(4 / dt, 240)); was.copy(aim); seen = true;   // over 60 m/s it was put there, it did not move
      const calm = Math.max(0, 1 - to.length() / 2), gust = .65 + .35 * Math.sin(t * .7), fall = Math.max(0, -to.y) * .002; to.multiplyScalar(-.014); to.y += fall;
      to.x += (.008 * Math.sin(t * 1.3) + .003 * Math.sin(t * 3.1)) * calm * gust; to.z += .006 * Math.sin(t * 1.7 + 1) * calm * gust; to.clampLength(0, .15);
      for (let n = Math.ceil(dt / .008), h = dt / n; n > 0; n--) { u.addScaledVector(to, 90 * h).addScaledVector(v, -90 * h).multiplyScalar(1 - 9 * h); v.addScaledVector(u, h); }
      return v.clampLength(0, .15); },
    reset() { v.set(0, 0, 0); u.set(0, 0, 0); seen = false; } };
}
