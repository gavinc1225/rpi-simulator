// look.js: palette, the colours of the light for every height of the sun, and the shader chunks every material shares (light, shadow, fog, tone).
import * as THREE from 'three';
export const PAL = {
  brick: '#935f50', brickDark: '#7c5246', stone: '#e6dcc6', copper: '#7fae98', slate: '#59616b', concrete: '#c2b39a', granite: '#b3a792',
  lawn: '#83a957', lawn2: '#92b462', field: '#7fab55', wood: '#8a8246', path: '#d9cfbb', road: '#8d8a88', paving: '#c4b6a2', water: '#6f9dae', steps: '#cfc6b6',
  cherry: '#c8283c',
  leaves: ['#d97f45', '#c0604a', '#e2ad54', '#e6c768', '#db944e', '#a8564e', '#a3ab62', '#dfa055'], conifer: '#5f8361', trunk: '#6d5544',
  flowers: ['#f0c23c', '#b04ab0', '#e8703a', '#f4eee0', '#d8446a', '#8a6ad8'],
};
const C = h => new THREE.Color(h), V = (...a) => new THREE.Vector3(...a);
const tex1 = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tex1.needsUpdate = true;
const black = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
function noiseTex() { // tileable value noise, three octaves in rgb: soft painterly variation without sin() hashes
  const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = c => { const g = Array.from({ length: c * c }, r); return (x, y) => { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, f = u - i, h = v - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), G = (p, q) => g[(q % c) * c + p % c]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
  const A = oct(8), B = oct(16), D = oct(32), E = oct(64);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = (A(x, y) * .5 + B(x, y) * .3 + D(x, y) * .2) * 255; d[k + 1] = (B(x, y) * .5 + D(x, y) * .5) * 255; d[k + 2] = (D(x, y) * .4 + E(x, y) * .6) * 255; d[k + 3] = r() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const U = {
  uSunDir: { value: V(0, 1, 0) }, uSunTint: { value: V(1, 1, 1) }, uShade: { value: V(.6, .65, .8) }, uBounce: { value: V(.08, .06, .04) },
  uHorizon: { value: C('#fff') }, uHorizonSun: { value: C('#fff') }, uSkyTop: { value: C('#fff') }, uSkyMid: { value: C('#fff') }, uGlow: { value: C('#fff') },
  uFog: { value: new THREE.Vector4(.00022, .00012, 1 / 45, .93) }, uTime: { value: 0 }, uLamp: { value: 0 }, uNoise: { value: noiseTex() },
  uShadow: { value: tex1 }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 },
  uPlayer: { value: V(0, 0, 0) }, uIndoor: { value: 0 },
  // uSunDir is where the light on things comes from (sun, moon or stars), uSunAt / uMoonAt where the discs really are. uKey: strength of that light,
  // uDay: 1 by day, 0 at night. uWin: share of windows lit in (classrooms, homes). uLampMap: r lamp pools, g floodlights, b height of the ground there
  uSunAt: { value: V(0, 1, 0) }, uMoonAt: { value: V(0, -1, 0) }, uSunGlow: { value: C('#fff') }, uKey: { value: 1 }, uDay: { value: 1 }, uFlood: { value: 0 }, uWin: { value: new THREE.Vector2() },
  uStars: { value: 0 }, uDisc: { value: new THREE.Vector2(1, 0) }, uLst: { value: 0 }, uLampMap: { value: black() }, uLampRect: { value: new THREE.Vector4(0, 0, 1, 1) },
};
export const LIGHT = /* glsl */`
precision highp float;
uniform vec3 uSunDir, uSunTint, uShade, uBounce, uGlow; uniform sampler2D uNoise; uniform float uTime, uLamp, uIndoor, uKey, uDay, uFlood; uniform vec3 uSunAt; uniform sampler2D uLampMap; uniform vec4 uLampRect;
vec3 gP = vec3(0., -999., 0.);   // the point being lit, noted by shadowAt() for pools()
uniform sampler2D uShadow; uniform mat4 uShadowMat; uniform float uShadowOn, uShadowTexel;
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float shadowAt(vec3 wp, vec3 n) {
  gP = wp; if (uShadowOn < .01) return 1.;
  vec3 c = (uShadowMat * vec4(wp + n * (.14 + .5 * (1. - clamp(dot(n, uSunDir), 0., 1.)) * uShadowTexel * 2048.), 1.)).xyz * .5 + .5;
  vec2 e = abs(c.xy - .5) * 2.; float fade = smoothstep(.82, .98, max(e.x, e.y));
  if (fade >= 1. || c.z > 1.) return 1.;
  float s = 0., b = c.z - .0005; vec2 t = vec2(uShadowTexel);
  s += step(b, texture2D(uShadow, c.xy + t * vec2(-1.5, -.6)).r); s += step(b, texture2D(uShadow, c.xy + t * vec2(.6, -1.5)).r);
  s += step(b, texture2D(uShadow, c.xy + t * vec2(1.5, .6)).r); s += step(b, texture2D(uShadow, c.xy + t * vec2(-.6, 1.5)).r);
  return mix(1., mix(s * .25, 1., fade), uShadowOn);
}
// Lamps and floodlights: a map of the pools they throw, so walls, grass and people in them light up too. No real lights.
vec3 pools(float up) {
  if (uLamp + uFlood < .01) return vec3(0.);
  vec4 m = texture2D(uLampMap, (gP.xz - uLampRect.xy) / uLampRect.zw); float h = gP.y - (m.b * 306. - 150.), k = .62 + .38 * up;
  return vec3(1.02, .67, .25) * m.r * uLamp * smoothstep(7.5, 2.2, h) * k + vec3(.86, .92, .98) * m.g * uFlood * smoothstep(30., 12., h) * k;
}
vec3 dusk(vec3 a) { return mix(a, luma(a) * vec3(.88, 1., 1.16), (1. - uDay) * .22); }   // eyes lose colour in the dark
// Wide, soft terminator; shade is the surface's own colour under a violet-blue sky, never grey.
vec3 light(vec3 a, vec3 n, float sh) {
  if (uIndoor > .5) return a * mix(vec3(.50, .40, .38), vec3(1.02, .86, .70), clamp((uDay - 1.) * .07 + .52 + .22 * n.y + .16 * n.x + .10 * n.z, 0., 1.));
  vec3 pool = a * pools(n.y); a = dusk(a);
  float ndl = dot(n, uSunDir), lit = smoothstep(-.12, .38, ndl) * sh * uKey, wall = 1. - abs(n.y);
  vec3 shade = a * uShade * (1. + .22 * n.y * wall + .10 * n.y) + a * uBounce * wall;
  vec3 sun = a * uSunTint * mix(1., mix(.86, 1.04, clamp(ndl, 0., 1.)), wall);
  return mix(shade, sun, lit) + pool;
}`;
export const FOG = /* glsl */`
uniform vec3 uHorizon, uHorizonSun; uniform vec4 uFog;
vec3 horizonColor(vec3 dir) { vec2 d = normalize(dir.xz + 1e-5), s = normalize(uSunAt.xz + 1e-5); return mix(uHorizon, uHorizonSun, pow(max(dot(d, s) * .5 + .5, 0.), 3.)); }
vec3 fog(vec3 col, vec3 wp) {
  if (uIndoor > .5) return col;
  vec3 v = wp - cameraPosition; float d = length(v), k = uFog.z, fd = 1. - exp(-uFog.x * d);
  float hi = abs(v.y) > .01 ? (exp(-k * cameraPosition.y) - exp(-k * wp.y)) / (k * v.y) * d : exp(-k * cameraPosition.y) * d;
  float f = min(1. - (1. - fd) * exp(-uFog.y * clamp(hi, 0., 4e3)), uFog.w);
  return mix(col, horizonColor(v / max(d, 1e-3)), f);
}
vec3 tone(vec3 c) { c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .90) * .97 + vec3(.012, .009, .014); vec3 x = max(c - .68, 0.); return min(c, vec3(.68)) + .32 * (1. - exp(-x / .32)); }`;
// the last line breaks up the bands that dark, slow gradients show in 8 bits
export const OUT = c => `gl_FragColor = vec4(tone(${c}), 1.0);\n#include <colorspace_fragment>\n gl_FragColor.rgb += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255.;`;

// ---- the light, by the height of the sun in degrees, morning and evening apart. They meet at noon (22 and up) and at night (-16 and down).
// [sun height, skyTop, skyMid, horizon, horizon toward the sun, light, shade, bounce, glow]
const NOON = [22, '#5796e2', '#9fc9ee', '#dfe9ee', '#f8efdc', [1.08, 1.02, .92], [.54, .63, .80], .10, '#fff6e0'], NIGHT = [-16, '#0d1433', '#1a234e', '#2a3363', '#2d3566', [.22, .29, .54], [.098, .132, .30], 0, '#2c3660'];
const DARK = [-11, '#161e4d', '#2a3569', '#3b437b', '#565286', [.28, .32, .56], [.16, .195, .42], .01, '#3c3b69'];
const rows = l => l.map(k => ({ el: k[0], v: [...k.slice(1, 5).flatMap(h => C(h).toArray()), ...k[5], ...k[6], k[7], ...C(k[8]).toArray()] }));
const AM = rows([NIGHT, DARK,
  [-8, '#222e6b', '#404e8c', '#605f97', '#8a6e94', [.36, .38, .58], [.26, .30, .56], .01, '#5a5480'],
  [-5, '#394b90', '#6d72ae', '#9a86ac', '#cc949e', [.48, .44, .60], [.35, .37, .64], .02, '#92708c'],
  [-2, '#566aae', '#a491c6', '#d3a2b4', '#f2ae9c', [.76, .60, .64], [.47, .47, .73], .04, '#e09e92'],
  [.5, '#6780c2', '#c0a8d0', '#ebb4b6', '#ffc29a', [1.02, .76, .65], [.54, .53, .78], .06, '#ffb890'],
  [4, '#6f8fce', '#c9b7d6', '#efc9c2', '#ffd9a8', [1.10, .86, .68], [.56, .56, .80], .06, '#ffd2a0'],
  [12, '#5f9be0', '#a9cdec', '#e6e6e2', '#ffeccb', [1.10, .99, .84], [.52, .60, .80], .09, '#fff0cc'], NOON]);
const PM = rows([NIGHT, DARK,
  [-7.5, '#242e6c', '#434b8d', '#625c94', '#a4708c', [.37, .37, .57], [.27, .30, .56], .02, '#6c5282'],
  [-4, '#363e86', '#6b5fa2', '#9b6f9c', '#da8474', [.52, .42, .52], [.40, .37, .64], .04, '#bb686a'],
  [-1.5, '#464a94', '#8468ac', '#c07c9c', '#f08a68', [.80, .50, .50], [.49, .42, .70], .07, '#f07858'],
  [1.5, '#5358a8', '#a878b4', '#e08a90', '#ff9550', [1.16, .62, .42], [.55, .43, .70], .10, '#ff8a4a'],
  [5, '#5f6cbc', '#c394bf', '#f0a48c', '#ffb158', [1.26, .77, .46], [.57, .45, .70], .12, '#ffae55'],
  [9, '#5e7fca', '#c3b0d2', '#f3c4a4', '#ffca7c', [1.22, .88, .58], [.56, .50, .74], .11, '#ffc873'],
  [15, '#5b8fd8', '#a9c6e6', '#ecdfd0', '#ffe6b8', [1.13, .98, .80], [.54, .58, .78], .10, '#ffeab8'], NOON]);
export function palette(el, morning) { const K = morning ? AM : PM; let i = 0; while (i < K.length - 2 && K[i + 1].el <= el) i++; const a = K[i], b = K[i + 1], f = Math.min(1, Math.max(0, (el - a.el) / (b.el - a.el))); return a.v.map((x, j) => x + (b.v[j] - x) * f); }
// One moment of light: c = palette (22 numbers), then glow on surfaces rgb, key, shadow, lamp, flood, lit classrooms, lit homes, day, stars, sun disc, moon disc.
// key, sun, moon = [azimuth, height] in radians, lst = turn of the stars. Writes every light uniform, every time.
export function applyLight({ c, key, sun, moon, lst }) {
  const u = (n, i) => U[n].value.fromArray(c, i), d = (n, [a, e]) => U[n].value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  u('uSkyTop', 0); u('uSkyMid', 3); u('uHorizon', 6); u('uHorizonSun', 9); u('uSunTint', 12); u('uShade', 15); U.uBounce.value.set(c[18], c[18] * .75, c[18] * .5); u('uSunGlow', 19); u('uGlow', 22);
  [U.uKey.value, U.uShadowOn.value, U.uLamp.value, U.uFlood.value, U.uWin.value.x, U.uWin.value.y, U.uDay.value, U.uStars.value, U.uDisc.value.x, U.uDisc.value.y] = c.slice(25);
  d('uSunDir', key); d('uSunAt', sun); d('uMoonAt', moon); U.uLst.value = lst;
}
export const mat = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });

// Solid vertex-coloured material (props, bikes, landmark extras). Vertex colours are sRGB bytes.
export const SRGB = 'vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }';
export const solidMaterial = (extra = {}) => mat({
  vertexColors: true, ...extra,
  vertexShader: `${SRGB} varying vec3 vC, vN, vW; void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\n vC = lin(color);\n#ifdef USE_INSTANCING_COLOR\nvC *= instanceColor;\n#endif\n vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT}${FOG} varying vec3 vC, vN, vW; void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec3 c = light(vC, n, shadowAt(vW, n)); ${OUT('fog(c, vW)')} }`,
});
export function paint(geo, hex) { // one flat colour as a byte attribute, so parts can be merged
  if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv');
  const c = parseInt(hex.slice(1), 16), n = geo.attributes.position.count, a = new Uint8Array(n * 3); for (let i = 0; i < n; i++) a.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3, true)); return geo;
}
