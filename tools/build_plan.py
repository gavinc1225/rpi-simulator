#!/usr/bin/env python3
"""build_plan.py: draw img/plan.svg, the red blueprint on the title screen, from data/world.json.gz and data/height.bin.gz.
Buildings, walks and roads are the mapped ones; the thin lines are the hill's contours. One unit is one metre, north is up.
Run it from the project folder after the data changes."""
import gzip, json, struct
X0, Z0, X1, Z1 = -560, -400, 640, 400
W = json.load(gzip.open('data/world.json.gz')); raw = gzip.open('data/height.bin.gz').read()
pts = lambda r: [(r[i] / 10, r[i + 1] / 10) for i in range(0, len(r), 2)]
hit = lambda p, m=0: any(X0 - m < x < X1 + m and Z0 - m < z < Z1 + m for x, z in p)
area = lambda p: abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2
f = lambda v: ('%.1f' % v).rstrip('0').rstrip('.') or '0'
def path(p, close=True):
    out, (a, b) = 'M%s %s' % (f(p[0][0]), f(p[0][1])), p[0]
    a, b = round(a, 1), round(b, 1)
    for x, z in p[1:]:
        x, z = round(x, 1), round(z, 1); out += 'l%s %s' % (f(x - a), f(z - b)); a, b = x, z
    return out + ('z' if close else '')
def thin(p, tol):  # drop points that hardly bend the line
    if len(p) < 3: return p
    (ax, az), (bx, bz) = p[0], p[-1]; L = ((bx - ax) ** 2 + (bz - az) ** 2) ** .5
    d = [abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / L if L else ((x - ax) ** 2 + (z - az) ** 2) ** .5 for x, z in p]
    k = max(range(len(p)), key=d.__getitem__); return [p[0], p[-1]] if d[k] < tol else thin(p[:k + 1], tol)[:-1] + thin(p[k:], tol)

def heights():  # the 2 m core grid, stored as differences along each row (see heights() in src/ground.js)
    x0, z0, s, nx, nz = W['core']; d = struct.unpack('<%dh' % (nx * nz), raw[:nx * nz * 2]); g, first, k = [], 0, 0
    for j in range(nz):
        first += d[k]; v = first; row = [v / 50]; k += 1
        for i in range(1, nx): v += d[k]; k += 1; row.append(v / 50)
        g.append(row)
    return x0, z0, s, g
def contours(step=5, every=5):
    x0, z0, s, g = heights(); c = s * every; box = lambda j, i: sum(g[min(len(g) - 1, max(0, j * every + a))][min(len(g[0]) - 1, max(0, i * every + b))] for a in (-3, 0, 3) for b in (-3, 0, 3)) / 9
    NJ, NI = (len(g) - 1) // every, (len(g[0]) - 1) // every; h = [[box(j, i) for i in range(NI + 1)] for j in range(NJ + 1)]; lo, hi = min(map(min, h)), max(map(max, h)); out = []
    for n in range(int(lo // step) + 1, int(hi // step) + 1):
        L = n * step + .013; seg = {}
        for j in range(NJ):
            for i in range(NI):
                q = [h[j][i], h[j][i + 1], h[j + 1][i + 1], h[j + 1][i]]; e = []
                for a, (ja, ia, jb, ib) in enumerate([(j, i, j, i + 1), (j, i + 1, j + 1, i + 1), (j + 1, i + 1, j + 1, i), (j + 1, i, j, i)]):
                    u, v = q[a], q[(a + 1) % 4]
                    if (u < L) != (v < L): t = (L - u) / (v - u); e.append((round(x0 + c * (ia + (ib - ia) * t), 2), round(z0 + c * (ja + (jb - ja) * t), 2)))
                for a in range(0, len(e) - 1, 2): seg.setdefault(e[a], []).append(e[a + 1]); seg.setdefault(e[a + 1], []).append(e[a])
        while seg:  # join the pieces, open lines first
            p = next((k for k in seg if len(seg[k]) == 1), None) or next(iter(seg)); line = [p]
            while p in seg:
                q = seg[p].pop(); 
                if not seg[p]: del seg[p]
                seg[q].remove(p)
                if not seg[q]: del seg[q]
                line.append(q); p = q
            if sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(line, line[1:])) > 160: out.append(thin(line, 1.3))
    return out
def crop(p, x0=-548, z0=-420, x1=700, z1=470):  # the parts of a street inside the sheet, cut clean at its edge
    out, cur = [], []
    for a, b in zip(p, p[1:]):
        t0, t1, dx, dz = 0, 1, b[0] - a[0], b[1] - a[1]
        for q, r in ((-dx, a[0] - x0), (dx, x1 - a[0]), (-dz, a[1] - z0), (dz, z1 - a[1])):
            if q < 0: t0 = max(t0, r / q)
            elif q > 0: t1 = min(t1, r / q)
            elif r < 0: t1 = -1
        if t0 >= t1: cur = []; continue
        u, v = (a[0] + dx * t0, a[1] + dz * t0), (a[0] + dx * t1, a[1] + dz * t1)
        if not cur or t0 > 0: cur = [u]; out.append(cur)
        cur.append(v)
        if t1 < 1: cur = []
    return out
NAMES = {'Amos Eaton Hall': 'eaton', 'J Erik Jonsson Engineering Center': 'jec', 'Greene Building': 'greene', 'Voorhees Computing Center': 'vcc'}
def inside(x, z, r): 
    c = False
    for (a, b), (d, e) in zip(r, r[1:] + r[:1]):
        if (b > z) != (e > z) and x < (d - a) * (z - b) / (e - b) + a: c = not c
    return c
if __name__ == '__main__':
    campus = [pts(a['r'][0]) for a in W['a'] if a['k'] == 'campus' and 'Rensselaer' in a.get('n', '')]; on = lambda p: -548 < p[0] < 630 and -400 < p[1] < 470 and any(inside(*p, r) for r in campus)
    mid = lambda p: (sum(x for x, _ in p) / len(p), sum(z for _, z in p) / len(p))
    b, call, road, walk = [], {}, [], []
    for B in W['b']:
        rs = [pts(r) for r in B['r']] if isinstance(B['r'][0], list) else [pts(B['r'])]
        if not on(mid(rs[0])) or area(rs[0]) < 60: continue
        d = ''.join(path(thin(r + r[:1], .35)[:-1]) for r in rs if area(r) > 20); b.append(d)
        if B.get('n') in NAMES: call[NAMES[B['n']]] = (d, mid(rs[0]))
    for P in W['p']:
        p = pts(P['p']); 
        if P['k'] == 'road' and P.get('n') and P['w'] >= 6 and hit(p, 700): road += [path(thin(q, .8), False) for q in crop(p)]
        elif P['k'] != 'road' and on(mid(p)) and sum(((u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2) ** .5 for u, v in zip(p, p[1:])) > 14: walk.append(path(thin(p, .6), False))
    field = [path(thin(pts(a['r'][0]), .5)) for a in W['a'] if a['k'] == 'pitch' and on(mid(pts(a['r'][0])))]
    ax, az, ux, uz = -401.35, -38.75, .98889, .14865; at = lambda s, t: (ax + ux * s - uz * t, az + uz * s + ux * t)  # the Approach (src/approach.js)
    call['approach'] = (path([at(0, -9), at(43, -9), at(43, 9), at(0, 9)]) + ''.join(path([at(s, -9), at(s, 9)], False) for s in range(3, 43, 4)), at(21, 0))
    C = contours(); g = lambda i, d: '<path id="%s" d="%s"/>' % (i, d)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%d %d %d %d">' % (X0, Z0, X1 - X0, Z1 - Z0) + g('p-hill', ''.join(path(c, False) for c in C)) + '<g id="p-ink">' + g('p-road', ''.join(road)) + g('p-walk', ''.join(walk)) + g('p-field', ''.join(field)) + g('p-bld', ''.join(b)) + ''.join(g('c-' + k, v[0]) for k, v in call.items()) + '</g></svg>'
    open('img/plan.svg', 'w').write(svg); print(len(b), 'buildings', len(road), 'roads', len(walk), 'walks', len(C), 'contours', len(svg) // 1000, 'KB', len(gzip.compress(svg.encode())) // 1000, 'KB zipped', {k: (round(v[1][0]), round(v[1][1])) for k, v in call.items()})
