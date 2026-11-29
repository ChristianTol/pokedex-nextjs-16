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
  return (
    <Image
      key={stage}
      src={stage === 0 ? itemSpriteUrl(item) : itemSpriteFallbackUrl(item)}
      alt=""
      width={size}
      height={size}
      unoptimized
      className={`shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
      onError={() => setStage((s) => (s === 0 ? 1 : 2))}
    />
  );
}
