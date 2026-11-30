"use client";

import Image from "next/image";
import { useState } from "react";
import { itemSpriteFallbackUrl, itemSpriteUrl } from "@/lib/pokedex/evolution";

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
  const rendered = stage === 0 ? Math.round(size * 0.8) : size;
  return (
    <Image
      key={stage}
      src={stage === 0 ? itemSpriteUrl(item) : itemSpriteFallbackUrl(item)}
      alt=""
      width={rendered}
      height={rendered}
      unoptimized
      className={`shrink-0 object-contain ${className}`}
      style={{ width: rendered, height: rendered }}
      onError={() => setStage((s) => (s === 0 ? 1 : 2))}
    />
  );
}
