#!/usr/bin/env python3
"""
Static HMI mimic screen of the front-end operator panels (part of npm run assets:livery; needs Pillow).

  public/textures/hmi_mimic.png   2048 x 1280 RGB (drawn on a 1024 x 640 layout at 2x), the emissive map of the HMI glass

Shows only a generic tool layout (load ports, EFEM, load lock, transfer, process modules) with module names and
an "illustrative" footer. No value, recipe parameter, alarm, time or status is drawn: the screen is decoration,
never an observation (project rule: no fake live data).
"""
import os

from PIL import Image, ImageDraw, ImageFont

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
W, H = 1024, 640
S = 2  # supersampling: the layout is in 1024 x 640 units, the image is S times larger so the type stays sharp


class _Scaled:
    """ImageDraw proxy: coordinates, widths and radii in layout units; text lengths come back in layout units."""

    def __init__(self, d, s):
        self.d, self.s = d, s

    def _xy(self, xy):
        return [v * self.s for v in xy] if isinstance(xy[0], (int, float)) else [(a * self.s, b * self.s) for a, b in xy]

    def rectangle(self, xy, **kw):
        self.d.rectangle(self._xy(xy), **kw)

    def rounded_rectangle(self, xy, radius=0, width=1, **kw):
        self.d.rounded_rectangle(self._xy(xy), radius=radius * self.s, width=width * self.s, **kw)

    def line(self, xy, width=1, **kw):
        self.d.line(self._xy(xy), width=width * self.s, **kw)

    def text(self, xy, text, **kw):
        self.d.text((xy[0] * self.s, xy[1] * self.s), text, **kw)

    def textlength(self, text, **kw):
        return self.d.textlength(text, **kw) / self.s


def main():
    img = Image.new("RGB", (W * S, H * S), (14, 22, 34))
    d = _Scaled(ImageDraw.Draw(img), S)
    # larger type than a real HMI: the panel is read from a few metres away in the viewer
    f_title = ImageFont.truetype(FONT, 36 * S)
    f_box = ImageFont.truetype(FONT, 30 * S)
    f_small = ImageFont.truetype(FONT, 24 * S)
    # title bar and left navigation (empty buttons)
    d.rectangle((0, 0, W, 56), fill=(28, 44, 66))
    d.text((24, 12), "TOOL OVERVIEW", font=f_title, fill=(220, 232, 245))
    for k in range(6):
        d.rounded_rectangle((16, 80 + k * 72, 156, 136 + k * 72), radius=8, fill=(30, 46, 68), outline=(60, 84, 112), width=2)
        d.rectangle((36, 104 + k * 72, 136, 112 + k * 72), fill=(70, 96, 128))
    # mimic diagram: load ports -> EFEM -> load lock -> transfer -> process modules
    line = (90, 150, 200)
    def mod(x0, y0, x1, y1, label):
        d.rounded_rectangle((x0, y0, x1, y1), radius=10, fill=(22, 36, 54), outline=line, width=3)
        tw = d.textlength(label, font=f_box)
        d.text(((x0 + x1 - tw) / 2, (y0 + y1) / 2 - 17), label, font=f_box, fill=(200, 220, 240))
    for k in range(3):
        mod(196, 120 + k * 150, 300, 230 + k * 150, f"LP{k + 1}")
    mod(340, 110, 450, 560, "EFEM")
    mod(490, 270, 600, 400, "LL")
    mod(640, 200, 770, 470, "TM")
    for k, lab in enumerate(["PM-A", "PM-B", "PM-C"]):
        mod(810, 90 + k * 165, 1000, 225 + k * 165, lab)
    for (a, b) in [((300, 335), (340, 335)), ((450, 335), (490, 335)), ((600, 335), (640, 335))]:
        d.line([a, b], fill=line, width=4)
    for k in range(3):
        d.line([(770, 335), (810, 157 + k * 165)], fill=line, width=3)
    # footer: explicit illustrative marker, no values
    d.rectangle((0, H - 50, W, H), fill=(24, 36, 52))
    d.text((24, H - 40), "ILLUSTRATIVE MIMIC  ·  NO LIVE DATA", font=f_small, fill=(240, 180, 80))
    out = os.path.join(REPO, "public", "textures")
    os.makedirs(out, exist_ok=True)
    img.save(os.path.join(out, "hmi_mimic.png"))
    print("[make-hmi] public/textures/hmi_mimic.png")


if __name__ == "__main__":
    main()
