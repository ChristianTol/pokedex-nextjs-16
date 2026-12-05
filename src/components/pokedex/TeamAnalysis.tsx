"use client";

import { useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import {
  formatMultiplier,
  multiplierTone,
  type Matchups,
  type Tone,
} from "@/lib/pokedex/matchups";
import {
  teamCoverageGaps,
  teamDefense,
  teamOffense,
  teamWeaknesses,
} from "@/lib/pokedex/team";
import { GameSprite } from "./GameSprite";
import { TypeBadge } from "./TypeBadge";
import type { PokemonDetail } from "@/lib/pokeapi/detail";

export type TeamMember = {
  id: number;
  /** Name in the reader's language. */
  name: string;
  gameSprites: PokemonDetail["gameSprites"];
  matchups: Matchups;
};

const TONE_CLASS: Record<Tone, string> = {
  bad: "bg-red-500/15 font-semibold text-red-700 dark:text-red-300",
  good: "bg-sky-500/15 font-semibold text-sky-700 dark:text-sky-300",
  neutral: "text-muted",
};

function Multiplier({ value }: { value: number }) {
  const label = formatMultiplier(value);
  // The number is always in the cell, so colour is never the only signal.
  // Neutral cells stay visually empty but keep ×1 for screen readers.
  if (!label) return <span className="sr-only">×1</span>;
  return <>{label}</>;
}

function TypeList({
  types,
  empty,
  counts,
  total,
  countLabel,
}: {
  types: string[];
  empty: string;
  /** Optional per-type member count, shown as "n/total" next to the badge. */
  counts?: Record<string, number>;
  total?: number;
  countLabel?: string;
}) {
  if (types.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {types.map((type) => (
        <li key={type} className="flex items-center gap-1.5">
          <TypeBadge type={type} />
          {counts && (
            <span
              className="text-xs font-semibold tabular-nums text-red-700 dark:text-red-300"
              title={countLabel}
            >
              {counts[type]}/{total}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Wide tables scroll sideways on narrow screens. */
function Scroller({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  /** E.g. a max height, so a sticky header sticks inside the scroller. */
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`overflow-auto rounded-lg border border-border focus-visible:outline-2 focus-visible:outline-selected ${className}`}
    >
      {children}
    </div>
  );
}

export function TeamAnalysis({ members }: { members: TeamMember[] }) {
  const { t } = useLanguage();
  const [onlyRisks, setOnlyRisks] = useState(false);

  const defense = teamDefense(members.map((member) => member.matchups));
  const offense = teamOffense(members.map((member) => member.matchups));
  const weaknesses = teamWeaknesses(defense);
  const gaps = teamCoverageGaps(offense);
  const weakCounts = Object.fromEntries(
    defense.map((row) => [row.type, row.weak]),
  );
  const rows = onlyRisks
    ? defense.filter((row) => row.weak > row.resistant)
    : defense;
  const cell = "px-2 py-1.5 text-center tabular-nums";

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">{t("team.weaknesses")}</h3>
          <TypeList
            types={weaknesses}
            empty={t("team.noWeaknesses")}
            counts={weakCounts}
            total={members.length}
            countLabel={t("team.weak")}
          />
        </section>
        {gaps.length === 0 ? (
          <section className="flex items-start lg:justify-end">
            <p className="inline-flex items-center gap-2 rounded-lg bg-sky-500/15 px-3 py-1.5 text-sm font-semibold text-sky-700 dark:text-sky-300">
              <span aria-hidden="true">✓</span>
              {t("team.fullCoverage")}
              <span className="sr-only">. {t("team.noGaps")}</span>
            </p>
          </section>
        ) : (
          <section className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">{t("team.gaps")}</h3>
            <TypeList types={gaps} empty={t("team.noGaps")} />
          </section>
        )}
      </div>

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{t("team.defense")}</h3>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={onlyRisks}
              onChange={(event) => setOnlyRisks(event.target.checked)}
              className="size-4"
            />
            {t("team.onlyRisks")}
          </label>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{t("team.noWeaknesses")}</p>
        ) : (
          <Scroller label={t("team.defense")} className="max-h-[70vh]">
            <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm">
              <caption className="sr-only">{t("team.defenseCaption")}</caption>
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="border-b border-border bg-surface-muted/50">
                  <th
                    scope="col"
                    className="sticky left-0 w-36 bg-surface px-2 py-1.5 text-left font-medium"
                  >
                    {t("team.attackType")}
                  </th>
                  {members.map((member) => (
                    <th
                      key={member.id}
                      scope="col"
                      className="px-2 py-1.5 text-center font-medium"
                      title={member.name}
                    >
                      <span className="flex flex-col items-center gap-0.5">
                        <GameSprite
                          id={member.id}
                          sprites={member.gameSprites}
                          className="size-12"
                        />
                        <span className="w-full truncate">{member.name}</span>
                      </span>
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="w-20 px-2 py-1.5 text-center font-medium"
                  >
                    {t("team.weak")}
                  </th>
                  <th
                    scope="col"
                    className="w-24 px-2 py-1.5 text-center font-medium"
                  >
                    {t("team.resistant")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.type}
                    className="border-b border-border last:border-0"
                  >
                    <th
                      scope="row"
                      className="sticky left-0 bg-surface px-2 py-1.5 text-left font-normal"
                    >
                      <TypeBadge type={row.type} compact />
                    </th>
                    {members.map((member) => {
                      const value = member.matchups.defense[row.type] ?? 1;
                      return (
                        <td
                          key={member.id}
                          className={`${cell} ${TONE_CLASS[multiplierTone(value, "defense")]}`}
                        >
                          <Multiplier value={value} />
                        </td>
                      );
                    })}
                    <td
                      className={`${cell} ${row.weak > row.resistant ? TONE_CLASS.bad : ""}`}
                    >
                      {row.weak}
                    </td>
                    <td
                      className={`${cell} ${row.resistant > row.weak ? TONE_CLASS.good : ""}`}
                    >
                      {row.resistant}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroller>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <h3 className="text-lg font-semibold">{t("team.offense")}</h3>
        <Scroller label={t("team.offense")}>
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t("team.offenseCaption")}</caption>
            <thead>
              <tr className="border-b border-border bg-surface-muted/50">
                <th scope="col" className="px-2 py-1.5 text-left font-medium">
                  {t("team.defendType")}
                </th>
                <th scope="col" className="px-2 py-1.5 text-center font-medium">
                  {t("team.strongAttackers")}
                </th>
              </tr>
            </thead>
            <tbody>
              {offense.map((row) => (
                <tr
                  key={row.type}
                  className="border-b border-border last:border-0"
                >
                  <th scope="row" className="px-2 py-1.5 text-left font-normal">
                    <TypeBadge type={row.type} compact />
                  </th>
                  <td
                    className={`${cell} ${row.superEffective === 0 ? TONE_CLASS.bad : ""}`}
                  >
                    {row.superEffective}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroller>
      </section>
    </div>
  );
}
