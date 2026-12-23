// passport.js: the stamp passport. Watches what the player does, hands out the eight stamps in stamps.js, and draws the booklet, the entry pages and the ballot.
// Stamps live in this browser only (gh-stamps). Nothing here opens by itself: near a stamp a small prompt appears, and the rest is up to the player.
import { STAMPS, BALLOT } from './stamps.js';
import { FRAME } from './approach.js';
import { CABLES, TABLE } from './keepsakes.js';
import { VZ } from './ground.js';
import { inside } from './geom.js';
const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, link = (t, h) => { const a = el('a', '', t); a.href = h; a.target = '_blank'; a.rel = 'noopener'; return a; };
const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'short', day: 'numeric' }), LONG = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', dateStyle: 'long' });
let pid = 0; const postmark = ms => { const id = 'pm' + ++pid, [m, d, y] = DAY.format(ms).replace(',', '').split(' '), s = el('span', 'mark'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="0 0 150 84"><defs><path id="${id}" d="M14 42a28 28 0 0 1 56 0"/><path id="${id}b" d="M9 42a33 33 0 0 0 66 0"/></defs><circle cx="42" cy="42" r="38"/><circle cx="42" cy="42" r="23"/><text><textPath href="#${id}" startOffset="50%">TROY</textPath></text><text><textPath href="#${id}b" startOffset="50%">N.Y.</textPath></text><text class="d" x="42" y="40">${m.toUpperCase()} ${d}</text><text class="d" x="42" y="52">${y}</text><path d="M84 22q8-7 16 0t16 0 16 0 16 0M84 34q8-7 16 0t16 0 16 0 16 0M84 46q8-7 16 0t16 0 16 0 16 0M84 58q8-7 16 0t16 0 16 0 16 0"/></svg>`; return s; };
export function createPassport({ store, S, player, H, G, clock, map, vccRec, touch, ui, toast, look, inRink }) {
  let got = {}; try { got = JSON.parse(store.get('stamps', '{}')) || {}; } catch { /* unreadable: start clean */ } for (const k in got) if (!STAMPS.some(s => s.id === k) || !(got[k] > 0)) delete got[k];
  const by = Object.fromEntries(STAMPS.map(s => [s.id, s])), count = () => Object.keys(got).length, seen = new Set(); let page = null;

  // ---- one postage stamp: empty outline until it is earned
  const stamp = s => { const f = el('span', 'ps' + (got[s.id] ? '' : ' empty')), i = el('span', 'in'); if (got[s.id]) { const im = el('img'); im.src = `img/stamps/${s.id}-s.jpg`; im.alt = ''; im.width = 128; im.height = 145; i.append(im); } else i.append(el('b', '', s.y)); f.append(i); const c = el('span', 'cap'); c.append(el('b', '', got[s.id] ? s.y : ''), el('i', '', got[s.id] ? 'RPI Simulator' : '')); f.append(c); const w = el('span', 'pw'); w.append(f); if (got[s.id] && !s.quiet) w.append(postmark(got[s.id])); return w; };
  const badge = () => { $('passbtn').textContent = `Passport ${count()}/${STAMPS.length}`; };

  // ---- handing one out
  let popT = 0; function award(id) {
    if (got[id]) return; const s = by[id]; got[id] = clock.now(); store.set('stamps', JSON.stringify(got)); badge(); task(''); if (s.quiet) return; seen.delete(id); const n = count(), box = $('stampin'), t = el('div'); box.textContent = ''; t.append(el('b', '', s.n), el('span', '', n === STAMPS.length ? 'All eight stamps. A top hat is waiting under Your character.' : `Stamp ${n} of ${STAMPS.length}. ${touch ? 'Open your passport' : 'Press ' + ui().label('pass')} to read about it.`)); box.append(stamp(s), t); box.hidden = false; box.classList.remove('go'); void box.offsetWidth; box.classList.add('go'); clearTimeout(popT); popT = setTimeout(() => { box.hidden = true; }, 6500); }
  let said = ''; const task = t => { if (t === said) return; said = t; $('task').textContent = t; $('task').hidden = !t; };

  // ---- the booklet. Its paper carries the hill's own contour lines, the way real passports carry a fine printed pattern
  let paper = null; const contours = () => { if (paper) return paper; const c = document.createElement('canvas'), N = 150, M = 96, k = 8; c.width = N * k; c.height = M * k; const g = c.getContext('2d'), v = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) v.push(H.at(-560 + i * 7.6, -380 + j * 7.6)); g.lineWidth = 1.5; g.lineCap = 'round';
    for (let L = -70; L < 90; L += 3.2) { g.strokeStyle = Math.round(L / 3.2) % 4 ? 'rgba(176,18,31,.13)' : 'rgba(176,18,31,.24)'; g.beginPath(); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = v[j * (N + 1) + i], b = v[j * (N + 1) + i + 1], d = v[(j + 1) * (N + 1) + i + 1], e = v[(j + 1) * (N + 1) + i], q = [], X = (p, r, x0, y0, x1, y1) => { if ((p > L) !== (r > L)) { const f = (L - p) / (r - p); q.push((i + x0 + (x1 - x0) * f) * k, (j + y0 + (y1 - y0) * f) * k); } }; X(a, b, 0, 0, 1, 0); X(b, d, 1, 0, 1, 1); X(d, e, 1, 1, 0, 1); X(e, a, 0, 1, 0, 0); for (let n = 0; n + 3 < q.length; n += 4) { g.moveTo(q[n], q[n + 1]); g.lineTo(q[n + 2], q[n + 3]); } } g.stroke(); }
    return paper = `url(${c.toDataURL('image/png')})`; };
  const book = $('book'); function draw() { book.textContent = ''; book.style.setProperty('--lines', contours()); const s = page && by[page];
    if (!s) { const h = el('header'), n = count(), who = look().name; h.append(el('h2', '', who ? `${who}’s campus passport` : 'Campus passport'), el('p', '', n === 0 ? 'Eight places, eight things to do. Every stamp opens the story behind it.' : n === STAMPS.length ? 'All eight. You know this hill better than most.' : `${n} of ${STAMPS.length} stamps. Pick one to read its story, or an empty one for a hint.`)); const g = el('div', 'grid'); for (const s of STAMPS) { const b = el('button', 'slot' + (got[s.id] ? ' got' : '')), t = el('span', 'tx'); t.append(el('b', '', s.n), el('span', '', got[s.id] ? (s.quiet ? 'Visited ' : 'Stamped ') + DAY.format(got[s.id]) : s.task)); b.append(stamp(s), t); b.dataset.id = s.id; b.onclick = () => { page = s.id; draw(); }; g.append(b); } book.append(h, g); book.scrollTop = 0; return; }
    const have = !!got[s.id], a = el('article', have ? '' : 'todo'), l = el('div', 'pic'), t = el('div', 'tx'); if (have) { const f = el('figure'), im = el('img'); im.src = `img/stamps/${s.id}.jpg`; im.alt = 'Photo: ' + s.n; const c = el('figcaption', '', 'Photo, cropped: '); c.append(link(`${s.by}, ${s.lic}`, s.url)); f.append(im, c); l.append(f); } else l.append(stamp(s));
    t.append(el('h2', '', s.n)); if (have) { t.append(el('p', 'when', (s.quiet ? 'Visited ' : 'Stamped ') + LONG.format(got[s.id]))); for (const p of s.text) t.append(el('p', '', p)); const q = el('p', 'src', 'Where this comes from: '); s.src.forEach((x, i) => q.append(i ? ', ' : '', link(...x))); t.append(q); } else t.append(el('p', 'do', s.task), el('p', '', s.tip), el('p', 'when', 'The story opens with the stamp.'));
    const f = el('div', 'foot'), bk = el('button', '', 'All stamps'), mp = el('button', '', 'Show on map'); bk.id = 'passback'; bk.onclick = () => { const was = page; page = null; draw(); book.querySelector(`[data-id="${was}"]`)?.focus(); }; mp.onclick = () => { ui().show('big'); map.mark(s.at[0], s.at[1], s.n); }; f.append(bk, mp); t.append(f); a.append(l, t); book.append(a); book.scrollTop = 0; bk.focus({ preventScroll: true }); }
  const open = id => { page = id || null; if (id) seen.add(id); ui().show('pass'); };

  // ---- the ballot
  const vote = () => { const f = $('choices'); f.textContent = ''; BALLOT.forEach((n, i) => { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'gm'; r.value = i; r.onchange = () => { $('cast').disabled = false; }; l.append(r, el('span', '', n === 'Me' && look().name ? `Me, ${look().name}` : n)); f.append(l); }); $('cast').disabled = true; ui().show('ballot'); };
  $('cast').onclick = () => { ui().hide(); const worn = ui().gift('extra', 'GM Week mug'); award('union'); toast(worn ? 'Thanks for voting. The mug is clipped to you now.' : 'Thanks for voting. Your mug is in Your character, under Extras.'); };

  // ---- what earns a stamp
  const [ax, az, ux, uz] = FRAME, y0 = -44.2 * VZ, y2 = -32.7 * VZ, y3 = -29.15 * VZ, field = G.areas.find(a => a.n === "'86 Field" && a.k !== 'campus'), hall = STAMPS.find(s => s.id === 'winslow'); let step = -1, fly = null;
  const on = p => { const s = (p.x - ax) * ux + (p.z - az) * uz, t = -(p.x - ax) * uz + (p.z - az) * ux; return [s, t]; };
  const near = (p, q, r) => Math.hypot(p.x - q[0], p.z - q[1]) < r;
  function watch() {
    const p = player.pos; let say = ''; if (S.space) { step = -1; fly = null; return task(''); } const [s, t] = on(p), foot = S.mode === 'foot' && S.ground;
    if (!got.approach) { const zone = s > -2.5 && s < 42 && Math.abs(t) < 8.8; if (!zone || S.mode !== 'foot' && S.mode !== 'mantle') step = -1; else if (S.ground) { const n = Math.round(Math.min(1, Math.max(0, (p.y - y0) / (y3 - y0))) * 163); if (step < 0) { if (n < 5) step = n; } else if (n > step + 14) { step = -1; } else step = n; if (step >= 163) award('approach'); } if (step > 0 && !got.approach) say = `Step ${step} of 163`; }
    if (!got.field86 && field) { if (S.mode === 'glide' && inside(field.r, p.x, p.z)) { fly ||= [p.x, p.z]; const d = Math.hypot(p.x - fly[0], p.z - fly[1]); if (d >= 61) award('field86'); else say = `Gliding: ${Math.floor(d / .3048)} of 200 feet`; } else fly = null; }
    if (!got.vcc && foot && vccRec && p.y > vccRec.base + 12.5 && inside(vccRec.rings, p.x, p.z)) award('vcc');
    if (!got.winslow && foot && near(p, hall.at, 32) && p.y < H.at(p.x, p.z) + 2) { const b = hall.box; if (Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[2]), Math.max(b[1] - p.z, 0, p.z - b[3])) < 5) award('winslow'); }
    task(say);
  }
  // the prompt for whatever is right here; main.js shows it when there is no door to open
  function prompt() { const p = player.pos; if (S.space || S.mode !== 'foot' || !S.ground) return null; const [s, t] = on(p);
    if (s > 30.3 && s < 33.8 && Math.abs(t) < 4.6 && Math.abs(p.y - y2) < .7 && !seen.has('plaque')) return ['Read the tablets', () => { award('plaque'); open('plaque'); }];
    if (near(p, CABLES, 4.2) && !got.westhall) return ['Look at the cables', () => award('westhall')]; if (near(p, TABLE, 2.3) && !got.union) return ['Vote for Grand Marshal', vote];
    let b = null, bd = 1e9; for (const q of STAMPS) if (q.pad && !seen.has(q.id) && !(q.quiet && !got[q.id])) { const d = Math.hypot(p.x - q.at[0], p.z - q.at[1]); if (d < q.pad && d < bd) { bd = d; b = q; } } if (b?.id === 'approach' && step > 0) return null; return b ? [got[b.id] ? 'Read about ' + b.n : 'Stamp nearby: ' + b.n, () => open(b.id)] : null; }
  badge(); $('passbtn').onclick = () => open();
  return { open, draw, prompt, award, has: id => !!got[id], done: () => count() === STAMPS.length, goal: () => { if (inRink()) award('fieldhouse'); }, setBox: (id, box) => { by[id].box = box; }, update: watch, dbg: { got: () => got, step: () => step, wipe() { got = {}; store.set('stamps', '{}'); seen.clear(); badge(); } } };
}
