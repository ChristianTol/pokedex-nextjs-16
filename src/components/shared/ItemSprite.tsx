"use client";

import Image from "next/image";
import { useState } from "react";
import { itemSpriteFallbackUrl, itemSpriteUrl } from "@/lib/pokedex/detail/evolution";

/** Decorative: the item's name is always given in text next to it. */
export function ItemSprite({
  item,
  size = 32,
  className = "",
}: {
  item: string;
  size?: number;
  className?: string;
}) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  if (stage === 2) return null;
  // Dream World art fills more of its canvas than the default sprites, so render it smaller.
  // The box keeps the full size, so the spacing around it does not depend on the art.
  const rendered = stage === 0 ? Math.round(size * 0.8) : size;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <Image
        key={stage}
        src={stage === 0 ? itemSpriteUrl(item) : itemSpriteFallbackUrl(item)}
        alt=""
        width={rendered}
        height={rendered}
        unoptimized
        className="object-contain"
        style={{ width: rendered, height: rendered }}
        onError={() => setStage((s) => (s === 0 ? 1 : 2))}
      />
    </span>
  );
}
