#!/usr/bin/env python3
"""Bake OSM + USGS elevation + LiDAR grids into data/*.gz.   python3 tools/build_world.py <rawdir>
rawdir holds core.json, outer.json (Overpass), dem1.npy (USGS 3DEP bare earth, ~1 m), dem_outer.tif, grids.npz (1 m LiDAR height above ground).
Local metres: +x east, +z south, origin = centre of '86 Field, y = 0 there."""
import sys, os, json, math, gzip, random
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from osm_helpers import signed_area, perimeter, simplify_line, simplify_ring, stitch, num, area_kind, building_height, ROAD_W, SKIP_BUILDING, ROOFS
RAW = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
LAT0, LON0 = 42.7303, -73.67986; KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110574
proj = lambda la, lo: ((lo - LON0) * KX, -(la - LAT0) * KZ)
X0, X1, Z0, Z1 = -1240, 1448, -800, 1248        # walkable core: the Hudson to Bryckwyck, Hoosick side to the far end of Prospect Park
PX0, PX1, PZ0, PZ1 = -472, 680, -288, 480       # campus patch: 1 m heights, finer ground paint (whole 128 m tiles)
GX, GZ, GW, GH = -1300, -930, 2800, 2220        # lidar grid (1 m)
OX, OZ, OW, OD, OS = -3600, -3000, 7200, 5760, 40  # far terrain

# ---- elevation
dem = np.load(f'{RAW}/dem1.npy').astype(float); demo = np.array(Image.open(f'{RAW}/dem_outer.tif')).astype(float)
def sample(D, W, N, dw, dn, x, z):
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); lo = LON0 + x / KX; la = LAT0 - z / KZ
    q = [np.atleast_1d((N - la) / dn * D.shape[0] - .5), np.atleast_1d((lo - W) / dw * D.shape[1] - .5)]
    return nd.map_coordinates(D, q, order=1, mode='nearest').reshape(x.shape)
ground_abs = lambda x, z: sample(dem, -73.6965, 42.7390, .036, .0205, x, z)
E0 = float(ground_abs(0, 0)); print('origin elevation', round(E0, 1))
ground = lambda x, z: ground_abs(x, z) - E0
CS = 2; dem = nd.gaussian_filter(dem, (.45, .6))
cx = np.arange(X0, X1 + 1, CS); cz = np.arange(Z0, Z1 + 1, CS); core = ground(*np.meshgrid(cx, cz))
px = np.arange(PX0, PX1 + 1); pz = np.arange(PZ0, PZ1 + 1); patch = ground(*np.meshgrid(px, pz))
ox = np.arange(OX, OX + OW + 1, OS); oz = np.arange(OZ, OZ + OD + 1, OS)
outer = sample(demo, -73.73, 42.764, .11, .064, *np.meshgrid(ox, oz)) - E0
outer = np.maximum(outer, -E0 - 1)

G = np.load(f'{RAW}/grids.npz'); top = G['top'].astype(float); multi = G['multi']
gx, gz = np.meshgrid(np.arange(GX, GX + GW) + .5, np.arange(GZ, GZ + GH) + .5); gnd1 = ground(gx, gz)

# ---- OSM
def load(f):
    d = json.load(open(f'{RAW}/{f}.json'))['elements']
    return ({e['id']: proj(e['lat'], e['lon']) for e in d if e['type'] == 'node'}, {e['id']: e for e in d if e['type'] == 'way'},
            [e for e in d if e['type'] == 'relation'], [e for e in d if e['type'] == 'node' and 'tags' in e])
def features(nodes, ways, rels):
    for i, w in ways.items():
        if 'tags' in w: yield f'w{i}', w['tags'], [[nodes[n] for n in w['nodes'] if n in nodes]], w['nodes'][0] == w['nodes'][-1]
    for r in rels:
        t = r.get('tags', {}); g = lambda roles: stitch([ways[m['ref']]['nodes'] for m in r['members'] if m['type'] == 'way' and m['role'] in roles and m['ref'] in ways])
        o, i = g(('outer', '')), g(('inner',))
        for k, ring in enumerate(o): yield f'r{r["id"]}' + (f'_{k}' if k else ''), t, [[nodes[n] for n in ring]] + ([[nodes[n] for n in q] for q in i] if k == 0 else []), True
def clean(rings, tol, amin):
    out = []
    for k, r in enumerate(rings):
        r = simplify_ring(r, tol); a = signed_area(r) if len(r) > 2 else 0
        if abs(a) < amin or abs(a) / perimeter(r) < .4:
            if k == 0: return []
            continue
        out.append(r[::-1] if (a > 0) != (k == 0) else r)
    return out
fl = lambda r, s=10: [int(round(v * s)) for p in r for v in p]     # decimetres
def mask(rings, pad=0):
    xs = [p[0] for p in rings[0]]; zs = [p[1] for p in rings[0]]
    a, b, c, d = [int(math.floor(v)) for v in (min(xs) - pad - 1, max(xs) + pad + 2, min(zs) - pad - 1, max(zs) + pad + 2)]
    a = max(a, GX); b = min(b, GX + GW); c = max(c, GZ); d = min(d, GZ + GH)
    if b - a < 2 or d - c < 2: return None
    im = Image.new('1', (b - a, d - c)); dr = ImageDraw.Draw(im)
    for k, r in enumerate(rings): dr.polygon([(x - a - .5, z - c - .5) for x, z in r], fill=int(k == 0))
    return np.array(im), slice(c - GZ, d - GZ), slice(a - GX, b - GX), a, c
def obb(r):
    best = None
    for i in range(len(r)):
        (ax, az), (bx, bz) = r[i], r[(i + 1) % len(r)]; L = math.hypot(bx - ax, bz - az)
        if L < 2: continue
        ux, uz = (bx - ax) / L, (bz - az) / L; s = [p[0] * ux + p[1] * uz for p in r]; t = [-p[0] * uz + p[1] * ux for p in r]
        A = (max(s) - min(s)) * (max(t) - min(t))
        if best is None or A < best[0]: best = (A, ux, uz, min(s), max(s), min(t), max(t))
    return best
def biggest_rect(M):
    H = np.zeros(M.shape[1], int); best = (0, 0, 0, 0, 0)
    for j in range(M.shape[0]):
        H = np.where(M[j], H + 1, 0); st = []
        for i in range(len(H) + 1):
            h = H[i] if i < len(H) else 0; s = i
            while st and st[-1][1] >= h:
                s, hh = st.pop()
                if hh * (i - s) > best[0]: best = (hh * (i - s), s, i, j - hh + 1, j + 1)
            st.append((s, h))
    return best

nodes, ways, rels, pnodes = load('core')
occupied = np.zeros((GH, GW), bool); B = []; A = []
for fid, t, rings, closed in features(nodes, ways, rels):
    if not closed or len(rings[0]) < 4: continue
    if 'building' in t and t['building'] not in SKIP_BUILDING | {'residential_area'}:
        rs = clean(rings, .5, 12)
        if not rs: continue
        mx = sum(p[0] for p in rs[0]) / len(rs[0]); mz = sum(p[1] for p in rs[0]) / len(rs[0])
        if not (X0 < mx < X1 and Z0 < mz < Z1): continue
        a = signed_area(rs[0]); m = mask(rs)
        pts = []
        for i, p in enumerate(rs[0]):
            q = rs[0][(i + 1) % len(rs[0])]; n = max(1, int(math.dist(p, q) / 3)); pts += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
        g = np.sort(ground(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))); base = float(np.median(g))
        b = {'i': fid, 'r': [fl(r) for r in rs], 'g': round(base, 2), 'lo': round(float(g[0]), 2), 'hi': round(float(g[-1]), 2)}
        h, src, roof = building_height(t, a), 'guess', ROOFS.get(t.get('roof:shape', ''))
        if m:
            M, sj, si, xa, zc = m; occupied[sj, si] |= M; E = nd.binary_erosion(M, iterations=2) if a > 150 else nd.binary_erosion(M)
            if E.sum() > 8:
                R = nd.median_filter(top[sj, si] + gnd1[sj, si], 3) - base; v = R[E]; p20, p50, p95 = np.percentile(v, [20, 50, 95])
                if p50 > 2.2:
                    src = 'lidar'; gy, gx_ = np.gradient(nd.gaussian_filter(R, 1)); sl = np.hypot(gx_, gy)[E]; pit = ((sl > .17) & (sl < 1.3)).mean()
                    if pit > .5 and a < 2600: edge = M & ~nd.binary_erosion(M, iterations=3) & nd.binary_erosion(M); e = float(np.percentile(R[edge], 35)) if edge.any() else p20; b['rh'] = round(float(max(p95 - e, .8)), 1); h = float(max(e, 2.4)) ; roof = roof or ('gabled' if a < 320 else 'hipped')
                    else:
                        roof = None; h = float(p50)
                        if a > 350:                         # measured setbacks / penthouses / wings: rectangles on the building's own axes
                            hist, ed = np.histogram(v, bins=np.arange(2, max(v.max(), 4) + 1, 1.)); cum = np.cumsum(hist) / len(v)
                            lv = float(ed[min(np.searchsorted(cum, .14), len(ed) - 2)]); h = float(np.median(v[(v > lv - .5) & (v < lv + 2.2)])) if ((v > lv - .5) & (v < lv + 2.2)).any() else h
                            A_, ux, uz, s0, s1, t0, t1 = obb(rs[0]); S, T = np.meshgrid(np.arange(s0 + .5, s1), np.arange(t0 + .5, t1)); xx, zz = S * ux - T * uz, S * uz + T * ux
                            ii, jj = np.clip((xx - xa).astype(int), 0, M.shape[1] - 1), np.clip((zz - zc).astype(int), 0, M.shape[0] - 1); RR, MM = R[jj, ii], M[jj, ii]; cur = np.where(MM, h, 99.); parts = []
                            for _ in range(6):
                                K = nd.binary_opening((RR > cur + 2.4) & MM, iterations=1); n, i0, i1, j0, j1 = biggest_rect(K)
                                if n < max(24, a * .012): break
                                hh = float(np.percentile(RR[j0:j1, i0:i1], 45)); cur[j0:j1, i0:i1] = np.maximum(cur[j0:j1, i0:i1], hh)
                                s, tt = s0 + (i0 + i1) / 2, t0 + (j0 + j1) / 2; parts.append([round(s * ux - tt * uz, 1), round(s * uz + tt * ux, 1), round(ux, 4), round(uz, 4), (i1 - i0) / 2, (j1 - j0) / 2, round(hh, 1)])
                            if parts: b['m'] = parts
        b['h'] = round(h, 1)
        if roof: b['roof'] = roof
        if t.get('building:levels'): b['lv'] = int(num(t['building:levels']) or 0)
        if t.get('name'): b['n'] = t['name']
        if t['building'] not in ('yes', 'university'): b['k'] = t['building']
        b['_s'] = src; B.append(b); continue
    k = area_kind(t)
    if k:
        rs = clean(rings, 1, 20)
        if rs: d = {'k': k, 'r': [fl(r) for r in rs]}; d.update({'n': t['name']} if t.get('name') else {}); A.append(d)

# ---- paths: keep junction nodes so students can walk the network
use = {}
hw = {i: w for i, w in ways.items() if 'highway' in w.get('tags', {}) and w['tags']['highway'] in ROAD_W and w['tags'].get('area') != 'yes'}
for w in hw.values():
    for n in w['nodes']: use[n] = use.get(n, 0) + 1
P, L = [], []
inb = lambda p, m=0: X0 - m < p[0] < X1 + m and Z0 - m < p[1] < Z1 + m
for w in hw.values():
    t = w['tags']; k = t['highway']; ids = [n for n in w['nodes'] if n in nodes]; line, seg = [], [nodes[ids[0]]]
    for j, n in enumerate(ids[1:], 1):
        seg.append(nodes[n])
        if use[n] > 1 or j == len(ids) - 1: s = simplify_line(seg, .4); line += s if not line else s[1:]; seg = [nodes[n]]
    if len(line) < 2 or not any(inb(p) for p in line): continue
    kind = 'steps' if k == 'steps' else 'road' if ROAD_W[k] >= 4.5 and k != 'pedestrian' else 'path'
    d = {'k': kind, 'w': 10.6 if t.get('name') == '15th Street' else round(num(t.get('width')) or ROAD_W[k], 1), 'p': fl(line)}
    if 'Approach' in (t.get('name') or '') and not t.get('width'):  # no width tag: use the gap between the mapped retaining walls
        mx = sum(d['p'][::2]) / len(d['p'][::2]) / 10
        d['w'] = 7.0 if -405 < mx < -370.5 else 3.2
    if t.get('layer') and t['layer'].lstrip('-').isdigit() and int(t['layer']) > 0: d['e'] = 1    # raised deck: modelled by hand, not painted on the ground
    if k == 'steps': d['s'] = int(num(t.get('step_count')) or 0)
    if t.get('bridge') == 'yes': d['b'] = 1
    if t.get('name'): d['n'] = t['name']
    if t.get('tunnel') and t['tunnel'] != 'no': d['t'] = 1
    P.append(d)
for w in ways.values():
    t = w.get('tags', {}); k = t.get('barrier')
    if k in ('wall', 'retaining_wall', 'fence', 'hedge'):
        l = simplify_line([nodes[n] for n in w['nodes'] if n in nodes], .4)
        if len(l) > 1 and any(inb(p) for p in l): L.append({'k': k, 'h': num(t.get('height')) or 0, 'p': fl(l)})

# ---- ground the survey smoothed over: [level, origin, axis, s0, s1, t0, t1] in a building's own frame (see src/campus.js); levels are survey metres
PADS = [(5.8, (-244.7, 63.8), (.9881, .1539), 30, 57, 29, 56.5), (2.72, (236.3, 2.5), (.983, .1836), -13.8, 2.2, 13, 42.5), (2.6, (236.3, 2.5), (.983, .1836), 2.2, 63, 9, 55), (1.6, (236.3, 2.5), (.983, .1836), 7.5, 43, 55, 73)]   # the Union: sunken plaza, and the podium (drawn as a building)
for pad in PADS:
    lv, po, pu, s0_, s1_, t0_, t1_ = pad; gx_, gz_ = np.meshgrid(px, pz); s_ = (gx_ - po[0]) * pu[0] + (gz_ - po[1]) * pu[1]; t_ = -(gx_ - po[0]) * pu[1] + (gz_ - po[1]) * pu[0]; patch[(s_ >= s0_) & (s_ <= s1_) & (t_ >= t0_) & (t_ <= t1_)] = lv
def quad_(o, u, s0, s1, t0, t1): return [int(round(v * 10)) for s, t in ((s0, t0), (s1, t0), (s1, t1), (s0, t1)) for v in (o[0] + u[0] * s - u[1] * t, o[1] + u[1] * s + u[0] * t)]
A.append({'k': 'paving', 'r': [quad_((-244.7, 63.8), (.9881, .1539), 34, 58.5, 29, 56.5)]})
A.append({'k': 'paving', 'r': [quad_((236.3, 2.5), (.983, .1836), -14, 2, 13, 42.5)]})
A.append({'k': 'paving', 'r': [quad_((-401.35, -38.75), (.98889, .14865), -4.4, .4, -9.2, 9.2)]}); A.append({'k': 'paving', 'r': [quad_((-401.35, -38.75), (.98889, .14865), 39.6, 43, -8.8, 8.8)]})   # the Approach: street forecourt and head
# ---- stairs: every mapped flight is cut into the ground as a straight ramp between its measured ends (the treads sit on it)
def burn(h, x0, z0, s, pts, w, ys):
    nz_, nx_ = h.shape
    for (a, b, ya, yb) in zip(pts, pts[1:], ys, ys[1:]):
        L = math.dist(a, b)
        if L < .2: continue
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; r = w / 2 + .5
        i0, i1 = int((min(a[0], b[0]) - r - x0) // s), int((max(a[0], b[0]) + r - x0) // s) + 2; j0, j1 = int((min(a[1], b[1]) - r - z0) // s), int((max(a[1], b[1]) + r - z0) // s) + 2
        for j in range(max(j0, 0), min(j1, nz_)):
            for i in range(max(i0, 0), min(i1, nx_)):
                dx, dz = x0 + i * s - a[0], z0 + j * s - a[1]; f = dx * ux + dz * uz; q = abs(-dx * uz + dz * ux)
                if q <= r and -.3 <= f <= L + .3: h[j, i] = ya + (yb - ya) * min(1, max(0, f / L))
for d in P:
    if d['k'] != 'steps' or d.get('e') or d.get('t'): continue
    pts = [(d['p'][i] / 10, d['p'][i + 1] / 10) for i in range(0, len(d['p']), 2)]; run = [0]
    for a, b in zip(pts, pts[1:]): run.append(run[-1] + math.dist(a, b))
    (ax, az), (bx, bz) = pts[0], pts[-1]; ea = math.dist(pts[0], pts[1]) or 1; eb = math.dist(pts[-1], pts[-2]) or 1    # ends measured 1 m beyond the flight, on the landing
    ya = float(ground(ax - (pts[1][0] - ax) / ea, az - (pts[1][1] - az) / ea)); yb = float(ground(bx - (pts[-2][0] - bx) / eb, bz - (pts[-2][1] - bz) / eb))
    ys = [ya + (yb - ya) * l / (run[-1] or 1) for l in run]; d['y'] = [round(v, 2) for v in ys]; d['rise'] = round(abs(yb - ya), 2)
    burn(patch, PX0, PZ0, 1, pts, d['w'], ys)
    if abs(yb - ya) > 1.2: burn(core, X0, Z0, CS, pts, d['w'], ys)
patch[0], patch[-1] = np.interp(px, cx, core[(PZ0 - Z0) // CS]), np.interp(px, cx, core[(PZ1 - Z0) // CS]); patch[:, 0], patch[:, -1] = np.interp(pz, cz, core[:, (PX0 - X0) // CS]), np.interp(pz, cz, core[:, (PX1 - X0) // CS])   # patch rim meets the 2 m grid exactly

# ---- the Approach is drawn as a structure (src/approach.js): cut its bed a little below the granite
AF = (-401.35, -38.75, .98889, .14865)
def ap_(x, z): return (x - AF[0]) * AF[2] + (z - AF[1]) * AF[3], -(x - AF[0]) * AF[3] + (z - AF[1]) * AF[2]
gx_, gz_ = np.meshgrid(px, pz); s_, t_ = ap_(gx_, gz_); t_ = np.abs(t_)
def lay(m, lv): patch[m] = np.minimum(patch[m], lv[m] if hasattr(lv, 'shape') else lv)
lay((s_ > -.4) & (s_ < 11.8) & (t_ < 9.6), np.where(s_ < 7, -44.6, -42.1)); lay((s_ >= 8.6) & (s_ < 30.6) & (t_ < 4.9), -42.7 + (s_ - 9) * (8.65 / 21.3)); lay((s_ >= 29.2) & (s_ < 34.6) & (t_ < 9.6), -33.6); lay((s_ >= 34) & (s_ < 40.4) & (t_ > 4) & (t_ < 9.6), -34. + (s_ - 34) * .62)
L[:] = [l for l in L if not all(-2 < ap_(l['p'][i] / 10, l['p'][i + 1] / 10)[0] < 41 and abs(ap_(l['p'][i] / 10, l['p'][i + 1] / 10)[1]) < 10 for i in range(0, len(l['p']), 2))]
# ---- paths kept clear of trunks: a canopy peak over a walk or road belongs to a tree standing beside it
SEG = {}
for d in P:
    if d.get('t') or d.get('e'): continue
    for i in range(0, len(d['p']) - 3, 2):
        s_ = [v / 10 for v in d['p'][i:i + 4]]; r_ = d['w'] / 2 + 1.1
        for gx in range(int((min(s_[0], s_[2]) - r_) // 16), int((max(s_[0], s_[2]) + r_) // 16) + 1):
            for gz in range(int((min(s_[1], s_[3]) - r_) // 16), int((max(s_[1], s_[3]) + r_) // 16) + 1): SEG.setdefault((gx, gz), []).append((*s_, r_))
def clear(x, z):
    for _ in range(3):
        moved = False
        for ax, az, bx, bz, r_ in SEG.get((int(x // 16), int(z // 16)), ()):
            ux, uz = bx - ax, bz - az; f = min(1, max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz + 1e-9))); px_, pz_ = ax + ux * f, az + uz * f; q = math.hypot(x - px_, z - pz_)
            if q < r_: nx_, nz_ = ((x - px_) / q, (z - pz_) / q) if q > .05 else (-uz / (math.hypot(ux, uz) or 1), ux / (math.hypot(ux, uz) or 1)); x, z = px_ + nx_ * (r_ + .1), pz_ + nz_ * (r_ + .1); moved = True
        if not moved: return x, z
    return None
# ---- trees from the canopy: local maxima that are not buildings
occ = nd.binary_dilation(occupied, iterations=2); C = np.where(occ, 0, top); C = np.where(C > 42, 0, C); sm = nd.gaussian_filter(nd.maximum_filter(C, 2), 1.3)
soft = nd.uniform_filter(multi, 5); pk = (sm == nd.maximum_filter(sm, 7)) & (sm > 3.2) & (soft > .08); jj, ii = np.nonzero(pk); T = []
for j, i in zip(jj, ii):
    x, z = GX + i + .5, GZ + j + .5
    q_ = clear(x, z) if inb((x, z)) and math.hypot(x + 125, z + 14) > 9 and math.hypot(x + 131.5, z + 23) > 6 and not (-6 < ap_(x, z)[0] < 42 and abs(ap_(x, z)[1]) < 11) else None   # the wind sculpture is not a tree
    if q_: T.append((*q_, float(np.max(C[max(0, j - 2):j + 3, max(0, i - 2):i + 3]))))
T = [t for t in T if t[2] > 4]
N = {'lamp': [], 'bench': [], 'art': []}
for n in pnodes:
    t = n['tags']; p = nodes[n['id']]
    if inb(p): 
        if t.get('highway') == 'street_lamp': N['lamp'].append(p)
        elif t.get('amenity') == 'bench': N['bench'].append(p)
        elif t.get('tourism') == 'artwork': N['art'].append(p)

# ---- surroundings: Troy, the river
n2, w2, r2, _ = load('outer'); FB, FW, FP, FR = [], [], [], []; rnd = random.Random(3)
for fid, t, rings, closed in features(n2, w2, r2):
    if 'highway' in t:
        l = simplify_line(rings[0], 3)
        if len(l) > 1 and not all(inb(p) for p in l): FR.append([int(ROAD_W.get(t['highway'], 6))] + fl(l, 1))
        continue
    if not closed: continue
    if 'building' in t:
        r = clean(rings[:1], 1.5, 60)
        if not r: continue
        mx, mz = r[0][0]
        if inb((mx, mz)): continue
        a = signed_area(r[0]); FB.append([round(building_height(t, a) * (.9 + rnd.random() * .3))] + fl(r[0], 1))
    elif t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
        r = clean(rings, 4, 400)
        if r: FW.append([fl(q, 1) for q in r])
    else:
        r = clean(rings[:1], 6, 500)
        if r: FP.append(fl(r[0], 1))
world = {'v': 1, 'lat': LAT0, 'lon': LON0, 'elev': round(E0, 1), 'core': [X0, Z0, CS, len(cx), len(cz)], 'patch': [PX0, PZ0, 1, len(px), len(pz)], 'outer': [OX, OZ, OS, len(ox), len(oz)],
         'b': B, 'a': A, 'p': P, 'l': L, 't': [int(round(v)) for x, z, h in T for v in (x * 10, z * 10, h * 10)], 'n': {k: fl(v) for k, v in N.items()},
         'fb': FB, 'fw': FW, 'fp': FP, 'fr': FR}
import collections; print('height source', collections.Counter(b['_s'] for b in B))
for b in B: b.pop('_s')
def put(name, raw):
    with open(f'{OUT}/{name}.gz', 'wb') as f: f.write(gzip.compress(raw, 9, mtime=0))
    print(name, len(raw) // 1024, 'KB ->', os.path.getsize(f'{OUT}/{name}.gz') // 1024, 'KB')
put('world.json', json.dumps(world, separators=(',', ':'), ensure_ascii=False).encode())
def pack(h): q = np.round(h * 50).astype(np.int32); d = np.diff(q, axis=1, prepend=0); d[:, 0] = np.diff(q[:, 0], prepend=0); return d.astype('<i2').tobytes()   # 2 cm steps, row deltas
put('height.bin', pack(core) + pack(patch) + pack(outer))
print(len(B), 'buildings', len(A), 'areas', len(P), 'paths', len(L), 'barriers', len(T), 'trees', {k: len(v) for k, v in N.items()}, '| far', len(FB), len(FW), len(FP), len(FR))
for b in B:
    if b.get('n') and ('RPI' in b['n'] or b.get('k') in ('dormitory',) or any(w in b['n'] for w in 'Empire Hall Building Lab Center Library Union Gym Computing Fowler EMPAC Field Pool'.split())) and abs(b['g']) < 90: print(b['i'], b['n'][:34], 'h', b['h'], b.get('roof', 'flat'), b.get('rh', ''), 'g', b['g'], [m[4:] for m in b.get('m', [])])
