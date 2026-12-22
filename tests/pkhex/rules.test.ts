import { describe, expect, it } from "vitest";
import { buildPokemonFile } from "@/lib/pkhex/build";
import { NAMES, speciesData } from "@/lib/pkhex/data";
import { nameKey } from "@/lib/pkhex/name-key";
import { pkhexRules } from "@/lib/pkhex/rules";
import { abilityAllowed, moveAllowed } from "@/lib/pkhex/rules-client";
import { buildZaFile } from "@/lib/pkhex/za";

function seeded(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
}
const environment = () => ({ random: seeded(5), now: new Date("2026-12-20T12:00:00Z") });
const idOfKey = (key: string) => NAMES.moves.findIndex((name) => nameKey(name) === key);

describe("PKHeX rules of a species", () => {
  it("allow exactly the moves a file can be made with (Sword/Shield and Scarlet/Violet)", () => {
    for (const game of ["swsh", "sv"] as const) {
      for (const species of [1, 25, 133, 448]) {
        const rules = pkhexRules(game, species);
        if (!rules) continue;
        const accepted = new Set<number>();
        const refused = new Set<number>();
        for (let id = 1; id < NAMES.moves.length; id++) {
          const key = nameKey(NAMES.moves[id]);
          if (idOfKey(key) !== id) continue; // a name two moves share
          const result = buildPokemonFile(
            {
              game, species, level: 100, nature: "adamant", evs: {}, ivs: {},
              moves: [{ id, pp: 10 }], evolution: { minLevel: 1 },
            },
            environment(),
          );
          const issues = result.ok ? [] : result.issues.map((issue) => issue.code);
          (issues.includes("move-not-learnable") ? refused : accepted).add(id);
        }
        for (const id of accepted) expect(moveAllowed(rules, NAMES.moves[id], 100), `${game} ${species} ${NAMES.moves[id]}`).toBe(true);
        for (const id of refused) expect(moveAllowed(rules, NAMES.moves[id], 100), `${game} ${species} ${NAMES.moves[id]}`).toBe(false);
        expect(accepted.size).toBeGreaterThan(10);
      }
    }
  });

  it("allow exactly the moves a Legends: Z-A file can be made with", () => {
    for (const species of [25, 133, 448]) {
      const rules = pkhexRules("za", species)!;
      let accepted = 0;
      for (let id = 1; id < NAMES.moves.length; id++) {
        if (idOfKey(nameKey(NAMES.moves[id])) !== id) continue;
        const result = buildZaFile(
          {
            species, level: 100, nature: "adamant", evs: {}, ivs: {}, moves: [{ id, pp: 10 }],
            line: [species], evolutionFrom: () => ({ minLevel: 1 }),
          },
          environment(),
        );
        const learnable = !result.ok && result.issues.some((issue) => issue.code === "move-not-learnable");
        expect(moveAllowed(rules, NAMES.moves[id], 100), `${species} ${NAMES.moves[id]}`).toBe(!learnable);
        if (!learnable) accepted++;
      }
      expect(accepted).toBeGreaterThan(10);
    }
  });

  it("only allow a level-up move from its level", () => {
    const rules = pkhexRules("za", 25)!;
    const [id, at] = speciesData("za", 25)!.levelUp.find(([, level]) => level > 10)!;
    expect(moveAllowed(rules, NAMES.moves[id], at - 1)).toBe(false);
    expect(moveAllowed(rules, NAMES.moves[id], at)).toBe(true);
    expect(moveAllowed(null, "anything", 1)).toBe(true);
  });

  it("leave out the hidden ability of a wild Pokémon, and keep it for hatched ones", () => {
    const za = speciesData("za", 25)!;
    expect(abilityAllowed(pkhexRules("za", 25), NAMES.abilities[za.abilities[2]])).toBe(false);
    const sv = speciesData("sv", 133)!;
    expect(abilityAllowed(pkhexRules("sv", 133), NAMES.abilities[sv.abilities[2]])).toBe(true);
  });

  it("take the machine moves of Legends: Z-A from PKHeX's list at the right place", () => {
    // Venusaur learns these by TM; a list that is off by a few places gives it Ice Punch and Hurricane instead.
    const venusaur = pkhexRules("za", 3)!;
    for (const move of ["earthquake", "toxic", "earth-power", "energy-ball", "sludge-bomb", "giga-drain"]) {
      expect(moveAllowed(venusaur, move, 50), move).toBe(true);
    }
    for (const move of ["ice-punch", "hurricane", "fire-punch"]) {
      expect(moveAllowed(venusaur, move, 100), move).toBe(false);
    }
  });
});
