/**
 * The random numbers behind a wild Pokémon of Legends: Z-A, as PKHeX's
 * LumioseRNG draws them: one 64-bit seed gives the EC, the PID, the IVs, the
 * ability, the gender, the nature and the size, in that order. PKHeX only
 * accepts a wild Pokémon whose values are exactly what a seed gives, so a file
 * has to be made from one.
 *
 * The generator is Xoroshiro128+ with its two 64-bit halves kept as pairs of
 * unsigned 32-bit numbers, which is several times faster than BigInt, and the
 * search for a seed that fits a build tries a lot of them.
 */

const CONSTANT_HIGH = 0x82a2b175;
const CONSTANT_LOW = 0x229d6a5b;

export class Xoroshiro128Plus {
  private s0h: number;
  private s0l: number;
  private s1h = CONSTANT_HIGH;
  private s1l = CONSTANT_LOW;
  /** Low 32 bits of the last result; the high ones are never used. */
  low = 0;

  constructor(seedHigh: number, seedLow: number) {
    this.s0h = seedHigh >>> 0;
    this.s0l = seedLow >>> 0;
  }

  next(): void {
    const ah = this.s0h;
    const al = this.s0l;
    const bh = this.s1h;
    const bl = this.s1l;
    this.low = (al + bl) >>> 0;
    const xh = (bh ^ ah) >>> 0;
    const xl = (bl ^ al) >>> 0;
    this.s0h = (((ah << 24) | (al >>> 8)) ^ xh ^ ((xh << 16) | (xl >>> 16))) >>> 0;
    this.s0l = (((al << 24) | (ah >>> 8)) ^ xl ^ (xl << 16)) >>> 0;
    this.s1h = ((xl << 5) | (xh >>> 27)) >>> 0;
    this.s1l = ((xh << 5) | (xl >>> 27)) >>> 0;
  }

  /** A number in [0, max) the way the game takes it: masked to the bits of max - 1, drawn again when too large. */
  nextInt(max: number): number {
    const bits = 32 - Math.clz32(max - 1);
    const mask = bits >= 32 ? 0xffffffff : (1 << bits) - 1;
    for (;;) {
      this.next();
      const value = (this.low & mask) >>> 0;
      if (value < max) return value;
    }
  }
}

const UINT32 = 0xffffffff;
const SHINY_XOR_LIMIT = 16;

function shinyXor(a: number, b: number): number {
  const value = (a ^ b) >>> 0;
  return (value ^ (value >>> 16)) & 0xffff;
}

/** The gender ratios that are not fixed, and the percentage of draws that is female. */
export const FEMALE_PERCENT: Record<number, number> = { 31: 12, 63: 25, 127: 50, 191: 75, 225: 89 };

export const RATIO_MALE_ONLY = 0;
export const RATIO_FEMALE_ONLY = 254;
export const RATIO_GENDERLESS = 255;

/** Whether the game draws a gender for a ratio, or fixes it. */
export function isKnownGenderRatio(ratio: number): boolean {
  return ratio === RATIO_MALE_ONLY || ratio === RATIO_FEMALE_ONLY || ratio === RATIO_GENDERLESS || ratio in FEMALE_PERCENT;
}

export type SeedParams = {
  /** The ratio byte of the encounter: of the species, or fixed by the slot. */
  genderRatio: number;
  /** The trainer ID as stored: TID in the low half, SID in the high half. */
  id32: number;
  /** Looks for a shiny Pokémon instead of one that is not. */
  shiny?: boolean;
};

/** What a build asks of the seed; a missing value takes whatever comes. */
export type SeedWish = {
  /** HP, Attack, Defense, Sp. Atk, Sp. Def, Speed (the order the game draws them in); null is any. */
  ivs?: readonly (number | null)[];
  /** The same order: an IV that has to lie between two values (inclusive); null is any. */
  ranges?: readonly (readonly [number, number] | null)[];
  /** 0 is the first ability, 1 the second. */
  ability?: 0 | 1;
  gender?: 0 | 1;
  /** One of the 25 natures. */
  nature?: number;
};

export type SeedValues = {
  ec: number;
  pid: number;
  ivs: number[];
  /** 0 is the first ability, 1 the second. */
  ability: 0 | 1;
  gender: 0 | 1 | 2;
  nature: number;
  scale: number;
};

/**
 * The Pokémon a seed gives, or null when it does not fit the wish or is not
 * shiny / is shiny against what `params.shiny` asks.
 */
export function valuesOfSeed(
  seedHigh: number,
  seedLow: number,
  params: SeedParams,
  wish: SeedWish = {},
): SeedValues | null {
  const rand = new Xoroshiro128Plus(seedHigh, seedLow);
  const ec = rand.nextInt(UINT32);
  const fakeId = rand.nextInt(UINT32);
  let pid = rand.nextInt(UINT32);
  // One roll for shininess, against a made-up trainer; the roll decides, and the game then makes the PID fit the real trainer.
  const xor = shinyXor(pid, fakeId);
  const rolledShiny = xor < SHINY_XOR_LIMIT;
  if (rolledShiny !== !!params.shiny) return null;
  if (rolledShiny) {
    if (shinyXor(pid, params.id32) >= SHINY_XOR_LIMIT) {
      const low = pid & 0xffff;
      const tid = params.id32 & 0xffff;
      const sid = params.id32 >>> 16;
      pid = ((((xor === 0 ? 0 : 1) ^ tid ^ sid ^ low) << 16) | low) >>> 0;
    }
  } else if (shinyXor(pid, params.id32) < SHINY_XOR_LIMIT) {
    pid = (pid ^ 0x1000_0000) >>> 0;
  }

  const ivs: number[] = [];
  for (let stat = 0; stat < 6; stat++) {
    const iv = rand.nextInt(32);
    const wanted = wish.ivs?.[stat];
    if (wanted !== undefined && wanted !== null && wanted !== iv) return null;
    const range = wish.ranges?.[stat];
    if (range && (iv < range[0] || iv > range[1])) return null;
    ivs.push(iv);
  }

  const ability = rand.nextInt(2) as 0 | 1;
  if (wish.ability !== undefined && wish.ability !== ability) return null;

  let gender: 0 | 1 | 2;
  if (params.genderRatio === RATIO_GENDERLESS) gender = 2;
  else if (params.genderRatio === RATIO_FEMALE_ONLY) gender = 1;
  else if (params.genderRatio === RATIO_MALE_ONLY) gender = 0;
  else gender = rand.nextInt(100) < FEMALE_PERCENT[params.genderRatio] ? 1 : 0;
  if (wish.gender !== undefined && wish.gender !== gender) return null;

  const nature = rand.nextInt(25);
  if (wish.nature !== undefined && wish.nature !== nature) return null;

  // Size: two draws, a triangular spread.
  const scale = rand.nextInt(0x81) + rand.nextInt(0x80);
  return { ec, pid, ivs, ability, gender, nature, scale };
}

/**
 * Looks for a seed that fits the wish by trying random ones; null after
 * `attempts`. `random` gives unsigned 32-bit numbers.
 */
export function findSeed(
  random: () => number,
  params: SeedParams,
  wish: SeedWish,
  attempts: number,
): { seedHigh: number; seedLow: number; values: SeedValues } | null {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const seedHigh = random() >>> 0;
    const seedLow = random() >>> 0;
    const values = valuesOfSeed(seedHigh, seedLow, params, wish);
    if (values) return { seedHigh, seedLow, values };
  }
  return null;
}
