/**
 * Offline bake of the bay's own image-based lighting: a cube render of the static bay (ceiling LED grid, walls,
 * raised floor, tool exteriors) from eye height at the bay centre, prefiltered and encoded as a Babylon .env.
 * Run through `node qa/bake-env.mjs` (writes public/env/fab_bay.env); the app then reflects its own fab instead
 * of a generic photo studio. Only static, opaque geometry is rendered (no plasma, overlays, carriers or markers).
 */
import type { Scene } from "@babylonjs/core/scene";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { HDRFiltering } from "@babylonjs/core/Materials/Textures/Filtering/hdrFiltering";
import { EnvironmentTextureTools } from "@babylonjs/core/Misc/environmentTextureTools";
import "@babylonjs/core/Engines/Extensions/engine.renderTargetCube";

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${what} timed out`)), ms))]);
}

export async function bakeBayEnvironment(scene: Scene, center: Vector3, meshes: AbstractMesh[], size = 256, log: (m: string) => void = () => {}): Promise<string> {
  const probe = new ReflectionProbe("bayEnvProbe", size, scene, true, true);
  probe.position = center.clone();
  for (const m of meshes) probe.renderList!.push(m);
  probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  try {
    const rtt = probe.cubeTexture;
    // render the six faces explicitly (independent of the app's render loop)
    rtt.render(false);
    log("probe rendered");
    const filtering = new HDRFiltering(scene.getEngine(), { hdrScale: 1, quality: 4096 });
    await withTimeout(filtering.prefilter(rtt), 20000, "prefilter");
    log("prefiltered");
    const buffer = await withTimeout(EnvironmentTextureTools.CreateEnvTextureAsync(rtt, { imageType: "image/png" }), 30000, "encode");
    log("encoded");
    const bytes = new Uint8Array(buffer);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  } finally {
    probe.dispose();
  }
}

export const BAY_ENV_HEIGHT = 1.6;
export { Vector3 };
