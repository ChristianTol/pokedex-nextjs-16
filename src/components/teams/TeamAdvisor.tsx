"use client";

import { useMemo } from "react";
import { AdviceProgress } from "@/components/shared/AdviceProgress";
import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import {
  fullTeamAdviceStore,
  teamAdviceStore,
  useTeamAdvice,
} from "@/hooks/useTeamAdvice";
import { AI_LANGUAGE_NAMES } from "@/lib/ai/build-advice";
import { pickText } from "@/lib/i18n/languages";
import { formatName, formatNumber } from "@/lib/pokedex/shared/format";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { FullTeamPanel } from "./FullTeamPanel";
import { GameSprite } from "@/components/shared/GameSprite";
import { TypeBadge } from "@/components/types/TypeBadge";

type Props = {
  /** Species ids of the team. */
  team: readonly number[];
  /** All team data has loaded. */
  ready: boolean;
  full: boolean;
  onAdd: (id: number) => void;
  /** Swaps a team member for a suggestion, keeping its slot. */
  onReplace: (removeId: number, addId: number) => void;
  /** Makes these species the whole team. */
  onSetTeam: (ids: number[]) => void;
};

const SECTION_LABEL =
  "text-[11px] font-medium uppercase tracking-wide text-muted";

/**
 * Asks the AI what the team lacks and shows it with Pokémon that fix it. The
 * server only suggests Pokémon it picked from its own list; nothing is added
 * to the team until the user does it.
 */
export function TeamAdvisor({
  team,
  ready,
  full,
  onAdd,
  onReplace,
  onSetTeam,
}: Props) {
  const { language, t } = useLanguage();
  const available = useAiAvailable();
  const { advice, loading, failed, step, request, dismiss } =
    useTeamAdvice(teamAdviceStore);
  const fullTeam = useTeamAdvice(fullTeamAdviceStore);

  const suggestedIds = useMemo(
    () =>
      advice
        ? [
            ...new Set(
              advice.suggestions.flatMap(({ id, replaces }) =>
                replaces ? [id, replaces.id] : [id],
              ),
            ),
          ]
        : [],
    [advice],
  );
  const { details } = usePokemonDetails(suggestedIds);

  const disabledReason = !available
    ? t("ai.unavailable")
    : team.length === 0 || !ready
      ? t("team.adviceNeedsTeam")
      : null;

  const askFullTeam = () => {
    if (!available) return;
    dismiss();
    fullTeam.request({
      members: [],
      language: AI_LANGUAGE_NAMES[language],
      mode: "team",
    });
  };

  const ask = () => {
    if (disabledReason) return;
    fullTeam.dismiss();
    request({ members: [...team], language: AI_LANGUAGE_NAMES[language] });
  };

  return (
    <section
      aria-labelledby="team-advice-title"
      className="flex flex-col gap-3"
      data-pokemon-swipe-exempt
    >
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="team-advice-title" className="sr-only">
          {t("team.advice")}
        </h3>
        <button
          type="button"
          onClick={ask}
          disabled={!!disabledReason || loading}
          className="h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          ✨ {t("team.advice")}
        </button>
        <button
          type="button"
          onClick={askFullTeam}
          disabled={!available || loading || fullTeam.loading}
          className="h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          ✨ {t("team.fullTeam")}
        </button>
        {(loading || fullTeam.loading) && (
          <AdviceProgress
            step={loading ? step : fullTeam.step}
            kind={loading ? "team" : "fullTeam"}
            start="team.adviceLoading"
          />
        )}
        {!loading && !fullTeam.loading && disabledReason && (
          <span className="text-sm text-muted">{disabledReason}</span>
        )}
      </div>

      {(failed || fullTeam.failed) && (
        <p role="alert" className="text-sm text-muted">
          {t("team.adviceError")}
        </p>
      )}

      {fullTeam.advice && (
        <FullTeamPanel
          advice={fullTeam.advice}
          hasTeam={team.length > 0}
          onUse={onSetTeam}
          onDismiss={fullTeam.dismiss}
        />
      )}

      {advice && (
        <div className="grid gap-4 rounded-lg border border-border/50 bg-surface p-4 text-sm">
          <div className="grid gap-1">
            <p className={SECTION_LABEL}>{t("team.advice")}</p>
            <p className="leading-relaxed">{advice.verdict}</p>
          </div>

          {advice.suggestions.length > 0 && (
            <div className="grid gap-2">
              <p className={SECTION_LABEL}>{t("team.adviceSuggestions")}</p>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {advice.suggestions.map((suggestion) => {
                  const detail = details[suggestion.id];
                  const name =
                    pickText(detail?.names, language) ??
                    formatName(suggestion.name);
                  const inTeam = team.includes(suggestion.id);
                  const replaces =
                    suggestion.replaces && team.includes(suggestion.replaces.id)
                      ? suggestion.replaces
                      : null;
                  const replacesName = replaces
                    ? (pickText(details[replaces.id]?.names, language) ??
                      formatName(replaces.name))
                    : "";
                  return (
                    <li
                      key={suggestion.id}
                      className="flex flex-col gap-2 rounded-xl border border-border p-3"
                      style={{
                        background: typeBackground(
                          detail?.types ?? suggestion.types,
                        ),
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <GameSprite
                          id={suggestion.id}
                          sprites={detail?.gameSprites}
                          className="size-20"
                        />
                        <div className="grid min-w-0 gap-1">
                          <span className="text-xs text-muted">
                            {formatNumber(suggestion.id)}
                          </span>
                          <span className="break-words font-semibold">
                            {name}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {suggestion.types.map((type) => (
                              <TypeBadge key={type} type={type} />
                            ))}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-muted">{suggestion.reason}</p>
                      {replaces && (
                        <p className="flex items-center gap-2 rounded-lg bg-black/20 px-2 py-1 text-xs">
                          <span className="text-muted">
                            {t("team.adviceReplaces")}
                          </span>
                          <GameSprite
                            id={replaces.id}
                            sprites={details[replaces.id]?.gameSprites}
                            className="size-8"
                          />
                          <span className="font-semibold">{replacesName}</span>
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          replaces && !inTeam
                            ? onReplace(replaces.id, suggestion.id)
                            : onAdd(suggestion.id)
                        }
                        disabled={inTeam || (full && !replaces)}
                        aria-label={
                          replaces
                            ? `${name} ${t("team.adviceSwap")} ${replacesName}`
                            : `${name} ${t("team.add")}`
                        }
                        className="mt-auto h-8 self-start rounded-lg bg-foreground px-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {inTeam
                          ? t("team.inTeam")
                          : replaces
                            ? t("team.adviceSwap")
                            : t("team.adviceAdd")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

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
