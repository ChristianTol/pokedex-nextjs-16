"use client";

import { useMemo } from "react";
import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useLanguage } from "@/hooks/useLanguage";
import { AdviceProgress } from "@/components/shared/AdviceProgress";
import { useMatchupAdvice } from "@/hooks/useMatchupAdvice";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import { AI_LANGUAGE_NAMES } from "@/lib/ai/build-advice";
import type {
  Duel,
  MatchupAdvice,
  OpponentMatchup,
} from "@/lib/ai/matchup-advice";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import { formatName } from "@/lib/pokedex/shared/format";
import { MAX_TEAM_SIZE } from "@/lib/pokedex/teams/team";
import {
  memberIds,
  type SavedTeam,
  type TeamMatchup,
} from "@/lib/pokedex/teams/teams";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { GameSprite } from "@/components/shared/GameSprite";
import { PokemonPicker } from "@/components/shared/PokemonPicker";
import { TypeBadge } from "@/components/types/TypeBadge";
import { VersusView } from "./VersusView";

type Props = {
  entries: readonly PokemonIndexEntry[];
  teamName: string;
  /** Species ids of the team. */
  team: readonly number[];
  /** All team data has loaded. */
  ready: boolean;
  /** The saved matchup of the team, if there is one. */
  matchup: TeamMatchup | undefined;
  /** The team or the opponents changed since the analysis. */
  outdated: boolean;
  /** The user's other teams, to take the opponents from. */
  otherTeams: readonly SavedTeam[];
  onOpponentsChange: (opponents: number[], opponentName?: string) => void;
  onAdviceChange: (advice: MatchupAdvice | null) => void;
};

const SECTION_LABEL =
  "text-[11px] font-medium uppercase tracking-wide text-muted";

const BUTTON =
  "h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50";

/** Super effective is good news when you hit, bad news when you get hit. */
const OFFENSE_CLASS = "text-sky-300";
const THREAT_CLASS = "text-red-300";

/**
 * Compares the team with an opponent's Pokémon and says who to send in
 * against each. The duels are computed on the server from the type chart;
 * the AI only explains them, and nothing changes in the team. The opponents
 * and the analysis are saved with the team.
 */
export function MatchupAdvisor({
  entries,
  teamName,
  team,
  ready,
  matchup,
  outdated,
  otherTeams,
  onOpponentsChange,
  onAdviceChange,
}: Props) {
  const { language, t } = useLanguage();
  const available = useAiAvailable();
  const { advice, loading, failed, step, request, dismiss } = useMatchupAdvice({
    advice: matchup?.advice ?? null,
    onChange: onAdviceChange,
  });
  const opponents = useMemo(() => matchup?.opponents ?? [], [matchup]);
  const opponentTeams = otherTeams.filter((other) => other.members.length > 0);

  const ids = useMemo(
    () => [...new Set([...team, ...opponents])],
    [team, opponents],
  );
  const { details } = usePokemonDetails(ids);
  const entryById = useMemo(
    () => new Map(entries.map((entry) => [entry.id, entry])),
    [entries],
  );

  const nameOf = (id: number) =>
    pickText(details[id]?.names, language) ??
    formatName(entryById.get(id)?.name ?? String(id));

  const full = opponents.length >= MAX_TEAM_SIZE;
  const disabledReason = !available
    ? t("ai.unavailable")
    : team.length === 0 || !ready
      ? t("team.adviceNeedsTeam")
      : opponents.length === 0
        ? t("matchup.needsOpponent")
        : null;

  const ask = () => {
    if (disabledReason) return;
    request({
      members: [...team],
      opponents,
      language: AI_LANGUAGE_NAMES[language],
    });
  };

  // A new set of opponents makes the old analysis outdated.
  const change = (next: number[], name?: string) => {
    dismiss();
    onOpponentsChange(next, name);
  };

  return (
    <section
      aria-labelledby="matchup-title"
      className="flex flex-col gap-3"
      data-pokemon-swipe-exempt
    >
      <h3 id="matchup-title" className="text-lg font-semibold">
        {t("matchup.title")}
      </h3>

      {full ? (
        <p className="text-sm text-muted">{t("matchup.full")}</p>
      ) : (
        <PokemonPicker
          entries={entries}
          label={t("matchup.search")}
          actionLabel={t("matchup.add")}
          onPick={(id) => change([...opponents, id], matchup?.opponentName)}
          pickedIds={opponents}
          pickedLabel={t("matchup.picked")}
        />
      )}

      {opponentTeams.length > 0 && !full && (
        <label className="grid max-w-xs gap-1 text-sm">
          <span className={SECTION_LABEL}>{t("matchup.source")}</span>
          <select
            value=""
            onChange={(event) => {
              const other = opponentTeams.find(
                (candidate) => candidate.id === event.target.value,
              );
              if (other) change(memberIds(other), other.name);
            }}
            className="h-9 rounded-lg border border-border/50 bg-surface px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <option value="">{t("matchup.sourceNone")}</option>
            {opponentTeams.map((other) => (
              <option key={other.id} value={other.id}>
                {other.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {opponents.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {opponents.map((id) => (
            <li
              key={id}
              className="flex items-center gap-1 rounded-full border border-border bg-surface py-0.5 pl-1 pr-2 text-sm"
            >
              <GameSprite
                id={id}
                sprites={details[id]?.gameSprites}
                className="size-8"
              />
              <span className="font-medium">{nameOf(id)}</span>
              <button
                type="button"
                onClick={() =>
                  change(
                    opponents.filter((other) => other !== id),
                    matchup?.opponentName,
                  )
                }
                aria-label={`${nameOf(id)} ${t("matchup.remove")}`}
                className="ml-1 flex size-6 items-center justify-center rounded-full leading-none hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {opponents.length > 0 && (
        <VersusView
          teamName={teamName}
          members={team}
          opponentName={matchup?.opponentName ?? t("matchup.opponent")}
          opponents={opponents}
          details={details}
          nameOf={nameOf}
          leadId={outdated ? undefined : advice?.lead.id}
          unanswered={outdated ? undefined : advice?.unanswered}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={ask}
          disabled={!!disabledReason || loading}
          className={BUTTON}
        >
          ✨ {advice ? t("matchup.reanalyze") : t("matchup.analyze")}
        </button>
        {opponents.length > 0 && (
          <button
            type="button"
            onClick={() => change([])}
            className="h-9 rounded-lg px-3 text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("matchup.clear")}
          </button>
        )}
        {loading && (
          <AdviceProgress step={step} kind="matchup" start="matchup.loading" />
        )}
        {!loading && disabledReason && (
          <span className="text-sm text-muted">{disabledReason}</span>
        )}
      </div>

      {failed && (
        <p role="alert" className="text-sm text-muted">
          {t("matchup.error")}
        </p>
      )}

      {advice && outdated && (
        <p role="status" className="text-sm text-muted">
          {t("matchup.outdated")}
        </p>
      )}

      {advice && (
        <div className="grid gap-4 rounded-lg border border-border/50 bg-surface p-4 text-sm">
          {advice.verdict && (
            <div className="grid gap-1">
              <p className={SECTION_LABEL}>{t("matchup.verdict")}</p>
              <p className="leading-relaxed">{advice.verdict}</p>
            </div>
          )}

          <p className="flex flex-wrap items-center gap-2">
            <span className={SECTION_LABEL}>{t("matchup.lead")}</span>
            <GameSprite
              id={advice.lead.id}
              sprites={details[advice.lead.id]?.gameSprites}
              className="size-10"
            />
            <span className="font-semibold">{nameOf(advice.lead.id)}</span>
          </p>

          <ul className="grid gap-3 lg:grid-cols-2">
            {advice.opponents.map((opponent) => (
              <OpponentCard
                key={opponent.id}
                opponent={opponent}
                unanswered={advice.unanswered.includes(opponent.id)}
                nameOf={nameOf}
                spritesOf={(id) => details[id]?.gameSprites}
              />
            ))}
          </ul>

          {advice.tips.length > 0 && (
            <div className="grid gap-2">
              <p className={SECTION_LABEL}>{t("team.adviceTips")}</p>
              <ul className="grid gap-1.5">
                {advice.tips.map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <span aria-hidden="true" className="text-muted">
                      •
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-3">
            <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
            <button
              type="button"
              onClick={dismiss}
              className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("ai.dismiss")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

type CardProps = {
  opponent: OpponentMatchup;
  unanswered: boolean;
  nameOf: (id: number) => string;
  spritesOf: (id: number) => Parameters<typeof GameSprite>[0]["sprites"];
};

function OpponentCard({ opponent, unanswered, nameOf, spritesOf }: CardProps) {
  const { t } = useLanguage();
  const speedLabel: Record<Duel["speed"], string> = {
    faster: t("matchup.faster"),
    slower: t("matchup.slower"),
    tie: t("matchup.tie"),
  };
  return (
    <li
      className="flex flex-col gap-3 rounded-xl border border-border p-3"
      style={{ background: typeBackground(opponent.types) }}
    >
      <div className="flex items-center gap-3">
        <GameSprite
          id={opponent.id}
          sprites={spritesOf(opponent.id)}
          className="size-16"
        />
        <div className="grid min-w-0 gap-1">
          <span className="break-words font-semibold">
            {nameOf(opponent.id)}
          </span>
          <span className="flex flex-wrap gap-1">
            {opponent.types.map((type) => (
              <TypeBadge key={type} type={type} />
            ))}
          </span>
        </div>
      </div>

      <div className="grid gap-1 rounded-lg bg-black/20 p-2">
        <p className="flex items-center gap-2">
          <span className="text-xs text-muted">{t("matchup.best")}</span>
          <GameSprite
            id={opponent.best.id}
            sprites={spritesOf(opponent.best.id)}
            className="size-8"
          />
          <span className="font-semibold">{nameOf(opponent.best.id)}</span>
        </p>
        {opponent.reason && (
          <p className="text-xs text-muted">{opponent.reason}</p>
        )}
        {unanswered && (
          <p className="text-xs font-medium text-red-300">
            {t("matchup.noAnswer")}
          </p>
        )}
      </div>

      <details>
        <summary className="cursor-pointer text-xs font-medium text-muted">
          {t("matchup.duels")}
        </summary>
        <ul className="mt-2 grid gap-1.5">
          {opponent.duels.map((duel) => (
            <li
              key={duel.memberId}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
            >
              <span className="flex w-36 items-center gap-1">
                <GameSprite
                  id={duel.memberId}
                  sprites={spritesOf(duel.memberId)}
                  className="size-8"
                />
                <span className="truncate font-medium">
                  {nameOf(duel.memberId)}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <span className="text-muted">{t("matchup.hits")}</span>
                <TypeBadge
                  type={duel.offense.type}
                  multiplier={duel.offense.multiplier}
                  multiplierClass={OFFENSE_CLASS}
                  compact
                />
              </span>
              <span className="flex items-center gap-1">
                <span className="text-muted">{t("matchup.hitBy")}</span>
                <TypeBadge
                  type={duel.threat.type}
                  multiplier={duel.threat.multiplier}
                  multiplierClass={THREAT_CLASS}
                  compact
                />
              </span>
              <span className="text-muted">{speedLabel[duel.speed]}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}
