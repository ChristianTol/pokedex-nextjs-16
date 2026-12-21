/** EXP growth groups as the personal tables number them. */
const GROWTH = {
  mediumFast: 0,
  erratic: 1,
  fluctuating: 2,
  mediumSlow: 3,
  fast: 4,
  slow: 5,
} as const;

export const MAX_LEVEL = 100;

/** The EXP a Pokémon has when it reaches `level`. */
export function expForLevel(growth: number, level: number): number {
  const n = level;
  const cube = n ** 3;
  switch (growth) {
    case GROWTH.erratic:
      if (n <= 50) return Math.floor((cube * (100 - n)) / 50);
      if (n <= 68) return Math.floor((cube * (150 - n)) / 100);
      if (n <= 98) return Math.floor((cube * Math.floor((1911 - 10 * n) / 3)) / 500);
      return Math.floor((cube * (160 - n)) / 100);
    case GROWTH.fluctuating:
      if (n <= 15) return Math.floor((cube * (Math.floor((n + 1) / 3) + 24)) / 50);
      if (n <= 35) return Math.floor((cube * (n + 14)) / 50);
      return Math.floor((cube * (Math.floor(n / 2) + 32)) / 50);
    case GROWTH.mediumSlow:
      return Math.max(0, Math.floor((6 * cube) / 5) - 15 * n * n + 100 * n - 140);
    case GROWTH.fast:
      return Math.floor((4 * cube) / 5);
    case GROWTH.slow:
      return Math.floor((5 * cube) / 4);
    default:
      return cube;
  }
}

/**
 * The EXP to store for a level. PKHeX calls a Pokémon "fishy" when its EXP is
 * exactly the threshold of a level it did not hatch or get caught at, as
 * nobody levels up to the exact point; one extra point avoids that. At level
 * 100 the EXP must be the exact maximum.
 */
export function storedExp(growth: number, level: number): number {
  const base = expForLevel(growth, level);
  return level >= MAX_LEVEL || level === 1 ? base : base + 1;
}
