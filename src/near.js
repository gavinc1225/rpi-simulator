// near.js: what is worth drawing. One view cone, tested once a frame against 32-64 m blocks, so people, cars and lamps cost nothing unless they are close enough and in front of the camera.
import * as THREE from 'three';
const F = new THREE.Frustum(), PM = new THREE.Matrix4(), PL = [], C = { x: 0, y: 0, z: 0 };
export const aim = cam => { F.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let i = 0; i < 6; i++) { const p = F.planes[i]; PL[i] = [p.normal.x, p.normal.y, p.normal.z, p.constant]; } C.x = cam.position.x; C.y = cam.position.y; C.z = cam.position.z; };
export const sees = (x, y, z, r) => { for (let i = 0; i < 5; i++) { const p = PL[i]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; } return true; };   // the far plane is left to each caller's own range
export const away = (x, z) => Math.hypot(x - C.x, z - C.z);

// Instanced scenery split into blocks: update() keeps only the blocks in range and in view. The full list stays with its (hidden) source, which the map draws from.
export function thin(sources, cell = 64) {
  const group = new THREE.Group(), sets = sources.map(({ mesh, range }) => {
    const n = mesh.count, M = mesh.instanceMatrix.array, cells = new Map(); for (let i = 0; i < n; i++) { const x = M[i * 16 + 12], y = M[i * 16 + 13], z = M[i * 16 + 14], k = Math.floor(x / cell) * 4096 + Math.floor(z / cell); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(x / cell) + .5) * cell, z: (Math.floor(z / cell) + .5) * cell, lo: y, hi: y, ids: [] }); c.lo = Math.min(c.lo, y); c.hi = Math.max(c.hi, y); c.ids.push(i); }
    const L = [...cells.values()].map(c => { const a = new Float32Array(c.ids.length * 16); c.ids.forEach((id, j) => a.set(M.subarray(id * 16, id * 16 + 16), j * 16)); return { x: c.x, z: c.z, y: (c.lo + c.hi) / 2, r: cell * .71 + (c.hi - c.lo) / 2 + 6, a }; });
    const q = new THREE.InstancedMesh(mesh.geometry, mesh.material, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.count = 0; q.frustumCulled = false; Object.assign(q.userData, mesh.userData); mesh.visible = false; group.add(q); return { q, L, range, was: -1 }; });
  return { group, update(k = 1) { for (const s of sets) { let sig = 7; for (let i = 0; i < s.L.length; i++) { const c = s.L[i]; c.on = away(c.x, c.z) - cell * .7 < s.range * k && sees(c.x, c.y, c.z, c.r); if (c.on) sig = (sig * 31 + i + 1) | 0; } if (sig === s.was) continue; s.was = sig; let o = 0; for (const c of s.L) if (c.on) { s.q.instanceMatrix.array.set(c.a, o); o += c.a.length; } s.q.count = o / 16; s.q.visible = o > 0; s.q.instanceMatrix.clearUpdateRanges(); s.q.instanceMatrix.addUpdateRange(0, o); s.q.instanceMatrix.needsUpdate = true; } } };
}
// a big static mesh cut into squares, each skipped by the renderer when it is out of view
export function slice(mesh, cell = 125) {
  const g = mesh.geometry, P = g.attributes.position.array, ix = g.index?.array, m = ix ? ix.length : P.length / 3, bins = new Map(); for (let i = 0; i < m; i += 3) { const a = ix ? ix[i] : i, k = Math.floor(P[a * 3] / cell) * 4096 + Math.floor(P[a * 3 + 2] / cell); let b = bins.get(k); if (!b) bins.set(k, b = []); for (let j = 0; j < 3; j++) b.push(ix ? ix[i + j] : i + j); }
  return [...bins.values()].map(b => { const h = new THREE.BufferGeometry(), seen = new Map(), ids = [], idx = b.map(v => { let q = seen.get(v); if (q === undefined) { seen.set(v, q = ids.length); ids.push(v); } return q; }); for (const [n, a] of Object.entries(g.attributes)) { const s = a.itemSize, out = new a.array.constructor(ids.length * s); ids.forEach((v, j) => { for (let c = 0; c < s; c++) out[j * s + c] = a.array[v * s + c]; }); h.setAttribute(n, new THREE.BufferAttribute(out, s, a.normalized)); } if (ix) h.setIndex(idx); h.computeBoundingSphere(); const q = new THREE.Mesh(h, mesh.material); Object.assign(q.userData, mesh.userData); q.renderOrder = mesh.renderOrder; return q; });
}
