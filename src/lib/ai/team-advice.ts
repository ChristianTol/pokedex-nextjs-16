import { computeMatchups, type Matchups } from "@/lib/pokedex/types/matchups";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";
import { bestDefenseAbility, withDefenseAbility } from "@/lib/pokedex/types/abilities";
import {
  coverageFromMoveTypes,
  withMoveCoverage,
} from "@/lib/pokedex/types/move-coverage";
import {
  MAX_TEAM_SIZE,
  teamCoverageGaps,
  teamDefense,
  teamOffense,
  teamWeaknesses,
} from "@/lib/pokedex/teams/team";
import type { IndexedPokemon } from "@/lib/pokedex/list/stats-index";
import { POKEMON_TYPES } from "@/lib/pokedex/types/types";

/** What the client sends: the species ids of the team and the reply language. */
export type TeamAdviceRequest = {
  members: number[];
  /** English name of the language the text is written in. */
  language: string;
  /** "team": build a whole team from scratch instead of reviewing this one. */
  mode?: "team";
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
  /** Types of the damaging moves it can learn, when known. */
  attackTypes?: string[];
  /** The ability that is counted for its defense (e.g. "levitate"), when it helps. */
  ability?: string;
};

const MAX_TEXT = 700;
const MAX_TIP = 220;
const MAX_SUGGESTIONS = 6;
const MAX_TIPS = 6;
const MAX_CANDIDATES = 36;
const MAX_FULL_TEAM_CANDIDATES = 48;
const MAX_PER_TYPE_COMBINATION = 3;
const MIN_CANDIDATE_TOTAL = 450;

/** Checks the body of a request; null when anything is off. */
export function parseTeamAdviceRequest(
  value: unknown,
): TeamAdviceRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  const teamMode = body.mode === "team";
  if (
    !Array.isArray(body.members) ||
    (body.members.length === 0 && !teamMode) ||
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
  const members = body.members as number[];
  return teamMode
    ? { members, language: body.language, mode: "team" }
    : { members, language: body.language };
}

const relationsOf = (
  types: string[],
  relations: Record<string, TypeRelations>,
): TypeRelations[] =>
  types.flatMap((type) => (relations[type] ? [relations[type]] : []));

/**
 * The matchups of a Pokémon from the type chart. Its offense also counts the
 * types that the damaging moves it can learn hit for extra damage, and its
 * defense the immunities and resistances of its ability.
 */
export function matchupsFor(
  pokemon: Pick<TeamPokemon, "types" | "attackTypes" | "ability">,
  relations: Record<string, TypeRelations>,
): Matchups {
  const own = withDefenseAbility(
    computeMatchups(relationsOf(pokemon.types, relations)),
    pokemon.ability,
  );
  return pokemon.attackTypes?.length
    ? withMoveCoverage(
        own,
        coverageFromMoveTypes(pokemon.attackTypes, relations),
      )
    : own;
}

/**
 * The Pokémon with what its moves and abilities add: the types of its
 * learnable damaging moves and the one ability that helps its defense most.
 */
export function withBattleExtras<T extends TeamPokemon>(
  pokemon: T,
  extras: { types: string[]; abilities: string[] } | undefined,
  relations: Record<string, TypeRelations>,
): T {
  if (!extras) return pokemon;
  const base = computeMatchups(relationsOf(pokemon.types, relations));
  return {
    ...pokemon,
    attackTypes: extras.types,
    ability: bestDefenseAbility(base.defense, extras.abilities) ?? undefined,
  };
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
- "suggestions": as many useful Pokémon as needed, up to ${MAX_SUGGESTIONS}, only from the given candidates (use the exact name). The goal is a team that resists every weakness and hits every type for extra damage: together the suggestions must cover as many listed weaknesses AND as many coverage gaps as possible, so pick candidates that fix different problems and avoid overlap. Coverage counts the Pokémon's own types AND the damaging move types it can learn ("learns" column), so a type a candidate can learn a move of counts as covered: name the move type to teach in the reason. Abilities that grant an immunity or resistance are already counted (the "ability" shown), so do not call a Pokémon weak to a type its ability blocks. Also prefer ones that fit the team's missing role (for example a fast or special attacker when the team lacks one). Each "reason" is one or two sentences that name the weaknesses it resists and the gaps it covers.
- "replaces": when the team is full (no free slot), the exact name of the team member to swap out for that suggestion: the weakest link, for example the member that is weak to the most team weaknesses, adds nothing the team lacks, or has the lowest total. Say in the reason why that member goes. Prefer different members for different suggestions. When the team has a free slot, use an empty string.
- "tips": give as many short, practical tips as are useful, up to ${MAX_TIPS}: one for each weakness or coverage gap the suggestions do not fix (for example a move type to teach), plus role advice (speed, physical/special balance). Each is one sentence.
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
        `- ${member(pokemon)} | weak to team weaknesses: ${list(facts.memberWeak?.[pokemon.id] ?? [])} | learnable attack types: ${list(pokemon.attackTypes ?? [])} | counted ability: ${pokemon.ability ?? "none"}`,
    ),
    `Free slots: ${Math.max(0, MAX_TEAM_SIZE - team.length)}`,
    "",
    `Weak to (more members weak than resistant): ${list(
      facts.weaknesses.map(
        ({ type, weak, resistant }) =>
          `${type} (${weak} weak, ${resistant} resist)`,
      ),
    )}`,
    `Types no member hits for extra damage (own types and learnable moves): ${list(facts.gaps)}`,
    `Attackers: ${facts.physical} physical, ${facts.special} special; ${facts.fast} fast (speed ${FAST_SPEED}+)`,
    "",
    "Candidates (name | types | total | attacker | speed | resists | covers | also weak to | learns | counted ability):",
    ...candidates.map(
      (c) =>
        `${c.name} | ${c.types.join("/")} | ${stat(c.stats.total)} | ${betterAttack(c.stats)} | ${stat(c.stats.speed)} | ${list(c.resists)} | ${list(c.covers)} | ${list(c.sharesWeakness)} | ${list(c.attackTypes ?? [])} | ${c.ability ?? "none"}`,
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

/* ---------------------------------------------------------------------- */
/* A whole team from scratch                                               */
/* ---------------------------------------------------------------------- */

export type FullTeamMember = {
  id: number;
  name: string;
  types: string[];
  reason: string;
};

/** A validated full team; weaknesses and gaps are computed, not claimed. */
export type FullTeamAdvice = {
  verdict: string;
  members: FullTeamMember[];
  /** Types the team is weak to as a whole. */
  weaknesses: string[];
  /** Types no member hits for extra damage. */
  gaps: string[];
  tips: string[];
};

export type FullTeamCandidate = TeamPokemon & {
  /** Types its own types hit for extra damage. */
  hits: string[];
  /** Types it takes extra damage from. */
  weakTo: string[];
  /** Types it takes less damage from, or none. */
  resists: string[];
};

/**
 * The Pokémon a full team is chosen from: not legendary, mythical or baby, a
 * good base stat total, and ranked on how much they hit and resist. At most
 * two of the same type pair so the list is varied.
 */
export function fullTeamCandidates(
  pool: readonly TeamPokemon[],
  relations: Record<string, TypeRelations>,
): FullTeamCandidate[] {
  const scored = pool
    .filter(
      (pokemon) =>
        pokemon.stats.special === null &&
        pokemon.stats.total >= MIN_CANDIDATE_TOTAL,
    )
    .map((pokemon) => {
      const { defense, offense } = matchupsFor(pokemon, relations);
      const candidate: FullTeamCandidate = {
        ...pokemon,
        hits: POKEMON_TYPES.filter((type) => (offense[type] ?? 1) > 1),
        weakTo: POKEMON_TYPES.filter((type) => (defense[type] ?? 1) > 1),
        resists: POKEMON_TYPES.filter((type) => (defense[type] ?? 1) < 1),
      };
      const score =
        candidate.hits.length * 2 +
        candidate.resists.length -
        candidate.weakTo.length;
      return { candidate, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.candidate.stats.total - a.candidate.stats.total ||
        a.candidate.id - b.candidate.id,
    );

  const perCombination = new Map<string, number>();
  const chosen: FullTeamCandidate[] = [];
  for (const { candidate } of scored) {
    const key = [...candidate.types].sort().join("/");
    const count = perCombination.get(key) ?? 0;
    if (count >= 2) continue;
    perCombination.set(key, count + 1);
    chosen.push(candidate);
    if (chosen.length >= MAX_FULL_TEAM_CANDIDATES) break;
  }
  return chosen;
}

/** The weaknesses and coverage gaps of a team, from the real type chart. */
export function teamCoverage(
  members: readonly TeamPokemon[],
  relations: Record<string, TypeRelations>,
): { weaknesses: string[]; gaps: string[] } {
  const matchups = members.map((member) => matchupsFor(member, relations));
  return {
    weaknesses: teamWeaknesses(teamDefense(matchups)),
    gaps: teamCoverageGaps(teamOffense(matchups)),
  };
}

/**
 * A team picked without the model: each step adds the candidate that leaves
 * the fewest coverage gaps and team weaknesses. Used when the model's answer
 * is not usable, so the user still gets a team that covers every type.
 */
export function greedyFullTeam(
  candidates: readonly FullTeamCandidate[],
  relations: Record<string, TypeRelations>,
): FullTeamCandidate[] {
  const matchups = new Map(
    candidates.map((c) => [c.id, matchupsFor(c, relations)]),
  );
  const chosen: FullTeamCandidate[] = [];
  while (chosen.length < MAX_TEAM_SIZE) {
    let best: FullTeamCandidate | null = null;
    let bestScore = Infinity;
    for (const candidate of candidates) {
      if (chosen.includes(candidate)) continue;
      const all = [...chosen, candidate].flatMap((c) => matchups.get(c.id) ?? []);
      const problems =
        teamCoverageGaps(teamOffense(all)).length * 3 +
        teamWeaknesses(teamDefense(all)).length * 2;
      const score = problems * 10_000 - candidate.stats.total;
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}

export const FULL_TEAM_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string" },
    members: {
      type: "array",
      items: {
        type: "object",
        properties: {
          pokemon: { type: "string" },
          reason: { type: "string" },
        },
        required: ["pokemon", "reason"],
        additionalProperties: false,
      },
    },
    tips: { type: "array", items: { type: "string" } },
  },
  required: ["verdict", "members", "tips"],
  additionalProperties: false,
} as const;

export const FULL_TEAM_SYSTEM_PROMPT = `You are a competitive Pokémon team builder. You build one team of exactly ${MAX_TEAM_SIZE} Pokémon.

Rules:
- Choose exactly ${MAX_TEAM_SIZE} different Pokémon, only from the given candidates (use the exact name).
- The team must hit every one of the 18 types for extra damage: use each candidate's "hits" list (its own types plus the damaging move types it can learn, listed under "learns") and check that the union of your picks contains all 18 types. When a pick relies on a learnable move type, name that move type in its reason. A counted ability (last column) is already included in "weak to" and "resists"; mention it when it is why a pick works (for example Levitate against ground).
- Keep the team's shared weaknesses low: never let three or more picks share a "weak to" type, and prefer picks whose "resists" cover the others' weaknesses.
- Mix physical and special attackers and include at least one fast Pokémon (speed 100+).
- "members": one entry per pick; each "reason" is one sentence on the role it plays and which types it hits or resists.
- "verdict": two to three sentences on how the team covers all types and what its one remaining risk is.
- "tips": up to ${MAX_TIPS} short, practical tips for playing this team (each one sentence).
- Write verdict, reasons and tips in the requested language. Keep Pokémon names as given.`;

/** The prompt for a full team: the candidates with what they hit and resist. */
export function fullTeamPrompt(
  request: Pick<TeamAdviceRequest, "language">,
  candidates: readonly FullTeamCandidate[],
): string {
  const list = (items: readonly string[]) =>
    items.length ? items.join(",") : "none";
  return [
    `Language: ${request.language}`,
    `All types: ${POKEMON_TYPES.join(", ")}`,
    "",
    "Candidates (name | types | total | attacker | speed | hits | weak to | resists | learns | counted ability):",
    ...candidates.map(
      (c) =>
        `${c.name} | ${c.types.join("/")} | ${c.stats.total} | ${betterAttack(c.stats)} | ${c.stats.speed} | ${list(c.hits)} | ${list(c.weakTo)} | ${list(c.resists)} | ${list(c.attackTypes ?? [])} | ${c.ability ?? "none"}`,
    ),
  ].join("\n");
}

type FullTeamPick = { candidate: FullTeamCandidate; reason: string };

/** Wraps picks with the computed weaknesses and gaps of the whole team. */
export function fullTeamAdvice(
  verdict: string,
  picks: readonly FullTeamPick[],
  tips: string[],
  relations: Record<string, TypeRelations>,
): FullTeamAdvice {
  return {
    verdict,
    members: picks.map(({ candidate, reason }) => ({
      id: candidate.id,
      name: candidate.name,
      types: candidate.types,
      reason,
    })),
    ...teamCoverage(
      picks.map(({ candidate }) => candidate),
      relations,
    ),
    tips,
  };
}

/**
 * Keeps a full team only when it holds exactly six different candidates; the
 * weaknesses and gaps shown come from the type chart, not from the model.
 */
export function validateFullTeam(
  value: unknown,
  candidates: readonly FullTeamCandidate[],
  relations: Record<string, TypeRelations>,
): FullTeamAdvice | null {
  if (typeof value !== "object" || value === null) return null;
  const answer = value as Record<string, unknown>;
  const verdict = text(answer.verdict, MAX_TEXT);
  if (!verdict || !Array.isArray(answer.members)) return null;

  const byName = new Map(candidates.map((c) => [c.name, c]));
  const seen = new Set<string>();
  const picks: FullTeamPick[] = [];
  for (const entry of answer.members) {
    const item = entry as { pokemon?: unknown; reason?: unknown };
    const candidate =
      typeof item?.pokemon === "string" ? byName.get(item.pokemon) : undefined;
    if (!candidate || seen.has(candidate.name)) continue;
    seen.add(candidate.name);
    picks.push({ candidate, reason: text(item.reason, MAX_TEXT) });
  }
  if (picks.length !== MAX_TEAM_SIZE) return null;

  const tips = (Array.isArray(answer.tips) ? answer.tips : [])
    .map((tip) => text(tip, MAX_TIP))
    .filter(Boolean)
    .slice(0, MAX_TIPS);
  return fullTeamAdvice(verdict, picks, tips, relations);
}

/** A candidate with its learnable move types: what it covers is recomputed. */
export function refreshCandidate(
  candidate: TeamCandidate,
  facts: TeamFacts,
  relations: Record<string, TypeRelations>,
): TeamCandidate {
  const { defense, offense } = matchupsFor(candidate, relations);
  const weakTypes = facts.weaknesses.map(({ type }) => type);
  return {
    ...candidate,
    resists: weakTypes.filter((type) => (defense[type] ?? 1) < 1),
    covers: facts.gaps.filter((type) => (offense[type] ?? 1) > 1),
    sharesWeakness: weakTypes.filter((type) => (defense[type] ?? 1) > 1),
  };
}

/** A full-team candidate with its learnable move types: what it hits is recomputed. */
export function refreshFullCandidate(
  candidate: FullTeamCandidate,
  relations: Record<string, TypeRelations>,
): FullTeamCandidate {
  const { defense, offense } = matchupsFor(candidate, relations);
  return {
    ...candidate,
    hits: POKEMON_TYPES.filter((type) => (offense[type] ?? 1) > 1),
    weakTo: POKEMON_TYPES.filter((type) => (defense[type] ?? 1) > 1),
    resists: POKEMON_TYPES.filter((type) => (defense[type] ?? 1) < 1),
  };
}
