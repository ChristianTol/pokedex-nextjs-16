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
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/format";
import { learnableMoves } from "@/lib/pokedex/learnable-moves";
import type { SavedBuild } from "@/lib/pokedex/saved-builds";
import { TRAINING_STAT_ORDER } from "@/lib/pokedex/training-advice";
import type { TrainingBuildKind } from "@/lib/pokedex/training-builds";
import { STAT_LABELS } from "./stat-style";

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
  const statLabel = (stat: string) => {
    const key = STAT_LABELS[stat];
    return key ? t(key) : formatName(stat);
  };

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
          className="grid gap-2 rounded-lg border border-border/50 bg-surface p-3 text-sm"
        >
          <p className="font-semibold">
            {t("ai.proposal")}
            {advice.role ? `: ${advice.role}` : ""}
          </p>
          <ul className="grid gap-1 text-xs">
            <li>
              {t("build.nature")}: {t(`nature.${advice.nature}`)}
            </li>
            <li>
              {t("detail.evs")}:{" "}
              {TRAINING_STAT_ORDER.filter((stat) => advice.evs[stat] > 0)
                .map((stat) => `${statLabel(stat)} ${advice.evs[stat]}`)
                .join(", ") || "-"}
            </li>
            <li>
              {t("detail.buildAbility")}: {abilityName(advice.ability)}
            </li>
            {advice.item && (
              <li>
                {t("build.item")}: {formatName(advice.item)}
              </li>
            )}
            <li>
              {t("detail.suggestedMoves")}:{" "}
              {advice.moves.map(moveName).join(", ")}
            </li>
          </ul>
          {advice.reason && <p className="text-xs">{advice.reason}</p>}
          <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => apply(advice)}
              className="h-8 rounded-lg bg-foreground px-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("ai.apply")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="h-8 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("ai.dismiss")}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
