import { describe, expect, it } from "vitest";
import {
  makeBuildKey,
  parseSavedBuilds,
  serializeSavedBuilds,
  resolveBuild,
  withBuildChange,
  withoutBuild,
  type BuildValues,
} from "@/lib/pokedex/saved-builds";

const ivs = {
  hp: 31,
  attack: 31,
  defense: 31,
  speed: 31,
  "special-defense": 31,
  "special-attack": 31,
};
const evs = {
  hp: 0,
  attack: 0,
  defense: 0,
  speed: 252,
  "special-defense": 4,
  "special-attack": 252,
};
const timid: BuildValues = { nature: "timid", evs, ivs };

describe("makeBuildKey", () => {
  it("combines form, game and build kind", () => {
    expect(makeBuildKey(25, "scarlet-violet", "offensive")).toBe(
      "25:scarlet-violet:offensive",
    );
  });

  it("has a key for no selected game", () => {
    expect(makeBuildKey(25, null, "defensive")).toBe("25:no-game:defensive");
  });
});

describe("parseSavedBuilds", () => {
  it("round-trips serialized builds", () => {
    const builds = { "25:sword-shield:offensive": timid };
    expect(parseSavedBuilds(serializeSavedBuilds(builds))).toEqual(builds);
  });

  it("returns nothing for missing or broken input", () => {
    expect(parseSavedBuilds(null)).toEqual({});
    expect(parseSavedBuilds("not json")).toEqual({});
    expect(parseSavedBuilds("[]")).toEqual({});
  });

  it("ignores an unknown format version", () => {
    const raw = JSON.stringify({ v: 99, builds: { "25:x:offensive": timid } });
    expect(parseSavedBuilds(raw)).toEqual({});
  });

  it("drops only the invalid builds", () => {
    const raw = JSON.stringify({
      v: 1,
      builds: {
        "25:sword-shield:offensive": timid,
        "25:sword-shield:defensive": { ...timid, nature: "grumpy" },
        "26:sword-shield:offensive": { ...timid, evs: { ...evs, hp: 253 } },
        "27:sword-shield:offensive": { ...timid, ivs: { ...ivs, hp: 32 } },
        "28:sword-shield:offensive": {
          ...timid,
          evs: { ...evs, hp: 252, attack: 252 },
        },
        "bad-key": timid,
      },
    });
    expect(Object.keys(parseSavedBuilds(raw))).toEqual([
      "25:sword-shield:offensive",
    ]);
  });
});

describe("saved moves", () => {
  const parse = (moves: unknown) =>
    parseSavedBuilds(
      JSON.stringify({ v: 1, builds: { "25:x:offensive": { ...timid, moves } } }),
    )["25:x:offensive"];

  it("keeps up to four unique move slugs", () => {
    expect(parse(["thunderbolt", "volt-switch"])?.moves).toEqual([
      "thunderbolt",
      "volt-switch",
    ]);
    expect(parse([])?.moves).toEqual([]);
  });

  it("drops a build with too many, duplicate or malformed moves", () => {
    expect(parse(["a", "b", "c", "d", "e"])).toBeUndefined();
    expect(parse(["surf", "surf"])).toBeUndefined();
    expect(parse(["Surf!"])).toBeUndefined();
    expect(parse("surf")).toBeUndefined();
  });

  it("accepts a build with only moves", () => {
    expect(parse(["surf"])).toEqual({ ...timid, moves: ["surf"] });
  });
});

describe("withBuildChange", () => {
  const key = "25:sword-shield:offensive";

  it("stores only the changed field", () => {
    expect(withBuildChange({}, key, { nature: "modest" }, timid)).toEqual({
      [key]: { nature: "modest" },
    });
  });

  it("drops a field that equals the suggestion and the empty entry", () => {
    const builds = { [key]: { nature: "modest" as const } };
    expect(withBuildChange(builds, key, { nature: "timid" }, timid)).toEqual({});
  });

  it("keeps the other fields when one is reset", () => {
    const builds = {
      [key]: { nature: "modest" as const, moves: ["thunderbolt"] },
    };
    expect(
      withBuildChange(builds, key, { nature: undefined }, timid),
    ).toEqual({ [key]: { moves: ["thunderbolt"] } });
  });

  it("stores moves without copying the suggested build", () => {
    expect(
      withBuildChange({}, key, { moves: ["thunderbolt"] }, timid),
    ).toEqual({ [key]: { moves: ["thunderbolt"] } });
  });

  it("removes the entry when the moves are reset", () => {
    const builds = { [key]: { moves: ["thunderbolt"] } };
    expect(withBuildChange(builds, key, { moves: undefined }, timid)).toEqual({});
  });

  it("keeps other builds", () => {
    const other = { "6:sword-shield:defensive": { nature: "bold" as const } };
    expect(withBuildChange(other, key, { nature: "modest" }, timid)).toEqual({
      ...other,
      [key]: { nature: "modest" },
    });
  });
});

describe("resolveBuild", () => {
  it("follows the suggestion for fields that are not saved", () => {
    expect(resolveBuild(undefined, timid)).toEqual({ ...timid, moves: undefined });
    expect(resolveBuild({ nature: "modest", moves: ["surf"] }, timid)).toEqual({
      ...timid,
      nature: "modest",
      moves: ["surf"],
    });
  });
});

describe("withoutBuild", () => {
  it("returns the same object when there is nothing to remove", () => {
    const builds = { "25:sword-shield:offensive": { nature: "modest" as const } };
    expect(withoutBuild(builds, "6:sword-shield:offensive")).toBe(builds);
  });

  it("removes the entry", () => {
    const builds = { "25:sword-shield:offensive": { nature: "modest" as const } };
    expect(withoutBuild(builds, "25:sword-shield:offensive")).toEqual({});
  });
});
