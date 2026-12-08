"""
Shared exterior pieces of the cluster tools (module cabinets, mainframe skins, idle load ports) and the
node grouping that joins pieces per (assetId, group, material) into one tagged GLB node.
"""
import json
import os

from lib import TEX, box, cyl, decal, door, leveling_foot, louver, panel_grid, tag, join


class Groups:
    """Collects objects per (assetId, group, material) and joins them into one tagged node each."""

    def __init__(self):
        self.items = {}

    def add(self, assetId, group, matkey, objs, **sem):
        objs = objs if isinstance(objs, list) else [objs]
        if not objs:
            return
        key = (assetId, group, matkey)
        self.items.setdefault(key, {"objs": [], "sem": sem})["objs"].extend(objs if isinstance(objs, list) else [objs])

    def finalize(self, materialRefs):
        out = []
        for (assetId, group, matkey), v in sorted(self.items.items()):
            partKey = f"{assetId}.{group}.{matkey}"
            ob = join(v["objs"], partKey)
            tag(ob, assetId, partKey, materialRefs.get(matkey, "painted_offwhite"), **v["sem"])
            out.append(ob)
        return out


MATREF = {
    "paint_offwhite": "painted_offwhite",
    "paint_lightgray": "polymer_gray",
    "paint_graphite": "painted_dark",
    "paint_interior": "painted_dark",
    "stainless": "stainless",
    "aluminum": "aluminum_machined",
    "rubber": "rubber_membrane",
    "glass_smoke": "quartz",
    "lamp_green": "polymer_white",
    "lamp_amber": "polymer_white",
    "lamp_red": "polymer_white",
    "lamp_blue": "polymer_white",
    "screen": "painted_dark",
    "signage": "painted_offwhite",
    "emo_red": "marking_red",
    "emo_yellow": "safety_marking",
}

_SIGN = None


def sign_atlas():
    """Atlas rectangles of tool_signage.png (scripts/assets/make-signage.py)."""
    global _SIGN
    if _SIGN is None:
        _SIGN = json.load(open(os.path.join(TEX, "signage", "tool_signage.json")))
    return _SIGN


def face_point(face, plane, a, y, off):
    """Point on a vertical box face: face "+x"/"-x" (a = z) or "+z"/"-z" (a = x), pushed `off` outward."""
    sgn = 1 if face[0] == "+" else -1
    if face[1] == "x":
        return (plane + sgn * off, y, a), (sgn, 0)
    return (a, y, plane + sgn * off), (0, sgn)


def sign(G, P, assetId, key, face, plane, a, y, width, off=0.0015, lod="fine", **sem):
    """Signage decal from the atlas (height from the atlas aspect), flat on a vertical face."""
    A = sign_atlas()
    r = A["rects"][key]
    h = width * (r[3] - r[1]) / (r[2] - r[0])
    c, n = face_point(face, plane, a, y, off)
    G.add(assetId, "signage", "signage", [decal(f"{assetId}_{key}_{face}_{a:.3f}_{y:.3f}", c, n, (width, h), r, A["size"], P["signage"])], **dict(sem, pickable=False, castShadow=False, lod=lod))


def emo_button(G, P, assetId, face, plane, a, y, off=0.0, **sem):
    """Emergency-off push button: yellow EMO plate, guard collar and red mushroom head on a vertical face."""
    sign(G, P, assetId, "plate_emo", face, plane, a, y, 0.11, off=off + 0.0015, lod="", **sem)
    axis = "x" if face[1] == "x" else "z"
    sgn = 1 if face[0] == "+" else -1
    ym = y + 0.012
    def at(d):
        return face_point(face, plane, a, ym, off + d)[0]
    G.add(assetId, "emo", "emo_yellow", [cyl(f"{assetId}_emo_collar_{face}_{a:.3f}", at(0.008), 0.034, 0.014, axis, P["emo_yellow"], segments=28, bevel=0.002)], **dict(sem, castShadow=False))
    G.add(assetId, "emo", "emo_red", [cyl(f"{assetId}_emo_stem_{face}_{a:.3f}", at(0.022), 0.014, 0.016, axis, P["emo_red"], segments=20), cyl(f"{assetId}_emo_head_{face}_{a:.3f}", at(0.036), 0.03, 0.016, axis, P["emo_red"], segments=32, bevel=0.006)], **dict(sem, castShadow=False))
    _ = sgn


def utility_drop(G, P, assetId, face, plane, a0, y0, y1, lines, **sem):
    """Vertical utility lines on a back face (stainless tubes with stand-off clamps and line tags)."""
    axis_off = 0.045
    tubes, clamps = [], []
    for k, (tag_key, radius) in enumerate(lines):
        a = a0 + k * 0.075
        c, _ = face_point(face, plane, a, (y0 + y1) / 2, axis_off)
        tubes.append(cyl(f"{assetId}_util{k}_{face}_{a0:.2f}", c, radius, y1 - y0, "y", P["stainless"], segments=18))
        for yy in (y0 + 0.25, (y0 + y1) / 2, y1 - 0.2):
            cc, _ = face_point(face, plane, a, yy, axis_off / 2)
            sz = (axis_off, 0.02, radius * 2 + 0.012) if face[1] == "x" else (radius * 2 + 0.012, 0.02, axis_off)
            clamps.append(box(f"{assetId}_clamp{k}_{yy:.2f}_{face}_{a0:.2f}", cc, sz, P["paint_graphite"], bevel=0.002, segments=1))
        # line tag wrapped facing out at eye height
        sign(G, P, assetId, tag_key, face, plane, a, y0 + 1.05 + (k % 2) * 0.06, 0.07, off=axis_off + radius + 0.002, **sem)
    G.add(assetId, "utility", "stainless", tubes, **sem)
    G.add(assetId, "utility", "paint_graphite", clamps, **dict(sem, castShadow=False, lod="fine"))


def module_skin(G, P, assetId, x0, x1, z0, z1, y0, y1, cover, tc_cut=None, doors_on=("-z", "+z"), facing=None, top_boxes=True, nameplate=None, hazards=("label_hv", "label_hot"), emo=True, utilities=None, filled=False):
    """Twin-module style cabinet. tc_cut = (zmin, zmax, ymin, ymax) opening on the -x face for the transfer chamber."""
    F = y0
    kick = 0.08
    yb = F + kick
    sem = dict(cover=cover)
    pm = {"panel": P["paint_offwhite"], "metal": P["stainless"], "glass": P["glass_smoke"], "dark": P["paint_graphite"], "rubber": P["rubber"]}
    # recessed kick plate (graphite) and corner posts
    G.add(assetId, "kick", "paint_graphite", [box(f"{assetId}_kick", ((x0 + x1) / 2, F + kick / 2 + 0.01, (z0 + z1) / 2), (x1 - x0 - 0.06, kick - 0.02, z1 - z0 - 0.06), P["paint_graphite"], bevel=0.003)], **sem)
    posts = []
    for (px, pz) in ((x0, z0), (x0, z1), (x1, z0), (x1, z1)):
        posts.append(box(f"{assetId}_post{px:.2f}{pz:.2f}", (px, (yb + y1) / 2, pz), (0.04, y1 - yb, 0.04), P["paint_lightgray"], bevel=0.006))
    G.add(assetId, "frame", "paint_lightgray", posts, **sem)
    # side faces with service doors
    for face in ("-z", "+z"):
        plane = z0 if face == "-z" else z1
        if face in doors_on:
            nd = 2 if (x1 - x0) > 1.0 else 1
            w = (x1 - x0 - 0.06) / nd
            for k in range(nd):
                a0 = x0 + 0.03 + k * w + 0.004
                a1 = a0 + w - 0.008
                win = (a0 + 0.12, a1 - 0.12, yb + (y1 - yb) * 0.55, yb + (y1 - yb) * 0.82) if (k == 0 and face == "-z") else None
                parts = door(f"{assetId}{face}d{k}", face, a0, a1, yb + 0.01, yb + (y1 - yb) * 0.88, plane, pm, hinge="start" if k == 0 else "end", window=win)
                G.add(assetId, "doors", "paint_offwhite", [p for p in parts if "_slab" in p.name], **sem)
                G.add(assetId, "hardware", "stainless", [p for p in parts if "_slab" not in p.name and "window" not in p.name], **sem)
                G.add(assetId, "windows", "glass_smoke", [p for p in parts if "window" in p.name], **dict(sem, pickable=False, castShadow=False, isGlass=True))
                # hazard labels on the hinge side of each door, below the viewing window
                ah = a0 + 0.07 if k == 0 else a1 - 0.07 - 0.105 * (len(hazards) - 1)
                for j, hz in enumerate(hazards):
                    sign(G, P, assetId, hz, face, plane, ah + j * 0.105, yb + (y1 - yb) * 0.3, 0.09, off=0.0255, **sem)
            if nameplate:
                sign(G, P, assetId, nameplate, face, plane, (x0 + x1) / 2, yb + (y1 - yb) * 0.94, min(0.3, (x1 - x0) * 0.4), off=0.0015, lod="", **sem)
            if emo:
                emo_button(G, P, assetId, face, plane, x0 + 0.1, F + 0.86, off=0.0255 if face in doors_on else 0.0, **sem)
            G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}{face}top", x0 + 0.02, x1 - 0.02, yb + (y1 - yb) * 0.88 + 0.004, y1, z0, z1, face, max(1, int((x1 - x0) / 0.7)), 1, P["paint_offwhite"]), **sem)
        else:
            G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}{face}", x0 + 0.02, x1 - 0.02, yb, y1, z0, z1, face, max(1, int((x1 - x0) / 0.6)), 2, P["paint_offwhite"]), **sem)
    # back (+x) with louvered vents high up
    G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}+x", x0, x1, yb, y1, z0 + 0.02, z1 - 0.02, "+x", max(1, int((z1 - z0) / 0.6)), 2, P["paint_offwhite"]), **sem)
    pmv = {"metal": P["stainless"], "dark": P["paint_graphite"]}
    nv = max(1, int((z1 - z0) / 0.9))
    for k in range(nv):
        a0 = z0 + (z1 - z0) * k / nv + 0.12
        a1 = z0 + (z1 - z0) * (k + 1) / nv - 0.12
        vparts = louver(f"{assetId}vent{k}", "+x", a0, a1, y1 - 0.32, y1 - 0.12, x1 + 0.012, pmv)
        G.add(assetId, "vents", "paint_graphite", [p for p in vparts if "slat" in p.name], **sem)
        G.add(assetId, "hardware", "stainless", [p for p in vparts if "frame" in p.name], **sem)
    # back face: lockout point near the facility side and the utility drop (line tags only name the line)
    sign(G, P, assetId, "label_loto", "+x", x1, z0 + 0.12, yb + (y1 - yb) * 0.45, 0.07, off=0.0015, **sem)
    if utilities:
        utility_drop(G, P, assetId, "+x", x1, z0 + 0.24, F + 0.1, y1 - 0.04, utilities, **sem)
    # front (-x): panels around the transfer-chamber opening
    if tc_cut:
        c0, c1, cy0, cy1 = tc_cut
        G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}-xL", x0, x1, yb, y1, z0 + 0.02, c0, "-x", 1, 2, P["paint_offwhite"]), **sem)
        G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}-xR", x0, x1, yb, y1, c1, z1 - 0.02, "-x", max(1, int((z1 - 0.02 - c1) / 0.6)), 2, P["paint_offwhite"]), **sem)
        G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}-xB", x0, x1, yb, cy0, c0, c1, "-x", 1, 1, P["paint_offwhite"]), **sem)
        G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}-xT", x0, x1, cy1, y1, c0, c1, "-x", 1, 1, P["paint_offwhite"]), **sem)
    else:
        G.add(assetId, "panels", "paint_offwhite", panel_grid(f"{assetId}-x", x0, x1, yb, y1, z0 + 0.02, z1 - 0.02, "-x", max(1, int((z1 - z0) / 0.6)), 2, P["paint_offwhite"]), **sem)
    # top skin
    G.add(assetId, "top", "paint_offwhite", panel_grid(f"{assetId}top", x0, x1, y1 - 0.012, y1, z0, z1, "+y", max(1, int((x1 - x0) / 0.7)), max(1, int((z1 - z0) / 0.7)), P["paint_offwhite"]), **sem)
    if top_boxes:
        # gas box (louvered cabinet) along the module, two RF / match boxes, exhaust duct stubs
        gx0, gx1 = x0 + 0.08, x0 + 0.08 + min(0.55, (x1 - x0) * 0.4)
        G.add(assetId, "topboxes", "paint_lightgray", [box(f"{assetId}gasbox", ((gx0 + gx1) / 2, y1 + 0.17, (z0 + z1) / 2), (gx1 - gx0, 0.34, (z1 - z0) * 0.7), P["paint_lightgray"], bevel=0.008, segments=3)], **sem)
        gparts = louver(f"{assetId}gasvent", "-x", (z0 + z1) / 2 - (z1 - z0) * 0.25, (z0 + z1) / 2 + (z1 - z0) * 0.25, y1 + 0.08, y1 + 0.28, gx0, pmv)
        G.add(assetId, "vents", "paint_graphite", [p for p in gparts if "slat" in p.name], **sem)
        G.add(assetId, "hardware", "stainless", [p for p in gparts if "frame" in p.name], **sem)
        rx0 = gx1 + 0.12
        rx1 = min(x1 - 0.08, rx0 + 0.42)
        for k, zc in enumerate((z0 + (z1 - z0) * 0.27, z0 + (z1 - z0) * 0.73)):
            G.add(assetId, "topboxes", "paint_lightgray", [box(f"{assetId}rf{k}", ((rx0 + rx1) / 2, y1 + 0.12, zc), (rx1 - rx0, 0.24, 0.42), P["paint_lightgray"], bevel=0.008, segments=3)], **sem)
            G.add(assetId, "hardware", "stainless", [cyl(f"{assetId}rfcon{k}", (rx1 + 0.02, y1 + 0.12, zc), 0.022, 0.04, "x", P["stainless"], segments=20)], **sem)
        for k, zc in enumerate((z0 + 0.15, z1 - 0.15)):
            G.add(assetId, "hardware", "stainless", [cyl(f"{assetId}duct{k}", (x1 - 0.12, y1 + 0.2, zc), 0.06, 0.4, "y", P["stainless"], segments=28)], **sem)
    if filled:
        # geometry-only module: a dark equipment block seen through the viewing window instead of an empty cabinet
        G.add(assetId, "interior", "paint_interior", [box(f"{assetId}_interior", ((x0 + x1) / 2, (yb + y1) / 2, (z0 + z1) / 2), (x1 - x0 - 0.16, y1 - yb - 0.16, z1 - z0 - 0.16), P["paint_interior"], bevel=0.004)], **dict(sem, castShadow=False))
    # leveling feet
    feet = []
    for (px, pz) in ((x0 + 0.06, z0 + 0.06), (x0 + 0.06, z1 - 0.06), (x1 - 0.06, z0 + 0.06), (x1 - 0.06, z1 - 0.06)):
        feet += leveling_foot(f"{assetId}foot{px:.2f}{pz:.2f}", px, pz, F, pm, h=0.05)
    G.add(assetId, "feet", "stainless", [f for f in feet if "pad" not in f.name], **sem)
    G.add(assetId, "feet", "rubber", [f for f in feet if "pad" in f.name], **sem)


def idle_load_port(G, P, name, z, lp, efem, F):
    """Idle load port: frame plate on the EFEM front, closed port door, deck, column, status lamps."""
    w = 0.48
    x_face = efem["x0"]
    sem = dict(cover=False)
    # same module front as the active port (procedural): 20 mm proud frame, light grey deck, graphite column
    proud = 0.02
    G.add("idle_load_ports", "frame", "paint_offwhite", [box(f"{name}_frame", (x_face - proud / 2, (F + 0.12 + lp["openingY1"] + 0.18) / 2, z), (proud, lp["openingY1"] + 0.18 - F - 0.12, w), P["paint_offwhite"], bevel=0.005, segments=3)], **sem)
    G.add("idle_load_ports", "door", "paint_lightgray", [box(f"{name}_portdoor", (x_face - proud - 0.006, (lp["openingY0"] + lp["openingY1"]) / 2, z), (0.012, lp["openingY1"] - lp["openingY0"], lp["openingWidth"]), P["paint_lightgray"], bevel=0.004)], **sem)
    G.add("idle_load_ports", "deck", "paint_lightgray", [box(f"{name}_deck", ((lp["x0"] + lp["x1"]) / 2, lp["deckTopY"] - 0.015, z), (lp["x1"] - lp["x0"], 0.03, w - 0.04), P["paint_lightgray"], bevel=0.004)], **sem)
    for k, dz in enumerate((-0.12, 0.12)):
        G.add("idle_load_ports", "deck", "stainless", [cyl(f"{name}_pin{k}", ((lp["x0"] + lp["x1"]) / 2 + 0.05 * k, lp["deckTopY"] + 0.006, z + dz), 0.006, 0.012, "y", P["stainless"], segments=12)], **sem)
    G.add("idle_load_ports", "column", "paint_graphite", [box(f"{name}_column", ((lp["x0"] + lp["x1"]) / 2 + 0.08, (F + lp["deckTopY"] - 0.03) / 2, z), (0.14, lp["deckTopY"] - 0.03 - F, 0.3), P["paint_graphite"], bevel=0.005)], **sem)
    for k, mk in enumerate(("lamp_green", "lamp_amber", "lamp_blue")):
        G.add("idle_load_ports", "lamps", mk, [box(f"{name}_led{k}", (x_face - 0.022, lp["openingY1"] + 0.08, z - 0.06 + k * 0.06), (0.004, 0.014, 0.04), P[mk], bevel=0.001, segments=1)], **dict(sem, castShadow=False, lod="fine"))




def mainframe_skin(G, P, mx0, mx1, hz, F, my1, nameplate=None):
    """Cabinet skin over the load lock and the transfer chamber (cover), from the EFEM back wall to the module."""
    yb = F + 0.08
    sem = dict(cover=True)
    for face in ("-z", "+z"):
        G.add("tool_enclosure", "mainframe_panels", "paint_offwhite", panel_grid(f"mf{face}", mx0, mx1, yb, my1, -hz, hz, face, max(2, int((mx1 - mx0) / 0.5)), 2, P["paint_offwhite"]), **sem)
    G.add("tool_enclosure", "mainframe_panels", "paint_offwhite", panel_grid("mftop", mx0, mx1, my1 - 0.012, my1, -hz, hz, "+y", max(2, int((mx1 - mx0) / 0.5)), 1, P["paint_offwhite"]), **sem)
    if nameplate:
        for face, plane in (("-z", -hz), ("+z", hz)):
            sign(G, P, "tool_enclosure", nameplate, face, plane, (mx0 + mx1) / 2, my1 - 0.08, min(0.26, (mx1 - mx0) * 0.5), off=0.0015, lod="", **sem)
    G.add("tool_enclosure", "mainframe_kick", "paint_graphite", [box("mf_kick", ((mx0 + mx1) / 2, F + 0.045, 0), (mx1 - mx0 - 0.04, 0.07, 2 * hz - 0.05), P["paint_graphite"], bevel=0.003)], **sem)
