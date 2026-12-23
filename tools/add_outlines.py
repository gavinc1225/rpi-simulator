#!/usr/bin/env python3
"""Add the buildings OpenStreetMap never drew: python3 -I tools/add_outlines.py <dir> [world.json.gz]   (after build_world.py, before build_houses.py)
<dir>/msb/troy.gz: Microsoft Global ML Building Footprints (ODbL), quadkey 030232311; <dir>/nys/parcels.json: NYS Tax Parcels Public (class and living area only);
<dir>/osm2/{dem1.npy,grids.npz}: USGS ground and LiDAR heights, as in build_world.py. Outlines on lots recorded as vacant are left out (mostly houses torn down since);
an outline over several homes is cut along the property lines. Safe to run again: what it added before is replaced."""
import sys, os, json, math, gzip, collections
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
RAW = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'world.json.gz')
LAT0, LON0 = 42.7303, -73.67986; KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110574; X0, X1, Z0, Z1 = -1240, 1448, -800, 1248; GX, GZ = -1300, -930
KEEP = {('53', 'Bank St')}                                             # recorded as vacant, but the 2024 aerial photo shows a building
NAMES = {('1728', 'Highland Ave'): ('Pi Kappa Alpha Fraternity', '#665043'), ('1730', 'Highland Ave'): ('Pi Kappa Alpha Fraternity', '#ccb48c')}   # told by the player who asked for it; 1728 is also on the chapter's own page
dem = nd.gaussian_filter(np.load(f'{RAW}/osm2/dem1.npy').astype(float), (.45, .6)); top = np.load(f'{RAW}/osm2/grids.npz')['top'].astype(float)
def gabs(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); return nd.map_coordinates(dem, [np.atleast_1d((42.7390 - LAT0 + z / KZ) / .0205 * dem.shape[0] - .5), np.atleast_1d((LON0 + x / KX + 73.6965) / .036 * dem.shape[1] - .5)], order=1, mode='nearest').reshape(x.shape)
E0 = float(gabs(np.array(0.), np.array(0.))); area = lambda r: .5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))
def inside(r, x, z):
    c = False
    for (ax, az), (bx, bz) in zip(r, r[1:] + r[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
def clip(r, cutter):                                                   # keep the part of r inside a convex outline
    s = 1 if area(cutter) > 0 else -1
    for (ax, az), (bx, bz) in zip(cutter, cutter[1:] + cutter[:1]):
        f = lambda p: s * ((bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax)); o = []
        for p, q in zip(r, r[1:] + r[:1]):
            u, v = f(p), f(q)
            if u >= 0: o.append(p)
            if (u >= 0) != (v >= 0): k = u / (u - v); o.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
        r = o
        if len(r) < 3: return []
    return r
def tidy(r):                                                           # drop corners closer than 0.6 m or on a straight line
    k = True
    while k and len(r) > 3:
        k = False
        for i in range(len(r)):
            a, b, c = r[i - 1], r[i], r[(i + 1) % len(r)]; L = math.dist(a, c)
            if math.dist(a, b) < .6 or L > 0 and abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < .25: r = r[:i] + r[i + 1:]; k = True; break
    return r
W = json.loads(gzip.open(OUT).read()); W['b'] = [b for b in W['b'] if not b['i'].startswith('ms')]; st = collections.Counter()
pc = []; grid = collections.defaultdict(list)
for f in json.load(open(f'{RAW}/nys/parcels.json')):
    g = f.get('geometry', {}).get('rings'); a = f['attributes']
    if not g: continue
    r = tidy([((lo - LON0) * KX, -(la - LAT0) * KZ) for lo, la in g[0][:-1]]); bb = (min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r)); i = len(pc)
    pc.append((r, bb, int(a.get('PROP_CLASS') or 0), float(a.get('SQFT_LIVING') or a.get('GFA') or 0), (str(a.get('LOC_ST_NBR') or '').strip(), (a.get('LOC_STREET') or '').strip()), abs(area(r))))
    for u in range(int(bb[0] // 40), int(bb[2] // 40) + 1):
        for v in range(int(bb[1] // 40), int(bb[3] // 40) + 1): grid[u, v].append(i)
hit = lambda x, z: min((i for i in grid[int(x // 40), int(z // 40)] if pc[i][1][0] <= x <= pc[i][1][2] and pc[i][1][1] <= z <= pc[i][1][3] and inside(pc[i][0], x, z)), key=lambda i: pc[i][5], default=None)
R = 2; MAP = Image.new('1', ((X1 - X0) * R, (Z1 - Z0) * R)); D = ImageDraw.Draw(MAP)
for b in W['b']: q = b['r'][0]; D.polygon([((q[i] / 10 - X0) * R, (q[i + 1] / 10 - Z0) * R) for i in range(0, len(q), 2)], fill=1)
MAP = np.array(MAP); new = []
for l in gzip.open(f'{RAW}/msb/troy.gz', 'rt'):
    i = l.find('[-73.6')
    if i < 0: continue
    f = json.loads(l); r = tidy([((lo - LON0) * KX, -(la - LAT0) * KZ) for lo, la in f['geometry']['coordinates'][0][:-1]]); A = abs(area(r)); xs = [p[0] for p in r]; zs = [p[1] for p in r]
    if A < 28 or min(xs) < X0 + 2 or max(xs) > X1 - 2 or min(zs) < Z0 + 2 or max(zs) > Z1 - 2: continue
    P = [(x + .5, z + .5) for x in range(int(min(xs)), int(max(xs)) + 1) for z in range(int(min(zs)), int(max(zs)) + 1) if inside(r, x + .5, z + .5)]
    if not P or sum(MAP[int((z - Z0) * R), int((x - X0) * R)] for x, z in P) > .12 * len(P): continue
    v = collections.Counter(hit(x, z) for x, z in P); v.pop(None, None); lot = pc[v.most_common(1)[0][0]] if v else None
    if lot and 300 <= lot[2] < 400 and lot[4] not in KEEP: st['on a vacant lot'] += 1; continue
    homes = [i for i, n in v.items() if n > .18 * len(P) and pc[i][3] > 0]; parts = [r]
    if len(homes) > 1:
        cut = [tidy(clip(r, pc[i][0])) for i in homes]; cut = [c for c in cut if len(c) > 2 and abs(area(c)) > 28]
        if len(cut) == len(homes) and .86 * A < sum(abs(area(c)) for c in cut) < 1.05 * A: parts = cut; st['cut along property lines'] += 1
    for q in parts: new.append((q, abs(area(q)), v and lot))
big = {}                                                               # the largest building on each lot is the house; small ones behind it are garages
for q, A, _ in new: i = hit(sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q)); big[i] = max(big.get(i, 0), A)
have = collections.defaultdict(float)
for b in W['b']: q = b['r'][0]; r = [(q[i] / 10, q[i + 1] / 10) for i in range(0, len(q), 2)]; i = hit(sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)); have[i] = max(have[i], abs(area(r)))
for q, A, _ in new:
    if area(q) < 0: q = q[::-1]                                        # same winding as build_world.py: the other way round, walls and eaves turn inside out
    cx, cz = sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q); lot = hit(cx, cz)
    pts = np.array([(a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4) for a, b in zip(q, q[1:] + q[:1]) for k in range(4)]); g = np.sort(gabs(pts[:, 0], pts[:, 1]) - E0); base = float(np.median(g))
    x0, z0 = int(min(p[0] for p in q)) - 2, int(min(p[1] for p in q)) - 2; w, h = int(max(p[0] for p in q)) + 3 - x0, int(max(p[1] for p in q)) + 3 - z0; im = Image.new('1', (w, h)); ImageDraw.Draw(im).polygon([(x - x0 - .5, z - z0 - .5) for x, z in q], fill=1); M = np.array(im)
    xx, zz = np.meshgrid(np.arange(w) + x0 + .5, np.arange(h) + z0 + .5); H = nd.median_filter(top[z0 - GZ:z0 - GZ + h, x0 - GX:x0 - GX + w] + gabs(xx, zz) - E0, 3) - base; E = nd.binary_erosion(M, iterations=2 if A > 150 else 1); small = A < 62 and (big.get(lot, 0) > A * 1.4 or have[lot] > A * 1.4)
    b = {'i': f'ms{round(cx * 10)}_{round(cz * 10)}', 'r': [[int(round(v * 10)) for p in q for v in p]], 'g': round(base, 2), 'lo': round(float(g[0]), 2), 'hi': round(float(g[-1]), 2)}; h_, roof = (3. if small else 6.5), 'gabled'
    if E.sum() > 8:
        v = H[E]; p20, p50, p95 = np.percentile(v, [20, 50, 95])
        if p50 > 2.2:
            gy, gx = np.gradient(nd.gaussian_filter(H, 1)); sl = np.hypot(gx, gy)[E]; pit = ((sl > .17) & (sl < 1.3)).mean(); st['measured'] += 1
            if pit > .5 and A < 2600: edge = M & ~nd.binary_erosion(M, iterations=3) & nd.binary_erosion(M); e = float(np.percentile(H[edge], 35)) if edge.any() else p20; b['rh'] = round(float(min(max(p95 - e, .8), 6)), 1); h_ = float(max(e, 2.4)); roof = 'gabled' if A < 320 else 'hipped'
            else: roof = None; h_ = float(p50)
        elif lot is not None and pc[lot][3] == 0: st['nothing standing there'] += 1; continue
    b['h'] = round(min(h_, 5 if small else 24), 1)
    if roof: b['roof'] = roof
    if small: b['k'] = 'garage'; st['garages'] += 1
    if lot is not None and pc[lot][4] in NAMES and not small: b['n'], b['wc'] = NAMES[pc[lot][4]]
    W['b'].append(b); st['added'] += 1
gzip.open(OUT, 'wb', 9).write(json.dumps(W, separators=(',', ':')).encode()); print(dict(st), 'buildings', len(W['b']), os.path.getsize(OUT) // 1024, 'KB')
