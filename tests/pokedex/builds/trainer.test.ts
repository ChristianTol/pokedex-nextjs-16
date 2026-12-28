import { describe, expect, it } from "vitest";
import {
  MAX_OT_LENGTH,
  cleanTrainerName,
  isValidTrainerIds,
  parseTrainerNumber,
  parseTrainers,
  serializeTrainers,
  storedTrainerIds,
  trainerForGame,
  trainerGameOf,
  withTrainerChange,
} from "@/lib/pokedex/builds/trainer";

describe("trainer IDs", () => {
  it("splits the shown IDs into the 16-bit values of a file", () => {
    // 1 * 1,000,000 + 123456 = 1,123,456 = 0x112480
    expect(storedTrainerIds(123456, 1)).toEqual({ tid16: 0x2480, sid16: 0x11 });
    expect(storedTrainerIds(0, 0)).toEqual({ tid16: 0, sid16: 0 });
  });

  it("refuses combinations that do not fit in 32 bits", () => {
    expect(isValidTrainerIds(967_295, 4294)).toBe(true);
    expect(isValidTrainerIds(967_296, 4294)).toBe(false);
    expect(isValidTrainerIds(1_000_000, 0)).toBe(false);
    expect(isValidTrainerIds(0, 4295)).toBe(false);
    expect(storedTrainerIds(967_296, 4294)).toBeNull();
  });

  it("reads number fields strictly", () => {
    expect(parseTrainerNumber("000123", 999_999)).toBe(123);
    expect(parseTrainerNumber("", 999_999)).toBeUndefined();
    expect(parseTrainerNumber("1e3", 999_999)).toBeUndefined();
    expect(parseTrainerNumber("-1", 999_999)).toBeUndefined();
    expect(parseTrainerNumber("5000", 4294)).toBeUndefined();
  });
});

describe("trainer name", () => {
  it("trims, limits by character and drops an empty name", () => {
    expect(cleanTrainerName("  Ash  ")).toBe("Ash");
    expect(cleanTrainerName("   ")).toBeUndefined();
    expect(cleanTrainerName("a".repeat(20))).toHaveLength(MAX_OT_LENGTH);
    expect(Array.from(cleanTrainerName("😀".repeat(20)) ?? "")).toHaveLength(
      MAX_OT_LENGTH,
    );
  });
});

describe("trainers per game", () => {
  it("stores, merges and clears fields", () => {
    let trainers = withTrainerChange({}, "scarlet-violet", { ot: "Ash" });
    trainers = withTrainerChange(trainers, "scarlet-violet", { tid: 12 });
    expect(trainers).toEqual({ "scarlet-violet": { ot: "Ash", tid: 12 } });
    trainers = withTrainerChange(trainers, "scarlet-violet", {
      ot: undefined,
      tid: undefined,
    });
    expect(trainers).toEqual({});
  });

  it("keeps the old trainer when TID and SID do not fit together", () => {
    const before = withTrainerChange({}, "sword-shield", { tid: 967_296 });
    expect(withTrainerChange(before, "sword-shield", { sid: 4294 })).toBe(before);
  });

  it("round-trips and drops broken entries on their own", () => {
    const trainers = { "sword-shield": { tid: 5, sid: 6, ot: "Gary" } };
    expect(parseTrainers(serializeTrainers(trainers))).toEqual(trainers);
    const raw = JSON.stringify({
      v: 1,
      trainers: {
        "sword-shield": { tid: 5 },
        "scarlet-violet": { tid: -1 },
        "BAD KEY": { tid: 1 },
      },
    });
    expect(parseTrainers(raw)).toEqual({ "sword-shield": { tid: 5 } });
    expect(parseTrainers("nonsense")).toEqual({});
    expect(parseTrainers(null)).toEqual({});
  });
});

describe("trainer of a game", () => {
  const trainers = {
    "scarlet-violet": { ot: "Ash" },
    "legends-za": { ot: "Gary" },
  };

  it("is the trainer of the game itself", () => {
    expect(trainerForGame(trainers, "legends-za")).toEqual({ ot: "Gary" });
  });

  it("is that of the base game for an expansion", () => {
    expect(trainerForGame(trainers, "the-indigo-disk")).toEqual({ ot: "Ash" });
    expect(trainerForGame(trainers, "mega-dimension")).toEqual({ ot: "Gary" });
  });

  it("is empty for a game without one or without a game", () => {
    expect(trainerForGame(trainers, "red-blue")).toEqual({});
    expect(trainerForGame(trainers, "sword-shield")).toEqual({});
    expect(trainerForGame(trainers, null)).toEqual({});
    expect(trainerGameOf("red-blue")).toBeNull();
  });
});

describe("trainer files", () => {
  it("round trip through a file, and an import replaces the game it has", async () => {
    const { mergeTrainers, parseTrainers, serializeTrainers } = await import("@/lib/pokedex/builds/trainer");
    const mine = { "scarlet-violet": { ot: "Ash", tid: 123456, sid: 1234 }, "sword-shield": { ot: "Gary" } };
    expect(parseTrainers(serializeTrainers(mine))).toEqual(mine);
    expect(mergeTrainers(mine, { "sword-shield": { ot: "Red" } })).toEqual({ ...mine, "sword-shield": { ot: "Red" } });
    expect(parseTrainers("not json")).toEqual({});
  });
});
