import type { PokemonStat } from "@/lib/pokeapi/detail";
import {
  adviceWithBuild,
  resolveBuild,
  type BuildValues,
  type SavedBuild,
} from "./saved-builds";
import {
  trainingStatsForAdviceAtLevel,
  type CalculatedTrainingStats,
  type TrainingAdvice,
} from "./training-advice";

/**
 * While an AI build awaits keep or decline, the chart shows what it changed:
 * the advice and stats of the build as it was before (null when none is
 * waiting).
 */
export function previousBuildComparison({
  previous,
  suggested,
  recommended,
  baseStats,
  level,
}: {
  /** The saved build before the proposal; undefined when there was none. */
  previous: SavedBuild | undefined;
  suggested: BuildValues;
  recommended: TrainingAdvice | null;
  baseStats: PokemonStat[];
  level: number;
}): {
  advice: TrainingAdvice;
  stats: CalculatedTrainingStats;
} | null {
  if (!recommended) return null;
  const build = resolveBuild(previous, suggested);
  const advice = adviceWithBuild(recommended, {
    nature: build.nature,
    evs: build.evs,
  });
  return {
    advice,
    stats: trainingStatsForAdviceAtLevel(baseStats, advice, level, build.ivs),
  };
}

/** The ability suggested for a Pokémon: the first that is not hidden. */
export function suggestedAbilityName(
  abilities: { name: string; hidden: boolean }[],
): string | null {
  return (abilities.find((entry) => !entry.hidden) ?? abilities[0])?.name ?? null;
}

/**
 * The change that sends everything back to the suggestion. An extra build
 * keeps its name; a default build gets its own back, so nothing stays saved.
 */
export function resetEverythingChange(isDefaultBuild: boolean): SavedBuild {
  return {
    nature: undefined,
    evs: undefined,
    ivs: undefined,
    moves: undefined,
    item: undefined,
    ability: undefined,
    level: undefined,
    ...(isDefaultBuild ? { name: undefined } : {}),
  };
}
