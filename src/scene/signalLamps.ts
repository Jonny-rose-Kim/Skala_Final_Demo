/**
 * Signal-tower lenses of every tool: per-instance clones of the lens materials whose emission follows the
 * illustrative pattern of src/presentation/signalStatus.ts. Shared library materials are never modified.
 */
import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { EquipmentInstance, InstanceMeshMetadata } from "./equipmentInstance";
import type { PreviewState } from "../presentation/preview";
import { signalPatternFor, type SignalPattern } from "../presentation/signalStatus";
import type { SignalLamp } from "../geometry/chamberParts";

const LIT: Record<SignalLamp, Color3> = {
  red: new Color3(1.0, 0.12, 0.08),
  amber: new Color3(1.0, 0.62, 0.08),
  green: new Color3(0.2, 1.0, 0.35),
  blue: new Color3(0.25, 0.5, 1.0),
};

interface LampSet {
  instanceId: string;
  lenses: { signal: SignalLamp; material: PBRMaterial }[];
  last: SignalPattern | null;
}

export class SignalLamps {
  private readonly sets: LampSet[] = [];

  constructor(_scene: Scene, instances: Iterable<EquipmentInstance>) {
    for (const inst of instances) {
      const lenses: LampSet["lenses"] = [];
      const clones = new Map<string, PBRMaterial>();
      for (const m of inst.allMeshes as Mesh[]) {
        const meta = m.metadata as InstanceMeshMetadata | undefined;
        if (!meta?.signal || !m.material) continue;
        let mat = clones.get(meta.signal);
        if (!mat) {
          mat = (m.material as PBRMaterial).clone(`${inst.def.instanceId}::signal_${meta.signal}`) as PBRMaterial;
          clones.set(meta.signal, mat);
          lenses.push({ signal: meta.signal, material: mat });
        }
        inst.replaceBaseMaterial(m, mat);
      }
      if (lenses.length) this.sets.push({ instanceId: inst.def.instanceId, lenses, last: null });
    }
  }

  update(preview: PreviewState | null): void {
    for (const s of this.sets) {
      const p = signalPatternFor(s.instanceId, preview);
      if (s.last && (["red", "amber", "green", "blue"] as const).every((k) => s.last![k] === p[k])) continue;
      s.last = p;
      for (const l of s.lenses) {
        const on = p[l.signal];
        l.material.emissiveColor = on ? LIT[l.signal].scale(2.2) : Color3.Black();
        l.material.emissiveIntensity = on ? 1 : 0;
      }
    }
  }

  dispose(): void {
    for (const s of this.sets) for (const l of s.lenses) l.material.dispose(true, false);
    this.sets.length = 0;
  }
}
