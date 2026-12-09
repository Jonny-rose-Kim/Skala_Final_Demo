#!/usr/bin/env python3
"""
Tool signage atlas of the current-bay cluster tools (safety labels, LOTO point, EMO plates, utility tags and
module nameplates), read by scripts/blender/tools/common.py.

  python3 scripts/assets/make-signage.py        (part of npm run assets:livery; needs Pillow)

Outputs:
  assets/source/textures/signage/tool_signage.png   2048 x 1024 RGBA decal atlas (alpha = decal shape)
  assets/source/textures/signage/tool_signage.json  atlas rectangles (pixels, top-left origin)
  public/textures/tool_signage.png                  runtime copy for the procedural front-end signage
  assets/source/textures/signage/pipe_markers.png   2048 x 1024 wrap-around pipe ID markers (service name + flow arrows)
  assets/source/textures/signage/pipe_markers.json  marker rectangles (pixels, top-left origin; "<key>_rev" = arrows reversed)
  public/textures/pipe_markers.png                  runtime copy for the procedural pipe markers

Content is generic fab signage: ISO 7010 style warning triangles (W012 electricity, W017 hot surface, W023
corrosive), a lockout point tag, an EMO plate and utility line tags. Nameplates carry only the domain ids of
the twin (instance and module ids); no manufacturer logo, model badge or operating value is drawn.
Fonts: DejaVu Sans Bold (Bitstream Vera license) and Noto Sans CJK KR Bold (SIL OFL 1.1), system fonts used
only to rasterise the labels.
"""
import json
import os

from PIL import Image, ImageDraw, ImageFont

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(REPO, "assets", "source", "textures", "signage")
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_KR = ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 1)
W, H = 2048, 1024
INK = (22, 22, 22, 255)
YELLOW = (250, 198, 0, 255)

# module nameplates: instance id + module id (domain ids only)
NAMEPLATES = {
    "np_producer_mod01": ("PRODUCER-01", "MOD-01 · CELL A / B"),
    "np_producer_mod02": ("PRODUCER-01", "MOD-02"),
    "np_producer_mod03": ("PRODUCER-01", "MOD-03"),
    "np_producer_tool": ("PRODUCER-01", "MAINFRAME"),
    "np_etch_pm01": ("ETCH-01", "PM-01"),
    "np_etch_pm02": ("ETCH-01", "PM-02"),
    "np_etch_pm03": ("ETCH-01", "PM-03"),
    "np_etch_pm04": ("ETCH-01", "PM-04"),
    "np_etch_pm05": ("ETCH-01", "PM-05"),
    "np_etch_tool": ("ETCH-01", "TRANSFER MODULE"),
    "np_clean_pm01": ("CLEAN-01", "PM-01"),
    "np_clean_pm02": ("CLEAN-01", "PM-02"),
    "np_clean_pm03": ("CLEAN-01", "PM-03"),
    "np_clean_pm04": ("CLEAN-01", "PM-04"),
    "np_clean_pm05": ("CLEAN-01", "PM-05"),
    "np_clean_tool": ("CLEAN-01", "PROCESS BLOCK"),
    "np_clean_chem": ("CLEAN-01", "CHEMICAL SUPPLY"),
}
# utility tags: text, band colour (tags only name the line; no flow or pressure value)
UTILITY = {
    "tag_pcw_s": ("PCW SUPPLY", (40, 110, 200, 255)),
    "tag_pcw_r": ("PCW RETURN", (40, 110, 200, 255)),
    "tag_n2": ("N2", (120, 120, 124, 255)),
    "tag_cda": ("CDA", (60, 150, 80, 255)),
    "tag_exh": ("EXHAUST", (200, 120, 30, 255)),
    "tag_chem": ("CHEMICAL", (210, 60, 40, 255)),
    "tag_drain": ("DRAIN", (110, 90, 70, 255)),
    "tag_proc_gas": ("PROCESS GAS", (230, 180, 20, 255)),
    "tag_tmp_ctrl": ("TURBO PUMP CTRL", (70, 74, 82, 255)),
    "tag_esc_hv": ("ESC HV SUPPLY", (190, 40, 30, 255)),
    "tag_temp_ctrl": ("CHUCK TEMP CTRL", (70, 74, 82, 255)),
}


def font(spec, size):
    path, index = spec if isinstance(spec, tuple) else (spec, 0)
    return ImageFont.truetype(path, size, index=index)


def fit_text(draw, text, spec, box, fill, max_size):
    x0, y0, x1, y1 = box
    size = max_size
    while size > 6:
        f = font(spec, size)
        l, t, r, b = draw.textbbox((0, 0), text, font=f)
        if r - l <= x1 - x0 and b - t <= y1 - y0:
            break
        size -= 2
    l, t, r, b = draw.textbbox((0, 0), text, font=f)
    draw.text(((x0 + x1 - (r - l)) / 2 - l, (y0 + y1 - (b - t)) / 2 - t), text, font=f, fill=fill)


def triangle(d, cx, top, w, symbol):
    h = w * 0.87
    d.polygon([(cx, top), (cx + w / 2, top + h), (cx - w / 2, top + h)], fill=YELLOW, outline=INK, width=max(4, int(w / 22)))
    s = w / 100
    if symbol == "bolt":
        d.polygon([(cx + 6 * s, top + 26 * s), (cx - 12 * s, top + 58 * s), (cx + 1 * s, top + 58 * s), (cx - 7 * s, top + 82 * s), (cx + 14 * s, top + 48 * s), (cx + 1 * s, top + 48 * s)], fill=INK)
    elif symbol == "hot":
        for k in (-1, 0, 1):
            x = cx + k * 13 * s
            d.line([(x, top + 76 * s), (x - 5 * s, top + 66 * s), (x + 4 * s, top + 56 * s), (x - 4 * s, top + 44 * s)], fill=INK, width=max(3, int(4 * s)))
        d.rectangle((cx - 24 * s, top + 78 * s, cx + 24 * s, top + 82 * s), fill=INK)
    elif symbol == "corrosive":
        d.polygon([(cx - 22 * s, top + 40 * s), (cx - 10 * s, top + 40 * s), (cx - 16 * s, top + 52 * s)], fill=INK)
        d.polygon([(cx + 10 * s, top + 40 * s), (cx + 22 * s, top + 40 * s), (cx + 16 * s, top + 52 * s)], fill=INK)
        d.rectangle((cx - 26 * s, top + 70 * s, cx + 26 * s, top + 82 * s), fill=INK)
        d.ellipse((cx - 19 * s, top + 56 * s, cx - 13 * s, top + 62 * s), fill=INK)
        d.ellipse((cx + 13 * s, top + 56 * s, cx + 19 * s, top + 62 * s), fill=INK)
    else:
        d.rounded_rectangle((cx - 5 * s, top + 30 * s, cx + 5 * s, top + 64 * s), radius=4, fill=INK)
        d.ellipse((cx - 6 * s, top + 70 * s, cx + 6 * s, top + 82 * s), fill=INK)


def hazard_label(img, rect, symbol, kr, en):
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = rect
    d.rounded_rectangle(rect, radius=12, fill=(248, 248, 246, 255), outline=(190, 190, 188, 255), width=3)
    w = x1 - x0
    triangle(d, (x0 + x1) / 2, y0 + 16, w * 0.7, symbol)
    ty = y0 + 16 + w * 0.7 * 0.87 + 12
    fit_text(d, kr, FONT_KR, (x0 + 10, ty, x1 - 10, ty + 44), INK, 44)
    fit_text(d, en, FONT_BOLD, (x0 + 10, ty + 50, x1 - 10, ty + 76), (45, 45, 45, 255), 26)
    yy = ty + 90
    k = 0
    while yy < y1 - 16:
        d.rectangle((x0 + 16, yy, x1 - 16 - (k % 3) * 18, yy + 5), fill=(150, 150, 150, 255))
        yy += 14
        k += 1


# pipe ID markers (wrap-around bands): text, background, ink. Colours follow the ANSI/ASME A13.1 scheme (yellow /
# black flammable or toxic gas, orange / black corrosive, green / white water, blue / white compressed or inert gas,
# gray / white user-defined vacuum and exhaust). Markers name the service only: no pressure, flow or chemistry value.
MARKERS = {
    "pm_proc_gas": ("PROCESS GAS", (250, 198, 0), INK),
    "pm_foreline": ("FORELINE", (104, 110, 118), (255, 255, 255, 255)),
    "pm_exhaust": ("EXHAUST", (104, 110, 118), (255, 255, 255, 255)),
    "pm_acid_exh": ("ACID EXHAUST", (232, 119, 34), INK),
    "pm_chem_drain": ("CHEM DRAIN", (232, 119, 34), INK),
    "pm_chem": ("CHEMICAL", (232, 119, 34), INK),
    "pm_diw": ("DI WATER", (0, 128, 72), (255, 255, 255, 255)),
    "pm_he": ("He BACKSIDE", (0, 92, 170), (255, 255, 255, 255)),
    "pm_n2": ("N2", (0, 92, 170), (255, 255, 255, 255)),
    "pm_coolant_s": ("COOLANT SUPPLY", (0, 128, 72), (255, 255, 255, 255)),
    "pm_coolant_r": ("COOLANT RETURN", (0, 128, 72), (255, 255, 255, 255)),
    "pm_pcw_s": ("PCW SUPPLY", (0, 128, 72), (255, 255, 255, 255)),
    "pm_pcw_r": ("PCW RETURN", (0, 128, 72), (255, 255, 255, 255)),
    "pm_rps": ("CLEAN GAS", (250, 198, 0), INK),
    "pm_ipa": ("IPA", (250, 198, 0), INK),
}
PM_W, PM_H, PM_TILE_W, PM_TILE_H, PM_PAD = 2048, 1024, 640, 80, 12


def chevrons(d, x0, y0, y1, n, direction, ink):
    """n filled chevrons starting at x0, pointing +x (direction 1) or -x (-1)."""
    h = y1 - y0
    w = h * 0.42
    for k in range(n):
        x = x0 + k * w * 1.1
        if direction > 0:
            pts = [(x, y0), (x + w * 0.45, y0), (x + w, (y0 + y1) / 2), (x + w * 0.45, y1), (x, y1), (x + w * 0.55, (y0 + y1) / 2)]
        else:
            pts = [(x + w, y0), (x + w * 0.55, y0), (x, (y0 + y1) / 2), (x + w * 0.55, y1), (x + w, y1), (x + w * 0.45, (y0 + y1) / 2)]
        d.polygon(pts, fill=ink)
    return n * w * 1.1


def pipe_markers():
    """Atlas of wrap-around pipe markers: each service in two variants, arrows along +u (key) and along -u
    (key + "_rev"); the text always reads along +u, so the band is laid with u toward the reader's right."""
    img = Image.new("RGBA", (PM_W, PM_H), (0, 0, 0, 255))
    d = ImageDraw.Draw(img)
    rects = {}
    cols = PM_W // (PM_TILE_W + 2 * PM_PAD)
    i = 0
    for key, (txt, bg, ink) in MARKERS.items():
        for rev in (False, True):
            cx = i % cols
            cy = i // cols
            x0 = PM_PAD + cx * (PM_TILE_W + 2 * PM_PAD)
            y0 = PM_PAD + cy * (PM_TILE_H + 2 * PM_PAD)
            r = (x0, y0, x0 + PM_TILE_W, y0 + PM_TILE_H)
            # background with a bleed margin of the same colour (mip levels never sample a neighbour)
            d.rectangle((r[0] - PM_PAD, r[1] - PM_PAD, r[2] + PM_PAD, r[3] + PM_PAD), fill=bg + (255,))
            # thin ink rules along both edges of the band
            d.rectangle((r[0] - PM_PAD, r[1], r[2] + PM_PAD, r[1] + 3), fill=ink)
            d.rectangle((r[0] - PM_PAD, r[3] - 4, r[2] + PM_PAD, r[3] - 1), fill=ink)
            direction = -1 if rev else 1
            cy0, cy1 = r[1] + 16, r[3] - 16
            wl = chevrons(d, r[0] + 14, cy0, cy1, 2, direction, ink)
            wr = chevrons(d, r[2] - 14 - (2 * (cy1 - cy0) * 0.42 * 1.1), cy0, cy1, 2, direction, ink)
            fit_text(d, txt, FONT_BOLD, (r[0] + 14 + wl + 16, r[1] + 10, r[2] - 14 - wr - 16, r[3] - 10), ink, 52)
            rects[key + ("_rev" if rev else "")] = r
            i += 1
    img.save(os.path.join(OUT, "pipe_markers.png"))
    pub = os.path.join(REPO, "public", "textures")
    os.makedirs(pub, exist_ok=True)
    img.convert("RGB").save(os.path.join(pub, "pipe_markers.png"))
    with open(os.path.join(OUT, "pipe_markers.json"), "w") as f:
        json.dump({"size": [PM_W, PM_H], "bleed": PM_PAD, "rects": rects}, f, indent=1)
    print(f"[make-signage] {len(rects)} pipe marker tiles -> {os.path.relpath(OUT, REPO)}/pipe_markers.png")


def main():
    os.makedirs(OUT, exist_ok=True)
    img = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    d = ImageDraw.Draw(img)
    rects = {}
    # hazard labels (portrait, 180 x 300)
    for i, (key, sym, kr, en) in enumerate([
        ("label_hv", "bolt", "고전압 위험", "HIGH VOLTAGE"),
        ("label_hot", "hot", "고온 주의", "HOT SURFACE"),
        ("label_corrosive", "corrosive", "부식성 약액", "CORROSIVE"),
        ("label_caution", "!", "주의", "CAUTION"),
    ]):
        r = (16 + i * 196, 16, 196 + i * 196, 316)
        hazard_label(img, r, sym, kr, en)
        rects[key] = r
    # lockout point tag (red header, white body)
    r = (800, 16, 1000, 316)
    d.rounded_rectangle(r, radius=12, fill=(250, 250, 248, 255), outline=(180, 30, 30, 255), width=4)
    d.rounded_rectangle((r[0], r[1], r[2], r[1] + 90), radius=12, fill=(190, 28, 28, 255))
    fit_text(d, "LOTO", FONT_BOLD, (r[0] + 12, r[1] + 8, r[2] - 12, r[1] + 82), (255, 255, 255, 255), 64)
    fit_text(d, "잠금 지점", FONT_KR, (r[0] + 12, r[1] + 100, r[2] - 12, r[1] + 150), INK, 44)
    fit_text(d, "LOCKOUT POINT", FONT_BOLD, (r[0] + 12, r[1] + 158, r[2] - 12, r[1] + 186), (50, 50, 50, 255), 26)
    d.ellipse((r[0] + 76, r[1] + 206, r[0] + 124, r[1] + 254), outline=INK, width=6)
    d.rectangle((r[0] + 70, r[1] + 236, r[0] + 130, r[1] + 290), fill=INK)
    rects["label_loto"] = r
    # EMO plate (yellow square with black border and text, the red button is geometry)
    r = (1016, 16, 1236, 236)
    d.rectangle(r, fill=YELLOW, outline=INK, width=8)
    d.ellipse((r[0] + 50, r[1] + 30, r[2] - 50, r[3] - 70), outline=INK, width=5)
    fit_text(d, "EMO  비상정지", FONT_KR, (r[0] + 14, r[3] - 62, r[2] - 14, r[3] - 14), INK, 40)
    rects["plate_emo"] = r
    # utility tags (landscape, 360 x 64: coloured band + text)
    for i, (key, (txt, col)) in enumerate(UTILITY.items()):
        if i < 8:  # beside the labels (4 rows x 2)
            x0 = 1252 + (i % 2) * 392
            y0 = 16 + (i // 2) * 80
        else:  # beside the last nameplate row (2 rows x 4)
            x0 = 520 + ((i - 8) % 4) * 380
            y0 = 884 + ((i - 8) // 4) * 68
        r = (x0, y0, x0 + 376, y0 + 64)
        d.rounded_rectangle(r, radius=8, fill=(246, 246, 244, 255), outline=(150, 150, 150, 255), width=2)
        d.rectangle((r[0] + 4, r[1] + 4, r[0] + 70, r[3] - 4), fill=col)
        d.polygon([(r[0] + 18, r[1] + 20), (r[0] + 50, r[1] + 32), (r[0] + 18, r[1] + 44)], fill=(255, 255, 255, 255))
        fit_text(d, txt, FONT_BOLD, (r[0] + 82, r[1] + 10, r[2] - 12, r[3] - 10), INK, 38)
        rects[key] = r
    # nameplates (dark anodized plate, 480 x 120)
    for i, (key, (inst, mod)) in enumerate(NAMEPLATES.items()):
        x0 = 16 + (i % 4) * 504
        y0 = 340 + (i // 4) * 136
        r = (x0, y0, x0 + 488, y0 + 120)
        d.rounded_rectangle(r, radius=10, fill=(34, 40, 52, 255), outline=(150, 156, 166, 255), width=3)
        fit_text(d, inst, FONT_BOLD, (r[0] + 18, r[1] + 10, r[2] - 18, r[1] + 70), (245, 246, 248, 255), 60)
        fit_text(d, mod, FONT_BOLD, (r[0] + 18, r[1] + 74, r[2] - 18, r[3] - 10), (170, 200, 235, 255), 34)
        rects[key] = r
    img.save(os.path.join(OUT, "tool_signage.png"))
    # runtime copy for the procedural (Babylon) signage of the front ends
    pub = os.path.join(REPO, "public", "textures")
    os.makedirs(pub, exist_ok=True)
    img.save(os.path.join(pub, "tool_signage.png"))
    with open(os.path.join(OUT, "tool_signage.json"), "w") as f:
        json.dump({"size": [W, H], "rects": rects}, f, indent=1)
    print(f"[make-signage] {len(rects)} rects -> {os.path.relpath(OUT, REPO)}")
    pipe_markers()


if __name__ == "__main__":
    main()
