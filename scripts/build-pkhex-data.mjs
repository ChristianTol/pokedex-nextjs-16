/**
 * Builds src/data/pkhex/*.json from PKHeX's own resource files (the personal
 * tables, level-up and egg-move lists). The Pokémon files we make have to be
 * accepted by PKHeX's legality check, which compares them against exactly this
 * data (including the order of the moves a hatched Pokémon starts with), so it
 * cannot come from PokéAPI.
 *
 *   node scripts/build-pkhex-data.mjs
 *
 * PKHeX is licensed under GPL-3.0 (https://github.com/kwsch/PKHeX); the data it
 * ships is pinned to one commit below.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";

const COMMIT = "64cacb530903be80f5048c866e042cd58bc814ba";
const RAW = `https://raw.githubusercontent.com/kwsch/PKHeX/${COMMIT}/PKHeX.Core/Resources`;
const OUT = new URL("../src/data/pkhex/", import.meta.url);

async function bytes(path) {
  const response = await fetch(`${RAW}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const SOURCE = `https://raw.githubusercontent.com/kwsch/PKHeX/${COMMIT}/PKHeX.Core`;

async function source(path) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.text();
}

/** The species that can never hatch from an egg, from PKHeX's Breeding.IsAbleToHatchFromEgg. */
async function noHatchSpecies() {
  const enumSource = await source("Game/Enums/Species.cs");
  // Members count up from None = 0; an explicit value restarts the count.
  const ids = new Map();
  let next = 0;
  for (const line of enumSource.slice(enumSource.indexOf("{")).split("\n")) {
    const match = line.match(/^\s*([\p{L}0-9_]+)\s*(?:=\s*(\d+))?\s*,/u);
    if (!match) continue;
    if (match[2] !== undefined) next = Number(match[2]);
    ids.set(match[1], next++);
  }
  const breeding = await source("Legality/Breeding.cs");
  const body = breeding.slice(breeding.indexOf("IsAbleToHatchFromEgg(ushort species) => species switch"));
  const result = [];
  for (const line of body.split("\n")) {
    if (!line.includes("=> false")) continue;
    for (const match of line.matchAll(/\(int\)([\p{L}0-9_]+)/gu)) {
      const id = ids.get(match[1]);
      if (id === undefined) throw new Error(`unknown species ${match[1]}`);
      result.push(id);
    }
  }
  return result.sort((a, b) => a - b);
}

async function lines(path) {
  const response = await fetch(`${RAW}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.text()).split(/\r?\n/).filter((line, index, all) => index < all.length - 1 || line !== "");
}

/** A "BinLinker" with 16-bit offsets: 2 identifier bytes, a count, count + 1 offsets, then the entries. */
function binLinker(data, ident) {
  if (data.toString("latin1", 0, 2) !== ident) throw new Error(`bad identifier ${ident}`);
  const count = data.readUInt16LE(2);
  const offsets = Array.from({ length: count + 1 }, (_, i) => data.readUInt16LE(4 + i * 2));
  return Array.from({ length: count }, (_, i) => data.subarray(offsets[i], offsets[i + 1]));
}

function levelUp(entry) {
  const count = Math.floor(entry.length / 3);
  return Array.from({ length: count }, (_, i) => [entry.readUInt16LE(i * 2), entry[count * 2 + i]]);
}

function eggMoves(entry) {
  return Array.from({ length: entry.length >> 1 }, (_, i) => entry.readUInt16LE(i * 2));
}

const flag = (data, base, index) => (data[base + (index >> 3)] & (1 << (index & 7))) !== 0;
const moves = (list, has) => list.filter((_, index) => has(index));

// Move lists in the order of the bit flags (PersonalInfo8SWSH, PersonalInfo9SV).
const SWSH_TM = [
  5, 25, 6, 7, 8, 9, 19, 42, 63, 416, 345, 76, 669, 83, 86, 91, 103, 113, 115, 219, 120, 156, 157, 168, 173, 182,
  184, 196, 202, 204, 211, 213, 201, 240, 241, 258, 250, 251, 261, 263, 129, 270, 279, 280, 286, 291, 311, 313, 317,
  328, 331, 333, 340, 341, 350, 362, 369, 371, 372, 374, 384, 385, 683, 409, 419, 421, 422, 423, 424, 427, 433, 472,
  478, 440, 474, 490, 496, 506, 512, 514, 521, 523, 527, 534, 541, 555, 566, 577, 580, 581, 604, 678, 595, 598, 206,
  403, 684, 693, 707, 784,
];
const SWSH_TR = [
  14, 34, 53, 56, 57, 58, 59, 67, 85, 87, 89, 94, 97, 116, 118, 126, 127, 133, 141, 161, 164, 179, 188, 191, 200,
  473, 203, 214, 224, 226, 227, 231, 242, 247, 248, 253, 257, 269, 271, 276, 285, 299, 304, 315, 322, 330, 334,
  337, 339, 347, 348, 349, 360, 370, 390, 394, 396, 398, 399, 402, 404, 405, 406, 408, 411, 412, 413, 414, 417,
  428, 430, 437, 438, 441, 442, 444, 446, 447, 482, 484, 486, 492, 500, 502, 503, 526, 528, 529, 535, 542, 583,
  599, 605, 663, 667, 675, 676, 706, 710, 776,
];
// Grass/Fire/Water Pledge, Frenzy Plant, Blast Burn, Hydro Cannon, Draco Meteor, Steel Beam.
const SWSH_TYPE_TUTOR = [520, 519, 518, 338, 307, 308, 434, 796];
const SWSH_ARMOR_TUTOR = [805, 807, 812, 804, 803, 813, 811, 810, 815, 814, 797, 806, 800, 809, 799, 808, 798, 802];
const SV_TM = [
  5, 36, 204, 313, 97, 189, 184, 182, 424, 422, 423, 352, 67, 491, 512, 522, 60, 109, 168, 574, 885, 884, 886, 451,
  83, 263, 342, 332, 523, 506, 555, 232, 129, 345, 196, 341, 317, 577, 488, 490, 314, 500, 101, 374, 525, 474, 419,
  203, 521, 241, 240, 201, 883, 684, 473, 91, 331, 206, 280, 428, 369, 421, 492, 706, 339, 403, 34, 7, 9, 8, 214,
  402, 486, 409, 115, 113, 350, 127, 337, 605, 118, 447, 86, 398, 707, 156, 157, 269, 14, 776, 191, 390, 286, 430,
  399, 141, 598, 19, 285, 442, 349, 408, 441, 164, 334, 404, 529, 261, 242, 271, 710, 202, 396, 366, 247, 406, 446,
  304, 257, 412, 94, 484, 227, 57, 861, 53, 85, 583, 133, 347, 270, 676, 226, 414, 179, 58, 604, 580, 678, 581,
  417, 126, 56, 59, 519, 518, 520, 528, 188, 89, 444, 566, 416, 307, 308, 338, 200, 315, 411, 437, 542, 433, 405,
  63, 413, 394, 87, 370, 76, 434, 796, 851, 46, 268, 114, 92, 328, 180, 356, 479, 360, 282, 450, 162, 410, 679,
  667, 333, 503, 535, 669, 253, 264, 311, 803, 807, 812, 814, 809, 808, 799, 802, 220, 244, 38, 283, 572, 915,
  250, 330, 916, 527, 813, 811, 482, 815, 297, 248, 797, 806, 800, 675, 784, 319, 174, 912, 913, 914, 917, 918,
];

/** The numbers in a C# array of PKHeX's source, comments and "ZA DLC" markers left out. `name` is the declaration up to its `=>`: a use of the same name earlier in the file would start in the wrong place. */
function sourceNumbers(code, name) {
  const start = code.indexOf(name);
  const body = code.slice(code.indexOf("[", start), code.indexOf("];", start));
  return [...body.replace(/\/\/.*$/gm, "").matchAll(/\b\d+\b/g)].map((match) => Number(match[0]));
}

const GAMES = {
  swsh: {
    personal: "byte/personal/personal_swsh",
    size: 0xb0,
    formStats: 0x1e, // where the entries of the other forms start, and how many forms there are
    formCount: 0x20,
    regional: 0x5a, // flags (bit 0: a regional form) and the form its offspring hatch as
    regionalForm: 0x5e,
    levelup: ["byte/levelup/lvlmove_swsh.pkl", "ss"],
    egg: ["byte/eggmove/eggmove_swsh.pkl", "ss"],
    maxSpecies: 898,
  },
  za: {
    personal: "byte/personal/personal_za",
    size: 0x50,
    levelup: ["byte/levelup/lvlmove_za.pkl", "za"],
    egg: null,
    maxSpecies: 1025,
  },
  sv: {
    personal: "byte/personal/personal_sv",
    size: 0x50,
    formStats: 0x18,
    formCount: 0x1a,
    regional: 0x28,
    regionalForm: 0x2a,
    levelup: ["byte/levelup/lvlmove_sv.pkl", "sv"],
    egg: ["byte/eggmove/eggmove_sv.pkl", "sv"],
    maxSpecies: 1025,
  },
};

function personal(game, config, entry, machines) {
  const swsh = game === "swsh";
  const at = swsh
    ? { gender: 0x12, hatch: 0x13, friend: 0x14, growth: 0x15, egg: 0x16, ability: 0x18, present: 0x21, hatchSpecies: 0x56 }
    : { gender: 0x0c, hatch: 0x0d, friend: 0x0e, growth: 0x0f, egg: 0x10, ability: 0x12, present: 0x1c, hatchSpecies: 0x24 }; // Scarlet/Violet and Legends: Z-A
  const present = swsh ? ((entry[at.present] >> 6) & 1) === 1 : entry[at.present] !== 0;
  const record = {
    present,
    stats: [entry[0], entry[1], entry[2], entry[3], entry[4], entry[5]], // HP, Atk, Def, Spe, SpA, SpD
    types: [entry[6], entry[7]],
    gender: entry[at.gender],
    hatchCycles: entry[at.hatch],
    friendship: entry[at.friend],
    growth: entry[at.growth],
    eggGroups: [entry[at.egg], entry[at.egg + 1]],
    abilities: [0, 2, 4].map((n) => entry.readUInt16LE(at.ability + n)),
    hatchSpecies: entry.readUInt16LE(at.hatchSpecies),
    // The form an offspring of this entry hatches as: that of a regional form, otherwise the normal one.
    hatchForm: config.regional && (entry.readUInt16LE(config.regional) & 1) === 1 ? entry.readUInt16LE(config.regionalForm) : 0,
    regional: config.regional ? (entry.readUInt16LE(config.regional) & 1) === 1 : false,
  };
  const learn = swsh
    ? {
        tm: moves(SWSH_TM, (i) => flag(entry, 0x28, i)),
        tr: moves(SWSH_TR, (i) => flag(entry, 0x3c, i)),
        tutor: [
          ...moves(SWSH_TYPE_TUTOR, (i) => flag(entry, 0x38, i)),
          ...moves(SWSH_ARMOR_TUTOR, (i) => flag(entry, 0xa8, i)),
        ],
      }
    : game === "za"
      ? { tm: moves(machines.tm, (i) => flag(entry, 0x2c, i)), alphaMove: entry.readUInt16LE(0x4e) }
      : { tm: moves(SV_TM, (i) => flag(entry, 0x2c, i)) };
  return { record, learn };
}

await mkdir(OUT, { recursive: true });

const [species, moveNames, abilityNames] = await Promise.all([
  lines("text/other/en/text_Species_en.txt"),
  lines("text/other/en/text_Moves_en.txt"),
  lines("text/other/en/text_Abilities_en.txt"),
]);
const noHatch = await noHatchSpecies();
await writeFile(
  new URL("names.json", OUT),
  JSON.stringify({
    commit: COMMIT,
    species,
    moves: moveNames,
    abilities: abilityNames,
    noHatch,
  }),
);

/** The wild encounters of Legends: Z-A: per species, where it can be met (normal form, no Alphas). */
async function zaEncounters() {
  const result = {};
  for (const [file, hyperspace] of [["encounter_za.pkl", false], ["encounter_hyperspace_za.pkl", true]]) {
    const areas = binLinker(await bytes(`legality/wild/Gen9/${file}`), "za");
    for (const area of areas) {
      const location = area.readUInt16LE(0);
      for (let at = 4; at + 8 <= area.length; at += 8) {
        const species = area.readUInt16LE(at);
        const [form, gender, min, max, alpha] = [area[at + 2], area[at + 3], area[at + 4], area[at + 5], area[at + 6]];
        // Slots that are shiny-locked or always shiny draw their PID differently; only the ordinary ones are made.
        if (form !== 0 || alpha !== 0 || area[at + 7] !== 0) continue;
        const list = (result[species] ??= []);
        if (!list.some((slot) => slot[0] === location && slot[1] === min && slot[2] === max && slot[3] === gender)) {
          list.push([location, min, max, gender, hyperspace ? 1 : 0]);
        }
      }
    }
  }
  return result;
}

/**
 * The Mystery Gifts that are the only way to get a species shiny: a species that cannot hatch, given
 * as a shiny (always star or square) in its normal form, with a trainer of its own. These Pokémon keep
 * the trainer name, TID and SID of the gift, so they come from here and not from an egg or the wild.
 */
const GIFT_RIBBONS = [26]; // Classic Ribbon; the only one the file builder knows where to put
const SHINY_TYPES = [2, 3]; // always star, always square
const GIFT_LAYOUT = {
  swsh: {
    file: "wc8.pkl",
    size: 0x2d0,
    card: 0x08,
    restrict: 0x0e,
    id: 0x20, // TID and SID, 16 bits each
    origin: 0x24,
    pid: 0x2c,
    ot: 0x12c,
    nickname: 0x30,
    location: 0x22a,
    ball: 0x22c,
    moves: 0x230,
    relearn: 0x238,
    species: 0x240,
    form: 0x242,
    gender: 0x243,
    level: 0x244,
    isEgg: 0x245,
    nature: 0x246,
    ability: 0x247,
    pidType: 0x248,
    metLevel: 0x249,
    dynamax: 0x24a,
    ribbons: [0x24c, 0x14],
    ivs: 0x26c,
    otGender: 0x272,
    memory: 0x279,
    dates: "WC8Gifts",
  },
  sv: {
    file: "wc9.pkl",
    size: 0x2c8,
    card: 0x08,
    restrict: 0x0e,
    scale: 0x0c,
    id: 0x18, // TID and SID as one 32-bit number
    origin: 0x1c,
    pid: 0x24,
    ot: 0x124,
    nickname: 0x28,
    location: 0x222,
    ball: 0x224,
    moves: 0x228,
    relearn: 0x230,
    species: 0x238,
    form: 0x23a,
    gender: 0x23b,
    level: 0x23c,
    isEgg: 0x23d,
    nature: 0x23e,
    ability: 0x23f,
    pidType: 0x240,
    metLevel: 0x241,
    tera: 0x242,
    height: 0x244,
    weight: 0x246,
    ribbons: [0x248, 0x20],
    ivs: 0x268,
    otGender: 0x26e,
    memory: 0x275,
    dates: "WC9Gifts",
  },
};

/** The national dex number of a species number as the Scarlet/Violet gifts keep it. */
async function internalToNational9() {
  const code = await source("PKM/Util/Conversion/SpeciesConverter.cs");
  const first = 917; // FirstUnalignedInternal9
  const start = code.lastIndexOf("Table9InternalToNational");
  const body = code.slice(code.indexOf("[", start), code.indexOf("];", start)).replace(/\/\/.*$/gm, "");
  const table = [...body.matchAll(/-?\d+/g)].map((match) => Number(match[0]));
  return (raw) => (raw >= first && raw - first < table.length ? raw + table[raw - first] : raw);
}

/** The days a gift can be received, as [year, month, day] and an end [year, month, day] when there is one. */
function giftWindows(code, name) {
  const start = code.indexOf(`${name} = new()`);
  const body = code.slice(start, code.indexOf("};", start));
  const result = new Map();
  for (const match of body.matchAll(/\{\s*(\d+),\s*new\(([^)]*)\)\s*\}/g)) {
    const numbers = match[2].split(",").map((part) => Number(part.trim()));
    result.set(Number(match[1]), numbers.length >= 6 ? numbers.slice(0, 6) : numbers.slice(0, 3));
  }
  return result;
}

async function giftData(noHatch, present, presentForms) {
  const unhatchable = new Set(noHatch);
  const national = await internalToNational9();
  const windows = await source("Legality/Encounters/Data/Live/EncounterServerDate.cs");
  const result = {};
  for (const [game, layout] of Object.entries(GIFT_LAYOUT)) {
    const data = await bytes(`legality/mgdb/${layout.file}`);
    const dates = giftWindows(windows, layout.dates);
    const list = (result[game] = {});
    for (let at = 0; at + layout.size <= data.length; at += layout.size) {
      const entry = data.subarray(at, at + layout.size);
      const card = entry.readUInt16LE(layout.card);
      const species = game === "sv" ? national(entry.readUInt16LE(layout.species)) : entry.readUInt16LE(layout.species);
      const text = (offset) => {
        let value = "";
        for (let i = 0; i < 13 && entry.readUInt16LE(offset + i * 2) !== 0; i++) value += String.fromCharCode(entry.readUInt16LE(offset + i * 2));
        return value;
      };
      const ribbons = [...entry.subarray(layout.ribbons[0], layout.ribbons[0] + layout.ribbons[1])].filter((byte) => byte !== 0xff);
      const rawIvs = [...entry.subarray(layout.ivs, layout.ivs + 6)];
      const ivs = rawIvs.map((iv) => (iv > 31 ? -1 : iv));
      const flawless = rawIvs[0] >= 0xfc && rawIvs[0] <= 0xfe ? rawIvs[0] - 0xfb : 0;
      const memory = entry.subarray(layout.memory, layout.memory + 5);
      const english = 1;
      const ot = text(layout.ot + english * 0x1c);
      const window = dates.get(card) ?? null;
      if (
        entry[0x11] !== 1 || // a Pokémon, not an item
        entry[layout.isEgg] !== 0 ||
        !unhatchable.has(species) ||
        !present[game].has(species) ||
        (entry[layout.form] !== 0 && !presentForms[game].has(`${species}-${entry[layout.form]}`)) ||
        !SHINY_TYPES.includes(entry[layout.pidType]) ||
        entry[layout.gender] > 2 ||
        (entry[layout.nature] >= 25 && entry[layout.nature] !== 255) || // 255: any nature
        entry[layout.ability] > 4 ||
        entry[layout.otGender] > 1 ||
        entry[layout.level] === 0 ||
        // 0xFC-0xFE in the first IV: that many perfect IVs, the others random; 0xFF: random.
        ivs.some((iv) => iv > 31 && iv < 0xfc) ||
        ribbons.some((ribbon) => !GIFT_RIBBONS.includes(ribbon)) ||
        memory.some((byte) => byte !== 0) ||
        ot === "" ||
        text(layout.nickname + english * 0x1c) !== "" || // a nickname given by the gift
        // Gifts from before the ID handling of patch 2.0.1 (13 September 2023) keep a different ID.
        (game === "sv" && window && Date.UTC(window[0], window[1] - 1, window[2]) <= Date.UTC(2023, 8, 13))
      ) {
        continue;
      }
      const id32 = game === "sv" ? entry.readUInt32LE(layout.id) : null;
      const restrict = entry[layout.restrict];
      const origin = entry.readInt32LE(layout.origin);
      const version = origin !== 0 ? origin : game === "sv" ? (restrict === 2 ? 51 : 50) : restrict === 2 ? 45 : 44;
      (list[species] ??= []).push({
        card,
        version,
        ...(entry[layout.form] !== 0 ? { form: entry[layout.form] } : {}),
        level: entry[layout.level],
        metLevel: entry[layout.metLevel] || entry[layout.level],
        ball: entry.readUInt16LE(layout.ball) || 4,
        location: entry.readUInt16LE(layout.location),
        nature: entry[layout.nature] === 255 ? -1 : entry[layout.nature],
        ability: entry[layout.ability],
        gender: entry[layout.gender],
        shiny: entry[layout.pidType],
        pidLow: entry.readUInt32LE(layout.pid) & 0xffff,
        tid: id32 === null ? entry.readUInt16LE(layout.id) : id32 & 0xffff,
        sid: id32 === null ? entry.readUInt16LE(layout.id + 2) : id32 >>> 16,
        ot,
        otGender: entry[layout.otGender],
        ivs,
        ...(flawless > 0 ? { flawless } : {}),
        moves: [0, 1, 2, 3].map((i) => entry.readUInt16LE(layout.moves + i * 2)).filter((move) => move !== 0),
        relearn: [0, 1, 2, 3].map((i) => entry.readUInt16LE(layout.relearn + i * 2)),
        ribbons,
        ...(game === "swsh" ? { dynamax: entry[layout.dynamax] } : {}),
        ...(game === "sv"
          ? {
              tera: entry[layout.tera],
              scale: entry.readUInt16LE(layout.scale),
              height: entry[layout.height],
              weight: entry[layout.weight],
            }
          : {}),
        ...(window ? { window } : {}),
      });
    }
  }
  return result;
}

const presentSpecies = { swsh: new Set(), sv: new Set(), za: new Set() };
const presentForms = { swsh: new Set(), sv: new Set(), za: new Set() };
const formNames = JSON.parse(await readFile(new URL("form-names.json", OUT), "utf8"));

for (const [game, config] of Object.entries(GAMES)) {
  const table = await bytes(config.personal);
  const levelups = binLinker(await bytes(config.levelup[0]), config.levelup[1]);
  const eggs = config.egg ? binLinker(await bytes(config.egg[0]), config.egg[1]) : [];
  let zaMachines;
  let plus = [];
  if (game === "za") {
    const code = await source("PersonalInfo/Info/PersonalInfo9ZA.cs");
    zaMachines = { tm: sourceNumbers(code, "MachineMoves =>"), plus: sourceNumbers(code, "PlusMoves =>") };
    plus = binLinker(await bytes("legality/misc/plus_za.pkl"), "za");
  }
  const out = {};
  for (let id = 1; id <= config.maxSpecies; id++) {
    const { record, learn } = personal(game, config, table.subarray(id * config.size, (id + 1) * config.size), zaMachines);
    if (!record.present) continue;
    presentSpecies[game].add(id);
    out[id] = {
      ...record,
      ...learn,
      levelUp: levelUp(levelups[id] ?? Buffer.alloc(0)),
      eggMoves: eggMoves(eggs[id] ?? Buffer.alloc(0)),
      ...(game === "za" ? { plusLevels: levelUp(plus[id] ?? Buffer.alloc(0)) } : {}),
    };
  }
  // The forms of the table in form-names.json that the game has: they have entries of their own.
  const forms = {};
  if (config.formStats !== undefined) {
    for (const [, [formSpecies, form]] of Object.entries(formNames)) {
      const key = `${formSpecies}-${form}`;
      const base = table.subarray(formSpecies * config.size, (formSpecies + 1) * config.size);
      if (forms[key] || form >= base[config.formCount]) continue;
      const index = base.readUInt16LE(config.formStats) + form - 1;
      const { record, learn } = personal(game, config, table.subarray(index * config.size, (index + 1) * config.size), zaMachines);
      if (!record.present) continue;
      presentForms[game].add(key);
      forms[key] = {
        ...record,
        ...learn,
        levelUp: levelUp(levelups[index] ?? Buffer.alloc(0)),
        eggMoves: eggMoves(eggs[index] ?? Buffer.alloc(0)),
      };
    }
  }
  // The move behind each bit flag: a file has to set the flag of a TR (Sword/Shield) or TM (Scarlet/Violet) move it knows.
  const machines =
    game === "swsh" ? { tm: SWSH_TM, tr: SWSH_TR } : game === "za" ? { tm: zaMachines.tm, plus: zaMachines.plus } : { tm: SV_TM };
  // PP of each move without PP Ups, by the id of the move (index 0 is not a move).
  const extra =
    game === "za"
      ? { encounters: await zaEncounters(), pp: sourceNumbers(await source("Moves/MoveInfo9a.cs"), "PP =>") }
      : {};
  await writeFile(new URL(`${game}.json`, OUT), JSON.stringify({ commit: COMMIT, machines, species: out, ...(Object.keys(forms).length > 0 ? { forms } : {}), ...extra }));
  console.log(game, Object.keys(out).length, "species");
}

await writeFile(new URL("gifts.json", OUT), JSON.stringify({ commit: COMMIT, ...(await giftData(noHatch, presentSpecies, presentForms)) }));
console.log("gifts written");
