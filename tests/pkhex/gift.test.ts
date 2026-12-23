import { describe, expect, it } from "vitest";
import type { PokemonDetail } from "@/lib/pokeapi/detail/types";
import { exportPokemon, type ExportBody } from "@/lib/pkhex/export";
import { giftsOf } from "@/lib/pkhex/data";

const environment = {
  random: (() => {
    let n = 7;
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

const zacian = detail(888, "zacian", ["intrepid-sword"]);
const koraidon = detail(1007, "koraidon", ["orichalcum-pulse"]);

const body = (overrides: Partial<ExportBody>): ExportBody => ({
  speciesId: 888,
  formId: 888,
  game: "sword-shield",
  level: 100,
  nature: "adamant",
  evs: {},
  ivs: {},
  ability: null,
  moves: ["close-combat"],
  shiny: true,
  trainer: { ot: "Ash", tid: 123_456, sid: 1234 },
  ...overrides,
});

async function make(b: ExportBody, d: PokemonDetail) {
  return exportPokemon(b, environment, { detail: async () => d, movePp: async () => 8 });
}

/** The shiny value of a file's PID with its TID and SID. */
function shinyXor(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer);
  const pid = view.getUint32(0x1c, true);
  return ((pid >>> 16) ^ (pid & 0xffff) ^ view.getUint16(0x0c, true) ^ view.getUint16(0x0e, true)) & 0xffff;
}

describe("the shiny Mystery Gifts", () => {
  it("know the species that are only shiny through a gift", () => {
    expect(giftsOf("swsh", 888).map((gift) => gift.ot)).toEqual(["Lancer"]);
    expect(giftsOf("swsh", 889).map((gift) => gift.ot)).toEqual(["Arthur"]);
    expect(giftsOf("sv", 1007)).toHaveLength(1);
    expect(giftsOf("sv", 1008)).toHaveLength(1);
    // Pikachu hatches, so it is shiny without a gift.
    expect(giftsOf("swsh", 25)).toEqual([]);
  });

  it("makes a shiny Zacian with the trainer of the gift", async () => {
    const result = await make(body({}), zacian);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const view = new DataView(result.file.bytes.buffer);
    expect(result.file.fileName).toBe("888 - Zacian.pk8");
    expect(view.getUint16(0x0c, true)).toBe(24_590);
    expect(view.getUint16(0x0e, true)).toBe(25_012);
    expect(String.fromCharCode(...Array.from({ length: 6 }, (_, i) => view.getUint16(0xf8 + i * 2, true)))).toBe("Lancer");
    expect(shinyXor(result.file.bytes)).toBe(0); // square
    expect(view.getUint8(0x148)).toBe(100);
    expect(view.getUint8(0x124)).toBe(16); // Cherish Ball
    expect(view.getUint16(0x122, true)).toBe(40_001);
    expect(view.getUint16(0x120, true)).toBe(0); // not an egg
    expect(result.notes?.map((note) => note.code)).toContain("mystery-gift");
  });

  it("hyper trains the IV the gift lacks, and leaves the file's IV as the gift's", async () => {
    const result = await make(body({}), zacian);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const view = new DataView(result.file.bytes.buffer);
    // Special Attack is 30 in the gift, and the build wants 31.
    expect((view.getUint32(0x8c, true) >>> 20) & 31).toBe(30);
    expect(view.getUint8(0x126)).toBe(1 << 3);
    expect(result.notes?.map((note) => note.code)).not.toContain("gift-ivs");
  });

  it("says so when an IV below 31 is wanted", async () => {
    const result = await make(body({ ivs: { "special-attack": 10 } }), zacian);
    expect(result.ok && result.notes?.map((note) => note.code)).toContain("gift-ivs");
  });

  it("keeps the nature, ability and moves of the gift, whatever the build has", async () => {
    const result = await make(body({ nature: "timid", moves: ["close-combat"] }), zacian);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const view = new DataView(result.file.bytes.buffer);
    expect(result.file.bytes[0x20]).toBe(3); // Adamant
    expect(result.file.bytes[0x21]).toBe(3);
    // Iron Head, Play Rough, Swords Dance, Sacred Sword
    expect([0, 1, 2, 3].map((i) => view.getUint16(0x72 + i * 2, true))).toEqual([442, 583, 14, 533]);
    expect(view.getUint8(0x7a)).toBe(8);
  });

  it("will not go below the level of the gift", async () => {
    const result = await make(body({ level: 50 }), zacian);
    expect(!result.ok && result.issues).toEqual([{ code: "level-too-low", detail: 100 }]);
  });

  it("makes a shiny Koraidon, received on the days of its distribution", async () => {
    const result = await make(
      body({ speciesId: 1007, formId: 1007, game: "scarlet-violet", moves: ["flare-blitz"] }),
      koraidon,
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const view = new DataView(result.file.bytes.buffer);
    expect(result.file.fileName).toBe("1007 - Koraidon.pk9");
    expect(view.getUint16(0x0c, true) | (view.getUint16(0x0e, true) << 16)).toBe(1_540_250_926 | 0);
    expect(shinyXor(result.file.bytes)).toBe(1); // star
    expect(view.getUint8(0xce)).toBe(51);
    const date = [view.getUint8(0x11c) + 2000, view.getUint8(0x11d), view.getUint8(0x11e)];
    expect(date).toEqual([2025, 9, 25]); // the first day of the distribution
  });

  it("keeps making ordinary files for everything else", async () => {
    // Not shiny: no egg to hatch Zacian from, but it is met in the game, so it is that encounter and not the gift.
    const plain = await make(body({ shiny: undefined, level: 70 }), zacian);
    expect(plain.ok && plain.notes?.map((note) => note.code)).toEqual(["static"]);
  });
});
