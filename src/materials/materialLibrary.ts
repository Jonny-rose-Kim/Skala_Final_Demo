/**
 * Shared PBR material presets. Materials are shared between meshes of one scene; per-instance
 * variants (x-ray transparency) are created lazily as clones so changing one instance never
 * affects another.
 */
import type { Scene } from "@babylonjs/core/scene";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { MaterialRef } from "../domain/types";
import type { ProceduralTextureSet } from "./proceduralTextures";
import { applyFinish } from "./finishes";

export interface MaterialPreset {
  albedo: [number, number, number];
  metallic: number;
  roughness: number;
  normal?: keyof Pick<ProceduralTextureSet, "brushedNormal" | "machinedNormal" | "ceramicNormal">;
  normalStrength?: number;
  roughnessNoise?: boolean;
  /** texture repeats per meter */
  uvScale?: number;
  specularAA?: boolean;
  environmentIntensity?: number;
}

export const MATERIAL_PRESETS: Record<Exclude<MaterialRef, "none" | "quartz">, MaterialPreset> = {
  // machined / bead-blasted vacuum bodies: isotropic fine texture (linear brush streaks read as stretched UVs on large blocks)
  aluminum_machined: { albedo: [0.86, 0.87, 0.88], metallic: 1, roughness: 0.36, normal: "machinedNormal", normalStrength: 0.1, uvScale: 5 },
  aluminum_anodized: { albedo: [0.38, 0.39, 0.41], metallic: 0.55, roughness: 0.62, normal: "machinedNormal", normalStrength: 0.5, roughnessNoise: true, uvScale: 5 },
  stainless: { albedo: [0.8, 0.81, 0.83], metallic: 1, roughness: 0.3, normal: "brushedNormal", normalStrength: 0.14, roughnessNoise: true, uvScale: 14 },
  painted_housing: { albedo: [0.62, 0.63, 0.61], metallic: 0, roughness: 0.5, normal: "machinedNormal", normalStrength: 0.12, uvScale: 3 },
  ceramic: { albedo: [0.93, 0.90, 0.84], metallic: 0, roughness: 0.48, normal: "ceramicNormal", normalStrength: 0.5, uvScale: 8 },
  silicon_wafer: { albedo: [0.17, 0.18, 0.21], metallic: 0.9, roughness: 0.18, specularAA: true, environmentIntensity: 0.3 },
  copper: { albedo: [0.93, 0.62, 0.45], metallic: 1, roughness: 0.34, normal: "brushedNormal", normalStrength: 0.3, uvScale: 12 },
  nichrome: { albedo: [0.55, 0.52, 0.48], metallic: 1, roughness: 0.55, normal: "machinedNormal", normalStrength: 0.3, uvScale: 20 },
  dark_steel: { albedo: [0.32, 0.33, 0.35], metallic: 1, roughness: 0.5, normal: "machinedNormal", normalStrength: 0.4, uvScale: 6 },
  painted_dark: { albedo: [0.2, 0.21, 0.23], metallic: 0, roughness: 0.55, normal: "machinedNormal", normalStrength: 0.1, uvScale: 3 },
  polymer_pad: { albedo: [0.74, 0.7, 0.6], metallic: 0, roughness: 0.88, normal: "ceramicNormal", normalStrength: 0.55, roughnessNoise: true, uvScale: 12 },
  polymer_white: { albedo: [0.9, 0.9, 0.87], metallic: 0, roughness: 0.6, normal: "ceramicNormal", normalStrength: 0.15, uvScale: 8 },
  rubber_membrane: { albedo: [0.3, 0.29, 0.27], metallic: 0, roughness: 0.92, normal: "ceramicNormal", normalStrength: 0.25, uvScale: 10 },
  foup_polymer: { albedo: [0.42, 0.47, 0.53], metallic: 0, roughness: 0.42, normal: "machinedNormal", normalStrength: 0.08, uvScale: 4, environmentIntensity: 0.9 },
  safety_marking: { albedo: [0.95, 0.74, 0.12], metallic: 0, roughness: 0.6, uvScale: 4 },
  belt_fabric: { albedo: [0.18, 0.18, 0.2], metallic: 0, roughness: 0.95, normal: "ceramicNormal", normalStrength: 0.3, uvScale: 30 },
  // exterior painted sheet metal of the tools (off-white powder coat) and robot covers
  painted_offwhite: { albedo: [0.8, 0.81, 0.79], metallic: 0, roughness: 0.46, normal: "machinedNormal", normalStrength: 0.06, uvScale: 2, environmentIntensity: 0.85 },
  // gray PVC / PP of wet-zone parts (splash shields, drip trays, drain lines)
  polymer_gray: { albedo: [0.46, 0.48, 0.5], metallic: 0, roughness: 0.55, normal: "ceramicNormal", normalStrength: 0.12, uvScale: 6 },
  // patterned wafer frontside (oxide film over the STI pattern reads blue-violet); makes face up / face down visible
  // red reflective position strip along the OHT rails
  marking_red: { albedo: [0.72, 0.09, 0.11], metallic: 0, roughness: 0.45, uvScale: 4 },
  // smoked dark polycarbonate FOUP shell (documentary footage: near-black shells)
  // moulded charcoal polycarbonate shell (satin), smoked amber window plates
  foup_shell: { albedo: [0.14, 0.145, 0.155], metallic: 0, roughness: 0.38, normal: "machinedNormal", normalStrength: 0.05, uvScale: 4, environmentIntensity: 1.0 },
  // amber polycarbonate window plates on the FOUP back and sides
  amber_polycarbonate: { albedo: [0.56, 0.34, 0.13], metallic: 0, roughness: 0.22, uvScale: 4, environmentIntensity: 0.8 },
  // unlit indicator lenses (status LED rows on the load ports; no lit state is implied)
  indicator_green: { albedo: [0.12, 0.55, 0.25], metallic: 0, roughness: 0.25, uvScale: 4 },
  indicator_blue: { albedo: [0.15, 0.3, 0.75], metallic: 0, roughness: 0.25, uvScale: 4 },
  lamp_red: { albedo: [0.55, 0.06, 0.05], metallic: 0, roughness: 0.18, environmentIntensity: 0.9 },
  lamp_amber: { albedo: [0.62, 0.36, 0.04], metallic: 0, roughness: 0.18, environmentIntensity: 0.9 },
  lamp_green: { albedo: [0.07, 0.42, 0.14], metallic: 0, roughness: 0.18, environmentIntensity: 0.9 },
  lamp_blue: { albedo: [0.08, 0.2, 0.6], metallic: 0, roughness: 0.18, environmentIntensity: 0.9 },
  signage: { albedo: [1, 1, 1], metallic: 0, roughness: 0.42, environmentIntensity: 0.8 },
  hmi_screen: { albedo: [0.02, 0.02, 0.025], metallic: 0, roughness: 0.12, environmentIntensity: 1.0 },
  hmi_screen_producer: { albedo: [0.02, 0.02, 0.025], metallic: 0, roughness: 0.12, environmentIntensity: 1.0 },
  hmi_screen_etch: { albedo: [0.02, 0.02, 0.025], metallic: 0, roughness: 0.12, environmentIntensity: 1.0 },
  hmi_screen_clean: { albedo: [0.02, 0.02, 0.025], metallic: 0, roughness: 0.12, environmentIntensity: 1.0 },
  // printed vinyl pipe marker (satin)
  pipe_marker: { albedo: [1, 1, 1], metallic: 0, roughness: 0.48, environmentIntensity: 0.7 },
  wafer_front: { albedo: [0.2, 0.22, 0.46], metallic: 0.35, roughness: 0.16, specularAA: true, environmentIntensity: 0.45 },
};

const SIGNAGE_URL = "/textures/tool_signage.png";
const PIPE_MARKER_URL = "/textures/pipe_markers.png";
const HMI_URLS: Partial<Record<MaterialRef, string>> = {
  hmi_screen: "/textures/hmi_mimic.png",
  hmi_screen_producer: "/textures/hmi_mimic_producer.png",
  hmi_screen_etch: "/textures/hmi_mimic_etch.png",
  hmi_screen_clean: "/textures/hmi_mimic_clean.png",
};

function capClass(ref: string): "metal" | "ceramic" | "polymer" | "plain" {
  if (/aluminum|stainless|steel|copper|nichrome/.test(ref)) return "metal";
  if (/ceramic|quartz|silicon/.test(ref)) return "ceramic";
  if (/polymer|polycarbonate|rubber/.test(ref)) return "polymer";
  return "plain";
}

export type SharedMaterialKey = Exclude<MaterialRef, "none"> | `${Exclude<MaterialRef, "none" | "quartz">}_cap`;

export class MaterialLibrary {
  private readonly cache = new Map<string, PBRMaterial>();
  private readonly xrayCache = new Map<string, PBRMaterial>();

  constructor(
    private readonly scene: Scene,
    private readonly textures: ProceduralTextureSet,
  ) {}

  /** Shared surface material for a material reference. */
  get(ref: Exclude<MaterialRef, "none">): PBRMaterial {
    if (ref === "quartz") return this.glass();
    return this.getOrCreate(ref, () => {
      const m = this.createFromPreset(ref, MATERIAL_PRESETS[ref]);
      applyFinish(m);
      return m;
    });
  }

  /**
   * Section cap of a cut part: a light, matte drafting colour per material class with a hatch (metals: 45° lines,
   * ceramics: dots, polymers: sparse cross-hatch, paint: plain), so cut faces read as cut solid and the classes stay
   * distinct.
   */
  sectionCap(ref: Exclude<MaterialRef, "none" | "quartz">): PBRMaterial {
    return this.getOrCreate(`${ref}_cap`, () => {
      const cls = capClass(ref);
      const m = new PBRMaterial(`mat.${ref}.cap`, this.scene);
      const c = cls === "metal" ? [0.62, 0.61, 0.58] : cls === "ceramic" ? [0.84, 0.8, 0.72] : cls === "polymer" ? [0.7, 0.74, 0.78] : [0.5, 0.52, 0.55];
      m.albedoColor = new Color3(c[0], c[1], c[2]);
      m.metallic = 0;
      m.roughness = 0.9;
      m.environmentIntensity = 0.8;
      m.backFaceCulling = true;
      if (cls !== "plain") {
        const tex = this.hatch(cls);
        m.albedoTexture = tex;
      }
      return m;
    });
  }

  private hatchCache = new Map<string, DynamicTexture>();

  private hatch(kind: "metal" | "ceramic" | "polymer"): DynamicTexture {
    let t = this.hatchCache.get(kind);
    if (t) return t;
    const size = 64;
    t = new DynamicTexture(`hatch.${kind}`, { width: size, height: size }, this.scene, true);
    const ctx = t.getContext() as unknown as CanvasRenderingContext2D;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#9a9a9a";
    ctx.strokeStyle = "#8c8c8c";
    if (kind === "metal") {
      ctx.lineWidth = 6;
      for (let k = -size; k <= size * 2; k += size / 2) {
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k - size, size);
        ctx.stroke();
      }
    } else if (kind === "polymer") {
      ctx.lineWidth = 3;
      for (const dir of [1, -1]) {
        ctx.beginPath();
        ctx.moveTo(dir > 0 ? 0 : size, 0);
        ctx.lineTo(dir > 0 ? size : 0, size);
        ctx.stroke();
      }
    } else {
      for (const [x, y] of [[16, 16], [48, 48]]) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    t.update(false);
    t.wrapU = Texture.WRAP_ADDRESSMODE;
    t.wrapV = Texture.WRAP_ADDRESSMODE;
    // cap UVs are in metres: one hatch tile every 16 mm
    t.uScale = 60;
    t.vScale = 60;
    t.anisotropicFilteringLevel = 4;
    this.hatchCache.set(kind, t);
    return t;
  }

  glass(): PBRMaterial {
    return this.getOrCreate("quartz", () => {
      const m = new PBRMaterial("mat.quartz", this.scene);
      m.albedoColor = new Color3(0.95, 0.97, 1.0);
      m.metallic = 0;
      m.roughness = 0.04;
      m.alpha = 0.28;
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.indexOfRefraction = 1.46;
      m.subSurface.isRefractionEnabled = false;
      m.backFaceCulling = false;
      m.environmentIntensity = 1.2;
      m.needDepthPrePass = false;
      applyFinish(m);
      return m;
    });
  }

  /** Transparent variant of `base` for x-ray shell display; cached per base material. */
  xrayVariant(base: PBRMaterial, opacity: number): PBRMaterial {
    const key = base.uniqueId.toString();
    let m = this.xrayCache.get(key);
    if (!m) {
      m = base.clone(`${base.name}.xray`) as PBRMaterial;
      m.bumpTexture = null;
      m.metallicTexture = null;
      m.clearCoat.isEnabled = false;
      m.anisotropy.isEnabled = false;
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.backFaceCulling = true;
      m.needDepthPrePass = true;
      m.separateCullingPass = false;
      m.alphaMode = Constants.ALPHA_COMBINE;
      this.xrayCache.set(key, m);
    }
    m.alpha = opacity;
    return m;
  }

  setXrayOpacity(opacity: number): void {
    for (const m of this.xrayCache.values()) m.alpha = opacity;
  }

  private getOrCreate(key: string, make: () => PBRMaterial): PBRMaterial {
    let m = this.cache.get(key);
    if (!m) {
      m = make();
      this.cache.set(key, m);
    }
    return m;
  }

  private createFromPreset(ref: string, p: MaterialPreset): PBRMaterial {
    const m = new PBRMaterial(`mat.${ref}`, this.scene);
    m.albedoColor = new Color3(p.albedo[0], p.albedo[1], p.albedo[2]);
    m.metallic = p.metallic;
    m.roughness = p.roughness;
    m.backFaceCulling = true;
    m.enableSpecularAntiAliasing = p.specularAA ?? true;
    m.useRadianceOcclusion = true;
    m.useHorizonOcclusion = true;
    if (p.normal) {
      const src = this.textures[p.normal];
      const tex = src.clone() as Texture;
      tex.uScale = p.uvScale ?? 4;
      tex.vScale = p.uvScale ?? 4;
      tex.level = p.normalStrength ?? 0.5;
      m.bumpTexture = tex;
      m.invertNormalMapX = false;
      m.invertNormalMapY = false;
    }
    if (p.roughnessNoise) {
      const tex = this.textures.roughnessNoise.clone() as Texture;
      tex.uScale = (p.uvScale ?? 4) * 0.5;
      tex.vScale = (p.uvScale ?? 4) * 0.5;
      m.metallicTexture = tex;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useRoughnessFromMetallicTextureAlpha = false;
      m.useMetallnessFromMetallicTextureBlue = true;
      m.useAmbientOcclusionFromMetallicTextureRed = false;
    }
    if (p.environmentIntensity !== undefined) m.environmentIntensity = p.environmentIntensity;
    const hmiUrl = HMI_URLS[ref as MaterialRef];
    if (hmiUrl) {
      const tex = new Texture(hmiUrl, this.scene, { noMipmap: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE });
      tex.anisotropicFilteringLevel = 8;
      m.emissiveTexture = tex;
      m.emissiveColor = new Color3(1, 1, 1);
      m.emissiveIntensity = 0.85;
      m.clearCoat.isEnabled = true;
      m.clearCoat.intensity = 1;
      m.clearCoat.roughness = 0.03;
    }
    if (ref === "pipe_marker") {
      const tex = new Texture(PIPE_MARKER_URL, this.scene, { noMipmap: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE });
      tex.anisotropicFilteringLevel = 8;
      m.albedoTexture = tex;
      m.zOffset = -1;
    }
    if (ref === "signage") {
      // alpha-tested decal atlas shared with the Blender exteriors (generic signage, domain ids only)
      const tex = new Texture(SIGNAGE_URL, this.scene, { noMipmap: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE });
      tex.hasAlpha = true;
      tex.anisotropicFilteringLevel = 8;
      m.albedoTexture = tex;
      m.useAlphaFromAlbedoTexture = true;
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
      m.alphaCutOff = 0.5;
      m.zOffset = -2;
    }
    return m;
  }

  dispose(): void {
    for (const t of this.hatchCache.values()) t.dispose();
    this.hatchCache.clear();
    for (const m of this.xrayCache.values()) m.dispose(true, false);
    for (const m of this.cache.values()) m.dispose(true, true);
    this.cache.clear();
    this.xrayCache.clear();
  }
}
