"""Prototype: a 24-pane low-poly heart. Run once; writes heart.json next to this file.

1. A smooth heart as a signed-distance field (ventricles, atria, aorta and pulmonary stumps).
2. A dense mesh of it: rays from a center out to the outer surface.
3. 24 equal-area regions by Lloyd relaxation (k-means over area-weighted mesh vertices).
4. Layout: where three regions meet is a corner; each region becomes one pane.
5. Each pane is a plane; each corner is where its three planes meet. The planes are optimized so the panes stay
   convex, close to equal in area, and on the surface.
Several seeded starts; the best one that passes every check is kept.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import minimize
from scipy.spatial import ConvexHull, cKDTree

N = 24
OUT = Path(__file__).with_name('heart.json')


# ---------- 1. The smooth heart ----------
def rot_z(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def ellipsoid(p, c, r, R=np.eye(3)):
    q = (p - c) @ R / r
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * np.min(r)


def sphere(p, c, r):
    return np.linalg.norm(p - c, axis=-1) - r


def capsule(p, a, b, r):
    pa, ba = p - a, b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - r


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


# y is up (the base, with the vessels, at the top). +x is the viewer's right in the front view, which is the heart's
# own left: the apex points down and that way. +z faces the viewer (the front of the chest).
TILT = np.eye(3)


def sdf(p):
    import torch
    p = np.asarray(p, dtype=float)
    flat = torch.tensor(p.reshape(-1, 3), dtype=torch.float64)
    return t_sdf(flat).numpy().reshape(p.shape[:-1])


def grad(p, e=1e-4):
    g = np.stack([sdf(p + e * np.eye(3)[i]) - sdf(p - e * np.eye(3)[i]) for i in range(3)], -1)
    return g / (2 * e)


# ---------- 2. Dense mesh ----------
CENTER = np.array([0.0, 0.0, 0.0])


def dense_mesh(n=6000):
    i = np.arange(n) + 0.5
    phi = np.arccos(1 - 2 * i / n)
    th = np.pi * (1 + 5 ** 0.5) * i
    dirs = np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], -1)
    tris = ConvexHull(dirs).simplices
    # Outermost surface along each ray: march in from far out, then bisect.
    r = np.full(n, 2.5)
    lo = np.zeros(n)
    for _ in range(250):
        inside = sdf(CENTER + dirs * r[:, None]) < 0
        step = ~inside & (r > 0.05)
        lo = np.where(step, r, lo)
        r = np.where(step, r - 0.01, r)
    hi, lo = lo, r
    for _ in range(30):
        m = (lo + hi) / 2
        out = sdf(CENTER + dirs * m[:, None]) > 0
        hi, lo = np.where(out, m, hi), np.where(out, lo, m)
    verts = CENTER + dirs * ((lo + hi) / 2)[:, None]
    # Outward winding.
    a, b, c = verts[tris[:, 0]], verts[tris[:, 1]], verts[tris[:, 2]]
    nrm = np.cross(b - a, c - a)
    flip = np.einsum('ij,ij->i', nrm, (a + b + c) / 3 - CENTER) < 0
    tris[flip] = tris[flip][:, ::-1]
    area = np.zeros(n)
    ta = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    for k in range(3):
        np.add.at(area, tris[:, k], ta / 3)
    return verts, tris, area


# ---------- 3. Regions ----------
def surface_graph(verts, tris):
    from scipy.sparse import coo_matrix
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    w = np.linalg.norm(verts[e[:, 0]] - verts[e[:, 1]], axis=1)
    return coo_matrix((w, (e[:, 0], e[:, 1])), shape=(len(verts),) * 2).tocsr()


def regions(verts, area, rng, graph):
    """Equal-area regions, by distance along the surface, so every region is one piece."""
    from scipy.sparse.csgraph import dijkstra
    seeds = rng.choice(len(verts), N, replace=False, p=area / area.sum())
    for _ in range(40):
        dist = dijkstra(graph, directed=False, indices=seeds)
        lab = np.argmin(dist, axis=0)
        new = []
        for k in range(N):
            m = np.where(lab == k)[0]
            c = np.average(verts[m], axis=0, weights=area[m])
            new.append(m[np.argmin(np.linalg.norm(verts[m] - c, axis=1))])
        if np.array_equal(new, seeds):
            break
        seeds = np.array(new)
    return lab, verts[seeds]


# ---------- 4. Layout ----------
def layout(verts, tris, lab):
    corners = {}
    for t in tris:
        ls = lab[t]
        if len(set(ls)) == 3:
            key = tuple(sorted(ls))
            corners.setdefault(key, []).append(verts[t].mean(0))
    keys = list(corners)
    edges = set()
    for k in keys:
        for a in range(3):
            for b in range(a + 1, 3):
                edges.add((k[a], k[b]))
    return keys, {k: np.mean(v, 0) for k, v in corners.items()}, edges


def face_cycles(keys):
    """For each pane, its corners in order round it (as indices into keys)."""
    cycles = []
    for f in range(N):
        mine = [i for i, k in enumerate(keys) if f in k]
        # Two corners of a pane are neighbors if they share the pane and one other.
        nb = {i: [j for j in mine if j != i and len(set(keys[i]) & set(keys[j])) == 2] for i in mine}
        if any(len(v) != 2 for v in nb.values()):
            return None
        cyc = [mine[0]]
        prev = None
        while True:
            nxt = [j for j in nb[cyc[-1]] if j != prev][0]
            if nxt == cyc[0]:
                break
            prev = cyc[-1]
            cyc.append(nxt)
        if len(cyc) != len(mine):
            return None
        cycles.append(cyc)
    return cycles


# ---------- 5. Planes ----------
import torch

T = torch.float64


def t_sdf(p):
    """The same heart as sdf(), in torch, for gradients."""
    def tt(a):
        return torch.tensor(a, dtype=T)

    def t_smin(a, b, k):
        h = torch.clamp(0.5 + 0.5 * (b - a) / k, 0, 1)
        return b * (1 - h) + a * h - k * h * (1 - h)

    def t_capsule(p, a, b, r):
        a, b = tt(a), tt(b)
        pa, ba = p - a, b - a
        h = torch.clamp((pa @ ba) / (ba @ ba), 0, 1)
        return torch.linalg.norm(pa - h[:, None] * ba, dim=-1) - r

    def round_cone(p, a, b, r1, r2):
        """Inigo Quilez's rounded cone: a sphere of r1 at a tapering to one of r2 at b."""
        a, b = tt(a), tt(b)
        ba = b - a
        l2 = ba @ ba
        rr = r1 - r2
        a2 = l2 - rr * rr
        pa = p - a
        y = pa @ ba
        z = y - l2
        x2 = ((pa * l2 - y[:, None] * ba) ** 2).sum(-1)
        y2, z2 = y * y * l2, z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d_tip = torch.sqrt(x2 + z2) / l2 - r2
        d_top = torch.sqrt(x2 + y2) / l2 - r1
        d_mid = (torch.sqrt(torch.clamp(x2 * a2 / l2, min=0)) + y * rr) / l2 - r1
        return torch.where(torch.sign(z) * a2 * z2 > k, d_tip, torch.where(torch.sign(y) * a2 * y2 < k, d_top, d_mid))

    # A stylized heart: two round lobes tapering to a soft point, a little flattened front to back.
    q = p * tt([1.0, 1.0, 1.45])
    d = round_cone(q, [-0.42, 0.32, 0.0], [0.0, -0.95, 0.0], 0.56, 0.06)
    d = t_smin(d, round_cone(q, [0.42, 0.32, 0.0], [0.0, -0.95, 0.0], 0.56, 0.06), 0.12)
    d = d / 1.2
    return d


def face_terms(V, n, cycles):
    """Per pane: area, turn at each corner (sine, + is convex), edge lengths. Torch."""
    areas, turns, lens = [], [], []
    for f, cyc in enumerate(cycles):
        P = V[cyc]
        c = P.mean(0)
        nxt = torch.roll(P, -1, 0)
        areas.append((torch.cross(P - c, nxt - c, dim=1) @ n[f]).sum() / 2)
        e1 = nxt - P
        e0 = P - torch.roll(P, 1, 0)
        l1 = torch.linalg.norm(e1, dim=1)
        turns.append((torch.cross(e0, e1, dim=1) @ n[f]) / (torch.linalg.norm(e0, dim=1) * l1 + 1e-12))
        lens.append(l1)
    return torch.stack(areas), turns, torch.cat(lens)


def optimize(V0, planes0, cycles, region_pts, mean_area, steps=4000):
    V = torch.tensor(V0, dtype=T, requires_grad=True)
    P = torch.tensor(planes0, dtype=T, requires_grad=True)
    regs = [torch.tensor(r, dtype=T) for r in region_pts]
    member = [(f, torch.tensor(c)) for f, c in enumerate(cycles)]
    opt = torch.optim.Adam([V, P], lr=0.004)
    for it in range(steps):
        opt.zero_grad()
        n = P[:, :3] / torch.linalg.norm(P[:, :3], dim=1, keepdim=True)
        d = P[:, 3]
        e_plan = sum(((V[c] @ n[f] - d[f]) ** 2).sum() for f, c in member)
        e_fit = sum(((r @ n[f] - d[f]) ** 2).mean() for f, r in enumerate(regs))
        e_surf = (t_sdf(V) ** 2).sum()
        areas, turns, lens = face_terms(V, n, cycles)
        e_area = ((areas / mean_area - 1) ** 2).sum()
        e_conv = sum((torch.relu(0.2 - t) ** 2).sum() for t in turns)
        e_edge = (torch.relu(0.35 * lens.mean() - lens) ** 2).sum()
        w_plan = 50 if it < steps // 2 else 2000
        late = it >= steps // 2
        loss = w_plan * e_plan + (1 if late else 5) * e_fit + 20 * e_surf + (60 if late else 4) * e_area + 30 * e_conv + 30 * e_edge
        loss.backward()
        opt.step()
    with torch.no_grad():
        n = P[:, :3] / torch.linalg.norm(P[:, :3], dim=1, keepdim=True)
    return V.detach().numpy(), n.numpy(), P[:, 3].detach().numpy(), float(loss)


def planarize(V, cycles, iters=400):
    """Alternate: fit each pane's plane to its corners; move each corner to the point nearest its three planes."""
    V = V.copy()
    incident = [[f for f, c in enumerate(cycles) if v in c] for v in range(len(V))]
    for _ in range(iters):
        n, d = np.zeros((N, 3)), np.zeros(N)
        for f, c in enumerate(cycles):
            P = V[c]
            m = P.mean(0)
            w, vec = np.linalg.eigh(np.cov((P - m).T))
            nn = vec[:, 0]
            if np.cross(P - m, np.roll(P, -1, 0) - m).sum(0) @ nn < 0:
                nn = -nn
            n[f], d[f] = nn, nn @ m
        for v, fs in enumerate(incident):
            A = np.vstack([n[fs], 0.05 * np.eye(3)])
            b = np.concatenate([d[fs], 0.05 * V[v]])
            V[v] = np.linalg.lstsq(A, b, rcond=None)[0]
    off = max(abs(V[c] @ n[f] - d[f]).max() for f, c in enumerate(cycles))
    return V, n, off


def face_geometry(V, n, cycles):
    areas, convex, edges = [], [], []
    for f, cyc in enumerate(cycles):
        P = V[cyc]
        c = P.mean(0)
        cr = np.cross(P - c, np.roll(P, -1, 0) - c)
        areas.append(np.abs(cr @ n[f]).sum() / 2)
        e1 = np.roll(P, -1, 0) - P
        e0 = P - np.roll(P, 1, 0)
        convex.append(np.cross(e0, e1) @ n[f] / (np.linalg.norm(e0, axis=1) * np.linalg.norm(e1, axis=1) + 1e-12))
        edges.append(np.linalg.norm(e1, axis=1))
    return np.array(areas), convex, edges


def orient(cycles, V, n):
    """Wind every pane counter-clockwise seen from outside."""
    out = []
    for f, cyc in enumerate(cycles):
        P = V[cyc]
        c = P.mean(0)
        s = np.cross(P - c, np.roll(P, -1, 0) - c).sum(0) @ n[f]
        out.append(cyc if s > 0 else cyc[::-1])
    return out


# ---------- checks ----------
def seg_tri(p, q, a, b, c):
    e1, e2 = b - a, c - a
    d = q - p
    h = np.cross(d, e2)
    det = e1 @ h
    if abs(det) < 1e-12:
        return False
    f = 1 / det
    s = p - a
    u = f * (s @ h)
    if u < 1e-9 or u > 1 - 1e-9:
        return False
    qq = np.cross(s, e1)
    v = f * (d @ qq)
    if v < 1e-9 or u + v > 1 - 1e-9:
        return False
    t = f * (e2 @ qq)
    return 1e-6 < t < 1 - 1e-6


def check(V, n, cycles, keys):
    problems = []
    areas, turns, _ = face_geometry(V, n, cycles)
    if min(t.min() for t in turns) <= 0:
        problems.append(f'not convex (min turn {min(t.min() for t in turns):.3f})')
    spread = areas / areas.mean()
    if spread.min() < 0.85 or spread.max() > 1.15:
        problems.append(f'areas {spread.min():.2f}..{spread.max():.2f} of the mean')
    E = sum(len(c) for c in cycles) // 2
    if len(V) - E + N != 2:
        problems.append(f'Euler {len(V)} - {E} + {N}')
    # Edges crossing other panes.
    for f, cyc in enumerate(cycles):
        for g, cyc2 in enumerate(cycles):
            if f == g:
                continue
            P2 = V[cyc2]
            for i in range(len(cyc)):
                a, b = cyc[i], cyc[(i + 1) % len(cyc)]
                if a in cyc2 or b in cyc2:
                    continue
                for k in range(1, len(cyc2) - 1):
                    if seg_tri(V[a], V[b], P2[0], P2[k], P2[k + 1]):
                        problems.append(f'edge of pane {f} crosses pane {g}')
                        break
    # Each pane visible from straight out in front of it.
    for f, cyc in enumerate(cycles):
        c = V[cyc].mean(0)
        eye = c + n[f] * 6
        for g, cyc2 in enumerate(cycles):
            if g == f:
                continue
            P2 = V[cyc2]
            hit = False
            for p in V[cyc] * 0.9 + c * 0.1:
                for k in range(1, len(cyc2) - 1):
                    if seg_tri(p + n[f] * 1e-4, eye, P2[0], P2[k], P2[k + 1]):
                        hit = True
            if hit:
                problems.append(f'pane {f} hidden by pane {g} from its anchor')
    return problems, spread


# ---------- day order ----------
def day_order(V, n, cycles, keys):
    cent = np.array([V[c].mean(0) for c in cycles])
    nb = {f: set() for f in range(N)}
    for k in keys:
        for a in k:
            for b in k:
                if a != b:
                    nb[a].add(b)
    axis = np.array([0.0, 1.0, 0.0])  # point -> lobes
    h = (cent - CENTER) @ axis
    side = np.cross(axis, [0, 0, 1])
    side /= np.linalg.norm(side)
    front = np.cross(side, axis)
    ang = np.arctan2((cent - CENTER) @ side, (cent - CENTER) @ front)
    start = int(np.argmin(h))
    best = [None, -1e9]

    def score(path):
        hs = h[path]
        rise = np.sum(np.diff(hs) > -0.05)
        turn = np.sum(np.sin(np.diff(np.unwrap(ang[path]))) > -0.2)
        return rise + 0.5 * turn + 3 * h[path[-1]]

    count = [0]

    def dfs(path, seen):
        count[0] += 1
        if count[0] > 400000:
            return
        if len(path) == N:
            s = score(path)
            if s > best[1]:
                best[:] = [list(path), s]
            return
        last = path[-1]
        for g in sorted(nb[last] - seen, key=lambda g: h[g] + 0.15 * ((ang[g] - ang[last]) % (2 * np.pi))):
            path.append(g)
            seen.add(g)
            dfs(path, seen)
            seen.discard(g)
            path.pop()

    sys.setrecursionlimit(10000)
    dfs([start], {start})
    return best[0]


_MESH = None


def build(seed):
    global _MESH
    rng = np.random.default_rng(seed)
    if _MESH is None:
        _MESH = dense_mesh()
    verts, tris, area = _MESH
    lab, seeds = regions(verts, area, rng, surface_graph(verts, tris))
    keys, corner_pos, _ = layout(verts, tris, lab)
    cycles = face_cycles(keys)
    if cycles is None or len(keys) != 2 * N - 4:
        return None, f'layout: {len(keys)} corners'
    region_pts = [verts[lab == f] for f in range(N)]
    V0 = np.array([corner_pos[k] for k in keys])
    planes = []
    for f, pts in enumerate(region_pts):
        c = np.average(pts, axis=0, weights=area[lab == f])
        w, v = np.linalg.eigh(np.cov((pts - c).T))
        nn = v[:, 0]
        if nn @ (c - CENTER) < 0:
            nn = -nn
        planes.append([*nn, nn @ c])
    # Wind each pane counter-clockwise from outside before optimizing, so turns are signed right.
    nrm0 = np.array(planes)[:, :3]
    cycles = orient(cycles, V0, nrm0)
    V, n, d, loss = optimize(V0, np.array(planes), cycles, region_pts, area.sum() / N)
    V, n, off = planarize(V, cycles)
    problems, spread = check(V, n, cycles, keys)
    if off > 1e-4:
        problems.append(f'not flat: {off:.1e}')
    return dict(V=V, n=n, cycles=cycles, keys=keys, spread=spread, energy=loss + 10 * len(problems), lab=lab, verts=verts), problems


# ---------- 6. Glass pieces ----------
SHARDS_PER_DAY = 9
UP = np.array([0.0, 1.0, 0.0])
CARD_ASPECT = 527 / 300


def glass(best, rng):
    """Cut each day's patch of the smooth surface into pieces, and lay each patch flat inside its day's polygon."""
    from scipy.sparse.csgraph import dijkstra
    verts, tris, area = dense_mesh(40000)
    graph = surface_graph(verts, tris)
    # Day region of each fine vertex: that of the nearest coarse vertex.
    region = best['lab'][cKDTree(best['verts']).query(verts)[1]]
    shard = np.full(len(verts), -1)
    for f in range(N):
        m = np.where(region == f)[0]
        sub = graph[m][:, m]
        seeds = rng.choice(len(m), SHARDS_PER_DAY, replace=False, p=area[m] / area[m].sum())
        for _ in range(4):  # a few rounds only: pieces of uneven size, like cut glass
            lab = np.argmin(dijkstra(sub, directed=False, indices=seeds), axis=0)
            new = []
            for k in range(SHARDS_PER_DAY):
                mk = np.where(lab == k)[0]
                if len(mk) == 0:
                    new.append(seeds[k])
                    continue
                c = np.average(verts[m[mk]], axis=0, weights=area[m[mk]])
                new.append(mk[np.argmin(np.linalg.norm(verts[m[mk]] - c, axis=1))])
            if np.array_equal(new, seeds):
                break
            seeds = np.array(new)
        shard[m] = f * SHARDS_PER_DAY + lab
    # Corners: where three pieces meet.
    corner_pts = {}
    for t in tris:
        ls = shard[t]
        if len(set(ls)) == 3:
            corner_pts.setdefault(tuple(sorted(ls)), []).append(verts[t].mean(0))
    keys = list(corner_pts)
    C = np.array([np.mean(corner_pts[k], 0) for k in keys])
    S = N * SHARDS_PER_DAY
    shard_corners = [[] for _ in range(S)]
    for i, k in enumerate(keys):
        for sh in k:
            shard_corners[sh].append(i)
    # Order each piece's corners round it.
    pieces = []
    for sh in range(S):
        idx = shard_corners[sh]
        if len(idx) < 3:
            continue
        P = C[idx]
        c = P.mean(0)
        nn = c - CENTER
        nn /= np.linalg.norm(nn)
        e1 = np.cross(nn, [0.3, 1, 0.1])
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(nn, e1)
        ang = np.arctan2((P - c) @ e2, (P - c) @ e1)
        pieces.append(dict(shard=sh, day_region=sh // SHARDS_PER_DAY, corners=[idx[i] for i in np.argsort(ang)]))
    # Colors: random bright, neighbors apart in hue.
    nb = {p['shard']: set() for p in pieces}
    for k in keys:
        for a in k:
            for b in k:
                if a != b and a in nb:
                    nb[a].add(b)
    hue = {}
    for p in pieces:
        best_h, best_s = 0, -1
        for _ in range(40):
            h = rng.random()
            gap = min([1] + [min(abs(h - hue[o]), 1 - abs(h - hue[o])) for o in nb[p['shard']] if o in hue])
            if gap > best_s:
                best_h, best_s = h, gap
            if gap > 0.14:
                break
        hue[p['shard']] = best_h
        clear = rng.random() < 0.2  # clear or faintly tinted cathedral glass
        p['hsl'] = [round(best_h, 4), round(0.2 * rng.random() if clear else 0.6 + 0.35 * rng.random(), 3),
                    round(0.82 if clear else 0.4 + 0.2 * rng.random(), 3)]
    # Lay each day's patch flat inside its polygon (Tutte embedding: border pinned to the polygon, the rest averaged).
    V, n, cycles = best['V'], best['n'], best['cycles']
    days = []
    for f in range(N):
        mine = [p for p in pieces if p['day_region'] == f]
        corner_ids = sorted({i for p in mine for i in p['corners']})
        # The patch's outline: piece edges used by only one piece of this patch, walked in order.
        uses = {}
        for p in mine:
            cs = p['corners']
            for k in range(len(cs)):
                e = tuple(sorted((cs[k], cs[(k + 1) % len(cs)])))
                uses[e] = uses.get(e, 0) + 1
        nbr = {}
        for (a_, b_), cnt in uses.items():
            if cnt == 1:
                nbr.setdefault(a_, []).append(b_)
                nbr.setdefault(b_, []).append(a_)
        start = min(nbr, key=lambda i: -np.linalg.norm(C[i] - C[list(nbr)].mean(0)))
        loop, prev = [start], None
        while True:
            nxt = [j for j in nbr[loop[-1]] if j != prev and (j == start or j not in loop)]
            if not nxt:
                break
            if nxt[0] == start:
                break
            prev = loop[-1]
            loop.append(nxt[0])
        border = loop
        poly = V[cycles[f]]
        pc = poly.mean(0)
        nf = n[f]
        up = UP - (UP @ nf) * nf
        up /= np.linalg.norm(up)
        right = np.cross(up, nf)
        to2 = lambda X: np.stack([(X - pc) @ right, (X - pc) @ up], -1)
        poly2 = to2(poly)
        # Wind the outline the same way as the polygon (counter-clockwise in the plane).
        L2 = to2(C[loop])
        if np.sum(L2[:, 0] * np.roll(L2[:, 1], -1) - np.roll(L2[:, 0], -1) * L2[:, 1]) < 0:
            loop = loop[::-1]
            L2 = L2[::-1]
        if np.sum(poly2[:, 0] * np.roll(poly2[:, 1], -1) - np.roll(poly2[:, 0], -1) * poly2[:, 1]) < 0:
            poly2 = poly2[::-1]
        # Spread the outline round the polygon's perimeter by arc length, starting where the angles line up.
        seg = np.linalg.norm(np.roll(L2, -1, 0) - L2, axis=1)
        tl = np.concatenate([[0], np.cumsum(seg)[:-1]]) / seg.sum()
        pseg = np.linalg.norm(np.roll(poly2, -1, 0) - poly2, axis=1)
        pcum = np.concatenate([[0], np.cumsum(pseg)]) / pseg.sum()

        def perim(t):
            t %= 1
            k = np.searchsorted(pcum, t, side='right') - 1
            u = (t - pcum[k]) / (pcum[k + 1] - pcum[k])
            return poly2[k] * (1 - u) + poly2[(k + 1) % len(poly2)] * u

        a0 = np.arctan2(L2[0, 1], L2[0, 0])
        ts = np.linspace(0, 1, 720, endpoint=False)
        pts = np.array([perim(t) for t in ts])
        t0 = ts[np.argmin(np.abs(np.angle(np.exp(1j * (np.arctan2(pts[:, 1], pts[:, 0]) - a0)))))]
        flat = {i: perim(t0 + t) for i, t in zip(loop, tl)}
        border = loop
        inner = [i for i in corner_ids if i not in flat]
        adj = {i: set() for i in corner_ids}
        for p in mine:
            cs = p['corners']
            for k in range(len(cs)):
                a, b = cs[k], cs[(k + 1) % len(cs)]
                adj[a].add(b)
                adj[b].add(a)
        if inner:
            pos = {i: k for k, i in enumerate(inner)}
            A = np.zeros((len(inner), len(inner)))
            B = np.zeros((len(inner), 2))
            for i in inner:
                r = pos[i]
                A[r, r] = len(adj[i])
                for j in adj[i]:
                    if j in pos:
                        A[r, pos[j]] -= 1
                    else:
                        B[r] += flat[j]
            sol = np.linalg.lstsq(A, B, rcond=None)[0]
            for i in inner:
                flat[i] = sol[pos[i]]
        # Card: the polygon sits inside the card, centered, card upright when the pane is focused.
        lo, hi = poly2.min(0), poly2.max(0)
        mid = (lo + hi) / 2
        W = max(hi[0] - lo[0], (hi[1] - lo[1]) / CARD_ASPECT) * 1.04
        H = W * CARD_ASPECT
        uv = lambda q: [round(0.5 + (q[0] - mid[0]) / W, 5), round(0.5 + (q[1] - mid[1]) / H, 5)]
        local = {i: k for k, i in enumerate(corner_ids)}
        days.append(dict(
            region=f,
            normal=nf.round(6).tolist(),
            centroid=pc.round(6).tolist(),
            polygon=poly.round(6).tolist(),
            corners=[C[i].round(5).tolist() for i in corner_ids],
            flat=[(pc + flat[i][0] * right + flat[i][1] * up).round(5).tolist() for i in corner_ids],
            uv=[uv(flat[i]) for i in corner_ids],
            border=[local[i] for i in border],
            pieces=[dict(c=[local[i] for i in p['corners']], hsl=p['hsl']) for p in mine],
        ))
    return days


def main():
    seeds = [int(a) for a in sys.argv[1:]] or [0]
    best = None
    for seed in seeds:
        out, problems = build(seed)
        if out is None:
            print(seed, problems)
            continue
        print(seed, f'E={out["energy"]:.3f}', f'areas {out["spread"].min():.2f}..{out["spread"].max():.2f}', problems[:3] or 'OK')
        if not problems and (best is None or out['energy'] < best['energy']):
            best = out
    if best is None:
        sys.exit('No layout passed the checks')
    V, n, cycles, keys = best['V'], best['n'], best['cycles'], best['keys']
    order = day_order(V, n, cycles, keys)
    day_of = {f: i + 1 for i, f in enumerate(order)} if order else {f: f + 1 for f in range(N)}
    days = glass(best, np.random.default_rng(1225))
    for d in days:
        d['day'] = day_of[d['region']]
    days.sort(key=lambda d: d['day'])
    av = [0.0, 0.05, 0.0]
    OUT.write_text(json.dumps(dict(days=days, avNode=av, up=UP.round(6).tolist(), dayPath=bool(order))), newline='\n')
    print('wrote', OUT, 'day path' if order else 'NO day path', sum(len(d['pieces']) for d in days), 'pieces')


if __name__ == '__main__':
    main()
