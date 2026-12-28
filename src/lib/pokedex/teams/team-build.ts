import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  natureStatEffect,
  TRAINING_STAT_ORDER,
  totalTrainingEvs,
  type TrainingNature,
  type TrainingStatValues,
} from "@/lib/pokedex/builds/training-advice";

/**
 * The build of a Pokémon in a team. It is the team's own: it does not follow
 * the suggestions or the builds of the Pokédex. A field that is absent has
 * the default below.
 */
export type TeamBuild = {
  nature?: TrainingNature;
  /** Missing stats are 0. */
  evs?: TrainingStatValues;
  /** Missing stats are 31. */
  ivs?: TrainingStatValues;
  /** PokéAPI ability slug; absent is the first ability. */
  ability?: string;
  /** PokéAPI item slug; absent is no item. */
  item?: string;
  /** PokéAPI move slugs, at most four. */
  moves?: string[];
  /** Game (version group) the moves and items are taken from; absent is the newest. */
  game?: string;
  /** PokéAPI pokemon slug of the form it is in (e.g. "gengar-mega"); absent is the normal form. */
  form?: string;
};

export const DEFAULT_NATURE: TrainingNature = "hardy";
export const MAX_IV = 31;
export const MAX_TEAM_BUILD_MOVES = 4;
const SLUG = /^[a-z0-9-]{1,60}$/;

export const evOf = (build: TeamBuild | undefined, stat: string) =>
  build?.evs?.[stat] ?? 0;
export const ivOf = (build: TeamBuild | undefined, stat: string) =>
  build?.ivs?.[stat] ?? MAX_IV;

/**
 * Applies a change; a field set to `undefined` is reset. Values equal to the
 * default are not kept, and nothing is left when the build is the default.
 */
export function changeTeamBuild(
  build: TeamBuild | undefined,
  change: TeamBuild,
): TeamBuild | undefined {
  const merged: TeamBuild = { ...build, ...change };
  if (merged.nature === DEFAULT_NATURE) delete merged.nature;
  if (merged.evs && TRAINING_STAT_ORDER.every((s) => !merged.evs?.[s])) {
    delete merged.evs;
  }
  if (merged.ivs && TRAINING_STAT_ORDER.every((s) => (merged.ivs?.[s] ?? MAX_IV) === MAX_IV)) {
    delete merged.ivs;
  }
  if (merged.moves?.length === 0) delete merged.moves;
  for (const field of Object.keys(merged) as (keyof TeamBuild)[]) {
    if (merged[field] === undefined) delete merged[field];
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
}

function stats(value: unknown, max: number): TrainingStatValues | null {
  if (typeof value !== "object" || value === null) return null;
  const result: TrainingStatValues = {};
  for (const stat of TRAINING_STAT_ORDER) {
    const entry = (value as Record<string, unknown>)[stat];
    if (entry === undefined) continue;
    if (!Number.isInteger(entry) || (entry as number) < 0 || (entry as number) > max) {
      return null;
    }
    result[stat] = entry as number;
  }
  return result;
}

/** Reads a stored build; a broken field costs the whole build. */
export function parseTeamBuild(value: unknown): TeamBuild | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { nature, evs, ivs, ability, item, moves, game, form } = value as Record<
    string,
    unknown
  >;
  const build: TeamBuild = {};
  if (nature !== undefined) {
    if (!TRAINING_NATURES.includes(nature as TrainingNature)) return undefined;
    build.nature = nature as TrainingNature;
  }
  if (evs !== undefined) {
    const parsed = stats(evs, MAX_EV_PER_STAT);
    if (!parsed || totalTrainingEvs(parsed) > MAX_TOTAL_EVS) return undefined;
    build.evs = parsed;
  }
  if (ivs !== undefined) {
    const parsed = stats(ivs, MAX_IV);
    if (!parsed) return undefined;
    build.ivs = parsed;
  }
  for (const [field, text] of [
    ["ability", ability],
    ["item", item],
    ["game", game],
    ["form", form],
  ] as const) {
    if (text === undefined) continue;
    if (typeof text !== "string" || !SLUG.test(text)) return undefined;
    build[field] = text;
  }
  if (moves !== undefined) {
    if (
      !Array.isArray(moves) ||
      moves.length > MAX_TEAM_BUILD_MOVES ||
      !moves.every((move) => typeof move === "string" && SLUG.test(move)) ||
      new Set(moves).size !== moves.length
    ) {
      return undefined;
    }
    build.moves = moves as string[];
  }
  return changeTeamBuild(undefined, build);
}

/** The six stats in the order a game shows them. */
export const BUILD_STAT_ORDER = [
  "hp",
  "attack",
  "defense",
  "special-attack",
  "special-defense",
  "speed",
] as const;

export type BuildStat = {
  stat: string;
  base: number;
  /** The stat with this build. */
  value: number;
  /** The stat without any investment: neutral nature, no EVs, 31 IVs. */
  baseline: number;
  /** The nature raises or lowers this stat. */
  nature: "up" | "down" | null;
};

function statValue(
  stat: string,
  base: number,
  level: number,
  ev: number,
  iv: number,
  modifier: number,
): number {
  if (stat === "hp" && base === 1) return 1;
  const raw = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100);
  return stat === "hp"
    ? raw + level + 10
    : Math.floor((raw + 5) * modifier);
}

/** The stats of a Pokémon with this build at a level (100 by default). */
export function teamBuildStats(
  baseStats: readonly { name: string; value: number }[],
  build: TeamBuild | undefined,
  level = 100,
): BuildStat[] {
  const { increasedStat, decreasedStat } = natureStatEffect(
    build?.nature ?? DEFAULT_NATURE,
  );
  return BUILD_STAT_ORDER.flatMap((stat) => {
    const base = baseStats.find(({ name }) => name === stat)?.value;
    if (base === undefined) return [];
    const nature =
      stat === increasedStat ? "up" : stat === decreasedStat ? "down" : null;
    const modifier = nature === "up" ? 1.1 : nature === "down" ? 0.9 : 1;
    return [
      {
        stat,
        base,
        value: statValue(stat, base, level, evOf(build, stat), ivOf(build, stat), modifier),
        baseline: statValue(stat, base, level, 0, MAX_IV, 1),
        nature,
      },
    ];
  });
}

/** The fields of an AI proposal as a change of the build; the IVs and the game stay. */
export function buildChangeFromAdvice(advice: {
  nature: TrainingNature;
  evs: TrainingStatValues;
  ability: string;
  item: string | null;
  moves: string[];
}): TeamBuild {
  return {
    nature: advice.nature,
    evs: advice.evs,
    ability: advice.ability,
    item: advice.item ?? undefined,
    moves: advice.moves,
  };
}

/** The change that brings the build back to `previous`, whatever has happened since. */
export function restoreChange(previous: TeamBuild | undefined): TeamBuild {
  return {
    nature: previous?.nature,
    evs: previous?.evs,
    ivs: previous?.ivs,
    ability: previous?.ability,
    item: previous?.item,
    moves: previous?.moves,
    game: previous?.game,
    form: previous?.form,
  };
}
