// racks.js: bike racks and the bikes in them. Racks stand where OpenStreetMap has them (amenity=bicycle_parking, 14 on this map) plus the one in the JEC court,
// which is in a visitor's photo. Which way a row runs is taken from the nearest wall; how many bikes stand in it, and their colours, are made up.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { solidMaterial, paint } from './look.js';
import { rng } from './geom.js';
import { sees, away } from './near.js';
import { parkedBike } from './ride.js';
// x, z of the middle, direction of the row (degrees, x toward z), hoops, and the side the bikes nose in from
export const RACKS = [[-184.2, 19.1, -79, 5], [-147.5, 28.2, 101, 5], [-194.8, 96.9, 99, 5], [-209.8, 101.1, 99, 7], [-201.6, 70.7, 99, 5], [437.9, 196.8, -74, 5], [430.8, 210.7, -74, 5], [420.4, 200.4, 101, 7], [-769.9, -106.9, -171, 4], [464.4, 158.3, 101, 4], [474.1, 154.6, -79, 4], [433.4, 322.6, 102, 4], [418.5, 321.8, 102, 4], [417.2, 326.6, 102, 4], [-1.05, 82.85, 48.7, 4]];
const GAP = .82, COL = ['#c8283c', '#3d5a78', '#56745a', '#d9a441', '#e8e2d6', '#4a4d55', '#7a5a92', '#c96a3a'], LEN = .88;
export function createRacks(H) {
  const r = rng(411), hoops = [], bikes = [], rows = [], e = new THREE.Euler(0, 0, 0, 'YXZ'), up = new THREE.Vector3(1, 1, 1);
  const stand = (x, y, z, yaw, lean = 0) => { const fx = -Math.sin(yaw) * .5, fz = -Math.cos(yaw) * .5, pitch = Math.atan(H.at(x + fx, z + fz) - H.at(x - fx, z - fz)); return { p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromEuler(e.set(pitch, yaw, lean)), yaw }; };
  RACKS.forEach(([x, z, deg, n], ri) => { const a = deg * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a), L = (n - 1) * GAP, row = { x, z, ux, uz, L, y0: 1e9, y1: -1e9 }; rows.push(row);
    for (let i = 0; i < n; i++) { const s = i * GAP - L / 2, X = x + ux * s, Z = z + uz * s, y = H.at(X, Z); hoops.push(new THREE.Matrix4().compose(new THREE.Vector3(X, y, Z), new THREE.Quaternion().setFromEuler(e.set(0, Math.atan2(uz, -ux), 0)), up)); row.y0 = Math.min(row.y0, y); row.y1 = Math.max(row.y1, y);
      if (ri === RACKS.length - 1 ? i < 3 : i === 1 || r() < .62) { const o = s + .17, side = r() < .8 ? 1 : -1, bx = x + ux * o + -uz * .06 * side, bz = z + uz * o + ux * .06 * side, yaw = Math.atan2(uz * side, -ux * side); bikes.push({ color: COL[r() * COL.length | 0], home: stand(bx, H.at(bx, bz), bz, yaw, (r() - .5) * .08 + .04), at: null, row, away: false }); } } });
  for (const b of bikes) b.at = b.home;
  // an upside-down U of steel tube, across the row
  const tube = c => paint(c, '#8d99a0'), hoop = mergeGeometries([tube(new THREE.TorusGeometry(.3, .024, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(0, .56, 0)), ...[-.3, .3].map(z => tube(new THREE.CylinderGeometry(.024, .024, .66, 6).translate(0, .23, z)))]);
  const group = new THREE.Group(), many = (g, n) => { const m = new THREE.InstancedMesh(g, solidMaterial({ side: THREE.DoubleSide }), n); m.frustumCulled = false; m.userData.cast = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; group.add(m); return m; }, H_ = many(hoop, hoops.length), K = many(parkedBike(), bikes.length), tint = new THREE.Color(); K.setColorAt(0, tint); K.instanceColor.setUsage(THREE.DynamicDrawUsage); const M = new THREE.Matrix4(), boxes = [], none = []; let sig = '', dirty = true;
  const box = (x, z, ux, uz, s0, s1, w, y0, y1) => [x, z, ux, uz, s0, s1, w, y0, y1];
  function near(x, z) { boxes.length = 0; for (const o of rows) if (Math.abs(o.x - x) + Math.abs(o.z - z) < 14) boxes.push(box(o.x, o.z, o.ux, o.uz, -o.L / 2 - .15, o.L / 2 + .42, LEN - .08, o.y0 - .6, o.y1 + 1)); for (const b of bikes) if (b.away && b.at && Math.abs(b.at.p.x - x) + Math.abs(b.at.p.z - z) < 8) { const y = b.at.p.y; boxes.push(box(b.at.p.x, b.at.p.z, -Math.sin(b.at.yaw), -Math.cos(b.at.yaw), -LEN + .06, LEN - .06, .16, y - .4, y + .95)); } return boxes.length ? boxes : none; }
  return { group, bikes, rows, near,
    update(range, P) { let s = ''; for (const b of bikes) if (b.away && b.at && Math.hypot(b.at.p.x - P.x, b.at.p.z - P.z) > 190) { b.at = b.home; b.away = false; dirty = true; }   // a bike left far behind is back in its rack
      const show = rows.map(o => { const on = away(o.x, o.z) < range && sees(o.x, (o.y0 + o.y1) / 2, o.z, o.L / 2 + 2.5); s += on ? 1 : 0; return on; }); if (s === sig && !dirty) return; sig = s; dirty = false;
      let n = 0, k = 0; rows.forEach((o, i) => { const m = RACKS[i][3]; if (show[i]) for (let j = 0; j < m; j++) H_.setMatrixAt(n++, hoops[k + j]); k += m; }); H_.count = n; H_.visible = n > 0; H_.instanceMatrix.needsUpdate = true;
      n = 0; for (const b of bikes) if (b.at && (b.away || show[rows.indexOf(b.row)])) { K.setMatrixAt(n, M.compose(b.at.p, b.at.q, up)); K.setColorAt(n++, tint.set(b.color)); } K.count = n; K.visible = n > 0; K.instanceMatrix.needsUpdate = K.instanceColor.needsUpdate = true; },
    // the nearest bike within an arm's length or two
    find(p) { let best = null, d = 2.1; for (const b of bikes) if (b.at && Math.abs(b.at.p.y - p.y) < 1.6) { const q = Math.hypot(b.at.p.x - p.x, b.at.p.z - p.z); if (q < d) { d = q; best = b; } } return best; },
    take(b, p) { const from = b.at, o = b.row; b.at = null; b.away = true; dirty = true; let yaw = from.yaw; if (from === b.home) { const s = (p.x - o.x) * -o.uz + (p.z - o.z) * o.ux >= 0 ? 1 : -1; yaw = Math.atan2(o.uz * s, -o.ux * s); } return { from, yaw }; },   // nose away from the rack
    park(b, x, y, z, yaw) { b.at = stand(x, y, z, yaw, .13); b.at.p.y = y; b.away = true; dirty = true; } };
}
