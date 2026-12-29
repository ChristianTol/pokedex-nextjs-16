"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { LOCALES, pickText } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import type { DamageClass, MoveInfo } from "@/lib/pokeapi/moves";
import { formatName } from "@/lib/pokedex/shared/format";
import {
  MOVE_TABS,
  defaultTab,
  formatMoveStat,
  compareMoveStat,
  formatPriority,
  isEvolutionMove,
  matchesMoveQuery,
  moveDescription,
  nextMoveSort,
  sortByLabel,
  type MoveSort,
  type MoveSortKey,
  type MoveTab,
} from "@/lib/pokedex/detail/moves-view";
import { TypeIcon } from "@/components/types/TypeIcon";
import { Select } from "@/components/Select";
import { typeColor } from "@/lib/pokedex/types/type-colors";

type Props = {
  /** The moves of the form on screen in the game chosen in the window. */
  moves: PokemonMovesState;
  /** The types of the Pokémon, for the same-type bonus (STAB) on its moves. */
  types: readonly string[];
};

const TAB_LABELS: Record<MoveTab, MessageKey> = {
  levelUp: "moves.levelUp",
  tutor: "moves.tutor",
  machine: "moves.machine",
  egg: "moves.egg",
};

const EMPTY_LABELS: Record<MoveTab, MessageKey> = {
  levelUp: "moves.noLevelUp",
  tutor: "moves.noTutor",
  machine: "moves.noMachine",
  egg: "moves.noEgg",
};

const CLASS_LABELS: Record<DamageClass, MessageKey> = {
  physical: "class.physical",
  special: "class.special",
  status: "class.status",
};

/**
 * The category symbols, drawn after the ones in the games: an irregular orange
 * burst (physical), blue rings like a target (special) and a grey ball with a
 * swirl (status). PokéAPI has no images for them, so they are drawn here.
 */
const CLASS_ICONS: Record<DamageClass, React.ReactNode> = {
  physical: (
    <polygon
      points="8,0.8 9.6,4.4 12.9,2.1 12.2,6 15.4,6.9 12.9,9.4 14.6,12.8 10.7,12.1 9.4,15.3 7.7,12.2 4.2,14.6 4.6,10.7 1,10.3 3.4,7.6 1.2,4.3 5,4.6 5.4,1.5"
      fill="#fff4e6"
      stroke="#d9480f"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  ),
  special: (
    <>
      <ellipse cx="8" cy="8" rx="7.6" ry="6.2" fill="#1d5fb8" />
      <ellipse cx="8" cy="8" rx="5.9" ry="4.7" fill="#ffffff" />
      <ellipse cx="8" cy="8" rx="4.3" ry="3.4" fill="#1d5fb8" />
      <ellipse cx="8" cy="8" rx="2.7" ry="2.1" fill="#ffffff" />
      <ellipse cx="8" cy="8" rx="1.3" ry="1" fill="#1d5fb8" />
    </>
  ),
  status: (
    <>
      <circle cx="8" cy="8" r="7.4" fill="#8b8d91" stroke="#6b6d72" strokeWidth="0.8" />
      <path
        d="M8 1.2a6.8 6.8 0 0 1 0 13.6 3.4 3.4 0 0 1 0-6.8 3.4 3.4 0 0 0 0-6.8z"
        fill="#f3f4f6"
        transform="rotate(180 8 8)"
      />
      <circle cx="8" cy="4.6" r="1" fill="#f3f4f6" />
      <circle cx="8" cy="11.4" r="1" fill="#8b8d91" />
    </>
  ),
};

/** The power bar has the colour of the category icon. */
const POWER_BAR_COLORS: Record<DamageClass, string> = {
  physical: "bg-orange-500",
  special: "bg-blue-500",
  status: "bg-zinc-400",
};

/** Power that fills the bar; stronger moves just fill it completely. */
const POWER_BAR_MAX = 150;
const POWER_BLOCKS = 10;

/** The name of a category has the colour of its icon. */
const CLASS_TEXT_COLORS: Record<DamageClass, string> = {
  physical: "text-orange-600 dark:text-orange-400",
  special: "text-blue-600 dark:text-blue-400",
  status: "text-zinc-500 dark:text-zinc-300",
};

/** A damaging move of one of the Pokémon's own types gets the 1.5× bonus. */
function isStab(info: MoveInfo | undefined, types: readonly string[]) {
  return !!info && info.damageClass !== "status" && types.includes(info.type);
}

type Row = { key: string; move: string; level?: number };

export function PokemonMoves({ moves, types }: Props) {
  const { language, t, tOptional } = useLanguage();
  const ids = useId();
  const [tabChoice, setTabChoice] = useState<MoveTab | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  // The sort belongs to one tab; another tab starts in its default order.
  const [sortState, setSortState] = useState<
    ({ tab: MoveTab } & MoveSort) | null
  >(null);
  // Rows that are opened up, as "<tab>:<row key>".
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const toggleRow = (key: string) =>
    setOpened((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const { data, loading, failed, retry } = moves;

  const counts = {
    levelUp: data?.levelUp.length ?? 0,
    tutor: data?.tutor.length ?? 0,
    machine: data?.machine.length ?? 0,
    egg: data?.egg.length ?? 0,
  };
  const tab = tabChoice ?? defaultTab(counts);

  const label = (move: string): string => {
    const info = data?.moves[move];
    return pickText(info?.names, language) ?? formatName(move);
  };

  const sort = sortState?.tab === tab ? sortState : null;
  const toggleSort = (key: MoveSortKey) => {
    const next = nextMoveSort(sort, key);
    setSortState(next && { tab, ...next });
  };

  // The filters offer only what the moves of this tab have; a choice the
  // tab cannot satisfy is ignored instead of emptying the list.
  const tabMoves = (
    tab === "levelUp"
      ? (data?.levelUp.map((entry) => entry.move) ?? [])
      : (data?.[tab] ?? [])
  ).flatMap((name) => data?.moves[name] ?? []);
  const typeOptions = [...new Set(tabMoves.map((move) => move.type))].sort(
    (a, b) =>
      (tOptional(`type.${a}`) ?? a).localeCompare(
        tOptional(`type.${b}`) ?? b,
        LOCALES[language],
      ),
  );
  const classOptions = (["physical", "special", "status"] as const).filter(
    (damageClass) => tabMoves.some((move) => move.damageClass === damageClass),
  );
  const activeType = typeOptions.includes(typeFilter) ? typeFilter : "";
  const activeClass = (classOptions as readonly string[]).includes(classFilter)
    ? classFilter
    : "";

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    const pick = (move: string) =>
      pickText(data.moves[move]?.names, language) ?? formatName(move);
    const all: Row[] =
      tab === "levelUp"
        ? data.levelUp.map((entry, index) => ({
            key: `${entry.move}-${entry.level}-${index}`,
            move: entry.move,
            level: entry.level,
          }))
        : sortByLabel(data[tab], pick, LOCALES[language]).map((move) => ({
            key: move,
            move,
          }));
    const shown = all.filter((row) => {
      const move = data.moves[row.move];
      return (
        (!query.trim() || matchesMoveQuery(pick(row.move), query)) &&
        (!activeType || move?.type === activeType) &&
        (!activeClass || move?.damageClass === activeClass)
      );
    });
    if (!sort) return shown;
    const direction = sort.direction;
    const stat = (row: Row): number | null => {
      const move = data.moves[row.move];
      switch (sort.key) {
        case "level":
          return row.level ?? null;
        case "power":
          return move?.power ?? null;
        case "accuracy":
          return move?.accuracy ?? null;
        case "pp":
          return move?.pp ?? null;
        default:
          return null;
      }
    };
    // Array.sort is stable, so equal values keep their default order.
    return [...shown].sort((a, b) =>
      sort.key === "name"
        ? (direction === "asc" ? 1 : -1) *
          pick(a.move).localeCompare(pick(b.move), LOCALES[language])
        : compareMoveStat(stat(a), stat(b), direction),
    );
  }, [data, tab, language, query, activeType, activeClass, sort]);

  function onTabKeyDown(event: React.KeyboardEvent, current: MoveTab) {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next =
      MOVE_TABS[
        (MOVE_TABS.indexOf(current) + step + MOVE_TABS.length) %
          MOVE_TABS.length
      ];
    setTabChoice(next);
    document.getElementById(`${ids}-tab-${next}`)?.focus();
  }

  if (!data) {
    return failed ? (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 text-sm"
      >
        <span className="text-muted">{t("moves.error")}</span>
        <button
          type="button"
          onClick={retry}
          className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
        >
          {t("common.retry")}
        </button>
      </div>
    ) : (
      <p className="text-sm text-muted" aria-live="polite">
        {t("moves.loading")}
      </p>
    );
  }

  // Forms without any move (e.g. Gigantamax) have no games either.
  if (!data.game) {
    return <p className="text-sm text-muted">{t("moves.none")}</p>;
  }

  return (
    <div
      aria-busy={loading}
      className={`flex flex-col gap-3 transition-opacity ${loading ? "opacity-50" : ""}`}
    >
      {failed && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm"
        >
          <span>{t("moves.error")}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      <div
        role="tablist"
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg border border-hud-light/25 bg-ink/30 p-0.5"
      >
        {MOVE_TABS.map((name) => {
          const active = name === tab;
          return (
            <button
              key={name}
              id={`${ids}-tab-${name}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${ids}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTabChoice(name)}
              onKeyDown={(event) => onTabKeyDown(event, name)}
              className={`shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-selected ${
                active
                  ? "bg-selected font-bold text-selected-text shadow-[0_0_12px_color-mix(in_srgb,var(--hud)_55%,transparent)]"
                  : counts[name] === 0
                    ? "text-muted/50 hover:text-muted"
                    : "text-muted hover:bg-hud-light/10 hover:text-foreground"
              }`}
            >
              {t(TAB_LABELS[name])}{" "}
              <span className={active ? "text-selected-text/70" : "text-muted"}>
                {counts[name]}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id={`${ids}-panel`}
        role="tabpanel"
        aria-labelledby={`${ids}-tab-${tab}`}
      >
        {data[tab].length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={t("detail.searchMoves")}
              placeholder={t("detail.searchMoves")}
              className="w-full rounded-lg border border-hud-light/30 bg-ink/30 px-2.5 py-1.5 font-mono text-base outline-none focus-visible:ring-2 focus-visible:ring-hud-light sm:w-56 md:text-sm"
            />
            <Select
              value={activeType}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label={t("moves.allTypes")}
              className="!text-base md:!text-sm"
            >
              <option value="">{t("moves.allTypes")}</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {tOptional(`type.${type}`) ?? formatName(type)}
                </option>
              ))}
            </Select>
            <Select
              value={activeClass}
              onChange={(event) => setClassFilter(event.target.value)}
              aria-label={t("moves.allCategories")}
              className="!text-base md:!text-sm"
            >
              <option value="">{t("moves.allCategories")}</option>
              {classOptions.map((damageClass) => (
                <option key={damageClass} value={damageClass}>
                  {t(CLASS_LABELS[damageClass])}
                </option>
              ))}
            </Select>
            {(query !== "" || activeType !== "" || activeClass !== "") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setTypeFilter("");
                  setClassFilter("");
                }}
                className="dex-btn px-2.5 py-1.5 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-selected md:text-sm"
              >
                {t("filters.clear")}
              </button>
            )}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            {t(
              data[tab].length === 0
                ? EMPTY_LABELS[tab]
                : "detail.noMovesFound",
            )}
          </p>
        ) : (
          /* relative: keeps the absolutely positioned sr-only texts inside this
             scroll area instead of stretching the whole window. The table scrolls with
             the window; only a narrow screen scrolls it sideways. */
          <div
            role="region"
            tabIndex={0}
            aria-labelledby={`${ids}-tab-${tab}`}
            className="relative overflow-x-auto rounded-lg border border-hud-light/25 bg-ink/20 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-selected"
          >
            <table className="w-full table-fixed text-left text-sm sm:table-auto sm:min-w-[34rem]">
              <thead className="bg-hud-light/10 font-mono text-[11px] uppercase tracking-[0.14em] text-accent [&_button]:tracking-[0.14em] [&_button]:uppercase">
                <tr>
                  {tab === "levelUp" && (
                    <SortHeader
                      label={t("moves.level")}
                      sortKey="level"
                      sort={sort}
                      onSort={toggleSort}
                      className="w-14"
                    />
                  )}
                  <SortHeader
                    label={t("moves.move")}
                    sortKey="name"
                    sort={sort}
                    onSort={toggleSort}
                    className="sm:w-auto"
                  />
                  <th
                    scope="col"
                    className="hidden w-32 px-3 py-2 align-middle font-medium sm:table-cell"
                  >
                    {t("moves.category")}
                  </th>
                  <SortHeader
                    label={t("moves.power")}
                    sortKey="power"
                    sort={sort}
                    onSort={toggleSort}
                    className="hidden w-32 text-right sm:table-cell"
                    align="right"
                  />
                  <SortHeader
                    label={t("moves.accuracy")}
                    sortKey="accuracy"
                    sort={sort}
                    onSort={toggleSort}
                    className="hidden w-20 text-right sm:table-cell"
                    align="right"
                  />
                  <SortHeader
                    label={t("moves.pp")}
                    sortKey="pp"
                    sort={sort}
                    onSort={toggleSort}
                    className="hidden w-20 text-right sm:table-cell"
                    align="right"
                  />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const rowKey = `${tab}:${row.key}`;
                  return (
                    <MoveRow
                      key={row.key}
                      row={row}
                      stab={isStab(data.moves[row.move], types)}
                      info={data.moves[row.move]}
                      label={label(row.move)}
                      showLevel={tab === "levelUp"}
                      expanded={opened.has(rowKey)}
                      onToggle={() => toggleRow(rowKey)}
                      detailId={`${ids}-${rowKey}`}
                      typeName={(type) =>
                        tOptional(`type.${type}`) ?? formatName(type)
                      }
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/** A column header that sorts the table when clicked. */
function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
  align = "left",
}: {
  label: string;
  sortKey: MoveSortKey;
  sort: MoveSort | null;
  onSort: (key: MoveSortKey) => void;
  className?: string;
  align?: "left" | "right";
}) {
  const active = sort?.key === sortKey ? sort.direction : null;
  return (
    <th
      scope="col"
      aria-sort={
        active === "asc" ? "ascending" : active === "desc" ? "descending" : "none"
      }
      className={`px-3 py-2 align-middle font-medium ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex h-5 items-center gap-1 leading-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-selected ${
          align === "right" ? "flex-row-reverse" : ""
        } ${active ? "text-foreground" : ""}`}
      >
        {label}
        <span aria-hidden="true" className="w-2 text-[10px] leading-none">
          {active === "asc" ? "▲" : active === "desc" ? "▼" : ""}
        </span>
      </button>
    </th>
  );
}

/** A small icon per category, with the name next to it (or, with `iconOnly`, as a tooltip). */
function CategoryLabel({
  damageClass,
  label,
  iconOnly = false,
}: {
  damageClass: DamageClass;
  label: string;
  iconOnly?: boolean;
}) {
  return (
    <span
      title={iconOnly ? label : undefined}
      className={`inline-flex items-center gap-1.5 align-middle font-mono text-[11px] font-semibold uppercase tracking-wider ${CLASS_TEXT_COLORS[damageClass]}`}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="block size-5 shrink-0"
      >
        {CLASS_ICONS[damageClass]}
      </svg>
      {iconOnly ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}

function MoveRow({
  row,
  stab,
  info,
  label,
  showLevel,
  expanded,
  onToggle,
  detailId,
  typeName,
}: {
  row: Row;
  info: MoveInfo | undefined;
  stab: boolean;
  label: string;
  showLevel: boolean;
  expanded: boolean;
  onToggle: () => void;
  detailId: string;
  typeName: (type: string) => string;
}) {
  const { language, t, tOptional } = useLanguage();
  const description = info ? moveDescription(info, language) : null;
  const facts = [
    info?.effectChance != null && {
      label: t("moves.effectChance"),
      value: `${info.effectChance}%`,
    },
    info &&
      info.priority !== 0 && {
        label: t("moves.priority"),
        value: formatPriority(info.priority),
      },
    info && {
      label: t("moves.target"),
      value: tOptional(`target.${info.target}`) ?? formatName(info.target),
    },
  ].filter((fact) => fact !== false && fact !== undefined);

  return (
    <>
      {/* The whole row opens the details; the button inside keeps it reachable by keyboard and screen reader (its click bubbles up to the row). */}
      <tr
        onClick={onToggle}
        style={
          { "--move": info ? typeColor(info.type) : "transparent" } as CSSProperties
        }
        className="cursor-pointer border-t border-hud-light/15 hover:bg-[color-mix(in_srgb,var(--move)_12%,transparent)]"
      >
        {showLevel && (
          <td className="px-3 py-2 tabular-nums text-muted">
            {isEvolutionMove({ move: row.move, level: row.level ?? 1 }) ? (
              <span title={t("moves.evolutionTitle")}>
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 13L13 3M6 3h7v7" />
                </svg>
                <span className="sr-only">{t("moves.evolutionTitle")}</span>
              </span>
            ) : (
              row.level
            )}
          </td>
        )}
        <th scope="row" className="p-0 font-medium">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailId}
            className="flex w-full min-w-0 items-center gap-2 px-3 py-2 text-left font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-selected"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className={`size-3 shrink-0 text-accent transition-transform motion-reduce:transition-none ${
                expanded ? "rotate-90" : ""
              }`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 3l5 5-5 5" />
            </svg>
            {info && (
              <>
                <TypeIcon
                  type={info.type}
                  size={20}
                  className="shadow-[0_0_8.5px_-1.25px_var(--move)]"
                />
                <span className="sr-only">{typeName(info.type)}</span>
              </>
            )}
            <span className="min-w-0 break-words">{label}</span>
            {stab && (
              <span
                title={t("moves.stabTitle")}
                className="shrink-0 rounded border border-amber-300/50 bg-amber-300/10 px-1 font-mono text-[0.625rem] font-bold leading-4 tracking-widest text-amber-700 shadow-[0_0_8px_-3px_rgb(252_211_77)] dark:text-amber-300"
              >
                STAB
              </span>
            )}
          </button>
        </th>
        <td className="hidden px-3 py-2 sm:table-cell">
          {info?.damageClass && (
            <CategoryLabel
              damageClass={info.damageClass}
              label={t(CLASS_LABELS[info.damageClass])}
            />
          )}
        </td>
        <td className="hidden px-3 py-2 sm:table-cell">
          {/* The bar is always there (invisible without power), so every row is equally tall and the numbers line up. */}
          <div className="flex items-center justify-end gap-2 tabular-nums">
            <div
              aria-hidden="true"
              className={`flex h-2 w-12 gap-px ${info?.power == null ? "invisible" : ""}`}
            >
              {Array.from({ length: POWER_BLOCKS }, (_, block) => (
                <span
                  key={block}
                  className={`h-full flex-1 rounded-[1px] ${
                    block < Math.round(Math.min(1, (info?.power ?? 0) / POWER_BAR_MAX) * POWER_BLOCKS)
                      ? info?.damageClass
                        ? POWER_BAR_COLORS[info.damageClass]
                        : "bg-foreground/80"
                      : "bg-foreground/15"
                  }`}
                />
              ))}
            </div>
            <span className="w-8 text-right">
              {formatMoveStat(info?.power ?? null)}
            </span>
          </div>
        </td>
        <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
          {formatMoveStat(info?.accuracy ?? null)}
        </td>
        <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
          {formatMoveStat(info?.pp ?? null)}
        </td>
      </tr>
      {expanded && (
        <tr id={detailId} className="bg-surface-muted/60">
          <td
            colSpan={showLevel ? 2 : 1}
            className="px-3 pb-3 pt-1 sm:hidden"
          >
            <MoveDescription description={description} />
            <MoveMobileStats info={info} />
            <MoveFacts facts={facts} />
          </td>
          <td
            colSpan={showLevel ? 6 : 5}
            className={`hidden pb-3 pr-3 pt-1 sm:table-cell ${showLevel ? "pl-[5.5rem]" : "pl-8"}`}
          >
            <p className="max-w-prose text-sm leading-relaxed">
              {description ?? t("detail.noDescription")}
            </p>
            <MoveFacts facts={facts} />
          </td>
        </tr>
      )}
    </>
  );
}

function MoveDescription({ description }: { description: string | null }) {
  const { t } = useLanguage();
  return (
    <p className="max-w-prose text-sm leading-relaxed">
      {description ?? t("detail.noDescription")}
    </p>
  );
}

function MoveMobileStats({ info }: { info: MoveInfo | undefined }) {
  const { t } = useLanguage();
  const stats = [
    { label: t("moves.power"), value: formatMoveStat(info?.power ?? null) },
    {
      label: t("moves.accuracy"),
      value: formatMoveStat(info?.accuracy ?? null),
    },
    { label: t("moves.pp"), value: formatMoveStat(info?.pp ?? null) },
  ];

  return (
    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted sm:hidden">
      {info?.damageClass && (
        <div className="flex w-full items-center gap-1.5">
          <dt>{t("moves.category")}</dt>
          <dd>
            <CategoryLabel
              damageClass={info.damageClass}
              label={t(CLASS_LABELS[info.damageClass])}
            />
          </dd>
        </div>
      )}
      {stats.map((stat) => (
        <div key={stat.label} className="flex gap-1.5">
          <dt>{stat.label}</dt>
          <dd className="font-medium text-foreground">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MoveFacts({ facts }: { facts: { label: string; value: string }[] }) {
  if (facts.length === 0) return null;

  return (
    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
      {facts.map((fact) => (
        <div key={fact.label} className="flex gap-1.5">
          <dt>{fact.label}</dt>
          <dd className="font-medium text-foreground">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
