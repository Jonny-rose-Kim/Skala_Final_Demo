/**
 * Procedural cleanroom environment: an equirectangular RGBE (.hdr) panorama generated in memory
 * (bright ceiling light panels, neutral walls, darker floor) and loaded as a prefiltered HDRCubeTexture
 * so PBR reflections and ambient lighting work offline without external HDRI files.
 */
import type { Scene } from "@babylonjs/core/scene";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import "@babylonjs/core/Materials/Textures/Loaders/envTextureLoader";

function float2rgbe(r: number, g: number, b: number, out: Uint8Array, o: number): void {
  const v = Math.max(r, g, b);
  if (v < 1e-32) {
    out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0;
    return;
  }
  const e = Math.ceil(Math.log2(v));
  const scale = Math.pow(2, -e) * 256;
  out[o] = Math.min(255, Math.floor(r * scale));
  out[o + 1] = Math.min(255, Math.floor(g * scale));
  out[o + 2] = Math.min(255, Math.floor(b * scale));
  out[o + 3] = e + 128;
}

export interface EnvironmentOptions {
  width?: number;
  /** Peak luminance of the ceiling panels. */
  panelLuminance?: number;
}

/** Build the RGBE panorama bytes (flat, non-RLE scanlines are accepted by Babylon's HDR reader). */
export function buildCleanroomHdr(opts: EnvironmentOptions = {}): Uint8Array {
  const width = opts.width ?? 512;
  const height = width / 2;
  const panelLum = opts.panelLuminance ?? 5.5;
  const header = `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`;
  const headerBytes = new TextEncoder().encode(header);
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1); // 0 = top (zenith), 1 = bottom
    const elevation = (0.5 - v) * Math.PI; // +pi/2 up
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const az = u * Math.PI * 2;
      let r = 0;
      let g = 0;
      let b = 0;
      if (elevation > 0.45) {
        // ceiling: grid of light panels with diffuser gradient
        const gx = Math.abs(((az / (Math.PI / 4)) % 1) - 0.5);
        const gy = Math.abs((((elevation - 0.45) / 0.35) % 1) - 0.5);
        const panel = gx < 0.33 && gy < 0.3 ? 1 : 0;
        const soft = Math.max(0, 1 - Math.max(gx / 0.4, gy / 0.36));
        const lum = 0.32 + panel * panelLum * (0.6 + 0.4 * soft) + soft * 0.3;
        r = lum * 1.0;
        g = lum * 1.0;
        b = lum * 1.04;
      } else if (elevation > -0.12) {
        // walls: neutral light grey with subtle vertical variation and a brighter band near the ceiling
        const t = (elevation + 0.12) / 0.57;
        const lum = 0.2 + 0.2 * t;
        const stripe = Math.sin(az * 6) * 0.03;
        r = lum + stripe;
        g = lum + stripe;
        b = lum * 1.02 + stripe;
      } else {
        // floor: darker, slightly warm, with a soft falloff
        const t = Math.min(1, (-elevation - 0.12) / 1.4);
        const lum = 0.1 - 0.05 * t;
        r = lum * 1.0;
        g = lum * 0.98;
        b = lum * 0.95;
      }
      float2rgbe(r, g, b, pixels, (y * width + x) * 4);
    }
  }
  const out = new Uint8Array(headerBytes.length + pixels.length);
  out.set(headerBytes, 0);
  out.set(pixels, headerBytes.length);
  return out;
}

export function createCleanroomEnvironment(scene: Scene, opts: EnvironmentOptions = {}): Promise<HDRCubeTexture> {
  const bytes = buildCleanroomHdr(opts);
  const blob = new Blob([bytes as unknown as BlobPart], { type: "image/vnd.radiance" });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const tex = new HDRCubeTexture(
      url,
      scene,
      128,
      false,
      true,
      false,
      true,
      () => {
        URL.revokeObjectURL(url);
        resolve(tex);
      },
      (msg, ex) => {
        URL.revokeObjectURL(url);
        reject(ex ?? new Error(msg ?? "HDR environment failed"));
      },
    );
    tex.name = "cleanroomEnvironment";
  });
}

/**
 * Prefiltered indoor IBL (Poly Haven "White Studio 05", CC0; built by `npm run assets:env` into
 * public/env/white_studio_05.env). Falls back to the procedural clean-room panorama when the file cannot load,
 * so a missing asset never blocks the scene.
 */
export const INDOOR_ENV_URL = "/env/white_studio_05.env";
/**
 * The bay's own baked IBL (qa/bake-env.mjs -> public/env/fab_bay.env): reflections show this fab's ceiling LED grid,
 * walls and floor. Preferred over the studio HDRI; `?env=studio` forces the studio file (used by the bake itself).
 */
export const BAY_ENV_URL = "/env/fab_bay.env";
/** First 8 bytes of every Babylon .env file. */
const ENV_MAGIC = [0x86, 0x16, 0x87, 0x96, 0xf6, 0xd6, 0x96, 0x36];

async function fetchEnv(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return ENV_MAGIC.every((b, i) => bytes[i] === b) ? bytes : null;
  } catch {
    return null;
  }
}

export async function createIndoorEnvironment(scene: Scene, log: (m: string) => void = () => {}): Promise<BaseTexture> {
  const forceStudio = typeof location !== "undefined" && new URLSearchParams(location.search).get("env") === "studio";
  const bay = forceStudio ? null : await fetchEnv(BAY_ENV_URL);
  try {
    // Verify the bytes before Babylon decodes them: a failed .env decode on WebGL2 leaves GL state that breaks the
    // procedural fallback's prefilter pass, so only a well-formed file reaches CubeTexture.
    const res = bay ? null : await fetch(INDOOR_ENV_URL);
    if (res && !res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = bay ?? new Uint8Array(await res!.arrayBuffer());
    if (!ENV_MAGIC.every((b, i) => bytes[i] === b)) throw new Error("not a Babylon .env file");
    const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart]));
    try {
      return await new Promise<CubeTexture>((resolve, reject) => {
        const t = new CubeTexture(url, scene, null, false, null, null, (message) => {
          t.dispose();
          reject(new Error(message ?? "load error"));
        }, undefined, true, ".env");
        t.name = bay ? "bayEnvironment" : "indoorEnvironment";
        if (t.isReady()) resolve(t);
        t.onLoadObservable.addOnce(() => resolve(t));
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (e) {
    // a torn-down mount (StrictMode, renderer fallback) must not start the fallback prefilter on a disposed engine
    if (scene.isDisposed) throw e;
    log(`IBL ${INDOOR_ENV_URL} 로드 실패 (${String(e)}): 절차적 환경 사용`);
    return createCleanroomEnvironment(scene);
  }
}
