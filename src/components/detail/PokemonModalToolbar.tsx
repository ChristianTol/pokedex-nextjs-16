import type { RefObject } from "react";
import { IconSelect } from "@/components/IconSelect";
import { LanguageSelect } from "@/components/LanguageSelect";
import { Select } from "@/components/Select";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/hooks/useLanguage";
import { formatName, formatNumber } from "@/lib/pokedex/shared/format";
import { formatGame, gameGeneration } from "@/lib/pokedex/shared/games";
import { FavoriteButton } from "@/components/shared/FavoriteButton";
import { FxModeButton } from "./FxModeButton";
import { NeighborButton, type Neighbor } from "./NeighborButton";
import type { FxMode } from "@/lib/fx/mode";

/** The sticky bar of the window: neighbours, language, game, favorite and close. */
export function PokemonModalToolbar({
  entry,
  previous,
  next,
  onSelectPokemon,
  placeholders,
  game,
  games,
  onSelectGame,
  isFavorite,
  onToggleFavorite,
  closeButtonRef,
  onClose,
  fxMode,
}: {
  entry: { id: number; name: string };
  previous: Neighbor | null;
  next: Neighbor | null;
  onSelectPokemon: (id: number) => void;
  /** The details are still loading. */
  placeholders: boolean;
  /** The game shown; null while the details load or when there are no games. */
  game: string | null;
  /** The games to pick from; empty while the details load. */
  games: string[];
  onSelectGame: (game: string) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  /** The switch for the attack animations; null when this Pokémon has none. */
  fxMode: { mode: FxMode; cycle: () => void } | null;
}) {
  const { language, t } = useLanguage();
  return (
    <div
      data-training-modal-header
      className="dex-toolbar sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-hud-light/25 bg-ink/85 px-4 py-3 sm:bg-ink/45 sm:pl-6 sm:pr-8 sm:backdrop-blur-md"
    >
      <div className="flex items-center gap-1">
        {/* The lens and lights of the device; for show only. */}
        <div
          aria-hidden="true"
          className="mr-3 hidden items-center gap-2 lg:flex"
        >
          <span className="dex-lens dex-lens-type" />
          <span className="dex-led text-red-500" />
          <span className="dex-led text-yellow-300" />
          <span className="dex-led text-green-400" />
        </div>
        <NeighborButton
          direction="previous"
          neighbor={previous}
          onSelect={onSelectPokemon}
        />
        <span className="min-w-14 text-center font-mono text-sm font-semibold tracking-widest text-hud-light [text-shadow:0_0_10px_color-mix(in_srgb,var(--hud)_70%,transparent)]">
          {formatNumber(entry.id)}
        </span>
        <NeighborButton
          direction="next"
          neighbor={next}
          onSelect={onSelectPokemon}
        />
      </div>
      <div className="flex items-center gap-2">
        {/* Phones only get round icon buttons; the lists open on press. */}
        <div className="sm:hidden">
          <LanguageSelect round />
        </div>
        <div className="hidden shrink-0 sm:block">
          <LanguageSelect compact />
        </div>
        {placeholders && (
          <div aria-hidden="true" className="contents">
            <div className="skeleton size-9 rounded-full sm:hidden" />
            <div className="skeleton hidden h-9 w-64 rounded-lg sm:block" />
          </div>
        )}
        {game && games.length > 0 && (
          <>
            <IconSelect
              aria-label={t("moves.game")}
              className="sm:hidden"
              badge={
                Number.isFinite(gameGeneration(game))
                  ? String(gameGeneration(game))
                  : undefined
              }
              icon={
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="6" width="20" height="12" rx="4" />
                  <path d="M7 10v4M5 12h4" />
                  <circle cx="15.5" cy="11" r="0.8" />
                  <circle cx="18" cy="13" r="0.8" />
                </svg>
              }
              value={game}
              onChange={(event) => onSelectGame(event.target.value)}
            >
              {games.map((slug) => (
                <option key={slug} value={slug}>
                  {formatGame(slug, language)}
                </option>
              ))}
            </IconSelect>
            {/* A fixed width, so the header does not jump when a form has
                fewer (or shorter named) games. */}
            <div className="hidden min-w-0 sm:block sm:w-64">
              <Select
                compact
                aria-label={t("moves.game")}
                className="h-9 w-full"
                value={game}
                onChange={(event) => onSelectGame(event.target.value)}
              >
                {games.map((slug) => (
                  <option key={slug} value={slug}>
                    {formatGame(slug, language)}
                  </option>
                ))}
              </Select>
            </div>
          </>
        )}
        {fxMode && <FxModeButton mode={fxMode.mode} onCycle={fxMode.cycle} />}
        <ThemeToggle round className="dex-btn dex-btn-plain !rounded-full !shadow-none" />
        <FavoriteButton
          active={isFavorite}
          label={`${formatName(entry.name)} ${t(isFavorite ? "favorites.remove" : "favorites.add")}`}
          onToggle={onToggleFavorite}
          className="dex-btn !rounded-full !shadow-none"
        />
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label={t("detail.close")}
          className="dex-btn flex size-9 shrink-0 items-center justify-center !rounded-full !shadow-none !text-lg !tracking-normal leading-none focus-visible:outline-2 focus-visible:outline-selected"
        >
          ×
        </button>
      </div>
    </div>
  );
}
