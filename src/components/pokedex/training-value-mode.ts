export type TrainingValueMode = "evs" | "stats" | "ivs";

export function toggleTrainingValueMode(
  mode: TrainingValueMode,
): TrainingValueMode {
  if (mode === "stats") return "evs";
  return mode === "evs" ? "ivs" : "stats";
}
