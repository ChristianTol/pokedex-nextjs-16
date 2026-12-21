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
import { mkdir, writeFile } from "node:fs/promises";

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

/** The numbers in a C# array of PKHeX's source, comments and "ZA DLC" markers left out. */
function sourceNumbers(code, name) {
  const start = code.indexOf(name);
  const body = code.slice(code.indexOf("[", start), code.indexOf("];", start));
  return [...body.replace(/\/\/.*$/gm, "").matchAll(/\b\d+\b/g)].map((match) => Number(match[0]));
}

const GAMES = {
  swsh: {
    personal: "byte/personal/personal_swsh",
    size: 0xb0,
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
    levelup: ["byte/levelup/lvlmove_sv.pkl", "sv"],
    egg: ["byte/eggmove/eggmove_sv.pkl", "sv"],
    maxSpecies: 1025,
  },
};

function personal(game, entry, machines) {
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
await writeFile(
  new URL("names.json", OUT),
  JSON.stringify({
    commit: COMMIT,
    species,
    moves: moveNames,
    abilities: abilityNames,
    noHatch: await noHatchSpecies(),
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

for (const [game, config] of Object.entries(GAMES)) {
  const table = await bytes(config.personal);
  const levelups = binLinker(await bytes(config.levelup[0]), config.levelup[1]);
  const eggs = config.egg ? binLinker(await bytes(config.egg[0]), config.egg[1]) : [];
  let zaMachines;
  let plus = [];
  if (game === "za") {
    const code = await source("PersonalInfo/Info/PersonalInfo9ZA.cs");
    zaMachines = { tm: sourceNumbers(code, "MachineMoves"), plus: sourceNumbers(code, "PlusMoves") };
    plus = binLinker(await bytes("legality/misc/plus_za.pkl"), "za");
  }
  const out = {};
  for (let id = 1; id <= config.maxSpecies; id++) {
    const { record, learn } = personal(game, table.subarray(id * config.size, (id + 1) * config.size), zaMachines);
    if (!record.present) continue;
    out[id] = {
      ...record,
      ...learn,
      levelUp: levelUp(levelups[id] ?? Buffer.alloc(0)),
      eggMoves: eggMoves(eggs[id] ?? Buffer.alloc(0)),
      ...(game === "za" ? { plusLevels: levelUp(plus[id] ?? Buffer.alloc(0)) } : {}),
    };
  }
  // The move behind each bit flag: a file has to set the flag of a TR (Sword/Shield) or TM (Scarlet/Violet) move it knows.
  const machines =
    game === "swsh" ? { tm: SWSH_TM, tr: SWSH_TR } : game === "za" ? { tm: zaMachines.tm, plus: zaMachines.plus } : { tm: SV_TM };
  // PP of each move without PP Ups, by the id of the move (index 0 is not a move).
  const extra =
    game === "za"
      ? { encounters: await zaEncounters(), pp: sourceNumbers(await source("Moves/MoveInfo9a.cs"), "PP =>") }
      : {};
  await writeFile(new URL(`${game}.json`, OUT), JSON.stringify({ commit: COMMIT, machines, species: out, ...extra }));
  console.log(game, Object.keys(out).length, "species");
}
