// rig.js: the player's body. Lofted tubes skinned to 16 bones in the vertex shader; every colour is a uniform, and changing a
// garment or hairstyle rebuilds the mesh (about a millisecond). The body faces -z, left is -x, metres.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { LIGHT, FOG, OUT, SRGB, mat } from './look.js';
export const B = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, handL: 5, armR: 6, foreR: 7, handR: 8, legL: 9, shinL: 10, footL: 11, legR: 12, shinR: 13, footR: 14, pack: 15 };
export const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 1];
export const BIND = [[0, .95, 0], [0, 1.08, 0], [0, 1.49, .005], [-.182, 1.405, 0], [-.2, 1.135, 0], [-.206, .895, 0], [.182, 1.405, 0], [.2, 1.135, 0], [.206, .895, 0], [-.088, .92, 0], [-.094, .5, 0], [-.094, .09, .01], [.088, .92, 0], [.094, .5, 0], [.094, .09, .01], [0, 1.36, .12]];
const SLOT = { top: 1, bottom: 2, skin: 3, hair: 4, pack: 5, shoes: 6, trim: 7 };
export const CHOICES = {
  build: ['Broad', 'Slim'], height: ['Short', 'Average', 'Tall'], top: ['Hoodie', 'Varsity jacket', 'Sweater', 'T-shirt'], bottom: ['Jeans', 'Joggers', 'Shorts'],
  hairStyle: ['Short', 'Messy', 'Curly', 'Long', 'Ponytail', 'Bun', 'Buzzed'], hat: ['None', 'Cap', 'Beanie', 'Top hat'], extra: ['None', 'Glasses', 'Scarf', 'GM Week mug'], bag: ['Backpack', 'None'],
};
export const COLORS = {
  cloth: ['#c8283c', '#f2eee6', '#2f3238', '#7d838a', '#33496b', '#4f7452', '#e6c25a', '#db7b3c', '#7a5a92', '#7fb0cf', '#d98ba0', '#7a5640'],
  legs: ['#4a5a74', '#2f3a4e', '#33363c', '#8a7a62', '#6b7685', '#5a5148', '#c9bda4', '#56654a'], skin: ['#f3cdab', '#e2ac83', '#c98d62', '#a86f48', '#7f5236', '#573826'],
  hair: ['#2b211c', '#1c1a1d', '#5b3d28', '#8a5f35', '#c79a55', '#e6cd90', '#a34b2b', '#8f8f94', '#d68aa6', '#5a7fae'], shoes: ['#f3eee4', '#2f3238', '#c8283c', '#33496b', '#8a6a4c', '#e6c25a'],
};
export const DEFAULT = { name: '', build: 'Broad', height: 'Average', top: 'Hoodie', bottom: 'Jeans', hairStyle: 'Messy', hat: 'None', extra: 'None', bag: 'Backpack', cTop: '#c8283c', cTrim: '#f2eee6', cBottom: '#4a5a74', cSkin: '#e2ac83', cHair: '#5b3d28', cShoes: '#f3eee4', cBag: '#33496b' };

// ---- building blocks. A ring is [x, y, z, rx, rz, boneA, boneB, weight of B]; loops share vertices so normals come out smooth
function loft(parts, rings, slot, o = {}) {
  const n = o.n || 12, e = 2 / (o.sq || 2), P = [], W = [], F = [], I = [], sg = v => Math.sign(v) * Math.abs(v) ** e, col = o.hex || '#ffffff';
  rings.forEach((r, j) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = sg(Math.cos(a)), s = sg(Math.sin(a)); if (o.axis === 'z') P.push(r[0] + c * r[3], r[1] + s * r[4], r[2]); else P.push(r[0] + c * r[3], r[1] + (o.tilt || 0) * s * r[4], r[2] + s * r[4]); W.push(r[5], r[6] ?? r[5], r[7] || 0); F.push(o.flap ? o.flap(j / (rings.length - 1), s) : 0); } });
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
  for (const [j, up] of [[0, 0], [rings.length - 1, 1]]) if (o.cap !== 0) { const r = rings[j], k = P.length / 3; P.push(r[0], r[1], r[2]); W.push(r[5], r[6] ?? r[5], r[7] || 0); F.push(o.flap ? o.flap(up, 0) : 0); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; up ? I.push(a, k, b) : I.push(a, b, k); } }
  finish(parts, P, I, W, F, slot, col);
}
function finish(parts, P, I, W, F, slot, hex) {
  const g = new THREE.BufferGeometry(), c = parseInt(hex.slice(1), 16), m = P.length / 3, C = new Uint8Array(m * 3); for (let i = 0; i < m; i++) C.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (I) g.setIndex(I); g.computeVertexNormals(); const A = new Float32Array(m * 4); for (let i = 0; i < m; i++) A.set([W[i * 3], W[i * 3 + 1], W[i * 3 + 2], slot], i * 4); g.setAttribute('aB', new THREE.BufferAttribute(A, 4)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); parts.push(g);
}
function put(parts, g, bone, slot, hex = '#ffffff', flap) { const p = g.attributes.position, W = [], F = []; for (let i = 0; i < p.count; i++) { W.push(bone, bone, 0); F.push(flap ? flap(p.getX(i), p.getY(i), p.getZ(i)) : 0); } finish(parts, Array.from(p.array), g.index ? Array.from(g.index.array) : p.array.length ? [...Array(p.count).keys()] : null, W, F, slot, hex); }
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);

export function buildBody(o) {
  const G = [], slim = o.build === 'Slim', sh = slim ? .91 : 1, wa = slim ? .88 : 1, hp = slim ? 1.03 : 1, T = o.top, tee = T === 'T-shirt', hood = T === 'Hoodie', vars = T === 'Varsity jacket', knit = T === 'Sweater';
  const bulk = tee ? .95 : hood ? 1.05 : 1, S = SLOT;
  // torso
  loft(G, [[0, .885, 0, .158 * hp * bulk, .112 * bulk, 0], [0, .90, 0, .172 * hp * bulk, .124 * bulk, 0], [0, .945, 0, .17 * hp * bulk, .122 * bulk, 0]], tee ? S.top : vars || knit ? S.trim : S.top, { n: 16, sq: 2.5, flap: (v, s) => tee || vars ? (1 - v) * .5 : 0 });
  loft(G, [[0, .94, 0, .174 * hp * bulk, .126 * bulk, 0], [0, 1.0, 0, .17 * wa * bulk, .122 * bulk, 0, 1, .3], [0, 1.08, 0, .167 * wa * bulk, .12 * bulk, 0, 1, .55], [0, 1.18, -.003, .178 * sh * bulk, .126 * bulk, 0, 1, .92], [0, 1.28, -.006, .19 * sh * bulk, .13 * bulk, 1], [0, 1.37, 0, .188 * sh * bulk, .122 * bulk, 1], [0, 1.425, .004, .15 * sh, .1, 1], [0, 1.46, .008, .092, .08, 1], [0, 1.485, .01, .066, .068, 1]], S.top, { n: 16, sq: 2.35 });
  loft(G, [[0, 1.44, .008, .056, .058, 1], [0, 1.52, .002, .053, .056, 1, 2, .6], [0, 1.57, 0, .052, .054, 2]], S.skin, { n: 10 });
  if (hood) { // hood lying on the shoulders, pocket, cords
    loft(G, [[0, 1.405, .10, .135, .055, 1], [0, 1.45, .125, .15, .075, 1], [0, 1.50, .13, .135, .072, 1], [0, 1.535, .115, .098, .05, 1], [0, 1.545, .10, .06, .025, 1]], S.top, { n: 14, flap: v => v * .6 }); put(G, new THREE.TorusGeometry(.083, .026, 7, 18).rotateX(1.25).translate(0, 1.478, .012), 1, S.top);
    put(G, new THREE.BoxGeometry(.21, .115, .02).translate(0, 1.005, -.119), 0, S.top, '#e4e4e4'); for (const x of [-.032, .032]) put(G, new THREE.CylinderGeometry(.0045, .0045, .13, 5).translate(x, 1.385, -.127), 1, S.trim, '#ffffff', (a, y) => Math.max(0, 1.44 - y) * 3); }
  if (vars) { put(G, new THREE.TorusGeometry(.076, .02, 6, 18).rotateX(1.3).translate(0, 1.468, .01), 1, S.trim); put(G, new THREE.BoxGeometry(.012, .42, .008).translate(0, 1.2, -.131), 1, S.trim); for (let i = 0; i < 5; i++) put(G, ball(.0075, .014, 1.03 + i * .085, -.134, 1, 1, .6, 6, 5), 1, 0, '#efe6d2'); }
  if (knit || tee) put(G, new THREE.TorusGeometry(.071, .012, 6, 18).rotateX(1.35).translate(0, 1.472, .01), 1, knit ? S.trim : S.top);
  // arms
  for (const g of [-1, 1]) { const a = g < 0 ? 3 : 6, x = g * .182 * sh, X = v => x + g * v, sl = vars ? S.trim : S.top, k = bulk * (slim ? .92 : 1);
    if (tee) { loft(G, [[X(-.03), 1.44, 0, .05, .05, 1, a, .5], [X(.0), 1.415, 0, .066 * k, .068 * k, a], [X(.006), 1.34, 0, .068 * k, .07 * k, a], [X(.012), 1.235, 0, .07 * k, .072 * k, a]], S.top, { n: 11, flap: v => v * .5 }); loft(G, [[X(.008), 1.29, 0, .047, .05, a], [X(.014), 1.18, 0, .043, .045, a, a + 1, .2], [X(.018), 1.12, 0, .04, .042, a, a + 1, .7], [X(.02), 1.03, 0, .039, .04, a + 1], [X(.024), .9, 0, .029, .032, a + 1]], S.skin, { n: 10 }); }
    else { loft(G, [[X(-.035), 1.44, 0, .05, .052, 1, a, .5], [X(-.002), 1.418, 0, .068 * k, .07 * k, a], [X(.005), 1.34, 0, .068 * k, .07 * k, a], [X(.012), 1.23, 0, .061 * k, .063 * k, a], [X(.016), 1.17, 0, .057 * k, .06 * k, a, a + 1, .25], [X(.018), 1.12, 0, .056 * k, .059 * k, a, a + 1, .72], [X(.02), 1.05, 0, .056 * k, .058 * k, a + 1], [X(.023), .965, 0, .051 * k, .053 * k, a + 1], [X(.024), .94, 0, .041, .043, a + 1]], sl, { n: 11 }); loft(G, [[X(.024), .945, 0, .042, .044, a + 1], [X(.024), .905, 0, .039, .041, a + 1]], vars || knit ? S.top : sl, { n: 11 }); }
    loft(G, [[X(.024), .92, 0, .026, .03, a + 1, a + 2, .5], [X(.024), .88, -.002, .024, .037, a + 2], [X(.022), .835, -.006, .022, .041, a + 2], [X(.017), .79, -.01, .019, .036, a + 2], [X(.008), .755, -.012, .015, .028, a + 2]], S.skin, { n: 9 }); put(G, new THREE.CapsuleGeometry(.012, .04, 3, 6).rotateX(-.5).translate(X(.014), .85, -.046), a + 2, S.skin); }
  // legs
  const shorts = o.bottom === 'Shorts', jog = o.bottom === 'Joggers', w = jog ? 1.08 : 1;
  loft(G, [[0, .965, 0, .155 * hp, .108, 0], [0, .91, 0, .164 * hp, .114, 0], [0, .855, .004, .158 * hp, .112, 0], [0, .815, .004, .11 * hp, .085, 0]], S.bottom, { n: 14, sq: 2.4 });
  for (const g of [-1, 1]) { const l = g < 0 ? 9 : 12, x = g * .088 * hp;
    if (shorts) { loft(G, [[x, .93, 0, .08, .098, 0, l, .6], [x, .84, 0, .09, .1, l], [x, .7, 0, .092, .1, l], [x + g * .003, .565, 0, .094, .1, l]], S.bottom, { n: 12, flap: v => v * .5 }); loft(G, [[x, .64, 0, .062, .068, l], [x + g * .004, .54, 0, .054, .058, l, l + 1, .25], [x + g * .005, .47, 0, .05, .054, l, l + 1, .75], [x + g * .006, .36, .008, .052, .058, l + 1], [x + g * .006, .2, .006, .036, .04, l + 1], [x + g * .006, .1, .006, .033, .037, l + 1]], S.skin, { n: 10 }); loft(G, [[x + g * .006, .2, .006, .039, .043, l + 1], [x + g * .006, .08, .006, .037, .041, l + 1]], 0, { n: 10, hex: '#ece7dc' }); }
    else loft(G, [[x, .93, 0, .08, .098, 0, l, .6], [x, .84, 0, .088, .096, l], [x, .7, 0, .078 * w, .085 * w, l], [x + g * .003, .57, 0, .067 * w, .072 * w, l, l + 1, .12], [x + g * .005, .5, 0, .062 * w, .067 * w, l, l + 1, .5], [x + g * .006, .43, .002, .06 * w, .066 * w, l + 1, l + 1], [x + g * .006, .3, .006, .057 * w, .063 * w, l + 1], [x + g * .006, .14, .006, (jog ? .044 : .054), (jog ? .048 : .06), l + 1], [x + g * .006, .085, .006, (jog ? .04 : .056), (jog ? .044 : .062), l + 1]], S.bottom, { n: 12 });
    const f = l + 2, X = x + g * .008; loft(G, [[X, .055, .088, .03, .028, f], [X, .068, .075, .04, .046, f], [X, .07, .03, .044, .052, f], [X, .062, -.04, .046, .044, f], [X, .048, -.105, .046, .032, f], [X, .04, -.15, .036, .022, f], [X, .036, -.168, .02, .012, f]], S.shoes, { n: 11, axis: 'z', sq: 2.5 }); loft(G, [[X, .014, .095, .034, .013, f], [X, .014, .06, .046, .014, f], [X, .014, -.03, .047, .014, f], [X, .014, -.11, .049, .014, f], [X, .016, -.165, .034, .013, f], [X, .018, -.18, .018, .009, f]], 0, { n: 10, axis: 'z', sq: 3, hex: '#fbf7ee' }); }
  // head: one sphere, narrowed at the jaw
  { const g = new THREE.SphereGeometry(.112, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = Math.max(0, -y / .112); x *= .9 - .2 * d * d; z *= 1.02 - .12 * d; y *= 1.14; if (z < 0) z -= .008 * d; p.setXYZ(i, x, y + 1.632, z - .006); } put(G, g, 2, S.skin); }
  put(G, ball(.017, 0, 1.615, -.12, .75, 1.15, 1, 8, 6), 2, S.skin); for (const g of [-1, 1]) { put(G, ball(.021, g * .1, 1.625, .004, .45, 1.15, .8, 8, 6), 2, S.skin); put(G, ball(.0125, g * .038, 1.638, -.107, .8, 1.35, .5, 8, 6), 2, 0, '#2a211d'); put(G, new THREE.BoxGeometry(.034, .007, .01).rotateZ(-g * .08).translate(g * .039, 1.667, -.108), 2, S.hair); } put(G, new THREE.BoxGeometry(.036, .006, .008).translate(0, 1.572, -.1), 2, S.skin, '#b98a80');
  hair(G, o);
  if (o.extra === 'Glasses') { for (const g of [-1, 1]) { put(G, new THREE.TorusGeometry(.026, .0035, 5, 14).translate(g * .038, 1.638, -.121), 2, 0, '#2b2725'); put(G, new THREE.BoxGeometry(.004, .004, .1).translate(g * .094, 1.641, -.065), 2, 0, '#2b2725'); } put(G, new THREE.BoxGeometry(.022, .004, .004).translate(0, 1.642, -.123), 2, 0, '#2b2725'); }
  if (o.extra === 'GM Week mug') { const b = o.bag === 'Backpack' ? 15 : 0, x = b ? .185 : .12, y = b ? 1.12 : .93, z = b ? .235 : .165; put(G, new THREE.CylinderGeometry(.04, .036, .105, 12).translate(x, y, z), b, 0, '#dcebee'); put(G, new THREE.CylinderGeometry(.0415, .04, .045, 12).translate(x, y - .005, z), b, 0, '#b3282e'); put(G, new THREE.TorusGeometry(.03, .008, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(x + .038, y, z), b, 0, '#dcebee'); put(G, new THREE.TorusGeometry(.02, .004, 5, 10).translate(x + .06, y + .045, z), b, 0, '#3a3d41'); }
  if (o.extra === 'Scarf') { put(G, new THREE.TorusGeometry(.08, .032, 8, 18).rotateX(1.42).translate(0, 1.485, .004), 1, S.trim); loft(G, [[.05, 1.48, -.1, .035, .014, 1], [.06, 1.36, -.142, .04, .013, 1], [.062, 1.2, -.142, .043, .011, 1]], S.trim, { n: 8, flap: v => v * 1.6 }); }
  if (o.bag === 'Backpack') { loft(G, [[0, 1.05, .185, .118, .055, 15], [0, 1.07, .19, .138, .072, 15], [0, 1.2, .198, .143, .082, 15], [0, 1.34, .19, .132, .07, 15], [0, 1.41, .175, .095, .045, 15]], S.pack, { n: 14, sq: 3.2 }); loft(G, [[0, 1.08, .272, .088, .018, 15], [0, 1.1, .278, .1, .026, 15], [0, 1.2, .278, .1, .026, 15], [0, 1.225, .27, .085, .015, 15]], S.pack, { n: 12, sq: 3.4, hex: '#d9d9d9' });
    for (const g of [-1, 1]) loft(G, [[g * .1, 1.40, .115, .017, .012, 1], [g * .104, 1.462, .035, .018, .012, 1], [g * .108, 1.42, -.09, .018, .01, 1], [g * .116, 1.3, -.134, .018, .009, 1], [g * .13, 1.17, -.12, .016, .009, 1], [g * .152, 1.1, .03, .013, .012, 1]], S.pack, { n: 7, hex: '#cfcfcf' }); }
  const g = mergeGeometries(G.map(q => q)); g.computeBoundingSphere(); return g;
}
function hair(G, o) {
  const s = o.hat !== 'None' && !/Long|Ponytail/.test(o.hairStyle) ? 'Buzzed' : o.hairStyle, H = SLOT.hair, y = 1.632, cap = (r, th, tilt, dy = 0, sx = .95, sz = 1.04) => put(G, new THREE.SphereGeometry(r, 18, 10, 0, 6.2832, 0, th).scale(sx, 1.12, sz).rotateX(tilt).translate(0, y + .004 + dy, .002), 2, H);
  if (s === 'Buzzed') cap(.1165, 1.62, .42);
  else { cap(.124, 1.66, .46, .004); if (s === 'Short' || s === 'Messy') { put(G, ball(.06, -.03, y + .098, -.066, 1.25, .5, .75), 2, H); put(G, ball(.05, .045, y + .096, -.062, 1, .5, .75), 2, H); }
    if (s === 'Messy') for (const [x, h, z, a, b, r] of [[-.06, .11, -.03, .6, .5, .03], [.02, .135, -.02, .2, -.3, .034], [.075, .1, .01, -.3, -.9, .03], [-.03, .13, .045, -.7, .3, .034], [.045, .12, .06, -1, -.4, .032], [-.085, .07, .04, -.6, 1.1, .03], [0, .08, .105, -1.6, 0, .034], [.07, .05, .085, -1.6, -.6, .03], [-.05, .115, -.075, 1.1, .3, .028]]) put(G, new THREE.ConeGeometry(r, .075, 7).rotateX(a).rotateZ(b).translate(x, y + h, z), 2, H, '#ffffff', () => .25);
    if (s === 'Curly') for (let i = 0; i < 34; i++) { const a = i * 2.39996, v = 1 - i / 34 * 1.18, q = Math.sqrt(Math.max(0, 1 - v * v)); const x = Math.cos(a) * q, z = Math.sin(a) * q; if (z < -.35 && v < .45) continue; put(G, ball(.036 + (i % 3) * .004, x * .108, y + .012 + v * .125, z * .112 + .008, 1, 1, 1, 8, 6), 2, H, i % 2 ? '#ffffff' : '#ececec'); }
    if (s === 'Long') loft(G, [[0, y + .07, .02, .112, .108, 2], [0, y - .02, .034, .12, .1, 2], [0, y - .12, .062, .118, .072, 2], [0, y - .22, .078, .108, .05, 2], [0, y - .3, .08, .085, .034, 2]], H, { n: 16, flap: v => v * v * 1.3 });
    if (s === 'Ponytail') { put(G, ball(.03, 0, y + .05, .125, 1, 1, 1, 9, 7), 2, SLOT.trim); loft(G, [[0, y + .05, .14, .028, .03, 2], [0, y - .01, .178, .038, .036, 2], [0, y - .11, .19, .036, .032, 2], [0, y - .21, .18, .02, .018, 2], [0, y - .25, .172, .006, .006, 2]], H, { n: 9, flap: v => v * 1.8 }); }
    if (s === 'Bun') put(G, ball(.05, 0, y + .115, .075, 1, .9, 1), 2, H); }
  if (o.hat === 'Cap') { put(G, new THREE.SphereGeometry(.126, 18, 8, 0, 6.2832, 0, 1.5).scale(.96, 1.05, 1.05).rotateX(.1).translate(0, y + .022, .002), 2, SLOT.trim); loft(G, [[0, y + .034, -.06, .085, .008, 2], [0, y + .036, -.13, .083, .008, 2], [0, y + .03, -.175, .066, .007, 2], [0, y + .024, -.195, .036, .005, 2]], SLOT.trim, { n: 10, axis: 'z', hex: '#dcdcdc' }); put(G, ball(.012, 0, y + .156, .004, 1, .6, 1, 7, 5), 2, SLOT.trim); }
  if (o.hat === 'Top hat') { const c = '#25222a'; put(G, new THREE.CylinderGeometry(.128, .118, .19, 20).translate(0, y + .165, .004), 2, 0, c); put(G, new THREE.CylinderGeometry(.19, .19, .012, 22).scale(.92, 1, 1.04).translate(0, y + .068, .002), 2, 0, c); put(G, new THREE.CylinderGeometry(.1215, .1205, .04, 20).translate(0, y + .095, .004), 2, SLOT.trim); }
  if (o.hat === 'Beanie') { put(G, new THREE.SphereGeometry(.131, 18, 9, 0, 6.2832, 0, 1.55).scale(.96, 1.18, 1.03).rotateX(.22).translate(0, y + .022, .004), 2, SLOT.trim); put(G, new THREE.TorusGeometry(.121, .02, 8, 22).scale(.96, 1.03, 1).rotateX(1.5708 + .22).translate(0, y + .03, .002), 2, SLOT.trim, '#dadada'); }
}

export function bodyMaterial() {
  const bones = Array.from({ length: 16 }, () => new THREE.Matrix4()), cols = Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1));
  return mat({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uB: { value: bones }, uC: { value: cols }, uAir: { value: new THREE.Vector4() } },
    vertexShader: `${SRGB} uniform mat4 uB[16]; uniform vec3 uC[8]; uniform vec4 uAir; uniform float uTime; attribute vec4 aB; attribute float aF; varying vec3 vW, vN, vC;
      void main() { mat4 m = uB[int(aB.x + .5)] * (1. - aB.z) + uB[int(aB.y + .5)] * aB.z; vec4 w = m * vec4(position, 1.); float s = uAir.w; w.xyz += uAir.xyz * aF * (.055 + .035 * sin(uTime * (9. + s * 14.) + position.y * 22. + position.x * 9.)) * s; vW = w.xyz; vN = normalize(mat3(m) * normal);
        vec3 t = uC[int(aB.w + .5)]; vC = lin(color * t); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHT}${FOG} varying vec3 vW, vN, vC; void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW); float sh = shadowAt(vW, n); vec3 c = light(vC, n, sh); c += uGlow * (vC * .4 + .03) * pow(1. - max(dot(n, V), 0.), 3.) * sh; c += (vC * vec3(.10, .115, .16) + vec3(.012, .016, .03) * pow(1. - max(dot(n, V), 0.), 2.)) * (1. - uDay);   // you never lose sight of yourself at night
      ${OUT('fog(c, vW)')} }` });
}
