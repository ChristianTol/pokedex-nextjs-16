import type { Matchups, TypeRelations } from "./matchups";

/** Types of the damaging moves a Pokémon can learn, per damage class. */
export type LearnableAttackTypes = { physical: string[]; special: string[] };

/** Within this ratio the two attack stats count as equally good. */
const MIXED_ATTACKER_RATIO = 1.15;

/**
 * The move types worth counting for a Pokémon: a physical attacker gains
 * nothing from a special move of a new type, so only the class that fits its
 * better attack stat counts (both when the stats are close, and the other
 * class when the better one has no moves at all).
 */
export function attackTypesFor(
  learnable: LearnableAttackTypes,
  stats: { attack: number; "special-attack": number },
): string[] {
  const physical = stats.attack * MIXED_ATTACKER_RATIO >= stats["special-attack"];
  const special = stats["special-attack"] * MIXED_ATTACKER_RATIO >= stats.attack;
  const wanted = [
    ...(physical ? learnable.physical : []),
    ...(special ? learnable.special : []),
  ];
  const types = wanted.length ? wanted : [...learnable.physical, ...learnable.special];
  return [...new Set(types)];
}

/** Defending types that a move of one of these types hits for extra damage. */
export function coverageFromMoveTypes(
  attackTypes: readonly string[],
  relations: Record<string, TypeRelations>,
): string[] {
  const hits = new Set<string>();
  for (const type of attackTypes) {
    for (const { name } of relations[type]?.damage_relations.double_damage_to ??
      []) {
      hits.add(name);
    }
  }
  return [...hits];
}

/** The offense of a Pokémon with the types its moves hit for extra damage. */
export function withMoveCoverage(
  matchups: Matchups,
  hits: readonly string[],
): Matchups {
  if (hits.length === 0) return matchups;
  const offense = { ...matchups.offense };
  for (const type of hits) offense[type] = Math.max(offense[type] ?? 1, 2);
  return { ...matchups, offense };
}
