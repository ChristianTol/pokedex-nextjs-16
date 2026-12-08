import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { TeamBuilder } from "@/components/pokedex/TeamBuilder";
import { getPokemonIndex } from "@/lib/pokeapi/index-list";

export const metadata: Metadata = {
  title: "Team · Pokédex",
};

async function OpenTeam({ params }: { params: Promise<{ team: string }> }) {
  const [{ team }, entries] = await Promise.all([params, getPokemonIndex()]);
  return <TeamBuilder entries={entries} slug={decodeURIComponent(team)} />;
}

export default function OpenTeamPage({
  params,
}: {
  params: Promise<{ team: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <Suspense>
        <AppHeader />
      </Suspense>
      <Suspense>
        <OpenTeam params={params} />
      </Suspense>
    </main>
  );
}
