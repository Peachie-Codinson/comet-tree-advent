"""A heart cut like a gemstone, 24 flat faces, one per day. Run once; writes heart.json.

The cut (from the sketch):
  - The base (girdle) is a flat 10-sided heart. Each half has two parts: the arch, in 3 edges from the cleft to where
    the lobe turns, and the curve down to the point, in 2 edges.
  - On each side (front and back) sits a smaller heart, joined corner to corner to the base, so every base edge carries
    one four-sided face: 10 per side.
  - The smaller heart is split down the line of symmetry into two halves, and that middle line stands slightly proud of
    the rest, so the face reads as convex: 2 six-sided faces per side.
  - 12 faces per side, 24 in all.

Keeping every face exactly flat: each side's small heart is where the rays from one point in front of the heart (P)
through the base corners meet two gently tilted planes, one per half, that meet along the middle line. A base edge, the
matching small-heart edge and P then lie in one plane, so every four-sided face is flat; each half of the small heart
lies in its tilted plane, so it is flat too. By symmetry both halves meet the middle line at the same two points.

    python make_heart_gem.py
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import minimize

OUT = Path(__file__).resolve().parent.parent / 'src' / 'scene' / 'heart' / 'heart.json'
DEPTH = 0.4
# The arch's corners (where along the heart curve), kept from the version whose arch read best. Only the lower curve's
# corner and the smaller heart's size are tuned.
ARCH = (0.861, 1.272, 1.693)
RIDGE = 0.17
BULGE = 0.11  # how far the curve's middle corner stands out from the straight line, as a share of that line


def curve(t):
    """The classic heart curve, about 2 units wide."""
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    return np.stack([x, y], -1) / 16


def build(params):
    """Base corners, the front's small heart, and the back's (mirrored)."""
    a1, a2, j = ARCH
    c1 = float(np.clip(params[0], j + 0.1, np.pi - 0.1))
    scale = float(np.clip(params[1], 0.4, 0.58))  # size of the small heart
    # Fixed to the sketch, not left to the optimizer (which trades them away for even areas): how far the small heart
    # stands from the base, and how far its middle line stands proud of its edges.
    depth, ridge = DEPTH, RIDGE
    # Right half, cleft to point: cleft, two arch corners, the turn, one curve corner, point. Left half mirrors it.
    tr = np.array([0, a1, a2, j, c1, np.pi])
    t = np.concatenate([tr, 2 * np.pi - tr[-2:0:-1]])  # 10 corners, clockwise seen from the front
    B = np.column_stack([curve(t), np.zeros(10)])
    # The classic curve runs almost straight (even a little hollow) from the lobe's turn to the point, so a corner on it
    # makes the two curve edges look like one. Push that corner out so the curve visibly bends.
    for i, turn in ((4, 3), (6, 7)):
        u = B[5] - B[turn]
        n = np.array([u[1], -u[0], 0]) / np.linalg.norm(u)
        n *= np.sign(n[0] * B[i, 0])  # away from the middle
        foot = B[turn] + (B[i] - B[turn]) @ u / (u @ u) * u  # the corner's foot on the straight line
        B[i] = foot + n * BULGE * np.linalg.norm(u)
    halfw = B[:, 0].max()
    cy = (B[:, 1].max() + B[:, 1].min()) / 2  # the small heart sits centred in the base, as sketched
    sides = {}
    for name, sgn in (('f', 1), ('b', -1)):
        # P sits on the axis in front; a ray from P through each base corner meets the tilted plane of its half,
        # z = depth + ridge - k|x|, at the small heart. P's distance sets the small heart's size.
        D = depth / (1 - scale)
        P = np.array([0, cy, sgn * D])
        k = ridge / (scale * halfw)
        S = []
        for b in B:
            # Point on the ray: P + s (b - P). Solve its z against the plane of b's half.
            d = b - P
            # z(s) = sgn*D + s*(d_z);  plane: sgn*z = depth + ridge - k*|x(s)|, x(s) = s*b_x
            # => D + s*sgn*d_z = depth + ridge - k*s*|b_x|  => s = (depth + ridge - D) / (sgn*d_z + k*|b_x|)
            s = (depth + ridge - D) / (sgn * d[2] + k * abs(b[0]))
            S.append(P + s * d)
        sides[name] = np.array(S)
    return B, sides, cy


def faces_of(B, S):
    """For one side: 10 base-to-small quads, then the small heart's right and left halves."""
    quads = [(B[i], B[(i + 1) % 10], S[(i + 1) % 10], S[i]) for i in range(10)]
    right = tuple(S[i] for i in range(0, 6))  # cleft .. point
    left = tuple(S[i] for i in [5, 6, 7, 8, 9, 0])  # point .. cleft
    return quads, right, left


def poly_area(P):
    P = np.asarray(P, float)
    c = P.mean(0)
    return np.linalg.norm(sum(np.cross(P[i] - c, P[(i + 1) % len(P)] - c) for i in range(len(P)))) / 2


def cost(params):
    B, sides, _ = build(params)
    quads, right, left = faces_of(B, sides['f'])
    A = np.array([poly_area(q) for q in quads] + [poly_area(right), poly_area(left)])
    e = np.linalg.norm(np.roll(B, -1, 0) - B, axis=1)
    # Each half of the small heart must stay convex: every turn the same way, with a margin.
    H = np.array(right)[:, :2]
    turns = [(lambda u, v: u[0] * v[1] - u[1] * v[0])(H[i] - H[i - 1], H[(i + 1) % 6] - H[i]) for i in range(6)]
    bend = np.sum(np.maximum(0, np.array(turns) + 0.01) ** 2) * 1e3
    # Even areas, as far as the cut allows; base edges not too short; the small heart near half size, as sketched.
    return np.sum((A / A.mean() - 1) ** 2) + 0.3 * np.sum(np.maximum(0, 0.5 * e.mean() - e) ** 2) + 2 * (params[1] - 0.47) ** 2 + bend


def check_flat(P):
    P = np.asarray(P, float)
    c = P.mean(0)
    _, _, vt = np.linalg.svd(P - c)
    return np.abs((P - c) @ vt[2]).max()


def check_convex(P, n):
    P = np.asarray(P, float)
    return all(np.cross(P[i] - P[i - 1], P[(i + 1) % len(P)] - P[i]) @ n > 0 for i in range(len(P)))


def main():
    x0 = np.array([2.3, 0.5])
    best = None
    for jtr in range(12):
        start = x0 + np.random.default_rng(jtr).normal(0, 0.05, 2) * (jtr > 0)
        r = minimize(cost, start, method='Nelder-Mead', options={'maxiter': 20000, 'xatol': 1e-8, 'fatol': 1e-13})
        if best is None or r.fun < best.fun:
            best = r
    B, sides, cy = build(best.x)
    mid = np.array([0, cy, 0])

    def oriented(P):
        """Wind counter-clockwise from outside; return the polygon and its outward normal."""
        P = [np.asarray(p, float) for p in P]
        c = np.mean(P, 0)
        n = sum(np.cross(P[i] - c, P[(i + 1) % len(P)] - c) for i in range(len(P)))
        n /= np.linalg.norm(n)
        if n @ (c - mid) < 0:
            P, n = P[::-1], -n
        return P, n

    named = {}
    for side in ('f', 'b'):
        quads, right, left = faces_of(B, sides[side])
        named[side] = dict(quads=quads, right=right, left=left)
    f, b = named['f'], named['b']
    # Day order: the front's small heart (left half, right half), down the right ring from the cleft to the point,
    # up the left ring to the cleft; over the edge to the back, down its left ring, up its right ring, and the back's
    # small heart last (right half, left half). Each day shares an edge with the next.
    order = ([f['left'], f['right']] + f['quads'][0:5] + f['quads'][5:10]
             + b['quads'][9:4:-1] + b['quads'][4::-1] + [b['right'], b['left']])
    days = []
    for day, P in enumerate(order, 1):
        P, n = oriented(P)
        assert check_flat(P) < 1e-9, (day, check_flat(P))
        assert check_convex(P, n), day
        days.append(dict(day=day, side='f' if day <= 12 else 'b', polygon=[np.round(p, 6).tolist() for p in P],
                         normal=np.round(n, 6).tolist(), centroid=np.round(np.mean(P, 0), 6).tolist()))
    for x, y in zip(days, days[1:]):
        shared = sum(any(np.allclose(p, q, atol=1e-5) for q in y['polygon']) for p in x['polygon'])
        assert shared == 2, (x['day'], y['day'], shared)
    A = np.array([poly_area(d['polygon']) for d in days])
    print('params', np.round(best.x, 3))
    print(f'areas {A.min() / A.mean():.2f}..{A.max() / A.mean():.2f} of the mean;',
          'quads', np.round(A[2:12] / A.mean(), 2), 'halves', np.round(A[:2] / A.mean(), 2))
    OUT.write_text(json.dumps(dict(days=days, avNode=[0.0, float(cy), 0.0], up=[0, 1, 0], shape='gem-sketch')), newline='\n')
    print('wrote', OUT)


if __name__ == '__main__':
    main()
