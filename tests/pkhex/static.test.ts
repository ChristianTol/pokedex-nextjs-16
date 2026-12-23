import { describe, expect, it } from "vitest";
import type { PokemonDetail } from "@/lib/pokeapi/detail/types";
import { exportPokemon, type ExportBody } from "@/lib/pkhex/export";
import { staticsOf } from "@/lib/pkhex/data";

const environment = {
  random: (() => {
    let n = 11;
    return () => (n = (Math.imul(n, 1103515245) + 12345) >>> 0);
  })(),
  now: new Date("2026-12-20T12:00:00Z"),
};

function detail(id: number, name: string, abilities: string[]): PokemonDetail {
  return {
    id,
    pokemonId: id,
    name,
    forms: [{ id, name, isDefault: true }],
    abilities: abilities.map((ability) => ({ name: ability })),
    evolution: { id, name, names: {}, methods: [], evolvesTo: [] },
  } as unknown as PokemonDetail;
}

const zacian = detail(888, "zacian", ["intrepid-sword", "intrepid-sword", "intrepid-sword"]);
const koraidon = detail(1007, "koraidon", ["orichalcum-pulse", "orichalcum-pulse", "orichalcum-pulse"]);
const regirock = detail(377, "regirock", ["clear-body", "clear-body", "sturdy"]);
const mewtwo = detail(150, "mewtwo", ["pressure", "pressure", "unnerve"]);

const body = (overrides: Partial<ExportBody>): ExportBody => ({
  speciesId: 888,
  formId: 888,
  game: "sword-shield",
  level: 70,
  nature: "adamant",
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

function xor(bytes: Uint8Array): number {
  const v = view(bytes);
  const pid = v.getUint32(0x1c, true);
  return ((pid >>> 16) ^ (pid & 0xffff) ^ v.getUint16(0x0c, true) ^ v.getUint16(0x0e, true)) & 0xffff;
}

describe("the data of the fixed encounters", () => {
  it("has the legendaries PKHeX has a fixed encounter of", () => {
    expect(staticsOf("swsh", 888).map((e) => [e.version, e.level, e.location])).toEqual([[44, 70, 66]]);
    expect(staticsOf("swsh", 889).map((e) => e.version)).toEqual([45]);
    expect(staticsOf("sv", 1007).map((e) => [e.version, e.level])).toEqual([[50, 72]]);
    expect(staticsOf("sv", 1008).map((e) => e.version)).toEqual([51]);
  });

  it("leaves out the ones that need more than one line of data", () => {
    // Raids and overworld Pokémon, Ogerpon and Terapagos, and anything that can hatch.
    expect(staticsOf("swsh", 150)).toEqual([]);
    expect(staticsOf("sv", 1017)).toEqual([]);
    expect(staticsOf("sv", 1024)).toEqual([]);
    expect(staticsOf("swsh", 25)).toEqual([]);
    expect(staticsOf("swsh", 638)).toEqual([]); // Cobalion in Sword/Shield is an overworld encounter
  });
});

describe("a file of a legendary met as a fixed encounter", () => {
  it("is made for Zacian in Sword/Shield, with the place and level of the encounter", async () => {
    const result = await make(body({}), zacian);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const v = view(result.file.bytes);
    expect(result.file.fileName).toBe("888 - Zacian.pk8");
    expect(v.getUint16(0x08, true)).toBe(888);
    expect(v.getUint16(0x122, true)).toBe(66); // met location
    expect(result.file.bytes[0x125] & 0x7f).toBe(70); // met level
    expect(result.file.bytes[0x148]).toBe(70);
    expect(result.file.bytes[0xde]).toBe(44); // Sword
    expect(result.file.bytes[0x16]).toBe(1); // first ability
    expect(v.getUint16(0x120, true)).toBe(0); // not an egg
    expect(xor(result.file.bytes)).toBeGreaterThanOrEqual(16); // not shiny
    expect(result.notes?.map((note) => note.code)).toContain("static");
  });

  it("has the moves of the encounter when none are chosen", async () => {
    const result = await make(body({}), zacian);
    if (!result.ok) throw new Error("no file");
    const v = view(result.file.bytes);
    expect([0, 1, 2, 3].map((i) => v.getUint16(0x72 + i * 2, true))).toEqual([533, 14, 442, 242]);
  });

  it("makes Zacian lower than its encounter impossible", async () => {
    const result = await make(body({ level: 69 }), zacian);
    expect(result).toEqual({ ok: false, issues: [{ code: "level-too-low", detail: 70 }] });
  });

  it("refuses a move the Pokémon cannot have", async () => {
    const result = await make(body({ moves: ["surf"] }), zacian);
    expect(result.ok).toBe(false);
  });

  it("makes at least the flawless IVs perfect", async () => {
    const result = await make(body({ ivs: { hp: 0, attack: 0, defense: 0, speed: 0, "special-attack": 0, "special-defense": 0 } }), zacian);
    if (!result.ok) throw new Error("no file");
    const bits = view(result.file.bytes).getUint32(0x8c, true);
    const perfect = [0, 1, 2, 3, 4, 5].filter((i) => ((bits >>> (5 * i)) & 31) === 31).length;
    expect(perfect).toBe(3);
    expect(result.notes?.map((note) => note.code)).toContain("static-ivs");
  });

  it("is made for the Shield-only Zamazenta with Shield as its version", async () => {
    const result = await make(body({ speciesId: 889, formId: 889 }), detail(889, "zamazenta", ["dauntless-shield", "dauntless-shield", "dauntless-shield"]));
    if (!result.ok) throw new Error("no file");
    expect(result.file.bytes[0xde]).toBe(45);
  });

  it("can be shiny when the encounter is not locked", async () => {
    const result = await make(body({ speciesId: 377, formId: 377, shiny: true }), regirock);
    if (!result.ok) throw new Error("no file");
    expect(xor(result.file.bytes)).toBe(0);
  });

  it("cannot be shiny when the encounter is locked and there is no gift", async () => {
    // Glastrier is shiny locked and has no gift.
    const result = await make(body({ speciesId: 896, formId: 896, game: "sword-shield", level: 75, shiny: true }), detail(896, "glastrier", ["chilling-neigh", "chilling-neigh", "chilling-neigh"]));
    expect(result).toEqual({ ok: false, issues: [{ code: "shiny-locked" }] });
  });

  it("knows only the first ability of Zacian", async () => {
    const result = await make(body({ ability: "intrepid-sword" }), zacian);
    expect(result.ok).toBe(true);
  });

  it("is made for Koraidon in Scarlet/Violet with the size, Tera type and fixed IVs of the encounter", async () => {
    const result = await make(
      body({ speciesId: 1007, formId: 1007, game: "scarlet-violet", level: 72, nature: "adamant", ivs: { hp: 25, attack: 31, defense: 25, speed: 31, "special-attack": 31, "special-defense": 25 } }),
      koraidon,
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    const bytes = result.file.bytes;
    const v = view(bytes);
    expect(result.file.fileName).toBe("1007 - Koraidon.pk9");
    expect(bytes[0xce]).toBe(50); // Scarlet
    expect(bytes[0x4a]).toBe(128); // size
    expect(bytes[0x94]).toBe(1); // Tera type: Fighting
    expect(bytes[0x11f]).toBe(72); // obedience level
    expect(v.getUint16(0x122, true)).toBe(124);
    const bits = v.getUint32(0x8c, true);
    expect([0, 1, 2, 3, 4, 5].map((i) => (bits >>> (5 * i)) & 31)).toEqual([25, 31, 25, 31, 31, 25]);
    expect(bytes[0x126]).toBe(0); // nothing to hyper train: every wanted IV is the fixed one
  });

  it("hyper trains a fixed IV that is wanted at 31 when the level allows it", async () => {
    const result = await make(body({ speciesId: 1007, formId: 1007, game: "scarlet-violet", level: 72, nature: "adamant" }), koraidon);
    if (!result.ok) throw new Error("no file");
    expect(result.file.bytes[0x126]).not.toBe(0);
  });

  it("gives a Pokémon without a fixed encounter and without an egg no file", async () => {
    const result = await make(body({ speciesId: 150, formId: 150 }), mewtwo);
    expect(result.ok).toBe(false);
  });
});
