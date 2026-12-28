import { describe, expect, it } from "vitest";
import {
  buildCompareAdvice,
  compareAdvicePrompt,
  compareFacts,
  parseCompareAdviceRequest,
  validateCompareAdvice,
} from "@/lib/ai/compare-advice";
import type { TeamPokemon } from "@/lib/ai/team-advice";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";
import type { IndexedPokemon } from "@/lib/pokedex/list/stats-index";

const relation = (
  name: string,
  doubleFrom: string[],
  halfFrom: string[],
  doubleTo: string[],
  noFrom: string[] = [],
): TypeRelations => ({
  name,
  damage_relations: {
    double_damage_from: doubleFrom.map((type) => ({ name: type })),
    half_damage_from: halfFrom.map((type) => ({ name: type })),
    no_damage_from: noFrom.map((type) => ({ name: type })),
    double_damage_to: doubleTo.map((type) => ({ name: type })),
    half_damage_to: [],
    no_damage_to: [],
  },
});

const relations: Record<string, TypeRelations> = {
  fire: relation("fire", ["water"], ["fire", "grass"], ["grass"]),
  water: relation("water", ["grass", "electric"], ["fire", "water"], ["fire"]),
  grass: relation("grass", ["fire"], ["water", "grass"], ["water"]),
};

const pokemon = (
  id: number,
  name: string,
  types: string[],
  speed = 80,
): TeamPokemon => ({
  id,
  name,
  types,
  stats: { total: 500, speed } as IndexedPokemon,
});

const charmander = pokemon(4, "charmander", ["fire"]);
const squirtle = pokemon(7, "squirtle", ["water"]);
const otherFire = pokemon(5, "charmeleon", ["fire"]);

describe("parseCompareAdviceRequest", () => {
  const valid = { a: 4, b: 7, language: "Dutch" };

  it("accepts two different Pokémon and a language", () => {
    expect(parseCompareAdviceRequest(valid)).toEqual(valid);
  });

  it("rejects the same Pokémon twice, bad ids and bad languages", () => {
    expect(parseCompareAdviceRequest({ ...valid, b: 4 })).toBeNull();
    expect(parseCompareAdviceRequest({ ...valid, a: 0 })).toBeNull();
    expect(parseCompareAdviceRequest({ ...valid, b: "7" })).toBeNull();
    expect(
      parseCompareAdviceRequest({ ...valid, language: "x; drop" }),
    ).toBeNull();
    expect(parseCompareAdviceRequest(null)).toBeNull();
  });
});

describe("compareFacts", () => {
  it("calls the winner from the type chart", () => {
    expect(compareFacts(squirtle, charmander, relations).winner).toBe("a");
    expect(compareFacts(charmander, squirtle, relations).winner).toBe("b");
  });

  it("does not call a winner on speed alone", () => {
    const fast = pokemon(5, "charmeleon", ["fire"], 100);
    expect(compareFacts(fast, charmander, relations).winner).toBe("even");
    expect(compareFacts(otherFire, charmander, relations).winner).toBe("even");
  });
});

describe("validateCompareAdvice", () => {
  const facts = compareFacts(squirtle, charmander, relations);

  it("keeps the computed winner and cleans up the texts", () => {
    const advice = validateCompareAdvice(
      {
        verdict: "  Squirtle wins.  ",
        points: ["One", "", 3, "Two", "Three", "Four", "Five"],
      },
      squirtle,
      charmander,
      facts,
    );
    expect(advice).toEqual({
      winner: "a",
      verdict: "Squirtle wins.",
      points: ["One", "Two", "Three", "Four"],
      a: { id: 7, name: "squirtle" },
      b: { id: 4, name: "charmander" },
    });
  });

  it("rejects an answer without a verdict", () => {
    for (const value of [null, "text", {}, { verdict: "  ", points: [] }]) {
      expect(
        validateCompareAdvice(value, squirtle, charmander, facts),
      ).toBeNull();
    }
  });
});

describe("buildCompareAdvice and the prompt", () => {
  const facts = compareFacts(squirtle, charmander, relations);

  it("falls back to the winner without text", () => {
    expect(buildCompareAdvice(squirtle, charmander, facts)).toMatchObject({
      winner: "a",
      verdict: "",
      points: [],
    });
  });

  it("names the winner and both duels", () => {
    const prompt = compareAdvicePrompt(
      { a: 7, b: 4, language: "Dutch" },
      squirtle,
      charmander,
      facts,
    );
    expect(prompt).toContain("Language: Dutch");
    expect(prompt).toContain("Winner according to the numbers: squirtle");
    expect(prompt).toContain("squirtle against charmander: hits with water x2");
  });
});
