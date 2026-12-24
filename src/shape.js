// shape.js: the building blocks of the player's body and hair, shared by rig.js and hair.js. `parts` collects geometries; set parts.tex to a
// fabric number (0 plain) and everything added next wears it. h: two numbers a point for hair, how far it sways (0 root, 1 tip) and its phase.
import * as THREE from 'three';
export const SLOT = { top: 1, bottom: 2, skin: 3, hair: 4, pack: 5, shoes: 6, trim: 7 };
export const SKULL = { y: 1.645, z: -.007, rx: .111, ry: .14, rz: .125, chin: 1.504 };   // the head without hair, an egg narrowed at the jaw
export const bigger = g => g.translate(0, -SKULL.chin, 0).scale(1.1, 1.1, 1.1).translate(0, SKULL.chin, 0);   // what was drawn for the old, smaller head
// ---- building blocks. A ring is [x, y, z, rx, rz, boneA, boneB, weight of B]; loops share vertices so normals come out smooth
export function loft(parts, rings, slot, o = {}) {
  const n = o.n || 12, e = 2 / (o.sq || 2), P = [], W = [], F = [], I = [], sg = v => Math.sign(v) * Math.abs(v) ** e, col = o.hex || '#ffffff';
  rings.forEach((r, j) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = sg(Math.cos(a)), s = sg(Math.sin(a)); if (o.axis === 'z') P.push(r[0] + c * r[3], r[1] + s * r[4], r[2]); else P.push(r[0] + c * r[3], r[1] + (o.tilt || 0) * s * r[4], r[2] + s * r[4]); W.push(r[5], r[6] ?? r[5], r[7] || 0); F.push(o.flap ? o.flap(j / (rings.length - 1), s) : 0); } });
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
  for (const [j, up] of [[0, 0], [rings.length - 1, 1]]) if (o.cap !== 0) { const r = rings[j], k = P.length / 3; P.push(r[0], r[1], r[2]); W.push(r[5], r[6] ?? r[5], r[7] || 0); F.push(o.flap ? o.flap(up, 0) : 0); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; up ? I.push(a, k, b) : I.push(a, b, k); } }
  finish(parts, P, I, W, F, slot, col);
}
export function finish(parts, P, I, W, F, slot, hex, h) {
  const g = new THREE.BufferGeometry(), c = parseInt(hex.slice(1), 16), m = P.length / 3, C = new Uint8Array(m * 3); for (let i = 0; i < m; i++) C.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (I) g.setIndex(I); g.computeVertexNormals(); const A = new Float32Array(m * 4); for (let i = 0; i < m; i++) A.set([W[i * 3], W[i * 3 + 1], W[i * 3 + 2], slot], i * 4); g.setAttribute('aB', new THREE.BufferAttribute(A, 4)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h || new Float32Array(m * 2), 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(new Float32Array(m).fill(parts.tex || 0), 1)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); parts.push(g);
}
export function put(parts, g, bone, slot, hex = '#ffffff', flap) { const p = g.attributes.position, W = [], F = []; for (let i = 0; i < p.count; i++) { W.push(bone, bone, 0); F.push(flap ? flap(p.getX(i), p.getY(i), p.getZ(i)) : 0); } finish(parts, Array.from(p.array), g.index ? Array.from(g.index.array) : p.array.length ? [...Array(p.count).keys()] : null, W, F, slot, hex); }
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);
