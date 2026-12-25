// campus.js: buildings modelled by hand from the walking-tour video, on the mapped footprint and with LiDAR roof levels.
// Y(v) turns a surveyed ground level (metres above the '86 Field) into world height; heights above that are added unscaled.
// Each builder returns true: it replaces the automatic building. STRUCTURES holds bridges and terraces that belong to no building.
import * as THREE from 'three';
import { VZ } from './ground.js';
import { site, style, PAT, mul } from './kit.js';
import { WEST, OUTDOORS } from './campus-west.js';
import { PLAZA, WALKWAY } from './plaza.js';
import { WORKS } from './works.js';
import { SHOPS } from './shops.js';
import { HIGHLAND } from './highland.js';
import { COURT } from './court.js';
const Y = v => v * VZ, BR = '#8f5c4c', JB = '#6b4c42', CON = '#c3b69f', CONL = '#d6cab4', STN = '#e2d8c2', RED = '#c9333c', DK = '#33383b', GL = '#5f7480';
const flat = (wall, pat = PAT.brick, o = {}) => style({ wall, pat, win: 5, ...o });
const roofRing = (k, y, col) => k.cap(k.B, k.rec.rings, y, k.hex(col));

const CORE = {
  // ---- Rensselaer Union: brick podium with a sunken plaza, recessed glass main floor, overhanging top storey (30:55, 32:20)
  w104737234(k) {
    const S = site(k, 236.3, 2.5, .983, .1836), T = Y(6.5), PZ = Y(2.72), r = k.rec.rings[0], pod = flat(BR), L = r.map(q => S.loc(...q)), low = Y(.4);
    r.forEach((a, i) => k.B.wall(a, r[(i + 1) % r.length], low, T, low, pod)); roofRing(k, T, '#b9ad9a'); k.solid(k.rec.rings, low, T);
    for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], lobe = a[1] > 55 || b[1] > 60, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < .4) continue; const g = new THREE.BoxGeometry(d + .3, .55, .5).translate(0, T - .05, 0).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); S.geo(CON, g); if (!lobe && !(a[1] < 3 && b[1] < 3)) S.rail(RED, [a, b], T + .2, 1.0, 1, 2); }
    S.rail(RED, [[5.5, 56.5], [44, 57.5]], T, 1.05, 1, 2); k.cap(k.B, [[[7, 58], [43.5, 58.6], [43.6, 68], [43, 70.2], [40.6, 73], [39, 73.9], [26.8, 74], [25.6, 73.4], [22.3, 69.8], [21.8, 65.7], [7, 65.4]].map(q => S.p(...q))], T + .16, k.hex('#87a052')); // planted roof
    for (const c of [20, 29.2, 38.4]) { S.prism('#9b5c4b', S.arch(7, 1.7, 2.5, PZ, c, 14), 's', .35, .75); S.prism('#6b4638', S.arch(6.2, 1.7, 2.15, PZ, c, 14), 's', .25, .8); S.prism('#46565e', S.arch(5.6, 1.75, 1.9, PZ + .1, c, 12), 's', .2, .9); for (const q of [-1.4, 0, 1.4]) S.blk('#8a5536', .1, .3, c + q - .06, c + q + .06, PZ, PZ + 3.2); S.blk('#8a5536', .1, .3, c - 2.7, c + 2.7, PZ + 2.2, PZ + 2.32); }
    for (const c of [15.2, 24.6, 33.8, 42.8]) S.blk(CON, .2, .9, c - .5, c + .5, PZ, T).blk('#39464d', .1, .4, c - .24, c + .24, PZ + .6, T - .9);
    S.box(flat(CON, PAT.board), -14.2, -13.8, 14, 22, PZ - .5, Y(3.9) + .5, { solid: 1, par: 0 }).box(flat(CON, PAT.board), -14.2, -13.8, 27, 41, PZ - .5, Y(3.9) + .5, { solid: 1, par: 0 }); // street parapet either side of the plaza steps
    for (const [a, b] of [[-9, 18], [-10, 25], [-6, 31], [-9.5, 36], [-4.5, 22], [-5, 39]]) S.umbrella(a, b, Y(2.7), '#c8323c');
    // main floor: glass behind concrete piers, set 3-4 m back under the top storey
    const m0 = 12, m1 = 53, n0 = 8, n1 = 49, M = T + 4.2, gl = style({ wall: '#5a4a42', glass: '#46565c', trim: '#6d6a62', win: 3, ww: 1.5, gap: .02, fh: 4.2, rows: 2, cols: 1 });
    S.box(gl, m0, m1, n0, n1, T, M, { roof: 0, solid: 1 }); for (let s = 12; s <= 53; s += 8.2) for (const t of [6.4, 50.6]) S.blk(CON, s - .35, s + .35, t - .35, t + .35, T, M, PAT.board); for (let t = 8; t <= 49; t += 8.2) for (const s of [10.2, 54.8]) S.blk(CON, s - .35, s + .35, t - .35, t + .35, T, M, PAT.board);
    S.box(style({ wall: '#cfc8bb', trim: '#e8e4da', glass: '#61777f', win: 3, ww: 1.55, gap: .05, fh: 4, rows: 3, cols: 1 }), 8.6, m0, 17, 39, T, M + .2, { roof: 0, solid: 1 }); S.sign('RENSSELAER UNION', [8.45, 17.4], [8.45, 38.6], T + 1.9, T + 3.3, '#d2453c', '#ffe9dc');
    // top storey
    const U = M, H = T + 8.7, s0 = 8, s1 = 57, t0 = 4, t1 = 53, brk = flat(BR);
    S.box(brk, s0, s1, t0, t1, U + .55, H - 1.1, { roof: 0, solid: 0 }); S.blk(CONL, s0 - .4, s1 + .4, t0 - .4, t1 + .4, U, U + .55, PAT.board); S.blk(CONL, s0 - .7, s1 + .7, t0 - .7, t1 + .7, H - 1.1, H, PAT.board); k.cap(k.B, [S.ring(s0 - .3, s1 + .3, t0 - .3, t1 + .3)], H + .03, k.hex('#a9a297')); S.solid(s0 - .7, s1 + .7, t0 - .7, t1 + .7, U, H);
    const teal = style({ wall: '#cfd6d0', trim: '#cfdad5', glass: '#7fb0aa', win: 3, ww: 2.05, gap: .05, fh: 2.9 }); S.wall(teal, s0 - .25, 39.5, s0 - .25, 14.5, U + .5, H - 1.1).wall(teal, s1 + .25, 14, s1 + .25, 43, U + .5, H - 1.1).wall(teal, 18, t0 - .25, 47, t0 - .25, U + .5, H - 1.1); S.blk('#3f4b50', 24, 41, t1 - .1, t1 + .12, U + .6, H - 1.2);
    const slot = (a, side) => { const c = CONL, d = '#3d4a50', y0 = U + .9, y1 = H - 1.5; if (side === 'w') S.blk(c, s0 - .2, s0 + .1, a - .42, a + .42, y0, y1).blk(d, s0 - .26, s0, a - .18, a + .18, y0 + .25, y1 - .25); if (side === 'e') S.blk(c, s1 - .1, s1 + .2, a - .42, a + .42, y0, y1).blk(d, s1, s1 + .26, a - .18, a + .18, y0 + .25, y1 - .25); if (side === 's') S.blk(c, a - .42, a + .42, t1 - .1, t1 + .2, y0, y1).blk(d, a - .18, a + .18, t1, t1 + .26, y0 + .25, y1 - .25); if (side === 'n') S.blk(c, a - .42, a + .42, t0 - .2, t0 + .1, y0, y1).blk(d, a - .18, a + .18, t0 - .26, t0, y0 + .25, y1 - .25); };
    for (const a of [6.5, 8.2, 9.9, 43.5, 45.2, 46.9, 48.6]) { slot(a, 'w'); slot(a, 'e'); } for (const a of [11, 12.8, 14.6, 50.5, 52.2, 54]) { slot(a, 's'); slot(a, 'n'); }
    S.blk(RED, 20, 45, 49.05, 49.4, T + 2.4, T + 3.9); for (const s of [16, 25, 34, 43]) S.umbrella(s, 53, T, '#c8323c');
    const pent = flat('#8f9a9a', PAT.rib, { trim: '#7f8a8a' }); S.box(pent, 24, 42, 12, 21, H, H + 3, { solid: 1, par: .2 }).box(pent, 23, 33, 35, 45, H, H + 3, { solid: 1, par: .2 }); return true;
  },

  // ---- Jonsson Engineering Center: dark brick box on round columns over a concrete gallery (17:40-19:10)
  w104737275(k) {
    const S = site(k, -77.3, 45.8, .9888, .149), D = Y(5) + .1, lo = Y(-.3), rf = D + 20.3, bx = D + 3.7;
    const base = style({ wall: JB, trim: '#d8d2c2', glass: '#3f4d55', win: 1, ww: 2.2, gap: .25, fh: D - Y(.4), wh: 24, sill: 62 }), box = style({ wall: JB, trim: '#e6e2d6', glass: '#7d919c', win: 1, ww: 1.7, gap: .12, fh: 3.33, wh: 34, sill: 40, cols: 1, rows: 1 }), blank = flat(JB), glass = style({ wall: JB, trim: '#8a8478', glass: '#3b484f', win: 3, ww: 2.2, gap: .05, fh: 3.7, rows: 2, cols: 1 });
    // base under the deck, glazed gallery storey, then the box
    S.box(base, 4, 69, 3.2, 40, lo, D, { base: Y(.4), roof: 0, solid: 0 }).box(base, 69, 89, 3.2, 11, lo, D, { base: Y(.4), roof: 0, w: 0, solid: 0 }); S.solid(4, 69, 3.2, 40, lo, D).roof; S.solid(69, 89, 3.2, 11, lo, D); S.blk(CON, 3.9, 69, 3.2, 40, D - .3, D - .01, PAT.board).blk(CON, 69, 89.1, 3.2, 11, D - .3, D - .01, PAT.board);
    S.box(glass, 8, 69, 6.5, 40, D, bx, { roof: 0, solid: 1 }).box(glass, 69, 88, 6.5, 10.5, D, bx, { roof: 0, solid: 1 });
    for (let s = 5; s < 90; s += 7.6) S.cyl(CONL, s, 4.6, D, bx, .42); for (let t = 12; t < 40; t += 8) S.cyl(CONL, 5, t, D, bx, .42);
    const faces = (a, b, c, d, side) => { const inset = 3.4, L = Math.hypot(c - a, d - b), u = (c - a) / L, v = (d - b) / L, q = f => [a + u * f, b + v * f]; S.wall(blank, ...q(0), ...q(inset), bx, rf); S.wall(box, ...q(inset), ...q(L - (side || .6)), bx, rf - .9, bx); S.wall(blank, ...q(inset), ...q(L - (side || .6)), rf - .9, rf); S.wall(blank, ...q(L - (side || .6)), ...q(L), bx, rf); };
    faces(3, 3, 90.6, 3); faces(90.6, 3, 90.6, 11.5, 3); faces(90.6, 11.5, 69.5, 11.5); faces(69.5, 11.5, 69.5, 40.6); faces(69.5, 40.6, 3, 40.6); faces(3, 40.6, 3, 3, 3.4);
    const RG = [[3, 3], [90.6, 3], [90.6, 11.5], [69.5, 11.5], [69.5, 40.6], [3, 40.6]].map(q => S.p(...q)); k.cap(k.B, [RG], rf - .05, k.hex('#a49c90')); k.solid([RG], bx, rf); k.cap(k.B, [RG], bx, k.hex('#cdbf9f'));
    for (const t of [3.4, 5, 6.6]) S.blk('#b7a98c', 3.2, 90.4, t - .12, t + .12, bx - .45, bx); for (let s = 4; s < 90; s += 1.6) S.blk('#b7a98c', s - .12, s + .12, 3.2, 6.6, bx - .45, bx); // waffle soffit at the edge
    S.box(flat('#6a6a68', PAT.rib), 14, 24, 14, 24, rf, rf + 3, { solid: 1, par: .2 }).box(flat('#6a6a68', PAT.rib), 58, 68, 14, 21, rf, rf + 4.4, { solid: 1, par: .2 });
    // gallery deck along the field side, round the west end and across to the Greene Building, on round columns
    const deck = (a, b, c, d) => { S.blk(CON, a, b, c, d, D - .85, D, PAT.board); S.solid(a, b, c, d, D - .85, D); for (let s = a + .8; s < b; s += 1.5) S.blk('#a89c86', s - .1, s + .1, c + .1, d - .1, D - 1.15, D - .85); for (let t = c + .8; t < d; t += 1.5) S.blk('#a89c86', a + .1, b - .1, t - .1, t + .1, D - 1.15, D - .85); }, para = (a, b, c, d) => { S.blk(CONL, a, b, c, d, D - .95, D + .55, PAT.board); S.solid(a, b, c, d, D - .95, D + 1.05); };
    deck(-1, 89, -.2, 3.2); deck(89, 92.6, -.2, 13.2); deck(70, 89, 11, 13.2); para(89, 92.6, -.35, -.1); para(92.4, 92.65, -.35, 6.7); para(70, 92.65, 13.2, 13.45); S.rail('#8d99a0', [[70, 13.3], [92, 13.3]], D + .55, .62, 0, 2.6);
    // south side, on the brick court: brick walls either side of a deep glass entrance, a round column, a red window; the low wing with the name on it
    S.box(blank, 69.5, 80.2, 11, 12.9, lo, D - .85, { solid: 1, roof: 0 }).box(blank, 85.6, 90.4, 5, 12.9, lo, D - .85, { solid: 1, roof: 0 }).blk('#26313a', 80.2, 85.6, 10.95, 11.12, Y(2.4), D - .9); for (const s of [80.3, 81.6, 82.9, 84.2, 85.5]) S.blk('#17191c', s - .05, s + .05, 11.05, 11.2, Y(2.4), D - .9); for (const s of [80.75, 90.9]) S.cyl(CONL, s, 12.75, lo, D - .85, .3, .3, 14); for (const s of [73.5, 81, 88.5]) S.cyl(CONL, s, 12.4, D, bx, .36);
    S.blk('#2b2523', 86.7, 88.8, 12.86, 12.96, Y(2.5) + 1.05, Y(2.5) + 2.75).blk('#8f4038', 86.8, 88.7, 12.9, 13, Y(2.5) + 1.15, Y(2.5) + 2.65); S.box(blank, 69, 72.6, 28.4, 37.8, lo, Y(2.8) + 7.9, { solid: 1, par: .35 }); S.sign('JONSSON ENGINEERING CENTER', [72.72, 37.2], [72.72, 29.4], Y(2.8) + 5.6, Y(2.8) + 6.25, JB, '#d9d6cd'); S.cyl(CONL, 91.4, 5.4, lo, D - .9, .4); deck(-1, 4, 3.2, 14); deck(-14.6, -1, 5.4, 9.6); deck(-8.1, -4.7, -18.5, 5.4); S.rail('#8d99a0', [[14.5, 0], [92.5, 0], [92.5, 6.7]], D + .55, .6); para(14.5, 89, -.35, -.1); para(-1.1, -.9, -.2, 5.4); para(-1.1, 9.6, -.4, -.15); para(-4.9, -4.65, -18.5, 5.4); para(-8.2, -7.95, -18.5, 5.4); para(-4.7, -1, 5.2, 5.45); para(-14.6, -1, 9.5, 9.75); para(-8.2, -4.7, -18.7, -18.45); S.rail('#8d99a0', [[-4.8, -18.5], [-4.8, 5.4]], D + .55, .6);
    for (const [s, t] of [[-5, -16], [-5, -8], [-5, 0], [-5.2, 9], [-12, 9]]) S.cyl(CONL, s, t, Y(-.4), D - 1.1, .42); for (let s = 12; s < 90; s += 7.6) S.cyl(CONL, s, .5, lo, D - .9, .34);
    // the zigzag stair down to the drive
    const g0 = Y(.35), mid = g0 + (D - g0) * .48; S.stair(CONL, 11, 20, -3.9, -2.1, g0, mid, 's', { cheek: CONL, ch: .95, thin: 1, cw: .22 }); S.blk(CON, 20, 22, -4.1, -.2, mid - .5, mid, PAT.board).blk(CONL, 21.8, 22, -4.1, -.2, mid - .5, mid + .95); S.solid(20, 22, -4.1, -.2, mid - .5, mid); S.stair(CONL, 11.2, 20, -2, -.4, D, mid, 's', { cheek: CONL, ch: .95, thin: 1, cw: .16 }); S.blk(CON, 9.4, 11.3, -2.2, -.1, D - .85, D, PAT.board).blk(CONL, 9.3, 11.3, -2.3, -2.1, D - .85, D + .95); S.solid(9.4, 11.3, -2.2, -.1, D - .85, D);
    // the windowless brick lab block behind, with its stepped parapet and dark slots (11:40)
    const an = [[5, 63.7], [5, 40.6], [66.7, 40.6], [66.6, 54.8], [42, 54.8], [41.8, 63.8]], aR = an.map(q => S.p(...q)), aT = Y(2.4) + 8.2; const rr = k.area(aR) > 0 ? aR : aR.reverse(); rr.forEach((a, i) => k.B.wall(a, rr[(i + 1) % rr.length], Y(1.5), aT, Y(2), blank)); k.cap(k.B, [rr], aT, k.hex('#a49c90')); k.solid([rr], Y(1.5), aT);
    for (const [a, b, t, h] of [[5, 9.5, 58, 2.6], [10.6, 16, 59, 1.5], [17.1, 22, 58, 1.5], [23.1, 28, 59, 1.5], [29.1, 34, 58, 1.5], [35.1, 41.8, 58, 2.4]]) S.box(blank, a, b, t, 63.95, aT - 3.4, aT + h, { par: .15, solid: 1 }).blk('#2f2a28', b, b + 1.1, t + 1, 63.88, aT - 2.4, aT - .01); for (const [a, b] of [[43, 47], [48.2, 53], [54.2, 59], [60.2, 66.6]]) S.box(blank, a, b, 50, 54.95, aT - 3.4, aT + 1.8, { par: .15, solid: 1 }).blk('#2f2a28', b, b + 1.1, 51, 54.9, aT - 2.4, aT - .01);
    return true;
  },

  // ---- Darrin Communications Center: low tan-brick walls under a dark sloping metal clerestory (21:00-21:50)
  w104737313(k) {
    const S = site(k, 24.5, 48.2, .9868, .1618), g = Y(3), TB = '#94705c', b = flat(TB), rf = Y(3.2) + 9.6, dark = style({ wall: '#3c4347', trim: '#5b6266', glass: '#39464d', win: 3, ww: 1.7, gap: .05, fh: 1.7 }), MT = '#4a4d50';
    const r = k.rec.rings[0]; r.forEach((a, i) => k.B.wall(a, r[(i + 1) % r.length], Y(-.6), g + 3.9, g, b)); S.box(b, 13.8, 53.7, 26.8, 118.7, g + 3.9, rf - .6, { roof: '#d5cdbf', par: .4, w: 0, s: 0, solid: 0 }); k.solid([S.ring(13.8, 53.7, 26.8, 118.7)], Y(-.6), rf - .6);
    S.wall(dark, 14, 118.7, 14, 27, g + 3.8, g + 5.6).wall(dark, 53, 118.5, 14, 118.5, g + 3.8, g + 5.6); S.prism(MT, [[12.6, g + 5.5], [16.5, rf + .2], [17, rf + .2], [17, g + 5.4]], 't', 27, 118.7, PAT.rib).prism(MT, [[120, g + 5.5], [116.4, rf + .2], [116, rf + .2], [116, g + 5.4]], 's', 14, 53, PAT.rib);
    S.blk('#5d3f36', 12.9, 13.7, 66, 71, g - .5, g + 6).blk('#5d3f36', 12.9, 13.7, 79, 83, g - .5, g + 6).blk('#27323a', 13.1, 13.6, 71, 79, g - .4, g + 3.8); for (let t = 72; t < 79; t += 1.6) S.blk('#7d8a90', 13, 13.2, t - .05, t + .05, g - .3, g + 3.7);
    // north bar over the field: tall, nearly blank, broken by towers and slots
    const nt = Y(3) + 15.6, nr = [[0, 0], [53.7, .5], [53.7, 13.5], [12.2, 13.1], [.2, 6.7]], NR = nr.map(q => S.p(...q)); NR.forEach((a, i) => k.B.wall(a, NR[(i + 1) % 5], Y(-.6), nt, g, b));   // the terrace and the covered walk behind it are in plaza.js
    k.cap(k.B, [[[0, 0], [53.7, .5], [53.7, 13.5], [12.2, 13.1], [.2, 6.7]].map(q => S.p(...q))], nt, k.hex('#9b9489')); k.solid([[[0, 0], [53.7, .5], [53.7, 13.5], [12.2, 13.1], [.2, 6.7]].map(q => S.p(...q))], Y(-.6), nt);
    S.blk('#e0d6bf', 8.6, 36, -.2, .3, nt - 9.4, nt - 1.2, PAT.panel).blk('#4b5a63', 8.6, 36, -.16, .3, nt - 12.6, nt - 10.2).blk('#46565f', 44, 50, -.2, .3, g + 1, g + 8.6); for (let s = 11; s < 36; s += 2.4) S.blk('#c9c0ac', s - .06, s + .06, -.24, .3, nt - 12.6, nt - 10.2); for (const s of [46, 48]) S.blk('#c9c0ac', s - .06, s + .06, -.28, .3, g + 1, g + 8.6);
    for (const [a, w, h] of [[2, 6, 2.4], [37, 6, 1.4]]) S.box(b, a, a + w, -1.1, 8, Y(-.6), nt + h, { par: .2, solid: 1 }).blk('#2d2a29', a + w, a + w + 1, -.12, .4, g + 2, nt - .4); for (const y of [5, 8.4, 11.8]) for (const s of [4]) S.blk('#c4b69c', s - .9, s + .9, -.1, .4, Y(0) + y - .25, Y(0) + y + 1.5).blk('#3f4c54', s - .7, s + .7, -.16, .4, Y(0) + y, Y(0) + y + 1.3);
    // round stair at the west entry
    S.cyl(TB, 11, 54.6, Y(1.8), Y(3) + 7.4, 4.6, 4.6, 20, PAT.brick).cyl('#9b9489', 11, 54.6, Y(3) + 7.4, Y(3) + 7.5, 4.4, 4.4, 20); return true;
  },

  // ---- Jonsson-Rowland Science Center: orange brick piers and full-height window strips, blank brick ends, a dome (11:20, 20:00, 22:48)
  w104737331(k) {
    const S = site(k, -84.2, 128.3, .9732, .2299), g = Y(3.5), lo = Y(1), OR = '#a7624d', st = style({ wall: OR, trim: '#e3e1d8', glass: '#76848e', win: 2, ww: 1.35, gap: 1.45, fh: 3.35, plain: 1 }), bl = flat(OR, 0, { trim: '#dcd6c8' }), h1 = g + 13.4;
    S.box(st, 0, 37.3, 6.2, 27, lo, h1, { base: g - .4, w: bl, solid: 1 }); S.box(st, 37, 58.5, 20, 76, lo, h1, { base: g - .4, s: bl, solid: 1 }); S.box(st, 37.3, 56, 11, 33, lo, g + 17.6, { base: g - .4, solid: 1 }); S.box(bl, 45, 56, 17, 33, g + 17.6, g + 21, { solid: 1 }); S.box(bl, 24, 31, 0, 6.3, lo, g + 2.6, { solid: 1 }).blk('#dcd6c8', -.15, .1, 14.4, 18.8, lo, h1 - .2).blk('#6f7f8b', -.25, .1, 14.7, 18.5, lo, h1 - .4); for (let y = g; y < h1 - 1; y += 1.65) S.blk('#d5d8d8', -.32, .1, 14.7, 18.5, y, y + .12);
    S.cyl('#c9c2b2', 49, 71.5, h1, h1 + 1.9, 4.2, 4.2, 18).geo('#cfd5d8', new THREE.SphereGeometry(4.1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(49, 0, 71.5), h1 + 1.9).blk('#8f979b', 48.4, 49.6, 67.2, 71.5, h1 + 1.9, h1 + 5.9); S.solid(45, 53, 67.5, 75.5, h1, h1 + 5);
    S.geo('#3f4a52', new THREE.CylinderGeometry(6.8, 5.2, 2.6, 4, 1).rotateY(Math.PI / 4).translate(50, 1.3, 23), g + 21).blk('#d8d2c4', 44.8, 55.2, 17.8, 28.2, g + 23.6, g + 24.1); S.solid(45, 55, 18, 28, g + 21, g + 24); S.blk('#cfc7b6', 57.9, 60.6, 40, 46, g + 2.8, g + 3.1).blk('#4a5963', 58.3, 58.7, 41, 45, g - .3, g + 2.7); return true;
  },

  // ---- CBIS: curved brick drum, glass atrium with a tilted sail, brick box on silver columns, brick-pier arcade (23:35-25:35)
  w104737320(k) {
    const S = site(k, 19.8, 143, .9752, .2213), g = Y(5.2), ge = Y(7.6), lo = Y(3.4), B2 = '#a26252', SV = '#aab6bf', bl = flat(B2, 0, { trim: '#c9c6bd' }), met = style({ wall: '#8d9aa3', pat: PAT.rib, trim: '#aeb9c0', glass: '#4f6470', win: 1, ww: 1.9, gap: .08, fh: 4.1, wh: 68, sill: 14, cols: 1, rows: 3 }), gls = style({ wall: '#8fa5ae', trim: '#bccad0', glass: '#5f8490', win: 3, ww: 1.8, gap: .05, fh: 2.05 }), sash = style({ wall: B2, trim: '#ddd3bf', glass: '#6f7f87', win: 0, ww: 1.7, gap: 2.2, fh: 4.1, wh: 52, sill: 24, frame: 1, cols: 2, rows: 4 }), lab = style({ wall: B2, trim: '#c3cace', glass: '#546a76', win: 0, ww: 3.6, gap: 1.7, fh: 4.1, wh: 58, sill: 20, frame: 1, cols: 4, rows: 2 });
    const R3 = Y(6.4) + 23.4, R2 = Y(6.4) + 15.2, RN = Y(6.4) + 16.6;
    // drum
    const D = k.rec.rings[0].map(q => S.loc(...q)).filter(q => q[0] < 36 && q[1] < 70), Dw = D.map(q => S.p(...q)), dt = Y(5.6) + 5.6; const c0 = k.area(Dw) > 0 ? Dw : [...Dw].reverse(); c0.forEach((a, i) => k.B.wall(a, c0[(i + 1) % c0.length], lo, dt, lo, bl)); k.cap(k.B, [c0], dt, k.hex('#a7a095')); k.solid([c0], lo, dt); for (const [a, b] of [[27, 67.4], [30.5, 67.3]]) S.blk('#55664f', a - 1, a + 1, b - .4, b + .15, g - .3, g + 2.5);
    // north laboratories, central block, east wing
    S.box(lab, 36, 108, 47.5, 60, lo, RN, { base: ge, solid: 1 }).box(met, 44, 126, 57, 76, lo, R3, { base: ge, solid: 1 }).box(lab, 102, 110, 6, 48, lo, RN, { base: ge, solid: 1 }).box(met, 107, 127, 1, 58, lo, R3, { base: ge, solid: 1 }).box(bl, 108, 120, 0, 12, lo, R3 - 2, { solid: 1 });
    // glass atrium and its sail
    S.box(gls, 34, 44, 62, 77.5, lo, Y(5.2) + 17.5, { solid: 1, roof: '#9fb4bb' }).box(met, 35, 44, 55, 63, lo, Y(5.2) + 17.5, { solid: 1 }); S.face('#7ea7a6', [31, R3 + 3.4, 60], [31, R3 + 3.4, 73], [47, R3 - 5.4, 80], [47, R3 - 5.4, 60], [-.4, 1, .2]).face('#8fb0ae', [31, R3 + 3.1, 60], [31, R3 + 3.1, 73], [47, R3 - 5.7, 80], [47, R3 - 5.7, 60], [.4, -1, 0]); for (let i = 0; i <= 5; i++) S.face('#5d7379', [31, R3 + 3.5, 60 + i * 2.6], [31, R3 + 3.5, 60.2 + i * 2.6], [47, R3 - 5.3, 60.2 + i * 4], [47, R3 - 5.3, 60 + i * 4], [-.4, 1, 0]);
    // brick box on two silver columns, then the arcade along the south lawn
    const bk = g + 9.4; S.box(bl, 29.5, 42, 76.4, 84.6, bk, bk + 6.8, { solid: 1, under: '#c5c8c6' }).blk('#9aa6ac', 29, 42.4, 76, 85, bk + 6.8, bk + 7.3); S.blk('#c9d6da', 29.35, 29.6, 79.6, 81.9, bk + 2.3, bk + 4.6).blk('#6d8a92', 29.28, 29.6, 79.8, 81.7, bk + 2.5, bk + 4.4); for (const t of [77.6, 80.2]) S.cyl(SV, t < 79 ? 31.2 : 36.5, t < 79 ? 78 : 77.6, g - .4, bk, .62, .62, 14); S.blk(B2, 30, 31.5, 83, 84.5, g - .5, bk, PAT.brick); S.solid(30, 31.5, 83, 84.5, g - .5, bk);
    const A1 = ge + 4.6, bays = style({ wall: B2, trim: '#c9d2d5', glass: '#3f5058', win: 3, ww: 1.7, gap: .05, fh: 3.2, cols: 1, rows: 2 }); S.box(bl, 42, 113, 78.6, 80, lo, ge + 1.4, { roof: 0, n: 0, solid: 0 }).wall(bays, 113, 78.6, 42, 78.6, ge + 1.4, A1); S.solid(42, 113, 70, 78.6, lo, A1); S.box(lab, 42, 113, 72, 84.6, A1, R2, { base: A1 - .4, solid: 1, under: '#cdcac0', n: 0 }); for (let s = 44; s < 113; s += 6.9) { S.blk(B2, s, s + 1.35, 83.2, 84.5, lo, A1, PAT.brick); S.solid(s, s + 1.35, 83.2, 84.5, lo, A1); } for (let i = 0; i < 4; i++) for (let s = 47; s < 112; s += 6.9) S.blk('#a9b3b8', s, s + 4.6, 84.6, 85.7, R2 - 1 - i * .28, R2 - .94 - i * .28);
    // the traditional brick wing facing Academy Hall and 15th Street: stone belts, sash windows, slate top
    const E0 = 113, wing = (a, b, c, d) => { S.box(sash, a, b, c, d, lo, R2 - 3.6, { base: ge, solid: 1, roof: 0 }); for (const y of [ge + 4.1, R2 - 3.9]) S.blk('#ddd3bf', a - .3, b + .3, c - .3, d + .3, y - .3, y + .35); S.blk('#d8ccb6', a - .2, b + .2, c - .2, d + .2, lo, ge + .5); S.hip('#6a6f78', a, b, c, d, R2 - 3.4, 3.6, .5); S.solid(a, b, c, d, lo, R2 - 1); }; wing(E0, 137.6, 68, 86); wing(126, 137.6, 5.6, 68); return true;
  },
};
export const CAMPUS = { ...CORE, ...WEST, ...PLAZA, ...SHOPS, ...HIGHLAND };

export function STRUCTURES(kit) {
  OUTDOORS(kit); WALKWAY(kit); COURT(kit); WORKS(kit);
  { // ---- the footbridge over 15th Street (28:15-29:20): cambered steel girders, caged walkway, concrete abutments
    const k = kit(184, 107), S = site(k, 163.6, 103.2, .9782, .2076), L = 39.6, e0 = Y(9.15), e1 = Y(9.2), up = 1.35, f = s => { const q = Math.min(1, Math.max(0, s / L)); return e0 + (e1 - e0) * q + up * (1 - (2 * q - 1) ** 2); }, w = 1.75, n = 18;
    for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n, ya = f(a), yb = f(b), q = (s, y, t) => [s, y, t]; S.face('#c4b8a4', q(a, ya, -w), q(b, yb, -w), q(b, yb, w), q(a, ya, w), [0, 1, 0]); S.face('#5b4f48', q(a, ya - .35, -w), q(b, yb - .35, -w), q(b, yb - .35, w), q(a, ya - .35, w), [0, -1, 0]);
      for (const g of [-1, 1]) { const t = g * w; S.face(CON, q(a, ya - .4, t + g * .22), q(b, yb - .4, t + g * .22), q(b, yb + .14, t + g * .22), q(a, ya + .14, t + g * .22), [0, 0, g], PAT.board); S.face(CON, q(a, ya + .14, t - g * .1), q(b, yb + .14, t - g * .1), q(b, yb + .14, t + g * .22), q(a, ya + .14, t + g * .22), [0, 1, 0]); if (a > 5.4 && b < L - 4) S.face('#4a3b38', q(a, ya - 1.55, t), q(b, yb - 1.55, t), q(b, yb - .4, t), q(a, ya - .4, t), [0, 0, g]).face('#372d2c', q(a, ya - 1.55, t - g * .3), q(b, yb - 1.55, t - g * .3), q(b, yb - 1.55, t + g * .16), q(a, ya - 1.55, t + g * .16), [0, -1, 0]); } }
    for (const g of [-1, 1]) { const pts = [], ys = [], top = [], hoops = '#85706a'; for (let i = 0; i <= n; i++) { pts.push([L * i / n, g * w]); ys.push(f(L * i / n) + .14); } S.rail('#6d5f5c', pts, ys, 2.05, 2, 2.2); for (let i = 0; i < n; i++) { const a = pts[i][0], b = pts[i + 1][0]; S.rail('#6d5f5c', [[a, g * w], [b, g * w]], [ys[i], ys[i + 1]], 1.1, 0, 2.2); }
      for (let i = 0; i <= n; i++) { const s = pts[i][0], y = ys[i]; let p = [g * w, y]; for (const [t, h] of [[1, 1.9], [.93, 2.4], [.72, 2.78], [.42, 2.98]]) { const q = [g * w * t, y + h]; S.prism(hoops, [[p[0] - .045, p[1]], [p[0] + .045, p[1]], [q[0] + .045, q[1]], [q[0] - .045, q[1]]], 's', s - .04, s + .04); if (i < n && h > 2) { const y2 = ys[i + 1] + h; S.face(hoops, [s, q[1] - .03, q[0]], [pts[i + 1][0], y2 - .03, q[0]], [pts[i + 1][0], y2 + .03, q[0]], [s, q[1] + .03, q[0]], [0, 0, g]); } p = q; } } S.solid(0, L, g * w - .12, g * w + .12, Math.min(e0, e1) - .2, Math.min(e0, e1) + 4, { ramp: 1 }).roof = (x, z) => f(S.loc(x, z)[0]) + 2.2; }
    const dk = S.deck(-.4, L + .4, -w, w, 0, e0 + up, s => f(s)); dk.y0 = Y(5.3) + 3.9;
    for (const [a, b, face] of [[1.8, 6, 1], [L - 4.6, L - .8, 0]]) for (const g of [-1, 1]) { const y = f((a + b) / 2) - .3; S.blk(CON, a, b, g > 0 ? .2 : -w - .5, g > 0 ? w + .5 : -.2, Y(4.6), y, PAT.board); S.geo('#efe9dc', new THREE.CylinderGeometry(.85, .85, .12, 24).rotateX(Math.PI / 2).translate(face ? b - 1.6 : a + 1.7, 0, g * (w + .55)), y - 1.35).geo('#8c98a4', new THREE.CylinderGeometry(.62, .62, .16, 24).rotateX(Math.PI / 2).translate(face ? b - 1.6 : a + 1.7, 0, g * (w + .55)), y - 1.35); } S.solid(1.8, 6, -w - .5, w + .5, Y(4.6), e0 - .5); S.solid(L - 4.6, L - .8, -w - .5, w + .5, Y(4.6), e1 - .5);
    const by = f(17) - 1.52; S.sign('Why not change the world?', [11.5, w + .32], [22, w + .32], by, by + 1.25, '#cf3a36', '#fff1e6'); S.sign('Why not change the world?', [28, -w - .32], [17.5, -w - .32], by, by + 1.25, '#cf3a36', '#fff1e6');
  }
}
