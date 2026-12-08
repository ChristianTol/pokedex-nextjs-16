import { NextResponse } from "next/server";
import {
  COMPARE_ADVICE_SCHEMA,
  COMPARE_ADVICE_SYSTEM_PROMPT,
  buildCompareAdvice,
  compareAdvicePrompt,
  compareFacts,
  parseCompareAdviceRequest,
  validateCompareAdvice,
} from "@/lib/ai/compare-advice";
import { AdviceError, adviceResponse } from "@/lib/ai/progress";
import { configuredProvider, generateJson } from "@/lib/ai/provider";
import { withBattleExtras } from "@/lib/ai/team-advice";
import { getMoveCoverages } from "@/lib/pokeapi/move-coverage";
import { loadPool } from "@/lib/pokeapi/pool";
import { getTypeCharts } from "@/lib/pokeapi/type-chart";
import type { TypeRelations } from "@/lib/pokedex/matchups";

const MAX_RETRIES = 1;

/** Who wins a one-on-one between two Pokémon, and why. */
export async function POST(request: Request) {
  if (!configuredProvider()) {
    return NextResponse.json(
      { error: "AI is not configured" },
      { status: 503 },
    );
  }

  const body = parseCompareAdviceRequest(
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
      getMoveCoverages([body.a, body.b]),
    ]);
    const relations: Record<string, TypeRelations> = Object.fromEntries(
      charts.map(({ chart }) => [
        chart.name,
        { name: chart.name, damage_relations: chart.relations },
      ]),
    );
    const load = (id: number) => {
      const pokemon = pool.find((candidate) => candidate.id === id);
      if (!pokemon) throw new AdviceError(400, "Unknown Pokémon");
      return {
        ...withBattleExtras(pokemon, coverages.get(id), relations),
        abilities: coverages.get(id)?.abilities,
      };
    };
    const a = load(body.a);
    const b = load(body.b);

    const facts = compareFacts(a, b, relations);
    const prompt = compareAdvicePrompt(body, a, b, facts);
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      step(attempt === 0 ? "generate" : "retry");
      const answer = await generateJson({
        system: COMPARE_ADVICE_SYSTEM_PROMPT,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was rejected: give a non-empty verdict and up to four short points.`,
        schema: COMPARE_ADVICE_SCHEMA,
      }).catch(() => null);
      step("check");
      const advice = validateCompareAdvice(answer, a, b, facts);
      if (advice) return advice;
    }
    // No usable text: the computed winner is still worth showing.
    step("fallback");
    return buildCompareAdvice(a, b, facts);
  });
}
