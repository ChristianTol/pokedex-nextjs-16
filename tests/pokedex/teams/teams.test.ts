import { describe, expect, it } from "vitest";
import type { MatchupAdvice } from "@/lib/ai/matchup-advice";
import {
  MAX_TEAMS,
  createTeam,
  defaultTeamName,
  duplicateTeam,
  matchupOutdated,
  memberIds,
  mergeTeams,
  parseTeams,
  renamed,
  replaceMember,
  serializeTeams,
  setMembers,
  teamFromLegacy,
  updateTeam,
  withMatchupAdvice,
  withMember,
  withMemberBuild,
  withOpponents,
  withTeam,
  withoutMember,
  withoutTeam,
  type SavedTeam,
} from "@/lib/pokedex/teams/teams";

const advice: MatchupAdvice = {
  verdict: "ok",
  lead: { id: 25, name: "Pikachu" },
  opponents: [
    {
      id: 6,
      name: "Charizard",
      types: ["fire", "flying"],
      best: { id: 25, name: "Pikachu" },
      reason: "",
      duels: [],
    },
  ],
  unanswered: [],
  tips: [],
};

const team = (members: number[] = [25, 6]): SavedTeam =>
  createTeam([], "Test", members, 1);

describe("creating teams", () => {
  it("makes a team with unique ids and at most six members", () => {
    const made = createTeam([], "  Mine  ", [1, 1, 2, 3, 4, 5, 6, 7], 5);
    expect(made.name).toBe("Mine");
    expect(memberIds(made)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(made.updatedAt).toBe(5);
  });

  it("gives a team without name a fallback", () => {
    expect(createTeam([], "   ").name).toBe("Team");
  });

  it("never reuses an id", () => {
    const first = team();
    const second = createTeam([first], "B", [], 2);
    expect(second.id).not.toBe(first.id);
  });

  it("picks the next free default name", () => {
    expect(defaultTeamName([], "Team")).toBe("Team 1");
    const one = { ...team(), name: "Team 2" };
    expect(defaultTeamName([one], "Team")).toBe("Team 3");
  });

  it("stops at the maximum number of teams", () => {
    let teams: SavedTeam[] = [];
    for (let i = 0; i < MAX_TEAMS + 3; i++) {
      teams = withTeam(teams, createTeam(teams, `T${i}`));
    }
    expect(teams).toHaveLength(MAX_TEAMS);
  });

  it("removes and renames", () => {
    const a = team();
    expect(withoutTeam([a], a.id)).toEqual([]);
    expect(renamed(a, " New ").name).toBe("New");
    expect(renamed(a, "  ").name).toBe("Test");
  });

  it("updates only the chosen team and stamps it", () => {
    const a = team();
    const b = createTeam([a], "B");
    const result = updateTeam([a, b], a.id, (t) => renamed(t, "X"), 99);
    expect(result[0]).toMatchObject({ name: "X", updatedAt: 99, id: a.id });
    expect(result[1]).toBe(b);
  });

  it("duplicates with a new id, same members, no matchup", () => {
    const a = withOpponents(team(), [1]);
    const copy = duplicateTeam([a], a.id, "Copy", 3);
    expect(copy?.id).not.toBe(a.id);
    expect(copy?.name).toBe("Copy");
    expect(copy?.members).toEqual(a.members);
    expect(copy?.matchup).toBeUndefined();
    expect(duplicateTeam([a], "nope", "x")).toBeNull();
  });
});

describe("members", () => {
  it("adds once and stops at six", () => {
    let t = team([]);
    t = withMember(t, 1);
    t = withMember(t, 1);
    expect(memberIds(t)).toEqual([1]);
    for (let id = 2; id <= 9; id++) t = withMember(t, id);
    expect(memberIds(t)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("removes a member", () => {
    expect(memberIds(withoutMember(team(), 25))).toEqual([6]);
  });

  it("replaces keeping the slot, without the old build", () => {
    const t = withMemberBuild(team(), 25, { item: "choice-band" });
    const swapped = replaceMember(t, 25, 150);
    expect(memberIds(swapped)).toEqual([150, 6]);
    expect(swapped.members[0].build).toBeUndefined();
    expect(replaceMember(t, 25, 6)).toBe(t);
    expect(replaceMember(t, 99, 1)).toBe(t);
  });

  it("sets members and keeps the builds of those that stay", () => {
    const t = withMemberBuild(team(), 25, { item: "leftovers" });
    const next = setMembers(t, [6, 25, 3, 3]);
    expect(memberIds(next)).toEqual([6, 25, 3]);
    expect(next.members[1].build).toEqual({ item: "leftovers" });
  });

});

describe("member builds", () => {
  it("stores a change and resets a field", () => {
    let t = withMemberBuild(team(), 25, { item: "life-orb" });
    expect(t.members[0].build).toEqual({ item: "life-orb" });
    t = withMemberBuild(t, 25, { ability: "static" });
    expect(t.members[0].build).toEqual({
      item: "life-orb",
      ability: "static",
    });
    t = withMemberBuild(t, 25, { item: undefined, ability: undefined });
    expect(t.members[0].build).toBeUndefined();
  });

  it("does not store what equals the default", () => {
    const t = withMemberBuild(team(), 25, {
      nature: "hardy",
      ivs: { hp: 31, attack: 31 },
      evs: { hp: 0 },
    });
    expect(t.members[0].build).toBeUndefined();
  });

  it("keeps a full build apart per member", () => {
    const build = {
      nature: "adamant" as const,
      evs: { attack: 252, speed: 252 },
      ivs: { speed: 0 },
      ability: "static",
      item: "light-ball",
      moves: ["thunderbolt"],
      game: "scarlet-violet",
    };
    const t = withMemberBuild(team(), 25, build);
    expect(t.members[0].build).toEqual(build);
    expect(t.members[1].build).toBeUndefined();
  });

  it("leaves other members alone", () => {
    const t = withMemberBuild(team(), 25, { item: "x" });
    expect(t.members[1].build).toBeUndefined();
  });
});

describe("matchup", () => {
  it("sets the opponents and clears them with none", () => {
    const t = withOpponents(team(), [6, 6, 9], "Gary");
    expect(t.matchup).toEqual({ opponents: [6, 9], opponentName: "Gary" });
    expect(withOpponents(t, []).matchup).toBeUndefined();
  });

  it("new opponents drop the old analysis", () => {
    let t = withOpponents(team(), [6]);
    t = withMatchupAdvice(t, advice);
    expect(t.matchup?.advice).toBe(advice);
    t = withOpponents(t, [9]);
    expect(t.matchup?.advice).toBeUndefined();
  });

  it("has nowhere to keep advice without opponents", () => {
    const t = team();
    expect(withMatchupAdvice(t, advice)).toBe(t);
  });

  it("knows when the analysis is outdated", () => {
    let t = withMatchupAdvice(withOpponents(team(), [6]), advice);
    expect(matchupOutdated(t)).toBe(false);
    t = withMember(t, 1);
    expect(matchupOutdated(t)).toBe(true);
    expect(matchupOutdated(withOpponents(team(), [6]))).toBe(false);
  });

  it("clears the advice when asked", () => {
    const t = withMatchupAdvice(
      withMatchupAdvice(withOpponents(team(), [6]), advice),
      null,
    );
    expect(t.matchup).toEqual({ opponents: [6] });
  });
});

describe("storing", () => {
  it("round-trips teams with builds and a matchup", () => {
    let t = withMemberBuild(team(), 25, { item: "leftovers" });
    t = withMatchupAdvice(withOpponents(t, [6], "Gary"), advice);
    const parsed = parseTeams(serializeTeams([t]));
    expect(parsed).toEqual([t]);
  });

  it("returns nothing for bad input", () => {
    expect(parseTeams(null)).toEqual([]);
    expect(parseTeams("not json")).toEqual([]);
    expect(parseTeams(JSON.stringify({ v: 2, teams: [] }))).toEqual([]);
    expect(parseTeams(JSON.stringify([1, 2]))).toEqual([]);
  });

  it("drops a broken team without losing the others", () => {
    const good = team();
    const raw = JSON.stringify({
      v: 1,
      teams: [{ id: "!!", name: "x", members: [] }, 5, good],
    });
    expect(parseTeams(raw)).toEqual([good]);
  });

  it("drops duplicate ids, duplicate members and broken builds", () => {
    const raw = JSON.stringify({
      v: 1,
      teams: [
        {
          id: "a",
          name: "A",
          members: [
            { id: 1, build: { nature: "nope" } },
            { id: 1 },
            { id: -2 },
            { id: 3, build: { item: "leftovers", evs: { attack: 300 } } },
            { id: 4, build: { moves: ["a", "b", "c", "d", "e"] } },
          ],
        },
        { id: "a", name: "Again", members: [] },
      ],
    });
    const [only, ...rest] = parseTeams(raw);
    expect(rest).toEqual([]);
    expect(only.members).toEqual([{ id: 1 }, { id: 3 }, { id: 4 }]);
  });

  it("drops an analysis without a usable shape", () => {
    const raw = JSON.stringify({
      v: 1,
      teams: [
        {
          id: "a",
          name: "A",
          members: [{ id: 1 }],
          matchup: {
            opponents: [2],
            advice: { verdict: 1 },
            analysed: { members: [1], opponents: [2] },
          },
        },
      ],
    });
    expect(parseTeams(raw)[0].matchup).toEqual({ opponents: [2] });
  });

  it("turns the old single team into a team", () => {
    const [legacy] = teamFromLegacy("[25,6,25]", "Team 1", 7);
    expect(legacy.name).toBe("Team 1");
    expect(memberIds(legacy)).toEqual([25, 6]);
    expect(teamFromLegacy(null, "Team 1")).toEqual([]);
    expect(teamFromLegacy("[]", "Team 1")).toEqual([]);
  });

  it("merges imported teams, renewing ids that clash", () => {
    const a = team();
    const merged = mergeTeams([a], [a, { ...team([1]), id: "other" }]);
    expect(merged).toHaveLength(3);
    expect(new Set(merged.map((t) => t.id)).size).toBe(3);
    expect(merged[0]).toBe(a);
  });
});
