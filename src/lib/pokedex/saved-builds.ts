import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  TRAINING_STAT_ORDER,
  totalTrainingEvs,
  type TrainingNature,
  type TrainingStatValues,
} from "./training-advice";
import type { TrainingBuildKind } from "./training-builds";

/** The nature, EV spread and IVs of a build; the suggestion has all three. */
export type BuildValues = {
  nature: TrainingNature;
  evs: TrainingStatValues;
  ivs: TrainingStatValues;
};

/**
 * What the user changed. A field that is absent follows the suggestion; moves
 * are PokéAPI slugs.
 */
export type SavedBuild = Partial<BuildValues> & { moves?: string[] };

/**
 * Builds by key. Only the fields that differ from the suggestion are stored,
 * so a missing key or field means "show the suggestion".
 */
export type SavedBuilds = Readonly<Record<string, SavedBuild>>;

const FORMAT_VERSION = 1;
const MAX_IV = 31;
export const MAX_BUILD_MOVES = 4;
const MOVE_PATTERN = /^[a-z0-9-]{1,60}$/;

/** "25:scarlet-violet:offensive": one build per form, game and kind. */
export function makeBuildKey(
  pokemonId: number,
  game: string | null,
  kind: TrainingBuildKind,
): string {
  return `${pokemonId}:${game ?? "no-game"}:${kind}`;
}

function parseStatValues(
  value: unknown,
  max: number,
): TrainingStatValues | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const result: TrainingStatValues = {};
  for (const stat of TRAINING_STAT_ORDER) {
    const entry = record[stat];
    if (!Number.isInteger(entry) || (entry as number) < 0 || (entry as number) > max) {
      return null;
    }
    result[stat] = entry as number;
  }
  return result;
}

function parseMoves(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_BUILD_MOVES) return null;
  const moves = value.filter(
    (move): move is string => typeof move === "string" && MOVE_PATTERN.test(move),
  );
  return moves.length === value.length && new Set(moves).size === moves.length
    ? moves
    : null;
}

/** A broken field costs the whole build, like a broken EV spread. */
function parseBuild(value: unknown): SavedBuild | null {
  if (typeof value !== "object" || value === null) return null;
  const { nature, evs, ivs, moves } = value as Record<string, unknown>;
  const build: SavedBuild = {};
  if (nature !== undefined) {
    if (!TRAINING_NATURES.includes(nature as TrainingNature)) return null;
    build.nature = nature as TrainingNature;
  }
  if (evs !== undefined) {
    const parsed = parseStatValues(evs, MAX_EV_PER_STAT);
    if (!parsed || totalTrainingEvs(parsed) > MAX_TOTAL_EVS) return null;
    build.evs = parsed;
  }
  if (ivs !== undefined) {
    const parsed = parseStatValues(ivs, MAX_IV);
    if (!parsed) return null;
    build.ivs = parsed;
  }
  if (moves !== undefined) {
    const parsed = parseMoves(moves);
    if (!parsed) return null;
    build.moves = parsed;
  }
  return Object.keys(build).length > 0 ? build : null;
}

const BUILD_KEY_PATTERN = /^\d{1,6}:[a-z0-9-]+:(offensive|defensive)$/;

/** Reads the stored JSON; every malformed build is dropped on its own. */
export function parseSavedBuilds(raw: string | null): SavedBuilds {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return {};
    const { v, builds } = value as Record<string, unknown>;
    if (v !== FORMAT_VERSION || typeof builds !== "object" || builds === null) {
      return {};
    }
    const result: Record<string, SavedBuild> = {};
    for (const [key, entry] of Object.entries(builds)) {
      const build = BUILD_KEY_PATTERN.test(key) ? parseBuild(entry) : null;
      if (build) result[key] = build;
    }
    return result;
  } catch {
    return {};
  }
}

export function serializeSavedBuilds(builds: SavedBuilds): string {
  return JSON.stringify({ v: FORMAT_VERSION, builds });
}

function sameValues(a: TrainingStatValues, b: TrainingStatValues) {
  return TRAINING_STAT_ORDER.every((stat) => (a[stat] ?? 0) === (b[stat] ?? 0));
}

/** The saved fields on top of the suggestion. */
export function resolveBuild(
  saved: SavedBuild | undefined,
  suggested: BuildValues,
): BuildValues & Pick<SavedBuild, "moves"> {
  return {
    nature: saved?.nature ?? suggested.nature,
    evs: saved?.evs ?? suggested.evs,
    ivs: saved?.ivs ?? suggested.ivs,
    moves: saved?.moves,
  };
}

/**
 * Applies a change to a saved build. Fields equal to the suggestion are not
 * stored, and the entry disappears when nothing is left, so the suggestion
 * stays leading. A change field set to `undefined` resets that field.
 */
export function withBuildChange(
  builds: SavedBuilds,
  key: string,
  change: SavedBuild,
  suggested: BuildValues | null,
): SavedBuilds {
  const merged: SavedBuild = { ...builds[key], ...change };
  if (suggested) {
    if (merged.nature === suggested.nature) delete merged.nature;
    if (merged.evs && sameValues(merged.evs, suggested.evs)) delete merged.evs;
    if (merged.ivs && sameValues(merged.ivs, suggested.ivs)) delete merged.ivs;
  }
  for (const field of Object.keys(merged) as (keyof SavedBuild)[]) {
    if (merged[field] === undefined) delete merged[field];
  }
  return Object.keys(merged).length === 0
    ? withoutBuild(builds, key)
    : { ...builds, [key]: merged };
}

export function withoutBuild(builds: SavedBuilds, key: string): SavedBuilds {
  if (!(key in builds)) return builds;
  return Object.fromEntries(
    Object.entries(builds).filter(([entryKey]) => entryKey !== key),
  );
}
