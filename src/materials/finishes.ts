/**
 * Surface finishes layered on the base PBR presets (procedural library and GLB exterior materials alike):
 * clear-coated powder paint, brushed (anisotropic) stainless and aluminium, smoked viewing glass and glossy
 * screen glass. Keyed by material name (library ref or Blender palette key); unknown names are left untouched.
 * Clean-room equipment: no dirt, rust or wear is added.
 */
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Material } from "@babylonjs/core/Materials/material";

type Finish = (m: PBRMaterial) => void;

const paint = (coat: number, rough: number): Finish => (m) => {
  m.clearCoat.isEnabled = true;
  m.clearCoat.intensity = coat;
  m.clearCoat.roughness = 0.22;
  m.roughness = rough;
};

const brushed = (aniso: number, rough: number): Finish => (m) => {
  m.anisotropy.isEnabled = true;
  m.anisotropy.intensity = aniso;
  m.anisotropy.direction.set(1, 0);
  m.roughness = rough;
};

// smoked window glass: a weak, slightly soft reflection. A mirror finish reflected the 256 px baked bay environment
// as a blurred, streaky smear across every enclosure window.
const smokedGlass: Finish = (m) => {
  m.albedoColor = new Color3(0.1, 0.115, 0.125);
  m.metallic = 0;
  m.roughness = 0.14;
  m.alpha = 0.3;
  m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  m.indexOfRefraction = 1.5;
  m.environmentIntensity = 0.4;
  m.backFaceCulling = false;
};

const screenGlass: Finish = (m) => {
  m.clearCoat.isEnabled = true;
  m.clearCoat.intensity = 1;
  m.clearCoat.roughness = 0.04;
  m.roughness = 0.35;
};

const FINISHES: Record<string, Finish> = {
  // Blender palette keys (GLB exteriors)
  paint_offwhite: paint(0.3, 0.42),
  paint_lightgray: paint(0.3, 0.45),
  paint_graphite: paint(0.22, 0.5),
  stainless: brushed(0.35, 0.24),
  aluminum: brushed(0.25, 0.3),
  glass_smoke: smokedGlass,
  screen: screenGlass,
  vehicle_white: paint(0.5, 0.35),
  // procedural library refs
  "mat.painted_offwhite": paint(0.3, 0.44),
  "mat.painted_housing": paint(0.25, 0.48),
  "mat.painted_dark": paint(0.2, 0.52),
  // procedural metals carry a roughness-noise texture: anisotropy on top of it sparkles, so only a mild one on stainless
  "mat.stainless": (m) => {
    m.roughness = 0.34;
  },
  // bead-blasted / machined vacuum bodies: satin, so the bay environment reflects as a soft gradient on large flat
  // blocks instead of hard horizontal bands (which read as stretched textures)
  "mat.aluminum_machined": (m) => {
    m.roughness = 0.46;
  },
  // FOUP: glossy smoked shell, translucent amber window plates (the slot ribs and wafers read through them)
  "mat.foup_shell": paint(0.55, 0.22),
  "mat.amber_polycarbonate": (m) => {
    m.alpha = 0.5;
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    m.roughness = 0.12;
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 0.8;
    m.clearCoat.roughness = 0.05;
    m.needDepthPrePass = true;
  },
  // window / viewport glass: a soft, weak reflection (a mirror finish showed the 256 px baked environment as a dark
  // streaky smear across the EFEM and enclosure windows)
  "mat.quartz": (m) => {
    m.roughness = 0.1;
    m.environmentIntensity = 0.55;
  },
};

const applied = new WeakSet<Material>();

/** Apply the finish for this material's name once (idempotent). */
export function applyFinish(mat: Material | null | undefined): void {
  if (!mat || applied.has(mat) || !(mat instanceof PBRMaterial)) return;
  const f = FINISHES[mat.name];
  if (!f) return;
  f(mat);
  applied.add(mat);
}

export const FINISHED_MATERIAL_NAMES = Object.keys(FINISHES);
