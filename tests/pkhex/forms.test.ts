import { describe, expect, it } from "vitest";
import type { EvolutionMethod, EvolutionNode, PokemonDetail } from "@/lib/pokeapi/detail/types";
import { evolutionRequirement } from "@/lib/pkhex/evolution";
import { exportPokemon, type ExportBody } from "@/lib/pkhex/export";
import { formNameOf, formNumberOf } from "@/lib/pkhex/forms";
import { giftsOf, speciesData, staticsOf } from "@/lib/pkhex/data";
import { Xoroshiro128Plus } from "@/lib/pkhex/lumiose";
import { seedGivesEncounter } from "@/lib/pkhex/raid";

const environment = {
  random: (() => {
    let n = 99;
    return () => (n = (Math.imul(n, 1103515245) + 12345) >>> 0);
  })(),
  now: new Date("2026-12-20T12:00:00Z"),
};

const method = (overrides: Partial<EvolutionMethod>): EvolutionMethod => ({
  game: null,
  isDefault: true,
  trigger: "level-up",
  ...overrides,
});
const node = (id: number, name: string, methods: EvolutionMethod[], evolvesTo: EvolutionNode[] = []): EvolutionNode => ({
  id,
  name,
  names: {},
  methods,
  evolvesTo,
});

function detail(id: number, name: string, abilities: string[], evolution: EvolutionNode, isDefault = false): PokemonDetail {
  return {
    id,
    pokemonId: 10_000 + id,
    name,
    forms: [{ id: 10_000 + id, name, isDefault }],
    abilities: abilities.map((ability) => ({ name: ability })),
    evolution,
  } as unknown as PokemonDetail;
}

const body = (overrides: Partial<ExportBody>): ExportBody => ({
  speciesId: 77,
  formId: 10_077,
  game: "sword-shield",
  level: 50,
  nature: "jolly",
  evs: {},
  ivs: {},
  ability: null,
  moves: [],
  trainer: { ot: "Ash", tid: 123_456, sid: 1234 },
  ...overrides,
});

async function make(b: ExportBody, d: PokemonDetail) {
  return exportPokemon(b, environment, { detail: async () => d, movePp: async () => 8 });
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

// Ponyta (77) → Rapidash (78, level 40); the Galarian ones are marked with their forms.
const ponytaLine = node(77, "ponyta", [], [
  node(78, "rapidash", [
    method({ level: 40 }),
    method({ level: 40, requiredForm: "ponyta-galar", evolvedForm: "rapidash-galar" }),
  ]),
]);
// Meowth (52) → Perrserker (863, level 28, from the Galarian Meowth only).
const meowthLine = node(52, "meowth", [], [
  node(53, "persian", [method({ level: 28 })]),
  node(863, "perrserker", [method({ level: 28, requiredForm: "meowth-galar" })]),
]);
// Darumaka (554) → Darmanitan (555): level 35, or with an Ice Stone as the Galarian forms.
const darumakaLine = node(554, "darumaka", [], [
  node(555, "darmanitan-standard", [
    method({ level: 35 }),
    method({ trigger: "use-item", requiredForm: "darumaka-galar", evolvedForm: "darmanitan-galar-standard" }),
  ]),
]);

describe("the names of the forms", () => {
  it("know the number the game gives a form", () => {
    expect(formNumberOf("meowth-alola", 52)).toBe(1);
    expect(formNumberOf("meowth-galar", 52)).toBe(2);
    expect(formNumberOf("moltres-galar", 146)).toBe(1);
    expect(formNumberOf("tauros-paldea-aqua-breed", 128)).toBe(3);
    expect(formNumberOf("pikachu-gmax", 25)).toBeNull();
    // A name belongs to one species.
    expect(formNumberOf("meowth-galar", 53)).toBeNull();
    expect(formNameOf(52, 2)).toBe("meowth-galar");
  });

  it("have a personal entry of their own in the game they are in", () => {
    // Galarian Ponyta is a Psychic Pokémon.
    expect(speciesData("swsh", 77, 1)?.types[0]).toBe(speciesData("swsh", 77, 1)?.types[1]);
    expect(speciesData("swsh", 77, 1)?.types).not.toEqual(speciesData("swsh", 77)?.types);
    expect(speciesData("swsh", 77, 1)?.regional).toBe(true);
    expect(speciesData("swsh", 146, 1)?.regional).toBe(false);
    // Obstagoon is the normal form but hatches as a Galarian Zigzagoon.
    expect(speciesData("swsh", 862)?.hatchForm).toBe(1);
    // Hisui is not in Sword/Shield.
    expect(speciesData("swsh", 58, 1)).toBeNull();
    expect(speciesData("sv", 58, 1)?.regional).toBe(true);
  });
});

describe("what an egg needs to become a form", () => {
  it("follows the way of the form", () => {
    expect(evolutionRequirement(ponytaLine, 77, 78, "sword-shield", 1, { hatchForm: 1, targetForm: 1 })).toEqual({ minLevel: 40 });
    expect(evolutionRequirement(meowthLine, 52, 863, "sword-shield", 1, { hatchForm: 2, targetForm: 0 })).toEqual({ minLevel: 28 });
    // The Ice Stone is the way of Galarian Darumaka, so no level is asked for.
    expect(evolutionRequirement(darumakaLine, 554, 555, "sword-shield", 1, { hatchForm: 1, targetForm: 2 })).toEqual({ minLevel: 2 });
    expect(evolutionRequirement(darumakaLine, 554, 555, "sword-shield", 1)).toEqual({ minLevel: 35 });
  });

  it("refuses a way that is for another form", () => {
    // Perrserker only comes from the Galarian Meowth.
    expect(evolutionRequirement(meowthLine, 52, 863, "sword-shield", 1, { hatchForm: 0, targetForm: 0 })).toEqual({ blocked: "special" });
    // A normal Rapidash does not come from a Galarian Ponyta.
    expect(evolutionRequirement(ponytaLine, 77, 78, "sword-shield", 1, { hatchForm: 1, targetForm: 0 })).toEqual({ blocked: "special" });
  });
});

describe("a file of a form that hatches", () => {
  it("is made for a Galarian Ponyta with the form in the file", async () => {
    const result = await make(body({}), detail(77, "ponyta-galar", ["run-away", "flash-fire", "flame-body"], ponytaLine));
    if (!result.ok) throw new Error(JSON.stringify(result));
    const v = view(result.file.bytes);
    expect(v.getUint16(0x08, true)).toBe(77);
    expect(result.file.bytes[0x24]).toBe(1);
    expect(v.getUint16(0x120, true)).toBe(60_002); // an egg location
  });

  it("is made for a Galarian Rapidash only from level 40", async () => {
    const d = detail(78, "rapidash-galar", ["run-away", "pastel-veil", "anticipation"], ponytaLine);
    const low = await make(body({ speciesId: 78, formId: 10_078, level: 39 }), d);
    expect(low).toEqual({ ok: false, issues: [{ code: "level-too-low", detail: 40 }] });
    const ok = await make(body({ speciesId: 78, formId: 10_078, level: 40 }), d);
    expect(ok.ok).toBe(true);
  });

  it("is made for the normal Perrserker as the egg of a Galarian Meowth", async () => {
    const result = await make(body({ speciesId: 863, formId: 10_863, level: 28 }), detail(863, "perrserker", ["battle-armor", "tough-claws", "steely-spirit"], meowthLine, true));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.file.bytes[0x24]).toBe(0);
  });

  it("is refused for a form that is not a regional form, as it cannot be bred", async () => {
    const result = await make(
      body({ speciesId: 157, formId: 10_157, game: "scarlet-violet", level: 50 }),
      detail(157, "typhlosion-hisui", ["blaze", "blaze", "frisk"], node(155, "cyndaquil", [], [node(156, "quilava", [method({ level: 14 })], [node(157, "typhlosion", [method({ level: 36 })])])])),
    );
    expect(result.ok).toBe(false);
  });

  it("is refused for a form we do not know", async () => {
    const result = await make(body({ speciesId: 25, formId: 10_080 }), detail(25, "pikachu-gmax", ["static"], node(25, "pikachu", [])));
    expect(result).toEqual({ ok: false, issues: [{ code: "form-unsupported" }] });
  });
});

describe("a form that is a shiny Mystery Gift", () => {
  it("has the gift of the Galarian Moltres", () => {
    expect(giftsOf("swsh", 146, 1)).toHaveLength(2);
    expect(giftsOf("swsh", 146, 0)).toHaveLength(0);
  });

  it("is made for the shiny Galarian Moltres with the nature of the build", async () => {
    const result = await make(
      body({ speciesId: 146, formId: 10_146, level: 70, nature: "timid", shiny: true }),
      detail(146, "moltres-galar", ["berserk", "berserk", "berserk"], node(146, "moltres", [])),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    const v = view(result.file.bytes);
    expect(result.file.bytes[0x24]).toBe(1);
    expect(result.file.bytes[0x20]).toBe(10); // Timid
    const ivs = v.getUint32(0x8c, true);
    const perfect = [0, 1, 2, 3, 4, 5].filter((i) => ((ivs >>> (5 * i)) & 31) === 31).length;
    expect(perfect).toBeGreaterThanOrEqual(3);
    const pid = v.getUint32(0x1c, true);
    expect(((pid >>> 16) ^ (pid & 0xffff) ^ v.getUint16(0x0c, true) ^ v.getUint16(0x0e, true)) & 0xffff).toBeLessThan(2);
  });
});

describe("an encounter in the overworld of Sword/Shield", () => {
  it("is known for the Galarian birds, Cobalion and Ditto", () => {
    expect(staticsOf("swsh", 146, 1).map((e) => [e.overworld, e.level, e.location])).toEqual([[true, 70, 164]]);
    expect(staticsOf("swsh", 638).map((e) => e.overworld)).toEqual([true]);
    expect(staticsOf("swsh", 132).map((e) => e.level)).toEqual([50]);
    // The scripted ones come from no seed.
    expect(staticsOf("swsh", 888).map((e) => e.overworld)).toEqual([undefined]);
  });

  it("is made from a seed: the EC, PID, IVs and size of the file are what the seed gives", async () => {
    const result = await make(
      body({ speciesId: 146, formId: 10_146, level: 70, nature: "timid", ivs: { hp: 12, attack: 7, defense: 19, speed: 3, "special-attack": 25, "special-defense": 30 } }),
      detail(146, "moltres-galar", ["berserk", "berserk", "berserk"], node(146, "moltres", [])),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    const bytes = result.file.bytes;
    const v = view(bytes);
    expect(bytes[0x24]).toBe(1);
    expect(v.getUint16(0x122, true)).toBe(164);
    // The seed follows from the EC, the way PKHeX finds it.
    const ec = v.getUint32(0x00, true);
    const seed = (ec - 0x229d6a5b) >>> 0;
    const rng = new Xoroshiro128Plus(0, seed);
    expect(rng.nextInt(0xffffffff)).toBe(ec);
    expect(rng.nextInt(0xffffffff)).toBe(v.getUint32(0x1c, true));
    const drawn = [-1, -1, -1, -1, -1, -1];
    for (let i = 0; i < 3; i++) {
      let index: number;
      do index = rng.nextInt(6);
      while (drawn[index] !== -1);
      drawn[index] = 31;
    }
    for (let i = 0; i < 6; i++) if (drawn[i] === -1) drawn[i] = rng.nextInt(32);
    const bits = v.getUint32(0x8c, true);
    const stored = [0, 1, 2, 3, 4, 5].map((i) => (bits >>> (5 * i)) & 31); // HP, Atk, Def, Spe, SpA, SpD
    expect(stored).toEqual([drawn[0], drawn[1], drawn[2], drawn[5], drawn[3], drawn[4]]);
    expect(bytes[0x50]).toBe(rng.nextInt(0x81) + rng.nextInt(0x80));
    expect(bytes[0x51]).toBe(rng.nextInt(0x81) + rng.nextInt(0x80));
    // At least three are perfect; the rest follow the build as far as the seed allows (the Attack of 0 may not be there).
    expect(stored.filter((iv) => iv === 31).length).toBeGreaterThanOrEqual(3);
  });

  it("is made for Cobalion and for Ditto", async () => {
    const cobalion = await make(body({ speciesId: 638, formId: 10_638, level: 70, nature: "jolly" }), detail(638, "cobalion", ["justified", "justified", "justified"], node(638, "cobalion", []), true));
    expect(cobalion.ok).toBe(true);
    const ditto = await make(body({ speciesId: 132, formId: 10_132, level: 50, nature: "jolly" }), detail(132, "ditto", ["limber", "limber", "imposter"], node(132, "ditto", []), true));
    expect(ditto.ok).toBe(true);
  });
});

describe("a Pokémon whose line needs a trade but that is met in the overworld", () => {
  const gastly = node(92, "gastly", [], [node(93, "haunter", [method({ level: 25 })], [node(94, "gengar", [method({ trigger: "trade" })])])]);
  const elekid = node(239, "elekid", [], [node(125, "electabuzz", [method({ level: 30 })], [node(466, "electivire", [method({ trigger: "trade" })])])]);

  it("is made as Gengar near the Giant's Cap, not as an egg", async () => {
    const result = await make(body({ speciesId: 94, formId: 10_094, level: 60, nature: "timid" }), detail(94, "gengar", ["cursed-body", "cursed-body", "cursed-body"], gastly, true));
    if (!result.ok) throw new Error(JSON.stringify(result));
    const v = view(result.file.bytes);
    expect(v.getUint16(0x122, true)).toBe(152);
    expect(v.getUint16(0x120, true)).toBe(0);
    expect(result.notes?.map((n) => n.code)).toContain("static");
  });

  it("is made as Electivire in the Giant's Bed", async () => {
    const result = await make(body({ speciesId: 466, formId: 10_466, level: 65, nature: "jolly" }), detail(466, "electivire", ["motor-drive", "motor-drive", "vital-spirit"], elekid, true));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(view(result.file.bytes).getUint16(0x122, true)).toBe(210);
    const low = await make(body({ speciesId: 466, formId: 10_466, level: 50 }), detail(466, "electivire", ["motor-drive", "motor-drive", "vital-spirit"], elekid, true));
    expect(low.ok).toBe(false);
  });

  it("is refused in Scarlet/Violet below the level of the raid", async () => {
    const result = await make(body({ speciesId: 94, formId: 10_094, game: "scarlet-violet", level: 60 }), detail(94, "gengar", ["cursed-body", "cursed-body", "cursed-body"], gastly, true));
    expect(result).toEqual({ ok: false, issues: [{ code: "level-too-low", detail: 75 }] });
  });

  it("is made as a Tera Raid Gengar in Scarlet/Violet, from a raid seed", async () => {
    const result = await make(
      body({ speciesId: 94, formId: 10_094, game: "scarlet-violet", level: 75, nature: "timid", ivs: { hp: 31, attack: 0, defense: 31, speed: 31, "special-attack": 31, "special-defense": 31 } }),
      detail(94, "gengar", ["cursed-body", "cursed-body", "cursed-body"], gastly, true),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    const bytes = result.file.bytes;
    const v = view(bytes);
    expect(v.getUint16(0x122, true)).toBe(30_024);
    const ec = v.getUint32(0x00, true);
    const seed = (ec - 0x229d6a5b) >>> 0;
    // The raid seed gives one of the two raids of Gengar: its stars and opponent come from it.
    const raids = staticsOf("sv", 94).filter((e) => e.raid);
    expect(raids.some((e) => seedGivesEncounter(seed, { ...e.raid!, flawless: e.flawless, ability: e.ability, gender: e.gender, tera: e.raid!.gem, shinyNever: false }))).toBe(true);
    // Its EC, PID, IVs, nature and size are the draws of that seed.
    const rng = new Xoroshiro128Plus(0, seed);
    expect(rng.nextInt(0xffffffff)).toBe(ec);
    rng.nextInt(0xffffffff); // the made-up trainer
    const pid = rng.nextInt(0xffffffff);
    expect(((pid >>> 16) ^ (pid & 0xffff) ^ v.getUint16(0x0c, true) ^ v.getUint16(0x0e, true)) & 0xffff).toBeGreaterThanOrEqual(16);
    expect(v.getUint32(0x1c, true)).toBe(pid);
    const raid = raids.find((e) => e.level === 75 && seedGivesEncounter(seed, { ...e.raid!, flawless: e.flawless, ability: e.ability, gender: e.gender, tera: e.raid!.gem, shinyNever: false }))!;
    const drawn = [-1, -1, -1, -1, -1, -1];
    for (let i = 0; i < raid.flawless; i++) {
      let index: number;
      do index = rng.nextInt(6);
      while (drawn[index] !== -1);
      drawn[index] = 31;
    }
    for (let i = 0; i < 6; i++) if (drawn[i] === -1) drawn[i] = rng.nextInt(32);
    const bits = v.getUint32(0x8c, true);
    const stored = [0, 1, 2, 3, 4, 5].map((i) => (bits >>> (5 * i)) & 31);
    expect(stored).toEqual([drawn[0], drawn[1], drawn[2], drawn[5], drawn[3], drawn[4]]);
    expect(stored.filter((iv) => iv === 31).length).toBeGreaterThanOrEqual(raid.flawless);
    if (raid.ability < 0) rng.nextInt(3);
    rng.nextInt(100); // gender
    const nature = rng.nextInt(25);
    expect(bytes[0x20]).toBe(nature);
    expect(bytes[0x21]).toBe(10); // a mint makes it Timid
    expect(bytes[0x48]).toBe(rng.nextInt(0x81) + rng.nextInt(0x80));
    expect(bytes[0x49]).toBe(rng.nextInt(0x81) + rng.nextInt(0x80));
    expect(bytes[0x4a]).toBe(rng.nextInt(0x81) + rng.nextInt(0x80));
    expect(bytes[0x95]).toBe(19);
  });

  it("is made as a Tera Raid Electivire from the Blueberry raids", async () => {
    const electivire = detail(466, "electivire", ["motor-drive", "motor-drive", "vital-spirit"], elekid, true);
    const result = await make(body({ speciesId: 466, formId: 10_466, game: "scarlet-violet", level: 75, nature: "jolly" }), electivire);
    expect(result.ok).toBe(true);
  });

  it("is made shiny with a raid seed that rolled shiny", async () => {
    const result = await make(
      body({ speciesId: 94, formId: 10_094, game: "scarlet-violet", level: 75, nature: "timid", shiny: true }),
      detail(94, "gengar", ["cursed-body", "cursed-body", "cursed-body"], gastly, true),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    const v = view(result.file.bytes);
    const pid = v.getUint32(0x1c, true);
    expect(((pid >>> 16) ^ (pid & 0xffff) ^ v.getUint16(0x0c, true) ^ v.getUint16(0x0e, true)) & 0xffff).toBeLessThan(16);
  });
});
