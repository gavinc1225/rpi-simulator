// shops.js: the corner of College Avenue and 14th Street. Big Apple Pizzeria (maroon clapboard house over a gold shopfront) after the photo on the restaurant's own site,
// The Kebab Zone (low red brick shop under a dark sloped fascia) after a visitor's night photo; sizes from the 2024 aerial photo and LiDAR.
// Guessed: the pizzeria's door, its 14th Street side and its back; which way the kebab shop's roof drains.
import * as THREE from 'three';
import { VZ } from './ground.js';
import { outward } from './geom.js';
import { site, style, PAT } from './kit.js';
const LIT = 36, Y = v => v * VZ, O = [68, 374.9], ux = .9695, uz = .2449, at = (s, t) => [O[0] + ux * s - uz * t, O[1] + uz * s + ux * t];
export const FORECOURT = [[-2.4, -3.2], [21.2, -3.2], [21.2, 1], [9.8, 3.4], [0, 7.7], [-2.4, 7.7]].map(q => at(...q));   // concrete round both shops (read by ground.js)
const MAR = '#6f3239', GOLD = '#d9a336', WHT = '#ece8de', PLI = '#4b2126', INK = '#2a292d', RED = '#c9252c', SERIF = '900 42px "Rockwell Extra Bold", Rockwell, "Roboto Slab", Georgia, serif';
const plain = (wall, pat) => style({ wall, pat, win: 5 }), PANE = [67, 82, 90];
// LIT is a pane number whose lamp stays on late, as both shops do.
// one sheet of glass, whatever its size (Batch.wall leaves walls under 1.6 m without windows); n picks which lamp it gets after dark
function glass(k, S, s0, t0, s1, t1, y0, y1, n = 0) { const a = S.p(s0, t0), b = S.p(s1, t1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = y1 - y0, o = outward(a, b), v = (p, u, y) => k.B.v([p[0], y, p[1]], o, PANE, u + n * L, y - y0 + .001, h + 9, 1.19, [h + .01, L, L, (n + 1) * L], [150, 146, 138, 48], PANE, [23, 0, 0, 0]); v(a, 0, y0); v(b, L, y0); v(b, L, y1); v(a, 0, y0); v(b, L, y1); v(a, 0, y1); }
// a framed window standing a little proud of a north (n) or west (w) wall; a and b run along the wall
function win(k, S, side, a, b, y0, y1, f = .11, d = 0, n = 0) { const N = side === 'n', q = (c, a0, b0, u, v, lo, hi) => N ? S.blk(c, a0, b0, d - v, d - u, lo, hi) : S.blk(c, d - v, d - u, a0, b0, lo, hi); q(WHT, a - f, b + f, 0, .07, y0 - f, y1 + f); if (N) glass(k, S, a, d - .085, b, d - .085, y0, y1, n); else glass(k, S, d - .085, b, d - .085, a, y0, y1, n); for (const [u, v] of [[a - f, a + .03], [b - .03, b + f]]) q(WHT, u, v, .05, .13, y0 - f, y1 + f); for (const [u, v] of [[y0 - f, y0 + .03], [y1 - .03, y1 + f]]) q(WHT, a - f, b + f, .05, .13, u, v); }
export const SHOPS = {
  w237173278(k) { // Big Apple Pizzeria
    const S = site(k, ...O, ux, uz), g = Y(9.05), foot = Y(8.1), up = plain(MAR, PAT.clap), gold = plain(GOLD, PAT.flat), W = 9.8, D = 7.7, sh = g + 3.5, ev = g + 5.6, m = D / 2, rise = 1.85;
    S.box(up, 0, W, 0, D, foot, sh, { n: gold, w: gold, roof: 0, solid: 0 }).box(up, 0, W, 0, D, sh, ev, { roof: 0, solid: 0 }).prism(MAR, [[0, ev], [D, ev], [m, ev + rise]], 's', 0, W, PAT.clap); S.solid(0, W, 0, D, foot, ev, { rise, slope: rise / m });
    for (const [e, z] of [[0, -1], [D, 1]]) { const o = .4, q = rise / m; S.prism('#77777a', [[e + z * o, ev - q * o], [e + z * o, ev - q * o + .16], [m, ev + rise + .16], [m, ev + rise]], 's', -.3, W + .3); S.blk(WHT, -.3, W + .3, e + z * o - .05, e + z * o + .05, ev - q * o - .16, ev - q * o + .12); }
    // shopfront: maroon foot, white panels, four windows with a clock between them, white cornices above and below the gold band
    S.blk(PLI, -.06, W, -.07, 0, foot, g + .26).blk(PLI, -.07, 0, -.07, D, foot, g + .26); const P = [[.5, 2.05], [2.32, 3.87], [4.66, 6.25], [6.52, 8.2]];
    for (const [a, b] of P) { win(k, S, 'n', a, b, g + .85, g + 2.42, .11, 0, LIT); S.blk(WHT, a - .08, b + .08, -.06, 0, g + .33, g + .66); } for (const [a, b] of [[.7, 2.5], [2.9, 4.7]]) { win(k, S, 'w', a, b, g + .85, g + 2.42, .11, 0, LIT); S.blk(WHT, -.06, 0, a - .08, b + .08, g + .33, g + .66); }
    for (const [y0, y1, o] of [[2.6, 2.74, .2], [3.32, 3.44, .16], [3.44, 3.56, .3]]) S.blk(WHT, -o, W, -o, 0, g + y0, g + y1).blk(WHT, -o, 0, 0, D, g + y0, g + y1);
    for (const [a, b] of [[-.09, .27], [8.46, 8.86], [9.62, W + .02]]) S.blk(WHT, a, b, -.1, 0, g + .26, g + 2.6); S.blk(WHT, -.1, 0, -.09, .27, g + .26, g + 2.6).blk(WHT, -.1, 0, D - .36, D, g + .26, g + 2.6);
    S.blk(WHT, 8.86, 9.62, -.05, 0, g, g + 2.6); glass(k, S, 8.96, -.07, 9.52, -.07, g + .45, g + 2.2, LIT); S.blk('#8d9296', 9.44, 9.48, -.13, -.07, g + .95, g + 1.3);
    S.geo(INK, new THREE.CylinderGeometry(.27, .27, .09, 18).rotateX(Math.PI / 2).translate(4.27, 2.2, -.06), g).geo('#e9e6dd', new THREE.CylinderGeometry(.2, .2, .02, 18).rotateX(Math.PI / 2).translate(4.27, 2.2, -.115), g).blk(INK, 4.26, 4.28, -.14, -.12, g + 2.2, g + 2.35).blk(INK, 4.16, 4.27, -.14, -.12, g + 2.19, g + 2.21);
    k.extras.push({ sign: { text: 'BIG APPLE PIZZERIA', a: S.p(8.7, -.03), b: S.p(.4, -.03), y0: g + 2.75, y1: g + 3.32, bg: GOLD, fg: RED, font: SERIF, wide: 1.4, gap: 5, lit: 1 } });
    for (const s of [1.1, 2.25, 4.9, 6.75]) { S.geo(INK, new THREE.TorusGeometry(.27, .022, 5, 8, Math.PI).rotateY(Math.PI / 2).translate(s, 4.28, -.29), g).cyl(INK, s, -.56, g + 4.05, g + 4.29, .16, .04, 9).cyl(INK, s, -.05, g + 4.18, g + 4.34, .07, .07, 7); }
    for (const s of [2.95, 7.45]) win(k, S, 'n', s - .38, s + .38, g + 3.85, g + 5.15, .08, 0, s < 5 ? 2 : 5); for (const t of [2.4, 5.3]) win(k, S, 'w', t - .38, t + .38, g + 3.85, g + 5.15, .08, 0, t < 4 ? 3 : 4);
    // hanging sign at the corner, read from both ways along College Avenue
    S.blk(INK, .02, .2, -1.42, -.16, g + 2.8, g + 3.98).blk(INK, .08, .14, -1.3, 0, g + 3.98, g + 4.04); for (const [s, a, b] of [[.215, -.21, -1.37], [.005, -1.37, -.21]]) for (const [t, y0, y1, c] of [['BIG APPLE', 3.5, 3.93, RED], ['PIZZERIA', 3.16, 3.5, RED], ['OPEN LATE NIGHT!', 2.85, 3.16, INK]]) k.extras.push({ sign: { text: t, a: S.p(s, a), b: S.p(s, b), y0: g + y0, y1: g + y1, bg: '#f3f0e8', fg: c, font: '700 22px Rockwell, Georgia, serif', town: 1, lit: 1 } });
    // lower wing behind the forecourt
    S.box(up, W, 12.75, 3.2, D, foot, g + 5.2, { solid: 1, par: .15, coping: WHT, roof: '#8b8a86', w: 0 }).blk(WHT, 10.6, 11.7, 3.12, 3.2, g - .1, g + 2.25).blk('#5b4648', 10.7, 11.6, 3.08, 3.2, g - .1, g + 2.15); return true; },

  w460831412(k) { // The Kebab Zone
    const S = site(k, ...O, ux, uz), g = Y(9.02), foot = Y(8), BR = '#9c5344', a = 12.8, z = 20.4, f = -.5, SL = '#34323a';
    S.box(plain(BR, PAT.brick), a, z, f, 7.7, foot, g + 3.3, { solid: 1, par: .2, coping: '#55525a', roof: '#66646a' });
    S.prism(SL, [[f - .5, g + 2.7], [f - .5, g + 2.98], [f + .3, g + 4.15], [f + .7, g + 4.15], [f + .7, g + 2.7]], 's', a - .12, z + .12, PAT.flat).blk('#8a4a40', a - .05, z + .05, f - .44, f, g + 2.62, g + 2.72);
    S.blk('#ddd5c4', 15.3, 19.5, f - .2, f, g + 2.38, g + 2.6); win(k, S, 'n', 15.5, 19.3, g + .95, g + 2.3, .11, f, LIT);
    S.blk('#c9b9a6', 15.3, 19.5, f - .16, f, g + .74, g + .85);
    S.blk('#e6e2ea', 13.35, 14.45, f - .08, f, g - .1, g + 2.4); glass(k, S, 13.53, f - .1, 14.27, f - .1, g + .3, g + 2.15, LIT); S.blk('#6d6f75', 14.18, 14.23, f - .17, f - .1, g + .95, g + 1.3);
    S.blk(INK, 14.72, 17.18, f - .66, f - .3, g + 3, g + 4.02); k.extras.push({ sign: { text: 'The KEBAB ZONE', a: S.p(17.12, f - .68), b: S.p(14.78, f - .68), y0: g + 3.06, y1: g + 3.96, bg: '#dbe6f5', fg: '#c1202f', font: '800 40px Figtree, Arial, sans-serif', lit: 1 } }); S.blk('#6d6f75', 15.4, 15.5, f - .3, f + .4, g + 3.3, g + 3.4).blk('#6d6f75', 16.4, 16.5, f - .3, f + .4, g + 3.3, g + 3.4);
    // café tables, a stack of stools, a folding board and the timber fence to the next house
    const h = (s, t) => k.H.at(...S.p(s, t)); for (const s of [15.7, 18.6]) { const t = f - .95, y = h(s, t); S.cyl(INK, s, t, y + .7, y + .74, .36, .36, 12).cyl(INK, s, t, y, y + .7, .03, .03, 6).cyl(INK, s, t, y, y + .04, .22, .22, 8); for (const q of [-.65, .65]) { S.cyl(INK, s + q, t, y + .43, y + .47, .17, .17, 9); for (const [u, v] of [[-.12, -.12], [.12, -.12], [0, .14]]) S.cyl(INK, s + q + u, t + v, y, y + .43, .014, .014, 4); } } { const s = 17.1, t = f - .4, y = h(s, t); S.cyl('#77787d', s, t, y, y + 1.15, .2, .17, 8); }
    { const s = 19, t = -2.5, y = h(s, t); for (const q of [-1, 1]) S.prism(q < 0 ? INK : '#3b3a40', [[s + q * .34, y], [s + q * .3, y], [s, y + 1.02], [s + q * .04, y + 1.02]], 't', t - .32, t + .32); } S.blk('#8a6947', z, 22.5, .6, .68, foot, g + 1.95, PAT.board).solid(z, 22.5, .55, .73, foot, g + 1.95); return true; } };
