import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useBuildAdvice } from "@/hooks/useBuildAdvice";
import { useLanguage } from "@/hooks/useLanguage";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import {
  AI_LANGUAGE_NAMES,
  type BuildAdvice,
  type BuildAdviceRequest,
} from "@/lib/ai/build-advice";
import { pickText } from "@/lib/i18n/languages";
import { abilityDescriptionForGame } from "@/lib/pokedex/game-detail";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/format";
import { learnableMoves } from "@/lib/pokedex/learnable-moves";
import type { SavedBuild } from "@/lib/pokedex/saved-builds";
import {
  MAX_EV_PER_STAT,
  natureStatEffect,
} from "@/lib/pokedex/training-advice";
import type { TrainingBuildKind } from "@/lib/pokedex/training-builds";
import { BattleItemChip, BattleItemDescription } from "./BattleItem";
import { ClampedText } from "./ClampedText";
import { MoveChip } from "./MoveChip";
import { STAT_COLORS, STAT_LABELS } from "./stat-style";

/** The usual order of the stats, as everywhere else in the app. */
const EV_ORDER = [
  "hp",
  "attack",
  "defense",
  "special-attack",
  "special-defense",
  "speed",
] as const;

const LABEL_CLASS =
  "pt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted break-words";

type Props = {
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  itemOptions: string[];
  suggestedItem: string | null;
  suggestedAbility: string | null;
  /** Writes the accepted fields into the build, like the manual editors do. */
  onApply: (change: SavedBuild) => void;
};

/**
 * Asks the AI for a build and shows it as a proposal. Nothing changes until
 * the user applies it, and only options the app itself offers are accepted.
 */
export function AiBuildAdvisor({
  detail,
  moves,
  game,
  kind,
  itemOptions,
  suggestedItem,
  suggestedAbility,
  onApply,
}: Props) {
  const { language, t } = useLanguage();
  const available = useAiAvailable();
  const { advice, loading, failed, request, dismiss } = useBuildAdvice();

  const movesReady = !!game && !!moves.data && moves.data.game === game;
  const disabledReason = !available
    ? t("ai.unavailable")
    : !movesReady
      ? t("ai.needsMoves")
      : null;

  const ask = () => {
    if (!game || !moves.data || moves.data.game !== game) return;
    const body: BuildAdviceRequest = {
      pokemon: detail.name,
      types: [...detail.types],
      stats: detail.stats.map(({ name, value }) => ({ name, value })),
      abilities: detail.abilities.map(({ name }) => name),
      items: itemOptions,
      moves: learnableMoves(moves.data, { eggMoves: false }).flatMap((move) =>
        move.damageClass
          ? [
              {
                name: move.name,
                type: move.type,
                damageClass: move.damageClass,
                power: move.power,
                accuracy: move.accuracy,
                priority: move.priority,
              },
            ]
          : [],
      ),
      game,
      kind,
      language: AI_LANGUAGE_NAMES[language],
    };
    request(body);
  };

  const apply = (proposal: BuildAdvice) => {
    onApply({
      nature: proposal.nature,
      evs: proposal.evs,
      moves: proposal.moves,
      // What equals the suggestion is not stored, so it keeps following it.
      ability:
        proposal.ability === suggestedAbility ? undefined : proposal.ability,
      item:
        !proposal.item || proposal.item === suggestedItem
          ? undefined
          : proposal.item,
    });
    dismiss();
  };

  const moveName = (slug: string) => {
    const move = moves.data
      ? learnableMoves(moves.data).find(({ name }) => name === slug)
      : undefined;
    return (move && pickText(move.names, language)) || formatName(slug);
  };
  const abilityName = (slug: string) => {
    const entry = detail.abilities.find(({ name }) => name === slug);
    return (entry && pickText(entry.names, language)) || formatName(slug);
  };
  const abilityDescription = (slug: string) => {
    const entry = detail.abilities.find(({ name }) => name === slug);
    return entry ? abilityDescriptionForGame(entry, game, language) : null;
  };
  const statLabel = (stat: string) => {
    const key = STAT_LABELS[stat];
    return key ? t(key) : formatName(stat);
  };
  /** A stat name with a dot in the colour the stat has everywhere else. */
  const statName = (stat: string) => (
    <span className="inline-flex items-center gap-1 font-medium">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${STAT_COLORS[stat] ?? "bg-accent"}`}
      />
      {statLabel(stat)}
    </span>
  );
  const adviceMoves = advice
    ? advice.moves.map((slug) => ({
        slug,
        info: moves.data
          ? learnableMoves(moves.data).find(({ name }) => name === slug)
          : undefined,
      }))
    : [];
  const shownEvs = advice
    ? EV_ORDER.filter((stat) => (advice.evs[stat] ?? 0) > 0)
    : [];
  const natureEffect = advice
    ? natureStatEffect(advice.nature)
    : { increasedStat: "", decreasedStat: "" };

  return (
    <div data-pokemon-swipe-exempt className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={ask}
          disabled={!!disabledReason || loading}
          title={disabledReason ?? undefined}
          className="h-8 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          ✨ {t("ai.advice")}
        </button>
        {loading && (
          <span role="status" className="text-xs text-muted">
            {t("ai.loading")}
          </span>
        )}
        {!loading && disabledReason && (
          <span className="text-xs text-muted">{disabledReason}</span>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-xs text-muted">
          {t("ai.error")}
        </p>
      )}
      {advice && (
        <section
          aria-label={t("ai.proposal")}
          className="grid gap-4 rounded-lg border border-border/50 bg-surface p-4 text-sm"
        >
          <div className="grid gap-0.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              {t("ai.proposal")}
            </p>
            {advice.role && (
              <p className="text-base font-semibold">{advice.role}</p>
            )}
          </div>
          <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-3 text-sm">
            <dt className={LABEL_CLASS}>{t("build.nature")}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                {t(`nature.${advice.nature}`)}
              </span>
              {natureEffect.increasedStat && (
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-muted">
                  <span className="text-red-600 dark:text-red-400">↑</span>{" "}
                  {statLabel(natureEffect.increasedStat)}{" "}
                  <span className="text-blue-700 dark:text-blue-400">↓</span>{" "}
                  {statLabel(natureEffect.decreasedStat)}
                </span>
              )}
            </dd>
            <dt className={LABEL_CLASS}>{t("detail.evs")}</dt>
            <dd>
              {shownEvs.length > 0 ? (
                <ul className="grid gap-1.5">
                  {shownEvs.map((stat) => (
                    <li
                      key={stat}
                      className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-xs"
                    >
                      {statName(stat)}
                      <span
                        aria-hidden="true"
                        className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                      >
                        <span
                          className={`block h-full rounded-full ${STAT_COLORS[stat] ?? "bg-accent"}`}
                          style={{
                            width: `${Math.min(100, (advice.evs[stat] / MAX_EV_PER_STAT) * 100)}%`,
                          }}
                        />
                      </span>
                      <span className="text-right font-medium tabular-nums">
                        {advice.evs[stat]}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                "-"
              )}
            </dd>
            <dt className={LABEL_CLASS}>{t("detail.buildAbility")}</dt>
            <dd className="grid gap-0.5">
              <span className="font-medium">{abilityName(advice.ability)}</span>
              <ClampedText text={abilityDescription(advice.ability)} />
            </dd>
            {advice.item && (
              <>
                <dt className={LABEL_CLASS}>{t("build.item")}</dt>
                <dd className="grid gap-0.5">
                  <BattleItemChip item={advice.item} />
                  <BattleItemDescription item={advice.item} />
                </dd>
              </>
            )}
            <dt className={LABEL_CLASS}>{t("detail.suggestedMoves")}</dt>
            <dd>
              <ul className="flex flex-wrap gap-2 text-xs">
                {adviceMoves.map(({ slug, info }) =>
                  info ? (
                    <MoveChip key={slug} move={info} />
                  ) : (
                    <li
                      key={slug}
                      className="rounded-full border border-border/50 bg-surface-muted px-2.5 py-1 font-medium"
                    >
                      {moveName(slug)}
                    </li>
                  ),
                )}
              </ul>
            </dd>
          </dl>
          {advice.reason && (
            <div className="grid gap-1 border-t border-border/50 pt-3">
              <p className="text-sm leading-relaxed">{advice.reason}</p>
              <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
            </div>
          )}
          {!advice.reason && (
            <p className="border-t border-border/50 pt-3 text-[11px] text-muted">
              {t("ai.disclaimer")}
            </p>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => apply(advice)}
              className="h-9 flex-1 rounded-lg bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:flex-none"
            >
              {t("ai.apply")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="h-9 rounded-lg px-3 text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("ai.dismiss")}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
