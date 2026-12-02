import { describe, expect, it } from "vitest";
import {
  makeBuildKey,
  mergeBuilds,
  parseSavedBuilds,
  serializeSavedBuilds,
  resolveBuild,
  withBuildChange,
  withoutBuild,
  ALL_BUILD_GAMES,
  buildsOfSpecies,
  resolveBuildGame,
  gamesWithBuilds,
  parseBuildKey,
  speciesWithBuilds,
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
    expect(makeBuildKey(25, 25, "scarlet-violet", "offensive")).toBe(
      "25:25:scarlet-violet:offensive",
    );
  });

  it("keeps the species apart from the form", () => {
    expect(makeBuildKey(26, 10100, "sword-shield", "defensive")).toBe(
      "26:10100:sword-shield:defensive",
    );
  });
});

describe("parseSavedBuilds", () => {
  it("round-trips serialized builds", () => {
    const builds = { "25:25:sword-shield:offensive": timid };
    expect(parseSavedBuilds(serializeSavedBuilds(builds))).toEqual(builds);
  });

  it("returns nothing for missing or broken input", () => {
    expect(parseSavedBuilds(null)).toEqual({});
    expect(parseSavedBuilds("not json")).toEqual({});
    expect(parseSavedBuilds("[]")).toEqual({});
  });

  it("ignores an unknown format version", () => {
    const raw = JSON.stringify({ v: 99, builds: { "25:25:x:offensive": timid } });
    expect(parseSavedBuilds(raw)).toEqual({});
  });

  it("drops only the invalid builds", () => {
    const raw = JSON.stringify({
      v: 1,
      builds: {
        "25:25:sword-shield:offensive": timid,
        "25:25:sword-shield:defensive": { ...timid, nature: "grumpy" },
        "26:26:sword-shield:offensive": { ...timid, evs: { ...evs, hp: 253 } },
        "27:27:sword-shield:offensive": { ...timid, ivs: { ...ivs, hp: 32 } },
        "28:28:sword-shield:offensive": {
          ...timid,
          evs: { ...evs, hp: 252, attack: 252 },
        },
        "bad-key": timid,
      },
    });
    expect(Object.keys(parseSavedBuilds(raw))).toEqual([
      "25:25:sword-shield:offensive",
    ]);
  });
});

describe("saved moves", () => {
  const parse = (moves: unknown) =>
    parseSavedBuilds(
      JSON.stringify({ v: 1, builds: { "25:25:x:offensive": { ...timid, moves } } }),
    )["25:25:x:offensive"];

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
  const key = "25:25:sword-shield:offensive";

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
    const other = { "6:6:sword-shield:defensive": { nature: "bold" as const } };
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
    const builds = { "25:25:sword-shield:offensive": { nature: "modest" as const } };
    expect(withoutBuild(builds, "6:6:sword-shield:offensive")).toBe(builds);
  });

  it("removes the entry", () => {
    const builds = { "25:25:sword-shield:offensive": { nature: "modest" as const } };
    expect(withoutBuild(builds, "25:25:sword-shield:offensive")).toEqual({});
  });
});

describe("parseBuildKey", () => {
  it("reads species, form, game and kind", () => {
    expect(parseBuildKey("26:10100:sword-shield:defensive")).toEqual({
      speciesId: 26,
      formId: 10100,
      game: "sword-shield",
      kind: "defensive",
    });
  });

  it("rejects malformed keys", () => {
    expect(parseBuildKey("25:sword-shield:offensive")).toBeNull();
    expect(parseBuildKey("25:25:sword-shield:balanced")).toBeNull();
    expect(parseBuildKey("a:25:sword-shield:offensive")).toBeNull();
    expect(parseBuildKey("25:25:sword-shield:offensive:x")).toBeNull();
  });
});

describe("builds saved with the old key", () => {
  const parseKeys = (keys: string[]) =>
    Object.keys(
      parseSavedBuilds(
        JSON.stringify({
          v: 1,
          builds: Object.fromEntries(keys.map((key) => [key, { nature: "timid" }])),
        }),
      ),
    );

  it("upgrades a key of a species form", () => {
    expect(parseKeys(["25:sword-shield:offensive"])).toEqual([
      "25:25:sword-shield:offensive",
    ]);
  });

  it("drops a key of an alternative form, whose species is unknown", () => {
    expect(parseKeys(["10100:sword-shield:offensive"])).toEqual([]);
  });
});

describe("build list helpers", () => {
  const builds = {
    "25:25:sword-shield:offensive": { nature: "modest" as const },
    "25:25:sword-shield:defensive": { nature: "bold" as const },
    "26:10100:sword-shield:defensive": { moves: ["surf"] },
    "25:25:scarlet-violet:offensive": { nature: "jolly" as const },
  };

  it("lists the games with a build, newest first", () => {
    expect(gamesWithBuilds(builds)).toEqual(["scarlet-violet", "sword-shield"]);
    expect(gamesWithBuilds({})).toEqual([]);
  });

  it("starts on all games, and keeps a chosen game that has a build", () => {
    const games = ["scarlet-violet", "sword-shield"];
    expect(resolveBuildGame(null, games)).toBe(ALL_BUILD_GAMES);
    expect(resolveBuildGame("sword-shield", games)).toBe("sword-shield");
    expect(resolveBuildGame("legends-arceus", games)).toBe(ALL_BUILD_GAMES);
    expect(resolveBuildGame("sword-shield", [])).toBe(ALL_BUILD_GAMES);
  });

  it("finds the species with a build in a game", () => {
    expect(speciesWithBuilds(builds, "sword-shield")).toEqual(new Set([25, 26]));
    expect(speciesWithBuilds(builds, "scarlet-violet")).toEqual(new Set([25]));
    expect(speciesWithBuilds(builds, null)).toEqual(new Set());
  });

  it("groups the builds of a species by form", () => {
    expect(buildsOfSpecies(builds, 25, "sword-shield")).toEqual([
      {
        formId: 25,
        game: "sword-shield",
        offensive: { nature: "modest" },
        defensive: { nature: "bold" },
      },
    ]);
    expect(buildsOfSpecies(builds, 26, "sword-shield")).toEqual([
      { formId: 10100, game: "sword-shield", defensive: { moves: ["surf"] } },
    ]);
    expect(buildsOfSpecies(builds, 25, "legends-arceus")).toEqual([]);
  });

  it("covers every game for the all choice", () => {
    expect(speciesWithBuilds(builds, ALL_BUILD_GAMES)).toEqual(
      new Set([25, 26]),
    );
    expect(
      buildsOfSpecies(builds, 25, ALL_BUILD_GAMES).map((item) => item.game),
    ).toEqual(["scarlet-violet", "sword-shield"]);
  });
});

describe("mergeBuilds", () => {
  it("adds imported builds and lets them win per key", () => {
    const a = makeBuildKey(25, 25, "scarlet-violet", "offensive");
    const b = makeBuildKey(6, 6, "scarlet-violet", "defensive");
    const merged = mergeBuilds(
      { [a]: { nature: "adamant" }, [b]: { nature: "bold" } },
      { [a]: { nature: "jolly" } },
    );
    expect(merged).toEqual({ [a]: { nature: "jolly" }, [b]: { nature: "bold" } });
  });

  it("round-trips through the exported file", () => {
    const key = makeBuildKey(25, 25, "scarlet-violet", "offensive");
    const builds = { [key]: { nature: "jolly" as const, moves: ["thunderbolt"] } };
    expect(parseSavedBuilds(serializeSavedBuilds(builds))).toEqual(builds);
  });
});

describe("saved item", () => {
  const key = makeBuildKey(25, 25, "scarlet-violet", "offensive");

  it("round-trips the held item", () => {
    const builds = { [key]: { item: "choice-specs" } };
    expect(parseSavedBuilds(serializeSavedBuilds(builds))).toEqual(builds);
  });

  it("drops a build with a malformed item", () => {
    const raw = JSON.stringify({ v: 1, builds: { [key]: { item: "Choice Specs!" } } });
    expect(parseSavedBuilds(raw)).toEqual({});
  });
});
