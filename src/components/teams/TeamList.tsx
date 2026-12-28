"use client";

import { useMemo } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import { downloadFile, fileSafeName } from "@/lib/download-file";
import { MAX_TEAM_SIZE } from "@/lib/pokedex/teams/team";
import {
  MAX_TEAMS,
  memberIds,
  serializeTeams,
  type SavedTeam,
  type Teams,
} from "@/lib/pokedex/teams/teams";
import { GameSprite } from "@/components/shared/GameSprite";
import { TeamsTransfer } from "./TeamsTransfer";
import { VersusStrip } from "./VersusView";

type Props = {
  teams: Teams;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (raw: string) => number;
};

const SMALL_BUTTON =
  "h-8 rounded-lg border border-border/50 px-3 text-xs font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** All saved teams; a team with a matchup shows it as a small versus. */
export function TeamList({
  teams,
  onOpen,
  onCreate,
  onDuplicate,
  onDelete,
  onImport,
}: Props) {
  const { t } = useLanguage();
  const atLimit = teams.length >= MAX_TEAMS;
  return (
    <section aria-labelledby="teams-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="teams-title" className="text-2xl font-bold">
          {t("teams.title")}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <TeamsTransfer teams={teams} onImport={onImport} />
          <button
            type="button"
            onClick={onCreate}
            disabled={atLimit}
            className="h-9 rounded-lg bg-accent-solid px-4 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            + {t("teams.new")}
          </button>
        </div>
      </div>
      {atLimit && <p className="text-sm text-muted">{t("teams.limit")}</p>}
      {teams.length === 0 ? (
        <p className="text-muted">{t("teams.empty")}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {teams.map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              onOpen={() => onOpen(team.id)}
              onDuplicate={() => onDuplicate(team.id)}
              onDelete={() => onDelete(team.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function TeamCard({
  team,
  onOpen,
  onDuplicate,
  onDelete,
}: {
  team: SavedTeam;
  onOpen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { t } = useLanguage();
  const members = useMemo(() => memberIds(team), [team]);
  const opponents = team.matchup?.opponents;
  const ids = useMemo(
    () => [...new Set([...members, ...(opponents ?? [])])],
    [members, opponents],
  );
  const { details } = usePokemonDetails(ids);
  const customised = team.members.some((member) => member.build);

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-muted hover:bg-surface-muted">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${t("teams.open")}: ${team.name}`}
        className="flex cursor-pointer flex-col gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-selected"
      >
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-lg font-semibold">{team.name}</span>
          <span className="text-xs text-muted">
            {t("teams.count").replace("{count}", String(members.length))}
            {customised && ` · ${t("teams.hasBuild")}`}
          </span>
        </span>
        {team.matchup ? (
          <VersusStrip
            members={members}
            opponents={team.matchup.opponents}
            details={details}
          />
        ) : members.length > 0 ? (
          <span className="flex flex-wrap" aria-hidden="true">
            {members.slice(0, MAX_TEAM_SIZE).map((id) => (
              <GameSprite
                key={id}
                id={id}
                sprites={details[id]?.gameSprites}
                className="size-12"
              />
            ))}
          </span>
        ) : (
          <span className="text-sm text-muted">{t("teams.noMembers")}</span>
        )}
        {team.matchup?.opponentName && (
          <span className="text-xs text-muted">
            {t("teams.vs")} {team.matchup.opponentName}
          </span>
        )}
      </button>
      <div className="flex flex-wrap gap-2 border-t border-border/50 pt-3">
        <button type="button" onClick={onDuplicate} className={SMALL_BUTTON}>
          {t("teams.duplicate")}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadFile(
              `pokedex-team-${fileSafeName(team.name, "team")}.json`,
              serializeTeams([team]),
            )
          }
          className={SMALL_BUTTON}
        >
          {t("teams.exportOne")}
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t("teams.deleteConfirm"))) onDelete();
          }}
          className={`${SMALL_BUTTON} ml-auto text-red-400`}
        >
          {t("teams.delete")}
        </button>
      </div>
    </li>
  );
}
