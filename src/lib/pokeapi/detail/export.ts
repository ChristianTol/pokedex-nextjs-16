import { fetchPokeApi, idFromUrl } from "../client";
import { parseEvolution } from "./evolution";
import { resolveForm } from "./forms";
import type {
  EvolutionChainResponse,
  PokemonFormResourceResponse,
  PokemonResponse,
} from "./responses";
import type { PokemonDetail } from "./types";

/** What a file for PKHeX needs of a Pokémon: which form it is, its abilities and its evolution line. */
export type ExportDetail = Pick<
  PokemonDetail,
  "id" | "pokemonId" | "name" | "forms" | "evolution"
> & { abilities: { name: string }[] };

/**
 * The same facts as `getPokemonDetail` for those fields, from the few requests
 * they need: the species, its evolution chain and the Pokémon itself. The full
 * detail also fetches every ability, every other stage and the type charts,
 * which a legality check does not use.
 */
export async function getExportDetail(
  id: number,
  formId?: number,
): Promise<ExportDetail> {
  const { species, targetId, forms, selected } = await resolveForm(id, formId);
  const [chain, selectedForm] = await Promise.all([
    fetchPokeApi<EvolutionChainResponse>(
      `/evolution-chain/${idFromUrl(species.evolution_chain.url)}`,
    ),
    selected.formResourceId === undefined
      ? Promise.resolve(undefined)
      : fetchPokeApi<PokemonFormResourceResponse>(
          `/pokemon-form/${selected.formResourceId}`,
        ).catch(() => undefined),
  ]);
  const pokemonId = selectedForm ? idFromUrl(selectedForm.pokemon.url) : targetId;
  const pokemon =
    selected.pokemon?.id === pokemonId
      ? selected.pokemon
      : await fetchPokeApi<PokemonResponse>(`/pokemon/${pokemonId}`);
  return {
    id: species.id,
    pokemonId: pokemon.id,
    name: selectedForm ? selectedForm.name : pokemon.name,
    forms,
    abilities: [...pokemon.abilities]
      .sort((a, b) => a.slot - b.slot)
      .map((entry) => ({ name: entry.ability.name })),
    evolution: parseEvolution(chain.chain),
  };
}
