import swshJson from "@/data/pkhex/swsh.json";
import svJson from "@/data/pkhex/sv.json";
import zaJson from "@/data/pkhex/za.json";
import namesJson from "@/data/pkhex/names.json";
import giftsJson from "@/data/pkhex/gifts.json";
import staticsJson from "@/data/pkhex/statics.json";

import { nameKey } from "./name-key";
import type { EggGame, PkhexGame } from "./games";

export type { PkhexGame, EggGame };

export type SpeciesData = {
  stats: [number, number, number, number, number, number]; // HP, Atk, Def, Spe, SpA, SpD
  types: [number, number];
  /** 0 male only, 254 female only, 255 genderless, anything else has both. */
  gender: number;
  growth: number;
  abilities: [number, number, number]; // 1, 2, hidden
  /** The first stage of the line: the species an egg of this one hatches as. */
  hatchSpecies: number;
  /** The form of that first stage the egg hatches as (a regional form hatches as its own form). */
  hatchForm: number;
  /** A regional form, which can be bred; other forms cannot. */
  regional: boolean;
  tm: number[];
  /** Sword/Shield only. */
  tr?: number[];
  tutor?: number[];
  /** Level-up moves in the order the game has them. */
  levelUp: [number, number][];
  eggMoves: number[];
  /** Base friendship of the species. */
  friendship: number;
  /** Legends: Z-A only: the moves that get a "plus" flag once the Pokémon has the level, as [move, level]. */
  plusLevels?: [number, number][];
};

type GameData = {
  machines: { tm: number[]; tr?: number[]; plus?: number[] };
  species: Record<string, SpeciesData>;
  /** The forms of form-names.json the game has, by "species-form". */
  forms?: Record<string, SpeciesData>;
  /** Legends: Z-A only: species → [location, lowest level, highest level, gender, in Hyperspace]. */
  encounters?: Record<string, [number, number, number, number, number][]>;
  /** Legends: Z-A only: PP of each move by its id. */
  pp?: number[];
};

const GAME_DATA: Record<PkhexGame, GameData> = {
  swsh: swshJson as unknown as GameData,
  sv: svJson as unknown as GameData,
  za: zaJson as unknown as GameData,
};

export const NAMES = namesJson as {
  species: string[];
  moves: string[];
  abilities: string[];
  /** Species that never hatch from an egg. */
  noHatch: number[];
};

const NO_HATCH = new Set(NAMES.noHatch);

export function canHatchAsEgg(species: number): boolean {
  return !NO_HATCH.has(species);
}

/** A species of the game, by national dex number, in a form; null when the game does not have it (or we do not know the form). */
export function speciesData(game: PkhexGame, species: number, form = 0): SpeciesData | null {
  if (form !== 0) return GAME_DATA[game].forms?.[`${species}-${form}`] ?? null;
  return GAME_DATA[game].species[species] ?? null;
}

/**
 * A shiny Mystery Gift: the only way to get its species shiny. The file of such a Pokémon
 * keeps the trainer name, TID and SID of the gift.
 */
export type GiftData = {
  card: number;
  /** The form of the gift; absent is the normal form. */
  form?: number;
  /** The game version the gift comes from (44 Sword, 45 Shield, 50 Scarlet, 51 Violet). */
  version: number;
  level: number;
  metLevel: number;
  ball: number;
  location: number;
  /** The nature of the Pokémon itself; -1 when the gift lets the trainer have any. */
  nature: number;
  /** 0, 1 and 2: that ability only; 3: either of the first two; 4: any of the three. */
  ability: number;
  /** 0 male, 1 female, 2 genderless. */
  gender: number;
  /** 2 always shiny as a star, 3 as a square. */
  shiny: number;
  /** The part of the PID the gift fixes. */
  pidLow: number;
  tid: number;
  sid: number;
  /** The name of the original trainer in English. */
  ot: string;
  /** 0 male, 1 female. */
  otGender: number;
  /** In the order of the file: HP, Atk, Def, Spe, SpA, SpD; -1 is a random IV. */
  ivs: number[];
  /** At least this many of the random IVs are 31. */
  flawless?: number;
  moves: number[];
  relearn: number[];
  /** Ribbon numbers of the games' ribbon list. */
  ribbons: number[];
  /** Sword/Shield only. */
  dynamax?: number;
  /** Scarlet/Violet only. */
  tera?: number;
  scale?: number;
  height?: number;
  weight?: number;
  /** The days the gift can be received: [year, month, day], then an end [year, month, day] when it has one. */
  window?: number[];
};

/**
 * A fixed encounter of a species that cannot hatch (a legendary met at one place, at one level), as PKHeX has it.
 * The file of such a Pokémon is made as that encounter.
 */
export type StaticData = {
  /** The game version the encounter is in: 44 Sword, 45 Shield, 50 Scarlet, 51 Violet. */
  version: number;
  level: number;
  location: number;
  /** The form of the encounter; absent is the normal form. */
  form?: number;
  /** In the overworld of Sword/Shield: the EC, PID, IVs and size come from one 32-bit seed. */
  overworld?: boolean;
  /** A Tera Raid of Scarlet/Violet: the raid seed decides the Pokémon (see raid.ts). */
  raid?: { stars: number; rate: number; minScarlet: number; minViolet: number; map: number; gem: number };
  /** The moves it starts with; empty is the last four it learns by that level. */
  moves: number[];
  /** The relearn moves the encounter has. */
  relearn: number[];
  /** -1 any of the three, 0 the first or second, 1 only the first, 2 only the second, 4 only the hidden one. */
  ability: number;
  /** At least this many IVs are 31. */
  flawless: number;
  /** Fixed IVs in the order of the file; null when they are not fixed. */
  ivs: number[] | null;
  /** 0 male, 1 female, -1 either. */
  gender: number;
  /** The fixed nature, -1 for any. */
  nature: number;
  shinyNever: boolean;
  dynamax: number;
  fateful: boolean;
  /** Scarlet/Violet: 0 first type of the species, otherwise the type number plus 2. */
  tera: number;
  /** Scarlet/Violet: the fixed size; 0 when it is random. */
  size: number;
  /** The expansion it comes with, as [year, month, day]. */
  since?: number[];
};

const STATICS = staticsJson as unknown as Record<EggGame, Record<string, StaticData[]>>;

/** The fixed encounters of a species in a game; empty when it has none we can make. */
export function staticsOf(game: EggGame, species: number, form = 0): readonly StaticData[] {
  return (STATICS[game]?.[species] ?? []).filter((encounter) => (encounter.form ?? 0) === form);
}

const GIFTS = giftsJson as unknown as Partial<Record<PkhexGame, Record<string, GiftData[]>>>;

/** The shiny Mystery Gifts of a species in a game; empty when it has none. */
export function giftsOf(game: PkhexGame, species: number, form = 0): readonly GiftData[] {
  return (GIFTS[game]?.[species] ?? []).filter((gift) => (gift.form ?? 0) === form);
}

/** Where a species can be met in the wild in Legends: Z-A. */
export type WildSlot = { location: number; min: number; max: number; gender: number };

export function zaWildSlots(species: number): WildSlot[] {
  return (GAME_DATA.za.encounters?.[species] ?? []).map(([location, min, max, gender]) => ({ location, min, max, gender }));
}

/** PP of a move in Legends: Z-A, without PP Ups; null when the game does not know the move. */
export function zaMovePp(move: number): number | null {
  const pp = GAME_DATA.za.pp?.[move];
  return pp && move > 0 ? pp : null;
}

export function machineMoves(game: PkhexGame) {
  return GAME_DATA[game].machines;
}

export { nameKey };

function idsByName(names: string[]): Map<string, number> {
  const result = new Map<string, number>();
  names.forEach((name, id) => {
    const key = nameKey(name);
    if (id > 0 && key && !result.has(key)) result.set(key, id);
  });
  return result;
}

const MOVE_IDS = idsByName(NAMES.moves);
const ABILITY_IDS = idsByName(NAMES.abilities);

/** The game's id of a PokéAPI move slug (e.g. "thunder-punch"); null when unknown. */
export function moveIdOf(slug: string): number | null {
  return MOVE_IDS.get(nameKey(slug)) ?? null;
}

export function abilityIdOf(slug: string): number | null {
  return ABILITY_IDS.get(nameKey(slug)) ?? null;
}
