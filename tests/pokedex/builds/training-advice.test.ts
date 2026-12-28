import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/i18n/languages";
import { translate } from "@/lib/i18n/messages";
import type { PokemonStat } from "@/lib/pokeapi/detail";
import {
  defensiveTrainingAdviceForStats,
  level100StatsForTrainingAdvice,
  maxTrainingEvForStat,
  natureStatEffect,
  TRAINING_NATURES,
  trainingEvsFromAdvice,
  trainingEvsWithStatValue,
  speedTrainingAdviceForStats,
  trainingAdviceForStats,
  trainingStatsForAdviceAtLevel,
  totalTrainingEvs,
} from "@/lib/pokedex/builds/training-advice";

const stats = (
  attack: number,
  specialAttack: number,
  speed: number,
): PokemonStat[] => [
  { name: "hp", value: 80 },
  { name: "attack", value: attack },
  { name: "defense", value: 80 },
  { name: "special-attack", value: specialAttack },
  { name: "special-defense", value: 80 },
  { name: "speed", value: speed },
];

describe("trainingAdviceForStats", () => {
  it("recommends Adamant, not a speed nature, for a fast physical attacker", () => {
    expect(trainingAdviceForStats(stats(130, 60, 100), "sword-shield")).toEqual({
      nature: "adamant",
      increasedStat: "attack",
      decreasedStat: "special-attack",
      evs: [
        { stat: "attack", value: 252 },
        { stat: "hp", value: 252 },
        { stat: "speed", value: 4 },
      ],
    });
  });

  it("recommends a bulkier physical example for a slower Pokémon", () => {
    expect(trainingAdviceForStats(stats(100, 70, 50), "ruby-sapphire")).toEqual({
      nature: "adamant",
      increasedStat: "attack",
      decreasedStat: "special-attack",
      evs: [
        { stat: "attack", value: 252 },
        { stat: "hp", value: 252 },
        { stat: "speed", value: 4 },
      ],
    });
  });

  it("recommends Modest for special attackers whatever their speed", () => {
    expect(trainingAdviceForStats(stats(60, 130, 100), "scarlet-violet")?.nature).toBe(
      "modest",
    );
    expect(trainingAdviceForStats(stats(60, 130, 50), "legends-za")?.nature).toBe(
      "modest",
    );
  });

  it("uses physical offense deterministically when attack stats are tied", () => {
    expect(trainingAdviceForStats(stats(90, 90, 50), "x-y")?.nature).toBe(
      "adamant",
    );
  });

  it("returns no advice when required stats are missing or invalid", () => {
    expect(
      trainingAdviceForStats(stats(100, 70, 50).slice(1), "sword-shield"),
    ).toBeNull();
    expect(
      trainingAdviceForStats(
        stats(100, 70, 50).map((stat) =>
          stat.name === "speed" ? { ...stat, value: Number.NaN } : stat,
        ),
        "sword-shield",
      ),
    ).toBeNull();
  });

  it.each([
    null,
    "red-blue",
    "gold-silver",
    "lets-go-pikachu-lets-go-eevee",
    "legends-arceus",
    "champions",
    "unknown-game",
  ])("does not provide traditional EV advice for %s", (game) => {
    expect(trainingAdviceForStats(stats(100, 70, 50), game)).toBeNull();
  });
});

describe("level100StatsForTrainingAdvice", () => {
  it("calculates level-100 stats using 31 IVs, EVs, nature, and game rounding", () => {
    const advice = speedTrainingAdviceForStats(stats(130, 60, 100), "sword-shield");
    expect(advice).not.toBeNull();

    expect(level100StatsForTrainingAdvice(stats(130, 60, 100), advice!)).toEqual({
      hp: 302,
      attack: 359,
      defense: 196,
      "special-attack": 140,
      "special-defense": 196,
      speed: 328,
    });
  });

  it("applies a raised defensive nature and its rounding to the right stats", () => {
    const baseStats = stats(100, 70, 50).map((stat) =>
      stat.name === "defense"
        ? { ...stat, value: 120 }
        : stat.name === "special-defense"
          ? { ...stat, value: 80 }
          : stat,
    );
    const advice = defensiveTrainingAdviceForStats(baseStats, "sword-shield");

    expect(advice).not.toBeNull();
    expect(level100StatsForTrainingAdvice(baseStats, advice!)).toMatchObject({
      hp: 364,
      defense: 372,
      "special-defense": 197,
      "special-attack": 158,
    });
  });

  it("keeps Shedinja at one HP and marks missing or invalid base stats unavailable", () => {
    const advice = defensiveTrainingAdviceForStats(
      stats(100, 70, 50).map((stat) =>
        stat.name === "hp" ? { ...stat, value: 1 } : stat,
      ),
      "sword-shield",
    );
    expect(advice).not.toBeNull();

    expect(
      level100StatsForTrainingAdvice(
        [
          { name: "hp", value: 1 },
          { name: "attack", value: Number.NaN },
        ],
        advice!,
      ),
    ).toEqual({ hp: 1, attack: null });
    expect(level100StatsForTrainingAdvice([], advice!)).toEqual({});
  });
});

describe("trainingStatsForAdviceAtLevel", () => {
  const advice = speedTrainingAdviceForStats(stats(130, 60, 100), "sword-shield");

  it.each([
    [1, { hp: 12, attack: 8, defense: 6, "special-attack": 5, "special-defense": 6, speed: 7 }],
    [50, { hp: 156, attack: 182, defense: 100, "special-attack": 72, "special-defense": 100, speed: 167 }],
    [100, { hp: 302, attack: 359, defense: 196, "special-attack": 140, "special-defense": 196, speed: 328 }],
  ])("calculates nature- and EV-adjusted stats at level %i", (level, expected) => {
    expect(advice).not.toBeNull();
    expect(trainingStatsForAdviceAtLevel(stats(130, 60, 100), advice!, level)).toEqual(
      expected,
    );
  });

  it.each([0, 101, 1.5, Number.NaN])(
    "marks stats unavailable for invalid level %s",
    (level) => {
      expect(advice).not.toBeNull();
      expect(
        trainingStatsForAdviceAtLevel(
          [{ name: "hp", value: 80 }, { name: "attack", value: 130 }],
          advice!,
          level,
        ),
      ).toEqual({ hp: null, attack: null });
    },
  );

  it("keeps Shedinja at one HP at every valid level", () => {
    expect(advice).not.toBeNull();
    expect(
      trainingStatsForAdviceAtLevel(
        [{ name: "hp", value: 1 }],
        advice!,
        50,
      ),
    ).toEqual({ hp: 1 });
  });

  it("calculates stats with custom IVs and treats invalid IVs as unavailable", () => {
    expect(advice).not.toBeNull();
    const baseStats = stats(130, 60, 100);
    expect(
      trainingStatsForAdviceAtLevel(baseStats, advice!, 100, {
        hp: 0,
        attack: 31,
      }),
    ).toMatchObject({ hp: 271, attack: 359 });
    expect(
      trainingStatsForAdviceAtLevel(baseStats, advice!, 100, {
        attack: 32,
      }).attack,
    ).toBeNull();
  });

  it("keeps custom IVs on Shedinja and uses the fixed one HP", () => {
    const shedinja = defensiveTrainingAdviceForStats(
      stats(100, 70, 50).map((stat) =>
        stat.name === "hp" ? { ...stat, value: 1 } : stat,
      ),
      "sword-shield",
    );
    expect(shedinja).not.toBeNull();
    expect(
      trainingStatsForAdviceAtLevel(
        [{ name: "hp", value: 1 }, { name: "attack", value: 100 }],
        shedinja!,
        50,
        { hp: 0, attack: 0 },
      ),
    ).toEqual({ hp: 1, attack: 105 });
  });
});

describe("training EV editor limits", () => {
  it("converts an advice spread to all six stats and resets to that recommendation", () => {
    const recommended = speedTrainingAdviceForStats(stats(130, 60, 100), "sword-shield");
    expect(recommended).not.toBeNull();
    const evs = trainingEvsFromAdvice(recommended!);
    expect(evs).toEqual({
      hp: 4,
      attack: 252,
      defense: 0,
      speed: 252,
      "special-defense": 0,
      "special-attack": 0,
    });
    expect(totalTrainingEvs(evs)).toBe(508);
  });

  it("limits each stat to 252 and the complete spread to 510", () => {
    const evs = {
      hp: 0,
      attack: 252,
      defense: 0,
      speed: 252,
      "special-defense": 4,
      "special-attack": 0,
    };
    expect(maxTrainingEvForStat(evs, "hp")).toBe(2);
    expect(trainingEvsWithStatValue(evs, "hp", 252).hp).toBe(2);
    expect(totalTrainingEvs(trainingEvsWithStatValue(evs, "hp", 2))).toBe(510);
    expect(trainingEvsWithStatValue(evs, "hp", Number.NaN).hp).toBe(0);
  });

  it("frees EV points when lowering another stat and never exceeds stat caps", () => {
    const full = {
      hp: 252,
      attack: 252,
      defense: 0,
      speed: 6,
      "special-defense": 0,
      "special-attack": 0,
    };
    expect(maxTrainingEvForStat(full, "defense")).toBe(0);
    const lowered = trainingEvsWithStatValue(full, "hp", 200);
    expect(maxTrainingEvForStat(lowered, "defense")).toBe(52);
    expect(trainingEvsWithStatValue(lowered, "defense", 252).defense).toBe(52);
    expect(totalTrainingEvs(trainingEvsWithStatValue(lowered, "defense", 252))).toBe(510);
  });
});

describe("defensiveTrainingAdviceForStats", () => {
  it("recommends a physical defense with Impish and a valid EV spread", () => {
    const advice = defensiveTrainingAdviceForStats(
      stats(100, 70, 50).map((stat) =>
        stat.name === "defense"
          ? { ...stat, value: 120 }
          : stat.name === "special-defense"
            ? { ...stat, value: 80 }
            : stat,
      ),
      "sword-shield",
    );

    expect(advice).toEqual({
      nature: "impish",
      increasedStat: "defense",
      decreasedStat: "special-attack",
      evs: [
        { stat: "hp", value: 252 },
        { stat: "defense", value: 252 },
        { stat: "special-defense", value: 4 },
      ],
    });
  });

  it("selects Bold, Careful, and Calm according to defenses and offense", () => {
    const baseStats = stats(70, 100, 50);
    const physicalDefense = baseStats.map((stat) =>
      stat.name === "defense"
        ? { ...stat, value: 120 }
        : stat.name === "special-defense"
          ? { ...stat, value: 80 }
          : stat,
    );
    const specialDefense = baseStats.map((stat) =>
      stat.name === "defense"
        ? { ...stat, value: 80 }
        : stat.name === "special-defense"
          ? { ...stat, value: 120 }
          : stat,
    );

    expect(
      defensiveTrainingAdviceForStats(physicalDefense, "sword-shield")?.nature,
    ).toBe("bold");
    expect(
      defensiveTrainingAdviceForStats(specialDefense, "sword-shield")?.nature,
    ).toBe("calm");
    expect(
      defensiveTrainingAdviceForStats(
        specialDefense.map((stat) =>
          stat.name === "attack" ? { ...stat, value: 110 } : stat,
        ),
        "sword-shield",
      )?.nature,
    ).toBe("careful");
  });

  it("uses HP and the chosen defense EVs, with four points in the other defense", () => {
    const advice = defensiveTrainingAdviceForStats(
      stats(100, 70, 50).map((stat) =>
        stat.name === "defense"
          ? { ...stat, value: 80 }
          : stat.name === "special-defense"
            ? { ...stat, value: 120 }
            : stat,
      ),
      "scarlet-violet",
    );

    expect(advice?.evs).toEqual([
      { stat: "hp", value: 252 },
      { stat: "special-defense", value: 252 },
      { stat: "defense", value: 4 },
    ]);
    expect(advice?.evs.reduce((sum, entry) => sum + entry.value, 0)).toBe(508);
  });

  it("does not invest EVs in HP for a one-HP Pokémon", () => {
    const advice = defensiveTrainingAdviceForStats(
      stats(100, 70, 50).map((stat) =>
        stat.name === "hp" ? { ...stat, value: 1 } : stat,
      ),
      "sword-shield",
    );

    expect(advice?.evs).toEqual([
      { stat: "defense", value: 252 },
      { stat: "special-defense", value: 252 },
      { stat: "speed", value: 4 },
    ]);
    expect(advice?.evs.some(({ stat }) => stat === "hp")).toBe(false);
  });

  it("uses Defense and physical nature deterministically when values tie", () => {
    const advice = defensiveTrainingAdviceForStats(
      stats(90, 90, 50),
      "sword-shield",
    );

    expect(advice?.nature).toBe("impish");
    expect(advice?.increasedStat).toBe("defense");
  });

  it("returns no advice when required defensive stats are missing or invalid", () => {
    expect(
      defensiveTrainingAdviceForStats(
        stats(100, 70, 50).filter((stat) => stat.name !== "special-defense"),
        "sword-shield",
      ),
    ).toBeNull();
    expect(
      defensiveTrainingAdviceForStats(
        stats(100, 70, 50).map((stat) =>
          stat.name === "defense" ? { ...stat, value: -1 } : stat,
        ),
        "sword-shield",
      ),
    ).toBeNull();
  });

  it.each([null, "lets-go-pikachu-lets-go-eevee", "legends-arceus"])(
    "does not provide defensive EV advice for %s",
    (game) => {
      expect(defensiveTrainingAdviceForStats(stats(100, 70, 50), game)).toBeNull();
    },
  );
});
describe("natures", () => {
  it("lists all 25 natures, five of them neutral", () => {
    expect(TRAINING_NATURES).toHaveLength(25);
    const neutral = TRAINING_NATURES.filter(
      (nature) => natureStatEffect(nature).increasedStat === "",
    );
    expect(neutral.sort()).toEqual([
      "bashful",
      "docile",
      "hardy",
      "quirky",
      "serious",
    ]);
  });

  it("raises and lowers the right stats", () => {
    expect(natureStatEffect("jolly")).toEqual({
      increasedStat: "speed",
      decreasedStat: "special-attack",
    });
    expect(natureStatEffect("quiet")).toEqual({
      increasedStat: "special-attack",
      decreasedStat: "speed",
    });
  });

  it("never raises and lowers the same stat, and never touches HP", () => {
    for (const nature of TRAINING_NATURES) {
      const { increasedStat, decreasedStat } = natureStatEffect(nature);
      if (increasedStat === "") continue;
      expect(increasedStat).not.toBe(decreasedStat);
      expect(increasedStat).not.toBe("hp");
      expect(decreasedStat).not.toBe("hp");
    }
  });

  it("has a label in every language", () => {
    for (const language of LANGUAGES) {
      for (const nature of TRAINING_NATURES) {
        expect(translate(language, `nature.${nature}`)).toBeTruthy();
      }
    }
  });
});

describe("speedTrainingAdviceForStats", () => {
  const base = (
    [hp, attack, defense, specialAttack, specialDefense, speed]: number[],
  ): PokemonStat[] => [
    { name: "hp", value: hp },
    { name: "attack", value: attack },
    { name: "defense", value: defense },
    { name: "special-attack", value: specialAttack },
    { name: "special-defense", value: specialDefense },
    { name: "speed", value: speed },
  ];

  it("suggests jolly with attack EVs for a fast physical attacker", () => {
    expect(
      speedTrainingAdviceForStats(base([108, 130, 95, 80, 85, 102]), "sword-shield"),
    ).toEqual({
      nature: "jolly",
      increasedStat: "speed",
      decreasedStat: "special-attack",
      focus: "offensive",
      evs: [
        { stat: "speed", value: 252 },
        { stat: "attack", value: 252 },
        { stat: "hp", value: 4 },
      ],
    });
  });

  it("suggests timid with special attack EVs for a fast special attacker", () => {
    const advice = speedTrainingAdviceForStats(
      base([70, 60, 65, 130, 70, 110]),
      "scarlet-violet",
    );
    expect(advice?.nature).toBe("timid");
    expect(advice?.decreasedStat).toBe("attack");
    expect(advice?.focus).toBe("offensive");
    expect(advice?.evs).toContainEqual({ stat: "special-attack", value: 252 });
  });

  it("puts the rest into bulk for a Pokémon that is bulkier than it hits", () => {
    const advice = speedTrainingAdviceForStats(
      base([95, 60, 115, 40, 105, 50]),
      "sword-shield",
    );
    expect(advice).toMatchObject({
      nature: "jolly",
      increasedStat: "speed",
      focus: "defensive",
      evs: [
        { stat: "speed", value: 252 },
        { stat: "hp", value: 252 },
        { stat: "defense", value: 4 },
      ],
    });
  });

  it("never wastes HP EVs on a 1 HP Pokémon", () => {
    const advice = speedTrainingAdviceForStats(
      base([1, 5, 200, 5, 200, 40]),
      "sword-shield",
    );
    expect(advice?.focus).toBe("defensive");
    expect(advice?.evs.some(({ stat }) => stat === "hp")).toBe(false);
  });

  it("stays within the EV limits and has no suggestion without EV training", () => {
    const advice = speedTrainingAdviceForStats(
      base([108, 130, 95, 80, 85, 102]),
      "sword-shield",
    );
    expect(totalTrainingEvs(trainingEvsFromAdvice(advice!))).toBe(508);
    expect(speedTrainingAdviceForStats(base([1, 1, 1, 1, 1, 1]), "legends-arceus")).toBeNull();
    expect(speedTrainingAdviceForStats(base([1, 1, 1, 1, 1, 1]).slice(1), "sword-shield")).toBeNull();
  });
});
