import { FEMALE_PERCENT, RATIO_FEMALE_ONLY, RATIO_GENDERLESS, RATIO_MALE_ONLY, Xoroshiro128Plus } from "./lumiose";

/**
 * A Tera Raid Pokémon of Scarlet/Violet, as PKHeX's Tera9RNG and Encounter9RNG make it: one 32-bit raid
 * seed decides which raid it is (stars and opponent), and then the EC, PID, IVs, ability, gender,
 * nature, size and Tera type, in that order. PKHeX only calls such a Pokémon legal when its values
 * are what the seed gives, so a file has to be made from one.
 */
export type RaidEncounter = {
  stars: number;
  /** The weight of this encounter among the raids of its stars. */
  rate: number;
  /** The weights of all encounters before this one, in Scarlet and Violet; -1 when that game has not got it. */
  minScarlet: number;
  minViolet: number;
  /** 0 Paldea, 1 Kitakami, 2 Blueberry. */
  map: number;
  flawless: number;
  /** 1 first, 2 second, 4 hidden, 0 for one of the first two, -1 for any of the three. */
  ability: number;
  /** 0 male, 1 female, 2 genderless; -1 when it is left to the seed. */
  gender: number;
  /** The Tera type of the raid: 0 the type of the species, 1 any, 2 and up a type (type + 2). */
  tera: number;
  shinyNever: boolean;
};

export type RaidWish = {
  /** The IVs wanted, in the order of the file. */
  ivs: readonly number[];
  /** A wanted 31 does not have to come from the seed when it can be hyper trained. */
  hyperTrain: boolean;
  nature: number;
  /** A nature without a mint has to come from the seed. */
  natureNeedsSeed: boolean;
  /** The ability number the file will have (1, 2 or 4). */
  abilityNumber: number;
  shiny: boolean;
  tid16: number;
  sid16: number;
  /** The gender ratio byte of the species. */
  genderRatio: number;
  /** The types of the species (0 to 17). */
  types: readonly [number, number];
};

export type RaidSeed = {
  seed: number;
  ec: number;
  pid: number;
  /** In the order of the file: HP, Atk, Def, Spe, SpA, SpD. */
  ivs: number[];
  /** 1, 2 or 4. */
  ability: number;
  gender: number;
  nature: number;
  height: number;
  weight: number;
  scale: number;
  /** The original Tera type, 0 to 17 (99 for Stellar). */
  tera: number;
  /** How many wanted IVs the seed does not give (and hyper training does not make up). */
  ivMisses: number;
  /** Whether the nature the build needs a seed for is not the seed's. */
  natureMiss: boolean;
};

const MAX_IV = 31;
const MAX_SEEDS = 4_000_000;
const TWO_SEEDS_EC = 0xf8572ebe;
const UINT32 = 0xffffffff;
const SHINY_LIMIT = 16;
const FILE_INDEX = [0, 1, 2, 5, 3, 4];
const STELLAR_GEM = 101;

/** The most a raid of this many stars weighs, for Scarlet and for Violet, by map. */
const RATE_TOTAL: Record<number, Record<number, [number, number]>> = {
  0: { 1: [5800, 5800], 2: [5300, 5300], 3: [7400, 7400], 4: [8800, 8700], 5: [9100, 9100], 6: [6500, 6500] },
  1: { 1: [1500, 1500], 2: [1500, 1500], 3: [2500, 2500], 4: [2100, 2100], 5: [2250, 2250], 6: [2475, 2574] },
  2: { 1: [1100, 1100], 2: [1100, 1100], 3: [2000, 2000], 4: [1900, 1900], 5: [2100, 2100], 6: [2600, 2600] },
};

function starRollAllows(roll: number, stars: number): boolean {
  switch (stars) {
    case 1:
      return roll <= 80;
    case 2:
      return (roll <= 70 && roll > 20) || roll > 80;
    case 4:
      return roll > 30;
    case 5:
      return roll > 70;
    default:
      return true;
  }
}

/** Whether the raid seed gives this encounter: the number of stars and then the opponent. */
export function seedGivesEncounter(seed: number, raid: RaidEncounter): boolean {
  const rand = new Xoroshiro128Plus(0, seed);
  if (raid.stars < 6 && !starRollAllows(rand.nextInt(100), raid.stars)) return false;
  const totals = RATE_TOTAL[raid.map]?.[raid.stars];
  if (!totals) return false;
  const roll = (max: number) => {
    const copy = new Xoroshiro128Plus(0, seed);
    if (raid.stars < 6) copy.nextInt(100);
    return copy.nextInt(max);
  };
  const within = (min: number, max: number) => min >= 0 && (roll(max) - min) >>> 0 < raid.rate;
  return within(raid.minScarlet, totals[0]) || within(raid.minViolet, totals[1]);
}

const shinyXor = (a: number, b: number) => {
  const x = (a ^ b) >>> 0;
  return ((x >>> 16) ^ (x & 0xffff)) & 0xffff;
};

/** What the seed gives, or null when the raid cannot be this seed or the seed cannot give what is asked (shiny, gender). */
function valuesOfRaidSeed(seed: number, raid: RaidEncounter, wish: RaidWish): RaidSeed | null {
  const rand = new Xoroshiro128Plus(0, seed);
  const ec = rand.nextInt(UINT32);
  if (ec === TWO_SEEDS_EC) return null;
  const fakeId = rand.nextInt(UINT32);
  let pid = rand.nextInt(UINT32);
  const id32 = (((wish.sid16 << 16) | wish.tid16) >>> 0);

  // One shiny roll against a made-up trainer; the PID is then made to fit the real one.
  const xor = shinyXor(pid, fakeId);
  const rolledShiny = xor < SHINY_LIMIT;
  if (rolledShiny !== wish.shiny) return null;
  if (rolledShiny) {
    if (shinyXor(pid, id32) >= SHINY_LIMIT) {
      const low = pid & 0xffff;
      pid = ((((xor === 0 ? 0 : 1) ^ wish.tid16 ^ wish.sid16 ^ low) << 16) | low) >>> 0;
    }
  } else if (shinyXor(pid, id32) < SHINY_LIMIT) {
    pid = (pid ^ 0x1000_0000) >>> 0;
  }

  const drawn = [-1, -1, -1, -1, -1, -1];
  for (let i = 0; i < raid.flawless; i++) {
    let index: number;
    do index = rand.nextInt(6);
    while (drawn[index] !== -1);
    drawn[index] = MAX_IV;
  }
  for (let i = 0; i < 6; i++) if (drawn[i] === -1) drawn[i] = rand.nextInt(MAX_IV + 1);
  const ivs = FILE_INDEX.map((index) => drawn[index]);

  let ability: number;
  if (raid.ability === -1) ability = 1 << rand.nextInt(3);
  else if (raid.ability === 0) ability = 1 << rand.nextInt(2);
  else ability = raid.ability;

  let gender: number;
  if (wish.genderRatio === RATIO_GENDERLESS) gender = 2;
  else if (wish.genderRatio === RATIO_FEMALE_ONLY) gender = 1;
  else if (wish.genderRatio === RATIO_MALE_ONLY) gender = 0;
  else gender = rand.nextInt(100) < FEMALE_PERCENT[wish.genderRatio] ? 1 : 0;
  if (raid.gender >= 0 && raid.gender !== gender) return null;

  const nature = rand.nextInt(25);
  const height = rand.nextInt(0x81) + rand.nextInt(0x80);
  const weight = rand.nextInt(0x81) + rand.nextInt(0x80);
  const scale = rand.nextInt(0x81) + rand.nextInt(0x80);

  const typeRand = new Xoroshiro128Plus(0, seed);
  let tera: number;
  if (raid.tera === 0) tera = wish.types[typeRand.nextInt(2)];
  else if (raid.tera === 1) tera = typeRand.nextInt(18);
  else tera = raid.tera === STELLAR_GEM ? 99 : raid.tera - 2;

  let ivMisses = 0;
  ivs.forEach((iv, index) => {
    if (iv !== wish.ivs[index] && !(wish.hyperTrain && wish.ivs[index] === MAX_IV)) ivMisses++;
  });
  return {
    seed, ec, pid, ivs, ability, gender, nature, height, weight, scale, tera, ivMisses,
    natureMiss: wish.natureNeedsSeed && nature !== wish.nature,
  };
}

const cost = (value: RaidSeed, wish: RaidWish) =>
  value.ivMisses * 100 + (value.natureMiss ? 1000 : 0) + (value.ability === wish.abilityNumber ? 0 : 10);

/**
 * Looks for a raid seed that gives the encounter and as much of the wish as it can: the first that gives all
 * of it, or the best found in the search. Null when no seed gives the encounter at all.
 */
export function findRaidSeed(random: () => number, raid: RaidEncounter, wish: RaidWish): RaidSeed | null {
  let best: RaidSeed | null = null;
  let bestCost = Infinity;
  for (let attempt = 0; attempt < MAX_SEEDS; attempt++) {
    const seed = random() >>> 0;
    if (seed === UINT32 || !seedGivesEncounter(seed, raid)) continue;
    const value = valuesOfRaidSeed(seed, raid, wish);
    if (!value) continue;
    const price = cost(value, wish);
    if (price >= bestCost) continue;
    best = value;
    bestCost = price;
    if (price === 0) break;
  }
  return best;
}
