import type {
  CalculatedTrainingStats,
  TrainingAdvice,
} from "./training-advice";

export type StatValueMode = "evs" | "stats" | "ivs";

/**
 * How much a stat changed between the build before an AI proposal and the
 * build now, in the unit the chart shows (EVs or calculated stats). Undefined
 * when there is nothing to compare, or for IVs, which the AI does not change.
 */
export function statDelta({
  stat,
  valueMode,
  advice,
  previousAdvice,
  calculatedStats,
  previousStats,
}: {
  stat: string;
  valueMode: StatValueMode;
  advice: TrainingAdvice | null;
  previousAdvice: TrainingAdvice | null;
  calculatedStats: CalculatedTrainingStats | null;
  previousStats: CalculatedTrainingStats | null;
}): number | undefined {
  if (!previousAdvice || valueMode === "ivs") return undefined;
  if (valueMode === "evs") {
    return (
      (advice?.evs.find((ev) => ev.stat === stat)?.value ?? 0) -
      (previousAdvice.evs.find((ev) => ev.stat === stat)?.value ?? 0)
    );
  }
  const now = calculatedStats?.[stat];
  const before = previousStats?.[stat];
  return typeof now === "number" && typeof before === "number"
    ? now - before
    : undefined;
}
