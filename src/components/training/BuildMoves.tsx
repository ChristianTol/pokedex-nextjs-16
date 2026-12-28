import { useRef } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { learnableMoves } from "@/lib/pokedex/builds/learnable-moves";
import { MAX_BUILD_MOVES } from "@/lib/pokedex/builds/saved-builds";
import type { TrainingAdvice } from "@/lib/pokedex/builds/training-advice";
import {
  suggestedMovesForBuild,
  type TrainingBuildKind,
} from "@/lib/pokedex/builds/training-builds";
import { MoveChip } from "@/components/shared/MoveChip";
import { MovePicker } from "@/components/shared/MovePicker";

/**
 * The moves a build shows: the saved ones this game can still teach, else the
 * suggested ones. Null while the moves of this game are not (yet) known.
 */
export function buildMovesOf(
  advice: TrainingAdvice,
  detail: PokemonDetail,
  moves: PokemonMovesState,
  game: string | null,
  kind: TrainingBuildKind,
  savedMoves: string[] | undefined,
) {
  if (!moves.data || moves.data.game !== game) return null;
  const learnable = learnableMoves(moves.data);
  const learnableByName = new Map(learnable.map((move) => [move.name, move]));
  const suggestions = suggestedMovesForBuild(
    advice,
    detail.stats,
    detail.types,
    moves.data,
    game,
    kind,
  );
  // Saved moves that this game cannot teach (anymore) are left out.
  const shown = savedMoves
    ? savedMoves.flatMap((name) => learnableByName.get(name) ?? [])
    : suggestions;
  return { learnable, shown };
}

/**
 * The build's moves: the suggestion until the user changes one, after which
 * their own list (up to four learnable moves) is shown and saved.
 */
export function BuildMoves({
  advice,
  detail,
  moves,
  game,
  kind,
  savedMoves,
  onChangeMoves,
}: {
  advice: TrainingAdvice;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  savedMoves: string[] | undefined;
  onChangeMoves: (moves: string[] | undefined) => void;
}) {
  const { t } = useLanguage();
  // The list of moves to add opens to the right of the moves.
  const anchorRef = useRef<HTMLDivElement>(null);

  if (moves.loading) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesLoading")}</p>
    );
  }
  if (moves.failed) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesError")}</p>
    );
  }

  const selection = buildMovesOf(advice, detail, moves, game, kind, savedMoves);
  if (!selection) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }
  const { learnable, shown } = selection;
  const options = learnable.filter(
    (move) => !shown.some(({ name }) => name === move.name),
  );
  const change = (moveNames: string[]) => onChangeMoves(moveNames);

  if (shown.length === 0 && options.length === 0) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }

  return (
    <div
      ref={anchorRef}
      data-pokemon-swipe-exempt
      className="flex flex-col items-start gap-2"
    >
      {shown.length === 0 && !savedMoves && (
        <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>
      )}
      <ul className="flex flex-wrap gap-2 text-sm">
        {shown.map((move) => (
          <MoveChip
            key={move.name}
            move={move}
            onRemove={() =>
              change(
                shown
                  .filter(({ name }) => name !== move.name)
                  .map(({ name }) => name),
              )
            }
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {shown.length < MAX_BUILD_MOVES && options.length > 0 && (
          <MovePicker
            anchorRef={anchorRef}
            moves={options}
            onPick={(picked) =>
              change([...shown.map(({ name }) => name), picked])
            }
          />
        )}
      </div>
    </div>
  );
}
