import type { PokemonMoves } from "@/lib/pokeapi/moves";
import { nameKey } from "./name-key";

/**
 * What a Pokémon file of a species can hold in a game, by the names PokéAPI
 * and PKHeX share (see `nameKey`): the moves with the lowest level they are
 * allowed from, and the abilities. Small enough for the browser, unlike the
 * data it is made from.
 */
export type PkhexRules = {
  moves: Record<string, number>;
  abilities: string[];
};

/** Whether a move is allowed at a level; `rules` null (unknown) allows everything. */
export function moveAllowed(rules: PkhexRules | null, name: string, level: number): boolean {
  if (!rules) return true;
  const from = rules.moves[nameKey(name)];
  return from !== undefined && from <= level;
}

export function abilityAllowed(rules: PkhexRules | null, name: string): boolean {
  return !rules || rules.abilities.includes(nameKey(name));
}

/** The moves of a Pokémon without the ones a file cannot hold at this level. */
export function movesAllowedByRules(
  moves: PokemonMoves,
  rules: PkhexRules | null,
  level: number,
): PokemonMoves {
  if (!rules) return moves;
  const allowed = (name: string) => moveAllowed(rules, name, level);
  return {
    ...moves,
    levelUp: moves.levelUp.filter(({ move }) => allowed(move)),
    tutor: moves.tutor.filter(allowed),
    machine: moves.machine.filter(allowed),
    egg: moves.egg.filter(allowed),
    moves: Object.fromEntries(Object.entries(moves.moves).filter(([, move]) => allowed(move.name))),
  };
}
