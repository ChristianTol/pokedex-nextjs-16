import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import type { AdviceStep } from "@/lib/ai/progress";
import type { MessageKey } from "@/lib/i18n/messages";

export type AdviceKind = "build" | "team" | "fullTeam" | "matchup";

/** After this long in one step, the text says it is still working. */
const SLOW_AFTER_MS = [12_000, 30_000];

const STEP_KEYS: Record<Exclude<AdviceStep, "generate">, MessageKey> = {
  prepare: "ai.step.prepare",
  check: "ai.step.check",
  retry: "ai.step.retry",
  fallback: "ai.step.fallback",
};

const GENERATE_KEYS: Record<AdviceKind, MessageKey> = {
  build: "ai.step.generate.build",
  team: "ai.step.generate.team",
  fullTeam: "ai.step.generate.fullTeam",
  matchup: "ai.step.generate.matchup",
};

/** The text per step does not repeat itself; the slow hints take over then. */
function Text({ step, kind, start }: Props) {
  const { t } = useLanguage();
  const [slow, setSlow] = useState(0);
  useEffect(() => {
    const timers = SLOW_AFTER_MS.map((ms, index) =>
      setTimeout(() => setSlow(index + 1), ms),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  if (slow > 0 && (!step || step === "generate" || step === "retry")) {
    return t(slow === 1 ? "ai.step.slow1" : "ai.step.slow2");
  }
  if (!step) return t(start);
  return t(step === "generate" ? GENERATE_KEYS[kind] : STEP_KEYS[step]);
}

type Props = {
  step: AdviceStep | null;
  kind: AdviceKind;
  /** Shown before the server has reported its first step. */
  start: MessageKey;
};

/**
 * One line that says what the AI request is doing. The step comes from the
 * server; when a step takes long the line moves on to "still working" hints
 * so it never looks stuck.
 */
export function AdviceProgress({
  step,
  kind,
  start,
  className = "text-sm text-muted",
}: Props & { className?: string }) {
  return (
    <span role="status" className={className}>
      {/* The timers restart with each step. */}
      <Text key={step ?? "start"} step={step} kind={kind} start={start} />
    </span>
  );
}
