import type { Matchups } from "./matchups";

/**
 * Abilities that change what a type does to the Pokémon, as the multiplier
 * they put on the damage of an attacking type (0 = immune, 0.5 = half).
 * Abilities with other conditions (Wonder Guard, Fluffy, ...) are left out.
 */
export const DEFENSIVE_ABILITIES: Readonly<
  Record<string, Readonly<Record<string, number>>>
> = {
  levitate: { ground: 0 },
  "earth-eater": { ground: 0 },
  "flash-fire": { fire: 0 },
  "well-baked-body": { fire: 0 },
  "water-absorb": { water: 0 },
  "storm-drain": { water: 0 },
  "dry-skin": { water: 0 },
  "volt-absorb": { electric: 0 },
  "lightning-rod": { electric: 0 },
  "motor-drive": { electric: 0 },
  "sap-sipper": { grass: 0 },
  "thick-fat": { fire: 0.5, ice: 0.5 },
  heatproof: { fire: 0.5 },
  "water-bubble": { fire: 0.5 },
  "purifying-salt": { ghost: 0.5 },
};

/** The damage multipliers with an ability's effect laid over them. */
export function applyDefenseAbility(
  defense: Record<string, number>,
  ability: string | null | undefined,
): Record<string, number> {
  const effect = ability ? DEFENSIVE_ABILITIES[ability] : undefined;
  if (!effect) return defense;
  const result = { ...defense };
  for (const [type, multiplier] of Object.entries(effect)) {
    result[type] = multiplier === 0 ? 0 : (result[type] ?? 1) * multiplier;
  }
  return result;
}

/**
 * The ability (of those the Pokémon can have) that takes the most damage
 * away from it; null when none of them helps. The first one wins a tie.
 */
export function bestDefenseAbility(
  defense: Record<string, number>,
  abilities: readonly string[],
): string | null {
  let best: string | null = null;
  let bestGain = 0;
  for (const ability of abilities) {
    if (!DEFENSIVE_ABILITIES[ability]) continue;
    const changed = applyDefenseAbility(defense, ability);
    const gain = Object.keys(changed).reduce(
      (sum, type) => sum + ((defense[type] ?? 1) - changed[type]),
      0,
    );
    if (gain > bestGain) {
      best = ability;
      bestGain = gain;
    }
  }
  return best;
}

/** The matchups with an ability's effect on the defense. */
export function withDefenseAbility(
  matchups: Matchups,
  ability: string | null | undefined,
): Matchups {
  const defense = applyDefenseAbility(matchups.defense, ability);
  return defense === matchups.defense ? matchups : { ...matchups, defense };
}
