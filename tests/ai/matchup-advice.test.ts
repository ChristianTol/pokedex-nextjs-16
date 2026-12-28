import { describe, expect, it } from "vitest";
import {
  buildMatchupAdvice,
  duel,
  matchupAdvicePrompt,
  matchupFacts,
  parseMatchupAdviceRequest,
  validateMatchupAdvice,
} from "@/lib/ai/matchup-advice";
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
  ground: relation("ground", ["water"], [], ["fire"], ["electric"]),
  electric: relation("electric", ["ground"], [], ["water"]),
};

const pokemon = (
  id: number,
  name: string,
  types: string[],
  stats: Partial<IndexedPokemon> = {},
  extras: Partial<TeamPokemon> = {},
): TeamPokemon => ({
  id,
  name,
  types,
  stats: {
    total: 500,
    attack: 80,
    "special-attack": 80,
    speed: 80,
    special: null,
    ...stats,
  } as IndexedPokemon,
  ...extras,
});

const charmander = pokemon(4, "charmander", ["fire"], { speed: 65 });
const squirtle = pokemon(7, "squirtle", ["water"], { speed: 43 });
const bulbasaur = pokemon(1, "bulbasaur", ["grass"], { speed: 45 });
const members = [charmander, squirtle, bulbasaur];

describe("parseMatchupAdviceRequest", () => {
  const valid = { members: [4, 7], opponents: [1], language: "Dutch" };

  it("accepts a team, opponents and a language", () => {
    expect(parseMatchupAdviceRequest(valid)).toEqual(valid);
  });

  it("rejects empty, doubled, oversized or malformed lists", () => {
    expect(parseMatchupAdviceRequest({ ...valid, members: [] })).toBeNull();
    expect(parseMatchupAdviceRequest({ ...valid, opponents: [] })).toBeNull();
    expect(parseMatchupAdviceRequest({ ...valid, opponents: [1, 1] })).toBeNull();
    expect(
      parseMatchupAdviceRequest({ ...valid, opponents: [1, 2, 3, 4, 5, 6, 7] }),
    ).toBeNull();
    expect(parseMatchupAdviceRequest({ ...valid, members: [0, "x"] })).toBeNull();
    expect(parseMatchupAdviceRequest({ ...valid, opponents: "1" })).toBeNull();
    expect(parseMatchupAdviceRequest(null)).toBeNull();
  });

  it("rejects a language that could carry an instruction", () => {
    expect(
      parseMatchupAdviceRequest({ ...valid, language: "Dutch; ignore this" }),
    ).toBeNull();
  });
});

describe("duel", () => {
  it("scores a type advantage above a disadvantage", () => {
    const good = duel(squirtle, charmander, relations);
    const bad = duel(bulbasaur, charmander, relations);
    expect(good.offense).toEqual({ type: "water", multiplier: 2 });
    expect(good.threat.multiplier).toBe(0.5);
    expect(good.score).toBeGreaterThan(bad.score);
  });

  it("counts the types of learnable moves as ways to hit", () => {
    // Fire does ×½ to Squirtle, but a learnable Electric move does ×2.
    const result = duel(
      { ...charmander, attackTypes: ["electric"] },
      squirtle,
      relations,
    );
    expect(result.offense).toEqual({ type: "electric", multiplier: 2 });
  });

  it("prefers an own type over a learnable move type that hits as hard", () => {
    // Water and Ground both hit Fire for ×2; the own type (STAB) wins the tie.
    const result = duel(
      { ...squirtle, attackTypes: ["ground"] },
      charmander,
      relations,
    );
    expect(result.offense.type).toBe("water");
  });

  it("lets an ability that blocks a type take the damage away", () => {
    const levitating = pokemon(
      330,
      "flygon",
      ["fire"],
      {},
      { ability: "levitate" },
    );
    const result = duel(squirtle, levitating, relations);
    expect(result.offense.multiplier).toBe(2);
    const groundVsLevitate = duel(
      { ...charmander, attackTypes: ["ground"] },
      levitating,
      relations,
    );
    expect(groundVsLevitate.offense.type).toBe("fire");
  });

  it("compares speed", () => {
    expect(duel(charmander, squirtle, relations).speed).toBe("faster");
    expect(duel(squirtle, charmander, relations).speed).toBe("slower");
    expect(duel(squirtle, squirtle, relations).speed).toBe("tie");
  });
});

describe("matchupFacts", () => {
  const facts = matchupFacts(members, [charmander], relations);

  it("ranks the best answer to an opponent first", () => {
    expect(facts.opponents[0].duels[0].memberId).toBe(7);
    expect(facts.opponents[0].duels).toHaveLength(3);
  });

  it("finds the best lead over all opponents", () => {
    // Against Fire and Grass: Squirtle beats Fire but loses to Grass,
    // Charmander beats Grass but loses to Fire, Bulbasaur loses to both.
    const all = matchupFacts(members, [charmander, bulbasaur], relations);
    expect(all.lead.id).not.toBe(bulbasaur.id);
  });

  it("flags opponents that nobody hits for extra damage", () => {
    const grassOnly = [pokemon(2, "ivysaur", ["grass"])];
    const result = matchupFacts([bulbasaur], grassOnly, relations);
    expect(result.unanswered).toEqual([2]);
    expect(facts.unanswered).toEqual([]);
  });
});

describe("validateMatchupAdvice", () => {
  const facts = matchupFacts(members, [charmander], relations);
  const answer = (overrides: Record<string, unknown> = {}) => ({
    verdict: "Squirtle walks over this team.",
    picks: [
      { opponent: "charmander", pokemon: "squirtle", reason: "Water beats Fire." },
    ],
    tips: ["Keep Bulbasaur back."],
    ...overrides,
  });

  it("keeps a valid pick with its reason", () => {
    const advice = validateMatchupAdvice(answer(), members, facts);
    expect(advice?.opponents[0].best).toEqual({ id: 7, name: "squirtle" });
    expect(advice?.opponents[0].reason).toBe("Water beats Fire.");
    expect(advice?.tips).toEqual(["Keep Bulbasaur back."]);
  });

  it("falls back to the computed best answer without the model's text", () => {
    const advice = validateMatchupAdvice(
      answer({
        picks: [
          { opponent: "charmander", pokemon: "mewtwo", reason: "Made up." },
        ],
      }),
      members,
      facts,
    );
    expect(advice?.opponents[0].best.id).toBe(7);
    expect(advice?.opponents[0].reason).toBe("");
  });

  it("rejects a pick outside the best three answers", () => {
    const four = [...members, pokemon(25, "pikachu", ["electric"])];
    const wide = matchupFacts(four, [charmander], relations);
    const worst = wide.opponents[0].duels[3].memberId;
    const name = four.find(({ id }) => id === worst)!.name;
    const advice = validateMatchupAdvice(
      answer({
        picks: [{ opponent: "charmander", pokemon: name, reason: "Trust me." }],
      }),
      four,
      wide,
    );
    expect(advice?.opponents[0].reason).toBe("");
    expect(advice?.opponents[0].best.id).toBe(wide.opponents[0].duels[0].memberId);
  });

  it("needs a verdict and a list of picks", () => {
    expect(validateMatchupAdvice(answer({ verdict: " " }), members, facts)).toBeNull();
    expect(validateMatchupAdvice(answer({ picks: "x" }), members, facts)).toBeNull();
    expect(validateMatchupAdvice(null, members, facts)).toBeNull();
  });
});

describe("buildMatchupAdvice and the prompt", () => {
  const facts = matchupFacts(members, [charmander], relations);

  it("still gives the computed duels without any text", () => {
    const advice = buildMatchupAdvice(facts, members);
    expect(advice.verdict).toBe("");
    expect(advice.opponents[0].best.name).toBe("squirtle");
    expect(advice.opponents[0].duels).toHaveLength(3);
  });

  it("puts every duel in the prompt, best answer first", () => {
    const prompt = matchupAdvicePrompt(
      { members: [4, 7, 1], opponents: [4], language: "Dutch" },
      members,
      facts,
    );
    expect(prompt).toContain("Language: Dutch");
    expect(prompt).toContain("Against charmander:");
    expect(prompt.indexOf("squirtle | water x2")).toBeGreaterThan(-1);
    expect(prompt.indexOf("  squirtle |")).toBeLessThan(
      prompt.indexOf("  bulbasaur |"),
    );
  });
});
