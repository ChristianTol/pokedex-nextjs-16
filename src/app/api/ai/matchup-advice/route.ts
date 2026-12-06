import { NextResponse } from "next/server";
import {
  MATCHUP_ADVICE_SCHEMA,
  MATCHUP_ADVICE_SYSTEM_PROMPT,
  buildMatchupAdvice,
  matchupAdvicePrompt,
  matchupFacts,
  parseMatchupAdviceRequest,
  validateMatchupAdvice,
} from "@/lib/ai/matchup-advice";
import { AdviceError, adviceResponse } from "@/lib/ai/progress";
import { configuredProvider, generateJson } from "@/lib/ai/provider";
import { withBattleExtras } from "@/lib/ai/team-advice";
import { getMoveCoverages } from "@/lib/pokeapi/move-coverage";
import { loadPool } from "@/lib/pokeapi/pool";
import { getTypeCharts } from "@/lib/pokeapi/type-chart";
import type { TypeRelations } from "@/lib/pokedex/matchups";

const MAX_RETRIES = 1;

/** Who of your team to send in against the opponent's Pokémon. */
export async function POST(request: Request) {
  if (!configuredProvider()) {
    return NextResponse.json(
      { error: "AI is not configured" },
      { status: 503 },
    );
  }

  const body = parseMatchupAdviceRequest(
    await request.json().catch(() => null),
  );
  if (!body) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  return adviceResponse(request, async (step) => {
    step("prepare");
    const [pool, charts, coverages] = await Promise.all([
      loadPool(),
      getTypeCharts(),
      getMoveCoverages([...body.members, ...body.opponents]),
    ]);
    const relations: Record<string, TypeRelations> = Object.fromEntries(
      charts.map(({ chart }) => [
        chart.name,
        { name: chart.name, damage_relations: chart.relations },
      ]),
    );
    const byId = new Map(pool.map((pokemon) => [pokemon.id, pokemon]));
    const load = (ids: number[]) =>
      ids.flatMap((id) => {
        const pokemon = byId.get(id);
        return pokemon
          ? [withBattleExtras(pokemon, coverages.get(id), relations)]
          : [];
      });
    const members = load(body.members);
    const opponents = load(body.opponents);
    if (
      members.length !== body.members.length ||
      opponents.length !== body.opponents.length
    ) {
      throw new AdviceError(400, "Unknown Pokémon");
    }

    const facts = matchupFacts(members, opponents, relations);
    const prompt = matchupAdvicePrompt(body, members, facts);
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      step(attempt === 0 ? "generate" : "retry");
      const answer = await generateJson({
        system: MATCHUP_ADVICE_SYSTEM_PROMPT,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was rejected: give a verdict and one pick per opponent, choosing only from the first three Pokémon listed for it, using the exact names.`,
        schema: MATCHUP_ADVICE_SCHEMA,
      }).catch(() => null);
      step("check");
      const advice = validateMatchupAdvice(answer, members, facts);
      if (advice) return advice;
    }
    // No usable text: the computed duels are still worth showing.
    step("fallback");
    return buildMatchupAdvice(facts, members);
  });
}
