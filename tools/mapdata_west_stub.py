"""Dữ liệu tạm để chạy pipeline khi chưa có bản số hóa mapdata_west.py."""
_tiles = [
    (9, "Tuyết Phong", "Băng Thành", 542, 718, "#72a5d9"),
    (10, "Bắc Cốc", "Cốc Thành", 1182, 840, "#5ca3a0"),
    (11, "Thanh Lục", "Lục Bình", 412, 425, "#64b04e"),
    (12, "Nam Lâm", "Châu Giang", 1110, 425, "#3d8546"),
    (13, "Xích Sa", "Xích Thành", 1690, 585, "#d98c3a"),
    (14, "Hắc Nham", "Hắc Thành", 1645, 925, "#6b656e"),
    (15, "Hỏa Đảo", "Hỏa Cảng", 1546, 171, "#c95b48"),
]
REGIONS = [{"id": i, "name": region, "color": color,
            "poly": [(x-40, y-40), (x+40, y-40), (x+40, y+40), (x-40, y+40)]}
           for i, region, _, x, y, color in _tiles]
CITIES = [(city, x, y, "capital", i) for i, _, city, x, y, _ in _tiles]
ROADS = [["Băng Thành", "Cốc Thành"]]
RIVERS, LAKES, DECOR_RECTS, CLOUDS, FORCE_LAND, RANGES = [], [], [], [], [], []
