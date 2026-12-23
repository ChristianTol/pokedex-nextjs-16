import { NAMES, canHatchAsEgg, speciesData } from "./data";
import { baseMoves } from "./build";
import type { PkhexGame } from "./games";
import { nameKey } from "./name-key";
import type { PkhexRules } from "./rules-client";

export type { PkhexRules };

/** The rules of a species in a game; null when no file can be made of it there, so nothing is limited. */
export function pkhexRules(game: PkhexGame, species: number, form = 0): PkhexRules | null {
  const data = speciesData(game, species, form);
  if (!data) return null;
  const moves: Record<string, number> = {};
  const allow = (id: number, level: number) => {
    const key = nameKey(NAMES.moves[id] ?? "");
    if (key && !(key in moves && moves[key] <= level)) moves[key] = level;
  };

  for (const [id, at] of data.levelUp) allow(id, Math.max(1, at));
  data.tm.forEach((id) => allow(id, 1));

  if (game === "za") {
    // Wild Pokémon: no eggs, no tutors; a hidden ability does not come from the wild.
    return { moves, abilities: abilityKeys(data.abilities.slice(0, 2)) };
  }

  data.tr?.forEach((id) => allow(id, 1));
  data.tutor?.forEach((id) => allow(id, 1));
  const hatch = speciesData(game, data.hatchSpecies, data.hatchForm);
  if (!hatch || !canHatchAsEgg(data.hatchSpecies) || (form !== 0 && !data.regional)) return null;
  // A starting move the evolved Pokémon no longer learns cannot be told apart from an egg move in the file.
  const start = baseMoves(hatch);
  hatch.eggMoves.filter((id) => !start.includes(id)).forEach((id) => allow(id, 1));
  const hiddenOnEgg = data.hatchSpecies !== NAMES.species.indexOf("Phione");
  return { moves, abilities: abilityKeys(hiddenOnEgg ? data.abilities : data.abilities.slice(0, 2)) };
}

function abilityKeys(ids: readonly number[]): string[] {
  return [...new Set(ids.map((id) => nameKey(NAMES.abilities[id] ?? "")).filter(Boolean))];
}
