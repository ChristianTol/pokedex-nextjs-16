"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { formatName } from "@/lib/pokedex/format";
import {
  formatMultiplier,
  multiplierTone,
  type Matchups,
  type Tone,
} from "@/lib/pokedex/matchups";
import { POKEMON_TYPES } from "@/lib/pokedex/types";
import { TypeIcon } from "./TypeIcon";

function Group({
  title,
  description,
  showDescription = false,
  children,
}: {
  title: string;
  description: string;
  /** The explanation is a tooltip (and screen reader text) unless it says something new. */
  showDescription?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h4 className="text-base font-semibold" title={description}>
        {title}
      </h4>
      <p
        className={
          showDescription ? "-mt-3 text-sm text-muted" : "sr-only"
        }
      >
        {description}
      </p>
      {children}
    </div>
  );
}

/**
 * Cell colours per multiplier. Cool colours are good for the Pokémon, warm
 * colours are bad, grey is neutral and ×1 is dimmed so the exceptions stand out.
 */
function cellClass(multiplier: number, tone: Tone): string {
  if (multiplier === 1) return "border-border/30 opacity-50";
  if (multiplier === 0) return "border-zinc-400/50 bg-zinc-500/25";
  if (tone === "bad") {
    return multiplier >= 4
      ? "border-red-500/60 bg-red-500/25"
      : "border-orange-500/50 bg-orange-500/15";
  }
  return multiplier <= 0.25
    ? "border-teal-500/60 bg-teal-500/25"
    : "border-sky-500/50 bg-sky-500/15";
}

/** Multiplier text on the light/transparent cells. */
function cellTextClass(multiplier: number, tone: Tone): string {
  if (multiplier === 1) return "text-muted";
  if (tone === "bad") {
    return multiplier >= 4
      ? "text-red-600 dark:text-red-300"
      : "text-orange-600 dark:text-orange-300";
  }
  if (tone === "good") {
    return multiplier <= 0.25
      ? "text-teal-700 dark:text-teal-300"
      : "text-sky-700 dark:text-sky-300";
  }
  return "text-foreground";
}

/**
 * All 18 types in a fixed grid, highest multiplier first (types with the same
 * multiplier keep the usual type order).
 */
function TypeGrid({
  values,
  side,
}: {
  values: Record<string, number>;
  side: "offense" | "defense";
}) {
  const { tOptional } = useLanguage();
  const cells = POKEMON_TYPES.map((type) => ({
    type,
    multiplier: values[type] ?? 1,
  })).sort((a, b) => b.multiplier - a.multiplier);
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
      {cells.map(({ type, multiplier }) => {
        const tone = multiplierTone(multiplier, side);
        const name = tOptional(`type.${type}`) ?? formatName(type);
        return (
          <li
            key={type}
            title={name}
            aria-label={`${name} ${multiplier === 1 ? "×1" : formatMultiplier(multiplier)}`}
            className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 ${cellClass(multiplier, tone)}`}
          >
            <TypeIcon type={type} size={28} />
            <span
              aria-hidden="true"
              className="w-full truncate text-center text-[0.625rem] font-semibold uppercase tracking-wide"
            >
              {name}
            </span>
            <span
              aria-hidden="true"
              className={`text-sm font-bold ${cellTextClass(multiplier, tone)}`}
            >
              {multiplier === 1 ? "1" : formatMultiplier(multiplier)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function TypeMatchups({
  matchups,
  stacked = false,
  offense: offenseOverride,
  offenseDescription,
  offenseNotice,
}: {
  matchups: Matchups;
  /** Offensive above defensive, for narrow spots (e.g. next to another Pokémon). */
  stacked?: boolean;
  /** Replaces the damage of the Pokémon's own types, e.g. with that of its moves. */
  offense?: Matchups["offense"];
  /** Explains where `offense` comes from; defaults to the own-types text. */
  offenseDescription?: string;
  /** Shown instead of the offensive grid (e.g. while the moves load). */
  offenseNotice?: string;
}) {
  const { t } = useLanguage();

  return (
    <div
      className={`grid gap-6 ${stacked ? "" : "lg:grid-cols-2 lg:gap-8"}`}
    >
      <p className="col-span-full text-xs text-muted">
        {t("matchup.multiplierLegend")}
      </p>
      <Group
        title={t("matchup.attacks")}
        description={offenseDescription ?? t("matchup.offenseDescription")}
        showDescription={offenseDescription !== undefined}
      >
        {offenseNotice ? (
          <p className="text-sm text-muted">{offenseNotice}</p>
        ) : (
          <TypeGrid values={offenseOverride ?? matchups.offense} side="offense" />
        )}
      </Group>

      <Group
        title={t("matchup.defenseHeading")}
        description={t("matchup.defenseDescription")}
      >
        <TypeGrid values={matchups.defense} side="defense" />
      </Group>
    </div>
  );
}
