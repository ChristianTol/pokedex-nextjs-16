/**
 * Builds src/data/pkhex/statics.json: the fixed encounters (a legendary met at one place, at one level)
 * of Sword/Shield and Scarlet/Violet that the file builder can make files of, from PKHeX's own lists
 * (Encounters8.cs, Encounters9.cs). Only species that cannot hatch from an egg are taken, since the rest
 * is made as an egg.
 *
 *   node scripts/build-pkhex-statics.mjs
 *
 * Left out, because a file of them would need more than the data of one line:
 *   - gifts (a fixed ball), Titans (a mark), Ogerpon and Terapagos (the Tera type follows the form);
 *   - every raid.
 * Sword/Shield encounters in the overworld are marked `overworld`: PKHeX wants their EC, PID, IVs and size from one 32-bit seed.
 *
 * PKHeX is licensed under GPL-3.0 (https://github.com/kwsch/PKHeX); the data is pinned to one commit.
 */
import { readFile, writeFile } from "node:fs/promises";

const COMMIT = "64cacb530903be80f5048c866e042cd58bc814ba";
const SOURCE = `https://raw.githubusercontent.com/kwsch/PKHeX/${COMMIT}/PKHeX.Core`;
const OUT = new URL("../src/data/pkhex/", import.meta.url);

async function source(path) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.text();
}

const read = async (name) => JSON.parse(await readFile(new URL(name, OUT), "utf8"));

const NATURES = [
  "Hardy", "Lonely", "Brave", "Adamant", "Naughty", "Bold", "Docile", "Relaxed", "Impish", "Lax", "Timid", "Hasty", "Serious",
  "Jolly", "Naive", "Modest", "Mild", "Quiet", "Bashful", "Rash", "Calm", "Gentle", "Sassy", "Careful", "Quirky",
];
const GEM_TYPES = {
  Normal: 2, Fighting: 3, Flying: 4, Poison: 5, Ground: 6, Rock: 7, Bug: 8, Ghost: 9, Steel: 10, Fire: 11, Water: 12,
  Grass: 13, Electric: 14, Psychic: 15, Ice: 16, Dragon: 17, Dark: 18, Fairy: 19, Stellar: 101,
};
const ABILITY = { Any12H: -1, Any12: 0, OnlyFirst: 1, OnlySecond: 2, OnlyHidden: 4 };
const VERSION = { SW: 44, SH: 45, SWSH: 44, SL: 50, VL: 51, SV: 50 };
/** Teal Mask, Indigo Disk and Crown Tundra: a Pokémon met there is not older than the expansion. */
const DLC_SINCE = { crown: [2020, 10, 22], kitakami: [2023, 9, 13], blueberry: [2023, 12, 14] };

const list = (text) => text.split(",").map((value) => Number(value.trim()));

function parseLine(line, game) {
  const field = (pattern) => line.match(pattern)?.[1];
  const number = (name) => {
    const value = field(new RegExp(`${name} = (\\d+)`));
    return value === undefined ? undefined : Number(value);
  };
  const species = number("Species");
  const location = number("Location");
  const level = number("Level");
  if (species === undefined || location === undefined || level === undefined) return null;
  const version = line.match(/new\(\s*(\w*)\s*\)/)?.[1] || "SWSH";
  const moves = field(/\bMoves = new\(([^)]*)\)/);
  const relearn = field(/\bRelearn = new\(([^)]*)\)/);
  const ivs = field(/\bIVs = new\(([^)]*)\)/);
  const nature = field(/\bNature = Nature\.(\w+)/);
  const tera = field(/\bTeraType = GemType\.(\w+)/);
  const gender = number("Gender");
  let since;
  // The Galarian legendary birds arrived with the Crown Tundra, wherever they are met.
  if (game === "swsh" && (location >= 200 || [144, 145, 146].includes(species))) since = DLC_SINCE.crown;
  if (game === "sv" && location >= 132 && location <= 170) since = DLC_SINCE.kitakami;
  if (game === "sv" && location >= 172) since = DLC_SINCE.blueberry;
  return {
    flags: {
      gift: /FixedBall/.test(line),
      titan: /IsTitan = true/.test(line),
      scripted: /ScriptedNoMarks = true/.test(line),
      egg: /EggLocation/.test(line),
      shinyAlways: /Shiny = Always/.test(line),
    },
    species,
    form: number("Form") ?? 0,
    entry: {
      version: VERSION[version],
      level,
      location,
      ...((number("Form") ?? 0) !== 0 ? { form: number("Form") } : {}),
      moves: moves ? list(moves) : [],
      relearn: relearn ? list(relearn) : [],
      ability: ABILITY[field(/\bAbility = (\w+)/) ?? "Any12"],
      flawless: number("FlawlessIVCount") ?? 0,
      ivs: ivs ? list(ivs) : null,
      gender: gender ?? -1,
      nature: nature ? NATURES.indexOf(nature) : -1,
      shinyNever: /Shiny = Never/.test(line),
      dynamax: number("DynamaxLevel") ?? 0,
      fateful: /FatefulEncounter = true/.test(line),
      tera: tera ? GEM_TYPES[tera] : 0,
      size: number("Size") ?? 0,
      ...(since ? { since } : {}),
    },
  };
}

function parse(code, arrays, game, hatchOf, hasForm) {
  const result = {};
  let current = null;
  for (const line of code.split("\n")) {
    const header = line.match(/static readonly EncounterStatic\d\[\] (\w+)/);
    if (header) {
      current = arrays.includes(header[1]) ? header[1] : null;
      continue;
    }
    if (!current || !/^\s*new\(/.test(line)) continue;
    const parsed = parseLine(line, game);
    if (!parsed || (parsed.form !== 0 && !hasForm(parsed.species, parsed.form))) continue;
    const hatch = hatchOf(parsed.species);
    // A Pokémon that can hatch is only met this way when its egg cannot become it (a trade evolution, say).
    if (hatch === undefined) continue;
    const { flags } = parsed;
    if (flags.gift || flags.titan || flags.egg || flags.shinyAlways) continue;
    if (game === "swsh" && !flags.scripted) parsed.entry.overworld = true;
    // Ogerpon and Terapagos take their Tera type from the form.
    if (game === "sv" && (parsed.species === 1017 || parsed.species === 1024)) continue;
    (result[parsed.species] ??= []).push(parsed.entry);
  }
  return result;
}

/** The Tera Raids of Scarlet/Violet: PKHeX keeps them as 0x18 bytes each, one file per map. */
const RAID_FILES = [
  ["Gen9/encounter_gem_paldea.pkl", 0],
  ["Gen9/encounter_gem_kitakami.pkl", 1],
  ["Gen9/encounter_gem_blueberry.pkl", 2],
];
const RAID_ABILITY = [0, -1, 1, 2, 4];
const TERA_CAVERN = 30024;
const FORM_DYNAMIC = 30;

async function raids(sv, result) {
  for (const [file, map] of RAID_FILES) {
    const response = await fetch(`${SOURCE}/Resources/legality/wild/${file}`);
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    for (let at = 0; at + 0x18 <= bytes.length; at += 0x18) {
      const species = bytes.readUInt16LE(at);
      const form = bytes[at + 2];
      const index = bytes[at + 0x11];
      const shiny = bytes[at + 6];
      const entry = sv.species[species];
      // Event raids, raids that are shiny by force, random forms and the ones with a special nature are left out.
      if (!entry || index !== 0 || shiny === 2 || form >= FORM_DYNAMIC || species === 849) continue;
      if (form !== 0 && !sv.forms?.[`${species}-${form}`]) continue;
      const moves = [8, 10, 12, 14].map((offset) => bytes.readUInt16LE(at + offset)).filter(Boolean);
      const since = map === 1 ? DLC_SINCE.kitakami : map === 2 ? DLC_SINCE.blueberry : undefined;
      (result[species] ??= []).push({
        version: VERSION.SV,
        level: bytes[at + 7],
        location: TERA_CAVERN,
        ...(form !== 0 ? { form } : {}),
        moves,
        relearn: [],
        ability: RAID_ABILITY[bytes[at + 4]],
        flawless: bytes[at + 5],
        ivs: null,
        gender: bytes[at + 3] === 0 ? -1 : bytes[at + 3] - 1,
        nature: -1,
        shinyNever: shiny === 1,
        dynamax: 0,
        fateful: false,
        tera: 0,
        size: 0,
        ...(since ? { since } : {}),
        raid: {
          stars: bytes[at + 0x12],
          rate: bytes[at + 0x13],
          minScarlet: bytes.readInt16LE(at + 0x14),
          minViolet: bytes.readInt16LE(at + 0x16),
          map,
          gem: bytes[at + 0x10],
        },
      });
    }
  }
}

const swsh = await read("swsh.json");
const sv = await read("sv.json");
const e8 = await source("Legality/Encounters/Data/Gen8/Encounters8.cs");
const e9 = await source("Legality/Encounters/Data/Gen9/Encounters9.cs");

const data = {
  commit: COMMIT,
  swsh: parse(e8, ["StaticSWSH", "StaticSW", "StaticSH"], "swsh", (s) => swsh.species[s]?.hatchSpecies, (s, f) => !!swsh.forms?.[`${s}-${f}`]),
  sv: parse(e9, ["Encounter_SV", "StaticSL", "StaticVL"], "sv", (s) => sv.species[s]?.hatchSpecies, (s, f) => !!sv.forms?.[`${s}-${f}`]),
};
await raids(sv, data.sv);
await writeFile(new URL("statics.json", OUT), JSON.stringify(data));
console.log("statics written:", Object.keys(data.swsh).length, "swsh,", Object.keys(data.sv).length, "sv species");
