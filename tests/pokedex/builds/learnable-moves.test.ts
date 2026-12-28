import { describe, expect, it } from "vitest";
import type { MoveInfo, PokemonMoves } from "@/lib/pokeapi/moves";
import { learnableMoves } from "@/lib/pokedex/builds/learnable-moves";

const info = (name: string) => ({ name }) as MoveInfo;

const moves: PokemonMoves = {
  games: ["sword-shield"],
  game: "sword-shield",
  levelUp: [{ move: "ember", level: 1 }],
  tutor: ["u-turn"],
  machine: ["flamethrower"],
  egg: ["high-jump-kick", "sucker-punch"],
  moves: Object.fromEntries(
    ["ember", "u-turn", "flamethrower", "high-jump-kick", "sucker-punch"].map(
      (name) => [name, info(name)],
    ),
  ),
};

describe("learnableMoves", () => {
  it("includes egg moves", () => {
    expect(learnableMoves(moves).map(({ name }) => name)).toEqual([
      "ember",
      "u-turn",
      "flamethrower",
      "high-jump-kick",
      "sucker-punch",
    ]);
  });

  it("can leave egg moves out", () => {
    expect(
      learnableMoves(moves, { eggMoves: false }).map(({ name }) => name),
    ).not.toContain("high-jump-kick");
  });
});
