#!/usr/bin/env python3
"""
Static HMI mimic screen of the front-end operator panels (part of npm run assets:livery; needs Pillow).

  public/textures/hmi_mimic.png            generic layout (CMP front end and any tool without its own screen)
  public/textures/hmi_mimic_producer.png   PRODUCER-01: factory interface, two load locks, three twin modules
  public/textures/hmi_mimic_etch.png       ETCH-01: rectangular cluster, linear transfer module, PM-01..PM-05
  public/textures/hmi_mimic_clean.png      CLEAN-01: indexer, pass station, stacked process chambers, chemical supply
  (each 2048 x 1280 RGB, drawn on a 1024 x 640 layout at 2x; the emissive map of the HMI glass)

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


def _screen(title, accent, draw_mimic, out_name):
    img = Image.new("RGB", (W * S, H * S), (14, 22, 34))
    d = _Scaled(ImageDraw.Draw(img), S)
    # larger type than a real HMI: the panel is read from a few metres away in the viewer
    f_title = ImageFont.truetype(FONT, 36 * S)
    f_box = ImageFont.truetype(FONT, 30 * S)
    f_small = ImageFont.truetype(FONT, 24 * S)
    # title bar (tool accent stripe) and left navigation (empty buttons)
    d.rectangle((0, 0, W, 56), fill=(28, 44, 66))
    d.rectangle((0, 52, W, 56), fill=accent)
    d.text((24, 12), title, font=f_title, fill=(220, 232, 245))
    for k in range(6):
        d.rounded_rectangle((16, 80 + k * 72, 156, 136 + k * 72), radius=8, fill=(30, 46, 68), outline=(60, 84, 112), width=2)
        d.rectangle((36, 104 + k * 72, 136, 112 + k * 72), fill=(70, 96, 128))
    line = (90, 150, 200)

    def mod(x0, y0, x1, y1, label, font=f_box):
        d.rounded_rectangle((x0, y0, x1, y1), radius=10, fill=(22, 36, 54), outline=line, width=3)
        tw = d.textlength(label, font=font)
        d.text(((x0 + x1 - tw) / 2, (y0 + y1) / 2 - font.size / S * 0.56), label, font=font, fill=(200, 220, 240))

    def link(a, b, width=4):
        d.line([a, b], fill=line, width=width)

    draw_mimic(d, mod, link, ImageFont.truetype(FONT, 24 * S))
    # footer: explicit illustrative marker, no values
    d.rectangle((0, H - 50, W, H), fill=(24, 36, 52))
    d.text((24, H - 40), "ILLUSTRATIVE MIMIC  ·  NO LIVE DATA", font=f_small, fill=(240, 180, 80))
    out = os.path.join(REPO, "public", "textures")
    os.makedirs(out, exist_ok=True)
    img.save(os.path.join(out, out_name))
    print(f"[make-hmi] public/textures/{out_name}")


def generic(d, mod, link, f_mid):
    # load ports -> EFEM -> load lock -> transfer -> process modules
    for k in range(3):
        mod(196, 120 + k * 150, 300, 230 + k * 150, f"LP{k + 1}")
    mod(340, 110, 450, 560, "EFEM")
    mod(490, 270, 600, 400, "LL")
    mod(640, 200, 770, 470, "TM")
    for k, lab in enumerate(["PM-A", "PM-B", "PM-C"]):
        mod(810, 90 + k * 165, 1000, 225 + k * 165, lab)
    for (a, b) in [((300, 335), (340, 335)), ((450, 335), (490, 335)), ((600, 335), (640, 335))]:
        link(a, b)
    for k in range(3):
        link((770, 335), (810, 157 + k * 165), 3)


def producer(d, mod, link, f_mid):
    # twin-chamber mainframe: factory interface, two load locks, central transfer, three twin modules (cells A / B)
    for k in range(3):
        mod(196, 120 + k * 150, 290, 230 + k * 150, f"LP{k + 1}")
    mod(320, 110, 420, 560, "FI")
    mod(450, 200, 540, 320, "LL-A", f_mid)
    mod(450, 350, 540, 470, "LL-B", f_mid)
    mod(575, 180, 690, 490, "TM")
    for k in range(3):
        y0 = 80 + k * 165
        mod(725, y0, 1005, y0 + 140, "", f_mid)
        mod(735, y0 + 44, 860, y0 + 130, "A", f_mid)
        mod(870, y0 + 44, 995, y0 + 130, "B", f_mid)
        d.text((740, y0 + 8), f"MOD-0{k + 1}", font=f_mid, fill=(200, 220, 240))
    for (a, b) in [((290, 335), (320, 335)), ((420, 260), (450, 260)), ((420, 410), (450, 410)), ((540, 260), (575, 260)), ((540, 410), (575, 410))]:
        link(a, b)
    for k in range(3):
        link((690, 335), (725, 150 + k * 165), 3)


def etch(d, mod, link, f_mid):
    # rectangular cluster: load ports -> EFEM -> two load locks -> long linear transfer module with process modules on
    # both sides and PM-01 at the far end
    for k in range(3):
        mod(180, 130 + k * 140, 270, 230 + k * 140, f"LP{k + 1}", f_mid)
    mod(295, 110, 380, 560, "EFEM", f_mid)
    mod(405, 230, 485, 320, "LL1", f_mid)
    mod(405, 350, 485, 440, "LL2", f_mid)
    mod(510, 290, 870, 380, "TRANSFER MODULE", f_mid)
    for k, lab in enumerate(["PM-03", "PM-02"]):
        mod(530 + k * 175, 120, 690 + k * 175, 250, lab)
    for k, lab in enumerate(["PM-05", "PM-04"]):
        mod(530 + k * 175, 420, 690 + k * 175, 550, lab)
    mod(895, 250, 1005, 420, "PM-01", f_mid)
    for (a, b) in [((270, 335), (295, 335)), ((380, 275), (405, 275)), ((380, 395), (405, 395)), ((485, 275), (510, 315)), ((485, 395), (510, 355)), ((870, 335), (895, 335))]:
        link(a, b)
    for k in range(2):
        link((610 + k * 175, 250), (610 + k * 175, 290), 3)
        link((610 + k * 175, 380), (610 + k * 175, 420), 3)


def clean(d, mod, link, f_mid):
    # single-wafer spin clean tool: load ports -> indexer -> pass station -> process block of stacked chambers, with
    # the chemical supply cabinet beside it
    for k in range(3):
        mod(180, 130 + k * 140, 270, 230 + k * 140, f"LP{k + 1}", f_mid)
    mod(295, 110, 395, 560, "IDX", f_mid)
    mod(420, 290, 510, 380, "PASS", f_mid)
    mod(535, 230, 625, 440, "TR", f_mid)
    for k in range(5):
        mod(655, 84 + k * 92, 820, 160 + k * 92, f"PM-0{k + 1}", f_mid)
    mod(850, 150, 1005, 480, "", f_mid)
    for k, word in enumerate(["CHEM", "SUPPLY"]):
        tw = d.textlength(word, font=f_mid)
        d.text(((850 + 1005 - tw) / 2, 290 + k * 34), word, font=f_mid, fill=(200, 220, 240))
    for (a, b) in [((270, 335), (295, 335)), ((395, 335), (420, 335)), ((510, 335), (535, 335))]:
        link(a, b)
    for k in range(5):
        link((625, 335), (655, 122 + k * 92), 3)
    link((820, 315), (850, 315), 3)


def main():
    _screen("TOOL OVERVIEW", (90, 150, 200), generic, "hmi_mimic.png")
    _screen("PRODUCER-01  ·  MAINFRAME", (80, 150, 230), producer, "hmi_mimic_producer.png")
    _screen("ETCH-01  ·  TRANSFER MODULE", (230, 150, 60), etch, "hmi_mimic_etch.png")
    _screen("CLEAN-01  ·  PROCESS BLOCK", (60, 190, 170), clean, "hmi_mimic_clean.png")


if __name__ == "__main__":
    main()
