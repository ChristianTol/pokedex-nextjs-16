import { describe, expect, it } from "vitest";
import {
  previousBuildComparison,
  resetEverythingChange,
  suggestedAbilityName,
} from "@/lib/pokedex/builds/build-card";
import { suggestedBuildValues } from "@/lib/pokedex/builds/saved-builds";
import { trainingAdviceForKind } from "@/lib/pokedex/builds/training-builds";
import type { PokemonStat } from "@/lib/pokeapi/detail";

const stats: PokemonStat[] = [
  { name: "hp", value: 80 },
  { name: "attack", value: 120 },
  { name: "defense", value: 80 },
  { name: "special-attack", value: 70 },
  { name: "special-defense", value: 80 },
  { name: "speed", value: 100 },
];

describe("suggestedAbilityName", () => {
  it("prefers the first ability that is not hidden", () => {
    expect(
      suggestedAbilityName([
        { name: "hidden-one", hidden: true },
        { name: "plain", hidden: false },
      ]),
    ).toBe("plain");
  });

  it("falls back to the first ability, or null without abilities", () => {
    expect(suggestedAbilityName([{ name: "only", hidden: true }])).toBe("only");
    expect(suggestedAbilityName([])).toBeNull();
  });
});

describe("resetEverythingChange", () => {
  it("clears every field, and the name only of a default build", () => {
    expect(resetEverythingChange(false)).not.toHaveProperty("name");
    expect(resetEverythingChange(true)).toHaveProperty("name", undefined);
    expect(Object.keys(resetEverythingChange(false)).sort()).toEqual(
      ["ability", "evs", "item", "ivs", "level", "moves", "nature"].sort(),
    );
  });
});

describe("previousBuildComparison", () => {
  const recommended = trainingAdviceForKind("offensive", stats, "scarlet-violet");
  if (!recommended) throw new Error("no advice");

  it("is null without a suggestion", () => {
    expect(
      previousBuildComparison({
        previous: undefined,
        suggested: suggestedBuildValues(recommended),
        recommended: null,
        baseStats: stats,
        level: 50,
      }),
    ).toBeNull();
  });

  it("gives the advice and stats of the build as it was", () => {
    const result = previousBuildComparison({
      previous: { nature: "timid" },
      suggested: suggestedBuildValues(recommended),
      recommended,
      baseStats: stats,
      level: 50,
    });
    expect(result?.advice.nature).toBe("timid");
    expect(typeof result?.stats.speed).toBe("number");
  });
});
