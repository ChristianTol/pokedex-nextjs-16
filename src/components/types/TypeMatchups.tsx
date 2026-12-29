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
import { typeColor } from "@/lib/pokedex/types/type-colors";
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
      <h4
        className="dex-heading !text-[10px] !tracking-[0.18em] opacity-80 [text-shadow:none]"
        title={description}
      >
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
  if (multiplier === 0)
    return "border-zinc-400/50 bg-zinc-500/25 shadow-[0_0_14px_-8px_rgb(161_161_170)]";
  if (tone === "bad") {
    return multiplier >= 4
      ? "border-red-500/60 bg-red-500/25 shadow-[0_0_16px_-6px_rgb(239_68_68)]"
      : "border-orange-500/50 bg-orange-500/15 shadow-[0_0_14px_-8px_rgb(249_115_22)]";
  }
  return multiplier <= 0.25
    ? "border-teal-500/60 bg-teal-500/25 shadow-[0_0_16px_-6px_rgb(20_184_166)]"
    : "border-sky-500/50 bg-sky-500/15 shadow-[0_0_14px_-8px_rgb(14_165_233)]";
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
            <h5 className="flex items-center gap-2">
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-sm font-bold leading-none ${cellClass(multiplier, tone)} ${cellTextClass(multiplier, tone)}`}
              >
                {formatMultiplier(multiplier)}
              </span>
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-foreground/80">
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
                    style={{ "--t": typeColor(type) } as React.CSSProperties}
                    className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 ${cellClass(multiplier, tone)}`}
                  >
                    <TypeIcon
                      type={type}
                      size={28}
                      className="shadow-[0_0_10px_-2px_var(--t)]"
                    />
                    <span
                      aria-hidden="true"
                      className="w-full truncate text-center font-mono text-[0.625rem] font-semibold uppercase tracking-wider"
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
          <h5 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            {t("matchup.normal")}
          </h5>
          <ul className="flex flex-wrap gap-1">
            {normal.map(({ type }) => (
              <li
                key={type}
                title={nameOf(type)}
                className="flex items-center gap-1.5 py-0.5 pr-2 font-mono text-[11px] uppercase tracking-wider text-muted/80"
              >
                <TypeIcon type={type} size={16} className="opacity-60 grayscale" />
                {nameOf(type)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const LEGEND_MULTIPLIERS = [4, 2, 0.5, 0.25, 0];

/** What the multipliers mean. Without colours: the grids colour attacks and defense differently. */
function Legend() {
  const { t } = useLanguage();
  return (
    <div className="dex-panel flex flex-col gap-2 rounded-lg border border-hud-light/20 bg-ink/20 px-3 py-2.5">
      <ul className="flex flex-wrap gap-1.5">
        {LEGEND_MULTIPLIERS.map((multiplier) => (
          <li
            key={multiplier}
            className="rounded-md border border-border bg-ink/20 px-1.5 py-0.5 font-mono text-xs font-bold leading-none text-foreground"
          >
            {formatMultiplier(multiplier)}
          </li>
        ))}
      </ul>
      <p className="font-mono text-[11px] uppercase leading-relaxed tracking-wider text-muted">
        {t("matchup.multiplierLegend")}
      </p>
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
        {/* Fills the room under the attacks, which are shorter than the defense. */}
        {!stacked && (
          <div className="mt-auto hidden lg:block">
            <Legend />
          </div>
        )}
      </Group>

      <Group
        title={t("matchup.defenseHeading")}
        description={t("matchup.defenseDescription")}
      >
        <TypeGrid values={matchups.defense} side="defense" />
      </Group>
      <div className={`col-span-full ${stacked ? "" : "lg:hidden"}`}>
        <Legend />
      </div>
    </div>
  );
}
