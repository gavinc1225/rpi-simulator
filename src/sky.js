// sky.js: painted gradient dome, drifting brush clouds, sun and moon discs, and the stars over Troy. Shares horizonColor() with the fog.
import * as THREE from 'three';
import { LIGHT, FOG, OUT, U, mat } from './look.js';
import { rng } from './geom.js';
const CLOUD = /* glsl */`vec2 cloud(vec3 d) { vec2 p = d.xz / (d.y + .22);
  float a = texture2D(uNoise, p * .055 + uTime * .00035).r, b = texture2D(uNoise, p * .17 + vec2(.3, uTime * .0005)).g, e = texture2D(uNoise, p * vec2(.03, .11) + .5).r;
  float c = smoothstep(.50, .74, a * .68 + b * .34) * .85 + smoothstep(.55, .8, e) * .3; return vec2(clamp(c * smoothstep(.015, .16, d.y) * (1. - smoothstep(.55, 1., d.y) * .5), 0., .85), b); }`;
// the brightest real stars, [right ascension in hours, declination in degrees, magnitude]: Orion, the Dippers, Cassiopeia and friends, then small ones at random
const BRIGHT = [[6.75, -16.7, -1.4], [14.26, 19.2, 0], [18.62, 38.8, 0], [5.28, 46, .1], [5.24, -8.2, .1], [7.66, 5.2, .4], [5.92, 7.4, .5], [19.85, 8.9, .8], [4.6, 16.5, .9], [13.42, -11.2, 1], [16.49, -26.4, 1], [7.76, 28, 1.1], [22.96, -29.6, 1.2], [20.69, 45.3, 1.25], [10.14, 12, 1.4], [7.58, 31.9, 1.6], [5.42, 6.3, 1.6], [5.44, 28.6, 1.65], [5.6, -1.2, 1.7], [5.68, -1.9, 1.75], [5.53, -.3, 2.2], [5.8, -9.7, 2.1],
  [12.9, 56, 1.8], [11.06, 61.8, 1.8], [13.79, 49.3, 1.85], [13.4, 54.9, 2.1], [11.03, 56.4, 2.35], [11.9, 53.7, 2.4], [12.26, 57, 3.3], [2.53, 89.3, 2], [14.85, 74.2, 2.1], [15.35, 71.8, 3], [.68, 56.5, 2.2], [.15, 59.1, 2.3], [.95, 60.7, 2.2], [1.43, 60.2, 2.7], [1.91, 63.7, 3.4], [3.41, 49.9, 1.8], [3.14, 41, 2.1], [2.12, 23.5, 2], [1.16, 35.6, 2.1], [2.07, 42.3, 2.2], [.14, 29.1, 2.1], [23.08, 15.2, 2.5], [23.06, 28.1, 2.4], [.22, 15.2, 2.8], [20.37, 40.3, 2.2], [20.77, 34, 2.5], [19.5, 28, 3], [19.75, 45.1, 2.9], [6.63, 16.4, 1.9], [6.38, -18, 2], [7.14, -26.4, 1.8], [6.98, -29, 1.5], [15.58, 26.7, 2.2], [11.82, 14.6, 2.1], [10.33, 19.8, 2.3], [17.58, 12.6, 2.1], [17.94, 51.5, 2.2], [.73, -18, 2], [3.79, 24.1, 2.9], [3.75, 24.1, 3.6], [3.77, 24.4, 3.8], [3.82, 24.05, 3.6]];
function stars() {
  const r = rng(31), P = [], S = [], put = (ra, dec, m, w) => { const a = ra * Math.PI / 12, d = dec * Math.PI / 180; P.push(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)); S.push(m, w, r()); };
  for (const [a, d, m] of BRIGHT) put(a, d, Math.max(.42, 1.12 - m * .19), r()); for (let i = 0; i < 1500; i++) put(r() * 24, Math.asin(r() * 2 - 1) * 57.3, .26 + .44 * r() ** 3, r());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); const size = new THREE.Vector2();
  const m = new THREE.Points(g, mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 } },
    vertexShader: `${LIGHT}${CLOUD} attribute vec3 aS; uniform float uLst, uStars, uPx; varying vec4 vS; void main() { float c = cos(uLst), s = sin(uLst), X = position.x * c + position.y * s, W = position.x * s - position.y * c; vec3 d = vec3(-W, ${Math.sin(42.7303 * Math.PI / 180).toFixed(5)} * position.z + ${Math.cos(42.7303 * Math.PI / 180).toFixed(5)} * X, ${Math.sin(42.7303 * Math.PI / 180).toFixed(5)} * X - ${Math.cos(42.7303 * Math.PI / 180).toFixed(5)} * position.z);
      float a = aS.x * uStars * smoothstep(.02, .30, d.y) * (.86 + .14 * sin(uTime * (.7 + aS.z * 1.6) + aS.z * 50.)); if (a > .01) a *= 1. - cloud(d).x * 1.1; vS = vec4(mix(vec3(.72, .82, 1.), vec3(1., .88, .70), aS.y * aS.y), min(a * 1.9, 1.));
      vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(d * 100., 1.); gl_Position = a < .02 ? vec4(2., 2., 2., 1.) : p.xyww; gl_PointSize = max(1.8, uPx * (.0032 + .0062 * aS.x)); }`,
    fragmentShader: `precision highp float; varying vec4 vS; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vS.rgb, vS.a * smoothstep(1., .15, r)); }` }));
  m.onBeforeRender = q => { m.material.uniforms.uPx.value = q.getDrawingBufferSize(size).y; }; m.frustumCulled = false; m.renderOrder = -9; return m;
}
export function buildSky() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), mat({ side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `${LIGHT}${FOG}${CLOUD} uniform vec3 uSkyTop, uSkyMid, uSunGlow, uMoonAt; uniform vec2 uDisc; varying vec3 vD;
      void main() { vec3 d = normalize(vD); float h = clamp(d.y, -.2, 1.), sd = max(dot(d, uSunAt), 0.), md = max(dot(d, uMoonAt), 0.), dark = 1. - uDay; vec3 hor = horizonColor(d);
        vec3 sky = h < .22 ? mix(hor, uSkyMid, smoothstep(-.02, .22, h)) : mix(uSkyMid, uSkyTop, smoothstep(.22, .9, h));
        sky += uSunGlow * (.16 * pow(sd, 6.) + .30 * pow(sd, 48.));
        float cover = 0.; vec3 cl = sky; if (d.y > .015) { vec2 k = cloud(d); cover = k.x;
          vec3 lit = mix(mix(hor, uSunGlow, .55 + .45 * pow(sd, 2.)) * 1.06, uSkyMid * 1.5, dark), sh = mix(mix(uSkyMid, hor, .45), uSkyMid * .82, dark); lit += vec3(.34, .40, .56) * uDisc.y * dark * pow(md, 14.); cl = mix(sh, lit, smoothstep(.35, .75, k.y)); }
        // the moon: a ball lit from where the sun really is, so its phase and tilt come out by themselves
        if (uDisc.y > .001 && md > .5) { sky += vec3(.42, .52, .78) * uDisc.y * dark * (.10 * pow(md, 24.) + .22 * pow(md, 420.));
          vec3 q = (d - uMoonAt * md) / .024; float r = length(q); if (r < 1.04) { vec3 n = q - uMoonAt * sqrt(max(0., 1. - r * r)); float ph = smoothstep(-.10, .22, dot(n, uSunAt)), sea = smoothstep(.42, .62, texture2D(uNoise, q.xy * .11 + .37).r);
            sky = mix(sky, mix(sky + .02 * dark, vec3(.98, .96, .88) * (1. - .16 * sea), ph), smoothstep(1.04, .96, r) * uDisc.y); } }
        sky = mix(sky, cl, cover);
        sky += uSunGlow * smoothstep(.99955, .9998, sd) * 1.5 * uDisc.x;
        ${OUT('sky')} }` }));
  mesh.renderOrder = -10; mesh.frustumCulled = false; const st = stars(); mesh.add(st); mesh.onBeforeRender = () => { st.visible = U.uStars.value > .01; }; return mesh;
}
