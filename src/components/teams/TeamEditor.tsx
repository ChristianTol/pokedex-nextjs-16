"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useMoveCoverage } from "@/hooks/useMoveCoverage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import { useTeamMemberForms } from "@/hooks/useTeamMemberForms";
import {
  fullTeamAdviceStore,
  teamAdviceStore,
} from "@/hooks/useTeamAdvice";
import { useTeamActions } from "@/hooks/useTeams";
import { downloadFile, fileSafeName } from "@/lib/download-file";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import { formatName, formatNumber } from "@/lib/pokedex/shared/format";
import { MAX_TEAM_SIZE } from "@/lib/pokedex/teams/team";
import {
  MAX_TEAM_NAME,
  matchupOutdated,
  memberIds,
  serializeTeams,
  type SavedTeam,
  type Teams,
} from "@/lib/pokedex/teams/teams";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { EmptySlot } from "@/components/shared/EmptySlot";
import { GameSprite } from "@/components/shared/GameSprite";
import { MatchupAdvisor } from "./MatchupAdvisor";
import { PokemonPicker } from "@/components/shared/PokemonPicker";
import { TeamAdvisor } from "./TeamAdvisor";
import { TeamAnalysis, type TeamMember } from "./TeamAnalysis";
import { TeamBuildEditor } from "./TeamBuildEditor";
import { TeamMemberSummary } from "./TeamMemberSummary";
import { TypeBadge } from "@/components/types/TypeBadge";

type Props = {
  entries: PokemonIndexEntry[];
  team: SavedTeam;
  /** Every saved team, to take an opponent from. */
  teams: Teams;
  onBack: () => void;
};

const CARD_BUTTON =
  "rounded-lg border border-border/50 bg-surface/60 px-3 py-1.5 text-xs font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-selected";

/** One team: its Pokémon with their builds, its analysis and its matchup. */
export function TeamEditor({ entries, team, teams, onBack }: Props) {
  const { language, t } = useLanguage();
  const actions = useTeamActions(team.id);
  const ids = useMemo(() => memberIds(team), [team]);
  const { details: baseDetails, failed, retry } = usePokemonDetails(ids);
  // A member in another form (a Mega, say) shows that form's sprite, types and stats.
  const formDetails = useTeamMemberForms(team.members, baseDetails);
  const details = useMemo(
    () => ({ ...baseDetails, ...formDetails }),
    [baseDetails, formDetails],
  );
  const moveCoverage = useMoveCoverage(ids);
  const [buildFor, setBuildFor] = useState<number | null>(null);
  const entryById = useMemo(
    () => new Map(entries.map((entry) => [entry.id, entry])),
    [entries],
  );

  // The advice is about one team; it must not show up in another.
  useEffect(() => {
    teamAdviceStore.write(null);
    fullTeamAdviceStore.write(null);
  }, [team.id]);

  const full = ids.length >= MAX_TEAM_SIZE;
  const buildMember = team.members.find((member) => member.id === buildFor);

  const nameOf = (id: number) =>
    pickText(details[id]?.names, language) ??
    formatName(entryById.get(id)?.name ?? String(id));

  const loaded: TeamMember[] = ids.flatMap((id) =>
    details[id]
      ? [
          {
            id,
            name: nameOf(id),
            gameSprites: details[id].gameSprites,
            abilities: details[id].abilities.map((ability) => ({
              name: ability.name,
              label:
                pickText(ability.names, language) ?? formatName(ability.name),
            })),
            matchups: details[id].matchups,
          },
        ]
      : [],
  );
  const loading = ids.length > loaded.length && !failed;
  const ready = loaded.length === ids.length;
  const otherTeams = teams.filter((other) => other.id !== team.id);

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="team-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-9 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            ← {t("teams.back")}
          </button>
          <h2 id="team-title" className="sr-only">
            {team.name}
          </h2>
          <input
            // Starts over for another team, so the field shows its name.
            key={team.id}
            type="text"
            defaultValue={team.name}
            maxLength={MAX_TEAM_NAME}
            aria-label={t("teams.name")}
            onBlur={(event) => {
              actions.rename(event.target.value);
              // An empty name is refused; show the name that stays.
              if (!event.target.value.trim()) event.target.value = team.name;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-2xl font-bold hover:border-border focus-visible:border-border focus-visible:outline-2 focus-visible:outline-selected"
          />
          <button
            type="button"
            onClick={() =>
              downloadFile(
                `pokedex-team-${fileSafeName(team.name, "team")}.json`,
                serializeTeams([team]),
              )
            }
            className="h-9 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("teams.exportOne")}
          </button>
        </div>

        {full ? (
          <p className="text-sm text-muted">{t("team.full")}</p>
        ) : (
          <PokemonPicker
            entries={entries}
            label={t("team.search")}
            actionLabel={t("team.add")}
            onPick={actions.add}
            pickedIds={ids}
            pickedLabel={t("team.inTeam")}
          />
        )}
        <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: MAX_TEAM_SIZE }, (_, slot) => {
            const member = team.members[slot];
            if (!member) {
              return (
                <li key={`empty-${slot}`} className="flex">
                  <EmptySlot
                    label={t("team.emptySlot")}
                    className="min-h-56 w-full"
                  />
                </li>
              );
            }
            const { id } = member;
            const detail = details[id];
            return (
              <li
                key={id}
                className={`relative flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-surface p-5 ${
                  buildFor === id ? "border-selected" : "border-border"
                }`}
                style={{
                  background: detail ? typeBackground(detail.types) : undefined,
                }}
              >
                <button
                  type="button"
                  onClick={() => actions.remove(id)}
                  aria-label={`${nameOf(id)} ${t("team.remove")}`}
                  className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-surface-muted leading-none hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
                >
                  ×
                </button>
                <GameSprite
                  id={id}
                  sprites={detail?.gameSprites}
                  className="size-36"
                />
                <span className="text-xs text-muted">{formatNumber(id)}</span>
                <span className="text-center text-lg font-semibold">
                  {nameOf(id)}
                </span>
                <span className="flex min-h-5 flex-wrap justify-center gap-2">
                  {detail?.types.map((type) => (
                    <TypeBadge key={type} type={type} />
                  ))}
                </span>
                <TeamMemberSummary id={id} detail={detail} build={member.build} />
                {/* The button sits at the bottom, so the cards of a row line up. */}
                <button
                  type="button"
                  onClick={() => setBuildFor(id)}
                  aria-haspopup="dialog"
                  className={`mt-auto ${CARD_BUTTON}`}
                >
                  {member.build ? "✎ " : ""}
                  {t("teamBuild.edit")}
                </button>
              </li>
            );
          })}
        </ul>

        {buildMember && (
          <BuildDialog
            label={t("teamBuild.title").replace(
              "{name}",
              nameOf(buildMember.id),
            )}
            onClose={() => setBuildFor(null)}
          >
            <TeamBuildEditor
              // Starts over for another Pokémon.
              key={buildMember.id}
              id={buildMember.id}
              name={nameOf(buildMember.id)}
              build={buildMember.build}
              onChange={(change) => actions.setBuild(buildMember.id, change)}
              onClose={() => setBuildFor(null)}
            />
          </BuildDialog>
        )}
      </section>

      {ids.length === 0 ? (
        <div className="flex flex-col gap-4">
          <p className="text-muted">{t("team.empty")}</p>
          <TeamAdvisor
            team={ids}
            ready={false}
            full={false}
            onAdd={actions.add}
            onReplace={actions.replace}
            onSetTeam={actions.setTeam}
          />
        </div>
      ) : (
        <section className="flex flex-col gap-4">
          {failed && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm"
            >
              <span>{t("team.error")}</span>
              <button
                type="button"
                onClick={retry}
                className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
              >
                {t("common.retry")}
              </button>
            </div>
          )}
          {loading && (
            <p className="text-muted" aria-live="polite">
              {t("team.loading")}
            </p>
          )}
          <TeamAdvisor
            team={ids}
            ready={ready}
            full={full}
            onAdd={actions.add}
            onReplace={actions.replace}
            onSetTeam={actions.setTeam}
          />
          <MatchupAdvisor
            entries={entries}
            teamName={team.name}
            team={ids}
            ready={ready}
            matchup={team.matchup}
            outdated={matchupOutdated(team)}
            otherTeams={otherTeams}
            onOpponentsChange={actions.setOpponents}
            onAdviceChange={actions.setAdvice}
          />
          {loaded.length > 0 && (
            <TeamAnalysis members={loaded} moveCoverage={moveCoverage} />
          )}
        </section>
      )}
    </div>
  );
}

/** A window over the page for one build; Escape or a click outside closes it. */
function BuildDialog({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    // The page behind does not scroll while the window is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-full w-full max-w-4xl overflow-y-auto rounded-2xl border border-border bg-background p-4 shadow-xl sm:p-6"
      >
        {children}
      </div>
    </div>
  );
}
