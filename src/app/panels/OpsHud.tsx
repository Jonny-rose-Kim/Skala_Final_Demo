/**
 * Remote-operations viewport strip: the viewed equipment and camera preset, and the
 * presentation timecode of the scripted preview. Everything shown comes from PresentationState / the
 * scripted preview; nothing here is a live equipment value (the strip says so).
 */
import { usePresentationStore } from "../../presentation/store";
import { getBundle } from "../../domain/registry";

function timecode(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, "0")}:${r.toFixed(2).padStart(5, "0")}`;
}

const VIEW_LABEL: Record<string, string> = { assembled: "ASSEMBLED", cutaway: "CUTAWAY", xray: "X-RAY", exploded: "EXPLODED" };

export function OpsHud() {
  const on = usePresentationStore((s) => s.overlays.opsHud);
  const overview = usePresentationStore((s) => s.overview);
  const activeId = usePresentationStore((s) => s.activeInstanceId);
  const instances = usePresentationStore((s) => s.instances);
  const viewMode = usePresentationStore((s) => s.viewMode);
  const presetId = usePresentationStore((s) => s.cameraPresetId);
  const timeline = usePresentationStore((s) => s.timeline);
  if (!on) return null;
  const inst = instances.find((i) => i.instanceId === activeId);
  const preset = !overview && inst && presetId ? getBundle(inst.templateId)?.cameraPresets.find((p) => p.id === presetId) : undefined;
  const target = overview ? "FAB BAY" : activeId;
  const view = overview ? "OVERVIEW" : (VIEW_LABEL[viewMode] ?? viewMode.toUpperCase());
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="ops-hud" aria-hidden>
      <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded border border-line bg-canvas/90 px-3 py-1 font-mono text-meta text-ink shadow-sm">
        <span className="flex items-center gap-1.5">
          <span className={`inline-block h-2 w-2 rounded-full ${timeline.playing ? "bg-ok" : "bg-ink-muted"}`} />
          {timeline.playing ? "PLAY" : "PAUSE"}
        </span>
        <span className="text-ink-muted">│</span>
        <span>{target}</span>
        <span className="text-ink-muted">│</span>
        <span>
          {view}
          {preset ? ` · ${preset.labelKo ?? preset.label}` : ""}
        </span>
        <span className="text-ink-muted">│</span>
        <span title="presentation_time (scripted preview clock)">T {timecode(timeline.playheadSec)}</span>
        <span className="text-ink-muted">│</span>
        <span className="text-warn">scripted · 실측 아님</span>
      </div>
    </div>
  );
}
