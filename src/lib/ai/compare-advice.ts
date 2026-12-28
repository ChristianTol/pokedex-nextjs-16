import { duel, type Duel, type TypeHit } from "@/lib/ai/matchup-advice";
import type { TeamPokemon } from "@/lib/ai/team-advice";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";

/** What the client sends: the two Pokémon being compared and the language. */
export type CompareAdviceRequest = {
  a: number;
  b: number;
  /** English name of the language the text is written in. */
  language: string;
};

export type CompareWinner = "a" | "b" | "even";

/** A validated answer; the winner is computed, only the text is the model's. */
export type CompareAdvice = {
  winner: CompareWinner;
  /** Two to four sentences on why; empty when the model gave no usable text. */
  verdict: string;
  /** Short key points, e.g. "Rayquaza is immune to Ground". */
  points: string[];
  a: { id: number; name: string };
  b: { id: number; name: string };
};

const MAX_TEXT = 600;
const MAX_POINT = 200;
const MAX_POINTS = 4;
/** A duel needs to be worth more than speed alone to call a winner. */
const WINNER_MARGIN = 0.5;

/** Checks the body of a request; null when anything is off. */
export function parseCompareAdviceRequest(
  value: unknown,
): CompareAdviceRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  const validId = (id: unknown): id is number =>
    Number.isInteger(id) && (id as number) > 0;
  if (!validId(body.a) || !validId(body.b) || body.a === body.b) return null;
  if (
    typeof body.language !== "string" ||
    !/^[A-Za-z ]{2,30}$/.test(body.language)
  ) {
    return null;
  }
  return { a: body.a, b: body.b, language: body.language };
}

export type CompareFacts = {
  winner: CompareWinner;
  /** `a` against `b`, and `b` against `a`. */
  duels: [Duel, Duel];
};

/** The duel both ways, and the winner the type chart and speed point to. */
export function compareFacts(
  a: TeamPokemon,
  b: TeamPokemon,
  relations: Record<string, TypeRelations>,
): CompareFacts {
  const ab = duel(a, b, relations);
  const ba = duel(b, a, relations);
  // The two duels mirror each other, so one score holds the whole edge.
  const edge = ab.score;
  return {
    winner: edge > WINNER_MARGIN ? "a" : edge < -WINNER_MARGIN ? "b" : "even",
    duels: [ab, ba],
  };
}

/** The advice from the facts, with the model's texts where they are usable. */
export function buildCompareAdvice(
  a: TeamPokemon,
  b: TeamPokemon,
  facts: CompareFacts,
  texts: { verdict?: string; points?: string[] } = {},
): CompareAdvice {
  return {
    winner: facts.winner,
    verdict: texts.verdict ?? "",
    points: texts.points ?? [],
    a: { id: a.id, name: a.name },
    b: { id: b.id, name: b.name },
  };
}

/** JSON schema the model's answer must follow (structured output). */
export const COMPARE_ADVICE_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string" },
    points: { type: "array", items: { type: "string" } },
  },
  required: ["verdict", "points"],
  additionalProperties: false,
} as const;

export const COMPARE_ADVICE_SYSTEM_PROMPT = `You are a competitive Pokémon battle coach. You are given two Pokémon and who the numbers say wins a one-on-one, and you explain why.

Rules:
- The winner is already decided in the prompt; explain that result and never contradict it. When it says "even", say that it is close and what tips it either way.
- Base everything on the numbers in the prompt. Do not invent facts, moves or abilities. Mention an ability only when its well-known effect clearly matters in this matchup.
- "verdict": two to four sentences on who wins and why: type matchup, speed, and bulk or power from the stats.
- "points": up to ${MAX_POINTS} short key points (one sentence each) that back the verdict, or what could turn the duel around.
- Write verdict and points in the requested language. Keep Pokémon names as given.`;

const hitText = ({ type, multiplier }: TypeHit) => `${type} x${multiplier}`;

const list = (items: readonly string[]) =>
  items.length ? items.join(", ") : "none";

/** The prompt: both Pokémon, both duels and the computed winner. */
export function compareAdvicePrompt(
  request: CompareAdviceRequest,
  a: TeamPokemon & { abilities?: string[] },
  b: TeamPokemon & { abilities?: string[] },
  facts: CompareFacts,
): string {
  const describe = (pokemon: TeamPokemon & { abilities?: string[] }) => {
    const { stats } = pokemon;
    return `${pokemon.name} (${pokemon.types.join("/")}) | hp ${stats.hp} | attack ${stats.attack} | defense ${stats.defense} | sp. atk ${stats["special-attack"]} | sp. def ${stats["special-defense"]} | speed ${stats.speed} | total ${stats.total} | abilities: ${list(pokemon.abilities ?? [])} | learnable attack types: ${list(pokemon.attackTypes ?? [])}`;
  };
  const [ab, ba] = facts.duels;
  const winner =
    facts.winner === "a"
      ? a.name
      : facts.winner === "b"
        ? b.name
        : "even (no clear winner)";
  return [
    `Language: ${request.language}`,
    `Pokémon A: ${describe(a)}`,
    `Pokémon B: ${describe(b)}`,
    "",
    `${a.name} against ${b.name}: hits with ${hitText(ab.offense)}, gets hit by ${hitText(ab.threat)}, speed ${ab.speed}`,
    `${b.name} against ${a.name}: hits with ${hitText(ba.offense)}, gets hit by ${hitText(ba.threat)}, speed ${ba.speed}`,
    "",
    `Winner according to the numbers: ${winner}`,
  ].join("\n");
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Keeps what the app can show: the verdict must exist; the winner is fixed. */
export function validateCompareAdvice(
  value: unknown,
  a: TeamPokemon,
  b: TeamPokemon,
  facts: CompareFacts,
): CompareAdvice | null {
  if (typeof value !== "object" || value === null) return null;
  const answer = value as Record<string, unknown>;
  const verdict = text(answer.verdict, MAX_TEXT);
  if (!verdict) return null;
  const points = (Array.isArray(answer.points) ? answer.points : [])
    .map((point) => text(point, MAX_POINT))
    .filter(Boolean)
    .slice(0, MAX_POINTS);
  return buildCompareAdvice(a, b, facts, { verdict, points });
}
