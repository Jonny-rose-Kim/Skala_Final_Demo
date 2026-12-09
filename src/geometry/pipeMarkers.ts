/**
 * Wrap-around pipe ID markers for procedural utility lines: a thin band around the pipe carrying the service name
 * and flow arrows from the marker atlas written by scripts/assets/make-signage.py (public/textures/pipe_markers.png).
 * A marker names the service and its flow direction only; it never carries a pressure, flow or chemistry value.
 */
import atlas from "../../assets/source/textures/signage/pipe_markers.json";
import { createMeshData, cross, dot, normalize, pushQuadFacing, pushVertex, type MeshData, type Vec3 } from "./meshlib";

type AtlasKey = keyof typeof atlas.rects;
/** Service keys (each has a "_rev" twin with the arrows reversed). */
export type PipeMarkerKey = Exclude<AtlasKey, `${string}_rev`>;

export interface PipeMarkerOptions {
  /** Unit-ish direction from the pipe toward the usual viewer (local frame); sets which way the text reads. */
  view?: Vec3;
  /** Band length along the pipe; defaults to the atlas aspect over half the circumference, clamped. */
  length?: number;
  /** Gap between the pipe surface and the band. */
  lift?: number;
}

/** Tile aspect of the marker atlas (width / height). */
function tileAspect(key: AtlasKey): number {
  const r = atlas.rects[key];
  return (r[2] - r[0]) / (r[3] - r[1]);
}

/**
 * Band of the marker `key` around a straight pipe of radius `pipeR` centred at `center`, `flow` pointing downstream.
 * The text reads along the pipe toward the viewer's right (upward on a vertical run) and the arrows point along
 * `flow`, so the "_rev" tile is used when the two disagree. The text repeats around the circumference so the band
 * reads from any side.
 */
export function pipeMarker(key: PipeMarkerKey, center: Vec3, flow: Vec3, pipeR: number, opts: PipeMarkerOptions = {}): MeshData {
  const f = normalize(flow);
  const view = normalize(opts.view ?? [-1, 0.35, -0.4]);
  // reading direction u: upward on (near) vertical runs, else toward the viewer's screen right
  let u: Vec3;
  if (Math.abs(f[1]) > 0.7) u = f[1] > 0 ? f : [-f[0], -f[1], -f[2]];
  else {
    const right = cross([0, 1, 0], [-view[0], -view[1], -view[2]]);
    u = dot(f, right) >= 0 ? f : [-f[0], -f[1], -f[2]];
  }
  const tileKey = (dot(u, f) > 0 ? key : `${key}_rev`) as AtlasKey;
  const aspect = tileAspect(tileKey);
  const R = pipeR + (opts.lift ?? 0.0012);
  const L = opts.length ?? Math.min(0.22, Math.max(0.06, aspect * Math.PI * R));
  // text copies around the circumference at (close to) the atlas aspect; on a fat pipe at most four copies, with
  // plain band colour between them (sampled from the tile's bleed margin)
  const textAngle0 = (1.15 * L) / aspect / R;
  const reps = Math.max(1, Math.min(4, Math.round((2 * Math.PI) / textAngle0)));
  const dphi = (2 * Math.PI) / reps;
  const tA = Math.min(dphi, textAngle0);
  // e1 faces the viewer (one copy is centred on the visible side), e2 = u x e1 is the text "up"
  let w: Vec3 = [view[0] - dot(view, u) * u[0], view[1] - dot(view, u) * u[1], view[2] - dot(view, u) * u[2]];
  if (Math.hypot(w[0], w[1], w[2]) < 1e-3) w = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const e1 = normalize([w[0] - dot(w, u) * u[0], w[1] - dot(w, u) * u[1], w[2] - dot(w, u) * u[2]]);
  const e2 = cross(u, e1);
  const [W, H] = atlas.size;
  const r = atlas.rects[tileKey];
  const u0 = r[0] / W;
  const u1 = r[2] / W;
  const v0 = 1 - r[3] / H;
  const v1 = 1 - r[1] / H;
  const vBg = 1 - (r[1] - atlas.bleed / 2) / H;
  const md = createMeshData();
  const radial = (phi: number): Vec3 => [Math.cos(phi) * e1[0] + Math.sin(phi) * e2[0], Math.cos(phi) * e1[1] + Math.sin(phi) * e2[1], Math.cos(phi) * e1[2] + Math.sin(phi) * e2[2]];
  // one strip from phiA to phiB; v runs v0 -> v1 over a text strip, constant (band colour) over a gap strip
  const strip = (phiA: number, phiB: number, text: boolean) => {
    if (phiB - phiA < 1e-6) return;
    const seg = Math.max(2, Math.ceil((phiB - phiA) / ((2 * Math.PI) / 36)));
    const base = md.positions.length / 3;
    for (let k = 0; k <= seg; k++) {
      const phi = phiA + ((phiB - phiA) * k) / seg;
      const n = radial(phi);
      const v = text ? v0 + (k / seg) * (v1 - v0) : vBg;
      for (const [s, uu] of [[-L / 2, u0], [L / 2, u1]] as const) {
        pushVertex(md, [center[0] + s * u[0] + R * n[0], center[1] + s * u[1] + R * n[1], center[2] + s * u[2] + R * n[2]], n, [uu, v]);
      }
    }
    for (let k = 0; k < seg; k++) {
      const a = base + 2 * k;
      pushQuadFacing(md, a, a + 1, a + 3, a + 2, radial(phiA + ((phiB - phiA) * (k + 0.5)) / seg));
    }
  };
  for (let j = 0; j < reps; j++) {
    const c = j * dphi;
    strip(c - dphi / 2, c - tA / 2, false);
    strip(c - tA / 2, c + tA / 2, true);
    strip(c + tA / 2, c + dphi / 2, false);
  }
  return md;
}

/** Point at fraction `t` along the straight segment a -> b (marker placement helper). */
export function along(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Direction a -> b. */
export function dir(a: Vec3, b: Vec3): Vec3 {
  return normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
}
