"""Writes src/gait.js: walking, jogging and sprinting measured from real people. Source: CMU Graphics Lab Motion Capture Database
(mocap.cs.cmu.edu, funded by NSF EIA-0196217), free for any use, read from the BVH mirror github.com/una-dinosauria/cmu-mocap.
Rebuild: python3 tools/build_gait.py [folder to keep the downloaded clips in]   (needs numpy)
Note: the mirror says 120 frames a second for every clip, but subjects 141 and 143 were recorded at 60 (their hips fall at 5 g
otherwise), so their "sprints" are jogs. The sprint here is 104_48 (4.2 m/s), the fastest genuine run that holds a full cycle."""
import os, sys, tempfile, urllib.request, numpy as np
URL = 'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/%03d/%02d_%02d.bvh'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'gait.js')
# (subject, trial), then the least lean of the whole body in degrees
CLIPS = [((35, 1), 3), ((9, 1), 14), ((104, 48), 20)]
# the sprinter throws hips and shoulders about far more than a relaxed game wants
CALM = {(104, 48): dict(hy=.6, hz=.4, cy=.6, cz=.4, az=.75)}
LEG, N, H5 = .828, 48, 5   # thigh + shin of the player's figure, phases per cycle, harmonics
KEYS = 'hx hy hz cx cy cz nx ny nz ax ay az el ff fh fa up sw'.split()

def load(a, b, cache):
    p = os.path.join(cache, '%02d_%02d.bvh' % (a, b))
    if not os.path.exists(p):
        r = urllib.request.urlopen(urllib.request.Request(URL % (a, a, b), headers={'User-Agent': 'campus-toolkit/1.0'}), timeout=60).read()
        open(p, 'wb').write(r)
    return open(p, encoding='latin1').read()

def parse(t):
    L = t.splitlines(); names, par, off, ch, i, cur = [], [], [], [], 0, -1
    while 'MOTION' not in L[i]:
        w = L[i].split()
        if w and w[0] in ('ROOT', 'JOINT', 'End'): names.append(w[1] if w[0] != 'End' else names[cur] + '_end'); par.append(cur); cur = len(names) - 1; off.append(None); ch.append([])
        elif w and w[0] == 'OFFSET': off[cur] = [float(v) for v in w[1:4]]
        elif w and w[0] == 'CHANNELS': ch[cur] = w[2:]
        elif w and w[0] == '}': cur = par[cur]
        i += 1
    n, ft = int(L[i + 1].split()[1]), float(L[i + 2].split()[2]); D = np.array([[float(v) for v in l.split()] for l in L[i + 3:i + 3 + n] if l.strip()])
    return names, par, np.array(off), ch, ft, D

def rot(ax, a):
    c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a)
    return np.stack({'X': [o, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, o, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, o]}[ax], -1).reshape(-1, 3, 3)

def fk(P):   # every joint's position (frames, 3) and world rotation; +y is up
    names, par, off, ch, ft, D = P; F = len(D); k = 0; R, X = [], []
    for j in range(len(names)):
        T = np.tile(off[j], (F, 1)); Q = np.tile(np.eye(3), (F, 1, 1))
        for c in ch[j]:
            v = D[:, k]; k += 1
            if 'position' in c: T[:, 'XYZ'.index(c[0])] = v if par[j] < 0 else T[:, 'XYZ'.index(c[0])] + v
            else: Q = Q @ rot(c[0], np.radians(v))
        if par[j] < 0: R.append(Q); X.append(T)
        else: R.append(R[par[j]] @ Q); X.append(X[par[j]] + np.einsum('fij,fj->fi', R[par[j]], T))
    return dict(zip(names, X)), dict(zip(names, R)), ft

unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def basis(x, up):   # columns: right, up, back
    x = unit(x); y = unit(up - x * np.sum(up * x, -1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)
def euler(m):   # three.js 'YXZ'
    return np.arcsin(np.clip(-m[:, 1, 2], -1, 1)), np.arctan2(m[:, 0, 2], m[:, 2, 2]), np.arctan2(m[:, 1, 0], m[:, 1, 1])

def runs(c, gap=4, least=8):   # stretches of True, small holes filled
    out, i = [], 0
    while i < len(c):
        if c[i]:
            j = i
            while j < len(c) and c[j]: j += 1
            if out and i - out[-1][1] <= gap: out[-1][1] = j
            else: out.append([i, j])
            i = j
        else: i += 1
    return [r for r in out if r[1] - r[0] >= least]

def clip(ab, least_lean, cache):
    X, R, ft = fk(parse(load(*ab, cache)))
    s = LEG / (np.linalg.norm(X['LeftUpLeg'] - X['LeftLeg'], axis=1).mean() + np.linalg.norm(X['LeftLeg'] - X['LeftFoot'], axis=1).mean())
    d = X['Hips'][-1] - X['Hips'][0]; th = np.arctan2(d[0], d[2]) + np.pi; turn = rot('Y', np.array([-th]))[0]   # travel becomes -z
    X = {k: v @ turn.T * s for k, v in X.items()}; F = len(X['Hips']); hips = X['Hips']; t = np.arange(F)
    speed = np.linalg.norm((hips[-1] - hips[0])[[0, 2]]) / ((F - 1) * ft)
    contacts, rest = {}, {}
    for side in ('Left', 'Right'):
        a, toe = X[side + 'Foot'], X[side + 'ToeBase']; low = np.minimum(a[:, 1] - np.percentile(a[:, 1], 2), toe[:, 1] - np.percentile(toe[:, 1], 2))
        v = np.linalg.norm(np.gradient(toe[:, [0, 2]], axis=0), axis=1) / ft
        contacts[side] = runs((low < .07) & (v < max(.5 * speed, .5)))
        d = toe - a; pitch = np.arctan2(d[:, 1], -d[:, 2]); flat = (a[:, 1] < np.percentile(a[:, 1], 25)) & (toe[:, 1] < np.percentile(toe[:, 1], 25))
        rest[side] = (np.median(a[flat, 1]), np.median(pitch[flat]))
    # the most even cycle: any start and length, scored by how alike the body and its motion are at both ends
    rel = np.concatenate([X[k] - hips for k in ('LeftFoot', 'RightFoot', 'LeftHand', 'RightHand', 'LeftLeg', 'RightLeg')], 1); vel = np.gradient(rel, axis=0)
    gap = lambda P: np.linalg.norm(rel[P:] - rel[:-P], axis=1) + 8 * np.linalg.norm(vel[P:] - vel[:-P], axis=1)
    P = min(range(60, min(150, F - 4)), key=lambda P: gap(P).min()); a = int(np.argmin(gap(P))); b = a + P
    # phase 0 is where the left foot lands (the right one half a cycle away)
    land = [(r[0] - a) / P - o for side, o in (('Left', 0), ('Right', .5)) for r in contacts[side] if r[0] > 1]
    p0 = np.angle(np.mean(np.exp(2j * np.pi * np.array(land)))) / (2 * np.pi)
    duty = np.mean([(r[1] - r[0]) / P for c in contacts.values() for r in c if r[0] > 1 and r[1] < F - 1])
    stride = np.linalg.norm((hips[b] - hips[a])[[0, 2]])
    # per frame, in the player's convention
    trunk = X['Neck'] - hips; lean = np.mean(np.arctan2(-trunk[a:b, 2], trunk[a:b, 1]))
    H = basis(X['RightUpLeg'] - X['LeftUpLeg'], X['Spine'] - hips); C = basis(X['RightArm'] - X['LeftArm'], trunk)
    flip = np.diag([-1., 1, -1]); head = flip @ (np.swapaxes(R['Spine1'], 1, 2) @ R['Head']) @ flip   # rest pose faces +z
    ch = {}
    ch['hx'], ch['hy'], ch['hz'] = euler(H); ch['cx'], ch['cy'], ch['cz'] = euler(np.swapaxes(H, 1, 2) @ C); ch['nx'], ch['ny'], ch['nz'] = euler(head)
    ch['up'] = hips[:, 1]; k = np.polyfit(t[a:b + 1], hips[a:b + 1, 0], 1); ch['sw'] = hips[:, 0] - np.polyval(k, t)
    side = {}
    for name, m in (('Left', 1.), ('Right', -1.)):   # the right side mirrored, so both read as a left side
        flipx = np.array([m, 1, 1])
        loc = lambda j: np.einsum('fji,fj->fi', C, X[name + j] - X[name + 'Arm']) * flipx
        el, wr = loc('ForeArm'), loc('Hand'); y = -unit(el); fore = wr - el
        z = -(fore - y * np.sum(fore * y, -1, keepdims=True)) + np.array([0, 0, .02]); z = unit(z - y * np.sum(z * y, -1, keepdims=True))
        o = {}; o['ax'], o['ay'], o['az'] = euler(np.stack([np.cross(y, z), y, z], -1))
        o['el'] = np.arccos(np.clip(np.sum(unit(el) * unit(fore), -1), -1, 1))
        an, toe, hip = X[name + 'Foot'], X[name + 'ToeBase'], X[name + 'UpLeg']; d = toe - an; h0, a0 = rest[name]
        o['ff'] = -(an[:, 2] - hip[:, 2]); o['fh'] = an[:, 1] - h0 + .085
        o['fa'] = (np.arctan2(d[:, 1], -d[:, 2]) - a0 + 4.2) % (2 * np.pi) - 4.2
        side[name] = o
    def cycle(v):   # N phases, the last 12% of the cut faded so that it loops
        ph = (np.arange(N) / N + p0) % 1; at = a + ph * P; out = np.interp(at, t, v); w = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
        if a >= .12 * P: k = w((ph - .88) / .12); return out * (1 - k) + np.interp(at - P, t, v) * k
        k = w(1 - ph / .12); return out * (1 - k) + np.interp(at + P, t, v) * k
    cur = {}; half = N // 2
    for key, v in ch.items():
        v = cycle(v); m = -1 if key in ('hy', 'hz', 'cy', 'cz', 'ny', 'nz', 'sw') else 1
        cur[key] = (v + m * np.roll(v, -half)) / 2
    for key in side['Left']: cur[key] = (cycle(side['Left'][key]) + np.roll(cycle(side['Right'][key]), -half)) / 2
    for key in ('hx', 'cx', 'nx', 'up'): cur[key] -= cur[key].mean()   # the steady lean is its own number; the gaze stays level
    for key in ('nx', 'ny', 'nz'): cur[key] *= .5
    least = max(lean, np.radians(least_lean)); cur['ax'] += least - lean   # where the body is tipped further than captured, the arms still swing about the same line
    for key, k in CALM.get(ab, {}).items(): cur[key] *= k
    ph = np.arange(N) / N; A = np.stack([np.ones(N)] + [f(2 * np.pi * k * ph) for k in range(1, H5 + 1) for f in (np.cos, np.sin)], 1)
    fit = {k: np.linalg.lstsq(A, cur[k], rcond=None)[0] for k in KEYS}
    ff = cur['ff']; land, off = ff[0], np.interp(duty * N, np.arange(N + 1), np.r_[ff, ff[0]])
    info = dict(L=stride, duty=duty, ahead=land / (land - off), lean=least)
    print('%02d_%02d' % ab, 'speed %.2f m/s, cycle %.3f s, L %.2f, duty %.2f, ahead %.2f, lean %.1f deg (captured %.1f), elbow %.0f-%.0f, bob %.3f, frames %d-%d' % (
        speed, P * ft, stride, duty, info['ahead'], np.degrees(info['lean']), np.degrees(lean), np.degrees(cur['el'].min()), np.degrees(cur['el'].max()), np.ptp(cur['up']), a, b))
    return info, fit

def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); os.makedirs(cache, exist_ok=True)
    num = lambda v: ('%.4f' % v).rstrip('0').rstrip('.').replace('0.', '.', 1) if abs(v) >= .00005 else '0'
    rows = []
    for ab, least in CLIPS:
        info, fit = clip(ab, least, cache)
        rows.append('  { ' + ', '.join('%s: %s' % (k, num(v)) for k, v in info.items()) + ', curves: {\n' + ''.join('    %s: [%s],\n' % (k, ', '.join(num(v) for v in fit[k])) for k in KEYS) + '  } },\n')
    open(OUT, 'w', newline='\n').write('''// gait.js: one step cycle each of walking, jogging and sprinting, taken from real people: CMU Graphics Lab Motion Capture Database
// (mocap.cs.cmu.edu, clips %s). Made by tools/build_gait.py, do not edit by hand.
// L metres per cycle, duty share of it a foot is down, ahead share of that stretch in front of the hip, lean of the body (rad).
// Curves are a mean and 5 harmonics over the cycle (phase 0: the left foot lands). Angles as in anim.js, left side only for limbs:
// h hips, c chest, n head, a upper arm, el elbow bend, ff/fh ankle ahead of its hip / above ground, fa sole pitch, up hip height, sw sideways.
export const CLIPS = [
%s];
export function at(c, ph) { let v = c[0]; for (let k = 1; k < c.length; k += 2) { const q = (k + 1) * Math.PI * ph; v += c[k] * Math.cos(q) + c[k + 1] * Math.sin(q); } return v; }
''' % (', '.join('%02d_%02d' % ab for ab, _ in CLIPS), ''.join(rows)))

if __name__ == '__main__': main()
