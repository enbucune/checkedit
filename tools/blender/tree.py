# Cổ thụ và cây đa: thân múi xoắn, rễ bạnh, cành phân nhánh, rễ phụ thả xuống, tán nhiều chùm.
# Lá màu sáng gắn cờ nhuộm (t): màu lá thật lấy từ màu instance trong thế giới.
from lib import *
from mathutils import noise

BARK = [0x5e5040, 0x564a3a, 0x66584a]
LEAF = [0xffffff, 0xe8ecd8, 0xd4dcc4, 0xf0f4e4]

def trunk(A, rng, h, r, col, twist=0.6, flutes=7):
    bend = [Vector((rng.uniform(-1, 1) * r * 0.5, 0, rng.uniform(-1, 1) * r * 0.5)) for _ in range(4)]
    def centre(v):
        k = v * 3
        i = min(int(k), 2)
        t = k - i
        return bend[i].lerp(bend[i + 1], t)
    def fn(u, v):
        a = u * TAU + v * twist
        flare = 1 + 1.7 * (1 - v) ** 5
        fl = 1 + 0.16 * abs(math.sin(a * flutes / 2)) * (0.4 + 0.6 * (1 - v)) + 0.05 * noise.noise(Vector((math.cos(a) * 2, v * 6, math.sin(a) * 2)))
        rr = r * (1 - 0.35 * v) * flare * fl
        c = centre(v)
        return (c.x + math.cos(a) * rr, -0.8 + v * (h + 0.8), c.z + math.sin(a) * rr)
    A.surface(fn, 40, 18, col, wrap_u=True)
    return Vector(fn(0, 1)) - Vector((math.cos(1 * twist) * r * 0.65, 0, 0)) * 0 + Vector((0, 0, 0)), centre(1)

def limb(A, rng, p0, d, L, r0, depth, ends, col, droops, gravity=-0.15):
    pts = [Vector(p0)]
    rad = []
    n = 6
    dirv = Vector(d).normalized()
    for i in range(1, n + 1):
        jitter = Vector((rng.uniform(-1, 1), rng.uniform(-0.6, 0.6), rng.uniform(-1, 1))) * 0.22
        dirv = (dirv + jitter + Vector((0, gravity * i / n, 0))).normalized()
        pts.append(pts[-1] + dirv * (L / n))
    radii = [r0 * (1 - 0.55 * i / n) for i in range(n + 1)]
    A.tube(pts, radii, col, rseg=8 if r0 > 0.3 else 6)
    if r0 > 0.25:
        droops.append((pts[n // 2], r0))
    if depth <= 0:
        ends.append((pts[-1], L))
        return
    k = rng.choice((2, 3, 3))
    for j in range(k):
        t = rng.uniform(0.55, 1.0)
        i = min(n, max(1, int(t * n)))
        base = pts[i]
        a = rng.uniform(0, TAU)
        side = Vector((math.cos(a), rng.uniform(0.1, 0.6), math.sin(a)))
        nd = (dirv * 0.6 + side * 0.7).normalized()
        limb(A, rng, base, nd, L * rng.uniform(0.5, 0.72), radii[i] * 0.72, depth - 1, ends, col, droops, gravity)

def canopy(A, rng, ends, size, flag='t', per=5):
    for p, L in ends:
        for j in range(per):
            rr = size * rng.uniform(0.6, 1.05)
            o = Vector((rng.uniform(-1, 1), rng.uniform(-0.1, 0.5), rng.uniform(-1, 1))) * rr * 1.1
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rr)
            seed = Vector((rng.uniform(0, 50), rng.uniform(0, 50), rng.uniform(0, 50)))
            for v in bm.verts:
                k = 0.78 + 0.45 * noise.noise(v.co * (2.2 / rr) + seed) * 0.5 + 0.12 * noise.noise(v.co * (6.0 / rr) + seed)
                v.co = Vector((v.co.x * k, v.co.y * k * 0.62, v.co.z * k))
            for f in bm.faces:
                f.smooth = True
            A._put_keep_smooth(bm, rng.choice(LEAF), T(*(p + o)), flag)

def aerial_roots(A, rng, droops, n, col, ground=-0.3, maxr=1e9):
    """Rễ phụ buông từ cành lớn xuống đất, chỉ trong vòng maxr quanh gốc, to dần về phía đất."""
    near = [(p, r) for p, r in droops if math.hypot(p.x, p.z) < maxr]
    if not near:
        return
    made = 0
    for i in range(n * 4):
        if made >= n:
            break
        p, r = rng.choice(near)
        x0 = p + Vector((rng.uniform(-1, 1), -r * 0.5, rng.uniform(-1, 1))) * r
        if math.hypot(x0.x, x0.z) > maxr:
            continue
        L = x0.y - ground
        if L < 1.5:
            continue
        ph = rng.uniform(0, 6)
        pts = [x0 + Vector((0.25 * math.sin(t * 3 + ph) * (1 - t), -t * L, 0.2 * math.cos(t * 2.5 + ph) * (1 - t))) for t in [j / 7 for j in range(8)]]
        rw = rng.uniform(0.05, 0.1) * (0.6 + r)
        A.tube(pts, [rw * (0.5 + 0.9 * (j / 7) ** 2) for j in range(8)], col, rseg=6)
        # chân rễ toè ra khi chạm đất
        e = pts[-1]
        for k in range(3):
            a = ph + k * 2.1
            A.tube([e + Vector((0, 0.35, 0)), e + Vector((math.cos(a) * rw * 4, 0.02, math.sin(a) * rw * 4))], [rw * 0.8, rw * 0.3], col, rseg=5)
        made += 1

def roots(A, rng, r, n, col):
    for j in range(n):
        a = j / n * TAU + rng.uniform(-0.2, 0.2)
        d = r * rng.uniform(2.2, 3.4)
        pts = [Vector((math.cos(a) * r * 0.6, r * 0.9, math.sin(a) * r * 0.6)),
               Vector((math.cos(a) * r * 1.3, r * 0.3, math.sin(a) * r * 1.3)),
               Vector((math.cos(a + 0.1) * d * 0.7, 0.05, math.sin(a + 0.1) * d * 0.7)),
               Vector((math.cos(a + 0.2) * d, -0.4, math.sin(a + 0.2) * d))]
        A.tube(pts, [r * 0.38, r * 0.3, r * 0.14, r * 0.04], col, rseg=7)

def big_tree(name_wood, name_leaf, seed, h, spread, r, nroots=10, nlimbs=7, depth=2, leaf_size=None, aerial=30, aerial_r=1e9):
    rng = random.Random(seed)
    W = Asset(name_wood)
    Lf = Asset(name_leaf)
    bark = rng.choice(BARK)
    top, c = trunk(W, rng, h * 0.5, r, bark)
    roots(W, rng, r, nroots, bark)
    ends, droops = [], []
    for j in range(nlimbs):
        a = j / nlimbs * TAU + rng.uniform(-0.3, 0.3)
        y = h * rng.uniform(0.36, 0.5)
        p0 = Vector((c.x, y, c.z))
        d = Vector((math.cos(a), rng.uniform(0.35, 0.8), math.sin(a)))
        limb(W, rng, p0, d, spread * rng.uniform(0.55, 0.75), r * rng.uniform(0.42, 0.55), depth, ends, bark, droops)
    # thân trên ngắn ở giữa nối vào tán
    limb(W, rng, Vector((c.x, h * 0.45, c.z)), Vector((0, 1, 0)), h * 0.35, r * 0.5, 1, ends, bark, droops, gravity=0.0)
    aerial_roots(W, rng, droops, aerial, bark, maxr=aerial_r)
    # chùm lá cả ở giữa cành để tán liền một khối, đỉnh cành không thò ra
    mids = [(p + Vector((0, 0.8, 0)), 1) for p, r in droops if p.y > h * 0.45]
    canopy(Lf, rng, ends, leaf_size or spread * 0.21, per=6)
    canopy(Lf, rng, mids, (leaf_size or spread * 0.21) * 1.1, per=3)
    return W, Lf

BUILDERS = {}
FINISH = {}
def _reg_pair(wood, leaf, **kw):
    cache = {}
    def mk(which):
        def f():
            if 'pair' not in cache:
                cache['pair'] = big_tree(wood, leaf, **kw)
            return cache['pair'][which]
        return f
    BUILDERS[wood] = mk(0)
    BUILDERS[leaf] = mk(1)
    FINISH[wood] = dict(weather=dict(amount=0.2, scale=0.8, moss=0x5d7a34, moss2=0x4a6a2c))
    FINISH[leaf] = dict(ao_strength=0.6, sharp_deg=180)

_reg_pair('tree_giantWood', 'tree_giantLeaf', seed=4242, h=30, spread=22, r=3.3, nroots=14, nlimbs=9, depth=2, aerial=16, aerial_r=8.0)
for i in range(3):
    _reg_pair(f'banyanWood{i}', f'banyanLeaf{i}', seed=700 + i, h=13, spread=10, r=1.25, nroots=9, nlimbs=6, depth=2, aerial=10, aerial_r=6.0)
