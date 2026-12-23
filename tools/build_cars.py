"""Parking bays, curb parking and one-way streets for the cars: python3 -I tools/build_cars.py <dir with core.json>   (after build_world.py and build_houses.py)
Bays follow OpenStreetMap: each surface lot is filled with rows either side of its mapped aisles, or along its long edges when no aisle is mapped. Which bays are taken is decided in the game.
Writes into data/world.json.gz: `c` = flat [x dm, z dm, degrees, kind] (0 campus lot, 1 other lot, 2 curb); lots become areas of kind 'parking'; roads get `v` service, `o` one-way, `c` side with parked cars."""
import gzip, json, math, os, sys, collections
from PIL import Image, ImageDraw
import numpy as np
RAW = sys.argv[1]; DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'world.json.gz')
W = json.loads(gzip.open(DST).read()); X0, Z0, CS, NX, NZ = W['core']; WD, HT = (NX - 1) * CS, (NZ - 1) * CS; M = 4   # mask pixels a metre
LAT0, LON0 = 42.7303, -73.67986; KX = 111320 * math.cos(math.radians(LAT0)); LEN, WID = 5.0, 2.65
E = json.load(open(f'{RAW}/core.json'))['elements']; ND = {e['id']: ((e['lon'] - LON0) * KX, -(e['lat'] - LAT0) * 110574) for e in E if e['type'] == 'node'}; WY = [e for e in E if e['type'] == 'way']
line = lambda w: [ND[n] for n in w['nodes'] if n in ND]
pts = lambda q: [(q[i] / 10, q[i + 1] / 10) for i in range(0, len(q), 2)]
px = lambda p: ((p[0] - X0) * M, (p[1] - Z0) * M)
def mask(): im = Image.new('L', (int(WD * M), int(HT * M))); return im, ImageDraw.Draw(im)
def strokes(d, P, w):
    for a, b in zip(P, P[1:]): d.line([px(a), px(b)], fill=1, width=max(1, int(w * M)))
    for a in P: x, z = px(a); r = w * M / 2; d.ellipse([x - r, z - r, x + r, z + r], fill=1)

# ---- match the game's roads to the map's, for the tags they lost
at = collections.defaultdict(set)
for i, w in enumerate(WY):
    if 'highway' in w.get('tags', {}):
        for x, z in line(w): at[(round(x * 10), round(z * 10))].add(i)
for p in W['p']:
    if p['k'] != 'road': continue
    for k in 'voc': p.pop(k, None)
    votes = collections.Counter(i for i0 in range(0, len(p['p']), 2) for a in (-1, 0, 1) for b in (-1, 0, 1) for i in at.get((p['p'][i0] + a, p['p'][i0 + 1] + b), ()))
    best = [i for i, _ in votes.most_common() if WY[i]['tags']['highway'] not in ('footway', 'steps', 'path', 'cycleway')][:1]
    if not best: continue
    t = WY[best[0]]['tags']
    if t['highway'] == 'service': p['v'] = 2 if t.get('service') == 'parking_aisle' else 1
    if t.get('oneway') in ('yes', '-1'): p['o'] = 1 if t['oneway'] == 'yes' else -1

roads = [(p, pts(p['p'])) for p in W['p'] if p['k'] == 'road' and not p.get('t') and not p.get('e')]
bim, bd = mask(); [bd.polygon([px(q) for q in pts(b['r'][0])], fill=1) for b in W['b']]; [strokes(bd, pts(l['p']), .8) for l in W['l']]
rim, rd = mask(); [strokes(rd, P, 5.2 if p.get('v') else p['w'] + .4) for p, P in roads]
for p in W['p']:
    if p['k'] in ('steps',) and not p.get('t'): strokes(bd, pts(p['p']), p['w'])
def clear_of_walls(x, z, h):   # LiDAR sometimes took a roof edge for a crown: no tall tree grows inside a building or against its wall
    for x0, x1, z0, z1, P in BOX:
        if x0 - 2 < x < x1 + 2 and z0 - 2 < z < z1 + 2:
            ins, d = False, 1e9
            for (ax, az), (bx, bz) in zip(P, P[1:] + P[:1]):
                f = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 or 1))); d = min(d, math.hypot(ax + (bx - ax) * f - x, az + (bz - az) * f - z))
                if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: ins = not ins
            if ins or (d < 1.6 and h > 7): return False
    return True
BOX = [(min(q[0] for q in P), max(q[0] for q in P), min(q[1] for q in P), max(q[1] for q in P), P) for b in W['b'] for P in [pts(b['r'][0])]]
T3 = [W['t'][i:i + 3] for i in range(0, len(W['t']), 3)]; KEEP = [q for q in T3 if clear_of_walls(q[0] / 10, q[1] / 10, q[2] / 10)]; HANDT = [[97, 744, 48], [-82, 900, 62]]; KEEP += [q for q in HANDT if q not in KEEP]; print(len(T3) - len(KEEP), 'trees taken out of walls and roofs'); W['t'] = [v for q in KEEP for v in q]
tree = np.array(W['t'], float).reshape(-1, 3)[:, :2] / 10
for x, z in tree: a, b = px((x, z)); bd.ellipse([a - 2, b - 2, a + 2, b + 2], fill=1)   # trunks standing in the asphalt keep their bay clear
BLD, ROAD = np.asarray(bim).astype(bool), np.asarray(rim).astype(bool); TAKEN = np.zeros_like(BLD); out = []
SX, SY = np.meshgrid(np.linspace(-.48, .48, 9), np.linspace(-.46, .46, 5)); SX, SY = SX.ravel(), SY.ravel()
def cells(x, z, ux, uz, L=LEN, Wd=WID): a, b = SX * L, SY * Wd; i, j = ((x + a * ux - b * uz - X0) * M).astype(int), ((z + a * uz + b * ux - Z0) * M).astype(int); return (i, j) if i.min() >= 0 and j.min() >= 0 and i.max() < BLD.shape[1] and j.max() < BLD.shape[0] else None
def fill(x, z, ux, uz):   # mark the bay itself, with no gaps
    im = Image.new('L', (int(8 * M), int(8 * M))); c = 4 * M; q = [(c + (a * ux - b * uz) * M, c + (a * uz + b * ux) * M) for a, b in ((-2.4, -1.2), (2.4, -1.2), (2.4, 1.2), (-2.4, 1.2))]; ImageDraw.Draw(im).polygon(q, fill=1)
    i, j = int((x - X0) * M) - c, int((z - Z0) * M) - c; H = TAKEN[max(0, j):j + 8 * M, max(0, i):i + 8 * M]; H |= np.asarray(im)[:H.shape[0], :H.shape[1]].astype(bool)
def bay(x, z, ux, uz, kind, lot=None, need=1., clear=False):
    c = cells(x, z, ux, uz)
    if c is None: return False
    i, j = c
    if BLD[j, i].any() or TAKEN[j, i].any() or (not clear and ROAD[j, i].any()) or (lot is not None and lot[j, i].mean() < need): return False
    fill(x, z, ux, uz); out.append((x, z, math.degrees(math.atan2(uz, ux)) % 360, kind)); return True
def area(P): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2

# ---- lots
campus = [pts(b['r'][0])[0] for b in W['b'] if b.get('n')]; CB = np.array(campus); lots = []
for w in WY:
    t = w.get('tags', {})
    if t.get('amenity') != 'parking' or t.get('building') or t.get('parking') in ('multi-storey', 'underground', 'rooftop'): continue
    P = line(w)[:-1]
    if len(P) < 3 or not all(X0 + 3 < x < X0 + WD - 3 and Z0 + 3 < z < Z0 + HT - 3 for x, z in P): continue
    lots.append((area(P), P, t))
lots += [(area(P), P, {}) for a in W['a'] if a.get('h') and a['k'] == 'parking' for P in [pts(a['r'][0])]]
key = lambda P: (round(sum(p[0] for p in P) / len(P)), round(sum(p[1] for p in P) / len(P))); corner = {(round(x) + i, round(z) + j) for _, P, _ in lots for x, z in P for i in (-1, 0, 1) for j in (-1, 0, 1)}
for a in W['a']:   # these were drawn as pale paving; they are asphalt
    P = pts(a['r'][0])
    if a['k'] == 'paving' and not a.get('h') and sum((round(x), round(z)) in corner for x, z in P) > .8 * len(P): a['k'] = 'parking'
aisles = [P for p, P in roads if p.get('v')]; per = []
for A, P, t in sorted(lots, key=lambda q: -q[0]):
    lim, ld = mask(); ld.polygon([px(p) for p in P], fill=1); LOT = np.asarray(lim).astype(bool); n0 = len(out); cx, cz = key(P); kind = 0 if np.hypot(CB[:, 0] - cx, CB[:, 1] - cz).min() < 170 and cx > -470 else 1
    def row(a, b, off, side, ang=90, need=.93):   # bays along a -> b, `off` to one side of it
        L = math.dist(a, b)
        if L < WID: return 0
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = -uz * side, ux * side; s, n = WID / 2, 0
        while s < L - WID / 2 + .3:
            x, z = a[0] + ux * s + nx * off, a[1] + uz * s + nz * off
            if ang == 90: n += (k := bay(x, z, nx, nz, kind, LOT, need)); s += WID if k else .5
            else: n += (k := bay(x, z, ux, uz, kind, LOT, need)); s += 6.2 if k else .7
        return n
    for q in aisles:
        for a, b in zip(q, q[1:]):
            if math.dist(a, b) > 3 and min(abs((a[0] + b[0]) / 2 - cx), 1e9) < 160 and abs((a[1] + b[1]) / 2 - cz) < 160:
                for side in (-1, 1): row(a, b, 2.65 + LEN / 2, side)
    ed = sorted(zip(P, P[1:] + P[:1]), key=lambda e: -math.dist(*e)); ccw = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0; inn = 1 if ccw else -1; lng = math.dist(*ed[0]); wide = A / lng
    if wide < 4: row(*ed[0], 1.2, inn, 0, .8)
    elif len(out) - n0 < A / 90:   # no aisles on the map: one row on each long edge, then back-to-back rows between them
        a, b = ed[0]
        for off in [LEN / 2 + .2] + ([] if wide < 15 else [v for m in range(1, int(wide / 16.4) + 2) for v in (m * 16.4 - LEN / 2 - .1, m * 16.4 + LEN / 2 + .1)]): row(a, b, off, inn)
        if wide >= 9: [row(c, d, LEN / 2 + .2, inn) for c, d in ed[1:4] if wide >= 15 and math.dist(c, d) > 8]
    per.append((round(A), len(out) - n0))
nl = len(out)

# ---- along the curb: one side of each neighbourhood street, clear of corners, drives and crossings
ends = collections.Counter(); [ends.update({(round(q[0]), round(q[1])) for q in P}) for p, P in roads]; corners = np.array([k for k, v in ends.items() if v > 1] or [(1e9, 1e9)], float)
xim, xd = mask(); [strokes(xd, pts(p['p']), p['w'] + 1.6) for p in W['p'] if p['k'] in ('path', 'steps') and not p.get('e') and not p.get('t')]; WALK = np.asarray(xim).astype(bool)
for p, P in roads:
    big = p.get('n') == '15th Street'
    if p.get('v') or not p.get('n') or not (big or 7 <= p['w'] <= 11) or 'Bridge' in p['n'] or 'Hoosick' in p['n']: continue
    if p['w'] == 11 and not (P[0][0] < -560): continue
    sg = 1 if big or sum(map(ord, p['n'])) % 2 else -1; L0 = math.dist(P[0], P[-1]) or 1; ax, az = (P[-1][0] - P[0][0]) / L0, (P[-1][1] - P[0][1]) / L0; side = (1 if (-az * .8 + ax * .6) * sg > 0 else -1) if not big else (1 if -az < 0 else -1); face = p.get('o') or side; n = 0
    for a, b in zip(P, P[1:]):
        L = math.dist(a, b); s = 3.2
        if L < 6.4: continue
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        while s < L - 3:
            x, z = a[0] + ux * s - uz * side * (p['w'] / 2 - 1.1), a[1] + uz * s + ux * side * (p['w'] / 2 - 1.1); c = cells(x, z, ux, uz)
            if np.hypot(corners[:, 0] - x, corners[:, 1] - z).min() > 9.5 and c and not WALK[c[1], c[0]].any() and bay(x, z, ux * face, uz * face, 2, clear=True): s += 6.4; n += 1
            else: s += 1.2
    if n: p['c'] = side
W['c'] = [int(round(v)) for x, z, a, k in out for v in (x * 10, z * 10, a % 360, k)]
raw = json.dumps(W, separators=(',', ':'), ensure_ascii=False).encode()
with open(DST, 'wb') as f: f.write(gzip.compress(raw, 9, mtime=0))
print(len(lots), 'lots,', nl, 'bays,', len(out) - nl, 'at the curb; lots with none:', sum(n == 0 for _, n in per), 'biggest', per[:8], '| areas now parking', sum(a['k'] == 'parking' for a in W['a']), '| oneway', sum('o' in p for p in W['p']), 'service', sum('v' in p for p in W['p']), '|', len(gzip.compress(raw, 9)) // 1024, 'KB')
