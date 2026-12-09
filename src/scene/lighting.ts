/**
 * Lighting rig: procedural HDR environment (IBL), one shadowed key light, soft fill, an inspection
 * headlamp that follows the camera, and an explicit point-light approximation of the plasma's glow
 * on nearby surfaces (not a radiative-transfer computation).
 */
import type { Scene } from "@babylonjs/core/scene";
import type { Camera } from "@babylonjs/core/Cameras/camera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { LightingPreset } from "../presentation/store";

export class LightingRig {
  readonly key: DirectionalLight;
  readonly fill: HemisphericLight;
  readonly headlamp: PointLight;
  readonly plasmaLight: PointLight;
  /** Cascaded shadows: sharp contact shadows near the camera and still-present shadows across the bay overview. */
  readonly shadow: CascadedShadowGenerator;
  private preset: LightingPreset = "exterior";

  constructor(
    private readonly scene: Scene,
    env: BaseTexture,
  ) {
    scene.environmentTexture = env;
    // the bay's own baked IBL is darker than the studio HDRI it replaced (no bright softboxes)
    // less ambient, a stronger and steeper key: tops of the tools catch the ceiling light, sides fall off and the
    // floor carries the tool shadows (a flat ambient term made every surface the same mid grey)
    scene.environmentIntensity = env.name === "bayEnvironment" ? 0.85 : 0.75;

    this.key = new DirectionalLight("key", new Vector3(-0.42, -1, 0.28).normalize(), scene);
    this.key.position = new Vector3(1.6, 3.2, -1.0);
    this.key.intensity = 1.55;
    // cleanroom LED panels read neutral-cool (about 5000-5500 K)
    this.key.diffuse = new Color3(0.97, 0.985, 1.0);
    this.key.specular = new Color3(1, 1, 1);
    this.key.shadowMinZ = 0.05;
    this.key.shadowMaxZ = 60;

    this.fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
    this.fill.intensity = 0.18;
    this.fill.diffuse = new Color3(0.92, 0.95, 1.0);
    this.fill.groundColor = new Color3(0.25, 0.24, 0.22);
    this.fill.specular = Color3.Black();

    this.headlamp = new PointLight("headlamp", new Vector3(0, 1, 0), scene);
    this.headlamp.intensity = 0;
    this.headlamp.range = 3;
    this.headlamp.diffuse = new Color3(1, 1, 1);
    this.headlamp.specular = new Color3(0.3, 0.3, 0.3);

    this.plasmaLight = new PointLight("plasmaLight", new Vector3(0, 0.16, 0), scene);
    this.plasmaLight.intensity = 0;
    this.plasmaLight.range = 0.6;
    this.plasmaLight.specular = new Color3(0.2, 0.2, 0.2);
    this.plasmaLight.includedOnlyMeshes = [];

    this.shadow = new CascadedShadowGenerator(2048, this.key);
    this.shadow.numCascades = 4;
    this.shadow.lambda = 0.85;
    this.shadow.stabilizeCascades = true;
    this.shadow.cascadeBlendPercentage = 0.08;
    this.shadow.shadowMaxZ = 40;
    this.shadow.usePercentageCloserFiltering = true;
    this.shadow.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.shadow.bias = 0.002;
    this.shadow.normalBias = 0.015;
    this.shadow.forceBackFacesOnly = true;
    this.shadow.setDarkness(0.22);
    this.shadow.transparencyShadow = false;
  }

  setPreset(p: LightingPreset): void {
    this.preset = p;
    if (p === "inspection") {
      this.scene.environmentIntensity = this.scene.environmentTexture?.name === "bayEnvironment" ? 1.2 : 0.9;
      this.key.intensity = 0.9;
      this.fill.intensity = 0.35;
      this.headlamp.intensity = 10;
    } else {
      this.scene.environmentIntensity = this.scene.environmentTexture?.name === "bayEnvironment" ? 0.85 : 0.75;
      this.key.intensity = 1.55;
      this.fill.intensity = 0.18;
      this.headlamp.intensity = 0;
    }
  }

  get currentPreset(): LightingPreset {
    return this.preset;
  }

  setShadowMapSize(size: number): void {
    if (this.shadow.mapSize !== size) this.shadow.mapSize = size;
  }

  /** Meshes lit by the explicit plasma glow approximation. */
  setPlasmaLitMeshes(meshes: AbstractMesh[]): void {
    this.plasmaLight.includedOnlyMeshes = meshes;
  }

  updatePlasmaLight(center: Vector3, intensity: number, color: [number, number, number], enabled: boolean): void {
    this.plasmaLight.position.copyFrom(center);
    this.plasmaLight.intensity = enabled ? intensity * 1.1 : 0;
    this.plasmaLight.diffuse.set(color[0], color[1], color[2]);
  }

  updateHeadlamp(camera: Camera): void {
    if (this.headlamp.intensity <= 0) return;
    const pos = camera.globalPosition;
    const fwd = camera.getDirection(Vector3.Forward());
    this.headlamp.position.set(pos.x + fwd.x * 0.1, pos.y + fwd.y * 0.1 + 0.05, pos.z + fwd.z * 0.1);
  }

  dispose(): void {
    this.shadow.dispose();
    this.key.dispose();
    this.fill.dispose();
    this.headlamp.dispose();
    this.plasmaLight.dispose();
  }
}
