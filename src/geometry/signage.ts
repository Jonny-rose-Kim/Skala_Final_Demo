/**
 * Flat signage decals for procedural parts (safety labels, EMO plates, nameplates) from the shared atlas
 * written by scripts/assets/make-signage.py (also used by the Blender exteriors). Generic fab signage and
 * domain ids only: no manufacturer logo or operating value.
 */
import atlas from "../../assets/source/textures/signage/tool_signage.json";
import { createMeshData, pushQuadFacing, pushVertex, type MeshData, type Vec3 } from "./meshlib";

export type SignageKey = keyof typeof atlas.rects;

export function hasSignage(key: string): key is SignageKey {
  return key in atlas.rects;
}

/** Height of a decal of the given width (atlas aspect). */
export function signageHeight(key: SignageKey, width: number): number {
  const r = atlas.rects[key];
  return (width * (r[3] - r[1])) / (r[2] - r[0]);
}

/**
 * Quad on a vertical face: `normal` is the outward face normal (XZ plane), the text reads correctly from outside
 * (right = up x viewing direction in the left-handed frame). UV v runs up (textures load with invertY).
 */
export function signageQuad(key: SignageKey, center: Vec3, normal: [number, number], width: number): MeshData {
  const [W, H] = atlas.size;
  const r = atlas.rects[key];
  const h = signageHeight(key, width);
  const [nx, nz] = normal;
  // viewing direction d = -n; right = up x d = (d.z, 0, -d.x)
  const rx = -nz;
  const rz = nx;
  const u0 = r[0] / W;
  const u1 = r[2] / W;
  const v0 = 1 - r[3] / H;
  const v1 = 1 - r[1] / H;
  const md = createMeshData();
  const n: Vec3 = [nx, 0, nz];
  const corner = (sx: number, sy: number, u: number, v: number) =>
    pushVertex(md, [center[0] + (sx * rx * width) / 2, center[1] + (sy * h) / 2, center[2] + (sx * rz * width) / 2], n, [u, v]);
  const a = corner(-1, -1, u0, v0);
  const b = corner(1, -1, u1, v0);
  const c = corner(1, 1, u1, v1);
  const d = corner(-1, 1, u0, v1);
  pushQuadFacing(md, a, b, c, d, n);
  return md;
}

/** Full-texture quad on a vertical face (screens): `normal` outward in the XZ plane, size width x height. */
export function texturedQuad(center: Vec3, normal: [number, number], width: number, height: number): MeshData {
  const [nx, nz] = normal;
  const rx = -nz;
  const rz = nx;
  const md = createMeshData();
  const n: Vec3 = [nx, 0, nz];
  const corner = (sx: number, sy: number, u: number, v: number) => pushVertex(md, [center[0] + (sx * rx * width) / 2, center[1] + (sy * height) / 2, center[2] + (sx * rz * width) / 2], n, [u, v]);
  const a = corner(-1, -1, 0, 0);
  const b = corner(1, -1, 1, 0);
  const c = corner(1, 1, 1, 1);
  const d = corner(-1, 1, 0, 1);
  pushQuadFacing(md, a, b, c, d, n);
  return md;
}
