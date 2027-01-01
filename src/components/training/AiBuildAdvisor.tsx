import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdviceProgress } from "@/components/shared/AdviceProgress";
import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useBuildAdvice } from "@/hooks/useBuildAdvice";
import { useLanguage } from "@/hooks/useLanguage";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import {
  AI_LANGUAGE_NAMES,
  adviceMovesOf,
  type BuildAdvice,
  type BuildAdviceRequest,
} from "@/lib/ai/build-advice";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formItem } from "@/lib/pokedex/builds/battle-items";
import { learnableMoves } from "@/lib/pokedex/builds/learnable-moves";
import {
  MAX_BUILD_NAME_LENGTH,
  type SavedBuild,
} from "@/lib/pokedex/builds/saved-builds";
import type { TrainingBuildKind } from "@/lib/pokedex/builds/training-builds";

type Props = {
  /** The build's name; an input while it is being renamed. */
  title: ReactNode;
  /** Small buttons (rename, delete) next to the advice button. */
  actions?: ReactNode;
  /** Placed after the advice button(s). */
  trailing?: ReactNode;
  icon: string;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  itemOptions: string[];
  suggestedItem: string | null;
  suggestedAbility: string | null;
  /** The abilities the AI may choose from; all of them when absent or empty. */
  abilityOptions?: string[];
  /** What the user has saved now; it is what Decline goes back to. */
  saved: SavedBuild | undefined;
  /** Writes the fields into the build, like the manual editors do. */
  onApply: (change: SavedBuild) => void;
  /** Called with the build from before the advice while it awaits keep or decline, else null. */
  onPendingChange?: (
    pending: { previous: SavedBuild | undefined } | null,
  ) => void;
};

/**
 * The title of a build card with the AI advice button next to it. The advice
 * is applied to the build at once; the notice below the title lets the user
 * keep it or go back to the build as it was.
 */
export function AiBuildAdvisor({
  title,
  actions,
  trailing,
  icon,
  detail,
  moves,
  game,
  kind,
  itemOptions,
  suggestedItem,
  suggestedAbility,
  abilityOptions,
  saved,
  onApply,
  onPendingChange,
}: Props) {
  const { language, t } = useLanguage();
  const available = useAiAvailable();
  const { loading, failed, step, request, dismiss } = useBuildAdvice();
  const [proposal, setProposal] = useState<{
    advice: BuildAdvice;
    previous: SavedBuild | undefined;
  } | null>(null);
  const latestSaved = useRef(saved);
  useEffect(() => {
    latestSaved.current = saved;
  });

  const movesReady = !!game && !!moves.data && moves.data.game === game;
  const disabledReason = !available
    ? t("ai.unavailable")
    : !movesReady
      ? t("ai.needsMoves")
      : null;

  const ask = (adviceKind: TrainingBuildKind) => {
    if (!game || !moves.data || moves.data.game !== game || disabledReason) {
      return;
    }
    const body: BuildAdviceRequest = {
      pokemon: detail.name,
      types: [...detail.types],
      stats: detail.stats.map(({ name, value }) => ({ name, value })),
      abilities: abilityOptions?.length ? abilityOptions : detail.abilities.map(({ name }) => name),
      items: itemOptions,
      moves: adviceMovesOf(learnableMoves(moves.data)),
      game,
      kind: adviceKind,
      language: AI_LANGUAGE_NAMES[language],
    };
    // A form tied to an item (a Mega stone, Arceus's plate, Silvally's memory)
    // is only that form while holding it, so the advice keeps the item.
    const isNormalForm = detail.forms.find(
      (form) => form.name === detail.name,
    )?.isDefault;
    const tiedItem = isNormalForm ? null : formItem(detail.name, game);
    request(body, (advice) => {
      const item = tiedItem ?? advice.item;
      setProposal({ advice, previous: latestSaved.current });
      onPendingChange?.({ previous: latestSaved.current });
      onApply({
        nature: advice.nature,
        evs: advice.evs,
        moves: advice.moves,
        // What equals the suggestion is not stored, so it keeps following it.
        ability:
          advice.ability === suggestedAbility ? undefined : advice.ability,
        item:
          !item || item === suggestedItem ? undefined : item,
      });
    });
  };

  const close = () => {
    setProposal(null);
    onPendingChange?.(null);
    dismiss();
  };
  // Keeping the advice also takes over the name the AI gave the build.
  const keep = () => {
    const name = proposal?.advice.role.trim().slice(0, MAX_BUILD_NAME_LENGTH);
    if (name) onApply({ name });
    close();
  };
  const decline = () => {
    if (proposal) {
      onApply({
        nature: proposal.previous?.nature,
        evs: proposal.previous?.evs,
        moves: proposal.previous?.moves,
        ability: proposal.previous?.ability,
        item: proposal.previous?.item,
      });
    }
    close();
  };

  return (
    <div data-pokemon-swipe-exempt className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {typeof title === "string" ? (
          <h4 className="flex min-w-0 items-center gap-2 font-semibold">
            <span aria-hidden="true">{icon}</span>
            <span className="truncate">{title}</span>
          </h4>
        ) : (
          title
        )}
        <div className="flex items-center gap-1">
          {actions}
          <button
            type="button"
            onClick={() => ask(kind)}
            disabled={!!disabledReason || loading || !!proposal}
            title={disabledReason ?? undefined}
            className="dex-btn h-8 px-3 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ✨ {t("ai.advice")}
          </button>
          {trailing}
        </div>
      </div>
      {loading && (
        <AdviceProgress
          step={step}
          kind="build"
          start="ai.loading"
          className="text-xs text-muted"
        />
      )}
      {failed && (
        <p role="alert" className="text-xs text-muted">
          {t("ai.error")}
        </p>
      )}
      {proposal && (
        <section
          aria-label={t("ai.proposal")}
          className="grid gap-2 rounded-lg border border-selected bg-surface p-3 text-sm"
        >
          <p className="font-semibold">
            ✨ {t("teamBuild.aiApplied")}
            {proposal.advice.role && (
              <span className="ml-2 font-normal text-muted">
                {proposal.advice.role}
              </span>
            )}
          </p>
          {proposal.advice.reason && (
            <p className="leading-relaxed">{proposal.advice.reason}</p>
          )}
          <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={keep}
              className="h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("teamBuild.aiKeep")}
            </button>
            <button
              type="button"
              onClick={decline}
              className="h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("teamBuild.aiDecline")}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
