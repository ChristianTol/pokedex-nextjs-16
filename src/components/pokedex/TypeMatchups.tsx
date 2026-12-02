"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { formatName } from "@/lib/pokedex/format";
import {
  formatMultiplier,
  immuneTo,
  multiplierTone,
  offenseGroups,
  resistantTo,
  vulnerableTo,
  type Matchups,
  type Tone,
  type TypeMultiplier,
} from "@/lib/pokedex/matchups";
import { TypeBadge } from "./TypeBadge";

/**
 * Text colour of the (dark) multiplier segment. Cool colours are good for the
 * Pokémon, warm colours are bad, grey is neutral. All pass 4.5:1 on the segment.
 */
function multiplierTextClass(multiplier: number, tone: Tone): string {
  if (tone === "bad") {
    return multiplier >= 4 ? "text-red-300" : "text-orange-300";
  }
  if (tone === "good") {
    return multiplier <= 0.25 ? "text-teal-300" : "text-sky-300";
  }
  return "text-zinc-200";
}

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

const TONE_DOT: Record<Tone, string> = {
  good: "bg-emerald-500",
  bad: "bg-red-500",
  neutral: "bg-zinc-400",
};

function Category({
  title,
  items,
  side,
  multiplier,
  hideWhenEmpty = false,
}: {
  title: string;
  items: TypeMultiplier[];
  side: "offense" | "defense";
  /** The multiplier of this category; its tone marks the heading. */
  multiplier: number;
  /** Leaves out a category that has nothing to show, such as immunities. */
  hideWhenEmpty?: boolean;
}) {
  const { t, tOptional } = useLanguage();
  if (hideWhenEmpty && items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h5 className="flex items-center gap-2 text-sm font-medium">
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${TONE_DOT[multiplierTone(multiplier, side)]}`}
        />
        {title}
      </h5>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("matchup.none")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {items.map(({ type, multiplier }) => (
            <li
              key={type}
              aria-label={`${tOptional(`type.${type}`) ?? formatName(type)} ${formatMultiplier(multiplier)}`}
            >
              <TypeBadge
                type={type}
                multiplier={multiplier}
                multiplierClass={multiplierTextClass(
                  multiplier,
                  multiplierTone(multiplier, side),
                )}
              />
            </li>
          ))}
        </ul>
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
  /** Shown instead of the offensive categories (e.g. while the moves load). */
  offenseNotice?: string;
}) {
  const { t } = useLanguage();
  const offense = offenseGroups(offenseOverride ?? matchups.offense);
  const withMultiplier = (types: string[], multiplier: number) =>
    types.map((type) => ({ type, multiplier }));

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
          <>
            <Category
              title={t("matchup.attackStrong")}
              items={withMultiplier(offense.superEffective, 2)}
              side="offense"
              multiplier={2}
            />
            <Category
              title={t("matchup.attackWeak")}
              items={withMultiplier(offense.notVeryEffective, 0.5)}
              side="offense"
              multiplier={0.5}
            />
            <Category
              title={t("matchup.attackNone")}
              items={withMultiplier(offense.noEffect, 0)}
              side="offense"
              multiplier={0}
              hideWhenEmpty
            />
          </>
        )}
      </Group>

      <Group
        title={t("matchup.defenseHeading")}
        description={t("matchup.defenseDescription")}
      >
        <Category
          title={t("matchup.defenseWeak")}
          items={vulnerableTo(matchups.defense)}
          side="defense"
          multiplier={2}
        />
        <Category
          title={t("matchup.defenseResistant")}
          items={resistantTo(matchups.defense)}
          side="defense"
          multiplier={0.5}
        />
        <Category
          title={t("matchup.defenseImmune")}
          items={immuneTo(matchups.defense)}
          side="defense"
          multiplier={0}
          hideWhenEmpty
        />
      </Group>

    </div>
  );
}
