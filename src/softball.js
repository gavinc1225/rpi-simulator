// softball.js: what stands round Doris Robison Field. Frame and measurements: sports.js.
import { site, PAT } from './kit.js';
import { FIELD, U, FENCE, WALL } from './sports.js';

const CHAR = '#6b6f73', BLACK = '#34373b', RAIL = '#c93a42', PADR = '#b9343d', ALU = '#c3c8ca', WHITE = '#e8e6df', BOARD = '#8f2b33', CAGE = '#8a5046';

export function softball(kit) {
  const k = kit(...FIELD), S = site(k, ...FIELD, ...U), g = (s, t) => k.H.at(...S.p(s, t));
  // a frame at (s,t) whose own s axis points along (ds,dt) on the field
  const turn = (s, t, ds, dt) => { const a = S.p(s, t), b = S.p(s + ds, t + dt); return site(k, ...a, b[0] - a[0], b[1] - a[1]); };
  const run = (a, b) => [turn(...a, b[0] - a[0], b[1] - a[1]), Math.hypot(b[0] - a[0], b[1] - a[1]), g((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)];

  // dugouts: clapboard back and ends, thin black roof over the open front, red pipe grid, a long bench. The front is toward +t of F
  const dugout = (F, L, D, a, b, y) => {
    for (const [s0, s1, t0, t1] of [[0, L, 0, .15], [0, .15, .15, D], [L - .15, L, .15, D]]) F.blk(CHAR, s0, s1, t0, t1, y - .3, y + 2.6, PAT.clap).solid(s0, s1, t0, t1, y - .3, y + 2.6);
    F.blk('#3f4246', .15, L - .15, .15, .18, y - .3, y + 2.6, PAT.clap);
    F.blk(BLACK, -.12, L + .12, -.12, D + .4, y + 2.6, y + 2.74).solid(-.12, L + .12, -.12, D + .4, y + 2.6, y + 2.74);
    const n = Math.round((b - a) / 1.8); for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; F.blk(RAIL, s - .08, s + .08, D + .03, D + .17, y - .3, y + 1.6); }
    for (const h of [.12, .85, 1.53]) F.blk(RAIL, a, b, D + .05, D + .15, y + h - .08, y + h + .08); F.solid(a, b, D + .04, D + .16, y - .3, y + 1.6);
    F.blk(RAIL, .8, L - .8, .3, .75, y + .4, y + .5).blk(RAIL, .8, L - .8, .16, .24, y + .65, y + .95).solid(.8, L - .8, .15, .75, y - .3, y + .5); for (let s = .9; s < L - .8; s += 2) F.blk(BLACK, s, s + .08, .35, .7, y - .3, y + .4);
  };
  dugout(turn(-24, -11.2, 1, 0), 12.8, 3.2, 2.5, 11.4, g(-17.6, -9.6));
  dugout(turn(12, 9, 0, 1), 12.4, 3, 1.4, 11, g(10.5, 15));
  // the closed store room at the end of the third-base one
  { const y = g(10.5, 23); S.blk(CHAR, 9, 12, 21.4, 24.8, y - .3, y + 2.8, PAT.clap).blk(BLACK, 8.9, 12.1, 21.3, 24.9, y + 2.8, y + 2.9).blk('#232528', 8.95, 9.02, 22.6, 23.7, y - .3, y + 2.15).solid(9, 12, 21.4, 24.8, y - .3, y + 2.9); }

  // padded wall behind the plate, lettered on the north and east stretches
  for (let i = 0; i + 1 < WALL.length; i++) { const [F, L, y] = run(WALL[i], WALL[i + 1]); F.blk(PADR, -.07, L + .07, -.075, .075, y - .3, y + 1).solid(0, L, -.075, .075, y - .3, y + 1); }
  S.sign('ENGINEERS', [-5.2, -7.9], [-.8, -7.9], g(-3, -8) + .08, g(-3, -8) + .98, PADR, '#ffffff').sign('ENGINEERS', [8.4, .8], [8.4, 5.2], g(8.5, 3) + .08, g(8.5, 3) + .98, PADR, '#ffffff');

  // backstop: tall black poles and the net's top cable (the net itself would hide the field)
  const POLES = [[-11, -8.2], [-3.5, -8.2], [4.2, -8.2], [8.7, -3.8], [8.7, 8.7]];
  for (const [s, t] of POLES) { const y = g(s, t); S.cyl(BLACK, s, t, y - .3, y + 10, .09, .09, 6).solid(s - .09, s + .09, t - .09, t + .09, y - .3, y + 10); }
  for (let i = 0; i + 1 < POLES.length; i++) { const [F, L, y] = run(POLES[i], POLES[i + 1]); F.blk(BLACK, 0, L, -.015, .015, y + 9.56, y + 9.6); }

  // aluminium stands, open underneath: five rows rising toward +t of F, red bench boards
  const stand = (F, w, d, rise, y) => {
    for (let i = 0; i < 5; i++) { const a = d + i * .75, h = y + .15 + i * rise; F.blk(i % 2 ? ALU : '#d3d7d7', -w, w, a, a + .75, h - .12, h).blk(PADR, -w + .1, w - .1, a + .36, a + .66, h + .34, h + .44); for (let s = -w + .3; s < w; s += 1.9) F.blk('#8b9092', s, s + .06, a + .46, a + .54, h, h + .34); for (const s of [-w + .15, 0, w - .15]) F.blk('#8b9092', s - .04, s + .04, a + .66, a + .74, y - .3, h - .12); }
    F.deck(-w, w, d, d + 3.75, y - .3, y + .15 + 4 * rise, (_, t) => y + .15 + Math.min(4, (t - d) / .75) * rise);
    for (const s of [-w, w]) F.rail('#8b9092', [[s, d], [s, d + 3.75]], [y + .15, y + .15 + 4 * rise], 1, 0, 1.9);
  };
  stand(turn(9.8, 3, 0, -1), 4.4, 0, .35, g(11.6, 3));
  stand(turn(8.8, 37.25, 0, -1), 4.75, 0, .35, g(10.6, 37));

  // press box behind the corner: a stand facing the plate, and a white cabin on steel legs behind it
  { const F = turn(6.35, -5.9, -.707, -.707), y = g(10.6, -9.6); stand(F, 4, 3.2, .4, y);
    for (const s of [-1.6, 1.6]) for (const t of [7.15, 9.75]) F.cyl('#8b9092', s, t, y - .3, y + 2.5, .08, .08, 6).solid(s - .1, s + .1, t - .1, t + .1, y - .3, y + 2.5);
    F.blk(WHITE, -1.8, 1.8, 6.95, 9.95, y + 2.5, y + 5.2).blk('#3d4a54', -1.5, 1.5, 6.9, 6.97, y + 3.45, y + 4.5).blk(WHITE, -.55, -.45, 6.87, 6.95, y + 3.45, y + 4.5).blk(WHITE, .45, .55, 6.87, 6.95, y + 3.45, y + 4.5).blk('#a9adae', -1.95, 1.95, 6.8, 10.1, y + 5.2, y + 5.35).solid(-1.8, 1.8, 6.95, 9.95, y + 2.5, y + 5.35);
    F.rail('#e8d98a', [[-1.9, 6.85], [1.9, 6.85], [1.9, 10.05], [-1.9, 10.05], [-1.9, 6.85]], y + 5.35, .9, 0, 1.2); }

  // outfield fence, following the ground; a 3 m way in at the north end of the last leg
  const P = [...FENCE.slice(0, -1), [8.24, 27.8]];
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6), p = j => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]; for (let j = 0; j < n; j++) { const u = p(j), v = p(j + 1); S.rail(BLACK, [u, v], [g(...u) - .05, g(...v) - .05], 1.45, 3, 3); } }

  // scoreboard beyond the west fence
  { const y = g(-62.2, 25.6); for (const t of [23.4, 27.8]) S.blk(BLACK, -62.55, -62.3, t - .12, t + .12, y - .3, y + 4.9).solid(-62.55, -62.3, t - .12, t + .12, y - .3, y + 4.9);
    S.blk(BOARD, -62.3, -62.1, 22.5, 28.7, y + 2.1, y + 4.9).solid(-62.3, -62.1, 22.5, 28.7, y + 2.1, y + 4.9);
    S.sign('DORIS ROBISON FIELD', [-62.07, 28.5], [-62.07, 22.7], y + 4.1, y + 4.85, BOARD, '#ffffff').sign('HOME      INNING      GUEST', [-62.07, 28.5], [-62.07, 22.7], y + 3.25, y + 3.9, BOARD, '#ffffff');
    for (const [t, w] of [[23.6, .7], [25.6, .45], [27.6, .7]]) S.blk('#17191b', -62.14, -62.06, t - w, t + w, y + 2.35, y + 3.15); }

  // batting cages and bullpen: red floor, black posts, mesh sides, a thin frame on top
  for (const [s0, s1, t0, t1] of [[13.8, 17.7, 32, 48], [18.2, 22.2, 32, 48], [-64.4, -61.4, 1, 18]]) {
    const n = Math.ceil((t1 - t0) / 5.4), T = i => t0 + (t1 - t0) * i / n;
    for (let i = 0; i < n; i++) { const a = T(i), b = T(i + 1), y = g((s0 + s1) / 2, (a + b) / 2); for (const [c, d] of [[a, (a + b) / 2], [(a + b) / 2, b]]) S.face(CAGE, [s0, g(s0, c) + .15, c], [s1, g(s1, c) + .15, c], [s1, g(s1, d) + .15, d], [s0, g(s0, d) + .15, d], [0, 1, 0]);   // the floor follows the ground, clear of the grass
      for (const s of [s0, s1]) S.rail(BLACK, [[s, a], [s, b]], [g(s, a), g(s, b)], 3, 3, b - a).blk(BLACK, s - .03, s + .03, a, b, y + 2.96, y + 3.02); }
    for (let i = 0; i <= n; i++) { const t = T(i), y = g((s0 + s1) / 2, t); for (const s of [s0, s1]) S.blk(BLACK, s - .05, s + .05, t - .05, t + .05, y - .3, y + 3); S.blk(BLACK, s0, s1, t - .03, t + .03, y + 2.96, y + 3.02); }
    for (const t of [t0, t1]) S.rail(BLACK, [[s0, t], [s1, t]], g((s0 + s1) / 2, t), 3, 3, s1 - s0);
  }

  // the tarp on its white drum, just outside the fence
  { const y = g(7.9, 46.5); S.prism('#e9e9e4', Array.from({ length: 12 }, (_, i) => [7.9 + .45 * Math.cos(i * Math.PI / 6), y + .47 + .45 * Math.sin(i * Math.PI / 6)]), 't', 44, 49).solid(7.45, 8.35, 44, 49, y - .3, y + .9); }
}
