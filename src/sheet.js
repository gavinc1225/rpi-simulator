// sheet.js: the title screen. A red blueprint of the campus that a pen plotter draws, from the river uphill, while the game loads:
// how far the pen has come is the progress. Beside it, a few dates from RPI's history; the places they mention are marked on the plan.
// The moving parts only use transforms, so they keep going smoothly while the campus is being built on the main thread.
// Sources for the notes are listed in README.md. The bridge and the wheel are drawn at the plan's own scale, from their published sizes.
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg', mk = (t, a = {}, ...kids) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const NOTES = [
  [1824, 'Stephen Van Rensselaer and Amos Eaton start a school in Troy to teach “the application of science to the common purposes of life.” It is now the oldest technological university in the English-speaking world.', 'eaton', 'Amos Eaton Hall', [-222, 13], [-330, -190]],
  [1835, 'Four students receive the first civil engineering degrees given in the United States.', 'jec', 'Jonsson Engineering Center', [-42, 82], [40, 300]],
  [1850, 'B. Franklin Greene begins rebuilding the school as a polytechnic institute: three years of study, six technical schools. The word joins its name in 1861.'],
  [1883, 'The Brooklyn Bridge opens. Its chief engineer, Washington Roebling, studied at RPI from 1854 to 1857.', 'bridge', 'The bridge, at the scale of this plan', null, [20, 128]],
  [1893, 'George Ferris, class of 1881, builds the first Ferris wheel for the world’s fair in Chicago.', 'wheel', 'The wheel, at the scale of this plan', null, [0, -62]],
  [1907, 'Troy finishes the Approach, a granite staircase from downtown up to campus. The Main Building stood here until it burned in 1904.', 'approach', 'The Approach', [-381, -44], [-420, -150]],
  [1931, 'The Greene Building is finished for the new School of Architecture, founded two years earlier. The architects still have it to themselves.', 'greene', 'Greene Building', [-108, 31], [-60, -190]],
  [2024, 'A quantum computer is unveiled inside the Voorhees Computing Center, built as a chapel in 1933. It is the first IBM Quantum System One on a university campus.', 'vcc', 'Voorhees Computing Center', [-156, 118], [-230, 300]],
];
// each stage of loading and about how long it takes; the real times from the last visit replace these
const STAGES = [['Loading the campus', 2.5], ['Shaping the hill', 3], ['Raising 3,300 buildings', 3], ['Planting the trees', .6], ['Setting out stairs and lamps', .5], ['Letting everyone out of class', .3], ['Making everything solid', .7], ['Waiting for the light', 4.5]];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('gh-' + k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem('gh-' + k, JSON.stringify(v)); } catch { /* private mode */ } };

const est = read('loadtimes', null)?.length === STAGES.length ? read('loadtimes') : STAGES.map(s => s[1]), total = est.reduce((a, b) => a + b, 0), took = []; let stage = -1, since = 0, rate = 1, left = 0, done = false;
const pen = (p, secs) => { const f = left + (1 - left) * p, t = `transform ${secs.toFixed(2)}s linear`; for (const [id, x] of [['wipe', f - 1], ['wipein', 1 - f], ['gantry', f]]) { $(id).style.transition = t; $(id).style.transform = `translate3d(${(x * 100).toFixed(3)}%,0,0)`; } };
function step(label) { const now = performance.now(), i = STAGES.findIndex(s => s[0] === label); if (i < 0) return; if (stage >= 0) took[stage] = (now - since) / 1000; since = now; stage = i; const before = est.slice(0, i).reduce((a, b) => a + b, 0), real = took.reduce((a, b) => a + b, 0); if (before > 2) rate = Math.min(4, Math.max(.25, real / before)); $('status').textContent = label; pen((before + est[i] * .97) / total, est[i] * rate); }

// ---- the drawing
const FT = .3048, bridge = () => { // main span 1,595.5 ft, side spans 930 ft, towers 278 ft and deck 127 ft over the water
  const g = mk('g', { id: 'c-bridge' }), cx = 20, y0 = 96, h = 1595.5 * FT / 2, side = 930 * FT, top = 276 * FT, mid = 127 * FT, dk = x => { const u = Math.abs(x - cx); return u < h ? mid - 3 * (u / h) ** 2 : mid - 3 - (u - h) / side * 17; }, cab = x => { const u = Math.abs(x - cx); return u < h ? mid + 3 + (top - mid - 3) * (u / h) ** 2 : dk(x) + (top - dk(x)) * (1 - (u - h) / side) ** 1.25; }, P = f => { let d = ''; for (let x = cx - h - side; x <= cx + h + side + 1; x += 8) d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + (y0 - f(x)).toFixed(1); return d; };
  let hang = ''; for (let x = cx - h - side + 24; x < cx + h + side - 20; x += 12) hang += `M${x.toFixed(1)} ${(y0 - cab(x)).toFixed(1)}V${(y0 - dk(x)).toFixed(1)}`; for (const s of [-1, 1]) for (const t of [-1, 1]) for (let r = 1; r < 9; r++) { const x = cx + s * h, e = x + t * r * 14; hang += `M${x.toFixed(1)} ${(y0 - top + 2).toFixed(1)}L${e.toFixed(1)} ${(y0 - dk(e)).toFixed(1)}`; }
  let tow = ''; for (const s of [-1, 1]) { const x = cx + s * h; tow += `M${x - 8} ${y0}L${x - 6} ${y0 - top}H${x + 6}L${x + 8} ${y0}Z`; } g.append(mk('path', { class: 'fine', d: hang }), mk('path', { d: P(cab) }), mk('path', { class: 'bold', d: P(dk) }), mk('path', { class: 'mass', d: tow })); return g; };
const wheel = () => { // 250 ft across, 36 cars, its axle 140 ft up
  const g = mk('g', { id: 'c-wheel' }), R = 125 * FT, cx = 0, cy = -5; let sp = '', cars = ''; for (let i = 0; i < 36; i++) { const a = i / 18 * Math.PI, c = Math.cos(a), s = Math.sin(a); sp += `M${cx} ${cy}L${(cx + c * R).toFixed(1)} ${(cy + s * R).toFixed(1)}`; const x = cx + c * (R - 1.5), y = cy + s * (R - 1.5); cars += `M${(x - 1.7).toFixed(1)} ${(y - 1.5).toFixed(1)}h3.4v3h-3.4z`; }
  const b = cy + 140 * FT; g.append(mk('path', { class: 'fine', d: sp }), mk('circle', { cx, cy, r: R }), mk('circle', { cx, cy, r: R - 4 }), mk('path', { class: 'bold', d: `M${cx} ${cy}L${cx - 20} ${b}M${cx} ${cy}L${cx + 20} ${b}M${cx - 26} ${b}H${cx + 26}` }), mk('path', { class: 'mass', d: cars })); return g; };
const views = []; let mpp = 1, edge = [0, 0];
function fit() { // the campus sits right of the words on a wide screen, and between the heading and the words on a tall one
  const W = innerWidth, H = innerHeight, r = $('words').getBoundingClientRect(), wide = W > H * 1.05 && W > 620, x0 = wide ? r.right + 12 : 14, x1 = W - (wide ? 30 : 14), y0 = wide ? 26 : $('tophead').getBoundingClientRect().bottom + 14, y1 = wide ? H - 26 : $('foot').getBoundingClientRect().top - 14, bx = [-500, -368, 560, 400];
  mpp = Math.max((bx[2] - bx[0]) / (x1 - x0), (bx[3] - bx[1]) / Math.max(80, y1 - y0)); const cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2, vx = cx - (x0 + x1) / 2 * mpp, vy = cy - (y0 + y1) / 2 * mpp; for (const v of views) v.setAttribute('viewBox', `${vx} ${vy} ${W * mpp} ${H * mpp}`);
  left = wide ? x0 / W : 0; edge = [vx + (x0 - (wide ? 4 : 0)) * mpp, vx + (W - 14) * mpp]; $('plot').style.setProperty('--m', mpp); $('gantry').style.height = wide ? '100%' : y1 - y0 + 'px'; $('gantry').style.top = wide ? 0 : y0 + 'px'; $('gantry').style.bottom = 'auto'; labels(); }
function labels() { const box = $('marks'); if (!box) return; box.querySelectorAll('.lab').forEach(e => e.remove()); for (const [y, , id, name, at, to] of NOTES) { if (!id) continue; const g = mk('g', { class: 'lab', 'data-y': y }), t = mk('text'); let [x, z] = to; t.textContent = name; g.append(t); box.append(g); const w = t.getBBox().width, m = 20 * mpp; let r = at ? Math.sign(x - at[0]) || 1 : 0; if (r < 0 && edge[0] + w + m > at[0]) { r = 1; x = 2 * at[0] - x; }   // no room on that side: use the other
    if (!at) { t.setAttribute('text-anchor', 'middle'); t.setAttribute('x', Math.min(edge[1] - w / 2, Math.max(edge[0] + w / 2, x))); t.setAttribute('y', z + 6 * mpp); continue; }
    x = r > 0 ? Math.min(x, edge[1] - w - m) : Math.max(x, edge[0] + w + m); t.setAttribute('x', x + r * m); t.setAttribute('y', z + 5 * mpp); t.setAttribute('text-anchor', r > 0 ? 'start' : 'end');   // keep the words on the sheet
    g.prepend(mk('path', { d: `M${at[0]} ${at[1]}L${x} ${z}h${r * 14 * mpp}` }), mk('circle', { cx: at[0], cy: at[1], r: 2.4 * mpp })); } mark(); }

// ---- the notes: they turn by themselves until someone picks one
let at = read('note', -1) + 1, timer = 0; if (!NOTES[at]) at = 0; const mark = () => { const [y, , id] = NOTES[at]; $('plot').dataset.on = id || ''; document.querySelectorAll('#plot [id^="c-"]').forEach(e => e.classList.toggle('on', e.id === 'c-' + id)); document.querySelectorAll('.lab').forEach(e => e.classList.toggle('on', +e.dataset.y === y)); };
function note(i, by) { at = (i + NOTES.length) % NOTES.length; const n = $('note'), put = () => { $('yr').textContent = NOTES[at][0]; $('say').textContent = NOTES[at][1]; n.classList.remove('off'); mark(); }; write('note', at); document.querySelectorAll('#years button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === at))); if (by === 'first' || by === 'hand') put(); else { n.classList.add('off'); setTimeout(put, 260); } clearTimeout(timer); if (by !== 'hand') timer = setTimeout(() => { if (!$('title').hidden) note(at + 1); }, 5200 + NOTES[at][1].length * 34); }
NOTES.forEach(([y], i) => { const b = document.createElement('button'); b.textContent = y; b.type = 'button'; b.onclick = () => note(i, 'hand'); $('years').append(b); });

note(at, 'first'); step(STAGES[0][0]);
const plan = fetch('img/plan.svg').then(r => r.ok ? r.text() : '').then(t => { if (!t) return; const src = new DOMParser().parseFromString(t, 'image/svg+xml'), hill = mk('svg', { class: 'hill' }), ink = mk('svg', { class: 'ink' }), marks = mk('g', { id: 'marks' }); hill.append(document.adoptNode(src.getElementById('p-hill'))); ink.append(document.adoptNode(src.getElementById('p-ink')), marks); marks.append(bridge(), wheel()); $('hill').append(hill); $('wipein').append(ink); views.push(hill, ink); fit(); mark(); pen(0, 0); void $('gantry').offsetWidth; $('plot').classList.add('in'); const f = performance.now(); pen((est[0] * .97) / total, Math.max(.4, est[0] - (f - since) / 1000)); if (stage > 0) step(STAGES[stage][0]); if (done) pen(1, .6); }).catch(() => { /* the words are enough */ });
addEventListener('resize', () => { if ($('title').hidden) return; fit(); if (done) pen(1, 0); }); document.fonts?.ready.then(() => views.length && fit());

export const sheet = {
  step, get open() { return !$('title').hidden; },
  ready(tip) { took[stage] = (performance.now() - since) / 1000; write('loadtimes', took.map(t => +t.toFixed(2))); done = true; pen(1, .7); $('title').classList.add('ready'); $('status').textContent = tip; },
  fail(m) { $('title').hidden = false; $('title').classList.remove('lift', 'ready'); $('title').classList.add('failed'); $('status').textContent = m; },
  lift() { clearTimeout(timer); $('title').classList.add('lift'); setTimeout(() => { if ($('title').classList.contains('lift')) $('title').hidden = true; }, 1500); },   // the paper goes first, and the lines hang over the real campus for a moment
};
