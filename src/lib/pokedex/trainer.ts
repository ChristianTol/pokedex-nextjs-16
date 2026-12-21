/**
 * The trainer a build is made for: the name (OT) and the IDs of the save file
 * it will be put in. All of it is optional and kept per game, because every
 * save file has its own trainer. The IDs are what Generation 7+ games show:
 * a 6-digit trainer ID (TID) and a 4-digit secret ID (SID).
 */
export type Trainer = {
  /** Shown trainer ID, 0 to 999999. */
  tid?: number;
  /** Shown secret ID, 0 to 4294. */
  sid?: number;
  /** Original trainer name. */
  ot?: string;
};

/** Trainers by game (PokéAPI version group). */
export type Trainers = Readonly<Record<string, Trainer>>;

export const MAX_TID = 999_999;
export const MAX_SID = 4294;
/** The in-game limit for a trainer name in Generation 8 and 9. */
export const MAX_OT_LENGTH = 12;

const FORMAT_VERSION = 1;
const GAME_PATTERN = /^[a-z0-9-]{1,60}$/;

/** TID and SID are stored together as one 32-bit ID; it must fit in it. */
export function isValidTrainerIds(tid: number, sid: number): boolean {
  return (
    Number.isInteger(tid) &&
    Number.isInteger(sid) &&
    tid >= 0 &&
    tid <= MAX_TID &&
    sid >= 0 &&
    sid <= MAX_SID &&
    sid * 1_000_000 + tid <= 0xffff_ffff
  );
}

/** The 16-bit TID and SID a Pokémon file stores for the shown IDs. */
export function storedTrainerIds(
  tid: number,
  sid: number,
): { tid16: number; sid16: number } | null {
  if (!isValidTrainerIds(tid, sid)) return null;
  const id32 = sid * 1_000_000 + tid;
  return { tid16: id32 & 0xffff, sid16: Math.floor(id32 / 0x1_0000) };
}

/** Text of a number field to a whole number in range; empty or invalid is undefined. */
export function parseTrainerNumber(text: string, max: number): number | undefined {
  if (!/^\d{1,7}$/.test(text.trim())) return undefined;
  const value = Number(text);
  return value <= max ? value : undefined;
}

export function cleanTrainerName(name: string): string | undefined {
  const trimmed = Array.from(name.trim()).slice(0, MAX_OT_LENGTH).join("");
  return trimmed || undefined;
}

function parseTrainer(value: unknown): Trainer | null {
  if (typeof value !== "object" || value === null) return null;
  const { tid, sid, ot } = value as Record<string, unknown>;
  const trainer: Trainer = {};
  if (tid !== undefined) {
    if (!Number.isInteger(tid) || (tid as number) < 0 || (tid as number) > MAX_TID) {
      return null;
    }
    trainer.tid = tid as number;
  }
  if (sid !== undefined) {
    if (!Number.isInteger(sid) || (sid as number) < 0 || (sid as number) > MAX_SID) {
      return null;
    }
    trainer.sid = sid as number;
  }
  if (trainer.tid !== undefined && trainer.sid !== undefined) {
    if (!isValidTrainerIds(trainer.tid, trainer.sid)) return null;
  }
  if (ot !== undefined) {
    if (typeof ot !== "string") return null;
    const clean = cleanTrainerName(ot);
    if (clean) trainer.ot = clean;
  }
  return Object.keys(trainer).length > 0 ? trainer : null;
}

/** Reads the stored JSON; every malformed trainer is dropped on its own. */
export function parseTrainers(raw: string | null): Trainers {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return {};
    const { v, trainers } = value as Record<string, unknown>;
    if (v !== FORMAT_VERSION || typeof trainers !== "object" || trainers === null) {
      return {};
    }
    const result: Record<string, Trainer> = {};
    for (const [game, entry] of Object.entries(trainers)) {
      const trainer = GAME_PATTERN.test(game) ? parseTrainer(entry) : null;
      if (trainer) result[game] = trainer;
    }
    return result;
  } catch {
    return {};
  }
}

export function serializeTrainers(trainers: Trainers): string {
  return JSON.stringify({ v: FORMAT_VERSION, trainers });
}

/**
 * Applies a change to the trainer of a game; a field set to `undefined` is
 * cleared, and nothing is kept when the trainer is empty. A TID and SID that
 * do not fit together are refused: the trainers stay as they were.
 */
export function withTrainerChange(
  trainers: Trainers,
  game: string,
  change: Trainer,
): Trainers {
  const merged: Trainer = { ...trainers[game], ...change };
  for (const field of Object.keys(merged) as (keyof Trainer)[]) {
    if (merged[field] === undefined) delete merged[field];
  }
  if (
    merged.tid !== undefined &&
    merged.sid !== undefined &&
    !isValidTrainerIds(merged.tid, merged.sid)
  ) {
    return trainers;
  }
  if (Object.keys(merged).length === 0) {
    return Object.fromEntries(Object.entries(trainers).filter(([key]) => key !== game));
  }
  return { ...trainers, [game]: merged };
}

/** Adds the trainers of an exported file to the ones there are; a game in the file replaces the same game. */
export function mergeTrainers(current: Trainers, imported: Trainers): Trainers {
  return { ...current, ...imported };
}

/** Games that have a trainer of their own: the games with a save file we can make Pokémon files for. */
export const TRAINER_GAMES = [
  "sword-shield",
  "brilliant-diamond-shining-pearl",
  "legends-arceus",
  "scarlet-violet",
  "legends-za",
] as const;

export type TrainerGame = (typeof TRAINER_GAMES)[number];

/** An expansion has no save file of its own; it is played in the save of its base game. */
const SAVE_GAME: Record<string, TrainerGame> = {
  "the-isle-of-armor": "sword-shield",
  "the-crown-tundra": "sword-shield",
  "the-teal-mask": "scarlet-violet",
  "the-indigo-disk": "scarlet-violet",
  "mega-dimension": "legends-za",
};

/** The game whose save file holds the trainer of this game (a version group); null when there is none. */
export function trainerGameOf(game: string | null | undefined): TrainerGame | null {
  if (!game) return null;
  if ((TRAINER_GAMES as readonly string[]).includes(game)) return game as TrainerGame;
  return SAVE_GAME[game] ?? null;
}

/** The trainer to use for a build of this game; empty when none is set. */
export function trainerForGame(
  trainers: Trainers,
  game: string | null | undefined,
): Trainer {
  const saveGame = trainerGameOf(game);
  return (saveGame && trainers[saveGame]) || {};
}
