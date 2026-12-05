import { computeMatchups, type Matchups } from "@/lib/pokedex/matchups";
import type { TypeRelations } from "@/lib/pokedex/matchups";
import {
  MAX_TEAM_SIZE,
  teamCoverageGaps,
  teamDefense,
  teamOffense,
  teamWeaknesses,
} from "@/lib/pokedex/team";
import type { IndexedPokemon } from "@/lib/pokedex/stats-index";

/** What the client sends: the species ids of the team and the reply language. */
export type TeamAdviceRequest = {
  members: number[];
  /** English name of the language the text is written in. */
  language: string;
};

/** A validated answer; every suggestion is one of the candidates. */
export type TeamAdvice = {
  verdict: string;
  suggestions: TeamSuggestion[];
  tips: string[];
};

export type TeamSuggestion = {
  id: number;
  name: string;
  types: string[];
  reason: string;
  /** The team member to swap out for this one; null when a slot is free. */
  replaces: { id: number; name: string } | null;
};

/** What the server knows about a Pokémon, from the data of the app itself. */
export type TeamPokemon = {
  id: number;
  name: string;
  types: string[];
  stats: IndexedPokemon;
};

const MAX_TEXT = 700;
const MAX_TIP = 220;
const MAX_SUGGESTIONS = 3;
const MAX_TIPS = 3;
const MAX_CANDIDATES = 24;
const MAX_PER_TYPE_COMBINATION = 3;
const MIN_CANDIDATE_TOTAL = 450;

/** Checks the body of a request; null when anything is off. */
export function parseTeamAdviceRequest(
  value: unknown,
): TeamAdviceRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  if (
    !Array.isArray(body.members) ||
    body.members.length === 0 ||
    body.members.length > MAX_TEAM_SIZE ||
    !body.members.every((id) => Number.isInteger(id) && (id as number) > 0) ||
    new Set(body.members).size !== body.members.length
  ) {
    return null;
  }
  if (
    typeof body.language !== "string" ||
    !/^[A-Za-z ]{2,30}$/.test(body.language)
  ) {
    return null;
  }
  return { members: body.members as number[], language: body.language };
}

const relationsOf = (
  types: string[],
  relations: Record<string, TypeRelations>,
): TypeRelations[] =>
  types.flatMap((type) => (relations[type] ? [relations[type]] : []));

/** The matchups of a Pokémon from the type chart. */
export function matchupsFor(
  pokemon: Pick<TeamPokemon, "types">,
  relations: Record<string, TypeRelations>,
): Matchups {
  return computeMatchups(relationsOf(pokemon.types, relations));
}

export type TeamFacts = {
  weaknesses: { type: string; weak: number; resistant: number }[];
  gaps: string[];
  /** Members per better attack stat, and how many are fast. */
  physical: number;
  special: number;
  fast: number;
  /** Per member id: the team weaknesses that member is weak to. */
  memberWeak: Record<number, string[]>;
};

const FAST_SPEED = 100;

const betterAttack = (stats: IndexedPokemon) =>
  stats.attack >= stats["special-attack"] ? "physical" : "special";

/** The numbers about a team that the advice rests on. */
export function teamFacts(
  members: readonly TeamPokemon[],
  matchups: readonly Matchups[],
): TeamFacts {
  const defense = teamDefense(matchups);
  const weak = new Set(teamWeaknesses(defense));
  return {
    weaknesses: defense.filter((row) => weak.has(row.type)),
    gaps: teamCoverageGaps(teamOffense(matchups)),
    physical: members.filter((m) => betterAttack(m.stats) === "physical")
      .length,
    special: members.filter((m) => betterAttack(m.stats) === "special").length,
    fast: members.filter((m) => m.stats.speed >= FAST_SPEED).length,
    memberWeak: Object.fromEntries(
      members.map((member, index) => [
        member.id,
        [...weak].filter((type) => (matchups[index].defense[type] ?? 1) > 1),
      ]),
    ),
  };
}

export type TeamCandidate = TeamPokemon & {
  /** Types of the team's weaknesses that it resists. */
  resists: string[];
  /** Types of the team's coverage gaps that it hits for extra damage. */
  covers: string[];
  /** Types of the team's weaknesses that it is weak to as well. */
  sharesWeakness: string[];
};

/**
 * Pokémon worth suggesting: not in the team, no legendary, mythical or baby,
 * a decent base stat total, and ranked on what they do for this team. The
 * model chooses from this list only, so it cannot invent a Pokémon.
 */
export function teamCandidates(
  pool: readonly TeamPokemon[],
  team: readonly TeamPokemon[],
  facts: TeamFacts,
  relations: Record<string, TypeRelations>,
): TeamCandidate[] {
  const inTeam = new Set(team.map(({ id }) => id));
  const weakTypes = facts.weaknesses.map(({ type }) => type);

  const scored = pool
    .filter(
      (pokemon) =>
        !inTeam.has(pokemon.id) &&
        pokemon.stats.special === null &&
        pokemon.stats.total >= MIN_CANDIDATE_TOTAL,
    )
    .map((pokemon) => {
      const { defense, offense } = matchupsFor(pokemon, relations);
      const candidate: TeamCandidate = {
        ...pokemon,
        resists: weakTypes.filter((type) => (defense[type] ?? 1) < 1),
        covers: facts.gaps.filter((type) => (offense[type] ?? 1) > 1),
        sharesWeakness: weakTypes.filter((type) => (defense[type] ?? 1) > 1),
      };
      const score =
        candidate.resists.length * 2 +
        candidate.covers.length -
        candidate.sharesWeakness.length * 2;
      return { candidate, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.candidate.stats.total - a.candidate.stats.total ||
        a.candidate.id - b.candidate.id,
    );

  // Not four Pokémon of the same type pair.
  const perCombination = new Map<string, number>();
  const chosen: TeamCandidate[] = [];
  for (const { candidate } of scored) {
    const key = [...candidate.types].sort().join("/");
    const count = perCombination.get(key) ?? 0;
    if (count >= MAX_PER_TYPE_COMBINATION) continue;
    perCombination.set(key, count + 1);
    chosen.push(candidate);
    if (chosen.length >= MAX_CANDIDATES) break;
  }
  return chosen;
}

/** JSON schema the model's answer must follow (structured output). */
export const TEAM_ADVICE_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string" },
    suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          pokemon: { type: "string" },
          replaces: { type: "string" },
          reason: { type: "string" },
        },
        required: ["pokemon", "replaces", "reason"],
        additionalProperties: false,
      },
    },
    tips: { type: "array", items: { type: "string" } },
  },
  required: ["verdict", "suggestions", "tips"],
  additionalProperties: false,
} as const;

export const TEAM_ADVICE_SYSTEM_PROMPT = `You are a competitive Pokémon team advisor. You review one team and suggest what to add.

Rules:
- Base everything on the numbers in the prompt (weaknesses, coverage gaps, attackers and speed). Do not invent facts about the team.
- "verdict": two to four sentences on how balanced the team is: its biggest weakness, what it covers well and what it lacks.
- "suggestions": up to ${MAX_SUGGESTIONS} Pokémon, only from the given candidates (use the exact name). Pick candidates that fix different problems, and prefer ones that also fit the team's missing role (for example a fast or special attacker when the team lacks one). Each "reason" is one or two sentences that name the weakness it resists or the gap it covers.
- "replaces": when the team is full (no free slot), the exact name of the team member to swap out for that suggestion: the weakest link, for example the member that is weak to the most team weaknesses, adds nothing the team lacks, or has the lowest total. Say in the reason why that member goes. Prefer different members for different suggestions. When the team has a free slot, use an empty string.
- "tips": up to ${MAX_TIPS} short, practical tips (for example a type to watch out for, a role to fill, or a move type to add). Each is one sentence.
- Write verdict, reasons and tips in the requested language. Keep Pokémon names as given.`;

const stat = (value: number) => String(value);

/** The prompt: the team, what is wrong with it and the candidates. */
export function teamAdvicePrompt(
  request: TeamAdviceRequest,
  team: readonly TeamPokemon[],
  facts: TeamFacts,
  candidates: readonly TeamCandidate[],
): string {
  const member = (pokemon: TeamPokemon) =>
    `${pokemon.name} (${pokemon.types.join("/")}) | total ${stat(pokemon.stats.total)} | ${betterAttack(pokemon.stats)} attacker | speed ${stat(pokemon.stats.speed)}`;
  const list = (items: readonly string[]) =>
    items.length ? items.join(", ") : "none";
  return [
    `Language: ${request.language}`,
    `Team of ${team.length}:`,
    ...team.map(
      (pokemon) =>
        `- ${member(pokemon)} | weak to team weaknesses: ${list(facts.memberWeak?.[pokemon.id] ?? [])}`,
    ),
    `Free slots: ${Math.max(0, MAX_TEAM_SIZE - team.length)}`,
    "",
    `Weak to (more members weak than resistant): ${list(
      facts.weaknesses.map(
        ({ type, weak, resistant }) =>
          `${type} (${weak} weak, ${resistant} resist)`,
      ),
    )}`,
    `Types no member hits for extra damage: ${list(facts.gaps)}`,
    `Attackers: ${facts.physical} physical, ${facts.special} special; ${facts.fast} fast (speed ${FAST_SPEED}+)`,
    "",
    "Candidates (name | types | total | attacker | speed | resists | covers | also weak to):",
    ...candidates.map(
      (c) =>
        `${c.name} | ${c.types.join("/")} | ${stat(c.stats.total)} | ${betterAttack(c.stats)} | ${stat(c.stats.speed)} | ${list(c.resists)} | ${list(c.covers)} | ${list(c.sharesWeakness)}`,
    ),
  ].join("\n");
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/**
 * Keeps what the app can show: suggestions must be candidates (no doubles),
 * the verdict must exist. Nothing the model made up reaches the screen.
 */
export function validateTeamAdvice(
  value: unknown,
  candidates: readonly TeamCandidate[],
  team: readonly TeamPokemon[] = [],
): TeamAdvice | null {
  if (typeof value !== "object" || value === null) return null;
  const answer = value as Record<string, unknown>;
  const verdict = text(answer.verdict, MAX_TEXT);
  if (!verdict || !Array.isArray(answer.suggestions)) return null;

  const byName = new Map(candidates.map((c) => [c.name, c]));
  const teamByName = new Map(team.map((member) => [member.name, member]));
  const full = team.length >= MAX_TEAM_SIZE;
  const seen = new Set<string>();
  const suggestions: TeamSuggestion[] = [];
  for (const entry of answer.suggestions) {
    const item = entry as {
      pokemon?: unknown;
      reason?: unknown;
      replaces?: unknown;
    };
    const candidate =
      typeof item?.pokemon === "string" ? byName.get(item.pokemon) : undefined;
    if (!candidate || seen.has(candidate.name)) continue;
    seen.add(candidate.name);
    const out =
      full && typeof item.replaces === "string"
        ? teamByName.get(item.replaces)
        : undefined;
    suggestions.push({
      id: candidate.id,
      name: candidate.name,
      types: candidate.types,
      reason: text(item.reason, MAX_TEXT),
      replaces: out ? { id: out.id, name: out.name } : null,
    });
    if (suggestions.length === MAX_SUGGESTIONS) break;
  }
  if (suggestions.length === 0 && candidates.length > 0) return null;

  const tips = (Array.isArray(answer.tips) ? answer.tips : [])
    .map((tip) => text(tip, MAX_TIP))
    .filter(Boolean)
    .slice(0, MAX_TIPS);
  return { verdict, suggestions, tips };
}
