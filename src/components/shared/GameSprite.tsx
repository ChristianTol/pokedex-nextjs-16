"use client";

import Image from "next/image";
import { useState } from "react";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { artworkUrl } from "@/lib/pokedex/shared/format";
import { spriteForGameOrLatest } from "@/lib/pokedex/detail/game-detail";

type Props = {
  id: number;
  /** The game sprites of the Pokémon; unknown while its details load. */
  sprites: PokemonDetail["gameSprites"] | undefined;
  /** Size classes of the box the sprite fills. */
  className?: string;
};

/**
 * The newest game sprite there is for a Pokémon (the same sprites as the
 * detail modal and form picker, but not tied to one game). Shows the official
 * artwork while the sprites load or when there is none.
 */
export function GameSprite({ id, sprites, className = "size-36" }: Props) {
  const sprite = sprites ? spriteForGameOrLatest(sprites, null, false) : null;
  return (
    // Starting over per sprite, so a failed one does not stick to the next.
    <SpriteImage key={sprite ?? "artwork"} id={id} sprite={sprite} className={className} />
  );
}

function SpriteImage({
  id,
  sprite,
  className,
}: {
  id: number;
  sprite: string | null;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  const useSprite = sprite !== null && !failed;
  return (
    <span className={`flex shrink-0 items-center justify-center ${className}`}>
      {useSprite ? (
        <Image
          src={sprite}
          alt=""
          width={96}
          height={96}
          unoptimized
          onError={() => setFailed(true)}
          className="size-full object-contain [image-rendering:pixelated]"
        />
      ) : (
        <Image
          src={artworkUrl(id)}
          alt=""
          width={475}
          height={475}
          sizes="160px"
          className="size-full object-contain"
        />
      )}
    </span>
  );
}
