import { NAMES, machineMoves, speciesData, staticsOf, type EggGame, type StaticData } from "./data";
import {
  DEFAULT_TRAINER,
  fileName,
  hasStatValues,
  isValidTrainerName,
  moveSource,
  pickEncryptionConstant,
  pickPid,
  randomDateStamp,
  type BuildResult,
  type Environment,
  type Issue,
  type MoveRequest,
} from "./build";
import { MAX_LEVEL, storedExp } from "./experience";
import { FILE_STATS, calculateStats, natureIndex } from "./stats";
import { findOverworldSeed } from "./overworld";
import { findRaidSeed } from "./raid";
import { HYPER_BIT } from "./za";
import { isValidTrainerIds, storedTrainerIds } from "@/lib/pokedex/builds/trainer";

/**
 * Legendaries and the like cannot hatch from an egg, but many are met once in the game at a set place
 * and level: Zacian, the Regis, the Treasures of Ruin, Koraidon. A file of such a Pokémon is that
 * encounter caught by the trainer of the build: the level, location, ball, ability and (when the game
 * says so) moves, nature, IVs and size of the encounter, and the trainer of the build as its OT.
 */
export type StaticFileRequest = {
  game: EggGame;
  /** National dex number. */
  species: number;
  /** The form the game numbers it by; absent is the normal form. */
  form?: number;
  level: number;
  /** PokéAPI nature slug. */
  nature: string;
  evs: Readonly<Record<string, number>>;
  ivs: Readonly<Record<string, number>>;
  /** The game's id of the ability; absent is the first one the encounter allows. */
  ability?: number;
  moves: readonly MoveRequest[];
  trainer?: { ot?: string; tid?: number; sid?: number };
  shiny?: boolean;
  /** PP of a move of the encounter without PP Ups. */
  pp: (move: number) => number;
};

const MAX_EV = 252;
const MAX_TOTAL_EV = 510;
const MAX_IV = 31;
const PARTY_SIZE = 0x158;
const BALL_POKE = 4;
const LANGUAGE_ENGLISH = 2;
const NO_RIBBON = 0xff;
/** The level from which a Pokémon can be hyper trained. */
const HYPER_TRAIN_LEVEL = { swsh: 100, sv: 50 } as const;
const EXTENSION = { swsh: "pk8", sv: "pk9" } as const;
/** Natures that have no mint (Hardy, Docile, Bashful, Quirky): a Pokémon has those itself or not at all. */
const NO_MINT = new Set([0, 6, 18, 24]);
/** The Tera type of a Pokémon that has none overridden. */
const TERA_NO_OVERRIDE = 19;

/** The ability numbers (first, second, hidden) an encounter allows, by its ability permission. */
function allowedAbilityNumbers(permission: number): readonly number[] {
  switch (permission) {
    case -1:
      return [1, 2, 4];
    case 0:
      return [1, 2];
    case 1:
      return [1];
    case 2:
      return [2];
    default:
      return [4];
  }
}

/** Makes the file of a Pokémon met as a fixed encounter, or says why it cannot. */
export function buildStaticFile(request: StaticFileRequest, environment: Environment): BuildResult {
  const encounters = staticsOf(request.game, request.species, request.form ?? 0);
  if (encounters.length === 0) return { ok: false, issues: [{ code: "cannot-hatch" }] };
  let failed: BuildResult | null = null;
  for (const encounter of encounters) {
    const result = buildFromEncounter(request, encounter, environment);
    if (result.ok) return result;
    failed ??= result;
  }
  return failed!;
}

function buildFromEncounter(request: StaticFileRequest, encounter: StaticData, environment: Environment): BuildResult {
  const issues: Issue[] = [];
  const data = speciesData(request.game, request.species, request.form ?? 0);
  if (!data) return { ok: false, issues: [{ code: "not-in-game" }] };

  const level = request.level;
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) issues.push({ code: "level-range" });
  else if (level < encounter.level) issues.push({ code: "level-too-low", detail: encounter.level });

  const wantedNature = natureIndex(request.nature);
  if (wantedNature === null) issues.push({ code: "nature-unknown" });

  if (!hasStatValues(request.evs, MAX_EV) || FILE_STATS.reduce((sum, stat) => sum + (request.evs[stat] ?? 0), 0) > MAX_TOTAL_EV) {
    issues.push({ code: "ev-limits" });
  }
  const wantedIvs = FILE_STATS.map((stat) => request.ivs[stat] ?? MAX_IV);
  if (!wantedIvs.every((iv) => Number.isInteger(iv) && iv >= 0 && iv <= MAX_IV)) issues.push({ code: "iv-limits" });

  if (request.shiny && encounter.shinyNever) issues.push({ code: "shiny-locked" });

  // Ability: one the encounter allows; the first of those when the build names none.
  const allowed = allowedAbilityNumbers(encounter.ability);
  const slotAbility = (number: number) => data.abilities[number === 4 ? 2 : number - 1];
  const abilityId = request.ability ?? slotAbility(allowed[0]);
  const abilityNumber = allowed.find((number) => slotAbility(number) === abilityId);
  if (!abilityNumber) issues.push({ code: "ability-not-available" });

  // Gender: fixed by the species or by the encounter; male when it is free.
  let gender: number;
  if (data.gender === 255) gender = 2;
  else if (data.gender === 0) gender = 0;
  else if (data.gender === 254) gender = 1;
  else gender = encounter.gender >= 0 ? encounter.gender : 0;

  const trainer = {
    ot: request.trainer?.ot ?? DEFAULT_TRAINER.ot,
    tid: request.trainer?.tid ?? DEFAULT_TRAINER.tid,
    sid: request.trainer?.sid ?? DEFAULT_TRAINER.sid,
  };
  if (!isValidTrainerName(trainer.ot)) issues.push({ code: "ot-invalid" });
  if (!isValidTrainerIds(trainer.tid, trainer.sid)) issues.push({ code: "trainer-ids-invalid" });

  // Moves: those it starts with, or learned since (level-up, machines, tutors); egg moves do not exist for it.
  const requested = request.moves;
  if (requested.length > 4) issues.push({ code: "too-many-moves" });
  if (new Set(requested.map((move) => move.id)).size !== requested.length) issues.push({ code: "duplicate-move" });
  const known: MoveRequest[] = [...requested];
  if (known.length === 0) {
    const start =
      encounter.moves.length > 0
        ? encounter.moves
        : data.levelUp.filter(([, at]) => at <= encounter.level).map(([id]) => id).slice(-4);
    start.forEach((id) => known.push({ id, pp: request.pp(id) }));
  }
  const flagged: number[] = [];
  for (const move of known.slice(0, 4)) {
    if (encounter.moves.includes(move.id)) continue;
    const source = moveSource(data, data, level, move.id);
    if (source === null || source === "egg") {
      issues.push({ code: "move-not-learnable", detail: NAMES.moves[move.id] ?? move.id });
    } else if (source === "record") {
      flagged.push(move.id);
    }
  }

  if (issues.length > 0 || wantedNature === null || !abilityNumber) return { ok: false, issues };

  const ids = storedTrainerIds(trainer.tid, trainer.sid);
  if (!ids) return { ok: false, issues: [{ code: "trainer-ids-invalid" }] };

  // The IVs the file stores. Fixed ones are the encounter's; a stat wanted at 31 is hyper trained when the level allows.
  const hyperLevel = HYPER_TRAIN_LEVEL[request.game];
  const stored = [...wantedIvs];
  let hyperTrained = 0;
  let ivsDiffer = false;
  const random = environment.random;
  // In the overworld of Sword/Shield everything the encounter has at random comes from one seed.
  const seed = encounter.overworld
    ? findOverworldSeed(random, { flawless: encounter.flawless, ivs: wantedIvs, hyperTrain: level >= hyperLevel, tid16: ids.tid16, sid16: ids.sid16 })
    : null;
  // In a Tera Raid the raid seed decides the Pokémon: IVs, nature, gender, size and Tera type.
  const raid = encounter.raid
    ? findRaidSeed(
        random,
        {
          ...encounter.raid,
          flawless: encounter.flawless,
          ability: encounter.ability,
          gender: encounter.gender,
          tera: encounter.raid.gem,
          shinyNever: encounter.shinyNever,
        },
        {
          ivs: wantedIvs,
          hyperTrain: level >= hyperLevel,
          nature: wantedNature,
          natureNeedsSeed: NO_MINT.has(wantedNature),
          abilityNumber,
          shiny: request.shiny === true,
          tid16: ids.tid16,
          sid16: ids.sid16,
          genderRatio: data.gender,
          types: [data.types[0], data.types[1] ?? data.types[0]],
        },
      )
    : null;
  if (encounter.raid && !raid) return { ok: false, issues: [{ code: "cannot-hatch" }] };
  if (raid) {
    raid.ivs.forEach((iv, index) => {
      stored[index] = iv;
      if (iv === wantedIvs[index]) return;
      if (wantedIvs[index] === MAX_IV && level >= hyperLevel) hyperTrained |= 1 << HYPER_BIT[index];
      else ivsDiffer = true;
    });
  } else if (seed) {
    seed.ivs.forEach((iv, index) => {
      stored[index] = iv;
      if (iv === wantedIvs[index]) return;
      if (wantedIvs[index] === MAX_IV && level >= hyperLevel) hyperTrained |= 1 << HYPER_BIT[index];
      else ivsDiffer = true;
    });
  } else if (encounter.ivs) {
    encounter.ivs.forEach((iv, index) => {
      stored[index] = iv;
      if (iv === wantedIvs[index]) return;
      if (wantedIvs[index] === MAX_IV && level >= hyperLevel) hyperTrained |= 1 << HYPER_BIT[index];
      else ivsDiffer = true;
    });
  } else if (encounter.flawless > 0) {
    // At least this many IVs are 31 in the encounter itself: the best of the other stats are raised to it.
    let perfect = stored.filter((iv) => iv === MAX_IV).length;
    const order = stored.map((_, index) => index).sort((a, b) => stored[b] - stored[a]);
    for (const index of order) {
      if (perfect >= encounter.flawless) break;
      if (stored[index] === MAX_IV) continue;
      stored[index] = MAX_IV;
      perfect++;
      ivsDiffer = true;
    }
  }

  // The nature of the encounter is fixed in some; the stats follow the build's nature through a mint.
  let nature = wantedNature;
  let natureDiffers = false;
  const encounterNature = raid ? raid.nature : encounter.nature;
  if (encounterNature >= 0 && encounterNature !== wantedNature) {
    if (NO_MINT.has(wantedNature)) natureDiffers = true;
    nature = natureDiffers ? encounterNature : wantedNature;
  }
  const ownNature = encounterNature >= 0 ? encounterNature : nature;

  const notes: Issue[] = [{ code: "static" }];
  if (ivsDiffer) notes.push({ code: "static-ivs" });
  if (natureDiffers) notes.push({ code: "static-nature" });

  let pid: number;
  if (raid) {
    pid = raid.pid;
  } else if (seed) {
    // A shiny one is the shiny of the PID the seed gives.
    const low = seed.pid & 0xffff;
    pid = request.shiny ? ((((ids.tid16 ^ ids.sid16 ^ low) & 0xffff) << 16) | low) >>> 0 : seed.pid;
  } else {
    pid = pickPid(random, ids.tid16, ids.sid16, request.shiny === true);
  }
  const ec = raid ? raid.ec : seed ? seed.ec : pickEncryptionConstant(random, pid);
  const evs = FILE_STATS.map((stat) => request.evs[stat] ?? 0);
  const stats = calculateStats(data.stats, stored, evs, level, nature);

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
  u16(0x24, request.form ?? 0);
  u16(0x0c, ids.tid16);
  u16(0x0e, ids.sid16);
  u32(0x10, storedExp(data.growth, level));
  u16(0x14, abilityId);
  u8(0x16, abilityNumber);
  u32(0x1c, pid);
  u8(0x20, ownNature);
  u8(0x21, nature);
  const fileGender = raid ? raid.gender : gender;
  u8(0x22, (sv ? fileGender << 1 : fileGender << 2) | (encounter.fateful ? 1 : 0));
  FILE_STATS.forEach((_, index) => u8(0x26 + index, evs[index]));
  text(0x58, NAMES.species[request.species]);
  known.slice(0, 4).forEach((move, index) => {
    u16(0x72 + index * 2, move.id);
    u8(0x7a + index, Math.max(1, move.pp));
  });
  encounter.relearn.forEach((move, index) => u16(0x82 + index * 2, move));
  u16(0x8a, stats[0]);
  u32(0x8c, stored.reduce((bits, iv, index) => bits | (iv << (5 * index)), 0));
  text(0xf8, trainer.ot);
  u8(0x112, data.friendship);
  const since = encounter.since ? [encounter.since[0] - 2000, encounter.since[1], encounter.since[2]] : undefined;
  randomDateStamp(request.game, random, environment.now, since).forEach((value, index) => u8(0x11c + index, value));
  u16(0x122, encounter.location);
  u8(0x124, BALL_POKE);
  u8(0x125, encounter.level); // the top bit, the gender of the original trainer, is male
  u8(0x126, hyperTrained);
  u8(0x148, level);
  stats.forEach((stat, index) => u16(0x14a + index * 2, stat));

  const scalar = () => random() & 0xff;
  if (sv) {
    u8(0xce, encounter.version);
    u8(0xd4, NO_RIBBON);
    u8(0xd5, LANGUAGE_ENGLISH);
    u8(0x11f, encounter.level); // obedience level of a Pokémon that was not traded
    u8(0x48, raid ? raid.height : scalar());
    u8(0x49, raid ? raid.weight : scalar());
    u8(0x4a, raid ? raid.scale : encounter.size === 0 ? scalar() : encounter.size);
    u8(0x94, raid ? raid.tera : encounter.tera >= 2 ? encounter.tera - 2 : data.types[0]);
    u8(0x95, TERA_NO_OVERRIDE);
    for (const move of flagged) {
      const index = machineMoves("sv").tm.indexOf(move);
      if (index < 200) out[0x12f + (index >> 3)] |= 1 << (index & 7);
      else out[0x4b + ((index - 200) >> 3)] |= 1 << ((index - 200) & 7);
    }
  } else {
    u8(0xde, encounter.version);
    u8(0xe2, LANGUAGE_ENGLISH);
    u8(0xe8, NO_RIBBON);
    u8(0x90, encounter.dynamax);
    u8(0x50, seed ? seed.height : scalar());
    u8(0x51, seed ? seed.weight : scalar());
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
    file: { bytes: out, fileName: fileName(request.species, EXTENSION[request.game]) },
    notes,
  };
}
