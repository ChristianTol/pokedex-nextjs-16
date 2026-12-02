import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  TRAINING_STAT_ORDER,
  totalTrainingEvs,
  trainingEvsFromAdvice,
  natureStatEffect,
  type TrainingAdvice,
  type TrainingNature,
  type TrainingStatValues,
} from "./training-advice";
import { releaseIndex } from "./games";
import type { TrainingBuildKind } from "./training-builds";

/** The nature, EV spread and IVs of a build; the suggestion has all three. */
export type BuildValues = {
  nature: TrainingNature;
  evs: TrainingStatValues;
  ivs: TrainingStatValues;
};

/**
 * What the user changed. A field that is absent follows the suggestion; moves
 * and the held item are PokéAPI slugs.
 */
export type SavedBuild = Partial<BuildValues> & {
  moves?: string[];
  item?: string;
  /** PokéAPI ability slug; absent follows the first regular ability. */
  ability?: string;
};

/**
 * Builds by key. Only the fields that differ from the suggestion are stored,
 * so a missing key or field means "show the suggestion".
 */
export type SavedBuilds = Readonly<Record<string, SavedBuild>>;

const FORMAT_VERSION = 1;
const MAX_IV = 31;
export const MAX_BUILD_MOVES = 4;
const MOVE_PATTERN = /^[a-z0-9-]{1,60}$/;
const ITEM_PATTERN = MOVE_PATTERN;

/** Form ids from here on belong to alternative forms, not to a species. */
const FIRST_ALTERNATIVE_FORM_ID = 10000;

export type BuildKeyParts = {
  speciesId: number;
  formId: number;
  game: string;
  kind: TrainingBuildKind;
};

/**
 * "25:25:scarlet-violet:offensive": one build per species, form, game and
 * kind. The species is in the key so the list can filter on it without
 * knowing which species a form belongs to.
 */
export function makeBuildKey(
  speciesId: number,
  formId: number,
  game: string,
  kind: TrainingBuildKind,
): string {
  return `${speciesId}:${formId}:${game}:${kind}`;
}

const KIND_PATTERN = /^(offensive|defensive)$/;
const GAME_PATTERN = /^[a-z0-9-]+$/;
const ID_PATTERN = /^\d{1,6}$/;

export function parseBuildKey(key: string): BuildKeyParts | null {
  const [species, form, game, kind, ...rest] = key.split(":");
  if (
    rest.length > 0 ||
    !ID_PATTERN.test(species ?? "") ||
    !ID_PATTERN.test(form ?? "") ||
    !GAME_PATTERN.test(game ?? "") ||
    !KIND_PATTERN.test(kind ?? "")
  ) {
    return null;
  }
  return {
    speciesId: Number(species),
    formId: Number(form),
    game,
    kind: kind as TrainingBuildKind,
  };
}

/**
 * Keys from before the species was part of the key ("25:scarlet-violet:
 * offensive") are upgraded when the form id is a species id; those of
 * alternative forms cannot be linked to a species and are dropped.
 */
function normalizeBuildKey(key: string): string | null {
  const parts = key.split(":");
  if (parts.length === 3) {
    const [form, game, kind] = parts;
    if (!ID_PATTERN.test(form) || Number(form) >= FIRST_ALTERNATIVE_FORM_ID) {
      return null;
    }
    const upgraded = `${form}:${form}:${game}:${kind}`;
    return parseBuildKey(upgraded) ? upgraded : null;
  }
  return parseBuildKey(key) ? key : null;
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
  const { nature, evs, ivs, moves, item, ability } = value as Record<
    string,
    unknown
  >;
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
  if (item !== undefined) {
    if (typeof item !== "string" || !ITEM_PATTERN.test(item)) return null;
    build.item = item;
  }
  if (ability !== undefined) {
    if (typeof ability !== "string" || !ITEM_PATTERN.test(ability)) return null;
    build.ability = ability;
  }
  return Object.keys(build).length > 0 ? build : null;
}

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
    for (const [rawKey, entry] of Object.entries(builds)) {
      const key = normalizeBuildKey(rawKey);
      const build = key ? parseBuild(entry) : null;
      if (key && build) result[key] = build;
    }
    return result;
  } catch {
    return {};
  }
}

export function serializeSavedBuilds(builds: SavedBuilds): string {
  return JSON.stringify({ v: FORMAT_VERSION, builds });
}

/** The imported builds on top of the existing ones; imported wins per key. */
export function mergeBuilds(
  builds: SavedBuilds,
  imported: SavedBuilds,
): SavedBuilds {
  return { ...builds, ...imported };
}

function sameValues(a: TrainingStatValues, b: TrainingStatValues) {
  return TRAINING_STAT_ORDER.every((stat) => (a[stat] ?? 0) === (b[stat] ?? 0));
}

/** The saved fields on top of the suggestion. */
export function resolveBuild(
  saved: SavedBuild | undefined,
  suggested: BuildValues,
): BuildValues & Pick<SavedBuild, "moves" | "item" | "ability"> {
  return {
    nature: saved?.nature ?? suggested.nature,
    evs: saved?.evs ?? suggested.evs,
    ivs: saved?.ivs ?? suggested.ivs,
    moves: saved?.moves,
    item: saved?.item,
    ability: saved?.ability,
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

/** The suggested nature and EVs of the advice, with the default IVs. */
export function suggestedBuildValues(recommended: TrainingAdvice): BuildValues {
  return {
    nature: recommended.nature,
    evs: trainingEvsFromAdvice(recommended),
    ivs: Object.fromEntries(TRAINING_STAT_ORDER.map((stat) => [stat, 31])),
  };
}

/** The advice with the nature, EVs and IVs of a (resolved) build applied. */
export function adviceWithBuild(
  recommended: TrainingAdvice,
  values: Pick<BuildValues, "nature" | "evs">,
): TrainingAdvice {
  return {
    ...recommended,
    nature: values.nature,
    ...natureStatEffect(values.nature),
    evs: TRAINING_STAT_ORDER.map((stat) => ({
      stat,
      value: values.evs[stat] ?? 0,
    })),
  };
}

/** Games with a saved build, newest first. */
export function gamesWithBuilds(builds: SavedBuilds): string[] {
  const games = new Set(
    Object.keys(builds).flatMap((key) => parseBuildKey(key)?.game ?? []),
  );
  return [...games].sort((a, b) => releaseIndex(b) - releaseIndex(a));
}

/** The build list's choice for every game at once; "all" is no game slug. */
export const ALL_BUILD_GAMES = "all";

/**
 * The game the build list shows: the chosen one while it still has a build,
 * otherwise every game.
 */
export function resolveBuildGame(
  chosen: string | null,
  games: readonly string[],
): string {
  return chosen && games.includes(chosen) ? chosen : ALL_BUILD_GAMES;
}

const inGame = (game: string, wanted: string | null) =>
  wanted === ALL_BUILD_GAMES || game === wanted;

/** Species that have a saved build in the game (or in any game for "all"). */
export function speciesWithBuilds(
  builds: SavedBuilds,
  game: string | null,
): Set<number> {
  return new Set(
    Object.keys(builds).flatMap((key) => {
      const parts = parseBuildKey(key);
      return parts && inGame(parts.game, game) ? [parts.speciesId] : [];
    }),
  );
}

export type SpeciesBuilds = {
  formId: number;
  game: string;
  offensive?: SavedBuild;
  defensive?: SavedBuild;
};

/**
 * The saved builds of a species in a game, one item per form. For "all" there
 * is an item per form and game, newest game first.
 */
export function buildsOfSpecies(
  builds: SavedBuilds,
  speciesId: number,
  game: string | null,
): SpeciesBuilds[] {
  const items = new Map<string, SpeciesBuilds>();
  for (const [key, build] of Object.entries(builds)) {
    const parts = parseBuildKey(key);
    if (!parts || parts.speciesId !== speciesId || !inGame(parts.game, game)) {
      continue;
    }
    const id = `${parts.formId}:${parts.game}`;
    const item = items.get(id) ?? { formId: parts.formId, game: parts.game };
    item[parts.kind] = build;
    items.set(id, item);
  }
  return [...items.values()].sort(
    (a, b) => a.formId - b.formId || releaseIndex(b.game) - releaseIndex(a.game),
  );
}
