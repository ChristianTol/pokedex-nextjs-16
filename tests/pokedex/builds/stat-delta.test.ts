import { describe, expect, it } from "vitest";
import { statDelta } from "@/lib/pokedex/builds/stat-delta";
import type { TrainingAdvice } from "@/lib/pokedex/builds/training-advice";

const advice = (attack: number) =>
  ({ evs: [{ stat: "attack", value: attack }] }) as unknown as TrainingAdvice;

const base = {
  stat: "attack",
  advice: advice(252),
  previousAdvice: advice(100),
  calculatedStats: { attack: 300 },
  previousStats: { attack: 250 },
};

describe("statDelta", () => {
  it("is the EV difference in EV mode", () => {
    expect(statDelta({ ...base, valueMode: "evs" })).toBe(152);
  });

  it("is the calculated stat difference in stats mode", () => {
    expect(statDelta({ ...base, valueMode: "stats" })).toBe(50);
  });

  it("is undefined for IVs and without a previous build", () => {
    expect(statDelta({ ...base, valueMode: "ivs" })).toBeUndefined();
    expect(
      statDelta({ ...base, valueMode: "evs", previousAdvice: null }),
    ).toBeUndefined();
  });

  it("is undefined when a calculated stat is missing", () => {
    expect(
      statDelta({ ...base, valueMode: "stats", previousStats: { attack: null } }),
    ).toBeUndefined();
  });
});
