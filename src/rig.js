// rig.js: the player's body, face and clothes. Lofted tubes and thin sheets skinned to 16 bones in the vertex shader; every colour is a
// uniform, and changing a garment or hairstyle rebuilds the mesh (about a millisecond). The body faces -z, left is -x, metres.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { LIGHT, FOG, OUT, SRGB, mat } from './look.js';
import { SLOT, SKULL, loft, finish, put, ball } from './shape.js';
import { hair, STYLES, SWAY } from './hair.js';
export const B = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, handL: 5, armR: 6, foreR: 7, handR: 8, legL: 9, shinL: 10, footL: 11, legR: 12, shinR: 13, footR: 14, pack: 15 };
export const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 1];
export const BIND = [[0, .95, 0], [0, 1.08, 0], [0, 1.49, .005], [-.182, 1.405, 0], [-.2, 1.135, 0], [-.206, .895, 0], [.182, 1.405, 0], [.2, 1.135, 0], [.206, .895, 0], [-.088, .92, 0], [-.094, .5, 0], [-.094, .09, .01], [.088, .92, 0], [.094, .5, 0], [.094, .09, .01], [0, 1.36, .12]];
export const CHOICES = {
  build: ['Broad', 'Slim'], height: ['Short', 'Average', 'Tall'], top: ['Hoodie', 'Varsity jacket', 'Flannel', 'Puffer vest', 'Denim jacket', 'Hockey jersey', 'Sweater', 'T-shirt'],
  bottom: ['Jeans', 'Cargo pants', 'Joggers', 'Shorts', 'Skirt', 'Overalls'], shoes: ['Sneakers', 'High-tops', 'Boots'],
  hairStyle: STYLES, hat: ['None', 'Cap', 'Beanie', 'Bucket hat', 'Top hat'], extra: ['None', 'Glasses', 'Headphones', 'Scarf', 'GM Week mug'], bag: ['Backpack', 'Messenger', 'None'],
};
export const COLORS = {
  cloth: ['#c8283c', '#f2eee6', '#2f3238', '#7d838a', '#33496b', '#4f7452', '#e6c25a', '#db7b3c', '#7a5a92', '#7fb0cf', '#d98ba0', '#7a5640', '#2f7a78', '#8e3346'],
  legs: ['#4a5a74', '#2f3a4e', '#33363c', '#8a7a62', '#6b7685', '#5a5148', '#c9bda4', '#56654a'], skin: ['#f3cdab', '#e2ac83', '#c98d62', '#a86f48', '#7f5236', '#573826'],
  hair: ['#2b211c', '#1c1a1d', '#5b3d28', '#8a5f35', '#c79a55', '#e6cd90', '#a34b2b', '#8f8f94', '#d68aa6', '#5a7fae'], shoes: ['#f3eee4', '#2f3238', '#c8283c', '#33496b', '#8a6a4c', '#e6c25a'],
};
export const DEFAULT = { name: '', build: 'Broad', height: 'Average', top: 'Varsity jacket', bottom: 'Jeans', shoes: 'Sneakers', hairStyle: 'Messy', hat: 'None', extra: 'None', bag: 'Backpack', cTop: '#c8283c', cTrim: '#f2eee6', cBottom: '#4a5a74', cSkin: '#e2ac83', cHair: '#5b3d28', cShoes: '#f3eee4', cBag: '#33496b' };

// ---- body shapes: rows of [height, place in the bone chain, x outwards, z, half width, half depth]. Bone place 1.5 is halfway from chain[1] to chain[2]
const TORSO = [[.86, 0, 0, .008, .162, .114], [.94, 0, 0, .006, .159, .112], [1.0, .25, 0, .002, .150, .105], [1.07, .55, 0, 0, .149, .104], [1.14, .85, 0, -.004, .158, .111], [1.21, 1, 0, -.008, .172, .122], [1.28, 1, 0, -.009, .183, .126], [1.34, 1, 0, -.004, .186, .119], [1.385, 1, 0, .002, .174, .104], [1.42, 1, 0, .006, .142, .089], [1.448, 1, 0, .008, .096, .070], [1.463, 1, 0, .008, .054, .055]];
const ARM = [[.875, 2.8, .024, -.001, .023, .028], [.9, 2.5, .024, -.001, .025, .027], [.93, 2.15, .023, -.001, .030, .030], [.99, 2, .022, -.002, .040, .040], [1.05, 2, .021, -.002, .047, .048], [1.1, 1.8, .019, 0, .045, .048], [1.135, 1.5, .018, .002, .043, .049], [1.17, 1.2, .017, 0, .044, .047], [1.2, 1, .016, 0, .045, .048], [1.28, 1, .012, 0, .050, .054], [1.35, 1, .008, 0, .056, .061], [1.385, .8, -.001, .001, .056, .062], [1.415, .4, -.022, .003, .046, .053], [1.433, 0, -.052, .004, .022, .034]];
const LEG = [[.07, 2.8, .006, .008, .035, .039], [.09, 2.4, .006, .008, .036, .040], [.14, 2, .006, .008, .037, .040], [.22, 2, .006, .008, .044, .050], [.32, 2, .006, .012, .054, .066], [.4, 2, .006, .009, .058, .068], [.465, 1.8, .006, .002, .058, .064], [.5, 1.5, .005, -.001, .059, .065], [.535, 1.2, .004, 0, .061, .066], [.6, 1, .003, -.001, .067, .072], [.7, 1, .002, -.005, .078, .086], [.8, 1, .001, -.005, .088, .098], [.88, .95, 0, .002, .089, .103], [.935, .55, 0, .004, .078, .095]];
const mix = (a, b, t) => a + (b - a) * t;
const row = (P, y) => { let i = 0; while (i < P.length - 2 && P[i + 1][0] < y) i++; const a = P[i], b = P[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return a.map((v, j) => mix(v, b[j], t)); };
const skin = (chain, k) => { const i = Math.min(chain.length - 2, Math.floor(k)); return [chain[i], chain[i + 1], Math.min(1, k - i)]; };

// ---- sheets: a grid of points f(u, v) -> [x, y, z, boneA, boneB, weight, flap]
function sheet(G, nu, nv, f, slot, hex = '#ffffff') {
  const P = [], W = [], F = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(p[0], p[1], p[2]); W.push(p[3], p[4] ?? p[3], p[5] || 0); F.push(p[6] || 0); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  finish(G, P, I, W, F, slot, hex);
}
// a flat band along points [x, y, z, boneA, boneB, weight, flap], `w` wide across the direction [ax, ay, az]
function band(G, pts, w, slot, hex, across = [1, 0, 0]) { sheet(G, 1, pts.length - 1, (u, v) => { const p = pts[Math.round(v * (pts.length - 1))].slice(), k = (u - .5) * w; for (let i = 0; i < 3; i++) p[i] += across[i] * k; return p; }, slot, hex); }

export function buildBody(o) {
  const G = [], S = SLOT, slim = o.build === 'Slim', sh = slim ? .9 : 1, wa = slim ? .89 : 1, hp = slim ? 1.02 : 1, T = o.top, Bt = o.bottom;
  const tee = T === 'T-shirt', hood = T === 'Hoodie', vars = T === 'Varsity jacket', flan = T === 'Flannel', puff = T === 'Puffer vest', den = T === 'Denim jacket', hock = T === 'Hockey jersey', knit = T === 'Sweater';
  const overalls = Bt === 'Overalls', skirt = Bt === 'Skirt', shorts = Bt === 'Shorts', jog = Bt === 'Joggers', cargo = Bt === 'Cargo pants';
  const off = tee ? .0045 : hood ? .013 : vars ? .011 : flan ? .008 : den ? .009 : hock ? .022 : .006, fab = flan ? 1 : knit || puff ? 2 : den ? 3 : 0;
  const hem = overalls ? .97 : hock ? .865 : tee ? .945 : den ? .955 : .93;

  // ---- torso. torso(y) is a ring of it, onT() a point on its front (side -1) or back (1), `d` above the cloth
  const trow = y => { const r = row(TORSO, y), k = y < 1.07 ? mix(hp, wa, Math.max(0, (y - .94) / .13)) : mix(wa, sh, Math.min(1, (y - 1.07) / .2)); return { k: skin([0, 1], r[1]), z: r[3], rx: r[4] * k, rz: r[5] * (slim ? .96 : 1) }; };
  const fit = y => off * Math.min(1, Math.max(.25, (1.47 - y) / .08)), torso = (y, d = fit(y)) => { const r = trow(y); return [0, y, r.z, r.rx + d, r.rz + d, ...r.k]; };
  const onT = (x, y, side, d = .004, flap = 0) => { const r = trow(y), rx = r.rx + fit(y) + d, c = Math.min(.98, Math.abs(x) / rx); return [Math.sign(x) * c * rx, y, r.z + side * (r.rz + fit(y) + d) * (1 - c ** 2.35) ** (1 / 2.35), ...r.k, flap]; };
  const patch = (x0, x1, y0, y1, side, d, slot, hex, nx = 6, ny = 6) => sheet(G, nx, ny, (u, v) => { const y = mix(y0, y1, v); return onT(mix(x0.call ? x0(y) : x0, x1.call ? x1(y) : x1, u), y, side, d); }, slot, hex);
  const hoop = (y, h, d, slot, hex, flap) => loft(G, [torso(y, fit(y) + d), torso(y + h, fit(y + h) + d)], slot, { n: 18, sq: 2.35, cap: 0, hex, flap });
  const collar = (r, tube, y, slot, hex, tilt = 1.36) => put(G, new THREE.TorusGeometry(r, tube, 5, 16).rotateX(tilt).translate(0, y, .006), 1, slot, hex);
  G.tex = fab;
  const ys = [hem, hem + .03, 1.0, 1.07, 1.14, 1.21, 1.28, 1.34, 1.385, 1.42, 1.448, 1.463].filter((y, i, a) => !i || y > a[i - 1] + .004);
  loft(G, ys.map((y, i) => torso(y, fit(y) + (!i && !tee ? .005 : 0))), puff ? S.trim : S.top, { n: 18, sq: 2.35, flap: v => Math.max(0, .15 - v) * (hock ? 3 : 1.2) });
  G.tex = 0;

  // ---- arms
  const sleeveEnd = tee ? 1.235 : flan ? 1.155 : .925, slv = tee ? .006 : hood ? .011 : vars ? .008 : hock ? .017 : flan ? .008 : den ? .007 : .005, sleeveSlot = vars || puff ? S.trim : S.top;
  for (const g of [-1, 1]) {
    const a = g < 0 ? 3 : 6, chain = [1, a, a + 1, a + 2], x0 = g * .182 * sh, ring = (y, d = 0, k = 1) => { const r = row(ARM, y); return [x0 + g * r[2], y, r[3], r[4] * k + d, r[5] * k + d, ...skin(chain, r[1])]; };
    const tube = (list, slot, hex, n = 11, cap) => loft(G, list, slot, { n, hex, cap });
    G.tex = puff ? 2 : fab;
    const top = [1.433, 1.413, 1.385, 1.35, 1.28].map(y => ring(y, y > 1.4 ? slv * .4 : slv, slim ? .93 : 1));
    if (tee) tube([ring(1.235, slv + .006), ...top.reverse()], S.top);
    else {
      const low = flan ? [ring(1.155, .012), ring(1.17, .014), ring(1.185, .007), ring(1.2, .012), ring(1.215, slv)]   // rolled to the elbow
        : [ring(.925, slv + .004), ring(.955, slv + .006), ring(.972, slv), ring(.99, slv + .006), ring(1.02, slv + .002), ring(1.05, slv), ring(1.1, slv + .005), ring(1.135, slv - .001), ring(1.17, slv + .006), ring(1.2, slv)];
      tube([...low, ...top.reverse()], sleeveSlot);
    }
    G.tex = 0;
    if (sleeveEnd > 1) tube([ring(.875, 0, .98), ring(.9), ring(.93), ring(.99), ring(1.05), ring(1.1), ring(1.135), ring(1.17), ring(Math.min(1.2, sleeveEnd + .02)), ...(tee ? [ring(1.255, -.004)] : [])], S.skin, '#ffffff', 10);
    else tube([ring(.875, 0, .98), ring(.9), ring(.94, -.002)], S.skin, '#ffffff', 10);
    const cuff = (y0, y1, d, slot, hex) => tube([ring(y0, d), ring((y0 + y1) / 2, d + .0015), ring(y1, d)], slot, hex, 11, 0);
    if (vars || hood || knit || hock || puff || den) cuff(.915, .955, vars ? .014 : slv + .006, vars || hood ? S.trim : sleeveSlot, hood || knit || puff ? '#dddddd' : '#ffffff');
    if (vars) { cuff(.928, .937, .016, S.top); }
    if (tee) cuff(1.232, 1.247, slv + .0075, S.trim);
    if (hock) { cuff(.995, 1.03, slv + .007, S.trim); cuff(1.045, 1.058, slv + .007, S.trim); }
    if (knit) cuff(1.29, 1.315, slv + .004, S.trim);
    // hand: wrist, palm, three fingers, thumb in front. Palms face the legs. aH marks what closes into a fist: -1 finger, -2 thumb, and the finger's middle line
    const h = a + 2, cx = x0 + g * .024, closes = kind => { const m = G[G.length - 1].attributes.aH; for (let i = 0; i < m.count; i++) m.setXY(i, -kind, Math.abs(cx)); };
    loft(G, [[cx, .903, -.001, .022, .026, a + 1, h, .5], [cx, .87, -.003, .020, .035, h], [cx, .835, -.005, .020, .041, h], [cx - g * .002, .805, -.006, .017, .040, h]], S.skin, { n: 10, sq: 2.4 });
    for (const [z, l] of [[-.033, .082], [-.006, .09], [.021, .076]]) { loft(G, [[cx - g * .001, .815, z, .012, .0138, h], [cx - g * .002, .815 - l * .3, z, .0114, .0135, h], [cx - g * .004, .815 - l * .55, z, .0105, .013, h], [cx - g * .009, .815 - l * .8, z, .0095, .0115, h], [cx - g * .014, .815 - l, z, .005, .006, h]], S.skin, { n: 7 }); closes(1); }
    loft(G, [[cx - g * .006, .868, -.024, .016, .018, h], [cx - g * .012, .835, -.046, .012, .0135, h], [cx - g * .015, .8, -.055, .0095, .011, h], [cx - g * .016, .783, -.057, .005, .006, h]], S.skin, { n: 7 }); closes(2);
  }

  // ---- details of the top
  const open = (w0, w1, slot, y0 = hem + .012) => { const w = y => mix(w0, w1, Math.min(1, Math.max(0, (y - y0) / (1.45 - y0)))); patch(y => -w(y), w, y0, 1.455, -1, .004, slot, '#ffffff', 4, 9);
    for (const g of [-1, 1]) band(G, [y0, 1.0, 1.07, 1.14, 1.21, 1.28, 1.34, 1.385, 1.42, 1.452].map(y => onT(g * (w(y) + .008), y, -1, .008)), .018, S.top, '#e6e6e6'); };
  const flaps = (y, w, hex) => { for (const g of [-1, 1]) sheet(G, 4, 2, (u, v) => { const p = onT(g * mix(.02, w * trow(1).rx, u), y, -1, .006); p[1] = y + .012 - v * (.075 - .02 * Math.abs(u - .5)); p[2] -= v * .006; p[3] = p[4] = 0; p[6] = v * .35; return p; }, S.top, hex); };
  const points = (y, slot, hex) => { for (const g of [-1, 1]) sheet(G, 2, 2, (u, v) => [g * mix(.02 + v * .02, .062 + v * .055, u), y - v * .058 * (.55 + u * .45), mix(-.058, -.052, u) - v * .068, 1], slot, hex); collar(.064, .014, y + .002, slot, hex); };
  if (hood) {
    loft(G, [[0, 1.305, .132, .03, .012, 1], [0, 1.345, .14, .085, .032, 1], [0, 1.40, .132, .12, .055, 1], [0, 1.455, .112, .128, .062, 1], [0, 1.495, .09, .112, .052, 1], [0, 1.515, .07, .075, .03, 1]], S.top, { n: 16, flap: v => (1 - v) * .4 });
    loft(G, [[0, 1.40, .175, .012, .006, 1], [0, 1.46, .174, .06, .012, 1], [0, 1.505, .132, .072, .02, 1]], S.top, { n: 10, hex: '#b4b4b4' });   // the opening
    collar(.066, .024, 1.467, S.top, '#e8e8e8', 1.3);
    patch(y => -(.112 - (y - .955) * .25), y => .112 - (y - .955) * .25, .955, 1.085, -1, .009, S.top, '#dedede');
    for (const g of [-1, 1]) { band(G, [onT(g * .1, .955, -1, .013), onT(g * .068, 1.085, -1, .013)], .012, S.trim);
      band(G, [1.445, 1.40, 1.35, 1.30, 1.265].map((y, i) => onT(g * (.028 + i * .002), y, -1, .014, i * i * .07)), .009, S.trim); put(G, ball(.008, ...onT(g * .036, 1.258, -1, .015).slice(0, 3), 1, 1.6, 1, 6, 5), 1, S.trim, '#ffffff', () => 1.1); }
  }
  if (vars) {
    collar(.058, .012, 1.458, S.top, '#ffffff'); collar(.064, .0055, 1.452, S.trim);
    hoop(hem - .004, .045, .009, S.top, '#d8d8d8'); hoop(hem + .006, .009, .0115, S.trim); hoop(hem + .024, .007, .0115, S.trim);
    patch(-.005, .005, hem + .045, 1.44, -1, .006, S.trim, '#ffffff', 1, 8); for (let i = 0; i < 5; i++) { const p = onT(0, 1.03 + i * .088, -1, .008); put(G, ball(.0075, p[0], p[1], p[2], 1, 1, .5, 8, 5), 1, 0, '#c9c2b2'); }
    for (const [w, h, d, slot] of [[.031, .033, .007, S.trim]]) sheet(G, 16, 2, (u, v) => { const c = Math.cos(u * 6.2832), s = Math.sin(u * 6.2832), q = v => Math.sign(v) * Math.abs(v) ** .55; return onT(-.084 + q(c) * w * Math.min(1, v * 1.5), 1.272 + q(s) * h * Math.min(1, v * 1.5), -1, d); }, slot);
    for (const g of [-1, 1]) band(G, [onT(g * .085, 1.04, -1), onT(g * .12, 1.13, -1)], .012, S.trim);
  }
  if (flan) { G.tex = 0; open(.038, .045, S.trim); G.tex = 1; flaps(hem, .82, '#ffffff'); points(1.47, S.top, '#ffffff'); patch(.052, .12, 1.21, 1.28, -1, .007, S.top, '#e0e0e0', 3, 2); G.tex = 0; collar(.056, .008, 1.478, S.trim, '#dddddd'); }
  if (den) { open(.024, .04, S.trim); G.tex = 3; points(1.47, S.top, '#dcdcdc'); hoop(hem - .003, .035, .006, S.top, '#cfcfcf');
    for (const g of [-1, 1]) { patch(g * .06, g * .135, 1.19, 1.275, -1, .007, S.top, '#d6d6d6', 3, 2); patch(g * .055, g * .14, 1.262, 1.292, -1, .011, S.top, '#bdbdbd', 3, 1); const p = onT(g * .098, 1.272, -1, .013); put(G, ball(.0065, p[0], p[1], p[2], 1, 1, .5, 6, 4), 1, 0, '#c99a55');
      band(G, [hem + .03, 1.07, 1.14, 1.19].map(y => onT(g * .098, y, -1, .006)), .006, S.top, '#b4b4b4'); band(G, [hem + .03, 1.07, 1.14, 1.21].map(y => onT(g * .07, y, 1, .005)), .006, S.top, '#b4b4b4'); }
    patch(-.155, .155, 1.315, 1.322, 1, .006, S.top, '#b4b4b4', 8, 1); patch(-.15, .15, 1.315, 1.322, -1, .012, S.top, '#b4b4b4', 8, 1); G.tex = 0; }
  if (puff) {
    const y0 = .935, step = .098, ring = i => { const y = Math.min(1.43, y0 + i * step / 3); return torso(y, fit(y) + .01 + .017 * Math.sin((i % 3) / 3 * Math.PI) ** .6 - (i >= 15 ? .006 : 0)); };
    G.tex = 4; loft(G, Array.from({ length: 16 }, (_, i) => ring(i)), S.top, { n: 18, sq: 2.35, flap: v => Math.max(0, .1 - v) * 2 });
    collar(.077, .022, 1.458, S.top, '#e4e4e4'); G.tex = 0; patch(-.0045, .0045, y0 + .02, 1.415, -1, .031, 0, '#3a3c40', 1, 10);
    for (const g of [-1, 1]) band(G, [onT(g * .08, 1.015, -1, .032), onT(g * .12, 1.09, -1, .03)], .009, S.trim);
    collar(.056, .012, 1.485, S.trim, '#ffffff');
  }
  if (hock) {
    for (const side of [-1, 1]) { patch(y => -.19 + Math.max(0, y - 1.4) * .9, y => .19 - Math.max(0, y - 1.4) * .9, 1.355, 1.448, side, .008, S.trim, '#ffffff', 18, 6); patch(-.19, .19, 1.338, 1.348, side, .005, S.trim, '#ffffff', 10, 1); }
    hoop(hem + .03, .045, .003, S.trim); hoop(hem + .09, .016, .003, S.trim); collar(.069, .016, 1.466, S.top, '#cccccc');
    for (const y of [1.452, 1.425, 1.40]) band(G, [onT(-.026, y, -1, .012), onT(.026, y - .014, -1, .012)], .005, S.trim, '#ffffff', [0, 1, 0]);
    // the number, "24", from strokes on a 2 by 4 grid
    const digit = (x, strokes) => { for (const [a, b, c, d] of strokes) { const vert = a === c, x1 = x - .058 + a * .058, x2 = x - .058 + c * .058, y1 = 1.16 + b * .066, y2 = 1.16 + d * .066;
        if (vert) patch(x1 - .009, x1 + .009, y1 - .009, y2 + .009, 1, .007, S.trim, '#ffffff', 2, 3); else patch(Math.min(x1, x2) - .009, Math.max(x1, x2) + .009, y1 - .009, y1 + .009, 1, .0075, S.trim, '#ffffff', 4, 1); } };
    digit(-.014, [[0, 2, 1, 2], [1, 1, 1, 2], [0, 1, 1, 1], [0, 0, 0, 1], [0, 0, 1, 0]]); digit(.074, [[0, 1, 0, 2], [0, 1, 1, 1], [1, 0, 1, 2]]);
  }
  if (knit) { collar(.066, .015, 1.468, S.trim); hoop(hem - .003, .042, .006, S.top, '#cccccc'); G.tex = 2; hoop(1.215, .05, .004, S.trim); hoop(1.285, .014, .004, S.trim); G.tex = 0; }
  if (tee) { collar(.063, .009, 1.47, S.trim); hoop(1.20, .045, .003, S.trim); hoop(1.262, .012, .003, S.trim); }

  // ---- neck
  loft(G, [[0, 1.43, .012, .058, .058, 1], [0, 1.485, .004, .048, .05, 1], [0, 1.525, -.004, .046, .048, 1, 2, .6], [0, 1.57, -.005, .047, .049, 2]], S.skin, { n: 12, cap: 0 });

  // ---- hips and legs
  const bfab = Bt === 'Jeans' || overalls ? 3 : 0, loose = cargo ? .012 : jog ? .007 : shorts ? .009 : .004, shoeTop = o.shoes === 'Boots' ? .2 : o.shoes === 'High-tops' ? .162 : .085;
  const pelvis = [[0, .815, .006, .108 * hp, .082, 0], [0, .855, .008, .156 * hp, .112, 0], [0, .91, .007, .161 * hp, .116, 0], [0, .965, .004, .152 * hp * wa, .108, 0]];
  G.tex = bfab; loft(G, skirt ? pelvis.map(q => [q[0], q[1], q[2], q[3] * .74, q[4] * .68, q[5]]) : pelvis, S.bottom, { n: 18, sq: 2.35, hex: skirt ? '#555555' : '#ffffff' });
  loft(G, [[0, .945, .004, .156 * hp * wa + .002, .112, 0], [0, .975, .004, .153 * hp * wa + .002, .110, 0]], S.bottom, { n: 18, sq: 2.35, hex: '#c4c4c4', cap: 0 });
  for (const g of [-1, 1]) {
    const l = g < 0 ? 9 : 12, chain = [0, l, l + 1, l + 2], x0 = g * .088 * hp, ring = (y, d = 0) => { const r = row(LEG, y); return [x0 + g * r[2], y, r[3], r[4] + d, r[5] + d, ...skin(chain, r[1])]; };
    const tube = (list, slot, hex, n = 12, flap) => loft(G, list, slot, { n, hex, flap });
    const full = (lo, d) => [...[lo, .14, .22, .32, .4, .465, .5, .535, .6, .7, .8, .88, .935].filter((y, i) => !i || y > lo + .025).map(y => ring(y, d))];
    if (shorts) { G.tex = bfab; tube([ring(.565, loose + .006), ring(.59, loose + .002), ring(.7, loose), ring(.8, loose - .003), ring(.88, .004), ring(.935)], S.bottom);
      G.tex = 0; tube([ring(.09), ring(.14), ring(.22), ring(.32), ring(.4), ring(.465), ring(.5), ring(.535), ring(.6, -.002)], S.skin, '#ffffff', 12);
      tube([ring(shoeTop - .02, .006), ring(Math.max(.17, shoeTop + .02), .004), ring(Math.max(.2, shoeTop + .045), .0035)], 0, '#efeade', 12); tube([ring(Math.max(.175, shoeTop + .022), .005), ring(Math.max(.19, shoeTop + .036), .005)], S.trim, '#ffffff', 12); }
    else if (skirt) { tube(full(shoeTop - .005, -.001).map(q => q[1] > .65 ? [q[0], q[1], q[2], q[3] - .026, q[4] - .032, q[5], q[6], q[7]] : q), S.top, '#4a4a4a', 12); }   // tights in a deep shade of the top
    else {
      G.tex = bfab; const lo = jog ? Math.max(.115, shoeTop) : shoeTop, pant = full(lo, loose).slice(1);
      const gather = o.shoes !== 'Sneakers' ? [ring(lo, .004), ring(lo + .02, loose + .012)] : jog ? [ring(lo, .006), ring(lo + .035, .008), ring(lo + .055, .022), ring(lo + .09, .015)] : [ring(lo, loose + .012), ring(lo + .025, loose + .019), ring(lo + .048, loose + .008), ring(lo + .07, loose + .013)];
      tube([...gather, ...pant.filter(r => r[1] > gather[gather.length - 1][1] + .02)], S.bottom);
      if (jog) { tube([ring(lo - .005, .009), ring(lo + .032, .01)], S.trim, '#ffffff'); tube([ring(.092, .001), ring(lo, .003)], 0, '#efeade', 10);
        band(G, [.14, .3, .465, .5, .535, .7, .88].map(y => { const r = ring(Math.max(y, lo + .06), loose + .004); return [r[0] + g * (r[3] + .0015), r[1], r[2], r[5], r[6], r[7]]; }), .016, S.trim, '#ffffff', [0, 0, 1]); }
      if (cargo) for (const [y0, y1, d, hex] of [[.57, .70, .02, '#e8e8e8'], [.685, .715, .026, '#bcbcbc']]) sheet(G, 5, 3, (u, v) => { const r = ring(mix(y0, y1, v), loose), t = (u - .5) * 1.9, edge = u === 0 || u === 1 ? d - .016 : d; return [r[0] + g * Math.cos(t) * (r[3] + edge), r[1], r[2] + Math.sin(t) * (r[4] + edge), r[5], r[6], r[7]]; }, S.bottom, hex);
      if (bfab && !overalls) for (const x of [.035, .115]) { const s = x > .1 ? -.01 : 0; band(G, [[g * x * hp, .925 + s, .1225, 0], [g * x * hp, .875 + s, .124, 0]], .005, S.bottom, '#b0b0b0'); }
      G.tex = 0;
    }
    // ---- shoes. A ring here lies across the foot: [x, y, z, half width, half height]
    const f = l + 2, X = x0 + g * .014, boot = o.shoes === 'Boots', high = o.shoes === 'High-tops', w = boot ? .005 : 0;
    const upper = [[X, .058, .092, .028, .030, f], [X, .068, .074, .042 + w, .046, f], [X, .071, .03, .046 + w, .050 + w, f], [X, .062, -.045, .048 + w, .042 + w, f], [X, .05, -.11, .049 + w, .033 + w, f], [X, .042 + w / 2, -.155, .04 + w, .024 + w, f], [X, .038, -.176, .02, .013, f]];
    loft(G, upper, S.shoes, { n: 12, axis: 'z', sq: 2.4 });
    const sy = boot ? .019 : .015, sw = .051 + w;
    loft(G, [[X, sy, .098, .036, sy, f], [X, sy, .065, sw - .003, sy, f], [X, sy, -.03, sw, sy, f], [X, sy, -.115, sw + .002, sy, f], [X, sy + .002, -.165, .04 + w, sy - .001, f], [X, sy + .006, -.186, .018, .011, f]], 0, { n: 12, axis: 'z', sq: 3.4, hex: boot ? '#4d3f36' : '#f7f2e8' });
    if (!boot) { loft(G, [[X, .05, -.122, .0505, .032, f], [X, .042, -.157, .042, .025, f], [X, .038, -.179, .021, .014, f]], 0, { n: 12, axis: 'z', sq: 2.4, hex: '#ece6da', cap: 1 });
      for (const s of [-1, 1]) band(G, [[X + s * .046, .034, .066, f], [X + s * .0495, .06, .012, f], [X + s * .0505, .05, -.04, f], [X + s * .0505, .048, -.085, f]], .017, S.trim, '#ffffff', [0, 1, 0]); }
    for (const [z, y] of [[-.038, .107], [-.064, .097], [-.09, .089]]) put(G, new THREE.BoxGeometry(.044, .006, .009).translate(X, y + w * 1.4, z), f, boot ? S.trim : 0, boot ? '#ffffff' : '#fffaf0');
    put(G, ball(.011, X, .045, .089 + w, 1.6, 1.3, .5, 6, 4), f, S.trim);
    if (high || boot) {
      const y1 = boot ? .222 : .18, r = boot ? [.056, .062] : [.052, .057], a = [x0 + g * .008, .075, .018, r[0], r[1] + .004, f], m = [x0 + g * .007, .13, .012, r[0] - .002, r[1], l + 1, f, .7], b = [x0 + g * .006, y1, .01, r[0], r[1], l + 1, f, .2];
      loft(G, [a, m, b], S.shoes, { n: 12, cap: 0 });
      loft(G, [[b[0], y1 - .012, b[2], r[0] + .004, r[1] + .004, l + 1, f, .25], [b[0], y1 + .008, b[2], r[0] + .002, r[1] + .002, l + 1, f, .15]], boot ? S.shoes : S.trim, { n: 12, cap: 0, hex: boot ? '#a8a8a8' : '#ffffff' });
      for (let i = 0; i < (boot ? 3 : 2); i++) put(G, new THREE.BoxGeometry(.036, .007, .008).translate(x0 + g * .007, .11 + i * .025, -r[1] + .009), l + 1, boot ? S.trim : 0, boot ? '#ffffff' : '#fffaf0');
      if (high) put(G, ball(.019, X + g * .044, .1, .016, .35, 1, 1, 8, 5), f, S.trim);
    }
  }
  if (skirt) {   // pleats; the sides follow the legs, the middle stays with the hips so it never tears
    const n = 40, P = [], W = [], F = [], I = [], rows = [[.985, .158, .114, 0], [.94, .18, .136, .4], [.86, .2, .156, .84], [.76, .212, .17, .96], [.66, .222, .18, 1], [.635, .225, .184, 1]];
    rows.forEach(([y, rx, rz, t]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 + (i % 4 < 2 ? .055 : -.035) * Math.min(1, t * 1.5); P.push(c * rx * hp * k, y, .006 + s * rz * k * (s > 0 ? 1 + .45 * Math.min(1, t * 2) : 1)); W.push(0, c < 0 ? 9 : 12, Math.min(1, Math.abs(c) * 4 + (s > .5 ? .25 : 0)) * t * (1 - .3 * Math.max(0, s))); F.push(t * t * .16); } });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    finish(G, P, I, W, F, S.bottom, '#ffffff');
    loft(G, [[0, .96, .004, .169 * hp, .123, 0], [0, .995, .004, .156 * hp * wa, .113, 0]], S.bottom, { n: 18, sq: 2.3, hex: '#c4c4c4', cap: 0 });
  }
  if (overalls) {
    G.tex = 3; const d = puff ? .034 : .012;
    loft(G, [[0, .955, .004, .165 * hp, .12, 0], torso(1.0, off + d), torso(1.06, off + d)], S.bottom, { n: 18, sq: 2.35, cap: 0 });
    patch(y => -(.108 - (y - 1.05) * .16), y => .108 - (y - 1.05) * .16, 1.045, 1.265, -1, d, S.bottom, '#ffffff', 8, 8);
    patch(-.055, .055, 1.14, 1.20, -1, d + .004, S.bottom, '#c4c4c4', 4, 2); patch(-.075, .075, 1.045, 1.12, 1, d, S.bottom, '#d8d8d8', 5, 2);
    for (const g of [-1, 1]) { band(G, [onT(g * .08, 1.255, -1, d + .003), onT(g * .092, 1.34, -1, d + .003), onT(g * .097, 1.405, -1, d + .004), [g * .098, 1.462 + off * .5, -.03, 1], [g * .098, 1.46 + off * .5, .045, 1], onT(g * .085, 1.39, 1, d + .004), onT(g * .04, 1.28, 1, d + .004), onT(-g * .03, 1.17, 1, d + .004), onT(-g * .07, 1.05, 1, d + .002)], .032, S.bottom, '#e4e4e4');
      const p = onT(g * .08, 1.25, -1, d + .008); put(G, ball(.012, p[0], p[1], p[2], 1, 1, .45, 8, 5), 1, 0, '#d0a15c'); }
    G.tex = 0;
  }

  // ---- head: the egg of shape.js, narrowed at the jaw. front() is a point on the face, `d` above it
  const jaw = v => 1 - .16 * Math.max(0, -v) ** 2, deep = v => 1 - .1 * Math.max(0, -v);
  { const g = new THREE.SphereGeometry(1, 22, 16).rotateY(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * SKULL.rx * jaw(y), SKULL.y + y * SKULL.ry, SKULL.z + z * SKULL.rz * deep(y) - (z < 0 ? .006 * Math.max(0, -y) : 0)); } put(G, g, 2, S.skin); }
  const front = (x, y, d) => { const v = (y - SKULL.y) / SKULL.ry, u = x / (SKULL.rx * jaw(v)), w = Math.sqrt(Math.max(0, 1 - u * u - v * v)); return [x, y, SKULL.z - w * SKULL.rz * deep(v) - .006 * Math.max(0, -v) - d, 2]; };
  const oval = (x, y, rx, ry, d, slot, hex, bulge = 0) => sheet(G, 12, 2, (u, v) => front(x + Math.cos(u * 6.2832) * rx * v, y + Math.sin(u * 6.2832) * ry * v, d + bulge * (1 - v * v)), slot, hex);
  const line = (pts, w, d, slot, hex) => sheet(G, 1, pts.length - 1, (u, v) => { const [x, y, k = 1] = pts[Math.round(v * (pts.length - 1))]; return front(x, y + (u - .5) * w * k, d); }, slot, hex);
  for (const g of [-1, 1]) {
    const x = g * .0405;
    oval(x, 1.6375, .0195, .0155, .0012, 0, '#f4efe9', .0012); oval(x - g * .001, 1.637, .0118, .0134, .0028, 0, '#4a3228', .0012); oval(x - g * .001, 1.637, .0066, .0078, .0043, 0, '#1d1416', .0004); oval(x - .0045, 1.643, .0036, .0036, .0056, 0, '#ffffff');
    line([[x - g * .022, 1.6405, .8], [x - g * .012, 1.6512], [x, 1.6545], [x + g * .013, 1.6515, 1.2], [x + g * .0235, 1.6425, .7]], .0055, .0046, 0, '#3b2a26');
    line([[x - g * .022, 1.668, .8], [x - g * .007, 1.6745, 1.1], [x + g * .01, 1.675], [x + g * .025, 1.6695, .5]], .0085, .003, S.hair, '#d0d0d0');
    oval(g * .06, 1.598, .019, .0115, .0008, S.skin, '#ffe6df', .0006);
    put(G, ball(.025, g * .108, 1.625, .006, .45, 1.15, .82, 9, 7), 2, S.skin); put(G, ball(.014, g * .1165, 1.622, .003, .25, 1.1, .75, 6, 5), 2, S.skin, '#d9a49a');
  }
  put(G, ball(.0135, 0, 1.604, front(0, 1.604, 0)[2] - .001, .95, .95, 1, 8, 6), 2, S.skin, '#f8e4de');
  line([[-.025, 1.5755, .5], [-.015, 1.569], [-.005, 1.5665, 1.1], [.005, 1.5665, 1.1], [.015, 1.569], [.025, 1.5755, .5]], .0055, .0022, S.skin, '#a45a55');

  if (o.extra === 'Glasses') { const c = '#33292a'; for (const g of [-1, 1]) { put(G, new THREE.TorusGeometry(.029, .0032, 5, 20).scale(1, .9, 1).translate(g * .043, 1.6365, -.14), 2, 0, c); band(G, [[g * .072, 1.641, -.139, 2], [g * .104, 1.644, -.098, 2], [g * .117, 1.643, -.012, 2], [g * .115, 1.628, .014, 2]], .0055, 0, c, [0, 1, 0]); } put(G, new THREE.TorusGeometry(.015, .0028, 4, 8, Math.PI).translate(0, 1.641, -.14), 2, 0, c); }
  hat(G, o); hair(G, o);

  // ---- things worn and carried
  const bag = o.bag, back = puff ? .028 : off;
  if (bag === 'Backpack') {
    const z = back - .008;
    loft(G, [[0, 1.035, .17 + z, .09, .045, 15], [0, 1.06, .185 + z, .128, .068, 15], [0, 1.15, .196 + z, .138, .08, 15], [0, 1.26, .196 + z, .135, .078, 15], [0, 1.34, .186 + z, .122, .068, 15], [0, 1.395, .17 + z, .098, .052, 15], [0, 1.42, .16 + z, .05, .03, 15]], S.pack, { n: 18, sq: 2.9 });
    loft(G, [[0, 1.075, .262 + z, .07, .012, 15], [0, 1.095, .268 + z, .094, .024, 15], [0, 1.19, .272 + z, .096, .026, 15], [0, 1.215, .262 + z, .078, .014, 15]], S.pack, { n: 16, sq: 3, hex: '#d4d4d4' });
    band(G, [[-.075, 1.183, .2975 + z, 15], [0, 1.186, .2995 + z, 15], [.075, 1.183, .2975 + z, 15]], .01, S.trim, '#ffffff', [0, 1, 0]);
    put(G, new THREE.TorusGeometry(.028, .007, 5, 10, Math.PI).translate(0, 1.42, .165 + z), 15, S.pack, '#b0b0b0');
    const p = puff ? .024 : 0; for (const g of [-1, 1]) band(G, [[g * .09, 1.385, .15 + z, 15], onT(g * .098, 1.425, 1, .012 + p), [g * .103, 1.466 + off * .7 + p * .6, .03, 1], [g * .105, 1.462 + off * .7 + p * .6, -.035, 1], onT(g * .11, 1.405, -1, .012 + p), onT(g * .118, 1.32, -1, .011 + p), onT(g * .125, 1.22, -1, .011 + p), onT(g * .14, 1.13, -1, .01 + p), onT(g * .165 * wa, 1.09, -1, .008 + p), [g * (.15 * wa + back), 1.075, .06, 0, 1, .7], [g * .11, 1.08, .16 + z, 15]], .03, S.pack, '#c4c4c4');
  } else if (bag === 'Messenger') {
    const x = y => .11 - (1.44 - y) / .45 * .25;
    for (const side of [-1, 1]) band(G, [1.44, 1.40, 1.34, 1.28, 1.21, 1.14, 1.07, .99].map(y => onT(x(y), y, side, puff ? .03 : .011)), .032, S.pack, '#c8c8c8', [.87, -.5, 0]);
    band(G, [onT(.11, 1.44, -1, .012), [.11, 1.468 + off, -.02, 1], [.11, 1.468 + off, .03, 1], onT(.11, 1.44, 1, .012)], .036, S.pack, '#c8c8c8');
    const bx = -.135, bz = .172 + back * .4;
    loft(G, [[bx, .80, bz, .10, .04, 0], [bx, .815, bz, .122, .054, 0], [bx, .985, bz - .004, .12, .05, 0], [bx, 1.005, bz - .006, .10, .034, 0]], S.pack, { n: 16, sq: 4 });
    loft(G, [[bx, .885, bz + .006, .124, .056, 0], [bx, .99, bz + .002, .123, .054, 0], [bx, 1.012, bz - .004, .104, .037, 0]], S.pack, { n: 16, sq: 4, hex: '#d2d2d2' });
    put(G, new THREE.BoxGeometry(.026, .034, .008).translate(bx, .89, bz + .064), 0, S.trim);
    band(G, [[bx - .06, .83, bz + .056, 0], [bx - .066, .77, bz + .062, 0, 0, 0, .9]], .024, S.pack, '#c8c8c8');
  }
  if (o.extra === 'GM Week mug') { const [b, x, y, z] = bag === 'Backpack' ? [15, .17, 1.12, .25 + back] : bag === 'Messenger' ? [0, -.29, .9, .175] : [0, .12, .9, .16];
    put(G, new THREE.CylinderGeometry(.04, .036, .105, 14).translate(x, y, z), b, 0, '#dcebee'); put(G, new THREE.CylinderGeometry(.0415, .04, .045, 14).translate(x, y - .005, z), b, 0, '#b3282e'); put(G, new THREE.TorusGeometry(.03, .008, 5, 8, Math.PI).rotateZ(-Math.PI / 2).translate(x + .038, y, z), b, 0, '#dcebee'); put(G, new THREE.TorusGeometry(.022, .004, 5, 10).translate(x + .055, y + .05, z), b, 0, '#3a3d41'); }
  if (o.extra === 'Headphones') {   // resting round the neck
    put(G, new THREE.TorusGeometry(.082, .012, 5, 16, Math.PI * 1.5).rotateZ(-Math.PI * .25).rotateX(1.33).translate(0, 1.486 + off * .4, .008), 1, 0, '#33363d');
    for (const g of [-1, 1]) { const at = q => q.rotateX(-.45).rotateZ(g * .25).translate(g * .072, 1.452 + off * .5, -.082 - off); put(G, at(ball(.036, 0, 0, 0, .72, 1.05, .58, 9, 7)), 1, S.trim); put(G, at(new THREE.TorusGeometry(.025, .009, 4, 10).translate(0, 0, .019)), 1, 0, '#33363d'); }
  }
  if (o.extra === 'Scarf') { const d = puff ? .034 : .02; G.tex = 2; collar(.074, .03, 1.478, S.trim, '#ffffff', 1.45); collar(.069, .022, 1.51, S.trim, '#e6e6e6', 1.6);
    band(G, [onT(.04, 1.465, -1, d), onT(.052, 1.40, -1, d + .004), onT(.058, 1.32, -1, d), onT(.062, 1.23, -1, d, .35), onT(.064, 1.14, -1, d, .8)], .066, S.trim, '#f2f2f2'); G.tex = 0;
    for (const x of [-.022, 0, .022]) { const p = onT(.064 + x, 1.13, -1, d, .9); put(G, new THREE.BoxGeometry(.01, .03, .004).translate(p[0], p[1], p[2]), 1, S.trim, '#d0d0d0', () => .9); } }
  const g = mergeGeometries(G); g.computeBoundingSphere(); return g;
}
function hat(G, o) { const y = SKULL.y, dome = (r, sx, sy, sz, th, tilt, dy, slot, hex) => put(G, new THREE.SphereGeometry(r, 20, 8, 0, 6.2832, 0, th).scale(sx, sy, sz).rotateX(tilt).translate(0, y + dy, .001), 2, slot, hex);
  if (o.hat === 'Cap') { dome(.139, .97, 1.05, 1.04, 1.5, .16, .024, SLOT.trim); loft(G, [[0, y + .062, -.085, .096, .008, 2], [0, y + .062, -.158, .093, .008, 2], [0, y + .054, -.204, .072, .007, 2], [0, y + .047, -.226, .038, .005, 2]], SLOT.trim, { n: 12, axis: 'z', hex: '#d8d8d8' }); put(G, ball(.012, 0, y + .169, .024, 1, .6, 1, 7, 5), 2, SLOT.trim, '#d8d8d8'); }
  if (o.hat === 'Beanie') { dome(.142, .96, 1.17, 1.02, 1.54, .24, .022, SLOT.trim); G.tex = 2; put(G, new THREE.TorusGeometry(.133, .021, 6, 20).scale(.96, 1.02, 1).rotateX(1.5708 + .24).translate(0, y + .031, .001), 2, SLOT.trim, '#dadada'); G.tex = 0; put(G, ball(.038, 0, y + .186, .05, 1, .92, 1, 8, 6), 2, SLOT.trim, '#e8e8e8'); }
  if (o.hat === 'Bucket hat') { const c = [[0, y + .052, .004, .138, .146, 2], [0, y + .12, .006, .128, .136, 2], [0, y + .165, .008, .11, .118, 2], [0, y + .178, .008, .07, .076, 2]]; loft(G, c, SLOT.trim, { n: 20 }); loft(G, [[0, y + .025, .004, .196, .205, 2], [0, y + .069, .004, .136, .145, 2]], SLOT.trim, { n: 20, cap: 0, hex: '#dedede' }); loft(G, [[0, y + .06, .004, .1405, .1495, 2], [0, y + .083, .0045, .1372, .146, 2]], SLOT.top, { n: 20, cap: 0 }); }
  if (o.hat === 'Top hat') { const c = '#25222a'; put(G, new THREE.CylinderGeometry(.132, .122, .2, 24).translate(0, y + .18, .004), 2, 0, c); put(G, new THREE.CylinderGeometry(.19, .19, .013, 26).scale(.92, 1, 1.04).translate(0, y + .082, .002), 2, 0, c); put(G, new THREE.CylinderGeometry(.1255, .1245, .044, 24).translate(0, y + .111, .004), 2, SLOT.trim); }
}

export function bodyMaterial() {
  const bones = Array.from({ length: 16 }, () => new THREE.Matrix4()), cols = Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1));
  return mat({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uB: { value: bones }, uC: { value: cols }, uAir: { value: new THREE.Vector4() }, uHair: { value: new THREE.Vector3() }, uFist: { value: 0 } },
    vertexShader: `${SRGB} uniform mat4 uB[16]; uniform vec3 uC[8]; uniform vec4 uAir; uniform float uTime; attribute vec4 aB; attribute float aF, aT; attribute vec2 aH; varying vec3 vW, vN, vC, vP, vR, vA; varying float vT; ${SWAY} uniform float uFist;
      // fingers and thumb roll in toward the palm along an arc, all in the unmoved body, before the bones
      void fist(inout vec3 p, inout vec3 n) { if (aH.x > -.5 || uFist < .01) return; bool thumb = aH.x < -1.5; float g = sign(p.x), k = (thumb ? 15. : 34.) * uFist, top = thumb ? .85 : .815, l = max(top - p.y, 0.), a = l * k, c = cos(a), s = sin(a), d = abs(p.x) - aH.y, o = n.x * g;
        p = vec3(g * (aH.y - (1. - c) / k + d * c), min(p.y, top) - (s / k + d * s) + l + max(p.y - top, 0.), p.z + (thumb ? l * .4 * uFist : 0.)); n = vec3(g * (o * c + n.y * s), n.y * c - o * s, n.z); }
      void main() { vec3 pos = position, nor = normal; fist(pos, nor); mat4 m = uB[int(aB.x + .5)] * (1. - aB.z) + uB[int(aB.y + .5)] * aB.z; vec4 w = m * vec4(pos, 1.); float s = uAir.w; w.xyz += uAir.xyz * aF * (.055 + .035 * sin(uTime * (9. + s * 14.) + position.y * 22. + position.x * 9.)) * s; w.xyz = sway(w.xyz, position, aH, uB[2]); vP = position; vR = normal; vT = aT; vW = w.xyz; vN = normalize(mat3(m) * nor);
        vec3 t = uC[int(aB.w + .5)]; vC = lin(color * t); vA = lin(uC[7]); gl_Position = projectionMatrix * viewMatrix * w; }`,
    // cloth: 1 plaid, 2 knit ribs, 3 denim, 4 quilted sheen. A pattern finer than a pixel fades into its own average colour
    fragmentShader: `${LIGHT}${FOG} varying vec3 vW, vN, vC, vP, vR, vA; varying float vT;
      float line(float t, float p, float w) { float f = fwidth(t) + 1e-5, d = abs(fract(t / p) - .5) * p; return mix(w / p, 1. - smoothstep(w * .5 - f, w * .5 + f, d), clamp(2. - f / p * 5., 0., 1.)); }
      void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW), a = vC; float sh = shadowAt(vW + n * .07, n), gloss = 0.;
        float side = smoothstep(.4, .75, abs(normalize(vR + 1e-4).x)), across = mix(vP.x, vP.z, side);
        if (vT > .5 && vT < 1.5) { float u = mix(line(vP.x, .074, .03), line(vP.z, .074, .03), side), v = line(vP.y, .074, .03), t = max(mix(line(vP.x + .037, .074, .006), line(vP.z + .037, .074, .006), side), line(vP.y + .037, .074, .006));
          a = mix(a, vA, .34 * (u + v)) * (1. - .3 * u * v); a = mix(a, vec3(.75, .7, .62), .3 * t); }
        else if (vT > 1.5 && vT < 2.5) a *= .9 + .2 * line(across, .016, .008);
        else if (vT > 2.5 && vT < 3.5) { a *= .95 + .1 * line(vP.x + vP.y + vP.z, .011, .0055); a = mix(a, a * 1.25 + .02, smoothstep(.5, .68, vP.y) * (1. - smoothstep(.72, .9, vP.y)) * smoothstep(.2, .9, -vR.z * (gl_FrontFacing ? 1. : -1.))); }
        else if (vT > 3.5) gloss = pow(max(dot(n, normalize(V + uSunDir)), 0.), 10.) * .12 * uKey;
        vec3 c = light(a, n, sh) + uSunTint * gloss * sh; c += uGlow * (a * .4 + .03) * pow(1. - max(dot(n, V), 0.), 3.) * sh; c += (a * vec3(.10, .115, .16) + vec3(.012, .016, .03) * pow(1. - max(dot(n, V), 0.), 2.)) * (1. - uDay);   // you never lose sight of yourself at night
        ${OUT('fog(c, vW)')} }` });
}
