// time.js: what time it is at RPI, where the sun and moon stand over Troy at that moment, and the light that goes with it.
// createTime() -> { update(), now(): ms since 1970, parts(ms?): RPI wall clock, sun(ms?): { elevation, azimuth } in degrees, moon(ms?): the same and lit 0..1, night(): 0..1 }
import { palette, applyLight } from './look.js';
const ZONE = 'America/New_York', LAT = 42.7303, LON = -73.67986, fmt = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'long' });
export function parts(ms) { const o = {}; for (const p of fmt.formatToParts(ms)) o[p.type] = p.value; return { year: +o.year, month: +o.month, day: +o.day, hour: +o.hour, minute: +o.minute, second: +o.second, weekday: o.weekday }; }
// RPI wall clock -> ms, whatever zone the browser is in; the second pass settles the hours next to a clock change
const zoned = (p, h, m = 0) => { const want = Date.UTC(p.year, p.month - 1, p.day, h, m); let t = want; for (let i = 0; i < 2; i++) { const q = parts(t); t += want - Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second); } return t; };

// ---- sun and moon: the short series of the Astronomical Almanac. Sun good to .01 degree, moon to about .3 (its nearness to Earth included)
const R = Math.PI / 180, sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, mix = (a, b, f) => a + (b - a) * f;
const sidereal = n => 280.46061837 + 360.98564736629 * n + LON;
function place(lon, lat, n) { // ecliptic -> height, bearing (clockwise from north) and hour angle over Troy
  const e = 23.439 - 4e-7 * n, x = cos(lat) * cos(lon), y = cos(e) * cos(lat) * sin(lon) - sin(e) * sin(lat), z = sin(e) * cos(lat) * sin(lon) + cos(e) * sin(lat), H = sidereal(n) * R - Math.atan2(y, x), r = Math.hypot(x, y), w = r * Math.sin(H), k = r * Math.cos(H);
  return { el: Math.asin(clamp(z * sin(LAT) + k * cos(LAT), -1, 1)) / R, az: (Math.atan2(-w, z * cos(LAT) - k * sin(LAT)) / R + 360) % 360, am: Math.sin(H) < 0 }; }
const days = ms => ms / 864e5 - 10957.5, sunLon = n => { const g = 357.528 + .9856003 * n; return 280.46 + .9856474 * n + 1.915 * sin(g) + .02 * sin(2 * g); };
const lift = el => el > -1 ? el + 1.02 / Math.tan((el + 10.3 / (el + 5.11)) * R) / 60 : el + .65 * Math.max(0, 1 + (el + 1) / 2); // the air bends a low sun upward
const sunAt = ms => { const n = days(ms); return place(sunLon(n), 0, n); };
function moonAt(ms) { const n = days(ms), T = n / 36525, l = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T) + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T), b = 5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T);
  const m = place(l, b, n); m.el -= .95 * cos(m.el); m.lit = (1 - cos(b) * cos(l - sunLon(n))) / 2; return m; }

// ---- how a day goes on campus, hour by hour (24 numbers, read in between)
const DAY = { work: [.24, .18, .13, .10, .09, .12, .28, .5, .62, .66, .66, .64, .62, .64, .66, .68, .7, .68, .62, .58, .55, .48, .40, .32], home: [.36, .24, .15, .10, .08, .11, .24, .38, .34, .26, .22, .22, .22, .22, .24, .3, .42, .56, .66, .70, .70, .68, .62, .50], walk: [.14, .09, .06, .04, .03, .04, .10, .35, .8, 1, 1, 1, 1, 1, 1, 1, .95, .85, .7, .55, .45, .36, .28, .20] };
const hourly = (k, h) => { const i = Math.floor(h), a = DAY[k]; return mix(a[i % 24], a[(i + 1) % 24], h - i); };
// for people and animals (life.js): share of students out, how dark it is, how near dawn or dusk, and a count of jumps in time
export const NOW = { walk: 1, dark: 0, dusk: 0, jump: 0 };

// ---- the light of one moment
const low = (el, k) => (el + k + Math.sqrt((el - k) ** 2 + 9)) / 2; // light never comes in flatter than about k degrees, or everything would lie in its own shade
function lightOf(ms) {
  const s = sunAt(ms), m = moonAt(ms), p = parts(ms), h = p.hour + p.minute / 60 + p.second / 3600, el = lift(s.el), c = palette(el, s.am), dark = 1 - ss(-9, 0, el), kS = ss(-5, 1, el);
  // after dusk the moon takes over, or the stars when it is down or thin. Each hand-over passes through no direct light at all
  const up = Math.sqrt(m.lit) * ss(0, 14, m.el), late = ss(-5.5, -9.5, el), kM = late * ss(.22, .8, up), kA = late * .5 * ss(.2, 0, up), src = el > -5.2 ? 'sun' : up > .21 ? 'moon' : 'stars', key = kS || kM || kA;
  const shine = late * up; for (let i = 0; i < 3; i++) { c[12 + i] += shine * [.07, .09, .13][i]; c[15 + i] += shine * [.012, .018, .035][i]; c[i] += shine * [.004, .007, .018][i]; c[3 + i] += shine * [.006, .010, .024][i]; c[6 + i] += shine * [.008, .012, .024][i]; c[9 + i] += shine * [.008, .012, .024][i]; }
  const lamp = 1 - ss(-3, 6, el), win = 1 - ss(-3, 9, el), glow = kS ? [c[19] * kS, c[20] * kS, c[21] * kS] : [.13 * kM, .17 * kM, .28 * kM];
  c.push(...glow, key, kS ? ss(.25, .8, kS) * mix(.64, 1, ss(8, 30, el)) : kM * .75, lamp, (1 - ss(-4, 2, el)) * ss(14, 15, h) * (1 - ss(22.4, 22.7, h)), win * hourly('work', h), win * hourly('home', h), 1 - dark, ss(-5, -13, el) * (1 - .35 * shine), ss(-2, -.5, el), ss(-2, 1, m.el) * mix(.30, 1, 1 - ss(-6, 6, el)));
  const at = (a, e) => [a * R, e * R]; return { c, src, key: src === 'sun' ? at(s.az, low(el, 11)) : src === 'moon' ? at(m.az, low(m.el, 14)) : at(205, 62), sun: at(s.az, el), moon: at(m.az, m.el), lst: (sidereal(days(ms)) % 360) * R, el, dark, hour: h, min: p.minute };
}
export function createTime() {
  let fixed = null, cur = null, last = -1e9, shown = 0;
  const now = () => fixed ?? Date.now();
  return { now, parts: (ms = now()) => parts(ms), sun: (ms = now()) => { const s = sunAt(ms); return { elevation: lift(s.el), azimuth: s.az }; }, moon: (ms = now()) => { const m = moonAt(ms); return { elevation: m.el, azimuth: m.az, lit: m.lit }; }, night: () => cur ? cur.dark : 0,
    set(t) { fixed = t == null ? null : typeof t === 'number' ? t : zoned(parts(Date.now()), ...t.split(':').map(Number)); last = -1e9; NOW.jump++; },   // only for tests, through ?debug; players always get the real time
    update() { const w = performance.now(); if (w - last > 500) { const t = now(); if (Math.abs(t - shown) > 18e5) NOW.jump++; last = w; shown = t; cur = lightOf(t); const c = ss(48, 58, cur.min) + 1 - ss(4, 12, cur.min), h = cur.hour; NOW.walk = hourly('walk', h) * (h > 7.7 && h < 18 ? .68 + .32 * c : 1); NOW.dark = cur.dark; NOW.dusk = ss(-10, -3, cur.el) * (1 - ss(5, 12, cur.el)); applyLight(cur); } } };
}
