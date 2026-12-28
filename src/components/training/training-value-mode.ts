import type { StatValueMode } from "@/lib/pokedex/builds/stat-delta";

export type TrainingValueMode = StatValueMode;

export function toggleTrainingValueMode(
  mode: TrainingValueMode,
): TrainingValueMode {
  if (mode === "stats") return "evs";
  return mode === "evs" ? "ivs" : "stats";
}
