import { describe, expect, it } from "vitest";
import atlas from "../../assets/source/textures/signage/pipe_markers.json";
import { pipeMarker } from "../../src/geometry/pipeMarkers";
import type { MeshData, Vec3 } from "../../src/geometry/meshlib";

const [W, H] = atlas.size;
const tileUV = (key: keyof typeof atlas.rects) => {
  const r = atlas.rects[key];
  return { u0: r[0] / W, u1: r[2] / W, v0: 1 - r[3] / H, v1: 1 - r[1] / H, vBg: 1 - (r[1] - atlas.bleed / 2) / H };
};
const vert = (md: MeshData, i: number) => ({
  p: [md.positions[i * 3], md.positions[i * 3 + 1], md.positions[i * 3 + 2]] as Vec3,
  n: [md.normals[i * 3], md.normals[i * 3 + 1], md.normals[i * 3 + 2]] as Vec3,
  uv: [md.uvs[i * 2], md.uvs[i * 2 + 1]] as [number, number],
});
const count = (md: MeshData) => md.positions.length / 3;
/** Correlation sign of the atlas u with a world coordinate (text reading direction). */
function uAlong(md: MeshData, axis: 0 | 1 | 2): number {
  const n = count(md);
  let pm = 0;
  let um = 0;
  for (let i = 0; i < n; i++) {
    const { p, uv } = vert(md, i);
    pm += p[axis] / n;
    um += uv[0] / n;
  }
  let s = 0;
  for (let i = 0; i < n; i++) {
    const { p, uv } = vert(md, i);
    s += (p[axis] - pm) * (uv[0] - um);
  }
  return Math.sign(s);
}

describe("pipe ID markers", () => {
  const c: Vec3 = [1, 0.5, -0.2];

  it("reads toward the viewer's right and uses the reversed-arrow tile when the flow runs the other way", () => {
    // viewer on -Z looking +Z: screen right is +X
    const fwd = pipeMarker("pm_proc_gas", c, [1, 0, 0], 0.005, { view: [0, 0, -1], length: 0.1 });
    const rev = pipeMarker("pm_proc_gas", c, [-1, 0, 0], 0.005, { view: [0, 0, -1], length: 0.1 });
    expect(uAlong(fwd, 0)).toBe(1);
    expect(uAlong(rev, 0)).toBe(1);
    const tf = tileUV("pm_proc_gas");
    const tr = tileUV("pm_proc_gas_rev");
    for (let i = 0; i < count(fwd); i++) expect(vert(fwd, i).uv[0]).toBeGreaterThanOrEqual(tf.u0 - 1e-9);
    for (let i = 0; i < count(rev); i++) {
      const u = vert(rev, i).uv[0];
      expect(u >= tr.u0 - 1e-9 && u <= tr.u1 + 1e-9).toBe(true);
    }
  });

  it("reads upward on a vertical run whatever the flow direction", () => {
    const down = pipeMarker("pm_foreline", c, [0, -1, 0], 0.025, { view: [1, 0, 0], length: 0.1 });
    expect(uAlong(down, 1)).toBe(1);
    const t = tileUV("pm_foreline_rev");
    for (let i = 0; i < count(down); i++) {
      const v = vert(down, i).uv[1];
      expect((v >= t.v0 - 1e-9 && v <= t.v1 + 1e-9) || Math.abs(v - t.vBg) < 1e-9).toBe(true);
    }
  });

  it("wraps the pipe just outside its surface with outward normals and length as asked", () => {
    const r = 0.016;
    const md = pipeMarker("pm_chem", c, [0, 0, 1], r, { view: [-1, 0.3, 0], length: 0.16 });
    let zMin = Infinity;
    let zMax = -Infinity;
    for (let i = 0; i < count(md); i++) {
      const { p, n } = vert(md, i);
      const d: Vec3 = [p[0] - c[0], p[1] - c[1], 0];
      const rad = Math.hypot(d[0], d[1]);
      expect(rad).toBeGreaterThan(r);
      expect(rad).toBeLessThan(r + 0.003);
      expect(d[0] * n[0] + d[1] * n[1]).toBeGreaterThan(0);
      zMin = Math.min(zMin, p[2]);
      zMax = Math.max(zMax, p[2]);
    }
    expect(zMax - zMin).toBeCloseTo(0.16, 6);
  });

  it("keeps at most four text copies around a fat pipe (band colour between them)", () => {
    const md = pipeMarker("pm_foreline", c, [0, 1, 0], 0.05, { length: 0.1 });
    const t = tileUV("pm_foreline");
    const textTop = new Set<string>();
    for (let i = 0; i < count(md); i++) {
      const { p, uv } = vert(md, i);
      if (Math.abs(uv[1] - t.v1) < 1e-9) textTop.add(`${p[0].toFixed(4)},${p[2].toFixed(4)}`);
    }
    // each text copy has one "top" edge line (two vertices along the pipe share its x, z)
    expect(textTop.size).toBeLessThanOrEqual(4);
    expect(textTop.size).toBeGreaterThanOrEqual(1);
  });
});
