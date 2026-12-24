// ground.js: height fields, the painted ground, the terrain, and masks that tell grass and flowers where to grow.
// The core is a 2 m bare-earth grid with a 1 m patch over campus (stairs are already cut into both). The mesh is a handful of
// instanced flat tiles that read their height from a texture, so detail costs four draw calls however large the map gets.
import { BRICK, BEDS, COURTYARD } from './court.js';
import { FORECOURT } from './shops.js';
import { slice } from './near.js';
import * as THREE from 'three';
import { PAL, LIGHT, FOG, OUT, SRGB, U, mat } from './look.js';
import { toPts, rng } from './geom.js';
import { AREA, prepFields, paintFields } from './fields.js';
import { prepSports, paintSports } from './sports.js';
import { area as FOUNTAIN } from './fountain.js';
import { tidy, roadField } from './roads.js';

const floatTex = (h, nx, nz) => { const t = new THREE.DataTexture(h, nx, nz, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };
export const HGT = /* glsl */`
uniform highp sampler2D uHc, uHp; uniform vec4 uCore, uPatch;   // x0, z0, width, depth
float gridH(highp sampler2D t, vec2 f, ivec2 mx) { ivec2 i = clamp(ivec2(floor(f)), ivec2(0), mx - 2); vec2 u = f - vec2(i); float a = texelFetch(t, i, 0).r, b = texelFetch(t, i + ivec2(1, 0), 0).r, d = texelFetch(t, i + ivec2(0, 1), 0).r, e = texelFetch(t, i + ivec2(1, 1), 0).r; return u.x + u.y <= 1. ? a + (b - a) * u.x + (d - a) * u.y : e + (d - e) * (1. - u.x) + (b - e) * (1. - u.y); }
float hgt(vec2 p) { vec2 q = p - uPatch.xy; float h; if (q.x >= 0. && q.y >= 0. && q.x <= uPatch.z && q.y <= uPatch.w) h = gridH(uHp, q, textureSize(uHp, 0)); else h = gridH(uHc, clamp((p - uCore.xy) * .5, vec2(0.), uCore.zw * .5), textureSize(uHc, 0)); return h; }`;

export const VZ = 1.2;   // hills drawn 20% taller than surveyed: a wide game camera flattens slopes that feel steep on foot
export function heights(world, bin) {
  for (const b of world.b) { b.g *= VZ; b.lo *= VZ; } for (const p of world.p) if (p.y) p.y = p.y.map(y => y * VZ);
  const d = new Int16Array(bin), read = (off, nx, nz) => { const h = new Float32Array(nx * nz); let first = 0; for (let j = 0, k = off; j < nz; j++) { let v = 0; for (let i = 0; i < nx; i++, k++) { if (i === 0) { first += d[k]; v = first; } else v += d[k]; h[j * nx + i] = v / 50 * VZ; } } return h; };
  const mk = ([x0, z0, s, nx, nz], h) => { const at = (x, z) => { const fx = Math.min(Math.max((x - x0) / s, 0), nx - 1.0001), fz = Math.min(Math.max((z - z0) / s, 0), nz - 1.0001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i, a = h[k], b = h[k + 1], c = h[k + nx], e = h[k + nx + 1]; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v); }; return { x0, z0, s, nx, nz, h, at, W: s * (nx - 1), D: s * (nz - 1) }; };
  const n1 = world.core[3] * world.core[4], n2 = world.patch[3] * world.patch[4], core = mk(world.core, read(0, world.core[3], world.core[4])), patch = mk(world.patch, read(n1, world.patch[3], world.patch[4])), outer = mk(world.outer, read(n1 + n2, world.outer[3], world.outer[4]));
  const has = (g, x, z) => x >= g.x0 && z >= g.z0 && x <= g.x0 + g.W && z <= g.z0 + g.D, inCore = (x, z) => has(core, x, z), rect = g => new THREE.Vector4(g.x0, g.z0, g.W, g.D);
  const uniforms = { uHc: { value: floatTex(core.h, core.nx, core.nz) }, uHp: { value: floatTex(patch.h, patch.nx, patch.nz) }, uCore: { value: rect(core) }, uPatch: { value: rect(patch) } };
  return { core, patch, outer, inCore, uniforms, at: (x, z) => has(patch, x, z) ? patch.at(x, z) : inCore(x, z) ? core.at(x, z) : outer.at(x, z) };
}

// bare asphalt and concrete, as painted far off and as the shader draws them near
const ASPHALT = '#827f7b', CONCRETE = '#cdc6b7';
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(', ');
const mkCanvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
const hexA = (h, a) => { const c = parseInt(h.slice(1), 16); return `rgba(${c >> 16},${(c >> 8) & 255},${c & 255},${a})`; };
export function paintGround(world, H, renderer, size) {
  const { core, patch, outer } = H; prepFields(world); prepSports(world); world.a.push(FOUNTAIN);
  const poly = (c, rs, x, z) => { c.beginPath(); for (const q of rs) { q.forEach((p, i) => i ? c.lineTo(x(p[0]), z(p[1])) : c.moveTo(x(p[0]), z(p[1]))); c.closePath(); } c.fill('evenodd'); };
  const line = (c, pts, w, x, z) => { c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(x(p[0]), z(p[1])) : c.moveTo(x(p[0]), z(p[1]))); c.stroke(); };
  const areas = world.a.map(a => ({ k: a.k, n: a.n, r: a.r.map(q => toPts(q)) })), paths = world.p.map(p => ({ ...p, pts: toPts(p.p) })), blds = world.b.map(b => b.r.map(q => toPts(q)));
  tidy(paths, blds);
  // surfaces seen in the walking tour that the map does not record: [kind, width, points]
  const EXTRA = [['mall', 8.4, [[-250, 146.5], [-215, 153], [-160, 163.5], [-112, 173]]], ['blue', 2.3, [[-148, -43.6], [-134, -41], [-116, -37]]], ['brick', 5.5, [[108, 232], [126, 236], [139, 238.6]]]];
  const within = q => paths.filter(p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p.pts) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return c > q.x0 - 9 && a < q.x0 + q.W + 9 && d > q.z0 - 9 && b < q.z0 + q.D + 9; });
  const paintOne = (rect, w, fine) => {
    const paths = within(rect);
    const s = w / rect.W, X = x => (x - rect.x0) * s, Z = z => (z - rect.z0) * s, [cv, g] = mkCanvas(w, Math.round(rect.D * s)), r = rng(5), P = rs => poly(g, rs, X, Z), Ln = (p, wd) => line(g, p, wd * s, X, Z), near = (x, z, m) => x > rect.x0 - m && z > rect.z0 - m && x < rect.x0 + rect.W + m && z < rect.z0 + rect.D + m;
    const soft = (x, z, rad, col) => { const G = g.createRadialGradient(x, z, 0, x, z, rad); G.addColorStop(0, col); G.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = G; g.fillRect(x - rad, z - rad, rad * 2, rad * 2); };
    g.fillStyle = PAL.lawn; g.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0, m = Math.min(1400, rect.W * rect.D / 630); i < m; i++) soft(r() * cv.width, r() * cv.height, (10 + r() * 40) * s, r() < .5 ? 'rgba(150,190,80,0.16)' : 'rgba(70,120,60,0.13)');
    const cols = { grass: PAL.lawn2, park: PAL.lawn2, wood: PAL.wood, pitch: PAL.field, turf: PAL.field };
    for (const k of ['grass', 'park', 'wood', 'pitch', 'turf']) { g.fillStyle = cols[k]; g.globalAlpha = k === 'wood' ? .75 : .8; for (const a of areas) if (a.k === k) P(a.r); } g.globalAlpha = 1;
    if (fine) { g.save(); g.beginPath(); const f = areas.find(a => /86 Field/.test(a.n || '')); if (f) { f.r[0].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); g.clip(); g.fillStyle = 'rgba(170,205,110,.22)'; for (let x = -120; x < 140; x += 9) g.fillRect(X(x), 0, 4.5 * s, cv.height); } g.restore(); }   // mown stripes
    for (let i = 0; i < world.t.length; i += 3) { const wx = world.t[i] / 10, wz = world.t[i + 1] / 10; if (!near(wx, wz, 12)) continue; const x = X(wx), z = Z(wz), h = world.t[i + 2] / 10, R = h * .36 * s; soft(x, z, R * 1.2, 'rgba(120,70,30,0.20)'); const n = fine ? 34 : 14; for (let k = 0; k < n; k++) { const a = r() * 6.28, q = Math.sqrt(r()) * R * 1.15, l = fine ? .16 + r() * .22 : .4 + r() * .4; g.fillStyle = PAL.leaves[r() * 6 | 0]; g.globalAlpha = .55; g.fillRect(x + Math.cos(a) * q, z + Math.sin(a) * q, Math.max(1, l * s), Math.max(1, l * s)); } g.globalAlpha = 1; }
    if (fine) { g.lineJoin = 'round'; g.strokeStyle = 'rgba(92,66,50,.55)'; blds.forEach((q, i) => { if (world.b[i].n) for (const k of q) Ln([...k, k[0]], 3.4); }); }   // mulch beds along the walls
    if (near(AREA.x0 + AREA.W / 2, AREA.z0 + AREA.D / 2, 100)) paintFields(g, s, X, Z); if (near(340, 350, 160)) paintSports(g, s, X, Z);
    g.fillStyle = PAL.paving; for (const a of areas) if (a.k === 'paving') P(a.r); g.fillStyle = PAL.water; for (const a of areas) if (a.k === 'water') P(a.r);
    g.fillStyle = ASPHALT; for (const a of areas) if (a.k === 'parking') P(a.r);
    g.lineCap = g.lineJoin = 'round';
    // roads and paths are painted 1.6 px narrow: near by the shader draws their true edges, and the blur stays hidden under them
    for (const [k, col] of [['path', CONCRETE], ['steps', PAL.steps], ['road', ASPHALT]]) { if (k === 'steps') { g.strokeStyle = '#a59c8c'; for (const p of paths) if (p.k === k && !p.t && !p.e) Ln(p.pts, p.w + (fine ? .3 : .5)); } g.strokeStyle = col; for (const p of paths) if (p.k === k && !p.t && !p.e) Ln(p.pts, k === 'steps' ? p.w : p.side ? Math.max(.5, 1.6 - 1.6 / s) : Math.max(1, p.w - 1.6 / s)); }
    if (fine) { // the special surfaces
      g.fillStyle = '#b98b69'; P([BRICK]); g.fillStyle = '#cbc2b2'; P([COURTYARD]); P([FORECOURT]); g.fillStyle = '#75614d'; for (const b of BEDS) P([b]);
      for (const [k, wd, pts] of EXTRA) for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, at = (q, t) => [a[0] + ux * q - uz * t, a[1] + uz * q + ux * t], h = wd / 2;
        g.lineCap = 'round'; if (k === 'mall') { g.strokeStyle = '#b5ab9b'; Ln([a, b], wd + 1); } g.strokeStyle = { mall: '#cdc3bd', blue: '#a9adb8', brick: '#b0705c' }[k]; Ln([a, b], wd); g.lineCap = 'butt'; g.strokeStyle = k === 'brick' ? 'rgba(240,215,190,.35)' : 'rgba(110,100,105,.35)'; const st = k === 'brick' ? .5 : k === 'mall' ? .8 : 2.4; for (let q = 0; q < L; q += st) Ln([at(q, -h), at(q, h)], .07); if (k !== 'brick') for (let t = -h; t <= h; t += k === 'mall' ? 1.4 : .75) Ln([at(0, t), at(L, t)], .06); } g.lineCap = 'round'; }
    g.fillStyle = 'rgba(70,52,44,0.5)'; for (const b of blds) P(b);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.flipY = false;
    let et = null; if (fine) { const [ec, e] = mkCanvas(cv.width, cv.height), L2 = (p, wd) => line(e, p, wd * s, X, Z); e.fillStyle = '#000'; e.fillRect(0, 0, ec.width, ec.height); e.fillStyle = '#f00'; for (const a of areas) if (a.k === 'paving') poly(e, a.r, X, Z); e.lineCap = e.lineJoin = 'round'; e.strokeStyle = '#f00'; for (const p of paths) if (p.k === 'steps' && !p.t && !p.e) L2(p.pts, p.w); for (const [, wd, pts] of EXTRA) L2(pts, wd + .5);
      const d = e.getImageData(0, 0, ec.width, ec.height).data, o = new Uint8Array(ec.width * ec.height * 2); for (let i = 0, j = 0; i < d.length; i += 4) { o[j++] = d[i]; o[j++] = d[i + 1]; } et = new THREE.DataTexture(o, ec.width, ec.height, THREE.RGFormat); et.magFilter = et.minFilter = THREE.LinearFilter; et.unpackAlignment = 1; et.needsUpdate = true; ec.width = 1; }
    return [t, cv, s, et];
  };
  const [tex, canvas, scale] = paintOne(core, size, false), [fineTex, fineCanvas, , edgeTex] = paintOne(patch, size, true), [areaTex, , , areaEdge] = paintOne(AREA, size > 3000 ? 2816 : 1408, true);

  // masks, 1 px per metre: red = grass may grow, green = flower beds, blue = trees and students blocked
  const [mc, m] = mkCanvas(core.W, core.D, { willReadFrequently: true }), mx = x => x - core.x0, mz = z => z - core.z0, mP = rs => poly(m, rs, mx, mz), mL = (p, w) => line(m, p, w, mx, mz);
  m.fillStyle = '#f00'; m.fillRect(0, 0, mc.width, mc.height); m.fillStyle = '#700'; for (const a of areas) if (a.k === 'wood') mP(a.r);
  m.lineJoin = 'round'; m.strokeStyle = '#0f0'; world.b.forEach((b, i) => { if (b.n && !b.k?.includes('retail')) for (const q of blds[i]) mL([...q, q[0]], 5); });
  m.fillStyle = m.strokeStyle = '#000'; m.lineCap = 'round'; for (const a of areas) if (a.k === 'paving' || a.k === 'water' || a.k === 'parking' || a.k === 'turf') mP(a.r);
  mP([BRICK]); mP([COURTYARD]); mP([FORECOURT]); for (const b of BEDS) mP([b]);
  for (const p of paths) if (p.k === 'steps' && !p.t && !p.e) mL(p.pts, p.w + 1); for (const [, w, p] of EXTRA) mL(p, w + 1); for (const b of blds) { mP(b); for (const q of b) mL([...q, q[0]], .8); }
  const md = m.getImageData(0, 0, mc.width, mc.height);
  // roads, lots and walks, from the distances: grass comes to within 10 cm of a kerb or a path (the .35 is where the grass shader cuts)
  const field = roadField(paths, areas, { areas: [[BRICK], [COURTYARD], [FORECOURT], ...BEDS.map(b => [b])], strips: EXTRA.map(([, w, p]) => [w, p]) }, core);
  for (let k = 0; k < field.length; k += 4) { const d = Math.min(field[k] - 140, field[k + 2] - 128, field[k + 3] - 140) * (3.2 / 127), v = Math.max(0, Math.round((d - .1 + .35) * 255)); if (v < md.data[k]) md.data[k] = v; if (v < md.data[k + 1]) md.data[k + 1] = v; }
  const fieldTex = new THREE.DataTexture(field, core.W, core.D); fieldTex.magFilter = fieldTex.minFilter = THREE.LinearFilter; fieldTex.needsUpdate = true; fieldTex.onUpdate = () => { fieldTex.image.data = null; };   // 22 MB: the card has it
  const mt = new THREE.DataTexture(new Uint8Array(md.data.buffer), mc.width, mc.height); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true;
  const maskAt = (x, z, c) => { const i = Math.floor(mx(x)), j = Math.floor(mz(z)); return i < 0 || j < 0 || i >= mc.width || j >= mc.height ? 0 : md.data[(j * mc.width + i) * 4 + c]; };
  const clearMask = rs => { const b = rs[0].reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e9, 1e9, -1e9, -1e9]); m.putImageData(md, 0, 0); m.fillStyle = '#000'; mP(rs); const x = Math.floor(mx(b[0])) - 1, z = Math.floor(mz(b[1])) - 1, w = Math.ceil(b[2] - b[0]) + 3, h = Math.ceil(b[3] - b[1]) + 3, q = m.getImageData(x, z, w, h).data; for (let j = 0; j < h; j++) md.data.set(q.subarray(j * w * 4, (j + 1) * w * 4), ((z + j) * mc.width + x) * 4); mt.needsUpdate = true; };

  // the far country: painted hills, streets of Troy, the Hudson
  const r = rng(6), os = 2048 / outer.W, ox = x => (x - outer.x0) * os, ozz = z => (z - outer.z0) * os, [oc, o] = mkCanvas(2048, Math.round(outer.D * os));
  o.fillStyle = '#93a455'; o.fillRect(0, 0, oc.width, oc.height);
  for (let i = 0; i < 26000; i++) { const x = r() * oc.width, z = r() * oc.height; o.globalAlpha = .3; o.fillStyle = r() < .5 ? PAL.leaves[r() * 8 | 0] : ['#7f9a4a', '#6f8c45', '#8b9a4c'][r() * 3 | 0]; o.beginPath(); o.arc(x, z, 1.5 + r() * 4, 0, 7); o.fill(); } o.globalAlpha = 1;
  o.fillStyle = '#b9a98f'; for (const f of world.fb) poly(o, [toPts(f.slice(1), 1)], ox, ozz);
  o.strokeStyle = '#a29a90'; o.lineCap = 'round'; for (const f of world.fr) line(o, toPts(f.slice(1), 1), Math.max(1.6, f[0] * os * 1.1), ox, ozz);
  o.fillStyle = PAL.water; for (const f of world.fw) poly(o, f.map(q => toPts(q, 1)), ox, ozz);
  const ot = new THREE.CanvasTexture(oc); ot.colorSpace = THREE.SRGBColorSpace; ot.flipY = false; ot.anisotropy = 4;
  return { tex, field: fieldTex, fineTex, edgeTex, areaTex, areaEdge, outerTex: ot, mask: mt, maskAt, clearMask, canvas, fineCanvas, scale, paths, areas, blds };
}

function normalTex(g) { const { h, nx, nz, s } = g, d = new Uint8Array(nx * nz * 2); for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 2) { const a = h[j * nx + Math.max(0, i - 1)], b = h[j * nx + Math.min(nx - 1, i + 1)], c = h[Math.max(0, j - 1) * nx + i], e = h[Math.min(nz - 1, j + 1) * nx + i], X = a - b, Z = c - e, l = Math.hypot(X, 2 * s, Z); d[k] = 127.5 + X / l * 127; d[k + 1] = 127.5 + Z / l * 127; } const t = new THREE.DataTexture(d, nx, nz, THREE.RGFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

// Roads, sidewalks, lots and paths, drawn over the painting from the distance picture. band(): the share of a pixel (half width w)
// that lies between lo and hi, which smooths edges and fades lines thinner than a pixel. Past about 1.2 m a pixel, the painting shows.
// Inside the two ifs every texture is read at a level we name, never one the card works out: otherwise it runs them for every pixel.
const PAVE = /* glsl */`float hard = 0.; { vec2 px = dFdx(vW.xz); float fade = 1. - smoothstep(.6, 1.2, length(px));
        vec4 d = (textureLod(uField, pc, 0.) * 255. - 128.) * (3.2 / 127.), w = max(fwidth(d) * .75, vec4(.012));
        if (fade > 0. && (d.r - w.r < .3 || d.b - w.b < 0. || d.a - w.a < .3)) { float lod = log2(max(length(px), 1e-4) * 29.);
          #define band(x, lo, hi, w) clamp((min(x + w, hi) - max(x - w, lo)) / (2. * w), 0., 1.)
          #define under(x, w) clamp(.5 - x / (2. * w), 0., 1.)
          float n1 = textureLod(uNoise, vW.xz * .9 / 8., lod).b - .5, n2 = textureLod(uNoise, vW.xz * 3.1 / 8., lod + 1.8).b - .5;
          vec3 asph = lin(vec3(${rgb(ASPHALT)})) * (1. + .12 * n1 + .10 * n2), conc = lin(vec3(${rgb(CONCRETE)})) * (1. + .08 * n1 + .05 * n2), stone = lin(vec3(.86, .83, .76)) * (1. + .08 * n1);
          float walk = under(d.b, w.b), lot = under(d.a, w.a), road = under(d.r, w.r), open = clamp(.5 + (d.a - .3) / (2. * w.a), 0., 1.), off = clamp(.5 + (d.r - .3) / (2. * w.r), 0., 1.);
          vec3 c = mix(a, conc, walk);
          c = mix(c, conc * .84, band(d.b, -.06, 0., w.b) * off * open * (1. - smoothstep(.2, .6, textureLod(uEdge, pp, 0.).r)));
          c = mix(c, asph, lot);
          c = mix(c, stone, band(d.a, 0., .3, w.a) * off);
          c = mix(c, stone * .8, band(d.a, 0., .04, w.a) * off);
          c = mix(c, asph, road);
          c *= 1. - .12 * smoothstep(-.4, -.04, d.r) * road * open;
          float kerb = (1. - lot) * max(walk, open);
          c = mix(c, stone, band(d.r, 0., .3, w.r) * kerb);
          c = mix(c, stone * .68, band(d.r, 0., .04, w.r) * kerb);
          // (d.g counts 2 to the metre.) Near a junction the line was blanked: the distance beside it is then full or changes too fast
          float g = abs(d.g) / 2.;
          if (d.r < -.9 && g < .6) { vec2 t = .5 / uCore.zw; vec4 n = (vec4(textureLod(uField, pc + vec2(t.x, 0.), 0.).g, textureLod(uField, pc - vec2(t.x, 0.), 0.).g, textureLod(uField, pc + vec2(0., t.y), 0.).g, textureLod(uField, pc - vec2(0., t.y), 0.).g) * 255. - 128.) / 127. * 1.6;
            float wg = max(w.g * .5, .012), ok = (1. - smoothstep(1.25, 1.6, length(n.xz - n.yw))) * (1. - smoothstep(.8, .95, max(max(abs(n.x), abs(n.y)), max(abs(n.z), abs(n.w)))));
            c = mix(c, lin(vec3(.82, .68, .36)), band(g, .065, .175, wg) * ok * clamp((-.9 - d.r) * 4., 0., 1.)); }
          hard = fade * max(max(walk, lot), max(road, band(d.r, 0., .3, w.r)));
          a = mix(a, c, fade); } }`;

export function terrain(H, G) {
  const group = new THREE.Group(), { core, patch, outer } = H, TS = 128;
  const shade = (far, map) => `${LIGHT}${FOG} ${far ? 'uniform sampler2D uMap; uniform vec4 uRect; varying vec3 vN;' : SRGB + ' uniform sampler2D uMap, uFine, uEdge, uFine2, uEdge2, uNc, uNp, uField; uniform vec4 uCore, uPatch, uArea; vec3 crisp(sampler2D tx, sampler2D ed, vec2 pp) { vec2 px = 1. / vec2(textureSize(ed, 0)), m = texture2D(ed, pp).rg, fd = fwidth(pp / px); float ch = step(abs(m.g - .5), abs(m.r - .5)), mv = mix(m.r, m.g, ch); vec2 sp = pp; if (mv > .02 && mv < .98 && max(fd.x, fd.y) < 1.2) { vec2 ex = texture2D(ed, pp + vec2(px.x * 1.5, 0.)).rg - texture2D(ed, pp - vec2(px.x * 1.5, 0.)).rg, ez = texture2D(ed, pp + vec2(0., px.y * 1.5)).rg - texture2D(ed, pp - vec2(0., px.y * 1.5)).rg; vec2 gd = vec2(mix(ex.r, ex.g, ch), mix(ez.r, ez.g, ch)); sp += normalize(gd + 1e-5) * px * 2.2 * clamp((mv - .5) / max(fwidth(mv) * .8, .01), -1., 1.); } return texture2DGradEXT(tx, sp, dFdx(pp), dFdy(pp)).rgb; }'} varying vec3 vW;
    void main() { ${map}
      vec3 q = texture2D(uNoise, vW.xz * ${far ? '.0011' : '.0085'}).rgb, w = texture2D(uNoise, vW.xz * ${far ? '.006' : '.09'}).rgb;
      a *= .90 + .20 * q.r; a *= .93 + .14 * w.g; a = mix(a, a * vec3(1.12, 1.04, .82), smoothstep(.45, .7, q.g) * ${far ? '.5' : '.5 * (1. - hard)'}); ${far ? '' : 'a *= mix(1., .86, smoothstep(.12, .5, 1. - n.y));'}
      vec3 c = light(a, n, ${far ? '1.' : 'shadowAt(vW, n)'}); ${OUT('fog(c, vW)')} }`;
  const m = mat({ uniforms: { ...H.uniforms, uMap: { value: G.tex }, uFine: { value: G.fineTex }, uEdge: { value: G.edgeTex }, uFine2: { value: G.areaTex }, uEdge2: { value: G.areaEdge }, uField: { value: G.field }, uArea: { value: new THREE.Vector4(AREA.x0, AREA.z0, AREA.W, AREA.D) }, uNc: { value: normalTex(core) }, uNp: { value: normalTex(patch) } },
    vertexShader: `precision highp float; ${HGT} attribute vec2 iT; varying vec3 vW; void main() { vec2 p = iT + position.xz * ${TS}.; float y = hgt(p); vW = vec3(p.x, y - position.y, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: shade(false, `vec2 pc = (vW.xz - uCore.xy) / uCore.zw, pp = (vW.xz - uPatch.xy) / uPatch.zw, e = min(pp, 1. - pp) * uPatch.zw; float k = smoothstep(0., 6., min(e.x, e.y)); vec3 a = texture2D(uMap, pc).rgb, f = crisp(uFine, uEdge, pp); vec2 p2 = (vW.xz - uArea.xy) / uArea.zw, e2 = min(p2, 1. - p2) * uArea.zw; vec3 f2 = crisp(uFine2, uEdge2, p2); a = mix(a, f2, smoothstep(0., 6., min(e2.x, e2.y))); a = mix(a, f, k);
      ${PAVE}
      vec2 tc = (pc * uCore.zw * .5 + .5) / vec2(textureSize(uNc, 0)), tp = (pp * uPatch.zw + .5) / vec2(textureSize(uNp, 0)), nn = mix(texture2D(uNc, tc).rg, texture2D(uNp, tp).rg, k) * 2. - 1.; vec3 n = normalize(vec3(nn.x, sqrt(max(.02, 1. - dot(nn, nn))), nn.y));`) });
  // four levels of flat grid, each with a skirt that hides the seams between levels
  const grid = n => { const P = [], I = [], v = (i, j, d) => { P.push(i / n, d, j / n); return P.length / 3 - 1; }; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v(i, j, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, e = c + 1; I.push(a, c, b, c, e, b); }
    for (const f of [k => [k, 0], k => [k, n], k => [0, k], k => [n, k]]) { let p = null; for (let k = 0; k <= n; k++) { const [i, j] = f(k), t = j * (n + 1) + i, u = v(i, j, 5); if (p) I.push(p[0], p[1], t, t, p[1], u, p[0], t, p[1], t, u, p[1]); p = [t, u]; } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
  const tiles = []; for (let z = core.z0; z < core.z0 + core.D; z += TS) for (let x = core.x0; x < core.x0 + core.W; x += TS) { let lo = 1e9, hi = -1e9; for (let j = 0; j <= TS; j += 8) for (let i = 0; i <= TS; i += 8) { const y = H.at(x + i, z + j); lo = Math.min(lo, y); hi = Math.max(hi, y); } tiles.push({ x, z, fine: x >= patch.x0 && z >= patch.z0 && x < patch.x0 + patch.W && z < patch.z0 + patch.D, box: new THREE.Box3(new THREE.Vector3(x, lo - 5, z), new THREE.Vector3(x + TS, hi + 2, z + TS)) }); }
  const outerParts = [], lods = [128, 64, 32, 16, 8].map(n => { const g = grid(n), a = new THREE.InstancedBufferAttribute(new Float32Array(tiles.length * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', a); g.instanceCount = 0; const q = new THREE.Mesh(g, m); q.frustumCulled = false; group.add(q); return { g, a, n: 0 }; });
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  const update = (cam, near = 60) => { fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const l of lods) l.n = 0; for (const t of tiles) { if (!fr.intersectsBox(t.box)) continue; const d = t.box.distanceToPoint(cam.position), L = lods[t.fine && d < near ? 0 : d < near * 4 ? 1 : d < near * 10 ? 2 : d < near * 18 ? 3 : 4]; L.a.array[L.n * 2] = t.x; L.a.array[L.n * 2 + 1] = t.z; L.n++; } for (const l of lods) { l.g.instanceCount = l.n; l.a.clearUpdateRanges(); l.a.addUpdateRange(0, l.n * 2); l.a.needsUpdate = true; } };
  { const P = [], I = [], { nx, nz, s, x0, z0, h } = outer, e = s * 1.05;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * s, z = z0 + j * s, deep = x > core.x0 + e && x < core.x0 + core.W - e && z > core.z0 + e && z < core.z0 + core.D - e; P.push(x, h[j * nx + i] - (deep ? 40 : .4), z); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; I.push(a, c, b, c, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setIndex(I.filter((_, k) => { const t = k - k % 3; return [0, 1, 2].some(j => { const x = P[I[t + j] * 3], z = P[I[t + j] * 3 + 2]; return x < core.x0 + 2 * e || x > core.x0 + core.W - 2 * e || z < core.z0 + 2 * e || z > core.z0 + core.D - 2 * e; }); }));   // what lies wholly under the core is never seen
    outerParts.push(...slice(new THREE.Mesh(g, mat({ uniforms: { uMap: { value: G.outerTex }, uRect: { value: new THREE.Vector4(outer.x0, outer.z0, outer.W, outer.D) } }, vertexShader: `varying vec3 vW, vN; void main() { vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: shade(true, 'vec3 n = normalize(vN), a = texture2D(uMap, (vW.xz - uRect.xy) / uRect.zw).rgb;') })), 1900)); group.add(...outerParts);
  }
  return { group, update, outer: outerParts };
}
