import { mapWithConcurrency } from "@/lib/async";
import {
  TEXT_LANGUAGES,
  textLanguageOf,
  type LocalizedText,
} from "@/lib/i18n/languages";
import { BATTLE_ITEMS } from "@/lib/pokedex/builds/battle-items";
import { fetchPokeApi } from "./client";
import { cleanFlavorText, parseLocalizedNames } from "./detail";
import type { NameEntry } from "./detail/responses";

const CONCURRENCY = 8;

export type BattleItemInfo = {
  names: LocalizedText;
  /** What the game says about the item, per language; may lack a language. */
  descriptions: LocalizedText;
};

type FlavorTextEntry = { text: string; language: { name: string } };

/**
 * The newest in-game description per language (entries are ordered by game);
 * the kanji version wins over the kana-only one for Japanese.
 */
export function parseItemDescriptions(
  entries: FlavorTextEntry[],
): LocalizedText {
  const result: LocalizedText = {};
  for (const language of TEXT_LANGUAGES) {
    const own = entries.filter(
      (entry) => textLanguageOf(entry.language.name) === language,
    );
    const entry =
      own.findLast((candidate) => candidate.language.name === language) ??
      own.at(-1);
    const text = entry ? cleanFlavorText(entry.text, language) : "";
    if (text) result[language] = text;
  }
  return result;
}

/** The names and descriptions of items, by item slug. */
export async function getItemInfo(
  slugs: readonly string[],
): Promise<Record<string, BattleItemInfo>> {
  const items = await mapWithConcurrency(slugs, CONCURRENCY, async (name) => {
    const item = await fetchPokeApi<{
      names: NameEntry[];
      flavor_text_entries: FlavorTextEntry[];
    }>(`/item/${name}`);
    const info: BattleItemInfo = {
      names: parseLocalizedNames(item.names),
      descriptions: parseItemDescriptions(item.flavor_text_entries),
    };
    return [name, info] as const;
  });
  return Object.fromEntries(items);
}

/** The names and descriptions of the items in the build item list. */
export const getBattleItems = () =>
  getItemInfo(BATTLE_ITEMS.map(({ name }) => name));
