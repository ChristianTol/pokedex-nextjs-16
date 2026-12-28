import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  TRAINING_STAT_ORDER,
  natureStatEffect,
  type TrainingNature,
  type TrainingStatValues,
} from "@/lib/pokedex/builds/training-advice";
import type { Language } from "@/lib/i18n/languages";
import { MAX_BUILD_MOVES } from "@/lib/pokedex/builds/saved-builds";
import type { BuildAdviceKind } from "@/lib/pokedex/builds/training-builds";

const ADVICE_KINDS: readonly BuildAdviceKind[] = [
  "offensive",
  "defensive",
  "speed-offensive",
  "speed-defensive",
];

/** What the AI may choose from: the build advisor never invents options. */
export type BuildAdviceRequest = {
  pokemon: string;
  types: string[];
  stats: { name: string; value: number }[];
  abilities: string[];
  items: string[];
  moves: BuildAdviceMove[];
  game: string;
  kind: BuildAdviceKind;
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

/** The moves of a Pokémon as the advisor wants them; moves without a damage class are left out. */
export function adviceMovesOf(
  moves: readonly {
    name: string;
    type: string;
    damageClass: string | null;
    power: number | null;
    accuracy: number | null;
    priority: number;
  }[],
): BuildAdviceMove[] {
  return moves.flatMap((move) =>
    move.damageClass
      ? [
          {
            name: move.name,
            type: move.type,
            damageClass: move.damageClass,
            power: move.power,
            accuracy: move.accuracy,
            priority: move.priority,
          },
        ]
      : [],
  );
}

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
  const kind = ADVICE_KINDS.find((option) => option === body.kind);
  if (!kind) return null;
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
    kind,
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
- Speed: the prompt gives the speed tier and the kind of build wanted. Only a speed build (speed-offensive or speed-defensive) uses a speed-raising nature, and then only jolly (best attack stat is attack) or timid (best attack stat is special-attack), with 252 speed EVs. Every other build (offensive, defensive) never uses a speed-raising nature (timid, jolly, hasty, naive): it raises the stat its EVs invest in. Weigh the options for this Pokémon and vary your choice. Keep nature and EVs consistent: never lower a stat you invest in.
- Pick at most ${MAX_BUILD_MOVES} different moves that work together as a set. Think about the role, STAB, coverage and, where it fits, setup or support moves.
- EVs: whole numbers per stat, at most ${MAX_EV_PER_STAT} per stat and at most ${MAX_TOTAL_EVS} in total. Spend them all, in the usual pattern 252/252/4 (or 252 in one stat and the rest spread over two). Never spread them evenly. Give every stat a value (0 if unused).
- Moves: include one or two STAB attacks and, if useful, one coverage move. Physical attackers use physical moves, special attackers special moves.
- Only use mechanics that exist in the given game.
- The given abilities and moves are exactly what a Pokémon of this game can have in a file for PKHeX (wild catch in Legends: Z-A, hatched from an egg in Sword/Shield and Scarlet/Violet). Never choose or assume anything else.
- "role" is a short label of at most five words. "reason" is two to four sentences on why these choices fit together. Write both in the requested language.`;

const KIND_BRIEF: Record<BuildAdviceKind, string> = {
  offensive:
    "an offensive build (EVs mainly in the best attack stat; no speed-raising nature)",
  defensive:
    "a defensive build (EVs mainly in hp and a defense stat; no speed-raising nature)",
  "speed-offensive":
    "a speed build with an offensive focus: jolly or timid, 252 speed EVs, the rest in the best attack stat",
  "speed-defensive":
    "a speed build with a defensive focus: jolly or timid, 252 speed EVs, the rest in hp and defense",
};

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
    `Wanted: ${KIND_BRIEF[request.kind]}`,
    `Base stats: ${stats}`,
    `Abilities: ${request.abilities.join(", ")}`,
    `Best attack stat: ${bestAttackStat(request.stats)}`,
    `Speed: ${speedLine(request.stats)}`,
    `Items: ${request.items.join(", ") || "none available"}`,
    `Language for role and reason: ${request.language}`,
    "",
    "Moves (name | type | class | power | accuracy | priority):",
    ...shortlistMoves(request).map(formatMove),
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

const STATUS_MOVES_WORTH_SHOWING = new Set([
  "swords-dance",
  "nasty-plot",
  "dragon-dance",
  "calm-mind",
  "bulk-up",
  "quiver-dance",
  "shell-smash",
  "agility",
  "iron-defense",
  "amnesia",
  "curse",
  "coil",
  "growth",
  "work-up",
  "belly-drum",
  "substitute",
  "protect",
  "recover",
  "roost",
  "synthesis",
  "slack-off",
  "soft-boiled",
  "moonlight",
  "morning-sun",
  "rest",
  "sleep-talk",
  "wish",
  "toxic",
  "will-o-wisp",
  "thunder-wave",
  "leech-seed",
  "stealth-rock",
  "spikes",
  "toxic-spikes",
  "sticky-web",
  "taunt",
  "encore",
  "defog",
  "rapid-spin",
  "knock-off",
  "u-turn",
  "volt-switch",
  "parting-shot",
  "haze",
  "roar",
  "whirlwind",
  "trick",
  "yawn",
  "spore",
  "sleep-powder",
  "hypnosis",
  "reflect",
  "light-screen",
  "aurora-veil",
  "heal-bell",
  "aromatherapy",
  "baton-pass",
  "trick-room",
  "tailwind",
  "healing-wish",
  "cosmic-power",
  "stockpile",
  "acid-armor",
  "barrier",
  "harden",
  "withdraw",
]);

const MAX_MOVES_SHOWN = 60;

const FAST_SPEED = 100;
const SLOW_SPEED = 70;

/** The base speed with its tier, so the model need not guess what 80 means. */
export function speedLine(stats: BuildAdviceRequest["stats"]): string {
  const speed = stats.find((stat) => stat.name === "speed")?.value ?? 0;
  const tier =
    speed >= FAST_SPEED ? "high" : speed >= SLOW_SPEED ? "medium" : "low";
  return `${speed} (tier ${tier})`;
}

/** The better of the two attack stats, from the base stats. */
export function bestAttackStat(
  stats: BuildAdviceRequest["stats"],
): "attack" | "special-attack" {
  const value = (name: string) =>
    stats.find((stat) => stat.name === name)?.value ?? 0;
  return value("attack") >= value("special-attack")
    ? "attack"
    : "special-attack";
}

/**
 * The moves the model gets to see: a long list of 300 moves overwhelms a
 * small model, so keep the strong attacks of the better attack stat, STAB
 * first, plus useful setup and support moves. Validation still accepts any
 * move the Pokémon can learn.
 */
export function shortlistMoves(
  request: Pick<BuildAdviceRequest, "moves" | "stats" | "types">,
): BuildAdviceMove[] {
  const wantedClass =
    bestAttackStat(request.stats) === "attack" ? "physical" : "special";
  const score = (move: BuildAdviceMove) =>
    (move.power ?? 0) *
      (request.types.includes(move.type) ? 1.5 : 1) *
      ((move.accuracy ?? 100) / 100) +
    (move.priority > 0 ? 40 : 0);

  const attacks = request.moves
    .filter(
      (move) =>
        move.damageClass === wantedClass &&
        ((move.power ?? 0) >= 60 ||
          ((move.power ?? 0) >= 40 && move.priority > 0)),
    )
    .sort((a, b) => score(b) - score(a))
    .slice(0, 30);
  const support = request.moves.filter(
    (move) =>
      move.damageClass === "status" &&
      STATUS_MOVES_WORTH_SHOWING.has(move.name),
  );
  const shortlist = [...attacks, ...support].slice(0, MAX_MOVES_SHOWN);
  return shortlist.length >= 4
    ? shortlist
    : request.moves.slice(0, MAX_MOVES_SHOWN);
}

/**
 * Rules the model gets wrong now and then; returns what to tell it so it can
 * try again, or null when the build is sound.
 */
export function buildAdviceProblem(
  advice: BuildAdvice,
  request: Pick<BuildAdviceRequest, "kind" | "stats">,
): string | null {
  const { increasedStat, decreasedStat } = natureStatEffect(advice.nature);
  if (!increasedStat) {
    return `${advice.nature} is a neutral nature. Choose a nature that raises one stat and lowers another.`;
  }
  // Consistency, not preference: a nature may not fight against the EVs.
  const speedEvs = advice.evs.speed ?? 0;
  if (decreasedStat === "speed" && speedEvs >= 200) {
    return `${advice.nature} lowers speed, but the build puts ${speedEvs} EVs in speed. Pick another nature or spend the EVs elsewhere.`;
  }
  const best = bestAttackStat(request.stats);
  if (request.kind === "speed-offensive" || request.kind === "speed-defensive") {
    const wanted = best === "attack" ? "jolly" : "timid";
    if (advice.nature !== wanted) {
      return `A speed build uses ${wanted} here (the best attack stat is ${best}), not ${advice.nature}.`;
    }
    if (speedEvs < 200) {
      return `A speed build should put at least 200 EVs in speed, not ${speedEvs}.`;
    }
    if (request.kind === "speed-offensive") {
      if ((advice.evs[best] ?? 0) < 200) {
        return `An offensive speed build should put at least 200 EVs in ${best}.`;
      }
    } else {
      const bulk =
        (advice.evs.hp ?? 0) +
        (advice.evs.defense ?? 0) +
        (advice.evs["special-defense"] ?? 0);
      if (bulk < 200) {
        return `A defensive speed build should put at least 200 EVs in hp, defense and special-defense together, not ${bulk}.`;
      }
    }
  } else {
    if (increasedStat === "speed") {
      return `${advice.nature} raises speed, which only a speed build does. Choose a nature that raises a stat the build invests in.`;
    }
    if (request.kind === "offensive") {
      if (decreasedStat === best) {
        return `${advice.nature} lowers ${best}, the main attack stat. Choose a nature that does not lower it.`;
      }
      if ((advice.evs[best] ?? 0) < 200) {
        return `An offensive build should put at least 200 EVs in ${best}.`;
      }
    } else if ((advice.evs.hp ?? 0) < 100) {
      return "A defensive build should put at least 100 EVs in hp.";
    }
  }
  const total = Object.values(advice.evs).reduce(
    (sum, ev) => sum + (ev ?? 0),
    0,
  );
  if (total < 480) {
    return `The EVs add up to ${total}; spend at least 480 (ideally 508 or 510).`;
  }
  return null;
}
