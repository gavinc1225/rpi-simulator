// glider.js: the cloth wing. wingFrame() says where it is while it leaves the backpack, unfolds overhead and folds away again (anim.js hangs the
// arms from its two grips); createGlider() draws it. Wing space: the grip bar is the origin, +x right, -z ahead, the cloth above.
import * as THREE from 'three';
import { solidMaterial, paint } from './look.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
export const OPEN = .5, CLOSE = .5;   // seconds
export const grip = o => mix(.055, .29, clamp(o, 0, 1));                    // how far each hand is from the middle of the bar
export const lift = t => clamp(t / .55, 0, 1) ** .7;                        // how much the cloth carries: it bites as soon as it leaves the pack
export const newWing = () => ({ t: 0, out: 0, open: 0, wr: 0, wl: 0, size: 1, pos: new V3(), q: new Q4() });
const e = new THREE.Euler(0, 0, 0, 'YXZ'), qA = new Q4(), qB = new Q4(), a = new V3(), b = new V3(), c = new V3(), d = new V3();
// chest: { p, q } of the chest bone; mid: point between the shoulders
export function wingFrame(W, dt, on, chestP, chestQ, mid, yaw, tilt, sp) {
  W.t = clamp(W.t + (on ? dt / OPEN : -dt / CLOSE), 0, 1); if (W.t <= 0) { W.open = W.out = W.wr = W.wl = 0; return false; }
  W.out = ease(clamp(W.t / .5, 0, 1)); const u = clamp((W.t - .34) / .66, 0, 1); W.open = on ? 1 - (1 - u) ** 2 * (1 - 2.1 * u) : ease(u);   // a small overshoot as the cloth fills
  const f = clamp(sp / 19, 0, 1); qB.setFromEuler(e.set(-.03 - .15 * f + .4 * (1 - clamp(W.open, 0, 1)), yaw, tilt)); qA.copy(chestQ).multiply(W.q.setFromEuler(e.set(Math.PI / 2, 0, 0))); W.q.copy(qA).slerp(qB, ease(clamp((W.out - .25) / .75, 0, 1)));
  a.set(0, .13, .2).applyQuaternion(chestQ).add(chestP); b.set(0, .85, .34).applyQuaternion(chestQ).add(chestP); d.set(0, .485, -.1).applyQuaternion(qB).add(mid); c.set(0, .28, .34).applyQuaternion(qB).add(d);   // pack, above the pack, behind the head, overhead
  const s = W.out, r = 1 - s; W.pos.copy(a).multiplyScalar(r * r * r).addScaledVector(b, 3 * r * r * s).addScaledVector(c, 3 * r * s * s).addScaledVector(d, s * s * s); W.size = mix(.55, 1, clamp(W.out / .3, 0, 1)); return true;
}
// puts one hand on its grip: upper arm, forearm and hand are solved from the shoulder to the bar. side: -1 left, 1 right
const s0 = new V3(), g0 = new V3(), dir = new V3(), pole = new V3(), hd = new V3(), hz = new V3(), el = new V3(), wr = new V3(), r0 = new V3(), y = new V3(), z = new V3(), x = new V3(), M = new THREE.Matrix4(), qt = new Q4(), qc = new Q4();
export function along(rest, to, zref) { y.copy(to).negate(); z.copy(zref).addScaledVector(y, -zref.dot(y)).normalize(); x.crossVectors(y, z); qt.setFromRotationMatrix(M.makeBasis(x, y, z)); r0.copy(rest).applyQuaternion(qt); return qt.premultiply(qc.setFromUnitVectors(r0, to)); }
const R1 = [new V3(), new V3()], R2 = [new V3(), new V3()], RH = new V3(0, -1, 0);
export function holdGrip(W, side, w, arm, BIND, wp, wq, chestQ) {
  if (w < .002) return; const k = side > 0 ? 1 : 0, B1 = R1[k].set(...BIND[arm + 1]).sub(r0.set(...BIND[arm])), B2 = R2[k].set(...BIND[arm + 2]).sub(r0.set(...BIND[arm + 1])), L1 = B1.length(), L2 = B2.length(), n1 = B1.clone().normalize(), n2 = B2.clone().normalize();
  hd.set(0, .8, -.6).applyQuaternion(W.q); hz.set(side, 0, 0).applyQuaternion(W.q);                  // fingers go up and over the bar, thumbs toward the middle
  g0.set(side * grip(W.open), 0, 0).applyQuaternion(W.q).add(W.pos); a.set(0, .6, .8).applyQuaternion(W.q); wr.copy(g0).addScaledVector(hd, -.07).addScaledVector(a, .026);   // the bar lies in the palm
  s0.copy(wp[arm]); dir.subVectors(wr, s0); const D = clamp(dir.length(), .12, (L1 + L2) * .998); dir.normalize(); pole.set(side * .35, .9, -.7).applyQuaternion(chestQ); b.set(side * .85, -.15, -.45).applyQuaternion(W.q); pole.lerp(b, clamp(W.out * 1.3 - .3, 0, 1)); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1); el.copy(s0).addScaledVector(dir, L1 * ca).addScaledVector(pole, L1 * Math.sqrt(1 - ca * ca)); wr.copy(s0).addScaledVector(dir, D);
  c.subVectors(el, s0).normalize(); wq[arm].slerp(along(n1, c, pole), w); c.subVectors(wr, el).normalize(); d.copy(pole).lerp(hz, .5); wq[arm + 1].slerp(along(n2, c, d), w); wq[arm + 2].slerp(along(RH, hd, hz), w);
  wp[arm + 1].copy(B1).applyQuaternion(wq[arm]).add(wp[arm]); wp[arm + 2].copy(B2).applyQuaternion(wq[arm + 1]).add(wp[arm + 1]);
}

export function createGlider(scene) {
  const NX = 16, NZ = 5, group = new THREE.Group(), pos = new Float32Array(NX * NZ * 18), nor = new Float32Array(NX * NZ * 18), col = new Uint8Array(NX * NZ * 18), P = new Float32Array((NX + 1) * (NZ + 1) * 3), N = new Float32Array(P.length), id = (i, j) => (i * (NZ + 1) + j) * 3;
  for (let i = 0, o = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const edge = j === 0 || i === 0 || i === NX - 1, hue = edge ? [168, 38, 56] : (i >> 1) % 2 ? [244, 236, 222] : [206, 58, 66]; for (let k = 0; k < 6; k++, o += 3) col.set(hue, o); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 3); pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  const cloth = new THREE.Mesh(g, solidMaterial({ side: THREE.DoubleSide })); cloth.frustumCulled = false; cloth.userData.cast = true; group.add(cloth);
  const rods = new THREE.InstancedMesh(paint(new THREE.CylinderGeometry(1, 1, 1, 7), '#5d4033'), solidMaterial(), 10); rods.frustumCulled = false; group.add(rods); group.visible = false; scene.add(group);
  // the cloth: folded it is a narrow bundle of pleats, open it is an arched wing with swept tips. u -1..1 across, v 0..1 front to back
  const at = (out, u, v, o, i, T, wind) => { const k = Math.max(0, o), full = u * u; return out.set(u * 1.8 * mix(.05, 1, k), mix(.05, .38, k) + k * (.5 * (1 - full) + .13 * Math.sin(v * Math.PI) * (1 - full * .5)) + (i % 2 ? .035 : -.035) * Math.max(0, 1 - k) + Math.sin(T * 11 + v * 5 + u * 7) * .02 * v * k * wind, (v - .42) * (1.38 - .5 * full) * mix(.34, 1, k) + Math.abs(u) * .24 * k); };
  const p = new V3(), q1 = new V3(), q2 = new V3(), m = new THREE.Matrix4(), qr = new Q4(), sc = new V3(), UP = new V3(0, 1, 0), rod = (i, A, B, r) => { sc.subVectors(B, A); const L = sc.length() || .001; qr.setFromUnitVectors(UP, sc.divideScalar(L)); rods.setMatrixAt(i, m.compose(p.addVectors(A, B).multiplyScalar(.5), qr, sc.set(r, L, r))); };
  return { group, update(W, wind, time) {
    group.visible = W.t > 0; if (!group.visible) return; const o = W.open; group.position.copy(W.pos); group.quaternion.copy(W.q); group.scale.setScalar(W.size);
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) at(p, i / NX * 2 - 1, j / NZ, o, i, time, wind).toArray(P, id(i, j));
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const i0 = id(Math.max(0, i - 1), j), i1 = id(Math.min(NX, i + 1), j), j0 = id(i, Math.max(0, j - 1)), j1 = id(i, Math.min(NZ, j + 1)); q1.set(P[i1] - P[i0], P[i1 + 1] - P[i0 + 1], P[i1 + 2] - P[i0 + 2]); q2.set(P[j1] - P[j0], P[j1 + 1] - P[j0 + 1], P[j1 + 2] - P[j0 + 2]); q2.cross(q1).normalize().toArray(N, id(i, j)); }
    let w = 0; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) for (const s of [id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)]) { for (let k = 0; k < 3; k++, w++) { pos[w] = P[s + k]; nor[w] = N[s + k]; } } pa.needsUpdate = na.needsUpdate = true;
    const h = grip(o), end = h + mix(.03, .1, clamp(o, 0, 1)), A = new V3(), B = new V3(); rod(0, A.set(-end, 0, 0), B.set(end, 0, 0), .0125); let n = 1;
    for (const s of [-1, 1]) { rod(n++, A.set(s * (h - .055), 0, 0), B.set(s * (h + .055), 0, 0), .02); at(B, s * .56, .42, o, 0, time, 0); rod(n++, A.set(s * end, 0, 0), B, .0105); at(B, s * .14, .3, o, 0, time, 0); rod(n++, A, B, .0085); at(A, s * .56, .02, o, 0, time, 0); at(B, s * .56, .95, o, 0, time, 0); A.y -= .035 * o; B.y -= .035 * o; rod(n++, A, B, .009); }
    at(A, 0, .02, o, 0, time, 0); at(B, 0, .97, o, 0, time, 0); A.y -= .03 * o; B.y -= .03 * o; rod(n, A, B, .010); rods.instanceMatrix.needsUpdate = true; } };
}
