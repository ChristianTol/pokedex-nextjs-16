import { describe, expect, it } from "vitest";
import type { Matchups, TypeRelations } from "@/lib/pokedex/types/matchups";
import {
  attackTypesFor,
  coverageFromMoveTypes,
  withMoveCoverage,
} from "@/lib/pokedex/types/move-coverage";

const relations = (name: string, doubleTo: string[]): TypeRelations => ({
  name,
  damage_relations: {
    double_damage_from: [],
    half_damage_from: [],
    no_damage_from: [],
    double_damage_to: doubleTo.map((type) => ({ name: type })),
    half_damage_to: [],
    no_damage_to: [],
  },
});

const chart = {
  electric: relations("electric", ["water", "flying"]),
  ice: relations("ice", ["dragon", "flying", "grass", "ground"]),
};

describe("attackTypesFor", () => {
  const learnable = { physical: ["rock"], special: ["electric", "ice"] };

  it("counts only the class that fits the better attack stat", () => {
    expect(attackTypesFor(learnable, { attack: 130, "special-attack": 60 })).toEqual(
      ["rock"],
    );
    expect(attackTypesFor(learnable, { attack: 60, "special-attack": 130 })).toEqual(
      ["electric", "ice"],
    );
  });

  it("counts both classes for a mixed attacker", () => {
    expect(
      attackTypesFor(learnable, { attack: 100, "special-attack": 105 }).sort(),
    ).toEqual(["electric", "ice", "rock"]);
  });

  it("falls back to the other class when the better one has no moves", () => {
    expect(
      attackTypesFor(
        { physical: [], special: ["ice"] },
        { attack: 130, "special-attack": 60 },
      ),
    ).toEqual(["ice"]);
  });
});

describe("coverageFromMoveTypes and withMoveCoverage", () => {
  it("finds that an electric move hits flying for extra damage", () => {
    expect(coverageFromMoveTypes(["electric"], chart).sort()).toEqual([
      "flying",
      "water",
    ]);
  });

  it("raises the offense of types the moves hit, and keeps the rest", () => {
    const matchups: Matchups = {
      defense: {},
      offense: { flying: 1, water: 0.5, fire: 2 },
    };
    expect(
      withMoveCoverage(matchups, ["flying", "water"]).offense,
    ).toEqual({ flying: 2, water: 2, fire: 2 });
    expect(withMoveCoverage(matchups, [])).toBe(matchups);
  });
});
