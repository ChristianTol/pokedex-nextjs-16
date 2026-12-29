"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { formatName } from "@/lib/pokedex/shared/format";
import { formatMultiplier } from "@/lib/pokedex/types/matchups";
import { typeColor } from "@/lib/pokedex/types/type-colors";
import { TypeIcon } from "./TypeIcon";

type Props = {
  type: string;
  /**
   * Shows the damage multiplier as a dark segment attached to the badge, so
   * type and multiplier read as one unit. The segment is neutral on purpose:
   * the 18 type colours use every hue, so a coloured segment would blend in.
   * `multiplierClass` colours the text.
   */
  multiplier?: number;
  multiplierClass?: string;
  /** Smaller badge for narrow spots such as list cards, so two types fit side by side. On phones only the icon is shown; the name stays available to screen readers. */
  compact?: boolean;
};

export function TypeBadge({ type, multiplier, multiplierClass, compact }: Props) {
  const { tOptional } = useLanguage();
  const label = multiplier === undefined ? "" : formatMultiplier(multiplier);
  return (
    <span
      className="dex-type inline-flex min-w-0 max-w-full items-stretch overflow-hidden rounded-md font-extrabold text-sm text-white"
      // A dark tint of the type colour keeps white text readable.
      style={{
        backgroundColor: `color-mix(in srgb, ${typeColor(type)} 15%, #27272a)`,
        // The type colour as a lit edge and a glow, like a lamp behind glass.
        borderColor: `color-mix(in srgb, ${typeColor(type)} 75%, transparent)`,
        boxShadow: compact
          ? `0 0 7px -4px ${typeColor(type)}, inset 0 1px 0 rgb(255 255 255 / 0.15)`
          : `0 0 12px -3px ${typeColor(type)}, inset 0 1px 0 rgb(255 255 255 / 0.2)`,
      }}
    >
      <span
        className={`inline-flex shrink-0 items-center ${compact ? "py-0.5" : "py-1"} ${compact ? "px-1.5 sm:pr-2.5 sm:[clip-path:polygon(0_0,100%_0,calc(100%-0.75rem)_100%,0_100%)]" : "pr-3 pl-2"}`}
        style={{
          backgroundColor: typeColor(type),
          clipPath: compact
            ? undefined
            : "polygon(0 0, 100% 0, calc(100% - 0.75rem) 100%, 0 100%)",
        }}
      >
        <TypeIcon type={type} size={24} bare />
      </span>
      <span
        className={`flex min-w-0 items-center ${compact ? "py-0.5 text-xs" : "py-1"} uppercase ${compact ? "truncate pr-1.5 pl-1 max-sm:sr-only" : "px-2 tracking-wide"}`}
        style={{ textShadow: "0 2px 2px rgb(0 0 0 / 70%)" }}
      >
        {tOptional(`type.${type}`) ?? formatName(type)}
      </span>
      {label && (
        <span
          aria-hidden="true"
          className={`flex shrink-0 items-center border-l border-white/60 bg-zinc-700 px-2 py-1 font-semibold ${multiplierClass ?? ""}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
