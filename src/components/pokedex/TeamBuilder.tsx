"use client";

import { useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useTeams } from "@/hooks/useTeams";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import { defaultTeamName } from "@/lib/pokedex/teams";
import { TeamEditor } from "./TeamEditor";
import { TeamList } from "./TeamList";

/** The team page: the list of teams, or one team opened from it. */
export function TeamBuilder({ entries }: { entries: PokemonIndexEntry[] }) {
  const { t } = useLanguage();
  const { teams, create, duplicate, remove, importFile } = useTeams();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = teams.find((team) => team.id === openId);

  if (open) {
    return (
      <TeamEditor
        entries={entries}
        team={open}
        teams={teams}
        onBack={() => setOpenId(null)}
      />
    );
  }

  return (
    <TeamList
      teams={teams}
      onOpen={setOpenId}
      onCreate={() =>
        setOpenId(create(defaultTeamName(teams, t("teams.defaultName"))))
      }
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
