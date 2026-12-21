import swshJson from "@/data/pkhex/swsh.json";
import svJson from "@/data/pkhex/sv.json";
import zaJson from "@/data/pkhex/za.json";
import namesJson from "@/data/pkhex/names.json";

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

/** A species of the game, by national dex number; null when the game does not have it. */
export function speciesData(game: PkhexGame, species: number): SpeciesData | null {
  return GAME_DATA[game].species[species] ?? null;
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
