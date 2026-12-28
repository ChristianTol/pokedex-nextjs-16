"use client";

import { useState } from "react";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import { usePkhexRules } from "@/hooks/usePkhexRules";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { formNumberOf } from "@/lib/pkhex/forms";
import { abilityAllowed, movesAllowedByRules } from "@/lib/pkhex/rules-client";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { resetEverythingChange } from "@/lib/pokedex/builds/build-card";
import {
  adviceWithBuild,
  DEFAULT_BUILD_LEVEL,
  parseBuildKey,
  resolveBuild,
  suggestedBuildValues,
  type BuildValues,
  type SavedBuild,
} from "@/lib/pokedex/builds/saved-builds";
import {
  trainingStatsForAdviceAtLevel,
  type TrainingAdvice,
} from "@/lib/pokedex/builds/training-advice";

/**
 * Everything a build card derives from the saved build: the values with the
 * suggestion filling the gaps, the level, the advice and stats they give, the
 * moves and abilities a PKHeX file can hold, and the ways to change or reset
 * the build.
 */
export function useBuildValues({
  recommended,
  detail,
  moves: allMoves,
  game,
  buildKey,
}: {
  /** The suggestion for this build; null for a form without advice. */
  recommended: TrainingAdvice | null;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  /** Where this build is stored; null while no game is chosen. */
  buildKey: string | null;
}) {
  const { builds, save } = useSavedBuilds();
  const suggested: BuildValues | null = recommended
    ? suggestedBuildValues(recommended)
    : null;
  // Saved fields win; every other field follows the suggestion.
  const current =
    suggested && buildKey ? resolveBuild(builds[buildKey], suggested) : null;
  // The level is part of the build; without a game nothing is stored, so it stays local.
  const [localLevel, setLocalLevel] = useState(DEFAULT_BUILD_LEVEL);
  const level = current ? current.level : localLevel;
  // Only moves and abilities a file for PKHeX can hold in this game are suggested and sent to the AI.
  const pkhexRules = usePkhexRules(
    game,
    detail.id,
    formNumberOf(detail.name, detail.id) ?? 0,
  );
  const moves = allMoves.data
    ? { ...allMoves, data: movesAllowedByRules(allMoves.data, pkhexRules, level) }
    : allMoves;
  const allowedAbilities = detail.abilities
    .filter(({ name }) => abilityAllowed(pkhexRules, name))
    .map(({ name }) => name);
  const evValues = current?.evs ?? {};
  const ivValues = current?.ivs ?? {};

  const updateBuild = (change: SavedBuild) => {
    if (suggested && buildKey) save(buildKey, change, suggested);
  };
  const changeLevel = (value: number) =>
    buildKey ? updateBuild({ level: value }) : setLocalLevel(value);
  // Resets nature, EVs and IVs; the moves have their own reset.
  const resetStats = () =>
    updateBuild({ nature: undefined, evs: undefined, ivs: undefined });
  // Also for a form without advice (a Mega), which has no suggested values to compare with.
  const resetEverything = () =>
    buildKey &&
    save(
      buildKey,
      resetEverythingChange(!parseBuildKey(buildKey)?.slot),
      suggested,
    );

  const advice: TrainingAdvice | null =
    recommended && current
      ? adviceWithBuild(recommended, { nature: current.nature, evs: evValues })
      : null;
  const calculatedStats = advice
    ? trainingStatsForAdviceAtLevel(detail.stats, advice, level, ivValues)
    : null;

  return {
    builds,
    save,
    suggested,
    current,
    level,
    changeLevel,
    moves,
    allowedAbilities,
    evValues,
    ivValues,
    updateBuild,
    resetStats,
    resetEverything,
    advice,
    calculatedStats,
  };
}
