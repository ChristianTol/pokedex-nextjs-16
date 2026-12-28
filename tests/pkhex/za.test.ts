import { describe, expect, it } from "vitest";
import { buildZaFile, type ZaFileRequest } from "@/lib/pkhex/za";
import { RATIO_GENDERLESS, findSeed, valuesOfSeed } from "@/lib/pkhex/lumiose";
import { abilityIdOf, machineMoves, moveIdOf, speciesData } from "@/lib/pkhex/data";
import { storedTrainerIds } from "@/lib/pokedex/builds/trainer";
import za from "@/data/pkhex/za.json";

/** A small, repeatable source of random numbers. */
function seeded(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
}

const NOW = new Date("2026-12-20T12:00:00Z");
const PIKACHU = 25;
const move = (slug: string) => ({ id: moveIdOf(slug) as number, pp: 10 });

function request(overrides: Partial<ZaFileRequest> = {}): ZaFileRequest {
  return {
    species: PIKACHU,
    level: 20,
    nature: "adamant",
    evs: { attack: 252, speed: 252, hp: 4 },
    ivs: {},
    moves: [move("thunderbolt"), move("quick-attack")],
    line: [PIKACHU],
    evolutionFrom: () => ({ minLevel: 1 }),
    trainer: { ot: "Ash", tid: 123456, sid: 1234 },
    ...overrides,
  };
}

function make(overrides: Partial<ZaFileRequest> = {}, seed = 7) {
  const result = buildZaFile(request(overrides), { random: seeded(seed), now: NOW });
  if (!result.ok) throw new Error(`not made: ${JSON.stringify(result.issues)}`);
  return { ...result, view: new DataView(result.file.bytes.buffer) };
}

const B = BigInt;
// The generator as PKHeX has it, with BigInt, to check the faster one against.
const M64 = (B("1") << B("64")) - B("1");
const rotl = (x: bigint, k: bigint) => ((x << k) | (x >> (B("64") - k))) & M64;
function reference(seed: bigint) {
  let s0 = seed;
  let s1 = B("0x82a2b175229d6a5b");
  const next = () => {
    const result = (s0 + s1) & M64;
    s1 ^= s0;
    s0 = rotl(s0, B("24")) ^ s1 ^ ((s1 << B("16")) & M64);
    s1 = rotl(s1, B("37"));
    return result;
  };
  const nextInt = (max: bigint) => {
    const mask = (B("1") << BigInt((max - B("1")).toString(2).length)) - B("1");
    for (;;) {
      const value = next() & mask;
      if (value < max) return Number(value);
    }
  };
  return { nextInt };
}

describe("seed values", () => {
  it("match the generator of PKHeX, drawn in its order", () => {
    const params = { genderRatio: 127, id32: 0x04d2_0bb8 };
    let checked = 0;
    const random = seeded(99);
    for (let i = 0; i < 300; i++) {
      const high = random();
      const low = random();
      const rand = reference((BigInt(high) << B("32")) | BigInt(low));
      const ec = rand.nextInt(B("0xffffffff"));
      const fake = rand.nextInt(B("0xffffffff"));
      let pid = rand.nextInt(B("0xffffffff"));
      const xor = (a: number, b: number) => {
        const v = (a ^ b) >>> 0;
        return (v ^ (v >>> 16)) & 0xffff;
      };
      const values = valuesOfSeed(high, low, params);
      if (xor(pid, fake) < 16) {
        expect(values).toBeNull();
        continue;
      }
      if (xor(pid, params.id32) < 16) pid = (pid ^ 0x10000000) >>> 0;
      const ivs = Array.from({ length: 6 }, () => rand.nextInt(B("32")));
      const ability = rand.nextInt(B("2"));
      const female = rand.nextInt(B("100")) < 50;
      const nature = rand.nextInt(B("25"));
      const scale = rand.nextInt(B("0x81")) + rand.nextInt(B("0x80"));
      expect(values).toEqual({ ec, pid, ivs, ability, gender: female ? 1 : 0, nature, scale });
      checked++;
    }
    expect(checked).toBeGreaterThan(250);
  });

  it("are never shiny for the trainer, and a wish is kept", () => {
    const params = { genderRatio: RATIO_GENDERLESS, id32: 0x1234_5678 };
    const found = findSeed(seeded(3), params, { nature: 6, ability: 1, ivs: [null, 0, null, null, null, null] }, 200_000);
    expect(found).not.toBeNull();
    expect(found!.values).toMatchObject({ nature: 6, ability: 1, gender: 2 });
    expect(found!.values.ivs[1]).toBe(0);
    const v = (found!.values.pid ^ params.id32) >>> 0;
    expect((v ^ (v >>> 16)) & 0xffff).toBeGreaterThanOrEqual(16);
  });
});

describe("Legends: Z-A file", () => {
  it("is a .pa9 of the right size, with a checksum that fits", () => {
    const { file, view } = make();
    expect(file.fileName).toBe("025 - Pikachu.pa9");
    expect(file.bytes.length).toBe(0x158);
    let sum = 0;
    for (let offset = 8; offset < 0x148; offset += 2) sum = (sum + view.getUint16(offset, true)) & 0xffff;
    expect(view.getUint16(0x06, true)).toBe(sum);
    expect(view.getUint16(0x04, true)).toBe(0); // sanity
  });

  it("is a wild catch of Z-A by the trainer, from a place Pikachu is found at", () => {
    const { view } = make();
    const ids = storedTrainerIds(123456, 1234)!;
    expect(view.getUint16(0x08, true)).toBe(PIKACHU);
    expect(view.getUint16(0x0c, true)).toBe(ids.tid16);
    expect(view.getUint16(0x0e, true)).toBe(ids.sid16);
    expect(view.getUint8(0xce)).toBe(52);
    expect(view.getUint16(0x120, true)).toBe(0); // no egg
    const location = view.getUint16(0x122, true);
    const metLevel = view.getUint8(0x125) & 0x7f;
    expect(view.getUint8(0x125) >> 7).toBe(0);
    expect(view.getUint8(0x11f)).toBe(metLevel);
    const slots = (za.encounters as unknown as Record<string, number[][]>)[PIKACHU];
    expect(slots.some(([place, min, max]) => place === location && metLevel >= min && metLevel <= max)).toBe(true);
    expect(metLevel).toBeLessThanOrEqual(20);
    expect(view.getUint8(0x148)).toBe(20);
    expect(view.getUint8(0x23)).toBe(0); // not an Alpha
    expect(view.getUint8(0x48) + view.getUint8(0x49)).toBe(0);
  });

  it("keeps the nature as a mint, and the first move, EVs and ability the build has", () => {
    const { view } = make({ ability: abilityIdOf("static") as number });
    expect(view.getUint8(0x21)).toBe(3); // Adamant, whatever the Pokémon's own is
    expect(view.getUint16(0x14, true)).toBe(9);
    expect(view.getUint8(0x16)).toBe(1);
    expect(view.getUint16(0x72, true)).toBe(moveIdOf("thunderbolt"));
    expect(view.getUint16(0x74, true)).toBe(moveIdOf("quick-attack"));
    expect([0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b].map((at) => view.getUint8(at))).toEqual([4, 252, 0, 252, 0, 0]);
    // Four moves, so PKHeX does not ask for the ones the game would have given.
    expect([0x76, 0x78].every((at) => view.getUint16(at, true) !== 0)).toBe(true);
  });

  it("gives a nature that has no mint to the Pokémon itself", () => {
    for (const [slug, index] of [["hardy", 0], ["docile", 6], ["bashful", 18], ["quirky", 24]] as const) {
      const { view } = make({ nature: slug });
      expect(view.getUint8(0x20)).toBe(index);
      expect(view.getUint8(0x21)).toBe(index);
    }
    // Serious has a mint.
    expect(make({ nature: "serious" }).view.getUint8(0x21)).toBe(12);
  });

  it("hyper trains the IVs of 31 from level 50, and leaves them otherwise", () => {
    const low = make({ level: 49 });
    expect(low.view.getUint8(0x126)).toBe(0);
    expect(low.notes).toEqual([{ code: "ivs-from-seed" }]);

    const high = make({ level: 60 });
    const bits = high.view.getUint32(0x8c, true);
    const stored = [0, 1, 2, 3, 4, 5].map((index) => (bits >> (5 * index)) & 31); // HP, Atk, Def, Spe, SpA, SpD
    const flags = high.view.getUint8(0x126);
    expect(high.notes).toBeUndefined();
    // Hyper training is for the IVs that are not 31 already, and only for them.
    const flagBit = [0, 1, 2, 5, 3, 4];
    stored.forEach((iv, index) => expect(((flags >> flagBit[index]) & 1) === 1).toBe(iv !== 31));
    expect(stored.reduce((sum, iv) => sum + iv, 0)).toBeLessThan(31 * 6);
  });

  it("matches an IV below 31 exactly", () => {
    const { view, notes } = make({ level: 60, ivs: { attack: 0, speed: 3 } });
    const bits = view.getUint32(0x8c, true);
    expect((bits >> 5) & 31).toBe(0);
    expect((bits >> 15) & 31).toBe(3);
    expect(notes).toBeUndefined();
  });

  it("flags the moves the game would have taught up to the level", () => {
    const { view } = make({ level: 20 });
    const data = speciesData("za", PIKACHU)!;
    const plus = machineMoves("za").plus!;
    for (const [moveId, at] of data.plusLevels!) {
      const index = plus.indexOf(moveId);
      const byte = index < 264 ? view.getUint8(0xd6 + (index >> 3)) : view.getUint8(0x94 + ((index - 264) >> 3));
      const bit = index < 264 ? index & 7 : (index - 264) & 7;
      expect((byte >> bit) & 1).toBe(at <= 20 ? 1 : 0);
    }
  });

  it("makes an evolved Pokémon from an earlier stage of its line", () => {
    const calls: [number, number][] = [];
    const { view } = make({
      species: 26,
      level: 40,
      line: [172, 25, 26],
      evolutionFrom: (from, start) => {
        calls.push([from, start]);
        return { minLevel: Math.max(start + 1, 30) };
      },
    });
    // Raichu is in the wild itself (39+), so it is met as Raichu and nothing has to evolve.
    expect(view.getUint16(0x08, true)).toBe(26);
    expect(view.getUint8(0x125) & 0x7f).toBeLessThanOrEqual(40);
    expect(calls).toEqual([]);
  });

  it("evolves a Pokémon that is not in the wild from the stage that is", () => {
    // Dragonite is not in the wild; its earlier stages are.
    const calls: [number, number][] = [];
    const { view } = make({
      species: 149,
      level: 60,
      line: [147, 148, 149],
      moves: [],
      evolutionFrom: (from, start) => {
        calls.push([from, start]);
        return { minLevel: Math.max(start + 2, 55) };
      },
    });
    expect(view.getUint16(0x08, true)).toBe(149);
    const metLevel = view.getUint8(0x125) & 0x7f;
    expect(metLevel).toBeLessThanOrEqual(60);
    expect(calls[0][0]).toBe(148); // the nearest stage first
    expect(60).toBeGreaterThanOrEqual(Math.max(metLevel + 2, 55));
  });

  it("says why it cannot", () => {
    const issues = (overrides: Partial<ZaFileRequest>) => {
      const result = buildZaFile(request(overrides), { random: seeded(1), now: NOW });
      return result.ok ? [] : result.issues.map((issue) => issue.code);
    };
    expect(issues({ ability: abilityIdOf("static") as number })).toEqual([]);
    expect(issues({ ability: speciesData("za", PIKACHU)!.abilities[2] })).toContain("ability-not-available");
    expect(issues({ species: 150, line: [150], moves: [] })).toEqual(["not-in-wild"]);
    expect(issues({ level: 3 })).toContain("level-too-low");
    expect(issues({ moves: [move("hyper-beam"), move("sketch")] })).toContain("move-not-learnable");
    expect(issues({ evolutionFrom: () => ({ blocked: "trade" }), species: 149, line: [147, 148, 149], level: 60 })).toContain("evolution-trade");
    expect(issues({ evs: { attack: 252, speed: 252, hp: 252 } })).toContain("ev-limits");
    expect(issues({ trainer: { ot: "PKHeX" } })).toContain("ot-invalid");
    expect(issues({ gender: "male", species: 115, line: [115], level: 50, moves: [] })).toContain("gender-unavailable");
  });

  it("gives the second ability when the build asks for it", () => {
    // Eevee: Run Away, Adaptability, and Anticipation hidden.
    const eevee = speciesData("za", 133)!;
    const { view } = make({ species: 133, line: [133], ability: eevee.abilities[1], moves: [] });
    expect(view.getUint16(0x14, true)).toBe(eevee.abilities[1]);
    expect(view.getUint8(0x16)).toBe(2);
  });

  it("is repeatable for the same random numbers and differs for others", () => {
    expect(Array.from(make({}, 5).file.bytes)).toEqual(Array.from(make({}, 5).file.bytes));
    expect(Array.from(make({}, 5).file.bytes)).not.toEqual(Array.from(make({}, 6).file.bytes));
  });
});

describe("shiny files", () => {
  const shinyXor = (bytes: Uint8Array) => {
    const view = new DataView(bytes.buffer);
    const pid = view.getUint32(0x1c, true);
    const id32 = view.getUint32(0x0c, true);
    const v = (pid ^ id32) >>> 0;
    return (v ^ (v >>> 16)) & 0xffff;
  };

  it("makes a Legends: Z-A Pokémon shiny for the trainer, and otherwise not", () => {
    for (const seed of [1, 2, 3]) {
      expect(shinyXor(make({ shiny: true }, seed).file.bytes)).toBeLessThan(16);
      expect(shinyXor(make({}, seed).file.bytes)).toBeGreaterThanOrEqual(16);
    }
  });

  it("keeps the wishes of a shiny build", () => {
    const { view } = make({ shiny: true, nature: "hardy", level: 60, ivs: { attack: 0 } });
    expect(view.getUint8(0x20)).toBe(0);
    expect((view.getUint32(0x8c, true) >> 5) & 31).toBe(0);
  });
});

describe("Z-A dates", () => {
  it("meets the Pokémon between release and yesterday", () => {
    const days = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const { view } = make({}, seed);
      const met = Date.UTC(2000 + view.getUint8(0x11c), view.getUint8(0x11d) - 1, view.getUint8(0x11e));
      expect(met).toBeGreaterThanOrEqual(Date.UTC(2025, 9, 16));
      expect(met).toBeLessThanOrEqual(Date.UTC(2026, 11, 19));
      days.add(met);
    }
    expect(days.size).toBeGreaterThan(15);
  });
});

describe("Z-A nature", () => {
  it("is the Pokémon's own nature, so PKHeX shows the build's nature and no mint is needed", () => {
    for (const [slug, index] of [["bold", 5], ["timid", 10], ["modest", 15], ["adamant", 3], ["jolly", 13]] as const) {
      const { view } = make({ nature: slug });
      expect([view.getUint8(0x20), view.getUint8(0x21)]).toEqual([index, index]);
    }
  });
});

describe("Z-A steered IVs", () => {
  it("shows 28 to 30 in the stats with EVs and 20 to 30 in the others, where hyper training makes them 31", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const { view } = make({ level: 100 }, seed);
      const iv = view.getUint32(0x8c, true);
      const [hp, atk, def, spe, spa, spd] = [0, 5, 10, 15, 20, 25].map((shift) => (iv >> shift) & 31);
      for (const trained of [atk, spe]) { // the stats with 252 EVs
        expect(trained).toBeGreaterThanOrEqual(28);
        expect(trained).toBeLessThanOrEqual(30);
      }
      for (const other of [hp, def, spa, spd]) { // hp has 4 EVs: not trained
        expect(other).toBeGreaterThanOrEqual(20);
        expect(other).toBeLessThanOrEqual(30);
      }
    }
  });
});
