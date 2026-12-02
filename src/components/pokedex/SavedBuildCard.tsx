"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetail } from "@/hooks/usePokemonDetail";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import { pickText } from "@/lib/i18n/languages";
import { artworkUrl, formatName, formatNumber } from "@/lib/pokedex/format";
import { formatGame } from "@/lib/pokedex/games";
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
  const artwork = detail
    ? ((shiny ? detail.shinyArtwork : null) ?? detail.artwork)
    : artworkUrl(speciesId, shiny);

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
                className="size-16 object-contain"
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
                // Round sword/shield on phones; the word from sm up.
                const shape =
                  "flex size-8 items-center justify-center rounded-full border text-sm sm:size-auto sm:px-2.5 sm:py-0.5 sm:text-xs sm:font-medium";
                const content = (
                  <>
                    <span aria-hidden="true" className="sm:hidden">
                      {savedKind === "offensive" ? "⚔️" : "🛡️"}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                  </>
                );
                return (
                  <li key={savedKind}>
                    {savedKinds.length > 1 ? (
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={label}
                        onClick={() => setChosen(savedKind)}
                        className={`${shape} transition-colors focus-visible:outline-2 focus-visible:outline-selected ${
                          active
                            ? "border-selected bg-selected text-selected-text"
                            : "border-border bg-surface-muted hover:bg-surface"
                        }`}
                      >
                        {content}
                      </button>
                    ) : (
                      <span
                        role="img"
                        aria-label={label}
                        className={`${shape} border-selected bg-selected text-selected-text`}
                      >
                        {content}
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
              <TypeBadge key={type} type={type} compact />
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
            <div className="relative z-20">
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
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold">
                {t(`nature.${resolved.nature}`)}
              </span>
              {advice.increasedStat && (
                <span className="text-muted">
                  ↑ {statLabel(natureStatEffect(resolved.nature).increasedStat)}{" "}
                  ↓ {statLabel(natureStatEffect(resolved.nature).decreasedStat)}
                </span>
              )}
            </p>
            {shownMoves && shownMoves.length > 0 && (
              <ul className="flex flex-wrap gap-2">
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
