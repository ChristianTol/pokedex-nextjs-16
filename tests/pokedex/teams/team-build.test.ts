import { describe, expect, it } from "vitest";
import {
  buildChangeFromAdvice,
  changeTeamBuild,
  parseTeamBuild,
  restoreChange,
  teamBuildStats,
} from "@/lib/pokedex/teams/team-build";

describe("AI build", () => {
  const advice = {
    nature: "timid" as const,
    evs: { "special-attack": 252, speed: 252, "special-defense": 6 },
    ability: "intimidate",
    item: "life-orb",
    moves: ["blizzard", "bounce"],
  };

  it("turns a proposal into fields and keeps the IVs and game", () => {
    const before = { ivs: { speed: 0 }, game: "scarlet-violet", item: "x" };
    const after = changeTeamBuild(before, buildChangeFromAdvice(advice));
    expect(after).toMatchObject({
      ...advice,
      ivs: { speed: 0 },
      game: "scarlet-violet",
    });
  });

  it("clears the item when the proposal has none", () => {
    const after = changeTeamBuild(
      { item: "leftovers" },
      buildChangeFromAdvice({ ...advice, item: null }),
    );
    expect(after?.item).toBeUndefined();
  });

  it("goes back to the build before, even to no build", () => {
    const previous = {
      nature: "adamant" as const,
      item: "leftovers",
      moves: ["a"],
    };
    const applied = changeTeamBuild(previous, buildChangeFromAdvice(advice));
    expect(changeTeamBuild(applied, restoreChange(previous))).toEqual(previous);
    const fromDefault = changeTeamBuild(
      undefined,
      buildChangeFromAdvice(advice),
    );
    expect(
      changeTeamBuild(fromDefault, restoreChange(undefined)),
    ).toBeUndefined();
  });
});

// Garchomp
const garchomp = [
  { name: "hp", value: 108 },
  { name: "attack", value: 130 },
  { name: "defense", value: 95 },
  { name: "special-attack", value: 80 },
  { name: "special-defense", value: 85 },
  { name: "speed", value: 102 },
];
const value = (stats: ReturnType<typeof teamBuildStats>, stat: string) =>
  stats.find((entry) => entry.stat === stat)?.value;

describe("teamBuildStats", () => {
  it("calculates a fully invested Garchomp at level 100", () => {
    const stats = teamBuildStats(garchomp, {
      nature: "adamant",
      evs: { hp: 4, attack: 252, speed: 252 },
    });
    expect(value(stats, "hp")).toBe(358);
    expect(value(stats, "attack")).toBe(394);
    expect(value(stats, "special-attack")).toBe(176);
    expect(value(stats, "speed")).toBe(303);
  });

  it("lists the stats in game order with the nature marked", () => {
    const stats = teamBuildStats(garchomp, { nature: "adamant" });
    expect(stats.map(({ stat }) => stat)).toEqual([
      "hp",
      "attack",
      "defense",
      "special-attack",
      "special-defense",
      "speed",
    ]);
    expect(stats.find((s) => s.stat === "attack")?.nature).toBe("up");
    expect(stats.find((s) => s.stat === "special-attack")?.nature).toBe("down");
    expect(stats.find((s) => s.stat === "speed")?.nature).toBeNull();
  });

  it("compares with the build without investment", () => {
    const [hp, attack] = teamBuildStats(garchomp, { evs: { attack: 252 } });
    expect(hp.value).toBe(hp.baseline);
    expect(attack.value - attack.baseline).toBe(63);
  });

  it("lowers a stat with fewer IVs and follows the level", () => {
    const full = teamBuildStats(garchomp, undefined);
    const low = teamBuildStats(garchomp, { ivs: { speed: 0 } });
    expect(value(low, "speed")).toBe((value(full, "speed") ?? 0) - 31);
    expect(value(teamBuildStats(garchomp, undefined, 50), "attack")).toBe(
      Math.floor((260 + 31) / 2) + 5,
    );
  });

  it("keeps a one-HP Pokémon at one", () => {
    expect(
      value(teamBuildStats([{ name: "hp", value: 1 }], { evs: { hp: 252 } }), "hp"),
    ).toBe(1);
  });
});

describe("team build", () => {
  it("drops a build that is the default", () => {
    expect(changeTeamBuild(undefined, { nature: "hardy" })).toBeUndefined();
  });

  it("round-trips through parsing", () => {
    const build = changeTeamBuild(undefined, {
      nature: "jolly",
      evs: { speed: 252 },
      moves: ["earthquake"],
    });
    expect(parseTeamBuild(JSON.parse(JSON.stringify(build)))).toEqual(build);
  });

  it("rejects more EVs than allowed", () => {
    expect(
      parseTeamBuild({ evs: { hp: 252, attack: 252, defense: 252 } }),
    ).toBeUndefined();
  });
});
