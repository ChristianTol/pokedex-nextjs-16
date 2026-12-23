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
const names = await read("names.json");
const noHatch = new Set(names.noHatch);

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
    if (hatch === undefined || !noHatch.has(hatch)) continue;
    const { flags } = parsed;
    if (flags.gift || flags.titan || flags.egg || flags.shinyAlways) continue;
    if (game === "swsh" && !flags.scripted) parsed.entry.overworld = true;
    // Ogerpon and Terapagos take their Tera type from the form.
    if (game === "sv" && (parsed.species === 1017 || parsed.species === 1024)) continue;
    (result[parsed.species] ??= []).push(parsed.entry);
  }
  return result;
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
await writeFile(new URL("statics.json", OUT), JSON.stringify(data));
console.log("statics written:", Object.keys(data.swsh).length, "swsh,", Object.keys(data.sv).length, "sv species");
