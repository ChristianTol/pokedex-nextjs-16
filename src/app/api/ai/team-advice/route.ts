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
  type TeamPokemon,
} from "@/lib/ai/team-advice";
import { configuredProvider, generateJson } from "@/lib/ai/provider";
import { getPokemonIndex, getTypeMemberIds } from "@/lib/pokeapi/index-list";
import { getMoveCoverages } from "@/lib/pokeapi/move-coverage";
import { getTypeCharts } from "@/lib/pokeapi/type-chart";
import type { TypeRelations } from "@/lib/pokedex/matchups";
import { STATS_INDEX } from "@/lib/pokedex/stats-data";
import { POKEMON_TYPES } from "@/lib/pokedex/types";

const MAX_RETRIES = 1;

/** The Pokémon of the app with their types, base stats and name. */
async function loadPool(): Promise<TeamPokemon[]> {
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

  try {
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
        const answer = await generateJson({
          system: FULL_TEAM_SYSTEM_PROMPT,
          prompt:
            attempt === 0
              ? prompt
              : `${prompt}\n\nYour previous answer was rejected: pick exactly six different Pokémon from the candidates, using the exact names.`,
          schema: FULL_TEAM_SCHEMA,
        }).catch(() => null);
        const team = validateFullTeam(answer, candidates, relations);
        if (team) return NextResponse.json(team);
      }
      // The model's answer was not usable: still give a team that covers
      // every type, picked from the type chart alone (no text).
      return NextResponse.json(
        fullTeamAdvice(
          "",
          greedyFullTeam(candidates, relations).map((candidate) => ({
            candidate,
            reason: "",
          })),
          [],
          relations,
        ),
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
      return NextResponse.json({ error: "Unknown Pokémon" }, { status: 400 });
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
      const answer = await generateJson({
        system: TEAM_ADVICE_SYSTEM_PROMPT,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was rejected: suggest Pokémon only from the candidates, using the exact names.`,
        schema: TEAM_ADVICE_SCHEMA,
      });
      proposal = validateTeamAdvice(answer, candidates, team);
    }
    if (!proposal) {
      return NextResponse.json(
        { error: "The answer was not valid team advice" },
        { status: 502 },
      );
    }
    return NextResponse.json(proposal);
  } catch {
    return NextResponse.json(
      { error: "Could not get advice" },
      { status: 502 },
    );
  }
}
