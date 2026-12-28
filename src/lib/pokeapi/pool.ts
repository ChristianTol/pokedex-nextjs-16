import type { TeamPokemon } from "@/lib/ai/team-advice";
import { STATS_INDEX } from "@/lib/pokedex/list/stats-data";
import { POKEMON_TYPES } from "@/lib/pokedex/types/types";
import { getPokemonIndex, getTypeMemberIds } from "./index-list";

/** The Pokémon of the app with their types, base stats and name. */
export async function loadPool(): Promise<TeamPokemon[]> {
  const index = await getPokemonIndex();
  const known = new Set(index.map(({ id }) => id));
  const names = new Map(index.map(({ id, name }) => [id, name]));
  const typesById = new Map<number, string[]>();
  await Promise.all(
    POKEMON_TYPES.map(async (type) => {
      for (const id of await getTypeMemberIds(type, known)) {
        typesById.set(id, [...(typesById.get(id) ?? []), type]);
      }
    }),
  );
  return [...typesById].flatMap(([id, types]) => {
    const stats = STATS_INDEX.get(id);
    const name = names.get(id);
    return stats && name ? [{ id, name, types, stats }] : [];
  });
}
