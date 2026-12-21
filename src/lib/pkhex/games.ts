/** The games we can make Pokémon files for; small enough for the browser to know. */
export type PkhexGame = "swsh" | "sv" | "za";

/** The games whose Pokémon are made as hatched eggs; Legends: Z-A has no eggs and uses wild encounters. */
export type EggGame = Exclude<PkhexGame, "za">;

/** The PKHeX game a PokéAPI version group is played in; expansions use their main game. */
const GAME_OF_VERSION_GROUP: Record<string, PkhexGame> = {
  "sword-shield": "swsh",
  "the-isle-of-armor": "swsh",
  "the-crown-tundra": "swsh",
  "scarlet-violet": "sv",
  "the-teal-mask": "sv",
  "the-indigo-disk": "sv",
  "legends-za": "za",
  "mega-dimension": "za",
};

export function pkhexGameOf(versionGroup: string | null | undefined): PkhexGame | null {
  return (versionGroup && GAME_OF_VERSION_GROUP[versionGroup]) || null;
}

/** The extension PKHeX knows the files of a game by. */
export const FILE_EXTENSION: Record<PkhexGame, string> = { swsh: "pk8", sv: "pk9", za: "pa9" };

/** The day each game came out; a file's dates are never earlier. */
export const RELEASE_DATE: Record<PkhexGame, string> = { swsh: "2019-11-15", sv: "2022-11-18", za: "2025-10-16" };
