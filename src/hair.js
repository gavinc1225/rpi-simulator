// hair.js: the player's hair: its styles, and how it trails behind the head. Drawn for the head in shape.js (SKULL), skinned to bone 2.
import * as THREE from 'three';
import { SLOT, bigger, loft, put, ball } from './shape.js';
export const STYLES = ['Short', 'Messy', 'Curly', 'Long', 'Ponytail', 'Bun', 'Buzzed'];
export function hair(out, o) { const G = [];
  const s = o.hat !== 'None' && !/Long|Ponytail/.test(o.hairStyle) ? 'Buzzed' : o.hairStyle, H = SLOT.hair, y = 1.632, cap = (r, th, tilt, dy = 0, sx = .95, sz = 1.04) => put(G, new THREE.SphereGeometry(r, 18, 10, 0, 6.2832, 0, th).scale(sx, 1.12, sz).rotateX(tilt).translate(0, y + .004 + dy, .002), 2, H);
  if (s === 'Buzzed') cap(.1165, 1.62, .42);
  else { cap(.124, 1.66, .46, .004); if (s === 'Short' || s === 'Messy') { put(G, ball(.06, -.03, y + .098, -.066, 1.25, .5, .75), 2, H); put(G, ball(.05, .045, y + .096, -.062, 1, .5, .75), 2, H); }
    if (s === 'Messy') for (const [x, h, z, a, b, r] of [[-.06, .11, -.03, .6, .5, .03], [.02, .135, -.02, .2, -.3, .034], [.075, .1, .01, -.3, -.9, .03], [-.03, .13, .045, -.7, .3, .034], [.045, .12, .06, -1, -.4, .032], [-.085, .07, .04, -.6, 1.1, .03], [0, .08, .105, -1.6, 0, .034], [.07, .05, .085, -1.6, -.6, .03], [-.05, .115, -.075, 1.1, .3, .028]]) put(G, new THREE.ConeGeometry(r, .075, 7).rotateX(a).rotateZ(b).translate(x, y + h, z), 2, H, '#ffffff', () => .25);
    if (s === 'Curly') for (let i = 0; i < 34; i++) { const a = i * 2.39996, v = 1 - i / 34 * 1.18, q = Math.sqrt(Math.max(0, 1 - v * v)); const x = Math.cos(a) * q, z = Math.sin(a) * q; if (z < -.35 && v < .45) continue; put(G, ball(.036 + (i % 3) * .004, x * .108, y + .012 + v * .125, z * .112 + .008, 1, 1, 1, 8, 6), 2, H, i % 2 ? '#ffffff' : '#ececec'); }
    if (s === 'Long') loft(G, [[0, y + .07, .02, .112, .108, 2], [0, y - .02, .034, .12, .1, 2], [0, y - .12, .062, .118, .072, 2], [0, y - .22, .078, .108, .05, 2], [0, y - .3, .08, .085, .034, 2]], H, { n: 16, flap: v => v * v * 1.3 });
    if (s === 'Ponytail') { put(G, ball(.03, 0, y + .05, .125, 1, 1, 1, 9, 7), 2, SLOT.trim); loft(G, [[0, y + .05, .14, .028, .03, 2], [0, y - .01, .178, .038, .036, 2], [0, y - .11, .19, .036, .032, 2], [0, y - .21, .18, .02, .018, 2], [0, y - .25, .172, .006, .006, 2]], H, { n: 9, flap: v => v * 1.8 }); }
    if (s === 'Bun') put(G, ball(.05, 0, y + .115, .075, 1, .9, 1), 2, H); }
  for (const g of G) out.push(bigger(g)); }

// the shader's part: moves a point w that sits at p on the unmoved body. k: sway (0 root, 1 tip) and phase. The skull is solid: no hair comes nearer to its middle than it was drawn
export const SWAY = /* glsl */`uniform vec3 uHair; vec3 sway(vec3 w, vec3 p, vec2 k, mat4 head) { if (k.x <= 0.) return w; vec3 m = vec3(0., 1.645, -.007), c = (head * vec4(m, 1.)).xyz; w += uHair * k.x * k.x; vec3 d = w - c; return c + d * max(1., min(length(p - m), .15) / max(length(d), .01)); }`;
// how far the tips trail, in metres. step() is called every frame with the head's place in the world
export function createSway() { const v = new THREE.Vector3(); return { v, step(dt, head) { return v; }, reset() { v.set(0, 0, 0); } }; }
