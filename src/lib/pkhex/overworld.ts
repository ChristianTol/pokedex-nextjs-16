import { Xoroshiro128Plus } from "./lumiose";

/**
 * The numbers behind a Pokémon of the overworld of Sword/Shield, as PKHeX's Overworld8RNG draws them: a
 * 32-bit seed gives the EC, the PID, the IVs (the perfect ones first) and the height and weight, in that
 * order. PKHeX only accepts such an encounter when its values are exactly what a seed gives, so a file
 * has to be made from one.
 */
export type OverworldSeed = {
  seed: number;
  ec: number;
  /** The PID as the seed has it; a shiny file turns it into a shiny PID itself. */
  pid: number;
  /** In the order of the file: HP, Atk, Def, Spe, SpA, SpD. */
  ivs: number[];
  height: number;
  weight: number;
  /** How many wanted IVs the seed does not give (and hyper training does not make up). */
  misses: number;
};

export type OverworldWish = {
  /** How many IVs are perfect. */
  flawless: number;
  /** The IVs wanted, in the order of the file. */
  ivs: readonly number[];
  /** The IVs that are 31 after hyper training do not have to come from the seed. */
  hyperTrain: boolean;
  tid16: number;
  sid16: number;
};

const MAX_IV = 31;
const MAX_SEEDS = 1_500_000;
/** Two seeds give this EC: PKHeX cannot tell the seed of such a Pokémon, so it is never made. */
const TWO_SEEDS_EC = 0xf8572ebe;
const SEED_ENDS = 0xffffffff;
/** Where the file order (HP, Atk, Def, Spe, SpA, SpD) takes its IVs from in the seed order (HP, Atk, Def, SpA, SpD, Spe). */
const FILE_INDEX = [0, 1, 2, 5, 3, 4];

/**
 * Looks for a seed that gives the IVs of the wish, and returns the best one it finds: the first that gives
 * all of them, or when none does within the search, the one that misses the fewest. The PID is never shiny
 * (a shiny file is made from it by the caller), as PKHeX requires.
 */
export function findOverworldSeed(random: () => number, wish: OverworldWish): OverworldSeed {
  let best: OverworldSeed | null = null;
  for (let attempt = 0; attempt < MAX_SEEDS; attempt++) {
    const seed = random() >>> 0;
    if (seed === SEED_ENDS) continue;
    const rng = new Xoroshiro128Plus(0, seed);
    const ec = rng.nextInt(SEED_ENDS);
    if (ec === TWO_SEEDS_EC) continue;
    const pid = rng.nextInt(SEED_ENDS);
    const shinyXor = ((pid >>> 16) ^ (pid & 0xffff) ^ wish.tid16 ^ wish.sid16) & 0xffff;
    if (shinyXor < 16) continue;

    const drawn = [-1, -1, -1, -1, -1, -1];
    for (let i = 0; i < wish.flawless; i++) {
      let index: number;
      do index = rng.nextInt(6);
      while (drawn[index] !== -1);
      drawn[index] = MAX_IV;
    }
    for (let i = 0; i < 6; i++) if (drawn[i] === -1) drawn[i] = rng.nextInt(MAX_IV + 1);
    const ivs = FILE_INDEX.map((index) => drawn[index]);

    let misses = 0;
    ivs.forEach((iv, index) => {
      if (iv !== wish.ivs[index] && !(wish.hyperTrain && wish.ivs[index] === MAX_IV)) misses++;
    });
    if (best !== null && misses >= best.misses) continue;

    const height = rng.nextInt(0x81) + rng.nextInt(0x80);
    const weight = rng.nextInt(0x81) + rng.nextInt(0x80);
    best = { seed, ec, pid, ivs, height, weight, misses };
    if (misses === 0) break;
  }
  if (best === null) throw new Error("no seed found");
  return best;
}
