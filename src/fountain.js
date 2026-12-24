// fountain.js: the fountain on Freshman Hill, a long dry-stone basin in the bank behind Commons Dining Hall with water falling from a capped wall.
// From the user's photo; see DESIGN.md. s runs east, t runs south into the bank, in metres from O. The stone joins the shared batches; the water is one small mesh.
import * as THREE from 'three';
import { site, PAT } from './kit.js';
import { LIGHT, FOG, OUT, mat } from './look.js';
import { sees, away } from './near.js';

const O = [438, 312], U = [.98, .199], at = (s, t) => [O[0] + U[0] * s - U[1] * t, O[1] + U[1] * s + U[0] * t];
const WATER = 18.38, LIP = 19.16, TOP = 19.42;   // heights: the basin, the edge the water falls from, the top of the cap
const box = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
export const PLACE = ['Fountain', ...at(0, 0)];
export const area = { k: 'water', n: 'Freshman Hill Fountain', r: [box(-8.4, 8.4, -.9, 1.4).flatMap(q => at(...q).map(v => Math.round(v * 10)))] };   // no grass inside, and water on the map
export const BUSHES = [[7.1, 3.2, 2.1, '#5f8c46'], [8.6, 3, 1.5, '#6f9a4a'], ...[-4.9, -5.9, -6.9, -7.9].map(s => [s, 3.1, 1.1, '#9fb04c'])].map(([s, t, h, c]) => [...at(s, t), h, c]);

export function fountain(kit) {
  const S = site(kit(...O), ...O, ...U), STONE = '#8b8d8b', DARK = '#777b7c', CAP = '#c6beb0', SLATE = '#8d99a5', WOOD = '#8f8578';
  const wall = (c, s0, s1, t0, t1, y) => S.blk(c, s0, s1, t0, t1, 16.8, y - .1, PAT.ledge).blk('#a3a39d', s0 - .04, s1 + .04, t0 - .04, t1 + .04, y - .1, y).solid(s0, s1, t0, t1, 16.8, y);
  wall(STONE, -9, 9, -2, -1.55, 18.55); wall(STONE, 8.55, 9, -1.55, 1.6, 18.55); wall(STONE, -9, -8.55, -1.55, 1.6, 18.55);   // the low wall in front, and its ends
  S.blk(DARK, -8.55, 8.55, -1.55, 1.6, 16.8, 18.22, PAT.ledge).solid(-8.55, 8.55, -1.55, 1.6, 16.8, 18.22);                           // the floor of the basin: you can wade in it
  wall(STONE, -9, -3.9, 1.6, 2.1, 18.95); wall(STONE, 5.7, 9, 1.6, 2.1, 18.95); wall(STONE, -5, -3.9, .9, 1.6, 18.85);          // lower stretches either side
  S.blk(DARK, -3.9, 5.1, 1.6, 2.2, 16.8, LIP, PAT.ledge).blk(CAP, -3.95, 5.1, 1.5, 2.3, LIP, TOP).solid(-3.9, 5.1, 1.6, 2.2, 16.8, TOP);   // the wall the water comes down
  S.blk(SLATE, 5.1, 5.75, 1.35, 2.3, 16.8, TOP + .02).solid(5.1, 5.75, 1.35, 2.3, 16.8, TOP + .02);
  // picnic table on the grass in front
  { const s = -2.2, t = -2.95, y = S.p(s, t), g = kit(...O).H.at(...y); for (const [a, b, h] of [[-.36, .36, .74], [-.78, -.52, .44], [.52, .78, .44]]) S.blk(WOOD, s - .92, s + .92, t + a, t + b, g + h - .05, g + h); for (const k of [-.62, .62]) S.blk(WOOD, s + k - .04, s + k + .04, t - .7, t + .7, g + .32, g + .39).blk(WOOD, s + k - .04, s + k + .04, t - .3, t + .3, g - .1, g + .69); S.solid(s - .92, s + .92, t - .78, t + .78, g - .1, g + .74); }
}

// the water: the basin's surface and the sheet falling into it
export function createWater() {
  const p = [], u = [], quad = (a, b, c, d, f) => { for (const q of [a, b, c, a, c, d]) { const w = at(q[0], q[2]); p.push(w[0], q[1], w[1]); u.push(q[0], f ? LIP - q[1] : q[2], f); } };
  quad([-8.55, WATER, 1.6], [8.55, WATER, 1.6], [8.55, WATER, -1.55], [-8.55, WATER, -1.55], 0); quad([-3.7, WATER, 1.42], [4.95, WATER, 1.42], [4.95, LIP, 1.5], [-3.7, LIP, 1.5], 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 3));
  const m = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 aU; varying vec3 vU, vW; void main() { vU = aU; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `${LIGHT}${FOG} varying vec3 vU, vW; void main() { float f = step(.5, vU.z), T = uTime;
      float a = texture2D(uNoise, vU.xy * .11 + T * vec2(.012, .02)).r, b = texture2D(uNoise, vU.xy * .17 - T * vec2(.017, .009)).r, st = texture2D(uNoise, vec2(vU.x * .55, vU.y * .09 - T * .22)).r;
      float foam = smoothstep(.75, 0., 1.45 - vU.y) * step(-3.8, vU.x) * step(vU.x, 5.05) * smoothstep(.3, .7, b);
      vec3 pool = mix(vec3(.27, .38, .41), vec3(.42, .55, .59), smoothstep(.35, .75, a * .5 + b * .5)) + foam * .12, fall = mix(vec3(.42, .53, .56), vec3(.76, .83, .85), smoothstep(.3, .7, st));
      vec3 n = vec3(0., 1., 0.), c = light(mix(pool, fall, f), n, shadowAt(vW, n)); ${OUT('fog(c, vW)')} gl_FragColor.a = mix(.86, .25 + .45 * smoothstep(.25, .7, st), f); }` }));
  m.frustumCulled = false; m.visible = false; return { mesh: m, update() { m.visible = away(...O) < 150 && sees(O[0], WATER, O[1], 10); } };
}
