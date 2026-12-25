// works.js: the walkway between the Darrin and Jonsson centers, closed for rebuilding. The Darrin end follows a student's photo (black screening in a steel frame, its chain link left out to keep it calm; orange feet,
// a sign on a tall cone); the orange mesh and tape at the Jonsson end are what the user asked for, not seen in a photo. Take WORKS out of campus.js when the bridge reopens.
import { site, PAT } from './kit.js';
import { walk } from './plaza.js';
const STEEL = '#a9aeb0', SCREEN = '#303335', ORANGE = '#e8682f', WHITE = '#efede6', YELLOW = '#e9c440', BLACK = '#2c2d30', T0 = 20.72, T1 = 25.48;

export function WORKS(kit) {
  const S = site(kit(25, 72), 24.5, 48.2, .9868, .1618), f = walk(kit(25, 72).H);   // the Darrin Center's own axis, as in plaza.js: s along the bridge, t across it
  const cone = (s, t, h = .75, r = .13) => { const y = f(s), q = v => r + (.03 - r) * v; S.blk(BLACK, s - r - .07, s + r + .07, t - r - .07, t + r + .07, y - .02, y + .05); for (const [a, b, c] of [[0, .5, ORANGE], [.5, .68, WHITE], [.68, 1, ORANGE]]) S.cyl(c, s, t, y + .05 + (h - .05) * a, y + .05 + (h - .05) * b, q(a), q(b), 8); };
  // caution tape on the side of a fence that faces d (1 east, -1 west), sagging a little between posts
  const tape = (s, d, ts, h) => { for (let i = 0; i + 1 < ts.length; i++) { const a = ts[i], b = ts[i + 1], n = Math.round((b - a) / .2); for (let j = 0; j < n; j++) { const p = v => [a + (b - a) * v / n, f(s) + h - .1 * Math.sin(Math.PI * v / n)], [t0, y0] = p(j), [t1, y1] = p(j + 1); S.face(j % 2 ? BLACK : YELLOW, [s + d * .06, y0, t0], [s + d * .06, y1, t1], [s + d * .06, y1 + .08, t1], [s + d * .06, y0 + .08, t0], [d, 0, 0]); } } };

  // the Darrin end, just past the top of the stair
  { const s = 1.4, y = f(s), top = y + 1.83, posts = [T0 + .03, 21.93, 23.65, T1 - .03];
    S.blk(SCREEN, s - .01, s + .01, T0, T1, y + .1, top - .06);
    for (const t of posts) S.cyl(STEEL, s, t, y, top, .03, .03, 6); for (const h of [.08, 1.8]) S.blk(STEEL, s - .02, s + .02, T0, T1, y + h, y + h + .04);
    for (const t of [T0 + .2, 21.93, T1 - .2]) S.blk(ORANGE, s - .32, s + .32, t - .14, t + .14, y - .03, y + .13);
    S.solid(s - .1, s + .1, T0 - .05, T1 + .05, y - .1, top); tape(s, 1, posts, 1.42);
    const c = s + .5, t = 22.8, g = f(c), x = c + .17, line = (text, a, b) => S.sign(text, [x + .012, t + .29], [x + .012, t - .29], g + a, g + b, WHITE, BLACK);
    cone(c, t, 1.12, .11); S.blk(WHITE, x - .01, x + .01, t - .31, t + .31, g + .47, g + .95); line('WALK PATH TO', .79, .92); line('DCC/JEC', .64, .77);
    S.blk(BLACK, x, x + .014, t - .1, t + .1, g + .545, g + .565).face(BLACK, [x + .014, g + .555, t + .17], [x + .014, g + .6, t + .09], [x + .014, g + .51, t + .09], [x + .014, g + .51, t + .09], [1, 0, 0]); }

  // the Jonsson end: orange mesh, tape and a sign
  { const s = -7.3, y = f(s), posts = [T0 + .04, 22.3, 23.9, T1 - .04];
    S.rail(ORANGE, [[s, T0], [s, T1]], y + .05, 1.15, 4); for (const t of posts) S.blk(WHITE, s - .03, s + .03, t - .03, t + .03, y, y + 1.4); S.solid(s - .1, s + .1, T0 - .05, T1 + .05, y - .1, y + 1.3); tape(s, -1, posts, 1.27);
    S.blk(ORANGE, s - .1, s - .07, 22.35, 23.85, y + .45, y + 1.0); S.sign('BRIDGE CLOSED', [s - .112, 22.42], [s - .112, 23.78], y + .74, y + .94, ORANGE, BLACK).sign('WORK IN PROGRESS', [s - .112, 22.42], [s - .112, 23.78], y + .52, y + .68, ORANGE, BLACK); }

  // between them: the new concrete, some of it still to pour, with cones round the gap and a stack of boards
  const slab = (c, a, b, t0, t1, h) => S.face(c, [a, f(a) + h, t0], [b, f(b) + h, t0], [b, f(b) + h, t1], [a, f(a) + h, t1], [0, 1, 0]);
  slab('#dedcd4', -7.2, 1.9, T0, T1, .012); slab('#8b867d', -4.4, -1.6, 21.3, 23.6, .022);
  for (const [s, t] of [[-4.7, 23.9], [-1.3, 23.9], [-1.3, 21.1]]) cone(s, t);
  for (let i = 0; i < 4; i++) S.blk(i % 2 ? '#b8935f' : '#c5a26d', -5.9 + i * .05, -3.5 + i * .04, 24.5, 25.2, f(-3.5) + i * .07 - .15, f(-3.5) + i * .07 + .06 - .15, PAT.board);
}
