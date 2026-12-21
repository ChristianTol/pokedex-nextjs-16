import type { EvolutionMethod, EvolutionNode } from "@/lib/pokeapi/detail/types";
import { methodsForGame } from "@/lib/pokedex/evolution";
import { NAMES } from "./data";

/**
 * Species PKHeX only accepts with a counter in the file (strikes landed, damage
 * taken, …) or a form we cannot make; a hatched Pokémon cannot have these.
 */
const COUNTER_SPECIES = new Set(
  [
    "Sirfetch’d", "Runerigus", "Wyrdeer", "Basculegion", "Overqwil", "Annihilape", "Kingambit",
  ].map((name) => NAMES.species.indexOf(name)),
);

export type EvolutionRequirement =
  | { minLevel: number }
  | { blocked: "trade" | "special" | "unreachable" };

/** Trade and shed evolutions need another trainer, Union Circle needs a second player. */
function isPossibleOnOwn(method: EvolutionMethod): boolean {
  return (
    method.trigger !== "trade" &&
    method.trigger !== "shed" &&
    !method.multiplayer &&
    // A regional form evolves into a regional form; we only make the normal form.
    !method.requiredForm &&
    !method.evolvedForm
  );
}

/** The line from `node` down to `target`, `node` first; null when it is not in it. */
export function pathTo(node: EvolutionNode, target: number): EvolutionNode[] | null {
  if (node.id === target) return [node];
  for (const next of node.evolvesTo) {
    const rest = pathTo(next, target);
    if (rest) return [node, ...rest];
  }
  return null;
}

/**
 * What it takes for an egg that hatched as `hatchSpecies` to become `target`
 * on its own: the lowest level it can be, or why it cannot. Every step takes
 * at least one level on top of the Lv. 1 it hatches at, which is more than
 * some evolutions need and never less.
 */
export function evolutionRequirement(
  root: EvolutionNode,
  hatchSpecies: number,
  target: number,
  game: string | null,
  /** The level the first stage is at; an egg hatches at 1. */
  startLevel = 1,
): EvolutionRequirement {
  const path = pathTo(root, target);
  const start = path?.findIndex((node) => node.id === hatchSpecies) ?? -1;
  if (!path || start === -1) return { blocked: "unreachable" };
  if (COUNTER_SPECIES.has(target)) return { blocked: "special" };

  let level = startLevel;
  for (const node of path.slice(start + 1)) {
    const methods = methodsForGame(node.methods, game);
    const possible = methods.filter(isPossibleOnOwn);
    if (possible.length === 0) {
      return { blocked: methods.some((method) => method.trigger === "trade") ? "trade" : "special" };
    }
    const reached = possible.map((method) => Math.max(level + 1, method.level ?? 0));
    level = Math.min(...reached);
  }
  return { minLevel: level };
}
