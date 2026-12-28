import {
  NAMES,
  canHatchAsEgg,
  machineMoves,
  speciesData,
  type EggGame,
  type SpeciesData,
} from "./data";
import type { EvolutionRequirement } from "./evolution";
import { MAX_LEVEL, storedExp } from "./experience";
import { RELEASE_DATE, type PkhexGame } from "./games";
import { FILE_STATS, calculateStats, natureIndex } from "./stats";
import { MAX_OT_LENGTH, isValidTrainerIds, storedTrainerIds } from "@/lib/pokedex/builds/trainer";

/** Why a file cannot be made; the page turns each code into a sentence. */
export type IssueCode =
  | "not-in-game"
  | "cannot-hatch"
  | "evolution-trade"
  | "evolution-special"
  | "evolution-unreachable"
  | "level-too-low"
  | "level-range"
  | "ability-not-available"
  | "move-not-learnable"
  | "move-unknown"
  | "too-many-moves"
  | "duplicate-move"
  | "ev-limits"
  | "iv-limits"
  | "nature-unknown"
  | "ot-invalid"
  | "trainer-ids-invalid"
  | "gender-unavailable"
  | "not-in-wild"
  | "seed-not-found"
  | "ivs-from-seed"
  | "game-unsupported"
  | "form-unsupported"
  | "form-battle-only"
  | "unavailable"
  | "shiny-locked"
  // Not reasons to refuse a file but things to say about it.
  | "mystery-gift"
  | "gift-ivs"
  | "gift-nature"
  | "static"
  | "static-ivs"
  | "static-nature";

export type Issue = { code: IssueCode; detail?: string | number };

export type MoveRequest = {
  /** The game's id of the move. */
  id: number;
  /** PP of the move without PP Ups. */
  pp: number;
};

export type PokemonFileRequest = {
  game: EggGame;
  /** National dex number. */
  species: number;
  /** The form the game numbers it by; absent is the normal form. */
  form?: number;
  level: number;
  /** PokéAPI nature slug. */
  nature: string;
  /** EVs and IVs by PokéAPI stat name; a missing stat is 0 EVs and 31 IVs. */
  evs: Readonly<Record<string, number>>;
  ivs: Readonly<Record<string, number>>;
  /** The game's id of the ability; absent is the first one. */
  ability?: number;
  moves: readonly MoveRequest[];
  /** The trainer set for the game; whatever is missing gets a default. */
  trainer?: { ot?: string; tid?: number; sid?: number };
  evolution: EvolutionRequirement;
  gender?: "male" | "female";
  shiny?: boolean;
};

/**
 * A random day from the release of the game (or from notBefore) up to and including
 * yesterday, so no timezone can put it in the future; a [year - 2000, month, day] stamp.
 */
export function randomDateStamp(game: PkhexGame, random: () => number, now: Date, notBefore?: number[]): number[] {
  const day = 24 * 60 * 60 * 1000;
  const yesterday = Math.floor(now.getTime() / day) * day - day;
  const start = notBefore
    ? Date.UTC(notBefore[0] + 2000, notBefore[1] - 1, notBefore[2])
    : Date.parse(RELEASE_DATE[game]);
  const days = Math.max(0, Math.floor((yesterday - start) / day));
  const date = new Date(start + (random() % (days + 1)) * day);
  return [date.getUTCFullYear() - 2000, date.getUTCMonth() + 1, date.getUTCDate()];
}

export type Environment = {
  /** A random unsigned 32-bit integer. */
  random: () => number;
  now: Date;
};

export type PokemonFile = {
  bytes: Uint8Array;
  fileName: string;
};

/** Something the file does differently from the build, which is not a reason to refuse it. */
export type BuildResult =
  | { ok: true; file: PokemonFile; notes?: Issue[] }
  | { ok: false; issues: Issue[] };

/** The trainer of a file that has none set; the IDs are an ordinary pair, neither zero nor equal. */
export const DEFAULT_TRAINER = { ot: "Trainer", tid: 458_312, sid: 3057 } as const;

const MAX_EV = 252;
const MAX_TOTAL_EV = 510;
const MAX_IV = 31;
const PARTY_SIZE = 0x158;
const BALL_POKE = 4;
const LANGUAGE_ENGLISH = 2;
const EGG_LEVEL = 1;
/** Species whose two genders are different forms; form 0 is the male. */
const GENDER_FORMS = new Set(["Meowstic", "Indeedee", "Basculegion", "Oinkologne"].map((n) => NAMES.species.indexOf(n)));

type Config = {
  extension: "pk8" | "pk9";
  /** Sword and Scarlet; the file does not say which of the pair the player has. */
  version: number;
  eggLocation: number;
  metLocation: number;
};

const CONFIG: Record<EggGame, Config> = {
  swsh: { extension: "pk8", version: 44, eggLocation: 60_002, metLocation: 40 },
  sv: { extension: "pk9", version: 50, eggLocation: 30_023, metLocation: 6 },
};

/**
 * Letters, digits, spaces and a little punctuation; PKHeX also refuses more
 * than five digits in a name and names with its own name in them.
 */
export function isValidTrainerName(name: string): boolean {
  const chars = Array.from(name);
  if (chars.length < 1 || chars.length > MAX_OT_LENGTH) return false;
  if (!/^[\p{L}\p{N} .'’\-!?&]+$/u.test(name) || name.trim() !== name) return false;
  if (/pkhex/i.test(name)) return false;
  const digits = chars.filter((char) => /\p{N}/u.test(char)).length;
  return chars.length <= 5 || digits <= 5;
}

export type MoveSource = "level-up" | "machine" | "record" | "tutor" | "egg" | null;

/** Where the Pokémon can have a move from: level-up (up to its level), a machine or tutor, or the egg. */
export function moveSource(
  data: SpeciesData,
  hatch: SpeciesData,
  level: number,
  move: number,
): MoveSource {
  if (data.levelUp.some(([id, at]) => id === move && at <= level)) return "level-up";
  if (data.tr) {
    // Sword/Shield: a TM needs nothing, a TR needs its flag in the file.
    if (data.tm.includes(move)) return "machine";
    if (data.tr.includes(move)) return "record";
    if (data.tutor?.includes(move)) return "tutor";
  } else if (data.tm.includes(move)) {
    // Scarlet/Violet: every TM needs its flag.
    return "record";
  }
  if (hatch.eggMoves.includes(move)) return "egg";
  return null;
}

/** The moves a Pokémon knows when it hatches: the last four of those it learns at level 1. */
export function baseMoves(hatch: SpeciesData): number[] {
  return hatch.levelUp.filter(([, at]) => at <= EGG_LEVEL).map(([id]) => id).slice(-4);
}

/**
 * The moves PKHeX expects in the relearn list of a hatched egg: its starting
 * moves, with the newest ones making room for the egg moves it knows, which
 * come last.
 */
function relearnMoves(hatch: SpeciesData, eggMoves: readonly number[]): number[] {
  const base = baseMoves(hatch);
  const own = base.slice(base.length - Math.min(base.length, 4 - eggMoves.length));
  return [...own, ...eggMoves];
}

export function hasStatValues(
  values: Readonly<Record<string, number>>,
  max: number,
): boolean {
  return FILE_STATS.every((stat) => {
    const value = values[stat] ?? 0;
    return Number.isInteger(value) && value >= 0 && value <= max;
  });
}

export function fileName(species: number, extension: string): string {
  const name = (NAMES.species[species] ?? String(species)).replace(/[^\p{L}\p{N}]+/gu, "");
  return `${String(species).padStart(3, "0")} - ${name}.${extension}`;
}

/**
 * Makes a Pokémon file for PKHeX, or says why it cannot. A file is only
 * made when everything in it is something PKHeX accepts: it is a Pokémon
 * hatched from an egg (the one origin that is open to every species that
 * breeds), with only moves it can have, an ability it has, and the stats,
 * EXP, dates and trainer details a hatched Pokémon has.
 */
export function buildPokemonFile(
  request: PokemonFileRequest,
  environment: Environment,
): BuildResult {
  const issues: Issue[] = [];
  const config = CONFIG[request.game];
  const form = request.form ?? 0;
  const data = speciesData(request.game, request.species, form);
  if (!data) return { ok: false, issues: [{ code: "not-in-game" }] };
  // Only a regional form can be bred; a normal form hatches as itself.
  const hatch = speciesData(request.game, data.hatchSpecies, data.hatchForm);
  if (!hatch || !canHatchAsEgg(data.hatchSpecies) || (form !== 0 && !data.regional)) {
    return { ok: false, issues: [{ code: "cannot-hatch" }] };
  }

  if ("blocked" in request.evolution) {
    return { ok: false, issues: [{ code: `evolution-${request.evolution.blocked}` }] };
  }
  const level = request.level;
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
    issues.push({ code: "level-range" });
  } else if (level < request.evolution.minLevel) {
    issues.push({ code: "level-too-low", detail: request.evolution.minLevel });
  }

  const nature = natureIndex(request.nature);
  if (nature === null) issues.push({ code: "nature-unknown" });

  if (!hasStatValues(request.evs, MAX_EV) || FILE_STATS.reduce((sum, stat) => sum + (request.evs[stat] ?? 0), 0) > MAX_TOTAL_EV) {
    issues.push({ code: "ev-limits" });
  }
  if (!FILE_STATS.every((stat) => Number.isInteger(request.ivs[stat] ?? MAX_IV) && (request.ivs[stat] ?? MAX_IV) >= 0 && (request.ivs[stat] ?? MAX_IV) <= MAX_IV)) {
    issues.push({ code: "iv-limits" });
  }

  // Ability: the number says which of the three it is; the first match wins when two are the same.
  const abilityId = request.ability ?? data.abilities[0];
  const abilityNumber = [1, 2, 4][data.abilities.indexOf(abilityId)];
  const hiddenOnEgg = data.hatchSpecies !== NAMES.species.indexOf("Phione");
  if (!abilityNumber || (abilityNumber === 4 && !hiddenOnEgg)) {
    issues.push({ code: "ability-not-available" });
  }

  // Gender: fixed by the species, or the one asked for (male when nothing is).
  let gender: 0 | 1 | 2;
  if (data.gender === 255) gender = 2;
  else if (data.gender === 0) gender = 0;
  else if (data.gender === 254) gender = 1;
  else gender = request.gender === "female" ? 1 : 0;
  // The two genders of these species are different forms; we only make the first.
  if (GENDER_FORMS.has(request.species)) gender = data.gender === 254 ? 1 : 0;
  if (
    (request.gender === "female" && gender !== 1) ||
    (request.gender === "male" && gender !== 0)
  ) {
    issues.push({ code: "gender-unavailable" });
  }

  // Trainer.
  const trainer = {
    ot: request.trainer?.ot ?? DEFAULT_TRAINER.ot,
    tid: request.trainer?.tid ?? DEFAULT_TRAINER.tid,
    sid: request.trainer?.sid ?? DEFAULT_TRAINER.sid,
  };
  if (!isValidTrainerName(trainer.ot)) issues.push({ code: "ot-invalid" });
  if (!isValidTrainerIds(trainer.tid, trainer.sid)) issues.push({ code: "trainer-ids-invalid" });

  // Moves: all of them must be possible; the egg moves also go in the relearn list.
  const requested = request.moves;
  if (requested.length > 4) issues.push({ code: "too-many-moves" });
  if (new Set(requested.map((move) => move.id)).size !== requested.length) {
    issues.push({ code: "duplicate-move" });
  }
  const start = baseMoves(hatch);
  const inherited: number[] = [];
  const flagged: number[] = [];
  const known = [...requested];
  if (known.length === 0) {
    // Nothing chosen: the last four level-up moves, which a Pokémon of this level has.
    const natural = data.levelUp.filter(([, at]) => at <= level).map(([id]) => id).slice(-4);
    natural.forEach((id) => known.push({ id, pp: 5 }));
  }
  for (const move of known.slice(0, 4)) {
    const source = moveSource(data, hatch, level, move.id);
    if (source === null) {
      issues.push({ code: "move-not-learnable", detail: NAMES.moves[move.id] ?? move.id });
    } else if (source === "egg") {
      // A starting move the evolved Pokémon no longer learns cannot be told apart from an egg move in the file.
      if (start.includes(move.id)) {
        issues.push({ code: "move-not-learnable", detail: NAMES.moves[move.id] ?? move.id });
      } else {
        inherited.push(move.id);
      }
    } else if (source === "record") {
      flagged.push(move.id);
    }
  }

  if (issues.length > 0 || nature === null || !abilityNumber) return { ok: false, issues };

  // Everything is allowed; now the file itself.
  const ids = storedTrainerIds(trainer.tid, trainer.sid);
  if (!ids) return { ok: false, issues: [{ code: "trainer-ids-invalid" }] };

  const random = environment.random;
  const pid = pickPid(random, ids.tid16, ids.sid16, request.shiny === true);
  const ec = pickEncryptionConstant(random, pid);
  const evs = FILE_STATS.map((stat) => request.evs[stat] ?? 0);
  const ivs = FILE_STATS.map((stat) => request.ivs[stat] ?? MAX_IV);
  const stats = calculateStats(data.stats, ivs, evs, level, nature);
  const relearn = relearnMoves(hatch, inherited);

  const out = new Uint8Array(PARTY_SIZE);
  const view = new DataView(out.buffer);
  const u8 = (offset: number, value: number) => view.setUint8(offset, value);
  const u16 = (offset: number, value: number) => view.setUint16(offset, value, true);
  const u32 = (offset: number, value: number) => view.setUint32(offset, value >>> 0, true);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length && i < 12; i++) u16(offset + i * 2, value.charCodeAt(i));
  };
  const sv = request.game === "sv";

  u32(0x00, ec);
  u16(0x08, request.species);
  u16(0x24, form);
  u16(0x0c, ids.tid16);
  u16(0x0e, ids.sid16);
  u32(0x10, storedExp(data.growth, level));
  u16(0x14, abilityId);
  u8(0x16, abilityNumber);
  u32(0x1c, pid);
  u8(0x20, nature);
  u8(0x21, nature);
  u8(0x22, sv ? gender << 1 : gender << 2);
  FILE_STATS.forEach((_, index) => u8(0x26 + index, evs[index]));
  text(0x58, NAMES.species[request.species]);
  known.slice(0, 4).forEach((move, index) => {
    u16(0x72 + index * 2, move.id);
    u8(0x7a + index, Math.max(1, move.pp));
  });
  relearn.forEach((move, index) => u16(0x82 + index * 2, move));
  u16(0x8a, stats[0]);
  u32(
    0x8c,
    ivs.reduce((bits, iv, index) => bits | (iv << (5 * index)), 0),
  );
  text(0xf8, trainer.ot);
  u8(0x112, 100);
  // The egg is received some day after the release and hatched on that day or later.
  const eggDate = randomDateStamp(request.game, random, environment.now);
  const metDate = randomDateStamp(request.game, random, environment.now, eggDate);
  eggDate.forEach((value, index) => u8(0x119 + index, value));
  metDate.forEach((value, index) => u8(0x11c + index, value));
  u16(0x120, config.eggLocation);
  u16(0x122, config.metLocation);
  u8(0x124, BALL_POKE);
  u8(0x125, EGG_LEVEL);
  u8(0x148, level);
  stats.forEach((stat, index) => u16(0x14a + index * 2, stat));

  const scalar = () => random() & 0xff;
  if (sv) {
    u8(0xce, config.version);
    u8(0xd4, 0xff); // no ribbon affixed
    u8(0xd5, LANGUAGE_ENGLISH);
    u8(0x11f, EGG_LEVEL);
    u8(0x48, scalar());
    u8(0x49, scalar());
    u8(0x4a, scalar());
    // The Tera type of a Pokémon hatched from an egg is one of its own types; no override.
    u8(0x94, data.types[0]);
    u8(0x95, 19);
    for (const move of flagged) {
      const index = machineMoves("sv").tm.indexOf(move);
      if (index < 200) out[0x12f + (index >> 3)] |= 1 << (index & 7);
      else out[0x4b + ((index - 200) >> 3)] |= 1 << ((index - 200) & 7);
    }
  } else {
    u8(0xde, config.version);
    u8(0xe2, LANGUAGE_ENGLISH);
    u8(0xe8, 0xff); // no ribbon affixed
    u8(0x50, scalar());
    u8(0x51, scalar());
    for (const move of flagged) {
      const index = (machineMoves("swsh").tr ?? []).indexOf(move);
      out[0x127 + (index >> 3)] |= 1 << (index & 7);
    }
  }

  // Checksum over everything after the header, stored in the header.
  let sum = 0;
  for (let offset = 8; offset < 0x148; offset += 2) sum = (sum + view.getUint16(offset, true)) & 0xffff;
  u16(0x06, sum);

  return {
    ok: true,
    file: { bytes: out, fileName: fileName(request.species, config.extension) },
  };
}

/**
 * A PID that is not shiny for this trainer (its XOR with the IDs is 16 or
 * more), or a square shiny one (XOR 0) when `shiny`.
 */
export function pickPid(random: () => number, tid16: number, sid16: number, shiny: boolean): number {
  const pid = random() >>> 0;
  if (shiny) {
    const low = pid & 0xffff;
    return ((((tid16 ^ sid16 ^ low) & 0xffff) << 16) | low) >>> 0;
  }
  const xor = ((pid >>> 16) ^ (pid & 0xffff) ^ tid16 ^ sid16) & 0xffff;
  return xor >= 16 ? pid : pickPid(random, tid16, sid16, false);
}

/**
 * Never 0, never the PID, and never a multiple of 100: Dudunsparce and
 * Maushold take their form from that, and the normal one is the one we say.
 */
export function pickEncryptionConstant(random: () => number, pid: number): number {
  for (;;) {
    const ec = random() >>> 0;
    if (ec !== 0 && ec !== pid && ec % 100 !== 0) return ec;
  }
}

