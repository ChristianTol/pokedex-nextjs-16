import {
  COMPARE_ADVICE_SCHEMA,
  COMPARE_ADVICE_SYSTEM_PROMPT,
  buildCompareAdvice,
  compareAdvicePrompt,
  compareFacts,
  parseCompareAdviceRequest,
  validateCompareAdvice,
} from "@/lib/ai/compare-advice";
import { AdviceError } from "@/lib/ai/progress";
import { adviceRoute } from "@/lib/ai/route";
import { generateJson } from "@/lib/ai/provider";
import { withBattleExtras } from "@/lib/ai/team-advice";
import { getMoveCoverages, getTypeRelations } from "@/lib/pokeapi/move-coverage";
import { loadPool } from "@/lib/pokeapi/pool";

const MAX_RETRIES = 1;

/** Who wins a one-on-one between two Pokémon, and why. */
export async function POST(request: Request) {
  return adviceRoute(request, parseCompareAdviceRequest, async (body, step) => {
    step("prepare");
    const [pool, relations, coverages] = await Promise.all([
      loadPool(),
      getTypeRelations(),
      getMoveCoverages([body.a, body.b]),
    ]);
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
