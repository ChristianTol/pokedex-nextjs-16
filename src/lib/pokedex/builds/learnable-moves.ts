import type { MoveInfo, PokemonMoves } from "@/lib/pokeapi/moves";

/**
 * Every move of the list that the Pokémon learns by level, tutor, machine or
 * (unless `eggMoves` is false) breeding.
 */
export function learnableMoves(
  moves: PokemonMoves,
  { eggMoves = true }: { eggMoves?: boolean } = {},
): MoveInfo[] {
  const names = new Set([
    ...moves.levelUp.map(({ move }) => move),
    ...moves.tutor,
    ...moves.machine,
    ...(eggMoves ? moves.egg : []),
  ]);
  const knownMoves = new Map(
    Object.values(moves.moves).map((move) => [move.name, move]),
  );
  return [...knownMoves.values()].filter((move) => names.has(move.name));
}
