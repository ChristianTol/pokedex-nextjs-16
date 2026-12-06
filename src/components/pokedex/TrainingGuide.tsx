import {
  useCallback,
  useState,
  type MouseEvent,
  type ReactNode,
  type PointerEvent,
} from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { pickText, type Language } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/format";
import { abilityDescriptionForGame } from "@/lib/pokedex/game-detail";
import {
  defensiveTrainingAdviceForStats,
  natureStatEffect,
  RADAR_CHART_STAT_CEILING,
  trainingAdviceForStats,
  trainingStatsForAdviceAtLevel,
  trainingEvsWithStatValue,
  maxTrainingEvForStat,
  totalTrainingEvs,
  MAX_TOTAL_EVS,
  TRAINING_STAT_ORDER,
  TRAINING_NATURES,
  type TrainingAdvice,
  type TrainingNature,
} from "@/lib/pokedex/training-advice";
import { learnableMoves } from "@/lib/pokedex/learnable-moves";
import {
  adviceWithBuild,
  makeBuildKey,
  MAX_BUILD_MOVES,
  resolveBuild,
  suggestedBuildValues,
  type BuildValues,
  type SavedBuild,
} from "@/lib/pokedex/saved-builds";
import {
  suggestedMovesForBuild,
  type TrainingBuildKind,
} from "@/lib/pokedex/training-builds";
import {
  battleItemsForGame,
  suggestedBattleItem,
} from "@/lib/pokedex/battle-items";
import { AiBuildAdvisor } from "./AiBuildAdvisor";
import { BattleItemSelect } from "./BattleItem";
import { MoveChip } from "./MoveChip";
import { MovePicker } from "./MovePicker";
import { STAT_ACCENT_COLORS, STAT_COLORS, STAT_LABELS } from "./stat-style";
import { EvRadarChart } from "./EvRadarChart";
import {
  TrainingRangeInput,
  TrainingStatEditor,
  trainingRangeValueAtPointer,
} from "./TrainingStatEditor";

const natureLabelKey = (nature: TrainingNature) =>
  `nature.${nature}` satisfies MessageKey;

export function trainingNatureGroups(
  kind: TrainingBuildKind,
  language: Language,
  t: (key: MessageKey) => string,
) {
  const statOrder =
    kind === "offensive"
      ? ["attack", "special-attack", "speed"]
      : ["defense", "special-defense", "speed"];
  const collator = new Intl.Collator(language, { sensitivity: "base" });
  const sortByName = (natures: TrainingNature[]) =>
    natures.sort((first, second) =>
      collator.compare(t(natureLabelKey(first)), t(natureLabelKey(second))),
    );

  return [
    ...statOrder.map((stat) => ({
      stat,
      natures: sortByName(
        TRAINING_NATURES.filter(
          (nature) => natureStatEffect(nature).increasedStat === stat,
        ),
      ),
    })),
    {
      stat: "",
      natures: sortByName(
        TRAINING_NATURES.filter(
          (nature) => !natureStatEffect(nature).increasedStat,
        ),
      ),
    },
  ];
}

export type TrainingValueMode = "evs" | "stats" | "ivs";

export function toggleTrainingValueMode(
  mode: TrainingValueMode,
): TrainingValueMode {
  if (mode === "stats") return "evs";
  return mode === "evs" ? "ivs" : "stats";
}

/** The same quiet reset link as the moves have, for the other build fields. */
function ResetLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="justify-self-start text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
    >
      {children}
    </button>
  );
}

/**
 * The build's moves: the suggestion until the user changes one, after which
 * their own list (up to four learnable moves) is shown and saved.
 */
function BuildMoves({
  advice,
  detail,
  moves,
  game,
  kind,
  savedMoves,
  onChangeMoves,
}: {
  advice: TrainingAdvice;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  savedMoves: string[] | undefined;
  onChangeMoves: (moves: string[] | undefined) => void;
}) {
  const { t } = useLanguage();

  if (moves.loading) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesLoading")}</p>
    );
  }
  if (moves.failed) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesError")}</p>
    );
  }
  if (!moves.data || moves.data.game !== game) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }

  const learnable = learnableMoves(moves.data);
  const learnableByName = new Map(learnable.map((move) => [move.name, move]));
  const suggestions = suggestedMovesForBuild(
    advice,
    detail.stats,
    detail.types,
    moves.data,
    game,
    kind,
  );
  // Saved moves that this game cannot teach (anymore) are left out.
  const shown = savedMoves
    ? savedMoves.flatMap((name) => learnableByName.get(name) ?? [])
    : suggestions;
  const options = learnable.filter(
    (move) => !shown.some(({ name }) => name === move.name),
  );
  const change = (moveNames: string[]) => onChangeMoves(moveNames);

  if (shown.length === 0 && options.length === 0) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }

  return (
    <div data-pokemon-swipe-exempt className="flex flex-col items-start gap-2">
      {shown.length === 0 && !savedMoves && (
        <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>
      )}
      <ul className="flex flex-wrap gap-2 text-sm">
        {shown.map((move) => (
          <MoveChip
            key={move.name}
            move={move}
            onRemove={() =>
              change(
                shown
                  .filter(({ name }) => name !== move.name)
                  .map(({ name }) => name),
              )
            }
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {shown.length < MAX_BUILD_MOVES && options.length > 0 && (
          <MovePicker
            moves={options}
            onPick={(picked) =>
              change([...shown.map(({ name }) => name), picked])
            }
          />
        )}
        {savedMoves && (
          <button
            type="button"
            onClick={() => onChangeMoves(undefined)}
            className="text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            {t("detail.resetMoves")}
          </button>
        )}
      </div>
    </div>
  );
}

function BuildCard({
  title,
  icon,
  advice: recommended,
  detail,
  moves,
  game,
  kind,
  showCalculatedStats,
  valueMode,
  onToggleValues,
  level,
}: {
  title: string;
  icon: string;
  advice: TrainingAdvice | null;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  showCalculatedStats: boolean;
  valueMode: TrainingValueMode;
  onToggleValues: () => void;
  level: number;
}) {
  const { language, t } = useLanguage();
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };
  const natureGroups = trainingNatureGroups(kind, language, t);
  const { builds, save } = useSavedBuilds();
  const buildKey = game
    ? makeBuildKey(detail.id, detail.pokemonId, game, kind)
    : null;
  const suggested: BuildValues | null = recommended
    ? suggestedBuildValues(recommended)
    : null;
  // Saved fields win; every other field follows the suggestion.
  const current =
    suggested && buildKey ? resolveBuild(builds[buildKey], suggested) : null;
  const evValues = current?.evs ?? {};
  const ivValues = current?.ivs ?? {};
  const updateBuild = (change: SavedBuild) => {
    if (suggested && buildKey) save(buildKey, change, suggested);
  };
  const [editingStat, setEditingStat] = useState<string | null>(null);
  const [editingChart, setEditingChart] = useState<HTMLElement | null>(null);
  const [chartScale, setChartScale] = useState(1);
  const openStatEditor = useCallback(
    (stat: string, opener: HTMLButtonElement) => {
      setEditingChart(opener.closest<HTMLElement>("[data-ev-radar-chart]"));
      setChartScale(1);
      setEditingStat(stat);
    },
    [],
  );
  const closeStatEditor = useCallback(() => {
    setEditingChart(null);
    setChartScale(1);
    setEditingStat(null);
  }, []);
  const advice: TrainingAdvice | null =
    recommended && current
      ? adviceWithBuild(recommended, { nature: current.nature, evs: evValues })
      : null;
  const calculatedStats = advice
    ? trainingStatsForAdviceAtLevel(detail.stats, advice, level, ivValues)
    : null;
  // While an AI build awaits keep or decline, the chart shows what it changed.
  const [pending, setPending] = useState<{
    previous: SavedBuild | undefined;
  } | null>(null);
  const previousBuild =
    pending && suggested ? resolveBuild(pending.previous, suggested) : null;
  const previousAdvice =
    previousBuild && recommended
      ? adviceWithBuild(recommended, {
          nature: previousBuild.nature,
          evs: previousBuild.evs,
        })
      : null;
  const previousStats = previousAdvice
    ? trainingStatsForAdviceAtLevel(
        detail.stats,
        previousAdvice,
        level,
        previousBuild?.ivs ?? {},
      )
    : null;
  const statDelta = (stat: string): number | undefined => {
    if (!previousAdvice || valueMode === "ivs") return undefined;
    if (valueMode === "evs") {
      return (
        (advice?.evs.find((ev) => ev.stat === stat)?.value ?? 0) -
        (previousAdvice.evs.find((ev) => ev.stat === stat)?.value ?? 0)
      );
    }
    const now = calculatedStats?.[stat];
    const before = previousStats?.[stat];
    return typeof now === "number" && typeof before === "number"
      ? now - before
      : undefined;
  };
  const itemOptions = battleItemsForGame(game, detail.name);
  const suggestedItem = advice
    ? suggestedBattleItem(advice, detail, kind, game)
    : null;
  const item = current?.item ?? suggestedItem;
  const suggestedAbility =
    (detail.abilities.find((entry) => !entry.hidden) ?? detail.abilities[0])
      ?.name ?? null;
  const ability =
    detail.abilities.find((entry) => entry.name === current?.ability)?.name ??
    suggestedAbility;
  const abilityEntry = detail.abilities.find((entry) => entry.name === ability);
  const abilityDescription = abilityEntry
    ? abilityDescriptionForGame(abilityEntry, game, language)
    : null;
  // Resets nature, EVs and IVs; the moves have their own reset.
  const resetBuild = () =>
    updateBuild({ nature: undefined, evs: undefined, ivs: undefined });

  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border/50 p-4">
      <AiBuildAdvisor
        title={title}
        icon={icon}
        detail={detail}
        moves={moves}
        game={game}
        kind={kind}
        itemOptions={itemOptions}
        suggestedItem={suggestedItem}
        suggestedAbility={suggestedAbility}
        saved={buildKey ? builds[buildKey] : undefined}
        onApply={updateBuild}
        onPendingChange={setPending}
      />
      {advice ? (
        <div className="flex flex-col gap-3">
          {/* Ability, item and nature: the build in one glance. */}
          <div className="flex flex-col gap-3">
            {detail.abilities.length > 0 && (
              <div className="grid min-w-0 gap-1">
              <label className="grid gap-1 text-[11px] font-medium uppercase tracking-wide text-muted">
                {t("detail.buildAbility")}
                <select
                  value={ability ?? ""}
                  onChange={(event) =>
                    updateBuild({
                      ability:
                        event.target.value === suggestedAbility
                          ? undefined
                          : event.target.value,
                    })
                  }
                  className="h-9 w-full min-w-0 rounded-lg border border-border/50 bg-surface px-2 text-sm font-medium normal-case tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  {detail.abilities.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {pickText(entry.names, language) ??
                        formatName(entry.name)}
                      {entry.hidden ? ` (${t("detail.hidden")})` : ""}
                    </option>
                  ))}
                </select>
                {abilityDescription && (
                  <span className="text-xs font-normal normal-case tracking-normal">
                    {abilityDescription}
                  </span>
                )}
              </label>
              {ability !== suggestedAbility && (
                <ResetLink onClick={() => updateBuild({ ability: undefined })}>
                  {t("detail.resetAbility")}
                </ResetLink>
              )}
              </div>
            )}
            {item && itemOptions.length > 0 && (
              <div className="grid min-w-0 gap-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  {t("build.item")}
                </p>
                <BattleItemSelect
                  items={itemOptions}
                  suggested={suggestedItem}
                  value={item}
                  // The suggestion is not stored, so it keeps following the rules.
                  onChange={(picked) =>
                    updateBuild({
                      item: picked === suggestedItem ? undefined : picked,
                    })
                  }
                />
                {item !== suggestedItem && (
                  <ResetLink onClick={() => updateBuild({ item: undefined })}>
                    {t("detail.resetItem")}
                  </ResetLink>
                )}
              </div>
            )}
            <div className="grid gap-1">
            <label className="grid gap-1 text-[11px] font-medium uppercase tracking-wide text-muted">
              {t("build.nature")}
              <select
                aria-label={t("detail.chooseNature")}
                value={advice.nature}
                onChange={(event) =>
                  updateBuild({ nature: event.target.value as TrainingNature })
                }
                className="h-9 w-full min-w-0 rounded-lg border border-border/50 bg-surface px-2 text-sm font-medium normal-case tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                {natureGroups.map(({ stat, natures }) => (
                  <optgroup
                    key={stat || "neutral"}
                    label={stat ? statLabel(stat) : t("detail.natureNeutral")}
                  >
                    {natures.map((option) => {
                      const effect = natureStatEffect(option);
                      return (
                        <option key={option} value={option}>
                          {t(natureLabelKey(option))}
                          {effect.increasedStat
                            ? ` (↑ ${statLabel(effect.increasedStat)}, ↓ ${statLabel(effect.decreasedStat)})`
                            : ""}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
            </label>
            {advice.nature !== recommended?.nature && (
              <ResetLink onClick={() => updateBuild({ nature: undefined })}>
                {t("detail.resetNature")}
              </ResetLink>
            )}
            </div>
          </div>
          <div>
            <p className="mb-1 text-center text-xs font-medium text-muted">
              {valueMode === "ivs"
                ? t("detail.ivSpread")
                : showCalculatedStats
                  ? t("detail.level100Stats").replace("{level}", String(level))
                  : t("detail.evs")}
            </p>
            <EvRadarChart
              increasedStat={advice.increasedStat}
              decreasedStat={advice.decreasedStat}
              onSelectStat={openStatEditor}
              onToggle={onToggleValues}
              toggled={showCalculatedStats}
              toggleLabel={t(
                valueMode === "stats"
                  ? "detail.showEvValues"
                  : valueMode === "evs"
                    ? "detail.showIvValues"
                    : "detail.showLevel100Stats",
              )}
              editStatLabel={t("detail.editStat")}
              chartScale={editingStat ? chartScale : 1}
              stats={TRAINING_STAT_ORDER.map((stat) => ({
                stat,
                label: statLabel(stat),
                value:
                  valueMode === "ivs"
                    ? (ivValues[stat] ?? 31)
                    : showCalculatedStats
                      ? (calculatedStats?.[stat] ?? 0)
                      : (advice.evs.find((ev) => ev.stat === stat)?.value ?? 0),
                maxValue:
                  valueMode === "ivs"
                    ? 31
                    : showCalculatedStats
                      ? RADAR_CHART_STAT_CEILING
                      : undefined,
                displayValue:
                  valueMode === "ivs"
                    ? (ivValues[stat] ?? 31)
                    : showCalculatedStats
                      ? (calculatedStats?.[stat] ?? t("detail.unavailableStat"))
                      : undefined,
                delta: statDelta(stat),
                color: STAT_COLORS[stat] ?? "bg-accent",
              }))}
            />
            {editingStat && (
              <TrainingStatEditor
                stat={editingStat}
                chartElement={editingChart}
                chartScale={chartScale}
                onChartScaleChange={setChartScale}
                statLabel={statLabel(editingStat)}
                statColor={STAT_COLORS[editingStat] ?? "bg-accent"}
                accentColor={STAT_ACCENT_COLORS[editingStat] ?? "#047857"}
                iv={ivValues[editingStat] ?? 31}
                ev={evValues[editingStat] ?? 0}
                maxEv={maxTrainingEvForStat(evValues, editingStat)}
                remainingEvs={Math.max(
                  0,
                  MAX_TOTAL_EVS - totalTrainingEvs(evValues),
                )}
                onChangeIv={(value) =>
                  updateBuild({ ivs: { ...ivValues, [editingStat]: value } })
                }
                onChangeEv={(value) =>
                  updateBuild({
                    evs: trainingEvsWithStatValue(evValues, editingStat, value),
                  })
                }
                onReset={resetBuild}
                onClose={closeStatEditor}
              />
            )}
          </div>
          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted">
              {t("detail.suggestedMoves")}
            </p>
            <BuildMoves
              advice={advice}
              detail={detail}
              moves={moves}
              game={game}
              kind={kind}
              savedMoves={current?.moves}
              onChangeMoves={(savedMoves) => updateBuild({ moves: savedMoves })}
            />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>
      )}
    </div>
  );
}

const TRAINING_LEVEL_STOPS = [20, 40, 60, 80] as const;

export function TrainingLevelStops({
  level,
  onSelectLevel,
  levelLabel,
}: {
  level: number;
  onSelectLevel: (level: number) => void;
  levelLabel: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {TRAINING_LEVEL_STOPS.map((stop) => (
        <button
          key={stop}
          type="button"
          aria-label={`${levelLabel} ${stop}`}
          aria-pressed={level === stop}
          title={`${levelLabel} ${stop}`}
          onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onSelectLevel(stop);
          }}
          onPointerMove={(event: PointerEvent<HTMLButtonElement>) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

            const bounds =
              event.currentTarget.parentElement?.getBoundingClientRect();
            if (!bounds) return;

            onSelectLevel(
              trainingRangeValueAtPointer(event.clientX, bounds, 1, 100),
            );
          }}
          onClick={(event: MouseEvent<HTMLButtonElement>) => {
            if (event.detail === 0) onSelectLevel(stop);
          }}
          style={{
            left: `calc(${((stop - 1) / 99) * 100}% + ${8 - ((stop - 1) / 99) * 16}px)`,
          }}
          className="group pointer-events-auto absolute top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] dark:focus-visible:outline-[#6ee7b7]"
        >
          <span
            aria-hidden="true"
            className={`rounded-full transition-transform group-hover:scale-125 group-focus-visible:scale-125 ${
              level === stop
                ? "size-3 border-2 border-[#047857] bg-[#047857] dark:border-[#6ee7b7] dark:bg-[#6ee7b7]"
                : "size-2 bg-border"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

/** Example nature, EV spread and moves for an offensive and a defensive build. */
export function TrainingGuide({
  detail,
  moves,
  game,
}: {
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
}) {
  const { t } = useLanguage();
  const [valueMode, setValueMode] = useState<TrainingValueMode>("stats");
  const [level, setLevel] = useState(100);
  const showCalculatedStats = valueMode === "stats";
  const toggleValues = () =>
    setValueMode((current) => toggleTrainingValueMode(current));
  const offensive = trainingAdviceForStats(detail.stats, game);
  const defensive = defensiveTrainingAdviceForStats(detail.stats, game);

  if (!offensive && !defensive) {
    return <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t("detail.trainingAdviceSummary")}</p>
      <div className="flex flex-col items-start gap-3">
        <>
          <label className="grid w-full max-w-xs gap-1 text-sm font-medium">
            <span className="flex items-center justify-between">
              <span>{t("detail.calculatedLevel")}</span>
              <output aria-live="polite" className="tabular-nums">
                {level}
              </output>
            </span>
            <span
              data-pokemon-swipe-exempt
              className="relative block h-10 w-full touch-none"
            >
              <TrainingRangeInput
                min={1}
                max={100}
                value={level}
                ariaLabel={t("detail.calculatedLevel")}
                onChange={setLevel}
                className="absolute inset-0 z-0 m-0 h-full w-full accent-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] dark:accent-[#6ee7b7] dark:focus-visible:outline-[#6ee7b7]"
              />
              <TrainingLevelStops
                level={level}
                onSelectLevel={setLevel}
                levelLabel={t("detail.calculatedLevel")}
              />
            </span>
          </label>
        </>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <BuildCard
          key={`${detail.pokemonId}:${detail.name}:${game ?? "no-game"}:offensive`}
          title={t("detail.offensiveExample")}
          icon="⚔️"
          advice={offensive}
          detail={detail}
          moves={moves}
          game={game}
          kind="offensive"
          showCalculatedStats={showCalculatedStats}
          valueMode={valueMode}
          onToggleValues={toggleValues}
          level={level}
        />
        <BuildCard
          key={`${detail.pokemonId}:${detail.name}:${game ?? "no-game"}:defensive`}
          title={t("detail.defensiveExample")}
          icon="🛡️"
          advice={defensive}
          detail={detail}
          moves={moves}
          game={game}
          kind="defensive"
          showCalculatedStats={showCalculatedStats}
          valueMode={valueMode}
          onToggleValues={toggleValues}
          level={level}
        />
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer font-medium">
          {t("detail.trainingAdviceMoreInfo")}
        </summary>
        <p className="mt-2">{t("detail.level100StatAssumptions")}</p>
        <p className="mt-2">{t("detail.trainingAdviceCaveat")}</p>
      </details>
    </div>
  );
}
