# Thư viện dựng mô hình cho kỳ cảnh. Toạ độ kiểu three.js: x phải, y lên, z ra mặt tiền.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

TAU = math.pi * 2

def srgb(h):
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

_tmp = None
def _tmpmesh():
    global _tmp
    if _tmp is None or _tmp.name not in bpy.data.meshes:
        _tmp = bpy.data.meshes.new('__tmp')
    return _tmp

def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))

def R(rx=0, ry=0, rz=0):
    return Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')

def S(sx, sy=None, sz=None):
    sy = sx if sy is None else sy
    sz = sx if sz is None else sz
    return Matrix.Diagonal((sx, sy, sz, 1))

class Asset:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []  # (hex, flag)
        self.smooth = []  # cờ trơn theo vật liệu-nhóm

    def mi(self, col, flag=''):
        k = (col, flag)
        if k not in self.mats:
            self.mats.append(k)
        return self.mats.index(k)

    def put(self, bm, col, M=None, flag='', smooth=False):
        if M is not None:
            bm.transform(M)
        idx = self.mi(col, flag)
        for f in bm.faces:
            f.material_index = idx
            f.smooth = smooth
        me = _tmpmesh()
        bm.to_mesh(me)
        bm.free()
        self.bm.from_mesh(me)
        return self

    # ---- khối cơ bản (tâm ở gốc như THREE)
    def box(self, w, h, d, col, M=None, bevel=0.0, seg=1, flag=''):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bm.transform(S(w, h, d))
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(w, h, d) * 0.45), segments=seg, affect='EDGES', profile=0.5)
        return self.put(bm, col, M, flag)

    def cyl(self, rt, rb, h, col, M=None, seg=12, flag='', smooth=True, caps=True):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=rb, radius2=rt, depth=h)
        bm.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
        if smooth:
            # nắp phẳng, thân trơn
            for f in bm.faces:
                f.smooth = abs(f.normal.y) < 0.9
        idx = None
        return self._put_keep_smooth(bm, col, M, flag)

    def _put_keep_smooth(self, bm, col, M, flag):
        if M is not None:
            bm.transform(M)
        idx = self.mi(col, flag)
        for f in bm.faces:
            f.material_index = idx
        me = _tmpmesh()
        bm.to_mesh(me)
        bm.free()
        self.bm.from_mesh(me)
        return self

    def sphere(self, r, col, M=None, seg=16, rings=10, flag='', smooth=True):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        for f in bm.faces:
            f.smooth = smooth
        return self._put_keep_smooth(bm, col, M, flag)

    def ico(self, r, col, M=None, sub=1, flag='', smooth=False):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        for f in bm.faces:
            f.smooth = smooth
        return self._put_keep_smooth(bm, col, M, flag)

    def torus(self, R0, r, col, M=None, arc=TAU, seg=24, rseg=8, flag='', smooth=True):
        pts = [Vector((math.cos(arc * i / seg) * R0, math.sin(arc * i / seg) * R0, 0)) for i in range(seg + 1)]
        return self.tube(pts, r, col, M, rseg=rseg, flag=flag, smooth=smooth, caps=True, closed=abs(arc - TAU) < 1e-6)

    def tube(self, pts, radius, col, M=None, rseg=8, flag='', smooth=True, caps=True, closed=False, profile=None):
        """Ống quét theo đường pts; radius là số hoặc danh sách; profile là danh sách (x,y) thay cho vòng tròn."""
        pts = [Vector(p) for p in pts]
        n = len(pts)
        rad = radius if isinstance(radius, (list, tuple)) else [radius] * n
        bm = bmesh.new()
        rings = []
        prev_side = None
        for i, p in enumerate(pts):
            if closed:
                t = (pts[(i + 1) % n] - pts[(i - 1) % n])
            else:
                t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
            t.normalize()
            if prev_side is None:
                up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
                side = t.cross(up).normalized()
            else:
                side = (prev_side - t * prev_side.dot(t)).normalized()
            prev_side = side
            up2 = side.cross(t).normalized()
            prof = profile or [(math.cos(TAU * k / rseg), math.sin(TAU * k / rseg)) for k in range(rseg)]
            ring = [bm.verts.new(p + side * (a * rad[i]) + up2 * (b * rad[i])) for a, b in prof]
            rings.append(ring)
        m = len(rings[0])
        last = n if closed else n - 1
        for i in range(last):
            a, b = rings[i], rings[(i + 1) % n]
            for k in range(m):
                f = bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
                f.smooth = smooth
        if caps and not closed:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return self._put_keep_smooth(bm, col, M, flag)

    def surface(self, fn, nu, nv, col, M=None, thick=0.0, flag='', smooth=True, wrap_u=False):
        """Mặt tham số fn(u,v)->(x,y,z), u,v trong [0,1]; thick > 0 làm dày xuống dưới (theo -pháp tuyến)."""
        bm = bmesh.new()
        U = nu if wrap_u else nu + 1
        top = [[Vector(fn((i % nu) / nu if wrap_u else i / nu, j / nv)) for j in range(nv + 1)] for i in range(U)]
        tv = [[bm.verts.new(p) for p in row] for row in top]
        faces = []
        for i in range(nu):
            i2 = (i + 1) % U if wrap_u else i + 1
            for j in range(nv):
                faces.append(bm.faces.new((tv[i][j], tv[i2][j], tv[i2][j + 1], tv[i][j + 1])))
        if thick > 0:
            bm.normal_update()
            bv = [[bm.verts.new(v.co - v.normal * thick) for v in row] for row in tv]
            for i in range(nu):
                i2 = (i + 1) % U if wrap_u else i + 1
                for j in range(nv):
                    bm.faces.new((bv[i][j + 1], bv[i2][j + 1], bv[i2][j], bv[i][j]))
            # viền
            def strip(a, b):
                for k in range(len(a) - 1):
                    try:
                        f = bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
                        f.smooth = False
                    except ValueError:
                        pass
            strip([tv[i][0] for i in range(U)] + ([tv[0][0]] if wrap_u else []), [bv[i][0] for i in range(U)] + ([bv[0][0]] if wrap_u else []))
            strip([tv[i][nv] for i in range(U)] + ([tv[0][nv]] if wrap_u else []), [bv[i][nv] for i in range(U)] + ([bv[0][nv]] if wrap_u else []))
            if not wrap_u:
                strip(tv[0], bv[0])
                strip(tv[nu], bv[nu])
        for f in bm.faces:
            if f.smooth is not False:
                f.smooth = smooth
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return self._put_keep_smooth(bm, col, M, flag)

    def lathe(self, prof, col, M=None, seg=16, flag='', smooth=True):
        """prof: [(r, y)] từ dưới lên, quay quanh trục y."""
        def fn(u, v):
            k = min(int(v * (len(prof) - 1) + 1e-6), len(prof) - 1)
            r, y = prof[k]
            a = u * TAU
            return (math.cos(a) * r, y, math.sin(a) * r)
        return self.surface(fn, seg, len(prof) - 1, col, M, flag=flag, smooth=smooth, wrap_u=True)

    def finish(self, ao=True, ao_strength=0.75, sharp_deg=40, samples=48, weather=None):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        # đổi sang trục Blender (z lên, -y là mặt tiền)
        me.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for col, flag in self.mats:
            m = bpy.data.materials.new(f'{self.name}_{col:06x}_{flag}')
            m.diffuse_color = srgb(col) + [1]
            me.materials.append(m)
        me.set_sharp_from_angle(angle=math.radians(sharp_deg))
        # màu đỉnh theo vật liệu
        ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        lin = [srgb(c) for c, _ in self.mats]
        for poly in me.polygons:
            c = lin[poly.material_index]
            for li in poly.loop_indices:
                ca.data[li].color = c + [1]
        if weather:
            weathering(me, **weather)
        if ao:
            bake_ao(ob, samples, ao_strength)
        # gom vật liệu: base / glow / tint
        groups = sorted(set(flag for _, flag in self.mats))
        remap = [groups.index(flag) for _, flag in self.mats]
        idx = [remap[p.material_index] for p in me.polygons]
        me.materials.clear()  # Blender 5 đặt lại material_index về 0 khi xoá vật liệu
        for g in groups:
            name = f'{self.name}__{g or "base"}'
            m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
            # màu khác nhau để trình xuất glTF không gộp các nhóm giống hệt nhau làm một
            k = groups.index(g)
            m.diffuse_color = (0.2 + 0.1 * k, 0.5, 0.8 - 0.1 * k, 1)
            m.roughness = 0.5 + 0.05 * k
            me.materials.append(m)
        me.polygons.foreach_set('material_index', idx)
        me.color_attributes.active_color = me.color_attributes['Col']
        return ob

    def add_mesh(self, me, col, M=None, flag='', smooth=True):
        bm = bmesh.new()
        bm.from_mesh(me)
        for f in bm.faces:
            f.smooth = smooth
        return self._put_keep_smooth(bm, col, M, flag)

def _ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def weathering(me, moss=0x5d7a34, moss2=0x48662a, amount=0.5, scale=0.6, grime=0.0, grime_h=1.5, skip=()):
    """Rêu trên mặt hướng lên và gờ, ố chân tường. Toạ độ lúc này đã ở trục Blender (z lên)."""
    from mathutils import noise
    ca = me.color_attributes['Col']
    m1, m2 = Vector(srgb(moss)), Vector(srgb(moss2))
    vs = me.vertices
    for poly in me.polygons:
        if poly.material_index in skip:
            continue
        nz = poly.normal.z
        for li in poly.loop_indices:
            p = vs[me.loops[li].vertex_index].co
            n1 = noise.noise(p * scale)
            n2 = noise.noise(p * scale * 3.1 + Vector((5, 1, 2)))
            up = _ss(0.25, 0.75, nz)
            side = _ss(-0.1, 0.3, n1 + 0.2 * n2) * 0.55 * (1 - abs(nz))
            k = max(up * _ss(-0.35, 0.15, n1 + 0.5 * n2 + (amount - 0.5)), side * _ss(0.2, 0.6, n2 + amount - 0.3))
            c = Vector(ca.data[li].color[:3])
            mc = m1.lerp(m2, _ss(-0.5, 0.5, n2))
            c = c.lerp(mc, min(1.0, k))
            if grime > 0:
                g = 1 - grime * 0.3 * (1 - _ss(0.0, grime_h, p.z)) - 0.12 * _ss(0.1, 0.6, n2)
                c = c * g
            ca.data[li].color = (c.x, c.y, c.z, 1)

def bake_ao(ob, samples, strength):
    sc = bpy.context.scene
    try:
        sc.render.engine = 'CYCLES'
    except TypeError:
        pass
    sc.cycles.samples = samples
    sc.cycles.device = 'CPU'
    me = ob.data
    ao = me.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
    me.color_attributes.active_color = ao
    for o in bpy.context.scene.objects:
        if o is not None:
            o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    # mỗi vật liệu cần cây nút để Cycles bake
    for m in me.materials:
        m.use_nodes = True
    sc.render.bake.target = 'VERTEX_COLORS'
    sc.world = sc.world or bpy.data.worlds.new('W')
    sc.world.light_settings.distance = 4.0
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    col = me.color_attributes['Col']
    for i in range(len(col.data)):
        a = ao.data[i].color[0]
        k = 1 - strength * (1 - a)
        c = col.data[i].color
        col.data[i].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    me.color_attributes.remove(ao)
    me.color_attributes.active_color = me.color_attributes['Col']

def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for c in list(bpy.data.curves):
        bpy.data.curves.remove(c)

# ---------------------------------------------------------------- mái cong kiểu chùa Việt
class Roof:
    """Mái chóp cụt cong, bốn mặt dựng riêng để sống mái sắc gọn.
    a,b: nửa rộng/sâu ở mép mái; ridge: nửa dài nóc; H: cao; lift: đầu đao vểnh; flare: góc vươn ra."""
    def __init__(self, a, b, ridge, H, lift=1.0, flare=0.1, power=1.7, y0=0.0):
        self.a, self.b, self.ridge, self.H, self.lift, self.flare, self.power, self.y0 = a, b, ridge, H, lift, flare, power, y0

    def half(self, t):
        return self.a - (self.a - self.ridge) * t, self.b * (1 - t) + 0.03

    def point(self, x, z, t, ha, hb):
        dc = math.hypot(ha - abs(x), hb - abs(z))
        w = max(0.5, 0.22 * (ha + hb))
        corner = math.exp(-(dc / w) ** 2)
        y = self.y0 + self.H * (t ** self.power) + self.lift * corner * (1 - t) ** 2.4
        k = 1 + self.flare * corner * (1 - t)
        return Vector((x * k, y, z * k))

    def side(self, k, u, t):
        ha, hb = self.half(t)
        cs = [(-ha, hb), (ha, hb), (ha, -hb), (-ha, -hb)]
        (x0, z0), (x1, z1) = cs[k], cs[(k + 1) % 4]
        return self.point(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, t, ha, hb)

    def corner(self, k, t):
        return self.side(k, 0.0, t)

def roof(A, R, col, M=None, ridge_col=None, tile=0.07, tile_w=0.34, nv=9, thick=0.22, ends=True, finial=None, orn=None, flag=''):
    ridge_col = ridge_col if ridge_col is not None else col
    for k in range(4):
        L = 2 * (R.a if k % 2 == 0 else R.b)
        n = max(2, int(L / tile_w))
        nu = n * 2
        def fn(u, v, k=k, n=n):
            p = R.side(k, u, v)
            p.y += tile * abs(math.sin(u * n * math.pi)) * (1 - 0.7 * v)
            return tuple(p)
        A.surface(fn, nu, nv, col, M, thick=thick, smooth=False, flag=flag)
    # sống mái góc (bờ dải) và đầu đao cuộn, cỡ theo độ lớn mái
    sc = orn if orn is not None else max(0.45, min(1.0, R.H / 2.6))
    for k in range(4):
        pts = [R.corner(k, i / 10) + Vector((0, 0.1 * sc, 0)) for i in range(11)]
        A.tube(pts, [(0.15 - 0.05 * i / 10) * sc for i in range(11)], ridge_col, M, rseg=6)
        c = pts[0]
        d = Vector((c.x, 0, c.z)).normalized()
        curl = [c + (d * (0.22 * math.sin(a)) + Vector((0, 0.22 * (1 - math.cos(a)), 0)) - d * (0.12 * max(0, a - 1.6))) * sc for a in [i * 0.42 for i in range(9)]]
        A.tube(curl, [(0.17 - 0.012 * i) * sc for i in range(9)], ridge_col, M, rseg=6)
    # bờ nóc
    top = R.y0 + R.H
    if R.ridge > 0.2:
        A.box(R.ridge * 2 + 0.3 * sc, 0.32 * sc, 0.36 * sc, ridge_col, (M or Matrix()) @ T(0, top + 0.12 * sc, 0), bevel=0.05 * sc)
        if ends:
            for s in (-1, 1):
                # đầu kìm: cuộn cong vào trong
                base = Vector((s * (R.ridge + 0.1 * sc), top + 0.25 * sc, 0))
                pts = [base + Vector((-s * 0.3 * math.sin(a) * (1 - i / 16), 0.32 * (1 - math.cos(a)) * (1 - i / 22), 0)) * sc for i, a in enumerate([j * 0.36 for j in range(15)])]
                A.tube(pts, [(0.24 - 0.011 * i) * sc for i in range(15)], ridge_col, M, rseg=8)
    if finial:
        finial(A, Vector((0, top + 0.2, 0)))
