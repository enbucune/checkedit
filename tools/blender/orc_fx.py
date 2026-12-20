"""Hiệu ứng dùng chung cho đấu trường orc: ngọn lửa (cờ vật liệu e1.0 → shader cho lửa uốn lượn, chập chờn, tự sáng)."""
import math
from lib import T, R, S

TAU = math.pi * 2


def flame(A, x, y, z, s=1.0):
    """Ngọn lửa low-poly 3 lớp lưỡi lửa thuôn nhọn (cam đỏ ngoài, cam giữa, vàng lõi), gốc ở (x, y, z), cao ~1 m × s."""
    # lớp: (màu, số lưỡi, bán kính gốc, cao, vòng đặt, lệch góc, độ nghiêng ra ngoài)
    for col, n, r, h, ring, off, lean0 in ((0xff6a1a, 5, 0.13, 0.55, 0.27, 0.0, 0.42), (0xffa62a, 4, 0.12, 0.78, 0.14, 0.5, 0.22), (0xffe680, 3, 0.09, 1.0, 0.04, 0.25, 0.08)):
        for k in range(n):
            a = (k + off) / n * TAU
            hk = h * (0.75 + 0.5 * ((k * 7) % 3) / 2)
            lean = lean0 * (0.8 + 0.4 * (k % 2))
            M = T(x + math.cos(a) * ring * s, y, z + math.sin(a) * ring * s) @ R(ry=-a) @ R(rz=lean) @ S(s, s, s)
            A.cyl(0.0, r, hk, col, M @ T(0, hk * 0.5, 0), seg=5, flag='e1.0', smooth=False)
    A.sphere(0.3 * s, 0xff8a22, T(x, y + 0.05 * s, z) @ S(1, 0.45, 1), seg=7, rings=4, flag='e1.0', smooth=False)
