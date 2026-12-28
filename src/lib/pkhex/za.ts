import {
  NAMES,
  machineMoves,
  speciesData,
  zaMovePp,
  zaWildSlots,
  type SpeciesData,
  type WildSlot,
} from "./data";
import {
  DEFAULT_TRAINER,
  fileName,
  hasStatValues,
  randomDateStamp,
  isValidTrainerName,
  type BuildResult,
  type Environment,
  type Issue,
  type MoveRequest,
} from "./build";
import type { EvolutionRequirement } from "./evolution";
import { MAX_LEVEL, storedExp } from "./experience";
import {
  RATIO_FEMALE_ONLY,
  RATIO_GENDERLESS,
  RATIO_MALE_ONLY,
  findSeed,
  isKnownGenderRatio,
  type SeedWish,
} from "./lumiose";
import { FILE_STATS, calculateStats, natureIndex } from "./stats";
import { isValidTrainerIds, storedTrainerIds } from "@/lib/pokedex/builds/trainer";

/**
 * Legends: Z-A has no eggs, so a Pokémon there starts as a wild encounter.
 * PKHeX accepts such a Pokémon when its PID, EC, IVs, ability, gender, nature
 * and size are what one seed gives. The IVs and nature of a build are
 * therefore met as far as a seed allows: a nature through a mint, and IVs of
 * 31 through hyper training, which the game allows from level 50.
 */
export type ZaFileRequest = {
  /** National dex number; only the normal form can be made. */
  species: number;
  level: number;
  /** PokéAPI nature slug. */
  nature: string;
  evs: Readonly<Record<string, number>>;
  ivs: Readonly<Record<string, number>>;
  /** The game's id of the ability; absent is the first one. */
  ability?: number;
  moves: readonly MoveRequest[];
  trainer?: { ot?: string; tid?: number; sid?: number };
  gender?: "male" | "female";
  shiny?: boolean;
  /** The species of the evolution line up to this one, the first stage first. */
  line: readonly number[];
  /** What it takes to evolve from a species of the line into this one, when it is met at `startLevel`. */
  evolutionFrom: (from: number, startLevel: number) => EvolutionRequirement;
};

const MAX_EV = 252;
const MAX_TOTAL_EV = 510;
const MAX_IV = 31;
const PARTY_SIZE = 0x158;
const BALL_POKE = 4;
const LANGUAGE_ENGLISH = 2;
const VERSION_ZA = 52;
/** The level from which a Pokémon can be hyper trained in the games after Sword/Shield. */
const HYPER_TRAIN_LEVEL = 50;
const SERIOUS = 12;
const SEED_ATTEMPTS = 8_000_000;
const SEED_ATTEMPTS_OWN = 500_000;
const SEED_ATTEMPTS_OWN_STEERED = 300_000;
const SEED_ATTEMPTS_STEERED = 2_000_000;
const SEED_ATTEMPTS_RARE = 5_000_000;
/** The EVs from which a stat counts as trained. */
const TRAINED_EVS = 100;
const SEED_ATTEMPTS_LOOSE = 100_000;
/** Where the stats are in the order the file keeps them (HP, Atk, Def, Spe, SpA, SpD) in the order the game draws them (HP, Atk, Def, SpA, SpD, Spe). */
const DRAW_ORDER = [0, 1, 2, 4, 5, 3];
/** Hyper training flags by file order: HP, Atk, Def, SpA, SpD, Spe are bits 0 to 5. */
export const HYPER_BIT = [0, 1, 2, 5, 3, 4];

type Source = "level-up" | "machine" | null;

function moveSource(data: SpeciesData, level: number, move: number): Source {
  if (data.levelUp.some(([id, at]) => id === move && at <= level)) return "level-up";
  return data.tm.includes(move) ? "machine" : null;
}

/** The slot and level a Pokémon of this line starts at in the wild, the nearest to the species itself first. */
function chooseSlot(
  request: ZaFileRequest,
): { slot: WildSlot; species: number } | { issue: Issue } {
  let blocked: Issue | null = null;
  let tooLow: number | null = null;
  let any = false;
  for (const species of [...request.line].reverse()) {
    const slots = zaWildSlots(species);
    if (slots.length === 0) continue;
    any = true;
    // The lowest level first: the Pokémon is met there and grows from it.
    for (const slot of [...slots].sort((a, b) => a.min - b.min)) {
      const requirement: EvolutionRequirement =
        species === request.species ? { minLevel: 1 } : request.evolutionFrom(species, slot.min);
      if ("blocked" in requirement) {
        blocked ??= { code: `evolution-${requirement.blocked}` };
        continue;
      }
      const needed = Math.max(slot.min, requirement.minLevel);
      if (request.level >= needed) return { slot, species };
      tooLow = Math.min(tooLow ?? needed, needed);
    }
  }
  if (tooLow !== null) return { issue: { code: "level-too-low", detail: tooLow } };
  if (blocked) return { issue: blocked };
  return { issue: { code: any ? "unavailable" : "not-in-wild" } };
}

/** The ratio byte the draws use: fixed by the slot, or the species'. */
function genderRatioOf(data: SpeciesData, slot: WildSlot): number {
  if (slot.gender === 0) return RATIO_MALE_ONLY;
  if (slot.gender === 1) return RATIO_FEMALE_ONLY;
  if (slot.gender === 2) return RATIO_GENDERLESS;
  return data.gender;
}

/** Makes the .pa9 file of a build, or says why it cannot. */
export function buildZaFile(request: ZaFileRequest, environment: Environment): BuildResult {
  const issues: Issue[] = [];
  const data = speciesData("za", request.species);
  if (!data) return { ok: false, issues: [{ code: "not-in-game" }] };

  const level = request.level;
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) issues.push({ code: "level-range" });

  const nature = natureIndex(request.nature);
  if (nature === null) issues.push({ code: "nature-unknown" });

  if (
    !hasStatValues(request.evs, MAX_EV) ||
    FILE_STATS.reduce((sum, stat) => sum + (request.evs[stat] ?? 0), 0) > MAX_TOTAL_EV
  ) {
    issues.push({ code: "ev-limits" });
  }
  const wantedIvs = FILE_STATS.map((stat) => request.ivs[stat] ?? MAX_IV);
  if (!wantedIvs.every((iv) => Number.isInteger(iv) && iv >= 0 && iv <= MAX_IV)) {
    issues.push({ code: "iv-limits" });
  }

  // A wild Pokémon has its first or its second ability; the hidden one does not come from the wild.
  const abilityId = request.ability ?? data.abilities[0];
  const abilityNumber = abilityId === data.abilities[0] ? 1 : abilityId === data.abilities[1] ? 2 : 0;
  if (abilityNumber === 0) issues.push({ code: "ability-not-available" });

  const trainer = {
    ot: request.trainer?.ot ?? DEFAULT_TRAINER.ot,
    tid: request.trainer?.tid ?? DEFAULT_TRAINER.tid,
    sid: request.trainer?.sid ?? DEFAULT_TRAINER.sid,
  };
  if (!isValidTrainerName(trainer.ot)) issues.push({ code: "ot-invalid" });
  if (!isValidTrainerIds(trainer.tid, trainer.sid)) issues.push({ code: "trainer-ids-invalid" });

  // Moves: level-up (up to the level) or a TM; no egg moves, and no tutors.
  const requested = request.moves;
  if (requested.length > 4) issues.push({ code: "too-many-moves" });
  if (new Set(requested.map((move) => move.id)).size !== requested.length) {
    issues.push({ code: "duplicate-move" });
  }
  for (const move of requested.slice(0, 4)) {
    if (moveSource(data, level, move.id) === null) {
      issues.push({ code: "move-not-learnable", detail: NAMES.moves[move.id] ?? move.id });
    }
  }

  const chosen = chooseSlot(request);
  if ("issue" in chosen) issues.push(chosen.issue);
  if (issues.length > 0 || "issue" in chosen || nature === null) return { ok: false, issues };

  const ids = storedTrainerIds(trainer.tid, trainer.sid);
  if (!ids) return { ok: false, issues: [{ code: "trainer-ids-invalid" }] };
  const id32 = (ids.tid16 | (ids.sid16 << 16)) >>> 0;

  // Gender: fixed by the slot or the species, or one of the two.
  const genderRatio = genderRatioOf(data, chosen.slot);
  if (!isKnownGenderRatio(genderRatio)) return { ok: false, issues: [{ code: "unavailable" }] };
  const fixedGender =
    genderRatio === RATIO_GENDERLESS ? 2 : genderRatio === RATIO_FEMALE_ONLY ? 1 : genderRatio === RATIO_MALE_ONLY ? 0 : null;
  if (
    fixedGender !== null &&
    ((request.gender === "female" && fixedGender !== 1) || (request.gender === "male" && fixedGender !== 0))
  ) {
    return { ok: false, issues: [{ code: "gender-unavailable" }] };
  }

  // What the seed has to give. A neutral nature (except Serious) has no mint, so the Pokémon must have it itself.
  const wish: SeedWish = {};
  if (!(abilityNumber === 1 && data.abilities[0] === data.abilities[1])) wish.ability = (abilityNumber - 1) as 0 | 1;
  if (fixedGender === null && request.gender) wish.gender = request.gender === "female" ? 1 : 0;
  if (nature % 6 === 0 && nature !== SERIOUS) wish.nature = nature;
  const canHyperTrain = level >= HYPER_TRAIN_LEVEL;
  // An IV below 31 can only be what the seed gave; 31 is the seed's or hyper trained, so it is not asked of the seed.
  const exactIvs = DRAW_ORDER.map((index) => (wantedIvs[index] < MAX_IV ? wantedIvs[index] : null));
  const params = { genderRatio, id32, shiny: request.shiny };
  const random = environment.random;

  // Where a stat is hyper trained, the file shows the seed's IV. Steer those to look like a trained Pokémon:
  // 28 to 30 for a stat with many EVs, 20 to 30 for the others.
  const trained = (index: number) => (request.evs[FILE_STATS[index]] ?? 0) >= TRAINED_EVS;
  const ranges = DRAW_ORDER.map((index): [number, number] | null =>
    wantedIvs[index] < MAX_IV ? null : trained(index) ? [28, 30] : [20, 30],
  );
  // A shiny or very specific seed is rare; then the others get a wider range, and last only the trained stats are steered.
  const wideRanges = ranges.map((range, draw) => (range && !trained(DRAW_ORDER[draw]) ? ([10, 30] as [number, number]) : range));
  const trainedRanges = ranges.map((range, draw) => (trained(DRAW_ORDER[draw]) ? range : null));
  // The nature of the build is what the stats follow, so that is what a mint is for. A seed that has the nature
  // itself is nicer, but not at the price of the IVs: it is tried briefly, then the mint goes.
  const own: SeedWish = { ...wish, nature };
  const found =
    findSeed(random, params, { ...own, ivs: exactIvs, ranges }, SEED_ATTEMPTS_OWN_STEERED) ??
    findSeed(random, params, { ...wish, ivs: exactIvs, ranges }, SEED_ATTEMPTS_STEERED) ??
    findSeed(random, params, { ...wish, ivs: exactIvs, ranges: wideRanges }, SEED_ATTEMPTS_RARE) ??
    findSeed(random, params, { ...wish, ivs: exactIvs, ranges: trainedRanges }, SEED_ATTEMPTS_RARE) ??
    findSeed(random, params, { ...own, ivs: exactIvs }, SEED_ATTEMPTS_OWN) ??
    findSeed(random, params, { ...wish, ivs: exactIvs }, SEED_ATTEMPTS) ??
    findSeed(random, params, own, SEED_ATTEMPTS_LOOSE) ??
    findSeed(random, params, wish, SEED_ATTEMPTS_LOOSE);
  if (!found) return { ok: false, issues: [{ code: "seed-not-found" }] };
  const drawn = found.values;

  // IVs by file order. The file keeps the seed's; a hyper trained one counts as 31 in the stats only.
  const seedIvs = FILE_STATS.map((_, index) => drawn.ivs[DRAW_ORDER.indexOf(index)]);
  const effectiveIvs = [...seedIvs];
  let hyperTrained = 0;
  let differs = false;
  seedIvs.forEach((iv, index) => {
    if (iv === wantedIvs[index]) return;
    if (wantedIvs[index] === MAX_IV && canHyperTrain) {
      hyperTrained |= 1 << HYPER_BIT[index];
      effectiveIvs[index] = MAX_IV;
    } else {
      differs = true;
    }
  });
  const notes: Issue[] = differs ? [{ code: "ivs-from-seed" }] : [];

  const evs = FILE_STATS.map((stat) => request.evs[stat] ?? 0);
  const stats = calculateStats(data.stats, effectiveIvs, evs, level, nature);
  const metLevel = chosen.slot.min;

  // Four moves: the build's, then the newest level-up moves, which is what the game would have given.
  const known: MoveRequest[] = requested.map((move) => ({ id: move.id, pp: zaMovePp(move.id) ?? move.pp }));
  const recent = data.levelUp
    .filter(([, at]) => at <= level)
    .map(([id]) => id)
    .reverse();
  for (const id of recent) {
    if (known.length >= 4) break;
    if (!known.some((move) => move.id === id)) known.push({ id, pp: zaMovePp(id) ?? 5 });
  }

  const out = new Uint8Array(PARTY_SIZE);
  const view = new DataView(out.buffer);
  const u8 = (offset: number, value: number) => view.setUint8(offset, value);
  const u16 = (offset: number, value: number) => view.setUint16(offset, value, true);
  const u32 = (offset: number, value: number) => view.setUint32(offset, value >>> 0, true);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length && i < 12; i++) u16(offset + i * 2, value.charCodeAt(i));
  };

  u32(0x00, drawn.ec);
  u16(0x08, request.species);
  u16(0x0c, ids.tid16);
  u16(0x0e, ids.sid16);
  u32(0x10, storedExp(data.growth, level));
  u16(0x14, abilityId);
  u8(0x16, abilityNumber);
  u32(0x1c, drawn.pid);
  u8(0x20, drawn.nature);
  u8(0x21, nature); // the nature the stats follow: a mint when it is not the Pokémon's own
  u8(0x22, drawn.gender << 1);
  FILE_STATS.forEach((_, index) => u8(0x26 + index, evs[index]));
  u8(0x4a, drawn.scale);
  text(0x58, NAMES.species[request.species]);
  known.forEach((move, index) => {
    u16(0x72 + index * 2, move.id);
    u8(0x7a + index, Math.max(1, move.pp));
  });
  u16(0x8a, stats[0]);
  u32(0x8c, seedIvs.reduce((bits, iv, index) => bits | (iv << (5 * index)), 0));
  u8(0xce, VERSION_ZA);
  u8(0xd4, 0xff); // no ribbon affixed
  u8(0xd5, LANGUAGE_ENGLISH);
  text(0xf8, trainer.ot);
  u8(0x112, data.friendship);
  const stamp = randomDateStamp("za", environment.random, environment.now);
  stamp.forEach((value, index) => u8(0x11c + index, value));
  u8(0x11f, metLevel); // obedience level of a Pokémon that was not traded
  u16(0x122, chosen.slot.location);
  u8(0x124, BALL_POKE);
  u8(0x125, metLevel);
  u8(0x126, hyperTrained);
  u8(0x148, level);
  stats.forEach((stat, index) => u16(0x14a + index * 2, stat));

  // The game flags the moves it taught on the way, as "plus" moves.
  const plusMoves = machineMoves("za").plus ?? [];
  for (const [move, at] of data.plusLevels ?? []) {
    if (at > level) continue;
    const index = plusMoves.indexOf(move);
    if (index < 0) continue;
    if (index < 264) out[0xd6 + (index >> 3)] |= 1 << (index & 7);
    else out[0x94 + ((index - 264) >> 3)] |= 1 << ((index - 264) & 7);
  }

  // Checksum over everything after the header, stored in the header.
  let sum = 0;
  for (let offset = 8; offset < 0x148; offset += 2) sum = (sum + view.getUint16(offset, true)) & 0xffff;
  u16(0x06, sum);

  return {
    ok: true,
    file: { bytes: out, fileName: fileName(request.species, "pa9") },
    notes: notes.length > 0 ? notes : undefined,
  };
}
