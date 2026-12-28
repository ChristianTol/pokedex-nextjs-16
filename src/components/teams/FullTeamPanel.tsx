"use client";

import { useMemo } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import type { FullTeamAdvice } from "@/lib/ai/team-advice";
import { pickText } from "@/lib/i18n/languages";
import { formatName, formatNumber } from "@/lib/pokedex/shared/format";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { GameSprite } from "@/components/shared/GameSprite";
import { TypeBadge } from "@/components/types/TypeBadge";

type Props = {
  advice: FullTeamAdvice;
  /** Whether the user has a team that applying this one would replace. */
  hasTeam: boolean;
  onUse: (ids: number[]) => void;
  onDismiss: () => void;
};

const SECTION_LABEL =
  "text-[11px] font-medium uppercase tracking-wide text-muted";

/** A whole suggested team, with the weaknesses and coverage it really has. */
export function FullTeamPanel({ advice, hasTeam, onUse, onDismiss }: Props) {
  const { language, t } = useLanguage();
  const ids = useMemo(() => advice.members.map(({ id }) => id), [advice]);
  const { details } = usePokemonDetails(ids);

  const use = () => {
    if (hasTeam && !window.confirm(t("team.fullTeamConfirm"))) return;
    onUse(ids);
  };

  return (
    <div className="grid gap-4 rounded-lg border border-border/50 bg-surface p-4 text-sm">
      <div className="grid gap-1">
        <p className={SECTION_LABEL}>{t("team.fullTeamTitle")}</p>
        {advice.verdict && <p className="leading-relaxed">{advice.verdict}</p>}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {advice.members.map((member) => {
          const detail = details[member.id];
          const name =
            pickText(detail?.names, language) ?? formatName(member.name);
          return (
            <li
              key={member.id}
              className="flex flex-col gap-2 rounded-xl border border-border p-3"
              style={{
                background: typeBackground(detail?.types ?? member.types),
              }}
            >
              <div className="flex items-center gap-3">
                <GameSprite
                  id={member.id}
                  sprites={detail?.gameSprites}
                  className="size-20"
                />
                <div className="grid min-w-0 gap-1">
                  <span className="text-xs text-muted">
                    {formatNumber(member.id)}
                  </span>
                  <span className="break-words font-semibold">{name}</span>
                  <span className="flex flex-wrap gap-1">
                    {member.types.map((type) => (
                      <TypeBadge key={type} type={type} />
                    ))}
                  </span>
                </div>
              </div>
              {member.reason && (
                <p className="text-xs text-muted">{member.reason}</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <p className={SECTION_LABEL}>{t("team.weaknesses")}</p>
          {advice.weaknesses.length === 0 ? (
            <p className="text-muted">{t("team.noWeaknesses")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {advice.weaknesses.map((type) => (
                <li key={type}>
                  <TypeBadge type={type} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid gap-2">
          <p className={SECTION_LABEL}>{t("team.gaps")}</p>
          {advice.gaps.length === 0 ? (
            <p className="inline-flex w-fit items-center gap-2 rounded-lg bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-700 dark:text-sky-300">
              <span aria-hidden="true">✓</span>
              {t("team.fullCoverage")}
              <span className="sr-only">. {t("team.noGaps")}</span>
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {advice.gaps.map((type) => (
                <li key={type}>
                  <TypeBadge type={type} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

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

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
        <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("ai.dismiss")}
          </button>
          <button
            type="button"
            onClick={use}
            className="h-9 shrink-0 rounded-lg bg-foreground px-4 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("team.fullTeamUse")}
          </button>
        </div>
      </div>
    </div>
  );
}
