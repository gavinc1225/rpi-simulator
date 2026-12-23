// keepsakes.js: small things that belong to the stamps and not to the real campus: the "cables" behind West Hall and the ballot table by the Union.
import * as THREE from 'three';
import { site, PAT } from './kit.js';
export const CABLES = [-248.7, -162.9], TABLE = [227.9, 25.9];   // where you stand to use them
export function KEEPSAKES(kit) {
  { // two slack steel cables in the corner behind West Hall, bolted to the wall and to a very small concrete block. A joke, and tagged as one
    const k = kit(-250, -164), S = site(k, -255.9, -164.4, .98, .2), g = (s, t) => k.H.at(...S.p(s, t)), ST = '#8f989c', RU = '#7a5442';
    const y1 = g(5.2, 0); S.blk('#aaa59a', 4.7, 5.9, -.9, .9, y1 - 1, y1 + .5, PAT.stone).solid(4.7, 5.9, -.9, .9, y1 - 1, y1 + .5);
    for (const t of [-.55, .55]) { const a = [.05, g(.6, t) + 2.5], b = [5.2, y1 + .58]; S.blk(RU, -.05, .1, t - .2, t + .2, a[1] - .2, a[1] + .2).cyl(RU, 5.2, t, y1 + .48, y1 + .68, .09, .09, 8); let p = a; for (let i = 1; i <= 8; i++) { const f = i / 8, q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(Math.PI * f) * .5], L = Math.hypot(q[0] - p[0], q[1] - p[1]); S.geo(ST, new THREE.CylinderGeometry(.035, .035, L + .03, 6).rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, t)); p = q; } }
    S.blk('#e6d9a8', 5.9, 5.93, -.55, .55, y1 + .08, y1 + .42); k.extras.push({ sign: { text: 'NOT LOAD-BEARING', a: S.p(5.94, .5), b: S.p(5.94, -.5), y0: y1 + .13, y1: y1 + .37, bg: '#e6d9a8', fg: '#5b3a2c', town: 1 } }); }
  { // folding table, ballot box and a row of glass mugs, on the plaza in front of the arches
    const k = kit(230, 26), S = site(k, 236.3, 2.5, .983, .1836), y = k.H.at(...S.p(-2.3, 24.6)), CL = '#a8323f', GL = '#c9dde0';
    S.blk('#efe8da', -2.75, -1.95, 23.2, 26, y + .74, y + .79).blk(CL, -2.77, -2.73, 23.2, 26, y + .08, y + .76).blk(CL, -2.75, -1.95, 23.18, 23.22, y + .08, y + .76).blk(CL, -2.75, -1.95, 25.98, 26.02, y + .08, y + .76).solid(-2.77, -1.95, 23.2, 26, y - .2, y + .8);
    k.extras.push({ sign: { text: 'VOTE  GRAND MARSHAL', a: S.p(-2.79, 23.35), b: S.p(-2.79, 25.85), y0: y + .24, y1: y + .62, bg: CL, fg: '#fff3df', font: '700 40px "Alegreya Sans", Arial, sans-serif' } });
    S.blk('#8a6947', -2.5, -2.1, 23.45, 23.95, y + .79, y + 1.2, PAT.board).blk('#2f2826', -2.4, -2.2, 23.55, 23.85, y + 1.2, y + 1.21).blk('#fffaf0', -2.31, -2.29, 23.6, 23.8, y + 1.12, y + 1.32);
    for (let i = 0; i < 8; i++) { const t = 24.35 + (i % 4) * .4, s = i < 4 ? -2.55 : -2.2; S.cyl(GL, s, t, y + .79, y + .94, .045, .05, 9).cyl(CL, s, t, y + .84, y + .89, .052, .052, 9); S.geo(GL, new THREE.TorusGeometry(.035, .009, 5, 8, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2).translate(s, .865, t + .05), y); }
    // a black silk top hat, the office's own, beside the box
    S.cyl('#25222a', -2.3, 24.14, y + .79, y + .805, .17, .17, 14).cyl('#25222a', -2.3, 24.14, y + .8, y + .98, .1, .115, 14).cyl(CL, -2.3, 24.14, y + .81, y + .84, .118, .118, 14); }
}
