"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { formatName } from "@/lib/pokedex/shared/format";
import {
  formatMultiplier,
  multiplierTone,
  type Matchups,
  type Tone,
} from "@/lib/pokedex/types/matchups";
import type { MessageKey } from "@/lib/i18n/messages";
import { POKEMON_TYPES } from "@/lib/pokedex/types/types";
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
 * colours are bad and grey is for no damage.
 */
function cellClass(multiplier: number, tone: Tone): string {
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

/** What a multiplier means for this side, e.g. "Takes extra damage from". */
function groupLabel(
  multiplier: number,
  side: "offense" | "defense",
): MessageKey {
  const strength = multiplier === 0 ? "none" : multiplier > 1 ? "strong" : "weak";
  if (side === "offense") {
    return strength === "strong"
      ? "matchup.attackStrong"
      : strength === "weak"
        ? "matchup.attackWeak"
        : "matchup.attackNone";
  }
  return strength === "strong"
    ? "matchup.defenseWeak"
    : strength === "weak"
      ? "matchup.defenseResistant"
      : "matchup.defenseImmune";
}

/**
 * The types with a different multiplier, one group per multiplier, highest first (equal
 * multipliers keep the usual type order). Types that deal or take normal
 * damage are not a result, so they are small chips below the grid.
 */
function TypeGrid({
  values,
  side,
}: {
  values: Record<string, number>;
  side: "offense" | "defense";
}) {
  const { t, tOptional } = useLanguage();
  const all = POKEMON_TYPES.map((type) => ({
    type,
    multiplier: values[type] ?? 1,
  }));
  const cells = all.filter(({ multiplier }) => multiplier !== 1);
  // One group per multiplier, highest first.
  const groups = [...new Set(cells.map(({ multiplier }) => multiplier))]
    .sort((a, b) => b - a)
    .map((multiplier) => ({
      multiplier,
      types: cells.filter((cell) => cell.multiplier === multiplier),
    }));
  const normal = all.filter(({ multiplier }) => multiplier === 1);
  const nameOf = (type: string) => tOptional(`type.${type}`) ?? formatName(type);
  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ multiplier, types }) => {
        const tone = multiplierTone(multiplier, side);
        return (
          <section key={multiplier} className="flex flex-col gap-1.5">
            <h5
              className={`flex items-baseline gap-2 text-base font-bold ${cellTextClass(multiplier, tone)}`}
            >
              {formatMultiplier(multiplier)}
              <span className="text-sm font-medium text-foreground">
                {t(groupLabel(multiplier, side))}
              </span>
            </h5>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
              {types.map(({ type }) => {
                const name = nameOf(type);
                return (
                  <li
                    key={type}
                    title={name}
                    aria-label={`${name} ${formatMultiplier(multiplier)}`}
                    className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 ${cellClass(multiplier, tone)}`}
                  >
                    <TypeIcon type={type} size={28} />
                    <span
                      aria-hidden="true"
                      className="w-full truncate text-center text-[0.625rem] font-semibold uppercase tracking-wide"
                    >
                      {name}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {normal.length > 0 && (
        <div className="flex flex-col gap-2">
          <h5 className="text-sm font-medium text-muted">
            {t("matchup.normal")}
          </h5>
          <ul className="flex flex-wrap gap-1">
            {normal.map(({ type }) => (
              <li
                key={type}
                title={nameOf(type)}
                className="flex items-center gap-1 rounded-full border border-border/30 py-0.5 pr-2 pl-0.5 text-xs font-medium uppercase tracking-wide text-muted"
              >
                <TypeIcon type={type} size={18} className="opacity-70 grayscale" />
                {nameOf(type)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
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
      <p className="col-span-full text-sm text-muted">
        {t("matchup.multiplierLegend")}
      </p>
    </div>
  );
}
