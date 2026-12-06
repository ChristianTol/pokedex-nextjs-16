import { NextResponse } from "next/server";
import {
  FULL_TEAM_SCHEMA,
  FULL_TEAM_SYSTEM_PROMPT,
  TEAM_ADVICE_SCHEMA,
  TEAM_ADVICE_SYSTEM_PROMPT,
  fullTeamAdvice,
  fullTeamCandidates,
  fullTeamPrompt,
  greedyFullTeam,
  matchupsFor,
  parseTeamAdviceRequest,
  refreshCandidate,
  refreshFullCandidate,
  withBattleExtras,
  teamAdvicePrompt,
  teamCandidates,
  teamFacts,
  validateFullTeam,
  validateTeamAdvice,
} from "@/lib/ai/team-advice";
import { AdviceError, adviceResponse } from "@/lib/ai/progress";
import { configuredProvider, generateJson } from "@/lib/ai/provider";
import { getMoveCoverages } from "@/lib/pokeapi/move-coverage";
import { loadPool } from "@/lib/pokeapi/pool";
import { getTypeCharts } from "@/lib/pokeapi/type-chart";
import type { TypeRelations } from "@/lib/pokedex/matchups";

const MAX_RETRIES = 1;

/** Advice for a team: what it lacks and which Pokémon would help. */
export async function POST(request: Request) {
  if (!configuredProvider()) {
    return NextResponse.json(
      { error: "AI is not configured" },
      { status: 503 },
    );
  }

  const advice = parseTeamAdviceRequest(await request.json().catch(() => null));
  if (!advice) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  return adviceResponse(request, async (step) => {
    step("prepare");
    const [pool, charts] = await Promise.all([loadPool(), getTypeCharts()]);
    const relations: Record<string, TypeRelations> = Object.fromEntries(
      charts.map(({ chart }) => [
        chart.name,
        { name: chart.name, damage_relations: chart.relations },
      ]),
    );
    if (advice.mode === "team") {
      const shortlist = fullTeamCandidates(pool, relations);
      const coverages = await getMoveCoverages(shortlist.map(({ id }) => id));
      const candidates = shortlist.map((candidate) =>
        refreshFullCandidate(
          withBattleExtras(candidate, coverages.get(candidate.id), relations),
          relations,
        ),
      );
      const prompt = fullTeamPrompt(advice, candidates);
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        step(attempt === 0 ? "generate" : "retry");
        const answer = await generateJson({
          system: FULL_TEAM_SYSTEM_PROMPT,
          prompt:
            attempt === 0
              ? prompt
              : `${prompt}\n\nYour previous answer was rejected: pick exactly six different Pokémon from the candidates, using the exact names.`,
          schema: FULL_TEAM_SCHEMA,
        }).catch(() => null);
        step("check");
        const team = validateFullTeam(answer, candidates, relations);
        if (team) return team;
      }
      // The model's answer was not usable: still give a team that covers
      // every type, picked from the type chart alone (no text).
      step("fallback");
      return fullTeamAdvice(
          "",
          greedyFullTeam(candidates, relations).map((candidate) => ({
            candidate,
            reason: "",
          })),
          [],
          relations,
        );
    }

    const byId = new Map(pool.map((pokemon) => [pokemon.id, pokemon]));
    const teamCoverages = await getMoveCoverages(advice.members);
    const team = advice.members.flatMap((id) => {
      const pokemon = byId.get(id);
      return pokemon
        ? [withBattleExtras(pokemon, teamCoverages.get(id), relations)]
        : [];
    });
    if (team.length !== advice.members.length) {
      throw new AdviceError(400, "Unknown Pokémon");
    }

    const facts = teamFacts(
      team,
      team.map((member) => matchupsFor(member, relations)),
    );
    const shortlist = teamCandidates(pool, team, facts, relations);
    const candidateCoverages = await getMoveCoverages(
      shortlist.map(({ id }) => id),
    );
    const candidates = shortlist.map((candidate) =>
      refreshCandidate(
        withBattleExtras(
          candidate,
          candidateCoverages.get(candidate.id),
          relations,
        ),
        facts,
        relations,
      ),
    );
    const prompt = teamAdvicePrompt(advice, team, facts, candidates);

    let proposal = null;
    for (let attempt = 0; attempt <= MAX_RETRIES && !proposal; attempt++) {
      step(attempt === 0 ? "generate" : "retry");
      const answer = await generateJson({
        system: TEAM_ADVICE_SYSTEM_PROMPT,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was rejected: suggest Pokémon only from the candidates, using the exact names.`,
        schema: TEAM_ADVICE_SCHEMA,
      });
      step("check");
      proposal = validateTeamAdvice(answer, candidates, team);
    }
    if (!proposal) {
      throw new AdviceError(502, "The answer was not valid team advice");
    }
    return proposal;
  });
}
