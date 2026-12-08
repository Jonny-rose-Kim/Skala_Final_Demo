/**
 * Signal-tower lamp pattern of a tool, derived from the scripted preview only (illustrative): green while the
 * demonstration presents a wafer inside the tool, amber while it presents none, blue while a carrier sits on the
 * tool's load port. Red is never lit because the demonstration has no alarm source. This is not an equipment
 * state report, a SEMI E10 state or an observation.
 */
import type { PreviewState } from "./preview";
import type { SignalLamp } from "../geometry/chamberParts";

export type SignalPattern = Record<SignalLamp, boolean>;

export const SIGNAL_OFF: SignalPattern = { red: false, amber: false, green: false, blue: false };

export function signalPatternFor(instanceId: string, preview: PreviewState | null): SignalPattern {
  if (!preview) return SIGNAL_OFF;
  const ip = preview.instances[instanceId];
  const busy = !!ip?.presentedWaferId;
  const station = `LP.${instanceId}`;
  const carrierHere = Object.values(preview.carriers).some((c) => c.holder.kind === "station" && c.holder.id === station);
  return { red: false, amber: !busy, green: busy, blue: carrierHere };
}
