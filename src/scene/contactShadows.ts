/**
 * Soft contact shading on the fab floor under each fixed tool. The plan footprints of every mesh that stands on
 * the floor (cabinets, frames, legs, columns, load port pedestals, chillers) are rasterised into one canvas per
 * tool, blurred, and laid a few millimetres above the floor tiles as a dark alpha decal. Screen-space AO only
 * darkens a few centimetres at a contact and the perforated tiles hide the key-light shadow, so without this a
 * tool reads as placed on the floor rather than standing on it. Visual only: no physical shadow is computed.
 */
import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";

export interface ContactShadowSource {
  id: string;
  meshes: Iterable<Mesh>;
}

export interface ContactShadowOptions {
  /** A mesh counts as standing on the floor when its bottom lies within this height above it (m). */
  contactHeight: number;
  /** Footprints grow by this much before blurring (m). */
  grow: number;
  /** Blur radius of the fade around each footprint (m). */
  blur: number;
  /** Decal darkness (0..1). */
  strength: number;
  /** Raster resolution (m per pixel). */
  resolution: number;
  /** Lift above the floor top, clear of the tile surface (m). */
  lift: number;
}

const DEFAULTS: ContactShadowOptions = { contactHeight: 0.08, grow: 0.025, blur: 0.09, strength: 0.6, resolution: 0.012, lift: 0.009 };

export type PlanRect = [number, number, number, number];

/**
 * Plan rectangles (x0, z0, x1, z1) of the boxes that stand on the floor: bottom within `contactHeight` of the floor,
 * at least 3 cm tall (thin plates lying on the floor cast no contact shade) and not entirely below it.
 */
export function floorFootprints(boxes: { min: [number, number, number]; max: [number, number, number] }[], floorY: number, contactHeight: number): PlanRect[] {
  const out: PlanRect[] = [];
  for (const b of boxes) {
    if (b.min[1] > floorY + contactHeight) continue;
    if (b.max[1] < floorY + 0.03) continue;
    if (b.max[0] - b.min[0] < 0.005 || b.max[2] - b.min[2] < 0.005) continue;
    out.push([b.min[0], b.min[2], b.max[0], b.max[2]]);
  }
  return out;
}

export class ContactShadows {
  private readonly meshes: Mesh[] = [];
  private readonly textures: DynamicTexture[] = [];
  private readonly materials: StandardMaterial[] = [];

  constructor(scene: Scene, sources: ContactShadowSource[], floorY: number, opts: Partial<ContactShadowOptions> = {}) {
    const o = { ...DEFAULTS, ...opts };
    for (const src of sources) {
      const boxes: { min: [number, number, number]; max: [number, number, number] }[] = [];
      for (const m of src.meshes) {
        if (!m.isEnabled() || !m.isVisible || m.getTotalVertices() === 0) continue;
        m.computeWorldMatrix(true);
        const bb = m.getBoundingInfo().boundingBox;
        boxes.push({ min: [bb.minimumWorld.x, bb.minimumWorld.y, bb.minimumWorld.z], max: [bb.maximumWorld.x, bb.maximumWorld.y, bb.maximumWorld.z] });
      }
      const rects = floorFootprints(boxes, floorY, o.contactHeight);
      if (!rects.length) continue;
      const pad = o.grow + o.blur * 2;
      const x0 = Math.min(...rects.map((r) => r[0])) - pad;
      const z0 = Math.min(...rects.map((r) => r[1])) - pad;
      const x1 = Math.max(...rects.map((r) => r[2])) + pad;
      const z1 = Math.max(...rects.map((r) => r[3])) + pad;
      const w = Math.min(2048, Math.ceil((x1 - x0) / o.resolution));
      const h = Math.min(2048, Math.ceil((z1 - z0) / o.resolution));
      const sx = w / (x1 - x0);
      const sz = h / (z1 - z0);
      // footprints on a scratch canvas, then drawn blurred into the texture canvas
      const scratch = document.createElement("canvas");
      scratch.width = w;
      scratch.height = h;
      const sc = scratch.getContext("2d")!;
      sc.fillStyle = "#000";
      // canvas x = world x; canvas y runs from z1 (top) down to z0, matching the ground UVs (v = 1 at +z)
      for (const r of rects) sc.fillRect((r[0] - o.grow - x0) * sx, (z1 - (r[3] + o.grow)) * sz, (r[2] - r[0] + 2 * o.grow) * sx, (r[3] - r[1] + 2 * o.grow) * sz);
      const tex = new DynamicTexture(`env.contactShadow.${src.id}.tex`, { width: w, height: h }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
      tex.hasAlpha = true;
      tex.wrapU = Texture.CLAMP_ADDRESSMODE;
      tex.wrapV = Texture.CLAMP_ADDRESSMODE;
      const ctx = tex.getContext() as CanvasRenderingContext2D;
      ctx.clearRect(0, 0, w, h);
      ctx.filter = `blur(${Math.max(1, Math.round(o.blur * sx))}px)`;
      ctx.drawImage(scratch, 0, 0);
      ctx.filter = "none";
      tex.update(true);
      const mat = new StandardMaterial(`env.contactShadow.${src.id}`, scene);
      mat.diffuseColor = Color3.Black();
      mat.specularColor = Color3.Black();
      mat.emissiveColor = Color3.Black();
      mat.disableLighting = true;
      mat.opacityTexture = tex;
      mat.alpha = o.strength;
      mat.backFaceCulling = true;
      mat.zOffset = -2;
      const g = MeshBuilder.CreateGround(`env.contactShadow.${src.id}`, { width: x1 - x0, height: z1 - z0 }, scene);
      g.position.set((x0 + x1) / 2, floorY + o.lift, (z0 + z1) / 2);
      g.material = mat;
      g.isPickable = false;
      g.receiveShadows = false;
      g.metadata = { isGround: true, isEnvironment: true };
      g.freezeWorldMatrix();
      this.meshes.push(g);
      this.textures.push(tex);
      this.materials.push(mat);
    }
  }

  get all(): readonly Mesh[] {
    return this.meshes;
  }

  setEnabled(on: boolean): void {
    for (const m of this.meshes) if (m.isEnabled() !== on) m.setEnabled(on);
  }

  dispose(): void {
    for (const m of this.meshes) m.dispose(false, false);
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
