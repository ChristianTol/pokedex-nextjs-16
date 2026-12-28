"use client";

import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useCompareAdvice } from "@/hooks/useCompareAdvice";
import { useLanguage } from "@/hooks/useLanguage";
import { AI_LANGUAGE_NAMES } from "@/lib/ai/build-advice";
import { AdviceProgress } from "@/components/shared/AdviceProgress";

type Props = {
  a: { id: number; name: string };
  b: { id: number; name: string };
};

const BUTTON =
  "h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50";

/**
 * "Who wins?": the winner is computed on the server from the type chart and
 * speed; the AI only explains it. Asked on demand and forgotten when either
 * Pokémon changes (the parent gives it a key per pair).
 */
export function CompareAdvisor({ a, b }: Props) {
  const { language, t } = useLanguage();
  const available = useAiAvailable();
  const { advice, loading, failed, step, request, dismiss } =
    useCompareAdvice();
  const winner = advice
    ? advice.winner === "a"
      ? advice.a.name
      : advice.winner === "b"
        ? advice.b.name
        : null
    : null;

  return (
    <section
      aria-labelledby="compare-ai-title"
      className="flex flex-col gap-3"
      data-pokemon-swipe-exempt
    >
      <h3
        id="compare-ai-title"
        className="text-sm font-semibold uppercase tracking-wide text-muted"
      >
        {t("compare.ai.title")}
      </h3>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() =>
            request({ a: a.id, b: b.id, language: AI_LANGUAGE_NAMES[language] })
          }
          disabled={!available || loading}
          className={BUTTON}
        >
          ✨ {advice ? t("compare.ai.again") : t("compare.ai.analyze")}
        </button>
        {loading && (
          <AdviceProgress
            step={step}
            kind="matchup"
            start="compare.ai.loading"
          />
        )}
        {!loading && !available && (
          <span className="text-sm text-muted">{t("ai.unavailable")}</span>
        )}
      </div>

      {failed && (
        <p role="alert" className="text-sm text-muted">
          {t("compare.ai.error")}
        </p>
      )}

      {advice && (
        <div className="grid gap-3 rounded-lg border border-border/50 bg-surface p-4 text-sm">
          <p className="text-base font-semibold">
            {winner
              ? t("compare.ai.winner").replace("{name}", winner)
              : t("compare.ai.even")}
          </p>
          {advice.verdict && (
            <p className="leading-relaxed">{advice.verdict}</p>
          )}
          {advice.points.length > 0 && (
            <ul className="grid gap-1.5">
              {advice.points.map((point) => (
                <li key={point} className="flex gap-2">
                  <span aria-hidden="true" className="text-muted">
                    •
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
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
