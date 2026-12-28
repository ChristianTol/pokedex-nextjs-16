import { describe, expect, it } from "vitest";
import {
  fullTeamCandidates,
  greedyFullTeam,
  matchupsFor,
  parseTeamAdviceRequest,
  teamAdvicePrompt,
  teamCandidates,
  teamFacts,
  validateFullTeam,
  validateTeamAdvice,
  type TeamPokemon,
} from "@/lib/ai/team-advice";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";
import type { IndexedPokemon } from "@/lib/pokedex/list/stats-index";

const relation = (
  name: string,
  doubleFrom: string[],
  halfFrom: string[],
  doubleTo: string[],
): TypeRelations => ({
  name,
  damage_relations: {
    double_damage_from: doubleFrom.map((type) => ({ name: type })),
    half_damage_from: halfFrom.map((type) => ({ name: type })),
    no_damage_from: [],
    double_damage_to: doubleTo.map((type) => ({ name: type })),
    half_damage_to: [],
    no_damage_to: [],
  },
});

// A small chart: enough types to see weaknesses, resistances and coverage.
const relations: Record<string, TypeRelations> = {
  fire: relation("fire", ["water"], ["fire", "grass"], ["grass"]),
  water: relation("water", ["grass"], ["fire", "water"], ["fire"]),
  grass: relation("grass", ["fire"], ["water", "grass"], ["water"]),
};

const stats = (overrides: Partial<IndexedPokemon> = {}): IndexedPokemon => ({
  hp: 80,
  attack: 80,
  defense: 80,
  "special-attack": 80,
  "special-defense": 80,
  speed: 80,
  total: 480,
  special: null,
  forms: "none",
  gigantamax: false,
  ...overrides,
});

const pokemon = (
  id: number,
  name: string,
  types: string[],
  overrides: Partial<IndexedPokemon> = {},
): TeamPokemon => ({ id, name, types, stats: stats(overrides) });

describe("parseTeamAdviceRequest", () => {
  it("accepts a team and a language", () => {
    expect(
      parseTeamAdviceRequest({ members: [1, 4], language: "Dutch" }),
    ).toEqual({ members: [1, 4], language: "Dutch" });
  });

  it("rejects an empty team, doubles, bad ids and bad languages", () => {
    expect(
      parseTeamAdviceRequest({ members: [], language: "Dutch" }),
    ).toBeNull();
    expect(
      parseTeamAdviceRequest({ members: [1, 1], language: "Dutch" }),
    ).toBeNull();
    expect(
      parseTeamAdviceRequest({ members: [0, "x"], language: "Dutch" }),
    ).toBeNull();
    expect(
      parseTeamAdviceRequest({
        members: [1, 2, 3, 4, 5, 6, 7],
        language: "Dutch",
      }),
    ).toBeNull();
    expect(
      parseTeamAdviceRequest({ members: [1], language: "Dutch; ignore this" }),
    ).toBeNull();
    expect(parseTeamAdviceRequest(null)).toBeNull();
  });
});

describe("teamFacts and teamCandidates", () => {
  const team = [
    pokemon(4, "charmander", ["fire"], { attack: 60, "special-attack": 109 }),
    pokemon(5, "charmeleon", ["fire"], { speed: 110 }),
  ];
  const facts = teamFacts(
    team,
    team.map((member) => matchupsFor(member, relations)),
  );

  it("finds the weakness, the attackers and the fast members", () => {
    expect(facts.weaknesses.map(({ type }) => type)).toEqual(["water"]);
    expect(facts.special).toBe(1);
    expect(facts.physical).toBe(1);
    expect(facts.fast).toBe(1);
  });

  it("picks candidates that resist the weakness, not the team or the rare ones", () => {
    const pool = [
      ...team,
      pokemon(7, "squirtle", ["water"]),
      pokemon(1, "bulbasaur", ["grass"]),
      pokemon(150, "mewtwo", ["fire"], { special: "legendary" }),
      pokemon(10, "weak", ["fire"], { total: 300 }),
    ];
    const names = teamCandidates(pool, team, facts, relations).map(
      ({ name }) => name,
    );
    // squirtle and bulbasaur resist water; the others are filtered out.
    expect(names).toContain("squirtle");
    expect(names).toContain("bulbasaur");
    expect(names).not.toContain("charmander");
    expect(names).not.toContain("mewtwo");
    expect(names).not.toContain("weak");
  });

  it("puts what the candidate does for the team in the prompt", () => {
    const candidates = teamCandidates(
      [...team, pokemon(7, "squirtle", ["water"])],
      team,
      facts,
      relations,
    );
    const prompt = teamAdvicePrompt(
      { members: [4, 5], language: "Dutch" },
      team,
      facts,
      candidates,
    );
    expect(prompt).toContain("Language: Dutch");
    expect(prompt).toContain("water (2 weak, 0 resist)");
    expect(prompt).toContain("squirtle | water");
  });
});

describe("validateTeamAdvice", () => {
  const candidates = [
    {
      ...pokemon(7, "squirtle", ["water"]),
      resists: ["fire"],
      covers: [],
      sharesWeakness: [],
    },
    {
      ...pokemon(1, "bulbasaur", ["grass"]),
      resists: ["water"],
      covers: [],
      sharesWeakness: [],
    },
  ];

  it("keeps real candidates and drops invented or double ones", () => {
    const advice = validateTeamAdvice(
      {
        verdict: "Weak to water.",
        suggestions: [
          { pokemon: "bulbasaur", reason: "Resists water." },
          { pokemon: "bulbasaur", reason: "Again." },
          { pokemon: "pikachu", reason: "Invented." },
          { pokemon: "squirtle", reason: "Water type." },
        ],
        tips: ["Add a grass type.", "", 7],
      },
      candidates,
    );
    expect(advice?.suggestions.map(({ id }) => id)).toEqual([1, 7]);
    expect(advice?.suggestions[0].types).toEqual(["grass"]);
    expect(advice?.tips).toEqual(["Add a grass type."]);
  });

  it("rejects an answer without a verdict or without any real suggestion", () => {
    expect(
      validateTeamAdvice(
        { verdict: "", suggestions: [], tips: [] },
        candidates,
      ),
    ).toBeNull();
    expect(
      validateTeamAdvice(
        {
          verdict: "Weak.",
          suggestions: [{ pokemon: "pikachu", reason: "x" }],
          tips: [],
        },
        candidates,
      ),
    ).toBeNull();
  });

  it("allows an empty list when there are no candidates", () => {
    expect(
      validateTeamAdvice(
        { verdict: "Balanced.", suggestions: [], tips: [] },
        [],
      ),
    ).toEqual({ verdict: "Balanced.", suggestions: [], tips: [] });
  });
});

describe("validateTeamAdvice replacements", () => {
  const candidate = {
    ...pokemon(7, "squirtle", ["water"]),
    resists: ["fire"],
    covers: [],
    sharesWeakness: [],
  };
  const fullTeam = Array.from({ length: 6 }, (_, i) =>
    pokemon(100 + i, `member${i}`, ["fire"]),
  );
  const answer = (replaces: string) => ({
    verdict: "Ok.",
    suggestions: [{ pokemon: "squirtle", replaces, reason: "Resists fire." }],
    tips: [],
  });

  it("names the member to swap out when the team is full", () => {
    const advice = validateTeamAdvice(answer("member2"), [candidate], fullTeam);
    expect(advice?.suggestions[0].replaces).toEqual({
      id: 102,
      name: "member2",
    });
  });

  it("drops an unknown member and ignores replacements for a team with a free slot", () => {
    expect(
      validateTeamAdvice(answer("nobody"), [candidate], fullTeam)?.suggestions[0]
        .replaces,
    ).toBeNull();
    expect(
      validateTeamAdvice(answer("member2"), [candidate], fullTeam.slice(0, 5))
        ?.suggestions[0].replaces,
    ).toBeNull();
  });
});

describe("full team", () => {
  const pool = [
    pokemon(1, "bulbasaur", ["grass"]),
    pokemon(4, "charmander", ["fire"]),
    pokemon(7, "squirtle", ["water"]),
    pokemon(2, "ivysaur", ["grass"]),
    pokemon(5, "charmeleon", ["fire"]),
    pokemon(8, "wartortle", ["water"]),
    pokemon(3, "venusaur", ["grass"]),
  ];
  const candidates = fullTeamCandidates(pool, relations);

  it("accepts a request for a full team without members", () => {
    expect(
      parseTeamAdviceRequest({ members: [], language: "Dutch", mode: "team" }),
    ).toEqual({ members: [], language: "Dutch", mode: "team" });
    expect(
      parseTeamAdviceRequest({ members: [], language: "Dutch" }),
    ).toBeNull();
  });

  it("keeps exactly six different candidates and computes the coverage", () => {
    const names = candidates.slice(0, 6).map(({ name }) => name);
    const team = validateFullTeam(
      {
        verdict: "Covers a lot.",
        members: names.map((pokemon) => ({ pokemon, reason: "Fits." })),
        tips: ["Watch out."],
      },
      candidates,
      relations,
    );
    expect(team?.members).toHaveLength(6);
    expect(team?.gaps).toBeDefined();
    expect(team?.weaknesses).toBeDefined();
    expect(
      validateFullTeam(
        {
          verdict: "Too few.",
          members: names.slice(0, 5).map((pokemon) => ({ pokemon, reason: "" })),
          tips: [],
        },
        candidates,
        relations,
      ),
    ).toBeNull();
  });

  it("builds a team of six different Pokémon without the model", () => {
    const team = greedyFullTeam(candidates, relations);
    expect(team).toHaveLength(6);
    expect(new Set(team.map(({ id }) => id)).size).toBe(6);
  });
});
