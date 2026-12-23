import { NAMES, giftsOf, speciesData, type GiftData } from "./data";
import {
  fileName,
  hasStatValues,
  pickEncryptionConstant,
  type BuildResult,
  type Environment,
  type Issue,
} from "./build";
import { MAX_LEVEL, storedExp } from "./experience";
import { RELEASE_DATE, type EggGame } from "./games";
import { FILE_STATS, calculateStats, natureIndex } from "./stats";
import { HYPER_BIT } from "./za";

/**
 * Some Pokémon are only shiny through a Mystery Gift: Zacian, Zamazenta and
 * Eternatus in Sword/Shield, Koraidon, Miraidon and the Treasures of Ruin in
 * Scarlet/Violet. A file of such a Pokémon is the gift as the game hands it
 * over, so it keeps the trainer name, TID and SID of the gift (those of the
 * build's trainer are not used), its level, ball, locations and ribbon.
 * Its ability, nature and moves are the gift's too. Only the EVs follow the
 * build, and the IVs as far as hyper training can make them.
 */
export type GiftFileRequest = {
  game: EggGame;
  /** National dex number. */
  species: number;
  /** The form the game numbers it by; absent is the normal form. */
  form?: number;
  level: number;
  /** PokéAPI nature slug; the nature of a gift that lets the trainer have any. */
  nature?: string;
  evs: Readonly<Record<string, number>>;
  ivs: Readonly<Record<string, number>>;
  /** PP of a move of the gift without PP Ups. */
  pp: (move: number) => number;
};

const MAX_EV = 252;
const MAX_TOTAL_EV = 510;
const MAX_IV = 31;
const PARTY_SIZE = 0x158;
const LANGUAGE_ENGLISH = 2;
/** The level from which a Pokémon can be hyper trained. */
const HYPER_TRAIN_LEVEL = { swsh: 100, sv: 50 } as const;
const EXTENSION = { swsh: "pk8", sv: "pk9" } as const;
/** Where each ribbon of the games' list is in the file, as [byte, bit]; both games keep these in the same place. */
const RIBBON_BITS: Record<number, [number, number]> = { 26: [0x37, 2] }; // Classic Ribbon
/** The ability numbers (first, second, hidden) a gift allows, by its ability type. */
const ABILITY_NUMBERS: readonly (readonly number[])[] = [[1], [2], [4], [1, 2], [1, 2, 4]];

/**
 * The day the gift was received: the first day of its distribution. PKHeX has no days for gifts that were
 * never limited, so those get the release day of the game; no rule of PKHeX asks for a later one.
 * A [year - 2000, month, day] stamp.
 */
function giftDateStamp(game: EggGame, gift: GiftData): number[] {
  const [year, month, day] = gift.window ?? RELEASE_DATE[game].split("-").map(Number);
  return [year - 2000, month, day];
}

/** Makes the file of a shiny Mystery Gift Pokémon, or says why it cannot. */
export function buildGiftFile(request: GiftFileRequest, environment: Environment): BuildResult {
  const gifts = giftsOf(request.game, request.species, request.form ?? 0);
  if (gifts.length === 0) return { ok: false, issues: [{ code: "not-in-game" }] };
  let failed: BuildResult | null = null;
  for (const gift of gifts) {
    const result = buildFromGift(request, gift, environment);
    if (result.ok) return result;
    failed ??= result;
  }
  return failed!;
}

function buildFromGift(request: GiftFileRequest, gift: GiftData, environment: Environment): BuildResult {
  const issues: Issue[] = [];
  const data = speciesData(request.game, request.species, request.form ?? 0);
  if (!data) return { ok: false, issues: [{ code: "not-in-game" }] };

  // The gift is handed over at its level; a Pokémon cannot be lower than that.
  const level = request.level;
  if (!Number.isInteger(level) || level > MAX_LEVEL) issues.push({ code: "level-range" });
  else if (level < gift.level) issues.push({ code: "level-too-low", detail: gift.level });

  if (!hasStatValues(request.evs, MAX_EV) || FILE_STATS.reduce((sum, stat) => sum + (request.evs[stat] ?? 0), 0) > MAX_TOTAL_EV) {
    issues.push({ code: "ev-limits" });
  }
  const wantedIvs = FILE_STATS.map((stat) => request.ivs[stat] ?? MAX_IV);
  if (!wantedIvs.every((iv) => Number.isInteger(iv) && iv >= 0 && iv <= MAX_IV)) issues.push({ code: "iv-limits" });

  // The abilities the gift allows; the first of them when the build names none.
  const slotAbility = (number: number) => data.abilities[number === 4 ? 2 : number - 1];
  const allowed = ABILITY_NUMBERS[gift.ability] ?? [];
  const abilityId = slotAbility(allowed[0]);
  const abilityNumber = allowed.find((number) => slotAbility(number) === abilityId);
  if (!abilityNumber) issues.push({ code: "ability-not-available" });

  if (issues.length > 0 || !abilityNumber) return { ok: false, issues };

  // A gift with any nature has the nature of the build.
  const nature = gift.nature >= 0 ? gift.nature : natureIndex(request.nature ?? "");
  if (nature === null) return { ok: false, issues: [{ code: "nature-unknown" }] };

  // The IVs of the gift are fixed. A stat the build wants at 31 is hyper trained when the level allows it.
  const hyperLevel = HYPER_TRAIN_LEVEL[request.game];
  // An IV the gift leaves random follows the build, as far as the perfect ones the gift promises allow.
  const stored = gift.ivs.map((iv, index) => (iv >= 0 ? iv : wantedIvs[index]));
  const effectiveIvs = [...stored];
  let hyperTrained = 0;
  let ivsDiffer = false;
  gift.ivs.forEach((iv, index) => {
    if (iv < 0 || iv === wantedIvs[index]) return;
    if (wantedIvs[index] === MAX_IV && level >= hyperLevel) {
      hyperTrained |= 1 << HYPER_BIT[index];
      effectiveIvs[index] = MAX_IV;
    } else {
      ivsDiffer = true;
    }
  });
  let perfect = stored.filter((iv) => iv === MAX_IV).length;
  const raise = gift.ivs.map((iv, index) => index).filter((index) => gift.ivs[index] < 0).sort((a, b) => stored[b] - stored[a]);
  for (const index of raise) {
    if (perfect >= (gift.flawless ?? 0)) break;
    if (stored[index] === MAX_IV) continue;
    stored[index] = MAX_IV;
    effectiveIvs[index] = MAX_IV;
    perfect++;
    ivsDiffer = true;
  }

  const notes: Issue[] = [{ code: "mystery-gift" }];
  if (ivsDiffer) notes.push({ code: "gift-ivs" });

  const random = environment.random;
  const shinyXor = gift.shiny === 2 ? 1 : 0;
  const pid = ((((gift.tid ^ gift.sid ^ gift.pidLow ^ shinyXor) & 0xffff) << 16) | gift.pidLow) >>> 0;
  const ec = pickEncryptionConstant(random, pid);
  const evs = FILE_STATS.map((stat) => request.evs[stat] ?? 0);
  const stats = calculateStats(data.stats, effectiveIvs, evs, level, nature);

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
  u16(0x0c, gift.tid);
  u16(0x0e, gift.sid);
  u32(0x10, storedExp(data.growth, level));
  u16(0x14, abilityId);
  u8(0x16, abilityNumber);
  u32(0x1c, pid);
  u8(0x20, nature);
  u8(0x21, nature);
  u8(0x22, (sv ? gift.gender << 1 : gift.gender << 2) | 1); // the lowest bit: a fateful encounter
  FILE_STATS.forEach((_, index) => u8(0x26 + index, evs[index]));
  text(0x58, NAMES.species[request.species]);
  gift.moves.forEach((move, index) => {
    u16(0x72 + index * 2, move);
    u8(0x7a + index, Math.max(1, request.pp(move)));
  });
  // A gift teaches its moves again at the Move Reminder, so the file has to list those and no others.
  gift.relearn.forEach((move, index) => u16(0x82 + index * 2, move));
  u16(0x8a, stats[0]);
  u32(0x8c, stored.reduce((bits, iv, index) => bits | (iv << (5 * index)), 0));
  text(0xf8, gift.ot);
  u8(0x112, data.friendship);
  const stamp = giftDateStamp(request.game, gift);
  stamp.forEach((value, index) => u8(0x11c + index, value));
  u16(0x122, gift.location);
  u8(0x124, gift.ball);
  u8(0x125, gift.metLevel | (gift.otGender << 7)); // the top bit is the gender of the original trainer
  u8(0x126, hyperTrained);
  u8(0x148, level);
  stats.forEach((stat, index) => u16(0x14a + index * 2, stat));
  for (const ribbon of gift.ribbons) {
    const [byte, bit] = RIBBON_BITS[ribbon];
    out[byte] |= 1 << bit;
  }

  const scalar = () => random() & 0xff;
  if (sv) {
    u8(0xce, gift.version);
    u8(0xd4, gift.ribbons.length > 0 ? gift.ribbons[gift.ribbons.length - 1] : 0xff); // the ribbon shown
    u8(0xd5, LANGUAGE_ENGLISH);
    u8(0x11f, gift.metLevel); // obedience level of a Pokémon that was not traded
    u8(0x48, gift.height ?? 0);
    u8(0x49, gift.weight ?? 0);
    u8(0x4a, gift.scale === undefined || gift.scale === 256 ? scalar() : gift.scale);
    u8(0x94, gift.tera ?? data.types[0]);
    u8(0x95, 19);
  } else {
    u8(0xde, gift.version);
    u8(0xe2, LANGUAGE_ENGLISH);
    u8(0xe8, 0xff); // no ribbon affixed
    u8(0x90, gift.dynamax ?? 0);
    u8(0x50, scalar());
    u8(0x51, scalar());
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
