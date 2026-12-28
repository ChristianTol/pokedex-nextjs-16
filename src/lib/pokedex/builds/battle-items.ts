import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { EXTRA_FORM_ITEMS } from "./extra-form-items";
import { formItem as tiedItem } from "./form-items";
import { gameGeneration } from "@/lib/pokedex/shared/games";
import type { TrainingAdvice } from "./training-advice";
import {
  buildFocus,
  preferredDamageClass,
  type TrainingBuildKind,
} from "./training-builds";

/** A held item for a build, by PokéAPI slug, with the generation it appeared in. */
export type BattleItem = { name: string; generation: number };

/** The competitive items a build can hold; a short list, not every item. */
export const BATTLE_ITEMS: readonly BattleItem[] = [
  { name: "leftovers", generation: 2 },
  { name: "choice-band", generation: 3 },
  { name: "shell-bell", generation: 3 },
  { name: "sitrus-berry", generation: 3 },
  { name: "lum-berry", generation: 3 },
  { name: "choice-specs", generation: 4 },
  { name: "choice-scarf", generation: 4 },
  { name: "life-orb", generation: 4 },
  { name: "expert-belt", generation: 4 },
  { name: "focus-sash", generation: 4 },
  { name: "eviolite", generation: 5 },
  { name: "assault-vest", generation: 6 },
  { name: "rocky-helmet", generation: 6 },
  { name: "weakness-policy", generation: 6 },
  { name: "scope-lens", generation: 2 },
  { name: "mental-herb", generation: 3 },
  { name: "black-sludge", generation: 4 },
  { name: "light-clay", generation: 4 },
  { name: "flame-orb", generation: 4 },
  { name: "toxic-orb", generation: 4 },
  { name: "air-balloon", generation: 5 },
  { name: "safety-goggles", generation: 6 },
  { name: "heavy-duty-boots", generation: 8 },
  { name: "booster-energy", generation: 9 },
  { name: "covert-cloak", generation: 9 },
  { name: "clear-amulet", generation: 9 },
  // The type-boosting items, one per type.
  { name: "silk-scarf", generation: 3 },
  { name: "charcoal", generation: 2 },
  { name: "mystic-water", generation: 2 },
  { name: "magnet", generation: 2 },
  { name: "miracle-seed", generation: 2 },
  { name: "never-melt-ice", generation: 2 },
  { name: "black-belt", generation: 2 },
  { name: "poison-barb", generation: 2 },
  { name: "soft-sand", generation: 2 },
  { name: "sharp-beak", generation: 2 },
  { name: "twisted-spoon", generation: 2 },
  { name: "silver-powder", generation: 2 },
  { name: "hard-stone", generation: 2 },
  { name: "spell-tag", generation: 2 },
  { name: "dragon-fang", generation: 2 },
  { name: "black-glasses", generation: 2 },
  { name: "metal-coat", generation: 2 },
];

/** What the suggestion looks at in a Pokémon. */
export type BuildPokemon = Pick<
  PokemonDetail,
  "speciesName" | "name" | "types" | "abilities" | "stats"
>;

/**
 * Pokémon whose usual item is not what the general rule gives, by species
 * slug. Used when the game has the item; otherwise the next rule applies.
 */
const SPECIES_ITEMS: Record<
  string,
  Partial<Record<"offensive" | "defensive", string>>
> = {
  "flutter-mane": { offensive: "covert-cloak" },
  ditto: { offensive: "choice-scarf" },
  "chien-pao": { offensive: "focus-sash" },
  volcarona: { offensive: "heavy-duty-boots" },
  moltres: { offensive: "heavy-duty-boots" },
  charizard: { offensive: "heavy-duty-boots" },
  "iron-hands": { offensive: "assault-vest" },
  kingambit: { offensive: "assault-vest" },
  conkeldurr: { offensive: "flame-orb" },
  swellow: { offensive: "flame-orb" },
  chansey: { defensive: "eviolite" },
  porygon2: { defensive: "eviolite" },
  dusclops: { defensive: "eviolite" },
  doublade: { defensive: "eviolite" },
  clefairy: { defensive: "eviolite" },
  ferrothorn: { defensive: "rocky-helmet" },
  skarmory: { defensive: "rocky-helmet" },
  klefki: { defensive: "light-clay" },
  grimmsnarl: { defensive: "light-clay" },
};

/** Games in which Pokémon do not hold items. */
const GAMES_WITHOUT_ITEMS = new Set([
  "lets-go-pikachu-lets-go-eevee",
  "legends-arceus",
]);

function hasItems(game: string | null): game is string {
  return game !== null && !GAMES_WITHOUT_ITEMS.has(game);
}

const MEGA_GAMES = [
  "x-y",
  "omega-ruby-alpha-sapphire",
  "sun-moon",
  "ultra-sun-ultra-moon",
  "legends-za",
  "mega-dimension",
];
const PRIMAL_GAMES = ["omega-ruby-alpha-sapphire"];
const RUSTED_GAMES = ["sword-shield", "the-isle-of-armor", "the-crown-tundra"];
const OGERPON_GAMES = ["scarlet-violet", "the-teal-mask", "the-indigo-disk"];
const ULTRA_NECROZMA_GAMES = ["ultra-sun-ultra-moon"];

/** The games a form (and its item) exist in; null when it has no restriction. */
function gamesOfForm(form: string): readonly string[] | null {
  if (form.includes("-mega")) return MEGA_GAMES;
  // Primal forms also have moves in later games, so they hold their orb there
  // too; the normal form only holds it where Primal Reversion exists.
  if (/^(groudon|kyogre)$/.test(form)) return PRIMAL_GAMES;
  if (form.endsWith("-crowned")) return RUSTED_GAMES;
  if (form.startsWith("ogerpon")) return OGERPON_GAMES;
  if (form === "necrozma-ultra") return ULTRA_NECROZMA_GAMES;
  return null;
}

/** The first generation that has the item of a form, when it is not the fourth. */
function firstGenerationOfForm(form: string): number {
  if (form === "arceus-fairy") return 6;
  if (form.startsWith("genesect-")) return 5;
  if (form.startsWith("silvally-")) return 7;
  return 4;
}

/** The item the form is tied to (a Mega stone, a mask, a Plate), when the game has it. */
export function formItem(form: string, game: string | null): string | null {
  const item = tiedItem(form) ?? EXTRA_FORM_ITEMS[form] ?? null;
  if (!item || !hasItems(game)) return null;
  const games = gamesOfForm(form);
  return (
    games
      ? games.includes(game)
      : gameGeneration(game) >= firstGenerationOfForm(form)
  )
    ? item
    : null;
}

const LISTED_ITEMS: ReadonlySet<string> = new Set(
  BATTLE_ITEMS.map(({ name }) => name),
);

/** The items that are not in the list everyone gets, like a Mega stone. */
export function itemsOutsideList(items: readonly string[]): string[] {
  return items.filter((item) => !LISTED_ITEMS.has(item));
}

/** The items that exist in a game, plus the one the form is tied to. */
export function battleItemsForGame(
  game: string | null,
  form?: string,
): string[] {
  if (!hasItems(game)) return [];
  const generation = gameGeneration(game);
  const general = BATTLE_ITEMS.filter(
    (item) => item.generation <= generation,
  ).map(({ name }) => name);
  const own = form ? formItem(form, game) : null;
  return own && !general.includes(own) ? [...general, own] : general;
}

/** Base speed range in which a Choice Scarf pays off, and the attack above which it does not. */
const SCARF_SPEED = { min: 70, max: 100 };
const SCARF_MAX_ATTACK = 110;

const baseStat = (pokemon: BuildPokemon, stat: string) =>
  pokemon.stats.find(({ name }) => name === stat)?.value ?? 0;

/**
 * An attacker that is not fast enough to outspeed on its own, but whose
 * attack is not so high that Band or Specs would do more.
 */
function needsScarf(
  pokemon: BuildPokemon,
  damageClass: ReturnType<typeof preferredDamageClass> | null,
): boolean {
  if (!damageClass) return false;
  const speed = baseStat(pokemon, "speed");
  const attack = baseStat(
    pokemon,
    damageClass === "physical" ? "attack" : "special-attack",
  );
  return (
    speed >= SCARF_SPEED.min &&
    speed <= SCARF_SPEED.max &&
    attack <= SCARF_MAX_ATTACK
  );
}

const hasAbility = (pokemon: BuildPokemon, ...names: string[]) =>
  pokemon.abilities.some(({ name }) => names.includes(name));

/**
 * A rule of thumb, not a calculation. In order: the item a form is tied to, an
 * item of a Pokémon's own, Toxic Orb for Poison Heal, Booster Energy for an
 * offensive Pokémon with Protosynthesis or Quark Drive, Black Sludge for a
 * defensive Poison type, and then the general rule: an offensive build holds
 * the Choice item of its attacking side (Scarf for a mid-speed attacker; or
 * Life Orb, then Leftovers), a
 * defensive build Leftovers (or a Sitrus Berry). Weakness Policy, Assault Vest
 * and the like depend on the opponent and the moves, so they can be chosen but
 * are not suggested in general.
 */
export function suggestedBattleItem(
  advice: TrainingAdvice,
  pokemon: BuildPokemon,
  buildKind: TrainingBuildKind,
  game: string | null,
): string | null {
  const kind = buildFocus(buildKind);
  const available = battleItemsForGame(game, pokemon.name);
  const specific = [
    formItem(pokemon.name, game),
    SPECIES_ITEMS[pokemon.speciesName]?.[kind],
    hasAbility(pokemon, "poison-heal", "toxic-boost") ? "toxic-orb" : null,
    kind === "offensive" && hasAbility(pokemon, "protosynthesis", "quark-drive")
      ? "booster-energy"
      : null,
    kind === "defensive" && pokemon.types.includes("poison")
      ? "black-sludge"
      : null,
  ].find((item) => item && available.includes(item));
  if (specific) return specific;

  const damageClass =
    kind === "offensive"
      ? preferredDamageClass(advice, pokemon.stats, kind)
      : null;
  const choice = needsScarf(pokemon, damageClass)
    ? "choice-scarf"
    : damageClass === "physical"
      ? "choice-band"
      : "choice-specs";
  const preferred =
    kind === "offensive"
      ? [choice, "life-orb", "leftovers"]
      : ["leftovers", "sitrus-berry"];
  return preferred.find((item) => available.includes(item)) ?? null;
}

type SwitchableForm = { id: number; name: string; isDefault: boolean };

/** The alternative forms that an item turns the Pokémon into (Mega Stones, orbs, plates), by item. */
function formsByItem<Form extends SwitchableForm>(
  forms: readonly Form[],
  game: string | null,
): Map<string, Form> {
  const byItem = new Map<string, Form>();
  for (const form of forms) {
    const item = form.isDefault ? null : formItem(form.name, game);
    if (item && !byItem.has(item)) byItem.set(item, form);
  }
  return byItem;
}

/** Like `battleItemsForGame`, plus the items that switch the Pokémon to another of its forms. */
export function battleItemsForForms(
  game: string | null,
  form: string,
  forms: readonly SwitchableForm[],
): string[] {
  const own = battleItemsForGame(game, form);
  const extra = [...formsByItem(forms, game).keys()].filter(
    (item) => !own.includes(item),
  );
  return [...own, ...extra];
}

/**
 * The form a Pokémon changes to when `item` is picked: the form the item
 * belongs to, or the normal form when it holds the item of another form and
 * a different item is picked. Null when it stays as it is.
 */
export function formForPickedItem<Form extends SwitchableForm>(
  forms: readonly Form[],
  currentForm: string,
  game: string | null,
  item: string | null | undefined,
): Form | null {
  const target = item ? formsByItem(forms, game).get(item) : undefined;
  if (target) return target.name === currentForm ? null : target;
  const current = forms.find((form) => form.name === currentForm);
  if (current && !current.isDefault && formItem(current.name, game)) {
    return forms.find((form) => form.isDefault) ?? null;
  }
  return null;
}
