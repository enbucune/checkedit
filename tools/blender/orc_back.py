# Mặt sau lô vua (phía -Z trong hệ toạ độ mẫu, nhìn từ đại lộ phía sau đấu trường).
# Hệ toạ độ của mẫu orcRoyalBox: x phải, y lên, z ra phía SÂN ĐẤU; mặt sau nằm ở z ≈ -5.4 (âm = phía ngoài đấu trường).
# Mét thiết kế (vào thế giới nhân ORC_SCALE qua root.scale).
# Ràng buộc khung: x ∈ [-17, 17], y ∈ [0, 22], z ∈ [-10.5, -4.4]. Chân mọi khối chạm y = 0.
import math
from lib import T, R, S

# Bảng màu đá bazan và gỗ/sắt/vải orc
BASALT = 0x5e5751  # mặt sau quay về bắc; bù sáng bằng cờ f0.45 (arena_palette), màu chỉ sáng hơn mặt trước một chút
BASALT_DARK = 0x48423d
TUNNEL_DARK = 0x14100e
TRIM_DARK = 0x8a7f72
TRIM_MID = 0x998d7f
TRIM_LIGHT = 0xa89b8b
DARK_WOOD = 0x7a3826
WOOD = 0x8e5236
WOOD_TIP = 0x735237
IRON = 0x55555a
DARK_IRON = 0x2b2b2e
IVORY = 0xe8dcc0
RED = 0xa3261e
DARK_RED = 0x6e1a14
SKULL_DARK = 0x1e1410
FLAME = 0xff8a2a
FLAME_CORE = 0xffd260


def _add_skull_relief(A, x, y, z, scale=1.0, col=TRIM_LIGHT, eye_col=TUNNEL_DARK, horns=False):
    """Đầu lâu chạm nổi quay mặt về -Z (ngoài đấu trường)."""
    # Vòm sọ đa diện sắc nét (nhẹ tam giác)
    A.ico(0.29 * scale, col, T(x, y + 0.08 * scale, z) @ S(1.0, 1.05, 0.72), sub=0, smooth=False)
    # Xương hàm dưới
    A.box(0.32 * scale, 0.22 * scale, 0.22 * scale, col, T(x, y - 0.14 * scale, z - 0.02 * scale))
    # Hốc mắt và mũi tối
    for sx in (-1, 1):
        A.box(0.11 * scale, 0.10 * scale, 0.08 * scale, eye_col,
              T(x + sx * 0.10 * scale, y + 0.07 * scale, z - 0.18 * scale))
    A.box(0.07 * scale, 0.08 * scale, 0.08 * scale, eye_col,
          T(x, y - 0.04 * scale, z - 0.19 * scale))
    if horns:
        for sx in (-1, 1):
            pts = [
                (x + sx * 0.22 * scale, y + 0.14 * scale, z + 0.02 * scale),
                (x + sx * 0.44 * scale, y + 0.26 * scale, z - 0.06 * scale),
                (x + sx * 0.56 * scale, y + 0.46 * scale, z - 0.16 * scale),
            ]
            A.tube(pts, [0.09 * scale, 0.055 * scale, 0.02 * scale], IVORY, rseg=4, smooth=False, caps=True)


def _add_arch_bay(A, cx, cy, w, h, z_wall, rim_col=TRIM_MID, accent_col=TRIM_LIGHT):
    """Ô vòm tối ăn sâu vào tường, viền vòm đá sáng rõ nét khi ở trong bóng râm."""
    # Lòng vòm tối (giữ tông 0x14100e)
    A.box(w, h, 0.28, TUNNEL_DARK, T(cx, cy, z_wall - 0.02))
    # Nền bậu cửa dưới vòm
    A.box(w + 0.55, 0.26, 0.48, accent_col, T(cx, cy - h * 0.5 - 0.04, z_wall - 0.18))
    # Hai trụ đá viền bên
    for sx in (-1, 1):
        A.box(0.32, h + 0.1, 0.34, rim_col, T(cx + sx * (w * 0.5 + 0.14), cy, z_wall - 0.14))
        A.box(0.42, 0.26, 0.42, accent_col, T(cx + sx * (w * 0.5 + 0.14), cy + h * 0.22, z_wall - 0.18))
    # Cung vòm tròn trên đỉnh + đá khoá giữa
    segs = 6
    rx = w * 0.5 + 0.14
    ry = 0.95
    y0 = cy + h * 0.24
    pts = []
    for i in range(segs + 1):
        a = math.pi * (i / segs)
        pts.append((cx + math.cos(a) * rx, y0 + math.sin(a) * ry, z_wall - 0.16))
    A.tube(pts, 0.24, rim_col, rseg=4, smooth=False, caps=True)
    # Các viên đá viền sáng xen kẽ quanh cung vòm
    for i in (1, segs - 1):
        a = math.pi * (i / segs)
        vx = cx + math.cos(a) * (rx + 0.04)
        vy = y0 + math.sin(a) * (ry + 0.04)
        A.box(0.30, 0.34, 0.32, accent_col, T(vx, vy, z_wall - 0.18) @ R(rz=a - math.pi / 2))
    # Đá khoá đỉnh vòm
    A.box(0.42, 0.56, 0.42, accent_col, T(cx, y0 + ry + 0.05, z_wall - 0.22))


def _add_side_buttress(A, bx, z_wall=-5.45):
    """Trụ tháp ốp bên (nhô ra 1.85 m so với tường), đỉnh bậc cấp có răng cưa."""
    depth = 2.35  # từ -4.95 đến -7.30
    z_center = z_wall + 0.50 - depth * 0.5  # -6.125
    z_front = z_center - depth * 0.5        # -7.30

    # Chân đế trụ chạm y = 0
    A.box(3.7, 1.1, depth + 0.45, TRIM_DARK, T(bx, 0.55, z_center - 0.12))
    A.box(3.85, 0.24, depth + 0.55, TRIM_LIGHT, T(bx, 1.12, z_center - 0.14))
    # Thân trụ bazan chính
    A.box(3.15, 13.5, depth, BASALT, T(bx, 7.85, z_center))
    # Đá góc (quoins) tông sáng hai cạnh trụ để bắt sáng tốt trong bóng râm
    for qy in (2.2, 4.8, 7.6, 10.4, 13.2):
        qw = 0.64 if int(qy) % 2 == 0 else 0.46
        for sx in (-1, 1):
            A.box(qw, 1.15, 0.28, TRIM_LIGHT if int(qy) % 2 == 0 else TRIM_MID,
                  T(bx + sx * (1.58 - qw * 0.35), qy, z_front - 0.04))
    # Gờ ngang chia tầng trên trụ
    for gy in (6.15, 12.15, 14.55):
        A.box(3.55, 0.42, depth + 0.36, TRIM_LIGHT if gy > 10 else TRIM_MID,
              T(bx, gy, z_center - 0.08))
    # Đỉnh bậc cấp thu nhỏ dần
    A.box(2.75, 1.25, depth - 0.25, BASALT, T(bx, 15.25, z_center + 0.10))
    A.box(2.98, 0.28, depth - 0.05, TRIM_LIGHT, T(bx, 15.92, z_center + 0.05))
    A.box(2.40, 0.95, depth - 0.50, BASALT, T(bx, 16.45, z_center + 0.20))
    # Hàng răng cưa (merlons) trên đỉnh trụ
    for mx in (-0.95, 0.0, 0.95):
        mh = 1.05 if mx == 0 else 0.85
        A.box(0.68, mh, 0.62, BASALT, T(bx + mx, 16.92 + mh * 0.5, z_front + 0.62))
        A.box(0.76, 0.20, 0.70, TRIM_LIGHT, T(bx + mx, 16.92 + mh + 0.06, z_front + 0.62))
    # Cọc nhọn chiến tranh hai góc đỉnh trụ
    for sx in (-1, 1):
        px = bx + sx * 0.95
        A.cyl(0.11, 0.14, 1.35, WOOD, T(px, 18.4, z_front + 0.62), seg=5)
        A.cyl(0.015, 0.12, 0.50, WOOD_TIP, T(px, 19.3, z_front + 0.62), seg=5)
    return z_front


def _add_banner(A, cx, top_y, z_front, width=2.4, height=5.8):
    """Cờ đỏ lớn (≥ 2 × 5 m, màu 0xa3261e), mép dưới rách răng cưa, đầu lâu tối."""
    zf = z_front - 0.14
    # Giá treo gỗ ngang + chốt sắt
    A.cyl(0.09, 0.09, width + 0.55, DARK_WOOD, T(cx, top_y - 0.05, zf) @ R(rz=math.pi / 2), seg=6)
    for sx in (-1, 1):
        A.ico(0.14, IRON, T(cx + sx * (width * 0.5 + 0.28), top_y - 0.05, zf), sub=0, smooth=False)
        # Giá đỡ sắt ghim vào trụ đá
        A.box(0.14, 0.16, 0.34, IRON, T(cx + sx * (width * 0.5 - 0.2), top_y - 0.05, zf + 0.16))
    # Thân cờ liền phía trên
    body_h = height * 0.76
    body_cy = top_y - 0.12 - body_h * 0.5
    A.box(width, body_h, 0.07, RED, T(cx, body_cy, zf))
    # Viền tối hai bên
    for sx in (-1, 1):
        A.box(0.14, body_h, 0.08, DARK_RED, T(cx + sx * (width * 0.5 - 0.07), body_cy, zf))
    # Dải vải rách răng cưa phía dưới (đạt tổng dài ~height)
    teeth = [(-0.90, 1.25), (-0.45, 0.85), (0.0, 1.38), (0.45, 0.92), (0.90, 1.15)]
    y_edge = top_y - 0.12 - body_h
    tw = width / len(teeth)
    for tx, th in teeth:
        A.box(tw * 0.94, th, 0.07, RED, T(cx + tx, y_edge - th * 0.5, zf))
        A.cyl(0.015, tw * 0.48, 0.36, DARK_RED,
              T(cx + tx, y_edge - th - 0.16, zf) @ R(rx=math.pi), seg=4, smooth=False)
    # Biểu tượng đầu lâu tối trên lá cờ (quay về -Z)
    sy = body_cy + 0.28
    A.ico(0.46, SKULL_DARK, T(cx, sy, zf - 0.05) @ S(1.0, 1.15, 0.26), sub=0, smooth=False)
    A.box(0.44, 0.42, 0.08, SKULL_DARK, T(cx, sy - 0.44, zf - 0.05))
    for sx in (-1, 1):
        A.box(0.16, 0.14, 0.10, RED, T(cx + sx * 0.18, sy + 0.05, zf - 0.17))
    # Hai sừng nhỏ trên biểu tượng đầu lâu
    for sx in (-1, 1):
        A.cyl(0.02, 0.09, 0.36, SKULL_DARK,
              T(cx + sx * 0.46, sy + 0.34, zf - 0.05) @ R(rz=-sx * 0.65), seg=4, smooth=False)


def _add_shield_axes(A, cx, cy, z_front):
    """Khiên tròn + 2 rìu chéo gắn mặt trước trụ giữa."""
    z_axe = z_front - 0.12
    z_sh = z_front - 0.26
    # 2 rìu chiến chéo sau khiên
    for side in (-1, 1):
        rot = R(rz=side * math.radians(38))
        # Cán rìu dài
        A.cyl(0.08, 0.095, 4.4, DARK_WOOD, T(cx, cy, z_axe) @ rot, seg=6)
        # Đầu lưỡi rìu hai bên (trên đỉnh cán)
        for bx in (-1, 1):
            M_blade = T(cx, cy, z_axe) @ rot @ T(bx * 0.38, 1.55, 0)
            A.box(0.68, 0.88, 0.08, IRON, M_blade, bevel=0.02)
            A.box(0.18, 0.96, 0.09, TRIM_LIGHT, M_blade @ T(bx * 0.32, 0, 0))
        # Đai bịt đáy cán
        A.cyl(0.11, 0.11, 0.26, IRON, T(cx, cy, z_axe) @ rot @ T(0, -2.05, 0), seg=6)
    # Thân khiên tròn gỗ bọc viền sắt
    A.cyl(1.32, 1.32, 0.18, DARK_RED, T(cx, cy, z_sh) @ R(rx=math.pi / 2), seg=10)
    A.torus(1.30, 0.12, IRON, T(cx, cy, z_sh - 0.04), seg=10, rseg=4, smooth=False)
    # Thanh chữ thập sắt + đinh tán trên mặt khiên
    A.box(2.45, 0.20, 0.10, DARK_IRON, T(cx, cy, z_sh - 0.09))
    A.box(0.20, 2.45, 0.10, DARK_IRON, T(cx, cy, z_sh - 0.09))
    for i in range(8):
        a = i * math.pi / 4
        A.box(0.11, 0.11, 0.09, TRIM_LIGHT,
              T(cx + math.cos(a) * 1.12, cy + math.sin(a) * 1.12, z_sh - 0.13) @ R(rz=a))
    # Chóp sắt nhọn giữa khiên
    A.cyl(0.04, 0.36, 0.34, IRON, T(cx, cy, z_sh - 0.22) @ R(rx=-math.pi / 2), seg=7, smooth=False)


def _add_torch(A, x, y, z):
    """Đuốc sắt gắn tường + lửa phát sáng g0.9 (cùng quy ước màu với orcarena.py)."""
    # Giá sắt ghim vào trụ cổng
    A.box(0.18, 0.16, 0.48, DARK_IRON, T(x, y - 0.42, z + 0.22))
    # Cán đuốc gỗ nghiêng nhẹ ra ngoài (-Z)
    A.cyl(0.085, 0.065, 1.05, DARK_WOOD, T(x, y, z) @ R(rx=-0.16), seg=6)
    # Bầu lửa sắt
    A.cyl(0.26, 0.14, 0.32, IRON, T(x, y + 0.48, z - 0.07), seg=6, smooth=False)
    A.torus(0.25, 0.04, DARK_IRON, T(x, y + 0.60, z - 0.07) @ R(rx=math.pi / 2), seg=8, rseg=4, smooth=False)
    # Ngọn lửa 2 lớp bắt chéo phát sáng g0.9
    for ang in (0.0, math.pi / 2):
        M = T(x, y + 0.88, z - 0.07) @ R(ry=ang)
        A.box(0.38, 0.56, 0.05, FLAME, M @ R(rz=0.12), flag='e0.9')
        A.cyl(0.015, 0.18, 0.40, FLAME, T(x, y + 1.24, z - 0.07) @ R(ry=ang), seg=4, flag='e0.9', smooth=False)
        A.box(0.20, 0.34, 0.04, FLAME_CORE, T(x, y + 0.84, z - 0.07) @ R(ry=ang), flag='e0.9')


def _add_gate_tusk(A, side, x0, z0):
    """Ngà cong cao ~4.8 m kẹp hai bên cửa hậu, gốc cắm bệ đá tại y = 0."""
    # Bệ đá đỡ gốc ngà
    A.box(0.95, 0.65, 0.95, TRIM_DARK, T(x0, 0.325, z0))
    pts = []
    rads = []
    segs = 8
    for i in range(segs + 1):
        t = i / segs
        px = x0 + side * (0.35 * t - 0.95 * (t ** 2))
        py = 0.25 + 4.55 * math.sin(t * math.pi * 0.52)
        pz = z0 - 1.55 * (t ** 1.35) + 0.55 * (t ** 3)
        pts.append((px, py, pz))
        rads.append(0.34 * (1.0 - 0.84 * t))
    A.tube(pts, rads, IVORY, rseg=5, smooth=False, caps=True)
    # 2 đai sắt quấn quanh ngà
    for idx in (2, 5):
        p = pts[idx]
        r = rads[idx] + 0.04
        A.cyl(r, r, 0.22, IRON, T(p[0], p[1], p[2]) @ R(rz=side * 0.12), seg=6, smooth=False)


def royal_back(A):
    """Vẽ mặt sau lô vua vào asset A (orcRoyalBox)."""
    z_wall = -5.45  # Mặt trước của bức tường lõm (lùi vào sau các trụ)
    z_bt_front = -7.50  # Mặt ngoài của trụ cổng giữa (nhô > 2.0 m)

    # 1. TƯỜNG ĐÁ BAZAN LÕM & CHÂN ĐẾ (rộng 22.2 m, nằm gọn trong z ∈ [-5.45, -4.45])
    A.box(22.2, 16.4, 1.0, BASALT, T(0, 8.2, -4.95))
    A.box(22.6, 0.90, 1.35, BASALT_DARK, T(0, 0.45, -5.12))
    A.box(22.7, 0.24, 1.48, TRIM_LIGHT, T(0, 0.92, -5.18))

    # Gờ mạch đá ngang sáng màu giúp mảng tường trong bóng râm tách khối rõ
    for my in (2.8, 4.6, 8.2, 10.6, 14.3):
        A.box(22.2, 0.14, 0.16, TRIM_DARK if my < 10 else TRIM_MID, T(0, my, z_wall - 0.03))
    # Gờ chính phân tầng
    A.box(22.6, 0.46, 0.85, TRIM_MID, T(0, 6.05, z_wall - 0.26))
    A.box(22.6, 0.46, 0.85, TRIM_LIGHT, T(0, 12.15, z_wall - 0.26))
    A.box(22.6, 0.42, 0.95, TRIM_LIGHT, T(0, 16.35, z_wall - 0.28))

    # 2. HAI TẦNG VÒM TỐI (x = ±4.2 giữa các trụ, thêm 2 vòm hẹp ±10.3 ở cánh ngoài)
    for ax in (-4.2, 4.2):
        _add_arch_bay(A, ax, 3.05, 2.75, 3.65, z_wall, rim_col=TRIM_MID, accent_col=TRIM_LIGHT)
        _add_arch_bay(A, ax, 9.55, 2.75, 3.65, z_wall, rim_col=TRIM_LIGHT, accent_col=TRIM_LIGHT)
    for ax in (-10.35, 10.35):
        _add_arch_bay(A, ax, 3.15, 0.95, 3.3, z_wall, rim_col=TRIM_MID, accent_col=TRIM_LIGHT)
        _add_arch_bay(A, ax, 9.55, 0.95, 3.3, z_wall, rim_col=TRIM_MID, accent_col=TRIM_LIGHT)

    # 2b. Cột gỗ nâu đỏ đai sắt giữa các ô vòm như ảnh mẫu (vòng 37)
    for cx in (-12.1, -6.15, 6.15, 12.1):
        A.cyl(0.40, 0.46, 16.2, DARK_WOOD, T(cx, 8.1, z_wall - 0.48), seg=7)
        for by in (1.6, 4.6, 7.6, 10.9, 14.4):
            A.cyl(0.47, 0.48, 0.26, IRON, T(cx, by, z_wall - 0.48), seg=7)
            A.box(0.16, 0.16, 0.12, TRIM_LIGHT, T(cx, by, z_wall - 0.98))

    # 3. TRỤ THÁP ỐP BÊN (x = -8, +8) + CỜ ĐỎ LỚN (≥ 2 × 5 m)
    for bx in (-8.0, 8.0):
        side_front = _add_side_buttress(A, bx, z_wall=z_wall)
        _add_banner(A, bx, 13.15, side_front, width=2.45, height=5.8)

    # 4. TRỤ THÁP GIỮA (x = 0) & CỬA HẬU CỦA VUA
    # Hai trụ đá lớn kẹp cửa hậu (x = ±2.05, từ z = -4.95 đến -7.50)
    for sx in (-1, 1):
        A.box(1.55, 5.4, 2.55, BASALT, T(sx * 2.15, 2.7, -6.22))
        A.box(1.85, 1.1, 2.85, TRIM_DARK, T(sx * 2.15, 0.55, -6.32))
        A.box(1.92, 0.24, 2.95, TRIM_LIGHT, T(sx * 2.15, 1.12, -6.34))
        # Đá góc sáng hai bên trụ cổng
        for qy in (1.6, 2.7, 3.8, 4.9):
            A.box(0.54, 0.72, 0.28, TRIM_LIGHT if int(qy) % 2 == 0 else TRIM_MID,
                  T(sx * 2.68, qy, z_bt_front - 0.04))

    # Khối thân tháp giữa phía trên cửa hậu (y = 5.4..15.6)
    A.box(5.85, 10.2, 2.55, BASALT, T(0, 10.5, -6.22))
    # Đá góc sáng chạy dọc hai cạnh trụ giữa
    for qy in (7.4, 9.8, 13.6):
        for sx in (-1, 1):
            A.box(0.66, 1.15, 0.30, TRIM_LIGHT, T(sx * 2.62, qy, z_bt_front - 0.04))
    # Gờ ngang nhấn khối trên trụ giữa
    A.box(6.25, 0.46, 2.95, TRIM_MID, T(0, 6.05, -6.32))
    A.box(6.25, 0.46, 2.95, TRIM_LIGHT, T(0, 12.15, -6.32))
    A.box(6.25, 0.44, 2.92, TRIM_LIGHT, T(0, 15.65, -6.30))

    # Đỉnh bậc cấp & răng cưa trụ giữa (cao hơn trụ bên để nhấn trục chính)
    A.box(4.85, 1.45, 2.25, BASALT, T(0, 16.45, -6.08))
    A.box(5.15, 0.30, 2.45, TRIM_LIGHT, T(0, 17.22, -6.12))
    A.box(3.85, 1.10, 1.95, BASALT, T(0, 17.85, -5.92))
    for mx in (-1.40, 0.0, 1.40):
        mh = 1.25 if mx == 0 else 0.95
        A.box(0.78, mh, 0.68, BASALT, T(mx, 18.40 + mh * 0.5, -6.52))
        A.box(0.88, 0.22, 0.78, TRIM_LIGHT, T(mx, 18.40 + mh + 0.07, -6.52))
    for sx in (-1, 1):
        A.cyl(0.13, 0.16, 1.55, WOOD, T(sx * 1.40, 20.1, -6.52), seg=5)
        A.cyl(0.015, 0.13, 0.55, WOOD_TIP, T(sx * 1.40, 21.1, -6.52), seg=5)

    # Khiên tròn + rìu chéo gắn trên mặt trụ giữa
    _add_shield_axes(A, 0.0, 9.25, z_bt_front)

    # 3 bậc đá trước cửa hậu (chân mọi bậc chạm y = 0)
    steps = [
        (4.30, 0.66, 0.95, -7.52),
        (4.95, 0.44, 0.90, -8.35),
        (5.60, 0.22, 0.90, -9.15),
    ]
    for sw, sh, sd, sz in steps:
        A.box(sw, sh, sd, BASALT_DARK, T(0, sh * 0.5, sz))
        A.box(sw + 0.08, 0.09, 0.22, TRIM_LIGHT, T(0, sh - 0.02, sz - sd * 0.5 + 0.08))

    # Lòng tối sau cửa & 2 cánh cửa gỗ dày đóng kín có nẹp + đinh tán sắt
    A.box(2.90, 4.75, 0.55, TUNNEL_DARK, T(0, 2.38, -5.65))
    for sx in (-1, 1):
        dx = sx * 0.68
        A.box(1.32, 3.85, 0.28, DARK_WOOD, T(dx, 2.58, -6.65))
        # Gờ nẹp gỗ dọc mép trong cánh cửa
        A.box(0.18, 3.85, 0.34, WOOD, T(sx * 0.14, 2.58, -6.69))
        # 3 nẹp sắt ngang + đinh tán sắt
        for by in (1.28, 2.58, 3.88):
            A.box(1.30, 0.22, 0.09, IRON, T(dx, by, -6.81))
            for rx in (-0.42, 0.0, 0.42):
                A.box(0.09, 0.09, 0.08, TRIM_LIGHT, T(dx + rx, by, -6.86))
        # Vòng gõ cửa sắt
        A.torus(0.18, 0.038, IRON, T(sx * 0.30, 2.22, -6.85), seg=8, rseg=4, smooth=False)

    # Khung đá vòm cửa hậu + đá khoá đầu lâu (keystone đầu lâu)
    arch_pts = []
    for i in range(9):
        a = math.pi * (i / 8)
        arch_pts.append((math.cos(a) * 1.56, 4.10 + math.sin(a) * 1.25, -7.28))
    A.tube(arch_pts, 0.36, TRIM_MID, rseg=5, smooth=False, caps=True)
    for i in (1, 3, 5, 7):
        a = math.pi * (i / 8)
        A.box(0.36, 0.44, 0.46, TRIM_LIGHT,
              T(math.cos(a) * 1.62, 4.10 + math.sin(a) * 1.32, -7.35) @ R(rz=a - math.pi / 2))
    # Đá khoá lớn + đầu lâu có sừng
    A.box(0.86, 1.02, 0.62, TRIM_LIGHT, T(0, 5.45, -7.42))
    _add_skull_relief(A, 0.0, 5.45, -7.72, scale=1.35, col=IVORY, eye_col=TUNNEL_DARK, horns=True)

    # 2 đuốc lớn kẹp cửa hậu & 2 ngà cong 4–5 m
    for sx in (-1, 1):
        _add_torch(A, sx * 2.25, 3.05, -7.82)
        _add_gate_tusk(A, sx, sx * 3.15, -7.55)

    # 5. DIỀM CHẠM NGANG SUỐT CHIỀU RỘNG
    def _frieze_z(x):
        if abs(x) <= 3.05:
            return z_bt_front - 0.14
        if 6.3 <= abs(x) <= 9.7:
            return -7.46
        return z_wall - 0.64

    # 5a. Dải răng cưa zigzag (quanh y = 6.45)
    for i in range(23):
        fx = -10.45 + i * 0.95
        fz = _frieze_z(fx)
        A.box(0.54, 0.54, 0.24, TRIM_LIGHT if i % 2 == 0 else TRIM_MID,
              T(fx, 6.45, fz) @ R(rz=math.pi / 4))

    # 5b. Dải hàng đầu lâu chạm nổi (quanh y = 12.75)
    A.box(22.6, 0.18, 0.42, TRIM_DARK, T(0, 13.15, z_wall - 0.35))
    for i in range(13):
        sx = -10.2 + i * 1.7
        sz = _frieze_z(sx)
        # Bỏ các đầu lâu trùng vùng cờ đỏ hai trụ bên để không đâm xuyên mép cờ
        if 6.4 <= abs(sx) <= 9.5:
            continue
        _add_skull_relief(A, sx, 12.72, sz, scale=0.80, col=TRIM_LIGHT, eye_col=TUNNEL_DARK)

    # 6. HÀNG CỌC NHỌN ĐỈNH TƯỜNG (chừa khoảng trụ giữa)
    for k in range(15):
        px = -10.5 + k * 1.5
        if abs(px) < 2.4:
            continue
        A.cyl(0.13, 0.17, 1.5, WOOD, T(px, 17.25, -4.98), seg=5)
        A.cyl(0.015, 0.14, 0.55, WOOD_TIP, T(px, 18.25, -4.98), seg=5)
