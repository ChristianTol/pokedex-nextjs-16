import {
  MATCHUP_ADVICE_SCHEMA,
  MATCHUP_ADVICE_SYSTEM_PROMPT,
  buildMatchupAdvice,
  matchupAdvicePrompt,
  matchupFacts,
  parseMatchupAdviceRequest,
  validateMatchupAdvice,
} from "@/lib/ai/matchup-advice";
import { AdviceError } from "@/lib/ai/progress";
import { adviceRoute } from "@/lib/ai/route";
import { generateJson } from "@/lib/ai/provider";
import { withBattleExtras } from "@/lib/ai/team-advice";
import { getMoveCoverages, getTypeRelations } from "@/lib/pokeapi/move-coverage";
import { loadPool } from "@/lib/pokeapi/pool";

const MAX_RETRIES = 1;

/** Who of your team to send in against the opponent's Pokémon. */
export async function POST(request: Request) {
  return adviceRoute(request, parseMatchupAdviceRequest, async (body, step) => {
    step("prepare");
    const [pool, relations, coverages] = await Promise.all([
      loadPool(),
      getTypeRelations(),
      getMoveCoverages([...body.members, ...body.opponents]),
    ]);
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
