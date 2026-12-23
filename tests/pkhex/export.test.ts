import { describe, expect, it } from "vitest";
import type { EvolutionMethod, EvolutionNode, PokemonDetail } from "@/lib/pokeapi/detail/types";
import { evolutionRequirement } from "@/lib/pkhex/evolution";
import { exportPokemon, parseExportBody, type ExportBody } from "@/lib/pkhex/export";

const method = (overrides: Partial<EvolutionMethod>): EvolutionMethod => ({
  game: null,
  isDefault: true,
  trigger: "level-up",
  ...overrides,
});
const node = (id: number, methods: EvolutionMethod[], evolvesTo: EvolutionNode[] = []): EvolutionNode => ({
  id,
  name: `species-${id}`,
  names: {},
  methods,
  evolvesTo,
});

// Charmander (4) → Charmeleon (5, level 16) → Charizard (6, level 36)
const charmander = node(4, [], [node(5, [method({ level: 16 })], [node(6, [method({ level: 36 })])])]);
// Pichu (172) → Pikachu (25, happiness) → Raichu (26, thunder stone)
const pichu = node(172, [], [node(25, [method({ happiness: 160 })], [node(26, [method({ trigger: "use-item" })])])]);
// Abra (63) → Kadabra (64, level 16) → Alakazam (65, trade)
const abra = node(63, [], [node(64, [method({ level: 16 })], [node(65, [method({ trigger: "trade" })])])]);

describe("what an egg needs to become a species", () => {
  it("is level 1 for the species it hatches as", () => {
    expect(evolutionRequirement(charmander, 4, 4, "sword-shield")).toEqual({ minLevel: 1 });
  });

  it("follows the level of every step", () => {
    expect(evolutionRequirement(charmander, 4, 5, "sword-shield")).toEqual({ minLevel: 16 });
    expect(evolutionRequirement(charmander, 4, 6, "sword-shield")).toEqual({ minLevel: 36 });
  });

  it("takes at least a level per step when no level is asked for", () => {
    expect(evolutionRequirement(pichu, 172, 25, "sword-shield")).toEqual({ minLevel: 2 });
    expect(evolutionRequirement(pichu, 172, 26, "sword-shield")).toEqual({ minLevel: 3 });
  });

  it("refuses an evolution that needs a trade", () => {
    expect(evolutionRequirement(abra, 63, 64, "sword-shield")).toEqual({ minLevel: 16 });
    expect(evolutionRequirement(abra, 63, 65, "sword-shield")).toEqual({ blocked: "trade" });
  });

  it("uses another way when there is one", () => {
    const both = [
      method({ trigger: "trade", game: "sword-shield" }),
      method({ trigger: "use-item", game: "sword-shield" }),
    ];
    const tree = node(1, [], [node(2, both)]);
    expect(evolutionRequirement(tree, 1, 2, "sword-shield")).toEqual({ minLevel: 2 });
  });

  it("refuses regional, Union Circle and counter evolutions", () => {
    // Perrserker (863) from a Meowth (52) that is not the Galarian one.
    const regional = node(52, [], [node(863, [method({ requiredForm: "meowth-galar", level: 28 })])]);
    expect(evolutionRequirement(regional, 52, 863, null)).toEqual({ blocked: "special" });
    const union = node(1, [], [node(2, [method({ multiplayer: true })])]);
    expect(evolutionRequirement(union, 1, 2, null)).toEqual({ blocked: "special" });
    // Annihilape (979) needs a counter in the file.
    const rage = node(56, [], [node(979, [method({ level: 35 })])]);
    expect(evolutionRequirement(rage, 56, 979, "scarlet-violet")).toEqual({ blocked: "special" });
  });

  it("says so when the hatch species is not in the line", () => {
    expect(evolutionRequirement(charmander, 25, 6, null)).toEqual({ blocked: "unreachable" });
    expect(evolutionRequirement(charmander, 4, 99, null)).toEqual({ blocked: "unreachable" });
  });
});

describe("reading the request", () => {
  const body = {
    speciesId: 25,
    formId: 25,
    game: "scarlet-violet",
    level: 50,
    nature: "timid",
    evs: { speed: 252 },
    ivs: {},
    ability: null,
    moves: ["thunderbolt"],
  };

  it("accepts what the page sends", () => {
    expect(parseExportBody(body)).toMatchObject({ speciesId: 25, moves: ["thunderbolt"] });
    expect(parseExportBody({ ...body, trainer: { ot: "Ash", tid: 1, sid: 2 } })?.trainer).toEqual({ ot: "Ash", tid: 1, sid: 2 });
  });

  it("refuses everything else", () => {
    for (const broken of [
      null,
      "x",
      { ...body, speciesId: 0 },
      { ...body, game: "Scarlet Violet" },
      { ...body, level: 50.5 },
      { ...body, moves: ["a", "b", "c", "d", "e"] },
      { ...body, moves: [1] },
      { ...body, evs: { luck: 5 } },
      { ...body, evs: { speed: "252" } },
      { ...body, ability: 5 },
      { ...body, trainer: { tid: "1" } },
      { ...body, trainer: "Ash" },
    ]) {
      expect(parseExportBody(broken), JSON.stringify(broken)).toBeNull();
    }
  });
});

describe("exporting a build", () => {
  const environment = { random: (() => { let n = 5; return () => (n = (Math.imul(n, 1103515245) + 12345) >>> 0); })(), now: new Date("2026-12-20T12:00:00Z") };

  function detail(overrides: Partial<PokemonDetail> = {}): PokemonDetail {
    return {
      id: 4,
      pokemonId: 4,
      name: "charmander",
      forms: [{ id: 4, name: "charmander", isDefault: true }],
      abilities: [{ name: "blaze" }, { name: "solar-power" }],
      evolution: charmander,
      ...overrides,
    } as unknown as PokemonDetail;
  }
  const sources = (d: PokemonDetail) => ({ detail: async () => d, movePp: async () => 25 });
  const body = (overrides: Partial<ExportBody> = {}): ExportBody => ({
    speciesId: 4,
    formId: 4,
    game: "sword-shield",
    level: 50,
    nature: "timid",
    evs: {},
    ivs: {},
    ability: "blaze",
    moves: ["ember"],
    ...overrides,
  });
  const codes = async (b: ExportBody, d = detail()) => {
    const result = await exportPokemon(b, environment, sources(d));
    return result.ok ? [] : result.issues.map((issue) => issue.code);
  };

  it("makes a file", async () => {
    const result = await exportPokemon(body(), environment, sources(detail()));
    expect(result.ok && result.file.fileName).toBe("004 - Charmander.pk8");
  });

  it("uses an expansion's main game", async () => {
    expect(await codes(body({ game: "the-crown-tundra" }))).toEqual([]);
    expect(await codes(body({ game: "the-teal-mask", speciesId: 4, formId: 4 }))).toEqual([]);
  });

  it("refuses games it has no files for", async () => {
    expect(await codes(body({ game: "legends-arceus" }))).toEqual(["game-unsupported"]);
    expect(await codes(body({ game: "red-blue" }))).toEqual(["game-unsupported"]);
  });

  it("refuses forms that only exist in battle", async () => {
    const mega = detail({ id: 6, pokemonId: 10_034, name: "charizard-mega-x", forms: [{ id: 6, name: "charizard", isDefault: true }, { id: 10_034, name: "charizard-mega-x", isDefault: false }] });
    expect(await codes(body({ speciesId: 6, formId: 10_034 }), mega)).toEqual(["form-battle-only"]);
  });

  it("refuses an ability that is not the Pokémon's, or a move it cannot have", async () => {
    expect(await codes(body({ ability: "static" }))).toEqual(["ability-not-available"]);
    expect(await codes(body({ moves: ["hyper-beam"] }))).toEqual(["move-not-learnable"]);
    expect(await codes(body({ moves: ["not-a-move"] }))).toEqual(["move-unknown"]);
  });

  it("knows the level an evolution takes", async () => {
    const charizard = detail({ id: 6, pokemonId: 6, name: "charizard", forms: [{ id: 6, name: "charizard", isDefault: true }] });
    expect(await codes(body({ speciesId: 6, formId: 6, level: 35, moves: ["ember"] }), charizard)).toEqual(["level-too-low"]);
    expect(await codes(body({ speciesId: 6, formId: 6, level: 36, moves: ["ember"] }), charizard)).toEqual([]);
  });

  it("says so when PokéAPI cannot be reached", async () => {
    const result = await exportPokemon(body(), environment, {
      detail: async () => {
        throw new Error("down");
      },
      movePp: async () => 5,
    });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues).toEqual([{ code: "unavailable" }]);
  });
});
