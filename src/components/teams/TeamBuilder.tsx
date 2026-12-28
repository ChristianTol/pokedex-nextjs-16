"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useTeams } from "@/hooks/useTeams";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import {
  defaultTeamName,
  teamFromSlug,
  teamSlug,
} from "@/lib/pokedex/teams/teams";
import { TeamEditor } from "./TeamEditor";
import { TeamList } from "./TeamList";

const noSubscription = () => () => {};

/**
 * The team page: the list of teams at /teams, or one team at /<name>, so an
 * open team survives a refresh and can be linked to.
 */
export function TeamBuilder({
  entries,
  slug = null,
}: {
  entries: PokemonIndexEntry[];
  slug?: string | null;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const { teams, create, duplicate, remove, importFile } = useTeams();
  // Teams live in localStorage, so they are only known after hydration.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  // Renaming changes the URL; the id keeps the team open until it does.
  const [openId, setOpenId] = useState<string | null>(null);
  const bySlug = slug ? teamFromSlug(teams, slug) : null;
  if (bySlug && bySlug.id !== openId) setOpenId(bySlug.id);
  const open = bySlug ?? teams.find((team) => team.id === openId);
  const openSlug = open ? teamSlug(teams, open) : null;
  const unknown = Boolean(slug) && hydrated && !open;

  useEffect(() => {
    if (unknown) router.replace("/teams");
    else if (open && openSlug && openSlug !== slug) {
      router.replace(`/${openSlug}`);
    }
  }, [unknown, open, openSlug, slug, router]);

  if (slug && !open) return null;

  if (open) {
    return (
      <TeamEditor
        entries={entries}
        team={open}
        teams={teams}
        onBack={() => {
          setOpenId(null);
          router.push("/teams");
        }}
      />
    );
  }

  const go = (id: string) => {
    const team = teams.find((item) => item.id === id);
    if (team) router.push(`/${teamSlug(teams, team)}`);
  };

  return (
    <TeamList
      teams={teams}
      onOpen={(id) => go(id)}
      onCreate={() => {
        const id = create(defaultTeamName(teams, t("teams.defaultName")));
        if (id) setOpenId(id);
      }}
      onDuplicate={(id) => {
        const source = teams.find((team) => team.id === id);
        if (source) {
          duplicate(id, `${source.name} (${t("teams.copy")})`);
        }
      }}
      onDelete={remove}
      onImport={importFile}
    />
  );
}
