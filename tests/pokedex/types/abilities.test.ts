import { describe, expect, it } from "vitest";
import {
  applyDefenseAbility,
  bestDefenseAbility,
  withDefenseAbility,
} from "@/lib/pokedex/types/abilities";

describe("applyDefenseAbility", () => {
  it("makes Levitate immune to ground and leaves the rest", () => {
    expect(applyDefenseAbility({ ground: 2, fire: 1 }, "levitate")).toEqual({
      ground: 0,
      fire: 1,
    });
  });

  it("halves what Thick Fat resists on top of the types", () => {
    expect(
      applyDefenseAbility({ fire: 2, ice: 1 }, "thick-fat"),
    ).toEqual({ fire: 1, ice: 0.5 });
  });

  it("ignores abilities without a defensive effect", () => {
    const defense = { ground: 2 };
    expect(applyDefenseAbility(defense, "intimidate")).toBe(defense);
    expect(applyDefenseAbility(defense, null)).toBe(defense);
  });
});

describe("bestDefenseAbility", () => {
  it("picks the ability that removes the most damage", () => {
    // Weak to ground and fire: Levitate (2 -> 0) beats Heatproof (2 -> 1).
    expect(
      bestDefenseAbility({ ground: 2, fire: 2 }, ["heatproof", "levitate"]),
    ).toBe("levitate");
  });

  it("is null when no ability helps", () => {
    expect(bestDefenseAbility({ ground: 2 }, ["intimidate"])).toBeNull();
    // Already immune: nothing to gain.
    expect(bestDefenseAbility({ ground: 0 }, ["levitate"])).toBeNull();
  });
});

describe("withDefenseAbility", () => {
  it("keeps the offense and returns the same object without an effect", () => {
    const matchups = { defense: { ground: 2 }, offense: { fire: 2 } };
    expect(withDefenseAbility(matchups, "levitate")).toEqual({
      defense: { ground: 0 },
      offense: { fire: 2 },
    });
    expect(withDefenseAbility(matchups, null)).toBe(matchups);
  });
});
