import { describe, expect, it } from "vitest";
import {
  DEFAULT_TRAINER,
  buildPokemonFile,
  isValidTrainerName,
  type PokemonFileRequest,
} from "@/lib/pkhex/build";
import { abilityIdOf, machineMoves, moveIdOf, speciesData } from "@/lib/pkhex/data";
import { expForLevel, storedExp } from "@/lib/pkhex/experience";
import { calculateStats } from "@/lib/pkhex/stats";

/** A small, repeatable source of random numbers. */
function seeded(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
}

const NOW = new Date("2026-12-20T12:00:00Z");
const move = (slug: string, pp = 15) => ({ id: moveIdOf(slug) as number, pp });

function request(overrides: Partial<PokemonFileRequest> = {}): PokemonFileRequest {
  return {
    game: "swsh",
    species: 1,
    level: 50,
    nature: "adamant",
    evs: { attack: 252, speed: 252, hp: 4 },
    ivs: {},
    moves: [move("tackle", 35), move("growl", 40)],
    evolution: { minLevel: 1 },
    ...overrides,
  };
}

function make(overrides: Partial<PokemonFileRequest> = {}, seed = 7) {
  const result = buildPokemonFile(request(overrides), { random: seeded(seed), now: NOW });
  if (!result.ok) throw new Error(`not made: ${JSON.stringify(result.issues)}`);
  return { bytes: result.file.bytes, view: new DataView(result.file.bytes.buffer), name: result.file.fileName };
}

function checksum(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer);
  let sum = 0;
  for (let offset = 8; offset < 0x148; offset += 2) sum = (sum + view.getUint16(offset, true)) & 0xffff;
  return sum;
}

function issues(overrides: Partial<PokemonFileRequest>) {
  const result = buildPokemonFile(request(overrides), { random: seeded(), now: NOW });
  return result.ok ? [] : result.issues.map((issue) => issue.code);
}

describe("experience", () => {
  it("has the known EXP of level 100 per growth group", () => {
    expect([0, 1, 2, 3, 4, 5].map((group) => expForLevel(group, 100))).toEqual([
      1_000_000, 600_000, 1_640_000, 1_059_860, 800_000, 1_250_000,
    ]);
  });

  it("keeps a level between its thresholds, except at 100", () => {
    expect(storedExp(0, 50)).toBe(125_001);
    expect(storedExp(0, 100)).toBe(1_000_000);
    expect(storedExp(3, 1)).toBe(0);
  });
});

describe("stats", () => {
  it("matches a level 100 Bulbasaur with perfect IVs", () => {
    // base 45/49/49/45/65/65 in file order HP, Atk, Def, Spe, SpA, SpD; Hardy
    const stats = calculateStats([45, 49, 49, 45, 65, 65], Array(6).fill(31), Array(6).fill(0), 100, 0);
    expect(stats).toEqual([231, 134, 134, 126, 166, 166]);
  });

  it("applies a nature: Adamant is +Atk −SpA", () => {
    const neutral = calculateStats([80, 80, 80, 80, 80, 80], Array(6).fill(31), Array(6).fill(0), 100, 0);
    const adamant = calculateStats([80, 80, 80, 80, 80, 80], Array(6).fill(31), Array(6).fill(0), 100, 3);
    expect(adamant[1]).toBe(Math.floor((neutral[1] * 110) / 100));
    expect(adamant[4]).toBe(Math.floor((neutral[4] * 90) / 100));
    expect(adamant[2]).toBe(neutral[2]);
  });
});

describe("a Sword/Shield file", () => {
  const { bytes, view, name } = make({
    trainer: { ot: "Ash", tid: 123_456, sid: 1 },
    ivs: { speed: 30 },
  });

  it("is a decrypted party file with a valid checksum", () => {
    expect(bytes).toHaveLength(0x158);
    expect(view.getUint16(0x04, true)).toBe(0);
    expect(view.getUint16(0x06, true)).toBe(checksum(bytes));
    expect(name).toBe("001 - Bulbasaur.pk8");
  });

  it("has the species, trainer and origin of an egg hatched in Sword", () => {
    expect(view.getUint16(0x08, true)).toBe(1);
    // 1 * 1,000,000 + 123,456 = 0x112480
    expect(view.getUint16(0x0c, true)).toBe(0x2480);
    expect(view.getUint16(0x0e, true)).toBe(0x11);
    expect(String.fromCharCode(...[0, 1, 2].map((i) => view.getUint16(0xf8 + i * 2, true)))).toBe("Ash");
    expect(view.getUint16(0xf8 + 6, true)).toBe(0);
    expect(view.getUint8(0xde)).toBe(44);
    expect(view.getUint8(0xe2)).toBe(2);
    expect(view.getUint16(0x120, true)).toBe(60_002);
    expect(view.getUint16(0x122, true)).toBe(40);
    expect(view.getUint8(0x124)).toBe(4);
    expect(view.getUint8(0x125)).toBe(1); // met level 1, OT male
    expect(view.getUint8(0x112)).toBe(100);
    expect(view.getUint8(0xe8)).toBe(0xff);
  });

  it("is named like the game names the species and not nicknamed", () => {
    const nickname = Array.from({ length: 12 }, (_, i) => view.getUint16(0x58 + i * 2, true));
    expect(String.fromCharCode(...nickname.filter(Boolean))).toBe("Bulbasaur");
    expect(view.getUint32(0x8c, true) >>> 31).toBe(0);
  });

  it("has the build in it: nature, EVs, IVs, moves and stats", () => {
    expect(view.getUint8(0x20)).toBe(3);
    expect(view.getUint8(0x21)).toBe(3);
    expect([0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b].map((o) => view.getUint8(o))).toEqual([4, 252, 0, 252, 0, 0]);
    const iv = view.getUint32(0x8c, true);
    expect([0, 5, 10, 15, 20, 25].map((shift) => (iv >>> shift) & 31)).toEqual([31, 31, 31, 30, 31, 31]);
    expect([0x72, 0x74, 0x76, 0x78].map((o) => view.getUint16(o, true))).toEqual([33, 45, 0, 0]);
    expect(view.getUint8(0x148)).toBe(50);
    const stats = calculateStats(
      speciesData("swsh", 1)!.stats,
      [31, 31, 31, 30, 31, 31],
      [4, 252, 0, 252, 0, 0],
      50,
      3,
    );
    expect([0x14a, 0x14c, 0x14e, 0x150, 0x152, 0x154].map((o) => view.getUint16(o, true))).toEqual(stats);
    expect(view.getUint16(0x8a, true)).toBe(stats[0]);
  });

  it("has EXP between level 50 and 51", () => {
    expect(view.getUint32(0x10, true)).toBe(storedExp(3, 50));
  });

  it("starts with the moves Bulbasaur hatches with", () => {
    // Bulbasaur learns Tackle and Growl at level 1, in that order.
    expect([0x82, 0x84, 0x86, 0x88].map((o) => view.getUint16(o, true))).toEqual([33, 45, 0, 0]);
  });

  it("never makes a shiny, nor an EC equal to the PID or a multiple of 100", () => {
    const random = seeded(99);
    for (let i = 0; i < 300; i++) {
      const result = buildPokemonFile(request({ trainer: { ot: "Ash", tid: 123_456, sid: 1 } }), { random, now: NOW });
      if (!result.ok) throw new Error("not made");
      const v = new DataView(result.file.bytes.buffer);
      const pid = v.getUint32(0x1c, true);
      const ec = v.getUint32(0x00, true);
      const xor = ((pid >>> 16) ^ (pid & 0xffff) ^ v.getUint16(0x0c, true) ^ v.getUint16(0x0e, true)) & 0xffff;
      expect(xor).toBeGreaterThanOrEqual(16);
      expect(ec).not.toBe(pid);
      expect(ec % 100).not.toBe(0);
      expect(ec).not.toBe(0);
    }
  });

  it("dates the egg and the meeting between release and yesterday, never in the future", () => {
    const day = (view: DataView, at: number) => Date.UTC(2000 + view.getUint8(at), view.getUint8(at + 1) - 1, view.getUint8(at + 2));
    const days = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const { view } = make({}, seed);
      const egg = day(view, 0x119);
      const met = day(view, 0x11c);
      expect(egg).toBeGreaterThanOrEqual(Date.UTC(2019, 10, 15));
      expect(met).toBeGreaterThanOrEqual(egg);
      expect(met).toBeLessThanOrEqual(Date.UTC(2026, 11, 19));
      days.add(met);
    }
    expect(days.size).toBeGreaterThan(30);
  });

});

describe("a Scarlet/Violet file", () => {
  it("uses the Scarlet/Violet layout", () => {
    const { view, name } = make({ game: "sv", species: 25, evolution: { minLevel: 3 }, level: 100, moves: [move("thunder-shock", 30), move("thunderbolt", 15)] });
    expect(name).toBe("025 - Pikachu.pk9");
    expect(view.getUint8(0xce)).toBe(50);
    expect(view.getUint8(0xd5)).toBe(2);
    expect(view.getUint8(0xd4)).toBe(0xff);
    expect(view.getUint16(0x120, true)).toBe(30_023);
    expect(view.getUint16(0x122, true)).toBe(6);
    expect(view.getUint8(0x95)).toBe(19);
    expect(view.getUint8(0x94)).toBe(12); // Electric, as Pikachu is
    expect(view.getUint32(0x10, true)).toBe(1_000_000);
    expect(view.getUint16(0x14, true)).toBe(abilityIdOf("static"));
    expect(view.getUint8(0x16)).toBe(1);
  });

  it("sets the TM flag of a move only a TM gives, and only that", () => {
    const thunderbolt = moveIdOf("protect")!;
    const { view } = make({ game: "sv", species: 25, evolution: { minLevel: 3 }, level: 100, moves: [move("thunder-shock", 30), move("protect", 10)] });
    const tm = machineMoves("sv").tm;
    const index = tm.indexOf(thunderbolt);
    expect(view.getUint8(0x12f + (index >> 3)) & (1 << (index & 7))).not.toBe(0);
    const flags = Array.from({ length: 25 }, (_, i) => view.getUint8(0x12f + i)).reduce(
      (count, byte) => count + byte.toString(2).replace(/0/g, "").length,
      0,
    );
    expect(flags).toBe(1);
  });

  it("sets the TR flag in Sword/Shield", () => {
    const { view } = make({ species: 25, evolution: { minLevel: 3 }, level: 100, moves: [move("surf", 15)] });
    const tr = machineMoves("swsh").tr!;
    const index = tr.indexOf(moveIdOf("surf")!);
    expect(view.getUint8(0x127 + (index >> 3)) & (1 << (index & 7))).not.toBe(0);
  });

  it("puts a move that only the egg gives in the relearn list, after the starting moves", () => {
    // Pichu's egg moves in Scarlet/Violet; Pikachu itself does not learn Fake Out.
    const fakeOut = moveIdOf("fake-out")!;
    const pikachu = speciesData("sv", 25)!;
    expect(pikachu.levelUp.some(([id]) => id === fakeOut)).toBe(false);
    expect(pikachu.tm.includes(fakeOut)).toBe(false);
    const { view } = make({ game: "sv", species: 25, evolution: { minLevel: 3 }, level: 100, moves: [move("thunder-shock", 30), move("fake-out", 10)] });
    const relearn = [0x82, 0x84, 0x86, 0x88].map((o) => view.getUint16(o, true));
    const start = speciesData("sv", 172)!.levelUp.filter(([, at]) => at <= 1).map(([id]) => id);
    expect(relearn).toEqual([...start, fakeOut, 0].slice(0, 4));
    expect(relearn[start.length]).toBe(fakeOut);
  });
});

describe("what is not made", () => {
  it("refuses a move the Pokémon cannot have", () => {
    expect(issues({ moves: [move("hyper-beam")] })).toEqual(["move-not-learnable"]);
  });

  it("refuses a level-up move above the level", () => {
    // Bulbasaur learns Razor Leaf at 20 in the games that have it.
    const razor = speciesData("swsh", 1)!.levelUp.find(([id]) => id === moveIdOf("razor-leaf"))!;
    expect(razor[1]).toBeGreaterThan(5);
    expect(issues({ level: 5, moves: [move("razor-leaf")] })).toEqual(["move-not-learnable"]);
    expect(issues({ level: razor[1], moves: [move("razor-leaf")] })).toEqual([]);
  });

  it("refuses more than four moves, duplicates and illegal EVs and IVs", () => {
    expect(issues({ moves: ["tackle", "growl", "vine-whip", "leech-seed", "razor-leaf"].map((m) => move(m)), level: 30 })).toContain("too-many-moves");
    expect(issues({ moves: [move("tackle"), move("tackle")] })).toContain("duplicate-move");
    expect(issues({ evs: { attack: 253 } })).toEqual(["ev-limits"]);
    expect(issues({ evs: { attack: 252, speed: 252, hp: 252 } })).toEqual(["ev-limits"]);
    expect(issues({ ivs: { attack: 32 } })).toEqual(["iv-limits"]);
    expect(issues({ nature: "grumpy" })).toEqual(["nature-unknown"]);
    expect(issues({ level: 0 })).toContain("level-range");
    expect(issues({ level: 101 })).toContain("level-range");
  });

  it("refuses a level below what evolving takes", () => {
    expect(issues({ level: 10, evolution: { minLevel: 16 } })).toEqual(["level-too-low"]);
  });

  it("refuses species that cannot hatch, or that are not in the game", () => {
    expect(issues({ species: 150 })).toEqual(["cannot-hatch"]); // Mewtwo
    expect(issues({ species: 132 })).toEqual(["cannot-hatch"]); // Ditto
    expect(issues({ species: 899 + 150 })).toEqual(["not-in-game"]);
    expect(issues({ species: 1, game: "sv", moves: [move("tackle")] })).toEqual([]);
    expect(issues({ species: 1000, game: "swsh" })).toEqual(["not-in-game"]);
  });

  it("refuses an evolution that needs a trade or a counter", () => {
    expect(issues({ evolution: { blocked: "trade" } })).toEqual(["evolution-trade"]);
    expect(issues({ evolution: { blocked: "special" } })).toEqual(["evolution-special"]);
  });

  it("refuses an ability it does not have", () => {
    expect(issues({ ability: abilityIdOf("blaze")! })).toEqual(["ability-not-available"]);
  });

  it("allows the hidden ability of an egg", () => {
    const { view } = make({ ability: abilityIdOf("chlorophyll")! });
    expect(view.getUint8(0x16)).toBe(4);
    expect(view.getUint16(0x14, true)).toBe(abilityIdOf("chlorophyll"));
  });

  it("keeps the genders that are fixed", () => {
    expect(issues({ species: 1, gender: "female" })).toEqual([]);
    expect(issues({ species: 106, gender: "female", moves: [] })).toEqual(["gender-unavailable"]); // Hitmonlee, male only
    expect(issues({ species: 678, gender: "female", moves: [] })).toContain("gender-unavailable"); // Meowstic's female is a form
  });

  it("checks the trainer", () => {
    expect(issues({ trainer: { ot: "A".repeat(13) } })).toEqual(["ot-invalid"]);
    expect(issues({ trainer: { ot: "" } })).toEqual(["ot-invalid"]);
    expect(issues({ trainer: { tid: 967_296, sid: 4294 } })).toEqual(["trainer-ids-invalid"]);
  });
});

describe("trainer names", () => {
  it("allows letters, digits and a little punctuation", () => {
    for (const name of ["Ash", "Red", "María", "Zoë-1", "A.J.", "Mr. K", "O'Neil"]) {
      expect(isValidTrainerName(name), name).toBe(true);
    }
  });

  it("refuses what PKHeX or the game would not", () => {
    for (const name of ["", " Ash", "Ash ", "A".repeat(13), "😀", "ab123456", "PKHeX", "x<y"]) {
      expect(isValidTrainerName(name), name).toBe(false);
    }
  });

  it("falls back to a trainer that is itself valid", () => {
    expect(isValidTrainerName(DEFAULT_TRAINER.ot)).toBe(true);
    expect(DEFAULT_TRAINER.tid).not.toBe(DEFAULT_TRAINER.sid);
  });
});

describe("shiny", () => {
  it("is a square shiny PID for the trainer in a hatched egg's file, and never otherwise", () => {
    for (const game of ["swsh", "sv"] as const) {
      for (const seed of [1, 2, 3]) {
        for (const shiny of [true, false]) {
          const { view } = make({ game, shiny, trainer: { ot: "Ash", tid: 123456, sid: 1234 } }, seed);
          const v = (view.getUint32(0x1c, true) ^ view.getUint32(0x0c, true)) >>> 0;
          const xor = (v ^ (v >>> 16)) & 0xffff;
          if (shiny) expect(xor).toBe(0);
          else expect(xor).toBeGreaterThanOrEqual(16);
        }
      }
    }
  });
});
