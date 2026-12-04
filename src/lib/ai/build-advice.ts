import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  TRAINING_STAT_ORDER,
  natureStatEffect,
  type TrainingNature,
  type TrainingStatValues,
} from "@/lib/pokedex/training-advice";
import type { Language } from "@/lib/i18n/languages";
import { MAX_BUILD_MOVES } from "@/lib/pokedex/saved-builds";
import type { TrainingBuildKind } from "@/lib/pokedex/training-builds";

/** What the AI may choose from: the build advisor never invents options. */
export type BuildAdviceRequest = {
  pokemon: string;
  types: string[];
  stats: { name: string; value: number }[];
  abilities: string[];
  items: string[];
  moves: BuildAdviceMove[];
  game: string;
  kind: TrainingBuildKind;
  /** English name of the language the explanation is written in. */
  language: string;
};

export type BuildAdviceMove = {
  name: string;
  type: string;
  damageClass: string;
  power: number | null;
  accuracy: number | null;
  priority: number;
};

/** A validated proposal; every slug is one of the request's options. */
export type BuildAdvice = {
  role: string;
  nature: TrainingNature;
  evs: TrainingStatValues;
  ability: string;
  item: string | null;
  moves: string[];
  reason: string;
};

/** The language names the model is told to write in. */
export const AI_LANGUAGE_NAMES: Record<Language, string> = {
  nl: "Dutch",
  en: "English",
  de: "German",
  fr: "French",
  ja: "Japanese",
  es: "Spanish",
  it: "Italian",
  ko: "Korean",
};

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;
const MAX_MOVES_IN_REQUEST = 300;
const MAX_TEXT = 600;

const isSlug = (value: unknown): value is string =>
  typeof value === "string" && SLUG_PATTERN.test(value);

const slugList = (value: unknown, max: number): string[] | null =>
  Array.isArray(value) && value.length <= max && value.every(isSlug)
    ? (value as string[])
    : null;

/** Checks the body of a request; null when anything is off. */
export function parseBuildAdviceRequest(
  value: unknown,
): BuildAdviceRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;

  const types = slugList(body.types, 2);
  const abilities = slugList(body.abilities, 3);
  const items = slugList(body.items, 100);
  if (!types || !abilities || !items) return null;
  if (!isSlug(body.pokemon) || !isSlug(body.game)) return null;
  if (body.kind !== "offensive" && body.kind !== "defensive") return null;
  if (
    typeof body.language !== "string" ||
    !/^[A-Za-z ]{2,30}$/.test(body.language)
  ) {
    return null;
  }

  if (!Array.isArray(body.stats) || body.stats.length > 6) return null;
  const stats = body.stats.map((stat) => {
    const entry = stat as { name?: unknown; value?: unknown };
    return isSlug(entry?.name) && Number.isInteger(entry.value)
      ? { name: entry.name, value: entry.value as number }
      : null;
  });
  if (stats.some((stat) => stat === null)) return null;

  if (
    !Array.isArray(body.moves) ||
    body.moves.length === 0 ||
    body.moves.length > MAX_MOVES_IN_REQUEST
  ) {
    return null;
  }
  const moves = body.moves.map((move): BuildAdviceMove | null => {
    const entry = move as Record<string, unknown>;
    const nullableNumber = (field: unknown) =>
      field === null || Number.isFinite(field);
    return isSlug(entry?.name) &&
      isSlug(entry.type) &&
      typeof entry.damageClass === "string" &&
      /^[a-z]{1,10}$/.test(entry.damageClass) &&
      nullableNumber(entry.power) &&
      nullableNumber(entry.accuracy) &&
      Number.isInteger(entry.priority)
      ? {
          name: entry.name,
          type: entry.type,
          damageClass: entry.damageClass,
          power: entry.power as number | null,
          accuracy: entry.accuracy as number | null,
          priority: entry.priority as number,
        }
      : null;
  });
  if (moves.some((move) => move === null)) return null;

  return {
    pokemon: body.pokemon,
    types,
    stats: stats as BuildAdviceRequest["stats"],
    abilities,
    items,
    moves: moves as BuildAdviceMove[],
    game: body.game,
    kind: body.kind,
    language: body.language,
  };
}

/** JSON schema the model's answer must follow (structured output). */
export const BUILD_ADVICE_SCHEMA = {
  type: "object",
  properties: {
    role: { type: "string" },
    evs: {
      type: "object",
      properties: Object.fromEntries(
        TRAINING_STAT_ORDER.map((stat) => [stat, { type: "integer" }]),
      ),
      required: [...TRAINING_STAT_ORDER],
      additionalProperties: false,
    },
    nature: { type: "string", enum: [...TRAINING_NATURES] },
    ability: { type: "string" },
    item: { type: "string" },
    moves: { type: "array", items: { type: "string" } },
    reason: { type: "string" },
  },
  required: ["role", "evs", "nature", "ability", "item", "moves", "reason"],
  additionalProperties: false,
} as const;

const NATURE_GUIDE = TRAINING_NATURES.map((nature) => {
  const { increasedStat, decreasedStat } = natureStatEffect(nature);
  return increasedStat
    ? `${nature} (+${increasedStat}, -${decreasedStat})`
    : `${nature} (neutral)`;
}).join("; ");

export const BUILD_ADVICE_SYSTEM_PROMPT = `You are a competitive Pokémon build advisor. You propose one build for one Pokémon in one game.

Rules:
- Choose the ability only from the given abilities, the item only from the given items, and the moves only from the given moves (use the exact slugs).
- Nature: first decide which stats the EVs boost, then choose the nature that raises the most important of those stats and lowers a stat the build does not use (for example the unused attack stat of a special attacker). Never choose a neutral nature (hardy, docile, serious, bashful, quirky). Natures: ${NATURE_GUIDE}.
- Speed matters: fast attackers usually want a speed-raising nature (timid, jolly, hasty, naive) or max speed EVs; bulky builds use bold, calm, impish, careful, relaxed or sassy depending on the stats they need.
- Pick at most ${MAX_BUILD_MOVES} different moves that work together as a set. Think about the role, STAB, coverage and, where it fits, setup or support moves.
- EVs: whole numbers per stat, at most ${MAX_EV_PER_STAT} per stat and at most ${MAX_TOTAL_EVS} in total. Give every stat a value (0 if unused).
- Only use mechanics that exist in the given game.
- "role" is a short label of at most five words. "reason" is two to four sentences on why these choices fit together. Write both in the requested language.`;

const formatMove = (move: BuildAdviceMove) =>
  [
    move.name,
    move.type,
    move.damageClass,
    move.power === null ? "-" : move.power,
    move.accuracy === null ? "-" : move.accuracy,
    move.priority === 0 ? "" : `priority ${move.priority}`,
  ]
    .filter((part) => part !== "")
    .join(" | ");

export function buildAdvicePrompt(request: BuildAdviceRequest): string {
  const stats = request.stats
    .map(({ name, value }) => `${name} ${value}`)
    .join(", ");
  return [
    `Pokémon: ${request.pokemon} (${request.types.join("/")})`,
    `Game: ${request.game}`,
    `Wanted: a ${request.kind} build`,
    `Base stats: ${stats}`,
    `Abilities: ${request.abilities.join(", ")}`,
    `Items: ${request.items.join(", ") || "none available"}`,
    `Language for role and reason: ${request.language}`,
    "",
    "Moves (name | type | class | power | accuracy | priority):",
    ...request.moves.map(formatMove),
  ].join("\n");
}

function parseEvs(value: unknown): TrainingStatValues | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const evs: TrainingStatValues = {};
  let total = 0;
  for (const stat of TRAINING_STAT_ORDER) {
    const entry = record[stat];
    if (
      !Number.isInteger(entry) ||
      (entry as number) < 0 ||
      (entry as number) > MAX_EV_PER_STAT
    ) {
      return null;
    }
    evs[stat] = entry as number;
    total += entry as number;
  }
  return total <= MAX_TOTAL_EVS ? evs : null;
}

/**
 * Keeps only what the app can show: a proposal whose nature, EVs or moves are
 * invalid is dropped as a whole, an unknown ability or item is left out.
 * Nothing the model made up reaches a saved build.
 */
export function validateBuildAdvice(
  value: unknown,
  request: Pick<BuildAdviceRequest, "abilities" | "items" | "moves">,
): BuildAdvice | null {
  if (typeof value !== "object" || value === null) return null;
  const answer = value as Record<string, unknown>;

  const nature = TRAINING_NATURES.find((option) => option === answer.nature);
  const evs = parseEvs(answer.evs);
  if (!nature || !evs || !Array.isArray(answer.moves)) return null;

  const allowedMoves = new Set(request.moves.map(({ name }) => name));
  const moves = [
    ...new Set(
      answer.moves.filter(
        (move): move is string =>
          typeof move === "string" && allowedMoves.has(move),
      ),
    ),
  ].slice(0, MAX_BUILD_MOVES);
  if (moves.length === 0) return null;

  const ability = request.abilities.find((name) => name === answer.ability);
  if (!ability) return null;
  const item = request.items.find((name) => name === answer.item) ?? null;

  const text = (field: unknown) =>
    typeof field === "string" ? field.trim().slice(0, MAX_TEXT) : "";
  return {
    role: text(answer.role).slice(0, 60),
    nature,
    evs,
    ability,
    item,
    moves,
    reason: text(answer.reason),
  };
}
