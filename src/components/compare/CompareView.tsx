"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Select } from "@/components/Select";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import { useUrlSearch } from "@/hooks/useUrlSearch";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import {
  bestMultiplier,
  commonGames,
  defenseVerdict,
  offenseVerdict,
  compareGame,
  compareStats,
  parseCompare,
  serializeCompare,
  statTotal,
} from "@/lib/pokedex/teams/compare";
import {
  artworkUrl,
  formatHeight,
  formatName,
  formatNumber,
  formatWeight,
} from "@/lib/pokedex/shared/format";
import { detailForGame } from "@/lib/pokedex/detail/game-detail";
import { formatGame } from "@/lib/pokedex/shared/games";
import { formatMultiplier } from "@/lib/pokedex/types/matchups";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { CompareAdvisor } from "./CompareAdvisor";
import { EmptySlot } from "@/components/shared/EmptySlot";
import { PokemonPicker } from "@/components/shared/PokemonPicker";
import { TypeBadge } from "@/components/types/TypeBadge";
import { TypeMatchups } from "@/components/types/TypeMatchups";
import { MAX_BASE_STAT, STAT_COLORS, STAT_LABELS } from "@/components/shared/stat-style";

/** Totals go up to about 780 for ordinary Pokémon; that is a full bar. */
const MAX_TOTAL = 780;

type Side = "a" | "b";

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One side of a stat row: the bar grows away from the stat's name. */
function StatCell({
  side,
  value,
  other,
  max,
  color,
}: {
  side: Side;
  value: number | undefined;
  other: number | undefined;
  max: number;
  color: string;
}) {
  if (value === undefined) {
    return <td className="px-2 py-1.5 text-center text-muted">–</td>;
  }
  const lead = other === undefined ? 0 : value - other;
  const number = (
    <span className="w-16 shrink-0 tabular-nums">
      <span
        className={
          lead > 0
            ? "font-bold text-emerald-600 dark:text-emerald-400"
            : "font-medium"
        }
      >
        {value}
      </span>
      {lead > 0 && (
        <span className="ml-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          ▲{lead}
        </span>
      )}
      {lead < 0 && (
        <span className="ml-1 text-xs text-red-600 dark:text-red-400">
          ▼{-lead}
        </span>
      )}
      {lead === 0 && other !== undefined && (
        <span className="ml-1 text-xs text-muted">=</span>
      )}
    </span>
  );
  const bar = (
    <div
      className={`flex h-2 flex-1 overflow-hidden rounded-full bg-surface-muted ${side === "a" ? "justify-end" : ""}`}
    >
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  );
  return (
    <td className={`px-2 py-1.5 text-sm ${lead > 0 ? "bg-emerald-500/5" : ""}`}>
      <div
        className={`flex items-center gap-2 ${side === "a" ? "text-right" : ""}`}
      >
        {side === "a" ? (
          <>
            {bar}
            {number}
          </>
        ) : (
          <>
            {number}
            {bar}
          </>
        )}
      </div>
    </td>
  );
}

/** One titled row with a cell per Pokémon; the cells line up across both. */
function PairedSection({
  title,
  names,
  cells,
}: {
  title: string;
  names: [string, string];
  cells: React.ReactNode[];
}) {
  return (
    <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
      {cells.map((cell, index) => (
        <section key={index} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {title}
            <span className="font-bold sm:sr-only"> · {names[index]}</span>
          </h3>
          {cell}
        </section>
      ))}
    </div>
  );
}

const VERDICT_TONE = {
  good: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  bad: "bg-red-500/15 text-red-700 dark:text-red-300",
  neutral: "bg-surface-muted text-muted",
} as const;

function Verdict({
  title,
  text,
  multiplier,
  tone,
}: {
  title: string;
  text: string;
  multiplier: number;
  tone: keyof typeof VERDICT_TONE;
}) {
  // The words always say it; the colour only backs them up.
  const label = formatMultiplier(multiplier) || "×1";
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{title}</span>
      <span
        className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${VERDICT_TONE[tone]}`}
      >
        {text}
        <span className="tabular-nums">{label}</span>
      </span>
    </div>
  );
}

function PokemonCardSlot({
  entry,
  detail,
  name,
  onRemove,
  onChange,
}: {
  entry: PokemonIndexEntry;
  detail: PokemonDetail | undefined;
  name: string;
  onRemove: () => void;
  onChange: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className="relative flex min-h-40 items-center gap-4 rounded-2xl border border-border bg-surface p-4"
      style={{ background: detail ? typeBackground(detail.types) : undefined }}
    >
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${name} ${t("compare.remove")}`}
        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-surface-muted leading-none hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
      >
        ×
      </button>
      <Image
        src={detail?.artwork ?? artworkUrl(entry.id)}
        alt=""
        width={475}
        height={475}
        sizes="112px"
        className="size-28 shrink-0 object-contain sm:size-32"
      />
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">{formatNumber(entry.id)}</span>
        <span className="text-xl font-bold">{name}</span>
        <span className="flex min-h-6 flex-wrap gap-1.5">
          {detail?.types.map((type) => (
            <TypeBadge key={type} type={type} />
          ))}
        </span>
        <button
          type="button"
          onClick={onChange}
          className="mt-1 w-fit rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
        >
          {t("compare.select")}
        </button>
      </div>
    </div>
  );
}

export function CompareView({ entries }: { entries: PokemonIndexEntry[] }) {
  const { language, t } = useLanguage();
  const { search, replace } = useUrlSearch();
  const state = useMemo(() => parseCompare(search), [search]);
  const entryById = useMemo(
    () => new Map(entries.map((entry) => [entry.id, entry])),
    [entries],
  );
  // An id that is not a Pokémon (e.g. from an edited link) counts as empty.
  const slots = useMemo(
    () =>
      state.ids.map((id) => (id === null ? null : (entryById.get(id) ?? null))),
    [state.ids, entryById],
  );
  const wanted = useMemo(
    () => slots.flatMap((entry) => (entry ? [entry.id] : [])),
    [slots],
  );
  const { details, failed, retry } = usePokemonDetails(wanted);

  // A chosen Pokémon hides its search field until you ask to change it.
  const [editing, setEditing] = useState<[boolean, boolean]>([false, false]);
  // Once the two cards scroll out of view, a slim bar keeps the names visible.
  const cardsRef = useRef<HTMLDivElement>(null);
  const [cardsHidden, setCardsHidden] = useState(false);
  useEffect(() => {
    const node = cardsRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([item]) =>
      setCardsHidden(!item.isIntersecting && item.boundingClientRect.top < 0),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const update = (next: Partial<typeof state>) =>
    replace(serializeCompare({ ...state, ...next }));
  const setSlot = (index: 0 | 1, id: number | null) => {
    const ids: typeof state.ids = [...state.ids];
    ids[index] = id;
    update({ ids });
  };

  const [first, second] = slots;
  const detailA = first ? details[first.id] : undefined;
  const detailB = second ? details[second.id] : undefined;
  const both =
    detailA && detailB && first && second ? { detailA, detailB } : null;

  const common = both
    ? commonGames(both.detailA.games, both.detailB.games)
    : [];
  const game = compareGame(state.game, common);
  const shown = both && {
    a: game ? detailForGame(both.detailA, game) : both.detailA,
    b: game ? detailForGame(both.detailB, game) : both.detailB,
  };

  const nameOf = (entry: PokemonIndexEntry) =>
    pickText(details[entry.id]?.names, language) ?? formatName(entry.name);
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };
  const abilityName = (ability: PokemonDetail["abilities"][number]) =>
    pickText(ability.names, language) ?? formatName(ability.name);

  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-2xl font-bold">{t("compare.title")}</h2>

      {/* Each column keeps its search field, also when a Pokémon is chosen:
          picking another one replaces it. */}
      <div ref={cardsRef} className="grid gap-4 sm:grid-cols-2">
        {([0, 1] as const).map((index) => {
          const entry = slots[index];
          const setEditingAt = (value: boolean) =>
            setEditing((current) => {
              const next: [boolean, boolean] = [...current];
              next[index] = value;
              return next;
            });
          return (
            <div key={`slot-${index}`} className="flex flex-col gap-4">
              {(!entry || editing[index]) && (
                <PokemonPicker
                  entries={entries}
                  label={t("compare.search").replace("{n}", String(index + 1))}
                  actionLabel={t("compare.select")}
                  onPick={(id) => {
                    setSlot(index, id);
                    setEditingAt(false);
                  }}
                  pickedIds={wanted}
                  pickedLabel={t("compare.picked")}
                />
              )}
              {entry ? (
                <PokemonCardSlot
                  entry={entry}
                  detail={details[entry.id]}
                  name={nameOf(entry)}
                  onRemove={() => {
                    setSlot(index, null);
                    setEditingAt(false);
                  }}
                  onChange={() => setEditingAt(!editing[index])}
                />
              ) : (
                <EmptySlot label={t("team.emptySlot")} className="min-h-40" />
              )}
            </div>
          );
        })}
      </div>

      {wanted.length < 2 && <p className="text-muted">{t("compare.empty")}</p>}

      {failed && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm"
        >
          <span>{t("detail.error")}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      {wanted.length === 2 && !both && !failed && (
        <p className="text-muted" aria-live="polite">
          {t("detail.loading")}
        </p>
      )}

      {both && shown && first && second && (
        <>
          {/* Slim bar with both names, shown once the cards scroll away. */}
          <div className="sticky top-0 z-20 -mb-8 h-0" aria-hidden="true">
            {cardsHidden && (
              <div className="grid grid-cols-2 gap-4 rounded-b-lg border border-t-0 border-border bg-surface/95 px-3 py-1.5 text-sm font-semibold shadow backdrop-blur">
                {[first, second].map((entry) => (
                  <span key={entry.id} className="flex items-center gap-2">
                    <Image
                      src={details[entry.id]?.artwork ?? artworkUrl(entry.id)}
                      alt=""
                      width={96}
                      height={96}
                      sizes="32px"
                      className="size-8 object-contain"
                    />
                    {nameOf(entry)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <Section
            title={t("detail.stats")}
            action={
              game && (
                <div className="flex items-center gap-2">
                  <label htmlFor="compare-game" className="text-sm text-muted">
                    {t("moves.game")}
                  </label>
                  <Select
                    id="compare-game"
                    compact
                    className="h-9 max-w-64"
                    value={game}
                    onChange={(event) => update({ game: event.target.value })}
                  >
                    {common.map((slug) => (
                      <option key={slug} value={slug}>
                        {formatGame(slug, language)}
                      </option>
                    ))}
                  </Select>
                </div>
              )
            }
          >
            <div
              role="region"
              aria-label={t("detail.stats")}
              tabIndex={0}
              className="mx-auto w-full max-w-4xl overflow-x-auto rounded-lg border border-border focus-visible:outline-2 focus-visible:outline-selected"
            >
              <table className="w-full min-w-[32rem] border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface-muted/50 text-sm">
                    <th
                      scope="col"
                      className="w-[42%] px-2 py-1.5 text-right font-semibold"
                    >
                      {nameOf(first)}
                    </th>
                    <th
                      scope="col"
                      className="px-2 py-1.5 text-center font-medium text-muted"
                    >
                      {t("detail.stats")}
                    </th>
                    <th
                      scope="col"
                      className="w-[42%] px-2 py-1.5 text-left font-semibold"
                    >
                      {nameOf(second)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {compareStats(shown.a.stats, shown.b.stats).map((row) => (
                    <tr key={row.name} className="border-b border-border">
                      <StatCell
                        side="a"
                        value={row.a}
                        other={row.b}
                        max={MAX_BASE_STAT}
                        color={STAT_COLORS[row.name] ?? "bg-accent"}
                      />
                      <th
                        scope="row"
                        className="px-2 py-1.5 text-center text-sm font-normal text-muted"
                      >
                        {statLabel(row.name)}
                      </th>
                      <StatCell
                        side="b"
                        value={row.b}
                        other={row.a}
                        max={MAX_BASE_STAT}
                        color={STAT_COLORS[row.name] ?? "bg-accent"}
                      />
                    </tr>
                  ))}
                  <tr>
                    <StatCell
                      side="a"
                      value={statTotal(shown.a.stats)}
                      other={statTotal(shown.b.stats)}
                      max={MAX_TOTAL}
                      color="bg-selected"
                    />
                    <th
                      scope="row"
                      className="px-2 py-1.5 text-center text-sm font-semibold"
                    >
                      {t("stat.total")}
                    </th>
                    <StatCell
                      side="b"
                      value={statTotal(shown.b.stats)}
                      other={statTotal(shown.a.stats)}
                      max={MAX_TOTAL}
                      color="bg-selected"
                    />
                  </tr>
                  <tr className="border-t border-border bg-surface-muted/30 text-sm">
                    <td className="px-2 py-1.5 text-right font-medium tabular-nums">
                      {formatHeight(shown.a.heightMeters, language)} ·{" "}
                      {formatWeight(shown.a.weightKg, language)}
                    </td>
                    <th
                      scope="row"
                      className="px-2 py-1.5 text-center text-sm font-normal text-muted"
                    >
                      {t("detail.height")} / {t("detail.weight")}
                    </th>
                    <td className="px-2 py-1.5 text-left font-medium tabular-nums">
                      {formatHeight(shown.b.heightMeters, language)} ·{" "}
                      {formatWeight(shown.b.weightKg, language)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section title={t("compare.versus")}>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  [first, second, shown.a, shown.b],
                  [second, first, shown.b, shown.a],
                ] as const
              ).map(([entry, other, self, opponent]) => {
                const opponentName = nameOf(other);
                const attack = bestMultiplier(self.types, opponent.matchups);
                const defence = bestMultiplier(opponent.types, self.matchups);
                const attackVerdict = offenseVerdict(attack);
                const defenceVerdict = defenseVerdict(defence);
                const named = (text: string) =>
                  text.replace("{name}", opponentName);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-2 rounded-lg border border-border p-3"
                  >
                    <h4 className="font-semibold">{nameOf(entry)}</h4>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                      <Verdict
                        title={t("matchup.offensive")}
                        text={named(t(`compare.${attackVerdict}`))}
                        multiplier={attack}
                        tone={
                          attackVerdict === "strong"
                            ? "good"
                            : attackVerdict === "neutral"
                              ? "neutral"
                              : "bad"
                        }
                      />
                      <Verdict
                        title={t("matchup.defensive")}
                        text={named(t(`compare.${defenceVerdict}`))}
                        multiplier={defence}
                        tone={
                          defenceVerdict === "vulnerable"
                            ? "bad"
                            : defenceVerdict === "neutral"
                              ? "neutral"
                              : "good"
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          <CompareAdvisor
            key={`${first.id}-${second.id}`}
            a={{ id: first.id, name: nameOf(first) }}
            b={{ id: second.id, name: nameOf(second) }}
          />

          {/* Each section is one row of two cells, so both columns stay level. */}
          <PairedSection
            title={t("detail.abilities")}
            names={[nameOf(first), nameOf(second)]}
            cells={[shown.a, shown.b].map((detail) =>
              detail.abilities.length === 0 ? (
                <p key="none" className="text-sm text-muted">
                  {t("detail.noAbilities")}
                </p>
              ) : (
                <ul key="list" className="flex flex-col gap-2">
                  {detail.abilities.map((ability) => (
                    <li
                      key={ability.name}
                      className="rounded-lg border border-border bg-surface-muted/50 px-3 py-2"
                    >
                      <p className="flex items-center gap-2 font-medium">
                        {abilityName(ability)}
                        {ability.hidden && (
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-normal text-muted">
                            {t("detail.hidden")}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted">
                        {pickText(ability.descriptions, language) ??
                          t("detail.noDescription")}
                      </p>
                    </li>
                  ))}
                </ul>
              ),
            )}
          />
          <PairedSection
            title={t("detail.matchups")}
            names={[nameOf(first), nameOf(second)]}
            cells={[shown.a, shown.b].map((detail) => (
              <TypeMatchups key="matchups" matchups={detail.matchups} stacked />
            ))}
          />
        </>
      )}
    </div>
  );
}
