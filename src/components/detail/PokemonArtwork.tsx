import Image from "next/image";
import { useLanguage } from "@/hooks/useLanguage";
import { formatGame } from "@/lib/pokedex/shared/games";

/**
 * The big picture of the window: the game sprite or the artwork, with a
 * button that swaps the two when both exist.
 */
export function PokemonArtwork({
  placeholders,
  showSprite,
  spriteView,
  gameSprite,
  artwork,
  showImageToggle,
  game,
  onToggleView,
}: {
  /** The details are still loading. */
  placeholders: boolean;
  /** The user wants the game sprite where there is one. */
  showSprite: boolean;
  /** The sprite is what is shown now (otherwise the artwork). */
  spriteView: boolean;
  gameSprite: string | null;
  artwork: string;
  showImageToggle: boolean;
  game: string | null;
  /** Called with the view to switch to: true for the sprite. */
  onToggleView: (showSprite: boolean) => void;
}) {
  const { language, t } = useLanguage();
  return (
    <div className="relative size-40 sm:size-48">
      {/* The game sprite is only known once the details are in, so the
          artwork would show first and then be swapped for it. */}
      {placeholders && showSprite ? (
        <div
          aria-hidden="true"
          className="skeleton size-full rounded-3xl"
        />
      ) : spriteView && gameSprite ? (
        <Image
          src={gameSprite}
          alt=""
          width={96}
          height={96}
          unoptimized
          className="size-full object-contain [image-rendering:pixelated]"
        />
      ) : (
        <Image
          src={artwork}
          alt=""
          width={475}
          height={475}
          sizes="192px"
          className="size-full object-contain"
          priority
        />
      )}
      {showImageToggle && gameSprite && (
        <button
          type="button"
          onClick={() => onToggleView(!spriteView)}
          aria-pressed={spriteView}
          aria-label={t(
            spriteView ? "detail.showArtwork" : "detail.showSprite",
          )}
          title={
            spriteView
              ? t("detail.showArtwork")
              : game
                ? formatGame(game, language)
                : t("detail.showSprite")
          }
          className="absolute bottom-0 right-0 flex size-14 flex-col items-center rounded-xl border border-border/60 bg-surface/90 p-1 shadow-sm hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
        >
          <span
            aria-hidden="true"
            className="order-last text-[9px] font-medium uppercase leading-none tracking-wide text-muted"
          >
            {t(spriteView ? "detail.labelArtwork" : "detail.labelSprite")}
          </span>
          {spriteView ? (
            <Image
              src={artwork}
              alt=""
              width={80}
              height={80}
              sizes="80px"
              className="min-h-0 flex-1 object-contain"
            />
          ) : (
            <Image
              src={gameSprite}
              alt=""
              width={96}
              height={96}
              unoptimized
              className="min-h-0 flex-1 object-contain [image-rendering:pixelated]"
            />
          )}
        </button>
      )}
    </div>
  );
}
