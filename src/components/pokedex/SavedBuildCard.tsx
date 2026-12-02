"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetail } from "@/hooks/usePokemonDetail";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import { pickText } from "@/lib/i18n/languages";
import { artworkUrl, formatName, formatNumber } from "@/lib/pokedex/format";
import { spriteForGame } from "@/lib/pokedex/game-detail";
import { formatGame } from "@/lib/pokedex/games";
import { suggestedBattleItem } from "@/lib/pokedex/battle-items";
import { learnableMoves } from "@/lib/pokedex/learnable-moves";
import {
  adviceWithBuild,
  resolveBuild,
  suggestedBuildValues,
  type SpeciesBuilds,
} from "@/lib/pokedex/saved-builds";
import {
  defensiveTrainingAdviceForStats,
  natureStatEffect,
  RADAR_CHART_STAT_CEILING,
  trainingAdviceForStats,
  trainingStatsForAdviceAtLevel,
  TRAINING_STAT_ORDER,
} from "@/lib/pokedex/training-advice";
import {
  suggestedMovesForBuild,
  type TrainingBuildKind,
} from "@/lib/pokedex/training-builds";
import { typeBackground } from "@/lib/pokedex/type-colors";
import { BattleItemChip } from "./BattleItem";
import { EvRadarChart } from "./EvRadarChart";
import { MoveChip } from "./MoveChip";
import { STAT_COLORS, STAT_LABELS } from "./stat-style";
import {
  toggleTrainingValueMode,
  type TrainingValueMode,
} from "./TrainingGuide";
import { TypeBadge } from "./TypeBadge";

const KINDS: TrainingBuildKind[] = ["offensive", "defensive"];
const BUILD_LEVEL = 100;
/** How far (px) a finger must move sideways on the chart to switch builds. */
const SWIPE_DISTANCE = 50;
/** A swipe must be this many times more sideways than vertical. */
const SWIPE_RATIO = 1.5;

type Props = {
  speciesId: number;
  /** The saved builds of one form in one game; the card only shows what is saved. */
  builds: SpeciesBuilds;
  /** Names the game on the card, for a list that spans several games. */
  showGame?: boolean;
  shiny: boolean;
  /** Receives the card's position, so the detail window can grow out of it. */
  onSelect: (rect: DOMRect) => void;
};

/**
 * A Pokémon with its saved builds. Offense is shown first; a badge per saved
 * build switches between them. Fields a build does not override follow the
 * suggestion, as in the detail window.
 */
export function SavedBuildCard({
  speciesId,
  builds,
  showGame = false,
  shiny,
  onSelect,
}: Props) {
  const { language, t } = useLanguage();
  const { game } = builds;
  const [valueMode, setValueMode] = useState<TrainingValueMode>("stats");
  const { detail } = usePokemonDetail(speciesId, builds.formId);
  const moves = usePokemonMoves(speciesId, builds.formId, game);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const savedKinds = KINDS.filter((kind) => builds[kind]);
  const [chosen, setChosen] = useState<TrainingBuildKind | null>(null);
  const kind = chosen && builds[chosen] ? chosen : savedKinds[0];

  // A sideways swipe on the chart switches between the saved builds.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const startSwipe = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    swipeStart.current = { x: event.clientX, y: event.clientY };
    swiped.current = false;
  };
  const endSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || savedKinds.length < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (
      Math.abs(dx) < SWIPE_DISTANCE ||
      Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO
    ) {
      return;
    }
    swiped.current = true;
    // Swiping left goes to the next build, swiping right to the previous one.
    const target = savedKinds[savedKinds.indexOf(kind) + (dx < 0 ? 1 : -1)];
    if (target) setChosen(target);
  };
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };

  const recommended = detail
    ? kind === "offensive"
      ? trainingAdviceForStats(detail.stats, game)
      : defensiveTrainingAdviceForStats(detail.stats, game)
    : null;
  const resolved =
    recommended &&
    resolveBuild(builds[kind], suggestedBuildValues(recommended));
  const advice =
    recommended && resolved ? adviceWithBuild(recommended, resolved) : null;
  const calculated =
    detail && advice && resolved
      ? trainingStatsForAdviceAtLevel(
          detail.stats,
          advice,
          BUILD_LEVEL,
          resolved.ivs,
        )
      : null;

  const item =
    resolved?.item ??
    (detail && advice ? suggestedBattleItem(advice, detail, kind, game) : null);

  const abilityEntry =
    detail &&
    (detail.abilities.find((entry) => entry.name === resolved?.ability) ??
      detail.abilities.find((entry) => !entry.hidden) ??
      detail.abilities[0]);

  let shownMoves = null;
  if (detail && advice && resolved && moves.data?.game === game) {
    const byName = new Map(
      learnableMoves(moves.data).map((move) => [move.name, move]),
    );
    shownMoves = resolved.moves
      ? resolved.moves.flatMap((name) => byName.get(name) ?? [])
      : suggestedMovesForBuild(
          advice,
          detail.stats,
          detail.types,
          moves.data,
          game,
          kind,
        );
  }

  const name = detail
    ? (pickText(detail.names, language) ?? formatName(detail.speciesName))
    : formatName(String(speciesId));
  const formName =
    detail && detail.name !== detail.speciesName
      ? formatName(detail.name)
      : null;
  // The sprite of the build's game; artwork when that game has none.
  const gameSprite = detail
    ? spriteForGame(detail.gameSprites, game, shiny)
    : null;
  const artwork =
    gameSprite ??
    (detail
      ? ((shiny ? detail.shinyArtwork : null) ?? detail.artwork)
      : artworkUrl(speciesId, shiny));

  return (
    <div ref={wrapperRef} data-pokemon-card={speciesId}>
      <article className="relative isolate flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 rounded-[inherit]"
          style={{
            background: detail ? typeBackground(detail.types) : undefined,
          }}
        />
        {/* Stretched over the card; the badges sit above it. */}
        <button
          type="button"
          aria-label={name}
          onClick={() => {
            if (wrapperRef.current) {
              onSelect(wrapperRef.current.getBoundingClientRect());
            }
          }}
          className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected"
        />
        <div className="flex items-start gap-3">
          <div className="shrink-0">
            {artwork && (
              <Image
                src={artwork}
                alt=""
                width={96}
                height={96}
                // The optimizer would flatten an animated sprite to one frame.
                unoptimized={gameSprite !== null}
                className={`size-16 object-contain ${gameSprite ? "[image-rendering:pixelated]" : ""}`}
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted">
              {formatNumber(speciesId)}
            </p>
            <h2 className="truncate text-lg font-semibold">{name}</h2>
            {formName && (
              <p className="truncate text-xs text-muted">{formName}</p>
            )}
          </div>
          <div className="shrink-0 self-start">
            <ul className="relative z-20 flex items-center gap-1.5">
              {savedKinds.map((savedKind) => {
                const label = t(
                  `build.${savedKind === "offensive" ? "offense" : "defense"}`,
                );
                const active = savedKind === kind;
                const shape =
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium";
                return (
                  <li key={savedKind}>
                    {savedKinds.length > 1 ? (
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setChosen(savedKind)}
                        className={`${shape} transition-colors focus-visible:outline-2 focus-visible:outline-selected ${
                          active
                            ? "border-selected bg-selected text-selected-text"
                            : "border-border bg-surface-muted hover:bg-surface"
                        }`}
                      >
                        {label}
                      </button>
                    ) : (
                      <span
                        className={`block ${shape} border-selected bg-selected text-selected-text`}
                      >
                        {label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {detail && (
          <div className="flex min-h-6 flex-wrap gap-2">
            {detail.types.map((type) => (
              <TypeBadge key={type} type={type} />
            ))}
          </div>
        )}
        {!detail ? (
          <div
            aria-hidden="true"
            className="skeleton mx-auto aspect-square w-full max-w-56 rounded-full"
          />
        ) : !advice || !resolved ? (
          <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>
        ) : (
          <>
            {/* Ability, item and nature: the build in one glance. */}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-border/50 bg-surface-muted/60 p-2.5 text-sm">
              <div className="min-w-0">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {t("detail.buildAbility")}
                </dt>
                <dd className="flex min-h-6 items-center break-words font-medium">
                  {abilityEntry
                    ? (pickText(abilityEntry.names, language) ??
                      formatName(abilityEntry.name))
                    : t("detail.unavailableStat")}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {t("build.item")}
                </dt>
                <dd className="flex min-h-6 items-center">
                  {item ? (
                    <BattleItemChip item={item} />
                  ) : (
                    t("detail.unavailableStat")
                  )}
                </dd>
              </div>
              <div className="col-span-2 min-w-0 border-t border-border/50 pt-2">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {t("build.nature")}
                </dt>
                <dd className="flex flex-wrap items-baseline gap-x-3 break-words">
                  <span className="font-medium">
                    {t(`nature.${resolved.nature}`)}
                  </span>
                  {advice.increasedStat && (
                    <span className="text-xs text-muted">
                      <span className="text-red-600 dark:text-red-400">↑</span>{" "}
                      {statLabel(natureStatEffect(resolved.nature).increasedStat)}{" "}
                      <span className="text-blue-700 dark:text-blue-400">↓</span>{" "}
                      {statLabel(natureStatEffect(resolved.nature).decreasedStat)}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <div
              className="relative z-20 touch-pan-y"
              onPointerDown={startSwipe}
              onPointerUp={endSwipe}
              onPointerCancel={() => {
                swipeStart.current = null;
              }}
              // The finger lifts on the chart, which would also toggle its values.
              onClickCapture={(event) => {
                if (!swiped.current) return;
                swiped.current = false;
                event.preventDefault();
                event.stopPropagation();
              }}
            >
              <p className="mb-2 text-center text-xs font-medium text-muted">
                {valueMode === "ivs"
                  ? t("detail.ivSpread")
                  : valueMode === "stats"
                    ? t("detail.level100Stats").replace(
                        "{level}",
                        String(BUILD_LEVEL),
                      )
                    : t("detail.evs")}
              </p>
              <EvRadarChart
                increasedStat={advice.increasedStat}
                decreasedStat={advice.decreasedStat}
                onToggle={() =>
                  setValueMode((mode) => toggleTrainingValueMode(mode))
                }
                toggled={valueMode === "stats"}
                toggleLabel={t(
                  valueMode === "stats"
                    ? "detail.showEvValues"
                    : valueMode === "evs"
                      ? "detail.showIvValues"
                      : "detail.showLevel100Stats",
                )}
                stats={TRAINING_STAT_ORDER.map((stat) => ({
                  stat,
                  label: statLabel(stat),
                  value:
                    valueMode === "ivs"
                      ? (resolved.ivs[stat] ?? 31)
                      : valueMode === "stats"
                        ? (calculated?.[stat] ?? 0)
                        : (resolved.evs[stat] ?? 0),
                  maxValue:
                    valueMode === "ivs"
                      ? 31
                      : valueMode === "stats"
                        ? RADAR_CHART_STAT_CEILING
                        : undefined,
                  displayValue:
                    valueMode === "ivs"
                      ? (resolved.ivs[stat] ?? 31)
                      : valueMode === "stats"
                        ? (calculated?.[stat] ?? t("detail.unavailableStat"))
                        : undefined,
                  color: STAT_COLORS[stat] ?? "bg-accent",
                }))}
              />
            </div>
            {shownMoves && shownMoves.length > 0 && (
              <ul className="grid grid-cols-2 gap-2">
                {shownMoves.map((move) => (
                  <MoveChip key={move.name} move={move} />
                ))}
              </ul>
            )}
          </>
        )}
        {showGame && (
          <p className="text-center text-xs text-muted">
            {formatGame(game, language)}
          </p>
        )}
      </article>
    </div>
  );
}
