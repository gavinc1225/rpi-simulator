// spot.js: "this is wrong here". One key copies where you stand and what the crosshair is on, ready to paste into a fix request;
// Settings can show the same numbers live. createSpot({ ... }) → { copy(), copyAll(), clear(), count(), update(dt), show(on), report() }.
import { inside, edgeDist } from './geom.js';
const $ = id => document.getElementById(id), LAT0 = 42.7303, LON0 = -73.67986, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574, WIND = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], f1 = v => (Math.round(v * 10) / 10 || 0).toFixed(1);
export function createSpot({ world, B, H, col, camera, player, clock, toast, store, where }) {
  const S = player.state, facts = new Map(world.b.map(b => [b.i, b])), roads = []; for (const p of world.p) if (p.k === 'road' && p.n) for (let i = 0; i + 3 < p.p.length; i += 2) roads.push([p.n, p.p[i] / 10, p.p[i + 1] / 10, p.p[i + 2] / 10, p.p[i + 3] / 10]);
  let list = []; try { list = JSON.parse(store.get('spots', '[]')); if (!Array.isArray(list)) list = []; } catch { list = []; }
  const street = (x, z) => { let best = null, bd = 90 * 90; for (const [n, a, b, c, d] of roads) { const ux = c - a, uz = d - b, t = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz || 1))), q = (a + ux * t - x) ** 2 + (b + uz * t - z) ** 2; if (q < bd) { bd = q; best = n; } } return best; };
  const gps = (x, z) => `${(LAT0 - z / KZ).toFixed(6)}, ${(LON0 + x / KX).toFixed(6)}`;
  // the building at a point on a wall, roof, porch or step
  const owner = (x, z) => { let best = null, bd = 3.5; for (const r of B.records) { const b = r.box; if (x < b[0] - 4 || x > b[2] + 4 || z < b[1] - 4 || z > b[3] + 4) continue; const d = inside(r.rings, x, z) ? 0 : edgeDist(r.rings, x, z); if (d < bd) { bd = d; best = r; } } return best; };
  const label = r => { const f = facts.get(r.id) || {}, shops = (f.pn || []).map(p => p[1]).join(', '); return r.name || shops || (f.ad ? 'Building at ' + f.ad : 'Unnamed building'); };
  // what the exact middle of the view touches: something built, or the ground
  function aim(max = 400) {
    const e = camera.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10], c = camera.position, h = col.ray(c.x, c.y, c.z, dx, dy, dz, max); let t = h ? h.t : max, ground = false;
    let a = 0; for (let s = .5; s < t; s += Math.max(.5, s * .02)) { if (c.y + dy * s < H.at(c.x + dx * s, c.z + dz * s)) { let lo = a, hi = s; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (c.y + dy * m < H.at(c.x + dx * m, c.z + dz * m)) hi = m; else lo = m; } t = hi; ground = true; break; } a = s; }
    if (!h && !ground) return null; const x = c.x + dx * t, y = c.y + dy * t, z = c.z + dz * t, p = player.pos; return { x, y, z, d: Math.hypot(x - p.x, y - p.y, z - p.z), rec: ground ? null : owner(x + dx * .2, z + dz * .2), ground };
  }
  const facing = () => { const e = camera.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10], b = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360; return { bearing: Math.round(b) % 360, wind: WIND[Math.round(b / 45) % 8], tilt: Math.round(Math.asin(Math.max(-1, Math.min(1, dy))) * 180 / Math.PI) }; };
  function report() {
    const p = player.pos, q = facing(), t = clock.parts(), when = `${t.month}/${t.day}/${t.year} ${t.hour}:${String(t.minute).padStart(2, '0')}`, out = [];
    if (S.space) { const w = where(); return `Position (inside, room coordinates): x ${f1(p.x)}, y ${f1(p.y)}, z ${f1(p.z)}\nEntered at: x ${f1(w.x)}, z ${f1(w.z)}\nCamera: yaw ${S.camYaw.toFixed(3)}, pitch ${S.camPitch.toFixed(3)}\nTroy time: ${when}`; }
    const g = H.at(p.x, p.z), up = p.y - g, st = street(p.x, p.z), a = aim(), here = owner(p.x, p.z), c = camera.position;
    out.push(`Position: x ${f1(p.x)}, y ${f1(p.y)}, z ${f1(p.z)} (ground ${f1(g)}, ${up < .3 ? 'standing on it' : f1(up) + ' m above it' + (S.ground ? ', standing' : ', in the air')})`);
    out.push(`Real world: ${gps(p.x, p.z)}${st ? ', near ' + st : ''}`); if (here && inside(here.rings, p.x, p.z)) out.push(`On top of: ${label(here)} (${here.id})`);
    if (a) { const r = a.rec, f = r && facts.get(r.id) || {}; out.push(`Looking at: ${r ? `${label(r)} (${r.id}${f.ad && r.name ? ', ' + f.ad : ''})` : a.ground ? 'the ground' : 'something that is not a building'}, ${Math.round(a.d)} m away, at x ${f1(a.x)}, y ${f1(a.y)}, z ${f1(a.z)}`, `Real world of that point: ${gps(a.x, a.z)}`); } else out.push('Looking at: the sky or far away');
    out.push(`Camera: facing ${q.wind} (${q.bearing}°), tilt ${q.tilt}°, at x ${f1(c.x)}, y ${f1(c.y)}, z ${f1(c.z)}, yaw ${S.camYaw.toFixed(3)}, pitch ${S.camPitch.toFixed(3)}, zoom ${Math.round(camera.fov)}`, `Troy time: ${when}`); return out.join('\n');
  }
  async function put(text) { // the clipboard needs a secure page; the old way still works where it is missing
    try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'), had = document.activeElement; t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ } t.remove(); had?.focus?.(); return ok; } }
  const save = () => { store.set('spots', JSON.stringify(list)); const n = $('spotn'); if (n) n.textContent = list.length ? `Copied spots: ${list.length}` : 'Copied spots: none yet'; for (const id of ['spotall', 'spotclear']) $(id).disabled = !list.length; };
  const all = () => list.map((s, i) => `Spot ${i + 1}\n${s}\nWhat is wrong: `).join('\n\n');
  let since = 0, on = false; const box = $('spot'); save();
  return {
    report, aim, count: () => list.length,
    async copy() { const r = report(), a = S.space ? null : aim(); list.push(r); if (list.length > 40) list.shift(); save(); const what = S.space ? 'inside' : a?.rec ? label(a.rec) : a?.ground ? 'the ground' : 'this spot', ok = await put(`Spot ${list.length}\n${r}\nWhat is wrong: `); toast(ok ? `Spot ${list.length} copied: ${what}. Paste it and say what is wrong.` : `Spot ${list.length} saved, but this browser blocked copying. Use Copy all in Settings.`); return ok; },
    async copyAll() { const ok = await put(all()); toast(ok ? `${list.length} ${list.length === 1 ? 'spot' : 'spots'} copied.` : 'This browser blocked copying.'); return ok; }, clear() { list = []; save(); toast('Copied spots cleared.'); },
    show(v) { on = v; box.hidden = !v; since = 1; },
    update(dt) { if (!on || (since += dt) < .15) return; since = 0; const p = player.pos, q = facing(), a = S.space ? null : aim(), t = `x ${f1(p.x)}  y ${f1(p.y)}  z ${f1(p.z)}\n${S.space ? 'inside' : `ground ${f1(H.at(p.x, p.z))}`}  ${q.wind} ${q.bearing}°\n${a?.rec ? `${label(a.rec)}\n${a.rec.id}, ${Math.round(a.d)} m` : a?.ground ? `ground, ${Math.round(a.d)} m` : ''}`; if (box.textContent !== t) box.textContent = t; },
  };
}
