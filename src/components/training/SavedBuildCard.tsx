"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePkhexRules } from "@/hooks/usePkhexRules";
import { usePokemonDetail } from "@/hooks/usePokemonDetail";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import { pickText } from "@/lib/i18n/languages";
import { artworkUrl, formatName, formatNumber } from "@/lib/pokedex/shared/format";
import { spriteForGame } from "@/lib/pokedex/detail/game-detail";
import { formatGame } from "@/lib/pokedex/shared/games";
import { suggestedBattleItem } from "@/lib/pokedex/builds/battle-items";
import { learnableMoves } from "@/lib/pokedex/builds/learnable-moves";
import {
  adviceWithBuild,
  resolveBuild,
  suggestedBuildValues,
  type BuildEntry,
  type SpeciesBuilds,
} from "@/lib/pokedex/builds/saved-builds";
import {
  natureStatEffect,
  RADAR_CHART_STAT_CEILING,
  trainingStatsForAdviceAtLevel,
  TRAINING_STAT_ORDER,
} from "@/lib/pokedex/builds/training-advice";
import {
  suggestedMovesForBuild,
  trainingAdviceForKind,
} from "@/lib/pokedex/builds/training-builds";
import { movesAllowedByRules } from "@/lib/pkhex/rules-client";
import { hudStyle, typeBackground } from "@/lib/pokedex/types/type-colors";
import { BattleItemChip } from "./BattleItem";
import { kindLabel } from "./BuildInventory";
import { EvRadarChart } from "./EvRadarChart";
import { MoveChip } from "@/components/shared/MoveChip";
import { formNumberOf } from "@/lib/pkhex/forms";
import { PkhexDownload } from "./PkhexDownload";
import { SparkleIcon } from "@/components/shared/SparkleIcon";
import { ShinySparkles } from "@/components/shared/ShinySparkles";
import { STAT_COLORS, STAT_LABELS } from "@/components/shared/stat-style";
import {
  toggleTrainingValueMode,
  type TrainingValueMode,
} from "./TrainingGuide";
import { TypeBadge } from "@/components/types/TypeBadge";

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
  onToggleShiny: () => void;
  /** Receives the card's position, so the detail window can grow out of it, and the build shown. */
  onSelect: (rect: DOMRect, buildKey: string) => void;
};

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

/**
 * A Pokémon with its saved builds. Offense is shown first. One build is shown at a time;
 * chevrons or a swipe switch between them. Fields a build does not override follow the
 * suggestion, as in the detail window.
 */
export function SavedBuildCard({
  speciesId,
  builds,
  showGame = false,
  shiny,
  onToggleShiny,
  onSelect,
}: Props) {
  const { language, t } = useLanguage();
  const { game } = builds;
  const [valueMode, setValueMode] = useState<TrainingValueMode>("stats");
  const { detail } = usePokemonDetail(speciesId, builds.formId);
  const moves = usePokemonMoves(speciesId, builds.formId, game);
  const pkhexRules = usePkhexRules(game, speciesId, detail ? (formNumberOf(detail.name, detail.id) ?? 0) : 0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { entries } = builds;
  const [chosen, setChosen] = useState<string | null>(null);
  const entry = entries.find(({ key }) => key === chosen) ?? entries[0];
  const kind = entry.kind;
  const index = entries.indexOf(entry);
  const goTo = (next: number) => {
    const target = entries[next];
    if (target) setChosen(target.key);
  };
  const entryName = (item: BuildEntry) =>
    item.build?.name ?? kindLabel(item.kind, t);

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
    if (!start || entries.length < 2) return;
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
    goTo(index + (dx < 0 ? 1 : -1));
  };
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };

  const recommended = detail
    ? trainingAdviceForKind(kind, detail.stats, game)
    : null;
  const resolved =
    recommended && resolveBuild(entry.build, suggestedBuildValues(recommended));
  const advice =
    recommended && resolved ? adviceWithBuild(recommended, resolved) : null;
  const calculated =
    detail && advice && resolved
      ? trainingStatsForAdviceAtLevel(
          detail.stats,
          advice,
          resolved.level,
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
    // Only moves a file for PKHeX can hold, as in the detail window.
    const allowedMoves = movesAllowedByRules(
      moves.data,
      pkhexRules,
      resolved.level,
    );
    const byName = new Map(
      learnableMoves(allowedMoves).map((move) => [move.name, move]),
    );
    shownMoves = resolved.moves
      ? resolved.moves.flatMap((name) => byName.get(name) ?? [])
      : suggestedMovesForBuild(
          advice,
          detail.stats,
          detail.types,
          allowedMoves,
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
    <div ref={wrapperRef} data-pokemon-card={speciesId} className="flex flex-col">
      <article
        className="dex-card hud relative isolate flex flex-1 touch-pan-y flex-col gap-3 rounded-2xl border bg-surface p-4"
        style={detail ? hudStyle(detail.types) : undefined}
        onPointerDown={startSwipe}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
        // The finger lifts on the card, which would also open it or toggle the chart.
        onClickCapture={(event) => {
          if (!swiped.current) return;
          swiped.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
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
              onSelect(wrapperRef.current.getBoundingClientRect(), entry.key);
            }
          }}
          className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected"
        />
        {/* A badge in the corner, above the stretched card button. */}
        <button
          type="button"
          onClick={onToggleShiny}
          aria-pressed={shiny}
          aria-label={`${name} ${t(shiny ? "shiny.hide" : "shiny.show")}`}
          className="dex-btn absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5"
        >
          <SparkleIcon />
          {t("detail.shiny")}
        </button>
        <div className="flex items-start gap-3">
          <div className="dex-holo shrink-0 px-1 pb-2">
            {artwork && (
              <Image
                src={artwork}
                alt=""
                width={96}
                height={96}
                // The optimizer would flatten an animated sprite to one frame.
                unoptimized={gameSprite !== null}
                className={`size-16 object-contain ${gameSprite ? "[image-rendering:pixelated]" : ""} ${shiny ? "shiny-glow" : ""}`}
              />
            )}
            {shiny && artwork && <ShinySparkles />}
          </div>
          <div className="min-w-0 flex-1 pr-20">
            <p className="font-mono text-xs font-semibold tracking-widest text-accent">
              {formatNumber(speciesId)}
            </p>
            <h2 className="truncate font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-wider [text-shadow:0_0_14px_color-mix(in_srgb,var(--hud)_40%,transparent)]">
              {name}
            </h2>
            {formName && (
              <p className="truncate text-xs text-muted">{formName}</p>
            )}
          </div>
        </div>
        {detail && (
          <div className="flex min-h-6 flex-wrap gap-2">
            {detail.types.map((type) => (
              <TypeBadge key={type} type={type} />
            ))}
          </div>
        )}
        {/* Above the stretched card button, so it can be clicked. */}
        <div className="relative z-20 flex min-h-8 items-center justify-center gap-1">
          {entries.length > 1 && (
            <button
              type="button"
              aria-label={t("build.previous")}
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-accent hover:bg-hud-light/10 disabled:cursor-default disabled:opacity-30"
            >
              <Chevron direction="left" />
            </button>
          )}
          <p
            aria-live="polite"
            className="w-44 max-w-full truncate rounded-full border border-hud-light/35 bg-ink/30 px-3 py-1 text-center font-mono text-[11px] font-semibold uppercase tracking-wider shadow-[0_0_12px_-4px_color-mix(in_srgb,var(--hud)_60%,transparent)]"
          >
            {entryName(entry)}
            {entries.length > 1 && (
              <span className="ml-1.5 font-normal text-muted">
                {index + 1}/{entries.length}
              </span>
            )}
          </p>
          {entries.length > 1 && (
            <button
              type="button"
              aria-label={t("build.next")}
              disabled={index === entries.length - 1}
              onClick={() => goTo(index + 1)}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-accent hover:bg-hud-light/10 disabled:cursor-default disabled:opacity-30"
            >
              <Chevron direction="right" />
            </button>
          )}
        </div>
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
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 dex-panel rounded-xl border border-hud-light/25 bg-ink/25 p-2.5 text-sm">
              <div className="min-w-0">
                <dt className="dex-heading !text-[10px]">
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
                <dt className="dex-heading !text-[10px]">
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
              <div className="col-span-2 min-w-0 border-t border-hud-light/20 pt-2">
                <dt className="dex-heading !text-[10px]">
                  {t("build.nature")}
                </dt>
                <dd className="flex flex-wrap items-baseline gap-x-3 break-words">
                  <span className="font-medium">
                    {t(`nature.${resolved.nature}`)}
                  </span>
                  {advice.increasedStat && (
                    <span className="text-xs text-muted">
                      <span className="text-red-600 dark:text-red-400">↑</span>{" "}
                      {statLabel(
                        natureStatEffect(resolved.nature).increasedStat,
                      )}{" "}
                      <span className="text-blue-700 dark:text-blue-400">
                        ↓
                      </span>{" "}
                      {statLabel(
                        natureStatEffect(resolved.nature).decreasedStat,
                      )}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <div className="dex-panel relative z-20 rounded-xl border border-hud-light/25 bg-ink/25 px-0.5 py-3">
              <p className="mb-2 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
                {valueMode === "ivs"
                  ? t("detail.ivSpread")
                  : valueMode === "stats"
                    ? t("detail.level100Stats").replace(
                        "{level}",
                        String(resolved.level),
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
            {/* Above the stretched card button, so they can be used. */}
            <div className="relative z-20">
              <PkhexDownload
                moves={shownMoves ? shownMoves.map((move) => move.name) : null}
                build={{
                  speciesId,
                  formId: builds.formId,
                  game,
                  level: resolved.level,
                  shiny,
                  nature: resolved.nature,
                  evs: resolved.evs,
                  ivs: resolved.ivs,
                  ability: abilityEntry ? abilityEntry.name : null,
                }}
              />
            </div>
          </>
        )}
        {showGame && (
          <p className="mt-auto pt-1 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            {formatGame(game, language)}
          </p>
        )}
      </article>
    </div>
  );
}
