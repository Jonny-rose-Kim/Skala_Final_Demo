/**
 * Machined block around a round bore: the solid between the circle r = rIn and an axis-aligned rectangle
 * [x0, x1] x [z0, z1] (the bore axis is the +Y axis through the origin), between heights y0 and y1. Built in
 * polar cells (phi from +X toward +Z, the revolveProfile convention), so the cutaway sector keeps exactly the
 * cells inside the kept angular ranges and the section caps run along the same cut planes as revolved parts.
 *
 * Windows are radial tunnels through the block (ports): cells inside an (azimuth, y) window are left open and
 * their side / top / bottom walls are closed. The inner face (r = rIn) is not drawn: the round chamber wall
 * occupies it.
 */
import type { AngularInterval } from "../../config/geometry";
import { isFullCircle, tangentAt } from "./revolve";
import { triangulatePolygon } from "./triangulate";
import { createMeshData, pushQuadFacing, pushTriangleFacing, pushVertex, type MeshData, type Vec3 } from "./types";

export interface BoxedShellWindow {
  azimuth: number;
  halfAngle: number;
  y0: number;
  y1: number;
}

export interface BoxedShellOptions {
  rIn: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
  windows?: BoxedShellWindow[];
  ranges?: AngularInterval[];
  segments?: number;
}

const TAU = Math.PI * 2;
const EPS = 1e-7;

const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

/** Distance from the axis to the rectangle boundary along azimuth phi (origin inside the rectangle). */
export function rectRadius(o: Pick<BoxedShellOptions, "x0" | "x1" | "z0" | "z1">, phi: number): number {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  let t = Infinity;
  if (c > EPS) t = Math.min(t, o.x1 / c);
  if (c < -EPS) t = Math.min(t, o.x0 / c);
  if (s > EPS) t = Math.min(t, o.z1 / s);
  if (s < -EPS) t = Math.min(t, o.z0 / s);
  return t;
}

function inWindow(w: BoxedShellWindow, phi: number, y: number): boolean {
  const d = Math.abs(((phi - w.azimuth + Math.PI) % TAU + TAU) % TAU - Math.PI);
  return d < w.halfAngle - EPS && y > w.y0 + EPS && y < w.y1 - EPS;
}

/** Sorted angular breakpoints of one kept range (uniform segments + rectangle corners + window edges). */
function breakpoints(o: BoxedShellOptions, r: AngularInterval, segments: number): number[] {
  const pts = new Set<number>();
  const n = Math.max(2, Math.ceil((segments * r.sweep) / TAU));
  for (let i = 0; i <= n; i++) pts.add(r.start + (r.sweep * i) / n);
  const extra: number[] = [Math.atan2(o.z1, o.x1), Math.atan2(o.z1, o.x0), Math.atan2(o.z0, o.x0), Math.atan2(o.z0, o.x1)];
  for (const w of o.windows ?? []) extra.push(w.azimuth - w.halfAngle, w.azimuth + w.halfAngle);
  for (const e of extra) {
    const d = wrap(e - r.start);
    if (d > EPS && d < r.sweep - EPS) pts.add(r.start + d);
  }
  return [...pts].sort((a, b) => a - b);
}

function ylevels(o: BoxedShellOptions): number[] {
  const ys = new Set<number>([o.y0, o.y1]);
  for (const w of o.windows ?? []) for (const y of [w.y0, w.y1]) if (y > o.y0 + EPS && y < o.y1 - EPS) ys.add(y);
  return [...ys].sort((a, b) => a - b);
}

function at(r: number, phi: number, y: number): Vec3 {
  return [r * Math.cos(phi), y, r * Math.sin(phi)];
}

function quad(md: MeshData, a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3): void {
  const i0 = pushVertex(md, a, n, [a[0] + a[2], a[1]]);
  const i1 = pushVertex(md, b, n, [b[0] + b[2], b[1]]);
  const i2 = pushVertex(md, c, n, [c[0] + c[2], c[1]]);
  const i3 = pushVertex(md, d, n, [d[0] + d[2], d[1]]);
  pushQuadFacing(md, i0, i1, i2, i3, n);
}

/** Outward face normal of the rectangle side hit at azimuth phi. */
function faceNormal(o: BoxedShellOptions, phi: number): Vec3 {
  const R = rectRadius(o, phi);
  const x = R * Math.cos(phi);
  const z = R * Math.sin(phi);
  const dx = Math.min(Math.abs(x - o.x1), Math.abs(x - o.x0));
  const dz = Math.min(Math.abs(z - o.z1), Math.abs(z - o.z0));
  if (dx <= dz) return [x > 0 ? 1 : -1, 0, 0];
  return [0, 0, z > 0 ? 1 : -1];
}

export function boxedShell(o: BoxedShellOptions): MeshData {
  const md = createMeshData();
  const ranges = o.ranges && o.ranges.length ? o.ranges : [{ start: 0, sweep: TAU }];
  const segments = o.segments ?? 96;
  const ys = ylevels(o);
  const wins = o.windows ?? [];
  const open = (phi: number, y: number) => wins.some((w) => inWindow(w, phi, y));
  for (const r of ranges) {
    const ph = breakpoints(o, r, segments);
    for (let i = 0; i + 1 < ph.length; i++) {
      const a = ph[i];
      const b = ph[i + 1];
      const m = (a + b) / 2;
      const Ra = rectRadius(o, a);
      const Rb = rectRadius(o, b);
      const nOut = faceNormal(o, m);
      for (let j = 0; j + 1 < ys.length; j++) {
        const y0 = ys[j];
        const y1 = ys[j + 1];
        const ym = (y0 + y1) / 2;
        const isOpen = open(m, ym);
        if (!isOpen) {
          // outer face
          quad(md, at(Ra, a, y0), at(Rb, b, y0), at(Rb, b, y1), at(Ra, a, y1), nOut);
          // top / bottom of the block, or the roof / floor of a tunnel cell above / below
          if (j === ys.length - 2) quad(md, at(o.rIn, a, y1), at(o.rIn, b, y1), at(Rb, b, y1), at(Ra, a, y1), [0, 1, 0]);
          if (j === 0) quad(md, at(o.rIn, a, y0), at(o.rIn, b, y0), at(Rb, b, y0), at(Ra, a, y0), [0, -1, 0]);
        } else {
          if (j + 1 < ys.length - 1 && !open(m, (ys[j + 1] + ys[j + 2]) / 2)) quad(md, at(o.rIn, a, y1), at(o.rIn, b, y1), at(Rb, b, y1), at(Ra, a, y1), [0, -1, 0]);
          if (j > 0 && !open(m, (ys[j - 1] + ys[j]) / 2)) quad(md, at(o.rIn, a, y0), at(o.rIn, b, y0), at(Rb, b, y0), at(Ra, a, y0), [0, 1, 0]);
          // tunnel side walls toward closed neighbours (inside the kept range only; range ends get section caps)
          const ta = tangentAt(a);
          const tb = tangentAt(b);
          if (i > 0 && !open((ph[i - 1] + a) / 2, ym)) quad(md, at(o.rIn, a, y0), at(Ra, a, y0), at(Ra, a, y1), at(o.rIn, a, y1), ta);
          if (i + 2 < ph.length && !open((b + ph[i + 2]) / 2, ym)) quad(md, at(o.rIn, b, y0), at(Rb, b, y0), at(Rb, b, y1), at(o.rIn, b, y1), [-tb[0], -tb[1], -tb[2]]);
        }
      }
    }
  }
  return md;
}

/** Section caps of the block on the boundaries of the kept ranges (closed cells only). */
export function boxedShellCaps(o: BoxedShellOptions, ranges: AngularInterval[]): MeshData {
  const md = createMeshData();
  if (!ranges.length || isFullCircle(ranges)) return md;
  const ys = ylevels(o);
  const wins = o.windows ?? [];
  for (const r of ranges) {
    for (const [phi, sgn, probe] of [
      [r.start, -1, r.start + 1e-4],
      [r.start + r.sweep, 1, r.start + r.sweep - 1e-4],
    ] as [number, number, number][]) {
      const t = tangentAt(phi);
      const n: Vec3 = [t[0] * sgn, 0, t[2] * sgn];
      const R = rectRadius(o, phi);
      for (let j = 0; j + 1 < ys.length; j++) {
        const ym = (ys[j] + ys[j + 1]) / 2;
        if (wins.some((w) => inWindow(w, probe, ym))) continue;
        quad(md, at(o.rIn, phi, ys[j]), at(R, phi, ys[j]), at(R, phi, ys[j + 1]), at(o.rIn, phi, ys[j + 1]), n);
      }
    }
  }
  return md;
}

/** Mirror about the plane z = 0 (normals follow, winding is reversed so faces stay front-facing). */
export function mirrorZMeshData(md: MeshData): MeshData {
  const out: MeshData = { positions: md.positions.slice(), normals: md.normals.slice(), uvs: md.uvs.slice(), indices: [] };
  for (let i = 2; i < out.positions.length; i += 3) {
    out.positions[i] = -out.positions[i];
    out.normals[i] = -out.normals[i];
  }
  for (let t = 0; t < md.indices.length; t += 3) out.indices.push(md.indices[t], md.indices[t + 2], md.indices[t + 1]);
  return out;
}

/** Kept ranges mirrored about z = 0 (phi -> -phi). */
export function mirrorRanges(ranges: AngularInterval[]): AngularInterval[] {
  return ranges.map((r) => ({ start: wrap(-(r.start + r.sweep)), sweep: r.sweep }));
}

/**
 * Horizontal slab between y0 and y1 from an outline in the XZ plane with holes (any winding): triangulated caps
 * plus side walls facing out of the material (outline walls outward, hole walls toward the hole centre).
 */
export function slabWithHoles(outline: [number, number][], holes: [number, number][][], y0: number, y1: number): MeshData {
  const md = createMeshData();
  const tri = triangulatePolygon(outline, holes);
  for (const [y, ny] of [[y1, 1], [y0, -1]] as [number, number][]) {
    const base = tri.points.map((p) => pushVertex(md, [p[0], y, p[1]], [0, ny, 0], [p[0], p[1]]));
    for (let t = 0; t < tri.indices.length; t += 3) pushTriangleFacing(md, base[tri.indices[t]], base[tri.indices[t + 1]], base[tri.indices[t + 2]], [0, ny, 0]);
  }
  const wall = (loop: [number, number][], outward: boolean) => {
    let cx = 0;
    let cz = 0;
    for (const p of loop) {
      cx += p[0] / loop.length;
      cz += p[1] / loop.length;
    }
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const mx = (a[0] + b[0]) / 2 - cx;
      const mz = (a[1] + b[1]) / 2 - cz;
      let nx = b[1] - a[1];
      let nz = -(b[0] - a[0]);
      if ((nx * mx + nz * mz > 0) !== outward) {
        nx = -nx;
        nz = -nz;
      }
      const l = Math.hypot(nx, nz) || 1;
      quad(md, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [nx / l, 0, nz / l]);
    }
  };
  wall(outline, true);
  for (const h of holes) wall(h, false);
  return md;
}
