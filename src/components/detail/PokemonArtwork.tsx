import Image from "next/image";
import { ShinySparkles } from "@/components/shared/ShinySparkles";

/** The big picture of the window: the game sprite or the artwork. */
export function PokemonArtwork({
  placeholders,
  showSprite,
  spriteView,
  gameSprite,
  artwork,
  shiny = false,
}: {
  /** The shiny version is shown: it gets twinkling stars. */
  shiny?: boolean;
  /** The details are still loading. */
  placeholders: boolean;
  /** The user wants the game sprite where there is one. */
  showSprite: boolean;
  /** The sprite is what is shown now (otherwise the artwork). */
  spriteView: boolean;
  gameSprite: string | null;
  artwork: string;
}) {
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
          className={`size-full object-contain [image-rendering:pixelated] ${shiny ? "shiny-glow" : ""}`}
        />
      ) : (
        <Image
          src={artwork}
          alt=""
          width={475}
          height={475}
          sizes="192px"
          className={`size-full object-contain ${shiny ? "shiny-glow" : ""}`}
          priority
        />
      )}
      {shiny && !placeholders && <ShinySparkles />}
    </div>
  );
}
