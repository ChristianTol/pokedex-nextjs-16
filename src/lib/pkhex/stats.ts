/** Natures in the order the games number them: Hardy, Lonely, Brave, … Quirky. */
export const NATURE_ORDER = [
  "hardy", "lonely", "brave", "adamant", "naughty",
  "bold", "docile", "relaxed", "impish", "lax",
  "timid", "hasty", "serious", "jolly", "naive",
  "modest", "mild", "quiet", "bashful", "rash",
  "calm", "gentle", "sassy", "careful", "quirky",
] as const;

export function natureIndex(nature: string): number | null {
  const index = (NATURE_ORDER as readonly string[]).indexOf(nature);
  return index === -1 ? null : index;
}

/** The six stats in the order the files store them. */
export const FILE_STATS = ["hp", "attack", "defense", "speed", "special-attack", "special-defense"] as const;

/**
 * Each nature raises one of Attack, Defense, Speed, Special Attack, Special
 * Defense and lowers one; the number is 5 × raised + lowered.
 */
function natureModifier(nature: number, statIndex: number): number {
  const order = [1, 2, 3, 4, 5]; // FILE_STATS index of Attack, Defense, Speed, SpA, SpD
  const raised = order[Math.floor(nature / 5)];
  const lowered = order[nature % 5];
  if (raised === lowered) return 100;
  if (statIndex === raised) return 110;
  if (statIndex === lowered) return 90;
  return 100;
}

/** The six stats (file order) of a Pokémon; `base`, `ivs` and `evs` are in file order too. */
export function calculateStats(
  base: readonly number[],
  ivs: readonly number[],
  evs: readonly number[],
  level: number,
  nature: number,
): number[] {
  return base.map((value, index) => {
    const raw = Math.floor(((2 * value + ivs[index] + Math.floor(evs[index] / 4)) * level) / 100);
    if (index === 0) return value === 1 ? 1 : raw + level + 10; // Shedinja keeps 1 HP
    return Math.floor(((raw + 5) * natureModifier(nature, index)) / 100);
  });
}
