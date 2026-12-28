"use client";

import { useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { bestDefenseAbility, withDefenseAbility } from "@/lib/pokedex/types/abilities";
import {
  formatMultiplier,
  multiplierTone,
  type Matchups,
  type Tone,
} from "@/lib/pokedex/types/matchups";
import { teamDefense, teamWeaknesses } from "@/lib/pokedex/teams/team";
import { POKEMON_TYPES } from "@/lib/pokedex/types/types";
import type { MoveCoverage } from "@/lib/pokeapi/move-coverage";
import { GameSprite } from "@/components/shared/GameSprite";
import { TypeBadge } from "@/components/types/TypeBadge";
import type { PokemonDetail } from "@/lib/pokeapi/detail";

export type TeamMember = {
  id: number;
  /** Name in the reader's language. */
  name: string;
  gameSprites: PokemonDetail["gameSprites"];
  /** The abilities it can have (slug and name in the reader's language). */
  abilities: { name: string; label: string }[];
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

export function TeamAnalysis({
  members,
  moveCoverage = {},
}: {
  members: TeamMember[];
  /** What the learnable moves of each member hit, by species id. */
  moveCoverage?: Record<number, MoveCoverage>;
}) {
  const { t } = useLanguage();
  const [onlyRisks, setOnlyRisks] = useState(false);
  const [countMoves, setCountMoves] = useState(true);
  const [countAbilities, setCountAbilities] = useState(true);

  // With abilities counted, each member uses the ability that helps its
  // defense most (Levitate makes it immune to ground).
  const counted = members.map((member) => {
    const ability = countAbilities
      ? bestDefenseAbility(
          member.matchups.defense,
          member.abilities.map(({ name }) => name),
        )
      : null;
    return {
      member,
      defense: withDefenseAbility(member.matchups, ability).defense,
      abilityLabel:
        member.abilities.find(({ name }) => name === ability)?.label ?? null,
    };
  });
  const defenseOf = new Map(counted.map((entry) => [entry.member.id, entry]));
  const defense = teamDefense(
    counted.map(({ member, defense }) => ({ ...member.matchups, defense })),
  );
  // A member hits a type with its own types (STAB) or, when counted, with a
  // damaging move it can learn.
  const offense = POKEMON_TYPES.map((type) => {
    const hitters = members.flatMap((member) => {
      const own = (member.matchups.offense[type] ?? 1) > 1;
      const viaMove =
        !own && countMoves && !!moveCoverage[member.id]?.hits.includes(type);
      return own || viaMove ? [{ member, viaMove }] : [];
    });
    return { type, hitters };
  });
  const weaknesses = teamWeaknesses(defense);
  const gaps = offense
    .filter((row) => row.hitters.length === 0)
    .map((row) => row.type);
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
              checked={countAbilities}
              onChange={(event) => setCountAbilities(event.target.checked)}
              className="size-4"
            />
            {t("team.countAbilities")}
          </label>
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
                        {defenseOf.get(member.id)?.abilityLabel && (
                          <span className="w-full truncate text-xs font-normal text-muted">
                            {defenseOf.get(member.id)?.abilityLabel}
                          </span>
                        )}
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
                      const value =
                        defenseOf.get(member.id)?.defense[row.type] ?? 1;
                      const byAbility =
                        value !== (member.matchups.defense[row.type] ?? 1);
                      return (
                        <td
                          key={member.id}
                          title={
                            byAbility
                              ? defenseOf.get(member.id)?.abilityLabel ?? undefined
                              : undefined
                          }
                          className={`${cell} ${TONE_CLASS[multiplierTone(value, "defense")]} ${byAbility ? "underline decoration-dotted underline-offset-4" : ""}`}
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{t("team.offense")}</h3>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={countMoves}
              onChange={(event) => setCountMoves(event.target.checked)}
              className="size-4"
            />
            {t("team.countMoves")}
          </label>
        </div>
        <Scroller label={t("team.offense")}>
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t("team.offenseCaption")}</caption>
            <thead>
              <tr className="border-b border-border bg-surface-muted/50">
                <th scope="col" className="px-2 py-1.5 text-left font-medium">
                  {t("team.defendType")}
                </th>
                <th scope="col" className="px-2 py-1.5 text-left font-medium">
                  {t("team.strongAttackers")}
                </th>
                <th scope="col" className="w-16 px-2 py-1.5 text-center font-medium">
                  <span className="sr-only">#</span>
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
                  <td className="px-2 py-1">
                    <ul className="flex flex-wrap items-center gap-1">
                      {row.hitters.map(({ member, viaMove }) => (
                        <li
                          key={member.id}
                          title={
                            viaMove
                              ? `${member.name} (${t("team.viaMove")})`
                              : member.name
                          }
                          className={`rounded-md ${viaMove ? "border border-dashed border-muted" : "border border-transparent"}`}
                        >
                          <GameSprite
                            id={member.id}
                            sprites={member.gameSprites}
                            className="size-9"
                          />
                          <span className="sr-only">
                            {member.name}
                            {viaMove ? ` (${t("team.viaMove")})` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td
                    className={`${cell} ${row.hitters.length === 0 ? TONE_CLASS.bad : ""}`}
                  >
                    {row.hitters.length}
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
