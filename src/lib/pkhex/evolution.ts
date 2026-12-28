import type { EvolutionMethod, EvolutionNode } from "@/lib/pokeapi/detail/types";
import { methodsForGame } from "@/lib/pokedex/detail/evolution";
import { NAMES } from "./data";
import { formNumberOrNormal } from "./forms";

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

/** The region a game is in: an evolution that needs another region cannot happen there. */
const GAME_REGION: Record<string, string> = {
  "sword-shield": "galar",
  "the-isle-of-armor": "galar",
  "the-crown-tundra": "galar",
  "scarlet-violet": "paldea",
  "the-teal-mask": "paldea",
  "the-indigo-disk": "paldea",
};

/** Trade and shed evolutions need another trainer, Union Circle needs a second player. */
function isPossibleOnOwn(method: EvolutionMethod, game: string | null): boolean {
  return (
    method.trigger !== "trade" &&
    method.trigger !== "shed" &&
    !method.multiplayer &&
    // An evolution that is for another region (Alola, Hisui) cannot happen in this game.
    (!method.region || method.region === (game ? GAME_REGION[game] : undefined))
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

/** The forms of the first stage the egg hatched as and of the Pokémon it has to become. */
export type EvolutionForms = { hatchForm: number; targetForm: number };

/**
 * What it takes for an egg that hatched as `hatchSpecies` to become `target`
 * on its own: the lowest level it can be, or why it cannot. Every step takes
 * at least one level on top of the Lv. 1 it hatches at, which is more than
 * some evolutions need and never less.
 *
 * A regional form evolves in a way of its own, which PokéAPI marks with the form that evolves and the form it
 * becomes. A way that names no form is for the normal form, or for a form that stays the same.
 */
export function evolutionRequirement(
  root: EvolutionNode,
  hatchSpecies: number,
  target: number,
  game: string | null,
  /** The level the first stage is at; an egg hatches at 1. */
  startLevel = 1,
  forms: EvolutionForms = { hatchForm: 0, targetForm: 0 },
): EvolutionRequirement {
  const path = pathTo(root, target);
  const start = path?.findIndex((node) => node.id === hatchSpecies) ?? -1;
  if (!path || start === -1) return { blocked: "unreachable" };
  if (COUNTER_SPECIES.has(target)) return { blocked: "special" };

  const steps = path.slice(start + 1);
  let blocked: "trade" | "special" = "special";
  let sawTrade = false;

  /** The lowest level when the Pokémon of `previous` (in form `form`) evolves along the steps from `index`; null when it cannot. */
  function climb(index: number, previous: EvolutionNode, form: number, level: number): number | null {
    if (index === steps.length) return level;
    const node = steps[index];
    const last = index === steps.length - 1;
    const methods = methodsForGame(node.methods, game);
    if (methods.some((method) => method.trigger === "trade")) sawTrade = true;
    let best: number | null = null;
    for (const method of methods) {
      if (!isPossibleOnOwn(method, game)) continue;
      // The way is for the form that evolves, or for any when it names none and the form stays.
      if (method.requiredForm !== undefined && formNumberOrNormal(method.requiredForm, previous.id) !== form) continue;
      // A way that names the form that evolves but not the one it becomes leads to the normal form (Perrserker, Obstagoon).
      const becomes =
        method.evolvedForm !== undefined
          ? formNumberOrNormal(method.evolvedForm, node.id)
          : method.requiredForm !== undefined
            ? 0
            : form;
      if (last && becomes !== forms.targetForm) continue;
      const reached = climb(index + 1, node, becomes, Math.max(level + 1, method.level ?? 0));
      if (reached !== null && (best === null || reached < best)) best = reached;
    }
    return best;
  }

  const level = climb(0, path[start], forms.hatchForm, startLevel);
  if (level === null) {
    blocked = sawTrade ? "trade" : "special";
    return { blocked };
  }
  return { minLevel: level };
}
