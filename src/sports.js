// sports.js: Doris Robison Field (softball), the Mueller Center sport courts and the Sharp tennis courts: the map data put right, and the
// playing surfaces. The same drawing goes into the painted ground (far off, and on the map) and into a sharp picture laid over it near by.
// Plans measured from an aerial of 2026 and a drone photo of the sport courts; see DESIGN.md. What stands on them: softball.js, courts.js.
import * as THREE from 'three';
import { HGT } from './ground.js';
import { LIGHT, FOG, OUT, mat } from './look.js';
import { sees, away } from './near.js';

// All three share one bearing: s runs east, t runs south, in metres from O. Softball: O is home plate, first base at s -18.29, third at t 18.29.
export const U = [.9806, .1961], FIELD = [272.4, 295.3], COURT = [352.1, 300.8], TENNIS = [376.7, 376.4];
export const at = (O, s, t) => [O[0] + U[0] * s - U[1] * t, O[1] + U[1] * s + U[0] * t], loc = (O, x, z) => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (z - O[1]) * U[0] - (x - O[0]) * U[1]];
export const PLACES = [['Softball', ...at(FIELD, -26, 26)], ['Sport Courts', ...at(COURT, 14, 18)], ['Tennis', ...at(TENNIS, 47, 19)]];
// the outfield fence, from the end of the first-base dugout round to the end of the third-base one
export const FENCE = [[-24, -8], [-56.4, -8], [-59.7, -5.3], [-61, 1.5], [-59.8, 19.1], [-56.9, 32.2], [-51.5, 43], [-41.8, 52.7], [-16, 59.7], [6.7, 64.7], [6.9, 43], [8.5, 24.8]];
// the padded wall behind the plate, and the concrete round the dugouts and stands
export const WALL = [[-11.2, -8], [4.2, -8], [8.5, -3.8], [8.5, 8.9]];
const APRON = [[-24, -11.4], [9, -16.2], [18.2, -11], [18.2, 31], [12.4, 31], [12.4, 43], [6.9, 43], [8.5, 24.8], [8.5, -3.8], [4.2, -8], [-24, -8]];
const box = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
export const PAD = [-.2, 95.2, 0, 38];   // tennis

export function prepSports(world) {
  const ring = (O, p) => [p.flatMap(q => at(O, ...q).map(v => Math.round(v * 10)))], mine = a => { const x = a.r[0][0] / 10, z = a.r[0][1] / 10, [s, t] = loc(TENNIS, x, z); return a.n === 'Warren Hall Lot' || a.k === 'pitch' && (Math.hypot(x - 266.3, z - 358.3) < 1 || s > 0 && s < 95 && t > 0 && t < 38) || a.k === 'grass' && Math.hypot(x - 470, z - 395.4) < 1; };
  world.a = world.a.filter(a => !mine(a));
  world.a.push({ k: 'turf', n: 'Doris Robison Field', r: ring(FIELD, [...FENCE.slice(0, -1), ...APRON.slice(2, 7).reverse(), ...APRON.slice(0, 2).reverse()]) }, { k: 'turf', n: 'Mueller Center Sport Courts', r: ring(COURT, box(-1, 31.6, -1, 37)) }, { k: 'turf', n: 'Sharp Tennis Courts', r: ring(TENNIS, box(PAD[0], PAD[1], PAD[2], PAD[3])) });
  // no parked cars on the new court or under the batting cages, and the lane that led into the old lot stops short of the court
  const c = []; for (let i = 0; i < world.c.length; i += 4) { const x = world.c[i] / 10, z = world.c[i + 1] / 10, [a, b] = loc(COURT, x, z), [s, t] = loc(FIELD, x, z); if (!(a > -4 && a < 34 && b > -4 && b < 40 || s > -62 && s < 25 && t > -16 && t < 51 && (s < 18.5 || t > 29))) c.push(...world.c.slice(i, i + 4)); } world.c = c;
  for (const p of world.p) if (p.k === 'road' && p.p[0] === 3481 && p.p[1] === 3369) p.p.splice(0, 2);
}

// ---- the drawings, in metres
const W = '#f1efe6', poly = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.fill(); }, rect = (g, c, a, b, d, e) => { g.fillStyle = c; g.fillRect(a, d, b - a, e - d); };
const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, arc = (g, c, w, x, y, r, a = 0, b = Math.PI * 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const word = (g, text, x, y, size, turn, fill, edge) => { g.save(); g.translate(x, y); g.rotate(turn); g.font = `700 ${size}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (edge) { g.strokeStyle = edge; g.lineWidth = size * .12; g.strokeText(text, 0, 0); } g.fillStyle = fill; g.fillText(text, 0, 0); g.restore(); };
const PI = Math.PI, CON = '#cdc6b7';
function softball(g) {
  const TURF = '#4f8351', DIRT = '#c4906b', B = 18.29, m = B / 2 + .1, chalk = 'rgba(245,240,230,.9)';
  poly(g, APRON, CON);
  const inside = [...FENCE, [8.5, -3.8], [4.2, -8]]; poly(g, inside, '#8d6350');   // the warning track shows all round the turf
  g.save(); g.beginPath(); inside.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.clip();
  poly(g, [[-24, -4.4], [-55.4, -4.4], [-56.8, -2.8], [-57.6, 1.9], [-56.5, 18.6], [-53.7, 31], [-48.6, 41.1], [-40, 49.6], [-15.2, 56.4], [3.4, 60.4], [3.8, 24.7], [-9, 9]], TURF);
  g.fillStyle = DIRT; g.beginPath(); g.arc(-m, m, B, 0, PI * 2); g.fill(); rect(g, DIRT, -24, 9, -9, m); rect(g, DIRT, -m, 9, -9, 24.7); g.restore();
  line(g, chalk, .1, -1.1, 0, -60.6, 0); line(g, chalk, .1, 0, 1.1, 0, 63.1); arc(g, chalk, .08, -m, m, 2.44);
  for (const k of [-1, 1]) { g.save(); g.rotate(PI / 4); g.strokeStyle = chalk; g.lineWidth = .08; g.strokeRect(k > 0 ? .37 : -1.28, -1, .91, 2.13); g.restore(); }   // batter's boxes, square to the pitcher
  for (const [s, t] of [[-B, 0], [-B, B], [0, B]]) rect(g, W, s - .2, s + .2, t - .2, t + .2); g.save(); g.translate(-m, m); g.rotate(PI / 4); rect(g, W, -.3, .3, -.08, .08); g.restore(); poly(g, [[.22, -.22], [.22, .05], [-.05, .22], [-.27, 0], [-.05, -.22]], W);
  word(g, 'RPI', -29.4, 30, 3.6, -PI / 2, '#c93640', '#23262b');
}
function courts(g) {
  const GREY = '#8b94a0', RED = '#cd3a45', K = '#33383f', w = .06; rect(g, CON, -1, 31.6, -1, 37); rect(g, GREY, 0, 27.9, 0, 36);
  for (const r of [[0, 10.6, 17.1, 20], [18.4, 27.9, 17.1, 20], [3.7, 11.5, 6.5, 11.2], [17.5, 25, 6.5, 11.2], [0, 6.8, 26.2, 29.9], [21.1, 27.9, 26.2, 29.9]]) rect(g, RED, ...r);
  g.save(); g.beginPath(); g.rect(0, 0, 27.9, 36); g.clip(); line(g, K, w, 0, 20, 27.9, 20); line(g, K, w, 0, 33.6, 27.9, 33.6); line(g, K, w, 13.95, 20, 13.95, 33.6); arc(g, K, w, 13.95, 28.05, 1.83);   // the full basketball court, across the south half
  for (const [x, a, b] of [[1.2, -PI / 2, PI / 2], [26.7, PI / 2, PI * 1.5]]) arc(g, K, w, x, 28.05, 6.75, a, b); arc(g, K, w, 6.8, 28.05, 1.83, -PI / 2, PI / 2); arc(g, K, w, 21.1, 28.05, 1.83, PI / 2, PI * 1.5); for (const s of [2.5, 6.2, 10, 13.95, 17.9, 21.7, 25.4]) line(g, K, w, s, 33.6, s, 36);
  g.strokeStyle = K; g.lineWidth = w; for (const [a, b] of [[3.7, 11.5], [17.5, 24.4]]) for (const [c, d] of [[1, 16.2]]) { g.strokeRect(a, c, b - a, d - c); line(g, K, w, (a + b) / 2, c, (a + b) / 2, d); } line(g, K, w, 13.95, 0, 13.95, 16.2);   // the pair of small courts on the north half, in black
  g.strokeStyle = W; g.lineWidth = .07; g.strokeRect(2.9, 3.9, 22.9, 10.1); line(g, W, .07, 10.3, 3.9, 10.3, 14); line(g, W, .07, 18.2, 3.9, 18.2, 14); g.restore();
  word(g, 'RPI', 14.5, 18.5, 1.7, 0, RED);
}
function tennis(g) {
  rect(g, '#7ea183', ...PAD);
  for (let i = 0; i < 6; i++) { const x = 8.05 + i * 15.7, y = 19 + i * .09, l = (a, b, c, d) => line(g, W, .07, x + a, y + b, x + c, y + d); rect(g, '#5b7fb0', x - 5.49, x + 5.49, y - 11.89, y + 11.89); g.strokeStyle = W; g.lineWidth = .07; g.strokeRect(x - 5.49, y - 11.89, 10.98, 23.78);
    for (const k of [-1, 1]) { l(k * 4.12, -11.89, k * 4.12, 11.89); l(-4.12, k * 6.4, 4.12, k * 6.4); l(0, k * 11.89, 0, k * 11.7); } l(0, -6.4, 0, 6.4); }
}
const LAYERS = [{ O: FIELD, r: [-62, 19, -17, 66], draw: softball, px: 20 }, { O: COURT, r: [-2, 32, -2, 38], draw: courts, px: 32 }, { O: TENNIS, r: [-1, 96, -1, 39], draw: tennis, px: 21 }];
export const paintSports = (g, s, X, Z) => { for (const { O, draw } of LAYERS) { g.save(); g.setTransform(U[0] * s, U[1] * s, -U[1] * s, U[0] * s, X(O[0]), Z(O[1])); g.lineCap = 'butt'; g.lineJoin = 'miter'; draw(g); g.restore(); } };

// ---- the sharp pictures, each made the first time it comes near
export function createSports(H, renderer, small) {
  const group = new THREE.Group(), RANGE = 230;
  for (const L of LAYERS) {
    const [s0, s1, t0, t1] = L.r, w = s1 - s0, d = t1 - t0, g = new THREE.PlaneGeometry(1, 1, Math.ceil(w / 2), Math.ceil(d / 2)), p = g.attributes.position, uv = [], c = at(L.O, (s0 + s1) / 2, (t0 + t1) / 2);
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = .5 - p.getY(i), q = at(L.O, s0 + w * u, t0 + d * v); uv.push(u, v); p.setXYZ(i, q[0], 0, q[1]); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = mat({ alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { ...H.uniforms, uPic: { value: null } },
      vertexShader: `precision highp float; ${HGT} varying vec3 vW, vN; varying vec2 vU; void main() { vec2 p = position.xz; float y = hgt(p); vU = uv; vW = vec3(p.x, y, p.y); vN = normalize(vec3(y - hgt(p + vec2(1., 0.)), 1., y - hgt(p + vec2(0., 1.))));
        vec3 v = vW - cameraPosition; float l = length(v); gl_Position = projectionMatrix * viewMatrix * vec4(vW + vec3(0., .012, 0.) - v / l * .012 * max(0., l - 12.), 1.); }`,
      fragmentShader: `${LIGHT}${FOG} uniform sampler2D uPic; varying vec3 vW, vN; varying vec2 vU; void main() { vec4 t = texture2D(uPic, vU); float a = t.a * (1. - smoothstep(${RANGE * .75}, ${RANGE}., distance(vW.xz, cameraPosition.xz))); if (a < .5) discard; vec3 n = normalize(vN), c = light(t.rgb / t.a, n, shadowAt(vW, n)); ${OUT('fog(c, vW)')} gl_FragColor.a = smoothstep(.5, .9, a); }` });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -2 /* first of all solid things: the ground hidden under it then costs nothing */; q.visible = false; q.userData = { x: c[0], z: c[1], y: H.at(...c), r: Math.hypot(w, d) / 2 + 2, make() { const k = L.px * (small ? .6 : 1), cv = document.createElement('canvas'); cv.width = w * k; cv.height = d * k; const o = cv.getContext('2d'); o.setTransform(k, 0, 0, k, -s0 * k, -t0 * k); L.draw(o); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.onUpdate = () => { cv.width = 1; t.onUpdate = null; }; m.uniforms.uPic.value = t; } }; group.add(q);
  }
  return { group, update() { for (const q of group.children) { const u = q.userData, d = away(u.x, u.z) - u.r; if (d < RANGE + 40 && !q.material.uniforms.uPic.value) u.make(); q.visible = d < RANGE && sees(u.x, u.y, u.z, u.r); } } };
}
