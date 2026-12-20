"""Localize the painted atlas and extend it over the terrain in world.json."""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

from generate import BRIDGE, painted_north

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/data"
NAMES = dict(re.findall(r'"([^"]+)": "([^"]+)"', (ROOT / "src/ja.js").read_text()))
BOLD = "/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc"
REGULAR = "/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc"
INK, CREAM = (52, 38, 28), (246, 238, 214)


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, weight):
    return a + np.asarray(weight)[..., None] * (b - a)


def as_image(rgb):
    return Image.fromarray(np.uint8(np.clip(rgb + 0.5, 0, 255)))


def localize_original(source, world):
    """Work in the original coordinate frame, including its title and legend."""
    rgb = np.asarray(source, dtype=np.float32)
    lum = rgb.mean(2)
    w, h = source.size
    mask = np.zeros((h, w), bool)
    labels = []

    def erase(x0, y0, x1, y1, light=False):
        x0, x1 = np.clip((int(x0), int(x1)), 0, w)
        y0, y1 = np.clip((int(y0), int(y1)), 0, h)
        value = lum[y0:y1, x0:x1]
        if light:
            # Sea lettering is translucent ivory with a dark offset shadow.
            ink = (value > 120) & (value > nd.median_filter(value, 9) + 12)
            mask[y0:y1, x0:x1] |= nd.binary_dilation(ink, iterations=3)
            return
        ink = value < 85
        nearby = nd.binary_dilation(ink, iterations=3)
        halo = nearby & (value > 150)
        mask[y0:y1, x0:x1] |= nd.binary_dilation(ink) | halo
        ys, xs = np.nonzero(ink)
        if len(xs):
            return x0 + (int(xs.min()) + int(xs.max())) / 2, y0 + (int(ys.min()) + int(ys.max())) / 2
        return (x0 + x1) / 2, (y0 + y1) / 2

    caps = {c["region"]: c for c in world["cities"] if c["kind"] == "capital"}
    for c in world["cities"]:
        x, y = c["x"], c["y"]
        inside = 0 <= x < w
        if c["kind"] == "capital":
            if inside:
                erase(x + 10, y - 11, x + 100, y + 11)
            labels.append((NAMES[c["name"]], x + 12, y, "cap"))
        else:
            if inside:
                erase(x - 5, y - 28, x + 86, y - 3)
            labels.append((NAMES[c["name"]], x + 2, y - 16, "city"))

    for region in world["regions"]:
        c = caps[region["id"]]
        x, y = c["x"], c["y"]
        if 0 <= x < w:
            x, y = erase(x - 85, y - 68, x + 140, y - 13)
        else:
            y -= 43
        labels.append((NAMES[region["name"]], x, y, "region"))

    for sea in world["seas"]:
        x, y = sea["x"], sea["y"]
        if 0 <= x < w:
            erase(x - 80, y - 30, x + 75, y + 30, light=True)
        labels.append((NAMES[sea["name"]], x, y, "sea"))

    erase(62, 37, 364, 86)
    # Lift lettering off the parchment without disturbing fibers, the key's
    # symbols or its horizontal rule. Even the pale fringes of the ink count.
    for x0, y0, x1, y1 in [(64, 783, 162, 804), (73, 812, 185, 1032)]:
        paper_text = lum[y0:y1, x0:x1] < 191
        mask[y0:y1, x0:x1] |= nd.binary_dilation(paper_text, iterations=2)
    nearest = nd.distance_transform_edt(mask, return_distances=False, return_indices=True)
    filled = nd.gaussian_filter(rgb[tuple(nearest)], sigma=(3, 3, 0))
    result = as_image(np.where(mask[..., None], filled, rgb))

    draw = ImageDraw.Draw(result)
    draw.text((105, 794), "凡例", font=ImageFont.truetype(BOLD, 16), fill=INK, anchor="mm")
    items = ["首都", "大都市", "都市・町", "国境", "幹線道路", "地方道", "川・湖",
             "山脈", "森林", "平野", "丘陵・高原", "沼地", "砂漠", "湿地"]
    rows = (820, 836, 852, 867, 882, 897, 911, 926, 942, 957, 972, 988, 1005, 1023)
    for item, y in zip(items, rows):
        draw.text((76, y), item, font=ImageFont.truetype(REGULAR, 11), fill=INK, anchor="lm")
    draw.text((215, 72), "世界地図", font=ImageFont.truetype(BOLD, 40), fill=INK, anchor="mm")
    return result, labels


# Interior swatches at original map resolution. Keeping whole brushstrokes
# preserves the scale and orientation of trees, fields and mountain hatching.
SWATCHES = {
    "plain": [(607, 490, 659, 521), (573, 407, 611, 434), (727, 183, 774, 214)],
    "hill": [(783, 46, 838, 82), (910, 62, 956, 99), (784, 71, 837, 106)],
    "forest": [(691, 112, 746, 166), (855, 113, 902, 156), (669, 140, 714, 183)],
    "red": [(281, 561, 339, 605), (192, 540, 227, 576), (308, 555, 366, 600)],
    "rock": [(393, 703, 473, 748), (948, 653, 1014, 706), (417, 660, 477, 713)],
    "snow": [(501, 74, 565, 121), (524, 636, 592, 685)],
    "sand": [(1093, 315, 1166, 369), (1115, 325, 1179, 362)],
}


def quilt(rgb, boxes, side, shape, rng, ocean_origins=None):
    """Overlap patches with feathered edges, at their native brush scale."""
    h, w = shape
    stride = side * 2 // 3
    ramp = smooth(0, side - stride, np.minimum(np.arange(side) + 1, side - np.arange(side)))
    brush = np.outer(ramp, ramp).astype(np.float32)
    canvas = np.zeros((h + side * 2, w + side * 2, 3), np.float32)
    weights = np.zeros(canvas.shape[:2], np.float32)
    for y in range(0, h + side, stride):
        for x in range(0, w + side, stride):
            if ocean_origins is None:
                x0, y0, x1, y1 = boxes[rng.integers(len(boxes))]
                sx = rng.integers(x0, x1 - side + 1)
                sy = rng.integers(y0, y1 - side + 1)
            else:
                sy, sx = ocean_origins[rng.integers(len(ocean_origins))]
            patch = rgb[sy:sy + side, sx:sx + side]
            canvas[y:y + side, x:x + side] += patch * brush[..., None]
            weights[y:y + side, x:x + side] += brush
    window = np.s_[side:side + h, side:side + w]
    return canvas[window] / weights[window][..., None]


def ocean_samples(rgb, world):
    # Only borrow uninterrupted open-water strokes. Exclude blue text halos,
    # parchment and the title/legend before accepting a whole square of paint.
    r, g, b = rgb.transpose(2, 0, 1)
    valid = (b - r > 25) & (g - r > 15) & (b >= g - 5)
    valid[:18] = valid[-22:] = False
    valid[:, :20] = valid[:, -20:] = False
    for s in world["seas"]:
        x, y = s["x"], s["y"]
        if 0 <= x < rgb.shape[1]:
            valid[y - 32:y + 33, max(0, x - 84):x + 84] = False
    side = 45
    centers = np.argwhere(nd.uniform_filter(valid.astype("f"), side) > 0.9999)
    return centers - side // 2


def sample_tone(rgb, box, quantile, water_only=False):
    x0, y0, x1, y1 = box
    pixels = rgb[y0:y1, x0:x1].reshape(-1, 3)
    if water_only:
        pixels = pixels[(pixels[:, 2] - pixels[:, 0] > 24) & (pixels[:, 1] - pixels[:, 0] > 22)]
    order = np.argsort(pixels.mean(1))
    # Median of a small luminance band keeps WebP chroma noise out of fine lines.
    lo, hi = np.clip([quantile - 0.025, quantile + 0.025], 0, 1) * (len(order) - 1)
    return np.median(pixels[order[int(lo):int(hi) + 1]], axis=0)


def load_terrain(world):
    grid = (world["height"], world["width"])
    size = (world["srcWidth"], world["srcHeight"])
    raw = np.fromfile(DATA / "height.bin", dtype="<u2").reshape(grid)
    height = raw.astype(np.float32) * ((world["hMax"] - world["hMin"]) / 65535) + world["hMin"]

    def resize(array):
        return np.asarray(Image.fromarray(array).resize(size, Image.Resampling.BILINEAR))

    terrain = {"height": resize(height), "coverage": resize((height > 0).astype(np.float32))}
    for name in ("biome", "water", "region"):
        with Image.open(DATA / (name + ".png")) as layer:
            if layer.size != grid[::-1]:
                raise ValueError(f"Unexpected {name} dimensions {layer.size}")
            if name == "region":
                terrain[name] = np.asarray(layer.getchannel("R").resize(size, Image.Resampling.NEAREST)) // world["regionStep"]
            else:
                terrain[name] = np.asarray(layer.resize(size, Image.Resampling.LANCZOS), dtype=np.float32) / 255
    return terrain


def paint_strip(rgb, terrain, ocean_origins, rng):
    z = terrain["height"]
    land = terrain["coverage"] >= 0.5
    forest, desert, red = terrain["biome"].transpose(2, 0, 1)
    cold, road, river = terrain["water"].transpose(2, 0, 1)
    coast = nd.distance_transform_edt(land) - nd.distance_transform_edt(~land)
    coast = nd.gaussian_filter(coast.astype("f"), 0.75)
    grain = rng.normal(size=z.shape).astype("f")
    # Irregular nib at the shoreline; all inks use the same shoreline geometry.
    nib = 1.4 * nd.gaussian_filter(grain, 0.8) + 0.9 * (terrain["coverage"] - 0.5)
    coast += nib
    ocean = quilt(rgb, None, 45, z.shape, rng, ocean_origins)
    deep = sample_tone(rgb, (390, 1015, 525, 1064), 0.49, True)
    shelf = sample_tone(rgb, (975, 875, 1220, 985), 0.72, True)
    shallows = smooth(-1320, -110, z) * 0.68 + smooth(-18, -1, coast) * 0.32
    weave = ocean - nd.gaussian_filter(ocean, (8, 8, 0))
    sea = mix(deep, shelf, shallows) + weave * 1.12
    sea += (nd.gaussian_filter(ocean, (6, 6, 0)) - np.median(ocean, axis=(0, 1))) * 0.58

    def material(name, side):
        return quilt(rgb, SWATCHES[name], side, z.shape, rng)

    ground = material("plain", 27)
    ground = mix(ground, material("red", 34), red)
    ground = mix(ground, material("hill", 32), smooth(230, 950, z) * (1 - red * 0.85))
    ground = mix(ground, material("forest", 34), nd.gaussian_filter(forest, 1.6) * 0.92)
    if desert.max() > 0:
        ground = mix(ground, material("sand", 36), desert)
    relief = nd.gaussian_filter(np.maximum(z, 0), 2.2)
    dy, dx = np.gradient(relief)
    rock = smooth(1050, 2450, relief + np.hypot(dy, dx) * 4)
    ground = mix(ground, material("rock", 44), rock * (1 - desert * 0.8))
    snow = smooth(2900, 4400, z + cold * 1300)
    ground = mix(ground, material("snow", 46), snow)
    # A northwest light catches facing slopes. Soften it near the surf, where
    # the abrupt drop to the sea otherwise casts an artificial dark ring.
    ground += (25 * np.tanh((dx * 0.8 + dy) / 55) * smooth(1, 7, coast))[..., None]

    # The lake, road and key on the painted sheet supply the cartographic inks.
    river_blue = sample_tone(rgb, (788, 529, 813, 555), 0.57, True)
    river_ink = sample_tone(rgb, (788, 529, 813, 555), 0.06, True)
    road_ink = sample_tone(rgb, (37, 879, 65, 885), 0.04)
    road_light = sample_tone(rgb, (37, 879, 65, 885), 0.74)
    ground = mix(ground, river_ink, nd.maximum_filter(river, 3) * 0.69)
    ground = mix(ground, river_blue + weave * 0.22, river)
    ground = mix(ground, road_ink, nd.maximum_filter(road, 3) * 0.67)
    ground = mix(ground, road_light, np.clip(road * 1.18, 0, 1))

    # Dark landward bank, pale surf and short broken whitecaps on the shelf.
    shore_ink = sample_tone(rgb, (1350, 348, 1390, 396), 0.13)
    foam = sample_tone(rgb, (1350, 348, 1390, 396), 0.95)
    ripple = nd.gaussian_filter(grain, (1.5, 3)) * 15 + weave[..., 1] * 0.13
    breaker = np.exp(-((coast + 4.5 + ripple) / 0.95) ** 2) * smooth(-0.2, 1.3, ripple)
    sea = mix(sea, foam, breaker * 0.52)
    surface = mix(sea, ground, smooth(-0.7, 0.7, coast))
    surface = mix(surface, foam, np.exp(-((coast + 0.9) / 1.25) ** 2) * 0.93)
    surface = mix(surface, shore_ink, np.exp(-((coast - 1) / 0.9) ** 2) * 0.82)

    # Region IDs extend across the sea in region.png. Trace the land territory
    # itself, including coast-facing borders, with the atlas's two-stroke line.
    territory = land & (terrain["region"] == 8)
    if territory.any():
        edge = nd.distance_transform_edt(territory) - nd.distance_transform_edt(~territory)
        edge = nd.gaussian_filter(edge.astype("f"), 0.75) + nib
        border = sample_tone(rgb, (36, 864, 66, 871), 0.035)
        highlight = sample_tone(rgb, (508, 337, 547, 363), 0.985)
        surface = mix(surface, border, np.exp(-((edge - 2.55) / 1.55) ** 2) * 0.95)
        surface = mix(surface, highlight, np.exp(-((edge - 2.35) / 0.86) ** 2))
    return surface


def original_opacity(rgb, right):
    """Feather through water, but include the entire legend and title cartouche."""
    h, w = rgb.shape[:2]
    y, x = np.ogrid[:h, :w]
    inset = w - 1 - x if right else x
    opacity = smooth(13, 56, inset + 3 * np.sin(y / 25))
    if not right:
        # Both left-hand cartouches have a narrow strip of ocean outside their ink.
        for left, top, bottom in [(23, 23, 118), (14, 774, 1051)]:
            protect = smooth(left - 4, left, x) * smooth(top - 5, top, y) * smooth(bottom + 5, bottom, y)
            opacity = np.maximum(opacity, protect)
    return opacity


def join_strip(original, strip, depth, right, pad, rng):
    """Continue the local wash through the join, including the corner clouds."""
    h, w = original.shape[:2]
    overlap = strip.shape[1] - pad
    y, x = np.ogrid[:h, :strip.shape[1]]
    if right:
        both = np.s_[:, :overlap]
        edge = original[:, -overlap:]
        inset = overlap - 1 - x
    else:
        both = np.s_[:, pad:]
        edge = original[:, :overlap]
        inset = x - pad

    # Follow the original water color along this margin. In the pale corners
    # the narrow gutter outside the cartouches contains the actual cloud wash.
    r, g, b = edge.transpose(2, 0, 1)
    ex = np.arange(overlap)[None, :]
    ex = overlap - 1 - ex if right else ex
    blue = (b - r > 18) & (g - r > 12)
    usable = blue & (ex > 10) & (ex < 45)
    corners = (y < 156) | (y > (795 if right else 992))
    gutter = (ex >= 10) & (ex <= (24 if right else 13))
    usable = np.where(corners, gutter, usable) & (y > 11) & (y < h - 17)
    weights = nd.gaussian_filter1d(usable.sum(1).astype("f"), 10)
    colors = nd.gaussian_filter1d((edge * usable[..., None]).sum(1), 10, axis=0)
    guide = colors / np.maximum(weights[:, None], 0.001)
    # Warp the wash with real cloud tufts so the mist disperses in plumes,
    # including where it overlaps the new shelf and offshore islands.
    cloud = quilt(original, [(1307, 937, 1390, 1007), (206, 995, 283, 1058),
                             (1358, 921, 1431, 995)], 54, depth.shape, rng)
    cloud_lum = cloud.mean(2)
    drift = (cloud_lum - nd.gaussian_filter(cloud_lum, 27)) / 30
    spread = smooth(24, -125, inset)
    row = np.clip(y + 15 * drift * spread, 17, h - 22).astype(int)
    guide = guide[row]
    strength = smooth(0.2, 3, weights[row]) * smooth(-155, 10, inset + 15 * drift * spread)
    strength *= smooth(-50, -590, depth)
    baseline = nd.gaussian_filter(strip, (8, 8, 0))
    mist = smooth(82, 167, guide[..., 0])
    detail = (cloud_lum - nd.gaussian_filter(cloud_lum, 9)) * 0.75
    strip += strength[..., None] * (guide - baseline + (mist * detail)[..., None])
    alpha = original_opacity(original, right)
    alpha = alpha[:, -overlap:] if right else alpha[:, :overlap]
    strip[both] = mix(strip[both], edge, alpha)
    return as_image(strip)


def outer_frame(canvas, source):
    # Move the four engraved corners to the new corners. The thin horizontal
    # and vertical rules still come from the original painted frame.
    w, h = canvas.size
    y, x = np.ogrid[:h, :w]
    dx, dy = np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)
    src_x = np.interp(np.arange(w), (0, 35, w - 36, w - 1),
                      (0, 35, source.width - 36, source.width - 1)).round().astype(int)
    src_y = np.interp(np.arange(h), (0, 35, h - 36, h - 1),
                      (0, 35, source.height - 36, source.height - 1)).round().astype(int)
    frame = np.asarray(source)[src_y[:, None], src_x]
    edge = np.maximum(smooth(10, 6, dx), np.where(y < h / 2, smooth(12, 8, dy), smooth(17, 12, dy)))
    corner = smooth(30, 18, np.hypot(dx, dy))
    canvas.paste(Image.fromarray(frame), mask=Image.fromarray(np.uint8(255 * np.maximum(edge, corner))))


def place_symbols(canvas, source, world):
    # Lift actual painted medallions using a soft circular matte. Their cream
    # rims and ink stay identical to the other capitals and cities at 1:1.
    for city in world["cities"]:
        if city["region"] <= 8 and 0 <= city["x"] < source.width:
            continue
        if city["kind"] == "capital":
            sx, sy, radius = 330, 321, 9.4
        else:
            sx, sy, radius = 212, 357, 4.5
        half = int(np.ceil(radius))
        y, x = np.ogrid[-half:half + 1, -half:half + 1]
        matte = np.uint8(smooth(radius + 0.4, radius - 0.65, np.hypot(x, y)) * 255)
        symbol = source.crop((sx - half, sy - half, sx + half + 1, sy + half + 1))
        canvas.paste(symbol, (city["x"] - world["srcMinX"] - half, city["y"] - world["srcMinY"] - half), Image.fromarray(matte))


def place_labels(canvas, labels, left, top):
    draw = ImageDraw.Draw(canvas)
    fonts = {size: ImageFont.truetype(BOLD, size) for size in (13, 15, 22, 36)}
    for name, x, y, kind in labels:
        x += left
        y += top
        if kind == "region":
            for i, char in enumerate(name):
                draw.text((x + (i - (len(name) - 1) / 2) * 50, y), char, font=fonts[36],
                          fill=(40, 34, 48), stroke_width=3, stroke_fill=CREAM, anchor="mm")
        elif kind == "sea":
            # The eastern sea anchor in world.json lies beyond the final pixel.
            ink_left, _, ink_right, _ = draw.textbbox((0, 0), name, font=fonts[22], anchor="mm", stroke_width=2)
            x = np.clip(x, 20 - ink_left, canvas.width - 20 - ink_right)
            draw.text((x, y), name, font=fonts[22], fill=(238, 246, 250),
                      stroke_width=2, stroke_fill=(38, 78, 104), anchor="mm")
        else:
            draw.text((x, y), name, font=fonts[15 if kind == "cap" else 13], fill=INK,
                      stroke_width=2, stroke_fill=CREAM, anchor="lm")


def main():
    world = json.loads((DATA / "world.json").read_text())
    source = Image.open(ROOT / "public/map.webp").convert("RGB")
    w, h = world["srcWidth"], world["srcHeight"]
    left, top = -world["srcMinX"], -world["srcMinY"]
    nx, ny = left + world["westX0"], top + world["westY0"]
    historic = {**world, "cities": [c for c in world["cities"] if c["region"] <= 8],
                "regions": [r for r in world["regions"] if r["id"] <= 8]}
    original, labels = localize_original(source, historic)
    terrain = load_terrain(world)
    rgb = np.asarray(source, dtype=np.float32)
    localized = np.asarray(original, dtype=np.float32)
    origins = ocean_samples(rgb, historic)
    north = painted_north()
    nh, nw = north.shape[:2]

    # Lấy nét cọ thực của biển BẮC cho phần khung ở ngoài ảnh mới.
    sea = north[:170, :380]
    blue = (sea[...,2] > sea[...,0]+25) & (sea[...,1] > sea[...,0]+14)
    samples = np.argwhere(nd.minimum_filter(blue, 19, mode="constant")) - 9
    blend_rows = 96
    background = quilt(sea, None, 19, (top+blend_rows, w), np.random.default_rng(702), samples)
    canvas = Image.new("RGB", (w,h))
    canvas.paste(as_image(background), (0,0))
    canvas.paste(original, (left,top))
    for right, pad in [(False, left), (True, w-left-source.width)]:
        width = pad+76
        start = w-width if right else 0
        data = {k:v[top:top+source.height, start:start+width] for k,v in terrain.items()}
        rng = np.random.default_rng(719+int(right))
        paint = paint_strip(rgb, data, origins, rng)
        strip = join_strip(localized, paint, data["height"], right, pad, rng)
        canvas.paste(strip, (start,top))

    # Chuyển màu nước dần qua mép tờ giấy, giữ nguyên nét vẽ trên đất.
    join = (0, top, w, top+blend_rows)
    old_wash = np.asarray(canvas.crop(join), dtype=np.float32)
    sea_blend = smooth(blend_rows, 15, np.arange(blend_rows)[:, None])
    sea_blend = sea_blend * (1-terrain["coverage"][top:top+blend_rows])
    old_wash = mix(old_wash, background[top:top+blend_rows], sea_blend)
    canvas.paste(as_image(old_wash), (0,top))

    # Đất cũ được ưu tiên ở phần chồng. ID và độ cao lấy từ chính lưới 3D.
    window = np.s_[ny:ny+nh, nx:nx+nw]
    coverage = terrain["coverage"][window]
    ids = terrain["region"][window]
    y, x = np.ogrid[:nh, :nw]
    priority = (y+ny >= top) & (ids > 0) & (ids <= 8) & (coverage >= 0.5)
    edge = np.minimum(np.minimum(x, nw-1-x), np.minimum(y, nh-1-y))
    alpha = np.maximum(coverage, smooth(0, 16, edge)) * ~priority
    canvas.paste(as_image(north), (nx,ny), Image.fromarray(np.uint8(alpha*255)))

    # Vẽ phần sống núi mới bằng vật liệu tuyết của atlas, kể cả đoạn trước đây là nước.
    points = [(x+left, y+top) for x,y in BRIDGE]
    x0, y0 = min(x for x,_ in points)-45, min(y for _,y in points)-45
    x1, y1 = max(x for x,_ in points)+45, max(y for _,y in points)+45
    box = np.s_[y0:y1, x0:x1]
    data = {k:v[box] for k,v in terrain.items()}
    crest = Image.new("L", (x1-x0, y1-y0))
    pen = ImageDraw.Draw(crest)
    for line in [BRIDGE, [(480,0),(500,-35)], [(520,110),(478,124),(450,120)]]:
        pen.line([(px+left-x0, py+top-y0) for px,py in line], fill=255)
    dist = nd.distance_transform_edt(np.asarray(crest) == 0)
    alpha = smooth(34, 20, dist) * data["coverage"] * data["water"][...,0]
    paint = paint_strip(rgb, data, origins, np.random.default_rng(704))
    canvas.paste(as_image(paint), (x0,y0), Image.fromarray(np.uint8(alpha*255)))

    northern = [c for c in world["cities"] if c["region"] >= 9]
    for c in northern:
        cap = c["kind"] == "capital"
        labels.append((NAMES.get(c["name"], c["name"]), c["x"]+(12 if cap else 2),
                       c["y"]-(0 if cap else 16), "cap" if cap else "city"))
    for region in world["regions"]:
        if region["id"] < 9:
            continue
        capital = next(c for c in northern if c["region"] == region["id"] and c["kind"] == "capital")
        labels.append((NAMES.get(region["name"], region["name"]), capital["x"], capital["y"]-43, "region"))
    outer_frame(canvas, source)
    place_symbols(canvas, source, world)
    place_labels(canvas, labels, left, top)
    canvas.save(ROOT / "public/map-ja.webp", quality=90)


if __name__ == "__main__":
    main()
