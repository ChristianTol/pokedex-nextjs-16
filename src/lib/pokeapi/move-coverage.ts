import { mapWithConcurrency } from "@/lib/async";
import type { TypeRelations } from "@/lib/pokedex/types/matchups";
import {
  attackTypesFor,
  coverageFromMoveTypes,
  type LearnableAttackTypes,
} from "@/lib/pokedex/types/move-coverage";
import { STATS_INDEX } from "@/lib/pokedex/list/stats-data";
import { POKEMON_TYPES } from "@/lib/pokedex/types/types";
import { fetchPokeApi } from "./client";
import { defaultGame, parseLearnsets, type PokemonMovesResponse } from "./learnsets";
import { getTypeCharts } from "./type-chart";

type MoveList = { moves: { name: string }[] };

const CONCURRENCY = 12;

/** What a Pokémon's moves and abilities add to its type matchups. */
export type MoveCoverage = {
  /** Slugs of the abilities it can have, hidden one included. */
  abilities: string[];
  /** Types of the damaging moves that fit its better attack stat. */
  types: string[];
  /** Defending types those moves hit for extra damage. */
  hits: string[];
};

/** The type of every damaging move, with its class, from 20 cached lists. */
async function damagingMoveIndex(): Promise<
  Map<string, { type: string; damageClass: "physical" | "special" }>
> {
  const [byType, physical, special] = await Promise.all([
    Promise.all(
      POKEMON_TYPES.map(async (type) => ({
        type,
        moves: (await fetchPokeApi<MoveList>(`/type/${type}`)).moves,
      })),
    ),
    fetchPokeApi<MoveList>("/move-damage-class/physical"),
    fetchPokeApi<MoveList>("/move-damage-class/special"),
  ]);
  const classOf = new Map<string, "physical" | "special">([
    ...physical.moves.map((move) => [move.name, "physical"] as const),
    ...special.moves.map((move) => [move.name, "special"] as const),
  ]);
  const index = new Map<
    string,
    { type: string; damageClass: "physical" | "special" }
  >();
  for (const { type, moves } of byType) {
    for (const { name } of moves) {
      const damageClass = classOf.get(name);
      if (damageClass) index.set(name, { type, damageClass });
    }
  }
  return index;
}

/** The type chart as the relations the coverage helpers use. */
export async function getTypeRelations(): Promise<
  Record<string, TypeRelations>
> {
  const charts = await getTypeCharts();
  return Object.fromEntries(
    charts.map(({ chart }) => [
      chart.name,
      { name: chart.name, damage_relations: chart.relations },
    ]),
  );
}

/**
 * The damaging move types a species can learn in its newest game (level-up,
 * tutor, machine and egg moves).
 */
async function learnableAttackTypes(
  response: PokemonMovesResponse,
  index: Awaited<ReturnType<typeof damagingMoveIndex>>,
): Promise<LearnableAttackTypes> {
  const learnsets = parseLearnsets(response);
  const game = defaultGame(learnsets);
  const learnset = learnsets.find((entry) => entry.game === game);
  const result = { physical: new Set<string>(), special: new Set<string>() };
  if (learnset) {
    const names = [
      ...learnset.levelUp.map(({ move }) => move),
      ...learnset.tutor,
      ...learnset.machine,
      ...learnset.egg,
    ];
    for (const name of names) {
      const move = index.get(name);
      if (move) result[move.damageClass].add(move.type);
    }
  }
  return { physical: [...result.physical], special: [...result.special] };
}

/**
 * The move coverage of several species at once. A species that cannot be
 * loaded is left out, so the rest still gets its coverage.
 */
export async function getMoveCoverages(
  ids: readonly number[],
): Promise<Map<number, MoveCoverage>> {
  let index: Awaited<ReturnType<typeof damagingMoveIndex>>;
  let relations: Record<string, TypeRelations>;
  try {
    [index, relations] = await Promise.all([
      damagingMoveIndex(),
      getTypeRelations(),
    ]);
  } catch {
    // No move data: callers fall back to the Pokémon's own types.
    return new Map();
  }
  const entries = await mapWithConcurrency(ids, CONCURRENCY, async (id) => {
    const stats = STATS_INDEX.get(id);
    if (!stats) return null;
    try {
      const response = await fetchPokeApi<
        PokemonMovesResponse & { abilities?: { ability: { name: string } }[] }
      >(`/pokemon/${id}`);
      const types = attackTypesFor(
        await learnableAttackTypes(response, index),
        stats,
      );
      return [
        id,
        {
          abilities: (response.abilities ?? []).map(({ ability }) => ability.name),
          types,
          hits: coverageFromMoveTypes(types, relations),
        },
      ] as const;
    } catch {
      return null;
    }
  });
  return new Map(entries.flatMap((entry) => (entry ? [entry] : [])));
}
