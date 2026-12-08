import { useEffect, useRef, useState } from "react";
import { Pause, Play, PowerOff, RotateCcw } from "lucide-react";
import { releasePointSec } from "../../presentation/scenario";
import { availableScenarios, getScenario } from "../../presentation/scenarioRegistry";
import { usePresentationStore } from "../../presentation/store";
import type { SceneHost } from "../../scene/sceneHost";
import { Button, SELECT_CLASS, Toggle } from "../components/ui";

const EQUIPMENT_TONE: Record<string, string> = {
  deposition: "border-[oklch(55.7%_0.156_295)] bg-[oklch(95.9%_0.018_300)] text-[oklch(39.8%_0.153_291)]",
  etch: "border-[oklch(58.5%_0.154_339)] bg-[oklch(96.7%_0.017_338)] text-[oklch(42.6%_0.139_340)]",
  wet_clean: "border-[oklch(58.2%_0.113_220)] bg-[oklch(96.5%_0.016_220)] text-[oklch(42%_0.09_225)]",
  ccp: "border-[oklch(55.7%_0.156_295)] bg-[oklch(95.9%_0.018_300)] text-[oklch(39.8%_0.153_291)]",
  remote: "border-[oklch(58.5%_0.154_339)] bg-[oklch(96.7%_0.017_338)] text-[oklch(42.6%_0.139_340)]",
  cmp: "border-[oklch(58.2%_0.113_159)] bg-ok-soft text-[oklch(43.1%_0.086_159)]",
  oht: "border-warn-mark bg-warn-soft text-warn",
  carrier: "border-accent bg-accent-soft text-accent-strong",
  external: "border-control bg-subtle text-ink-muted",
};

const LEGEND_LABEL: Record<string, string> = {
  deposition: "Deposition",
  etch: "Etch",
  wet_clean: "Wet clean",
  ccp: "CCP PECVD",
  remote: "Remote PECVD",
  cmp: "CMP",
  oht: "OHT transfer",
  carrier: "FOUP / LP",
  external: "External / other",
};

function legendOf(phases: { equipment?: string }[]): string[] {
  const seen: string[] = [];
  for (const p of phases) {
    const k = p.equipment ?? "external";
    if (!seen.includes(k)) seen.push(k);
  }
  return seen;
}

export function Timeline({ host }: { host: SceneHost | null }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [stripW, setStripW] = useState(1000);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStripW(el.clientWidth || 1000));
    ro.observe(el);
    setStripW(el.clientWidth || 1000);
    return () => ro.disconnect();
  }, []);
  const t = usePresentationStore((s) => s.timeline);
  const scenarioId = usePresentationStore((s) => s.scenarioId);
  const setScenario = usePresentationStore((s) => s.setScenario);
  const instances = usePresentationStore((s) => s.instances);
  const followPhase = usePresentationStore((s) => s.followPhase);
  const setFollowPhase = usePresentationStore((s) => s.setFollowPhase);
  const clock = host?.clock;
  const def = getScenario(scenarioId) ?? getScenario(t.scenarioId);
  const scenario = def?.scenario;
  const dur = scenario?.durationSec ?? t.durationSec;
  const releaseAt = scenario ? releasePointSec(scenario) : null;
  const heldPhase = scenario?.phases.find((p) => p.holdUntilRelease);
  const canRelease = releaseAt !== null && heldPhase !== undefined && t.phase === heldPhase.id;
  const options = availableScenarios(instances);
  return (
    <footer className="flex h-16 shrink-0 items-center gap-3 border-t border-line bg-canvas px-3" data-testid="timeline">
      <div className="flex items-center gap-1">
        <select
          aria-label="Scenario"
          className={`max-w-[320px] ${SELECT_CLASS}`}
          value={scenarioId}
          onChange={(e) => setScenario(e.target.value)}
          title={def ? `${def.titleKo} · scripted presentation (설명용 scenario 초기화)` : ""}
          data-testid="scenario-select"
        >
          {options.length === 0 && <option value={scenarioId}>{scenarioId}</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id} title={o.title}>
              {o.kind === "linked" ? "▶ " : ""}
              {o.shortTitle ?? o.title}
            </option>
          ))}
        </select>
        <Button onClick={() => clock?.toggle()} title={t.playing ? "Pause (효과 시간 정지, 카메라 조작 가능)" : "Play"} testId="timeline-play">
          {t.playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          {t.playing ? "Pause" : "Play"}
        </Button>
        <Button onClick={() => clock?.restart()} title="Restart illustration: 설명용 시퀀스를 처음부터 (Visual demonstration만 재시작)" testId="timeline-restart">
          <RotateCcw className="h-4 w-4" aria-hidden /> Restart
        </Button>
        {heldPhase && (
          <Button
            onClick={() => releaseAt !== null && clock?.release(releaseAt)}
            disabled={!canRelease}
            title={`${def?.releaseLabel ?? "Release"}: 유지 중인 단계를 끝내고 다음 연출로 진행 (해당 단계에서만 사용 가능)`}
            testId="timeline-extinguish"
          >
            <PowerOff className="h-4 w-4" aria-hidden /> {def?.releaseLabel ?? "Release"}
          </Button>
        )}
        <select aria-label="Playback speed" className={SELECT_CLASS} value={t.speed} onChange={(e) => clock?.setSpeed(parseFloat(e.target.value))}>
          {[0.25, 0.5, 1, 2, 4].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex h-3 items-center gap-3 text-[10px] leading-none text-ink-muted" data-testid="timeline-legend" aria-label="Timeline legend">
          {legendOf(scenario?.phases ?? []).map((k) => (
            <span key={k} className="inline-flex items-center gap-1">
              <span className={`inline-block h-2 w-3 rounded-[2px] border ${EQUIPMENT_TONE[k] ?? EQUIPMENT_TONE.external}`} aria-hidden />
              {LEGEND_LABEL[k] ?? k}
            </span>
          ))}
        </div>
        <div className="relative h-5" ref={stripRef}>
          {(scenario?.phases ?? []).map((p) => {
            // narrow phases become coloured ticks (name in the tooltip); a label is drawn only where it fits
            const px = ((p.end - p.start) / dur) * stripW;
            const showLabel = px >= 64 || t.phase === p.id;
            return (
            <button
              key={p.id + p.start}
              type="button"
              className={`absolute top-0 h-5 truncate rounded-sm border text-left text-meta hover:brightness-95 ${px >= 64 ? "px-1" : "px-0"} ${EQUIPMENT_TONE[p.equipment ?? "external"] ?? EQUIPMENT_TONE.external} ${t.phase === p.id ? "z-10 ring-2 ring-accent" : ""}`}
              style={{ left: `${(p.start / dur) * 100}%`, width: `calc(${((p.end - p.start) / dur) * 100}% - 2px)` }}
              title={`${p.label} (${p.labelKo}) ${p.start.toFixed(1)}–${p.end.toFixed(1)} s · ${p.equipment ?? ""} · scripted presentation`}
              onClick={() => clock?.scrub(p.start + 0.001)}
              data-testid={`phase-${p.id}`}
            >
              {showLabel && px >= 64 ? p.label : ""}
            </button>
            );
          })}
        </div>
        <input
          type="range"
          className="w-full"
          min={0}
          max={dur}
          step={0.01}
          value={Math.min(t.playheadSec, dur)}
          aria-label="Timeline scrub"
          data-testid="timeline-scrub"
          onChange={(e) => clock?.scrub(parseFloat(e.target.value))}
        />
      </div>
      <div className="w-72 shrink-0 whitespace-nowrap text-right text-meta text-ink-muted">
        <div>
          <span className="tabular-nums text-ink">{t.playheadSec.toFixed(2)} s</span> / {dur.toFixed(0)} s · <span className="text-ink" data-testid="timeline-phase">{t.holding ? `${t.phaseLabelKo} 유지 중` : t.phaseLabelKo}</span>
        </div>
        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
          <span title="presentation_time: 시연용 시간축 (실측 시간 아님)">시연 시간축 · {def?.kind === "linked" ? "장비 연계" : "단독 시퀀스"}</span>
          {def?.kind === "linked" && (
            <span className="inline-flex items-center gap-1" title="단계가 바뀌면 해당 장비로 선택·카메라를 이동">
              <Toggle label="Follow" checked={followPhase} onChange={setFollowPhase} testId="follow-phase" />
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
