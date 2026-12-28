import { matchupsFor, type TeamPokemon } from "@/lib/ai/team-advice";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";
import { MAX_TEAM_SIZE } from "@/lib/pokedex/teams/team";

/** What the client sends: your team, the opponent's Pokémon and the language. */
export type MatchupAdviceRequest = {
  members: number[];
  opponents: number[];
  /** English name of the language the text is written in. */
  language: string;
};

export type TypeHit = { type: string; multiplier: number };

/** One of your Pokémon against one opponent, computed from the type chart. */
export type Duel = {
  memberId: number;
  /** The best type your Pokémon hits the opponent with. */
  offense: TypeHit;
  /** The best type the opponent hits your Pokémon with. */
  threat: TypeHit;
  speed: "faster" | "slower" | "tie";
  score: number;
};

export type OpponentMatchup = {
  id: number;
  name: string;
  types: string[];
  /** Your best answer to this opponent. */
  best: { id: number; name: string };
  /** Why, in the user's language; empty when the model gave no usable text. */
  reason: string;
  /** Every member, best answer first. */
  duels: Duel[];
};

/** A validated answer; the duels are computed, only the text is the model's. */
export type MatchupAdvice = {
  verdict: string;
  /** The member that does best against the opponents as a whole. */
  lead: { id: number; name: string };
  opponents: OpponentMatchup[];
  /** Opponents that none of your Pokémon hits for extra damage. */
  unanswered: number[];
  tips: string[];
};

const MAX_TEXT = 500;
const MAX_TIP = 220;
const MAX_TIPS = 5;
/** The model picks from this many best answers per opponent. */
const PICK_FROM = 3;
const SPEED_WEIGHT = 0.5;

/** Checks the body of a request; null when anything is off. */
export function parseMatchupAdviceRequest(
  value: unknown,
): MatchupAdviceRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  const validIds = (ids: unknown): ids is number[] =>
    Array.isArray(ids) &&
    ids.length >= 1 &&
    ids.length <= MAX_TEAM_SIZE &&
    ids.every((id) => Number.isInteger(id) && (id as number) > 0) &&
    new Set(ids).size === ids.length;
  if (!validIds(body.members) || !validIds(body.opponents)) return null;
  if (
    typeof body.language !== "string" ||
    !/^[A-Za-z ]{2,30}$/.test(body.language)
  ) {
    return null;
  }
  return {
    members: body.members,
    opponents: body.opponents,
    language: body.language,
  };
}

/** The types a Pokémon can attack with: its own first, then learnable ones. */
const attackTypesOf = (pokemon: TeamPokemon): string[] => [
  ...new Set([...pokemon.types, ...(pokemon.attackTypes ?? [])]),
];

/** The best hit of an attacker against what a defender takes per type. */
function bestHit(
  attacker: TeamPokemon,
  defense: Record<string, number>,
): TypeHit {
  let best: TypeHit = { type: attacker.types[0], multiplier: 0 };
  for (const type of attackTypesOf(attacker)) {
    const multiplier = defense[type] ?? 1;
    // Strictly better only, so an own type (STAB) wins a tie.
    if (multiplier > best.multiplier) best = { type, multiplier };
  }
  return best;
}

/** Damage multiplier on a scale where each doubling is one point. */
const points = (multiplier: number) =>
  multiplier === 0 ? -2 : Math.max(-2, Math.min(2, Math.log2(multiplier)));

/** How well `member` fares against `opponent`: hits, gets hit, and speed. */
export function duel(
  member: TeamPokemon,
  opponent: TeamPokemon,
  relations: Record<string, TypeRelations>,
): Duel {
  const offense = bestHit(member, matchupsFor(opponent, relations).defense);
  const threat = bestHit(opponent, matchupsFor(member, relations).defense);
  const speed =
    member.stats.speed > opponent.stats.speed
      ? "faster"
      : member.stats.speed < opponent.stats.speed
        ? "slower"
        : "tie";
  const speedPoints =
    speed === "faster" ? SPEED_WEIGHT : speed === "slower" ? -SPEED_WEIGHT : 0;
  return {
    memberId: member.id,
    offense,
    threat,
    speed,
    score: points(offense.multiplier) - points(threat.multiplier) + speedPoints,
  };
}

/** Best answer first; a tie goes to the higher total, then the lower id. */
function rankDuels(duels: Duel[], members: readonly TeamPokemon[]): Duel[] {
  const total = (id: number) =>
    members.find((member) => member.id === id)?.stats.total ?? 0;
  return [...duels].sort(
    (a, b) =>
      b.score - a.score ||
      total(b.memberId) - total(a.memberId) ||
      a.memberId - b.memberId,
  );
}

export type MatchupFacts = {
  opponents: {
    pokemon: TeamPokemon;
    duels: Duel[];
  }[];
  lead: TeamPokemon;
  unanswered: number[];
};

/** All duels of the team against the opponents; the numbers the text rests on. */
export function matchupFacts(
  members: readonly TeamPokemon[],
  opponents: readonly TeamPokemon[],
  relations: Record<string, TypeRelations>,
): MatchupFacts {
  const rows = opponents.map((pokemon) => ({
    pokemon,
    duels: rankDuels(
      members.map((member) => duel(member, pokemon, relations)),
      members,
    ),
  }));
  const sum = (member: TeamPokemon) =>
    rows.reduce(
      (total, row) =>
        total + (row.duels.find((d) => d.memberId === member.id)?.score ?? 0),
      0,
    );
  const lead = [...members].sort(
    (a, b) => sum(b) - sum(a) || b.stats.total - a.stats.total || a.id - b.id,
  )[0];
  return {
    opponents: rows,
    lead,
    unanswered: rows
      .filter(({ duels }) => duels.every((d) => d.offense.multiplier <= 1))
      .map(({ pokemon }) => pokemon.id),
  };
}

/** The advice from the facts, with the model's texts where they are usable. */
export function buildMatchupAdvice(
  facts: MatchupFacts,
  members: readonly TeamPokemon[],
  texts: {
    verdict?: string;
    tips?: string[];
    /** Per opponent id: the member the model picked and why. */
    picks?: Map<number, { memberId: number; reason: string }>;
  } = {},
): MatchupAdvice {
  const nameOf = (id: number) =>
    members.find((member) => member.id === id)?.name ?? "";
  return {
    verdict: texts.verdict ?? "",
    lead: { id: facts.lead.id, name: facts.lead.name },
    opponents: facts.opponents.map(({ pokemon, duels }) => {
      const pick = texts.picks?.get(pokemon.id);
      const memberId = pick?.memberId ?? duels[0].memberId;
      return {
        id: pokemon.id,
        name: pokemon.name,
        types: pokemon.types,
        best: { id: memberId, name: nameOf(memberId) },
        reason: pick?.reason ?? "",
        duels,
      };
    }),
    unanswered: facts.unanswered,
    tips: texts.tips ?? [],
  };
}

/** JSON schema the model's answer must follow (structured output). */
export const MATCHUP_ADVICE_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string" },
    picks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          opponent: { type: "string" },
          pokemon: { type: "string" },
          reason: { type: "string" },
        },
        required: ["opponent", "pokemon", "reason"],
        additionalProperties: false,
      },
    },
    tips: { type: "array", items: { type: "string" } },
  },
  required: ["verdict", "picks", "tips"],
  additionalProperties: false,
} as const;

export const MATCHUP_ADVICE_SYSTEM_PROMPT = `You are a competitive Pokémon battle coach. You compare a player's team with an opponent's Pokémon and say who to send in.

Rules:
- Base everything on the numbers in the prompt. Do not invent facts, moves or abilities.
- "verdict": two to four sentences on how the matchup looks: which opponents are dangerous, which are easy, and who the best lead is.
- "picks": exactly one per opponent. "opponent" is the exact opponent name and "pokemon" one of the first ${PICK_FROM} Pokémon listed for that opponent (they are listed best first), using the exact name. Prefer the first one unless a close second fits better (for example it is faster, or keeps a better Pokémon safe for a harder opponent). The "reason" is one or two sentences that name the type to attack with (the "hits" column) and the danger to avoid (the "gets hit" column).
- "tips": up to ${MAX_TIPS} short, practical tips (one sentence each): which Pokémon to keep back, what to avoid against which opponent, and what to do about opponents none of your Pokémon hits for extra damage. Only mention move types, never specific moves.
- Write verdict, reasons and tips in the requested language. Keep Pokémon names as given.`;

const hitText = ({ type, multiplier }: TypeHit) => `${type} x${multiplier}`;

const list = (items: readonly string[]) =>
  items.length ? items.join(", ") : "none";

/** The prompt: both sides and every duel, best answer first. */
export function matchupAdvicePrompt(
  request: MatchupAdviceRequest,
  members: readonly TeamPokemon[],
  facts: MatchupFacts,
): string {
  const describe = (pokemon: TeamPokemon) =>
    `${pokemon.name} (${pokemon.types.join("/")}) | total ${pokemon.stats.total} | speed ${pokemon.stats.speed} | learnable attack types: ${list(pokemon.attackTypes ?? [])} | counted ability: ${pokemon.ability ?? "none"}`;
  const nameOf = (id: number) =>
    members.find((member) => member.id === id)?.name ?? String(id);
  return [
    `Language: ${request.language}`,
    `Your team of ${members.length}:`,
    ...members.map((pokemon) => `- ${describe(pokemon)}`),
    "",
    `Opponents (${facts.opponents.length}):`,
    ...facts.opponents.map(({ pokemon }) => `- ${describe(pokemon)}`),
    "",
    `Best lead over all opponents: ${facts.lead.name}`,
    `Opponents none of your Pokémon hits for extra damage: ${list(
      facts.opponents
        .filter(({ pokemon }) => facts.unanswered.includes(pokemon.id))
        .map(({ pokemon }) => pokemon.name),
    )}`,
    "",
    "Duels per opponent, best answer first (pokemon | hits | gets hit | speed):",
    ...facts.opponents.flatMap(({ pokemon, duels }) => [
      `Against ${pokemon.name}:`,
      ...duels.map(
        (d) =>
          `  ${nameOf(d.memberId)} | ${hitText(d.offense)} | ${hitText(d.threat)} | ${d.speed}`,
      ),
    ]),
  ].join("\n");
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/**
 * Keeps what the app can show: a pick must be one of the best answers to an
 * opponent, and the verdict must exist. Nothing the model made up reaches the
 * screen; a bad pick falls back to the computed best answer without text.
 */
export function validateMatchupAdvice(
  value: unknown,
  members: readonly TeamPokemon[],
  facts: MatchupFacts,
): MatchupAdvice | null {
  if (typeof value !== "object" || value === null) return null;
  const answer = value as Record<string, unknown>;
  const verdict = text(answer.verdict, MAX_TEXT);
  if (!verdict || !Array.isArray(answer.picks)) return null;

  const picks = new Map<number, { memberId: number; reason: string }>();
  for (const entry of answer.picks) {
    const item = entry as {
      opponent?: unknown;
      pokemon?: unknown;
      reason?: unknown;
    };
    const row = facts.opponents.find(
      ({ pokemon }) => pokemon.name === item?.opponent,
    );
    const member = members.find(({ name }) => name === item?.pokemon);
    if (!row || !member || picks.has(row.pokemon.id)) continue;
    const allowed = row.duels.slice(0, PICK_FROM);
    if (!allowed.some((d) => d.memberId === member.id)) continue;
    picks.set(row.pokemon.id, {
      memberId: member.id,
      reason: text(item.reason, MAX_TEXT),
    });
  }

  const tips = (Array.isArray(answer.tips) ? answer.tips : [])
    .map((tip) => text(tip, MAX_TIP))
    .filter(Boolean)
    .slice(0, MAX_TIPS);
  return buildMatchupAdvice(facts, members, { verdict, tips, picks });
}
