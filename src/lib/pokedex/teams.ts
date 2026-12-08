import type { MatchupAdvice } from "@/lib/ai/matchup-advice";
import { MAX_TEAM_SIZE, parseTeam } from "./team";
import {
  changeTeamBuild,
  parseTeamBuild,
  type TeamBuild,
} from "./team-build";

/** A Pokémon in a team, with the build the user gave it in that team. */
export type TeamMember = {
  /** Species id. */
  id: number;
  /** The team's own build; absent is the default build. */
  build?: TeamBuild;
};

/** A matchup of a team against an opponent, kept with the team. */
export type TeamMatchup = {
  /** Species ids of the opponent. */
  opponents: number[];
  /** Name of the team the opponents were copied from, if any. */
  opponentName?: string;
  /** The AI analysis, once asked. */
  advice?: MatchupAdvice;
  /** Who was compared when the analysis was made; tells when it is outdated. */
  analysed?: { members: number[]; opponents: number[] };
};

export type SavedTeam = {
  id: string;
  name: string;
  members: TeamMember[];
  matchup?: TeamMatchup;
  updatedAt: number;
};

export type Teams = readonly SavedTeam[];

const FORMAT_VERSION = 1;
export const MAX_TEAM_NAME = 40;
export const MAX_TEAMS = 50;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

/** An id that is not in use yet. */
export function newTeamId(teams: Teams, random: () => number = Math.random) {
  let id: string;
  do {
    id = Math.floor(random() * 36 ** 8)
      .toString(36)
      .padStart(8, "0");
  } while (teams.some((team) => team.id === id));
  return id;
}

export const memberIds = (team: Pick<SavedTeam, "members">): number[] =>
  team.members.map((member) => member.id);

const cleanName = (name: string) => name.trim().slice(0, MAX_TEAM_NAME);

/** "Team 3": the first number that is not taken by a name yet. */
export function defaultTeamName(teams: Teams, base: string): string {
  const taken = new Set(teams.map((team) => team.name));
  for (let n = teams.length + 1; ; n++) {
    const name = `${base} ${n}`;
    if (!taken.has(name)) return name;
  }
}

export function createTeam(
  teams: Teams,
  name: string,
  members: readonly number[] = [],
  now: number = Date.now(),
): SavedTeam {
  return {
    id: newTeamId(teams),
    name: cleanName(name) || "Team",
    members: [...new Set(members)]
      .slice(0, MAX_TEAM_SIZE)
      .map((id) => ({ id })),
    updatedAt: now,
  };
}

/** Adds a team; no-op at the limit. */
export function withTeam(teams: Teams, team: SavedTeam): SavedTeam[] {
  return teams.length >= MAX_TEAMS ? [...teams] : [...teams, team];
}

export function withoutTeam(teams: Teams, id: string): SavedTeam[] {
  return teams.filter((team) => team.id !== id);
}

/** Changes one team and stamps it; no-op when it does not exist. */
export function updateTeam(
  teams: Teams,
  id: string,
  change: (team: SavedTeam) => SavedTeam,
  now: number = Date.now(),
): SavedTeam[] {
  return teams.map((team) =>
    team.id === id ? { ...change(team), id, updatedAt: now } : team,
  );
}

export function renamed(team: SavedTeam, name: string): SavedTeam {
  const next = cleanName(name);
  return next ? { ...team, name: next } : team;
}

/** A copy with its own id and without the matchup. */
export function duplicateTeam(
  teams: Teams,
  id: string,
  name: string,
  now: number = Date.now(),
): SavedTeam | null {
  const source = teams.find((team) => team.id === id);
  if (!source) return null;
  return {
    id: newTeamId(teams),
    name: cleanName(name) || source.name,
    members: structuredClone(source.members),
    updatedAt: now,
  };
}

// Membership: a team's members are changed in a way that keeps the builds.

export function withMember(team: SavedTeam, id: number): SavedTeam {
  if (
    team.members.some((member) => member.id === id) ||
    team.members.length >= MAX_TEAM_SIZE
  ) {
    return team;
  }
  return {
    ...team,
    members: [...team.members, { id }],
  };
}

export function withoutMember(team: SavedTeam, id: number): SavedTeam {
  return {
    ...team,
    members: team.members.filter((member) => member.id !== id),
  };
}

/** Swaps one member for another, keeping the slot; the new one starts without a build. */
export function replaceMember(
  team: SavedTeam,
  removeId: number,
  addId: number,
): SavedTeam {
  if (
    !team.members.some((member) => member.id === removeId) ||
    team.members.some((member) => member.id === addId)
  ) {
    return team;
  }
  return {
    ...team,
    members: team.members.map((member) =>
      member.id === removeId ? { id: addId } : member,
    ),
  };
}

/** Makes these species the team; members that stay keep their build. */
export function setMembers(
  team: SavedTeam,
  ids: readonly number[],
): SavedTeam {
  const kept = new Map(team.members.map((member) => [member.id, member]));
  const unique = [...new Set(ids)]
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, MAX_TEAM_SIZE);
  return {
    ...team,
    members: unique.map((id) => kept.get(id) ?? { id }),
  };
}

/**
 * Applies a change to the build of one member; a field set to `undefined`
 * is reset to its default.
 */
export function withMemberBuild(
  team: SavedTeam,
  id: number,
  change: TeamBuild,
): SavedTeam {
  return {
    ...team,
    members: team.members.map((member) => {
      if (member.id !== id) return member;
      const next = changeTeamBuild(member.build, change);
      const { build: _previous, ...rest } = member;
      void _previous;
      return next ? { ...rest, build: next } : rest;
    }),
  };
}

// Matchup

/** Sets the opponents; the analysis of other opponents no longer applies. */
export function withOpponents(
  team: SavedTeam,
  opponents: readonly number[],
  opponentName?: string,
): SavedTeam {
  const ids = [...new Set(opponents)].slice(0, MAX_TEAM_SIZE);
  if (ids.length === 0) {
    const { matchup: _matchup, ...rest } = team;
    void _matchup;
    return rest;
  }
  return {
    ...team,
    matchup: { opponents: ids, ...(opponentName ? { opponentName } : {}) },
  };
}

export function withMatchupAdvice(
  team: SavedTeam,
  advice: MatchupAdvice | null,
): SavedTeam {
  if (!team.matchup) return team;
  const { advice: _advice, analysed: _analysed, ...rest } = team.matchup;
  void _advice;
  void _analysed;
  return {
    ...team,
    matchup: advice
      ? {
          ...rest,
          advice,
          analysed: {
            members: memberIds(team),
            opponents: [...team.matchup.opponents],
          },
        }
      : rest,
  };
}

/** The analysis was made for another team or other opponents than now. */
export function matchupOutdated(team: SavedTeam): boolean {
  const analysed = team.matchup?.analysed;
  if (!team.matchup?.advice || !analysed) return false;
  const same = (a: readonly number[], b: readonly number[]) =>
    a.length === b.length && a.every((id) => b.includes(id));
  return (
    !same(analysed.members, memberIds(team)) ||
    !same(analysed.opponents, team.matchup.opponents)
  );
}

// Storing

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const speciesIds = (value: unknown): number[] =>
  Array.isArray(value)
    ? parseTeam(JSON.stringify(value))
    : [];

function parseMember(value: unknown): TeamMember | null {
  if (!isRecord(value)) return null;
  const { id, build } = value;
  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) return null;
  const parsed = build === undefined ? undefined : parseTeamBuild(build);
  return parsed ? { id, build: parsed } : { id };
}

function parseAdvice(value: unknown): MatchupAdvice | undefined {
  if (
    !isRecord(value) ||
    typeof value.verdict !== "string" ||
    !isRecord(value.lead) ||
    typeof value.lead.id !== "number" ||
    !Array.isArray(value.opponents) ||
    !value.opponents.every(
      (opponent) =>
        isRecord(opponent) &&
        typeof opponent.id === "number" &&
        Array.isArray(opponent.types) &&
        Array.isArray(opponent.duels) &&
        isRecord(opponent.best) &&
        typeof opponent.best.id === "number",
    ) ||
    !Array.isArray(value.unanswered) ||
    !Array.isArray(value.tips)
  ) {
    return undefined;
  }
  return value as unknown as MatchupAdvice;
}

function parseMatchup(value: unknown): TeamMatchup | undefined {
  if (!isRecord(value)) return undefined;
  const opponents = speciesIds(value.opponents);
  if (opponents.length === 0) return undefined;
  const matchup: TeamMatchup = { opponents };
  if (typeof value.opponentName === "string") {
    matchup.opponentName = cleanName(value.opponentName);
  }
  const advice = parseAdvice(value.advice);
  const analysed = value.analysed;
  if (
    advice &&
    isRecord(analysed) &&
    speciesIds(analysed.members).length > 0 &&
    speciesIds(analysed.opponents).length > 0
  ) {
    matchup.advice = advice;
    matchup.analysed = {
      members: speciesIds(analysed.members),
      opponents: speciesIds(analysed.opponents),
    };
  }
  return matchup;
}

function parseTeamEntry(value: unknown): SavedTeam | null {
  if (!isRecord(value)) return null;
  const { id, name, members, matchup, updatedAt } = value;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return null;
  if (typeof name !== "string" || !Array.isArray(members)) return null;
  const seen = new Set<number>();
  const parsedMembers: TeamMember[] = [];
  for (const entry of members) {
    const member = parseMember(entry);
    if (!member || seen.has(member.id)) continue;
    seen.add(member.id);
    parsedMembers.push(member);
  }
  const team: SavedTeam = {
    id,
    name: cleanName(name) || "Team",
    members: parsedMembers.slice(0, MAX_TEAM_SIZE),
    updatedAt:
      typeof updatedAt === "number" && Number.isFinite(updatedAt)
        ? updatedAt
        : 0,
  };
  const parsedMatchup = parseMatchup(matchup);
  return parsedMatchup ? { ...team, matchup: parsedMatchup } : team;
}

/** Reads teams from JSON; every malformed team is dropped on its own. */
export function parseTeams(raw: string | null): SavedTeam[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.v !== FORMAT_VERSION) return [];
    if (!Array.isArray(value.teams)) return [];
    const seen = new Set<string>();
    const teams: SavedTeam[] = [];
    for (const entry of value.teams) {
      const team = parseTeamEntry(entry);
      if (!team || seen.has(team.id)) continue;
      seen.add(team.id);
      teams.push(team);
    }
    return teams.slice(0, MAX_TEAMS);
  } catch {
    return [];
  }
}

export function serializeTeams(teams: Teams): string {
  return JSON.stringify({ v: FORMAT_VERSION, teams });
}

/** The single team of before there were several, as a team of its own. */
export function teamFromLegacy(
  raw: string | null,
  name: string,
  now: number = Date.now(),
): SavedTeam[] {
  const ids = parseTeam(raw);
  return ids.length > 0 ? [createTeam([], name, ids, now)] : [];
}

/**
 * The imported teams added to the existing ones. A team with an id that is
 * already in use gets a new one, so nothing is overwritten.
 */
export function mergeTeams(teams: Teams, imported: Teams): SavedTeam[] {
  const result = [...teams];
  for (const team of imported) {
    if (result.length >= MAX_TEAMS) break;
    result.push(
      result.some((existing) => existing.id === team.id)
        ? { ...team, id: newTeamId(result) }
        : team,
    );
  }
  return result;
}

/** Paths of the other pages; a team may not take their place in the URL. */
const RESERVED_SLUGS = new Set(["teams", "team", "compare", "types", "api"]);

const slugOf = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * The team's place in the URL: its name ("Team 1" is "team-1"). When the name
 * is empty, reserved or already taken by an earlier team, the id is added.
 */
export function teamSlug(teams: Teams, team: SavedTeam): string {
  const slug = slugOf(team.name);
  const taken = teams
    .slice(0, teams.findIndex((other) => other.id === team.id))
    .some((other) => slugOf(other.name) === slug);
  if (!slug) return team.id;
  return taken || RESERVED_SLUGS.has(slug) ? `${slug}-${team.id}` : slug;
}

/** The team at a URL segment; null when there is none. */
export function teamFromSlug(teams: Teams, slug: string): SavedTeam | null {
  return teams.find((team) => teamSlug(teams, team) === slug) ?? null;
}
