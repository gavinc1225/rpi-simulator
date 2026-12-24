// ride.js: the skateboard and the bike: their models, the board tricks, and the rider's pose on both. Feet and hands are solved onto the deck, the pedals
// and the grips, so they stay where they should. Ride space: the wheels touch the ground at the origin, -z ahead, +x right. The left foot stands in front.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { solidMaterial, paint } from './look.js';
import { B, BIND, PARENT } from './rig.js';
import { along } from './glider.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), ramp = (t, a, b) => ease((t - a) / (b - a));
const DARK = '#2f3234', STEEL = '#9aa1a5', bar = (a, b, w, c, n = 6) => { const A = new V3(...a), Z = new V3(...b), g = new THREE.CylinderGeometry(w, w, A.distanceTo(Z), n); g.applyQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), Z.clone().sub(A).normalize())).translate(...A.add(Z).multiplyScalar(.5).toArray()); return paint(g, c); };

// ---- the board. The same from both ends, so half a turn lands as neatly as a whole one
export const DECK = .125, BOLT = .215;
function boardGeo() {
  const rows = [], n = 18, HL = .43, HW = .108, P = [], I = []; for (let i = 0; i <= n; i++) { const z = -HL + 2 * HL * i / n, e = Math.max(0, (Math.abs(z) - .285) / (HL - .285)), w = HW * Math.sqrt(Math.max(.03, 1 - e ** 2.6)); rows.push([z, w, DECK + .062 * e ** 1.5]); }
  const skin = (o, up) => { P.length = I.length = 0; for (const [z, w, y] of rows) for (const s of [-1, -.6, .6, 1]) P.push(s * w, y + o + (Math.abs(s) === 1 ? .008 : 0), z); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; up ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...I]); g.computeVertexNormals(); return g; };
  const parts = [paint(skin(0, true), '#35343a'), paint(skin(-.016, false), '#c02a38')];
  { const p = [], q = []; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const [z0, w0, y0] = rows[i], [z1, w1, y1] = rows[i + 1], o = p.length / 3; p.push(s * w0, y0 + .008, z0, s * w0, y0 - .008, z0, s * w1, y1 + .008, z1, s * w1, y1 - .008, z1); q.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); g.computeVertexNormals(); parts.push(paint(g, '#d9b98a')); }
  for (const w of [.035, .06]) parts.push(paint(new THREE.TorusGeometry(w, .007, 4, 16).rotateX(Math.PI / 2).translate(0, DECK - .018, 0), '#f2e9dc'));   // two rings under the deck, to read the flips by
  for (const z of [-BOLT, BOLT]) { parts.push(bar([-.075, .042, z], [.075, .042, z], .013, STEEL), paint(new THREE.BoxGeometry(.05, .06, .075).translate(0, .078, z), STEEL)); for (const x of [-.082, .082]) parts.push(paint(new THREE.CylinderGeometry(.034, .034, .036, 12).rotateZ(Math.PI / 2).translate(x, .034, z), '#f0e6d2')); }
  return mergeGeometries(parts);
}

// ---- the bike, in the parts that move. White frame parts take each bike's own colour
const HUB = [0, .34, .5], FHUB = [0, .34, -.55], BB = [0, .32, .04], CRANK = .165, RAKE = .36;
const wheel = () => { const p = [paint(new THREE.TorusGeometry(.32, .022, 5, 20).rotateY(Math.PI / 2), DARK), paint(new THREE.CylinderGeometry(.03, .03, .07, 6).rotateZ(Math.PI / 2), STEEL)]; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI, y = Math.cos(a) * .31, z = Math.sin(a) * .31; p.push(bar([0, y, z], [0, -y, -z], .004, STEEL, 3)); } return mergeGeometries(p); };
const cranks = () => mergeGeometries([paint(new THREE.CylinderGeometry(.075, .075, .012, 14).rotateZ(Math.PI / 2).translate(.05, 0, 0), STEEL), ...[-1, 1].flatMap(s => [bar([s * .07, 0, 0], [s * .08, s * CRANK, 0], .012, STEEL, 5), paint(new THREE.BoxGeometry(.09, .022, .07).translate(s * .125, s * CRANK, 0), DARK)])]);
const frame = f => { const s = [0, .84, .2], hd = [0, .86, -.352], lo = [0, .7, -.413]; return mergeGeometries([...[-1, 1].flatMap(q => [bar([q * .05, .34, .5], [q * .02, .32, .06], .012, f), bar([q * .05, .34, .5], [q * .02, .78, .185], .011, f)]), bar(BB, s, .021, f), bar(BB, lo, .024, f), bar([0, .77, .18], hd, .021, f), bar([0, .89, -.34], [0, .66, -.428], .026, f), bar(s, [0, .9, .215], .014, STEEL), paint(new THREE.BoxGeometry(.13, .05, .15).translate(0, .925, .27), DARK), paint(new THREE.BoxGeometry(.055, .045, .16).translate(0, .927, .13), DARK), bar([.05, .34, .5], [.05, .32, .04], .006, DARK, 4)]); };
const GRIP = [.255, 1.03, -.275], fork = f => mergeGeometries([...[-1, 1].flatMap(q => [bar([q * .05, .34, -.55], [q * .045, .66, -.43], .013, f), bar([q * .06, 1.01, -.35], [q * .27, 1.03, -.27], .012, STEEL), bar([q * .19, 1.024, -.3], [q * .3, 1.034, -.258], .018, DARK)]), bar([-.05, .66, -.43], [.05, .66, -.43], .014, f), bar([0, .66, -.428], [0, 1.0, -.3], .015, STEEL), bar([0, .99, -.305], [0, 1.01, -.35], .015, STEEL), bar([-.07, 1.01, -.35], [.07, 1.01, -.35], .012, STEEL)]);
export const parkedBike = () => mergeGeometries([frame('#ffffff'), fork('#ffffff'), wheel().translate(...HUB), wheel().rotateX(.4).translate(...FHUB), cranks().rotateX(2.2).translate(...BB), bar([.03, .3, .1], [.17, .01, .2], .009, DARK, 4)]);

// ---- tricks. Turns as a rider with the left foot in front would call them.  flip: about the board's length (+ kickflip, - heelflip)   shuv: flat spin
// (- backside, + frontside)   wrap: end over end round the back foot   spin: rider and board together   over: both, head over heels   screw: both, round a
// slanted axis   grab: hand (L front, R back) and the spot on the deck it holds   feet: where they go   air: seconds needed   dur: longest it may take
export const TRICKS = {
  'Ollie': { tuck: 1, dur: .7 }, 'Ollie north': { tuck: .6, feet: 'north', dur: .7 }, 'Shifty': { shifty: 1, tuck: .5, dur: .85 },
  'Kickflip': { flip: 1 }, 'Heelflip': { flip: -1 }, 'Pop shuvit': { shuv: -.5 }, 'Frontside shuvit': { shuv: .5 }, '360 shuvit': { shuv: -1, air: .62 },
  'Varial kickflip': { shuv: -.5, flip: 1 }, 'Varial heelflip': { shuv: .5, flip: -1 }, 'Hardflip': { shuv: .5, flip: 1 }, 'Inward heelflip': { shuv: -.5, flip: -1 },
  '360 flip': { shuv: -1, flip: 1, air: .62 }, 'Laser flip': { shuv: 1, flip: -1, air: .62 }, 'Double kickflip': { flip: 2, air: .66 }, 'Impossible': { wrap: 1, air: .62 },
  'Indy grab': { grab: ['R', .1, .03], air: .7 }, 'Melon grab': { grab: ['L', -.1, -.03], air: .7 }, 'Nose grab': { grab: ['L', .03, -.4], nose: .55, air: .7 }, 'Tail grab': { grab: ['R', .03, .4], nose: -.5, air: .7 }, 'Method': { grab: ['L', -.1, -.05], method: 1, air: .75 }, 'Airwalk': { grab: ['L', .03, -.41], nose: .7, feet: 'walk', air: .75 },
  'Backside 360': { spin: -1, tuck: .8, air: .75, dur: 1.05 }, 'Frontside 360': { spin: 1, tuck: .8, air: .75, dur: 1.05 }, '360 indy': { spin: -1, grab: ['R', .1, .03], air: .8, dur: 1.1 }, 'Kickflip 360': { spin: -1, flip: 1, air: .8, dur: 1.1 },
  'Backflip': { over: 1, tuck: 1, air: .85, dur: 1.15 }, "The 'Tute Screw": { screw: 1, flip: 2, air: .85, dur: 1.2, rare: 1 },
};

// what a trick is called after n rounds of it. Tricks that are held, not turned, just get longer
const TIMES = ['', '', 'Double', 'Triple', 'Quadruple', 'Quintuple', 'Sextuple'], times = n => TIMES[n] || n + ' times', low = s => s[0].toLowerCase() + s.slice(1), turned = T => T.flip || T.shuv || T.wrap || T.spin || T.over || T.screw;
const SAY = { 'Pop shuvit': n => `${180 * n} shuvit`, 'Frontside shuvit': n => `Frontside ${180 * n} shuvit`, '360 flip': n => `${360 * n} ${low(times(n))} flip`, 'Double kickflip': n => times(n + 1) + ' kickflip', 'Kickflip 360': n => `${times(n)} kickflip ${360 * n}`, "The 'Tute Screw": n => times(n) + " 'Tute Screw" };
export const title = (name, n) => n < 2 ? name : !turned(TRICKS[name]) ? 'Long ' + low(name) : SAY[name] ? SAY[name](n) : name.includes('360') ? name.replace('360', 360 * n) : `${times(n)} ${low(name)}`;

// a trick through time, on the board or on foot. r: rounds done, n: rounds planned. It winds up for half a round, unwinds for half a round, and in between it goes on for
// as long as Space is held and there is air left to land it (`left`, seconds). Gives u, 0 to 1 through the shape of the trick with a stop at .5, and m, the extra rounds so far
const FAST = 1.7, HURRY = 1.35;
export function stretch(q, dt, held, left, ground, keep) {
  const need = () => q.dur * (q.r < .5 ? 1 - q.r + (q.n - 1) / FAST : Math.min(.5, q.n - q.r) + Math.max(0, q.n - .5 - q.r) / FAST), room = left * .94;
  if (ground && q.r < q.n - .5) q.n = Math.max(1, keep ? q.r + .5 : Math.min(q.n, Math.ceil(q.r + .5)));
  q.r += dt / q.dur * (ground ? 3.5 : clamp(need() / Math.max(.01, room), 1, HURRY)) * (q.r >= .5 && q.r < q.n - .5 ? FAST : 1);
  if (q.r >= q.n - .5 && !q.out) { if (!held || ground) q.out = true; else if (keep) { if (room > q.dur * .5) q.n = q.r + .5; else q.out = true; } else { q.n++; if (need() > room * HURRY) { q.n--; q.out = true; } } }
  return { u: clamp(q.r < .5 ? q.r : q.r < q.n - .5 ? .5 : q.r - q.n + 1, 0, 1), m: clamp(q.r - .5, 0, q.n - 1) }; }

export function createRide(scene, col) {
  const solid = solidMaterial({ side: THREE.DoubleSide }), mk = g => { const m = new THREE.Mesh(g, solid); m.frustumCulled = false; m.userData.cast = true; return m; };
  const board = mk(boardGeo()); board.visible = false; const bike = new THREE.Group(), fr = mk(frame('#c8283c')), fo = mk(fork('#c8283c')), w1 = mk(wheel()), w2 = mk(wheel()), cr = mk(cranks()), kits = new Map([['#c8283c', [fr.geometry, fo.geometry]]]); const steer = new THREE.Group(); steer.position.set(...FHUB); fo.position.set(0, -FHUB[1], -FHUB[2]); steer.add(fo, w2); w1.position.set(...HUB); cr.position.set(...BB); bike.add(fr, w1, cr, steer); bike.visible = false; scene.add(board, bike);
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), qa = new Q4(), qb = new Q4(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
  const spot = () => ({ p: new V3(), q: new Q4(), pole: new V3(), w: 0 }), R = { F: { p: new V3(), q: new Q4() }, bp: new V3(), bq: new Q4(), bs: 1, q: new Q4(), seat: new V3(), off: new V3(), sw: 0, foot: [spot(), spot()], hand: [spot(), spot()], face: 0, dep: 0, mount: 1, from: null, trick: null, hy: .93, bend: .25, steer: 0, crank: 0, roll: 0, stand: 0, tuck: 0, last: [], arms: 0, lagB: 0, loose: null };
  const F = R.F, put = (o, x, y, z) => o.set(x, y, z).applyQuaternion(F.q).add(F.p);

  function start(air, S) { // picks a trick that fits the time left in the air
    const fit = Object.keys(TRICKS).filter(n => (TRICKS[n].air || .4) <= air && !R.last.includes(n) && (!TRICKS[n].rare || Math.random() < .5) && (air < 1 || !/^Ollie/.test(n))); if (!fit.length) return null; return begin(fit[Math.random() * fit.length | 0], air, S); }
  function begin(name, air, S) { const T = TRICKS[name]; if (!T) return null; R.last.push(name); if (R.last.length > 5) R.last.shift(); const top = air < 1 || !turned(T) ? T.dur || .85 : T.spin || T.over || T.screw ? .8 : .62;   // high up it turns quicker, so holding on is worth it
    R.trick = { T, name, r: 0, n: 1, dur: clamp(air * .9, .42, top), way: Math.random() < .5 ? -1 : 1 }; return name; }

  // ---- the pose on the board. set() writes joint angles for the loose joints; the rest goes to R for limbs() below
  function onBoard(dt, S, A, pos, vel, set) {
    const sp = Math.hypot(vel.x, vel.z), air = !S.ground, k = r => 1 - Math.exp(-r * dt); R.dep = Math.min(1, R.dep + dt / .34); R.face += ((S.pushing ? 1 : 0) - R.face) * k(9); const face = R.face, sl = S.slide || 0;
    let T = null, u = 0, m = 0, w = 0, s = 0, g = 0; if (R.trick) { const q = R.trick; T = q.T; const n = q.n, keep = !turned(T); ({ u, m } = stretch(q, dt, S.more, S.air, S.ground, keep)); if (keep ? !q.long && m * q.dur > .25 : q.n > n) { q.long = true; S.trick = title(q.name, keep ? 2 : q.n); S.tricks++; } w = ramp(u, 0, .22) * (1 - ramp(u, .74, .97)); s = clamp((u - .08) / .76, 0, 1); s = mix(s, ease(s), .55); g = T.grab ? ramp(u, .1, .32) * (1 - ramp(u, .68, .9)) : 0; if (q.r >= q.n) R.trick = null; }
    // the whole ride: heading, slope and lean, then any turn that rider and board make together, about the rider's middle
    F.q.setFromEuler(e.set(S.pitch || 0, S.yaw, -(S.bank || 0) * .35)); F.p.copy(pos); const way = R.trick?.way || 1;
    if (T && (T.spin || T.over || T.screw)) { a.set(0, .62, 0).applyQuaternion(F.q); F.p.add(a); const f = ease(clamp((u - .04) / .86, 0, 1)); if (T.spin) qa.setFromAxisAngle(Y, T.spin * TAU * (f + m)); else if (T.over) qa.setFromAxisAngle(X, TAU * (f + m)); else qa.setFromAxisAngle(b.set(.15, .62, .77).normalize(), way * TAU * (f + m)); F.q.multiply(qa); F.p.sub(a.set(0, .62, 0).applyQuaternion(F.q)); }
    // the board under it
    const pop = S.pop < .3 ? Math.sin(clamp(S.pop / .3, 0, 1) * Math.PI) : 0, dep = ease(R.dep); let bx = 0, by = Math.sin(pop * .5) * .2, bz = 0; qb.identity();
    if (T) { by += .02 * w + (T.grab ? .1 * g : 0); if (T.shuv || T.shifty) qb.multiply(qa.setFromAxisAngle(Y, T.shifty ? -1.35 * Math.sin(u * Math.PI) : T.shuv * TAU * (s + m))); if (T.flip) qb.multiply(qa.setFromAxisAngle(Z, (T.flip * s + Math.sign(T.flip) * m) * way * TAU));
      if (T.wrap) { const th = TAU * (s + m), r = .11; qb.setFromAxisAngle(X, th); a.set(0, -r, -.24).applyQuaternion(qb); by += r + a.y; bz += .24 + a.z; bx += .17 * Math.sin(th / 2) ** 2; }
      if (T.nose) qb.multiply(qa.setFromAxisAngle(X, T.nose * g)); if (T.method) { qb.multiply(qa.setFromAxisAngle(Z, -1.05 * g)); bx -= .34 * g; by += .2 * g; } }
    qb.premultiply(qa.setFromAxisAngle(X, pop * .55)).premultiply(qa.setFromAxisAngle(Y, -sl * 1.35)); const mid = T && T.flip ? .085 : 0; a.set(0, -mid, 0).applyQuaternion(qb); put(R.bp, bx + a.x, by + mid + a.y, bz + a.z); R.bq.copy(F.q).multiply(qb); R.bs = 1;
    // hips: how low, how far back, which way they face
    const land = A.landT < A.landDur ? A.land * (A.landT < A.landDur * .22 ? ease(A.landT / A.landDur / .22) : 1 - ease((A.landT / A.landDur - .22) / .78)) : 0, p = S.pushP, stroke = face * (p >= 0 && p < .4 ? Math.sin(p / .4 * Math.PI) : 0), ch = S.charge > 0 ? ease(clamp(S.charge * 2.2, 0, 1)) * .8 + S.charge * .2 : 0;
    const tuck = air ? T ? Math.max(T.tuck || .75, g) * w : .55 * clamp(S.pop / .15, 0, 1) * clamp((vel.y + 7) / 7, 0, 1) : 0; R.tuck += (tuck - R.tuck) * k(22);
    const low = .30 * ch + .30 * land + .14 * sl + .05 * clamp((sp - 8) / 6, 0, 1) * (1 - face) + R.tuck * .22 + g * (T?.grab?.[1] < 0 ? .12 : .06), hy = mix(.925, .905, face) - .05 * stroke - low + pop * .05 + Math.sin(A.time * 1.9) * .004 + .2 * Math.sin(R.dep * Math.PI); R.hy += (hy - R.hy) * k(air || land || ch ? 30 : 14);
    const twist = mix(-1.12, -.14, face) - sl * .75 + (T?.shifty ? .5 * Math.sin(u * Math.PI) : 0), lean = -(S.bank || 0) * .75 + sl * -.0; a.set(-.03 - low * .28 - .08 * g + bx * .4, R.hy, mix(.02, -.07, face) + sl * .16).applyQuaternion(qa.setFromEuler(e.set(sl * .3, 0, lean))); put(R.seat, a.x, a.y, a.z); R.q.copy(F.q).multiply(qa).multiply(qb.setFromEuler(e.set(-.55 * g, twist, 0)));
    const bend = mix(.14, .30, face) + .7 * ch + .55 * land + .3 * R.tuck + .72 * g + stroke * .1; R.bend += (bend - R.bend) * k(16); const cy = mix(.34, .08, face) + (T?.grab ? (T.grab[0] === 'L' ? .25 : -.25) * g : 0), look = clamp(-twist - cy + (T?.spin ? T.spin * .5 * w : 0) + clamp(A.turnRate * .12, -.3, .3), -.95, .95);
    set(B.hips, 0); set(B.chest, -R.bend, cy, face * Math.cos(p * TAU) * -.06); set(B.head, R.bend * .55 - .04 + .3 * g, look * .92, 0);
    // arms: loose and a little late, out wide for balance in the air, opposite the pushing leg on the ground
    const c1 = Math.cos((p + .02) * TAU), out = clamp(Math.max(R.tuck * 1.25, land * .9, sl * 1.1, 1 - R.dep) + Math.abs(S.bank || 0) * 1.1, 0, 1.3); R.lagB += ((S.bank || 0) - R.lagB) * k(4); const sw = Math.sin(A.time * 1.3) * .03, flap = air ? Math.sin(A.time * 9) * .05 : 0;
    set(B.armL, mix(.12 + sw + R.lagB * .5 - ch * .9, .12 + c1 * .72, face), 0, -mix(.36 + out * .85 + flap, .2, face)); set(B.foreL, mix(.42 + out * .25, .62 + c1 * .3, face)); set(B.handL, .1); set(B.armR, mix(.02 - sw + R.lagB * .5 - ch * .9, .12 - c1 * .72, face), 0, mix(.42 + out * .95 - flap, .2, face)); set(B.foreR, mix(.5 + out * .2, .62 - c1 * .3, face)); set(B.handR, .1);
    // feet: [front, back] on the deck, and where a push, a flip or a kick takes them
    const [f0, f1] = R.foot; for (const f of R.foot) f.w = ease(clamp(A.since / .2, 0, 1)); const deck = (o, x, y, z, turn) => { o.p.set(x, y, z).applyQuaternion(R.bq).add(R.bp); o.q.copy(R.bq).multiply(qa.setFromAxisAngle(Y, turn)); }, loose = (o, x, y, z, turn, pitch, m) => { if (m <= 0) return; put(a, x, y, z); o.p.lerp(a, m); o.q.slerp(qa.copy(F.q).multiply(qb.setFromEuler(e.set(pitch, turn, 0))), m); };
    const on = DECK + .087, t0 = mix(-1.1, -.15, face), t1 = -1.52; deck(f0, -.03 * (1 - face), on, -.2, t0); deck(f1, -.03, on, .235, t1);
    if (S.pushing && p < 1 && !air) { let x = .205, y = .09, z = -.29, gr = 1, pi = 0; if (p < 0) { const v = ease(1 + p / .3); gr = v; y += .12 * Math.sin(v * Math.PI); x += .05 * Math.sin(v * Math.PI); pi = .1 * v; } else if (p < .4) { const v = p / .4; z = mix(-.29, .3, v); y += .085 * v ** 3; pi = mix(.12, -.62, v * v); } else { const v = (p - .4) / .6; if (S.pushEnd) gr = 1 - ease(clamp((v - .15) / .8, 0, 1)); z = mix(.3, -.29, ease(v)) + .22 * Math.sin(v * Math.PI) * (1 - v); y += .085 * (1 - v) ** 2 + .19 * Math.sin(v * Math.PI); pi = mix(-.62, .12, ease(v)) - .3 * Math.sin(v * Math.PI) * (1 - v); } loose(f1, x, y, z, mix(t1, -.12, gr), pi, gr); if (p < 0 || p >= .4) f1.p.y += .06 * Math.sin(gr * Math.PI); }
    if (T) { const spinny = T.flip || T.shuv || T.wrap; if (spinny) { const kx = T.flip ? -Math.sign(T.flip) * .15 : .02, fr_ = T.wrap ? [.02, on + .34, -.36] : [kx - .03, on + .235, -.29], ba = T.wrap ? [-.03, on + .03, .24] : [-.03, on + .22, .25]; const m = ramp(u, .02, .16) * (1 - ramp(u, .82, .97)); loose(f0, ...fr_, -.9, .15, m); loose(f1, ...ba, -1.45, 0, T.wrap ? m : m); }
      if (T.feet === 'north') loose(f0, .0, on + .16, -.62, -.5, .25, w); if (T.feet === 'walk') { const st = Math.sin((clamp((u - .2) / .55, 0, 1) + m) * TAU) * .32; loose(f0, .06, .3, -.12 - st, -.4, -.2, g); loose(f1, .06, .3, .16 + st, -.9, -.2, g); } }
    f0.pole.set(.75, .25, mix(-.45, -.8, face) - g * .15).applyQuaternion(F.q); f1.pole.set(mix(.85, .2, face), .25, mix(.35, -.9, face) + g * .15).applyQuaternion(F.q);
    // hands: only a grab holds on to anything
    for (const h of R.hand) h.w = 0; if (g > 0) { const [side, x, z] = T.grab, h = R.hand[side === 'L' ? 0 : 1]; h.w = g; h.p.set(x, DECK - .02, z).applyQuaternion(R.bq).add(R.bp); h.pole.set(side === 'L' ? -.2 : .5, .35, side === 'L' ? -.8 : .8).applyQuaternion(F.q); h.free = true; }
    // out of the backpack and down under the feet
    if (R.dep < 1) { put(a, mix(.3, 0, dep), mix(1.15, 0, dep) + .25 * Math.sin(dep * Math.PI), mix(.2, 0, dep)); const m = 1 - dep; R.bp.lerp(a, clamp(m * 3, 0, 1)); R.bq.multiply(qa.setFromEuler(e.set(1.4 * m, 0, 2.2 * m))); R.bs = mix(.55, 1, clamp(R.dep * 2.2, 0, 1)); }
  }

  function onBike(dt, S, A, pos, vel, set) {
    const sp = Math.hypot(vel.x, vel.z), k = r => 1 - Math.exp(-r * dt), drive = S.ground && !S.coast; R.mount = Math.min(1, R.mount + dt / .38); R.roll = (R.roll + sp * dt / .34) % TAU; if (drive) R.crank = (R.crank + Math.max(sp, 1.2) * dt / (S.sprinting ? 7.2 : 5.6) * TAU) % TAU;
    R.stand += ((S.ground ? S.sprinting && drive ? 1 : 0 : .8) - R.stand) * k(6); const st = R.stand, rock = Math.sin(R.crank) * .085 * st * (drive ? 1 : 0); R.steer += (clamp(A.turnRate * .9 / (1 + sp * .22), -.5, .5) - R.steer) * k(8);
    F.q.setFromEuler(e.set(S.pitch || 0, S.yaw, -(S.bank || 0) + rock)); F.p.copy(pos); const m = ease(R.mount); if (R.from && m < 1) { F.p.lerp(R.from.p, 1 - m); F.q.slerp(R.from.q, 1 - m); } R.bp.copy(F.p); R.bq.copy(F.q);
    const land = A.landT < A.landDur ? A.land * Math.sin(clamp(A.landT / A.landDur, 0, 1) * Math.PI) : 0, bob = Math.cos(R.crank * 2) * (.008 + .012 * st) * (drive ? 1 : 0); put(R.seat, -rock * .75, mix(1.045, 1.075, st) + bob - land * .12 + .28 * Math.sin(R.mount * Math.PI), mix(.19, -.02, st)); R.q.copy(F.q).multiply(qa.setFromEuler(e.set(-mix(.34, .42, st), 0, -rock * 1.5)));
    set(B.hips, 0); set(B.chest, -mix(.26, .34, st), rock * .8, 0); set(B.head, mix(.5, .64, st), clamp(R.steer * .7, -.4, .4), 0); set(B.armL, 1.1); set(B.armR, 1.1); set(B.foreL, .4); set(B.foreR, .4); steer.quaternion.setFromAxisAngle(a.set(0, Math.cos(RAKE), Math.sin(RAKE)), R.steer);
    [-1, 1].forEach((s, i) => { const f = R.foot[i], th = R.crank + (s < 0 ? Math.PI : 0), up = Math.cos(th); f.w = ease(clamp(A.since / .3, 0, 1)); put(f.p, s * .125, BB[1] + up * CRANK + .108, BB[2] - Math.sin(th) * CRANK + .075); f.q.copy(F.q).multiply(qa.setFromEuler(e.set(-.16 - .2 * Math.sin(th + 2.6), s * -.06, 0))); f.pole.set(s * .1, .35, -1).applyQuaternion(F.q);
      const h = R.hand[i]; h.w = ease(clamp(A.since / .3, 0, 1)); h.free = false; a.set(s * GRIP[0], GRIP[1] - FHUB[1], GRIP[2] - FHUB[2]).applyQuaternion(steer.quaternion); put(h.p, a.x, a.y + FHUB[1] + .018, a.z + FHUB[2]); h.dir ||= new V3(); h.dir.set(s * .12, -.42, -.9).normalize().applyQuaternion(F.q); h.back ||= new V3(); h.back.set(s, 0, .1).applyQuaternion(F.q); h.pole.set(s * .75, -.35, .6).applyQuaternion(F.q); });
  }

  // two bones and an end, from a fixed shoulder or hip to a point
  const n1 = new V3(), n2 = new V3(), L1 = new V3(), L2 = new V3(), dir = new V3(), po = new V3(), kn = new V3(), en = new V3(), zr = new V3(), t = new V3(), inv = new Q4(), RH = new V3(0, -1, 0);
  function reach(b0, T, pole, back, w, wp, wq, q) { // back: -1 for knees (they fold forward), 1 for elbows
    L1.set(...BIND[b0 + 1]).sub(t.set(...BIND[b0])); L2.set(...BIND[b0 + 2]).sub(t.set(...BIND[b0 + 1])); const l1 = L1.length(), l2 = L2.length(); n1.copy(L1).divideScalar(l1); n2.copy(L2).divideScalar(l2); dir.subVectors(T, wp[b0]); const D = clamp(dir.length(), .14, (l1 + l2) * .997); dir.normalize(); po.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1); kn.copy(wp[b0]).addScaledVector(dir, l1 * ca).addScaledVector(po, l1 * Math.sqrt(1 - ca * ca)); en.copy(wp[b0]).addScaledVector(dir, D); zr.copy(po).multiplyScalar(back);
    wq[b0].slerp(along(n1, t.subVectors(kn, wp[b0]).normalize(), zr), w); wq[b0 + 1].slerp(along(n2, t.subVectors(en, kn).normalize(), zr), w); wp[b0 + 1].copy(L1).applyQuaternion(wq[b0]).add(wp[b0]); wp[b0 + 2].copy(L2).applyQuaternion(wq[b0 + 1]).add(wp[b0 + 1]); }
  const keep = (b0, wq, q) => { for (let i = b0; i < b0 + 3; i++) q[i].copy(inv.copy(wq[PARENT[i]]).invert()).multiply(wq[i]); };   // so the joints carry on from here when the ride ends
  function limbs(pos, H, wp, wq, q) {
    const T = d, fit = p => T.subVectors(p, pos).divideScalar(H).add(pos);
    [B.legL, B.legR].forEach((l, i) => { const f = R.foot[i]; if (f.w <= 0) return; reach(l, fit(f.p), f.pole, -1, f.w, wp, wq); wq[l + 2].slerp(f.q, f.w); keep(l, wq, q); });
    [B.armL, B.armR].forEach((l, i) => { const h = R.hand[i]; if (h.w <= 0) return; fit(h.p); if (h.free) { b.subVectors(T, wp[l]).normalize(); c.copy(h.pole); } else { b.copy(h.dir); c.copy(h.back); } T.addScaledVector(b, -.075); reach(l, T, h.pole, h.free ? 1 : 1, h.w, wp, wq); wq[l + 2].slerp(along(RH, b, c), h.w); keep(l, wq, q); });
  }
  // ---- the rider is knocked off: the board flies on by itself, turns over, bounces once, rolls out and settles on its wheels
  const MID = .08, tip = q => { let low = 0; for (const x of [-.11, .11]) for (const y of [-MID, .1]) for (const z of [-.43, .43]) low = Math.min(low, a.set(x, y, z).applyQuaternion(q).y); return -low; };   // how far below its middle the board reaches
  function knock(v, ux, uz, car, at) { // v: how the rider was going; u: the way out of the car, which stands .29 from the rider
    const d = Math.min(0, v.x * ux + v.z * uz), turn = (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * .35), c = Math.cos(turn), s = Math.sin(turn), x = (v.x - 2 * d * ux) * .7, z = (v.z - 2 * d * uz) * .7, cx = car[9] || 0, cz = car[10] || 0, face = (at.x - ux * .29) * ux + (at.z - uz * .29) * uz + .45;   // face: the middle of the board never gets nearer the car than this
    const p = R.bp.clone().add(a.set(0, MID, 0).applyQuaternion(R.bq)), out = face - p.x * ux - p.z * uz; if (out > 0) { p.x += ux * out; p.z += uz * out; }
    R.loose = { p, v: new V3(x * c - z * s + cx * .5, 2.5, x * s + z * c + cz * .5), spin: new V3(Math.random() * 6 - 3, Math.random() * 8 - 4, (Math.random() < .5 ? -1 : 1) * (7 + Math.random() * 4)), t: 0, ux, uz, face, down: 0 }; R.dep = R.bs = 1; R.trick = null; }
  function fly(dt) {
    const L = R.loose, { p, v } = L, x0 = p.x, z0 = p.z; L.t += dt; v.y -= 14 * dt; p.addScaledVector(v, dt);
    const l = Math.hypot(p.x - x0, p.z - z0); if (l > 1e-4 && col.ray(x0, p.y + .1, z0, (p.x - x0) / l, 0, (p.z - z0) / l, l + .3)) { p.x = x0; p.z = z0; v.x *= -.3; v.z *= -.3; }
    const near = L.face - p.x * L.ux - p.z * L.uz; if (near > 0) { p.x += L.ux * near; p.z += L.uz * near; const n = v.x * L.ux + v.z * L.uz; if (n < 0) { v.x -= n * L.ux * 1.4; v.z -= n * L.uz * 1.4; } }
    if (L.down) { // wheels down, turned to roll the way it is going
      e.setFromQuaternion(R.bq, 'YXZ'); const h = Math.atan2(v.x, v.z), y = Math.hypot(v.x, v.z) > .5 ? h + Math.PI * Math.round((e.y - h) / Math.PI) : e.y; R.bq.slerp(qa.setFromEuler(e.set(0, y, 0)), 1 - Math.exp(-13 * dt)); const k = Math.exp(-2.6 * dt); v.x *= k; v.z *= k; }
    else { const w = L.spin.length(); R.bq.premultiply(qa.setFromAxisAngle(b.copy(L.spin).divideScalar(w), w * dt)); }
    const g = col.floor(p.x, p.z, p.y, .4).y + tip(R.bq); if (p.y <= g || L.down && p.y < g + .3) { p.y = g; if (v.y < -2.5 && !L.down) { v.y *= -.35; v.x *= .7; v.z *= .7; L.spin.multiplyScalar(.6); } else { if (v.y < 0) v.y = 0; L.down = 1; } }
    R.bp.copy(p).sub(a.set(0, MID, 0).applyQuaternion(R.bq)); }
  // called every frame by the player, after the body: draws what is being ridden, and the board on its way back into the pack
  function draw(dt, S, pos) {
    const bd = S.mode === 'board', bk = S.mode === 'bike'; if (R.loose && !(S.mode === 'down' && S.dt < S.up)) R.loose = null;   // getting up: from where it lies, the board goes back into the pack
    if (R.loose) fly(dt); else if (!bd) { R.trick = null; if (R.dep > 0) { R.dep = Math.max(0, R.dep - dt / .26); const m = 1 - R.dep; a.set(.12, 1.2, .24).applyAxisAngle(Y, S.yaw).add(pos); R.bp.lerp(a, clamp(m * .6, 0, 1)); R.bq.multiply(qa.setFromEuler(e.set(5 * dt, 0, 7 * dt))); R.bs = mix(1, .35, m); } }
    board.visible = !S.view && (bd || R.loose || R.dep > .02 && !bk) && !S.space; if (board.visible) { board.position.copy(R.bp); board.quaternion.copy(R.bq); board.scale.setScalar(R.bs); }
    bike.visible = bk && !S.space; if (bk) { bike.position.copy(R.bp); bike.quaternion.copy(R.bq); w1.rotation.x = w2.rotation.x = -R.roll; cr.rotation.x = -R.crank; } }
  const colour = h => { if (!kits.has(h)) kits.set(h, [frame(h), fork(h)]); [fr.geometry, fo.geometry] = kits.get(h); };
  return { R, board, bike, start, begin, knock, limbs, draw, colour,
    pose(dt, S, A, pos, vel, set) { (S.mode === 'board' ? onBoard : onBike)(dt, S, A, pos, vel, set); R.off.subVectors(R.seat, pos); },
    enter(mode, from) { R.trick = R.loose = null; R.face = R.stand = R.tuck = R.steer = 0; R.hy = .93; R.mount = from ? 0 : 1; R.from = from || null; if (mode === 'board') R.dep = 0; } };
}
