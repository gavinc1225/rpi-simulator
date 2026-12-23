#!/usr/bin/env python3
"""Give the town its real facts: python3 tools/build_houses.py <dir>   (run after build_world.py; it updates data/world.json.gz)
<dir>/parcels.json: NYS Tax Parcels Public (building facts only, never owners); <dir>/ortho3857/i_j.jpg: NYS 2024 orthoimagery, 256 m tiles of 1024 px (ask for web mercator, or the server stretches them).
Adds to a building: y year built, c property class, s building style, u front doors (homes side by side), f [edge, ...] walls that face the street, rc roof colour, ff floor area m2,
fs clear ground in front of that wall (m), ad street address, pn [[kind, name], ...] businesses there (<dir>/poi.json: OpenStreetMap shops and amenities, from Overpass)."""
import sys, os, json, math, gzip, collections
import numpy as np
from PIL import Image, ImageDraw
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'world.json.gz')
LAT0, LON0 = 42.7303, -73.67986; KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110574
W = json.loads(gzip.open(OUT).read()); T, PX, X0, Z0 = 256, 1024, -1240, -800; K = PX / T
big = Image.new('RGB', (11 * PX, 8 * PX)); [big.paste(Image.open(f'{RAW}/ortho3857/{i}_{j}.jpg'), (i * PX, j * PX)) for i in range(11) for j in range(8)]; IM = np.asarray(big)
px = lambda x, z: ((x - X0) * K, (z - Z0) * K)
ring = lambda q: np.array(q, float).reshape(-1, 2) / 10
def unpack(q): return ring(q)
area = lambda r: .5 * float(np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]))
EDGES = {}
def inside(r, x, z):   # plain loops and plain numbers: outlines have a handful of corners, where numpy is slower
    x, z = float(x), float(z)
    e = EDGES.get(id(r))
    if e is None: l = r.tolist(); e = EDGES[id(r)] = (r, [(*a, *b) for a, b in zip(l, l[1:] + l[:1])], *r.min(0).tolist(), *r.max(0).tolist())
    if x < e[2] or z < e[3] or x > e[4] or z > e[5]: return False
    c = False
    for ax, az, bx, bz in e[1]:
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
# ---- parcels into a grid
pc = []; grid = collections.defaultdict(list)
for f in json.load(open(f'{RAW}/parcels.json')):
    g = f.get('geometry', {}).get('rings'); a = f['attributes']
    if not g: continue
    r = np.array([((lo - LON0) * KX, -(la - LAT0) * KZ) for lo, la in g[0]]); i = len(pc); pc.append((r, a, abs(area(r))))
    for u in range(int(r[:, 0].min() // 40), int(r[:, 0].max() // 40) + 1):
        for v in range(int(r[:, 1].min() // 40), int(r[:, 1].max() // 40) + 1): grid[u, v].append(i)
BB = [(*r.min(0), *r.max(0)) for r, _, _ in pc]; [g.sort(key=lambda i: pc[i][2]) for g in grid.values()]
hit = lambda x, z: next((i for i in grid[int(x // 40), int(z // 40)] if BB[i][0] <= x <= BB[i][2] and BB[i][1] <= z <= BB[i][3] and inside(pc[i][0], x, z)), None)
# ---- streets
seg = [(p['p'][i] / 10, p['p'][i + 1] / 10, p['p'][i + 2] / 10, p['p'][i + 3] / 10, p.get('w', 6)) for p in W['p'] if p['k'] == 'road' for i in range(0, len(p['p']) - 2, 2)]
SG = np.array(seg)
def road(x, z):
    a, d = SG[:, :2], SG[:, 2:4] - SG[:, :2]; q = np.array([x, z]) - a; t = np.clip((q * d).sum(1) / np.maximum((d * d).sum(1), 1e-6), 0, 1); e = a + d * t[:, None] - [x, z]; L = np.hypot(e[:, 0], e[:, 1]); i = int(L.argmin()); return L[i], e[i] / max(L[i], 1e-6)
def roof(r, small):
    q = [px(*p) for p in r]; x0, z0 = [int(min(c)) for c in zip(*q)]; x1, z1 = [int(max(c)) + 2 for c in zip(*q)]
    if x0 < 0 or z0 < 0 or x1 > IM.shape[1] or z1 > IM.shape[0]: return None
    m = Image.new('L', (x1 - x0, z1 - z0)); ImageDraw.Draw(m).polygon([(a - x0, b - z0) for a, b in q], fill=1); m = np.asarray(m, bool)
    k = 5 if small else 8; e = m.copy()
    for _ in range(k): e = e & np.pad(e, 1)[2:, 1:-1] & np.pad(e, 1)[:-2, 1:-1] & np.pad(e, 1)[1:-1, 2:] & np.pad(e, 1)[1:-1, :-2]
    m = e if e.sum() > 60 else m; p = IM[z0:z1, x0:x1][m].astype(float); l = p.mean(1)
    if len(p) < 20: return None
    p = p[(l > np.percentile(l, 45)) & (l < np.percentile(l, 88))]; return p.mean(0) if len(p) else None   # the sunlit half, without vents and skylights
st = collections.Counter(); FR = []
for b in W['b']:
    for k in 'ycsuf': b.pop(k, None)
    [b.pop(k, None) for k in ('rc', 'ff', 'fs', 'pn', 'ad')]; r = unpack(b['r'][0]); A = abs(area(r)); c = r.mean(0); lo, hi = r.min(0), r.max(0)
    if not (X0 < c[0] < X0 + 11 * T and Z0 < c[1] < 1240): continue
    votes = collections.Counter(); n = 0
    for x in np.arange(lo[0] + .8, hi[0], max(1.5, (hi[0] - lo[0]) / 14)):
        for z in np.arange(lo[1] + .8, hi[1], max(1.5, (hi[1] - lo[1]) / 14)):
            if inside(r, x, z): n += 1; i = hit(x, z); votes[i] += i is not None
    top = [i for i, v in votes.most_common() if i is not None and v > .12 * n]
    if top:
        a = pc[top[0]][1]; st['matched'] += 1
        if a.get('PROP_CLASS'): b['c'] = int(a['PROP_CLASS'])
        yr = [pc[i][1].get('YR_BLT') or 0 for i in top]
        if yr[0] > 1700: b['y'] = int(yr[0])
        if (a.get('BLDG_STYLE') or '').strip(): b['s'] = int(a['BLDG_STYLE'])
        nb, sn = str(a.get('LOC_ST_NBR') or '').strip(), (a.get('LOC_STREET') or '').strip()
        if nb not in ('', '0') and sn: b['ad'] = f'{nb} {sn.title()}'
        fa = a.get('SQFT_LIVING') or a.get('GFA')
        if fa: b['ff'] = round(float(fa) * .0929)
        if len(top) > 1: b['u'] = len(top); st['several homes'] += 1
    if A < 2500:   # walls that look at a street
        E = []; sg = 1 if area(r) > 0 else -1
        for i in range(len(r)):
            p, q = r[i], r[(i + 1) % len(r)]; L = math.hypot(*(q - p))
            if L < 2.2: continue
            m = (p + q) / 2; o = np.array([(q - p)[1], -(q - p)[0]]) / L * sg; d, to = road(*m); f = float(o @ to)
            if f > .8 and d < 45: E.append((d - min(L, 8) * .6, i))
        if E: E.sort(); FR.append((b, r, E[0][1], sg)); b['f'] = [E[0][1]] + [i for d, i in E[1:] if d < E[0][0] + 7][:3]
    q = roof(r, A < 420)
    if q is not None: b['rc'] = '#%02x%02x%02x' % tuple(int(v) for v in q); st['roof'] += 1
# ---- a tree over a roof made some homes far too tall: hold the walls to what the recorded floor area can fill
for b in W['b']:
    A = abs(area(unpack(b['r'][0]))); c = b.get('c', 0)
    if b['i'].startswith('ms') and A < 260 and b['h'] > 13 and not 200 <= c < 300: b['h'] = 7.0; b.pop('rh', None); b.pop('roof', None); st['too tall'] += 1
    elif 200 <= c < 300 and b.get('ff') and not b.get('n') and b['h'] > 9.5 and b['h'] > 3.5 * max(1, math.ceil(b['ff'] / A - .25)) + 3.5: b['h'] = round(min(9.5, max(5.5, 3.1 * round(b['ff'] / A + .2) + 1)), 1); b.pop('rh', None); b.pop('roof', None); st['too tall'] += 1
# ---- clear ground before each front, then the businesses
RB = []; bg = collections.defaultdict(list)
for i, b in enumerate(W['b']):
    r = unpack(b['r'][0]); RB.append(r); a, c = r.min(0) - 12, r.max(0) + 12
    for u in range(int(a[0] // 30), int(c[0] // 30) + 1):
        for v in range(int(a[1] // 30), int(c[1] // 30) + 1): bg[u, v].append(i)
IDX = {id(b): i for i, b in enumerate(W['b'])}
for b, r, e, sg in FR:
    p, q = r[e], r[(e + 1) % len(r)]; L = math.hypot(*(q - p)); o = np.array([(q - p)[1], -(q - p)[0]]) / L * sg; m = (p + q) / 2; d, _ = road(*m); i = int((np.hypot(*(SG[:, :2] - m).T)).argmin()); w = 4.0; clear = d - w - 1.5
    for t in np.arange(.6, 6.1, .6):
        if t > clear: break
        if any(inside(RB[j], *(p + (q - p) * k + o * t)) for k in (.1, .5, .9) for j in bg[int((m + o * t)[0] // 30), int((m + o * t)[1] // 30)] if j != IDX[id(b)]): clear = t - .6; break
    b['fs'] = round(max(0, min(6, clear)), 1)
# ---- downtown and by the shops the ground between wall and kerb is sidewalk, not lawn
W['a'] = [a for a in W['a'] if not a.get('h')]
for b in W['b']:
    if 'f' not in b or not (b.get('pn') or 420 <= b.get('c', 0) < 490 and b['c'] != 438 or b['r'][0][0] < -5600): continue
    r = unpack(b['r'][0]); sg = 1 if area(r) > 0 else -1
    for e in b['f']:
        p, q = r[e], r[(e + 1) % len(r)]; L = math.hypot(*(q - p)); n = np.array([(q - p)[1], -(q - p)[0]]) / L * sg; t = (q - p) / L; d, _ = road(*((p + q) / 2)); d = min(d - 3.4, 7)
        if d > .8: W['a'].append({'k': 'paving', 'h': 1, 'r': [[int(round(v * 10)) for c in (p - t * .6, q + t * .6, q + t * .6 + n * d, p - t * .6 + n * d) for v in c]]}); st['sidewalk'] += 1
HAND = [('paving', [(103, 58), (109, 58), (112, 70), (118, 75), (152, 82), (152, 86), (172, 89), (172, 106), (158, 103), (142, 102), (118, 99.5), (113, 101), (111.5, 90), (113, 80), (106, 70)]), ('parking', [(106.5, 91), (113, 99), (109, 132), (101, 131)]), ('parking', [(425.9, 740.1), (432.1, 741.7), (428.5, 756.2), (422.3, 754.7)]), ('paving', [(416.2, 741.3), (417.8, 741.7), (415.2, 752.0), (413.5, 751.6)])]   # the dining hall plaza and the drive beside the Low Center, then the drive and walk at 1730 Highland, read off the aerial photo
W['a'] += [{'k': k, 'h': 1, 'r': [[int(round(v * 10)) for c in p for v in c]]} for k, p in HAND]
near = lambda r, p: min(float(np.hypot(*(a + (c - a) * np.clip(np.dot(p - a, c - a) / max(np.dot(c - a, c - a), 1e-6), 0, 1) - p))) for a, c in zip(r, np.roll(r, -1, 0)))
SKIP = ('library', 'place_of_worship', 'theatre', 'clinic', 'dentist', 'fuel', 'post_office')
if os.path.exists(f'{RAW}/poi.json'):
    seen = set()
    for e in json.load(open(f'{RAW}/poi.json'))['elements']:
        t = e['tags']; k = t.get('shop') or t.get('craft') or t.get('amenity'); c = e.get('center', e); n = t['name'].split('(')[0].strip(); p = np.array([(c['lon'] - LON0) * KX, -(c['lat'] - LAT0) * KZ])
        if k in SKIP or 'Market' in n and 'Farmers' in n or n in seen or t.get('indoor') == 'yes': continue
        best = min(((0 if inside(RB[i], *p) else near(RB[i], p), i) for i in bg[int(p[0] // 30), int(p[1] // 30)]), default=(99, 0))
        if best[0] < 12: seen.add(n); W['b'][best[1]].setdefault('pn', []).append([k, n]); st['business'] += 1
gzip.open(OUT, 'wb', 9).write(json.dumps(W, separators=(',', ':')).encode()); print(dict(st), 'front', sum('f' in b for b in W['b']), 'year', sum('y' in b for b in W['b']), 'style', collections.Counter(b.get('s') for b in W['b']).most_common(8), 'class', collections.Counter(b.get('c') for b in W['b']).most_common(16)); print(os.path.getsize(OUT))
if len(sys.argv) > 2:
    x, z, s = map(float, sys.argv[3:6]); im = big.crop([int(v) for v in (*px(x - s, z - s), *px(x + s, z + s))]).resize((1200, 1200)); d = ImageDraw.Draw(im); o = px(x - s, z - s); k = 1200 / (2 * s * K)
    for b in W['b']:
        r = unpack(b['r'][0]); q = [tuple((np.array(px(*p)) - o) * k) for p in r]
        if any(0 < a < 1200 and 0 < c < 1200 for a, c in q):
            d.polygon(q, outline=(255, 255, 0)); [d.line([q[i], q[(i + 1) % len(q)]], fill=(255, 0, 60), width=5) for i in b.get('f', [])[:1]]; d.text(tuple(np.mean(q, 0) - [16, 8]), f"{b.get('c','')} {b.get('y','')} s{b.get('s','')} u{b.get('u',1)}", fill=(255, 255, 255))
    im.save(sys.argv[2], quality=88)
